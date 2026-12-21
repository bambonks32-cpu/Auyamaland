/* Auyamaland: the service worker. It only shows death notices (push.js subscribes this browser); it caches nothing and
   never touches the page's requests. A push carries JSON: { title, body, url, tag }. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  const scope = self.registration.scope, url = new URL(d.url || './', scope).href, tag = d.tag || 'auyamaland';
  e.waitUntil(self.registration.showNotification(d.title || 'Auyamaland', {
    body: d.body || '', tag, renotify: true, lang: 'es',
    icon: new URL('textures/item/pumpkin_big.png', scope).href,
    badge: new URL('textures/item/pumpkin_small.png', scope).href,
    data: { url }
  }));
});

/* a tap on the notice: bring back a tab of the site already open (on the notice's page), else open one */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const scope = self.registration.scope, url = (e.notification.data && e.notification.data.url) || scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const same = list.find(c => c.url.split('#')[0] === url.split('#')[0]) || list.find(c => c.url.startsWith(scope));
    if (same) { if (same.url !== url && 'navigate' in same) same.navigate(url).catch(() => {}); return same.focus(); }
    return self.clients.openWindow(url);
  }));
});
