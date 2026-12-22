// ============================================================
// ecran-sport.js : l'écran Sport (la semaine, prévu et réel) et les réglages du sport
// ============================================================

let decalageSport = 0;        // 0 = cette semaine, -1 la précédente, +1 la suivante
let jourSportChoisi = null;   // le jour affiché en détail

const COURTS = { muscu: 'Muscu', cardio: 'Cardio', padel: 'Padel', leger: 'Léger', recup: 'Récup', repos: 'Repos', test: 'Test' };

function libelleCourt(s) {
  if (!s) return '';
  if (s.type === 'muscu') return s.focus === 'complet' ? 'Corps' : `${s.focus === 'haut' ? 'Haut' : 'Bas'}${s.variante ? ` ${s.variante}` : ''}`;
  if (s.type === 'cardio') return { fractionne: 'Fract.', agilite: 'Appuis', longue: 'Long', footing: 'Footing', velo: 'Vélo', rameur: 'Rameur', 'velo-fractionne': 'Vélo fr.', 'rameur-fractionne': 'Ram. fr.' }[s.sorte] || 'Cardio';
  return COURTS[s.type] || '';
}

// Le jour est noté : on montre ce qui a vraiment été fait (« Padel »), pas ce qui était prévu
function libelleReel(reels, prevu) {
  const faite = reels.find((r) => r.statut === 'autre');
  if (!faite) return libelleCourt(prevu);
  if (faite.type === 'muscu') return { haut: 'Haut', bas: 'Bas' }[faite.zone] || 'Muscu';
  return { footing: 'Footing', fractionne: 'Fract.', velo: 'Vélo', rameur: 'Rameur', padel: 'Padel', mobilite: 'Mobilité', marche: 'Marche' }[faite.type] || 'Sport';
}

// Le niveau qui règle les explications d'un exercice
function niveauPourExercice(id) {
  const r = reglagesSport();
  const cat = EXERCICES[id] ? EXERCICES[id].cat : 'haut';
  return cat === 'cardio' ? r.niveauCourse : r.niveauMuscu;
}

// ----- Une séance prévue, avec ses exercices (vérifiés juste avant l'affichage) -----
function htmlExercices(s) {
  if (!s.exercices || !s.exercices.length) return '';
  const pris = new Set();
  let retires = 0, douloureux = 0;
  const date = String(s.id || '').replace('plan-', '');
  const lignes = s.exercices.map((e) => {
    // Vérification des exercices bloqués ; circuit : versions au poids du corps
    const v = exercicePourAffichage(e.id, pris, s.mode === 'poids' ? lieuxPoidsDuCorps() : null);
    if (!v) { retires += 1; return ''; }
    if (/^\d{4}-/.test(date) && exerciceDouloureux(e.id, date)) { douloureux += 1; pris.add(v.id); return ''; }
    pris.add(v.id);
    const niveau = niveauPourExercice(e.id);
    const c = chargeAffichee(e, v, s);
    const charge = c && c.kg;
    const parHaltere = charge && /halt[eè]re/i.test(v.nom) ? ' par haltère' : '';
    const prescription = e.series
      ? `${e.series} × ${e.reps}${charge ? ` à ${fmt(charge, charge % 1 ? 1 : 0)} kg${parHaltere}${c.estimee ? ' (charge estimée)' : ''}` : ''}${e.repos ? ` · repos ${texteRepos(e.repos)}` : ''}`
      : (e.duree ? `${e.duree} min` : '');
    const raison = v.raison === 'bloque' ? 'exercice bloqué' : 'selon ton matériel';
    return `
      <details class="exercice">
        <summary>
          <span class="nom">${echapper(v.nom)}${v.remplace && (s.mode !== 'poids' || v.raison === 'bloque') ? `<span class="discret"> · remplace ${echapper(v.remplace)} (${raison})</span>` : ''}</span>
          <span class="discret">${prescription}</span>
          ${v.consigne ? `<span class="consigne">${echapper(v.consigne)}</span>` : ''}
        </summary>
        <div class="exercice-detail">
          <div class="discret">${echapper(v.muscles)}</div>
          <p>${echapper(texteExecution(v, niveau))}</p>
          ${e.series && EXERCICES[e.id].cat !== 'gainage' && EXERCICES[e.id].cat !== 'mobilite' && !charge && v.lieu === 'salle'
            ? '<p class="discret">Charge : choisis-la pour qu’il te reste 2 répétitions en réserve à la fin de chaque série. Note-la après la séance : l’appli la retiendra.</p>'
            : charge ? '<p class="discret">Charge calculée pour garder 2 répétitions en réserve à la fin de chaque série.</p>' : ''}
        </div>
      </details>`;
  }).join('');
  return `<div class="liste-exercices">${lignes}</div>${douloureux ? `<p class="discret">${douloureux} exercice${douloureux > 1 ? 's' : ''} retiré${douloureux > 1 ? 's' : ''} à cause de la douleur notée.</p>` : ''}${retires ? `<p class="discret">${retires} exercice${retires > 1 ? 's' : ''} retiré${retires > 1 ? 's' : ''} : bloqué${retires > 1 ? 's' : ''} et sans remplaçant possible.</p>` : ''}`;
}

// Les noms des exercices montrés, pour l'aperçu de « Voir le détail »
function nomsExercices(s, date) {
  const pris = new Set();
  return (s.exercices || []).map((e) => {
    const v = exercicePourAffichage(e.id, pris, s.mode === 'poids' ? lieuxPoidsDuCorps() : null);
    if (!v) return null;
    pris.add(v.id);
    return exerciceDouloureux(e.id, date) ? null : v.nom;
  }).filter(Boolean);
}

// Les explications de la séance test
function htmlExplicationTest(s) {
  const r = reglagesSport();
  const premiers = s.exercices.map((e) => exercicePourAffichage(e.id)).filter(Boolean);
  const avecCharges = premiers.some((v) => v.lieu === 'salle');
  const footing = s.footing ? `
    <div class="etape-test">
      <h3>1. Footing de 20 minutes</h3>
      <p>Après 5 à 10 min d’échauffement en trottinant, cours 20 minutes à une allure <b>soutenue mais tenable</b> : tu peux dire quelques mots, pas tenir une conversation. ${r.niveauCourse === 'debutant' ? 'Si tu dois marcher, marche, puis reprends : c’est ton point de départ, il n’y a pas de bon ou de mauvais résultat. ' : ''}Note la distance parcourue : elle fixera tes allures.</p>
    </div>` : '';
  let muscu;
  if (s.variante === 'apprentissage') {
    muscu = `<p>Cette première fois sert à <b>apprendre les mouvements</b>. Prends une charge légère, avec laquelle tu pourrais faire au moins 15 répétitions, et fais 2 séries de 10 en soignant la technique. On cherchera tes vraies charges dans 2 ou 3 semaines, quand les gestes seront naturels.</p>`;
  } else if (avecCharges) {
    muscu = `
      <p>Pour chaque exercice, cherche la charge que tu soulèves <b>8 fois en gardant 2 répétitions en réserve</b> (tu aurais pu en faire 10, pas plus).</p>
      <ol class="etapes-test">
        <li>Échauffe-toi progressivement : 10 répétitions avec la barre à vide (ou la machine au plus léger).</li>
        <li>Monte par paliers : 6 répétitions un peu plus lourd, puis 4 répétitions encore plus lourd, avec 1 à 2 min de repos entre chaque.</li>
        <li>Fais une série de 8. S’il t’en restait plus de 2, ajoute 2,5 à 5 kg et recommence après 2 à 3 min de repos. S’il t’en restait moins de 2, enlève un peu de charge.</li>
        <li>Ne va jamais jusqu’à l’échec : la technique passe avant la charge.</li>
      </ol>`;
  } else {
    muscu = '<p>Sans matériel, on mesure des répétitions : pour chaque exercice, fais-en le maximum en 1 minute, proprement, avec 2 min de repos entre chaque. Pour la planche, tiens le plus longtemps possible.</p>';
  }
  const manque = [s.footing ? 'tes allures de course' : null, s.exercices.length ? 'tes charges de muscu' : null].filter(Boolean).join(' et ');
  const intro = `<p class="discret">Cette séance mesure ${manque}, qui manquent dans tes références. Tu peux aussi les entrer directement dans Profil › Modifier mon sport.</p>`;
  return `${intro}${footing}${s.exercices.length ? `<div class="etape-test"><h3>${s.footing ? '2. ' : ''}Muscu</h3>${muscu}</div>` : ''}`;
}

