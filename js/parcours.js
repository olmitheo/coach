// ============================================================
// parcours.js : tenir sur la durée
// ============================================================
// - Phases de 6 à 8 semaines (perte de poids) : à chaque phase, les séances changent de style.
// - Paliers : le grand objectif découpé en petites étapes, un palier de poids par phase.
//   Un palier est atteint quand le POIDS MOYEN SUR 7 JOURS passe dessous (jamais une seule pesée).
// - Entre deux phases : 1 ou 2 semaines de maintien proposées (calories à ta dépense, séances plus légères).
// - Mode pause (vacances, maladie, examens) : pas de séances imposées, calories au maintien,
//   puis une semaine de reprise plus légère.
// - Objectif atteint : félicitations, puis le choix de la suite.
// Tout est rangé dans le profil (etat.profil.parcours, .pause, .reprise) : il part dans le compte
// Supabase avec le reste du profil (table profils, déjà protégée par la RLS).

const SEMAINES_PHASE_MIN = 6;
const SEMAINES_PHASE_MAX = 8;
const JOURS_REPRISE = 7;
const MOTIFS_PAUSE = { vacances: 'Vacances', maladie: 'Maladie', examens: 'Examens', autre: 'Autre' };

// Les styles de séance, d'une phase à l'autre (la 4e phase reprend le 1er style, avec d'autres exercices)
const STYLES_PHASE = [
  { nom: 'Base', texte: null },
  { nom: 'Volume', texte: 'Phase {n} : séries plus longues, pour changer.' },
  { nom: 'Force', texte: 'Phase {n} : moins de répétitions, charges plus lourdes.' }
];
const REPS_PHASE = {
  debutant: ['12', '15', '10'],
  pratique: ['8–10', '10–12', '6–8'],
  habitue: ['6–8', '8–12', '4–6']
};
const REPOS_PHASE = [0, -30, 30];

// ----- Petits outils -----
function enPause(date = cleDuJour(), p = etat.profil) {
  const pause = p && p.pause;
  return !!pause && date >= pause.debut && (!pause.fin || date <= pause.fin);
}
function enMaintienPrevu(date = cleDuJour(), p = etat.profil) {
  const m = p && p.parcours && p.parcours.maintien;
  return !!m && date >= m.debut && date <= m.fin;
}
function enReprise(date = cleDuJour(), p = etat.profil) {
  const r = p && p.reprise;
  return !!r && date >= r.debut && date <= r.fin;
}
// Les calories : 'pause', 'maintien' et 'atteint' (objectif de poids atteint) = manger à sa dépense
function modeCalories(p, date = cleDuJour()) {
  if (!p) return 'normal';
  if (enPause(date, p)) return 'pause';
  if (enMaintienPrevu(date, p)) return 'maintien';
  if (parcoursActif(p) && p.parcours.atteint) return 'atteint';
  return 'normal';
}
function parcoursActif(p = etat.profil) {
  return !!(p && p.parcours && p.objectif === 'perte' && p.parcours.cle === clePourParcours(p));
}
function clePourParcours(p) { return `${p.objectif}|${p.poidsVise}`; }
function finPhase(phase) { return ajouterJours(phase.debut, phase.semaines * 7 + (phase.prolongation || 0)); }
// Le numéro de phase, pour varier les séances (1 hors perte de poids)
function numeroPhase(p = etat.profil) { return parcoursActif(p) ? p.parcours.phase.numero : 1; }
function stylePhase(numero) { return (numero - 1) % STYLES_PHASE.length; }

// ============================================================
// Créer le parcours : phases et paliers
// ============================================================
function creerParcours(p) {
  const depart = poidsActuel().kg;
  const perte = depart - p.poidsVise;
  if (perte <= 0) return null;
  const plan = calculerPlan({ ...p, pause: null, parcours: null }, depart);
  const semainesTotal = plan.semaines || Math.ceil(perte / 0.5);
  const nbPhases = Math.max(1, Math.round(semainesTotal / 7));
  const semaines = Math.max(SEMAINES_PHASE_MIN, Math.min(SEMAINES_PHASE_MAX, Math.round(semainesTotal / nbPhases)));
  const paliers = Array.from({ length: nbPhases }, (_, i) => (i === nbPhases - 1
    ? p.poidsVise
    : Math.round((depart - (perte * (i + 1)) / nbPhases) * 10) / 10));
  return {
    cle: clePourParcours(p), debut: cleDuJour(), poidsDepart: Math.round(depart * 10) / 10, paliers,
    phase: { numero: 1, debut: cleDuJour(), semaines, poidsDebut: Math.round(depart * 10) / 10 },
    palierAtteint: 0, maintien: null, proposition: null, felicitation: null, atteint: null
  };
}

