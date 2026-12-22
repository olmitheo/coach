// ============================================================
// repas.js : le journal des repas, avec « Prévu » et « Mangé »
// ============================================================
// Chaque ligne du journal : { id, alimentId, mange: grammes, prevu: grammes ou null, portion: « 2 œufs » }
// Les aliments du menu (js/menus.js) s'affichent avec la quantité prévue ; ils entrent dans le journal
// quand on tape la quantité mangée.

let jourRepas = cleDuJour(); // le jour affiché (on peut passer à hier ou demain)

const ICONE_CROIX = '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l10 10M16 6L6 16"/></svg>';

const ecranRepas = {
  html() {
    if (majMenus()) sauver();
    const cle = jourRepas;
    const plan = planDuJour();

    const cartes = REPAS.map((r) => {
      const liste = lignesDuRepas(cle, r.id);
      const lignes = liste.map((ligne) => htmlLigneAliment(ligne)).join('');
      // Repas vide : une petite carte ; sinon la liste, un bouton et deux liens discrets
      if (!liste.length) {
        return `
        <section class="carte repas-vide" data-repas="${r.id}">
          <div class="auj-ligne">
            <h2 class="grand">${r.nom}</h2><span id="total-${r.id}" hidden></span>
            <button class="bouton secondaire" type="button" data-action="ajouter">Ajouter</button>
          </div>
          <div class="liens-discrets">
            <button class="lien-discret" type="button" data-action="photo">Photo</button>
            <button class="lien-discret" type="button" data-action="scanner">Scanner</button>
            ${menusActifs() && (menus().semaines[lundiDe(cle)] || {})[cle] && cle >= cleDuJour() ? '<button class="lien-discret" type="button" data-action="changer-plat">Idée de plat</button>' : ''}
          </div>
        </section>`;
      }
      return `
        <section class="carte" data-repas="${r.id}">
          <div class="auj-ligne"><h2 class="grand">${r.nom}</h2><b id="total-${r.id}"></b></div>
          ${htmlPlatPrevu(cle, r.id)}
          <div>${lignes}</div>
          <div class="total-repas" id="macros-${r.id}"></div>
          ${htmlAvisPlat(cle, r.id)}
          <button class="bouton secondaire" type="button" data-action="ajouter">Ajouter</button>
          <div class="liens-discrets">
            <button class="lien-discret" type="button" data-action="photo">Photo</button>
            <button class="lien-discret" type="button" data-action="scanner">Scanner</button>
            <button class="lien-discret" type="button" data-action="enregistrer-plat" data-si-mange>Enregistrer le plat</button>
          </div>
        </section>`;
    }).join('');

    return `
      <div id="ecran-repas" class="sobre">
        <header class="auj-haut">
          <div><div class="discret">${libelleJour(cle)}</div><h1>Repas</h1></div>
          <div class="navigation-jour">
            <button class="icone" type="button" data-action="jour-precedent" aria-label="Jour précédent">
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 4L7 11l6.5 7"/></svg>
            </button>
            <button class="icone droite" type="button" data-action="jour-suivant" aria-label="Jour suivant">
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 4L15 11l-6.5 7"/></svg>
            </button>
          </div>
        </header>

        <section class="carte" aria-label="Ta journée">
          <div class="auj-ligne"><h2>Calories</h2>${boutonInfo('Les quantités', 'Les quantités sont en grammes. Tu peux les corriger à tout moment : les totaux se mettent à jour.')}</div>
          <div class="auj-chiffre" id="kcal-reste"></div>
          <div class="barre epaisse"><div class="accent" id="barre-kcal"></div></div>
          <div class="discret"><span id="kcal-mange">0</span> / ${fmt(plan.cible)} kcal</div>
          <div class="auj-macros">
            ${[['p', 'Protéines', plan.proteines], ['g', 'Glucides', plan.glucides], ['l', 'Lipides', plan.lipides]].map(([cle, nom, objectif]) => `
              <div>
                <span class="discret">${nom}</span>
                <span><b id="macro-${cle}">0</b><span class="discret"> / ${objectif} g</span></span>
                <div class="barre"><div id="barre-${cle}"></div></div>
              </div>`).join('')}
          </div>
        </section>

        ${htmlAccesMenus(cle)}
        ${cartes}

      </div>`;
  },

  brancher() {
    const zone = document.getElementById('ecran-repas');
    mettreAJourChiffres();

    // Quand on tape une quantité : on enregistre et on recalcule, sans redessiner l'écran
    zone.addEventListener('input', (e) => {
      const champ = e.target.dataset.champ;
      if (!champ) return;
      const id = e.target.closest('[data-ligne]').dataset.ligne;
      const repasId = e.target.closest('[data-repas]').dataset.repas;
      const valeur = lireNombre(e.target.value);
      let ligne = trouverLigne(id);
      const duMenu = lignesDuRepas(jourRepas, repasId).find((l) => l.id === id && id.startsWith('m-'));
      if (duMenu && valeur === null) { // quantité effacée : l'aliment redevient seulement « prévu »
        const jour = jourEnregistre(jourRepas);
        jour[repasId] = jour[repasId].filter((l) => l.id !== id);
        sauver();
        mettreAJourChiffres();
        return;
      }
      if (!ligne && duMenu) ligne = noterLignePrevue(jourRepas, repasId, duMenu.alimentId, 0);
      if (!ligne) return;
      ligne[champ] = valeur === null ? null : Math.max(0, Math.round(valeur * 10) / 10);
      delete ligne.portion;
      sauver();
      mettreAJourChiffres();
    });

    zone.addEventListener('click', (e) => {
      const bouton = e.target.closest('[data-action]');
      if (!bouton) return;
      const action = bouton.dataset.action;
      const carte = bouton.closest('[data-repas]');
      const repasId = carte ? carte.dataset.repas : null;

      if (actionMenus(action, repasId, bouton)) return;
      if (action === 'jour-precedent') jourRepas = ajouterJours(jourRepas, -1);
      if (action === 'jour-suivant') jourRepas = ajouterJours(jourRepas, 1);
      if (action === 'ajouter') return ouvrirFeuilleAjout(repasId);
      if (action === 'enregistrer-plat') return ouvrirFeuilleAjout(repasId, 'enregistrer');
      if (action === 'scanner') return ouvrirFeuilleAjout(repasId, 'scanner');
      if (action === 'photo') return choisirPhoto((fichier) => ouvrirFeuilleAjout(repasId, 'photo', fichier));
      if (action === 'retirer') {
        const id = bouton.closest('[data-ligne]').dataset.ligne;
        const jour = jourEnregistre(jourRepas);
        jour[repasId] = jour[repasId].filter((l) => l.id !== id);
        // Un aliment du menu : il est aussi retiré du plat prévu (et de la liste de courses)
        const prevu = repasPrevu(jourRepas, repasId);
        const enleve = prevu && prevu.lignes.find((l) => idLignePrevue(jourRepas, repasId, l.a) === id);
        if (enleve) {
          prevu.lignes = prevu.lignes.filter((l) => l !== enleve);
          prevu.sans = (prevu.sans || []).concat(enleve.a);
          if (!prevu.lignes.length) delete menus().semaines[lundiDe(jourRepas)][jourRepas].repas[repasId];
        }
        sauver();
      }
      afficher();
    });
  }
};

