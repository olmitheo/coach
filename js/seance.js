// ============================================================
// seance.js : pendant la séance, la fin de séance, l'adaptation et les records
// ============================================================
// Tout ce qui est noté va dans la séance réelle (etat.seances -> table seances_sport) :
//   series   : { idExercice: [{ kg, reps, fait }] }  (séance de muscu ou circuit)
//   ressenti : 'facile' | 'correct' (Normal) | 'difficile' (Dur)
//   douleur  : { zone, levee? }                     (« j'ai eu mal quelque part »)
//   repsTenues : true / false                       (fractionné)
//   records  : les records battus pendant cette séance
// L'adaptation (charges, répétitions, allures) est recalculée à partir de cet historique :
// si tu annules ou corriges une séance, la suite se recalcule toute seule.

const CLE_SEANCE_EN_COURS = 'coach-seance-en-cours';

// ----- Les zones de douleur et les exercices qui les sollicitent -----
const ZONES_DOULEUR = {
  genou: { texte: 'au genou', nom: 'Genou', mvts: ['squat', 'unilateral'], ids: ['corde', 'burpees', 'deplacements-padel', 'mountain-climbers'], course: true },
  dos: { texte: 'au dos', nom: 'Dos', mvts: ['charniere'], ids: ['squat-barre', 'developpe-militaire', 'rowing-haltere', 'burpees', 'good-morning'] },
  epaule: { texte: 'à l’épaule', nom: 'Épaule', mvts: ['pousser', 'epaules'], ids: ['tractions', 'pike-hold'] },
  cheville: { texte: 'à la cheville', nom: 'Cheville', mvts: ['unilateral', 'mollets'], ids: ['corde', 'burpees', 'deplacements-padel', 'mountain-climbers'], course: true },
  hanche: { texte: 'à la hanche', nom: 'Hanche', mvts: ['squat', 'unilateral', 'charniere'], course: true },
  coude: { texte: 'au coude ou au poignet', nom: 'Coude ou poignet', mvts: ['bras', 'pousser'], ids: [] },
  autre: { texte: '', nom: 'Ailleurs', mvts: [], ids: [] }
};
const JOURS_DOULEUR = 5; // les exercices concernés sont retirés pendant 5 jours

// Les douleurs notées qui comptent encore à cette date
function douleursActives(date = cleDuJour()) {
  return (etat.seances || []).filter((s) => s.douleur && s.date <= date && date <= ajouterJours(s.date, JOURS_DOULEUR)
    && !(s.douleur.levee && s.douleur.levee <= date))
    .map((s) => ({ ...s.douleur, date: s.date, seanceId: s.id }));
}
function exerciceDouloureux(id, date) {
  const e = EXERCICES[id];
  if (!e) return false;
  return douleursActives(date).some((d) => {
    const z = ZONES_DOULEUR[d.zone];
    return z && (z.mvts.includes(e.mvt) || (z.ids || []).includes(id));
  });
}
function courseDeconseillee(date) {
  return douleursActives(date).find((d) => ZONES_DOULEUR[d.zone] && ZONES_DOULEUR[d.zone].course) || null;
}

// ----- Petits outils -----
// Le haut de la fourchette : « 8–10 » -> 10, « 12 » -> 12, « 45 s » -> null
function hautFourchette(reps) {
  if (/s$/.test(String(reps).trim())) return null;
  const n = String(reps).match(/\d+/g);
  return n ? Number(n[n.length - 1]) : null;
}
function estParHaltere(id) {
  const v = versionPourLieux(id, ['salle']);
  return !!v && /halt[eè]re/i.test(v.nom);
}
// Arrondi au matériel : de 1 en 1 sous 20 kg (petits haltères), de 2,5 en 2,5 au-dessus
function arrondiMateriel(kg, versLeBas = false) {
  const pas = kg < 20 ? 1 : 2.5;
  const n = kg / pas;
  return Math.max(pas, (versLeBas ? Math.floor(n) : Math.round(n)) * pas);
}
function prevuDe(seance) {
  const plan = etat.plansSport && etat.plansSport[lundiDe(seance.date)];
  const p = plan && plan.jours[seance.date];
  return p && (!seance.planId || p.id === seance.planId) ? p : null;
}
// Le type de course d'une séance : 'facile' (footing, sortie longue) ou 'fractionne'
function typeAllure(seance, prevu) {
  if (seance.type === 'fractionne' || (prevu && prevu.type === 'cardio' && prevu.sorte === 'fractionne' && seance.statut === 'fait')) return 'fractionne';
  if (seance.type === 'footing' || (prevu && prevu.type === 'cardio' && ['footing', 'longue'].includes(prevu.sorte) && seance.statut === 'fait')) return 'facile';
  return null;
}