// ============================================================
// Chaque jour : faire avancer le parcours (appelé à l'ouverture et à l'affichage d'Aujourd'hui)
// ============================================================
function majParcours() {
  const p = etat.profil;
  if (!p) return false;
  const auj = cleDuJour();
  let change = false;

  // 1. La pause se termine (date de fin passée) : semaine de reprise plus légère
  if (p.pause && p.pause.fin && p.pause.fin < auj) { terminerPause(p.pause.fin); change = true; }
  if (p.reprise && p.reprise.fin < auj) { delete p.reprise; change = true; }

  // 2. Le parcours n'existe que pour une perte de poids avec un poids visé
  const cleOk = !!p.parcours && p.parcours.cle === clePourParcours(p);
  if (p.objectif !== 'perte' || !p.poidsVise) {
    if (p.parcours) { delete p.parcours; change = true; }
    return change;
  }
  if (!cleOk) {
    const nouveau = p.poidsVise < poidsActuel().kg ? creerParcours(p) : null;
    if (nouveau) { p.parcours = nouveau; change = true; } else if (p.parcours) { delete p.parcours; change = true; }
    if (!p.parcours) return change;
  }
  const pc = p.parcours;
  if (enPause(auj, p)) return change; // en pause : le parcours attend

  // 3. Les paliers et l'objectif : d'après le poids moyen sur 7 jours
  const moyenne = poidsMoyen7j(auj);
  if (moyenne !== null) {
    let atteints = pc.palierAtteint;
    while (atteints < pc.paliers.length && moyenne <= pc.paliers[atteints] + 0.001) atteints += 1;
    if (atteints > pc.palierAtteint) {
      pc.palierAtteint = atteints;
      if (atteints < pc.paliers.length) {
        pc.felicitation = { palier: atteints, date: auj, poids: Math.round(moyenne * 10) / 10 };
        notifierEvenement(`palier-${pc.debut}-${atteints}`, `Palier ${atteints} atteint !`,
          `Ton poids moyen sur 7 jours est passé à ${fmt(pc.felicitation.poids, 1)} kg. Bravo !`, '#aujourdhui');
      }
      change = true;
    }
    if (!pc.atteint && moyenne <= p.poidsVise + 0.001) {
      pc.atteint = { date: auj, poids: Math.round(moyenne * 10) / 10 };
      notifierEvenement(`objectif-${pc.debut}`, 'Objectif atteint !',
        `Ton poids moyen sur 7 jours est à ${fmt(pc.atteint.poids, 1)} kg. Bravo, ouvre l’appli pour choisir la suite.`, '#aujourdhui');
      pc.felicitation = null;
      change = true;
    }
  }

  // 4. Fin de la semaine (ou des 2 semaines) de maintien : une nouvelle phase commence
  if (pc.maintien && pc.maintien.fin < auj) {
    nouvellePhase(ajouterJours(pc.maintien.fin, 1));
    change = true;
  }
  // 5. Fin de phase : on propose une pause de maintien (une seule fois)
  if (!pc.maintien && !pc.proposition && !pc.atteint && auj >= finPhase(pc.phase)) {
    pc.proposition = { date: auj };
    change = true;
  }
  return change;
}

function nouvellePhase(debut) {
  const pc = etat.profil.parcours;
  pc.phase = {
    numero: pc.phase.numero + 1, debut, semaines: pc.phase.semaines,
    poidsDebut: Math.round(poidsActuel().kg * 10) / 10
  };
  pc.maintien = null;
  pc.proposition = null;
  pc.nouvellePhaseVue = false;
  // Les semaines qui viennent se refont avec le style de la nouvelle phase
  reorganiserTout();
}
// Refait la semaine en cours (à partir d'aujourd'hui) et efface les semaines suivantes
function reorganiserTout() {
  if (reglagesSport()) reorganiser(lundiDe(cleDuJour()));
}

