// ============================================================
// coach.js : le chat avec le coach (Claude), la phrase du matin et le mot d'après séance
// ============================================================
// 1. À chaque message, l'appli envoie un court résumé de tes données à l'Edge Function « coach ».
// 2. Le coach répond un texte et, parfois, des propositions (repas, séance, pause, objectif).
// 3. L'appli vérifie chaque proposition et l'affiche avec Accepter, Modifier, Refuser.
//    Rien ne change sans ton clic, et les calories viennent toujours de Ciqual ou de tes aliments.
// L'historique est gardé dans ton compte (table coach_messages, protégée par la RLS).

const CLE_CHAT = 'coach-v1-chat'; // la copie du téléphone, pour l'afficher tout de suite
const CHAT_MAXIMUM = 60;          // messages affichés
const ICONE_BULLE = '<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 18 15h-7l-4.5 4v-4H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 4z"/><path d="M7 8h8M7 11h5"/></svg>';

function coachPossible() { return !!client && !!synchro.compte && !connexionPerdue; }
function boutonCoach() {
  return `<button class="icone bouton-coach" type="button" data-ouvrir-coach aria-label="Coach : ouvrir le chat">${ICONE_BULLE}<span>Coach</span></button>`;
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-ouvrir-coach]')) ouvrirCoach(); });

// ============================================================
// Le résumé envoyé au coach
// ============================================================
function detailSeance(s) {
  const kg = (x) => fmt(x, x % 1 ? 1 : 0);
  const morceaux = [`${s.date} : ${texteReel(s)}`];
  if (s.ressenti) morceaux.push(`ressenti ${RESSENTIS[s.ressenti].toLowerCase()}`);
  if (s.series) {
    const faites = Object.entries(s.series).map(([id, l]) => {
      const f = l.filter((x) => x.fait);
      return f.length ? `${nomExercice(id)} ${f.map((x) => `${x.kg ? `${kg(x.kg)} kg×` : ''}${x.reps}`).join(', ')}` : '';
    }).filter(Boolean);
    if (faites.length) morceaux.push(faites.join(' ; '));
  } else if (s.charges) morceaux.push(Object.entries(s.charges).map(([id, c]) => `${nomExercice(id)} ${kg(c.kg)} kg×${c.reps}`).join(' ; '));
  if (s.records && s.records.length) morceaux.push(`records : ${s.records.join(' ; ')}`);
  if (s.douleur) morceaux.push(`douleur ${(ZONES_DOULEUR[s.douleur.zone] || {}).texte || 'notée'}`);
  return morceaux.join(' | ');
}

