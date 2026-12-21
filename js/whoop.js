// ============================================================
// whoop.js : la connexion à Whoop et ce que l'appli fait des données
// ============================================================
// L'appli ne voit JAMAIS les clés Whoop : elles restent côté Supabase (Edge Functions).
// L'appli demande seulement « connecter », « synchroniser », « déconnecter » à la fonction « whoop »,
// puis lit ses données Whoop (table whoop_donnees, protégée par la RLS).
//
// Ce qu'on en fait :
//  - les séances Whoop (dont le padel) remplissent le « réel » de la semaine, et la suite se réorganise ;
//  - récupération basse : la séance du jour est proposée en version plus légère ;
//  - la dépense de calories mesurée remplace la formule pour l'objectif ;
//  - sommeil et récupération dans l'écran Suivi.

const CLE_WHOOP = 'coach-v1-whoop';
const SYNCHRO_WHOOP_MIN = 15;     // au plus une synchro Whoop toutes les 15 minutes
const JOURS_DEPENSE_WHOOP = 14;   // la dépense : moyenne des 14 derniers jours complets…
const JOURS_DEPENSE_MINIMUM = 7;  // …s'il y en a au moins 7
const RECUP_BASSE = 34;           // sous 34 %, Whoop affiche la récupération en rouge
const SEANCE_WHOOP_MIN = 10;      // les activités de moins de 10 minutes sont ignorées

function lireCacheWhoop() {
  try { return Object.assign({ connecte: false, lignes: [] }, JSON.parse(localStorage.getItem(CLE_WHOOP)) || {}); } catch (e) { return { connecte: false, lignes: [] }; }
}
let cacheWhoop = lireCacheWhoop();
function ecrireCacheWhoop() { localStorage.setItem(CLE_WHOOP, JSON.stringify(cacheWhoop)); }
let messageWhoop = null;   // { texte, erreur } affiché dans le Profil
let whoopOccupe = false;

function whoopPossible() { return !!client && !!synchro.compte && !connexionPerdue; }

// ----- Appeler la fonction « whoop » (le jeton de session part tout seul) -----
async function appelerWhoop(action, extra = {}) {
  const { data, error } = await client.functions.invoke('whoop', { body: { action, ...extra } });
  if (error) {
    let detail = null;
    try { detail = await error.context.json(); } catch (e) { /* pas de détail */ }
    const err = new Error((detail && detail.erreur) || 'Whoop ne répond pas pour le moment.');
    err.base = detail && detail.erreur === 'base pas prête';
    err.code = detail && detail.code;
    throw err;
  }
  return data;
}

// ----- Les données Whoop par type -----
function whoopDe(type) { return (cacheWhoop.lignes || []).filter((l) => l.type === type); }
function recuperationDu(date) {
  const r = whoopDe('recuperation').find((l) => l.jour === date);
  return r && r.donnees.etat === 'SCORED' && !r.donnees.calibrage && typeof r.donnees.score === 'number' ? r.donnees : null;
}
function sommeilDu(date) {
  const nuits = whoopDe('sommeil').filter((l) => l.jour === date && !l.donnees.sieste && l.donnees.etat === 'SCORED');
  if (!nuits.length) return null;
  const principale = nuits.reduce((a, b) => (b.donnees.minutes > a.donnees.minutes ? b : a)).donnees;
  return { minutes: nuits.reduce((t, n) => t + (n.donnees.minutes || 0), 0), performance: principale.performance };
}