// « Aujourd'hui », « Hier », « Demain » ou la date
function libelleJour(cle) {
  const ecart = ecartEnJours(cleDuJour(), cle);
  const noms = { '-1': 'Hier', '0': "Aujourd'hui", '1': 'Demain' };
  return noms[ecart] ? `${noms[ecart]}, ${dateLongue(cle).toLowerCase()}` : dateLongue(cle);
}

// Le jour, rangé dans l'état pour qu'il soit sauvegardé
function jourEnregistre(cle) {
  etat.journal[cle] = journalDuJour(cle);
  return etat.journal[cle];
}

function trouverLigne(id) {
  const jour = jourEnregistre(jourRepas);
  for (const r of REPAS) {
    const trouvee = jour[r.id].find((l) => l.id === id);
    if (trouvee) return trouvee;
  }
  return null;
}

function htmlLigneAliment(ligne) {
  const aliment = trouverAliment(ligne.alimentId);
  const nom = aliment ? echapper(aliment.nom) : 'Aliment supprimé';
  const valeur = (v) => (v === null || v === undefined ? '' : String(v).replace('.', ','));
  return `
    <div class="aliment" data-ligne="${ligne.id}">
      <div class="nom"><span>${nom}</span><span class="discret" data-info></span><span class="discret macros-ligne" data-macros></span></div>
      <span class="avec-unite"><input class="saisie mange" data-champ="mange" inputmode="decimal" value="${valeur(ligne.mange)}" placeholder="${ligne.prevu ? '–' : '0'}" aria-label="${nom}, mangé en grammes"><span class="unite" aria-hidden="true">g</span></span>
      <button class="retirer" type="button" data-action="retirer" aria-label="Retirer ${nom}">${ICONE_CROIX}</button>
    </div>`;
}

// Le petit texte sous chaque aliment : la portion et les kcal
function texteInfo(ligne) {
  const aliment = trouverAliment(ligne.alimentId);
  if (!aliment) return '';
  // Prévu au menu, pas encore mangé
  if (ligne.mange === null) return ligne.prevu ? `Prévu ${fmt(ligne.prevu)} g · ${fmt(Math.round(nutriments(aliment, ligne.prevu).kcal))} kcal` : '';
  if (ligne.prevu) {
    const ecart = Math.round(ligne.mange - ligne.prevu);
    return `Prévu ${fmt(ligne.prevu)} g · ${ecart ? `<b>${ecart > 0 ? '+' : '−'}${fmt(Math.abs(ecart))} g</b>` : '✓'} · ${fmt(Math.round(nutriments(aliment, ligne.mange).kcal))} kcal`;
  }
  return `${ligne.portion ? `${echapper(ligne.portion)} · ` : ''}${fmt(Math.round(nutriments(aliment, ligne.mange).kcal))} kcal`;
}

