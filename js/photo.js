// ============================================================
// photo.js : ajouter un repas à partir d'une photo
// ============================================================
// 1. On choisit ou on prend une photo ; l'appli la réduit (environ 1 000 px de large).
// 2. L'Edge Function « photo-repas » la montre à Claude, qui répond seulement :
//    le nom des aliments, les grammes estimés, cru ou cuit.
// 3. L'appli associe chaque nom à l'aliment le plus proche (tes aliments, puis la table Ciqual).
//    Les calories et les macros viennent TOUJOURS de là, jamais de l'IA.
// 4. Tu vérifies, tu corriges, tu valides.
// La photo n'est gardée nulle part : ni dans l'appli, ni sur Supabase.

const PHOTO_LARGEUR = 1000;
const PHOTO_HAUTEUR = 1400;

function photoPossible() { return !!client && !!synchro.compte && !connexionPerdue; }

// Ouvre le choix de l'iPhone : « Photothèque », « Prendre une photo »…
function choisirPhoto(suite) {
  if (!photoPossible()) {
    informer('Connecte-toi d’abord', 'L’analyse des photos demande un compte. Tu peux te connecter dans le Profil, ou ajouter le repas à la main.');
    return;
  }
  document.querySelectorAll('.choix-photo').forEach((x) => x.remove());
  const champ = document.createElement('input');
  champ.type = 'file';
  champ.accept = 'image/*';
  champ.className = 'choix-photo';
  champ.hidden = true;
  document.body.append(champ); // Safari veut que le champ soit dans la page
  champ.addEventListener('change', () => {
    const fichier = champ.files[0];
    champ.remove();
    if (fichier) suite(fichier);
  });
  champ.click();
}

// Réduit et compresse la photo. Redessinée, elle perd aussi le lieu et la date de prise de vue.
async function reduirePhoto(fichier) {
  const adresse = URL.createObjectURL(fichier);
  try {
    const image = new Image();
    image.src = adresse;
    await image.decode();
    const echelle = Math.min(1, PHOTO_LARGEUR / image.naturalWidth, PHOTO_HAUTEUR / image.naturalHeight);
    const toile = document.createElement('canvas');
    toile.width = Math.max(1, Math.round(image.naturalWidth * echelle));
    toile.height = Math.max(1, Math.round(image.naturalHeight * echelle));
    const dessin = toile.getContext('2d');
    dessin.fillStyle = '#fff';
    dessin.fillRect(0, 0, toile.width, toile.height);
    dessin.drawImage(image, 0, 0, toile.width, toile.height);
    const photo = toile.toDataURL('image/jpeg', 0.75).split(',')[1] || '';
    toile.width = toile.height = 0; // libère la mémoire tout de suite
    if (!photo.startsWith('/9j/')) throw new Error('photo_illisible');
    return photo;
  } catch (e) {
    throw new Error('photo_illisible');
  } finally {
    URL.revokeObjectURL(adresse);
  }
}

// Envoie la photo à la fonction ; en cas d'erreur, le message est le code (« limite », « indisponible »…)
async function analyserPhoto(photo) {
  const { data, error } = await client.functions.invoke('photo-repas', { body: { photo } });
  if (error) {
    let detail = null;
    try { detail = await error.context.json(); } catch (e) { /* pas de détail */ }
    const err = new Error((detail && detail.erreur) || 'indisponible');
    err.raison = detail && detail.raison;
    throw err;
  }
  return data;
}

// Ce qu'on affiche pour chaque problème : [titre, texte, second bouton ou rien si réessayer ne sert à rien]
function messagePhoto(code, raison) {
  const AUTRE = 'Prendre une autre photo';
  const aLaMain = 'Tu peux ajouter le repas à la main.';
  if (code === 'pas_nourriture') return ['Pas de nourriture sur cette photo', 'Je ne vois pas d’aliment. Reprends la photo de plus près et bien éclairée, ou ajoute le repas à la main.', AUTRE];
  if (code === 'photo_illisible' || code === 'photo_trop_lourde') return ['Photo illisible', `Cette image ne peut pas être lue. Essaie avec une autre. ${aLaMain}`, AUTRE];
  if (code === 'limite') return ['Limite du jour atteinte', `${raison === 'globale' ? 'Le plafond de photos du jour est atteint pour toute l’appli, pour protéger le crédit' : 'Tu as déjà analysé 15 photos aujourd’hui'}. La limite repart à minuit, heure de Paris. ${aLaMain}`, ''];
  if (code === 'non_connecte') return ['Reconnecte-toi', `Ta connexion a expiré. Reconnecte-toi dans le Profil. ${aLaMain}`, ''];
  const causes = {
    credit: 'Le crédit Anthropic est épuisé. ',
    cle_absente: 'La clé Anthropic n’est pas encore dans Supabase. ',
    cle_refusee: 'La clé Anthropic est refusée. ',
    base_pas_prete: 'Le compteur de photos n’est pas encore installé dans Supabase. '
  };
  return ['Analyse indisponible pour le moment', `${causes[raison] || ''}${aLaMain}`, causes[raison] ? '' : 'Réessayer'];
}

