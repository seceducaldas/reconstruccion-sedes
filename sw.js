/* sw.js — Lo genera tools/publicar.py en cada publicación; no se edita a mano.
   Guarda en el equipo los archivos de la página para que la siguiente visita abra sin volver a bajarlos, aun con internet lento.
   Solo guarda archivos de la página: nunca respuestas del servidor (datos de sedes, sesiones ni certificados) ni videos. */
const VERSION = 'v68', CAJA = 'reconstruccion-' + VERSION;
const BASE = ["./index.html", "css/todo.css?v=68", "js/entrada.js?v=68", "js/todo.js?v=68", "letras/public-sans/PublicSans-Bold.woff2", "letras/public-sans/PublicSans-Regular.woff2", "letras/public-sans/PublicSans-SemiBold.woff2", "img/favicon.png"];
const PAGINA = './index.html';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CAJA).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('reconstruccion-') && k !== CAJA).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// La página se pide siempre a internet, para que una versión nueva se vea de una vez; si no responde en 4 segundos, abre la guardada.
async function pagina(req){
  const guardada = () => caches.open(CAJA).then(c => c.match(PAGINA));
  const red = fetch(req).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r; });
  red.catch(() => {});
  const espera = new Promise(si => setTimeout(si, 4000)).then(guardada).then(r => r || red);
  return Promise.race([red, espera]).catch(async e => (await guardada()) || Promise.reject(e));
}
async function archivo(req){
  const c = await caches.open(CAJA), ya = await c.match(req);
  if (ya) return ya;
  const r = await fetch(req);
  if (r.ok && r.status === 200) c.put(req, r.clone()).catch(() => {});
  return r;
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), raiz = new URL('./', self.location).pathname;
  if (q.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(raiz)) return;
  const p = u.pathname.slice(raiz.length);
  if (q.mode === 'navigate'){ if (p === '' || p === 'index.html') e.respondWith(pagina(q)); return; }
  if (/^(css|js|vendor|letras|img|data|copi3d)\//.test(p) || /^video\/.+\.jpg$/.test(p)) e.respondWith(archivo(q));
});
