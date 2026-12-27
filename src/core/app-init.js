// Detectores de entorno de arranque. Migrados del monolito app.js (lote 112). Deps globales
// (todas en runtime): window.location, navigator, window.matchMedia, isPanelPopoutWindow
// (src/ui/panel-visibility-predicates.js), window.LIVE_SYNC_AUTO_TRANSPORT_ON_LOCALHOST
// (src/core/app-constants.js). app.js los llama en load-time (const IS_MOBILE_DEVICE = …),
// resolviendo a estas window.* porque src/ carga antes que app.js.
(function () {
  "use strict";

  // ¿La página corre en un host de desarrollo local (loopback)?
  function isLocalDevHost() {
    const host = String(window.location?.hostname || "").trim().toLowerCase();
    return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
  }

  // ¿Esta ventana debe seguir el transporte de Live Sync de otra ventana automáticamente?
  function shouldAutoFollowLiveSyncTransport() {
    if (isPanelPopoutWindow()) return true;
    if (globalThis.__NEON_ALLOW_REMOTE_TRANSPORT_SYNC === true) return true;
    if (!LIVE_SYNC_AUTO_TRANSPORT_ON_LOCALHOST && isLocalDevHost()) return false;
    return true;
  }

  // Heurística de dispositivo táctil/móvil (UA + puntero grueso).
  function isLikelyMobileDevice() {
    if (typeof window === "undefined") return false;
    const ua = navigator.userAgent || "";
    const hasCoarsePointer = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || hasCoarsePointer;
  }

  window.isLocalDevHost = isLocalDevHost;
  window.shouldAutoFollowLiveSyncTransport = shouldAutoFollowLiveSyncTransport;
  window.isLikelyMobileDevice = isLikelyMobileDevice;

  // Flags de entorno calculadas UNA vez y disponibles desde la carga de src/
  // (antes const top-level de app.js; src/core/app-state.js las necesita en carga).
  window.IS_MOBILE_DEVICE = isLikelyMobileDevice();
  window.IS_FILE_PROTOCOL = window.location?.protocol === "file:";
})();