// L'allure de la séance, calculée à partir des références (« Footing à 5:45 / km »)
function htmlAllure(s, ref) {
  const type = s.allureType || (s.type === 'cardio' ? { fractionne: 'fractionne', footing: 'facile', longue: 'facile' }[s.sorte] : null)
    || (s.type === 'leger' && !s.veilleTournoi ? 'tres-doux' : null);
  if (!type) return '';
  const a = ref.allures;
  if (!a) {
    if (type === 'tres-doux') return '';
    return `${s.allureTexte ? `<p class="texte">${s.allureTexte}</p>` : ''}<p class="discret">Tes allures seront calculées après la séance test, ou tout de suite si tu entres tes références dans le profil.</p>`;
  }
  if (type === 'tres-doux') return `<p class="texte">Footing très doux : <b>vers ${texteAllure(a.facile + 30)}</b>, ou de la marche rapide.</p>`;
  if (type === 'facile') return `<p class="texte">Footing à <b>${texteAllure(a.facile)}</b> : allure facile, tu peux parler en phrases complètes.</p>`;
  if (type === 'seuil') return `<p class="texte">Phases rapides à <b>${texteAllure(a.seuil)}</b> (allure seuil), récupération en trottinant.</p>`;
  return `<p class="texte">Phases rapides à <b>${texteAllure(a.fractionne)}</b>, récupération lente. Échauffement et retour au calme vers ${texteAllure(a.facile)}.</p>`;
}

// Le haut de la carte : le nom, la durée, l'intensité. Le « pourquoi » de la séance est derrière le « i ».
function htmlPrevuHaut(s) {
  if (!s) return '<div class="discret">Pas de séance prévue</div>';
  const pourquoi = [s.pourquoi, s.styleTexte, s.nouveaute, s.progres].filter(Boolean).join('\n\n');
  const intensite = s.type === 'repos' ? '' : s.legere ? 'Allégée' : { intense: 'Intense', modere: 'Modérée', leger: 'Légère', test: 'Test' }[s.intensite] || '';
  return `
    <div>
      <div class="auj-ligne"><h2 class="auj-titre">${echapper(s.titre)}</h2>${pourquoi ? boutonInfo('Pourquoi cette séance ?', pourquoi) : ''}</div>
      <div class="discret">${[s.duree ? `${s.duree} min` : '', intensite].filter(Boolean).join(' · ')}</div>
    </div>`;
}
// La douleur et l'allure restent visibles ; les consignes et les exercices se déplient
function htmlPrevuDetail(s, date) {
  if (!s) return '';
  const ref = referenceSport();
  const d = courseDeconseillee(date);
  const douleur = d && s.type === 'cardio' && /footing|longue|fractionne|agilite/.test(s.sorte) ? `<p class="pourquoi">Douleur ${ZONES_DOULEUR[d.zone].texte} notée : pas de course tant que ça fait mal. Remplace par de la mobilité douce ou du repos.</p>`
    : d && s.type === 'padel' ? '<p class="pourquoi">Tu as noté une douleur : ne joue pas si elle est encore là.</p>' : '';
  const visible = `${douleur}${htmlAllure(s, ref)}`;
  const description = s.description ? `<p class="texte">${echapper(s.description)}</p>` : '';
  const exercices = htmlExercices(s);
  // Pas d'exercice : la consigne tient en une phrase, inutile de la replier
  if (!exercices && s.type !== 'test') return `${visible}${description ? `<p class="discret">${echapper(s.description)}</p>` : ''}`;
  const noms = nomsExercices(s, date);
  return visible + htmlPli(`${date}|seance`, `Voir le détail${noms.length ? ` · ${noms.length} exercice${noms.length > 1 ? 's' : ''}` : ''}`,
    noms.join(', ') || s.description || '', `<div class="detail-seance">${description}${s.type === 'test' ? htmlExplicationTest(s) : ''}${exercices}</div>`);
}

// Une ligne de réel : « Fait comme prévu », « Footing 45 min · 8,1 km · 5:33 / km »…
function texteReel(r) {
  if (r.statut === 'pas-faite') return 'Pas faite';
  const morceaux = [];
  const nom = r.statut === 'fait' ? 'Fait comme prévu'
    : r.source === 'whoop' && r.whoop && r.type !== 'fractionne' ? nomSportWhoop(r.whoop.sport)
    : (TYPES_REELS[r.type] || {}).nom || 'Séance';
  if (r.type === 'muscu' && r.zone && r.statut !== 'fait') morceaux.push({ haut: 'haut du corps', bas: 'bas du corps', complet: 'tout le corps' }[r.zone]);
  if (r.duree) morceaux.push(`${r.duree} min`);
  if (r.distance) morceaux.push(`${fmt(r.distance, r.distance % 1 ? 1 : 0)} km`);
  const allure = r.allure || allureDe(r.duree, r.distance);
  if (allure && (TYPES_REELS[r.type] || {}).course) morceaux.push(texteAllure(allure));
  if (r.resultats && r.resultats.distance) morceaux.push(`test : ${fmt(r.resultats.distance, 2)} km en 20 min (${texteAllure(allureDe(20, r.resultats.distance))})`);
  if (r.whoop) {
    if (r.whoop.kcal) morceaux.push(`${fmt(r.whoop.kcal)} kcal`);
    if (r.whoop.fcMoy) morceaux.push(`FC moy. ${r.whoop.fcMoy}`);
  }
  const debut = r.source === 'whoop' ? (r.statut === 'autre' ? 'Autre chose (Whoop) : ' : r.statut === 'ajoutee' ? 'En plus (Whoop) : ' : 'Whoop : ') : r.statut === 'autre' ? 'Autre chose : ' : r.statut === 'ajoutee' ? 'Ajoutée : ' : '';
  return `${debut}${nom}${morceaux.length ? ` · ${morceaux.join(' · ')}` : ''}`;
}

// Marche, petite activité Whoop : une simple ligne, sans ressenti ni bouton
function htmlActivites(date) {
  const liste = activitesDuJour(date);
  if (!liste.length) return '';
  return `<div class="activites-jour">Activité${liste.length > 1 ? 's' : ''} du jour : ${liste.map((a) => echapper([
    nomSportWhoop(a.whoop.sport), a.duree ? `${a.duree} min` : '', a.whoop.kcal ? `${fmt(a.whoop.kcal)} kcal` : ''
  ].filter(Boolean).join(' · '))).join('<br>')}</div>`;
}

