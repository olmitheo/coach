import { CalendarDays, Refrigerator, ShoppingBasket } from "lucide-react";
import { AlerteAllergies } from "@/components/menus/alerte-allergies";
import { Button } from "@/components/ui/button";
import { ajouterJours } from "@/lib/calculs/dates";
import { repasPrevu } from "@/lib/menus/base";
import { RECETTE_PAR_ID } from "@/lib/menus/recettes";
import type { DonneesMenus } from "@/lib/types";

type Props = { d: DonneesMenus; jour: string; aujourdhui: string; ouvrir: (vue: "semaine" | "courses" | "placard") => void };

/** Au-dessus des repas : la semaine prévue, les courses, le placard, et ce qu'il faut préparer ce soir */
export function AccesMenus({ d, jour, aujourdhui, ouvrir }: Props) {
  const actifs = d.menus.mode !== "sans";
  const demain = jour === aujourdhui ? RECETTE_PAR_ID.get(repasPrevu(d.menus, ajouterJours(jour, 1), "petitdej")?.r ?? "") : undefined;
  return (
    <div className="flex flex-col gap-bloc">
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => ouvrir("semaine")}>
          <CalendarDays aria-hidden="true" className="size-5" />
          {actifs ? "Ma semaine" : "Menus"}
        </Button>
        {actifs && (
          <Button variant="outline" onClick={() => ouvrir("courses")}>
            <ShoppingBasket aria-hidden="true" className="size-5" />
            Courses
          </Button>
        )}
        {jour === aujourdhui && (
          <Button variant="outline" className="last:odd:col-span-2" onClick={() => ouvrir("placard")}>
            <Refrigerator aria-hidden="true" className="size-5" />
            Avec ce que j’ai
          </Button>
        )}
      </div>
      <AlerteAllergies profil={d.profil} />
      {demain?.veille && <p className="text-base text-muted-foreground">À préparer ce soir pour demain matin : {demain.nom}.</p>}
    </div>
  );
}