// Au poids du corps : la variante plus dure, quand les répétitions sont faciles depuis un moment
const VARIANTE_PLUS_DURE = {
  pompes: 'pompes-serrees', 'pompes-larges': 'pompes-serrees', 'pompes-piquees': 'pike-hold', 'rowing-table': 'tractions',
  'rowing-sac': 'tractions', 'squat-barre': 'squat-bulgare', 'squat-pause': 'squat-bulgare', 'fentes-marchees': 'squat-bulgare',
  'fentes-arriere': 'squat-bulgare', 'montees-banc': 'squat-bulgare', 'pont-fessier': 'hip-thrust', mollets: 'mollets-une-jambe'
};

// ============================================================
// L'adaptation : rejouée sur tout l'historique, dans l'ordre des dates
// ============================================================
let memoAdaptation = { cle: null, valeur: null };
function adaptation() {
  const seances = (etat.seances || []).filter(seanceRealisee);
  const cle = seances.map((s) => `${s.id}${s.ressenti || ''}${s.douleur ? 'd' : ''}${s.repsTenues === false ? 'n' : ''}${s.series ? JSON.stringify(s.series).length : ''}`).join('|');
  if (memoAdaptation.cle === cle) return memoAdaptation.valeur;

  const res = { charges: {}, poids: {}, course: { facile: 0, fractionne: 0 } };
  const suites = { facile: [], fractionne: [] }; // les ressentis depuis le dernier ajustement d'allure
  const ref = referenceSportBrute();
  seances.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach((s) => {
    const prevu = prevuDe(s);
    const ok = s.ressenti === 'facile' || s.ressenti === 'correct';
    const dur = s.ressenti === 'difficile';
    const mal = !!s.douleur;

    // --- Muscu et circuits ---
    if (prevu && prevu.type === 'muscu' && (s.type === 'muscu' || s.statut === 'fait')) {
      (prevu.exercices || []).forEach((e) => {
        const ex = EXERCICES[e.id];
        if (!ex || !['haut', 'bas'].includes(ex.cat)) return;
        const top = hautFourchette(e.reps);
        const faites = ((s.series || {})[e.id] || []).filter((x) => x.fait);
        const toutEnHaut = top && faites.length >= e.series && faites.every((x) => Number(x.reps) >= top);
        if (prevu.mode === 'poids') {
          // Au poids du corps : +2 répétitions, puis une variante plus dure
          if (!faites.length || mal || dur || !ok || !toutEnHaut) return;
          const p = res.poids[e.id] || (res.poids[e.id] = { bonus: 0 });
          if (p.bonus >= 6 && VARIANTE_PLUS_DURE[e.id]) { p.remplace = VARIANTE_PLUS_DURE[e.id]; p.bonus = 0; } else p.bonus = Math.min(6, p.bonus + 2);
          return;
        }
        // En salle : la charge de la séance, puis la suivante
        const avecKg = faites.filter((x) => x.kg > 0);
        const actuelle = res.charges[e.id] ? res.charges[e.id].kg : kgDepuisE1rm(ref, e.id, e.reps);
        const kg = avecKg.length ? Math.max(...avecKg.map((x) => x.kg)) : (s.series ? null : actuelle);
        if (!kg) return;
        const c = res.charges[e.id] || (res.charges[e.id] = { kg, durs: 0 });
        c.kg = kg; c.date = s.date; c.repsCible = parseInt(e.reps, 10) || null;
        if (mal) { c.raison = 'douleur'; return; } // une douleur : on n'augmente rien
        if (dur) {
          c.durs += 1;
          if (c.durs >= 3) { c.kg = arrondiMateriel(kg * 0.9, true); c.durs = 0; c.raison = 'baisse'; } else c.raison = 'garde';
          return;
        }
        c.durs = 0;
        const reussi = s.series ? toutEnHaut && ok : s.ressenti === 'facile'; // sans détail : « facile » suffit
        if (reussi) {
          let plus = ex.cat === 'bas' ? 5 : 2.5;
          if (estParHaltere(e.id)) plus /= 2; // par haltère : la moitié
          c.kg = arrondiMateriel(kg + plus); c.raison = 'hausse';
        } else c.raison = null;
      });
    }

    // --- Course : l'allure s'ajuste après plusieurs séances faciles ou dures ---
    const t = typeAllure(s, prevu);
    if (t && s.ressenti) {
      const v = mal ? 'normal' : dur || s.repsTenues === false ? 'dur' : s.ressenti === 'facile' ? 'facile' : 'normal';
      suites[t].push(v);
      const fin = (n, x) => suites[t].length >= n && suites[t].slice(-n).every((y) => y === x);
      if (fin(3, 'facile')) { res.course[t] = Math.max(-30, res.course[t] - 5); suites[t] = []; }
      else if (fin(2, 'dur')) { res.course[t] = Math.min(30, res.course[t] + 5); suites[t] = []; }
    }
  });
  memoAdaptation = { cle, valeur: res };
  return res;
}