function htmlReels(date) {
  const reels = seancesDuJour(date);
  if (!reels.length) return '';
  return `<div class="liste reels">${reels.map((r) => {
    const [nom, ...infos] = texteReel(r).split(' · '); // le nom en grand, les chiffres dessous en gris
    const details = [
      r.series ? texteCochees(Object.values(r.series).flat().filter((x) => x.fait).length, (prevuDe(r) || {}).mode === 'poids') : '',
      r.repsTenues !== undefined ? (r.repsTenues ? 'Toutes les répétitions tenues' : 'Pas toutes les répétitions tenues') : '',
      ...Object.entries(r.charges || {}).map(([id, c]) => `${(EXERCICES[id] || {}).nom || id} : ${fmt(c.kg, c.kg % 1 ? 1 : 0)} kg × ${c.reps}`)
    ].filter(Boolean);
    return `
    <div class="reel" data-reel="${r.id}">
      <div class="titre-ligne">
        <span class="${r.statut === 'pas-faite' ? 'discret' : 'fort'}">${echapper(nom)}</span>
        <button class="lien" type="button" data-action="annuler-reel">Annuler</button>
      </div>
      ${infos.length ? `<div class="discret">${echapper(infos.join(' · '))}</div>` : ''}
      ${(r.records || []).map((x) => `<div class="record">Record : ${echapper(x)}</div>`).join('')}
      ${r.douleur ? `<div class="discret">Douleur : ${echapper((ZONES_DOULEUR[r.douleur.zone] || {}).nom || '')}${r.douleur.levee ? ' (passée)' : ''}</div>` : ''}
      ${r.motCoach ? `<div class="discret">Coach : ${echapper(r.motCoach)}</div>` : ''}
      ${r.source === 'whoop' && r.statut === 'autre' ? '<button class="lien gauche-lien" type="button" data-action="en-plus">Ce n’était pas ma séance prévue</button>' : ''}
      ${seanceRealisee(r) ? `
      <div class="ressenti" role="group" aria-label="Ressenti">
        <span class="discret">Ressenti</span>
        ${Object.entries(RESSENTIS).map(([cle, texte]) => `<button type="button" data-ressenti="${cle}" aria-pressed="${r.ressenti === cle}">${texte}</button>`).join('')}
      </div>` : ''}
      ${seanceRealisee(r) && r.type === 'muscu' && exercicesACharger(r).length ? `<button class="lien gauche-lien" type="button" data-action="charges">${r.charges ? 'Modifier mes charges' : 'Noter mes charges'}</button>` : ''}
      ${details.length ? htmlPli(`reel|${r.id}`, 'Voir ce que j’ai noté', details.join(', '), `<div class="notes-reel">${details.map((x) => `<div>${echapper(x)}</div>`).join('')}</div>`) : ''}
    </div>`;
  }).join('')}</div>`;
}

