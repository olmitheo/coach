// ============================================================
// app.js : le chef d'orchestre. Il choisit l'écran à afficher.
// ============================================================
// L'adresse se termine par #repas, #suivi... : c'est ce qui dit quel écran montrer.

// L'écran Sport est dans ecran-sport.js

// ----- La version de l'appli -----
// À chaque nouvelle version : ce numéro, celui de version.json et les « ?v= » de index.html changent ensemble.
const VERSION_APPLI = 39;
const VERIFIER_VERSION_MIN = 5; // on regarde au plus toutes les 5 minutes s'il y a une nouvelle version
let derniereVerification = 0;

async function verifierVersion() {
  if (Date.now() - derniereVerification < VERIFIER_VERSION_MIN * 60000) return;
  derniereVerification = Date.now();
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const { version } = await r.json();
    if (Number(version) > VERSION_APPLI) document.getElementById('bandeau-maj').hidden = false;
  } catch (e) { /* hors ligne : on réessaiera */ }
}
// « Mettre à jour » : on force le téléchargement de la nouvelle page, puis on recharge l'appli
document.getElementById('mettre-a-jour').addEventListener('click', async (ev) => {
  ev.target.disabled = true;
  ev.target.textContent = 'Mise à jour…';
  try { await fetch(`index.html?t=${Date.now()}`, { cache: 'reload' }); await fetch('index.html', { cache: 'reload' }); } catch (e) { /* on recharge quand même */ }
  location.reload();
});

const ECRANS = {
  aujourdhui: ecranAujourdhui,
  repas: ecranRepas,
  sport: ecranSport,
  suivi: ecranSuivi,
  profil: ecranProfil,
  bilan: ecranBilan,
  'sport-reglages': ecranReglagesSport,
  connexion: ecranConnexion,
  recuperation: ecranRecuperation,
  recharge: ecranRecharge
};

// Petit bouton « Mon profil » en haut à droite des écrans
function boutonProfil() {
  return `<a href="#profil" class="icone droite" aria-label="Mon profil">
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="7.5" r="3.5"/><path d="M4 19c.7-3.8 3.5-5.5 7-5.5s6.3 1.7 7 5.5"/></svg>
  </a>`;
}

// ----- Les thèmes (Blanc par défaut) -----
// fond : la couleur de la barre du haut de l'iPhone
const THEMES = {
  blanc:  { nom: 'Blanc', fond: '#FFFFFF' },
  nuit:   { nom: 'Nuit', fond: '#0E1113' },
  ciel:   { nom: 'Bleu clair', fond: '#EDF3F8' },
  sapin:  { nom: 'Vert sapin', fond: '#0F1F18' },
  menthe: { nom: 'Menthe', fond: '#EFF6F1' }
};

function appliquerTheme() {
  if (!THEMES[etat.theme]) etat.theme = 'blanc'; // l'ancien réglage « Auto » devient Blanc
  document.documentElement.dataset.theme = etat.theme;
  document.querySelector('meta[name="theme-color"]').content = THEMES[etat.theme].fond;
}

// ----- Affichage de l'écran demandé -----
let ecranAffiche = null;
function afficher() {
  const hauteur = window.scrollY; // on redessine le même écran : il ne doit pas bouger
  let nom = location.hash.slice(1) || 'aujourdhui';
  if (!ECRANS[nom] || ['connexion', 'recuperation', 'recharge'].includes(nom)) nom = 'aujourdhui';
  if (besoinConnexion()) nom = 'connexion';            // écran de connexion (sauvegarde en ligne)
  else if (choixRecuperation) nom = 'recuperation';    // première connexion : que faire des données ?
  else if (synchro.aRecharger) nom = 'recharge';       // copie du téléphone perdue : on la reprend dans le compte
  else if (!etat.profil) nom = 'profil';               // sans profil, on commence par le remplir

  const ecran = ECRANS[nom];
  document.getElementById('contenu').innerHTML = ecran.html();
  if (ecran.brancher) ecran.brancher();

  // Allume le bon onglet en bas
  document.querySelectorAll('#onglets a').forEach((lien) => {
    if (lien.dataset.onglet === nom) lien.setAttribute('aria-current', 'page');
    else lien.removeAttribute('aria-current');
  });
  // Pas de barre du bas tant que le profil n'est pas rempli
  document.body.classList.toggle('sans-onglets', !etat.profil || nom === 'connexion' || nom === 'recuperation');
  if (ecranAffiche === nom && window.scrollY !== hauteur) window.scrollTo(0, hauteur);
  ecranAffiche = nom;
}

window.addEventListener('hashchange', () => {
  profilVientDEtreCree = false;
  if (etat.profil) installation = null; // on quitte « Modifier mes réponses » en changeant d'écran
  afficher();
  window.scrollTo(0, 0);
});

// Un lien reçu par email qui a expiré revient avec une erreur dans l'adresse
if (location.hash.includes('error_description')) {
  messageConnexion = 'Ce lien a expiré ou a déjà servi. Redemande-en un.';
  history.replaceState(null, '', location.pathname);
}

// Les données de la première version restent valables : on les met au nouveau format
if (etat.profil) {
  etat.profil = migrerProfil(etat.profil);
  appliquerTheme();
  majFlamme(); // +1 si c'est la première ouverture du jour
  sauver();
} else {
  appliquerTheme();
}
afficher();
// L'appli peut rester ouverte en arrière-plan : au retour, on compte la flamme du nouveau jour
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !majFlamme()) return;
  sauver();
  const enSaisie = document.getElementById('feuille').open || document.activeElement?.matches('input, select, textarea');
  if (!enSaisie) afficher();
});

verifierVersion(); // une nouvelle version est-elle en ligne ? (aussi au retour dans l'appli)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  verifierVersion();
  programmerNotifications(); // un nouveau jour, un autre fuseau : les rappels suivent
  majLiens(); // un nouveau dimanche : les liens se recalculent
  majMotMatin(); // la phrase du coach, une fois par jour
});
enregistrerServiceWorker(); // pour recevoir les notifications
const synchroLancee = demarrerSynchro();
synchroLancee.then(demarrerWhoop).catch(() => {})
  .then(() => majLiens()).then(() => majMotMatin()); // « Ce qu'on remarque » : le dimanche
synchroLancee.then(() => demarrerNotifications()); // sauvegarde en ligne : vérifie la connexion, envoie ce qui attend, récupère le compte