function contexteCoach({ seance = null } = {}) {
  const auj = cleDuJour();
  const p = etat.profil;
  const plan = planDuJour();
  const L = [];
  const heure = new Date();
  L.push(`Maintenant : ${dateLongue(auj)} (${auj}), ${heure.getHours()} h ${String(heure.getMinutes()).padStart(2, '0')}.`);

  // Le profil et le plan
  const poids = poidsActuel();
  L.push('', 'PROFIL',
    `${p.sexe === 'homme' ? 'Homme' : 'Femme'}, ${p.age} ans, ${p.taille} cm. Objectif : ${OBJECTIFS[p.objectif].nom}${objectifAvecPoids(p) && p.poidsVise ? `, poids visé ${fmt(p.poidsVise, 1)} kg, rythme ${RYTHMES[p.rythme].nom.toLowerCase()}` : ' (sans poids visé)'}.`,
    `Calories du jour : ${plan.cible} kcal (dépense estimée ${plan.depense} kcal, source ${plan.source}${plan.choisie ? ', objectif choisi par la personne' : ''}). Minimum absolu : ${MINIMUM_KCAL[p.sexe]} kcal. Protéines ${plan.proteines} g, glucides ${plan.glucides} g, lipides ${plan.lipides} g.`);
  if (enPause()) L.push(`Mode pause en cours (${MOTIFS_PAUSE[p.pause.motif] || 'pause'})${p.pause.fin ? ` jusqu’au ${p.pause.fin}` : ''} : calories au maintien.`);
  else if (plan.modeCalories === 'atteint') L.push('Poids visé atteint : calories au maintien, en attendant de choisir la suite.');
  else if (plan.modeCalories !== 'normal') L.push('Période de maintien entre deux phases : calories au maintien.');
  if (enReprise()) L.push('Semaine de reprise après une pause.');
  if (parcoursActif(p)) {
    const c = chiffresPalier();
    L.push(`Phase ${numeroPhase(p)}.${c ? ` Palier ${c.numero} : ${fmt(c.cible, 1)} kg, ${c.pourcent} % atteint, reste ${fmt(c.reste, 1)} kg.` : ''}`);
  }
  const notes = p.coachNotes || {};
  L.push(`Allergies : ${notes.allergies || 'aucune indiquée'}. Aliments refusés : ${notes.refus || 'aucun indiqué'}. Écarts prévus : ${notes.ecarts || 'aucun indiqué'}.`);
  const gouts = etat.favoris.concat(etat.recents.map((r) => r.alimentId)).filter((id, i, t) => t.indexOf(id) === i)
    .map(trouverAliment).filter(Boolean).slice(0, 10).map((a) => a.nom);
  if (gouts.length) L.push(`Aliments favoris ou récents : ${gouts.join(' ; ')}.`);

  // La journée
  const jour = journalDuJour(auj);
  const mange = totalJour(auj, 'mange');
  L.push('', 'REPAS D’AUJOURD’HUI');
  REPAS.forEach((r) => {
    const l = jour[r.id].filter((x) => x.mange > 0 && trouverAliment(x.alimentId));
    if (l.length) L.push(`${r.nom} (${Math.round(totalAliments(l, 'mange').kcal)} kcal) : ${l.map((x) => `${trouverAliment(x.alimentId).nom} ${Math.round(x.mange)} g`).join(', ')}`);
  });
  const auMenu = REPAS.map((r) => [r, repasEntame(auj, r.id) ? null : repasPrevu(auj, r.id)]).filter((x) => x[1]);
  if (auMenu.length) L.push(`Au menu, pas encore mangé : ${auMenu.map(([r, x]) => `${r.nom} ${RECETTE_PAR_ID.get(x.r).nom} (${Math.round(kcalLignes(x.lignes))} kcal)`).join(' ; ')}`);
  L.push(`Total : ${Math.round(mange.kcal)} kcal, protéines ${Math.round(mange.p)} g, glucides ${Math.round(mange.g)} g, lipides ${Math.round(mange.l)} g. Reste ${Math.round(plan.cible - mange.kcal)} kcal et ${Math.round(plan.proteines - mange.p)} g de protéines.`);
  const passes = [1, 2, 3, 4, 5, 6, 7].map((i) => ajouterJours(auj, -i)).map((d) => ({ d, t: totalJour(d, 'mange') })).filter((x) => x.t.kcal > 0);
  if (passes.length) L.push(`Jours d’avant : ${passes.map((x) => `${x.d.slice(5)} ${Math.round(x.t.kcal)} kcal, ${Math.round(x.t.p)} g prot.`).join(' ; ')}`);

  // Le sport
  L.push('', 'SPORT');
  const r = reglagesSport();
  if (!r) L.push('Programme de sport pas encore réglé.');
  else {
    const pref = preferencesSport();
    L.push(`Niveau muscu ${NIVEAUX_SPORT[r.niveauMuscu].nom}, course ${NIVEAUX_SPORT[r.niveauCourse].nom}. Matériel : ${lieuxDisponibles().join(', ')}. Préférences : ${Object.entries(TYPES_PREF).filter(([c]) => pref[c] !== 'ok').map(([c, nom]) => `${nom} (${NIVEAUX_PREF[pref[c]].toLowerCase()})`).join(', ') || 'aucune'}.`);
    const lundi = lundiDe(auj);
    const fin = ajouterJours(lundi, ajouterJours(auj, 6) > ajouterJours(lundi, 6) ? 13 : 6);
    L.push('Programme, jour par jour :');
    for (let d = lundi; d <= fin && d <= ajouterJours(auj, 7); d = ajouterJours(d, 1)) {
      const s = (planDeLaSemaine(lundiDe(d)) || { jours: {} }).jours[d];
      const reels = seancesDuJour(d);
      L.push(`${d} ${JOURS[jourSemaine(d)].nom.toLowerCase()}${d === auj ? ' (aujourd’hui)' : ''} : ${s ? `prévu ${s.titre}${s.duree ? `, ${s.duree} min` : ''}` : 'rien de prévu'}${reels.length ? ` ; noté : ${reels.map((x) => `${texteReel(x)}${x.ressenti ? ` (${RESSENTIS[x.ressenti].toLowerCase()})` : ''}`).join(' + ')}` : ''}`);
    }
    const s = planDeLaSemaine(lundi).jours[auj];
    if (s && (s.exercices || []).length) {
      L.push(`Détail de la séance d’aujourd’hui (${auj})${s.description ? ` : ${s.description}` : ''}`);
      s.exercices.forEach((e) => {
        const v = versionPourLieux(e.id, lieuxSeance(s)) || versionPourLieux(e.id, ['salle', 'maison', 'dehors']);
        if (!v) return;
        const c = s.mode === 'salle' ? chargeAffichee(e, v, s) : null;
        const eq = s.type === 'muscu' ? equivalentsExercice(e.id, s, auj).slice(0, 4) : [];
        L.push(`- [${e.id}] ${v.nom}${e.series ? ` ${e.series}×${e.reps}` : ''}${c ? ` à ${fmt(c.kg, c.kg % 1 ? 1 : 0)} kg` : ''}${eq.length ? ` ; équivalents : ${eq.map((x) => `[${x.id}] ${x.nom}`).join(', ')}` : ''}`);
      });
    }
    const tournois = (etat.tournois || []).filter((d) => d >= auj).sort();
    if (tournois.length) L.push(`Tournois de padel à venir : ${tournois.join(', ')}.`);
  }
  const douleurs = douleursActives(auj);
  if (douleurs.length) L.push(`Douleur notée : ${douleurs.map((d) => `${(ZONES_DOULEUR[d.zone] || {}).texte || d.zone} le ${d.date}`).join(' ; ')}.`);
  const dernieres = (etat.seances || []).filter((s) => seanceRealisee(s) && !estActivite(s) && (!seance || s.id !== seance.id))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  if (dernieres.length) L.push('Dernières séances faites :', ...dernieres.map((s) => `- ${detailSeance(s)}`));

  // Whoop
  if (cacheWhoop.connecte) {
    L.push('', 'WHOOP');
    const lignes = [0, 1, 2, 3, 4, 5, 6].map((i) => ajouterJours(auj, -i)).map((d) => {
      const rec = recuperationDu(d), som = sommeilDu(d), eff = effortDu(d);
      if (!rec && !som && eff === null) return '';
      return `${d}${d === auj ? ' (aujourd’hui)' : ''} : ${[
        rec ? `récup ${Math.round(rec.score)} %${rec.vfc ? `, VFC ${Math.round(rec.vfc)} ms` : ''}${rec.fcRepos ? `, FC repos ${Math.round(rec.fcRepos)}` : ''}` : 'récup inconnue',
        som ? `sommeil ${texteMinutes(som.minutes)}` : '', eff !== null ? `effort ${fmt(eff, 1)}/21` : ''].filter(Boolean).join(', ')}`;
    }).filter(Boolean);
    L.push(...(lignes.length ? lignes : ['Pas encore de données récentes.']));
  }
  const liens = ((p.liens && p.liens.liste) || []).map((x) => x.texte);
  if (liens.length) L.push('', 'LIENS REMARQUÉS DANS SES DONNÉES', ...liens.map((t) => `- ${t}`));

  // Le poids et le bilan
  L.push('', 'POIDS', `Poids de référence : ${fmt(poids.kg, 1)} kg (${poids.source}).`);
  const pesees = etat.pesees.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  if (pesees.length) L.push(`Pesées : ${pesees.map((x) => `${x.date.slice(5)} ${fmt(x.kg, 1)} kg`).join(' ; ')}`);
  const moyennes = [0, 7, 14, 28].map((i) => [i, poidsMoyen7j(ajouterJours(auj, -i))]).filter((x) => x[1] !== null);
  if (moyennes.length) L.push(`Moyenne sur 7 jours : ${moyennes.map(([i, kg]) => `${i ? `il y a ${i} jours` : 'maintenant'} ${fmt(kg, 1)} kg`).join(' ; ')}`);
  const b = bilanSemaine(jourSemaine(auj) === 6 ? lundiDe(auj) : ajouterJours(lundiDe(auj), -7));
  L.push(`Dernier bilan du dimanche (${b.lundi} au ${b.dimanche}) : ${b.poids ? `poids moyen ${fmt(b.poids.kg, 1)} kg${b.variation !== null ? `, ${b.variation > 0 ? '+' : ''}${fmt(b.variation, 1)} kg sur la semaine` : ''}` : 'pas de pesée'}, ${b.joursRemplis} jours de repas notés${b.kcalMoyennes ? `, ${b.kcalMoyennes} kcal en moyenne` : ''}, ${(etat.seances || []).filter((s) => s.date >= b.lundi && s.date <= b.dimanche && seanceRealisee(s) && !estActivite(s)).length} séances faites.`);

  if (seance) L.push('', 'SÉANCE QUI VIENT D’ÊTRE ENREGISTRÉE', detailSeance(seance));
  else {
    const faites = chat.messages.flatMap((m) => m.actions || []).filter((a) => a.resume && a.statut !== 'impossible').slice(-4);
    if (faites.length) L.push('', 'TES DERNIÈRES PROPOSITIONS', ...faites.map((a) => `- ${a.resume.titre} : ${STATUTS[a.statut] || 'en attente de réponse'}`));
  }
  return L.join('\n');
}