const ecranSport = {
  html() {
    const r = reglagesSport();
    if (!r) {
      return `
        <div class="sobre">
        <header class="auj-haut"><h1>Sport</h1>${boutonProfil()}</header>
        <section class="carte">
          <h2 class="grand">Ta semaine de sport</h2>
          <p class="texte">L’appli construit ta semaine toute seule. Commence par quelques réglages.</p>
          <a class="bouton" href="#sport-reglages">Régler mon sport</a>
        </section>
        </div>`;
    }
    const auj = cleDuJour();
    const lundi = ajouterJours(lundiDe(auj), 7 * decalageSport);
    const plan = planDeLaSemaine(lundi);
    const jours = joursDeLaSemaine(lundi);
    if (!jourSportChoisi || !jours.includes(jourSportChoisi)) jourSportChoisi = jours.includes(auj) ? auj : lundi;
    const d = jourSportChoisi;
    appliquerChoixRecup(plan, d); // récupération Whoop basse : la version légère choisie
    const prevu = plan.jours[d];
    const reels = seancesDuJour(d);
    const proposition = decalageSport === 0 ? propositionNiveau() : null;
    const lettres = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

    const bandeau = jours.map((j, i) => {
      const s = plan.jours[j];
      const rl = seancesDuJour(j);
      const marque = rl.some((x) => x.statut === 'pas-faite') && !rl.some(seanceRealisee) ? '✕' : rl.length ? '✓' : '';
      return `
        <button type="button" class="jour-sport${j === d ? ' choisi' : ''}${j === auj ? ' aujourdhui' : ''}${s && s.intensite === 'intense' ? ' intense' : ''}" data-jour="${j}" aria-pressed="${j === d}" aria-label="${dateLongue(j)} : ${s ? echapper(s.titre) : 'rien de prévu'}${rl.length ? ', noté' : ''}">
          <span class="lettre">${lettres[i]}</span>
          <span class="numero">${Number(j.slice(8))}</span>
          <span class="type">${libelleReel(rl, s)}</span>
          <span class="marque" aria-hidden="true">${marque}</span>
        </button>`;
    }).join('');

    const tournois = jours.map((j, i) => `
      <label><input type="checkbox" data-tournoi="${j}" ${estTournoi(j) ? 'checked' : ''} ${j < auj ? 'disabled' : ''}>${lettres[i]}</label>`).join('');

    const passe = d <= auj;
    const dejaNote = reels.some((x) => x.statut !== 'ajoutee');
    const enCours = prevu && prevu.type === 'muscu' && brouillonSeance(prevu);
    const estCourse = prevu && prevu.type === 'cardio' && prevu.sorte !== 'agilite';
    // Un seul bouton principal, les autres choix en liens discrets
    const lien = (action, nom) => `<button class="lien-discret" type="button" data-action="${action}">${nom}</button>`;
    const avecBouton = prevu && (prevu.type === 'muscu' || estCourse);
    const actions = prevu && prevu.type !== 'repos' && passe && !dejaNote ? `
        ${prevu.type === 'muscu' ? `<button class="bouton" type="button" data-action="commencer">${enCours ? 'Reprendre la séance' : 'Commencer'}</button>` : ''}
        ${estCourse ? '<button class="bouton" type="button" data-action="course">Noter ma séance</button>' : ''}
        ${avecBouton ? '' : '<button class="bouton" type="button" data-action="fait">Fait comme prévu</button>'}
        <div class="liens-discrets">
          ${avecBouton ? lien('fait', 'Fait comme prévu') : ''}
          ${htmlVersionLegere(plan, d)}
          ${lien('autre', 'J’ai fait autre chose')}
          ${lien('pas-faite', 'Pas faite')}
        </div>` : '';

    return `
      <div id="ecran-sport" class="sobre">
        <header class="auj-haut"><h1>Sport</h1>${boutonProfil()}</header>

        ${proposition ? `
        <section class="carte">
          <div class="auj-ligne"><h2 class="grand">Passer au niveau supérieur ?</h2>${boutonInfo('Pourquoi ce niveau ?', `Tes séances de ${proposition.discipline === 'muscu' ? 'muscu' : 'course'} sont notées faciles depuis 3 semaines. Tu peux passer de « ${NIVEAUX_SPORT[proposition.actuel].nom} » à « ${NIVEAUX_SPORT[proposition.suivant].nom} » : ${NIVEAUX_SPORT[proposition.suivant].detail.toLowerCase()}.`)}</div>
          <div class="discret">${proposition.discipline === 'muscu' ? 'Muscu' : 'Course'} : ${NIVEAUX_SPORT[proposition.suivant].nom}</div>
          <button class="bouton" type="button" data-action="niveau-accepter" data-discipline="${proposition.discipline}">Passer au niveau</button>
          <button class="lien-discret" type="button" data-action="niveau-plus-tard" data-discipline="${proposition.discipline}">Plus tard</button>
        </section>` : ''}

        <div class="choix-semaine">
          <button class="lien" type="button" data-semaine="-1" aria-label="Semaine précédente">‹</button>
          <span>Du ${dateCourte(lundi)} au ${dateCourte(ajouterJours(lundi, 6))}</span>
          <button class="lien" type="button" data-semaine="1" aria-label="Semaine suivante" ${decalageSport >= 1 ? 'disabled' : ''}>›</button>
        </div>

        <div class="bandeau-semaine">${bandeau}</div>

        ${plan.allegee ? `<div class="titre-info discret"><span>${{ reprise: 'Semaine de reprise', maintien: 'Semaine de maintien' }[plan.allegee] || 'Semaine allégée'}</span>${boutonInfo('Semaine plus légère', {
          reprise: 'Semaine de reprise après ta pause : une séance de moins, et des séances de muscu plus courtes.',
          maintien: 'Semaine de maintien entre deux phases : une séance de moins, et des séances de muscu plus courtes.'
        }[plan.allegee] || 'Tu as noté plusieurs séances « dures » la semaine dernière. Une séance de moins pour bien récupérer.')}</div>` : ''}
        ${douleursActives(d).map((x) => `
        <section class="carte">
          <div class="auj-ligne"><h2 class="grand">Douleur ${ZONES_DOULEUR[x.zone].texte}</h2>${boutonInfo('Douleur notée', `Notée le ${dateCourte(x.date)} : les exercices qui sollicitent cette zone sont retirés jusqu’au ${dateCourte(ajouterJours(x.date, JOURS_DOULEUR))}, et les charges n’augmentent pas.`)}</div>
          <div class="discret">Ne t’entraîne pas sur une douleur. Si elle dure plus de quelques jours, consulte un médecin ou un kiné.</div>
          <button class="lien-discret" type="button" data-action="douleur-passee" data-seance="${x.seanceId}">La douleur est passée</button>
        </section>`).join('')}

        <section class="carte seance-du-jour">
          <div class="discret">${dateLongue(d)}</div>
          ${htmlPrevuHaut(prevu)}
          ${htmlReels(d)}
          ${htmlActivites(d)}
          ${actions}
          ${htmlPrevuDetail(prevu, d)}
        </section>

        ${passe ? `<div class="liens-discrets titre-info">
          <button class="lien-discret" type="button" data-action="ajouter">Ajouter une séance non prévue</button>
          ${boutonInfo('Ce que tu as vraiment fait', 'Ce que tu as vraiment fait compte pour tes statistiques et tes allures. Quand tu notes autre chose que le prévu, la suite de la semaine se réorganise.')}
        </div>` : ''}

        <section class="carte">
          ${htmlPli('tournois', 'Tournois de padel', jours.filter(estTournoi).map((j) => dateLongue(j)).join(', ') || 'Aucun cette semaine', `
          <p class="discret">Touche les jours où tu joues un tournoi : le reste de la semaine se réorganise autour.</p>
          <div class="pastilles jours" role="group" aria-label="Jours de tournoi de padel">${tournois}</div>`)}
        </section>
      </div>`;
  },

  brancher() {
    const zone = document.getElementById('ecran-sport');
    if (!zone) return;
    const auj = cleDuJour();
    if (jourSportChoisi) brancherVersionLegere(planDeLaSemaine(lundiDe(jourSportChoisi)), jourSportChoisi);

    zone.addEventListener('change', (e) => {
      const date = e.target.dataset.tournoi;
      if (!date) return;
      etat.tournois = (etat.tournois || []).filter((t) => t !== date);
      if (e.target.checked) etat.tournois.push(date);
      etat.tournois.sort();
      reorganiser(lundiDe(date)); // le reste de la semaine se réorganise
      sauver();
      afficher();
    });

    zone.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.jour) { jourSportChoisi = b.dataset.jour; afficher(); return; }
      if (b.dataset.semaine) { decalageSport = Math.max(-8, Math.min(1, decalageSport + Number(b.dataset.semaine))); jourSportChoisi = null; afficher(); return; }
      const d = jourSportChoisi;
      const plan = etat.plansSport[lundiDe(d)];
      const prevu = plan && plan.jours[d];
      const reelId = b.closest('[data-reel]') && b.closest('[data-reel]').dataset.reel;

      if (b.dataset.ressenti) {
        const r = etat.seances.find((x) => x.id === reelId);
        r.ressenti = r.ressenti === b.dataset.ressenti ? null : b.dataset.ressenti;
        // L'adaptation des séances suivantes se recalcule avec ce ressenti
        reorganiser(lundiDe(d));
        sauver();
        afficher();
        return;
      }
      switch (b.dataset.action) {
        case 'fait':
          if (prevu.type === 'test') return ouvrirResultatsTest(prevu, d);
          return ouvrirFinSimple(d, prevu);
        case 'commencer':
          return ouvrirSeanceEnCours(d, prevu);
        case 'course':
          return ouvrirCourse(d, prevu);
        case 'douleur-passee': {
          const s = etat.seances.find((x) => x.id === b.dataset.seance);
          if (s && s.douleur) s.douleur.levee = auj;
          reorganiser(lundiDe(d));
          sauver();
          afficher();
          return;
        }
        case 'pas-faite':
          return noterSeance({ date: d, statut: 'pas-faite', type: prevu.type, planId: prevu.id });
        case 'autre':
          return ouvrirFormulaireReel(d, 'autre', prevu);
        case 'ajouter':
          return ouvrirFormulaireReel(d <= auj ? d : auj, 'ajoutee', null);
        case 'charges':
          return ouvrirCharges(etat.seances.find((x) => x.id === reelId));
        case 'annuler-reel':
          if (!await demander('Annuler cette séance ?', 'Ce qui a été noté sera effacé, et la suite de la semaine se réorganisera.', { oui: 'Effacer', non: 'Garder', danger: true })) return;
          {
            const s = etat.seances.find((x) => x.id === reelId);
            // Une séance venue de Whoop : on retient qu'elle est annulée, sinon elle reviendrait à la prochaine synchro
            if (s && s.source === 'whoop' && s.whoop) etat.profil.whoopIgnorees = (etat.profil.whoopIgnorees || []).concat([s.whoop.id]).slice(-100);
          }
          etat.seances = etat.seances.filter((x) => x.id !== reelId);
          remplirPrevu(d);
          reorganiser(lundiDe(d));
          sauver();
          afficher();
          return;
        case 'en-plus': {
          // Une marche ou autre activité Whoop en plus : la séance prévue reste à faire
          const s = etat.seances.find((x) => x.id === reelId);
          s.enPlus = true;
          s.statut = 'ajoutee';
          delete s.planId;
          remplirPrevu(d);
          reorganiser(lundiDe(d));
          sauver();
          afficher();
          return;
        }
        case 'niveau-accepter': {
          const p = propositionNiveau();
          etat.profil.sportReglages[p.cle] = p.suivant;
          reorganiser();
          sauver();
          afficher();
          return;
        }
        case 'niveau-plus-tard': {
          const r = etat.profil.sportReglages;
          r.propositionVue = { ...(r.propositionVue || {}), [b.dataset.discipline]: auj };
          sauver();
          afficher();
          return;
        }
      }
    });
  }
};

