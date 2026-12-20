// ============================================================
// ecran-sport.js : l'écran Sport (la semaine, prévu et réel) et les réglages du sport
// ============================================================

let decalageSport = 0;        // 0 = cette semaine, -1 la précédente, +1 la suivante
let jourSportChoisi = null;   // le jour affiché en détail

const COURTS = { muscu: 'Muscu', cardio: 'Cardio', padel: 'Padel', leger: 'Léger', recup: 'Récup', repos: 'Repos', test: 'Test' };

function libelleCourt(s) {
  if (!s) return '';
  if (s.type === 'muscu') return s.focus === 'haut' ? 'Haut' : 'Bas';
  if (s.type === 'cardio') return { fractionne: 'Fract.', agilite: 'Appuis', longue: 'Longue', footing: 'Footing' }[s.sorte] || 'Cardio';
  return COURTS[s.type] || '';
}

// Le niveau qui règle les explications d'un exercice
function niveauPourExercice(id) {
  const r = reglagesSport();
  const cat = EXERCICES[id] ? EXERCICES[id].cat : 'haut';
  return cat === 'cardio' ? r.niveauCourse : r.niveauMuscu;
}

// ----- Une séance prévue, avec ses exercices (vérifiés juste avant l'affichage) -----
function htmlExercices(s) {
  if (!s.exercices || !s.exercices.length) return '';
  const pris = new Set();
  let retires = 0;
  const lignes = s.exercices.map((e) => {
    const v = exercicePourAffichage(e.id, pris); // vérification des exercices bloqués
    if (!v) { retires += 1; return ''; }
    pris.add(v.id);
    const niveau = niveauPourExercice(e.id);
    const charge = chargeConseillee(e.id, e.reps, v);
    const prescription = e.series ? `${e.series} × ${e.reps}${e.repos ? ` · repos ${e.repos >= 120 ? `${e.repos / 60} min` : `${e.repos} s`}` : ''}` : (e.duree ? `${e.duree} min` : '');
    const raison = v.raison === 'bloque' ? 'exercice bloqué' : 'selon ton matériel';
    return `
      <details class="exercice">
        <summary>
          <span class="nom">${echapper(v.nom)}${v.remplace ? `<span class="discret"> · remplace ${echapper(v.remplace)} (${raison})</span>` : ''}</span>
          <span class="discret">${prescription}${charge ? ` · ≈ ${fmt(charge, charge % 1 ? 1 : 0)} kg` : ''}</span>
          ${v.consigne ? `<span class="consigne">${echapper(v.consigne)}</span>` : ''}
        </summary>
        <div class="exercice-detail">
          <div class="discret">${echapper(v.muscles)}</div>
          <p>${echapper(texteExecution(v, niveau))}</p>
          ${e.series && EXERCICES[e.id].cat !== 'gainage' && EXERCICES[e.id].cat !== 'mobilite' && !charge && v.lieu === 'salle'
            ? '<p class="discret">Charge : choisis-la pour qu’il te reste 2 répétitions en réserve à la fin de chaque série.</p>' : ''}
        </div>
      </details>`;
  }).join('');
  return `<div class="liste-exercices">${lignes}</div>${retires ? `<p class="discret">${retires} exercice${retires > 1 ? 's' : ''} retiré${retires > 1 ? 's' : ''} : bloqué${retires > 1 ? 's' : ''} et sans remplaçant possible.</p>` : ''}`;
}

