// ============================================================
// suivi.js : les pesées, le poids moyen sur 7 jours et la courbe
// ============================================================

let periodeSuivi = 28; // nombre de jours montrés : 28, 91 ou 365

const ecranSuivi = {
  html() {
    const aujourdhui = cleDuJour();
    const moyenne = poidsMoyen7j(aujourdhui);
    const debut = ajouterJours(aujourdhui, -(periodeSuivi - 1));

    // Évolution sur la période : première moyenne disponible contre celle d'aujourd'hui
    let evolution = '';
    if (moyenne !== null) {
      for (let j = debut; j <= aujourdhui; j = ajouterJours(j, 1)) {
        const m = poidsMoyen7j(j);
        if (m !== null && j < aujourdhui) {
          const ecart = moyenne - m;
          const signe = ecart > 0.05 ? '+' : ecart < -0.05 ? '−' : '';
          evolution = `${signe}${fmt(Math.abs(ecart), 1)} kg depuis le ${dateCourte(j)}`;
          break;
        }
      }
    }

    const periode = (jours, nom) =>
      `<button type="button" data-periode="${jours}" aria-pressed="${periodeSuivi === jours}">${nom}</button>`;

    const recentes = etat.pesees.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);

    return `
      <div id="ecran-suivi" class="sobre">
        <header class="auj-haut"><h1>Suivi</h1>${boutonProfil()}</header>

        <section class="carte">
          <div class="auj-ligne"><h2>Poids moyen sur 7 jours</h2>${boutonInfo('Poids moyen', 'Pèse-toi le matin, à jeun. Le poids varie chaque jour avec l’eau et le sel : la moyenne sur 7 jours montre la vraie tendance.')}</div>
          <div class="auj-chiffre">${moyenne !== null ? fmt(moyenne, 1) : '–'} <small>kg</small></div>
          ${evolution ? `<div class="discret">${evolution}</div>` : ''}
          ${htmlGraphique(debut, aujourdhui)}
          <div class="onglets-periode">
            ${periode(28, '4 semaines')}${periode(91, '3 mois')}${periode(365, '1 an')}
          </div>
        </section>

        <section class="carte">
          <h2>Me peser</h2>
          <form class="ajout-pesee" id="form-pesee" novalidate>
            <span class="avec-unite"><input class="saisie" name="kg" inputmode="decimal" placeholder="87,5" aria-label="Ton poids en kilos"><span class="unite">kg</span></span>
            <button class="bouton" type="submit">Ajouter</button>
            ${htmlPli('date-pesee', 'Jour de la pesée', dateLongue(aujourdhui), `<input class="saisie" type="date" name="date" value="${aujourdhui}" max="${aujourdhui}" aria-label="Jour de la pesée">`)}
          </form>
          <div class="erreurs" id="erreur-pesee" role="alert"></div>
          ${htmlPli('pesees', 'Dernières pesées', recentes.length ? `${dateLongue(recentes[0].date)} : ${fmt(recentes[0].kg, 1)} kg` : 'Aucune pour l’instant', `
            <div class="liste">
              ${recentes.length ? recentes.map((p) => `
                <div class="ligne">
                  <span>${dateLongue(p.date)}</span>
                  <span style="display: flex; align-items: center; gap: 4px">
                    <span class="valeur fort">${fmt(p.kg, 1)} kg</span>
                    <button class="icone droite" type="button" data-supprimer="${p.date}" aria-label="Supprimer la pesée du ${dateLongue(p.date).toLowerCase()}" style="color: var(--discret)">${ICONE_CROIX}</button>
                  </span>
                </div>`).join('') : '<p class="discret">Aucune pesée pour l’instant.</p>'}
            </div>`)}
        </section>

        ${(enPause() ? '' : htmlCartePalier()) || htmlCompteARebours()}
        ${htmlAccesBilan(false)}
        ${htmlSommeilRecuperation()}
        ${htmlFlamme()}
        ${htmlRecords()}
        ${htmlLiensPersonnels()}
      </div>`;
  },

  brancher() {
    const zone = document.getElementById('ecran-suivi');

    zone.addEventListener('click', async (e) => {
      const boutonPeriode = e.target.closest('[data-periode]');
      if (boutonPeriode) {
        periodeSuivi = Number(boutonPeriode.dataset.periode);
        afficher();
      }
      const boutonSupprimer = e.target.closest('[data-supprimer]');
      if (boutonSupprimer && await demander('Supprimer cette pesée ?', '', { oui: 'Supprimer', danger: true })) {
        etat.pesees = etat.pesees.filter((p) => p.date !== boutonSupprimer.dataset.supprimer);
        sauver();
        afficher();
      }
    });

    // Le jour choisi se lit même quand le volet est fermé
    const formPesee = document.getElementById('form-pesee');
    formPesee.date.addEventListener('change', () => {
      formPesee.querySelector('.pli-noms').textContent = formPesee.date.value ? dateLongue(formPesee.date.value) : 'Choisis une date';
    });

    document.getElementById('form-pesee').addEventListener('submit', (e) => {
      e.preventDefault();
      const d = new FormData(e.target);
      const date = d.get('date');
      const kg = lireNombre(d.get('kg'));
      const erreur = document.getElementById('erreur-pesee');
      if (!date || date > cleDuJour()) { erreur.textContent = 'Choisis une date passée ou aujourd\'hui.'; return; }
      if (kg === null || kg < 30 || kg > 300) { erreur.textContent = 'Le poids doit être entre 30 et 300 kg.'; return; }
      // Une seule pesée par jour : la nouvelle remplace l'ancienne
      etat.pesees = etat.pesees.filter((p) => p.date !== date);
      etat.pesees.push({ date, kg: Math.round(kg * 10) / 10 });
      sauver();
      afficher();
    });
  }
};