// Enregistre le réel, puis réorganise le reste de la semaine
function noterSeance(donnees) {
  const avant = donnees.statut === 'fait' ? null : photoPlan();
  etat.seances = etat.seances || [];
  const seance = { id: nouvelId(), ...donnees };
  etat.seances.push(seance);
  majReferencesDepuis(seance); // les références se mettent à jour toutes seules
  reorganiser(lundiDe(donnees.date));
  sauver();
  document.getElementById('feuille').close();
  afficher();
  if (avant) montrerReorganisation(avant);
  motApresSeance(seance); // js/coach.js
}
// Le message qui dit ce qui a changé dans la suite de la semaine
function montrerReorganisation(avant) {
  const changements = changementsPlan(avant);
  if (!changements.length) return informer('C’est noté', 'La suite de ta semaine reste la même : elle convient toujours après cette séance.');
  return informer('Semaine réorganisée', changements.map((c) => `${dateLongue(c.date)} : ${c.apres}\n(au lieu de : ${c.avant})`).join('\n\n'));
}

// ----- Le panneau « J'ai fait autre chose » / « Ajouter une séance » -----
function ouvrirFormulaireReel(date, statut, prevu) {
  const feuille = document.getElementById('feuille');
  const auj = cleDuJour();
  const lundi = lundiDe(date);
  const jours = joursDeLaSemaine(lundi).filter((j) => j <= auj);
  feuille.innerHTML = `
    <div class="feuille-haut">
      <div class="titre-ligne" style="align-items: center">
        <h2 class="grand" id="feuille-titre">${statut === 'ajoutee' ? 'Ajouter une séance' : 'Ce que tu as fait'}</h2>
        <button class="icone droite" type="button" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
      </div>
      ${prevu ? `<p class="discret">Prévu : ${echapper(prevu.titre)}${prevu.duree ? `, ${prevu.duree} min` : ''}</p>` : ''}
    </div>
    <form class="feuille-corps formulaire-reel" id="form-reel" novalidate>
      ${statut === 'ajoutee' ? `
      <label class="champ">Jour
        <select class="saisie" name="date">${jours.map((j) => `<option value="${j}" ${j === date ? 'selected' : ''}>${dateLongue(j)}</option>`).join('')}</select>
      </label>` : ''}
      <fieldset class="champ"><legend>Type de séance</legend>
        <div class="pastilles">${Object.entries(TYPES_REELS).map(([cle, t], i) => `
          <label><input type="radio" name="type" value="${cle}" ${i === 0 ? 'checked' : ''}>${t.nom}</label>`).join('')}</div>
      </fieldset>
      <fieldset class="champ masque" id="bloc-zone"><legend>Zone travaillée</legend>
        <div class="segments">
          <label><input type="radio" name="zone" value="haut">Haut</label>
          <label><input type="radio" name="zone" value="bas">Bas</label>
          <label><input type="radio" name="zone" value="complet" checked>Tout le corps</label>
        </div>
      </fieldset>
      <label class="champ">Durée
        <span class="avec-unite"><input class="saisie" name="duree" inputmode="numeric" placeholder="45"><span class="unite">min</span></span>
      </label>
      <div class="champ-ligne" id="bloc-course">
        <label class="champ"><span>Distance <span class="discret">(facultatif)</span></span>
          <span class="avec-unite"><input class="saisie" name="distance" inputmode="decimal" placeholder="8,2"><span class="unite">km</span></span>
        </label>
        <label class="champ"><span>Allure <span class="discret">(facultatif)</span></span>
          <span class="avec-unite"><input class="saisie" name="allure" inputmode="text" placeholder="5:30"><span class="unite">/ km</span></span>
        </label>
      </div>
      ${htmlFinSeance()}
      <div class="erreurs" id="erreur-reel" role="alert"></div>
      <button class="bouton" type="submit">Enregistrer</button>
    </form>`;
  feuille.showModal();
  feuille.querySelector('[data-fermer]').addEventListener('click', () => feuille.close());
  const form = document.getElementById('form-reel');
  brancherFinSeance(form);
  const majBlocs = () => {
    const type = form.type.value;
    document.getElementById('bloc-zone').classList.toggle('masque', type !== 'muscu');
    document.getElementById('bloc-course').classList.toggle('masque', !['footing', 'fractionne', 'velo', 'autre'].includes(type));
  };
  form.addEventListener('change', majBlocs);
  majBlocs();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const erreur = document.getElementById('erreur-reel');
    const duree = lireNombre(form.duree.value);
    const distance = lireNombre(form.distance.value);
    const allureTexte = form.allure.value.trim();
    const allure = allureTexte ? lireAllure(allureTexte) : null;
    if (!duree || duree < 1 || duree > 600) { erreur.textContent = 'Indique la durée en minutes.'; return; }
    if (form.distance.value && (!distance || distance <= 0 || distance > 300)) { erreur.textContent = 'La distance doit être en km, par exemple 8,2.'; return; }
    if (allureTexte && !allure) { erreur.textContent = 'Écris l’allure en minutes et secondes, par exemple 5:30.'; return; }
    const fin = lireFinSeance(form);
    if (fin.erreur) { erreur.textContent = fin.erreur; return; }
    const type = form.type.value;
    noterSeance({
      date: form.date ? form.date.value : date, statut, type, duree: Math.round(duree),
      ...(type === 'muscu' ? { zone: form.zone.value } : {}),
      ...(distance ? { distance: Math.round(distance * 100) / 100 } : {}),
      ...(allure ? { allure } : (distance ? { allure: allureDe(duree, distance) } : {})),
      ...fin,
      ...(prevu ? { planId: prevu.id } : {})
    });
  });
}

