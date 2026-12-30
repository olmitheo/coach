"use client";

import { Carte } from "@/components/carte";
import { LienReglages } from "@/components/sport/lien-reglages";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useCompte } from "@/lib/horsligne/use-compte";
import { NIVEAUX_SPORT } from "@/lib/sport/preferences";
import { texteMateriel } from "@/lib/sport/reglages";

/** Le sport en deux lignes, dans le Profil */
export function ResumeSport({ serveur }: { serveur: DonneesProfil }) {
  const profil = useCompte(serveur)?.profil;
  if (!profil) return <div className="h-40 rounded-carte bg-card" aria-hidden="true" />;
  const r = profil.sportReglages;
  return (
    <Carte titre="Mon sport">
      {r ? (
        <p className="text-base">
          {r.seances} séances par semaine · {texteMateriel(profil)}
          <span className="block text-muted-foreground">Muscu : {NIVEAUX_SPORT[r.niveauMuscu].nom.toLowerCase()} · Course : {NIVEAUX_SPORT[r.niveauCourse].nom.toLowerCase()}</span>
        </p>
      ) : (
        <p className="text-base">Règle tes séances pour que l’appli construise ta semaine.</p>
      )}
      <LienReglages>{r ? "Modifier mon sport" : "Régler mon sport"}</LienReglages>
    </Carte>
  );
}
