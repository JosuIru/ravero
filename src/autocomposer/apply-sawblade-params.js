/**
 * AUTO-COMPOSER — Sawblade Params (Fase 1) · app.js:26540
 * Ajusta parametros del sawblade (brightness/hardness/metal/vibrato) segun genero.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-sawblade-params') : Math.random());

  const SAWBLADE_INCOMPATIBLE_GENRES = new Set([
    'house', 'trap', 'lofi', 'rock', 'punk', 'reggae', 'ska',
    'pop', 'reggaeton', 'afrobeats', 'drill', 'ambient',
    // Acústicos / de mundo: el sawblade (supersaw) suena a electrónica y rompe la
    // identidad ("parece techno"). Silenciado en árabe/jazz/blues/latin/funk.
    'arabic', 'jazz', 'blues', 'latin', 'salsa', 'bossanova', 'funk',
  ]);

  function applyAutoComposerSawbladeParams(genreKey, intensity) {
    const audioCtx = window.audioCtx;
    const sawBladeState = window.sawBladeState;
    const PROFILES = window.AUTO_COMPOSER_SAWBLADE_PROFILES || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);

    if (SAWBLADE_INCOMPATIBLE_GENRES.has(genreKey)) {
      if (sawBladeState?.active && sawBladeState.outputGain && audioCtx) {
        sawBladeState.outputGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.1);
      }
      return 0;
    }

    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (tiradaDelCompas() > 0.1 + intensity * 0.08) return actions;

    const brightnessInput = document.getElementById('sawbladeBrightness');
    if (brightnessInput) {
      const current = parseFloat(brightnessInput.value) || 0.5;
      const target = (profile.brightness ?? 0.5) * (0.8 + intensity * 0.35);
      brightnessInput.value = String(clamp(lerp(current, target, 0.2), 0, 1));
      brightnessInput.dispatchEvent(new Event('input', { bubbles: true }));
      actions += 1;
    }

    const hardnessInput = document.getElementById('sawbladeHardness');
    if (hardnessInput) {
      const current = parseFloat(hardnessInput.value) || 0.5;
      const target = (profile.hardness ?? 0.5) * (0.75 + intensity * 0.4);
      hardnessInput.value = String(clamp(lerp(current, target, 0.18), 0, 1));
      hardnessInput.dispatchEvent(new Event('input', { bubbles: true }));
      actions += 1;
    }

    const metalInput = document.getElementById('sawbladeMetal');
    if (metalInput) {
      const current = parseFloat(metalInput.value) || 0.4;
      const target = (profile.metal ?? 0.4) * (0.7 + intensity * 0.5);
      metalInput.value = String(clamp(lerp(current, target, 0.15), 0, 1));
      metalInput.dispatchEvent(new Event('input', { bubbles: true }));
      actions += 1;
    }

    const vibDepth = document.getElementById('sawbladeVibratoDepth');
    if (vibDepth) {
      const current = parseFloat(vibDepth.value) || 0.25;
      const target = (profile.vibratoDepth ?? 0.3) * (0.8 + intensity * 0.4);
      vibDepth.value = String(clamp(lerp(current, target, 0.18), 0, 1));
      vibDepth.dispatchEvent(new Event('input', { bubbles: true }));
      actions += 1;
    }

    const vibRate = document.getElementById('sawbladeVibratoRate');
    if (vibRate) {
      const current = parseFloat(vibRate.value) || 5;
      const target = (profile.vibratoRate ?? 5) * (0.8 + intensity * 0.4);
      vibRate.value = String(clamp(lerp(current, target, 0.15), 1, 12));
      vibRate.dispatchEvent(new Event('input', { bubbles: true }));
      actions += 1;
    }

    return actions;
  }

  window.applyAutoComposerSawbladeParams = applyAutoComposerSawbladeParams;
  console.log('[AutoComposer.ApplySawbladeParams] Modulo cargado');
})();
