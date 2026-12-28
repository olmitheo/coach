import { preferencesSport, TYPES_PREF } from "@/lib/sport/preferences";
import type { Flamme, FrequenceSport, IntensiteId, ObjectifId, Pesee, Profil, RythmeId, Sexe, TravailId, TypePref } from "@/lib/types";
import { majFlamme } from "./flamme";
import { avecMesureWhoop } from "./installation";
import { lireNombre } from "./nombres";
import { objectifAvecPoids, poidsActuel } from "./poids";
import { OBJECTIFS } from "./reglages";

// Les questions de l'installation : l'ordre des étapes, le contrôle des réponses et le profil obtenu.

/** Le profil pendant les questions : tout peut encore manquer */
export type Brouillon = { [C in keyof Profil]?: Profil[C] | null } & { objectif: ObjectifId; rythme: RythmeId };
export type Etape = "objectif" | "epreuve" | "profil" | "activite" | "poids" | "seances" | "preferences" | "recap";
/** Les champs de l'écran, tels que tapés */
export type Reponses = Record<string, string | string[] | undefined>;

export function brouillonNeuf(garde: Partial<Profil> = {}): Brouillon {
  return { objectif: "perte", rythme: "normal", jours: [], ...garde };
}

/** L'épreuve n'apparaît que pour « performance » et « événement », le poids visé que pour les objectifs de poids */
export function etapesInstallation(b: Pick<Brouillon, "objectif">): Etape[] {
  const objectif = OBJECTIFS[b.objectif];
  return ["objectif", ...(objectif.epreuve ? ["epreuve" as const] : []), "profil", "activite", ...(objectif.poids ? ["poids" as const] : []), "seances", "preferences", "recap"];
}

const un = (r: Reponses, cle: string): string | null => {
  const v = r[cle];
  return (Array.isArray(v) ? v[0] : v) ?? null;
};
const texte = (r: Reponses, cle: string) => (un(r, cle) || "").trim();
const entre = (n: number | null | undefined, min: number, max: number): n is number => n !== null && n !== undefined && n >= min && n <= max;

function lireEpreuve(b: Brouillon, r: Reponses, aujourdhui: string): string[] {
  const erreurs: string[] = [];
  const sport = un(r, "epreuveSport") || "";
  const e = {
    sport, sportAutre: sport === "Autre" ? texte(r, "epreuveAutre") : "", but: texte(r, "but"),
    distance: lireNombre(un(r, "distance")), date: un(r, "dateEpreuve") || "", temps: texte(r, "temps"),
  };
  b.epreuve = e;
  if (!e.sport) erreurs.push("Choisis ton sport.");
  if (e.sport === "Autre" && !e.sportAutre) erreurs.push("Écris le nom de ton sport.");
  if (!e.but) erreurs.push("Écris ton objectif précis.");
  if (e.distance !== null && !(e.distance > 0 && e.distance < 1000)) erreurs.push("La distance doit être en kilomètres, entre 0 et 1 000.");
  if (b.objectif === "evenement" && !e.date) erreurs.push("Indique la date de l'événement.");
  if (e.date && e.date < aujourdhui) erreurs.push("La date doit être aujourd’hui ou plus tard.");
  return erreurs;
}

function lireToi(b: Brouillon, r: Reponses): string[] {
  const erreurs: string[] = [];
  b.sexe = un(r, "sexe") as Sexe | null;
  b.age = lireNombre(un(r, "age"));
  b.taille = lireNombre(un(r, "taille"));
  b.poids = lireNombre(un(r, "poids"));
  if (!b.sexe) erreurs.push("Choisis ton sexe : le calcul en dépend.");
  if (!entre(b.age, 15, 100)) erreurs.push("L'âge doit être entre 15 et 100 ans.");
  if (!entre(b.taille, 120, 230)) erreurs.push("La taille doit être entre 120 et 230 cm.");
  if (!entre(b.poids, 35, 300)) erreurs.push("Le poids doit être entre 35 et 300 kg.");
  return erreurs;
}