// ============================================================
// Parler à l'Edge Function
// ============================================================
async function appelerCoach(corps) {
  const { data, error } = await client.functions.invoke('coach', { body: corps });
  if (error) {
    let detail = null;
    try { detail = await error.context.json(); } catch (e) { /* pas de détail */ }
    const err = new Error((detail && detail.erreur) || 'indisponible');
    err.raison = detail && detail.raison;
    throw err;
  }
  return data;
}
// [texte affiché, peut-on réessayer ?]
function messageErreurCoach(code, raison) {
  if (code === 'non_connecte') return ['Ta connexion a expiré. Reconnecte-toi dans le Profil.', false];
  if (code === 'limite') return [raison === 'globale' ? 'Le plafond du jour de l’appli est atteint, pour protéger le crédit. Le coach revient à minuit, heure de Paris.' : 'Le coach a reçu trop de demandes aujourd’hui. Il revient à minuit, heure de Paris.', false];
  if (code === 'trop_long') return ['Ce message est trop long. Raccourcis-le un peu.', false];
  const causes = {
    credit: ['Le crédit Anthropic est épuisé. Le coach reviendra quand il sera rechargé.', false],
    cle_absente: ['La clé Anthropic n’est pas dans Supabase.', false],
    cle_refusee: ['La clé Anthropic est refusée.', false],
    base_pas_prete: ['Le coach n’est pas encore installé : lance le script coach.sql dans Supabase.', false],
    refus: ['Le coach ne peut pas répondre à ce message. Essaie de le dire autrement.', false]
  };
  if (causes[raison]) return causes[raison];
  if (navigator.onLine === false) return ['Pas de réseau. Ton message n’a pas pu partir.', true];
  return ['Le coach est indisponible pour le moment.', true];
}

// ============================================================
// L'historique : sur le téléphone et dans le compte
// ============================================================
let chat = lireChat();
let chatOccupe = false;
let chatErreur = null; // [texte, peut-on réessayer ?]

function lireChat() {
  try {
    const c = JSON.parse(localStorage.getItem(CLE_CHAT) || 'null');
    if (c && Array.isArray(c.messages)) return { compte: c.compte, messages: c.messages, attente: c.attente || [] };
  } catch (e) { /* illisible : on repart de zéro */ }
  return { compte: null, messages: [], attente: [] };
}
function garderChat() {
  chat.messages = chat.messages.slice(-CHAT_MAXIMUM);
  try { localStorage.setItem(CLE_CHAT, JSON.stringify(chat)); } catch (e) { /* mémoire pleine : tant pis */ }
}
// Déconnexion : la conversation quitte ce téléphone (elle reste dans le compte)
function oublierChatIci() {
  localStorage.removeItem(CLE_CHAT);
  chat = { compte: null, messages: [], attente: [] };
  chatErreur = null;
}
function chatDuCompte() {
  const id = synchro.compte && synchro.compte.id;
  if (chat.compte !== id) { oublierChatIci(); chat.compte = id; }
}
function noterMessage(m) {
  const i = chat.messages.findIndex((x) => x.id === m.id);
  if (i < 0) chat.messages.push(m);
  if (!chat.attente.includes(m.id)) chat.attente.push(m.id);
  garderChat();
  envoyerChat();
}
// Envoie ce qui n'est pas encore dans le compte ; hors ligne, on réessaiera à la prochaine ouverture
async function envoyerChat() {
  if (!coachPossible() || !chat.attente.length) return;
  const compte = chat.compte;
  const lignes = chat.messages.filter((m) => chat.attente.includes(m.id));
  const copie = new Map(lignes.map((m) => [m.id, JSON.stringify(m)]));
  try {
    const { error } = await client.from('coach_messages').upsert(lignes.map((m) => ({
      user_id: compte, id: m.id, cree_le: m.cree_le, auteur: m.auteur, texte: m.texte, actions: m.actions || []
    })), { onConflict: 'user_id,id' });
    if (error || chat.compte !== compte) return;
    // Un message modifié pendant l'envoi (proposition acceptée) reste à renvoyer
    chat.attente = chat.attente.filter((id) => {
      const m = chat.messages.find((x) => x.id === id);
      return m && copie.has(id) ? JSON.stringify(m) !== copie.get(id) : !!m;
    });
    garderChat();
  } catch (e) { /* hors ligne */ }
}
async function recevoirChat() {
  if (!coachPossible()) return;
  await envoyerChat();
  const compte = chat.compte;
  try {
    const { data, error } = await client.from('coach_messages').select('id, cree_le, auteur, texte, actions')
      .order('cree_le', { ascending: false }).limit(CHAT_MAXIMUM);
    if (error || chat.compte !== compte) return;
    const recus = data.map((m) => ({ ...m, cree_le: new Date(m.cree_le).toISOString() }));
    const pasEnvoyes = chat.messages.filter((m) => chat.attente.includes(m.id));
    const ids = new Set(pasEnvoyes.map((m) => m.id));
    chat.messages = recus.filter((m) => !ids.has(m.id)).concat(pasEnvoyes).sort((a, b) => a.cree_le.localeCompare(b.cree_le));
    garderChat();
    dessinerChat();
  } catch (e) { /* hors ligne : la copie du téléphone suffit */ }
}
async function effacerChat() {
  if (!await demander('Effacer la conversation ?', 'Tous les messages seront supprimés, sur ce téléphone et dans ton compte. On ne pourra pas les retrouver.', { oui: 'Effacer', danger: true })) return;
  const { error } = await client.from('coach_messages').delete().eq('user_id', chat.compte).then((r) => r, (e) => ({ error: e }));
  if (error) return informer('Rien n’a été effacé', 'Le compte ne répond pas. Réessaie quand tu as du réseau.');
  chat.messages = [];
  chat.attente = [];
  chatErreur = null;
  garderChat();
  dessinerChat();
}

// ============================================================
// Le chat
// ============================================================
const STATUTS = { acceptee: 'Accepté', modifiee: 'Accepté avec tes changements', refusee: 'Refusé' };
const IDEES_CHAT = ['Une idée de repas pour ce soir ?', 'Explique ma récup du jour', 'Je suis fatigué, on allège ?', 'Analyse ma journée'];

function ouvrirCoach() {
  if (!etat.profil) return;
  if (!coachPossible()) {
    informer('Connecte-toi d’abord', 'Le coach demande un compte. Tu peux te connecter dans le Profil.');
    return;
  }
  chatDuCompte();
  const boite = document.getElementById('chat-coach');
  boite.innerHTML = `
    <div class="feuille-haut"><div class="titre-ligne" style="align-items: center">
      <h2 class="grand" id="chat-titre" style="flex: 1">Coach</h2>
      ${boutonInfo('À propos du coach', 'Le coach est une intelligence artificielle (Claude, d’Anthropic). Elle reçoit un résumé de ton profil, de tes repas, de ton sport, de ton poids et de tes données Whoop, sans ton nom ni ton adresse e-mail. Elle peut se tromper.\n\nRien ne change dans l’appli sans ton accord. Les calories viennent de la table Ciqual ou de tes aliments.\n\nCe n’est pas un avis médical : pour une douleur ou un souci de santé, consulte un professionnel.')}
      <button class="icone droite" type="button" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
    </div></div>
    <div class="chat-fil" id="chat-fil" aria-live="polite"></div>
    <form class="chat-saisie" id="chat-form">
      <textarea class="saisie" id="chat-texte" rows="1" maxlength="2000" enterkeyhint="send" placeholder="Écris au coach…" aria-label="Ton message"></textarea>
      <button class="chat-envoyer" type="submit" aria-label="Envoyer"><svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 18V4M5 10l6-6 6 6"/></svg></button>
    </form>`;
  boite.querySelector('[data-fermer]').addEventListener('click', () => boite.close());
  const champ = document.getElementById('chat-texte');
  const agrandir = () => { champ.style.height = 'auto'; champ.style.height = `${Math.min(140, champ.scrollHeight + 2)}px`; };
  champ.addEventListener('input', agrandir);
  const envoyer = () => {
    const t = champ.value.trim();
    if (!t || chatOccupe) return;
    champ.value = '';
    agrandir();
    direAuCoach(t);
  };
  champ.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); envoyer(); } });
  document.getElementById('chat-form').addEventListener('submit', (e) => { e.preventDefault(); envoyer(); });
  document.getElementById('chat-fil').addEventListener('click', clicChat);
  boite.showModal();
  boite.querySelector('[data-fermer]').blur();
  ajusterHauteurPanneau();
  dessinerChat();
  recevoirChat();
}

