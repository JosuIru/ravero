/**
 * ============================================================================
 *  AUTO-COMPOSER — Apply SongImport/Evolve/MasterEqPresets (Fase 1)
 * ============================================================================
 *  Extraído de app.js:27558-27701. Funciones wrapper cortas, DOM-only.
 * ============================================================================
 */

(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 7 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-song-eq') : Math.random());

  function applyAutoComposerSongImport(genreKey, intensity) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_SONG_PROFILES || {};
    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    const songVolume = document.getElementById("songVolumeRange");
    if (!songVolume) return actions;
    if (tiradaDelCompas() > 0.08 + intensity * 0.06) return actions;

    if (songVolume) {
      const current = parseFloat(songVolume.value) || 0.7;
      const target = (profile.volume || 0.7) * (0.8 + intensity * 0.3);
      songVolume.value = String(clamp(lerp(current, target, 0.15), 0.3, 1));
      songVolume.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    ["songEqLowRange", "songEqMidRange", "songEqHighRange"].forEach((id, i) => {
      const el = document.getElementById(id);
      if (!el) return;
      const current = parseFloat(el.value) || 0;
      const target = [profile.eqLow, profile.eqMid, profile.eqHigh][i] || 0;
      el.value = String(clamp(lerp(current, target, 0.18), -6, 6));
      el.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    });

    const playbackRate = document.getElementById("songPlaybackRateRange");
    if (playbackRate && tiradaDelCompas() < 0.05) {
      const current = parseFloat(playbackRate.value) || 1.0;
      const target = profile.playbackRate || 1.0;
      playbackRate.value = String(clamp(lerp(current, target, 0.1), 0.8, 1.2));
      playbackRate.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    return actions;
  }

  function applyAutoComposerEvolve(genreKey, intensity, isPhraseBoundary) {
    const PROFILES = window.AUTO_COMPOSER_EVOLVE_PROFILES || {};
    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (!isPhraseBoundary) return actions;

    const evolveBarsInput = document.getElementById("evolveBars");
    if (evolveBarsInput && tiradaDelCompas() < 0.1) {
      evolveBarsInput.value = String(profile.evolveBars || 4);
      evolveBarsInput.dispatchEvent(new Event("change", { bubbles: true }));
      actions++;
    }

    const evolveBtn = document.getElementById("evolveBtn");
    if (evolveBtn && tiradaDelCompas() < (profile.evolveChance || 0.1) * (0.5 + intensity * 0.8)) {
      evolveBtn.click();
      actions++;
    }

    return actions;
  }

  function applyAutoComposerMasterEqPresets(genreKey, intensity, isPhraseBoundary) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_MASTER_EQ_PRESETS || {};
    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (isPhraseBoundary && tiradaDelCompas() < 0.05 + intensity * 0.03 && Array.isArray(profile.presets)) {
      const presetMap = {
        flat: "masterEqFlatBtn",
        punch: "masterEqPunchBtn",
        warm: "masterEqWarmBtn",
        air: "masterEqAirBtn"
      };
      const chosenPreset = profile.presets[Math.floor(tiradaDelCompas() * profile.presets.length)];
      const btn = document.getElementById(presetMap[chosenPreset]);
      if (btn) { btn.click(); actions++; }
    }

    if (tiradaDelCompas() < 0.1 + intensity * 0.08) {
      const eqLow = document.getElementById("masterEqLow");
      const eqMid = document.getElementById("masterEqMid");
      const eqHigh = document.getElementById("masterEqHigh");

      if (eqLow) {
        const current = parseFloat(eqLow.value) || 0;
        const target = (profile.eqLow || 0) * (0.8 + intensity * 0.4);
        eqLow.value = String(clamp(lerp(current, target, 0.15), -6, 6));
        eqLow.dispatchEvent(new Event("input", { bubbles: true }));
        actions++;
      }
      if (eqMid) {
        const current = parseFloat(eqMid.value) || 0;
        const target = profile.eqMid || 0;
        eqMid.value = String(clamp(lerp(current, target, 0.15), -6, 6));
        eqMid.dispatchEvent(new Event("input", { bubbles: true }));
        actions++;
      }
      if (eqHigh) {
        const current = parseFloat(eqHigh.value) || 0;
        const target = (profile.eqHigh || 0) * (0.9 + intensity * 0.2);
        eqHigh.value = String(clamp(lerp(current, target, 0.15), -6, 6));
        eqHigh.dispatchEvent(new Event("input", { bubbles: true }));
        actions++;
      }
    }

    return actions;
  }

  window.applyAutoComposerSongImport = applyAutoComposerSongImport;
  window.applyAutoComposerEvolve = applyAutoComposerEvolve;
  window.applyAutoComposerMasterEqPresets = applyAutoComposerMasterEqPresets;

  console.log('[AutoComposer.ApplySongEq] Modulo cargado (3 funciones)');

})();