// Les explications de la séance test
function htmlExplicationTest(s) {
  const r = reglagesSport();
  const premiers = s.exercices.map((e) => exercicePourAffichage(e.id)).filter(Boolean);
  const avecCharges = premiers.some((v) => v.lieu === 'salle');
  const footing = s.footing ? `
    <div class="etape-test">
      <h3>1. Footing de 20 minutes</h3>
      <p>Après 5 à 10 min d’échauffement en trottinant, cours 20 minutes à une allure <b>soutenue mais tenable</b> : tu peux dire quelques mots, pas tenir une conversation. ${r.niveauCourse === 'debutant' ? 'Si tu dois marcher, marche, puis reprends : c’est ton point de départ, il n’y a pas de bon ou de mauvais résultat. ' : ''}Note la distance parcourue : elle fixera tes allures.</p>
    </div>` : '';
  let muscu;
  if (s.variante === 'apprentissage') {
    muscu = `<p>Cette première fois sert à <b>apprendre les mouvements</b>. Prends une charge légère, avec laquelle tu pourrais faire au moins 15 répétitions, et fais 2 séries de 10 en soignant la technique. On cherchera tes vraies charges dans 2 ou 3 semaines, quand les gestes seront naturels.</p>`;
  } else if (avecCharges) {
    muscu = `
      <p>Pour chaque exercice, cherche la charge que tu soulèves <b>8 fois en gardant 2 répétitions en réserve</b> (tu aurais pu en faire 10, pas plus).</p>
      <ol class="etapes-test">
        <li>Échauffe-toi progressivement : 10 répétitions avec la barre à vide (ou la machine au plus léger).</li>
        <li>Monte par paliers : 6 répétitions un peu plus lourd, puis 4 répétitions encore plus lourd, avec 1 à 2 min de repos entre chaque.</li>
        <li>Fais une série de 8. S’il t’en restait plus de 2, ajoute 2,5 à 5 kg et recommence après 2 à 3 min de repos. S’il t’en restait moins de 2, enlève un peu de charge.</li>
        <li>Ne va jamais jusqu’à l’échec : la technique passe avant la charge.</li>
      </ol>`;
  } else {
    muscu = '<p>Sans matériel, on mesure des répétitions : pour chaque exercice, fais-en le maximum en 1 minute, proprement, avec 2 min de repos entre chaque. Pour la planche, tiens le plus longtemps possible.</p>';
  }
  return `${footing}<div class="etape-test"><h3>${s.footing ? '2. ' : ''}Muscu</h3>${muscu}</div>`;
}

function htmlPrevu(s, date) {
  if (!s) return '<p class="discret">Pas de séance prévue.</p>';
  const ref = referenceSport();
  return `
    <div class="titre-ligne">
      <h2 class="grand">${echapper(s.titre)}</h2>
      ${s.duree ? `<span class="discret">${s.duree} min</span>` : ''}
    </div>
    ${s.intensite && s.type !== 'repos' ? `<div><span class="etiquette ${s.intensite}">${{ intense: 'Intense', leger: 'Légère', repos: '' }[s.intensite] || ''}</span></div>` : ''}
    ${s.description ? `<p class="texte">${echapper(s.description)}</p>` : ''}
    ${s.allure ? `<p class="texte">${s.allureTexte && s.allureTexte.endsWith('rapides') ? `${s.allureTexte} : ` : 'Allure : '}<b>vers ${s.allure}</b>${s.allureTexte && !s.allureTexte.endsWith('rapides') ? `. ${s.allureTexte}` : ''}</p>`
      : s.allureTexte ? `<p class="texte">${s.allureTexte}</p>` : ''}
    ${s.type === 'cardio' && !ref.allure && s.sorte !== 'agilite' ? '<p class="discret">Tes allures seront calculées après la séance test.</p>' : ''}
    ${s.type === 'test' ? htmlExplicationTest(s) : ''}
    ${htmlExercices(s)}`;
}

// Une ligne de réel : « Fait comme prévu », « Footing 45 min · 8,1 km · 5:33 / km »…
function texteReel(r) {
  if (r.statut === 'pas-faite') return 'Pas faite';
  const morceaux = [];
  const nom = r.statut === 'fait' ? 'Fait comme prévu' : (TYPES_REELS[r.type] || {}).nom || 'Séance';
  if (r.type === 'muscu' && r.zone && r.statut !== 'fait') morceaux.push({ haut: 'haut du corps', bas: 'bas du corps', complet: 'tout le corps' }[r.zone]);
  if (r.duree) morceaux.push(`${r.duree} min`);
  if (r.distance) morceaux.push(`${fmt(r.distance, r.distance % 1 ? 1 : 0)} km`);
  const allure = r.allure || allureDe(r.duree, r.distance);
  if (allure && (TYPES_REELS[r.type] || {}).course) morceaux.push(texteAllure(allure));
  if (r.resultats && r.resultats.distance) morceaux.push(`test : ${fmt(r.resultats.distance, 2)} km en 20 min (${texteAllure(allureDe(20, r.resultats.distance))})`);
  return `${r.statut === 'ajoutee' ? 'Ajoutée : ' : ''}${nom}${morceaux.length ? ` · ${morceaux.join(' · ')}` : ''}`;
}

