import { MessageFormulaire } from "@/components/message-formulaire";
import { AlerteAllergies } from "@/components/menus/alerte-allergies";
import { Panneau } from "@/components/panneau";
import { Button } from "@/components/ui/button";
import { ingredient } from "@/lib/menus/base";
import type { PlatPropose } from "@/lib/menus/semaine";
import { texteIngredient, texteTotalRecette } from "@/lib/menus/textes";
import type { DonneesMenus } from "@/lib/types";

type Props = {
  d: DonneesMenus;
  plat: PlatPropose;
  /** Absent : on lit seulement la recette */
  choisir?: () => void;
  attente?: boolean;
  erreur?: string;
  retour?: () => void;
  fermer: () => void;
};

export function PanneauRecette({ d, plat: { r, lignes }, choisir, attente, erreur, retour, fermer }: Props) {
  return (
    <Panneau titre={r.nom} retour={retour} fermer={fermer}>
      <p className="text-base text-muted-foreground">{texteTotalRecette(r, lignes)}</p>
      <AlerteAllergies profil={d.profil} />
      <section className="flex flex-col gap-2">
        <h3 className="text-lg font-semibold">Ingrédients, pesés crus</h3>
        <ul className="flex flex-col">
          {lignes.map((l) => (
            <li key={l.a} className="flex justify-between gap-3 border-b py-3 text-base last:border-b-0">
              <span className="min-w-0">{ingredient(l.a).nom}</span>
              <span className="shrink-0 font-semibold">{texteIngredient(d, l)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-lg font-semibold">Préparation</h3>
        {r.veille && <p className="text-base text-muted-foreground">À préparer la veille au soir.</p>}
        <ol className="flex list-decimal flex-col gap-3 pl-6 text-base leading-relaxed marker:text-muted-foreground">
          {r.etapes.map((e) => <li key={e}>{e}</li>)}
        </ol>
      </section>
      <MessageFormulaire erreur={erreur} />
      {choisir && <Button onClick={choisir} disabled={attente}>Choisir ce plat</Button>}
    </Panneau>
  );
}
