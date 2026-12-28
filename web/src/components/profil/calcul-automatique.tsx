import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { calculerPlan, depenseWhoopValable } from "@/lib/calculs/calories";
import { dateCourte } from "@/lib/calculs/dates";
import { fmt } from "@/lib/calculs/nombres";
import { poidsActuel } from "@/lib/calculs/poids";
import { useChangerProfil } from "@/lib/donnees/use-changer-profil";
import type { Pesee, Profil } from "@/lib/types";

type Props = { compte: string; profil: Profil; pesees: Pesee[]; aujourdhui: string };

/** Seulement si un objectif choisi ou un ajustement accepté remplace le calcul automatique */
export function CalculAutomatique({ compte, profil: p, pesees, aujourdhui }: Props) {
  const { attente, message, changer } = useChangerProfil(compte);
  const ajuste = p.depenseAjustee && calculerPlan(p, poidsActuel(p, pesees, aujourdhui).kg, aujourdhui).source === "ajustement";
  const retour = depenseWhoopValable(p, aujourdhui) ? "à la dépense Whoop" : p.depenseBracelet ? "à mon bracelet" : "à la formule";
  if (!p.cibleChoisie && !ajuste && !message.erreur && !message.succes) return null;

  return (
    <section aria-labelledby="titre-calcul" className="flex flex-col gap-3 rounded-lg bg-card p-4">
      <h2 id="titre-calcul" className="text-[15px] font-semibold">
        Calcul automatique
      </h2>
      {p.cibleChoisie && (
        <>
          <p className="text-[15px]">
            Depuis le {dateCourte(p.cibleChoisie.date)}, ton objectif est fixé à {fmt(p.cibleChoisie.kcal)} kcal par jour, avec le coach.
          </p>
          <Button variant="outline" disabled={attente} onClick={() => changer((x) => ({ ...x, cibleChoisie: undefined }), "Ton objectif est de nouveau calculé automatiquement.")}>
            Revenir au calcul automatique
          </Button>
        </>
      )}
      {ajuste && p.depenseAjustee && (
        <>
          <p className="text-[15px]">
            Depuis le {dateCourte(p.depenseAjustee.date)}, ta dépense est fixée à {fmt(p.depenseAjustee.kcal)} kcal par jour, d’après tes repas notés et l’évolution de ton poids.
          </p>
          <Button variant="outline" disabled={attente} onClick={() => changer((x) => ({ ...x, depenseAjustee: undefined }), "L’ajustement est retiré.")}>
            Revenir {retour}
          </Button>
        </>
      )}
      <MessageFormulaire {...message} />
    </section>
  );
}
