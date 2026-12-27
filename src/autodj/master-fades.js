// Fades progresivos del volumen master para el Auto DJ, migrados del monolito app.js
// (lote 105). Lógica de rampa determinista sobre masterBus.gain (no diseño de sonido):
// el cuerpo es idéntico al original, así que no altera el resultado audible. Deps
// globales: audioCtx y masterBus (let de app.js), clamp (window) y el DOM.
(function () {
  "use strict";

  // Fade-in exponencial desde startLevel hasta el volumen del slider master.
  function performAutoDjFadeIn(durationMs = 2000, startLevel = 0.15) {
    if (!audioCtx || !masterBus) return;

    // Ley POST: el fade da forma en masterBus alrededor de la REFERENCIA (1.0) — el
    // volumen del usuario vive post-limitador y no participa del fade.
    const targetVol = 1;
    const now = audioCtx.currentTime;

    // Empezar desde nivel bajo
    masterBus.gain.setValueAtTime(startLevel * targetVol, now);
    // Subir gradualmente con curva exponencial para sonido más natural
    masterBus.gain.exponentialRampToValueAtTime(Math.max(0.01, targetVol), now + (durationMs / 1000));

    console.log(`[Auto DJ] Fade-in progresivo: ${durationMs}ms hasta ${(targetVol * 100).toFixed(0)}%`);
  }

  // Fade-out exponencial desde el volumen actual hasta casi silencio.
  function performAutoDjFadeOut(durationMs = 1500) {
    if (!audioCtx || !masterBus) return;

    const currentVol = masterBus.gain.value;
    const now = audioCtx.currentTime;

    masterBus.gain.setValueAtTime(currentVol, now);
    masterBus.gain.exponentialRampToValueAtTime(0.01, now + (durationMs / 1000));

    console.log(`[Auto DJ] Fade-out progresivo: ${durationMs}ms`);
  }

  window.performAutoDjFadeIn = performAutoDjFadeIn;
  window.performAutoDjFadeOut = performAutoDjFadeOut;
})();
