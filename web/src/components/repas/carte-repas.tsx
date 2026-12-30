import { useState } from "react";
import { Carte } from "@/components/carte";
import { AvisPlat } from "@/components/menus/avis-plat";
import type { EtapeMenu } from "@/components/menus/menus";
import { PlatPrevu } from "@/components/menus/plat-prevu";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Pli } from "@/components/pli";
import { LigneAliment } from "@/components/repas/ligne-aliment";
import { Button } from "@/components/ui/button";
import { trouverAliment } from "@/lib/aliments/catalogue";
import { fmt } from "@/lib/calculs/nombres";
import { jourMenu } from "@/lib/calculs/ranger-menus";
import { totalAliments } from "@/lib/calculs/repas";
import { texteMacros } from "@/lib/calculs/textes-repas";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import { repasEntame, repasPrevu } from "@/lib/menus/base";
import { demandeAvis, demandesCommePrevu, demandesQuantite, demandesRemettre, demandesRetirer, lignesAffichees, type LigneAffichee } from "@/lib/menus/demandes";
import { RECETTE_PAR_ID } from "@/lib/menus/recettes";
import type { DonneesMenus, JourMenu, LigneJournal, RepasId } from "@/lib/types";

type Props = {
  compte: string;
  d: DonneesMenus;
  jour: string;
  aujourdhui: string;
  repas: { id: RepasId; nom: string };
  /** Le repas à remplir maintenant : son bouton est mis en avant */
  suivant: boolean;
  /** Un jour ancien : rien ne se change */
  lecture?: boolean;
  ajouter: () => void;
  garderPlat: () => void;
  ouvrirMenu: (etape: EtapeMenu) => void;
};

export function CarteRepas({ compte, d, jour, aujourdhui, repas, suivant, lecture, ajouter, garderPlat, ouvrirMenu }: Props) {
  const { attente, message, enregistrer } = useEnregistrer(compte);
  const [retiree, setRetiree] = useState<{ ligne: LigneAffichee; avant?: JourMenu } | null>(null);
  const { menus, aliments: perso } = d;
  const lignes = lignesAffichees(d, jour, repas.id);
  const nomDe = (l: LigneJournal) => trouverAliment(l.alimentId, perso)?.nom ?? "Aliment supprimé";
  const total = totalAliments(lignes, "mange", perso);
  const notees = lignes.some((l) => l.notee);

  const plat = lecture ? null : repasPrevu(menus, jour, repas.id);
  const recette = plat && RECETTE_PAR_ID.get(plat.r);
  const entame = repasEntame(d, jour, repas.id);
  const commePrevu = !!plat && jour <= aujourdhui && lignes.some((l) => !l.notee);
  // Sans plat prévu : une idée, si le jour fait partie de la semaine préparée
  const idee = !lecture && !plat && !lignes.length && menus.mode !== "sans" && jour >= aujourdhui && !!jourMenu(menus, jour);
  const changer = () => ouvrirMenu({ menu: true, vue: "changer", jour, repas: repas.id, temps: "vite", graine: crypto.randomUUID() });

  function retirer(ligne: LigneAffichee) {
    const demandes = demandesRetirer(menus, jour, repas.id, ligne);
    const avant = demandes.some((x) => x.table === "menus_jours") ? jourMenu(menus, jour) : undefined;
    void enregistrer(demandes, "", () => setRetiree({ ligne, avant }));
  }

  return (
    <Carte titre={repas.nom}>
      {plat && recette && (
        <PlatPrevu
          plat={plat}
          recette={recette}
          ouvrirRecette={() => ouvrirMenu({ menu: true, vue: "recette", plat: { r: recette, lignes: plat.lignes } })}
          changer={entame || jour < aujourdhui ? undefined : changer}
        />
      )}
      {notees && (
        <div>
          <p className="text-2xl leading-tight font-semibold">
            {fmt(Math.round(total.kcal))} <span className="text-base font-normal text-muted-foreground">kcal</span>
          </p>
          <p className="text-base text-muted-foreground">{texteMacros(total)}</p>
        </div>
      )}
      {lignes.length > 0 && (
        <Pli titre={`Voir le détail · ${lignes.length} aliment${lignes.length > 1 ? "s" : ""}`} apercu={lignes.map(nomDe).join(", ")}>
          <ul className="flex flex-col">
            {lignes.map((l) => (
              <LigneAliment
                key={l.id}
                compte={compte}
                ligne={l}
                aliment={trouverAliment(l.alimentId, perso)}
                lecture={lecture}
                noter={(mange) => demandesQuantite(menus, jour, repas.id, l, mange)}
                retirer={() => retirer(l)}
              />
            ))}
          </ul>
          {!lecture && lignes.some((l) => l.mange) && (
            <Button variant="link" className="-ml-4 self-start" onClick={garderPlat}>Enregistrer comme plat</Button>
          )}
        </Pli>
      )}
      {lecture && !lignes.length && <p className="text-base text-muted-foreground">Rien de noté.</p>}
      {retiree && (
        <p role="status" className="flex items-center justify-between gap-2 text-base">
          <span className="min-w-0">{nomDe(retiree.ligne)} : retiré.</span>
          <Button
            variant="link"
            className="-mr-4"
            onClick={() => enregistrer(demandesRemettre(jour, repas.id, retiree.ligne, retiree.avant), "", () => setRetiree(null))}
          >
            Annuler
          </Button>
        </p>
      )}
      <MessageFormulaire erreur={message.erreur} />
      {plat && entame && <AvisPlat avis={menus.avis[plat.r] ?? 0} donner={(avis) => void enregistrer([demandeAvis(menus, plat.r, avis)], "")} />}
      {commePrevu && (
        <Button
          variant={suivant ? "default" : "outline"}
          disabled={attente}
          onClick={() => void enregistrer(demandesCommePrevu(d, jour, repas.id), "")}
          aria-label={`Mangé comme prévu : ${repas.nom.toLowerCase()}`}
        >
          Mangé comme prévu
        </Button>
      )}
      {!lecture && (
        <Button variant={suivant && !commePrevu ? "default" : "outline"} onClick={ajouter} aria-label={`Ajouter un aliment : ${repas.nom.toLowerCase()}`}>
          Ajouter
        </Button>
      )}
      {idee && <Button variant="link" onClick={changer} aria-label={`Idée de plat : ${repas.nom.toLowerCase()}`}>Idée de plat</Button>}
    </Carte>
  );
}