function htmlAction(a, i) {
  const r = a.resume || { titre: 'Proposition', lignes: [] };
  const attente = a.statut === 'attente';
  return `
    <section class="carte chat-carte" data-action-coach="${i}">
      <b>${echapper(r.titre)}</b>
      ${(r.lignes || []).map((l) => `<div class="discret">${echapper(l)}</div>`).join('')}
      ${r.alerte ? `<div class="chat-alerte">${echapper(r.alerte)}</div>` : ''}
      ${attente ? `<button class="bouton" type="button" data-choix="accepter">Accepter</button>
        <div class="deux-boutons">
          <button class="bouton secondaire" type="button" data-choix="modifier">Modifier</button>
          <button class="bouton secondaire" type="button" data-choix="refuser">Refuser</button>
        </div>`
      : `<div class="chat-statut">${STATUTS[a.statut] || 'Pas possible'}</div>`}
    </section>`;
}
function dessinerChat() {
  const fil = document.getElementById('chat-fil');
  if (!fil || !document.getElementById('chat-coach').open) return;
  const auj = cleDuJour();
  let jour = '';
  const messages = chat.messages.map((m) => {
    const d = cleDuJour(new Date(m.cree_le));
    const separation = d !== jour ? `<div class="chat-jour discret">${d === auj ? 'Aujourd’hui' : dateLongue(d)}</div>` : '';
    jour = d;
    return `${separation}<div class="chat-message ${m.auteur}" data-message="${echapper(m.id)}">
      ${m.texte ? `<div class="chat-bulle"><span class="cache">${m.auteur === 'moi' ? 'Toi' : 'Coach'} : </span>${echapper(m.texte).replace(/\n+/g, '<br>')}</div>` : ''}
      ${(m.actions || []).map(htmlAction).join('')}</div>`;
  }).join('');
  fil.innerHTML = `
    ${messages || '<p class="texte">Pose une question, raconte ton repas, ou dis-moi si tu es fatigué. Je propose, tu décides.</p>'}
    ${chatOccupe ? '<div class="chat-message coach"><div class="chat-bulle discret">Le coach écrit…</div></div>' : ''}
    ${chatErreur ? `<div class="chat-message coach"><div class="chat-bulle" role="alert">${echapper(chatErreur[0])}</div>${chatErreur[1] ? '<button class="lien-discret" type="button" data-reessayer>Réessayer</button>' : ''}</div>` : ''}
    ${!chat.messages.length && !chatOccupe ? `<div class="chat-idees">${IDEES_CHAT.map((t) => `<button type="button" data-idee>${echapper(t)}</button>`).join('')}</div>` : ''}
    ${chat.messages.length && !chatOccupe ? '<button class="lien-discret" type="button" data-effacer-chat>Effacer la conversation</button>' : ''}`;
  fil.scrollTop = fil.scrollHeight;
}
function clicChat(e) {
  const b = e.target.closest('button');
  if (!b) return;
  if ('idee' in b.dataset) return direAuCoach(b.textContent);
  if ('reessayer' in b.dataset) return direAuCoach(null);
  if ('effacerChat' in b.dataset) return effacerChat();
  if (!b.dataset.choix) return;
  const m = chat.messages.find((x) => x.id === b.closest('[data-message]').dataset.message);
  const a = m && m.actions[Number(b.closest('[data-action-coach]').dataset.actionCoach)];
  if (!a || a.statut !== 'attente') return;
  if (b.dataset.choix === 'refuser') return conclure(m, a, 'refusee');
  if (b.dataset.choix === 'modifier') return modifierAction(m, a);
  accepterAction(m, a);
}

// Envoie un message (null : renvoie le dernier, après une erreur)
async function direAuCoach(texte) {
  if (chatOccupe) return;
  const maintenant = () => new Date().toISOString();
  let moi;
  if (texte) {
    moi = { id: nouvelId(), cree_le: maintenant(), auteur: 'moi', texte: texte.slice(0, 2000), actions: [] };
  } else {
    moi = chat.messages.filter((m) => m.auteur === 'moi').pop();
    if (!moi) return;
  }
  const compte = chat.compte;
  const historique = chat.messages.filter((m) => m.id !== moi.id && m.texte).slice(-10).map((m) => ({ auteur: m.auteur, texte: m.texte }));
  if (texte) noterMessage(moi);
  chatOccupe = true;
  chatErreur = null;
  dessinerChat();
  try {
    const r = await appelerCoach({ mode: 'chat', message: moi.texte, historique, donnees: contexteCoach() });
    if (chat.compte !== compte) return;
    const actions = (Array.isArray(r.actions) ? r.actions : []).map((a) => {
      const propre = normaliserAction(a);
      const prete = propre ? preparerAction(propre) : null;
      if (!prete) return null;
      return prete.impossible ? { ...propre, statut: 'impossible', resume: { titre: 'Proposition écartée', lignes: [prete.impossible] } }
        : { ...propre, statut: 'attente', resume: { titre: prete.titre, lignes: prete.lignes, alerte: prete.alerte || '' } };
    }).filter(Boolean);
    if (!String(r.texte || '').trim() && !actions.length) throw new Error('indisponible'); // réponse vide
    noterMessage({ id: nouvelId(), cree_le: maintenant(), auteur: 'coach', texte: String(r.texte || '').replace(/\*\*/g, '').slice(0, 5000), actions });
  } catch (e) {
    if (chat.compte === compte) chatErreur = messageErreurCoach(e.message, e.raison);
  } finally {
    chatOccupe = false;
    dessinerChat();
  }
}

// ============================================================
// Les propositions : vérifier, accepter, modifier, refuser
// ============================================================
function conclure(message, action, statut) {
  action.statut = statut;
  noterMessage(message);
  dessinerChat();
  if (statut !== 'refusee') afficher(); // l'écran derrière le chat
}
async function accepterAction(message, action) {
  // Un aliment non reconnu : on passe par l'écran de vérification
  if (action.type === 'aliments' && action.lignes.some((l) => !l.alimentId || !trouverAliment(l.alimentId))) return modifierAction(message, action);
  const prete = preparerAction(action); // tout est revérifié au moment du clic
  if (prete.impossible) return informer('Pas possible', prete.impossible);
  prete.appliquer();
  sauver();
  conclure(message, action, 'acceptee');
}