// Le haut de la recherche, avant de taper : plats enregistrés, favoris, récents
function htmlRaccourcis() {
  const liste = (aliments) => `<div class="resultats">${aliments.map((a) => boutonAliment(a)).join('')}</div>`;
  // Seulement les aliments encore proposés (pas les anciens plats de restaurant)
  const existe = (id) => { const a = trouverAliment(id); return a && a.source !== 'restaurant'; };
  let html = '';

  if (etat.plats.length) {
    html += `<div class="rubrique">Mes plats</div><div class="resultats">${etat.plats.map((p) => {
      const total = totalAliments(p.lignes, 'mange');
      return `<div class="ligne-plat">
        <button type="button" data-plat="${p.id}"><span>${echapper(p.nom)}<span class="discret" style="display: block">${p.lignes.length} aliment${p.lignes.length > 1 ? 's' : ''} · ajout en un geste</span></span><span class="discret">${fmt(Math.round(total.kcal))} kcal</span></button>
        <button type="button" class="retirer" data-supprimer-plat="${p.id}" aria-label="Supprimer le plat ${echapper(p.nom)}">${ICONE_CROIX}</button>
      </div>`;
    }).join('')}</div>`;
  }
  const favoris = etat.favoris.filter(existe).map(trouverAliment);
  if (favoris.length) html += `<div class="rubrique">Favoris</div>${liste(favoris)}`;
  const recents = etat.recents.map((r) => r.alimentId).filter((id) => existe(id) && !etat.favoris.includes(id)).map(trouverAliment);
  if (recents.length) html += `<div class="rubrique">Récents</div>${liste(recents)}`;
  if (!html) html = `<p class="discret" style="padding: 12px 0">Tape au moins deux lettres pour chercher parmi ${ALIMENTS_LISTE.length} aliments courants (valeurs de la table Ciqual). Tes aliments récents et favoris apparaîtront ici.</p>`;
  return html;
}

// Un aliment dans une liste de résultats
function boutonAliment(a) {
  // Pour les aliments à l'unité (œuf, banane…), les kcal d'une unité ; sinon pour 100 g
  const u = portionsPour(a)[0];
  const info = u && !['cas', 'cac', 'pincee'].includes(u.cle)
    ? `${fmt(Math.round(a.kcal * u.g / 100))} kcal / ${u.un}` : `${fmt(a.kcal)} kcal / 100 g`;
  const origine = a.origine === 'off' ? '<span class="discret" style="display: block">Open Food Facts</span>' : '';
  return `<button type="button" data-aliment="${a.id}"><span>${echapper(a.nom)}${origine}</span><span class="discret">${info}</span></button>`;
}

// « P 12,8 · G 0,1 · L 9,8 g » : protéines, glucides, lipides
function texteMacros(n) {
  const v = (x) => fmt(x, x < 10 ? 1 : 0);
  return `P ${v(n.p)} · G ${v(n.g)} · L ${v(n.l)} g`;
}

// Recalcule tous les nombres de l'écran
function mettreAJourChiffres() {
  const plan = planDuJour();

  REPAS.forEach((r) => {
    const liste = lignesDuRepas(jourRepas, r.id);
    const prevu = repasPrevu(jourRepas, r.id);
    const total = document.getElementById(`total-${r.id}`);
    if (!liste.length) { total.textContent = ''; return; }
    total.textContent = `${fmt(Math.round(totalAliments(liste, 'mange').kcal))} kcal`;
    // Selon que le plat prévu est commencé ou pas : changer de plat, « comme prévu », 👍 👎
    const carte = document.querySelector(`[data-repas="${r.id}"]`);
    const entame = repasEntame(jourRepas, r.id);
    const montrer = (selecteur, oui) => { const x = carte.querySelector(selecteur); if (x) x.hidden = !oui; };
    montrer('[data-si-pas-entame]', !entame);
    montrer('[data-si-entame]', entame);
    montrer('[data-si-mange]', liste.some((l) => l.mange > 0));
    montrer('[data-action="comme-prevu"]', !!prevu && liste.some((l) => l.mange === null && l.prevu));
    liste.forEach((ligne) => {
      const info = document.querySelector(`[data-ligne="${ligne.id}"] [data-info]`);
      if (info) info.innerHTML = texteInfo(ligne);
      // Les macros de l'aliment, calculées dès qu'il est ajouté
      const macros = document.querySelector(`[data-ligne="${ligne.id}"] [data-macros]`);
      const aliment = trouverAliment(ligne.alimentId);
      if (macros) macros.textContent = aliment && ligne.mange ? texteMacros(nutriments(aliment, ligne.mange)) : '';
    });
    // Le total du repas : kcal et macros de ce qui est mangé
    const t = totalAliments(liste, 'mange');
    document.getElementById(`macros-${r.id}`).hidden = !!prevu && !entame && !t.kcal;
    document.getElementById(`macros-${r.id}`).innerHTML =
      `<span>Total</span><span>${texteMacros(t)}</span>`;
  });

  // La progression de la journée : la barre passe en orange discret si l'objectif est dépassé
  const mange = totalJour(jourRepas, 'mange');
  const kcal = Math.round(mange.kcal);
  const reste = plan.cible - kcal;
  const remplir = (barre, valeur, objectif) => {
    barre.style.width = `${objectif ? Math.min(100, (valeur / objectif) * 100) : 0}%`;
    barre.classList.toggle('trop', valeur > objectif);
  };
  document.getElementById('kcal-mange').textContent = fmt(kcal);
  const texteReste = document.getElementById('kcal-reste');
  texteReste.innerHTML = `${fmt(Math.abs(reste))} <small>${reste >= 0 ? 'kcal restantes' : 'kcal en trop'}</small>`;
  remplir(document.getElementById('barre-kcal'), kcal, plan.cible);
  [['p', plan.proteines], ['g', plan.glucides], ['l', plan.lipides]].forEach(([cle, objectif]) => {
    const valeur = Math.round(mange[cle]);
    const nombre = document.getElementById(`macro-${cle}`);
    nombre.textContent = fmt(valeur);
    nombre.classList.toggle('plus', valeur > objectif);
    remplir(document.getElementById(`barre-${cle}`), valeur, objectif);
  });
}

