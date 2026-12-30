import { useDeferredValue, useMemo, useState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { CaseAliment } from "@/components/menus/case-aliment";
import { Panneau } from "@/components/panneau";
import { ChampRecherche } from "@/components/repas/champ-recherche";
import { Button } from "@/components/ui/button";
import { sansAccents } from "@/lib/aliments/recherche";
import { alimentsPlacard, type AlimentPlacard } from "@/lib/menus/placard";
import type { DonneesMenus } from "@/lib/types";

const LIMITE = 60;
type Props = {
  d: DonneesMenus;
  cocher: (aliment: string, maison: boolean) => void;
  proposer: () => void;
  erreur?: string;
  fermer: () => void;
};

/** Ce qu'il y a à la maison */
export function MonPlacard({ d: { aliments, menus: { placard } }, cocher, proposer, erreur, fermer }: Props) {
  const tous = useMemo(() => alimentsPlacard(aliments), [aliments]);
  const [texte, setTexte] = useState("");
  // Les deux groupes sont rangés à l'ouverture et à chaque recherche : cocher ne déplace pas la ligne sous le doigt
  const [ranges, setRanges] = useState(placard);
  const cherche = sansAccents(useDeferredValue(texte)).trim();
  const trouves = cherche.length >= 2 ? tous.filter((a) => cherche.split(/\s+/).every((mot) => a.mots.includes(mot))) : null;

  const cases = (liste: AlimentPlacard[]) => (
    <ul className="flex flex-col">
      {liste.map((a) => <CaseAliment key={a.id} nom={a.nom} coche={placard.includes(a.id)} changer={(oui) => cocher(a.id, oui)} />)}
    </ul>
  );
  const groupe = (titre: string, liste: AlimentPlacard[]) =>
    liste.length > 0 && (
      <section className="flex flex-col gap-2">
        <h3 className="text-lg font-semibold">{titre}</h3>
        {cases(liste)}
      </section>
    );

  return (
    <Panneau
      titre="Avec ce que j’ai"
      fermer={fermer}
      haut={
        <ChampRecherche
          libelle="Rechercher un aliment"
          exemple="Riz, poulet, œuf…"
          texte={texte}
          chercher={(t) => {
            setTexte(t);
            setRanges(placard);
          }}
        />
      }
    >
      <p className="text-base text-muted-foreground">Coche ce que tu as à la maison. C’est gardé pour la prochaine fois.</p>
      <Button onClick={proposer} disabled={!placard.length}>
        {placard.length ? `Proposer des plats (${placard.length} aliment${placard.length > 1 ? "s" : ""})` : "Proposer des plats"}
      </Button>
      <MessageFormulaire erreur={erreur} />
      {trouves ? (
        <>
          <p role="status" className={trouves.length && trouves.length <= LIMITE ? "sr-only" : "text-base text-muted-foreground"}>
            {!trouves.length ? "Aucun aliment trouvé." : trouves.length > LIMITE ? `Les ${LIMITE} premiers sur ${trouves.length} : précise ta recherche.` : `${trouves.length} aliments trouvés`}
          </p>
          {cases(trouves.slice(0, LIMITE))}
        </>
      ) : (
        <>
          {groupe("À la maison", tous.filter((a) => ranges.includes(a.id)))}
          {groupe("Utilisés dans les recettes", tous.filter((a) => a.recette && !ranges.includes(a.id)))}
        </>
      )}
    </Panneau>
  );
}
