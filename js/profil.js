// ============================================================
// profil.js : l'installation en plusieurs écrans, puis l'écran Profil
// ============================================================

// L'installation en cours : null quand on n'est pas en train de répondre aux questions.
// { etape: 'objectif', brouillon: { ...les réponses... }, nouveau: true/false }
let installation = null;

// Vrai juste après la fin de l'installation, pour afficher « C'est parti »
let profilVientDEtreCree = false;

const ICONE_RETOUR = '<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 4L7 11l6.5 7"/></svg>';

// Les écrans de l'installation. L'épreuve n'apparaît que pour « performance » et « événement »,
// le poids visé que pour les objectifs de poids.
function etapesInstallation(brouillon) {
  const etapes = ['objectif'];
  if (OBJECTIFS[brouillon.objectif].epreuve) etapes.push('epreuve');
  etapes.push('profil', 'activite');
  if (objectifAvecPoids(brouillon)) etapes.push('poids');
  etapes.push('seances', 'preferences', 'recap');
  return etapes;
}

function commencerInstallation() {
  const nouveau = !etat.profil;
  installation = {
    etape: 'objectif',
    nouveau,
    brouillon: nouveau ? { objectif: 'perte', rythme: 'normal', jours: [] } : JSON.parse(JSON.stringify(etat.profil))
  };
}

const ecranProfil = {
  html() {
    if (!etat.profil && !installation) commencerInstallation();
    return installation ? htmlInstallation() : htmlResume();
  },
  brancher() {
    if (installation) brancherInstallation(); else brancherResume();
  }
};

// ============================================================
// L'installation
// ============================================================

// Une liste de choix avec un rond (un seul choix possible)
function htmlChoix(nom, options, valeur) {
  return `<div class="choix-liste">${Object.entries(options).map(([id, o]) => `
    <label>
      <input type="radio" name="${nom}" value="${id}" ${id === valeur ? 'checked' : ''}>
      <span class="rond" aria-hidden="true"></span>
      <span><span class="nom">${o.nom}</span>${o.detail ? `<span class="detail">${o.detail}</span>` : ''}</span>
    </label>`).join('')}</div>`;
}

