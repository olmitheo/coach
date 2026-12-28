"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FormulaireEtape } from "@/components/installation/formulaire-etape";
import { useAujourdhui } from "@/lib/aujourdhui";
import { brouillonNeuf, etapesInstallation, finirInstallation, profilCalculable, type Brouillon, type Etape } from "@/lib/calculs/questions";
import { reponsesSurProfil } from "@/lib/calculs/reglages-profil";
import { relire } from "@/lib/donnees/changer-profil";
import { envoyer, type Demande } from "@/lib/donnees/envoyer";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";

/** Les questions, une par écran. Chaque écran est une étape de l'historique : le geste retour revient à la question d'avant. */
export function Installation({ donnees }: { donnees: DonneesProfil }) {
  const nouveau = !donnees.profil;
  const aujourdhui = useAujourdhui();
  const router = useRouter();
  const voulue = useSearchParams().get("etape");
  const [brouillon, setBrouillon] = useState<Brouillon>(donnees.profil ?? brouillonNeuf(donnees.garde));
  const [atteinte, setAtteinte] = useState(0); // la dernière étape où l'on a le droit d'être
  const [attente, setAttente] = useState(false);
  const [panne, setPanne] = useState<string | null>(null);

  const etapes = etapesInstallation(brouillon);
  const trouvee = etapes.indexOf(voulue as Etape);
  const position = trouvee > 0 && trouvee <= atteinte ? trouvee : 0;
  const etape = etapes[position];

  // À chaque nouvel écran : en haut, et le lecteur d'écran lit la question
  const precedente = useRef(etape);
  useEffect(() => {
    if (precedente.current === etape) return;
    precedente.current = etape;
    window.scrollTo(0, 0);
    document.getElementById("titre-etape")?.focus({ preventScroll: true });
  }, [etape]);

  if (!aujourdhui) return <div className="h-dvh" aria-hidden="true" />;

  function aller(suivante: Etape) {
    setPanne(null);
    window.history.pushState(null, "", `?etape=${suivante}`);
  }

  async function terminer() {
    if (!aujourdhui || !profilCalculable(brouillon)) return;
    setAttente(true);
    setPanne(null);
    const arreter = (erreur: string) => {
      setPanne(erreur);
      setAttente(false);
    };
    // Un autre appareil a pu changer le compte pendant les questions
    const relu = await relire(donnees.compte);
    if (typeof relu === "string") return arreter(relu);
    if (nouveau !== !relu.profil) return arreter("Ton compte a changé sur un autre appareil. Recharge la page.");
    const reponses = relu.profil ? reponsesSurProfil(brouillon, relu.profil) : brouillon;
    const fin = finirInstallation(reponses, relu, aujourdhui);
    const demandes: Demande[] = [
      { table: "profils", action: "poser", cle: "profil", valeur: fin.profil },
      { table: "profils", action: "poser", cle: "flamme", valeur: fin.flamme },
    ];
    if (fin.pesee) demandes.push({ table: "pesees", action: "poser", cle: fin.pesee.date, valeur: { kg: fin.pesee.kg } });
    const erreur = await envoyer(donnees.compte, demandes);
    if (erreur) return arreter(erreur);
    router.replace("/profil");
    router.refresh();
  }

  return (
    <FormulaireEtape
      key={etape}
      etape={etape}
      numero={position + 1}
      total={etapes.length - 1} // le récapitulatif n'est pas une question
      nouveau={nouveau}
      donnees={donnees}
      brouillon={brouillon}
      aujourdhui={aujourdhui}
      attente={attente}
      panne={panne}
      onBrouillon={setBrouillon}
      onRetour={position > 0 ? () => window.history.back() : undefined}
      onModifier={() => aller("objectif")}
      onContinuer={(suite) => {
        if (etape === "recap") return void terminer();
        setAtteinte(position + 1);
        aller(etapesInstallation(suite)[position + 1]);
      }}
    />
  );
}