function htmlReels(date) {
  const reels = seancesDuJour(date);
  if (!reels.length) return '';
  return `<div class="liste reels">${reels.map((r) => `
    <div class="reel" data-reel="${r.id}">
      <div class="titre-ligne">
        <span class="${r.statut === 'pas-faite' ? 'discret' : 'fort'}">${echapper(texteReel(r))}</span>
        <button class="lien" type="button" data-action="annuler-reel">Annuler</button>
      </div>
      ${seanceRealisee(r) ? `
      <div class="ressenti" role="group" aria-label="Ressenti">
        <span class="discret">Ressenti</span>
        ${Object.entries(RESSENTIS).map(([cle, nom]) => `<button type="button" data-ressenti="${cle}" aria-pressed="${r.ressenti === cle}">${nom}</button>`).join('')}
      </div>` : ''}
    </div>`).join('')}</div>`;
}

const ecranSport = {
  html() {
    const r = reglagesSport();
    if (!r) {
      return `
        <header class="entete"><h1>Sport</h1>${boutonProfil()}</header>
        <section class="carte">
          <h2 class="grand">Ta semaine de sport</h2>
          <p class="texte">L’appli construit ta semaine toute seule : muscu, cardio, séances légères, en tenant compte de tes tournois de padel. Commence par quelques réglages.</p>
          <a class="bouton" href="#sport-reglages">Régler mon sport</a>
        </section>`;
    }
    const auj = cleDuJour();
    const lundi = ajouterJours(lundiDe(auj), 7 * decalageSport);
    const plan = planDeLaSemaine(lundi);
    const jours = joursDeLaSemaine(lundi);
    if (!jourSportChoisi || !jours.includes(jourSportChoisi)) jourSportChoisi = jours.includes(auj) ? auj : lundi;
    const d = jourSportChoisi;
    const prevu = plan.jours[d];
    const reels = seancesDuJour(d);
    const proposition = decalageSport === 0 ? propositionNiveau() : null;
    const lettres = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

    const bandeau = jours.map((j, i) => {
      const s = plan.jours[j];
      const rl = seancesDuJour(j);
      const marque = rl.some((x) => x.statut === 'pas-faite') && !rl.some(seanceRealisee) ? '✕' : rl.length ? '✓' : '';
      return `
        <button type="button" class="jour-sport${j === d ? ' choisi' : ''}${j === auj ? ' aujourdhui' : ''}${s && s.intensite === 'intense' ? ' intense' : ''}" data-jour="${j}" aria-pressed="${j === d}" aria-label="${dateLongue(j)} : ${s ? echapper(s.titre) : 'rien de prévu'}${rl.length ? ', noté' : ''}">
          <span class="lettre">${lettres[i]}</span>
          <span class="numero">${Number(j.slice(8))}</span>
          <span class="type">${libelleCourt(s)}</span>
          <span class="marque" aria-hidden="true">${marque}</span>
        </button>`;
    }).join('');

    const tournois = jours.map((j, i) => `
      <label><input type="checkbox" data-tournoi="${j}" ${estTournoi(j) ? 'checked' : ''} ${j < auj ? 'disabled' : ''}>${lettres[i]}</label>`).join('');

    const passe = d <= auj;
    const dejaNote = reels.some((x) => x.statut !== 'ajoutee');
    const actions = prevu && prevu.type !== 'repos' && passe && !dejaNote ? `
      <div class="actions-seance">
        <button class="bouton" type="button" data-action="fait">Fait comme prévu</button>
        <div class="deux-boutons">
          <button class="bouton secondaire" type="button" data-action="autre">J’ai fait autre chose</button>
          <button class="bouton secondaire" type="button" data-action="pas-faite">Pas faite</button>
        </div>
      </div>` : (prevu && !passe && prevu.type !== 'repos' ? `<p class="discret">À faire ${d === ajouterJours(auj, 1) ? 'demain' : `le ${dateLongue(d).toLowerCase()}`}.</p>` : '');

    return `
      <div id="ecran-sport" style="display: contents">
        <header class="entete"><h1>Sport</h1>${boutonProfil()}</header>

        ${proposition ? `
        <section class="carte proposition">
          <h2>Passer au niveau supérieur ?</h2>
          <p class="texte">Tes séances de ${proposition.discipline === 'muscu' ? 'muscu' : 'course'} sont notées faciles depuis 3 semaines. Tu peux passer de « ${NIVEAUX_SPORT[proposition.actuel].nom} » à « ${NIVEAUX_SPORT[proposition.suivant].nom} » : ${NIVEAUX_SPORT[proposition.suivant].detail.toLowerCase()}.</p>
          <div class="deux-boutons">
            <button class="bouton secondaire" type="button" data-action="niveau-plus-tard" data-discipline="${proposition.discipline}">Plus tard</button>
            <button class="bouton" type="button" data-action="niveau-accepter" data-discipline="${proposition.discipline}">Passer au niveau</button>
          </div>
        </section>` : ''}

        <div class="choix-semaine">
          <button class="lien" type="button" data-semaine="-1">‹ Précédente</button>
          <span>Du ${dateCourte(lundi)} au ${dateCourte(ajouterJours(lundi, 6))}</span>
          <button class="lien" type="button" data-semaine="1" ${decalageSport >= 1 ? 'disabled' : ''}>Suivante ›</button>
        </div>

        <div class="bandeau-semaine">${bandeau}</div>

        <section class="tournois">
          <div class="titre-ligne"><h2>Tournois de padel</h2><span class="discret">touche les jours</span></div>
          <div class="pastilles jours" role="group" aria-label="Jours de tournoi de padel">${tournois}</div>
        </section>

        <section class="carte seance-du-jour">
          <div class="discret">${dateLongue(d)}${d === auj ? ' · aujourd’hui' : ''}</div>
          ${htmlPrevu(prevu, d)}
          ${htmlReels(d)}
          ${actions}
        </section>

        ${d <= auj ? '<button class="bouton secondaire" type="button" data-action="ajouter">Ajouter une séance non prévue</button>' : ''}
        <p class="discret">Ce que tu as vraiment fait compte pour tes statistiques et tes allures. Quand tu notes autre chose que le prévu, la suite de la semaine se réorganise.</p>
      </div>`;
  },

  brancher() {
    const zone = document.getElementById('ecran-sport');
    if (!zone) return;
    const auj = cleDuJour();

    zone.addEventListener('change', (e) => {
      const date = e.target.dataset.tournoi;
      if (!date) return;
      etat.tournois = (etat.tournois || []).filter((t) => t !== date);
      if (e.target.checked) etat.tournois.push(date);
      etat.tournois.sort();
      reorganiser(lundiDe(date)); // le reste de la semaine se réorganise
      sauver();
      afficher();
    });

    zone.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.jour) { jourSportChoisi = b.dataset.jour; afficher(); return; }
      if (b.dataset.semaine) { decalageSport = Math.max(-8, Math.min(1, decalageSport + Number(b.dataset.semaine))); jourSportChoisi = null; afficher(); return; }
      const d = jourSportChoisi;
      const plan = etat.plansSport[lundiDe(d)];
      const prevu = plan && plan.jours[d];
      const reelId = b.closest('[data-reel]') && b.closest('[data-reel]').dataset.reel;

      if (b.dataset.ressenti) {
        const r = etat.seances.find((x) => x.id === reelId);
        r.ressenti = r.ressenti === b.dataset.ressenti ? null : b.dataset.ressenti;
        sauver();
        afficher();
        return;
      }
      switch (b.dataset.action) {
        case 'fait':
          if (prevu.type === 'test') return ouvrirResultatsTest(prevu, d);
          return noterSeance({ date: d, statut: 'fait', type: prevu.type, focus: prevu.focus, sorte: prevu.sorte, duree: prevu.duree, planId: prevu.id });
        case 'pas-faite':
          return noterSeance({ date: d, statut: 'pas-faite', type: prevu.type, planId: prevu.id });
        case 'autre':
          return ouvrirFormulaireReel(d, 'autre', prevu);
        case 'ajouter':
          return ouvrirFormulaireReel(d <= auj ? d : auj, 'ajoutee', null);
        case 'annuler-reel':
          if (!confirm('Annuler ce qui a été noté pour cette séance ?')) return;
          etat.seances = etat.seances.filter((x) => x.id !== reelId);
          reorganiser(lundiDe(d));
          sauver();
          afficher();
          return;
        case 'niveau-accepter': {
          const p = propositionNiveau();
          etat.profil.sportReglages[p.cle] = p.suivant;
          reorganiser();
          sauver();
          afficher();
          return;
        }
        case 'niveau-plus-tard': {
          const r = etat.profil.sportReglages;
          r.propositionVue = { ...(r.propositionVue || {}), [b.dataset.discipline]: auj };
          sauver();
          afficher();
          return;
        }
      }
    });
  }
};

