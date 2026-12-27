/**
 * AUTO-COMPOSER — Theremin Params (Fase 1) · app.js:26539
 * Ajusta parametros del theremin (glide/vibrato/scale/rango) segun genero.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 2 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-theremin-params') : Math.random());

  // `house` FUERA (2026-09-16): desde el 08-23 house tiene theremin invitado con nivel fijado a oído
  // (THEREMIN_PRESENTE_POR_GENERO) y aquí seguía declarado incompatible, silenciando el theremin del panel.
  // Su manera de tocar la pone ahora IdiomaDelTheremin ('llamada').
  const THEREMIN_INCOMPATIBLE_GENRES = new Set([
    'trap', 'lofi', 'rock', 'punk', 'reggae', 'ska',
    'pop', 'reggaeton', 'afrobeats', 'drill', 'metal',
  ]);

  const THEREMIN_SUBTLE_GENRES = new Set([
    'ambient', 'dnb', 'drumandbass',
  ]);

  // OJO: el valor DEBE existir como clave en THEREMIN_SCALES (theremin-subsystem.js):
  // pentatonic, minor, major, blues, arabic, phrygian, lydian. Mapear a una escala
  // inexistente (dorian/mixolydian/minorPentatonic/chromatic) daba undefined →
  // "Cannot read properties of undefined (reading 'length')" al dibujar el theremin.
  const THEREMIN_SCALE_MAP = {
    minor: 'minor',
    major: 'major',
    dorian: 'minor',
    phrygian: 'phrygian',
    lydian: 'lydian',
    mixolydian: 'major',
    locrian: 'minor',
    harmonicMinor: 'minor',
    melodicMinor: 'minor',
    minorPentatonic: 'pentatonic',
    majorPentatonic: 'pentatonic',
    pentatonic: 'pentatonic',
    blues: 'blues',
    arabic: 'arabic',
    chromatic: 'major',
  };

  function applyAutoComposerThereminParams(genreKey, intensity) {
    const state = window.state || {};
    const audioCtx = window.audioCtx;
    const thereminState = window.thereminState;
    const PROFILES = window.AUTO_COMPOSER_THEREMIN_PROFILES || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const diatonicSessionState = window.diatonicSessionState;

    if (THEREMIN_INCOMPATIBLE_GENRES.has(genreKey)) {
      if (thereminState?.active && thereminState.gainNode && audioCtx) {
        thereminState.gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.1);
      }
      return 0;
    }

    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    const subtleMultiplier = THEREMIN_SUBTLE_GENRES.has(genreKey) ? 0.4 : 1;
    if (tiradaDelCompas() > (0.1 + intensity * 0.08) * subtleMultiplier) return actions;

    const musicScale = state.autoComposerScale || (diatonicSessionState ? diatonicSessionState.scale : 'minor');
    const targetScale = THEREMIN_SCALE_MAP[musicScale] || 'minor';
    const scaleInput = document.getElementById('thereminScale');
    if (scaleInput && thereminState && thereminState.scale !== targetScale) {
      scaleInput.value = targetScale;
      thereminState.scale = targetScale;
      scaleInput.dispatchEvent(new Event('change', { bubbles: true }));
      actions += 1;
    }

    if (THEREMIN_SUBTLE_GENRES.has(genreKey) && thereminState) {
      thereminState.outputLevel = Math.min(thereminState.outputLevel, 0.25);
    }

    const glideInput = document.getElementById('thereminGlide');
    if (glideInput) {
      const current = parseFloat(glideInput.value) || 0.25;
      const target = (profile.glide ?? 0.3) * (0.8 + intensity * 0.4);
      glideInput.value = String(clamp(lerp(current, target, 0.2), 0, 1));
      glideInput.dispatchEvent(new Event('input', { bubbles: true }));
      actions += 1;
    }

    const vibDepth = document.getElementById('thereminVibratoDepth');
    if (vibDepth) {
      const current = parseFloat(vibDepth.value) || 0.3;
      const target = (profile.vibratoDepth ?? 0.3) * (0.7 + intensity * 0.5);
      vibDepth.value = String(clamp(lerp(current, target, 0.18), 0, 1));
      vibDepth.dispatchEvent(new Event('input', { bubbles: true }));
      actions += 1;
    }

    const vibRate = document.getElementById('thereminVibratoRate');
    if (vibRate) {
      const current = parseFloat(vibRate.value) || 5;
      const target = (profile.vibratoRate ?? 5) * (0.8 + intensity * 0.4);
      vibRate.value = String(clamp(lerp(current, target, 0.15), 1, 12));
      vibRate.dispatchEvent(new Event('input', { bubbles: true }));
      actions += 1;
    }

    const rangeInput = document.getElementById('thereminRange');
    if (rangeInput && tiradaDelCompas() < 0.08 && profile.range != null) {
      rangeInput.value = String(profile.range);
      rangeInput.dispatchEvent(new Event('change', { bubbles: true }));
      actions += 1;
    }

    return actions;
  }

  window.applyAutoComposerThereminParams = applyAutoComposerThereminParams;
  console.log('[AutoComposer.ApplyThereminParams] Modulo cargado');
})();
