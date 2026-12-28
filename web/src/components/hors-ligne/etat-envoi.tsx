"use client";

import { Button } from "@/components/ui/button";
import { nombreAEnvoyer } from "@/lib/horsligne/appliquer";
import { oublierAvis } from "@/lib/horsligne/magasin";
import { SUITE_ENVOI, texteEnvoi } from "@/lib/horsligne/texte-envoi";
import { useTelephone } from "@/lib/horsligne/use-compte";

/** « 2 modifications à envoyer » (déjà dit par le bandeau hors ligne), ou ce qui n'a pas pu être gardé */
export function EtatEnvoi({ horsLigne = false }: { horsLigne?: boolean }) {
  const { copie, file, attente } = useTelephone();
  if (!copie) return null;
  const miennes = file.filter((e) => e.compte === copie.compte);
  const nombre = nombreAEnvoyer(file, copie.compte);
  const ignorees = miennes.filter((e) => e.etat === "ignoree").length;
  const refusees = miennes.filter((e) => e.etat === "refusee").length;

  return (
    <>
      {nombre > 0 && attente && !horsLigne && (
        <div role="status" className="rounded-carte border p-bloc text-base">
          <strong className="font-semibold">{texteEnvoi(nombre)}</strong> {SUITE_ENVOI[attente]}
        </div>
      )}
      {ignorees + refusees > 0 && (
        <div role="alert" className="flex flex-col gap-3 rounded-carte border p-bloc text-base">
          <p>
            {ignorees > 0
              ? "Une modification n’a pas été gardée : un changement plus récent existait déjà. Si ça se répète, vérifie l’heure de ton téléphone."
              : "Une modification n’a pas pu être enregistrée. Vérifie-la, puis recommence."}
          </p>
          <Button variant="outline" onClick={() => oublierAvis(copie.compte)}>Compris</Button>
        </div>
      )}
    </>
  );
}