function htmlInstallation() {
  const { etape, brouillon: b, nouveau } = installation;
  const etapes = etapesInstallation(b);
  const numero = etapes.indexOf(etape) + 1;
  const total = etapes.length - 1; // le récapitulatif ne compte pas comme une question
  const premier = numero === 1;

  const haut = `
    <header class="entete" style="justify-content: flex-start; gap: 4px">
      ${premier && nouveau ? '' : `<button class="icone gauche" type="button" data-action="precedent" aria-label="Retour">${ICONE_RETOUR}</button>`}
      <div class="discret">${etape === 'recap' ? (nouveau ? 'Dernière étape' : 'Récapitulatif') : `Étape ${numero} sur ${total}`}</div>
    </header>`;

  let titre = '';
  let corps = '';
  let bouton = 'Continuer';

  if (etape === 'objectif') {
    titre = `<h1>Quel est ton objectif ?</h1><p class="discret">Tu pourras le changer plus tard.</p>`
      + (client && !synchro.compte && !etat.profil ? `<p class="texte">J’ai déjà un compte : <button class="lien" type="button" id="deja-un-compte">me connecter</button></p>` : '');
    corps = htmlChoix('objectif', OBJECTIFS, b.objectif);
  }

  if (etape === 'epreuve') {
    const e = b.epreuve || {};
    const evenement = b.objectif === 'evenement';
    titre = `<h1>${evenement ? 'Ton événement' : 'Ton sport'}</h1><p class="discret">${evenement ? 'Pour préparer ta course ou ta compétition.' : 'Pour savoir ce que tu veux améliorer.'}</p>`;
    corps = `
      <label class="champ">Sport
        <select class="saisie" name="epreuveSport" data-autre="bloc-autre-epreuve">${htmlOptionsSports(e.sport)}</select>
      </label>
      <label class="champ${e.sport === 'Autre' ? '' : ' masque'}" id="bloc-autre-epreuve">Quel sport ?
        <input class="saisie" name="epreuveAutre" maxlength="40" value="${echapper(e.sportAutre || '')}" placeholder="ex. Aviron">
      </label>
      <label class="champ">Objectif précis
        <input class="saisie" name="but" maxlength="80" value="${echapper(e.but || '')}" placeholder="${evenement ? 'ex. Finir mon premier semi-marathon' : 'ex. Courir plus vite sur 10 km'}">
      </label>
      <label class="champ"><span>Distance <span class="discret">(facultatif)</span></span>
        <span class="avec-unite"><input class="saisie" name="distance" inputmode="decimal" value="${e.distance != null ? fmt(e.distance, e.distance % 1 ? 1 : 0) : ''}" placeholder="ex. 21,1"><span class="unite">km</span></span>
      </label>
      <label class="champ"><span>Date${evenement ? '' : ' <span class="discret">(facultatif)</span>'}</span>
        <input class="saisie" type="date" name="dateEpreuve" value="${e.date || ''}" min="${cleDuJour()}">
      </label>
      <label class="champ"><span>Temps visé <span class="discret">(facultatif)</span></span>
        <input class="saisie" name="temps" maxlength="20" value="${echapper(e.temps || '')}" placeholder="ex. 1 h 50">
      </label>`;
  }

  if (etape === 'profil') {
    const coche = (v) => (b.sexe === v ? 'checked' : '');
    titre = `<h1>Parle-nous de toi</h1><p class="discret">Ces données servent à calculer tes besoins en calories.</p>`;
    corps = `
      <fieldset>
        <legend>Sexe</legend>
        <div class="segments">
          <label><input type="radio" name="sexe" value="homme" ${coche('homme')}>Homme</label>
          <label><input type="radio" name="sexe" value="femme" ${coche('femme')}>Femme</label>
        </div>
      </fieldset>
      <div class="champ-ligne">
        <label class="champ">Âge
          <span class="avec-unite"><input class="saisie" name="age" inputmode="numeric" value="${b.age ?? ''}"><span class="unite">ans</span></span>
        </label>
        <label class="champ">Taille
          <span class="avec-unite"><input class="saisie" name="taille" inputmode="numeric" value="${b.taille ?? ''}"><span class="unite">cm</span></span>
        </label>
      </div>
      <label class="champ">${nouveau ? 'Poids actuel' : 'Poids de départ'}
        <span class="avec-unite"><input class="saisie" name="poids" inputmode="decimal" value="${b.poids != null ? fmt(b.poids, 1) : ''}"><span class="unite">kg</span></span>
      </label>`;
  }

  if (etape === 'activite') {
    titre = `<h1>Ton activité</h1><p class="discret">Pour estimer ce que tu dépenses chaque jour.</p>`;
    const pratique = b.sport ? (b.sport === '0' ? 'non' : 'oui') : null;
    const frequences = Object.fromEntries(Object.entries(SPORTS).filter(([id]) => id !== '0'));
    corps = `
      <fieldset><legend>Ton travail ou tes études</legend>${htmlChoix('travail', TRAVAILS, b.travail)}</fieldset>
      <fieldset>
        <legend>Pratiques-tu un sport ?</legend>
        <div class="segments">
          <label><input type="radio" name="pratique" value="oui" ${pratique === 'oui' ? 'checked' : ''}>Oui</label>
          <label><input type="radio" name="pratique" value="non" ${pratique === 'non' ? 'checked' : ''}>Non</label>
        </div>
      </fieldset>
      <div id="bloc-sport" class="bloc-sport${pratique === 'oui' ? '' : ' masque'}">
        <label class="champ">Lequel ?
          <select class="saisie" name="sportNom" data-autre="bloc-autre">${htmlOptionsSports(b.sportNom)}</select>
        </label>
        <div class="bloc-sport${b.sportNom === 'Autre' ? '' : ' masque'}" id="bloc-autre">
          <label class="champ">Quel sport ?
            <input class="saisie" name="sportAutre" maxlength="40" value="${echapper(b.sportAutre || '')}" placeholder="ex. Aviron">
          </label>
          <fieldset><legend>Quelle intensité ?</legend>${htmlChoix('intensite', INTENSITES, b.intensite)}</fieldset>
        </div>
        <fieldset><legend>Combien de fois par semaine ?</legend>${htmlChoix('sport', frequences, b.sport)}</fieldset>
      </div>
      <label class="champ"><span>Ta dépense moyenne par jour <span class="discret">(facultatif)</span></span>
        <span class="avec-unite"><input class="saisie" name="depenseBracelet" inputmode="numeric" value="${b.depenseBracelet ?? ''}" placeholder="ex. 2 400"><span class="unite">kcal</span></span>
      </label>
      <p class="discret">Si tu as un bracelet ou une montre (Whoop, par exemple), indique la dépense totale moyenne d’une journée, pas seulement l’activité. Elle remplacera la formule. Laisse vide sinon.</p>`;
  }

  if (etape === 'poids') {
    const perte = OBJECTIFS[b.objectif].ajustement !== 'surplus';
    const rythmes = Object.fromEntries(Object.entries(RYTHMES).map(([id, r]) => [id, {
      nom: r.nom,
      detail: `${r.detail} · ${perte
        ? `−${r.deficit} kcal par jour, environ ${fmt((r.deficit * 7) / KCAL_PAR_KG, 2)} kg par semaine`
        : `+${r.surplus} kcal par jour`}`
    }]));
    titre = `<h1>Où veux-tu arriver ?</h1><p class="discret">Poids actuel : ${fmt(poidsDuBrouillon(), 1)} kg</p>`;
    corps = `
      <label class="champ">Poids visé
        <span class="avec-unite"><input class="saisie" name="poidsVise" inputmode="decimal" value="${b.poidsVise != null ? fmt(b.poidsVise, 1) : ''}"><span class="unite">kg</span></span>
      </label>
      <fieldset><legend>À quel rythme ?</legend>${htmlChoix('rythme', rythmes, b.rythme)}</fieldset>
      <div id="apercu-rythme" aria-live="polite"></div>`;
  }

  if (etape === 'seances') {
    const jours = b.jours || [];
    titre = `<h1>Tes séances</h1><p class="discret">Choisis les jours où tu veux t'entraîner. Garde au moins un jour de repos.</p>`;
    corps = `
      <div class="pastilles jours" id="jours">${JOURS.map((j) => `
        <label><input type="checkbox" name="jours" value="${j.id}" ${jours.includes(j.id) ? 'checked' : ''}><span aria-hidden="true">${j.court}</span><span class="cache">${j.nom}</span></label>`).join('')}
      </div>
      <p class="texte" id="nombre-seances"></p>
      <p class="discret">Ces jours servent au calcul de tes besoins. Ta semaine de sport se règle ensuite dans l’onglet Sport.</p>`;
  }

  if (etape === 'preferences') {
    titre = `<h1>Ce que tu aimes</h1><p class="discret">L’appli te proposera plus de séances de ce que tu aimes. Ce que tu n’aimes pas trop reste au minimum utile, en version courte, pour éviter les blessures.</p>`;
    corps = htmlPreferences(b.preferencesSport || {});
  }

  if (etape === 'recap') {
    titre = `<h1>Ton programme est prêt</h1>`;
    corps = htmlPlan(installation.brouillon, { kg: poidsDuBrouillon(), source: nouveau ? 'poids actuel' : poidsActuel().source });
    bouton = nouveau ? 'Commencer' : 'Enregistrer';
  }

  return `
    <form id="form-installation" novalidate style="display: contents">
      ${haut}
      <section style="gap: 6px">${titre}</section>
      <section>${corps}</section>
      <div class="erreurs" id="erreurs-installation" role="alert"></div>
      <button class="bouton" type="submit">${bouton}</button>
      ${etape === 'recap' ? `<button class="bouton secondaire" type="button" data-action="modifier">Modifier mes réponses</button>` : ''}
      ${!nouveau ? `<button class="bouton secondaire" type="button" data-action="annuler">Annuler</button>` : ''}
    </form>`;
}

