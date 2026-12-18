// ============================================================
// app.js : le chef d'orchestre. Il choisit l'écran à afficher.
// ============================================================
// L'adresse se termine par #repas, #suivi... : c'est ce qui dit quel écran montrer.

const ecranSport = {
  html() {
    return `
      <header class="entete"><h1>Sport</h1>${boutonProfil()}</header>
      <section class="carte">
        <h2 class="grand">Bientôt</h2>
        <p class="texte">La séance du jour arrive dans une prochaine étape. Pour l'instant, la V1 se concentre sur l'alimentation et le poids.</p>
      </section>`;
  }
};

const ECRANS = {
  aujourdhui: ecranAujourdhui,
  repas: ecranRepas,
  sport: ecranSport,
  suivi: ecranSuivi,
  profil: ecranProfil
};

// Petit bouton « Mon profil » en haut à droite des écrans
function boutonProfil() {
  return `<a href="#profil" class="icone droite" aria-label="Mon profil">
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="7.5" r="3.5"/><path d="M4 19c.7-3.8 3.5-5.5 7-5.5s6.3 1.7 7 5.5"/></svg>
  </a>`;
}

// ----- Thème Nuit ou Blanc -----
const reglageSombre = window.matchMedia('(prefers-color-scheme: dark)');

function appliquerTheme() {
  let theme = etat.theme;
  if (theme === 'auto') theme = reglageSombre.matches ? 'nuit' : 'blanc';
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'nuit' ? '#0E1113' : '#FFFFFF';
}
// Si l'iPhone passe en mode sombre pendant que l'appli est ouverte
reglageSombre.addEventListener('change', appliquerTheme);

// ----- Affichage de l'écran demandé -----
function afficher() {
  let nom = location.hash.slice(1) || 'aujourdhui';
  if (!ECRANS[nom]) nom = 'aujourdhui';
  // Sans profil, on commence forcément par le remplir
  if (!etat.profil) nom = 'profil';

  const ecran = ECRANS[nom];
  document.getElementById('contenu').innerHTML = ecran.html();
  if (ecran.brancher) ecran.brancher();

  // Allume le bon onglet en bas
  document.querySelectorAll('#onglets a').forEach((lien) => {
    if (lien.dataset.onglet === nom) lien.setAttribute('aria-current', 'page');
    else lien.removeAttribute('aria-current');
  });
  // Pas de barre du bas tant que le profil n'est pas rempli
  document.body.classList.toggle('sans-onglets', !etat.profil);
}

window.addEventListener('hashchange', () => {
  profilVientDEtreCree = false;
  afficher();
  window.scrollTo(0, 0);
});

appliquerTheme();
afficher();
