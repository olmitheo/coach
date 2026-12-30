import { useState, type FormEvent } from "react";
import { Champ } from "@/components/champ";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Panneau } from "@/components/panneau";
import { Button } from "@/components/ui/button";
import { erreurProduit, remarquesValeurs, type Produit, type TypeProduit } from "@/lib/aliments/produit";
import { lireNombre } from "@/lib/calculs/nombres";

const TYPES: Record<TypeProduit, string> = { aliment: "Aliment", boisson: "Boisson", complement: "Complément" };
const PORTIONS: Record<TypeProduit, { libelle: string; exemple: string }> = {
  aliment: { libelle: "Une portion", exemple: "40" },
  boisson: { libelle: "Une portion ou une canette", exemple: "330" },
  complement: { libelle: "Taille d’une dose", exemple: "30" },
};
const enTexte = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

type Props = {
  titre: string;
  depart: Produit;
  bouton: string;
  attente: boolean;
  erreur?: string;
  valider: (p: Produit) => void;
  retour: () => void;
  fermer: () => void;
};

/** La fiche d'un aliment à créer ou à corriger, recopiée de l'étiquette */
export function FormulaireProduit({ titre, depart, bouton, attente, erreur, valider, retour, fermer }: Props) {
  const [saisie, setSaisie] = useState({
    nom: depart.nom, marque: depart.marque, kcal: enTexte(depart.kcal), p: enTexte(depart.p), g: enTexte(depart.g), l: enTexte(depart.l),
    portion: enTexte(depart.portion),
  });
  const [type, setType] = useState(depart.type);
  const [probleme, setProbleme] = useState<string>();
  const mesure = type === "boisson" ? "ml" : "g";
  const valeurs = { kcal: lireNombre(saisie.kcal), p: lireNombre(saisie.p), g: lireNombre(saisie.g), l: lireNombre(saisie.l) };
  // Rien à dire tant que rien n'est tapé
  const remarques = Object.values(valeurs).some((v) => v !== null) ? remarquesValeurs({ ...valeurs, depuisKj: depart.depuisKj && valeurs.kcal === depart.kcal }, type) : [];

  const champ = (cle: keyof typeof saisie) => ({
    value: saisie[cle],
    autoComplete: "off",
    onChange: (e: { target: { value: string } }) => {
      setSaisie({ ...saisie, [cle]: e.target.value });
      setProbleme(undefined);
    },
  });
  const chiffre = (cle: keyof typeof saisie) => ({ ...champ(cle), inputMode: "decimal" as const });

  function envoyer(evenement: FormEvent) {
    evenement.preventDefault();
    if (attente) return;
    const illisible = [saisie.kcal, saisie.p, saisie.g, saisie.l, saisie.portion].some((t) => t.trim() && lireNombre(t) === null);
    const produit: Produit = { ...depart, ...valeurs, type, nom: saisie.nom.trim(), marque: saisie.marque.trim(), portion: lireNombre(saisie.portion) };
    const refus = illisible ? "Un nombre n’est pas lisible. Exemple : 12,5" : erreurProduit(produit);
    if (refus) setProbleme(refus);
    else valider(produit);
  }

  return (
    <Panneau titre={titre} retour={retour} fermer={fermer}>
      {depart.absent && (
        <p role="status" className="text-base">Ce produit n’est pas dans Open Food Facts. Recopie l’étiquette : il sera reconnu au prochain scan.</p>
      )}
      <form noValidate onSubmit={envoyer} className="flex flex-col gap-ecran">
        <Champ nom="nom" libelle="Nom" aide="Précise cru ou cuit si ça compte." maxLength={80} {...champ("nom")} />
        <Champ nom="marque" libelle="Marque" facultatif maxLength={60} {...champ("marque")} />
        <fieldset>
          <legend className="mb-2 text-base font-medium">Type</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TYPES) as TypeProduit[]).map((t) => (
              <label
                key={t}
                className="flex min-h-11 cursor-pointer items-center rounded-lg border border-input px-3.5 text-base has-checked:border-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
              >
                <input type="radio" name="type" value={t} checked={t === type} onChange={() => setType(t)} className="sr-only" />
                {TYPES[t]}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-bloc">
          <legend className="mb-2 text-base font-medium">Pour 100 {mesure}, comme sur l’étiquette</legend>
          <div className="grid grid-cols-2 gap-bloc">
            <Champ nom="kcal" libelle="Calories" unite="kcal" {...chiffre("kcal")} />
            <Champ nom="proteines" libelle="Protéines" unite="g" {...chiffre("p")} />
            <Champ nom="glucides" libelle="Glucides" unite="g" {...chiffre("g")} />
            <Champ nom="lipides" libelle="Lipides" unite="g" {...chiffre("l")} />
          </div>
          {depart.origine === "off" && !depart.sorte && (
            <p className="text-base text-muted-foreground">Valeurs d’Open Food Facts, remplies par ses utilisateurs. Compare avec l’étiquette.</p>
          )}
        </fieldset>
        <Champ
          nom="portion"
          libelle={PORTIONS[type].libelle}
          facultatif={type !== "complement"}
          unite={mesure}
          placeholder={PORTIONS[type].exemple}
          aide={depart.portionTexte && `Sur le paquet : ${depart.portionTexte}`}
          {...chiffre("portion")}
        />
        {remarques.length > 0 && (
          <div role="status" className="rounded-carte border p-bloc text-base">
            <p className="font-semibold">Vérifie avec l’étiquette</p>
            <ul className="list-disc pl-5">{remarques.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        )}
        <MessageFormulaire erreur={probleme ?? erreur} />
        <Button type="submit" disabled={attente}>{attente ? "Un instant…" : bouton}</Button>
      </form>
    </Panneau>
  );
}