// ----- Associer un nom à l'aliment le plus proche -----
const MOTS_VIDES = new Set(['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'a', 'au', 'aux', 'en', 'et', 'ou', 'avec', 'sans', 'un', 'une', 'type', 'nature', 'preemballe', 'preemballee', 'faite', 'maison']);
const ETAT_CUIT = /^(cuit|cuite|roti|rotie|grille|grillee|poele|poelee|bouilli|bouillie|braise|braisee|vapeur|four)$/;
const ETAT_CRU = /^(cru|crue)$/;
// Le nom que l'IA peut donner → celui de la liste
const SYNONYMES = [
  [/\b(spaghettis?|tagliatelles?|pennes?|macaronis?|coquillettes?|fusillis?)\b/g, 'pates'],
  [/\b(laitue|salade melangee|mesclun|roquette)\b/g, 'salade verte'],
  [/^salade$/, 'salade verte'],
  [/\b(steak hache|viande hachee)\b/g, 'boeuf hache'],
  [/^(boeuf,? )?steak( de boeuf)?$/, 'boeuf bifteck'],
  [/^omelette$/, 'omelette nature garnitures diverses'],
  [/^crepes?$/, 'crepe nature rayon ambiante'],
  [/^frites?$/, 'frites friteuse'],
  [/^beurre$/, 'beurre doux'],
  [/^fromage$/, 'emmental'],
  [/^lasagnes?$/, 'lasagnes viande bolognaise'],
  [/^lait$/, 'lait demi ecreme'],
  [/^the$/, 'the sans sucre'],
  [/^pain$|\bbaguette\b/, 'pain blanc baguette'],
  [/\bskyr\b/, 'specialite laitiere skyr'],
  [/^soupe( de legumes)?$/, 'soupe legumes varies rechauffer']
];
// Des mots qui vont ensemble : « pomme » n'est pas « pomme de terre »
const ENSEMBLE = [[/pommes? de terre/g, 'pommedeterre'], [/fromages? blancs?/g, 'fromageblanc'], [/noix de /g, 'noixde'], [/patates? douces?/g, 'patatedouce'], [/petits? pois/g, 'petitpois']];

// « Brocolis cuits » → ['brocoli'], et l'état à part. Au singulier, pour comparer.
// annexes : les mots entre parenthèses, qui comptent s'ils correspondent mais ne gênent pas.
function motsAliment(texte) {
  let t = sansAccents(texte);
  ENSEMBLE.forEach(([avant, apres]) => { t = t.replace(avant, apres); });
  const decouper = (x) => x.split(/[^a-z0-9%]+/).filter(Boolean).map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m));
  const tous = decouper(t.replace(/\([^)]*\)/g, ' '));
  const estEtat = (m) => ETAT_CUIT.test(m) || ETAT_CRU.test(m);
  return {
    mots: tous.filter((m) => !MOTS_VIDES.has(m) && !estEtat(m)),
    annexes: decouper((t.match(/\([^)]*\)/g) || []).join(' ')).filter((m) => !MOTS_VIDES.has(m) && !estEtat(m)),
    cuit: tous.some((m) => ETAT_CUIT.test(m)),
    cru: tous.some((m) => ETAT_CRU.test(m)),
    moyen: t.includes('(aliment moyen')
  };
}

const MOTS_CONNUS = new Map(); // les mots de chaque aliment Ciqual, calculés une seule fois
function motsDe(a) {
  if (!a.source) return motsAliment(a.nom); // aliment perso : son nom peut changer
  if (!MOTS_CONNUS.has(a)) MOTS_CONNUS.set(a, motsAliment(a.nom));
  return MOTS_CONNUS.get(a);
}