// ============================================================
// Mode pause
// ============================================================
function commencerPause(motif, fin) {
  const auj = cleDuJour();
  etat.profil.pause = { debut: auj, fin: fin || null, motif };
  delete etat.profil.reprise;
  reorganiserTout();
  sauver();
}
// La pause se termine : la phase en cours est prolongée d'autant, puis une semaine de reprise
function terminerPause(dernierJour) {
  const p = etat.profil;
  const pause = p.pause;
  if (!pause) return;
  const jours = Math.max(0, ecartEnJours(pause.debut, dernierJour) + 1);
  if (parcoursActif(p) && !p.parcours.maintien) p.parcours.phase.prolongation = (p.parcours.phase.prolongation || 0) + jours;
  p.pausesPassees = (p.pausesPassees || []).concat([{ debut: pause.debut, fin: dernierJour, motif: pause.motif }]).slice(-10);
  delete p.pause;
  const debutReprise = ajouterJours(dernierJour, 1);
  p.reprise = { debut: debutReprise, fin: ajouterJours(debutReprise, JOURS_REPRISE - 1) };
  reorganiserTout();
}
function reprendreMaintenant() {
  terminerPause(ajouterJours(cleDuJour(), -1));
  sauver();
}

function ouvrirPause() {
  const form = ouvrirPanneau('Mettre en pause',
    `<p class="discret">Pendant la pause : pas de séance imposée, et tes calories passent au maintien (tu manges à ta dépense). Ta flamme continue si tu ouvres l’appli. Au retour, une semaine de reprise plus légère.</p>
     <fieldset class="champ"><legend>Pourquoi ?</legend>
       <div class="pastilles">${Object.entries(MOTIFS_PAUSE).map(([cle, nom], i) => `<label><input type="radio" name="motif" value="${cle}" ${i === 0 ? 'checked' : ''}>${nom}</label>`).join('')}</div>
     </fieldset>
     <label class="champ"><span>Dernier jour de pause <span class="discret">(facultatif)</span></span>
       <input class="saisie" type="date" name="fin" min="${cleDuJour()}">
     </label>
     <p class="discret">Sans date, la pause dure jusqu’à ce que tu appuies sur « Reprendre ».</p>
     <div class="erreurs" role="alert"></div>
     <button class="bouton" type="submit">Commencer la pause</button>`);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fin = form.fin.value;
    if (fin && fin < cleDuJour()) { form.querySelector('.erreurs').textContent = 'La date de fin doit être aujourd’hui ou plus tard.'; return; }
    commencerPause(form.motif.value, fin || null);
    document.getElementById('feuille').close();
    afficher();
  });
}

// ----- Le bloc « Mode pause » du profil -----
function htmlPauseProfil() {
  const p = etat.profil;
  if (enPause()) {
    return `
      <section>
        <h2>Mode pause</h2>
        <p class="texte">En pause (${MOTIFS_PAUSE[p.pause.motif] || 'Pause'}) depuis le ${dateCourte(p.pause.debut)}${p.pause.fin ? `, jusqu’au ${dateCourte(p.pause.fin)} inclus` : ''}.</p>
        <button class="bouton secondaire" type="button" id="reprendre-pause">Reprendre maintenant</button>
      </section>`;
  }
  return `
    <section>
      <h2>Mode pause</h2>
      <p class="discret">Vacances, maladie, examens : mets le programme en pause. Pas de séance imposée, calories au maintien, puis une semaine de reprise plus légère.${enReprise() ? ` Semaine de reprise en cours jusqu’au ${dateCourte(p.reprise.fin)}.` : ''}</p>
      <button class="bouton secondaire" type="button" id="commencer-pause">Mettre en pause</button>
    </section>`;
}
function brancherPauseProfil() {
  const c = document.getElementById('commencer-pause');
  if (c) c.addEventListener('click', ouvrirPause);
  const r = document.getElementById('reprendre-pause');
  if (r) r.addEventListener('click', () => { reprendreMaintenant(); afficher(); });
}

// L'objectif de poids atteint, dont la suite n'est pas encore choisie : { date, poids }, ou null
function objectifAtteintEnCours(p = etat.profil) {
  if (parcoursActif(p) && p.parcours.atteint) return p.parcours.atteint;
  const { kg } = poidsActuel();
  return poidsViseAtteint(p, kg) ? { date: cleDuJour(), poids: Math.round(kg * 10) / 10 } : null;
}
function htmlObjectifAtteint(p, atteint) {
  return `
    <section class="carte parcours bravo">
      <h2>Objectif atteint !</h2>
      <p class="texte">Ton poids est passé à ${fmt(atteint.poids, 1)} kg : tu as atteint ton objectif de ${fmt(p.poidsVise, 1)} kg. Bravo, c’est le résultat de semaines de régularité.</p>
      <p class="texte">En attendant ton choix, tes calories sont au maintien : tu manges à ta dépense. Et maintenant ?</p>
      <div class="choix-suite">
        <button class="bouton" type="button" data-parcours="suite-maintien">Rester à ce poids</button>
        ${p.objectif === 'masse' ? '' : '<button class="bouton secondaire" type="button" data-parcours="suite-muscle">Prendre du muscle</button>'}
        <button class="bouton secondaire" type="button" data-parcours="suite-nouveau">Choisir un nouvel objectif</button>
        <button class="bouton secondaire" type="button" data-parcours="suite-pause">Faire une pause</button>
      </div>
    </section>`;
}

