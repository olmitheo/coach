// ============================================================
// progres.js : le compte à rebours, le bilan de la semaine et la flamme
// ============================================================

// ----- Compte à rebours vers le poids visé -----

// Le départ de l'objectif : noté à l'installation (ou quand l'objectif change).
// Pour un profil plus ancien : la première pesée.
function debutObjectif() {
  const p = etat.profil;
  if (p.debut) return p.debut;
  const triees = etat.pesees.slice().sort((a, b) => a.date.localeCompare(b.date));
  return triees.length ? { date: triees[0].date, kg: triees[0].kg } : { date: cleDuJour(), kg: p.poids };
}

// « Semaine 3 sur 12 », « encore 4,2 kg » (null si l'objectif n'a pas de poids visé)
function compteARebours() {
  const p = etat.profil;
  if (!objectifAvecPoids(p) || !p.poidsVise) return null;
  const debut = debutObjectif();
  const actuel = poidsActuel().kg;
  const prise = p.objectif === 'masse';
  const reste = prise ? p.poidsVise - actuel : actuel - p.poidsVise;   // ce qu'il reste à faire
  const total = Math.abs(p.poidsVise - debut.kg);                       // tout le chemin
  const fait = Math.max(0, Math.min(1, total ? 1 - Math.max(0, reste) / total : 1));
  const semaine = Math.max(1, Math.floor(ecartEnJours(debut.date, cleDuJour()) / 7) + 1);
  if (reste <= 0.05) return { atteint: true, semaine, debut, fait: 1, actuel };

  // Semaines restantes : d'après le rythme choisi, depuis le poids moyen d'aujourd'hui
  const plan = planDuJour();
  const restantes = plan.semaines || Math.ceil(reste / Math.max(0.1, Math.abs(plan.variationParSemaine)));
  return { atteint: false, semaine, totalSemaines: semaine - 1 + Math.max(1, restantes), reste, debut, fait, actuel, dateFin: plan.dateFin };
}

// L'avancée vers le poids visé : la barre, le départ, la semaine et la date estimée
function htmlAvanceeObjectif(c) {
  return `
    <div class="avancee-objectif">
      <div class="barre epaisse" role="img" aria-label="${Math.round(c.fait * 100)} % de l’objectif"><div style="width: ${Math.round(c.fait * 100)}%"></div></div>
      <div class="titre-ligne discret">
        <span>Départ ${fmt(c.debut.kg, 1)} kg</span>
        <span>Semaine ${c.semaine} sur ${c.totalSemaines}</span>
      </div>
      ${c.dateFin ? `<div class="titre-info discret"><span>Vers le ${dateCourte(c.dateFin)}</span>${boutonInfo('Date estimée', `Au rythme actuel, objectif atteint vers le ${dateCourte(c.dateFin).replace(/\.$/, '')}. Le nombre de semaines s’ajuste chaque jour selon ton poids moyen.`)}</div>` : ''}
    </div>`;
}
// La carte seule, quand il n'y a pas de palier (prise de masse, pause)
function htmlCompteARebours() {
  const c = compteARebours();
  if (!c) return '';
  const vise = etat.profil.poidsVise;
  if (c.atteint) {
    return `
      <section class="carte">
        <div class="discret">Semaine ${c.semaine}</div>
        <h2 class="grand">Objectif atteint</h2>
        <p class="texte">Ton poids moyen est à ${fmt(c.actuel, 1)} kg, pour un objectif de ${fmt(vise, 1)} kg. Tu peux choisir un nouvel objectif dans le Profil, ou passer en maintien.</p>
      </section>`;
  }
  return `
    <section class="carte" aria-label="Compte à rebours vers ton objectif">
      <h2>Objectif ${fmt(vise, 1)} kg</h2>
      <div class="auj-titre">Encore ${fmt(c.reste, 1)} kg</div>
      ${htmlAvanceeObjectif(c)}
    </section>`;
}

// ----- Bilan de la semaine (du lundi au dimanche) -----