// cuisson : « cru » ou « cuit ». Répond l'aliment, ou null si rien ne ressemble assez.
function associerAliment(nom, cuisson) {
  let texte = sansAccents(nom);
  SYNONYMES.forEach(([avant, apres]) => { texte = texte.replace(avant, apres); });
  const cherche = motsAliment(texte);
  if (!cherche.mots.length) return null;
  const total = cherche.mots.length + 1; // le premier mot (l'aliment lui-même) compte double
  let meilleur = null;
  const essayer = (a, bonus) => {
    const c = motsDe(a);
    if (!c.mots.length) return;
    let trouves = 0;
    cherche.mots.forEach((m, i) => { if (c.mots.includes(m) || c.annexes.includes(m)) trouves += i ? 1 : 2; });
    if (!trouves) return;
    let score = trouves / total + bonus;
    if (c.moyen) score += 0.08;
    // L'aliment principal doit être le même : « riz » n'est pas « galette de riz »
    if (cherche.mots.includes(c.mots[0])) score += 0.3; else score -= 0.25;
    score -= 0.05 * Math.min(6, c.mots.filter((m) => !cherche.mots.includes(m)).length);
    if ((cuisson === 'cuit' && c.cru && !c.cuit) || (cuisson === 'cru' && c.cuit && !c.cru)) score -= 0.3;
    if ((cuisson === 'cuit' && c.cuit) || (cuisson === 'cru' && c.cru)) score += 0.1;
    if (!meilleur || score > meilleur.score) meilleur = { a, score };
  };
  mesAliments().forEach((a) => essayer(a, 0.15));
  ALIMENTS_LISTE.forEach((a) => essayer(a, 0.15));
  CIQUAL.forEach((ligne) => essayer(INDEX_ALIMENTS.get(ligne[0]), 0));
  return meilleur && meilleur.score >= 0.6 ? meilleur.a : null;
}

// La recherche de l'écran de vérification : la liste courte, puis toute la table Ciqual
function chercherPartout(texte) {
  const courte = chercherAliments(texte);
  const mots = sansAccents(texte).split(/[^a-z0-9%]+/).filter(Boolean);
  const vus = new Set(courte.map((a) => a.id));
  const reste = CIQUAL.filter(([id]) => !vus.has(id)).map(([id]) => INDEX_ALIMENTS.get(id))
    .filter((a) => {
      const n = ' ' + sansAccents(a.nomCiqual || a.nom).replace(/[^a-z0-9%]+/g, ' ');
      return mots.every((m) => n.includes(' ' + m));
    })
    .sort((x, y) => x.nom.length - y.nom.length).slice(0, 30);
  return { courte, reste };
}

// Ajoute des lignes { alimentId, g } à un repas (photo vérifiée, ou proposition du coach acceptée)
function ajouterLignesRepas(jour, repasId, lignes) {
  lignes.forEach((l) => {
    jourEnregistre(jour)[repasId].push({ id: nouvelId(), alimentId: l.alimentId, mange: l.g, prevu: null });
  });
  // Dans les récents, comme un ajout à la main
  const nouveaux = lignes.map((l) => ({ alimentId: l.alimentId, unite: 'g', nombre: enMesure(l.g, (trouverAliment(l.alimentId) || {}).boisson) }))
    .filter((r, i, tous) => tous.findIndex((x) => x.alimentId === r.alimentId) === i);
  etat.recents = nouveaux.concat(etat.recents.filter((r) => !nouveaux.some((n) => n.alimentId === r.alimentId))).slice(0, 12);
}