// ============================================================
// Le panneau plein écran : choisir un aliment, la quantité, ou en créer un
// ============================================================
// mode « lignes » : des aliments déjà proposés par le coach, à vérifier (pret : { jour, lignes, apres })
function ouvrirFeuilleAjout(repasId, mode, fichier, pret) {
  const feuille = document.getElementById('feuille');
  const titres = {
    petitdej: 'Ajouter au petit-déjeuner',
    dejeuner: 'Ajouter au déjeuner',
    collation: 'Ajouter à la collation',
    diner: 'Ajouter au dîner'
  };
  const titreAjout = titres[repasId];

  const fermer = () => feuille.close();
  let arreterCamera = null;
  const couperCamera = () => { if (arreterCamera) { arreterCamera(); arreterCamera = null; } };
  feuille.onclose = couperCamera;

  // Le panneau a deux parties : le haut (titre, recherche) reste fixe,
  // le corps défile. Ainsi la recherche reste visible même avec le clavier ouvert.
  function remplirPanneau(titre, haut, corps, retour) {
    couperCamera();
    feuille.innerHTML = `
      <div class="feuille-haut">
        <div class="titre-ligne" style="align-items: center">
          ${retour ? `<button class="icone gauche" type="button" data-retour aria-label="Retour">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 4L7 11l6.5 7"/></svg>
          </button>` : ''}
          <h2 class="grand" id="feuille-titre" style="flex: 1">${titre}</h2>
          <button class="icone droite" type="button" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
        </div>
        ${haut}
      </div>
      <div class="feuille-corps">${corps}</div>`;
    const boutonRetour = feuille.querySelector('[data-retour]');
    if (boutonRetour) boutonRetour.addEventListener('click', retour);
    feuille.querySelector('.feuille-corps').scrollTop = 0;
  }

  // Étape 1 : la liste des aliments, avec la recherche en haut.
  // Sans recherche, on montre les raccourcis : plats enregistrés, favoris, récents.
  function etapeListe() {
    remplirPanneau(titreAjout,
      `<input class="saisie" type="search" id="recherche" autocomplete="off" enterkeyhint="search" placeholder="Rechercher : riz, poulet, œuf…" aria-label="Rechercher un aliment">`,
      `<div id="resultats"></div>
       <div class="deux-boutons">
         <button class="bouton secondaire" type="button" id="scanner-aliment">Scanner</button>
         <button class="bouton secondaire" type="button" id="creer-aliment">Créer un aliment</button>
       </div>`);

    const zone = document.getElementById('resultats');
    const montrer = (texte) => {
      if (sansAccents(texte).length < 2) { zone.innerHTML = htmlRaccourcis(); return; }
      const trouves = chercherAliments(texte);
      zone.innerHTML = trouves.length
        ? `<div class="resultats">${trouves.map((a) => boutonAliment(a)).join('')}</div>`
        : '<p class="discret" style="padding: 12px 0">Aucun aliment trouvé. Tu peux le créer.</p>';
    };
    montrer('');

    const recherche = document.getElementById('recherche');
    recherche.addEventListener('input', (e) => montrer(e.target.value));
    zone.addEventListener('click', async (e) => {
      const supprimer = e.target.closest('[data-supprimer-plat]');
      if (supprimer) {
        const plat = etat.plats.find((p) => p.id === supprimer.dataset.supprimerPlat);
        if (plat && await demander('Supprimer ce plat ?', `« ${plat.nom} » sera retiré de tes plats enregistrés.`, { oui: 'Supprimer', danger: true })) {
          etat.plats = etat.plats.filter((p) => p.id !== plat.id);
          sauver();
          montrer(recherche.value);
        }
        return;
      }
      const plat = e.target.closest('[data-plat]');
      if (plat) return ajouterPlat(plat.dataset.plat);
      const choix = e.target.closest('[data-aliment]');
      if (choix) etapeQuantite(trouverAliment(choix.dataset.aliment));
    });
    document.getElementById('creer-aliment').addEventListener('click', () => etapeCreer(recherche.value));
    document.getElementById('scanner-aliment').addEventListener('click', () => etapeScan(etapeListe));
  }

  // Un plat enregistré : tous ses aliments sont ajoutés d'un coup
  function ajouterPlat(id) {
    const plat = etat.plats.find((p) => p.id === id);
    if (!plat) return;
    const liste = jourEnregistre(jourRepas)[repasId];
    plat.lignes.forEach((l) => {
      const ligne = { id: nouvelId(), alimentId: l.alimentId, mange: l.mange, prevu: null };
      if (l.portion) ligne.portion = l.portion;
      liste.push(ligne);
    });
    sauver();
    fermer();
    afficher();
  }

  // Enregistrer les aliments du repas comme un plat, pour le rajouter en un geste plus tard
  function etapeEnregistrerPlat() {
    const lignes = jourEnregistre(jourRepas)[repasId].filter((l) => l.mange > 0 && trouverAliment(l.alimentId));
    const nomRepas = REPAS.find((r) => r.id === repasId).nom.toLowerCase();
    const total = totalAliments(lignes, 'mange');
    remplirPanneau('Enregistrer le plat', '',
      `<label class="champ">Nom du plat
         <input class="saisie" id="nom-plat" value="Mon ${echapper(nomRepas)}" maxlength="60">
       </label>
       <div class="liste">${lignes.map((l) => `
         <div class="ligne"><span>${echapper(trouverAliment(l.alimentId).nom)}</span><span class="valeur">${l.portion ? echapper(l.portion) : `${fmt(l.mange)} g`}</span></div>`).join('')}
       </div>
       <p class="discret">Total : ${fmt(Math.round(total.kcal))} kcal · ${texteMacros(total)}. Tu le retrouveras en haut de la recherche.</p>
       <div class="erreurs" id="erreur-plat" role="alert"></div>
       <button class="bouton" type="button" id="enregistrer-plat">Enregistrer</button>`);
    document.getElementById('enregistrer-plat').addEventListener('click', () => {
      const nom = document.getElementById('nom-plat').value.trim();
      if (!nom) { document.getElementById('erreur-plat').textContent = 'Donne un nom au plat.'; return; }
      if (!lignes.length) { document.getElementById('erreur-plat').textContent = 'Indique d’abord les quantités mangées.'; return; }
      etat.plats.unshift({
        id: nouvelId(), nom,
        lignes: lignes.map((l) => ({ alimentId: l.alimentId, mange: l.mange, ...(l.portion ? { portion: l.portion } : {}) }))
      });
      sauver();
      fermer();
    });
  }

  // Étape 2 : la quantité. Un nombre d'unités (3 œufs, 1 cuillère à soupe, 1 pincée…)
  // ou des grammes. Le poids de chaque unité est affiché et modifiable.
  function etapeQuantite(aliment) {
    const unites = portionsPour(aliment);
    const pastille = (u) => `<label><input type="radio" name="unite" value="${u.cle}">${echapper(textePoidsUnite(u))}</label>`;
    const choixUnites = unites.map(pastille).concat(['<label><input type="radio" name="unite" value="g">Grammes</label>']).join('');

    remplirPanneau(echapper(aliment.nom), '',
      `${aliment.code ? `<p class="discret">${aliment.marque ? `${echapper(aliment.marque)} · ` : ''}${aliment.origine === 'off' ? 'Open Food Facts' : 'Recopié de l’étiquette'} · <button type="button" class="lien" id="corriger-produit">Corriger les valeurs</button></p>` : ''}
       <p class="discret">Pour 100 g : ${fmt(aliment.kcal)} kcal, ${fmt(aliment.p, 1)} g de protéines, ${fmt(aliment.g, 1)} g de glucides, ${fmt(aliment.l, 1)} g de lipides.</p>
       <button class="bouton-favori" type="button" id="favori" aria-pressed="false"></button>
       <div class="champ${unites.length ? '' : ' masque'}"><span>Unité</span><div class="pastilles" id="unites">${choixUnites}</div></div>
       <div class="poids-unite masque" id="poids-unite">
         <span id="texte-poids-unite"></span>
         <button type="button" class="lien" id="modifier-poids">Modifier</button>
       </div>
       <div class="modifier-poids masque" id="zone-modifier-poids">
         <label class="champ"><span id="libelle-poids-unite">Poids d’une unité</span>
           <span class="avec-unite"><input class="saisie" id="nouveau-poids" inputmode="decimal"><span class="unite">g</span></span>
         </label>
         <div class="champ-ligne">
           <button class="bouton secondaire" type="button" id="poids-defaut"></button>
           <button class="bouton" type="button" id="enregistrer-poids">Enregistrer</button>
         </div>
       </div>
       <label class="champ">Quantité
         <span class="avec-unite"><input class="saisie" id="quantite" inputmode="decimal" value="100"><span class="unite" id="unite-quantite">g</span></span>
       </label>
       <p class="discret" id="apercu-quantite"></p>
       ${unites.length ? '<p class="discret">Poids moyens estimés, pour la partie mangée. Pèse si tu veux être précis.</p>' : ''}
       <button class="bouton" type="button" id="valider">Ajouter</button>`,
      etapeListe);

    const corriger = document.getElementById('corriger-produit');
    if (corriger) corriger.addEventListener('click', () => etapeProduit(aliment, aliment.origine === 'off' ? 'off' : 'etiquette', () => etapeQuantite(aliment), aliment));
    const champ = document.getElementById('quantite');
    const radio = (cle) => document.querySelector(`input[name="unite"][value="${cle}"]`);

    // Unité de départ : la dernière utilisée pour cet aliment, sinon la première unité, sinon les grammes
    const dernier = etat.recents.find((r) => r.alimentId === aliment.id);
    let cleDerniere = dernier && dernier.unite;
    if (typeof cleDerniere === 'number') cleDerniere = cleDerniere < 0 ? 'g' : (unites[cleDerniere] || {}).cle; // anciens récents
    if (dernier && dernier.nombre && cleDerniere && radio(cleDerniere)) {
      radio(cleDerniere).checked = true;
      champ.value = String(dernier.nombre).replace('.', ',');
    } else {
      radio(unites.length ? unites[0].cle : 'g').checked = true;
      champ.value = unites.length ? '1' : '100';
    }

    // L'étoile des favoris
    const boutonFavori = document.getElementById('favori');
    const dessinerFavori = () => {
      const oui = etat.favoris.includes(aliment.id);
      boutonFavori.setAttribute('aria-pressed', String(oui));
      boutonFavori.innerHTML = `${oui ? '★' : '☆'} ${oui ? 'Dans tes favoris' : 'Ajouter aux favoris'}`;
    };
    dessinerFavori();
    boutonFavori.addEventListener('click', () => {
      etat.favoris = etat.favoris.includes(aliment.id)
        ? etat.favoris.filter((id) => id !== aliment.id)
        : [aliment.id].concat(etat.favoris);
      sauver();
      dessinerFavori();
    });

    const cleChoisie = () => document.querySelector('input[name="unite"]:checked').value;
    const uniteChoisie = () => unites.find((u) => u.cle === cleChoisie()) || null;
    // Le poids en grammes, quelle que soit l'unité choisie (au dixième, pour une pincée)
    const grammes = () => {
      const n = lireNombre(champ.value) || 0;
      const u = uniteChoisie();
      return Math.round((u ? n * u.g : n) * 10) / 10;
    };
    const apercu = () => {
      const u = uniteChoisie();
      const n = lireNombre(champ.value) || 0;
      document.getElementById('unite-quantite').textContent = u ? (n > 1 ? u.plusieurs : u.un) : 'g';
      const g = grammes();
      document.getElementById('apercu-quantite').textContent =
        `${u ? `${fmt(g, g % 1 ? 1 : 0)} g, soit ` : ''}${fmt(nutriments(aliment, g).kcal)} kcal`;
      // « 1 œuf ≈ 50 g · Modifier » sous les unités
      document.getElementById('poids-unite').classList.toggle('masque', !u);
      document.getElementById('zone-modifier-poids').classList.add('masque');
      if (u) {
        document.getElementById('texte-poids-unite').textContent =
          `${textePoidsUnite(u)}${u.g !== u.gDefaut ? ' (ton poids)' : ''}`;
      }
    };
    apercu();
    champ.addEventListener('input', apercu);
    document.getElementById('unites').addEventListener('change', () => {
      champ.value = uniteChoisie() ? '1' : '100';
      apercu();
    });

    // Modifier le poids d'une unité : gardé sur le téléphone, pour cet aliment
    const zone = document.getElementById('zone-modifier-poids');
    const nouveauPoids = document.getElementById('nouveau-poids');
    document.getElementById('modifier-poids').addEventListener('click', () => {
      const u = uniteChoisie();
      document.getElementById('libelle-poids-unite').textContent = `Poids d’1 ${u.un}`;
      document.getElementById('poids-defaut').textContent = `Remettre ${fmt(u.gDefaut, u.gDefaut % 1 ? 1 : 0)} g`;
      nouveauPoids.value = String(u.g).replace('.', ',');
      zone.classList.remove('masque');
      nouveauPoids.focus();
    });
    const changerPoids = (g) => {
      const u = uniteChoisie();
      const cle = `${aliment.id}|${u.cle}`;
      if (g === u.gDefaut) delete etat.poidsUnites[cle]; else etat.poidsUnites[cle] = g;
      sauver();
      u.g = g;
      radio(u.cle).parentElement.lastChild.textContent = textePoidsUnite(u);
      apercu();
    };
    document.getElementById('enregistrer-poids').addEventListener('click', () => {
      const g = lireNombre(nouveauPoids.value);
      if (!(g > 0 && g <= 2000)) { nouveauPoids.focus(); return; }
      changerPoids(g);
    });
    document.getElementById('poids-defaut').addEventListener('click', () => changerPoids(uniteChoisie().gDefaut));

    document.getElementById('valider').addEventListener('click', () => {
      const g = grammes();
      if (!(g > 0)) { champ.focus(); return; }
      const u = uniteChoisie();
      const ligne = { id: nouvelId(), alimentId: aliment.id, mange: g, prevu: null };
      if (u) ligne.portion = texteUnite(lireNombre(champ.value), u); // ex. « 2 œufs », pour l'affichage
      jourEnregistre(jourRepas)[repasId].push(ligne);
      // On le retient dans les récents (les 12 derniers, sans doublon)
      etat.recents = [{ alimentId: aliment.id, unite: cleChoisie(), nombre: lireNombre(champ.value) }]
        .concat(etat.recents.filter((r) => r.alimentId !== aliment.id)).slice(0, 12);
      sauver();
      fermer();
      afficher();
    });
  }

  // Étape 3 : créer son propre aliment
  function etapeCreer(nomDeDepart) {
    remplirPanneau('Créer un aliment', '',
      `<label class="champ">Nom (précise cru ou cuit)
         <input class="saisie" id="c-nom" value="${echapper(nomDeDepart || '')}">
       </label>
       <p class="discret">Valeurs pour 100 g, lues sur l'emballage.</p>
       <div class="champ-ligne">
         <label class="champ">Calories<span class="avec-unite"><input class="saisie" id="c-kcal" inputmode="decimal"><span class="unite">kcal</span></span></label>
         <label class="champ">Protéines<span class="avec-unite"><input class="saisie" id="c-p" inputmode="decimal"><span class="unite">g</span></span></label>
       </div>
       <div class="champ-ligne">
         <label class="champ">Glucides<span class="avec-unite"><input class="saisie" id="c-g" inputmode="decimal"><span class="unite">g</span></span></label>
         <label class="champ">Lipides<span class="avec-unite"><input class="saisie" id="c-l" inputmode="decimal"><span class="unite">g</span></span></label>
       </div>
       <div class="erreurs" id="c-erreur" role="alert"></div>
       <button class="bouton" type="button" id="enregistrer">Enregistrer</button>`,
      etapeListe);

    document.getElementById('enregistrer').addEventListener('click', () => {
      const lire = (id) => lireNombre(document.getElementById(id).value);
      const aliment = {
        id: 'u' + nouvelId(),
        nom: document.getElementById('c-nom').value.trim(),
        kcal: lire('c-kcal'), p: lire('c-p') ?? 0, g: lire('c-g') ?? 0, l: lire('c-l') ?? 0
      };
      if (!aliment.nom || aliment.kcal === null || aliment.kcal < 0) {
        document.getElementById('c-erreur').textContent = 'Indique au moins le nom et les calories pour 100 g.';
        return;
      }
      etat.aliments.push(aliment);
      sauver();
      etapeQuantite(aliment);
    });
  }

  // ----- Le scan du code-barres -----
  // La caméra arrière, et toujours la possibilité de taper les chiffres à la main
  function etapeScan(retour) {
    remplirPanneau('Scanner un produit', '',
      `<div class="scan-video"><video id="scan-video" playsinline muted autoplay></video><div class="scan-viseur" aria-hidden="true"></div></div>
       <p class="discret" id="scan-etat" role="status">Ouverture de la caméra…</p>
       <label class="champ">Ou tape les chiffres du code-barres
         <input class="saisie" id="scan-code" inputmode="numeric" autocomplete="off" enterkeyhint="search" placeholder="Ex. 3017620422003" maxlength="20">
       </label>
       <div class="erreurs" id="scan-erreur" role="alert"></div>
       <button class="bouton" type="button" id="scan-chercher">Chercher ce code</button>`,
      retour);
    const etatScan = document.getElementById('scan-etat');
    const champCode = document.getElementById('scan-code');
    const lancerRecherche = () => {
      const code = lireCodeBarres(champCode.value);
      if (!code) { document.getElementById('scan-erreur').textContent = 'Un code-barres a 8 à 13 chiffres (parfois 14).'; champCode.focus(); return; }
      chercherCode(code, retour);
    };
    document.getElementById('scan-chercher').addEventListener('click', lancerRecherche);
    champCode.addEventListener('keydown', (e) => { if (e.key === 'Enter') lancerRecherche(); });

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      etatScan.textContent = 'La caméra n’est pas disponible ici : tape les chiffres sous le code-barres.';
      document.querySelector('.scan-video').classList.add('masque');
      return;
    }
    const video = document.getElementById('scan-video');
    demarrerScan(video, (code) => { arreterCamera = null; chercherCode(code, retour); })
      .then((arret) => {
        // Si on a quitté l'écran pendant l'ouverture, on coupe tout de suite
        if (!document.body.contains(video) || !feuille.open) { arret(); return; }
        arreterCamera = arret;
        etatScan.textContent = 'Place le code-barres dans le cadre, bien éclairé. La lecture est automatique.';
      })
      .catch((err) => {
        document.querySelector('.scan-video') && document.querySelector('.scan-video').classList.add('masque');
        const refus = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
        etatScan.textContent = refus
          ? 'Caméra refusée. Tape les chiffres sous le code-barres, ou autorise la caméra dans Réglages › Safari › Caméra.'
          : err && err.message === 'zxing'
            ? 'Le lecteur de code-barres ne s’est pas chargé (pas de connexion ?). Tape les chiffres à la main.'
            : 'La caméra ne s’ouvre pas. Tape les chiffres sous le code-barres.';
      });
  }

  // Un code lu ou tapé : d'abord dans tes aliments, sinon sur Open Food Facts
  async function chercherCode(code, retour) {
    const connu = alimentParCode(code);
    if (connu) return etapeQuantite(connu);
    remplirPanneau('Recherche du produit', '', `<p class="discret" role="status">Code ${code} : recherche sur Open Food Facts…</p>`, () => etapeScan(retour));
    let fiche;
    try {
      fiche = await produitOpenFoodFacts(code);
    } catch (e) {
      remplirPanneau('Recherche du produit', '',
        `<p class="texte">Open Food Facts ne répond pas (pas de connexion ?).</p>
         <div class="deux-boutons">
           <button class="bouton secondaire" type="button" id="reessayer">Réessayer</button>
           <button class="bouton secondaire" type="button" id="recopier">Recopier l’étiquette</button>
         </div>`, () => etapeScan(retour));
      document.getElementById('reessayer').addEventListener('click', () => chercherCode(code, retour));
      document.getElementById('recopier').addEventListener('click', () => etapeProduit({ code }, 'etiquette', () => etapeScan(retour)));
      return;
    }
    if (!feuille.open) return;
    if (fiche) etapeProduit(fiche, 'off', () => etapeScan(retour));
    else etapeProduit({ code }, 'etiquette', () => etapeScan(retour), null, true);
  }

  // La fiche du produit : tout est modifiable avant d'enregistrer, avec les contrôles
  // origine : 'off' (Open Food Facts) ou 'etiquette' (recopié à la main). existant : l'aliment à corriger.
  function etapeProduit(f, origine, retour, existant = null, inconnu = false) {
    const val = (v) => (v === null || v === undefined ? '' : String(v).replace('.', ','));
    const portion = existant ? (existant.unites || [])[0] : f.portion;
    const titre = existant ? 'Corriger le produit' : origine === 'off' ? 'Produit trouvé' : 'Nouveau produit';
    remplirPanneau(titre, '',
      `${inconnu ? '<p class="texte">Ce produit n’est pas sur Open Food Facts. Recopie l’étiquette : il sera gardé dans tes aliments.</p>' : ''}
       <div class="produit-entete">
         ${f.image ? `<img src="${echapper(f.image)}" alt="" referrerpolicy="no-referrer">` : ''}
         <div class="discret">Code ${echapper(f.code)}${origine === 'off' ? '<br>Source : Open Food Facts' : ''}</div>
       </div>
       <label class="champ">Nom<input class="saisie" id="p-nom" value="${echapper(f.nom || '')}" maxlength="80"></label>
       <label class="champ">Marque<input class="saisie" id="p-marque" value="${echapper(f.marque || '')}" maxlength="60"></label>
       <p class="discret">Pour 100 g. Compare avec l’étiquette et corrige si besoin.</p>
       <div class="champ-ligne">
         <label class="champ">Calories<span class="avec-unite"><input class="saisie" id="p-kcal" inputmode="decimal" value="${val(f.kcal)}"><span class="unite">kcal</span></span></label>
         <label class="champ">Protéines<span class="avec-unite"><input class="saisie" id="p-p" inputmode="decimal" value="${val(f.p)}"><span class="unite">g</span></span></label>
       </div>
       <div class="champ-ligne">
         <label class="champ">Glucides<span class="avec-unite"><input class="saisie" id="p-g" inputmode="decimal" value="${val(f.g)}"><span class="unite">g</span></span></label>
         <label class="champ">Lipides<span class="avec-unite"><input class="saisie" id="p-l" inputmode="decimal" value="${val(f.l)}"><span class="unite">g</span></span></label>
       </div>
       <label class="champ">Une portion (facultatif)${portion && f.portion && f.portion.texte ? ` <span class="discret">· sur le paquet : ${echapper(f.portion.texte)}</span>` : ''}
         <span class="avec-unite"><input class="saisie" id="p-portion" inputmode="decimal" value="${val(portion && portion.g)}" placeholder="ex. 40"><span class="unite">g</span></span>
       </label>
       <div class="verif-etiquette masque" id="p-remarques" role="status"></div>
       <div class="erreurs" id="p-erreur" role="alert"></div>
       <button class="bouton" type="button" id="p-enregistrer">${existant ? 'Enregistrer' : 'Enregistrer et choisir la quantité'}</button>`,
      retour);

    const lire = (id) => lireNombre(document.getElementById(id).value);
    const valeurs = () => ({ kcal: lire('p-kcal'), p: lire('p-p'), g: lire('p-g'), l: lire('p-l') });
    // Les remarques se mettent à jour pendant qu'on corrige
    let depuisKj = !!f.depuisKj;
    const controler = () => {
      const r = remarquesValeurs({ ...valeurs(), depuisKj });
      const zone = document.getElementById('p-remarques');
      zone.classList.toggle('masque', !r.length);
      zone.innerHTML = r.length ? `<b>Vérifie avec l’étiquette</b><ul>${r.map((x) => `<li>${echapper(x)}</li>`).join('')}</ul>` : '';
    };
    // Pour une fiche vide (étiquette à recopier), pas de remarque avant d'avoir commencé à taper
    if (Object.values(valeurs()).some((x) => x !== null)) controler();
    ['p-kcal', 'p-p', 'p-g', 'p-l'].forEach((id) => document.getElementById(id).addEventListener('input', () => {
      if (id === 'p-kcal') depuisKj = false; // corrigé à la main
      controler();
    }));

    document.getElementById('p-enregistrer').addEventListener('click', () => {
      const v = valeurs();
      const nom = document.getElementById('p-nom').value.trim();
      const marque = document.getElementById('p-marque').value.trim();
      const g = lire('p-portion');
      const erreur = document.getElementById('p-erreur');
      if (!nom || v.kcal === null || v.kcal < 0 || v.kcal > 900) { erreur.textContent = 'Indique au moins le nom et des calories pour 100 g (entre 0 et 900).'; return; }
      if (['p', 'g', 'l'].some((k) => v[k] !== null && (v[k] < 0 || v[k] > 100))) { erreur.textContent = 'Protéines, glucides et lipides : entre 0 et 100 g pour 100 g.'; return; }
      if (g !== null && !(g > 0 && g <= 2000)) { erreur.textContent = 'La portion doit être entre 1 et 2000 g.'; return; }
      const unite = g ? unitePortion(g, f.portion && f.portion.g === g ? f.portion.texte : (portion && portion.un ? `1 ${portion.un}` : '')) : null;
      const aliment = existant || { id: 'u' + nouvelId() };
      Object.assign(aliment, {
        nom: marque && !sansAccents(nom).includes(sansAccents(marque)) ? `${nom} (${marque})` : nom,
        kcal: v.kcal, p: v.p ?? 0, g: v.g ?? 0, l: v.l ?? 0,
        code: f.code, marque, origine
      });
      if (f.image) aliment.image = f.image;
      if (unite) aliment.unites = [unite]; else delete aliment.unites;
      delete aliment.nomSimple; delete aliment.nomComplet; // le nom a pu changer : la recherche le relira
      if (!existant) etat.aliments.push(aliment);
      sauver();
      etapeQuantite(aliment);
    });
  }

  feuille.onclick = (e) => {
    if (e.target.closest('[data-fermer]')) fermer();
  };

  if (mode === 'enregistrer') etapeEnregistrerPlat();
  else if (mode === 'scanner') etapeScan(etapeListe);
  else if (mode !== 'photo' && mode !== 'lignes') etapeListe();
  feuille.showModal();
  if (mode === 'photo' || mode === 'lignes') etapesPhoto(fichier, { remplirPanneau, feuille, fermer, etapeListe, repasId }, pret); // js/photo.js
  ajusterHauteurPanneau();
}

// Quand le clavier de l'iPhone s'ouvre, la partie visible de l'écran rétrécit.
// On donne cette hauteur au panneau pour que la fin de la liste reste atteignable.
function ajusterHauteurPanneau() {
  const vue = window.visualViewport;
  const racine = document.documentElement.style;
  racine.setProperty('--hauteur-visible', `${vue ? vue.height : window.innerHeight}px`);
  racine.setProperty('--haut-visible', `${vue ? vue.offsetTop : 0}px`);
}
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', ajusterHauteurPanneau);
  window.visualViewport.addEventListener('scroll', ajusterHauteurPanneau);
}