function jourSemaine(cle) { return (dateDepuisCle(cle).getDay() + 6) % 7; } // 0 = lundi … 6 = dimanche
function lundiDe(cle) { return ajouterJours(cle, -jourSemaine(cle)); }

// Moyenne des pesées entre deux dates (null si aucune)
function moyennePesees(debut, fin) {
  const liste = etat.pesees.filter((p) => p.date >= debut && p.date <= fin);
  return liste.length ? { kg: liste.reduce((t, p) => t + p.kg, 0) / liste.length, nombre: liste.length } : null;
}

function bilanSemaine(lundi) {
  const aujourdhui = cleDuJour();
  const dimanche = ajouterJours(lundi, 6);
  const fin = dimanche < aujourdhui ? dimanche : aujourdhui;   // la semaine en cours s'arrête à aujourd'hui
  const joursEcoules = ecartEnJours(lundi, fin) + 1;
  const p = etat.profil;

  // 1. Poids moyen de la semaine, contre la semaine d'avant
  const poids = moyennePesees(lundi, dimanche);
  const poidsAvant = moyennePesees(ajouterJours(lundi, -7), ajouterJours(lundi, -1));
  const variation = poids && poidsAvant ? poids.kg - poidsAvant.kg : null;

  // 2. Les repas : seulement les jours finis, avec au moins 2 repas notés (aujourd'hui n'est pas fini)
  const hier = ajouterJours(aujourdhui, -1);
  const finRepas = dimanche < hier ? dimanche : hier;
  const joursFinis = Math.max(0, ecartEnJours(lundi, finRepas) + 1);
  let joursRemplis = 0, totalKcal = 0;
  for (let j = lundi; j <= finRepas; j = ajouterJours(j, 1)) {
    if (jourBienNote(j)) { joursRemplis += 1; totalKcal += totalJour(j, 'mange').kcal; }
  }
  const kcalMoyennes = joursRemplis ? Math.round(totalKcal / joursRemplis) : null;

  // 3. L'objectif kcal : calculé comme chaque jour, avec le poids moyen sur 7 jours
  const poidsFin = poidsMoyen7j(fin) ?? poidsActuel().kg;
  const poidsDebut = poidsMoyen7j(ajouterJours(lundi, -1)) ?? poidsFin;
  const plan = calculerPlan(p, poidsFin);
  const planAvant = calculerPlan(p, poidsDebut);

  return {
    lundi, dimanche, fin, joursEcoules, joursFinis, complete: fin === dimanche,
    poids, poidsAvant, variation, joursRemplis, kcalMoyennes,
    plan, planAvant, poidsDebut, poidsFin
  };
}

// L'ajustement de l'objectif kcal, en une phrase
function phraseAjustement(b) {
  const { plan, planAvant } = b;
  const minimum = plan.detail.auMinimum ? ` Il ne descend jamais sous ${fmt(plan.detail.minimum)} kcal.` : '';
  if (plan.choisie) return `Ton objectif reste à ${fmt(plan.cible)} kcal par jour : c’est celui que tu as choisi avec le coach.${minimum}`;
  if (plan.source === 'whoop') return `Ton objectif est à ${fmt(plan.cible)} kcal par jour : il suit la dépense mesurée par ton Whoop.${minimum}`;
  if (plan.source === 'bracelet') return `Ton objectif reste à ${fmt(plan.cible)} kcal par jour : il suit la dépense de ton bracelet.${minimum}`;
  if (plan.source === 'ajustement') return `Ton objectif reste à ${fmt(plan.cible)} kcal par jour : il suit la dépense ajustée que tu as acceptée.${minimum}`;
  if (Math.abs(plan.cible - planAvant.cible) < 10) {
    return `Ton poids moyen a peu bougé : ton objectif reste à ${fmt(plan.cible)} kcal par jour.${minimum}`;
  }
  const raison = plan.cible < planAvant.cible ? 'un corps plus léger dépense un peu moins' : 'un corps plus lourd dépense un peu plus';
  return `Ton poids moyen sur 7 jours est passé de ${fmt(b.poidsDebut, 1)} à ${fmt(b.poidsFin, 1)} kg : ton objectif passe de ${fmt(planAvant.cible)} à ${fmt(plan.cible)} kcal par jour, car ${raison}.${minimum}`;
}