// Dessine la courbe : points gris = pesées, trait = moyenne 7 jours, pointillés = poids visé
function htmlGraphique(debut, fin) {
  const montrerVise = objectifAvecPoids(etat.profil) && etat.profil.poidsVise;
  return `${dessinerCourbe(debut, fin)}
    <div class="discret" style="display: flex; gap: 16px">
      <span><span aria-hidden="true">●</span> Pesées</span>
      <span><span aria-hidden="true">━</span> Moyenne 7 jours</span>
      ${montrerVise ? '<span class="legende-objectif"><span aria-hidden="true">┅</span> Objectif</span>' : ''}
    </div>`;
}

// La courbe seule. Sans pesée, le cadre et l'objectif sont dessinés autour du poids actuel.
function dessinerCourbe(debut, fin) {
  const pesees = etat.pesees.filter((p) => p.date >= debut && p.date <= fin);

  const L = 350, H = 180;
  const gauche = 36, droite = 4, haut = 10, bas = 26;
  const nbJours = ecartEnJours(debut, fin);

  // La moyenne pour chaque jour de la période
  const moyennes = [];
  for (let j = debut; j <= fin; j = ajouterJours(j, 1)) {
    moyennes.push({ date: j, kg: poidsMoyen7j(j) });
  }

  // Les bornes du graphique
  const valeurs = pesees.map((p) => p.kg).concat(moyennes.filter((m) => m.kg !== null).map((m) => m.kg));
  if (!valeurs.length) valeurs.push(poidsActuel().kg);
  let min = Math.min(...valeurs);
  let max = Math.max(...valeurs);
  // La ligne de l'objectif est toujours visible : le graphique s'agrandit pour la montrer
  const vise = objectifAvecPoids(etat.profil) ? etat.profil.poidsVise : null;
  const montrerVise = Boolean(vise);
  if (montrerVise) { min = Math.min(min, vise); max = Math.max(max, vise); }
  const marge = Math.max(0.3, (max - min) * 0.1);
  min -= marge; max += marge;

  const x = (date) => gauche + (nbJours ? ecartEnJours(debut, date) / nbJours : 0.5) * (L - gauche - droite);
  const y = (kg) => haut + ((max - kg) / (max - min)) * (H - haut - bas);

  // Trois repères horizontaux
  const reperes = [max - marge, (max + min) / 2, min + marge].map((v) => `
    <path d="M${gauche} ${y(v).toFixed(1)}H${L}" style="stroke: var(--ligne)"/>
    <text x="0" y="${(y(v) + 4).toFixed(1)}" font-size="12" style="fill: var(--discret)">${fmt(v, 1)}</text>`).join('');

  // Le trait de la moyenne (coupé là où il manque des pesées)
  let chemin = '';
  let enCours = false;
  moyennes.forEach((m) => {
    if (m.kg === null) { enCours = false; return; }
    chemin += `${enCours ? 'L' : 'M'}${x(m.date).toFixed(1)} ${y(m.kg).toFixed(1)} `;
    enCours = true;
  });

  const points = pesees.map((p) =>
    `<circle cx="${x(p.date).toFixed(1)}" cy="${y(p.kg).toFixed(1)}" r="${nbJours > 91 ? 1.5 : 2.5}" style="fill: var(--bord)"/>`).join('');

  const ligneVise = montrerVise ? `
    <path d="M${gauche} ${y(vise).toFixed(1)}H${L}" stroke-dasharray="4 4" style="stroke: var(--accent-texte)"/>
    <text x="${L}" y="${(y(vise) - 6).toFixed(1)}" text-anchor="end" font-size="12" style="fill: var(--accent-texte)">Objectif ${fmt(vise, 1)} kg</text>` : '';

  const derniere = moyennes[moyennes.length - 1].kg;
  const description = `Courbe du poids du ${dateCourte(debut)} au ${dateCourte(fin)} : ${pesees.length} pesées${derniere !== null ? `, moyenne actuelle ${fmt(derniere, 1)} kg` : ''}.`;

  return `
    <svg class="graphique" viewBox="0 0 ${L} ${H}" role="img" aria-label="${description}">
      ${reperes}
      ${ligneVise}
      ${points}
      <path d="${chemin}" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" style="stroke: var(--texte)"/>
      <text x="${gauche}" y="${H - 6}" font-size="12" style="fill: var(--discret)">${dateCourte(debut)}</text>
      <text x="${L}" y="${H - 6}" text-anchor="end" font-size="12" style="fill: var(--discret)">${dateCourte(fin)}</text>
      ${pesees.length ? '' : `<text x="${(gauche + L) / 2}" y="${(H - bas + haut) / 2 - 12}" text-anchor="middle" font-size="13" style="fill: var(--discret)">Aucune pesée pour l’instant</text>`}
    </svg>`;
}