// La charge calculée depuis la force estimée (sans l'adaptation)
function kgDepuisE1rm(ref, idBase, reps) {
  const rm = ref.e1rm[idBase];
  const cible = parseInt(reps, 10);
  if (!rm || !cible) return null;
  return arrondiMateriel(rm / (1 + (cible + 2) / 30));
}

// « Si dur revient souvent » : la semaine suivante est allégée
function semaineAAlleger(lundi) {
  const avant = ajouterJours(lundi, -7);
  const notees = (etat.seances || []).filter((s) => s.date >= avant && s.date < lundi && seanceRealisee(s) && s.ressenti);
  const durs = notees.filter((s) => s.ressenti === 'difficile').length;
  return durs >= 3 || (durs >= 2 && durs * 2 >= notees.length);
}

// ============================================================
// Les records
// ============================================================
const DISTANCES_RECORD = [{ km: 5, nom: '5 km' }, { km: 10, nom: '10 km' }, { km: 21.1, nom: 'Semi-marathon' }];

function recordsDe(seances) {
  const muscu = {}, course = {};
  seances.filter(seanceRealisee).forEach((s) => {
    const sets = [];
    Object.entries(s.series || {}).forEach(([id, liste]) => liste.forEach((x) => { if (x.fait && x.kg > 0) sets.push({ id, kg: x.kg, reps: Number(x.reps) || 0 }); }));
    if (!s.series) Object.entries(s.charges || {}).forEach(([id, c]) => sets.push({ id, kg: c.kg, reps: c.reps }));
    sets.forEach((x) => {
      const m = muscu[x.id];
      if (!m || x.kg > m.kg || (x.kg === m.kg && x.reps > m.reps)) muscu[x.id] = { kg: x.kg, reps: x.reps, date: s.date };
    });
    const allure = s.allure || allureDe(s.duree, s.distance);
    // Les footings et courses continues (le fractionné, avec ses récupérations, ne compte pas)
    if (s.type === 'footing' && s.distance && allure) {
      DISTANCES_RECORD.forEach((d) => {
        if (s.distance < d.km * 0.99) return;
        if (!course[d.nom] || allure < course[d.nom].allure) course[d.nom] = { allure, date: s.date, distance: s.distance };
      });
    }
  });
  return { muscu, course };
}
// Les records battus par cette séance (seulement s'il y avait déjà un record à battre)
function nouveauxRecords(seance) {
  const avant = recordsDe((etat.seances || []).filter((s) => s.id !== seance.id));
  const apres = recordsDe([seance]);
  const liste = [];
  Object.entries(apres.muscu).forEach(([id, m]) => {
    const a = avant.muscu[id];
    if (a && m.kg > a.kg) liste.push(`${nomExercice(id)} : ${fmt(m.kg, m.kg % 1 ? 1 : 0)} kg × ${m.reps} (avant ${fmt(a.kg, a.kg % 1 ? 1 : 0)} kg)`);
  });
  Object.entries(apres.course).forEach(([nom, c]) => {
    const a = avant.course[nom];
    if (a && c.allure < a.allure) liste.push(`${nom} : ${texteAllure(c.allure)} (avant ${texteAllure(a.allure)})`);
  });
  return liste;
}
function nomExercice(id) {
  const v = versionPourLieux(id, ['salle', 'maison', 'dehors']);
  return v ? v.nom : (EXERCICES[id] || {}).nom || id;
}