// Ce que l'IA envoie n'est jamais utilisé tel quel : on ne garde que les champs prévus
const DATE_VALIDE = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(new Date(`${d}T12:00:00`).getTime());
function normaliserAction(a) {
  const auj = cleDuJour();
  const type = String((a && a.type) || '').toLowerCase();
  const date = DATE_VALIDE(a && a.date) ? a.date : auj;
  if (type === 'aliments') {
    const repas = String(a.repas).toLowerCase();
    const lignes = (Array.isArray(a.aliments) ? a.aliments : []).slice(0, 15).map((x) => {
      const nom = String((x && x.nom) || '').trim().slice(0, 80);
      const trouve = nom ? associerAliment(nom, String(x.etat).toLowerCase() === 'cuit' ? 'cuit' : 'cru') : null;
      return { vu: nom, alimentId: trouve ? trouve.id : null, g: Math.min(2000, Math.max(1, Math.round(Number(x.grammes) || 0))) };
    }).filter((l) => l.vu);
    if (!lignes.length || !REPAS.some((r) => r.id === repas)) return null;
    return { type, repas, date: date > auj || date < ajouterJours(auj, -7) ? auj : date, lignes };
  }
  if (type === 'decaler') return { type, date, vers: DATE_VALIDE(a.vers) ? a.vers : '' };
  if (type === 'alleger') return { type, date };
  if (type === 'changer') return { type, date, seance: String(a.seance).toLowerCase(), duree: Math.max(0, Math.min(180, Math.round(Number(a.duree) || 0))) };
  if (type === 'exercice') {
    const id = (x) => String(x || '').replace(/[[\]]/g, '').trim();
    return { type, date, exercice: id(a.exercice), par: id(a.par) };
  }
  if (type === 'pause') {
    const motif = String(a.motif).toLowerCase();
    return { type, motif: MOTIFS_PAUSE[motif] ? motif : 'autre', fin: DATE_VALIDE(a.fin) ? a.fin : '' };
  }
  if (type === 'kcal') return { type, kcal: Math.round((Number(a.kcal) || 0) / 10) * 10 };
  if (type === 'poids') return { type, kg: Math.round((Number(a.kg) || 0) * 10) / 10 };
  return null;
}

// Vérifie une proposition. Répond { titre, lignes, alerte, appliquer } ou { impossible: 'pourquoi' }
function preparerAction(a) {
  const auj = cleDuJour();
  const p = etat.profil;
  if (a.type === 'aliments') {
    const connus = a.lignes.map((l) => ({ ...l, a: l.alimentId && trouverAliment(l.alimentId) }));
    const t = totalAliments(connus.filter((l) => l.a).map((l) => ({ alimentId: l.alimentId, mange: l.g })), 'mange');
    const manque = connus.filter((l) => !l.a).map((l) => l.vu);
    const reste = Math.round(planDuJour().cible - totalJour(auj, 'mange').kcal - t.kcal);
    return {
      titre: `Ajouter ${{ petitdej: 'au petit-déjeuner', dejeuner: 'au déjeuner', collation: 'à la collation', diner: 'au dîner' }[a.repas]}${a.date !== auj ? ` du ${dateCourte(a.date)}` : ''}`,
      lignes: connus.map((l) => (l.a ? `${l.a.nom} · ${texteQuantite(l.a, l.g)} · ${fmt(Math.round(nutriments(l.a, l.g).kcal))} kcal` : `${l.vu} · ${fmt(l.g)} g`))
        .concat([`Total : ${fmt(Math.round(t.kcal))} kcal · ${texteMacros(t)}`])
        .concat(a.date === auj && !manque.length ? [reste >= 0 ? `Il te restera ${fmt(reste)} kcal.` : `${fmt(-reste)} kcal au-dessus de l’objectif du jour.`] : []),
      alerte: manque.length ? `À choisir dans la liste : ${manque.join(', ')}.` : '',
      appliquer: () => ajouterLignesRepas(a.date, a.repas, a.lignes)
    };
  }
  if (a.type === 'pause') {
    if (enPause()) return { impossible: 'Le mode pause est déjà activé.' };
    if (a.fin && a.fin < auj) return { impossible: 'La date de fin de la pause est passée.' };
    return {
      titre: 'Activer le mode pause',
      lignes: [`${MOTIFS_PAUSE[a.motif]}${a.fin ? `, jusqu’au ${dateCourte(a.fin)} inclus` : ', jusqu’à ce que tu reprennes'}`, 'Pas de séance imposée, calories au maintien, puis une semaine de reprise.'],
      appliquer: () => commencerPause(a.motif, a.fin || null)
    };
  }
  if (a.type === 'kcal') {
    const plan = planDuJour();
    const bornes = bornesKcal(plan.depense);
    if (plan.modeCalories !== 'normal') return { impossible: 'Tes calories sont au maintien en ce moment. L’objectif pourra changer après.' };
    if (a.kcal < MINIMUM_KCAL[p.sexe]) return { impossible: `Cet objectif est sous le minimum sûr de ${fmt(MINIMUM_KCAL[p.sexe])} kcal.` };
    if (a.kcal < bornes.min || a.kcal > bornes.max) return { impossible: `Cet objectif est trop loin de ta dépense. Choisis entre ${fmt(bornes.min)} et ${fmt(bornes.max)} kcal.` };
    if (a.kcal === plan.cible) return { impossible: `Ton objectif est déjà de ${fmt(plan.cible)} kcal.` };
    return {
      titre: `Nouvel objectif : ${fmt(a.kcal)} kcal par jour`,
      lignes: [`Au lieu de ${fmt(plan.cible)} kcal. Tu pourras revenir au calcul automatique dans le Profil.`],
      appliquer: () => { p.cibleChoisie = { kcal: a.kcal, date: auj }; }
    };
  }
  if (a.type === 'poids') {
    if (!objectifAvecPoids(p)) return { impossible: `Ton objectif « ${OBJECTIFS[p.objectif].nom} » n’a pas de poids visé. Tu peux changer d’objectif dans le Profil.` };
    if (!(a.kg > 30 && a.kg < 300)) return { impossible: 'Ce poids visé n’est pas valable.' };
    if (a.kg === p.poidsVise) return { impossible: `Ton poids visé est déjà de ${fmt(a.kg, 1)} kg.` };
    const actuel = poidsActuel().kg;
    const perte = p.objectif !== 'masse';
    if (perte ? a.kg >= actuel : a.kg <= actuel) return { impossible: `Ce poids visé ne va pas avec ton objectif « ${OBJECTIFS[p.objectif].nom} ».` };
    const imc = a.kg / ((p.taille / 100) ** 2);
    if (imc < 18.5) return { impossible: `Ce poids visé correspond à un IMC de ${fmt(imc, 1)}, sous le seuil de 18,5. Un poids plus haut est plus sûr.` };
    return {
      titre: `Nouveau poids visé : ${fmt(a.kg, 1)} kg`,
      lignes: [`Au lieu de ${fmt(p.poidsVise, 1)} kg. Tes paliers seront recalculés.`],
      alerte: perte && actuel - a.kg > actuel * 0.15 ? 'Pour une perte de cette ampleur, demande d’abord l’avis d’un médecin.' : '',
      appliquer: () => {
        p.poidsVise = a.kg;
        p.debut = { date: auj, kg: Math.round(actuel * 10) / 10 };
        majParcours();
      }
    };
  }
  return preparerSport(a);
}