// Le petit message du coach : encourageant, neutre, jamais méchant
function messageCoach(b) {
  const objectif = etat.profil.objectif;
  const sens = objectif === 'perte' ? -1 : objectif === 'masse' ? 1 : 0;
  const v = b.variation;
  if (!b.joursFinis) return 'La semaine commence. Note tes repas aujourd’hui : la moyenne apparaîtra dès demain.';
  if (!b.poids && !b.joursRemplis) return 'Une semaine sans données, ça arrive. Une pesée le matin et un repas noté suffisent pour repartir.';
  if (b.joursRemplis < Math.ceil(b.joursFinis / 2)) {
    return 'Noter tes repas plus souvent rendra tes chiffres plus justes. Même un repas noté à peu près, ça compte.';
  }
  if (v === null) return 'Bonne régularité sur tes repas. Ajoute deux ou trois pesées par semaine pour suivre ta tendance.';
  if (sens === 0) {
    return Math.abs(v) < 0.3 ? 'Ton poids reste stable : c’est exactement le but. Continue comme ça.' : 'Ton poids a un peu bougé cette semaine. Rien d’inquiétant : on regarde la tendance sur plusieurs semaines.';
  }
  if (Math.sign(v) === sens && Math.abs(v) >= 0.1) return 'La tendance va dans le bon sens. Garde ce rythme, sans forcer.';
  if (Math.abs(v) < 0.1) return 'Ton poids moyen est stable cette semaine. C’est normal par moments : la régularité finit par payer.';
  return 'Le poids moyen a un peu bougé dans l’autre sens. C’est fréquent (eau, sel, sommeil) : regarde la tendance sur plusieurs semaines.';
}

let decalageBilan = 0; // 0 = cette semaine, -1 = la semaine d'avant…