// Les records dans l'écran Suivi
function htmlRecords() {
  const { muscu, course } = recordsDe(etat.seances || []);
  const lignesMuscu = Object.entries(muscu).sort((a, b) => nomExercice(a[0]).localeCompare(nomExercice(b[0])));
  const lignesCourse = DISTANCES_RECORD.filter((d) => course[d.nom]).map((d) => [d.nom, course[d.nom]]);
  const ligne = (nom, valeur, date) => `<div class="ligne"><span>${echapper(nom)}<span class="discret" style="display: block">${dateCourte(date)}</span></span><span class="valeur">${valeur}</span></div>`;
  return `
    <section>
      <h2>Mes records</h2>
      ${lignesMuscu.length || lignesCourse.length ? `
        ${lignesCourse.length ? `<div class="rubrique">Course : meilleure allure</div><div class="liste">${lignesCourse.map(([nom, c]) => ligne(nom, `${texteAllure(c.allure)}`, c.date)).join('')}</div>` : ''}
        ${lignesMuscu.length ? `<div class="rubrique">Muscu : charge la plus lourde</div><div class="liste">${lignesMuscu.map(([id, m]) => ligne(nomExercice(id), `${fmt(m.kg, m.kg % 1 ? 1 : 0)} kg × ${m.reps}`, m.date)).join('')}</div>` : ''}`
      : '<p class="discret">Tes records apparaîtront ici quand tu noteras tes charges pendant la séance, ou la distance de tes courses.</p>'}
    </section>`;
}

// ============================================================
// Enregistrer une séance (fin de séance), puis montrer les records
// ============================================================
function enregistrerSeance(donnees) {
  etat.seances = etat.seances || [];
  const seance = { id: nouvelId(), ...donnees };
  // Les charges notées pendant la séance deviennent aussi tes références (la série la plus lourde)
  if (seance.series) {
    const charges = {};
    Object.entries(seance.series).forEach(([id, liste]) => {
      const faites = liste.filter((x) => x.fait && x.kg > 0 && Number(x.reps) > 0);
      if (!faites.length) return;
      const best = faites.reduce((a, b) => (b.kg > a.kg ? b : a));
      charges[id] = { kg: best.kg, reps: Number(best.reps) };
    });
    if (Object.keys(charges).length) seance.charges = charges;
  }
  const records = nouveauxRecords(seance);
  if (records.length) {
    seance.records = records;
    notifierEvenement(`record-${seance.id}`, records.length > 1 ? 'Nouveaux records !' : 'Nouveau record !', records.join(' · '), '#suivi');
  }
  etat.seances.push(seance);
  majReferencesDepuis(seance);
  reorganiser(lundiDe(seance.date));
  sauver();
  afficher();
  const feuille = document.getElementById('feuille');
  if (records.length) {
    feuille.innerHTML = `
      <div class="feuille-haut"><div class="titre-ligne" style="align-items: center">
        <h2 class="grand" id="feuille-titre">Nouveau record !</h2>
        <button class="icone droite" type="button" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
      </div></div>
      <div class="feuille-corps">
        <ul class="records">${records.map((r) => `<li>${echapper(r)}</li>`).join('')}</ul>
        <p class="discret">Tu les retrouves dans l’écran Suivi.</p>
        <button class="bouton" type="button" data-fermer>Super</button>
      </div>`;
    feuille.querySelectorAll('[data-fermer]').forEach((b) => b.addEventListener('click', () => feuille.close()));
    if (!feuille.open) feuille.showModal();
  } else if (feuille.open) feuille.close();
  if (seance.douleur) conseilDouleur(seance);
  return seance;
}

function conseilDouleur(seance) {
  const z = ZONES_DOULEUR[seance.douleur.zone];
  alert(`Douleur ${z && z.texte ? `${z.texte} ` : ''}notée. Les charges n’augmenteront pas, et les exercices qui sollicitent cette zone sont retirés pendant ${JOURS_DOULEUR} jours. Ne t’entraîne pas sur une douleur. Si elle dure plus de quelques jours, consulte un médecin ou un kiné.`);
}

