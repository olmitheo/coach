import { Carte } from "@/components/carte";

const LISTES = [
  ["Ce que Coach utilise", [
    "Ton âge, ta taille, ton poids et ton objectif",
    "Tes repas, tes allergies et tes aliments refusés",
    "Tes séances, tes ressentis et tes douleurs",
    "Si tu relies Whoop : ton sommeil et ta récupération, avec un accord à part",
  ]],
  ["Pourquoi", [
    "Calculer tes calories et préparer tes menus",
    "Adapter tes séances et suivre tes progrès",
    "T’envoyer des rappels, si tu les actives",
  ]],
  ["Ce qu’il faut savoir", [
    "Tes données sont enregistrées à Paris, chez Supabase, et sur ce téléphone",
    "Elles ne sont ni vendues, ni utilisées pour la publicité, ni envoyées à une intelligence artificielle",
    "Tu peux les exporter, retirer ton accord ou tout supprimer, depuis ton Profil",
  ]],
] as const;

export function TexteAccord() {
  return LISTES.map(([titre, lignes]) => (
    <Carte key={titre} titre={titre}>
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-base">
        {lignes.map((ligne) => <li key={ligne}>{ligne}</li>)}
      </ul>
    </Carte>
  ));
}