// ============================================================
// Les étapes dans le panneau (appelées par js/repas.js)
// ============================================================
// outils : { remplirPanneau, feuille, fermer, etapeListe, repasId }
// pret : des lignes déjà proposées par le coach ; on commence directement par la vérification
function etapesPhoto(fichier, outils, pret = null) {
  const { remplirPanneau, feuille, fermer, etapeListe } = outils;
  let { repasId } = outils;
  const jour = pret ? pret.jour : jourRepas; // le jour choisi au départ
  let lignes = []; // { cle, vu: nom donné par l'IA, alimentId ou null, g }

  // Étape 1 : l'analyse
  async function analyser() {
    remplirPanneau('Analyse de la photo', '',
      `<div class="photo-attente" role="status">
         <div class="barre"><div class="accent"></div></div>
         <p class="texte">Je cherche les aliments sur ta photo…</p>
         <p class="discret">Quelques secondes. La photo sert seulement à l’analyse, l’appli ne la garde pas.</p>
       </div>`);
    const attente = feuille.querySelector('.photo-attente');
    const toujoursLa = () => feuille.open && feuille.contains(attente); // panneau fermé entre-temps
    try {
      const reponse = await analyserPhoto(await reduirePhoto(fichier));
      if (!toujoursLa()) return;
      if (!reponse || !reponse.nourriture) return erreur('pas_nourriture');
      lignes = reponse.aliments.map((x) => {
        const a = associerAliment(x.nom, x.etat);
        return { cle: nouvelId(), vu: x.nom, alimentId: a ? a.id : null, g: x.grammes };
      });
      verifier();
    } catch (e) {
      if (toujoursLa()) erreur(e.message, e.raison);
    }
  }

  function erreur(code, raison) {
    const [titre, texte, second] = messagePhoto(code, raison);
    remplirPanneau(titre, '',
      `<p class="texte">${echapper(texte)}</p>
       <button class="bouton" type="button" id="photo-main">Ajouter à la main</button>
       ${second ? `<button class="bouton secondaire" type="button" id="photo-encore">${second}</button>` : ''}`);
    document.getElementById('photo-main').addEventListener('click', etapeListe);
    if (second) document.getElementById('photo-encore').addEventListener('click', () => {
      if (second === 'Réessayer') analyser(); else choisirPhoto((f) => { fichier = f; analyser(); });
    });
  }

  // Étape 2 : la vérification. Rien n'est enregistré avant « Ajouter au repas ».
  function verifier() {
    fichier = null; // la photo ne sert plus
    remplirPanneau('Vérifie ton repas', '',
      `${pret ? `<fieldset class="champ"><legend>Repas</legend><div class="pastilles" id="choix-repas">${REPAS.map((r) => `<label><input type="radio" name="repas-coach" value="${r.id}" ${r.id === repasId ? 'checked' : ''}>${r.nom}</label>`).join('')}</div></fieldset>` : ''}
       <p class="discret">Les quantités sont des estimations${pret ? '' : ' faites sur la photo'}. Corrige-les si besoin : les calories viennent de la table Ciqual ou de tes aliments.</p>
       <div id="photo-lignes">${lignes.map((l) => {
        const a = l.alimentId && trouverAliment(l.alimentId);
        const nom = a ? a.nom : 'Choisis un aliment';
        const ml = a && a.boisson; // une boisson se compte en ml
        return `
          <div class="photo-ligne" data-cle="${l.cle}">
            <button type="button" class="photo-choix${a ? '' : ' manque'}" data-changer aria-label="${echapper(nom)}, changer d’aliment">
              <span class="photo-nom">${echapper(nom)}</span>
              <span class="discret">${l.vu ? `${pret ? 'Dit' : 'Vu'} : ${echapper(l.vu)} · ` : ''}<u>Changer</u></span>
              <span class="discret" data-kcal></span>
            </button>
            <span class="avec-unite"><input class="saisie" inputmode="decimal" value="${l.g === null ? '' : String(ml ? enMesure(l.g, ml) : l.g).replace('.', ',')}" placeholder="0" aria-label="${echapper(nom)}, quantité en ${ml ? 'millilitres' : 'grammes'}"><span class="unite" aria-hidden="true">${ml ? 'ml' : 'g'}</span></span>
            <button class="retirer" type="button" data-enlever aria-label="Retirer ${echapper(nom)}">${ICONE_CROIX}</button>
          </div>`;
      }).join('') || '<p class="texte">Aucun aliment pour l’instant.</p>'}</div>
       <button class="bouton secondaire" type="button" id="photo-ajouter">Ajouter un aliment</button>
       <div class="total-repas" id="photo-total"></div>
       <div class="erreurs" id="photo-erreur" role="alert"></div>
       <button class="bouton" type="button" id="photo-valider">Ajouter au repas</button>`);

    if (pret) document.getElementById('choix-repas').addEventListener('change', (e) => { repasId = e.target.value; });
    const zone = document.getElementById('photo-lignes');
    const ligneDe = (el) => lignes.find((l) => l.cle === el.closest('[data-cle]').dataset.cle);
    const chiffres = () => {
      zone.querySelectorAll('[data-cle]').forEach((el) => {
        const l = ligneDe(el);
        const a = l.alimentId && trouverAliment(l.alimentId);
        const n = a && l.g > 0 ? nutriments(a, l.g) : null;
        el.querySelector('[data-kcal]').textContent = n ? `${fmt(Math.round(n.kcal))} kcal · ${texteMacros(n)}` : '';
      });
      const t = totalAliments(lignes.filter((l) => l.alimentId && l.g > 0).map((l) => ({ alimentId: l.alimentId, mange: l.g })), 'mange');
      document.getElementById('photo-total').innerHTML = `<span>${fmt(Math.round(t.kcal))} kcal</span><span>${texteMacros(t)}</span>`;
    };
    chiffres();
    zone.addEventListener('input', (e) => {
      const n = lireNombre(e.target.value);
      const l = ligneDe(e.target);
      const a = l.alimentId && trouverAliment(l.alimentId);
      l.g = n === null ? null : Math.max(0, Math.round((a && a.boisson ? enGrammes(n, a.boisson) : n) * 10) / 10);
      document.getElementById('photo-erreur').textContent = '';
      chiffres();
    });
    zone.addEventListener('click', (e) => {
      if (e.target.closest('[data-enlever]')) {
        const l = ligneDe(e.target);
        lignes = lignes.filter((x) => x !== l);
        verifier();
      } else if (e.target.closest('[data-changer]')) {
        const l = ligneDe(e.target);
        choisirAliment(l.vu || '', (a) => { l.alimentId = a.id; });
      }
    });
    document.getElementById('photo-ajouter').addEventListener('click', () =>
      choisirAliment('', (a) => { lignes.push({ cle: nouvelId(), vu: '', alimentId: a.id, g: 100 }); }));

    document.getElementById('photo-valider').addEventListener('click', () => {
      const dire = (t) => { document.getElementById('photo-erreur').textContent = t; };
      if (!lignes.length) return dire('Ajoute au moins un aliment.');
      if (lignes.some((l) => !l.alimentId)) return dire('Choisis un aliment pour chaque ligne, ou retire la ligne.');
      if (lignes.some((l) => !(l.g > 0))) return dire('Indique une quantité pour chaque aliment.');
      ajouterLignesRepas(jour, repasId, lignes);
      sauver();
      fermer();
      afficher();
      if (pret) pret.apres(repasId, lignes.map(({ vu, alimentId, g }) => ({ vu, alimentId, g })));
    });
  }

  // Choisir ou changer un aliment, puis retour à la vérification
  function choisirAliment(depart, suite) {
    remplirPanneau('Choisir un aliment',
      `<input class="saisie" type="search" id="photo-recherche" autocomplete="off" enterkeyhint="search" value="${echapper(depart)}" placeholder="Rechercher : riz, poulet, œuf…" aria-label="Rechercher un aliment">`,
      '<div id="photo-resultats"></div>', verifier);
    const zone = document.getElementById('photo-resultats');
    const bloc = (liste) => `<div class="resultats">${liste.map((a) => boutonAliment(a)).join('')}</div>`;
    const montrer = (texte) => {
      if (sansAccents(texte).length < 2) {
        const recents = etat.favoris.concat(etat.recents.map((r) => r.alimentId))
          .filter((id, i, tous) => tous.indexOf(id) === i).map(trouverAliment).filter((a) => a && a.source !== 'restaurant');
        zone.innerHTML = recents.length ? `<div class="rubrique">Favoris et récents</div>${bloc(recents)}`
          : '<p class="discret" style="padding: 12px 0">Tape au moins deux lettres pour chercher.</p>';
        return;
      }
      const { courte, reste } = chercherPartout(texte);
      zone.innerHTML = (courte.length ? bloc(courte) : '')
        + (reste.length ? `<div class="rubrique">Toute la table Ciqual</div>${bloc(reste)}` : '')
        || '<p class="discret" style="padding: 12px 0">Aucun aliment trouvé. Essaie un mot plus simple.</p>';
    };
    montrer(depart);
    document.getElementById('photo-recherche').addEventListener('input', (e) => montrer(e.target.value));
    zone.addEventListener('click', (e) => {
      const choix = e.target.closest('[data-aliment]');
      if (choix) { suite(trouverAliment(choix.dataset.aliment)); verifier(); }
    });
  }

  if (pret) {
    lignes = pret.lignes.map((l) => ({ ...l, cle: nouvelId() }));
    verifier();
  } else analyser();
}