// ----- Les champs de fin de séance : ressenti et douleur (facultatifs) -----
function htmlFinSeance() {
  return `
    <fieldset class="champ"><legend>Ressenti <span class="discret">(facultatif)</span></legend>
      <div class="segments">${Object.entries(RESSENTIS).map(([cle, nom]) => `<label><input type="radio" name="ressenti" value="${cle}">${nom}</label>`).join('')}</div>
    </fieldset>
    <label class="case"><input type="checkbox" name="mal" id="case-mal"> J’ai eu mal quelque part</label>
    <fieldset class="champ masque" id="bloc-zone-mal"><legend>Où ?</legend>
      <div class="pastilles">${Object.entries(ZONES_DOULEUR).map(([cle, z]) => `<label><input type="radio" name="zone-mal" value="${cle}">${z.nom}</label>`).join('')}</div>
    </fieldset>`;
}
function brancherFinSeance(racine) {
  const caseMal = racine.querySelector('#case-mal');
  caseMal.addEventListener('change', () => racine.querySelector('#bloc-zone-mal').classList.toggle('masque', !caseMal.checked));
}
function lireFinSeance(racine) {
  const ressenti = racine.querySelector('input[name="ressenti"]:checked');
  const mal = racine.querySelector('#case-mal').checked;
  const zone = racine.querySelector('input[name="zone-mal"]:checked');
  if (mal && !zone) return { erreur: 'Indique où tu as eu mal.' };
  return { ...(ressenti ? { ressenti: ressenti.value } : {}), ...(mal ? { douleur: { zone: zone.value } } : {}) };
}

// Un panneau simple : titre, contenu, bouton fermer
function ouvrirPanneau(titre, corps) {
  const feuille = document.getElementById('feuille');
  feuille.innerHTML = `
    <div class="feuille-haut"><div class="titre-ligne" style="align-items: center">
      <h2 class="grand" id="feuille-titre">${titre}</h2>
      <button class="icone droite" type="button" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
    </div></div>
    <form class="feuille-corps formulaire-reel" novalidate>${corps}</form>`;
  feuille.querySelector('[data-fermer]').addEventListener('click', () => feuille.close());
  if (!feuille.open) feuille.showModal();
  return feuille.querySelector('form');
}

// « Fait comme prévu » : juste le ressenti et la douleur, tout facultatif
function ouvrirFinSimple(date, prevu) {
  const form = ouvrirPanneau('Séance faite',
    `<p class="discret">${echapper(prevu.titre)}. Tout est facultatif.</p>
     ${htmlFinSeance()}
     <div class="erreurs" role="alert"></div>
     <button class="bouton" type="submit">Enregistrer</button>`);
  brancherFinSeance(form);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fin = lireFinSeance(form);
    if (fin.erreur) { form.querySelector('.erreurs').textContent = fin.erreur; return; }
    enregistrerSeance({ date, statut: 'fait', type: prevu.type, focus: prevu.focus, sorte: prevu.sorte, duree: prevu.duree, planId: prevu.id, ...fin });
  });
}