// ============================================================
// Synchroniser : la fonction lit Whoop, puis on relit nos données
// ============================================================
async function synchroniserWhoop(forcer = false) {
  if (!whoopPossible() || whoopOccupe) return;
  if (!forcer && cacheWhoop.essai && Date.now() - cacheWhoop.essai < SYNCHRO_WHOOP_MIN * 60000) return;
  whoopOccupe = true;
  cacheWhoop.essai = Date.now();
  ecrireCacheWhoop();
  try {
    const r = await appelerWhoop('synchroniser');
    if (!r.connecte) {
      const etaitConnecte = cacheWhoop.connecte;
      cacheWhoop = { connecte: false, lignes: [], essai: cacheWhoop.essai };
      ecrireCacheWhoop();
      if (r.reconnecter) messageWhoop = { texte: 'Whoop ne reconnaît plus la connexion. Reconnecte ton Whoop.', erreur: true };
      if (etaitConnecte) { retirerDonneesWhoop(false); rafraichirApresWhoop(); }
      return;
    }
    const depuis = ajouterJours(cleDuJour(), -45);
    const { data, error } = await client.from('whoop_donnees').select('type, whoop_id, jour, donnees').gte('jour', depuis).order('jour');
    if (error) throw new Error('Lecture des données Whoop impossible.');
    cacheWhoop = { connecte: true, derniereSynchro: r.derniereSynchro, essai: cacheWhoop.essai, lignes: data || [] };
    ecrireCacheWhoop();
    if (appliquerWhoop()) sauver();
    rafraichirApresWhoop();
    importerHistoriqueWhoop(); // une seule fois : les 6 mois d'avant (pour « Ce qu'on remarque »)
  } catch (e) {
    messageWhoop = { texte: e.base ? `La base n’est pas prête : lance le script whoop.sql dans Supabase${e.code ? ` (code ${e.code})` : ''}.` : e.message, erreur: true };
    rafraichirApresWhoop();
  } finally {
    whoopOccupe = false;
  }
}
// L'historique Whoop des 6 derniers mois, demandé une seule fois (il reste ensuite dans le compte)
const JOURS_HISTORIQUE_WHOOP = 180;
let historiqueEnCours = false;
async function importerHistoriqueWhoop() {
  if (!etat.profil || etat.profil.whoopHistorique || historiqueEnCours) return;
  historiqueEnCours = true;
  try { await demanderHistoriqueWhoop(); } finally { historiqueEnCours = false; }
}
async function demanderHistoriqueWhoop() {
  try {
    const r = await appelerWhoop('historique', { jours: JOURS_HISTORIQUE_WHOOP });
    if (!r.connecte) return;
    etat.profil.whoopHistorique = cleDuJour();
    sauver();
    majLiens(true); // de nouvelles données : on recalcule les liens tout de suite
  } catch (e) {
    messageWhoop = { texte: 'L’historique Whoop (6 mois) n’a pas pu être récupéré : nouvel essai à la prochaine ouverture.', erreur: true };
  }
}
function rafraichirApresWhoop() {
  const enSaisie = document.getElementById('feuille').open || document.activeElement?.matches('input, select, textarea');
  if (!enSaisie) afficher();
}

