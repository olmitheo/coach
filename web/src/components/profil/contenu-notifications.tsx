import { Carte } from "@/components/carte";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Pli } from "@/components/pli";
import { ChoixRappels } from "@/components/profil/choix-rappels";
import { Button } from "@/components/ui/button";
import { reglagesRappels } from "@/lib/notifications/reglages";
import { useNotifications } from "@/lib/notifications/use-notifications";
import type { Profil } from "@/lib/types";

/** Activer les rappels sur ce téléphone, puis choisir lesquels */
export function ContenuNotifications({ compte, profil }: { compte: string; profil: Profil }) {
  const { ici, attente, message, activer, desactiver, essayer, regler } = useNotifications(compte);
  const reglages = reglagesRappels(profil);
  return (
    <Carte titre="Rappels">
      <p className="text-base text-muted-foreground">
        {ici === "impossible" ? "Sur iPhone, les rappels marchent seulement dans l’appli installée sur l’écran d’accueil (iOS 16.4 ou plus récent)."
          : ici === "bloque" ? "Les notifications de Coach sont bloquées. Pour les autoriser : Réglages de l’iPhone, Notifications, Coach."
          : ici === "allume" ? "Activés sur ce téléphone."
          : "Une notification pour ce qui n’est pas encore noté. Au plus 3 par jour, jamais entre 22 h et 8 h."}
      </p>
      <MessageFormulaire {...message} />
      {ici === "eteint" && <Button variant="outline" disabled={attente} onClick={activer}>{attente ? "Un instant…" : "Activer les rappels"}</Button>}
      {(reglages.active || ici === "allume") && (
        <Pli titre="Choisir mes rappels" apercu="Au plus 3 par jour, jamais la nuit">
          <ChoixRappels key={JSON.stringify(reglages)} reglages={reglages} attente={attente} enregistrer={regler} />
        </Pli>
      )}
      {ici === "allume" && (
        <>
          <Button variant="outline" disabled={attente} onClick={essayer}>Envoyer un essai</Button>
          <Button variant="ghost" disabled={attente} onClick={desactiver}>Désactiver sur ce téléphone</Button>
        </>
      )}
    </Carte>
  );
}