// La liste déroulante des sports
function htmlOptionsSports(choisi) {
  return `<option value="">Choisis…</option>` + LISTE_SPORTS
    .map((nom) => `<option ${nom === choisi ? 'selected' : ''}>${nom}</option>`).join('');
}

// Les lignes « Mes réponses » d'un événement ou d'une performance
function htmlLignesEpreuve(e, ligne) {
  return [
    ligne('Sport visé', echapper(nomDuSport(e.sport, e.sportAutre))),
    ligne('Objectif précis', echapper(e.but)),
    e.distance != null ? ligne('Distance', `${fmt(e.distance, e.distance % 1 ? 1 : 0)} km`) : '',
    e.date ? ligne('Date', `${dateCourte(e.date)} ${e.date.slice(0, 4)}`) : '',
    e.temps ? ligne('Temps visé', echapper(e.temps)) : ''
  ].join('');
}

// Le poids pour les calculs pendant l'installation
function poidsDuBrouillon() {
  return installation.nouveau ? installation.brouillon.poids : poidsActuel().kg;
}

// Lit l'écran en cours, range les réponses dans le brouillon. Renvoie les erreurs.
function lireEtape(form) {
  const d = new FormData(form);
  const b = installation.brouillon;
  const erreurs = [];
  const etape = installation.etape;

  if (etape === 'objectif') b.objectif = d.get('objectif') || b.objectif;

  if (etape === 'epreuve') {
    const e = b.epreuve = {
      sport: d.get('epreuveSport') || '',
      sportAutre: d.get('epreuveSport') === 'Autre' ? (d.get('epreuveAutre') || '').trim() : '',
      but: (d.get('but') || '').trim(),
      distance: lireNombre(d.get('distance')),
      date: d.get('dateEpreuve') || '',
      temps: (d.get('temps') || '').trim()
    };
    if (!e.sport) erreurs.push('Choisis ton sport.');
    if (e.sport === 'Autre' && !e.sportAutre) erreurs.push('Écris le nom de ton sport.');
    if (!e.but) erreurs.push('Écris ton objectif précis.');
    if (e.distance !== null && !(e.distance > 0 && e.distance < 1000)) erreurs.push('La distance doit être en kilomètres, entre 0 et 1 000.');
    if (b.objectif === 'evenement' && !e.date) erreurs.push("Indique la date de l'événement.");
    if (e.date && e.date < cleDuJour()) erreurs.push('La date doit être aujourd’hui ou plus tard.');
  }

  if (etape === 'profil') {
    b.sexe = d.get('sexe');
    b.age = lireNombre(d.get('age'));
    b.taille = lireNombre(d.get('taille'));
    b.poids = lireNombre(d.get('poids'));
    if (!b.sexe) erreurs.push('Choisis ton sexe : le calcul en dépend.');
    if (b.age === null || b.age < 15 || b.age > 100) erreurs.push("L'âge doit être entre 15 et 100 ans.");
    if (b.taille === null || b.taille < 120 || b.taille > 230) erreurs.push('La taille doit être entre 120 et 230 cm.');
    if (b.poids === null || b.poids < 35 || b.poids > 300) erreurs.push('Le poids doit être entre 35 et 300 kg.');
  }

  if (etape === 'activite') {
    b.travail = d.get('travail');
    const bracelet = lireNombre(String(d.get('depenseBracelet') || '').replace(/\s/g, ''));
    if (bracelet !== null && !(bracelet >= 1200 && bracelet <= 6000)) erreurs.push('La dépense moyenne doit être entre 1 200 et 6 000 kcal, ou laisse le champ vide.');
    else {
      // Une nouvelle dépense de bracelet remplace un ajustement accepté auparavant
      if ((bracelet || null) !== (b.depenseBracelet || null)) delete b.depenseAjustee;
      if (bracelet) b.depenseBracelet = Math.round(bracelet); else delete b.depenseBracelet;
    }
    const pratique = d.get('pratique');
    if (!b.travail) erreurs.push('Choisis ton type de travail.');
    if (pratique === 'non') {
      b.sport = '0';
      delete b.sportNom; delete b.sportAutre; delete b.intensite;
    } else if (pratique === 'oui') {
      b.sportNom = d.get('sportNom') || '';
      b.sport = d.get('sport') || (b.sport === '0' ? null : b.sport);
      if (!b.sportNom) erreurs.push('Choisis ton sport dans la liste.');
      if (b.sportNom === 'Autre') {
        b.sportAutre = (d.get('sportAutre') || '').trim();
        b.intensite = d.get('intensite');
        if (!b.sportAutre) erreurs.push('Écris le nom de ton sport.');
        if (!b.intensite) erreurs.push('Choisis l’intensité de ton sport.');
      } else {
        delete b.sportAutre; delete b.intensite;
      }
      if (!b.sport || b.sport === '0') erreurs.push('Indique combien de fois par semaine tu en fais.');
    } else {
      erreurs.push('Dis si tu pratiques un sport.');
    }
  }

  if (etape === 'poids') {
    b.poidsVise = lireNombre(d.get('poidsVise'));
    b.rythme = d.get('rythme') || 'normal';
    if (b.poidsVise === null || b.poidsVise < 35 || b.poidsVise > 300) erreurs.push('Le poids visé doit être entre 35 et 300 kg.');
  }

  if (etape === 'preferences') b.preferencesSport = lirePreferences(form);

  if (etape === 'seances') {
    b.jours = d.getAll('jours');
    if (!b.jours.length) erreurs.push('Choisis au moins un jour.');
    if (b.jours.length > 6) erreurs.push('Garde au moins un jour de repos par semaine.');
  }
  return erreurs;
}

