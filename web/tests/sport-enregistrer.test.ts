import { describe, expect, it } from "vitest";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import { enregistrerSeance } from "@/lib/sport/enregistrer";
import { changementsPlan, photoPlan, reorganiser } from "@/lib/sport/semaine";
import type { Seance } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { inventerSportif, NOMBRE_SPORTIFS } from "./sport-invente";

const NOMBRE = NOMBRE_SPORTIFS;
const ancien = new AncienMoteur();
const MOMENT = { jour: "2026-12-28", heure: 9 };

describe(`sport : mêmes résultats sur ${NOMBRE} sportifs inventés`, () => {
  it("réorganiser, enregistrer une séance, voir ce qui a changé", () => {
    ancien.calculer({}, MOMENT, "(conseilDouleur = () => {}, motApresSeance = () => {}, nouvelId = () => 'nouvelle', 0)");
    let records = 0;
    for (let g = 1; g <= NOMBRE; g += 1) {
      const { donnees: d, moment } = inventerSportif(g);
      const auj = moment.jour;
      const lundi = lundiDe(auj);
      memeResultat(`réorganiser ${g}`, ancien.calculer(d, moment, "[-7, 0, 7].map((n) => { const avant = JSON.stringify(etat.plansSport); adaptation(); reorganiser(ajouterJours(args, n)); const r = etat.plansSport; etat.plansSport = JSON.parse(avant); return r; })", lundi),
        [-7, 0, 7].map((n) => reorganiser(d, auj, ajouterJours(lundi, n))));
      const photo = photoPlan({ ...d, tournois: [] }, auj);
      memeResultat(`photo ${g}`, ancien.calculer(d, moment, "(() => { adaptation(); const p = JSON.stringify(etat.plansSport), t = etat.tournois; etat.tournois = []; const photo = photoPlan(); etat.tournois = t; etat.plansSport = JSON.parse(p); return [photo, changementsPlan(photo)]; })()"),
        [photo, changementsPlan(d, auj, photo)]);
      const modele = d.seances.find((s) => s.series) ?? d.seances[0];
      if (!modele) continue;
      const donnees: Seance = { ...structuredClone(modele), id: "nouvelle", date: ajouterJours(auj, -(g % 9)) };
      Object.values(donnees.series || {}).flat().forEach((x) => { if (x.kg && g % 2) x.kg += 2.5; });
      const r = enregistrerSeance(d, donnees, auj);
      if (r.evenements.length) records += 1;
      memeResultat(`enregistrer ${g}`, ancien.calculer(d, moment, "(() => { const seance = enregistrerSeance(args); return [seance, etat.seances, etat.profil, etat.plansSport, __evenements]; })()", donnees),
        [r.seance, r.seances, r.profil, r.plansSport, r.evenements]);
    }
    expect(records).toBeGreaterThan(NOMBRE / 40);
  });
});
