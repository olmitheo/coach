// ============================================================
// notifications.js : les rappels (sans IA, des règles simples)
// ============================================================
// Comment ça marche :
// 1. Sur l'iPhone, « Activer les notifications » demande l'autorisation, puis enregistre ce
//    téléphone dans la table notif_abonnements (protégée par la RLS).
// 2. L'appli calcule les rappels des 7 prochains jours (repas, séance, pesée, bilan) et les range
//    dans la table notif_prevues. Dès qu'une chose est faite (repas noté, séance notée…), le
//    rappel correspondant est retiré.
// 3. Toutes les 5 minutes, une tâche planifiée Supabase appelle la fonction « notifications »,
//    qui envoie ceux dont l'heure est arrivée : 3 par jour au maximum, jamais entre 22 h et 8 h.
// Les heures suivent le fuseau horaire du téléphone (il est recalculé à chaque ouverture).

// La clé PUBLIQUE VAPID (elle n'est pas secrète). La clé privée est seulement dans les secrets Supabase.
const CLE_PUBLIQUE_VAPID = 'BE9wmuv7Mh4eyaAHencu668spJs548MGQDWKiniAHcUYUK-9HBkAwOpz0guV2ESIwqZd5yCmEJYEvKyl0dh_MVg';
const HEURE_MIN_NOTIF = '08:00';
const HEURE_MAX_NOTIF = '21:59';
const JOURS_PROGRAMMES = 7;
const CLE_SIGNATURE_NOTIF = 'coach-v1-notif-signature';

const RAPPELS = [
  { id: 'dejeuner', nom: 'Déjeuner', detail: 'si aucun déjeuner n’est noté', heure: '14:00' },
  { id: 'diner', nom: 'Dîner', detail: 'si aucun dîner n’est noté', heure: '21:30' },
  { id: 'seance', nom: 'Séance', detail: 'si la séance du jour n’est pas notée (rien les jours de repos ni en pause)', heure: '18:00' },
  { id: 'pesee', nom: 'Pesée', detail: 'le matin, les jours cochés ci-dessous', heure: '08:00' },
  { id: 'bilan', nom: 'Bilan de la semaine', detail: 'le dimanche', heure: '20:00' },
  { id: 'felicitations', nom: 'Félicitations', detail: 'palier atteint, objectif atteint, record battu' }
];
const TYPES_RAPPEL = ['dejeuner', 'diner', 'seance', 'pesee', 'bilan'];
const JOURS_PESEE_DEFAUT = ['lun', 'jeu', 'sam'];

let pushIci = null;      // ce téléphone est-il abonné ? (null = pas encore vérifié)
let messageNotif = '';   // le dernier message affiché dans le Profil
let minuterieNotif = null;
const evenementsEnAttente = [];

// ----- Les réglages (dans le profil : ils suivent le compte) -----
function reglagesNotif() {
  const n = (etat.profil && etat.profil.notifications) || {};
  const rappels = {};
  RAPPELS.forEach((r) => {
    const reg = (n.rappels && n.rappels[r.id]) || {};
    rappels[r.id] = { on: reg.on !== false, heure: reg.heure || r.heure };
  });
  return { active: !!n.active, rappels, joursPesee: n.joursPesee || JOURS_PESEE_DEFAUT.slice() };
}
function changerReglagesNotif(modif) {
  const n = reglagesNotif();
  modif(n);
  etat.profil.notifications = n;
}

function pushPossible() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}
const clientPret = () => typeof client !== 'undefined' && client && synchro.compte;
function fuseauDuTelephone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris'; } catch (e) { return 'Europe/Paris'; }
}
function b64uEnOctets(s) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
function erreurBaseNotif(error) {
  return error && (error.code === 'PGRST205' || error.code === '42P01' || error.code === '42501')
    ? `La base n’est pas prête : lance le script notifications.sql dans Supabase (code ${error.code}).`
    : 'Le serveur ne répond pas pour le moment. Réessaie plus tard.';
}

// ============================================================
// Le service worker : au démarrage de l'appli
// ============================================================
function enregistrerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').catch(() => { /* navigateur sans service worker */ });
  // Une notification touchée alors que l'appli est déjà ouverte : on va au bon écran
  navigator.serviceWorker.addEventListener('message', (ev) => {
    if (ev.data && ev.data.type === 'ouvrir' && ev.data.lien) location.hash = ev.data.lien;
  });
}

