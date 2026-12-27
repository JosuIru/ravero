/**
 * AUTO-MIGRATED: restoreAutosavedProjectIfAny (Fase 3)
 */
(function() {
  'use strict';

  function restoreAutosavedProjectIfAny() {
    let raw = null;
    try {
      raw = localStorage.getItem(PROJECT_AUTOSAVE_STORAGE_KEY);
    } catch (error) {
      // Almacenamiento bloqueado (privacidad estricta, iframe): nada que recuperar, y el arranque sigue.
      window.RedDeFallos?.anotar(error, 'leer el autoguardado del proyecto');
    }
    refreshRecoveryUi();
    if (!raw) return;
    // Un Ravero de la red (?seguir=) toca lo del máster: recuperar aquí una sesión propia no tiene sentido,
    // y en el móvil el aviso asomaba por encima del panel del seguidor (06-10).
    if (/[?&]seguir=/.test(location.search)) return;
    // Sesión efímera de un enlace (enlace-de-cancion.js): tampoco se ofrece recuperar la sesión propia.
    if (window.EnlaceDeCancion && typeof window.EnlaceDeCancion.esSesionEfimera === 'function' && window.EnlaceDeCancion.esSesionEfimera()) return;
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    if (!parsed || !parsed.preset || !parsed.savedAt) return;
    const ageMs = Date.now() - Number(parsed.savedAt);
    if (!Number.isFinite(ageMs) || ageMs > 1000 * 60 * 60 * 24) return;
    mostrarBannerRecuperacion(parsed);
  }

  // Banner NO MODAL para ofrecer recuperar la sesión. Antes era window.confirm(), que CONGELA
  // toda la página hasta que el usuario responde (y bloquea cualquier automatización/medición
  // del navegador). Este banner ofrece Recuperar/Descartar sin pausar el hilo; se autocierra
  // pasivo a los 20 s (= no recuperar). Reversible: volver al confirm si se prefiere modal.
  function mostrarBannerRecuperacion(parsed) {
    if (typeof document === "undefined" || document.getElementById("autosave-recover-banner")) return;
    const banner = document.createElement("div");
    banner.id = "autosave-recover-banner";
    banner.setAttribute("role", "status");
    banner.style.cssText = [
      "position:fixed", "top:12px", "left:50%", "transform:translateX(-50%)",
      "z-index:99999", "display:flex", "align-items:center", "gap:12px",
      "padding:10px 14px", "border-radius:10px", "background:rgba(12,18,24,0.96)",
      "border:1px solid rgba(0,229,200,0.5)", "box-shadow:0 6px 24px rgba(0,0,0,0.5)",
      "color:#cfeee8", "font:13px/1.3 system-ui,sans-serif", "max-width:90vw",
    ].join(";");
    const mensaje = document.createElement("span");
    mensaje.textContent = "Se encontró una sesión autosalvada reciente.";
    const botonRecuperar = document.createElement("button");
    botonRecuperar.textContent = "Recuperar";
    const botonDescartar = document.createElement("button");
    botonDescartar.textContent = "Descartar";
    const estiloBoton = (primario) => [
      "cursor:pointer", "padding:5px 12px", "border-radius:7px", "font:600 12px system-ui",
      primario ? "background:#00e5c8" : "background:transparent",
      primario ? "color:#04201c" : "color:#9fc7c0",
      primario ? "border:none" : "border:1px solid rgba(159,199,192,0.4)",
    ].join(";");
    botonRecuperar.style.cssText = estiloBoton(true);
    botonDescartar.style.cssText = estiloBoton(false);
    const cerrar = () => { if (banner.parentElement) banner.parentElement.removeChild(banner); };
    botonRecuperar.addEventListener("click", () => {
      cerrar();
      try { applyProjectSnapshot(parsed, { skipHistory: true }); } catch (e) { window.RedDeFallos?.anotar(e, 'restore-autosaved-project.js · mostrarBannerRecuperacion'); /* tolerar */ }
    });
    botonDescartar.addEventListener("click", cerrar);
    banner.appendChild(mensaje);
    banner.appendChild(botonRecuperar);
    banner.appendChild(botonDescartar);
    (document.body || document.documentElement).appendChild(banner);
    window.setTimeout(cerrar, 20000); // auto-cierre pasivo = no recuperar
  }

  window.restoreAutosavedProjectIfAny = restoreAutosavedProjectIfAny;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] restoreAutosavedProjectIfAny cargado');
})();
