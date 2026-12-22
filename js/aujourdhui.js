// ============================================================
// aujourdhui.js : l'écran d'accueil, le résumé de la journée
// ============================================================

// Seulement l'essentiel du jour : calories, séance, récupération, et un rappel s'il y en a un.
// Le détail des repas est dans Repas, le poids et les paliers dans Suivi.
const ecranAujourdhui = {
  html() {
    const cle = cleDuJour();
    if (majParcours()) sauver(); // phases, paliers, fin de pause
    const rappels = [htmlMessageFlamme(), htmlCartesParcours(), htmlAccesBilan(true), htmlProposition(), htmlRappelPesee()].join('');

    return `
      <div class="auj">
        <header class="auj-haut">
          <div>
            <div class="discret">${dateLongue(cle)}</div>
            <h1>Aujourd’hui</h1>
            ${htmlPalierCourt()}
          </div>
          <div class="entete-droite">${htmlBadgeFlamme()}${boutonProfil()}</div>
        </header>
        ${htmlCarteCalories(cle)}
        ${htmlSeanceAujourdhui()}
        ${htmlCarteRecuperation(cle)}
        ${rappels}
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
    <div><span class="discret">${nom}</span><span><b>${Math.round(valeur)}</b><span class="discret"> / ${objectif} g</span></span></div>`;
  return `
    <a class="carte carte-lien" href="#repas" aria-label="Calories : ouvrir les repas">
      <div class="auj-ligne"><h2>Calories</h2>${plan.modeCalories === 'pause' || plan.modeCalories === 'maintien' ? '<span class="discret">au maintien</span>' : ''}</div>
      <div class="auj-chiffre">${fmt(Math.abs(restant))} <small>${restant >= 0 ? 'kcal restantes' : 'kcal en trop'}</small></div>
      <div class="barre epaisse" role="img" aria-label="${pourcent} % de l’objectif du jour"><div class="accent" style="width: ${pourcent}%"></div></div>
      <div class="auj-macros">
        ${macro('Protéines', mange.p, plan.proteines)}
        ${macro('Glucides', mange.g, plan.glucides)}
        ${macro('Lipides', mange.l, plan.lipides)}
      </div>
    </a>`;
}

// La carte Récupération : le score Whoop du matin et le sommeil (rien si Whoop n'est pas relié)
function htmlCarteRecuperation(cle) {
  if (!cacheWhoop.connecte) return '';
  const r = recuperationDu(cle);
  const s = sommeilDu(cle);
  // Récupération basse : la version légère de la séance se choisit dans l'onglet Sport
  const plan = reglagesSport() ? planDeLaSemaine(lundiDe(cle)) : null;
  const legere = plan && htmlRecuperationBasse(plan, cle).includes('data-recup="legere"');
  return `
    <section class="carte auj-recup">
      <a class="carte-lien" href="#suivi" aria-label="Récupération : ouvrir le suivi">
        <h2>Récupération</h2>
        ${r || s ? `<div class="auj-deux">
          <div><b>${r ? `${fmt(r.score)} %` : '–'}</b><span class="discret">score du matin</span></div>
          <div><b>${s ? texteMinutes(s.minutes) : '–'}</b><span class="discret">de sommeil</span></div>
        </div>` : '<div class="discret">Pas encore de données ce matin</div>'}
      </a>
      ${legere ? '<button class="lien-discret" type="button" data-voir-seance>Récupération basse : voir la version légère</button>' : ''}
    </section>`;
}

// Aucune pesée depuis 7 jours : un petit rappel
function htmlRappelPesee() {
  if (poidsMoyen7j() !== null) return '';
  return '<a class="carte carte-lien auj-ligne" href="#suivi"><span>Aucune pesée cette semaine</span><span class="lien-discret">Me peser</span></a>';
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
