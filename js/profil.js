// ============================================================
// profil.js : l'écran Profil (et l'accueil au premier lancement)
// ============================================================

// Vrai juste après le premier enregistrement, pour afficher « C'est parti »
let profilVientDEtreCree = false;

const ecranProfil = {
  html() {
    const p = etat.profil || {};
    const premiereFois = !etat.profil;
    const coche = (valeur, attendu) => (valeur === attendu ? 'checked' : '');

    const entete = premiereFois
      ? `<header class="entete"><h1>Bienvenue</h1></header>
         <p class="texte">Quelques questions pour calculer tes calories et tes macros. Tout reste modifiable ensuite.</p>`
      : `<header class="entete" style="justify-content: flex-start; gap: 4px">
           <a href="#aujourdhui" class="icone gauche" aria-label="Retour">
             <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 4L7 11l6.5 7"/></svg>
           </a>
           <h1>Profil</h1>
         </header>`;

    const activites = Object.entries(ACTIVITES).map(([id, a]) => `
      <label>
        <input type="radio" name="activite" value="${id}" ${coche(p.activite || 'legere', id)}>
        <span class="rond" aria-hidden="true"></span>
        <span><span class="nom">${a.nom}</span><span class="detail">${a.detail}</span></span>
      </label>`).join('');

    return `
      ${entete}
      <form id="form-profil" novalidate>
        <section>
          <label class="champ">Objectif
            <select class="saisie" name="objectif">
              <option value="perte" selected>Perte de poids</option>
              <option disabled>Perte de gras (bientôt)</option>
              <option disabled>Prise de masse (bientôt)</option>
              <option disabled>Maintien (bientôt)</option>
            </select>
          </label>

          <fieldset>
            <legend>Sexe</legend>
            <div class="segments">
              <label><input type="radio" name="sexe" value="homme" ${coche(p.sexe, 'homme')}>Homme</label>
              <label><input type="radio" name="sexe" value="femme" ${coche(p.sexe, 'femme')}>Femme</label>
            </div>
          </fieldset>

          <div class="champ-ligne">
            <label class="champ">Âge
              <span class="avec-unite"><input class="saisie" name="age" inputmode="numeric" value="${p.age ?? ''}"><span class="unite">ans</span></span>
            </label>
            <label class="champ">Taille
              <span class="avec-unite"><input class="saisie" name="taille" inputmode="numeric" value="${p.taille ?? ''}"><span class="unite">cm</span></span>
            </label>
          </div>
          <div class="champ-ligne">
            <label class="champ">Poids de départ
              <span class="avec-unite"><input class="saisie" name="poids" inputmode="decimal" value="${p.poids != null ? fmt(p.poids, 1) : ''}"><span class="unite">kg</span></span>
            </label>
            <label class="champ">Poids visé
              <span class="avec-unite"><input class="saisie" name="poidsVise" inputmode="decimal" value="${p.poidsVise != null ? fmt(p.poidsVise, 1) : ''}"><span class="unite">kg</span></span>
            </label>
          </div>

          <fieldset>
            <legend>Activité en dehors du sport prévu par l'appli</legend>
            <div class="choix-liste">${activites}</div>
          </fieldset>

          <div class="erreurs" id="erreurs-profil" role="alert"></div>
          <button class="bouton" type="submit">${premiereFois ? 'Voir mon plan' : 'Enregistrer'}</button>
        </section>
      </form>

      <section id="resultat-plan" aria-live="polite">${etat.profil ? htmlPlan(etat.profil, poidsActuel()) : ''}</section>

      ${premiereFois ? '' : `
      <section>
        <h2>Apparence</h2>
        <div class="segments" role="radiogroup" aria-label="Thème">
          <label><input type="radio" name="theme" value="auto" ${coche(etat.theme, 'auto')}>Auto</label>
          <label><input type="radio" name="theme" value="nuit" ${coche(etat.theme, 'nuit')}>Nuit</label>
          <label><input type="radio" name="theme" value="blanc" ${coche(etat.theme, 'blanc')}>Blanc</label>
        </div>
        <p class="discret">Auto suit le réglage clair ou sombre de l'iPhone.</p>
      </section>
      <section>
        <h2>Données</h2>
        <p class="discret">Tes données restent sur ce téléphone, dans ce navigateur.</p>
        <button class="bouton secondaire" type="button" id="tout-effacer">Effacer toutes mes données</button>
      </section>`}`;
  },

  brancher() {
    const form = document.getElementById('form-profil');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const { profil, erreurs } = lireFormulaire(form);
      document.getElementById('erreurs-profil').innerHTML = erreurs.map(echapper).join('<br>');
      if (erreurs.length) return;

      const premiereFois = !etat.profil;
      etat.profil = profil;
      // Au premier lancement, le poids de départ devient la première pesée
      if (premiereFois && etat.pesees.length === 0) {
        etat.pesees.push({ date: cleDuJour(), kg: profil.poids });
      }
      sauver();
      if (premiereFois) {
        // On reste sur l'écran pour montrer le plan, avec un bouton pour commencer
        profilVientDEtreCree = true;
        history.replaceState(null, '', '#profil'); // change l'adresse sans recharger l'écran
        afficher();
        document.getElementById('resultat-plan').scrollIntoView({ behavior: 'smooth' });
      } else {
        document.getElementById('resultat-plan').innerHTML = htmlPlan(profil, poidsActuel());
      }
    });

    // Aperçu du plan en direct, pendant qu'on tape
    form.addEventListener('input', () => {
      const { profil, erreurs } = lireFormulaire(form);
      if (!erreurs.length) {
        const poids = etat.profil ? poidsActuel() : { kg: profil.poids, source: 'poids de départ' };
        document.getElementById('resultat-plan').innerHTML = htmlPlan(profil, poids, !etat.profil);
      }
    });

    document.querySelectorAll('input[name="theme"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        etat.theme = radio.value;
        sauver();
        appliquerTheme();
      });
    });

    const effacer = document.getElementById('tout-effacer');
    if (effacer) {
      effacer.addEventListener('click', () => {
        if (confirm('Effacer le profil, les repas et les pesées ? Cette action est définitive.')) {
          localStorage.removeItem(CLE_STOCKAGE);
          etat = etatVide();
          appliquerTheme();
          location.hash = '';
          afficher();
        }
      });
    }
  }
};

