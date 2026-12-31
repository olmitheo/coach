import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { preparer } from "@/lib/donnees/envoyer";
import { dejaLue, discrete, estDedans, remplacee, type DemandeHorsLigne } from "./appliquer";
import { avecBase, VERSION_COPIE, type Entree } from "./base";

// L'état partagé par les écrans : ce qui est gardé dans le téléphone, relu après chaque changement.

/** Pourquoi l'envoi attend. null : tout va bien, ou rien n'a encore été tenté. */
export type Attente = "reseau" | "session" | "compte" | null;
export type Etat = {
  /** Le téléphone a été lu (ou ne peut pas l'être) */
  pret: boolean;
  copie: DonneesProfil | null;
  file: Entree[];
  ouvertures: { compte: string; jour: string }[];
  attente: Attente;
};

const VIDE: Etat = { pret: false, copie: null, file: [], ouvertures: [], attente: null };
let etat = VIDE;
const abonnes = new Set<() => void>();
const canal = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("coach");
if (canal) canal.onmessage = () => void relireTelephone();

export const lireEtat = () => etat;
export const etatServeur = () => VIDE;

export function changerEtat(nouveau: Partial<Etat>) {
  etat = { ...etat, ...nouveau };
  abonnes.forEach((prevenir) => prevenir());
}

export function suivre(prevenir: () => void) {
  abonnes.add(prevenir);
  if (!etat.pret) void relireTelephone();
  return () => void abonnes.delete(prevenir);
}

export async function relireTelephone() {
  try {
    changerEtat(await avecBase(async (base) => {
      const t = base.transaction(["file", "copie", "ouvertures"]);
      const [file, copie, ouvertures] = await Promise.all([
        t.objectStore("file").getAll(), t.objectStore("copie").get("copie"), t.objectStore("ouvertures").getAll(),
      ]);
      return { pret: true, file: file as Entree[], copie: copie?.version === VERSION_COPIE ? copie.donnees : null, ouvertures };
    }));
  } catch {
    changerEtat({ pret: true }); // téléphone illisible : l'appli marche en ligne, sans copie
  }
}

/** À appeler après chaque écriture : cet écran et les autres onglets se mettent à jour */
export async function prevenir() {
  await relireTelephone();
  canal?.postMessage(null);
}

/** Garde une lecture du compte, sauf si le téléphone en a déjà une plus récente */
export async function garderCopie(donnees: DonneesProfil) {
  try {
    await avecBase(async (base) => {
      const t = base.transaction(["file", "copie", "remarques"], "readwrite");
      const avant = await t.objectStore("copie").get("copie");
      const plusRecente = avant?.version === VERSION_COPIE && avant.donnees.compte === donnees.compte && avant.donnees.lueLe > donnees.lueLe;
      if (!plusRecente) await t.objectStore("copie").put({ version: VERSION_COPIE, donnees }, "copie");
      // Whoop déconnecté ou relié à nouveau, peut-être depuis un autre appareil : ce qui venait de lui s'en va
      const remarques = await t.objectStore("remarques").get(donnees.compte);
      if (remarques?.historique && remarques.historique !== donnees.whoopEtat?.connecteLe) await t.objectStore("remarques").delete(donnees.compte);
      for (const e of (await t.objectStore("file").getAll()) as Entree[])
        if (e.compte === donnees.compte && dejaLue(e, donnees.lueLe)) {
          if (e.etat === "douteuse" && !discrete(e.modification) && !estDedans(donnees, e.modification)) await t.objectStore("file").put({ ...e, etat: "ignoree" });
          else await t.objectStore("file").delete(e.numero);
        }
      await t.done;
    });
    await prevenir();
  } catch {} // sans copie, l'appli marche encore en ligne
}

let derniereHeure = 0;
/** Écrit dans la file du téléphone, avant tout envoi. Échoue si le téléphone ne peut rien garder. */
export async function ajouter(compte: string, demandes: DemandeHorsLigne[]) {
  await avecBase(async (base) => {
    const t = base.transaction("file", "readwrite");
    // Deux changements de la même ligne ne doivent jamais porter la même heure : le second gagne
    for (const e of (await t.store.getAll()) as Entree[]) {
      derniereHeure = Math.max(derniereHeure, Date.parse(e.modification.quand));
      if (e.compte === compte && demandes.some((d) => remplacee(e.modification, d))) await t.store.delete(e.numero);
    }
    const maintenant = Date.now();
    // (une heure notée dans le futur, horloge corrigée depuis : on ne la suit pas)
    derniereHeure = derniereHeure > maintenant + 60_000 ? maintenant : Math.max(maintenant, derniereHeure + 1);
    for (const modification of preparer(demandes, new Date(derniereHeure))) await t.store.add({ compte, modification, etat: "attente" });
    await t.done;
  });
  await prevenir();
}

/** Le message « pas gardée » a été lu */
export async function oublierAvis(compte: string) {
  await avecBase(async (base) => {
    const t = base.transaction("file", "readwrite");
    for (const e of (await t.store.getAll()) as Entree[])
      if (e.compte === compte && (e.etat === "ignoree" || e.etat === "refusee")) await t.store.delete(e.numero);
    await t.done;
  });
  await prevenir();
}

export async function noterOuverture(compte: string, jour: string) {
  await avecBase((base) => base.put("ouvertures", { compte, jour })).catch(() => {});
  await prevenir();
}

export async function oublierOuvertures(compte: string) {
  await avecBase(async (base) => {
    const t = base.transaction("ouvertures", "readwrite");
    for (const o of await t.store.getAll()) if (o.compte === compte) await t.store.delete([o.compte, o.jour]);
    await t.done;
  }).catch(() => {});
  await prevenir();
}

let numeroEffacement = 0;
/** Change à chaque effacement : une lecture du compte commencée avant ne doit pas recréer la copie */
export const effacements = () => numeroEffacement;

/** Déconnexion, ou « Repartir de zéro » : plus rien de ce compte dans le téléphone */
export async function effacerCompte(compte: string) {
  numeroEffacement += 1;
  await avecBase(async (base) => {
    const t = base.transaction(["file", "copie", "ouvertures", "remarques"], "readwrite");
    await t.objectStore("remarques").delete(compte);
    for (const e of (await t.objectStore("file").getAll()) as Entree[]) if (e.compte === compte) await t.objectStore("file").delete(e.numero);
    for (const o of await t.objectStore("ouvertures").getAll()) if (o.compte === compte) await t.objectStore("ouvertures").delete([o.compte, o.jour]);
    if ((await t.objectStore("copie").get("copie"))?.donnees.compte === compte) await t.objectStore("copie").delete("copie");
    await t.done;
  });
  await prevenir();
}
