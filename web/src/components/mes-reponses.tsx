import { cn } from "cn";
import Link from "next/link";
import { LigneValeur } from "@/components/ligne-valeur";
import { Pli } from "@/components/pli";
import { buttonVariants } from "@/components/ui/button";
import { dateAvecAnnee } from "@/lib/calculs/detail";
import { fmt } from "@/lib/calculs/nombres";
import { objectifAvecPoids } from "@/lib/calculs/poids";
import { INTENSITES, JOURS, nomDuSport, OBJECTIFS, RYTHMES, SPORTS, TRAVAILS } from "@/lib/calculs/reglages";
import type { Profil } from "@/lib/types";

function texteSport(p: Profil) {
  if (p.sport === "0") return "Non";
  return [
    p.sportNom && nomDuSport(p.sportNom, p.sportAutre),
    SPORTS[p.sport].nom,
    p.sportNom === "Autre" && p.intensite && `intensité ${INTENSITES[p.intensite].nom.toLowerCase()}`,
  ].filter(Boolean).join(", ");
}

/** Les réponses données à l'installation */
export function MesReponses({ profil: p , lecture }: { profil: Profil; lecture?: boolean }) {
  const jours = JOURS.filter((j) => p.jours?.includes(j.id)).map((j) => j.nom.slice(0, 3).toLowerCase());
  const e = p.epreuve;
  const poidsVise = objectifAvecPoids(p) && p.poidsVise ? `${fmt(p.poidsVise, 1)} kg, rythme ${RYTHMES[p.rythme].nom.toLowerCase()}` : null;

  const lignes: [string, string | null | undefined][] = [
    ["Objectif", OBJECTIFS[p.objectif].nom],
    ["Sport visé", e && nomDuSport(e.sport, e.sportAutre)],
    ["Objectif précis", e?.but],
    ["Distance", e?.distance != null ? `${fmt(e.distance, e.distance % 1 ? 1 : 0)} km` : null],
    ["Date", e?.date && dateAvecAnnee(e.date)],
    ["Temps visé", e?.temps],
    ["Profil", `${p.sexe === "homme" ? "Homme" : "Femme"}, ${p.age} ans, ${p.taille} cm`],
    ["Travail", TRAVAILS[p.travail].nom],
    ["Sport pratiqué", texteSport(p)],
    ["Bracelet", p.depenseBracelet ? `${fmt(p.depenseBracelet)} kcal par jour` : "Non indiqué"],
    ["Poids visé", poidsVise],
    ["Séances", jours.length ? `${jours.length} par semaine : ${jours.join(", ")}` : "À choisir"],
  ];

  return (
    <section className="rounded-lg bg-card px-4 py-1.5">
      <Pli titre="Mes réponses" apercu={[OBJECTIFS[p.objectif].nom, poidsVise].filter(Boolean).join(" : ")}>
        <dl>
          {lignes.map(([nom, valeur]) => valeur && <LigneValeur key={nom} nom={nom} valeur={valeur} />)}
        </dl>
        {!lecture && (
          <Link href="/installation" className={cn(buttonVariants({ variant: "outline" }), "mb-2.5")}>
            Modifier mes réponses
          </Link>
        )}
      </Pli>
    </section>
  );
}