// ============================================================
// Appliquer les données : séances réelles et dépense
// ============================================================
// Le sport Whoop -> le type de séance de l'appli
function typeDepuisWhoop(sport) {
  const s = String(sport || '').toLowerCase().replace(/[_-]/g, ' ');
  if (/padel|paddle/.test(s)) return 'padel';
  if (/run|jog|track/.test(s)) return 'footing';
  if (/cycl|spin|bik|velo/.test(s)) return 'velo';
  if (/row/.test(s)) return 'rameur';
  if (/weight|strength|power|functional|crossfit|body ?build|calisthenics/.test(s)) return 'muscu';
  if (/yoga|stretch|pilates|mobility/.test(s)) return 'mobilite';
  return 'autre';
}
function nomSportWhoop(sport) {
  const s = String(sport || 'activité').replace(/[_-]/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
// La séance prévue ce jour-là correspond-elle à ce que Whoop a enregistré ?
function correspondAuPrevu(type, prevu) {
  if (!prevu) return false;
  if (type === 'padel') return prevu.type === 'padel';
  if (type === 'muscu') return prevu.type === 'muscu';
  if (type === 'mobilite') return ['leger', 'recup'].includes(prevu.type);
  if (prevu.type !== 'cardio') return false;
  if (type === 'footing') return ['footing', 'longue', 'fractionne', 'agilite'].includes(prevu.sorte);
  if (type === 'velo') return /^velo/.test(prevu.sorte);
  if (type === 'rameur') return /^rameur/.test(prevu.sorte);
  return false;
}
// Même famille d'effort (pour reconnaître une séance déjà notée à la main)
function memeFamille(a, b) {
  const famille = (t) => ({ fractionne: 'footing' }[t] || t);
  return famille(a) === famille(b);
}

function appliquerWhoop() {
  let change = false;
  etat.seances = etat.seances || [];
  const auj = cleDuJour();
  const semainesTouchees = new Set();

  whoopDe('seance').forEach(({ whoop_id: id, jour, donnees: w }) => {
    if (jour > auj || (w.minutes || 0) < SEANCE_WHOOP_MIN) return;
    const infos = { id, sport: w.sport, kcal: w.kcal, fcMoy: w.fcMoy, fcMax: w.fcMax, effort: w.effort };
    let type = typeDepuisWhoop(w.sport);
    const distance = w.distance ? Math.round(w.distance / 10) / 100 : null;

    // 1. Déjà importée : on met à jour les chiffres Whoop (sans toucher à ce que tu as noté)
    const deja = etat.seances.find((s) => s.whoop && s.whoop.id === id);
    if (deja) {
      if (JSON.stringify(deja.whoop) !== JSON.stringify(infos)) { deja.whoop = infos; change = true; }
      return;
    }
    // 2. Une séance notée à la main le même jour, de la même famille : on la complète
    const plan = etat.plansSport && etat.plansSport[lundiDe(jour)];
    const prevu = plan && plan.jours[jour];
    const notee = seancesDuJour(jour).find((s) => !s.whoop && seanceRealisee(s)
      && (memeFamille(s.type, type) || (s.statut === 'fait' && correspondAuPrevu(type, prevu))));
    if (notee) {
      notee.whoop = infos;
      if (!notee.distance && distance && TYPES_REELS[notee.type]?.course) notee.distance = distance;
      change = true;
      return;
    }
    // 3. Une nouvelle séance réelle : « comme prévu » si elle correspond au plan du jour
    if (type === 'footing' && prevu && prevu.sorte === 'fractionne' && correspondAuPrevu(type, prevu)) type = 'fractionne';
    const prevue = correspondAuPrevu(type, prevu) && !seancesDuJour(jour).some((s) => s.planId === prevu.id);
    const seance = {
      id: nouvelId(), date: jour, statut: prevue ? 'fait' : 'ajoutee', type, duree: w.minutes, source: 'whoop', whoop: infos,
      ...(prevue ? { planId: prevu.id } : {}),
      ...(type === 'muscu' ? { focus: prevue ? prevu.focus : undefined, zone: prevue ? prevu.focus : 'complet' } : {}),
      ...(prevue && prevu.sorte ? { sorte: prevu.sorte } : {}),
      ...(distance && TYPES_REELS[type]?.course ? { distance, allure: Math.round(allureDe(w.minutes, distance)) } : {})
    };
    etat.seances.push(seance);
    majReferencesDepuis(seance);
    semainesTouchees.add(lundiDe(jour));
    change = true;
  });

  // La suite de la semaine en cours se réorganise avec ce qui a vraiment été fait
  if (semainesTouchees.size) reorganiser(lundiDe(auj));

  // La dépense mesurée par Whoop : moyenne des journées complètes récentes
  const debut = ajouterJours(auj, -JOURS_DEPENSE_WHOOP);
  const jours = whoopDe('cycle').filter((l) => l.jour >= debut && l.jour < auj && l.donnees.fin && l.donnees.etat === 'SCORED' && l.donnees.kcal > 800);
  if (etat.profil && jours.length >= JOURS_DEPENSE_MINIMUM) {
    const kcal = Math.round(jours.reduce((t, l) => t + l.donnees.kcal, 0) / jours.length / 10) * 10;
    const avant = etat.profil.depenseWhoop;
    if (!avant || Math.abs(avant.kcal - kcal) >= 30 || avant.jours !== jours.length) {
      etat.profil.depenseWhoop = { kcal, jours: jours.length, depuis: avant ? avant.depuis : auj, maj: auj };
      change = true;
    }
  }
  return change;
}

// À la déconnexion : on retire tout ce qui vient de Whoop (promis dans la politique de confidentialité)
function retirerDonneesWhoop(sauvegarder = true) {
  const avant = (etat.seances || []).length;
  etat.seances = (etat.seances || []).filter((s) => s.source !== 'whoop');
  etat.seances.forEach((s) => { delete s.whoop; });
  if (etat.profil) delete etat.profil.depenseWhoop;
  if (etat.seances.length !== avant) reorganiser(lundiDe(cleDuJour()));
  if (sauvegarder) sauver();
}

// ============================================================
// Récupération basse : la séance du jour en version plus légère
// ============================================================
function seanceAAlleger(s) {
  return s && !s.legere && (s.intensite === 'intense' || s.type === 'test' || (s.type === 'cardio' && s.sorte === 'longue'));
}
function versionLegere(s, date) {
  const r = reglagesSport();
  let l;
  if (s.type === 'muscu') {
    l = { ...s, duree: Math.round((s.duree * 0.7) / 5) * 5, exercices: (s.exercices || []).map((e) => (e.series > 1 ? { ...e, series: e.series - 1 } : e)) };
  } else if (s.type === 'test') {
    l = seanceLegere(false, 0, r); // un test se fait sur des jambes fraîches : on le repousse
  } else if (s.type === 'cardio' && s.sorte === 'longue') {
    l = { ...s, duree: Math.round((s.duree * 0.7) / 5) * 5 };
  } else if (s.type === 'cardio') {
    const facile = sportFacile();
    l = { ...seanceCardio(facile === 'course' ? 'footing' : facile, r, semaineDepuisDebut(lundiDe(date))) };
    l.duree = Math.min(l.duree, 30);
  } else {
    l = { ...s };
  }
  l.id = s.id;
  l.titre = `${l.titre} · version légère`;
  l.legere = true;
  l.normale = s;
  l.pourquoi = 'Ta récupération Whoop est basse aujourd’hui : séance allégée pour récupérer sans perdre le fil.';
  return l;
}
// À l'affichage du jour : on réapplique le choix (le plan du jour a pu être reconstruit)
function appliquerChoixRecup(plan, date) {
  const choix = (plan.choixRecup || {})[date];
  const s = plan.jours[date];
  if (choix === 'legere' && seanceAAlleger(s) && !seancesDuJour(date).length) { plan.jours[date] = versionLegere(s, date); sauver(); }
}
function htmlRecuperationBasse(plan, date) {
  if (date !== cleDuJour() || seancesDuJour(date).length) return '';
  const recup = recuperationDu(date);
  if (!recup || recup.score >= RECUP_BASSE) return '';
  const s = plan.jours[date];
  if (s && s.legere) {
    return `<section class="carte recup-basse"><p class="texte"><b>Récupération ${fmt(recup.score)} %</b> : version légère choisie.</p>
      <button class="lien gauche-lien" type="button" data-recup="normale">Revenir à la séance normale</button></section>`;
  }
  if (!seanceAAlleger(s) || (plan.choixRecup || {})[date] === 'normale') return '';
  return `
    <section class="carte recup-basse">
      <p class="texte"><b>Récupération basse : ${fmt(recup.score)} %.</b> Ton corps n’a pas fini de récupérer. On te propose une version plus légère de la séance du jour.</p>
      <div class="deux-boutons">
        <button class="bouton" type="button" data-recup="legere">Version légère</button>
        <button class="bouton secondaire" type="button" data-recup="normale">Garder la normale</button>
      </div>
    </section>`;
}
function brancherRecuperationBasse(plan, date) {
  document.querySelectorAll('[data-recup]').forEach((b) => b.addEventListener('click', () => {
    plan.choixRecup = plan.choixRecup || {};
    plan.choixRecup[date] = b.dataset.recup;
    const s = plan.jours[date];
    if (b.dataset.recup === 'legere' && seanceAAlleger(s)) plan.jours[date] = versionLegere(s, date);
    if (b.dataset.recup === 'normale' && s && s.legere) plan.jours[date] = s.normale;
    sauver();
    afficher();
  }));
}

// ============================================================
// Le Profil : connecter / déconnecter
// ============================================================
function texteIlYA(iso) {
  if (!iso) return 'jamais';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (min < 2) return 'à l’instant';
  if (min < 60) return `il y a ${min} min`;
  if (min < 48 * 60) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} jours`;
}
function htmlWhoop() {
  if (!client) return '';
  const message = messageWhoop ? `<p class="${messageWhoop.erreur ? 'erreurs' : 'discret'}" role="status">${echapper(messageWhoop.texte)}</p>` : '';
  if (!synchro.compte) {
    return `<section><h2>Whoop</h2><p class="discret">Connecte-toi à ton compte (plus haut) pour relier ton Whoop.</p></section>`;
  }
  if (cacheWhoop.connecte) {
    const d = etat.profil && etat.profil.depenseWhoop;
    return `
      <section>
        <h2>Whoop</h2>
        <div class="liste">
          <div class="ligne"><span>Connecté</span><span class="valeur">mis à jour ${texteIlYA(cacheWhoop.derniereSynchro)}</span></div>
          ${d ? `<div class="ligne"><span>Dépense mesurée</span><span class="valeur">${fmt(d.kcal)} kcal par jour</span></div>` : ''}
        </div>
        <p class="discret">Tes séances, ton sommeil, ta récupération et ta dépense arrivent tout seuls.${d ? '' : ' La dépense remplacera la formule dès qu’il y aura 7 jours complets.'}</p>
        ${message}
        <button class="bouton secondaire" type="button" id="whoop-maj"${whoopOccupe ? ' disabled' : ''}>${whoopOccupe ? 'Mise à jour…' : 'Mettre à jour maintenant'}</button>
        <button class="lien" type="button" id="whoop-deconnecter">Déconnecter mon Whoop</button>
      </section>`;
  }
  return `
    <section>
      <h2>Whoop</h2>
      <p class="discret">Relie ton Whoop : tes séances (dont le padel) se notent toutes seules, ta dépense réelle remplace la formule, et ton sommeil et ta récupération apparaissent dans Suivi. Les clés Whoop restent dans ton compte Supabase, jamais sur le téléphone.</p>
      ${message}
      <button class="bouton secondaire" type="button" id="whoop-connecter">Connecter mon Whoop</button>
    </section>`;
}
function brancherWhoop() {
  const connecter = document.getElementById('whoop-connecter');
  if (connecter) connecter.addEventListener('click', async () => {
    connecter.disabled = true;
    connecter.textContent = 'Ouverture de Whoop…';
    try {
      const { url } = await appelerWhoop('connecter', { retour: location.origin + location.pathname });
      location.href = url; // la page d'autorisation de Whoop
    } catch (e) {
      messageWhoop = { texte: e.base ? `La base n’est pas prête : lance le script whoop.sql dans Supabase${e.code ? ` (code ${e.code})` : ''}.` : e.message, erreur: true };
      afficher();
    }
  });
  const maj = document.getElementById('whoop-maj');
  if (maj) maj.addEventListener('click', () => { messageWhoop = null; synchroniserWhoop(true); afficher(); });
  const deconnecter = document.getElementById('whoop-deconnecter');
  if (deconnecter) deconnecter.addEventListener('click', async () => {
    if (!confirm('Déconnecter ton Whoop ?\n\nLes clés Whoop et toutes les données Whoop seront effacées de ton compte, y compris les séances ajoutées par Whoop. Tu pourras le reconnecter plus tard.')) return;
    deconnecter.disabled = true;
    try {
      await appelerWhoop('deconnecter');
      cacheWhoop = { connecte: false, lignes: [] };
      ecrireCacheWhoop();
      retirerDonneesWhoop();
      messageWhoop = { texte: 'Whoop déconnecté. Ses données ont été effacées.' };
    } catch (e) {
      messageWhoop = { texte: e.message, erreur: true };
    }
    afficher();
  });
}

// ============================================================
// Suivi : sommeil et récupération
// ============================================================
function texteMinutes(min) { return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`; }
function htmlSommeilRecuperation() {
  if (!cacheWhoop.connecte) return '';
  const auj = cleDuJour();
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(auj, -i));
  const lignes = jours.map((d) => ({ d, s: sommeilDu(d), r: recuperationDu(d) })).filter((x) => x.s || x.r);
  if (!lignes.length) return `<section><h2>Sommeil et récupération</h2><p class="discret">Pas encore de données Whoop sur les 7 derniers jours.</p></section>`;
  const dernier = lignes[0];
  const couleur = (score) => (score >= 67 ? 'haute' : score >= RECUP_BASSE ? 'moyenne' : 'basse');
  return `
    <section>
      <h2>Sommeil et récupération</h2>
      <div class="chiffres-whoop">
        ${dernier.r ? `<div><span class="discret">Récupération</span><b class="recup-${couleur(dernier.r.score)}">${fmt(dernier.r.score)} %</b></div>` : ''}
        ${dernier.s ? `<div><span class="discret">Sommeil</span><b>${texteMinutes(dernier.s.minutes)}</b></div>` : ''}
        ${dernier.r && dernier.r.vfc ? `<div><span class="discret">VFC</span><b>${fmt(Math.round(dernier.r.vfc))} ms</b></div>` : ''}
        ${dernier.r && dernier.r.fcRepos ? `<div><span class="discret">FC repos</span><b>${fmt(dernier.r.fcRepos)}</b></div>` : ''}
      </div>
      <p class="discret">${dernier.d === auj ? 'Cette nuit' : dateCourte(dernier.d)}, d’après ton Whoop.</p>
      <div class="liste">
        ${lignes.map(({ d, s, r }) => `<div class="ligne"><span>${d === auj ? 'Aujourd’hui' : dateCourte(d)}</span><span class="valeur">${s ? texteMinutes(s.minutes) : '–'} · ${r ? `<span class="recup-${couleur(r.score)}">${fmt(r.score)} %</span>` : '–'}</span></div>`).join('')}
      </div>
    </section>`;
}