// Enregistre le réel, puis réorganise le reste de la semaine
function noterSeance(donnees) {
  etat.seances = etat.seances || [];
  etat.seances.push({ id: nouvelId(), ...donnees });
  reorganiser(lundiDe(donnees.date));
  sauver();
  document.getElementById('feuille').close();
  afficher();
}

// ----- Le panneau « J'ai fait autre chose » / « Ajouter une séance » -----
function ouvrirFormulaireReel(date, statut, prevu) {
  const feuille = document.getElementById('feuille');
  const auj = cleDuJour();
  const lundi = lundiDe(date);
  const jours = joursDeLaSemaine(lundi).filter((j) => j <= auj);
  feuille.innerHTML = `
    <div class="feuille-haut">
      <div class="titre-ligne" style="align-items: center">
        <h2 class="grand" id="feuille-titre">${statut === 'ajoutee' ? 'Ajouter une séance' : 'Ce que tu as fait'}</h2>
        <button class="icone droite" type="button" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
      </div>
      ${prevu ? `<p class="discret">Prévu : ${echapper(prevu.titre)}${prevu.duree ? `, ${prevu.duree} min` : ''}</p>` : ''}
    </div>
    <form class="feuille-corps formulaire-reel" id="form-reel" novalidate>
      ${statut === 'ajoutee' ? `
      <label class="champ">Jour
        <select class="saisie" name="date">${jours.map((j) => `<option value="${j}" ${j === date ? 'selected' : ''}>${dateLongue(j)}</option>`).join('')}</select>
      </label>` : ''}
      <fieldset class="champ"><legend>Type de séance</legend>
        <div class="pastilles">${Object.entries(TYPES_REELS).map(([cle, t], i) => `
          <label><input type="radio" name="type" value="${cle}" ${i === 0 ? 'checked' : ''}>${t.nom}</label>`).join('')}</div>
      </fieldset>
      <fieldset class="champ masque" id="bloc-zone"><legend>Zone travaillée</legend>
        <div class="segments">
          <label><input type="radio" name="zone" value="haut">Haut</label>
          <label><input type="radio" name="zone" value="bas">Bas</label>
          <label><input type="radio" name="zone" value="complet" checked>Tout le corps</label>
        </div>
      </fieldset>
      <label class="champ">Durée
        <span class="avec-unite"><input class="saisie" name="duree" inputmode="numeric" placeholder="45"><span class="unite">min</span></span>
      </label>
      <div class="champ-ligne" id="bloc-course">
        <label class="champ"><span>Distance <span class="discret">(facultatif)</span></span>
          <span class="avec-unite"><input class="saisie" name="distance" inputmode="decimal" placeholder="8,2"><span class="unite">km</span></span>
        </label>
        <label class="champ"><span>Allure <span class="discret">(facultatif)</span></span>
          <span class="avec-unite"><input class="saisie" name="allure" inputmode="text" placeholder="5:30"><span class="unite">/ km</span></span>
        </label>
      </div>
      <fieldset class="champ"><legend>Ressenti <span class="discret">(facultatif)</span></legend>
        <div class="segments">${Object.entries(RESSENTIS).map(([cle, nom]) => `<label><input type="radio" name="ressenti" value="${cle}">${nom}</label>`).join('')}</div>
      </fieldset>
      <div class="erreurs" id="erreur-reel" role="alert"></div>
      <button class="bouton" type="submit">Enregistrer</button>
    </form>`;
  feuille.showModal();
  feuille.querySelector('[data-fermer]').addEventListener('click', () => feuille.close());
  const form = document.getElementById('form-reel');
  const majBlocs = () => {
    const type = form.type.value;
    document.getElementById('bloc-zone').classList.toggle('masque', type !== 'muscu');
    document.getElementById('bloc-course').classList.toggle('masque', !['footing', 'fractionne', 'velo', 'autre'].includes(type));
  };
  form.addEventListener('change', majBlocs);
  majBlocs();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const erreur = document.getElementById('erreur-reel');
    const duree = lireNombre(form.duree.value);
    const distance = lireNombre(form.distance.value);
    const allureTexte = form.allure.value.trim();
    const allure = allureTexte ? lireAllure(allureTexte) : null;
    if (!duree || duree < 1 || duree > 600) { erreur.textContent = 'Indique la durée en minutes.'; return; }
    if (form.distance.value && (!distance || distance <= 0 || distance > 300)) { erreur.textContent = 'La distance doit être en km, par exemple 8,2.'; return; }
    if (allureTexte && !allure) { erreur.textContent = 'Écris l’allure en minutes et secondes, par exemple 5:30.'; return; }
    const type = form.type.value;
    noterSeance({
      date: form.date ? form.date.value : date, statut, type, duree: Math.round(duree),
      ...(type === 'muscu' ? { zone: form.zone.value } : {}),
      ...(distance ? { distance: Math.round(distance * 100) / 100 } : {}),
      ...(allure ? { allure } : (distance ? { allure: allureDe(duree, distance) } : {})),
      ...(form.ressenti.value ? { ressenti: form.ressenti.value } : {}),
      ...(prevu ? { planId: prevu.id } : {})
    });
  });
}