// ----- La semaine de sport -----
function lieuxSeance(s) { return s.mode === 'poids' ? lieuxPoidsDuCorps() : lieuxDisponibles(); }
// Les exercices proches : même mouvement d'abord, possibles avec ton matériel, ni bloqués ni douloureux
function equivalentsExercice(id, seance, date) {
  const ex = EXERCICES[id];
  if (!ex) return [];
  const lieux = lieuxSeance(seance);
  const bloques = exercicesBloques();
  const vus = new Set((seance.exercices || []).map((e) => (versionPourLieux(e.id, lieux) || {}).id));
  const liste = (test) => EXERCICES_LISTE.filter((e) => e.id !== id && e.cat === ex.cat && test(e) && !bloques.has(e.id) && !exerciceDouloureux(e.id, date))
    .map((e) => ({ e, v: versionPourLieux(e.id, lieux) }))
    .filter(({ v }) => v && !bloques.has(v.id.split('@')[0]) && !vus.has(v.id) && vus.add(v.id))
    .sort((x, y) => Math.abs((x.e.niveau || 1) - (ex.niveau || 1)) - Math.abs((y.e.niveau || 1) - (ex.niveau || 1)))
    .map(({ e, v }) => ({ id: e.id, nom: v.nom }));
  const proches = liste((e) => e.mvt === ex.mvt);
  return proches.length ? proches : liste(() => true);
}
function pourquoiPasCeJour(date) {
  if (!reglagesSport()) return 'Règle d’abord ta semaine dans l’onglet Sport.';
  if (!DATE_VALIDE(date)) return 'Le jour n’est pas clair.';
  const auj = cleDuJour();
  if (date < auj) return 'Ce jour est passé.';
  if (date > ajouterJours(lundiDe(auj), 13)) return 'Ce jour est trop loin : seules cette semaine et la suivante peuvent changer.';
  if (enPause(date)) return `Tu es en pause le ${dateLongue(date).toLowerCase()}.`;
  if (estTournoi(date)) return `Tu as un tournoi le ${dateLongue(date).toLowerCase()}.`;
  if (seancesDuJour(date).some((s) => s.statut !== 'ajoutee')) return `La séance du ${dateLongue(date).toLowerCase()} est déjà notée.`;
  return null;
}
function seancePrevue(date) { const plan = planDeLaSemaine(lundiDe(date)); return (plan && plan.jours[date]) || null; }
function nouvelleDuree(s, duree) {
  const change = (x) => String(x || '').replace(new RegExp(`^${s.duree} min`), `${duree} min`);
  return { ...s, duree, description: change(s.description), exercices: (s.exercices || []).map((e) => (e.duree === s.duree ? { ...e, duree } : e)) };
}
function seanceReduite(s, date) {
  let l;
  if (seanceAAlleger(s)) l = versionLegere(s, date);
  else if (s.type === 'cardio') l = nouvelleDuree(s, Math.max(15, Math.round((s.duree * 0.7) / 5) * 5));
  else l = seanceLegere(true, jourSemaine(date), reglagesSport());
  const { normale, ...origine } = s;
  const titre = l.titre.includes('version légère') ? l.titre : `${l.titre} · version légère`;
  return { ...l, titre, legere: true, normale: origine, pourquoi: 'Séance allégée avec le coach, pour garder le rythme sans forcer.' };
}
const SEANCES_AU_CHOIX = {
  repos: 'Repos', mobilite: 'Mobilité', footing: 'Footing facile', fractionne: 'Fractionné', velo: 'Vélo facile', rameur: 'Rameur facile',
  muscu_haut: 'Muscu haut du corps', muscu_bas: 'Muscu bas du corps', muscu_complet: 'Muscu corps entier', circuit: 'Circuit au poids du corps'
};
function seanceAuChoix(sorte, duree, date) {
  const r = reglagesSport();
  const semaine = semaineDepuisDebut(lundiDe(date));
  const phase = numeroPhase();
  const numero = semaine * 7 + jourSemaine(date);
  let s;
  if (sorte === 'repos') return { type: 'repos', intensite: 'repos', titre: 'Repos', description: 'Journée sans séance.' };
  if (sorte === 'mobilite') {
    s = seanceLegere(true, numero, r);
    if (duree) s = { ...s, duree: Math.min(duree, 40) };
  } else if (sorte === 'circuit' || sorte.startsWith('muscu_')) {
    const mode = sorte === 'circuit' || !lieuxDisponibles().includes('salle') ? 'poids' : 'salle';
    const faire = (court) => seanceMuscu(sorte === 'circuit' ? 'complet' : sorte.slice(6), semaine % 2 ? 'B' : 'A', r, numero, { semaine, phase, mode, court });
    s = faire(false);
    if (duree && duree < s.duree) s = faire(true);
    // Encore moins de temps : les deux exercices principaux
    if (duree && duree < s.duree - 5) s = { ...s, duree: Math.max(15, duree), exercices: s.exercices.slice(0, 2) };
  } else {
    s = seanceCardio(sorte, r, semaine, phase);
    if (duree && sorte === 'fractionne' && duree < s.duree - 5) s = seanceCardio('footing', r, semaine, phase); // trop court pour un fractionné
    if (duree && s.sorte !== 'fractionne') s = nouvelleDuree(s, Math.max(10, duree));
  }
  return { ...s, pourquoi: 'Séance choisie avec le coach.' };
}
// Les règles de repos : on prévient, tu décides
function alerteSport(changes) {
  const charge = (d) => (changes[d] ? chargeSeance(changes[d]) : chargeJour(d));
  for (const d of Object.keys(changes)) {
    const c = chargeSeance(changes[d]);
    if ((c.course) && courseDeconseillee(d) && changes[d].type !== 'muscu') return 'Attention : tu as noté une douleur, la course n’est pas conseillée.';
    for (const voisin of [ajouterJours(d, -1), ajouterJours(d, 1)]) {
      const v = charge(voisin);
      if (c.jambesDur && v.jambesDur) return `Attention : deux jours de suite durs pour les jambes (avec le ${dateCourte(voisin)}).`;
      if (c.hautDur && v.hautDur) return `Attention : deux jours de suite sur le haut du corps (avec le ${dateCourte(voisin)}).`;
    }
  }
  return '';
}
function preparerSport(a) {
  const non = pourquoiPasCeJour(a.date) || (a.type === 'decaler' ? pourquoiPasCeJour(a.vers) : null);
  if (non) return { impossible: non };
  const prevue = seancePrevue(a.date);
  if (!prevue) return { impossible: 'Aucune séance n’est prévue ce jour-là.' };
  const quand = (d) => (d === cleDuJour() ? 'Aujourd’hui' : dateLongue(d));
  const ligne = (d, s) => `${quand(d)} : ${s.titre}${s.duree ? `, ${s.duree} min` : ''}`;
  const pret = (titre, changes, lignes) => (Object.entries(changes).some(([d, s]) => estTournoi(ajouterJours(d, 1)) && (estDure(chargeSeance(s)) || s.type === 'test')) ? {
    impossible: 'Ce serait une séance intense la veille de ton tournoi : garde ce jour léger.'
  } : {
    titre, lignes: lignes || Object.entries(changes).map(([d, s]) => ligne(d, s)), alerte: alerteSport(changes),
    appliquer: () => poserSeances(changes)
  });
  if (a.type === 'decaler') {
    const autre = seancePrevue(a.vers);
    if (a.vers === a.date || !autre) return { impossible: 'Il faut deux jours différents pour décaler une séance.' };
    if (prevue.type === 'repos' && autre.type === 'repos') return { impossible: 'Ces deux jours sont déjà des jours de repos.' };
    // Une séance « lendemain » ou « veille » de tournoi ne garde pas ce nom ailleurs
    const libre = (s) => (s.lendemainTournoi || s.veilleTournoi ? seanceLegere(false, 0, reglagesSport()) : s);
    return pret(prevue.type === 'repos' || autre.type === 'repos' ? 'Décaler une séance' : 'Échanger deux séances', { [a.date]: libre(autre), [a.vers]: libre(prevue) });
  }
  if (a.type === 'alleger') {
    if (prevue.type === 'repos') return { impossible: 'C’est déjà un jour de repos.' };
    if (prevue.legere) return { impossible: 'Cette séance est déjà en version légère.' };
    const l = seanceReduite(prevue, a.date);
    return pret('Alléger la séance', { [a.date]: l }, [`Avant : ${prevue.titre}, ${prevue.duree} min`, ligne(a.date, l)]);
  }
  if (a.type === 'changer') {
    if (!SEANCES_AU_CHOIX[a.seance]) return { impossible: 'Cette séance n’existe pas dans l’appli.' };
    if (a.seance === 'rameur' && !lieuxDisponibles().includes('salle')) return { impossible: 'Le rameur demande une salle, absente de tes réglages.' };
    if (a.seance === 'repos' && prevue.type === 'repos') return { impossible: 'C’est déjà un jour de repos.' };
    const s = seanceAuChoix(a.seance, a.duree, a.date);
    return pret('Changer la séance', { [a.date]: s }, [`Avant : ${prevue.titre}${prevue.duree ? `, ${prevue.duree} min` : ''}`, ligne(a.date, s)]);
  }
  if (a.type === 'exercice') {
    if (prevue.type !== 'muscu' || !(prevue.exercices || []).some((e) => e.id === a.exercice)) return { impossible: 'Cet exercice n’est pas dans la séance de ce jour.' };
    const choix = equivalentsExercice(a.exercice, prevue, a.date).find((x) => x.id === a.par);
    if (!choix) return { impossible: 'Cet exercice ne peut pas être remplacé par celui-là avec ton matériel.' };
    const avant = versionPourLieux(a.exercice, lieuxSeance(prevue));
    const s = { ...prevue, exercices: prevue.exercices.map((e) => (e.id === a.exercice ? { ...e, id: a.par } : e)), remplacements: { ...(prevue.remplacements || {}), [a.par]: a.exercice } };
    return pret('Remplacer un exercice', { [a.date]: s }, [`${choix.nom} à la place de ${avant ? avant.nom : nomExercice(a.exercice)}`, `${quand(a.date)} : ${prevue.titre}`]);
  }
  return { impossible: 'Cette proposition n’est pas reconnue.' };
}
// Pose les séances dans le plan, et les garde si la semaine se réorganise ensuite (voir planifierSemaine)
function poserSeances(changes) {
  const limite = ajouterJours(cleDuJour(), -1);
  const gardees = Object.fromEntries(Object.entries(etat.profil.modifsSport || {}).filter(([d]) => d >= limite));
  Object.entries(changes).forEach(([d, s]) => {
    const plan = planDeLaSemaine(lundiDe(d));
    plan.jours[d] = { ...s, id: `plan-${d}` };
    if (plan.choixRecup) delete plan.choixRecup[d];
    gardees[d] = plan.jours[d];
  });
  etat.profil.modifsSport = gardees;
}