function brancherInstallation() {
  const form = document.getElementById('form-installation');
  const deja = document.getElementById('deja-un-compte');
  if (deja) deja.addEventListener('click', () => {
    localStorage.removeItem(CLE_SANS_COMPTE);
    modeConnexion = 'connexion';
    afficher();
  });
  const etapes = etapesInstallation(installation.brouillon);
  const aller = (decalage) => {
    const i = etapesInstallation(installation.brouillon).indexOf(installation.etape) + decalage;
    installation.etape = etapesInstallation(installation.brouillon)[i];
    afficher();
    window.scrollTo(0, 0);
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const erreurs = lireEtape(form);
    document.getElementById('erreurs-installation').innerHTML = erreurs.map(echapper).join('<br>');
    if (erreurs.length) return;
    if (installation.etape === 'recap') return terminerInstallation();
    aller(1);
  });

  form.addEventListener('click', (e) => {
    const bouton = e.target.closest('[data-action]');
    if (!bouton) return;
    const action = bouton.dataset.action;
    if (action === 'precedent') {
      lireEtape(form); // on garde ce qui a été tapé
      if (etapes.indexOf(installation.etape) === 0) { installation = null; afficher(); return; }
      aller(-1);
    }
    if (action === 'modifier') { installation.etape = 'objectif'; afficher(); window.scrollTo(0, 0); }
    if (action === 'annuler') { installation = null; afficher(); window.scrollTo(0, 0); }
  });

  // Écran de l'activité : « Lequel ? » et « Combien de fois ? » n'apparaissent que si on répond Oui
  const blocSport = document.getElementById('bloc-sport');
  if (blocSport) {
    form.querySelectorAll('input[name="pratique"]').forEach((radio) => radio.addEventListener('change', () => {
      blocSport.classList.toggle('masque', radio.value !== 'oui');
    }));
  }

  // Sport « Autre » : le champ libre (et l'intensité) n'apparaissent que pour ce choix
  form.querySelectorAll('select[data-autre]').forEach((liste) => liste.addEventListener('change', () => {
    document.getElementById(liste.dataset.autre).classList.toggle('masque', liste.value !== 'Autre');
  }));

  // Écran du poids visé : aperçu du rythme et des alertes pendant qu'on tape
  const apercu = document.getElementById('apercu-rythme');
  if (apercu) {
    const montrer = () => {
      lireEtape(form);
      const b = installation.brouillon;
      if (!b.poidsVise || !b.travail) { apercu.innerHTML = ''; return; }
      const plan = calculerPlan(b, poidsDuBrouillon());
      apercu.innerHTML = `
        ${plan.dateFin ? `<p class="texte">Objectif atteint vers le ${dateCourte(plan.dateFin)} ${plan.dateFin.slice(0, 4)}, en ${plan.semaines} semaines environ, avec ${fmt(plan.cible)} kcal par jour.</p>` : ''}
        ${plan.alertes.map((a) => `<p class="alerte">${echapper(a)}</p>`).join('')}`;
    };
    montrer();
    form.addEventListener('input', montrer);
    form.addEventListener('change', montrer);
  }

  // Écran des séances : le nombre suit les jours cochés
  const nombre = document.getElementById('nombre-seances');
  if (nombre) {
    const compter = () => {
      const n = form.querySelectorAll('input[name="jours"]:checked').length;
      nombre.textContent = n ? `${n} séance${n > 1 ? 's' : ''} par semaine` : 'Aucun jour choisi';
    };
    compter();
    form.addEventListener('change', compter);
  }
}

