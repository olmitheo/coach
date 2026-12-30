import { envoyerLot } from "@/lib/donnees/envoyer";
import { MODIFICATIONS_MAX } from "@/lib/formes/modifications";
import { automatique, discrete } from "./appliquer";
import { avecBase, type Entree } from "./base";
import { changerEtat, prevenir } from "./magasin";

// Envoie la file du téléphone, dans l'ordre. Une modification n'en sort qu'une fois confirmée.

const LOT_OCTETS = 150_000; // sous la limite de la route

const enAttente = (compte: string) =>
  avecBase(async (base) => ((await base.getAll("file")) as Entree[]).filter((e) => e.compte === compte && e.etat === "attente"));

function prendreLot(file: Entree[], nombre: number): Entree[] {
  const lot: Entree[] = [];
  let octets = 0;
  for (const e of file.slice(0, nombre)) {
    octets += new TextEncoder().encode(JSON.stringify(e.modification)).length;
    if (lot.length && octets > LOT_OCTETS) break;
    lot.push(e);
  }
  return lot;
}

/** Note le résultat, sauf pour une entrée effacée entre-temps (déconnexion) */
const noter = (lot: Entree[], changement: (e: Entree) => Partial<Entree>) =>
  avecBase(async (base) => {
    const t = base.transaction("file", "readwrite");
    for (const { numero } of lot) {
      const e = (await t.store.get(numero)) as Entree | undefined;
      if (e) await t.store.put({ ...e, ...changement(e) });
    }
    await t.done;
  });

async function viderFile(compte: string) {
  let nombre = MODIFICATIONS_MAX;
  for (;;) {
    const file = await enAttente(compte);
    if (!file.length) return changerEtat({ attente: null });
    const lot = prendreLot(file, nombre);
    // Noté avant de partir : si la réponse se perd, on saura que le compte l'a peut-être déjà
    await noter(lot, () => ({ essayee: true }));
    const issue = await envoyerLot(compte, lot.map((e) => e.modification));

    if ("raison" in issue) {
      if (issue.raison !== "forme") return changerEtat({ attente: issue.raison });
      // Une modification illisible ne doit pas bloquer les autres : on les envoie par plus petits lots
      if (lot.length > 1) nombre = Math.ceil(lot.length / 2);
      else await noter(lot, () => ({ etat: "refusee" }));
      if (lot.length === 1) await prevenir();
      continue;
    }

    const etats = new Map(issue.resultats.map((r) => [r.id, r.etat]));
    if (!lot.some((e) => etats.has(e.modification.id))) return changerEtat({ attente: "reseau" }); // réponse incomprise
    const dejaPartie = new Set(lot.filter((e) => e.essayee).map((e) => e.numero));
    // La même ligne changée encore après, sur ce téléphone : seule la dernière compte
    const rechangee = (e: Entree) =>
      file.some((x) => x.numero > e.numero && x.modification.table === e.modification.table && x.modification.cle === e.modification.cle);
    await noter(lot, (e) => {
      const recu = etats.get(e.modification.id);
      if (!recu) return {};
      if (recu === "ignoree" && automatique(e.modification)) return { etat: "douteuse", le: issue.le }; // un autre appareil a déjà fait mieux : relire
      if (recu === "ignoree" && (rechangee(e) || discrete(e.modification))) return { etat: "faite", le: issue.le };
      const etat = recu === "ignoree" && (dejaPartie.has(e.numero) || e.modification.action === "supprimer") ? "douteuse" : recu;
      return { etat, le: issue.le };
    });
    await prevenir();
  }
}

/** Un seul onglet envoie à la fois */
async function chacunSonTour(faire: () => Promise<void>) {
  if (typeof navigator !== "undefined" && navigator.locks) await navigator.locks.request("coach-envoi", faire);
  else await faire();
}

let suite: Promise<void> = Promise.resolve();
/** Envoie tout ce qui attend pour ce compte. N'échoue jamais : ce qui n'est pas parti reste dans la file. */
export function vider(compte: string): Promise<void> {
  suite = suite.then(() => chacunSonTour(() => viderFile(compte))).catch(() => {});
  return suite;
}
