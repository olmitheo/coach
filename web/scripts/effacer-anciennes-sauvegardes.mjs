// Efface les sauvegardes de plus de 90 jours dans ~/Sauvegardes-Coach : la politique de confidentialité le promet.
// Lancé par sauvegarder.sh, à chaque fois.
//
// Seulement un vrai dossier nommé AAAA-MM-JJ (ou AAAA-MM-JJ-2, la deuxième du jour), et qui ne contient que
// les trois fichiers d'une sauvegarde. Tout le reste est laissé. Jamais d'effacement « en profondeur » :
// trois fichiers connus, puis le dossier vide.
import { lstatSync, readdirSync, rmdirSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const JOURS = 90;
const FICHIERS = ["roles.sql", "schema.sql", "data.sql"];
const racine = join(homedir(), "Sauvegardes-Coach");

/** Le numéro du jour, ou null si la date n'existe pas (2026-02-30) */
function numeroDuJour(annee, mois, jour) {
  const date = new Date(Date.UTC(annee, mois - 1, jour));
  return date.getUTCMonth() === mois - 1 && date.getUTCDate() === jour ? date.getTime() / 86_400_000 : null;
}

const vraiDossier = (chemin) => lstatSync(chemin, { throwIfNoEntry: false })?.isDirectory() ?? false; // un raccourci n'en est pas un
if (!vraiDossier(racine)) process.exit(0);

const auj = new Date();
const aujourdhui = numeroDuJour(auj.getFullYear(), auj.getMonth() + 1, auj.getDate());
for (const nom of readdirSync(racine).sort()) {
  const date = nom.match(/^(\d{4})-(\d{2})-(\d{2})(-[2-9])?$/);
  const numero = date && numeroDuJour(Number(date[1]), Number(date[2]), Number(date[3]));
  if (!numero || aujourdhui - numero <= JOURS) continue;
  const dossier = join(racine, nom);
  if (!vraiDossier(dossier)) continue;

  const contenu = readdirSync(dossier, { withFileTypes: true }).filter((f) => f.name !== ".DS_Store"); // créé par le Finder
  if (!contenu.length || !contenu.every((f) => f.isFile() && FICHIERS.includes(f.name))) {
    console.error(`ATTENTION : ${nom} a plus de ${JOURS} jours, mais contient autre chose qu'une sauvegarde. Il n'est pas effacé : regarde-le.`);
    continue;
  }
  try {
    for (const f of readdirSync(dossier)) unlinkSync(join(dossier, f));
    rmdirSync(dossier);
    console.log(`Ancienne sauvegarde effacée : ${nom} (plus de ${JOURS} jours).`);
  } catch (erreur) {
    console.error(`ATTENTION : ${nom} n'est pas effacé (${erreur.code}).`);
    process.exitCode = 1;
  }
}