function terminerInstallation() {
  const { brouillon, nouveau } = installation;
  if (!objectifAvecPoids(brouillon)) delete brouillon.poidsVise;
  if (!OBJECTIFS[brouillon.objectif].epreuve) delete brouillon.epreuve;
  // Le départ du compte à rebours : au premier lancement, ou quand l'objectif ou le poids visé change
  const ancien = etat.profil;
  if (nouveau || !ancien || ancien.objectif !== brouillon.objectif || ancien.poidsVise !== brouillon.poidsVise) {
    brouillon.debut = { date: cleDuJour(), kg: nouveau ? brouillon.poids : Math.round(poidsActuel().kg * 10) / 10 };
  }
  // Un autre objectif, un autre rythme : le calcul automatique reprend la main
  if (ancien && ['objectif', 'rythme', 'poidsVise'].some((c) => ancien[c] !== brouillon[c])) delete brouillon.cibleChoisie;
  etat.profil = brouillon;
  // Au premier lancement, le poids de départ devient la première pesée
  if (nouveau && etat.pesees.length === 0) etat.pesees.push({ date: cleDuJour(), kg: brouillon.poids });
  majFlamme(); // premier jour de flamme
  if (etat.profil.sportReglages) reorganiser(); // les préférences ont pu changer : la suite de la semaine est refaite
  sauver();
  installation = null;
  if (nouveau) {
    location.hash = '#aujourdhui';
  } else {
    afficher();
    window.scrollTo(0, 0);
  }
}

// ============================================================
// L'écran Profil, une fois installé
// ============================================================
function htmlResume() {
  const p = etat.profil;
  const ligne = (nom, valeur) => `<div class="ligne"><span>${nom}</span><span class="valeur">${valeur}</span></div>`;
  const jours = (p.jours || []).map((id) => JOURS.find((j) => j.id === id).nom.slice(0, 3).toLowerCase());
  const themes = Object.entries(THEMES).map(([id, t]) => `
    <label><input type="radio" name="theme" value="${id}" ${etat.theme === id ? 'checked' : ''}>${t.nom}</label>`).join('');

  const reponses = `
    <div class="liste">
      ${ligne('Objectif', OBJECTIFS[p.objectif].nom)}
      ${p.epreuve ? htmlLignesEpreuve(p.epreuve, ligne) : ''}
      ${ligne('Profil', `${p.sexe === 'homme' ? 'Homme' : 'Femme'}, ${p.age} ans, ${p.taille} cm`)}
      ${ligne('Travail', TRAVAILS[p.travail].nom)}
      ${ligne('Sport pratiqué', p.sport === '0' ? 'Non' : `${p.sportNom ? echapper(nomDuSport(p.sportNom, p.sportAutre)) + ', ' : ''}${SPORTS[p.sport].nom}${p.sportNom === 'Autre' && INTENSITES[p.intensite] ? `, intensité ${INTENSITES[p.intensite].nom.toLowerCase()}` : ''}`)}
      ${depenseWhoopValable(p) ? ligne('Dépense (Whoop)', `${fmt(p.depenseWhoop.kcal)} kcal par jour`) : ligne('Dépense (bracelet)', p.depenseBracelet ? `${fmt(p.depenseBracelet)} kcal par jour` : 'Non indiquée')}
      ${objectifAvecPoids(p) ? ligne('Poids visé', `${fmt(p.poidsVise, 1)} kg, rythme ${RYTHMES[p.rythme].nom.toLowerCase()}`) : ''}
      ${ligne('Séances', jours.length ? `${jours.length} par semaine : ${jours.join(', ')}` : 'À choisir')}
    </div>
    <button class="bouton secondaire" type="button" id="modifier-reponses">Modifier mes réponses</button>`;
  const donnees = `
    <p class="discret">${synchro.compte ? 'Tes données sont sur ce téléphone et dans ton compte en ligne.' : 'Tes données restent sur ce téléphone, dans ce navigateur.'}</p>
    <button class="bouton secondaire" type="button" id="recommencer">Recommencer l'installation</button>
    <p class="discret">Efface ton profil, tes repas, tes pesées, tes favoris et tes plats${synchro.compte ? ', sur ce téléphone et dans ton compte' : ''}, puis repose les questions depuis le début.</p>`;

  // Un message à lire ou une action à faire : la ligne s'ouvre toute seule
  if (messageWhoop || (cacheWhoop.connecte && cacheWhoop.reconnecter)) plisOuverts.add('p-whoop');
  if (messageNotif) plisOuverts.add('p-notif');
  const apercus = apercusProfil();
  const rangee = (cle, titre, contenu) => (contenu ? htmlPli(cle, titre, apercus[cle], `<div class="reglage">${contenu}</div>`) : '');

  return `
    <div id="ecran-profil" class="sobre">
      <header class="auj-haut profil-haut">
        <a href="#aujourdhui" class="icone gauche" aria-label="Retour">${ICONE_RETOUR}</a>
        <h1>Profil</h1>
      </header>

      ${htmlMonPlan(p, poidsActuel())}

      ${p.cibleChoisie ? `
      <section class="carte">
        <h2>Objectif choisi</h2>
        <p class="texte">Depuis le ${dateCourte(p.cibleChoisie.date)}, ton objectif est fixé à ${fmt(p.cibleChoisie.kcal)} kcal par jour, avec le coach.</p>
        <button class="bouton secondaire" type="button" id="annuler-cible">Revenir au calcul automatique</button>
      </section>` : ''}
      ${p.depenseAjustee && planDuJour().source === 'ajustement' ? `
      <section class="carte">
        <h2>Ajustement</h2>
        <p class="texte">Depuis le ${dateCourte(p.depenseAjustee.date)}, ta dépense est fixée à ${fmt(p.depenseAjustee.kcal)} kcal par jour, d’après tes repas notés et l’évolution de ton poids.</p>
        <button class="bouton secondaire" type="button" id="annuler-ajustement">Revenir ${depenseWhoopValable(p) ? 'à la dépense Whoop' : p.depenseBracelet ? 'à mon bracelet' : 'à la formule'}</button>
      </section>` : ''}

      <section class="carte reglages" aria-label="Mon programme">
        ${rangee('p-reponses', 'Mes réponses', reponses)}
        ${rangee('p-sport', 'Sport', htmlResumeSport())}
        ${rangee('p-menus', 'Menus et allergies', htmlMenusProfil())}
        ${rangee('p-coach', 'Coach', htmlCoachProfil())}
        ${rangee('p-pause', 'Mode pause', htmlPauseProfil())}
      </section>
      <section class="carte reglages" aria-label="L’appli">
        ${rangee('p-notif', 'Notifications', `<div id="section-notifications">${htmlNotificationsProfil()}</div>`)}
        ${rangee('p-theme', 'Apparence', `<div class="pastilles" role="radiogroup" aria-label="Thème">${themes}</div>`)}
      </section>
      <section class="carte reglages" aria-label="Compte et données">
        ${rangee('p-compte', 'Compte', htmlCompte())}
        ${rangee('p-whoop', 'Whoop', htmlWhoop())}
        ${rangee('p-donnees', 'Données', donnees)}
      </section>

      <p class="discret version-appli">Version ${VERSION_APPLI}</p>
    </div>`;
}