// ----- Le panneau des résultats de la séance test -----
function ouvrirResultatsTest(prevu, date) {
  const feuille = document.getElementById('feuille');
  const apprentissage = prevu.variante === 'apprentissage';
  const lignes = prevu.exercices.map((e) => ({ e, v: exercicePourAffichage(e.id) })).filter((x) => x.v);
  const champ = ({ e, v }) => {
    const gainage = EXERCICES[e.id].cat === 'gainage';
    const charge = v.lieu === 'salle' && !gainage;
    const unite = charge ? 'kg' : gainage ? 's' : 'rép.';
    const aide = charge ? (apprentissage ? 'charge utilisée' : 'charge pour 8 rép., 2 en réserve') : gainage ? 'durée tenue' : 'en 1 minute';
    return `<label class="champ"><span>${echapper(v.nom)} <span class="discret">(${aide})</span></span>
      <span class="avec-unite"><input class="saisie" name="${charge ? 'kg' : 'reps'}-${e.id}" inputmode="decimal"><span class="unite">${unite}</span></span></label>`;
  };
  feuille.innerHTML = `
    <div class="feuille-haut">
      <div class="titre-ligne" style="align-items: center">
        <h2 class="grand" id="feuille-titre">Tes résultats</h2>
        <button class="icone droite" type="button" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
      </div>
      <p class="discret">Ils fixent ton point de départ. Laisse vide ce que tu n’as pas fait.</p>
    </div>
    <form class="feuille-corps formulaire-reel" id="form-test" novalidate>
      ${prevu.footing ? `<label class="champ"><span>Distance en 20 minutes</span>
        <span class="avec-unite"><input class="saisie" name="distance" inputmode="decimal" placeholder="3,8"><span class="unite">km</span></span></label>` : ''}
      ${lignes.map(champ).join('')}
      <fieldset class="champ"><legend>Ressenti <span class="discret">(facultatif)</span></legend>
        <div class="segments">${Object.entries(RESSENTIS).map(([cle, nom]) => `<label><input type="radio" name="ressenti" value="${cle}">${nom}</label>`).join('')}</div>
      </fieldset>
      <div class="erreurs" id="erreur-test" role="alert"></div>
      <button class="bouton" type="submit">Enregistrer</button>
    </form>`;
  feuille.showModal();
  feuille.querySelector('[data-fermer]').addEventListener('click', () => feuille.close());
  const form = document.getElementById('form-test');
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const erreur = document.getElementById('erreur-test');
    const resultats = { charges: {}, reps: {} };
    if (form.distance && form.distance.value) {
      const km = lireNombre(form.distance.value);
      if (!km || km < 0.5 || km > 10) { erreur.textContent = 'La distance en 20 minutes doit être entre 0,5 et 10 km.'; return; }
      resultats.distance = Math.round(km * 100) / 100;
    }
    for (const { e } of lignes) {
      const champKg = form[`kg-${e.id}`];
      const champReps = form[`reps-${e.id}`];
      const valeur = lireNombre((champKg || champReps).value);
      if ((champKg || champReps).value && (!valeur || valeur <= 0 || valeur > 400)) { erreur.textContent = 'Vérifie les nombres saisis.'; return; }
      if (!valeur) continue;
      if (champKg) resultats[apprentissage ? 'chargesApprentissage' : 'charges'] = { ...(resultats[apprentissage ? 'chargesApprentissage' : 'charges'] || {}), [e.id]: valeur };
      else resultats.reps[e.id] = Math.round(valeur);
    }
    noterSeance({
      date, statut: 'fait', type: 'test', duree: prevu.duree, planId: prevu.id, resultats,
      ...(form.ressenti.value ? { ressenti: form.ressenti.value } : {})
    });
  });
}