// ----- « Modifier » : corriger la proposition avant de l'accepter -----
function modifierAction(message, action) {
  if (action.type === 'aliments') {
    ouvrirFeuilleAjout(action.repas, 'lignes', null, {
      jour: action.date, lignes: action.lignes,
      apres: (repas, lignes) => {
        Object.assign(action, { repas, lignes });
        const prete = preparerAction(action);
        action.resume = { titre: prete.titre, lignes: prete.lignes.slice(0, lignes.length + 1), alerte: '' };
        conclure(message, action, 'modifiee');
      }
    });
    return;
  }
  const auj = cleDuJour();
  const jours = Array.from({ length: 14 }, (_, i) => ajouterJours(auj, i)).filter((d) => !pourquoiPasCeJour(d));
  const liste = (nom, titre, valeurs, choisi) => `<label class="champ"><span>${titre}</span><select class="saisie" name="${nom}">${valeurs.map(([v, t]) => `<option value="${v}"${v === choisi ? ' selected' : ''}>${echapper(t)}</option>`).join('')}</select></label>`;
  const joursListe = jours.map((d) => [d, `${dateLongue(d)} : ${(seancePrevue(d) || { titre: 'rien' }).titre}`]);
  let titre = 'Modifier la séance', champs = '', lire;
  if (action.type === 'decaler') {
    champs = liste('date', 'Séance à déplacer', joursListe, action.date) + liste('vers', 'Vers le', joursListe, action.vers);
    lire = (f) => ({ type: 'decaler', date: f.date.value, vers: f.vers.value });
  } else if (action.type === 'alleger' || action.type === 'changer') {
    champs = liste('date', 'Jour', joursListe, action.date)
      + liste('seance', 'Séance', [['legere', 'Version légère de la séance prévue'], ...Object.entries(SEANCES_AU_CHOIX)], action.type === 'alleger' ? 'legere' : action.seance)
      + `<label class="champ"><span>Temps disponible, en minutes <span class="discret">(facultatif)</span></span><input class="saisie" name="duree" inputmode="numeric" value="${action.duree || ''}"></label>`;
    lire = (f) => (f.seance.value === 'legere' ? { type: 'alleger', date: f.date.value }
      : { type: 'changer', date: f.date.value, seance: f.seance.value, duree: Math.max(0, Math.min(180, Math.round(lireNombre(f.duree.value) || 0))) });
  } else if (action.type === 'exercice') {
    titre = 'Choisir un équivalent';
    const s = seancePrevue(action.date) || {};
    champs = liste('par', `À la place de ${nomExercice(action.exercice)}`, equivalentsExercice(action.exercice, s, action.date).map((x) => [x.id, x.nom]), action.par);
    lire = (f) => ({ ...action, par: f.par.value });
  } else if (action.type === 'pause') {
    titre = 'Modifier la pause';
    champs = liste('motif', 'Pourquoi ?', Object.entries(MOTIFS_PAUSE), action.motif)
      + `<label class="champ"><span>Dernier jour de pause <span class="discret">(facultatif)</span></span><input class="saisie" type="date" name="fin" min="${auj}" value="${action.fin}"></label>`;
    lire = (f) => ({ type: 'pause', motif: f.motif.value, fin: f.fin.value });
  } else if (action.type === 'kcal') {
    titre = 'Modifier l’objectif';
    const b = bornesKcal(planDuJour().depense);
    champs = `<label class="champ"><span>Calories par jour <span class="discret">(entre ${fmt(b.min)} et ${fmt(b.max)})</span></span><input class="saisie" name="kcal" inputmode="numeric" value="${action.kcal}"></label>`;
    lire = (f) => ({ type: 'kcal', kcal: Math.round((lireNombre(f.kcal.value) || 0) / 10) * 10 });
  } else {
    titre = 'Modifier le poids visé';
    champs = `<label class="champ"><span>Poids visé, en kg</span><input class="saisie" name="kg" inputmode="decimal" value="${String(action.kg).replace('.', ',')}"></label>`;
    lire = (f) => ({ type: 'poids', kg: Math.round((lireNombre(f.kg.value) || 0) * 10) / 10 });
  }
  const form = ouvrirPanneau(titre, `${champs}<div class="erreurs" role="alert"></div><p class="alerte masque" role="status"></p><button class="bouton" type="submit">Accepter</button>`);
  let alerteVue = null;
  form.addEventListener('input', () => { // la proposition change : l'avertissement sera revérifié
    form.querySelector('.alerte').classList.add('masque');
    form.querySelector('[type="submit"]').textContent = 'Accepter';
    alerteVue = null;
  });
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const nouvelle = lire(form.elements);
    const prete = preparerAction(nouvelle);
    const zoneAlerte = form.querySelector('.alerte');
    form.querySelector('.erreurs').textContent = prete.impossible || '';
    if (prete.impossible) { zoneAlerte.classList.add('masque'); return; }
    // Un avertissement : on le montre AVANT d'enregistrer, et il faut appuyer une seconde fois
    const vu = JSON.stringify(nouvelle);
    if (prete.alerte && alerteVue !== vu) {
      alerteVue = vu;
      zoneAlerte.textContent = prete.alerte;
      zoneAlerte.classList.remove('masque');
      form.querySelector('[type="submit"]').textContent = 'Accepter quand même';
      return;
    }
    prete.appliquer();
    sauver();
    Object.assign(action, nouvelle, { resume: { titre: prete.titre, lignes: prete.lignes, alerte: prete.alerte || '' } });
    document.getElementById('feuille').close();
    conclure(message, action, 'modifiee');
  });
}