// Ce que chaque ligne montre en gris quand elle est fermée : le réglage actuel
function apercusProfil() {
  const p = etat.profil;
  const r = reglagesSport();
  const n = p.coachNotes || {};
  const reg = reglagesNotif();
  const actifs = RAPPELS.filter((x) => reg.rappels[x.id].on).length;
  return {
    'p-reponses': `${OBJECTIFS[p.objectif].nom}${objectifAvecPoids(p) ? ` : ${fmt(p.poidsVise, 1)} kg, rythme ${RYTHMES[p.rythme].nom.toLowerCase()}` : ''}`,
    'p-sport': r ? `${r.seances} séances par semaine · ${r.lieux.map((l) => LIEUX[l].nom).join(', ')}` : 'À régler',
    'p-menus': `${MODES_MENUS[menus().mode].nom} · ${n.allergies ? `allergies : ${n.allergies}` : 'aucune allergie notée'}`,
    'p-coach': n.ecarts ? `Écarts prévus : ${n.ecarts}` : 'Aucun écart prévu',
    'p-pause': enPause() ? `En pause${p.pause.fin ? ` jusqu’au ${dateCourte(p.pause.fin)}` : ''}` : enReprise() ? `Semaine de reprise jusqu’au ${dateCourte(p.reprise.fin)}` : 'Programme en cours',
    'p-notif': pushPossible() && Notification.permission === 'denied' ? 'Bloquées dans les réglages du téléphone' : pushIci ? `Activées ici · ${actifs} rappel${actifs > 1 ? 's' : ''}` : 'Pas activées sur ce téléphone',
    'p-theme': THEMES[etat.theme].nom,
    'p-compte': synchro.compte ? texteSynchro() : 'Pas connecté',
    'p-whoop': !synchro.compte ? 'Demande un compte' : cacheWhoop.connecte ? `Connecté · mis à jour ${texteIlYA(cacheWhoop.derniereSynchro)}` : cacheWhoop.connecte === null ? 'À vérifier' : 'Pas connecté',
    'p-donnees': 'Recommencer l’installation'
  };
}

// Le bloc « Mon plan » du Profil : l'objectif en grand, le reste dans « Voir le calcul »
function htmlMonPlan(profil, poids) {
  const plan = calculerPlan(profil, poids.kg);
  const ligne = (nom, valeur) => `<div class="ligne"><span>${nom}</span><span class="valeur">${valeur}</span></div>`;
  const macro = (nom, g) => `<div><span class="discret">${nom}</span><b>${g} g</b></div>`;
  const rythme = texteRythme(plan.variationParSemaine);
  return `
    <section class="carte" id="resultat-plan">
      <h2>Mon plan, par jour</h2>
      <div class="auj-chiffre">${fmt(plan.cible)} <small>kcal</small></div>
      <div class="auj-macros">${macro('Protéines', plan.proteines)}${macro('Glucides', plan.glucides)}${macro('Lipides', plan.lipides)}</div>
      <div class="discret">${rythme}${plan.dateFin ? ` · objectif vers le ${dateCourte(plan.dateFin)} ${plan.dateFin.slice(0, 4)}` : ''}</div>
      ${plan.alertes.map((a) => `<p class="alerte">${echapper(a)}</p>`).join('')}
      ${htmlPli('p-calcul', 'Voir le calcul', `Dépense ${fmt(plan.depense)} kcal · poids ${fmt(poids.kg, 1)} kg`, `
        <div class="reglage">
          <div class="liste">
            ${ligne('Métabolisme de base', `${fmt(plan.base)} kcal`)}
            ${ligne(nomDepense(plan.source), `${fmt(plan.depense)} kcal`)}
          </div>
          ${htmlDetailCalcul(profil, plan)}
          <p class="discret">Calculé avec ${fmt(poids.kg, 1)} kg (${poids.source}). Le plan se met à jour à chaque nouvelle pesée.</p>
        </div>`)}
    </section>`;
}
function texteRythme(variation) {
  return Math.abs(variation) < 0.05 ? 'Poids stable' : `${variation < 0 ? '−' : '+'}${fmt(Math.abs(variation), 1)} kg par semaine`;
}
function nomDepense(source) {
  return { bracelet: 'Dépense (bracelet)', whoop: 'Dépense (Whoop)', ajustement: 'Dépense ajustée' }[source] || 'Dépense estimée';
}

