// ============================================================
// sw.js : le « service worker » de l'appli
// ============================================================
// Il tourne en arrière-plan, même appli fermée. Il ne fait que deux choses :
// 1. afficher une notification quand le serveur en envoie une ;
// 2. ouvrir le bon écran de l'appli quand on touche la notification.
// Il ne garde rien en cache : l'appli se met toujours à jour normalement.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (ev) => ev.waitUntil(self.clients.claim()));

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