// ============================================================
// Pendant une séance de course (ou vélo, rameur)
// ============================================================
function typeReelCardio(prevu) {
  if (/^velo/.test(prevu.sorte)) return 'velo';
  if (/^rameur/.test(prevu.sorte)) return 'rameur';
  return prevu.sorte === 'fractionne' ? 'fractionne' : 'footing';
}
function ouvrirCourse(date, prevu) {
  const type = typeReelCardio(prevu);
  const course = ['footing', 'fractionne'].includes(type);
  const fractionne = /fractionne/.test(prevu.sorte);
  const form = ouvrirPanneau(course ? 'Ma course' : 'Ma séance',
    `<p class="discret">${echapper(prevu.titre)}. Seule la durée est demandée.</p>
     <label class="champ">Durée
       <span class="avec-unite"><input class="saisie" name="duree" inputmode="numeric" value="${prevu.duree || ''}"><span class="unite">min</span></span>
     </label>
     <label class="champ"><span>Distance <span class="discret">(facultatif)</span></span>
       <span class="avec-unite"><input class="saisie" name="distance" inputmode="decimal" placeholder="${course ? '6,5' : '20'}"><span class="unite">km</span></span>
     </label>
     <fieldset class="champ"><legend>Allure moyenne <span class="discret">(facultatif, sinon calculée)</span></legend>
       <div class="segments">
         <label><input type="radio" name="mesure" value="allure" ${course ? 'checked' : ''}>min / km</label>
         <label><input type="radio" name="mesure" value="vitesse" ${course ? '' : 'checked'}>km/h</label>
       </div>
       <input class="saisie" name="allure" inputmode="text" placeholder="${course ? '5:30' : '25'}" aria-label="Allure moyenne">
     </fieldset>
     ${fractionne ? `
     <fieldset class="champ"><legend>As-tu tenu toutes les répétitions ?</legend>
       <div class="segments"><label><input type="radio" name="tenues" value="oui">Oui</label><label><input type="radio" name="tenues" value="non">Non</label></div>
     </fieldset>` : ''}
     ${htmlFinSeance()}
     <div class="erreurs" role="alert"></div>
     <button class="bouton" type="submit">Enregistrer</button>`);
  brancherFinSeance(form);
  form.addEventListener('change', () => { form.allure.placeholder = form.mesure.value === 'vitesse' ? '12' : '5:30'; });
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const erreur = form.querySelector('.erreurs');
    const duree = lireNombre(form.duree.value);
    const distance = lireNombre(form.distance.value);
    const texte = form.allure.value.trim();
    let allure = null;
    if (texte) {
      if (form.mesure.value === 'vitesse') { const kmh = lireNombre(texte); allure = kmh > 0 && kmh < 80 ? 3600 / kmh : null; } else allure = lireAllure(texte);
      if (!allure) { erreur.textContent = form.mesure.value === 'vitesse' ? 'Écris la vitesse en km/h, par exemple 12.' : 'Écris l’allure en minutes et secondes, par exemple 5:30.'; return; }
    }
    if (!duree || duree < 1 || duree > 600) { erreur.textContent = 'Indique la durée en minutes.'; return; }
    if (form.distance.value && !(distance > 0 && distance <= 300)) { erreur.textContent = 'La distance doit être en km, par exemple 6,5.'; return; }
    const fin = lireFinSeance(form);
    if (fin.erreur) { erreur.textContent = fin.erreur; return; }
    const tenues = form.tenues && form.tenues.value;
    enregistrerSeance({
      date, statut: 'fait', type, sorte: prevu.sorte, duree: Math.round(duree), planId: prevu.id,
      ...(distance ? { distance: Math.round(distance * 100) / 100 } : {}),
      ...(allure ? { allure: Math.round(allure) } : (distance ? { allure: Math.round(allureDe(duree, distance)) } : {})),
      ...(tenues ? { repsTenues: tenues === 'oui' } : {}),
      ...fin
    });
  });
}

// ============================================================
// Pendant une séance de muscu ou un circuit
// ============================================================
function brouillonSeance(prevu) {
  try {
    const b = JSON.parse(localStorage.getItem(CLE_SEANCE_EN_COURS) || 'null');
    return b && b.planId === prevu.id ? b : null;
  } catch (e) { return null; }
}

let minuteurRepos = null;
let verrouEcran = null;
let sonRepos = null;

function bip() {
  try {
    if (!sonRepos) sonRepos = new (window.AudioContext || window.webkitAudioContext)();
    const o = sonRepos.createOscillator(), g = sonRepos.createGain();
    o.frequency.value = 880; g.gain.value = 0.15;
    o.connect(g); g.connect(sonRepos.destination);
    o.start(); o.stop(sonRepos.currentTime + 0.25);
  } catch (e) { /* pas de son : tant pis */ }
}

