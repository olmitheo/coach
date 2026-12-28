import { useState } from "react";
import { Confirmation } from "@/components/confirmation";
import { Button } from "@/components/ui/button";
import type { Aliment } from "@/lib/types";

/** Un aliment créé par l'utilisateur : d'où il vient, le corriger, le supprimer */
export function MonAliment({ aliment, modifier, supprimer }: { aliment: Aliment; modifier: () => void; supprimer: () => void }) {
  const [question, setQuestion] = useState(false);
  const origine = aliment.origine === "off" ? "Open Food Facts" : aliment.origine ? "Recopié de l’étiquette" : "Ton aliment";
  return (
    <div>
      <p className="text-base text-muted-foreground">{aliment.marque ? `${aliment.marque} · ${origine}` : origine}</p>
      <div className="-ml-4 flex">
        <Button variant="link" onClick={modifier}>Modifier</Button>
        <Button variant="link" onClick={() => setQuestion(true)}>Supprimer</Button>
      </div>
      {question && (
        <Confirmation
          titre="Supprimer cet aliment ?"
          texte={`« ${aliment.nom} » ne sera plus proposé. Les repas où tu l’as déjà noté gardent leurs calories.`}
          oui="Supprimer"
          confirmer={supprimer}
          annuler={() => setQuestion(false)}
        />
      )}
    </div>
  );
}