// ============================================================
// Les réglages du sport (depuis le Profil ou l'écran Sport)
// ============================================================
const ecranReglagesSport = {
  html() {
    const p = etat.profil;
    const r = p.sportReglages || {
      seances: Math.max(3, (p.jours || []).length), lieux: ['salle', 'dehors'], exclus: [],
      niveauMuscu: 'pratique', niveauCourse: 'pratique'
    };
    const exclus = new Set(r.exclus || []);
    const groupes = Object.entries(CATEGORIES_EXERCICES).map(([cat, nom]) => {
      const liste = EXERCICES_LISTE.filter((e) => e.cat === cat);
      const nb = liste.filter((e) => exclus.has(e.id)).length;
      return `
        <details class="groupe-exclus">
          <summary><span>${nom}</span><span class="discret">${nb ? `${nb} bloqué${nb > 1 ? 's' : ''}` : ''}</span></summary>
          <div class="cases">${liste.map((e) => `
            <label class="case"><input type="checkbox" name="exclus" value="${e.id}" ${exclus.has(e.id) ? 'checked' : ''}><span>${echapper(e.nom)}</span></label>`).join('')}</div>
        </details>`;
    }).join('');

    return `
      <header class="entete" style="justify-content: flex-start; gap: 4px">
        <a class="icone gauche" href="${p.sportReglages ? '#profil' : '#sport'}" aria-label="Retour">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 4L7 11l6.5 7"/></svg>
        </a>
        <h1>Mon sport</h1>
      </header>
      <form class="formulaire-sport" id="form-sport" novalidate>
        <section>
          <h2>Séances par semaine</h2>
          <div class="segments">${[2, 3, 4, 5, 6, 7].map((n) => `<label><input type="radio" name="seances" value="${n}" ${n === r.seances ? 'checked' : ''}>${n}</label>`).join('')}</div>
          <p class="discret">Les tournois de padel comptent comme des séances. Les jours de récupération deviennent des séances légères pour garder ce nombre.</p>
        </section>
        <section>
          <h2>Matériel disponible</h2>
          <div class="cases">${Object.entries(LIEUX).map(([cle, l]) => `
            <label class="case"><input type="checkbox" name="lieux" value="${cle}" ${r.lieux.includes(cle) ? 'checked' : ''}><span><span class="nom">${l.nom}</span><span class="detail">${l.detail}</span></span></label>`).join('')}</div>
          <p class="discret">Tu peux le changer à tout moment : les exercices sont remplacés par leurs équivalents.</p>
        </section>
        <section>
          <h2>Niveau en muscu</h2>
          ${htmlChoix('niveauMuscu', NIVEAUX_SPORT, r.niveauMuscu)}
        </section>
        <section>
          <h2>Niveau en course</h2>
          ${htmlChoix('niveauCourse', NIVEAUX_SPORT, r.niveauCourse)}
        </section>
        <section>
          <h2>Exercices que tu ne veux pas ou ne peux pas faire</h2>
          <p class="discret">Ils ne te seront jamais proposés : l’appli les remplace par un exercice proche.</p>
          ${groupes}
        </section>
        <div class="erreurs" id="erreur-sport" role="alert"></div>
        <button class="bouton" type="submit">Enregistrer</button>
      </form>`;
  },

  brancher() {
    const form = document.getElementById('form-sport');
    form.addEventListener('change', (e) => {
      if (e.target.name !== 'exclus') return;
      const groupe = e.target.closest('details');
      const nb = groupe.querySelectorAll('input:checked').length;
      groupe.querySelector('summary .discret').textContent = nb ? `${nb} bloqué${nb > 1 ? 's' : ''}` : '';
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = new FormData(form);
      const lieux = d.getAll('lieux');
      if (!lieux.length) { document.getElementById('erreur-sport').textContent = 'Choisis au moins un lieu.'; return; }
      const ancien = etat.profil.sportReglages;
      etat.profil.sportReglages = {
        ...(ancien || {}),
        seances: Number(d.get('seances')),
        lieux,
        niveauMuscu: d.get('niveauMuscu'),
        niveauCourse: d.get('niveauCourse'),
        exclus: d.getAll('exclus'),
        debut: (ancien && ancien.debut) || cleDuJour()
      };
      // Nombre de séances, niveaux, matériel : la suite de la semaine est reconstruite
      reorganiser();
      sauver();
      location.hash = '#sport';
    });
  }
};

// Le bloc « Sport » du Profil
function htmlResumeSport() {
  const r = reglagesSport();
  const ligne = (nom, valeur) => `<div class="ligne"><span>${nom}</span><span class="valeur">${valeur}</span></div>`;
  if (!r) {
    return `
      <section>
        <h2>Sport</h2>
        <p class="discret">Règle tes séances pour que l’appli construise ta semaine.</p>
        <a class="bouton secondaire" href="#sport-reglages">Régler mon sport</a>
      </section>`;
  }
  return `
    <section>
      <h2>Sport</h2>
      <div class="liste">
        ${ligne('Séances par semaine', r.seances)}
        ${ligne('Matériel', r.lieux.map((l) => LIEUX[l].nom).join(', '))}
        ${ligne('Niveau muscu', NIVEAUX_SPORT[r.niveauMuscu].nom)}
        ${ligne('Niveau course', NIVEAUX_SPORT[r.niveauCourse].nom)}
        ${ligne('Exercices bloqués', r.exclus.length || 'Aucun')}
      </div>
      <a class="bouton secondaire" href="#sport-reglages">Modifier mon sport</a>
    </section>`;
}