// Après la connexion au compte : ce téléphone est-il abonné ? son fuseau a-t-il changé ?
async function demarrerNotifications() {
  if (!pushPossible()) { pushIci = false; return; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const abo = await reg.pushManager.getSubscription();
    pushIci = !!abo && Notification.permission === 'granted';
    if (pushIci && clientPret()) await enregistrerAbonnement(abo); // met à jour le fuseau
  } catch (e) { pushIci = false; }
  evenementsEnAttente.splice(0).forEach((ev) => notifierEvenement(...ev));
  programmerNotifications();
  if (location.hash === '#profil') afficher();
}

async function enregistrerAbonnement(abo) {
  const j = abo.toJSON();
  const { error } = await client.from('notif_abonnements').upsert({
    endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth,
    fuseau: fuseauDuTelephone(), modifie_le: new Date().toISOString()
  }, { onConflict: 'user_id,endpoint' });
  if (error) throw Object.assign(new Error(erreurBaseNotif(error)), { base: true });
}

// ----- Le bouton « Activer les notifications » -----
async function activerNotifications() {
  messageNotif = '';
  try {
    const permission = await Notification.requestPermission(); // la fenêtre de l'iPhone
    if (permission !== 'granted') {
      messageNotif = 'Autorisation refusée. Tu peux la donner plus tard dans Réglages > Notifications > Coach.';
      return;
    }
    const reg = await navigator.serviceWorker.ready;
    const abo = (await reg.pushManager.getSubscription())
      || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uEnOctets(CLE_PUBLIQUE_VAPID) });
    await enregistrerAbonnement(abo);
    pushIci = true;
    changerReglagesNotif((n) => { n.active = true; });
    sauver();
    await programmerNotifications(true);
    messageNotif = 'Notifications activées sur ce téléphone.';
  } catch (e) {
    messageNotif = e.base ? e.message : 'Impossible d’activer les notifications pour le moment.';
  }
}

// Coupe les rappels de CE téléphone, des deux côtés : sa ligne dans le compte, puis l'abonnement du navigateur.
// Un seul des deux suffit pour que plus rien n'arrive. Jamais bloquant : chaque étape a 5 secondes au plus.
// À appeler AVANT de fermer la session : sans elle, on n'a plus le droit d'effacer la ligne.
const avantDelai = (promesse) => Promise.race([promesse, new Promise((_, non) => { setTimeout(() => non(new Error('délai')), 5000); })]);
async function desabonnerCeTelephone() {
  clearTimeout(minuterieNotif);
  if (!pushPossible()) return { ligne: true, navigateur: true };
  let abo = null;
  try {
    const reg = await avantDelai(navigator.serviceWorker.getRegistration());
    abo = reg ? await avantDelai(reg.pushManager.getSubscription()) : null;
  } catch (e) { return { ligne: false, navigateur: false }; }
  const fait = { ligne: !abo, navigateur: !abo };
  if (abo) {
    try {
      const { error } = await avantDelai(client.from('notif_abonnements').delete().eq('endpoint', abo.endpoint));
      fait.ligne = !error;
    } catch (e) { /* hors ligne : l'adresse coupée juste après sera oubliée par le serveur */ }
    try { fait.navigateur = await avantDelai(abo.unsubscribe()); } catch (e) { /* on regarde si la ligne est partie */ }
  }
  if (fait.navigateur) pushIci = false;
  return fait;
}
async function desactiverSurCeTelephone() {
  const { navigateur } = await desabonnerCeTelephone();
  messageNotif = navigateur ? 'Notifications désactivées sur ce téléphone.' : 'Impossible de désactiver pour le moment.';
}

async function envoyerNotificationTest() {
  messageNotif = '';
  const { data, error } = await client.functions.invoke('notifications', { body: { action: 'test' } });
  if (error) {
    let detail = null;
    try { detail = await error.context.json(); } catch (e) { /* pas de détail */ }
    messageNotif = detail && detail.erreur === 'base pas prête'
      ? `La base n’est pas prête : lance le script notifications.sql dans Supabase (code ${detail.code}).`
      : 'Le serveur ne répond pas pour le moment.';
  } else if (!data.abonnements) messageNotif = 'Aucun téléphone abonné : appuie d’abord sur « Activer les notifications ».';
  else messageNotif = data.recues ? 'Notification test envoyée : elle arrive dans quelques secondes.' : 'L’envoi a échoué. Désactive puis réactive les notifications.';
}

// ============================================================
// Les règles : quels rappels pour les 7 prochains jours ?
// ============================================================
function dateLocale(jour, heure) {
  const [a, m, j] = jour.split('-').map(Number);
  const [h, mi] = heure.split(':').map(Number);
  return new Date(a, m - 1, j, h, mi);
}

