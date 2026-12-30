import { useState } from "react";
import { AutresRappels } from "@/components/aujourdhui/autres-rappels";
import { CarteRappel } from "@/components/aujourdhui/carte-rappel";
import { LigneInfo } from "@/components/aujourdhui/ligne-info";
import { ListeCourses } from "@/components/menus/liste-courses";
import { propositionAjustement } from "@/lib/calculs/ajustement";
import { jourSemaine, lundiDe } from "@/lib/calculs/dates";
import { fmt } from "@/lib/calculs/nombres";
import { infosParcours, pourquoiAjustement, rappelFlamme, rappelsParcours, type Rappel } from "@/lib/calculs/textes-rappels";
import { useCoursesVues } from "@/lib/donnees/use-courses-vues";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import { useMenus } from "@/lib/donnees/use-menus";
import { useEtapes } from "@/lib/etapes";
import type { CompteAffiche } from "@/lib/horsligne/use-compte";
import { listeCourses } from "@/lib/menus/courses";
import { demandeCourse } from "@/lib/menus/demandes";
import type { Flamme, Profil } from "@/lib/types";

type Props = { donnees: CompteAffiche; profil: Profil; flamme: Flamme; aujourdhui: string; rechargement?: boolean };

/**
 * Un seul rappel en grand à la fois ; les autres en lignes courtes. Rien à dire : rien d'affiché.
 * Chargés après le reste de l'accueil : les courses et le nouvel objectif ont besoin de la table des aliments.
 */
export function Rappels({ donnees, profil, flamme, aujourdhui, rechargement }: Props) {
  const { compte, pesees } = donnees;
  const lundi = lundiDe(aujourdhui);
  const jour = jourSemaine(aujourdhui);
  const menus = useMenus(jour === 0 ? donnees : null, aujourdhui); // le lundi : la liste de courses
  const { etape, avancer, remplacer, fermer } = useEtapes<{ lundi: string }>();
  const { message, enregistrer } = useEnregistrer(compte);
  const [choisi, setChoisi] = useState<Rappel["cle"] | null>(null);
  useCoursesVues(compte, !!etape, donnees.menus.coursesVues, aujourdhui);

  const articles = menus && menus.menus.mode !== "sans" && donnees.menus.coursesVues !== lundi ? listeCourses(menus.menus, lundi).length : 0;
  const ajustement = propositionAjustement({ profil, pesees, journal: donnees.journal, aliments: donnees.perso, derniereProposition: donnees.derniereProposition }, aujourdhui);
  const messageFlamme = rappelFlamme(flamme, aujourdhui);
  const rappels: Rappel[] = [
    ...rappelsParcours(profil, pesees, aujourdhui),
    ...(jour === 6 && donnees.bilanVu !== aujourdhui ? [{ cle: "bilan" as const, titre: "Ton bilan de la semaine est prêt", textes: [] }] : []),
    ...(articles ? [{ cle: "courses" as const, titre: "Liste de courses", textes: [`Ta liste de la semaine est prête : ${articles} article${articles > 1 ? "s" : ""}.`] }] : []),
    ...(ajustement ? [{ cle: "ajustement" as const, titre: "Nouvel objectif proposé", textes: [`${fmt(ajustement.nouvelleCible)} kcal par jour, au lieu de ${fmt(ajustement.ancienneCible)}.`, ...pourquoiAjustement(ajustement)] }] : []),
    ...(messageFlamme ? [messageFlamme] : []),
  ];
  const grand = rappels.find((r) => r.cle === choisi) ?? rappels[0];
  const autres = rappels.filter((r) => r !== grand);
  const infos = infosParcours(profil, pesees, aujourdhui);
  return (
    <>
      {grand && (
        <CarteRappel
          key={grand.cle} compte={compte} rappel={grand} pesees={pesees} ajustement={ajustement} aujourdhui={aujourdhui} rechargement={rechargement}
          voirCourses={() => avancer({ lundi })}
        />
      )}
      {autres.length > 0 && <AutresRappels rappels={autres} ouvrir={setChoisi} />}
      {infos.map((x) => <LigneInfo key={x.nom} info={x} />)}
      {etape && menus && (
        <ListeCourses
          d={menus} aujourdhui={aujourdhui} lundi={etape.lundi} changerSemaine={(l) => remplacer({ lundi: l })}
          cocher={(aliment, grammes) => void enregistrer([demandeCourse(etape.lundi, aliment, grammes)], "")} erreur={message.erreur} fermer={fermer}
        />
      )}
    </>
  );
}
