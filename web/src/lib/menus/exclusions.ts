import { tousLesAliments, trouverAliment } from "@/lib/aliments/catalogue";
import { REPAS } from "@/lib/calculs/repas";
import type { Aliment, Profil } from "@/lib/types";
import { lireAllergies } from "./allergies";
import { decouper, motsDuNom, motUtile } from "./mots";
import { type Recette, RECETTES } from "./recettes";

// Les aliments à retirer des recettes : les refus (« je n'aime pas »), comme l'ancienne appli,
// et les allergies, avec la règle de prudence de allergies.ts.

// Une famille d'aliments : les mots que l'on peut écrire, et les mots cherchés dans les ingrédients
const FAMILLES_ALIMENTS: [string[], string[]][] = ([
  [['gluten', 'ble', 'coeliaque'], ['pain', 'pate crue', 'semoule', 'boulgour', 'tortilla', 'avoine', 'muesli', 'biscotte', 'bechamel', 'farine', 'soja sauce', 'chapelure']],
  [['lactose', 'lait', 'laitier', 'laitage'], ['lait', 'laitiere', 'yaourt', 'fromage', 'petit suisse', 'creme', 'beurre', 'emmental', 'parmesan', 'mozzarella', 'feta', 'comte', 'camembert', 'bechamel']],
  [['coco'], ['coco']],
  [['celeri'], ['celeri', 'sauce tomate']],
  [['moutarde'], ['moutarde', 'mayonnaise', 'vinaigrette']],
  [['lupin'], ['lupin']],
  [['mollusque', 'coquillage', 'moule', 'huitre', 'calamar', 'poulpe'], ['mollusque', 'coquillage', 'moule', 'huitre', 'calamar', 'poulpe', 'noix saint jacques']],
  [['fromage'], ['fromage', 'emmental', 'parmesan', 'mozzarella', 'feta', 'comte', 'camembert']],
  [['arachide', 'cacahuete'], ['arachide', 'cacahuete', 'muesli']],
  [['noix', 'coque', 'amande', 'noisette', 'cajou', 'pistache'], ['amande', 'noix', 'noisette', 'cajou', 'pistache', 'muesli']],
  [['sesame'], ['houmous', 'muesli', 'pain']],
  [['oeuf'], ['oeuf', 'mayonnaise']],
  [['soja'], ['soja', 'tofu']],
  [['poisson'], ['saumon', 'thon', 'cabillaud', 'colin', 'sardine', 'maquereau', 'truite', 'surimi']],
  [['crustace', 'mer', 'crevette', 'crabe', 'homard', 'langoustine'], ['crevette', 'surimi', 'crabe', 'homard', 'langoustine']],
  [['porc', 'charcuterie'], ['porc', 'jambon', 'lardon', 'saucisse', 'saucisson', 'chorizo']],
  [['volaille'], ['poulet', 'dinde']],
  [['viande', 'vegetarien', 'vegetarienne'], ['poulet', 'dinde', 'boeuf', 'porc', 'veau', 'agneau', 'jambon', 'lardon', 'saucisse', 'saucisson', 'chorizo']],
  [['vegetarien', 'vegetarienne'], ['saumon', 'thon', 'cabillaud', 'colin', 'sardine', 'maquereau', 'truite', 'surimi', 'crevette']],
  [['vegan', 'vegetalien'], ['poulet', 'dinde', 'boeuf', 'porc', 'jambon', 'saumon', 'thon', 'cabillaud', 'crevette', 'oeuf', 'lait', 'laitiere', 'yaourt', 'fromage', 'petit suisse', 'creme', 'beurre', 'emmental', 'parmesan', 'mozzarella', 'feta', 'miel', 'bechamel']],
  [['legumineuse', 'legume sec'], ['lentille', 'pois chiche', 'haricot rouge', 'houmous', 'soja', 'tofu']]
// Les mêmes règles que pour ce que tu écris (accents, pluriels) : « noix » et « pois » perdent aussi leur dernière lettre
] as [string[], string[]][]).map(([ecrits, cherches]) => [ecrits.map((m) => motsDuNom(m).join(' ')), cherches.map((m) => motsDuNom(m).join(' '))]);