const ecranBilan = {
  html() {
    const lundi = ajouterJours(lundiDe(cleDuJour()), 7 * decalageBilan);
    const b = bilanSemaine(lundi);
    const plan = b.plan;
    const ligne = (nom, valeur) => `<div class="ligne"><span>${nom}</span><span class="valeur fort">${valeur}</span></div>`;

    let comparaison = 'Pas de pesée la semaine d’avant';
    if (b.variation !== null && Math.abs(b.variation) < 0.05) {
      comparaison = `Stable par rapport à la semaine d’avant (${fmt(b.poidsAvant.kg, 1)} kg)`;
    } else if (b.variation !== null) {
      const signe = b.variation > 0.05 ? '+' : b.variation < -0.05 ? '−' : '';
      comparaison = `${signe}${fmt(Math.abs(b.variation), 1)} kg par rapport à la semaine d’avant (${fmt(b.poidsAvant.kg, 1)} kg)`;
    }
    const ecartKcal = b.kcalMoyennes !== null ? b.kcalMoyennes - plan.cible : null;

    return `
      <div id="ecran-bilan" style="display: contents">
        <header class="entete">
          <div style="display: flex; align-items: center; gap: 4px">
            <a class="icone gauche" href="#suivi" aria-label="Retour au suivi">
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 4L7 11l6.5 7"/></svg>
            </a>
            <h1>Bilan de la semaine</h1>
          </div>
        </header>

        <div class="choix-semaine">
          <button class="lien" type="button" data-semaine="-1">‹ Précédente</button>
          <span>Du ${dateCourte(b.lundi)} au ${dateCourte(b.dimanche)}${b.complete ? '' : '<span class="discret"> · en cours</span>'}</span>
          <button class="lien" type="button" data-semaine="1" ${decalageBilan >= 0 ? 'disabled' : ''}>Suivante ›</button>
        </div>

        <section class="carte message-coach">
          <div class="discret">Le mot du coach</div>
          <p>${messageCoach(b)}</p>
        </section>

        <section>
          <h2>Poids</h2>
          <div class="gros-chiffre">${b.poids ? fmt(b.poids.kg, 1) : '–'} <small>kg en moyenne</small></div>
          <p class="discret">${b.poids ? `${b.poids.nombre} pesée${b.poids.nombre > 1 ? 's' : ''} cette semaine. ${comparaison}.` : 'Aucune pesée cette semaine.'}</p>
        </section>

        <section>
          <h2>Repas</h2>
          <div class="liste">
            ${ligne('Jours bien remplis', b.joursFinis ? `${b.joursRemplis} sur ${b.joursFinis}` : '–')}
            ${ligne('Moyenne mangée', b.kcalMoyennes !== null ? `${fmt(b.kcalMoyennes)} kcal` : '–')}
            ${ligne(b.complete && decalageBilan < 0 ? 'Objectif actuel' : 'Objectif', `${fmt(plan.cible)} kcal`)}
          </div>
          <p class="discret">On compte les jours finis, avec au moins 2 repas notés.</p>
          ${ecartKcal !== null ? `<p class="discret">${Math.abs(ecartKcal) <= 100 ? 'Tu es proche de ton objectif, les jours où tu as noté tes repas.'
            : ecartKcal < 0 ? `En moyenne ${fmt(-ecartKcal)} kcal sous ton objectif, les jours notés.`
              : `En moyenne ${fmt(ecartKcal)} kcal au-dessus de ton objectif, les jours notés.`}</p>` : ''}
        </section>

        ${decalageBilan === 0 ? htmlPropositionsMenus() : ''}

        <section>
          <h2>Semaine prochaine</h2>
          <div class="gros-chiffre">${fmt(plan.cible)} <small>kcal par jour</small></div>
          <p class="texte">${phraseAjustement(b)}</p>
          ${decalageBilan === 0 && propositionAjustement() ? '<p class="texte">Une proposition d’ajustement plus précise, d’après tes 14 derniers jours, t’attend sur l’écran <a href="#aujourdhui">Aujourd’hui</a>.</p>' : ''}
        </section>
      </div>`;
  },

  brancher() {
    // Ouvrir le bilan le dimanche : la carte « Ton bilan est prêt » disparaît d'Aujourd'hui
    if (decalageBilan === 0 && jourSemaine(cleDuJour()) === 6 && etat.bilanVu !== cleDuJour()) {
      etat.bilanVu = cleDuJour();
      sauver();
    }
    brancherPropositionsMenus();
    document.getElementById('ecran-bilan').addEventListener('click', (e) => {
      const bouton = e.target.closest('[data-semaine]');
      if (!bouton) return;
      decalageBilan = Math.min(0, decalageBilan + Number(bouton.dataset.semaine));
      afficher();
    });
  }
};

// Sur Suivi (et sur Aujourd'hui le dimanche) : l'accès au bilan
function htmlAccesBilan(accueil) {
  const dimanche = jourSemaine(cleDuJour()) === 6;
  if (accueil && (!dimanche || etat.bilanVu === cleDuJour())) return '';
  return `
    <a class="carte acces-bilan${dimanche ? ' pret' : ''}" href="#bilan" data-bilan>
      <span>
        <span class="fort">${dimanche ? 'Ton bilan de la semaine est prêt' : 'Bilan de la semaine en cours'}</span>
      </span>
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 4L15 11l-6.5 7"/></svg>
    </a>`;
}

// ----- La flamme -----
// +1 chaque jour où l'appli est ouverte, sans lien avec les résultats.
// Un joker tous les 7 jours de flamme (2 au plus en réserve).
// Un jour manqué ? Si tu reviens dans les 48 h et qu'il te reste un joker, il s'utilise tout seul.
// Sinon la flamme repart à 1. Le record, lui, reste.
const JOKERS_MAXIMUM = 2;

