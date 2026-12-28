// « Recommencer l'installation » : ce qui reste dans profils.donnees.
// Le suivi (repas, pesées, séances, créatine) est effacé par la fonction SQL recommencer_installation.

type Objet = Record<string, unknown>;
const objet = (x: unknown): Objet => (x && typeof x === "object" && !Array.isArray(x) ? { ...x } : {});

export const MOT_RECOMMENCER = "RECOMMENCER";

/** quand : l'instant du nouveau départ, en ISO */
export function apresRecommencer(donnees: Objet, aujourdhui: string, quand: string): Objet {
  const p = objet(donnees.profil);
  const garde = objet(objet(donnees.depart).garde); // si on recommence avant d'avoir fini l'installation
  if (donnees.profil) {
    for (const c of ["notifications", "whoopHistorique", "coachSilencieux"]) {
      if (p[c]) garde[c] = p[c];
      else delete garde[c];
    }
    // Les allergies restent : l'installation ne les redemande pas, et les menus doivent les connaître
    const n = objet(p.coachNotes);
    const notes = Object.fromEntries(["allergies", "refus"].filter((c) => n[c]).map((c) => [c, n[c]]));
    if (Object.keys(notes).length) garde.coachNotes = notes;
    else delete garde.coachNotes;
  }
  const { theme, recents, poidsUnites, tournois, creatine } = donnees;
  const reste: Objet = {
    theme, recents, poidsUnites,
    tournois: (Array.isArray(tournois) ? tournois : []).filter((j) => j >= aujourdhui), // ceux à venir ont toujours lieu
    creatine: creatine ? objet(creatine) : undefined, // toujours suivie ; ses jours sont dans leur table
    depart: { date: aujourdhui, quand, garde },
  };
  return Object.fromEntries(Object.entries(reste).filter(([, v]) => v !== undefined && v !== null));
}
