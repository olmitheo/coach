"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Panneau } from "@/components/panneau";
import { LigneReglage } from "@/components/sport/reglages/ligne-reglage";
import { PanneauProfil, type ReglageProfil } from "@/components/sport/reglages/panneau-profil";
import { PanneauReferences } from "@/components/sport/reglages/panneau-references";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAujourdhui } from "@/lib/aujourdhui";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useChangerProfil } from "@/lib/donnees/use-changer-profil";
import { useEtapes } from "@/lib/etapes";
import { useCompte } from "@/lib/horsligne/use-compte";
import { NIVEAUX_SPORT } from "@/lib/sport/preferences";
import { donneesSport } from "@/lib/sport/ranger-sport";
import { avecReglages, reglagesDeDepart, texteMateriel, textePreferences, texteReferences } from "@/lib/sport/reglages";

type Etape = ReglageProfil | "references";
const ENREGISTRE = "Enregistré. Ta semaine en tient compte.";

/** Une liste courte ; chaque réglage s'ouvre dans son panneau. serveur : la lecture du compte, sinon la copie du téléphone. */
export function ReglagesSport({ serveur, rechargement }: { serveur?: DonneesProfil; rechargement?: boolean }) {
  const router = useRouter();
  const aujourdhui = useAujourdhui();
  const donnees = useCompte(serveur);
  const { attente, message, changer, effacerMessage } = useChangerProfil(donnees?.compte ?? "");
  const { etape, avancer, fermer } = useEtapes<Etape>();
  const [referencesNotees, setReferencesNotees] = useState(false);
  if (!aujourdhui || !donnees?.profil) return <div className="h-96 rounded-carte bg-card" aria-hidden="true" />;

  const regle = !!donnees.profil.sportReglages;
  // Rien n'est réglé : on montre des réglages de départ, enregistrés avec le premier choix
  const reglages = donnees.profil.sportReglages ?? reglagesDeDepart(donnees.profil);
  const profil = { ...donnees.profil, sportReglages: reglages };
  const d = donneesSport(profil, donnees.sport);
  const bloques = reglages.exclus?.length ?? 0;
  const [muscu, course] = [NIVEAUX_SPORT[reglages.niveauMuscu].nom, NIVEAUX_SPORT[reglages.niveauCourse].nom];
  const lignes: Record<Etape, { nom: string; valeur: string }> = {
    seances: { nom: "Séances par semaine", valeur: String(reglages.seances) },
    materiel: { nom: "Matériel", valeur: texteMateriel(profil) },
    niveaux: { nom: "Niveaux", valeur: muscu === course ? muscu : `Muscu : ${muscu.toLowerCase()} · Course : ${course.toLowerCase()}` },
    references: { nom: "Charges et allures", valeur: texteReferences(d) },
    preferences: { nom: "Préférences", valeur: textePreferences(profil) },
    exercices: { nom: "Exercices bloqués", valeur: bloques ? `${bloques} exercice${bloques > 1 ? "s" : ""}` : "Aucun" },
  };
  const ouvrir = (e: Etape) => {
    effacerMessage();
    setReferencesNotees(false);
    avancer(e);
  };
  const Lien = rechargement ? "a" : Link;

  return (
    <div className="flex flex-col gap-ecran">
      {!regle && <p className="text-base">Voici des réglages de départ. Corrige ce qui ne va pas, puis crée ta semaine.</p>}
      <ul className="rounded-carte bg-card px-carte py-2 shadow-carte">
        {(Object.keys(lignes) as Etape[]).map((e) => <LigneReglage key={e} {...lignes[e]} ouvrir={() => ouvrir(e)} />)}
      </ul>
      {!etape && <MessageFormulaire {...(referencesNotees ? { succes: ENREGISTRE } : message)} />}
      {regle ? (
        <Lien href="/sport" className={buttonVariants()}>Voir ma semaine</Lien>
      ) : (
        <Button disabled={attente} onClick={() => changer((p) => avecReglages(p, {}, aujourdhui), "Ta semaine est prête.", () => router.push("/sport"))}>
          {attente ? "Un instant…" : "Créer ma semaine"}
        </Button>
      )}
      {etape && (
        <Panneau key={etape} titre={lignes[etape].nom} fermer={fermer}>
          {etape === "references" ? (
            <PanneauReferences
              compte={donnees.compte} d={d} lignes={donnees.sport.references} niveau={reglages.niveauMuscu} aujourdhui={aujourdhui}
              fini={(change) => {
                setReferencesNotees(change);
                fermer();
              }}
            />
          ) : (
            <PanneauProfil
              reglage={etape} profil={profil} reglages={reglages} aujourdhui={aujourdhui} attente={attente} erreur={message.erreur}
              changer={(changement) => void changer(changement, ENREGISTRE, fermer)}
            />
          )}
        </Panneau>
      )}
    </div>
  );
}
