import { useDeferredValue } from "react";
import { Panneau } from "@/components/panneau";
import { ALIMENTS_LISTE } from "@/lib/aliments/catalogue";
import { chercherAliments, sansAccents } from "@/lib/aliments/recherche";
import { texteValeurs } from "@/lib/calculs/textes-repas";
import type { Aliment } from "@/lib/types";

type Props = {
  titre: string;
  perso: Aliment[];
  poidsUnites: Record<string, number>;
  texte: string;
  chercher: (texte: string) => void;
  choisir: (a: Aliment) => void;
  fermer: () => void;
};

/** Première étape : trouver l'aliment */
export function RechercheAliment({ titre, perso, poidsUnites, texte, chercher, choisir, fermer }: Props) {
  const cherche = useDeferredValue(texte);
  const assez = sansAccents(cherche).trim().length >= 2;
  const trouves = assez ? chercherAliments(cherche, perso) : [];

  return (
    <Panneau
      titre={titre}
      fermer={fermer}
      haut={
        <input
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          aria-label="Rechercher un aliment"
          placeholder="Riz, poulet, œuf…"
          value={texte}
          onChange={(e) => chercher(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="h-12 w-full rounded-lg border border-input bg-background px-3.5 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      }
    >
      <p role="status" className={trouves.length ? "sr-only" : "text-base text-muted-foreground"}>
        {trouves.length
          ? `${trouves.length} aliments trouvés`
          : assez
            ? "Aucun aliment trouvé. Essaie un mot plus simple."
            : `Tape au moins deux lettres pour chercher parmi ${ALIMENTS_LISTE.length} aliments courants (valeurs de la table Ciqual).`}
      </p>
      {trouves.length > 0 && (
        <ul className="-mt-ecran flex flex-col">
          {trouves.map((a) => (
            <li key={a.id} className="border-b last:border-b-0">
              <button
                type="button"
                onClick={() => choisir(a)}
                className="flex min-h-14 w-full flex-col justify-center rounded-md py-2.5 text-left text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="font-medium">{a.nom}</span>
                <span className="text-muted-foreground">{texteValeurs(a, poidsUnites)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panneau>
  );
}