// Lit et vérifie le formulaire. Renvoie le profil et la liste des erreurs.
function lireFormulaire(form) {
  const d = new FormData(form);
  const profil = {
    objectif: 'perte',
    sexe: d.get('sexe'),
    age: lireNombre(d.get('age')),
    taille: lireNombre(d.get('taille')),
    poids: lireNombre(d.get('poids')),
    poidsVise: lireNombre(d.get('poidsVise')),
    activite: d.get('activite')
  };
  const erreurs = [];
  if (!profil.sexe) erreurs.push('Choisis ton sexe : le calcul en dépend.');
  if (profil.age === null || profil.age < 15 || profil.age > 100) erreurs.push("L'âge doit être entre 15 et 100 ans.");
  if (profil.taille === null || profil.taille < 120 || profil.taille > 230) erreurs.push('La taille doit être entre 120 et 230 cm.');
  if (profil.poids === null || profil.poids < 35 || profil.poids > 300) erreurs.push('Le poids doit être entre 35 et 300 kg.');
  if (profil.poidsVise === null || profil.poidsVise < 35 || profil.poidsVise > 300) erreurs.push('Le poids visé doit être entre 35 et 300 kg.');
  return { profil, erreurs };
}

// Le bloc « Mon plan » sous le formulaire
function htmlPlan(profil, poids, apercu = false) {
  const plan = calculerPlan(profil, poids.kg);
  const ligne = (nom, valeur, fort = false) =>
    `<div class="ligne"><span>${nom}</span><span class="valeur${fort ? ' fort' : ''}">${valeur}</span></div>`;

  return `
    <h2>${apercu ? 'Aperçu de mon plan' : 'Mon plan'}</h2>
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
      ${ligne('Rythme estimé', `${fmt(plan.perteParSemaine, 1)} kg par semaine`)}
      ${plan.dateFin ? ligne('Objectif atteint vers', dateCourte(plan.dateFin) + ' ' + plan.dateFin.slice(0, 4)) : ''}
    </div>
    ${plan.alertes.map((a) => `<p class="alerte">${echapper(a)}</p>`).join('')}
    <p class="discret">Calculé avec ${fmt(poids.kg, 1)} kg (${poids.source}). Le plan se met à jour à chaque nouvelle pesée.</p>
    ${!apercu && profilVientDEtreCree ? '<a class="bouton" href="#aujourdhui">C\'est parti</a>' : ''}`;
}
