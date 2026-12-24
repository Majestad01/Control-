// Permite abrir la app sin internet. Al cambiar VERSION, el teléfono baja la versión nueva.
const VERSION = 'control-1.11.2';
const ARCHIVOS = ['./', 'index.html', 'css/app.css', 'js/main.js', 'js/plantilla.js', 'js/logica.js', 'js/dclogic.js', 'js/almacen.js', 'vendor/preact.mjs',
  'fonts/inter-latin-400-normal.woff2', 'fonts/inter-latin-500-normal.woff2', 'fonts/inter-latin-600-normal.woff2', 'fonts/inter-latin-700-normal.woff2',
  'manifest.webmanifest', 'icons/icono-192.png', 'icons/icono-512.png', 'icons/icono-180.png', 'icons/icono-maskable-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// Primero intenta la red (para recibir actualizaciones). Si no hay internet, o la señal es tan débil que la
// página tarda más de 3 segundos, abre con la copia guardada (todos los archivos de la misma versión).
// La copia solo se renueva completa al instalar una versión nueva, para que nunca se mezclen versiones.
let lentoDesde = 0;
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const nav = e.request.mode === 'navigate';
  const guardada = () => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (nav ? caches.match('index.html') : undefined));
  if (!nav && Date.now() - lentoDesde < 20000) { e.respondWith(guardada().then((r) => r || fetch(e.request))); return; }
  const red = fetch(e.request);
  e.respondWith(new Promise((listo) => {
    let hecho = false;
    const dar = (r) => { if (!hecho && r) { hecho = true; listo(r); } };
    const t = setTimeout(() => guardada().then((r) => { if (r && nav) lentoDesde = Date.now(); dar(r); }), 3000);
    red.then((r) => { clearTimeout(t); if (nav) lentoDesde = 0; dar(r); }).catch(() => { clearTimeout(t); guardada().then((r) => { if (r && nav) lentoDesde = Date.now(); dar(r || Response.error()); }); });
  }));
});
