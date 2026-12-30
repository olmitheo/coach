import { Carte } from "@/components/carte";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { jourSemaine } from "@/lib/calculs/dates";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import { quandMenus } from "@/lib/donnees/use-menus";
import { ingredient } from "@/lib/menus/base";
import { propositionsMenus } from "@/lib/menus/bilan";
import { demandesAjuster } from "@/lib/menus/demandes";
import { nomSansCuisson } from "@/lib/menus/placard";
import type { DonneesMenus } from "@/lib/types";

/** Le dimanche : un aliment souvent mangé en plus ou en moins que prévu. Une question à la fois. */
export function AjusterQuantites({ compte, d, aujourdhui }: { compte: string; d: DonneesMenus; aujourdhui: string }) {
  const { attente, message, enregistrer } = useEnregistrer(compte);
  const x = jourSemaine(aujourdhui) === 6 ? propositionsMenus(d, aujourdhui)[0] : undefined;
  if (!x) return null;
  const repondre = (oui: boolean) => void enregistrer(demandesAjuster(d, quandMenus(aujourdhui, "ajuster"), x, oui), "");
  const sens = x.plus ? "plus" : "moins";
  return (
    <Carte titre="Tes menus">
      <p className="text-base">
        {nomSansCuisson(ingredient(x.a).nom)} : {x.fois} fois sur {x.total}, tu en as mangé {sens} que prévu (environ {x.pourcent} % de {sens}).
      </p>
      <p className="text-base text-muted-foreground">On ajuste les prochains menus ? Les autres aliments compensent pour garder tes kcal.</p>
      <MessageFormulaire erreur={message.erreur} />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" disabled={attente} onClick={() => repondre(false)}>Non</Button>
        <Button variant="outline" disabled={attente} onClick={() => repondre(true)}>Ajuster</Button>
      </div>
    </Carte>
  );
}