// ----- Le panneau « Noter mes charges » (séance de muscu) -----
// Les charges notées deviennent tes références : les séances suivantes en tiennent compte.
// Les exercices avec une charge à noter (aucun pour un circuit au poids du corps : le bouton est alors caché)
function exercicesACharger(reel) {
  const plan = etat.plansSport && etat.plansSport[lundiDe(reel.date)];
  const prevu = plan && plan.jours[reel.date];
  if (prevu && prevu.mode === 'poids') return [];
  const source = prevu && prevu.type === 'muscu' ? prevu.exercices : EXERCICES_REFERENCE.map((id) => ({ id, reps: '8' }));
  return source.map((e) => ({ e, v: exercicePourAffichage(e.id) }))
    .filter(({ e, v }) => v && v.lieu === 'salle' && v.id === e.id && ['haut', 'bas'].includes(EXERCICES[e.id].cat));
}
function ouvrirCharges(reel) {
  const feuille = document.getElementById('feuille');
  const lignes = exercicesACharger(reel);
  if (!lignes.length) return;
  const plan = etat.plansSport && etat.plansSport[lundiDe(reel.date)];
  const prevu = plan && plan.jours[reel.date];
  const deja = reel.charges || {};
  feuille.innerHTML = `
    <div class="feuille-haut">
      <div class="titre-ligne" style="align-items: center">
        <h2 class="grand" id="feuille-titre">Tes charges</h2>
        <button class="icone droite" type="button" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
      </div>
      <p class="discret">La charge de tes séries et le nombre de répétitions faites. Les charges calculées sont déjà remplies : corrige-les si tu as fait autrement.</p>
    </div>
    <form class="feuille-corps formulaire-reel" id="form-charges" novalidate>
      ${lignes.map(({ e, v }) => {
        const ca = chargeAffichee(e, v, prevu);
        const calc = ca && ca.kg;
        const kg = deja[e.id] ? deja[e.id].kg : calc;
        const reps = deja[e.id] ? deja[e.id].reps : parseInt(e.reps, 10);
        return `<div class="ligne-reference">
          <span>${echapper(v.nom)}</span>
          <span class="avec-unite"><input class="saisie" name="kg-${e.id}" inputmode="decimal" value="${kg ? String(kg).replace('.', ',') : ''}" aria-label="${echapper(v.nom)} : charge"><span class="unite">kg</span></span>
          <span aria-hidden="true">×</span>
          <input class="saisie" name="reps-${e.id}" inputmode="numeric" value="${reps || ''}" aria-label="${echapper(v.nom)} : répétitions">
        </div>`;
      }).join('')}
      <div class="erreurs" id="erreur-charges" role="alert"></div>
      <button class="bouton" type="submit">Enregistrer</button>
    </form>`;
  feuille.showModal();
  feuille.querySelector('[data-fermer]').addEventListener('click', () => feuille.close());
  document.getElementById('form-charges').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const charges = {};
    for (const { e } of lignes) {
      const kg = lireNombre(form[`kg-${e.id}`].value);
      const reps = lireNombre(form[`reps-${e.id}`].value);
      if (!form[`kg-${e.id}`].value.trim()) continue; // pas de charge notée pour cet exercice
      if (!kg || kg <= 0 || kg > 400 || !reps || reps < 1 || reps > 30) {
        document.getElementById('erreur-charges').textContent = 'Pour chaque exercice rempli, indique la charge (kg) et les répétitions (1 à 30).';
        return;
      }
      charges[e.id] = { kg, reps: Math.round(reps) };
    }
    reel.charges = Object.keys(charges).length ? charges : undefined;
    majReferencesDepuis(reel);
    sauver();
    feuille.close();
    afficher();
  });
}

// ----- Le panneau des résultats de la séance test -----
function ouvrirResultatsTest(prevu, date) {
  const feuille = document.getElementById('feuille');
  const apprentissage = prevu.variante === 'apprentissage';
  const lignes = prevu.exercices.map((e) => ({ e, v: exercicePourAffichage(e.id) })).filter((x) => x.v);
  const champ = ({ e, v }) => {
    const gainage = EXERCICES[e.id].cat === 'gainage';
    const charge = v.lieu === 'salle' && !gainage;
    const unite = charge ? 'kg' : gainage ? 's' : 'rép.';
    const aide = charge ? (apprentissage ? 'charge utilisée' : 'charge pour 8 rép., 2 en réserve') : gainage ? 'durée tenue' : 'en 1 minute';
    return `<label class="champ"><span>${echapper(v.nom)} <span class="discret">(${aide})</span></span>
      <span class="avec-unite"><input class="saisie" name="${charge ? 'kg' : 'reps'}-${e.id}" inputmode="decimal"><span class="unite">${unite}</span></span></label>`;
  };
  feuille.innerHTML = `
    <div class="feuille-haut">
      <div class="titre-ligne" style="align-items: center">
        <h2 class="grand" id="feuille-titre">Tes résultats</h2>
        <button class="icone droite" type="button" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
      </div>
      <p class="discret">Ils fixent ton point de départ. Laisse vide ce que tu n’as pas fait.</p>
    </div>
    <form class="feuille-corps formulaire-reel" id="form-test" novalidate>
      ${prevu.footing ? `<label class="champ"><span>Distance en 20 minutes</span>
        <span class="avec-unite"><input class="saisie" name="distance" inputmode="decimal" placeholder="3,8"><span class="unite">km</span></span></label>` : ''}
      ${lignes.map(champ).join('')}
      ${htmlFinSeance()}
      <div class="erreurs" id="erreur-test" role="alert"></div>
      <button class="bouton" type="submit">Enregistrer</button>
    </form>`;
  feuille.showModal();
  feuille.querySelector('[data-fermer]').addEventListener('click', () => feuille.close());
  const form = document.getElementById('form-test');
  brancherFinSeance(form);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const erreur = document.getElementById('erreur-test');
    const resultats = { charges: {}, reps: {} };
    if (form.distance && form.distance.value) {
      const km = lireNombre(form.distance.value);
      if (!km || km < 0.5 || km > 10) { erreur.textContent = 'La distance en 20 minutes doit être entre 0,5 et 10 km.'; return; }
      resultats.distance = Math.round(km * 100) / 100;
    }
    for (const { e } of lignes) {
      const champKg = form[`kg-${e.id}`];
      const champReps = form[`reps-${e.id}`];
      const valeur = lireNombre((champKg || champReps).value);
      if ((champKg || champReps).value && (!valeur || valeur <= 0 || valeur > 400)) { erreur.textContent = 'Vérifie les nombres saisis.'; return; }
      if (!valeur) continue;
      if (champKg) resultats[apprentissage ? 'chargesApprentissage' : 'charges'] = { ...(resultats[apprentissage ? 'chargesApprentissage' : 'charges'] || {}), [e.id]: valeur };
      else resultats.reps[e.id] = Math.round(valeur);
    }
    const fin = lireFinSeance(form);
    if (fin.erreur) { erreur.textContent = fin.erreur; return; }
    noterSeance({
      date, statut: 'fait', type: 'test', variante: prevu.variante, duree: prevu.duree, planId: prevu.id, resultats,
      ...fin
    });
  });
}