function majFlamme(cle = cleDuJour()) {
  if (!etat.profil) return false;
  const f = etat.flamme || (etat.flamme = { serie: 0, record: 0, jokers: 0, dernier: null, message: null });
  if (f.dernier && f.dernier >= cle) return false; // déjà compté aujourd'hui

  const manques = f.dernier ? ecartEnJours(f.dernier, cle) - 1 : 0; // jours sans ouvrir l'appli
  f.message = null;
  if (!f.dernier || f.serie === 0) {
    f.serie = 1;
  } else if (manques === 0) {
    f.serie += 1;
  } else if (manques <= f.jokers) {
    // 1 jour manqué (retour le lendemain) ou 2 jours (retour 48 h après le premier) : les jokers protègent
    f.jokers -= manques;
    f.serie += 1;
    f.message = { type: 'joker', jokers: manques, date: cle };
  } else {
    f.message = { type: 'repart', ancienne: f.serie, date: cle };
    f.serie = 1;
  }
  if (f.serie % 7 === 0 && f.jokers < JOKERS_MAXIMUM) {
    f.jokers += 1;
    if (!f.message) f.message = { type: 'gagne', date: cle };
  }
  f.record = Math.max(f.record, f.serie);
  f.dernier = cle;
  return true;
}

const ICONE_FLAMME = '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20c-3.6 0-6-2.4-6-5.6 0-3.4 2.6-5 3.4-8.4 2 1.2 2.8 3 2.8 4.6 1-.6 1.6-1.8 1.6-3.2 2.4 1.8 4.2 4.4 4.2 7 0 3.2-2.4 5.6-6 5.6z"/></svg>';

// Petit badge en haut d'Aujourd'hui
function htmlBadgeFlamme() {
  const f = etat.flamme;
  if (!f || !f.serie) return '';
  return `<a class="badge-flamme" href="#suivi" aria-label="Flamme : ${f.serie} jour${f.serie > 1 ? 's' : ''} d’affilée">${ICONE_FLAMME}<span>${f.serie}</span></a>`;
}

// Le message du jour, une seule fois (sur Aujourd'hui)
function htmlMessageFlamme() {
  const f = etat.flamme;
  if (!f || !f.message || f.message.date !== cleDuJour()) return '';
  const textes = {
    joker: `Tu n’avais pas ouvert l’appli depuis ${f.message.jokers > 1 ? 'deux jours' : 'hier'} : ${f.message.jokers > 1 ? 'deux jokers ont' : 'un joker a'} protégé ta flamme. Elle est à ${f.serie} jours.`,
    repart: `Ta flamme repart à 1. Ton record reste de ${f.record} jour${f.record > 1 ? 's' : ''}.`,
    gagne: `${f.serie} jours d’affilée : tu gagnes un joker. Il protégera ta flamme si tu oublies un jour.`
  };
  return `<p class="carte texte message-flamme" role="status">${ICONE_FLAMME}<span>${textes[f.message.type]}</span></p>`;
}

// Le bloc détaillé, sur Suivi
function htmlFlamme() {
  const f = etat.flamme;
  if (!f) return '';
  const prochain = 7 - (f.serie % 7);
  return `
    <section class="carte">
      <div class="titre-ligne">
        <h2 class="grand flamme-titre">${ICONE_FLAMME} ${f.serie} jour${f.serie > 1 ? 's' : ''}</h2>
        ${boutonInfo('La flamme', `+1 chaque jour où tu ouvres l’appli. ${f.jokers < JOKERS_MAXIMUM ? `Prochain joker dans ${prochain} jour${prochain > 1 ? 's' : ''}. ` : ''}Si tu oublies un jour, un joker s’utilise tout seul quand tu reviens dans les 48 h.`)}
      </div>
      <div class="titre-ligne">
        <span class="discret">Record : ${f.record} jour${f.record > 1 ? 's' : ''} · Jokers</span>
        <span class="jokers" aria-label="${f.jokers} joker${f.jokers > 1 ? 's' : ''} sur ${JOKERS_MAXIMUM}">${Array.from({ length: JOKERS_MAXIMUM }, (_, i) => `<span class="joker${i < f.jokers ? ' plein' : ''}"></span>`).join('')}</span>
      </div>
    </section>`;
}

// Ouvrir le bilan depuis une carte : on montre toujours la semaine en cours
document.addEventListener('click', (e) => { if (e.target.closest('[data-bilan]')) decalageBilan = 0; });
