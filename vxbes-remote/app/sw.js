// Offline-Hülle: Die Oberfläche lädt auch, wenn der Hub kurz weg ist.
// API-Aufrufe gehen nie aus dem Cache – ein veralteter Gerätezustand wäre schlimmer als eine Fehlermeldung.
const CACHE = 'vxbes-v1';
const SHELL = ['./', 'index.html', 'styles.css', 'tokens.css', 'manifest.webmanifest', 'js/app.js', 'js/api.js', 'js/ui.js', 'js/icons.js',
  'js/remote.js', 'js/devices.js', 'js/scenes.js', 'js/lights.js', 'js/settings.js', 'icons/logo.svg', 'icons/logo-mark.svg', 'icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
  // Netz zuerst (Updates sofort sichtbar), Cache nur als Rückfall
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
