import { useState } from "react";
import { Champ } from "@/components/champ";
import { Button } from "@/components/ui/button";
import { enGrammes, enMesure, texteMesure, textePoidsUnite, type Portion } from "@/lib/aliments/catalogue";
import { lireNombre } from "@/lib/calculs/nombres";

/** « 1 œuf ≈ 50 g · Modifier » : le poids d'une unité, corrigé une fois pour toutes. À afficher avec une « key » par unité. */
export function PoidsUnite({ unite, changer }: { unite: Portion; changer: (g: number) => void }) {
  const [poids, setPoids] = useState<string | null>(null); // null : pas en train de modifier
  const [erreur, setErreur] = useState(false);
  const d = unite.densite;

  if (poids === null)
    return (
      <p className="flex items-center justify-between gap-2 text-base text-muted-foreground">
        <span className="min-w-0">
          {textePoidsUnite(unite)}
          {unite.g !== unite.gDefaut && (d ? " (ta mesure)" : " (ton poids)")}
        </span>
        <Button variant="link" className="-mr-4" onClick={() => setPoids(String(enMesure(unite.g, d)).replace(".", ","))}>Modifier</Button>
      </p>
    );

  function enregistrer() {
    const valeur = lireNombre(poids);
    if (!valeur || valeur <= 0 || valeur > 2000) return setErreur(true);
    changer(enGrammes(valeur, d));
    setPoids(null);
  }
  return (
    <div className="flex flex-col gap-bloc rounded-carte border p-bloc">
      <Champ
        nom="poids-unite"
        libelle={`${d ? "Contenance" : "Poids"} d’1 ${unite.un}`}
        unite={d ? "ml" : "g"}
        inputMode="decimal"
        autoComplete="off"
        autoFocus
        value={poids}
        aide={erreur ? "Entre 1 et 2000." : undefined}
        aria-invalid={erreur}
        onChange={(e) => {
          setPoids(e.target.value);
          setErreur(false);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault(); // ne pas ajouter l'aliment
          enregistrer();
        }}
      />
      <div className="flex flex-col gap-2">
        <Button variant="secondary" onClick={enregistrer}>Garder ce poids</Button>
        <Button variant="outline" onClick={() => { changer(unite.gDefaut); setPoids(null); }}>Remettre {texteMesure(unite.gDefaut, d)}</Button>
      </div>
    </div>
  );
}