const INGREDIENTS = [...new Set(RECETTES.flatMap((r) => r.ingredients.map(([a]) => a)))];
const nomComplet = (a: Aliment | undefined) => `${a?.nom} ${a?.nomCiqual}`;
const NOMS = new Map(INGREDIENTS.map((id) => [id, motsDuNom(nomComplet(trouverAliment(id)))]));
const NOMS_COURTS = INGREDIENTS.map((id) => motsDuNom(trouverAliment(id)?.nom ?? ""));

function lireRefus(texte: string | undefined, perso: Aliment[]): { ids: Set<string>; inconnus: string[] } {
  const ids = new Set<string>();
  const inconnus: string[] = [];
  decouper(texte).forEach((morceau) => {
    const mots = motsDuNom(morceau).filter(motUtile);
    if (!mots.length) { inconnus.push(morceau.trim()); return; } // « fruits » : trop vague
    let compris = false;
    // « fromage blanc », « lait de coco » : un aliment précis, pas toute la famille
    const precis = mots.length > 1 && NOMS_COURTS.some((l) => mots.every((m) => l.includes(m)));
    FAMILLES_ALIMENTS.forEach(([ecrits, cherches]) => {
      if (precis || !ecrits.some((e) => e.split(" ").every((x) => mots.includes(x)))) return;
      compris = true;
      NOMS.forEach((liste, id) => {
        if (ecrits.includes("porc") && liste.includes("poulet")) return; // « jambon de poulet »
        if (ecrits.includes("lait") && (liste.includes("coco") || liste.includes("cacahuete"))) return; // pas du lait
        if (cherches.some((c) => c.split(" ").every((x) => liste.includes(x)))) ids.add(id);
      });
    });
    NOMS.forEach((liste, id) => {
      if (liste.includes("terre") && !mots.includes("terre")) return; // « pomme » n'est pas « pomme de terre »
      if (mots.every((m) => liste.includes(m))) { ids.add(id); compris = true; }
    });
    if (!compris) compris = tousLesAliments(perso).some((a) => { const l = motsDuNom(`${a.nom} ${a.nomCiqual || ""}`); return mots.every((m) => l.includes(m)); });
    if (!compris) inconnus.push(morceau.trim());
  });
  return { ids, inconnus };
}

export type Exclusions = { ids: Set<string>; inconnus: string[]; allergiesInconnues: string[] };

/** ids : aliments à éviter ; inconnus : tout ce qui n'a pas été compris ; allergiesInconnues : à montrer en alerte */
export function exclusionsMenus(p: Profil, perso: Aliment[] = []): Exclusions {
  const refus = lireRefus(p.coachNotes?.refus, perso);
  const allergies = lireAllergies(p.coachNotes?.allergies);
  return {
    ids: new Set([...refus.ids, ...allergies.ids]),
    inconnus: [...refus.inconnus, ...allergies.inconnues],
    allergiesInconnues: allergies.inconnues,
  };
}
export function recettePermise(r: Recette | undefined, { ids }: Pick<Exclusions, "ids">): r is Recette {
  return !!r && !r.ingredients.some(([a]) => ids.has(a));
}

/** Dans le Profil : ce que les refus et les allergies changent */
export function texteExclusions(p: Profil, perso: Aliment[] = []): string {
  const e = exclusionsMenus(p, perso);
  const retirees = RECETTES.filter((r) => !recettePermise(r, e)).length;
  const s = retirees > 1 ? "s" : "";
  return [
    retirees ? `${retirees} recette${s} sur ${RECETTES.length} retirée${s} de tes menus.` : "Sépare-les par des virgules. Les recettes concernées sont retirées des menus.",
    e.inconnus.length ? `Pas reconnu : ${e.inconnus.join(", ")}. Écris-le autrement, sinon les menus n’en tiennent pas compte.` : "",
    ...REPAS.filter((r) => retirees && ["petitdej", "collation"].includes(r.id) && RECETTES.filter((x) => x.repas === r.id && recettePermise(x, e)).length < 2)
      .map((r) => `Il reste trop peu de recettes pour le repas « ${r.nom.toLowerCase()} » : certains jours, il sera à choisir toi-même.`),
    p.coachNotes?.allergies ? "En cas d’allergie, vérifie toujours les étiquettes : l’appli ne connaît pas les traces." : "",
  ].filter(Boolean).join(" ");
}