// ============================================================
// L'écran Aujourd'hui : les cartes du parcours
// ============================================================
function htmlCartesParcours() {
  const p = etat.profil;
  const auj = cleDuJour();
  const cartes = [];

  if (enPause(auj)) {
    cartes.push(`
      <section class="carte parcours">
        <h2>En pause · ${MOTIFS_PAUSE[p.pause.motif] || 'Pause'}</h2>
        <p class="texte">${p.pause.fin ? `Jusqu’au ${dateCourte(p.pause.fin)} inclus.` : 'Sans date de fin.'} Pas de séance imposée, et tes calories sont au maintien. Profite, et bouge si tu en as envie.</p>
        <button class="bouton secondaire" type="button" data-parcours="reprendre">Reprendre maintenant</button>
      </section>`);
    return cartes.join('');
  }
  if (enReprise(auj)) {
    cartes.push(`<div class="titre-info discret"><span>Semaine de reprise jusqu’au ${dateCourte(p.reprise.fin)}</span>${boutonInfo('Semaine de reprise', 'Une séance de moins cette semaine, et des séances de muscu plus courtes.')}</div>`);
  }
  // Objectif atteint : félicitations et la suite (aussi pour une prise de masse, qui n'a pas de paliers)
  // La question revient après une pause : elle reste là tant que la suite n'est pas choisie.
  const atteint = objectifAtteintEnCours();
  if (atteint) return cartes.join('') + htmlObjectifAtteint(p, atteint);
  if (!parcoursActif(p)) return cartes.join('');
  const pc = p.parcours;

  // Un palier atteint
  if (pc.felicitation) {
    cartes.push(`
      <section class="carte parcours bravo">
        <h2>Palier ${pc.felicitation.palier} atteint !</h2>
        <p class="texte">Ton poids moyen sur 7 jours est passé à ${fmt(pc.felicitation.poids, 1)} kg. Prochaine étape : ${fmt(pc.paliers[pc.felicitation.palier], 1)} kg.</p>
        <button class="bouton secondaire" type="button" data-parcours="merci">Merci !</button>
      </section>`);
  }
  // Fin de phase : pause de maintien proposée
  if (pc.proposition) {
    cartes.push(`
      <section class="carte parcours">
        <h2>Phase ${pc.phase.numero} terminée</h2>
        <p class="texte">Avant la phase suivante, tu peux faire 1 ou 2 semaines de maintien : tu manges à ta dépense, sans déficit, et les séances sont un peu plus légères. Ça aide le corps et la tête à tenir sur la durée.</p>
        <div class="deux-boutons">
          <button class="bouton" type="button" data-parcours="maintien-1">1 semaine</button>
          <button class="bouton" type="button" data-parcours="maintien-2">2 semaines</button>
        </div>
        <button class="bouton secondaire" type="button" data-parcours="continuer">Non merci, je continue</button>
      </section>`);
  } else if (enMaintienPrevu(auj)) {
    cartes.push(`<div class="titre-info discret"><span>Maintien jusqu’au ${dateCourte(pc.maintien.fin)}</span>${boutonInfo('Semaines de maintien', `Calories à ta dépense, séances plus légères. La phase ${pc.phase.numero + 1} commence ensuite.`)}</div>`);
  } else if (!pc.nouvellePhaseVue && pc.phase.numero > 1) {
    const style = STYLES_PHASE[stylePhase(pc.phase.numero)];
    cartes.push(`
      <section class="carte parcours">
        <h2>Phase ${pc.phase.numero} : c’est parti</h2>
        <p class="texte">${pc.phase.semaines} semaines. Tes calories sont recalculées sur ton poids actuel (${fmt(pc.phase.poidsDebut, 1)} kg), et tes séances changent de style${style.texte ? ` : ${style.texte.replace('Phase {n} : ', '').replace(/\.$/, '')}` : ' : de nouveaux exercices'}.</p>
        <button class="bouton secondaire" type="button" data-parcours="phase-vue">Compris</button>
      </section>`);
  }
  return cartes.join('');
}