// ============================================================
// Les réglages du sport (depuis le Profil ou l'écran Sport)
// ============================================================
const ecranReglagesSport = {
  html() {
    const p = etat.profil;
    const r = p.sportReglages || {
      seances: Math.max(3, (p.jours || []).length), lieux: ['salle', 'dehors'], exclus: [],
      niveauMuscu: 'pratique', niveauCourse: 'pratique'
    };
    const exclus = new Set(r.exclus || []);
    const groupes = Object.entries(CATEGORIES_EXERCICES).map(([cat, nom]) => {
      const liste = EXERCICES_LISTE.filter((e) => e.cat === cat);
      const nb = liste.filter((e) => exclus.has(e.id)).length;
      return `
        <details class="groupe-exclus">
          <summary><span>${nom}</span><span class="discret">${nb ? `${nb} bloqué${nb > 1 ? 's' : ''}` : ''}</span></summary>
          <div class="cases">${liste.map((e) => `
            <label class="case"><input type="checkbox" name="exclus" value="${e.id}" ${exclus.has(e.id) ? 'checked' : ''}><span>${echapper(e.nom)}</span></label>`).join('')}</div>
        </details>`;
    }).join('');

    return `
      <header class="entete" style="justify-content: flex-start; gap: 4px">
        <a class="icone gauche" href="${p.sportReglages ? '#profil' : '#sport'}" aria-label="Retour">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 4L7 11l6.5 7"/></svg>
        </a>
        <h1>Mon sport</h1>
      </header>
      <form class="formulaire-sport" id="form-sport" novalidate>
        <section>
          <h2>Séances par semaine</h2>
          <div class="segments">${[2, 3, 4, 5, 6, 7].map((n) => `<label><input type="radio" name="seances" value="${n}" ${n === r.seances ? 'checked' : ''}>${n}</label>`).join('')}</div>
          <p class="discret">Les tournois de padel comptent comme des séances. Les jours de récupération deviennent des séances légères pour garder ce nombre.</p>
        </section>
        <section>
          <h2>Matériel disponible</h2>
          <div class="cases">${Object.entries(LIEUX).map(([cle, l]) => `
            <label class="case"><input type="checkbox" name="lieux" value="${cle}" ${r.lieux.includes(cle) ? 'checked' : ''}><span><span class="nom">${l.nom}</span><span class="detail">${l.detail}</span></span></label>`).join('')}</div>
          <p class="discret">Tu peux le changer à tout moment : les exercices sont remplacés par leurs équivalents.</p>
        </section>
        <section>
          <h2>Niveau en muscu</h2>
          ${htmlChoix('niveauMuscu', NIVEAUX_SPORT, r.niveauMuscu)}
        </section>
        <section>
          <h2>Niveau en course</h2>
          ${htmlChoix('niveauCourse', NIVEAUX_SPORT, r.niveauCourse)}
        </section>
        <section>
          <h2>Tes préférences d’entraînement</h2>
          <p class="discret">Plus de séances de ce que tu aimes. Ce que tu n’aimes pas trop reste au minimum utile, en version courte.</p>
          ${htmlPreferences(p.preferencesSport || {})}
        </section>
        ${htmlReferences(r)}
        <section>
          <h2>Exercices que tu ne veux pas ou ne peux pas faire</h2>
          <p class="discret">Ils ne te seront jamais proposés : l’appli les remplace par un exercice proche.</p>
          ${groupes}
        </section>
        <div class="erreurs" id="erreur-sport" role="alert"></div>
        <button class="bouton" type="submit">Enregistrer</button>
      </form>`;
  },

  brancher() {
    const form = document.getElementById('form-sport');
    // « Tu connais déjà tes références ? » : on montre les champs, et l'aperçu des calculs
    const majReferences = () => {
      document.getElementById('bloc-references').classList.toggle('masque', form.connait.value !== 'oui');
      document.getElementById('apercu-references').innerHTML = htmlApercuReferences(lireReferences(form).valeurs, form.niveauMuscu.value);
    };
    form.addEventListener('input', majReferences);
    form.addEventListener('change', majReferences);
    majReferences();
    form.addEventListener('change', (e) => {
      if (e.target.name !== 'exclus') return;
      const groupe = e.target.closest('details');
      const nb = groupe.querySelectorAll('input:checked').length;
      groupe.querySelector('summary .discret').textContent = nb ? `${nb} bloqué${nb > 1 ? 's' : ''}` : '';
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = new FormData(form);
      const lieux = d.getAll('lieux');
      if (!lieux.length) { document.getElementById('erreur-sport').textContent = 'Choisis au moins un lieu.'; return; }
      const lues = lireReferences(form);
      if (form.connait.value === 'oui' && lues.erreur) { document.getElementById('erreur-sport').textContent = lues.erreur; return; }
      etat.profil.preferencesSport = lirePreferences(form);
      const ancien = etat.profil.sportReglages;
      etat.profil.sportReglages = {
        ...(ancien || {}),
        seances: Number(d.get('seances')),
        lieux,
        niveauMuscu: d.get('niveauMuscu'),
        niveauCourse: d.get('niveauCourse'),
        exclus: d.getAll('exclus'),
        debut: (ancien && ancien.debut) || cleDuJour(),
        connait: form.connait.value === 'oui'
      };
      if (form.connait.value === 'oui') enregistrerReferences(etat.profil.sportReglages, lues.valeurs);
      // Nombre de séances, niveaux, matériel : la suite de la semaine est reconstruite
      reorganiser();
      sauver();
      location.hash = '#sport';
    });
  }
};


// ----- « Tu connais déjà tes références ? » -----
function htmlReferences(r) {
  const refs = r.references || { course: {}, muscu: {} };
  const c = refs.course || {};
  const m = refs.muscu || {};
  const connait = r.connait !== undefined ? r.connait : !!(c.facile || c.temps5 || c.temps10 || EXERCICES_REFERENCE.some((id) => m[id] && m[id].kg));
  const valeur = (v) => (v ? String(v).replace('.', ',') : '');
  const estimees = r.references !== undefined || etat.profil.sportReglages ? referenceSport().e1rm : {};
  return `
    <section>
      <h2>Tu connais déjà tes références ?</h2>
      <div class="segments">
        <label><input type="radio" name="connait" value="oui" ${connait ? 'checked' : ''}>Oui</label>
        <label><input type="radio" name="connait" value="non" ${connait ? '' : 'checked'}>Non</label>
      </div>
      <p class="discret">Si tu ne les connais pas, ou s’il en manque, l’appli prévoit une séance test, seulement pour ce qui manque. Elles se mettent ensuite à jour toutes seules avec ce que tu notes dans tes séances.</p>
      <div id="bloc-references" class="references">
        <h3>Course</h3>
        <label class="champ">Allure en footing facile
          <span class="avec-unite"><input class="saisie" name="ref-facile" inputmode="text" placeholder="5:45" value="${c.facile ? texteAllure(c.facile).replace(' / km', '') : ''}"><span class="unite">/ km</span></span>
        </label>
        <p class="discret">Si tu as un temps récent en course (facultatif) :</p>
        <div class="champ-ligne">
          <label class="champ"><span>Temps sur 5 km</span>
            <input class="saisie" name="ref-temps5" inputmode="text" placeholder="25:30" value="${texteDuree(c.temps5)}"></label>
          <label class="champ"><span>Temps sur 10 km</span>
            <input class="saisie" name="ref-temps10" inputmode="text" placeholder="52:40" value="${texteDuree(c.temps10)}"></label>
        </div>
        <h3>Muscu</h3>
        <p class="discret">La charge et le nombre de répétitions que tu fais, par exemple 70 kg × 8. Remplis seulement ceux que tu connais.</p>
        ${EXERCICES_REFERENCE.map((id) => {
          const nom = EXERCICES[id].nom + (/halt[eè]re/i.test(EXERCICES[id].nom) ? ' (un haltère)' : '');
          // Sinon, la valeur estimée (séance test, progression) ramenée à 8 répétitions
          const rm = estimees[id];
          const e = m[id] && m[id].kg ? m[id] : rm ? { kg: Math.round(rm / (1 + 8 / 30) / 2.5) * 2.5, reps: 8 } : null;
          return `<div class="ligne-reference">
            <span>${echapper(nom)}</span>
            <span class="avec-unite"><input class="saisie" name="ref-kg-${id}" inputmode="decimal" value="${e ? valeur(e.kg) : ''}" aria-label="${echapper(nom)} : charge"><span class="unite">kg</span></span>
            <span aria-hidden="true">×</span>
            <input class="saisie" name="ref-reps-${id}" inputmode="numeric" value="${e ? e.reps : ''}" aria-label="${echapper(nom)} : répétitions">
          </div>`;
        }).join('')}
        <div class="apercu-references" id="apercu-references" aria-live="polite"></div>
      </div>
    </section>`;
}