// ============================================================
// La phrase du matin et le mot d'après séance
// ============================================================
// L'interrupteur du Profil. Allumé par défaut ; coupé, rien ne part vers l'IA sans que tu écrives.
function motsAutoActifs() { return !etat.profil?.coachSilencieux; }
function peutRedessiner() {
  return !document.getElementById('feuille').open && !document.activeElement?.matches('input, select, textarea');
}
let essaiMatin = 0;
// Une seule fois par jour, le matin, à l'ouverture de l'appli. En cas d'échec : rien ne s'affiche.
async function majMotMatin() {
  if (!etat.profil || !motsAutoActifs() || !coachPossible() || choixRecuperation) return;
  const auj = cleDuJour();
  const heure = new Date().getHours();
  if (heure < 4 || heure >= 12 || (etat.profil.coachMatin && etat.profil.coachMatin.date === auj)) return;
  const recup = recuperationDu(auj);
  if (!recup && cacheWhoop.connecte && heure < 10) return; // la récup du matin arrive bientôt
  if (!recup && !reglagesSport()) return;
  if (Date.now() - essaiMatin < 30 * 60000) return;
  essaiMatin = Date.now();
  chatDuCompte();
  const compte = synchro.compte.id;
  try {
    const r = await appelerCoach({ mode: 'matin', donnees: contexteCoach() });
    if (!r.texte || !etat.profil || !synchro.compte || synchro.compte.id !== compte) return;
    etat.profil.coachMatin = { date: auj, texte: String(r.texte).slice(0, 400) };
    sauver();
    if (peutRedessiner()) afficher();
  } catch (e) { /* pas grave : l'appli marche sans */ }
}
async function motApresSeance(seance) {
  if (!motsAutoActifs() || !coachPossible() || !seanceRealisee(seance)) return;
  chatDuCompte();
  const compte = synchro.compte.id;
  try {
    const r = await appelerCoach({ mode: 'seance', donnees: contexteCoach({ seance }) });
    if (!r.texte || !synchro.compte || synchro.compte.id !== compte) return;
    const s = (etat.seances || []).find((x) => x.id === seance.id); // annulée entre-temps ?
    if (!s) return;
    s.motCoach = String(r.texte).slice(0, 400);
    sauver();
    if (peutRedessiner()) afficher();
  } catch (e) { /* pas grave */ }
}
// Sur Aujourd'hui : le mot de la séance du jour, sinon la phrase du matin
function htmlMotCoach(cle) {
  if (!motsAutoActifs()) return '';
  const s = seancesDuJour(cle).filter((x) => x.motCoach).pop();
  const matin = etat.profil.coachMatin;
  const texte = s ? s.motCoach : matin && matin.date === cle ? matin.texte : '';
  return texte ? `<button class="mot-coach" type="button" data-ouvrir-coach>${ICONE_BULLE}<span>${echapper(texte)}</span></button>` : '';
}

// ============================================================
// Le Profil : ce que le coach doit savoir
// ============================================================
function htmlCoachProfil() {
  const n = etat.profil.coachNotes || {};
  return `
    <label class="champ"><span>Mes écarts prévus</span><input class="saisie" data-note-coach="ecarts" maxlength="300" value="${echapper(n.ecarts || '')}" placeholder="Un restaurant le samedi soir…"></label>
      <p class="discret">Le coach en tient compte dans ses idées de repas, comme de tes allergies et de tes aliments refusés.</p>
    <label class="case"><input type="checkbox" id="coach-auto" ${motsAutoActifs() ? 'checked' : ''}><span class="nom">Messages automatiques</span></label>
      <p class="discret">Une phrase le matin et un mot après une séance. Pour les écrire, un résumé de tes données est envoyé à l’IA (Claude), sans ton nom ni ton e-mail. Coupés, rien ne part tout seul : le coach répond seulement quand tu lui écris.</p>`;
}
function brancherCoachProfil() {
  document.getElementById('coach-auto').addEventListener('change', (e) => {
    if (e.target.checked) delete etat.profil.coachSilencieux; else etat.profil.coachSilencieux = true;
    sauver();
  });
  document.querySelectorAll('[data-note-coach]').forEach((c) => c.addEventListener('change', () => {
    etat.profil.coachNotes = { ...(etat.profil.coachNotes || {}), [c.dataset.noteCoach]: c.value.trim() };
    majMenus(); // les recettes concernées sont remplacées
    sauver();
    document.getElementById('texte-exclusions').innerHTML = texteExclusions();
  }));
}
