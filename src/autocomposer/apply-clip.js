/**
 * AUTO-COMPOSER — Apply Clip (Fase 1) · app.js:27564
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 2 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-clip') : Math.random());

  function applyAutoComposerClipControl(genreKey, intensity, isPhraseBoundary) {
    const PROFILES = window.AUTO_COMPOSER_CLIP_PROFILES || {};
    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (!isPhraseBoundary) return actions;

    const armBtn = document.getElementById("armClipBtn");
    if (armBtn && tiradaDelCompas() < (profile.clipChance || 0.2) * (0.5 + intensity * 0.8)) {
      armBtn.click();
      actions++;
    }

    const clearBtn = document.getElementById("clearClipBtn");
    if (clearBtn && tiradaDelCompas() < (profile.clearChance || 0.05) * intensity) {
      clearBtn.click();
      actions++;
    }

    return actions;
  }

  window.applyAutoComposerClipControl = applyAutoComposerClipControl;
  console.log('[AutoComposer.ApplyClip] Modulo cargado');
})();
