// ============================================================
// repas.js : le journal des repas, avec « Prévu » et « Mangé »
// ============================================================
// Chaque ligne du journal : { id, alimentId, prevu: grammes, mange: grammes ou null }

let jourRepas = cleDuJour(); // le jour affiché (on peut passer à hier ou demain)

const ICONE_CROIX = '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l10 10M16 6L6 16"/></svg>';

const ecranRepas = {
  html() {
    const cle = jourRepas;
    const jour = journalDuJour(cle);
    const plan = planDuJour();

    const cartes = REPAS.map((r) => {
      const liste = jour[r.id];
      const lignes = liste.map((ligne) => htmlLigneAliment(ligne)).join('');
      return `
        <section class="carte" data-repas="${r.id}">
          <div class="titre-ligne">
            <h2 class="grand">${r.nom}</h2>
            <span id="total-${r.id}"></span>
          </div>
          ${liste.length ? `
            <div>
              <div class="tableau-entete"><span>Aliment</span><span>Prévu</span><span>Mangé</span><span></span></div>
              ${lignes}
            </div>
            <div class="deux-boutons">
              <button class="bouton secondaire" type="button" data-action="comme-prevu">Comme prévu</button>
              <button class="bouton secondaire" type="button" data-action="ajouter">Ajouter</button>
            </div>`
          : `<button class="bouton secondaire" type="button" data-action="ajouter">Ajouter un aliment</button>`}
        </section>`;
    }).join('');

    return `
      <div id="ecran-repas" style="display: contents">
        <header class="entete">
          <div><h1>Repas</h1><div class="discret">${libelleJour(cle)}</div></div>
          <div class="navigation-jour">
            <button class="icone" type="button" data-action="jour-precedent" aria-label="Jour précédent">
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 4L7 11l6.5 7"/></svg>
            </button>
            <button class="icone droite" type="button" data-action="jour-suivant" aria-label="Jour suivant">
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 4L15 11l-6.5 7"/></svg>
            </button>
          </div>
        </header>

        <section class="chiffres" aria-label="Ce qu'il reste pour la journée">
          <div><div class="discret">Restant</div><div class="nombre grand" id="reste-kcal"></div><div class="discret">kcal</div></div>
          <div><div class="discret">Protéines</div><div class="nombre" id="reste-p"></div><div class="discret">sur ${plan.proteines} g</div></div>
          <div><div class="discret">Glucides</div><div class="nombre" id="reste-g"></div><div class="discret">sur ${plan.glucides} g</div></div>
          <div><div class="discret">Lipides</div><div class="nombre" id="reste-l"></div><div class="discret">sur ${plan.lipides} g</div></div>
        </section>

        ${cartes}

        <p class="discret">« Prévu » : la quantité conseillée. « Mangé » : ce que tu as vraiment mangé, en grammes. Seul le mangé compte dans les totaux.</p>
      </div>`;
  },

  brancher() {
    const zone = document.getElementById('ecran-repas');
    mettreAJourChiffres();

    // Quand on tape une quantité : on enregistre et on recalcule, sans redessiner l'écran
    zone.addEventListener('input', (e) => {
      const champ = e.target.dataset.champ;
      if (!champ) return;
      const ligne = trouverLigne(e.target.closest('[data-ligne]').dataset.ligne);
      const valeur = lireNombre(e.target.value);
      ligne[champ] = valeur === null ? null : Math.max(0, Math.round(valeur));
      sauver();
      mettreAJourChiffres();
    });

    zone.addEventListener('click', (e) => {
      const bouton = e.target.closest('[data-action]');
      if (!bouton) return;
      const action = bouton.dataset.action;
      const carte = bouton.closest('[data-repas]');
      const repasId = carte ? carte.dataset.repas : null;

      if (action === 'jour-precedent') jourRepas = ajouterJours(jourRepas, -1);
      if (action === 'jour-suivant') jourRepas = ajouterJours(jourRepas, 1);
      if (action === 'ajouter') return ouvrirFeuilleAjout(repasId);
      if (action === 'retirer') {
        const id = bouton.closest('[data-ligne]').dataset.ligne;
        const jour = jourEnregistre(jourRepas);
        jour[repasId] = jour[repasId].filter((l) => l.id !== id);
        sauver();
      }
      if (action === 'comme-prevu') {
        jourEnregistre(jourRepas)[repasId].forEach((l) => {
          if (l.prevu !== null) l.mange = l.prevu;
        });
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
  const valeur = (v) => (v === null ? '' : v);
  return `
    <div class="aliment" data-ligne="${ligne.id}">
      <div class="nom"><span>${nom}</span><span class="discret" data-info></span></div>
      <input class="saisie prevu" data-champ="prevu" inputmode="numeric" value="${valeur(ligne.prevu)}" aria-label="${nom}, prévu en grammes">
      <input class="saisie mange" data-champ="mange" inputmode="numeric" value="${valeur(ligne.mange)}" placeholder="g" aria-label="${nom}, mangé en grammes">
      <button class="retirer" type="button" data-action="retirer" aria-label="Retirer ${nom}">${ICONE_CROIX}</button>
    </div>`;
}

// Le petit texte sous chaque aliment : kcal et différence avec le prévu
function texteInfo(ligne) {
  const aliment = trouverAliment(ligne.alimentId);
  if (!aliment) return '';
  if (ligne.mange === null) {
    return ligne.prevu ? `${fmt(nutriments(aliment, ligne.prevu).kcal)} kcal prévues` : '';
  }
  let texte = `${fmt(nutriments(aliment, ligne.mange).kcal)} kcal`;
  if (ligne.prevu !== null && ligne.mange !== ligne.prevu) {
    const ecart = ligne.mange - ligne.prevu;
    texte += `, <span class="${ecart > 0 ? 'ecart-plus' : ''}">${ecart > 0 ? '+' : '−'}${fmt(Math.abs(ecart))} g</span>`;
  }
  return texte;
}

// Recalcule tous les nombres de l'écran
function mettreAJourChiffres() {
  const jour = journalDuJour(jourRepas);
  const plan = planDuJour();

  REPAS.forEach((r) => {
    const liste = jour[r.id];
    const total = document.getElementById(`total-${r.id}`);
    if (!liste.length) { total.textContent = ''; return; }
    const m = totalAliments(liste, 'mange').kcal;
    const p = totalAliments(liste, 'prevu').kcal;
    total.innerHTML = `<b style="font-weight: 600">${fmt(m)}</b> / ${fmt(p)} kcal`;
    liste.forEach((ligne) => {
      const info = document.querySelector(`[data-ligne="${ligne.id}"] [data-info]`);
      if (info) info.innerHTML = texteInfo(ligne);
    });
  });

  const mange = totalJour(jourRepas, 'mange');
  const reste = Math.round(plan.cible - mange.kcal);
  document.getElementById('reste-kcal').innerHTML = reste >= 0 ? fmt(reste) : `<span class="ecart-plus">−${fmt(-reste)}</span>`;
  document.getElementById('reste-p').textContent = `${Math.round(mange.p)} g`;
  document.getElementById('reste-g').textContent = `${Math.round(mange.g)} g`;
  document.getElementById('reste-l').textContent = `${Math.round(mange.l)} g`;
}

// ============================================================
// La fenêtre du bas : choisir un aliment, la quantité, ou en créer un
// ============================================================
function ouvrirFeuilleAjout(repasId) {
  const feuille = document.getElementById('feuille');
  const titres = {
    petitdej: 'Ajouter au petit-déjeuner',
    dejeuner: 'Ajouter au déjeuner',
    collation: 'Ajouter à la collation',
    diner: 'Ajouter au dîner'
  };
  const titreAjout = titres[repasId];

  const fermer = () => feuille.close();

  const enteteFeuille = (titre) => `
    <div class="titre-ligne" style="align-items: center">
      <h2 class="grand" id="feuille-titre">${titre}</h2>
      <button class="icone droite" type="button" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
    </div>`;

  // Étape 1 : la liste des aliments, avec recherche
  function etapeListe() {
    feuille.innerHTML = `
      ${enteteFeuille(titreAjout)}
      <label class="champ">Rechercher
        <input class="saisie" type="search" id="recherche" autocomplete="off" placeholder="Riz, poulet, pomme…">
      </label>
      <div class="resultats" id="resultats"></div>
      <button class="bouton secondaire" type="button" id="creer-aliment">Créer un aliment</button>`;

    const montrer = (texte) => {
      const recherche = sansAccents(texte);
      const trouves = tousLesAliments()
        .filter((a) => sansAccents(a.nom).includes(recherche))
        .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
      document.getElementById('resultats').innerHTML = trouves.length
        ? trouves.map((a) => `<button type="button" data-aliment="${a.id}"><span>${echapper(a.nom)}</span><span class="discret">${fmt(a.kcal)} kcal / 100 g</span></button>`).join('')
        : '<p class="discret" style="padding: 12px 0">Aucun aliment trouvé. Tu peux le créer.</p>';
    };
    montrer('');

    document.getElementById('recherche').addEventListener('input', (e) => montrer(e.target.value));
    document.getElementById('resultats').addEventListener('click', (e) => {
      const choix = e.target.closest('[data-aliment]');
      if (choix) etapeQuantite(trouverAliment(choix.dataset.aliment));
    });
    document.getElementById('creer-aliment').addEventListener('click', () => etapeCreer(document.getElementById('recherche').value));
  }

  // Étape 2 : la quantité prévue
  function etapeQuantite(aliment) {
    feuille.innerHTML = `
      ${enteteFeuille(echapper(aliment.nom))}
      <p class="discret">Pour 100 g : ${fmt(aliment.kcal)} kcal, ${fmt(aliment.p, 1)} g de protéines, ${fmt(aliment.g, 1)} g de glucides, ${fmt(aliment.l, 1)} g de lipides.</p>
      <label class="champ">Quantité prévue
        <span class="avec-unite"><input class="saisie" id="quantite" inputmode="numeric" value="100"><span class="unite">g</span></span>
      </label>
      <p class="discret" id="apercu-quantite"></p>
      <div class="deux-boutons">
        <button class="bouton secondaire" type="button" id="retour">Retour</button>
        <button class="bouton" type="button" id="valider" style="height: 44px">Ajouter</button>
      </div>`;

    const champ = document.getElementById('quantite');
    const apercu = () => {
      const g = lireNombre(champ.value) || 0;
      document.getElementById('apercu-quantite').textContent = `${fmt(nutriments(aliment, g).kcal)} kcal`;
    };
    apercu();
    champ.addEventListener('input', apercu);
    champ.select();
    document.getElementById('retour').addEventListener('click', etapeListe);
    document.getElementById('valider').addEventListener('click', () => {
      const g = lireNombre(champ.value);
      if (g === null || g <= 0) { champ.focus(); return; }
      jourEnregistre(jourRepas)[repasId].push({ id: nouvelId(), alimentId: aliment.id, prevu: Math.round(g), mange: null });
      sauver();
      fermer();
      afficher();
    });
  }

  // Étape 3 : créer son propre aliment
  function etapeCreer(nomDeDepart) {
    feuille.innerHTML = `
      ${enteteFeuille('Créer un aliment')}
      <label class="champ">Nom (précise cru ou cuit)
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
      <div class="deux-boutons">
        <button class="bouton secondaire" type="button" id="retour">Retour</button>
        <button class="bouton" type="button" id="enregistrer" style="height: 44px">Enregistrer</button>
      </div>`;

    document.getElementById('retour').addEventListener('click', etapeListe);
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

  // Fermer avec la croix ou en touchant le fond grisé
  feuille.onclick = (e) => {
    if (e.target.closest('[data-fermer]')) return fermer();
    if (e.target === feuille) {
      // Le clic est sur la fenêtre elle-même : on ferme seulement s'il est en dehors du cadre
      const cadre = feuille.getBoundingClientRect();
      const dehors = e.clientY < cadre.top || e.clientY > cadre.bottom || e.clientX < cadre.left || e.clientX > cadre.right;
      if (dehors) fermer();
    }
  };

  etapeListe();
  feuille.showModal();
}

// « Pâtes » et « pates » doivent se trouver pareil
function sansAccents(texte) {
  return texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
