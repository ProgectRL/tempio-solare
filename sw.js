// Conserva l'app sul dispositivo, cosi' si apre anche senza rete.
// VERSIONE e' l'impronta dei file: dopo ogni modifica lancia "npm run versione", altrimenti chi ha l'app resta alla vecchia.
const VERSIONE = 'tempio-29f29fdf68';
const FILE = ['./', 'app.js', 'sole.js', 'tempio.js', 'cantiere.js', 'lib/three.module.min.js', 'lib/three.core.min.js', 'lib/OrbitControls.js',
  'font/marcellus-400.woff2', 'font/figtree-400.woff2', 'font/figtree-600.woff2', 'manifest.webmanifest', 'icone/icona-192.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSIONE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

// le altre app dello stesso sito hanno le loro cache: si tolgono solo quelle vecchie del tempio
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('tempio-') && n !== VERSIONE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const chiave = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(VERSIONE).then(c => c.match(chiave, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
