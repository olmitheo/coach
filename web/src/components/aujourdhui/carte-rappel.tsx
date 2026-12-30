import Link from "next/link";
import { Carte } from "@/components/carte";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button, buttonVariants } from "@/components/ui/button";
import { accepterAjustement, type PropositionAjustement } from "@/lib/calculs/ajustement";
import { parcoursActif } from "@/lib/calculs/etapes";
import { commencerMaintien, majParcours, nouvellePhase, reprendreMaintenant, resterACePoids } from "@/lib/calculs/parcours";
import type { Rappel } from "@/lib/calculs/textes-rappels";
import { garder } from "@/lib/donnees/garder";
import { useChangerProfil } from "@/lib/donnees/use-changer-profil";
import type { Parcours, Pesee, Profil } from "@/lib/types";

type Props = {
  compte: string; rappel: Rappel; pesees: Pesee[]; ajustement: PropositionAjustement | null; aujourdhui: string;
  /** Hors ligne, quitter la page doit la recharger */
  rechargement?: boolean;
  voirCourses: () => void;
};

/** Le rappel affiché en grand. Une réponse qui change le profil demande Internet, comme un réglage. */
export function CarteRappel({ compte, rappel, pesees, ajustement, aujourdhui, rechargement, voirCourses }: Props) {
  const { attente, message, changer } = useChangerProfil(compte);
  const Lien = rechargement ? "a" : Link;
  // Le profil relu est d'abord amené à aujourd'hui, comme celui de l'écran
  const profil = (suite: (p: Profil) => Profil, apres?: () => void) => void changer((p) => suite(majParcours({ profil: p, pesees }, aujourdhui).profil), "", apres);
  const parcours = (suite: (p: Profil & { parcours: Parcours }) => Profil) => profil((p) => (parcoursActif(p) ? suite(p) : p));
  const repondu = () => void garder(compte, [{ table: "profils", action: "poser", cle: "derniereProposition", valeur: aujourdhui }]);
  const bouton = (texte: string, faire: () => void) => <Button variant="outline" disabled={attente} onClick={faire}>{texte}</Button>;
  const lien = (texte: string, href: string) => <Lien href={href} className={buttonVariants({ variant: "outline" })}>{texte}</Lien>;

  function reponses() {
    switch (rappel.cle) {
      case "pause": return bouton("Reprendre maintenant", () => profil((p) => reprendreMaintenant(p, aujourdhui).profil));
      case "atteint": return (
        <>
          {bouton("Rester à ce poids", () => profil((p) => resterACePoids(p, pesees, aujourdhui).profil))}
          {lien("Choisir un nouvel objectif", "/installation")}
          {lien("Faire une pause", "/profil")}
        </>
      );
      case "palier": return bouton("Merci !", () => parcours((p) => ({ ...p, parcours: { ...p.parcours, felicitation: null } })));
      case "phase": return (
        <>
          <div className="grid grid-cols-2 gap-2">
            {bouton("1 semaine", () => parcours((p) => commencerMaintien(p, 1, aujourdhui).profil))}
            {bouton("2 semaines", () => parcours((p) => commencerMaintien(p, 2, aujourdhui).profil))}
          </div>
          {bouton("Non merci, je continue", () => parcours((p) => nouvellePhase(p, pesees, aujourdhui, aujourdhui).profil))}
        </>
      );
      case "nouvellePhase": return bouton("Compris", () => parcours((p) => ({ ...p, parcours: { ...p.parcours, nouvellePhaseVue: true } })));
      case "bilan": return lien("Voir le bilan", "/bilan");
      case "courses": return bouton("Voir la liste", voirCourses);
      case "ajustement": return ajustement && (
        <div className="grid grid-cols-2 gap-2">
          {bouton("Plus tard", repondu)}
          {bouton("Accepter", () => profil((p) => accepterAjustement(p, ajustement.nouvelleDepense, aujourdhui), repondu))}
        </div>
      );
      case "flamme": return null;
    }
  }
  return (
    <Carte titre={rappel.titre}>
      {rappel.textes.map((t) => <p key={t} className="text-base">{t}</p>)}
      <MessageFormulaire erreur={message.erreur} />
      <div className="flex flex-col gap-2 empty:hidden">{reponses()}</div>
    </Carte>
  );
}
