/**
 * AUTO-COMPOSER — Melody Enhancement (Fase 1) · app.js:26497
 * Ajusta escala / melody density / tone amount / key de armonia segun perfil del genero.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 8 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-melody-enhancement') : Math.random());

  const MELODIC_GENRES = ['trance', 'goa', 'ambient', 'lofi', 'reggae', 'pop', 'synthwave', 'afrobeats', 'reggaeton'];
  const KEY_CHANGES = [0, 5, 7, -5, -7, 3, -3];
  const KEY_MAP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  function applyAutoComposerMelodyEnhancement(genreKey, intensity, isPhraseBoundary) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const IS_MOBILE = window.IS_MOBILE_DEVICE || false;
    const REAL_BAND_GENRES = window.AUTO_COMPOSER_REAL_BAND_GENRES || new Set();
    const MELODY_PROFILES = window.AUTO_COMPOSER_MELODY_PROFILES || {};
    const getFidelityProfile = window.getAutoDjGenreFidelityProfile || (() => ({ melodyScaleMul: 1, level: 'normal' }));

    if (IS_MOBILE && tiradaDelCompas() > 0.5) return 0;
    const realBandMode = REAL_BAND_GENRES.has(genreKey);
    const melodyProfile = MELODY_PROFILES[genreKey] || MELODY_PROFILES.mixed || {};
    const fidelity = getFidelityProfile(state.autoComposerGenreFidelity);
    let actions = 0;

    // Si hay escala DE CANCIÓN (reroll-song-variation), este drift aleatorio queda
    // VERJADO: era una de las 3 fuentes que pisaban la songScale a mitad de tema
    // (~12-20% por frase) → cambios de modo aleatorios intra-canción + ventanas de
    // bitonalidad. La promesa es: escala estable DENTRO de la canción, varía ENTRE.
    if (isPhraseBoundary && !state.autoComposerSongScale && tiradaDelCompas() < (realBandMode ? (0.04 + intensity * 0.03) : (0.12 + intensity * 0.08)) * fidelity.melodyScaleMul) {
      const scaleSelect = document.getElementById('autoComposerScale');
      if (scaleSelect && Array.isArray(melodyProfile.preferredScales) && melodyProfile.preferredScales.length) {
        const chosenScale = melodyProfile.preferredScales[Math.floor(tiradaDelCompas() * melodyProfile.preferredScales.length)];
        const options = Array.from(scaleSelect.options || []);
        const matchOpt = options.find((o) => o.value === chosenScale);
        if (matchOpt && scaleSelect.value !== matchOpt.value) {
          scaleSelect.value = matchOpt.value;
          if (typeof window.setAutoComposerScale === 'function') window.setAutoComposerScale(matchOpt.value);
          actions += 1;
        }
      }
    }

    if (tiradaDelCompas() < (realBandMode ? (0.06 + intensity * 0.03) : (0.1 + intensity * 0.06))) {
      const melodyInput = document.getElementById('autoComposerMelody');
      if (melodyInput) {
        const current = parseFloat(melodyInput.value) || 0.6;
        // Densidad melódica EFECTIVA: la receta/variante de canción (p.ej. las
        // variantes de hardtechno de FASE 2) puede sobreescribir la densidad del
        // perfil de género → cada sub-estilo es más/menos hipnótico (el melódico/darkwave
        // ~0.42 vs el acid crudo, mínimo ~0.20). Si no hay override, el perfil.
        const songRecipe = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
        const baseDensity = (songRecipe && Number.isFinite(songRecipe.melodyDensity))
          ? songRecipe.melodyDensity
          : (melodyProfile.melodyDensity ?? 0.6);
        const target = baseDensity * (0.85 + intensity * 0.25);
        melodyInput.value = String(clamp(lerp(current, target, 0.15), 0.2, 1));
        melodyInput.dispatchEvent(new Event('input', { bubbles: true }));
        state.autoComposerMelody = parseFloat(melodyInput.value);
        actions += 1;
      }

      const rangeInput = document.getElementById('autoComposerMelodyRange');
      if (rangeInput) {
        const current = parseInt(rangeInput.value, 10) || 10;
        const target = Math.round((melodyProfile.leapSize ?? 3) * 2.5 + intensity * 4);
        rangeInput.value = String(clamp(Math.round(lerp(current, target, 0.2)), 4, 24));
        rangeInput.dispatchEvent(new Event('input', { bubbles: true }));
        state.autoComposerMelodyRange = parseInt(rangeInput.value, 10);
        actions += 1;
      }
    }

    if (tiradaDelCompas() < (realBandMode ? (0.04 + intensity * 0.02) : (0.08 + intensity * 0.04))) {
      const toneInput = document.getElementById('autoComposerToneAmount');
      if (toneInput) {
        const current = parseFloat(toneInput.value) || 0.5;
        const isMelodic = MELODIC_GENRES.includes(genreKey);
        const target = isMelodic ? 0.7 + intensity * 0.25 : 0.5 + intensity * 0.3;
        toneInput.value = String(clamp(lerp(current, target, 0.12), 0.3, 1));
        toneInput.dispatchEvent(new Event('input', { bubbles: true }));
        state.autoComposerToneAmount = parseFloat(toneInput.value);
        actions += 1;
      }
    }

    const harmonyScale = document.getElementById('harmonyScale');
    if (harmonyScale && tiradaDelCompas() < (realBandMode ? 0.03 : 0.08)) {
      const currentScale = state.autoComposerScale || 'minor';
      const options = Array.from(harmonyScale.options || []);
      const matchOpt = options.find((o) => o.value === currentScale);
      if (matchOpt && harmonyScale.value !== matchOpt.value) {
        harmonyScale.value = matchOpt.value;
        harmonyScale.dispatchEvent(new Event('change', { bubbles: true }));
        actions += 1;
      }
    }

    if (!realBandMode && fidelity.level === 'normal' && isPhraseBoundary && tiradaDelCompas() < 0.04 + intensity * 0.03) {
      const harmonyKey = document.getElementById('harmonyKey');
      if (harmonyKey) {
        const currentKey = harmonyKey.value || 'C';
        const currentIdx = KEY_MAP.indexOf(currentKey);
        if (currentIdx >= 0) {
          const change = KEY_CHANGES[Math.floor(tiradaDelCompas() * KEY_CHANGES.length)];
          const newIdx = (currentIdx + change + 12) % 12;
          const newKey = KEY_MAP[newIdx];
          const options = Array.from(harmonyKey.options || []);
          const matchOpt = options.find((o) => o.value === newKey || o.textContent === newKey);
          if (matchOpt) {
            harmonyKey.value = matchOpt.value;
            harmonyKey.dispatchEvent(new Event('change', { bubbles: true }));
            actions += 1;
          }
        }
      }
    }

    return actions;
  }

  window.applyAutoComposerMelodyEnhancement = applyAutoComposerMelodyEnhancement;
  console.log('[AutoComposer.ApplyMelodyEnhancement] Modulo cargado');
})();
