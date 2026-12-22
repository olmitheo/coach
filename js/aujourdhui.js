// ============================================================
// aujourdhui.js : l'écran d'accueil, le résumé de la journée
// ============================================================

// Seulement l'essentiel du jour : récupération et effort, palier, calories, séance, et un rappel s'il y en a un.
// Le détail des repas est dans Repas, le poids et les paliers dans Suivi.
const ecranAujourdhui = {
  html() {
    const cle = cleDuJour();
    if (majParcours()) sauver(); // phases, paliers, fin de pause
    const rappels = [htmlMessageFlamme(), htmlCartesParcours(), htmlAccesBilan(true), htmlCarteCourses(), htmlProposition()].join('');

    return `
      <div class="sobre">
        <header class="auj-haut">
          <div>
            <div class="discret">${dateLongue(cle)}</div>
            <h1>Aujourd’hui</h1>
          </div>
          <div class="entete-droite">${boutonCoach()}${htmlBadgeFlamme()}${boutonProfil()}</div>
        </header>
        ${htmlBarresWhoop(cle)}
        ${htmlMotCoach(cle)}
        ${htmlPalierCourt()}
        ${htmlCarteCalories(cle)}
        ${htmlSeanceAujourdhui()}
        ${rappels}
        ${htmlCartePoids(cle)}
      </div>`;
  },
  brancher() {
    brancherCartesParcours();
    brancherSeanceAujourdhui();
    const info = document.getElementById('info-proposition');
    if (info) info.addEventListener('click', () => informer('D’où vient ce chiffre ?', texteProposition(propositionAjustement())));
    // Proposition de nouvel objectif : rien ne change sans l'accord de l'utilisateur
    const accepter = document.getElementById('accepter-ajustement');
    if (!accepter) return;
    const proposition = propositionAjustement();
    accepter.addEventListener('click', () => {
      etat.profil.depenseAjustee = { kcal: proposition.nouvelleDepense, date: cleDuJour() };
      delete etat.profil.cibleChoisie;
      etat.derniereProposition = cleDuJour();
      sauver();
      afficher();
    });
    document.getElementById('plus-tard-ajustement').addEventListener('click', () => {
      etat.derniereProposition = cleDuJour(); // on reproposera dans une semaine
      sauver();
      afficher();
    });
  }
};

// La carte Calories : ce qui reste, en grand. Toute la carte ouvre l'onglet Repas.
function htmlCarteCalories(cle) {
  const plan = planDuJour();
  const mange = totalJour(cle, 'mange');
  const restant = Math.round(plan.cible - mange.kcal);
  const pourcent = Math.max(0, Math.min(100, Math.round((mange.kcal / plan.cible) * 100)));
  const macro = (nom, valeur, objectif) => `
    <div><span class="discret">${nom}</span><span><b>${Math.round(valeur)}</b><span class="discret"> / ${objectif} g</span></span>
      <div class="barre"><div style="width: ${objectif ? Math.max(0, Math.min(100, Math.round((valeur / objectif) * 100))) : 0}%"></div></div></div>`;
  return `
    <a class="carte carte-lien" href="#repas" aria-label="Calories : ouvrir les repas">
      <div class="auj-ligne"><h2>Calories</h2>${plan.modeCalories === 'pause' || plan.modeCalories === 'maintien' ? '<span class="discret">au maintien</span>' : ''}</div>
      <div class="auj-chiffre">${fmt(Math.abs(restant))} <small>${restant >= 0 ? 'kcal restantes' : 'kcal en trop'}</small></div>
      <div class="barre epaisse" role="img" aria-label="${pourcent} % de l’objectif du jour"><div class="accent" style="width: ${pourcent}%"></div></div>
      <div class="discret auj-sous-barre">${fmt(Math.round(mange.kcal))} / ${fmt(plan.cible)} kcal</div>
      <div class="auj-macros">
        ${macro('Protéines', mange.p, plan.proteines)}
        ${macro('Glucides', mange.g, plan.glucides)}
        ${macro('Lipides', mange.l, plan.lipides)}
      </div>
    </a>`;
}

// Tout en haut : la récupération du matin et l'effort du jour, en deux barres (rien si Whoop n'est pas relié)
function htmlBarresWhoop(cle) {
  if (!cacheWhoop.connecte) return '';
  const r = recuperationDu(cle);
  const s = sommeilDu(cle);
  const effort = effortDu(cle);
  const barre = (nom, valeur, pourcent, classe, detail) => `
      <span>
        <span class="auj-ligne"><span>${nom}</span><b class="${classe}">${valeur}</b></span>
        <span class="barre epaisse"><span class="${classe}" style="width: ${Math.max(0, Math.min(100, Math.round(pourcent)))}%"></span></span>
        <span class="discret">${detail}</span>
      </span>`;
  return `
    <a class="auj-whoop" href="#suivi">
      ${barre('Récupération', r ? `${fmt(r.score)} %` : '–', r ? r.score : 0, r ? `recup-${couleurRecup(r.score)}` : '', s ? `${texteMinutes(s.minutes)} de sommeil` : 'Pas encore de données')}
      ${barre('Effort', effort === null ? '–' : fmt(effort, 1), effort === null ? 0 : (effort / EFFORT_MAXIMUM) * 100, effort === null ? '' : 'effort-whoop', `sur ${EFFORT_MAXIMUM}`)}
    </a>`;
}

// La carte Poids : la courbe des 4 dernières semaines (vide au début, avec l'objectif déjà tracé)
function htmlCartePoids(cle) {
  const moyenne = poidsMoyen7j(cle);
  return `
    <a class="carte carte-lien" href="#suivi" aria-label="Poids : ouvrir le suivi">
      <div class="auj-ligne"><h2>Poids</h2><span class="lien-discret">Me peser</span></div>
      ${moyenne !== null ? `<div><b class="auj-titre">${fmt(moyenne, 1)} kg</b> <span class="discret">en moyenne sur 7 jours</span></div>` : ''}
      ${dessinerCourbe(ajouterJours(cle, -27), cle)}
    </a>`;
}

// La carte « Nouvel objectif proposé », une fois par semaine au plus
function texteProposition(pr) {
  const variation = Math.abs(pr.variation) < 0.05 ? 'ton poids moyen est resté stable'
    : `ton poids moyen a ${pr.variation < 0 ? 'baissé' : 'augmenté'} de ${fmt(Math.abs(pr.variation), 1)} kg`;
  return `Sur les 14 derniers jours, tu as mangé en moyenne ${fmt(Math.round(pr.kcalMoyennes))} kcal par jour (${pr.joursNotes} jours notés) et ${variation}.\n\nTa dépense réelle semble être d’environ ${fmt(Math.round(pr.depense / 10) * 10)} kcal par jour.${pr.limite ? ` Pour avancer prudemment, on la change de ${fmt(CHANGEMENT_MAXIMUM)} kcal au plus cette semaine.` : ''}`;
}
function htmlProposition() {
  const pr = propositionAjustement();
  if (!pr) return '';
  return `
    <section class="carte">
      <div class="auj-ligne"><h2>Nouvel objectif proposé</h2><button class="info" type="button" id="info-proposition" aria-label="Explication">i</button></div>
      <div><b>${fmt(pr.nouvelleCible)} kcal par jour</b> <span class="discret">au lieu de ${fmt(pr.ancienneCible)}</span></div>
      <button class="bouton" type="button" id="accepter-ajustement">Accepter</button>
      <button class="lien-discret" type="button" id="plus-tard-ajustement">Plus tard</button>
    </section>`;
}
