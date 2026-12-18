// ============================================================
// repas.js : le journal des repas, avec « Prévu » et « Mangé »
// ============================================================
// Chaque ligne du journal : { id, alimentId, mange: grammes, prevu: grammes ou null, portion: « 2 œufs » }
// La colonne « Prévu » est cachée pour l'instant : on garde le champ pour plus tard.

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
              <div class="tableau-entete"><span>Aliment</span><span>Mangé</span><span></span></div>
              ${lignes}
              <div class="total-repas" id="macros-${r.id}"></div>
            </div>
            <div class="deux-boutons">
              <button class="bouton secondaire" type="button" data-action="ajouter">Ajouter</button>
              <button class="bouton secondaire" type="button" data-action="enregistrer-plat">Enregistrer le plat</button>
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

        <p class="discret">Les quantités sont en grammes. Tu peux les corriger à tout moment : les totaux se mettent à jour.</p>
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

      if (action === 'jour-precedent') jourRepas = ajouterJours(jourRepas, -1);
      if (action === 'jour-suivant') jourRepas = ajouterJours(jourRepas, 1);
      if (action === 'ajouter') return ouvrirFeuilleAjout(repasId);
      if (action === 'enregistrer-plat') return ouvrirFeuilleAjout(repasId, 'enregistrer');
      if (action === 'retirer') {
        const id = bouton.closest('[data-ligne]').dataset.ligne;
        const jour = jourEnregistre(jourRepas);
        jour[repasId] = jour[repasId].filter((l) => l.id !== id);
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
      <div class="nom"><span>${nom}</span><span class="discret" data-info></span><span class="discret macros-ligne" data-macros></span></div>
      <input class="saisie mange" data-champ="mange" inputmode="numeric" value="${valeur(ligne.mange)}" placeholder="${ligne.prevu ?? 'g'}" aria-label="${nom}, mangé en grammes">
      <button class="retirer" type="button" data-action="retirer" aria-label="Retirer ${nom}">${ICONE_CROIX}</button>
    </div>`;
}

// Le petit texte sous chaque aliment : la portion et les kcal
function texteInfo(ligne) {
  const aliment = trouverAliment(ligne.alimentId);
  if (!aliment) return '';
  // Ancienne ligne prévue mais pas encore mangée (avant que la colonne « Prévu » soit cachée)
  if (ligne.mange === null) return ligne.prevu ? `Prévu ${fmt(ligne.prevu)} g : tape ce que tu as mangé` : '';
  return `${ligne.portion ? `${echapper(ligne.portion)} · ` : ''}${fmt(Math.round(nutriments(aliment, ligne.mange).kcal))} kcal${aliment.estimation ? ' · <span class="etiquette">estimation</span>' : ''}`;
}

// Le haut de la recherche, avant de taper : plats enregistrés, favoris, récents, restaurant
function htmlRaccourcis() {
  const liste = (aliments) => `<div class="resultats">${aliments.map((a) => boutonAliment(a)).join('')}</div>`;
  const existe = (id) => trouverAliment(id);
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
  if (!html) html = '<p class="discret" style="padding: 12px 0">Tape au moins deux lettres pour chercher parmi les 3 400 aliments de la table Ciqual. Tes aliments récents et favoris apparaîtront ici.</p>';

  html += `<details class="restaurant"><summary class="rubrique">Plats de restaurant</summary>${liste(ALIMENTS_RESTAURANT)}</details>`;
  return html;
}

// Un aliment dans une liste de résultats
function boutonAliment(a) {
  return `<button type="button" data-aliment="${a.id}"><span>${echapper(a.nom)}${a.estimation ? ' <span class="etiquette">estimation</span>' : ''}</span><span class="discret">${fmt(a.kcal)} kcal / 100 g</span></button>`;
}

// « P 12,8 · G 0,1 · L 9,8 g » : protéines, glucides, lipides
function texteMacros(n) {
  const v = (x) => fmt(x, x < 10 ? 1 : 0);
  return `P ${v(n.p)} · G ${v(n.g)} · L ${v(n.l)} g`;
}

// Recalcule tous les nombres de l'écran
function mettreAJourChiffres() {
  const jour = journalDuJour(jourRepas);
  const plan = planDuJour();

  REPAS.forEach((r) => {
    const liste = jour[r.id];
    const total = document.getElementById(`total-${r.id}`);
    if (!liste.length) { total.textContent = ''; return; }
    total.textContent = `${fmt(Math.round(totalAliments(liste, 'mange').kcal))} kcal`;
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
    document.getElementById(`macros-${r.id}`).innerHTML =
      `<span>Total du repas</span><span><b>${fmt(Math.round(t.kcal))} kcal</b> · ${texteMacros(t)}</span>`;
  });

  const mange = totalJour(jourRepas, 'mange');
  const reste = Math.round(plan.cible - mange.kcal);
  document.getElementById('reste-kcal').innerHTML = reste >= 0 ? fmt(reste) : `<span class="ecart-plus">−${fmt(-reste)}</span>`;
  document.getElementById('reste-p').textContent = `${Math.round(mange.p)} g`;
  document.getElementById('reste-g').textContent = `${Math.round(mange.g)} g`;
  document.getElementById('reste-l').textContent = `${Math.round(mange.l)} g`;
}

// ============================================================
// Le panneau plein écran : choisir un aliment, la quantité, ou en créer un
// ============================================================
function ouvrirFeuilleAjout(repasId, mode) {
  const feuille = document.getElementById('feuille');
  const titres = {
    petitdej: 'Ajouter au petit-déjeuner',
    dejeuner: 'Ajouter au déjeuner',
    collation: 'Ajouter à la collation',
    diner: 'Ajouter au dîner'
  };
  const titreAjout = titres[repasId];

  const fermer = () => feuille.close();

  // Le panneau a deux parties : le haut (titre, recherche) reste fixe,
  // le corps défile. Ainsi la recherche reste visible même avec le clavier ouvert.
  function remplirPanneau(titre, haut, corps, retour) {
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
  // Sans recherche, on montre les raccourcis : plats enregistrés, favoris, récents, restaurant.
  function etapeListe() {
    remplirPanneau(titreAjout,
      `<input class="saisie" type="search" id="recherche" autocomplete="off" enterkeyhint="search" placeholder="Rechercher : riz, poulet, pizza…" aria-label="Rechercher un aliment">`,
      `<div id="resultats"></div>
       <button class="bouton secondaire" type="button" id="creer-aliment">Créer un aliment</button>`);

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
    zone.addEventListener('click', (e) => {
      const supprimer = e.target.closest('[data-supprimer-plat]');
      if (supprimer) {
        const plat = etat.plats.find((p) => p.id === supprimer.dataset.supprimerPlat);
        if (plat && confirm(`Supprimer le plat « ${plat.nom} » ?`)) {
          etat.plats = etat.plats.filter((p) => p !== plat);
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

  // Étape 2 : la quantité, en grammes ou en unités (1 œuf, 1 tranche…)
  function etapeQuantite(aliment) {
    const unites = portionsPour(aliment);
    const choixUnites = [`<label><input type="radio" name="unite" value="-1" checked>Grammes</label>`]
      .concat(unites.map((u, i) => `<label><input type="radio" name="unite" value="${i}">${echapper(u.un)} · ${fmt(u.g)} g</label>`))
      .join('');

    remplirPanneau(echapper(aliment.nom), '',
      `<p class="discret">Pour 100 g : ${fmt(aliment.kcal)} kcal, ${fmt(aliment.p, 1)} g de protéines, ${fmt(aliment.g, 1)} g de glucides, ${fmt(aliment.l, 1)} g de lipides.</p>
       <button class="bouton-favori" type="button" id="favori" aria-pressed="false"></button>
       <div class="champ"><span>Unité</span><div class="pastilles" id="unites">${choixUnites}</div></div>
       <label class="champ">Quantité
         <span class="avec-unite"><input class="saisie" id="quantite" inputmode="decimal" value="100"><span class="unite" id="unite-quantite">g</span></span>
       </label>
       <p class="discret" id="apercu-quantite"></p>
       <p class="discret">${aliment.estimation
         ? 'Estimation : les valeurs pour 100 g viennent de la table Ciqual, mais le poids d’un plat de restaurant varie beaucoup.'
         : 'Poids moyens par unité, pour la partie mangée. Pèse si tu veux être précis.'}</p>
       <button class="bouton" type="button" id="valider">Ajouter</button>`,
      etapeListe);

    const champ = document.getElementById('quantite');
    const radios = document.querySelectorAll('input[name="unite"]');
    const dernier = etat.recents.find((r) => r.alimentId === aliment.id);
    if (dernier && radios[dernier.unite + 1]) {
      // Déjà mangé : on reprend la dernière quantité
      radios[dernier.unite + 1].checked = true;
      champ.value = String(dernier.nombre).replace('.', ',');
    } else if (aliment.estimation) {
      // Plat de restaurant : on part de la portion moyenne
      radios[2].checked = true;
      champ.value = '1';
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
    const uniteChoisie = () => {
      const i = Number(document.querySelector('input[name="unite"]:checked').value);
      return i < 0 ? null : unites[i];
    };
    // Le poids en grammes, quelle que soit l'unité choisie
    const grammes = () => {
      const n = lireNombre(champ.value) || 0;
      const u = uniteChoisie();
      return u ? n * u.g : n;
    };
    const apercu = () => {
      const u = uniteChoisie();
      const n = lireNombre(champ.value) || 0;
      document.getElementById('unite-quantite').textContent = u ? (n > 1 ? u.plusieurs : u.un) : 'g';
      const g = Math.round(grammes());
      document.getElementById('apercu-quantite').textContent =
        `${u ? `${fmt(g)} g, soit ` : ''}${fmt(nutriments(aliment, g).kcal)} kcal`;
    };
    apercu();
    champ.addEventListener('input', apercu);
    document.getElementById('unites').addEventListener('change', () => {
      champ.value = uniteChoisie() ? '1' : '100';
      apercu();
    });
    document.getElementById('valider').addEventListener('click', () => {
      const g = Math.round(grammes());
      if (!(g > 0)) { champ.focus(); return; }
      const u = uniteChoisie();
      const ligne = { id: nouvelId(), alimentId: aliment.id, mange: g, prevu: null };
      if (u) ligne.portion = texteUnite(lireNombre(champ.value), u); // ex. « 2 œufs », pour l'affichage
      jourEnregistre(jourRepas)[repasId].push(ligne);
      // On le retient dans les récents (les 12 derniers, sans doublon)
      const unite = Number(document.querySelector('input[name="unite"]:checked').value);
      etat.recents = [{ alimentId: aliment.id, unite, nombre: lireNombre(champ.value) }]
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

  feuille.onclick = (e) => {
    if (e.target.closest('[data-fermer]')) fermer();
  };

  if (mode === 'enregistrer') etapeEnregistrerPlat(); else etapeListe();
  feuille.showModal();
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
