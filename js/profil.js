// ============================================================
// profil.js : l'installation en plusieurs écrans, puis l'écran Profil
// ============================================================

// L'installation en cours : null quand on n'est pas en train de répondre aux questions.
// { etape: 'objectif', brouillon: { ...les réponses... }, nouveau: true/false }
let installation = null;

// Vrai juste après la fin de l'installation, pour afficher « C'est parti »
let profilVientDEtreCree = false;

const ICONE_RETOUR = '<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 4L7 11l6.5 7"/></svg>';

// Les écrans de l'installation. Le poids visé n'apparaît que pour les objectifs de poids.
function etapesInstallation(brouillon) {
  const etapes = ['objectif', 'profil', 'activite'];
  if (objectifAvecPoids(brouillon)) etapes.push('poids');
  etapes.push('seances', 'recap');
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
    titre = `<h1>Quel est ton objectif ?</h1><p class="discret">Tu pourras le changer plus tard.</p>`;
    corps = htmlChoix('objectif', OBJECTIFS, b.objectif);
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
    corps = `
      <fieldset><legend>Ton travail ou tes études</legend>${htmlChoix('travail', TRAVAILS, b.travail)}</fieldset>
      <fieldset><legend>Le sport que tu pratiques déjà</legend>${htmlChoix('sport', SPORTS, b.sport)}</fieldset>`;
  }

  if (etape === 'poids') {
    const perte = OBJECTIFS[b.objectif].ajustement !== 'surplus';
    const rythmes = Object.fromEntries(Object.entries(RYTHMES).map(([id, r]) => [id, {
      nom: r.nom,
      detail: `${r.detail} · ${perte
        ? `environ ${fmt(r.perte * (b.objectif === 'gras' ? 0.6 : 1), 2)} kg par semaine`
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
      <p class="discret">Les séances du jour arrivent dans une prochaine version : ces réponses serviront à les préparer.</p>`;
  }

  if (etape === 'recap') {
    titre = `<h1>Ton programme est prêt</h1>`;
    corps = htmlPlan(installation.brouillon, { kg: poidsDuBrouillon(), source: nouveau ? 'poids actuel' : poidsActuel().source }, true);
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
    b.sport = d.get('sport');
    if (!b.travail) erreurs.push('Choisis ton type de travail.');
    if (!b.sport) erreurs.push('Indique combien de fois tu fais du sport.');
  }

  if (etape === 'poids') {
    b.poidsVise = lireNombre(d.get('poidsVise'));
    b.rythme = d.get('rythme') || 'normal';
    if (b.poidsVise === null || b.poidsVise < 35 || b.poidsVise > 300) erreurs.push('Le poids visé doit être entre 35 et 300 kg.');
  }

  if (etape === 'seances') {
    b.jours = d.getAll('jours');
    if (!b.jours.length) erreurs.push('Choisis au moins un jour.');
    if (b.jours.length > 6) erreurs.push('Garde au moins un jour de repos par semaine.');
  }
  return erreurs;
}

function brancherInstallation() {
  const form = document.getElementById('form-installation');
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
  etat.profil = brouillon;
  // Au premier lancement, le poids de départ devient la première pesée
  if (nouveau && etat.pesees.length === 0) etat.pesees.push({ date: cleDuJour(), kg: brouillon.poids });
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

  return `
    <header class="entete" style="justify-content: flex-start; gap: 4px">
      <a href="#aujourdhui" class="icone gauche" aria-label="Retour">${ICONE_RETOUR}</a>
      <h1>Profil</h1>
    </header>

    <section id="resultat-plan">${htmlPlan(p, poidsActuel())}</section>

    <section>
      <h2>Mes réponses</h2>
      <div class="liste">
        ${ligne('Objectif', OBJECTIFS[p.objectif].nom)}
        ${ligne('Profil', `${p.sexe === 'homme' ? 'Homme' : 'Femme'}, ${p.age} ans, ${p.taille} cm`)}
        ${ligne('Travail', TRAVAILS[p.travail].nom)}
        ${ligne('Sport pratiqué', SPORTS[p.sport].nom)}
        ${objectifAvecPoids(p) ? ligne('Poids visé', `${fmt(p.poidsVise, 1)} kg, rythme ${RYTHMES[p.rythme].nom.toLowerCase()}`) : ''}
        ${ligne('Séances', jours.length ? `${jours.length} par semaine : ${jours.join(', ')}` : 'À choisir')}
      </div>
      <button class="bouton secondaire" type="button" id="modifier-reponses">Modifier mes réponses</button>
    </section>

    <section>
      <h2>Apparence</h2>
      <div class="pastilles" role="radiogroup" aria-label="Thème">${themes}</div>
    </section>

    <section>
      <h2>Données</h2>
      <p class="discret">Tes données restent sur ce téléphone, dans ce navigateur.</p>
      <button class="bouton secondaire" type="button" id="recommencer">Recommencer l'installation</button>
      <p class="discret">Efface ton profil, tes repas, tes pesées, tes favoris et tes plats, puis repose les questions depuis le début.</p>
    </section>`;
}

function brancherResume() {
  document.getElementById('modifier-reponses').addEventListener('click', () => {
    commencerInstallation();
    afficher();
    window.scrollTo(0, 0);
  });

  document.querySelectorAll('input[name="theme"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      etat.theme = radio.value;
      sauver();
      appliquerTheme();
    });
  });

  // Recommencer l'installation : on efface tout (après confirmation), puis on repart de la première question
  document.getElementById('recommencer').addEventListener('click', () => {
    const ok = confirm("Recommencer l'installation ?\n\nTon profil, tes repas, tes pesées, tes favoris et tes plats enregistrés seront effacés. Cette action est définitive.");
    if (!ok) return;
    localStorage.removeItem(CLE_STOCKAGE);
    etat = etatVide();
    installation = null;
    appliquerTheme();
    history.replaceState(null, '', '#profil');
    afficher(); // sans profil, l'écran Profil lance l'installation à l'étape 1
    window.scrollTo(0, 0);
  });
}

// Le bloc « Mon plan »
function htmlPlan(profil, poids, recap = false) {
  const plan = calculerPlan(profil, poids.kg);
  const avecPoids = objectifAvecPoids(profil);
  const ligne = (nom, valeur) => `<div class="ligne"><span>${nom}</span><span class="valeur">${valeur}</span></div>`;
  const variation = plan.variationParSemaine;
  const rythme = Math.abs(variation) < 0.05 ? 'Poids stable'
    : `${variation < 0 ? '−' : '+'}${fmt(Math.abs(variation), 1)} kg par semaine`;

  return `
    ${recap ? `<p class="texte">${OBJECTIFS[profil.objectif].nom}${avecPoids ? ` : de ${fmt(poids.kg, 1)} à ${fmt(profil.poidsVise, 1)} kg` : ''}</p>` : '<h2>Mon plan</h2>'}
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
      ${ligne('Dépense estimée', `${fmt(plan.depense)} kcal`)}
      ${ligne('Rythme estimé', rythme)}
      ${plan.dateFin ? ligne('Objectif atteint vers', dateCourte(plan.dateFin) + ' ' + plan.dateFin.slice(0, 4)) : ''}
    </div>
    ${plan.alertes.map((a) => `<p class="alerte">${echapper(a)}</p>`).join('')}
    ${recap ? '<p class="discret">Si tu as un problème de santé, parles-en à un médecin avant de commencer. Jamais de repas sauté pour compenser un écart.</p>' : ''}
    <p class="discret">Calculé avec ${fmt(poids.kg, 1)} kg (${poids.source}). Le plan se met à jour à chaque nouvelle pesée.</p>`;
}
