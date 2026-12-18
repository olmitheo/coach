// ============================================================
// aujourdhui.js : l'écran d'accueil, le résumé de la journée
// ============================================================

const ecranAujourdhui = {
  html() {
    const cle = cleDuJour();
    const plan = planDuJour();
    const mange = totalJour(cle, 'mange');
    const restant = Math.round(plan.cible - mange.kcal);
    const pourcent = (valeur, total) => Math.min(100, Math.round((valeur / total) * 100));

    // Les trois barres : protéines, glucides, lipides
    const macro = (nom, valeur, objectif) => `
      <div>
        <div class="haut"><span>${nom}</span><span>${Math.round(valeur)} / ${objectif} g</span></div>
        <div class="barre"><div class="${valeur > objectif ? 'depasse' : ''}" style="width: ${pourcent(valeur, objectif)}%"></div></div>
      </div>`;

    // Les repas du jour, en une ligne chacun
    const jour = journalDuJour(cle);
    const lignesRepas = REPAS.map((r) => {
      const liste = jour[r.id];
      let valeur = 'Rien pour l’instant';
      if (liste.length) valeur = `${fmt(Math.round(totalAliments(liste, 'mange').kcal))} kcal`;
      return `<a class="ligne" href="#repas"><span>${r.nom}</span><span class="valeur">${valeur}</span></a>`;
    }).join('');

    return `
      <header class="entete">
        <div><h1>Aujourd'hui</h1><div class="discret">${dateLongue(cle)}</div></div>
        ${boutonProfil()}
      </header>

      <section class="carte">
        <div class="titre-ligne">
          <h2 class="grand">Alimentation</h2>
          <span>${restant >= 0
            ? `<b style="font-weight: 600">${fmt(restant)}</b> kcal restantes`
            : `<b style="font-weight: 600" class="ecart-plus">${fmt(-restant)}</b> kcal en trop`}</span>
        </div>
        <div class="barre epaisse"><div class="accent" style="width: ${pourcent(mange.kcal, plan.cible)}%"></div></div>
        <div class="discret">${fmt(Math.round(mange.kcal))} mangées sur ${fmt(plan.cible)} kcal</div>
        <div class="macros">
          ${macro('Protéines', mange.p, plan.proteines)}
          ${macro('Glucides', mange.g, plan.glucides)}
          ${macro('Lipides', mange.l, plan.lipides)}
        </div>
        <a class="bouton" href="#repas">Remplir mes repas</a>
      </section>

      <section>
        <h2>Repas du jour</h2>
        <div class="liste">${lignesRepas}</div>
      </section>

      ${htmlBlocPoids()}`;
  }
};

// Bloc « Poids » : moyenne 7 jours et chemin vers le poids visé
function htmlBlocPoids() {
  const p = etat.profil;
  const actuel = poidsActuel().kg;
  const moyenne = poidsMoyen7j();
  const difference = actuel - p.poids;
  const plan = planDuJour();
  const avecPoids = objectifAvecPoids(p);

  let phrase;
  if (difference < -0.05) phrase = `−${fmt(-difference, 1)} kg depuis le départ`;
  else if (difference > 0.05) phrase = `+${fmt(difference, 1)} kg depuis le départ`;
  else phrase = 'Point de départ';
  // Pour une perte, une hausse du poids n'est qu'une variation : seule la tendance compte
  if (avecPoids && p.poidsVise < p.poids && difference > 0.05) phrase += ', seule la tendance compte';
  if (plan.semaines) phrase += `, environ ${plan.semaines} semaines restantes`;

  let barre = '';
  let titre = `${fmt(actuel, 1)} kg`;
  if (avecPoids) {
    const total = p.poidsVise - p.poids;
    const progression = total ? Math.max(0, Math.min(100, Math.round(((actuel - p.poids) / total) * 100))) : 0;
    titre += `, objectif ${fmt(p.poidsVise, 1)} kg`;
    barre = `<div class="barre" role="img" aria-label="${progression} % du chemin vers le poids visé">
        <div class="accent" style="width: ${progression}%"></div>
      </div>`;
  }

  return `
    <section style="border-top: 1px solid var(--ligne); padding-top: 14px">
      <div class="titre-ligne">
        <h2>Poids</h2>
        <span>${titre}</span>
      </div>
      ${barre}
      <div class="discret">${phrase}</div>
      ${moyenne === null ? '<div class="discret">Aucune pesée cette semaine : pense à te peser.</div>' : ''}
      <a class="bouton secondaire" href="#suivi">Ajouter une pesée</a>
    </section>`;
}
