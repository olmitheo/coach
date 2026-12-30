import { MessageFormulaire } from "@/components/message-formulaire";
import { Panneau } from "@/components/panneau";
import { BoutonScanner } from "@/components/repas/bouton-scanner";
import { ListeAliments, type ActionsListe } from "@/components/repas/liste-aliments";
import { Button } from "@/components/ui/button";
import { SORTES_COMPLEMENTS } from "@/lib/aliments/produit";
import type { Aliment } from "@/lib/types";

type Props = ActionsListe & { perso: Aliment[]; erreur?: string; creer: (sorte: string, nom: string) => void; scanner: () => void; retour: () => void; fermer: () => void };

/** Les compléments : pas de valeurs toutes faites, elles changent selon la marque */
export function ChoixComplement({ perso, erreur, creer, scanner, retour, fermer, ...actions }: Props) {
  return (
    <Panneau titre="Compléments" retour={retour} fermer={fermer}>
      <MessageFormulaire erreur={erreur} />
      <ListeAliments titre="Mes compléments" aliments={perso.filter((a) => a.type === "complement" && !a.supprime)} {...actions} />
      <section aria-labelledby="nouveau-complement" className="flex flex-col gap-bloc">
        <h3 id="nouveau-complement" className="text-base font-semibold">Nouveau complément</h3>
        <p className="text-base text-muted-foreground">Les valeurs changent selon la marque : scanne le produit ou recopie l’étiquette. Tu ne le fais qu’une fois.</p>
        <BoutonScanner scanner={scanner} />
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(SORTES_COMPLEMENTS).map(([sorte, nom]) => (
            <Button key={sorte} variant="outline" onClick={() => creer(sorte, sorte === "autre" ? "" : nom)}>{nom}</Button>
          ))}
        </div>
      </section>
    </Panneau>
  );
}