// ============================================================
// Au démarrage : retour de la page Whoop, puis synchro
// ============================================================
function demarrerWhoop() {
  const params = new URLSearchParams(location.search);
  const retour = params.get('whoop');
  if (retour) {
    messageWhoop = {
      connecte: { texte: 'Whoop connecté. Récupération de tes données…' },
      annule: { texte: 'Connexion Whoop annulée.', erreur: true },
      expire: { texte: 'La demande a expiré. Recommence la connexion.', erreur: true },
      refuse: { texte: 'Connexion refusée : recommence depuis ce bouton.', erreur: true },
      erreur: { texte: 'Whoop n’a pas pu finir la connexion. Réessaie dans un moment.', erreur: true }
    }[retour] || null;
    history.replaceState(null, '', location.pathname + location.hash);
    if (retour === 'connecte') { cacheWhoop.connecte = true; ecrireCacheWhoop(); }
    afficher();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') synchroniserWhoop(); });
  return synchroniserWhoop(retour === 'connecte').then(() => {
    if (retour === 'connecte' && cacheWhoop.connecte) { messageWhoop = { texte: 'Whoop connecté. Tes données sont à jour.' }; rafraichirApresWhoop(); }
    // L'historique, même si la synchro a été sautée (faite il y a moins de 15 min)
    if (cacheWhoop.connecte) return importerHistoriqueWhoop();
  });
}