function ouvrirSeanceEnCours(date, prevu) {
  const feuille = document.getElementById('feuille');
  const circuit = prevu.mode === 'poids';
  const pris = new Set();
  // Les exercices de la séance (hors ceux retirés pour une douleur), avec leur version affichée
  const exos = (prevu.exercices || []).map((e) => {
    const v = exercicePourAffichage(e.id, pris, circuit ? lieuxPoidsDuCorps() : null);
    if (!v) return null;
    pris.add(v.id);
    if (exerciceDouloureux(e.id, date)) return null;
    const c = !circuit ? chargeAffichee(e, v, prevu) : null;
    return { e, v, kg: c ? c.kg : null, avecKg: !circuit && v.lieu === 'salle' && v.id === e.id && ['haut', 'bas'].includes(EXERCICES[e.id].cat) };
  }).filter(Boolean);

  // Le brouillon : rien n'est perdu si l'iPhone se verrouille ou si l'appli se ferme
  const brouillon = brouillonSeance(prevu) || {
    planId: prevu.id, date,
    series: Object.fromEntries(exos.map(({ e, kg }) => [e.id, Array.from({ length: e.series || 1 }, () => ({
      kg: kg || null, reps: hautFourchette(e.reps) || e.reps, fait: false
    }))]))
  };
  const garder = () => localStorage.setItem(CLE_SEANCE_EN_COURS, JSON.stringify(brouillon));
  garder();
  const val = (v) => (v === null || v === undefined ? '' : String(v).replace('.', ','));

  feuille.innerHTML = `
    <div class="feuille-haut">
      <div class="titre-ligne" style="align-items: center">
        <h2 class="grand" id="feuille-titre">${echapper(prevu.titre)}</h2>
        <button class="icone droite" type="button" data-fermer aria-label="Fermer (la séance reste en cours)">${ICONE_CROIX}</button>
      </div>
      <p class="discret">Coche chaque ${circuit ? 'tour' : 'série'} fait${circuit ? '' : 'e'} ; corrige la charge ou les répétitions si tu as fait autrement. Tout est facultatif.</p>
    </div>
    <div class="feuille-corps seance-en-cours">
      ${exos.map(({ e, v, avecKg }) => `
        <section class="exo-seance" data-exo="${e.id}">
          <div class="titre-ligne"><b>${echapper(v.nom)}</b><span class="discret">${e.series || 1} × ${echapper(String(e.reps))}${e.repos ? ` · repos ${e.repos >= 120 ? `${e.repos / 60} min` : `${e.repos} s`}` : ''}</span></div>
          ${(brouillon.series[e.id] || []).map((x, i) => `
            <div class="serie${x.fait ? ' faite' : ''}" data-i="${i}">
              <span class="discret">${circuit ? 'Tour' : 'Série'} ${i + 1}</span>
              ${avecKg ? `<span class="avec-unite"><input class="saisie" data-champ="kg" inputmode="decimal" value="${val(x.kg)}" aria-label="${echapper(v.nom)}, ${circuit ? 'tour' : 'série'} ${i + 1} : charge"><span class="unite">kg</span></span>` : '<span></span>'}
              <span class="avec-unite"><input class="saisie" data-champ="reps" inputmode="${typeof x.reps === 'number' ? 'numeric' : 'text'}" value="${val(x.reps)}" aria-label="${echapper(v.nom)}, ${circuit ? 'tour' : 'série'} ${i + 1} : répétitions"><span class="unite">${typeof x.reps === 'number' ? 'rép.' : ''}</span></span>
              <button type="button" class="case-serie" data-cocher aria-pressed="${x.fait}" aria-label="${circuit ? 'Tour' : 'Série'} ${i + 1} faite">✓</button>
            </div>`).join('')}
        </section>`).join('')}
      ${exos.length < (prevu.exercices || []).length && douleursActives(date).length ? '<p class="discret">Des exercices sont retirés à cause de la douleur notée.</p>' : ''}
      <button class="bouton" type="button" id="terminer-seance">Terminer la séance</button>
      <button class="lien" type="button" id="abandonner-seance">Abandonner la séance</button>
    </div>
    <div class="minuteur masque" id="minuteur" role="timer" aria-live="polite">
      <span>Repos <b id="minuteur-temps"></b></span>
      <button class="bouton secondaire" type="button" id="passer-repos">Passer</button>
    </div>`;
  if (!feuille.open) feuille.showModal();

  // L'écran reste allumé pendant la séance (si l'iPhone le permet)
  if (navigator.wakeLock && !verrouEcran) navigator.wakeLock.request('screen').then((v) => { verrouEcran = v; }).catch(() => {});
  const arreterMinuteur = () => { if (minuteurRepos) clearInterval(minuteurRepos); minuteurRepos = null; const m = document.getElementById('minuteur'); if (m) m.classList.add('masque'); };
  feuille.onclose = () => {
    arreterMinuteur();
    if (verrouEcran) { verrouEcran.release().catch(() => {}); verrouEcran = null; }
    feuille.onclose = null;
  };
  feuille.querySelector('[data-fermer]').addEventListener('click', () => { feuille.close(); afficher(); });

  const lancerRepos = (secondes) => {
    arreterMinuteur();
    if (!secondes) return;
    const fin = Date.now() + secondes * 1000;
    const zone = document.getElementById('minuteur');
    const temps = document.getElementById('minuteur-temps');
    zone.classList.remove('masque');
    const tic = () => {
      const reste = Math.max(0, Math.round((fin - Date.now()) / 1000));
      temps.textContent = `${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, '0')}`;
      if (reste <= 0) { bip(); arreterMinuteur(); }
    };
    tic();
    minuteurRepos = setInterval(tic, 250);
  };
  document.getElementById('passer-repos').addEventListener('click', arreterMinuteur);

  const corps = feuille.querySelector('.seance-en-cours');
  corps.addEventListener('input', (ev) => {
    const champ = ev.target.dataset.champ;
    if (!champ) return;
    const id = ev.target.closest('[data-exo]').dataset.exo;
    const i = Number(ev.target.closest('[data-i]').dataset.i);
    const x = brouillon.series[id][i];
    if (champ === 'kg') x.kg = lireNombre(ev.target.value);
    else x.reps = typeof x.reps === 'number' || /^\d+([,.]\d+)?$/.test(ev.target.value.trim()) ? lireNombre(ev.target.value) : ev.target.value.trim();
    garder();
  });
  corps.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-cocher]');
    if (!b) return;
    const id = b.closest('[data-exo]').dataset.exo;
    const i = Number(b.closest('[data-i]').dataset.i);
    const x = brouillon.series[id][i];
    x.fait = !x.fait;
    b.setAttribute('aria-pressed', String(x.fait));
    b.closest('.serie').classList.toggle('faite', x.fait);
    garder();
    if (x.fait) {
      bip(); // aussi pour autoriser le son du minuteur sur iPhone (il faut un premier geste)
      const e = exos.find((o) => o.e.id === id).e;
      lancerRepos(e.repos || 0);
    } else arreterMinuteur();
  });
  document.getElementById('abandonner-seance').addEventListener('click', () => {
    if (!confirm('Abandonner la séance ? Ce qui est coché sera perdu.')) return;
    localStorage.removeItem(CLE_SEANCE_EN_COURS);
    feuille.close();
    afficher();
  });
  document.getElementById('terminer-seance').addEventListener('click', () => {
    arreterMinuteur();
    const series = {};
    Object.entries(brouillon.series).forEach(([id, liste]) => {
      if (liste.some((x) => x.fait)) series[id] = liste.map((x) => ({ kg: x.kg || null, reps: x.reps, fait: x.fait }));
    });
    const nb = Object.values(series).flat().filter((x) => x.fait).length;
    const form = ouvrirPanneau('Fin de la séance',
      `<p class="discret">${nb ? `${nb} ${circuit ? 'tour' : 'série'}${nb > 1 ? 's' : ''} cochée${nb > 1 ? 's' : ''}.` : 'Aucune série cochée : la séance sera notée comme faite.'}</p>
       ${htmlFinSeance()}
       <div class="erreurs" role="alert"></div>
       <button class="bouton" type="submit">Enregistrer la séance</button>`);
    feuille.onclose = () => { if (verrouEcran) { verrouEcran.release().catch(() => {}); verrouEcran = null; } feuille.onclose = null; };
    brancherFinSeance(form);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const fin = lireFinSeance(form);
      if (fin.erreur) { form.querySelector('.erreurs').textContent = fin.erreur; return; }
      localStorage.removeItem(CLE_SEANCE_EN_COURS);
      enregistrerSeance({
        date, statut: 'fait', type: 'muscu', focus: prevu.focus, duree: prevu.duree, planId: prevu.id,
        ...(nb ? { series } : {}), ...fin
      });
    });
  });
}