function brancherResume() {
  // Une ligne qui se referme montre le réglage à jour (toggle ne remonte pas, d'où « true »)
  document.getElementById('ecran-profil').addEventListener('toggle', (e) => {
    const texte = apercusProfil()[e.target.dataset.pli];
    if (texte) e.target.querySelector('.pli-noms').textContent = texte;
  }, true);
  document.getElementById('modifier-reponses').addEventListener('click', () => {
    commencerInstallation();
    afficher();
    window.scrollTo(0, 0);
  });

  brancherCompte();
  brancherWhoop();
  brancherPauseProfil();
  brancherMenusProfil();
  brancherCoachProfil();
  brancherNotificationsProfil();

  const auto = document.getElementById('annuler-cible');
  if (auto) auto.addEventListener('click', () => {
    delete etat.profil.cibleChoisie;
    sauver();
    afficher();
  });
  const annuler = document.getElementById('annuler-ajustement');
  if (annuler) annuler.addEventListener('click', () => {
    delete etat.profil.depenseAjustee;
    sauver();
    afficher();
  });

  document.querySelectorAll('input[name="theme"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      etat.theme = radio.value;
      sauver();
      appliquerTheme();
    });
  });

  // Recommencer l'installation : on efface tout (après confirmation), puis on repart de la première question
  document.getElementById('recommencer').addEventListener('click', async () => {
    const ok = await demander('Recommencer l’installation ?', `Ton profil, tes repas, tes pesées, tes favoris et tes plats enregistrés seront effacés${synchro.compte ? ', sur ce téléphone et dans ton compte en ligne' : ''}. Cette action est définitive.`, { oui: 'Tout effacer', danger: true });
    if (!ok) return;
    etat = etatVide();
    synchro.effacementVoulu = true; // demandé et confirmé : l'effacement peut partir dans le compte
    ecrireSynchro();
    sauver(); // si connecté, l'effacement part aussi dans le compte
    installation = null;
    appliquerTheme();
    history.replaceState(null, '', '#profil');
    afficher(); // sans profil, l'écran Profil lance l'installation à l'étape 1
    window.scrollTo(0, 0);
  });
}

// Le plan à la fin de l'installation, avant de valider
function htmlPlan(profil, poids) {
  const plan = calculerPlan(profil, poids.kg);
  const avecPoids = objectifAvecPoids(profil);
  const ligne = (nom, valeur) => `<div class="ligne"><span>${nom}</span><span class="valeur">${valeur}</span></div>`;

  return `
    <p class="texte">${OBJECTIFS[profil.objectif].nom}${avecPoids ? ` : de ${fmt(poids.kg, 1)} à ${fmt(profil.poidsVise, 1)} kg` : ''}</p>
    <div class="carte">
      <div>
        <div class="discret">Objectif par jour</div>
        <div class="gros-chiffre">${fmt(plan.cible)} <small>kcal</small></div>
      </div>
      <div class="liste">
        ${ligne('Protéines', `${plan.proteines} g`)}
        ${ligne('Glucides', `${plan.glucides} g`)}
        ${ligne('Lipides', `${plan.lipides} g`)}
      </div>
    </div>
    <div class="liste">
      ${ligne('Métabolisme de base', `${fmt(plan.base)} kcal`)}
      ${ligne(nomDepense(plan.source), `${fmt(plan.depense)} kcal`)}
      ${ligne('Rythme estimé', texteRythme(plan.variationParSemaine))}
      ${plan.dateFin ? ligne('Objectif atteint vers', dateCourte(plan.dateFin) + ' ' + plan.dateFin.slice(0, 4)) : ''}
    </div>
    ${plan.alertes.map((a) => `<p class="alerte">${echapper(a)}</p>`).join('')}
    <p class="discret">Si tu as un problème de santé, parles-en à un médecin avant de commencer. Jamais de repas sauté pour compenser un écart.</p>
    <p class="discret">Calculé avec ${fmt(poids.kg, 1)} kg (${poids.source}). Le plan se met à jour à chaque nouvelle pesée.</p>`;
}