// Le chemin parcouru dans le palier en cours, d'après le poids moyen sur 7 jours
function chiffresPalier() {
  const pc = etat.profil.parcours;
  const numero = Math.min(pc.palierAtteint + 1, pc.paliers.length);
  const depart = numero > 1 ? pc.paliers[numero - 2] : pc.poidsDepart; // le palier précédent, ou le départ
  const cible = pc.paliers[numero - 1];
  const actuel = poidsActuel().kg;
  return {
    numero, cible,
    perdu: Math.max(0, depart - actuel),
    reste: Math.max(0, actuel - cible),
    pourcent: depart > cible ? Math.max(0, Math.min(100, Math.round(((depart - actuel) / (depart - cible)) * 100))) : 0
  };
}
// « 1,8 kg perdus · encore 2,2 kg » et la barre, sous le titre d'Aujourd'hui (le détail est dans Suivi)
function htmlPalierCourt() {
  if (!parcoursActif() || enPause() || etat.profil.parcours.atteint) return '';
  const c = chiffresPalier();
  const perdu = Math.round(c.perdu * 10) / 10;
  return `
    <a class="auj-palier" href="#suivi">
      <span class="auj-ligne"><span><b>${fmt(perdu, perdu ? 1 : 0)} kg perdu${perdu > 1 ? 's' : ''}</b> · encore ${fmt(c.reste, 1)} kg</span><span class="discret">Palier ${c.numero} sur ${etat.profil.parcours.paliers.length}</span></span>
      <span class="barre epaisse" role="img" aria-label="${c.pourcent} % du palier"><span class="accent" style="width: ${c.pourcent}%"></span></span>
    </a>`;
}
// La carte détaillée du palier, dans Suivi
function htmlCartePalier() {
  if (!parcoursActif()) return '';
  const pc = etat.profil.parcours;
  if (pc.atteint) return ''; // la carte « Objectif atteint » s'affiche déjà
  const auj = cleDuJour();
  const { numero, cible, reste, pourcent } = chiffresPalier();
  const semaine = Math.min(pc.phase.semaines, Math.floor(Math.max(0, ecartEnJours(pc.phase.debut, auj)) / 7) + 1);
  const maintien = enMaintienPrevu(auj);
  const c = compteARebours(); // l'objectif final, replié sous le palier
  return `
    <section class="carte palier" id="carte-palier">
      <h2>Palier ${numero} sur ${pc.paliers.length}</h2>
      <div class="auj-titre">Prochain palier : ${fmt(cible, 1)} kg</div>
      <div class="barre epaisse" role="img" aria-label="${pourcent} % du palier"><div class="accent" style="width: ${pourcent}%"></div></div>
      <div class="titre-ligne discret"><span>Encore ${fmt(reste, 1)} kg</span><span>${maintien ? `Maintien jusqu’au ${dateCourte(pc.maintien.fin)}` : `Phase ${pc.phase.numero}, semaine ${semaine} sur ${pc.phase.semaines}`}</span></div>
      ${c && !c.atteint ? htmlPli('objectif', `Objectif final : ${fmt(etat.profil.poidsVise, 1)} kg`, `Encore ${fmt(c.reste, 1)} kg · semaine ${c.semaine} sur ${c.totalSemaines}`, htmlAvanceeObjectif(c)) : ''}
    </section>`;
}

function brancherCartesParcours() {
  document.querySelectorAll('[data-parcours]').forEach((b) => b.addEventListener('click', () => {
    const p = etat.profil;
    const pc = p.parcours;
    const action = b.dataset.parcours;
    if (action === 'reprendre') reprendreMaintenant();
    else if (action === 'merci') pc.felicitation = null;
    else if (action === 'phase-vue') pc.nouvellePhaseVue = true;
    else if (action === 'maintien-1' || action === 'maintien-2') {
      const semaines = action === 'maintien-1' ? 1 : 2;
      pc.maintien = { debut: cleDuJour(), fin: ajouterJours(cleDuJour(), semaines * 7 - 1), semaines };
      pc.proposition = null;
      reorganiserTout();
    } else if (action === 'continuer') {
      nouvellePhase(cleDuJour());
    } else if (action === 'suite-maintien') {
      const atteint = objectifAtteintEnCours();
      if (pc && pc.atteint) pc.atteint.choix = 'maintien';
      if (atteint) p.objectifAtteint = { ...atteint, ancien: p.poidsVise };
      p.objectif = 'maintien';
      reorganiserTout();
    } else if (action === 'suite-muscle' || action === 'suite-nouveau') {
      // On passe par « Modifier mes réponses », pour choisir le poids visé et le rythme
      // (on attend le changement d'écran, qui referme sinon « Modifier mes réponses »)
      window.addEventListener('hashchange', () => {
        commencerInstallation();
        if (action === 'suite-muscle') installation.brouillon.objectif = 'masse';
        afficher();
        window.scrollTo(0, 0);
      }, { once: true });
      location.hash = '#profil';
      return;
    } else if (action === 'suite-pause') {
      ouvrirPause(); // après la pause, la question « Et maintenant ? » reviendra
      return;
    }
    sauver();
    afficher();
  }));
}

