"use server";

import {
  isAuthApiError,
  isAuthRetryableFetchError,
  type AuthError,
} from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  LONGUEUR_CODE,
  MOT_DE_PASSE_MAX,
  MOT_DE_PASSE_MIN,
  type EtatFormulaire,
} from "@/lib/compte";
import { COOKIE_REPRISE } from "@/lib/reprise";
import { exigerUtilisateur } from "@/lib/session";
import { creerClient } from "@/lib/supabase/server";

const INJOIGNABLE = "Le service ne répond pas. Réessaie dans un instant.";
const TROP_D_ESSAIS = "Trop d’essais. Attends quelques minutes, puis réessaie.";

function lire(formulaire: FormData, champ: string) {
  const valeur = formulaire.get(champ);
  return typeof valeur === "string" ? valeur : "";
}

function lireEmail(formulaire: FormData) {
  const email = lire(formulaire, "email").trim();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(email) ? email : null;
}

/** Les pannes communes à tous les formulaires, sinon le message propre à l'action */
function expliquer(erreur: AuthError, sinon: string) {
  if (isAuthRetryableFetchError(erreur)) return INJOIGNABLE;
  if (erreur.status === 429) return TROP_D_ESSAIS;
  if (isAuthApiError(erreur) && erreur.status >= 500) return INJOIGNABLE;
  return sinon;
}

export async function seConnecter(
  _: EtatFormulaire,
  formulaire: FormData,
): Promise<EtatFormulaire> {
  const email = lireEmail(formulaire);
  const password = lire(formulaire, "motdepasse");
  if (!email || !password)
    return { erreur: "Écris ton e-mail et ton mot de passe.", email: email ?? "" };

  const supabase = await creerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error)
    return { erreur: expliquer(error, "E-mail ou mot de passe incorrect."), email };

  redirect("/");
}

export async function demanderCode(
  _: EtatFormulaire,
  formulaire: FormData,
): Promise<EtatFormulaire> {
  const email = lireEmail(formulaire);
  if (!email) return { erreur: "Écris une adresse e-mail valide." };

  const supabase = await creerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) {
    if (isAuthRetryableFetchError(error)) return { erreur: INJOIGNABLE, email };
    // Ces erreurs n'arrivent que si le compte existe : on ne le révèle pas à l'écran
    console.error("Envoi du code impossible :", error.code ?? error.status);
  }

  // L'appli peut être fermée le temps de lire l'e-mail : on retient l'adresse une heure,
  // dans un cookie que les scripts ne peuvent pas lire, jamais dans l'adresse de la page
  (await cookies()).set(COOKIE_REPRISE, email, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/mot-de-passe-oublie",
    maxAge: 3600,
  });
  redirect("/mot-de-passe-oublie/code");
}

export async function verifierCode(
  _: EtatFormulaire,
  formulaire: FormData,
): Promise<EtatFormulaire> {
  const email = lireEmail(formulaire);
  const token = lire(formulaire, "code").replace(/\s/g, "");
  if (!email) return { erreur: "Écris une adresse e-mail valide." };
  if (!new RegExp(`^\\d{${LONGUEUR_CODE}}$`).test(token))
    return { erreur: `Le code contient ${LONGUEUR_CODE} chiffres.`, email };

  const supabase = await creerClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "recovery" });
  if (error)
    return { erreur: expliquer(error, "Code incorrect ou expiré."), email };

  (await cookies()).delete({ name: COOKIE_REPRISE, path: "/mot-de-passe-oublie" });
  redirect("/nouveau-mot-de-passe");
}

export async function confirmerLien(
  _: EtatFormulaire,
  formulaire: FormData,
): Promise<EtatFormulaire> {
  const supabase = await creerClient();
  // Toujours « recovery » : aucun autre type de lien n'est accepté
  const { error } = await supabase.auth.verifyOtp({
    token_hash: lire(formulaire, "token_hash"),
    type: "recovery",
  });
  if (error)
    return {
      erreur: expliquer(error, "Ce lien a expiré ou a déjà servi. Demande un nouveau code."),
    };

  redirect("/nouveau-mot-de-passe");
}

export async function changerMotDePasse(
  _: EtatFormulaire,
  formulaire: FormData,
): Promise<EtatFormulaire> {
  await exigerUtilisateur();

  const password = lire(formulaire, "motdepasse");
  if (password.length < MOT_DE_PASSE_MIN)
    return { erreur: `Choisis au moins ${MOT_DE_PASSE_MIN} caractères.` };
  if (Buffer.byteLength(password) > MOT_DE_PASSE_MAX)
    return { erreur: "Ce mot de passe est trop long." };
  if (password !== lire(formulaire, "confirmation"))
    return { erreur: "Les deux mots de passe sont différents." };

  const supabase = await creerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password")
      return { erreur: "C’est déjà ton mot de passe. Choisis-en un autre." };
    if (error.code === "weak_password")
      return { erreur: "Ce mot de passe est trop facile à deviner. Choisis-en un autre." };
    return {
      erreur: expliquer(error, "Changement impossible. Déconnecte-toi, puis redemande un code."),
    };
  }

  // Quelqu'un qui aurait l'ancien mot de passe ne doit pas rester connecté ailleurs
  const { error: ailleurs } = await supabase.auth.signOut({ scope: "others" });
  return {
    succes: ailleurs
      ? "Mot de passe changé, mais tes autres appareils sont peut-être encore connectés."
      : "Mot de passe changé. Tes autres appareils devront se reconnecter.",
  };
}

export async function seDeconnecter() {
  const supabase = await creerClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });

  if (error) {
    // Supabase injoignable : on oublie quand même la session sur cet appareil
    const boite = await cookies();
    for (const { name } of boite.getAll())
      if (name.startsWith("sb-")) boite.delete(name);
  }
  redirect("/connexion");
}