function rappelsAPrevoir() {
  const { rappels: reg, joursPesee } = reglagesNotif();
  const auj = cleDuJour();
  const maintenant = Date.now();
  const fuseau = fuseauDuTelephone();
  const liste = [];
  const ajouter = (type, jour, titre, texte, lien) => {
    const quand = dateLocale(jour, reg[type].heure);
    const expire = new Date(quand.getTime() + 2 * 3600000); // trop tard 2 h après
    if (expire.getTime() <= maintenant) return;
    liste.push({ cle: `${type}-${jour}`, type, quand: quand.toISOString(), expire: expire.toISOString(), fuseau, titre, texte, lien });
  };
  for (let i = 0; i < JOURS_PROGRAMMES; i += 1) {
    const d = ajouterJours(auj, i);
    const journee = (etat.journal && etat.journal[d]) || {};
    if (reg.dejeuner.on && !(journee.dejeuner || []).length) ajouter('dejeuner', d, 'Déjeuner', 'Tu n’as pas noté ton déjeuner.', '#repas');
    if (reg.diner.on && !(journee.diner || []).length) ajouter('diner', d, 'Dîner', 'Tu n’as pas noté ton dîner.', '#repas');
    if (reg.seance.on && reglagesSport() && !enPause(d) && !seancesDuJour(d).length) {
      // La semaine en cours est toujours prévue ; les suivantes seulement si elles le sont déjà
      const lundi = lundiDe(d);
      const plan = lundi === lundiDe(auj) ? planDeLaSemaine(lundi) : (etat.plansSport || {})[lundi];
      const s = plan && plan.jours && plan.jours[d];
      if (s && s.type !== 'repos' && !s.pause) ajouter('seance', d, 'Séance du jour', `Ta séance ${reg.seance.heure >= '17:00' ? 'de ce soir' : 'du jour'} : ${s.titre}.`, '#sport');
    }
    if (reg.pesee.on && joursPesee.includes(JOURS[jourSemaine(d)].id) && !(etat.pesees || []).some((p) => p.date === d)) {
      ajouter('pesee', d, 'Pesée', 'Pense à te peser.', '#suivi');
    }
    if (reg.bilan.on && jourSemaine(d) === 6 && etat.bilanVu !== d) ajouter('bilan', d, 'Bilan', 'Ton bilan de la semaine est prêt.', '#bilan');
  }
  return liste;
}

// Envoie la liste dans le compte : ajoute les nouveaux rappels, retire ceux qui ne servent plus
async function programmerNotifications(forcer = false) {
  if (!clientPret() || !etat.profil || !reglagesNotif().active) return;
  const liste = rappelsAPrevoir();
  const signature = JSON.stringify(liste);
  if (!forcer && localStorage.getItem(CLE_SIGNATURE_NOTIF) === signature) return;
  try {
    let effacer = client.from('notif_prevues').delete().is('envoyee', null).in('type', TYPES_RAPPEL);
    if (liste.length) effacer = effacer.not('cle', 'in', `(${liste.map((r) => `"${r.cle}"`).join(',')})`);
    const { error: e1 } = await effacer;
    if (e1) throw e1;
    if (liste.length) {
      const { error: e2 } = await client.from('notif_prevues').upsert(liste, { onConflict: 'user_id,cle' });
      if (e2) throw e2;
    }
    localStorage.setItem(CLE_SIGNATURE_NOTIF, signature);
  } catch (e) { /* hors ligne ou base pas prête : on réessaiera à la prochaine sauvegarde */ }
}
// Appelé après chaque sauvegarde : on attend 3 s pour regrouper les changements
function planifierNotifications() {
  clearTimeout(minuterieNotif);
  minuterieNotif = setTimeout(() => programmerNotifications(), 3000);
}

// Un événement à fêter (palier, objectif, record) : notification dès que possible (pas la nuit)
function notifierEvenement(cle, titre, texte, lien) {
  const reg = reglagesNotif();
  if (!reg.active || !reg.rappels.felicitations.on) return;
  if (!clientPret()) { evenementsEnAttente.push([cle, titre, texte, lien]); return; }
  const maintenant = Date.now();
  client.from('notif_prevues').upsert({
    cle, type: 'felicitation', quand: new Date(maintenant).toISOString(),
    expire: new Date(maintenant + 36 * 3600000).toISOString(), fuseau: fuseauDuTelephone(), titre, texte, lien
  }, { onConflict: 'user_id,cle', ignoreDuplicates: true }).then(() => {}, () => {});
}

