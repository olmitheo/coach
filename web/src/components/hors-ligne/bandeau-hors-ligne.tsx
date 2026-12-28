import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { nombreAEnvoyer } from "@/lib/horsligne/appliquer";
import { SUITE_ENVOI, texteEnvoi } from "@/lib/horsligne/texte-envoi";
import { useTelephone } from "@/lib/horsligne/use-compte";

function suivreReseau(prevenir: () => void) {
  window.addEventListener("online", prevenir);
  window.addEventListener("offline", prevenir);
  return () => {
    window.removeEventListener("online", prevenir);
    window.removeEventListener("offline", prevenir);
  };
}

/** Dit que l'écran montre la copie du téléphone, et de quand elle date */
export function BandeauHorsLigne({ compte, lueLe }: { compte: string; lueLe: string }) {
  const { file, attente } = useTelephone();
  const nombre = nombreAEnvoyer(file, compte);
  const reseau = useSyncExternalStore(suivreReseau, () => navigator.onLine, () => false);
  const quand = new Date(lueLe).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return (
    <section aria-label="Connexion" className="flex flex-col gap-3 rounded-carte border p-bloc text-base">
      <p>
        <strong className="font-semibold">{reseau ? "Connexion lente ou retrouvée." : "Tu es hors ligne."}</strong>{" "}
        Copie du {quand}.
      </p>
      {nombre > 0 && (
        <p role="status">
          <strong className="font-semibold">{texteEnvoi(nombre)}</strong> {SUITE_ENVOI[attente ?? "reseau"]}
        </p>
      )}
      <Button variant="outline" onClick={() => location.reload()}>Revenir en ligne</Button>
    </section>
  );
}