// Lit le formulaire des références ; renvoie les valeurs et la première erreur trouvée
function lireReferences(form) {
  const valeurs = { course: {}, muscu: {} };
  let erreur = null;
  const facile = form['ref-facile'].value.trim();
  if (facile) {
    const a = lireAllure(facile);
    if (!a || a < 150 || a > 720) erreur = erreur || 'L’allure facile s’écrit en minutes et secondes par km, par exemple 5:45.';
    else valeurs.course.facile = a;
  }
  [['temps5', 5, 720, 3600], ['temps10', 10, 1500, 7200]].forEach(([cle, km, min, max]) => {
    const t = form[`ref-${cle}`].value.trim();
    if (!t) return;
    const sec = lireDuree(t);
    if (!sec || sec < min || sec > max) erreur = erreur || `Le temps sur ${km} km s’écrit en minutes et secondes, par exemple ${km === 5 ? '25:30' : '52:40 ou 1:02:40'}.`;
    else valeurs.course[cle] = sec;
  });
  EXERCICES_REFERENCE.forEach((id) => {
    const kgTexte = form[`ref-kg-${id}`].value.trim();
    const repsTexte = form[`ref-reps-${id}`].value.trim();
    if (!kgTexte && !repsTexte) return;
    const kg = lireNombre(kgTexte), reps = lireNombre(repsTexte);
    if (!kg || kg <= 0 || kg > 400 || !reps || reps < 1 || reps > 30) erreur = erreur || `${EXERCICES[id].nom} : indique la charge en kg et le nombre de répétitions (1 à 30).`;
    else valeurs.muscu[id] = { kg, reps: Math.round(reps) };
  });
  return { valeurs, erreur };
}

// Ce que l'appli calcule avec ces références (aperçu en direct)
function htmlApercuReferences(v, niveauMuscu) {
  const c = v.course;
  const p5 = c.temps5 ? c.temps5 / 5 : c.temps10 ? c.temps10 / 10 / 1.0425 : c.facile ? c.facile / 1.25 : null;
  const lignes = [];
  if (p5) {
    const a = alluresDepuis5km(p5, c.facile);
    lignes.push(`Allures : facile <b>${texteAllure(a.facile)}</b> · seuil <b>${texteAllure(a.seuil)}</b> · fractionné <b>${texteAllure(a.fractionne)}</b>`);
  }
  const reps = VOLUME_MUSCU[niveauMuscu || 'pratique'];
  Object.entries(v.muscu).forEach(([id, m]) => {
    const rm = unRM(m.kg, m.reps);
    const cible = parseInt(reps.reps, 10);
    const kg = rm / (1 + (cible + 2) / 30);
    const pas = kg < 20 ? 1 : 2.5;
    const arrondi = Math.max(pas, Math.round(kg / pas) * pas);
    lignes.push(`${echapper(EXERCICES[id].nom)} : <b>${reps.series} × ${reps.reps} à ${fmt(arrondi, arrondi % 1 ? 1 : 0)} kg</b>`);
  });
  return lignes.length ? `<h3>Ce que l’appli en déduit</h3><ul>${lignes.map((l) => `<li>${l}</li>`).join('')}</ul>` : '';
}

// Enregistre les références du profil ; la date sert à savoir si une séance test est encore utile
function enregistrerReferences(r, v) {
  const refs = r.references || (r.references = { course: {}, muscu: {} });
  const auj = cleDuJour();
  const avant = JSON.stringify({ c: refs.course, m: EXERCICES_REFERENCE.map((id) => refs.muscu[id] && refs.muscu[id].kg ? [refs.muscu[id].kg, refs.muscu[id].reps] : null) });
  const course = { ...v.course };
  if (course.temps5) course.date5 = refs.course && refs.course.temps5 === course.temps5 ? refs.course.date5 : auj;
  if (course.temps10) course.date10 = refs.course && refs.course.temps10 === course.temps10 ? refs.course.date10 : auj;
  refs.course = course;
  refs.muscu = refs.muscu || {};
  EXERCICES_REFERENCE.forEach((id) => {
    const nouveau = v.muscu[id];
    const ancien = refs.muscu[id];
    if (!nouveau) { if (ancien && ancien.kg) delete refs.muscu[id]; return; }
    if (ancien && ancien.kg === nouveau.kg && ancien.reps === nouveau.reps) return; // pas changé
    refs.muscu[id] = { kg: nouveau.kg, reps: nouveau.reps, rir: 0, date: auj, source: 'profil' };
  });
  const apres = JSON.stringify({ c: refs.course, m: EXERCICES_REFERENCE.map((id) => refs.muscu[id] && refs.muscu[id].kg ? [refs.muscu[id].kg, refs.muscu[id].reps] : null) });
  if (avant !== apres) r.referencesDate = auj;
}


// ----- Préférences d'entraînement (profil, et installation) -----
function htmlPreferences(prefs) {
  return `<div class="preferences">${Object.entries(TYPES_PREF).map(([cle, nom]) => `
    <fieldset class="preference">
      <legend>${nom}</legend>
      <div class="segments">${Object.entries(NIVEAUX_PREF).map(([v, texte]) => `
        <label><input type="radio" name="pref-${cle}" value="${v}" ${(prefs[cle] || 'ok') === v ? 'checked' : ''}>${texte}</label>`).join('')}</div>
    </fieldset>`).join('')}</div>`;
}
function lirePreferences(form) {
  return Object.fromEntries(Object.keys(TYPES_PREF).map((c) => {
    const choisi = form.querySelector(`[name="pref-${c}"]:checked`);
    return [c, choisi ? choisi.value : 'ok'];
  }));
}
function textePreferences(prefs) {
  const liste = (niveau) => Object.keys(TYPES_PREF).filter((c) => (prefs[c] || 'ok') === niveau).map((c) => TYPES_PREF[c].toLowerCase());
  const aime = liste('aime'), peu = liste('pasTrop');
  return [aime.length ? `J’aime : ${aime.join(', ')}` : '', peu.length ? `Pas trop : ${peu.join(', ')}` : ''].filter(Boolean).join(' · ') || 'Tout me va';
}

// Le bloc « Sport » du Profil
function htmlResumeSport() {
  const r = reglagesSport();
  const ligne = (nom, valeur) => `<div class="ligne"><span>${nom}</span><span class="valeur">${valeur}</span></div>`;
  if (!r) {
    return `
      <section>
        <h2>Sport</h2>
        <p class="discret">Règle tes séances pour que l’appli construise ta semaine.</p>
        <a class="bouton secondaire" href="#sport-reglages">Régler mon sport</a>
      </section>`;
  }
  return `
    <section>
      <h2>Sport</h2>
      <div class="liste">
        ${ligne('Séances par semaine', r.seances)}
        ${ligne('Matériel', r.lieux.map((l) => LIEUX[l].nom).join(', '))}
        ${ligne('Niveau muscu', NIVEAUX_SPORT[r.niveauMuscu].nom)}
        ${ligne('Niveau course', NIVEAUX_SPORT[r.niveauCourse].nom)}
        ${ligne('Préférences', echapper(textePreferences(etat.profil.preferencesSport || {})))}
        ${ligne('Exercices bloqués', r.exclus.length || 'Aucun')}
        ${(() => {
          const ref = referenceSport();
          const a = ref.allures;
          return ligne('Allures', a ? `facile ${texteAllure(a.facile)}, seuil ${texteAllure(a.seuil).replace(' / km', '')}, fract. ${texteAllure(a.fractionne).replace(' / km', '')}` : 'Après la séance test')
            + ligne('Charges connues', Object.keys(ref.e1rm).length ? `${Object.keys(ref.e1rm).length} exercice${Object.keys(ref.e1rm).length > 1 ? 's' : ''}` : 'Après la séance test');
        })()}
      </div>
      <a class="bouton secondaire" href="#sport-reglages">Modifier mon sport</a>
    </section>`;
}
