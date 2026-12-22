// ============================================================
// sw.js : le « service worker » de l'appli
// ============================================================
// Il tourne en arrière-plan, même appli fermée. Il fait trois choses :
// 1. afficher une notification quand le serveur en envoie une ;
// 2. ouvrir le bon écran de l'appli quand on touche la notification ;
// 3. garder une copie des fichiers de l'appli, pour qu'elle s'ouvre sans internet.
// Avec du réseau, la page vient toujours d'internet : les mises à jour arrivent normalement.
// Tes données ne passent jamais par ici : ni Supabase, ni la version, ni les photos.

const COPIE = 'coach-fichiers';
const ATTENTE_PAGE = 5000; // réseau trop lent : on ouvre la copie après 5 secondes
const PAGE = new URL('index.html', self.registration.scope).href;
const POLICES = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

// Garde une version complète : d'abord tous les fichiers de la page, puis la page elle-même.
// Si un fichier manque, on ne touche pas à la copie d'avant : elle reste utilisable.
async function garderVersion(reponse) {
  const html = await reponse.clone().text();
  const cache = await caches.open(COPIE);
  const fichiers = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => new URL(m[1], PAGE))
    .filter((u) => u.origin === self.location.origin).map((u) => u.href);
  if (!fichiers.some((f) => /app\.js\?v=/.test(f))) return; // pas la page de l'appli
  await Promise.all(fichiers.map(async (f) => { if (!await cache.match(f)) await cache.add(f); }));
  // La page et le code doivent être de la même version (juste après une mise à jour, ils peuvent se croiser)
  const app = fichiers.find((f) => /app\.js\?v=/.test(f));
  const code = await (await cache.match(app)).text();
  if (!code.includes(`VERSION_APPLI = ${new URL(app).searchParams.get('v')};`)) {
    await Promise.all(fichiers.filter((f) => f.includes('?v=')).map((f) => cache.delete(f)));
    return;
  }
  await cache.put(PAGE, reponse);
  // Les fichiers des versions d'avant ne servent plus
  const utiles = new Set([PAGE, ...fichiers]);
  for (const cle of await cache.keys()) {
    if (cle.url.startsWith(self.location.origin) && !utiles.has(cle.url)) await cache.delete(cle);
  }
}

self.addEventListener('install', (ev) => {
  self.skipWaiting();
  ev.waitUntil(fetch(PAGE, { cache: 'no-cache' }).then((r) => (r.ok ? garderVersion(r) : null)).catch(() => {}));
});
self.addEventListener('activate', (ev) => ev.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (ev) => {
  const { request } = ev;
  if (request.method !== 'GET') return;
  const u = new URL(request.url);
  const chezNous = u.origin === self.location.origin;
  const page = new URL(PAGE);

  // La page : internet d'abord, sinon la copie
  if (request.mode === 'navigate') {
    if (!chezNous || (u.pathname !== page.pathname && u.href.split(/[?#]/)[0] !== self.registration.scope)) return;
    const reseau = fetch(request);
    ev.waitUntil(reseau.then((r) => (r.ok ? garderVersion(r.clone()) : null)).catch(() => {}));
    ev.respondWith((async () => {
      const copie = await caches.match(PAGE);
      if (!copie) return reseau;
      const lent = new Promise((ok) => { setTimeout(() => ok(copie), ATTENTE_PAGE); });
      const r = await Promise.race([reseau.catch(() => copie), lent]);
      return r.status >= 500 ? copie : r;
    })());
    return;
  }
  // Un fichier avec son numéro de version ne change jamais : la copie d'abord
  const fige = chezNous && u.searchParams.has('v');
  if (fige || POLICES.includes(u.origin)) {
    ev.respondWith((async () => {
      const copie = await caches.match(request);
      if (copie) return copie;
      const r = await fetch(request);
      // Nos fichiers sont gardés par garderVersion, tous ensemble ; ici, seulement les polices
      if (!fige && (r.ok || r.type === 'opaque')) { const c = await caches.open(COPIE); await c.put(request, r.clone()); }
      return r;
    })());
    return;
  }
  // Les icônes et le manifeste : internet, sinon la copie. Le reste (version.json…) : toujours internet.
  if (chezNous && /\.(png|json|svg|ico)$/.test(u.pathname) && !u.pathname.endsWith('version.json')) {
    ev.respondWith(fetch(request).catch(async () => (await caches.match(request)) || Response.error()));
  }
});

self.addEventListener('push', (ev) => {
  let d = {};
  try { d = ev.data ? ev.data.json() : {}; } catch (e) { d = { texte: ev.data && ev.data.text() }; }
  ev.waitUntil(self.registration.showNotification(d.titre || 'Coach', {
    body: d.texte || '',
    icon: 'icone-180.png',
    badge: 'icone-180.png',
    tag: d.tag || undefined,
    data: { lien: d.lien || '#aujourdhui' }
  }));
});

self.addEventListener('notificationclick', (ev) => {
  ev.notification.close();
  const lien = (ev.notification.data && ev.notification.data.lien) || '#aujourdhui';
  const adresse = new URL(`index.html${lien}`, self.registration.scope).href;
  ev.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (fenetres.length) {
      const f = fenetres[0];
      f.postMessage({ type: 'ouvrir', lien }); // l'appli déjà ouverte change d'écran
      return f.focus();
    }
    return self.clients.openWindow(adresse);
  })());
});