// Le détail du calcul, étape par étape, avec les vrais chiffres
function htmlDetailCalcul(profil, plan) {
  const d = plan.detail;
  const objectif = OBJECTIFS[profil.objectif];
  const k = (x) => `${fmt(Math.round(x))} kcal`;
  const etape = (titre, calcul, resultat) => `
    <div class="etape-calcul"><div class="discret">${titre}</div><div>${calcul}${resultat ? ` = <b>${resultat}</b>` : ''}</div></div>`;

  // 1. La dépense : la formule, le bracelet ou l'ajustement accepté
  const formule = `
      ${etape('Métabolisme de base (formule de Mifflin-St Jeor)',
        `10 × ${fmt(d.poids, 1)} kg + 6,25 × ${profil.taille} cm − 5 × ${profil.age} ans ${profil.sexe === 'homme' ? '+ 5' : '− 161'}`, k(plan.base))}
      ${etape('Niveau d’activité : travail + sport (au plus 1,9)',
        `${fmt(d.facteurTravail, 2)} (${TRAVAILS[profil.travail].nom.toLowerCase()}) + ${d.intensite
          ? `${fmt(d.ajoutFrequence, 3)} (${SPORTS[profil.sport].nom}) × ${fmt(d.intensite.coef, 1)} (intensité ${d.intensite.nom.toLowerCase()})`
          : `${fmt(d.ajoutSport, 3)} (${profil.sport === '0' ? 'pas de sport' : SPORTS[profil.sport].nom})`}`, fmt(d.facteur, 3))}
      ${etape('Dépense selon la formule', `${k(plan.base)} × ${fmt(d.facteur, 3)}`, k(plan.depenseFormule))}`;
  let depense;
  if (plan.source === 'formule') {
    depense = `<div class="rubrique-calcul">1. Dépense de la journée : formule</div>${formule}`;
  } else if (plan.source === 'whoop') {
    depense = `<div class="rubrique-calcul">1. Dépense de la journée : mesurée par ton Whoop</div>
      ${etape(`Moyenne de tes ${profil.depenseWhoop.jours} dernières journées complètes`, 'utilisée à la place de la formule', k(plan.depense))}
      <p class="discret">Pour comparer, la formule donnerait ${k(plan.depenseFormule)}.</p>`;
  } else if (plan.source === 'bracelet') {
    depense = `<div class="rubrique-calcul">1. Dépense de la journée : ton bracelet</div>
      ${etape('Dépense moyenne indiquée', 'utilisée à la place de la formule', k(plan.depense))}
      <p class="discret">Pour comparer, la formule donnerait ${k(plan.depenseFormule)}.</p>`;
  } else {
    depense = `<div class="rubrique-calcul">1. Dépense de la journée : ajustée selon tes résultats</div>
      ${etape(`Ajustement accepté le ${dateCourte(profil.depenseAjustee.date)}`, 'calculé à partir de tes repas notés et de ton poids moyen', k(plan.depense))}
      <p class="discret">Pour comparer, ${depenseWhoopValable(profil) ? `ton Whoop mesure ${k(profil.depenseWhoop.kcal)}` : profil.depenseBracelet ? `ton bracelet indique ${k(profil.depenseBracelet)}` : `la formule donnerait ${k(plan.depenseFormule)}`}.</p>`;
  }

  // 2. Le déficit (ou surplus) choisi
  let ecart;
  if (plan.modeCalories && plan.modeCalories !== 'normal') ecart = etape(`2. Maintien ${plan.modeCalories === 'pause' ? 'pendant ta pause' : plan.modeCalories === 'atteint' ? 'car ton poids visé est atteint' : 'entre deux phases'}`, 'aucun déficit : tu manges à ta dépense');
  else if (d.sansDeficit) ecart = etape('2. Maintien : pas de déficit avant 18 ans', 'tu manges à ta dépense');
  else if (plan.choisie) ecart = etape('2. Objectif choisi avec le coach', `${d.ecart < 0 ? '−' : '+'}${k(Math.abs(d.ecart))} par rapport à ta dépense`);
  else if (objectif.ajustement === 'deficit') ecart = etape(`2. Déficit, rythme ${d.rythme.nom.toLowerCase()}`, `−${k(-d.ecart)} par jour`);
  else if (objectif.ajustement === 'surplus') ecart = etape(`2. Surplus, rythme ${d.rythme.nom.toLowerCase()}`, `+${k(d.ecart)} par jour`);
  else ecart = etape(`2. Ajustement pour « ${objectif.nom} »`, d.ecart ? `${d.ecart > 0 ? '+' : '−'}${k(Math.abs(d.ecart))} par jour` : 'aucun (on mange ce que l’on dépense)');
  const signe = d.ecart < 0 ? '−' : '+';

  // 4. La variation de poids estimée par semaine
  const variation = plan.variationParSemaine;
  const texteVariation = Math.abs(variation) < 0.05 ? 'poids stable'
    : `${variation < 0 ? 'perte' : 'prise'} d’environ ${fmt(Math.abs(variation), 2)} kg par semaine`;

  return `
      <div class="etapes-calcul">
      ${depense}
      ${ecart}
      ${etape('3. Objectif par jour',
        d.auMinimum ? `${k(plan.depense)} ${signe} ${k(Math.abs(d.ecart))} serait sous le minimum sûr (${k(d.minimum)} pour ${profil.sexe === 'homme' ? 'un homme' : 'une femme'}), donc`
          : `${k(plan.depense)}${d.ecart ? ` ${signe} ${k(Math.abs(d.ecart))}` : ''}, arrondi à 10`, k(plan.cible))}
      ${d.auMinimum ? '' : `<p class="discret">Minimum sûr : jamais moins de ${k(d.minimum)} pour ${profil.sexe === 'homme' ? 'un homme' : 'une femme'}.</p>`}
      ${etape('4. Variation de poids estimée', `(${fmt(plan.cible)} − ${fmt(plan.depense)}) × 7 jours ÷ 7 700 kcal`, texteVariation)}
      <div class="rubrique-calcul">5. Répartition</div>
      ${etape('Protéines', `${fmt(objectif.proteines, 1)} g × ${fmt(d.reference, 1)} kg${d.reference < d.poids - 0.05 ? ' (poids de référence : celui d’un IMC de 25)' : ''}`, `${plan.proteines} g`)}
      ${etape('Lipides', plan.lipides === Math.round(0.8 * d.reference)
        ? `0,8 g × ${fmt(d.reference, 1)} kg`
        : `0,8 g × ${fmt(d.reference, 1)} kg, baissé (jamais sous 0,6 g par kg) pour garder au moins 100 g de glucides`, `${plan.lipides} g`)}
      ${etape('Glucides : le reste des calories', `(${fmt(plan.cible)} − ${plan.proteines} × 4 − ${plan.lipides} × 9) ÷ 4`, `${plan.glucides} g`)}
      <p class="discret">1 g de protéines ou de glucides = 4 kcal, 1 g de lipides = 9 kcal. 1 kg de graisse ≈ 7 700 kcal.</p>
      </div>`;
}
