import { CalendarDays } from "lucide-react";
import { AlerteAllergies } from "@/components/menus/alerte-allergies";
import { Button } from "@/components/ui/button";
import { ajouterJours } from "@/lib/calculs/dates";
import { repasPrevu } from "@/lib/menus/base";
import { RECETTE_PAR_ID } from "@/lib/menus/recettes";
import type { DonneesMenus } from "@/lib/types";

type Props = { d: DonneesMenus; jour: string; aujourdhui: string; ouvrirSemaine: () => void };

/** Au-dessus des repas : la semaine prévue, et ce qu'il faut préparer ce soir */
export function AccesMenus({ d, jour, aujourdhui, ouvrirSemaine }: Props) {
  const demain = jour === aujourdhui ? RECETTE_PAR_ID.get(repasPrevu(d.menus, ajouterJours(jour, 1), "petitdej")?.r ?? "") : undefined;
  return (
    <div className="flex flex-col gap-bloc">
      <Button variant="outline" onClick={ouvrirSemaine}>
        <CalendarDays aria-hidden="true" className="size-5" />
        {d.menus.mode === "sans" ? "Menus" : "Ma semaine"}
      </Button>
      <AlerteAllergies profil={d.profil} />
      {demain?.veille && <p className="text-base text-muted-foreground">À préparer ce soir pour demain matin : {demain.nom}.</p>}
    </div>
  );
}
