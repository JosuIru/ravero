const CACHE_VERSION = "neon-grid-v16";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./styles/base.css",
  "./styles/layout.css",
  "./styles/toolbar.css",
  "./styles/mixer.css",
  "./styles/hud-docks.css",
  "./styles/sequencer-master.css",
  "./styles/autodj.css",
  "./styles/mobile-fast.css",
  "./styles/panels.css",
  "./styles/forms-tooltips.css",
  "./styles/responsive.css",
  "./styles/labs.css",
  "./styles/new-systems.css",
  "./styles/sidebar-tabs.css",
  "./styles/pro-panels.css",
  "./styles/mobile-touch.css",
  "./styles/ai-chat.css",
  "./styles/donations.css",
  "./styles/mobile-perf.css",
  "./styles/pattern-bank.css",
  "./styles/arrangement.css",
  "./styles/editors.css",
  "./styles/piano-roll.css",
  "./styles/track-manager.css",
  "./styles/features-misc.css",
  "./styles/advanced-systems.css",
  "./styles/feature-phases.css",
  "./styles/secondary-panels.css",
  "./styles/panel-dock-tiers.css",
  "./app.js",
  "./manifest.webmanifest",
  "./favicon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// ESTRATEGIA: network-first para TODO. El sitio está en desarrollo y se redepliega a
// menudo; cachear agresivo causaba "código viejo en móvil". Se intenta la red primero
// (siempre lo más nuevo) y solo se cae a la caché si NO hay red (offline).
//
// CRÍTICO: NUNCA devolver index.html como fallback de un asset que no sea navegación.
// La versión anterior hacía `caches.match("./index.html")` para cualquier fetch fallido,
// así que un .js que fallaba un instante se servía como HTML → "Unexpected token '<'"
// y tumbaba TODA la app (cientos de scripts rotos a la vez). El fallback a index.html
// solo tiene sentido para peticiones de navegación (cargar la página offline).
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (!url.protocol.startsWith("http")) return;
  if (request.method !== "GET") return;

  // Navegación (cargar la página): network-first, offline → index.html cacheado.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put("./index.html", clone)).catch(() => {});
          return response;
        })
        .catch(() => caches.match("./index.html").then((cached) => cached || caches.match(request))),
    );
    return;
  }

  // Scripts / estilos / JSON / assets: network-first; si la red falla, caché; si no hay
  // caché, se propaga el fallo REAL (no se inventa un index.html). Así un script nunca
  // se sirve como HTML.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === "basic") {
          const clone = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request)),
  );
});