// ============================================================
// La séance du jour sur l'écran Aujourd'hui, et « Je n'ai pas fait ma séance »
// ============================================================
function htmlSeanceAujourdhui() {
  if (!reglagesSport()) return '';
  const auj = cleDuJour();
  const plan = planDeLaSemaine(lundiDe(auj));
  const s = plan && plan.jours[auj];
  if (!s) return '';
  appliquerChoixRecup(plan, auj); // la version légère, si tu l'as choisie
  const prevu = plan.jours[auj];
  const reels = seancesDuJour(auj);
  const dejaNote = reels.some((r) => r.statut !== 'ajoutee');
  if (prevu.type === 'repos') {
    return `
      <section class="carte">
        <h2>Séance du jour</h2>
        <div class="auj-titre">${prevu.pause ? 'Pause' : 'Repos'}</div>
        ${reels.length ? '<div class="discret">Séance en plus notée</div>' : ''}
      </section>`;
  }
  const faite = reels.some((r) => r.statut !== 'ajoutee' && seanceRealisee(r));
  const enCours = prevu.type === 'muscu' && brouillonSeance(prevu);
  return `
    <section class="carte">
      <a class="carte-lien" href="#sport" data-voir-seance>
        <h2>Séance du jour</h2>
        <div class="auj-titre">${echapper(prevu.titre)}</div>
        <div class="discret">${dejaNote ? (faite ? 'Séance notée' : 'Pas faite, semaine réorganisée') : [prevu.duree ? `${prevu.duree} min` : '', prevu.legere ? 'Allégée' : { intense: 'Intense', modere: 'Modérée', leger: 'Légère' }[prevu.intensite] || ''].filter(Boolean).join(' · ')}</div>
      </a>
      ${dejaNote ? '' : `
      <button class="bouton" type="button" id="commencer-aujourdhui">${enCours ? 'Reprendre' : 'Commencer'}</button>
      ${htmlVersionLegere(plan, auj)}
      <button class="lien-discret" type="button" id="seance-pas-faite">Je n’ai pas fait ma séance</button>`}
    </section>`;
}
// Ouvre l'onglet Sport sur le jour d'aujourd'hui
function voirSeanceDuJour() {
  decalageSport = 0;
  jourSportChoisi = cleDuJour();
  location.hash = '#sport';
}
function brancherSeanceAujourdhui() {
  if (reglagesSport()) brancherVersionLegere(planDeLaSemaine(lundiDe(cleDuJour())), cleDuJour());
  document.querySelectorAll('[data-voir-seance]').forEach((x) => x.addEventListener('click', (e) => { e.preventDefault(); voirSeanceDuJour(); }));
  const c = document.getElementById('commencer-aujourdhui');
  // Muscu et circuit : la séance s'ouvre tout de suite ; course, padel… : le détail est dans Sport
  if (c) c.addEventListener('click', () => {
    const auj = cleDuJour();
    const s = planDeLaSemaine(lundiDe(auj)).jours[auj];
    if (s.type === 'muscu') ouvrirSeanceEnCours(auj, s);
    else voirSeanceDuJour();
  });
  const b = document.getElementById('seance-pas-faite');
  if (!b) return;
  b.addEventListener('click', async () => {
    const auj = cleDuJour();
    const s = planDeLaSemaine(lundiDe(auj)).jours[auj];
    if (!await demander('Séance pas faite ?', 'La séance du jour sera marquée « pas faite », et le reste de la semaine sera réorganisé.', { oui: 'Pas faite' })) return;
    noterSeance({ date: auj, statut: 'pas-faite', type: s.type, planId: s.id });
  });
}
