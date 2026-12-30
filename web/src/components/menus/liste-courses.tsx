import { MessageFormulaire } from "@/components/message-formulaire";
import { CaseAliment } from "@/components/menus/case-aliment";
import { ChoixRapide } from "@/components/menus/choix-rapide";
import { Panneau } from "@/components/panneau";
import { ajouterJours, dateCourte, lundiDe } from "@/lib/calculs/dates";
import { articlePris, listeCourses, texteCourses } from "@/lib/menus/courses";
import type { DonneesMenus } from "@/lib/types";

type Props = {
  d: DonneesMenus;
  aujourdhui: string;
  lundi: string;
  changerSemaine: (lundi: string) => void;
  /** grammes : la quantité prise. 0 : décoché. */
  cocher: (aliment: string, grammes: number) => void;
  erreur?: string;
  fermer: () => void;
};

/** Les courses d'une semaine. Cocher ne déplace rien : au magasin, chaque ligne reste à sa place. */
export function ListeCourses({ d, aujourdhui, lundi, changerSemaine, cocher, erreur, fermer }: Props) {
  const { semaines, courses } = d.menus;
  const cetteSemaine = lundiDe(aujourdhui);
  const choix = Object.keys(semaines).filter((l) => l >= cetteSemaine).sort().map((l) => ({ id: l, nom: l === cetteSemaine ? "Cette semaine" : "Semaine prochaine" }));
  const pris = courses[lundi] ?? {};
  const liste = listeCourses(d.menus, lundi);
  const reste = liste.filter((x) => !articlePris(pris[x.a], x.g)).length;
  const debut = Object.keys(semaines[lundi] ?? {}).sort()[0] ?? lundi;

  return (
    <Panneau titre="Liste de courses" fermer={fermer}>
      {choix.length > 1 && <ChoixRapide nom="semaine" legende="Semaine" options={choix} valeur={lundi} changer={changerSemaine} />}
      <div className="flex flex-col gap-1 text-base">
        <p role="status" className="text-lg font-semibold">
          {reste ? `${reste} article${reste > 1 ? "s" : ""} à prendre` : liste.length ? "Tout est pris" : "Rien à acheter"}
        </p>
        <p className="text-muted-foreground">Repas prévus du {dateCourte(debut)} au {dateCourte(ajouterJours(lundi, 6))}, pour une personne.</p>
      </div>
      <MessageFormulaire erreur={erreur} />
      <ul className="flex flex-col">
        {liste.map((x) => {
          const assez = articlePris(pris[x.a], x.g);
          return (
            <CaseAliment
              key={x.a}
              nom={x.nom}
              detail={pris[x.a] && !assez ? `Déjà pris : ${texteCourses(d, x.a, pris[x.a])}` : undefined}
              quantite={texteCourses(d, x.a, x.g)}
              coche={assez}
              changer={(oui) => cocher(x.a, oui ? x.g : 0)}
            />
          );
        })}
      </ul>
    </Panneau>
  );
}