function lireActivite(b: Brouillon, r: Reponses): string[] {
  const erreurs: string[] = [];
  b.travail = un(r, "travail") as TravailId | null;
  const bracelet = lireNombre((un(r, "depenseBracelet") || "").replace(/\s/g, ""));
  if (bracelet !== null && !entre(bracelet, 1200, 6000)) {
    erreurs.push("La dépense moyenne doit être entre 1 200 et 6 000 kcal, ou laisse le champ vide.");
  } else {
    // Une nouvelle dépense de bracelet remplace un ajustement accepté auparavant
    if ((bracelet || null) !== (b.depenseBracelet || null)) delete b.depenseAjustee;
    if (bracelet) b.depenseBracelet = Math.round(bracelet);
    else delete b.depenseBracelet;
  }
  if (!b.travail) erreurs.push("Choisis ton type de travail.");

  const pratique = un(r, "pratique");
  if (pratique === "non") {
    b.sport = "0";
    delete b.sportNom; delete b.sportAutre; delete b.intensite;
  } else if (pratique === "oui") {
    b.sportNom = un(r, "sportNom") || "";
    b.sport = (un(r, "sport") as FrequenceSport | null) || (b.sport === "0" ? null : b.sport);
    if (!b.sportNom) erreurs.push("Choisis ton sport dans la liste.");
    if (b.sportNom === "Autre") {
      b.sportAutre = texte(r, "sportAutre");
      b.intensite = un(r, "intensite") as IntensiteId | null;
      if (!b.sportAutre) erreurs.push("Écris le nom de ton sport.");
      if (!b.intensite) erreurs.push("Choisis l’intensité de ton sport.");
    } else {
      delete b.sportAutre; delete b.intensite;
    }
    if (!b.sport || b.sport === "0") erreurs.push("Indique combien de fois par semaine tu en fais.");
  } else {
    erreurs.push("Dis si tu pratiques un sport.");
  }
  return erreurs;
}

/** Range les réponses d'un écran dans une copie du brouillon, et dit ce qui ne va pas */
export function lireEtape(etape: Etape, brouillon: Brouillon, r: Reponses, aujourdhui: string): { brouillon: Brouillon; erreurs: string[] } {
  const b: Brouillon = { ...brouillon };
  let erreurs: string[] = [];
  if (etape === "objectif") b.objectif = (un(r, "objectif") as ObjectifId | null) || b.objectif;
  if (etape === "epreuve") erreurs = lireEpreuve(b, r, aujourdhui);
  if (etape === "profil") erreurs = lireToi(b, r);
  if (etape === "activite") erreurs = lireActivite(b, r);
  if (etape === "poids") {
    b.poidsVise = lireNombre(un(r, "poidsVise"));
    b.rythme = (un(r, "rythme") as RythmeId | null) || "normal";
    if (!entre(b.poidsVise, 35, 300)) erreurs.push("Le poids visé doit être entre 35 et 300 kg.");
  }
  if (etape === "seances") {
    b.jours = [r.jours ?? []].flat();
    if (!b.jours.length) erreurs.push("Choisis au moins un jour.");
    if (b.jours.length > 6) erreurs.push("Garde au moins un jour de repos par semaine.");
  }
  if (etape === "preferences") {
    const choix = Object.fromEntries((Object.keys(TYPES_PREF) as TypePref[]).map((c) => [c, un(r, `pref-${c}`) || "ok"]));
    b.preferencesSport = preferencesSport({ preferencesSport: choix } as Profil);
  }
  return { brouillon: b, erreurs };
}

/** Assez de réponses pour calculer un plan (l'aperçu du rythme et le récapitulatif) */
export function profilCalculable(b: Brouillon): b is Brouillon & Profil {
  return !!(b.sexe && b.age && b.taille && b.poids && b.travail && b.sport);
}

/** Le profil à la fin des questions, avec la première pesée et le premier jour de flamme si c'est un nouveau compte */
export function finirInstallation(
  brouillon: Brouillon & Profil,
  d: { profil: Profil | null; pesees: Pesee[]; flamme: Flamme | null; whoop: Parameters<typeof avecMesureWhoop>[1] },
  aujourdhui: string,
): { profil: Profil; pesee: Pesee | null; flamme: Flamme } {
  const ancien = d.profil;
  const p: Profil = { ...brouillon };
  if (!objectifAvecPoids(p)) delete p.poidsVise;
  if (!OBJECTIFS[p.objectif].epreuve) delete p.epreuve;
  // Le départ du compte à rebours : au premier lancement, ou quand l'objectif ou le poids visé change
  if (!ancien || ancien.objectif !== p.objectif || ancien.poidsVise !== p.poidsVise)
    p.debut = { date: aujourdhui, kg: ancien ? Math.round(poidsActuel(ancien, d.pesees, aujourdhui).kg * 10) / 10 : p.poids };
  // Un autre objectif, un autre rythme : le calcul automatique reprend la main
  if (ancien && (["objectif", "rythme", "poidsVise"] as const).some((c) => ancien[c] !== p[c])) delete p.cibleChoisie;
  return {
    profil: avecMesureWhoop(p, d.whoop, aujourdhui),
    pesee: !ancien && !d.pesees.length ? { date: aujourdhui, kg: p.poids } : null,
    flamme: majFlamme(d.flamme, aujourdhui),
  };
}