// ============================================================
// Le Profil : la section « Notifications »
// ============================================================
function htmlNotificationsProfil() {
  const reg = reglagesNotif();
  let etatIci;
  if (!pushPossible()) etatIci = '<p class="discret">Sur iPhone, les notifications marchent seulement dans l’appli installée sur l’écran d’accueil (iOS 16.4 ou plus récent).</p>';
  else if (!synchro.compte) etatIci = '<p class="discret">Connecte-toi à ton compte pour recevoir des rappels.</p>';
  else if (Notification.permission === 'denied') etatIci = '<p class="discret">Les notifications sont bloquées pour Coach. Pour les autoriser : Réglages de l’iPhone > Notifications > Coach.</p>';
  else if (!pushIci) etatIci = '<button class="bouton" type="button" id="activer-notif">Activer les notifications</button>';
  else {
    etatIci = `
      <p class="texte">Activées sur ce téléphone.</p>
      <div class="deux-boutons">
        <button class="bouton secondaire" type="button" id="tester-notif">Envoyer une notification test</button>
        <button class="bouton secondaire" type="button" id="desactiver-notif">Désactiver ici</button>
      </div>`;
  }
  const lignes = RAPPELS.map((r) => `
    <div class="ligne-rappel">
      <label class="case"><input type="checkbox" data-rappel="${r.id}" ${reg.rappels[r.id].on ? 'checked' : ''}>
        <span><b>${r.nom}</b><br><span class="discret">${r.detail}</span></span>
      </label>
      ${r.heure ? `<input class="saisie heure" type="time" data-heure="${r.id}" value="${reg.rappels[r.id].heure}" min="${HEURE_MIN_NOTIF}" max="${HEURE_MAX_NOTIF}" step="300" aria-label="Heure du rappel ${r.nom}">` : ''}
    </div>
    ${r.id === 'pesee' ? `<fieldset class="jours-pesee"><legend class="cache">Mes jours de pesée</legend>
      <div class="pastilles jours">${JOURS.map((j) => `
        <label><input type="checkbox" data-jour-pesee="${j.id}" ${reg.joursPesee.includes(j.id) ? 'checked' : ''}><span aria-hidden="true">${j.court}</span><span class="cache">${j.nom}</span></label>`).join('')}</div>
    </fieldset>` : ''}`).join('');
  return `
    ${etatIci}
      ${messageNotif ? `<p class="discret" role="status">${echapper(messageNotif)}</p>` : ''}
      ${reg.active || pushIci ? `<div class="rappels">${lignes}</div>
      <p class="discret">Au maximum 3 par jour, jamais entre 22 h et 8 h, à l’heure de ton téléphone. Pas de rappel pour ce qui est déjà fait.</p>` : ''}`;
}

function brancherNotificationsProfil() {
  const relancer = (action) => async (ev) => {
    ev.target.disabled = true;
    await action();
    afficher();
    const s = document.getElementById('section-notifications');
    if (s) s.scrollIntoView({ block: 'center' });
  };
  const a = document.getElementById('activer-notif');
  if (a) a.addEventListener('click', relancer(activerNotifications));
  const t = document.getElementById('tester-notif');
  if (t) t.addEventListener('click', relancer(envoyerNotificationTest));
  const d = document.getElementById('desactiver-notif');
  if (d) d.addEventListener('click', relancer(desactiverSurCeTelephone));
  document.querySelectorAll('[data-rappel]').forEach((c) => c.addEventListener('change', () => {
    changerReglagesNotif((n) => { n.rappels[c.dataset.rappel].on = c.checked; });
    sauver();
  }));
  document.querySelectorAll('[data-jour-pesee]').forEach((c) => c.addEventListener('change', () => {
    const jours = [...document.querySelectorAll('[data-jour-pesee]:checked')].map((x) => x.dataset.jourPesee);
    changerReglagesNotif((n) => { n.joursPesee = jours; });
    sauver();
  }));
  document.querySelectorAll('[data-heure]').forEach((h) => h.addEventListener('change', () => {
    let v = h.value || RAPPELS.find((r) => r.id === h.dataset.heure).heure;
    if (v < HEURE_MIN_NOTIF) v = HEURE_MIN_NOTIF; // jamais avant 8 h…
    if (v > HEURE_MAX_NOTIF) v = HEURE_MAX_NOTIF; // …ni après 22 h
    h.value = v;
    changerReglagesNotif((n) => { n.rappels[h.dataset.heure].heure = v; });
    sauver();
  }));
}
