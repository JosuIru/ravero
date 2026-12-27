/**
 * ============================================================================
 *  AUTO-COMPOSER — Apply FX (Fase 1)
 * ============================================================================
 *  Extraído de app.js (líneas 27529-27686 aprox).
 *
 *  Funciones auto-composer que aplican parámetros por género+intensity a
 *  controles del DOM. Todas son "orquestadoras cortas": leen un perfil y
 *  dispatchEvent sobre inputs. Dependencias solo en globals (state, clamp,
 *  lerp, document, Math, AUTO_COMPOSER_*_PROFILES).
 *
 *  Funciones migradas:
 *   - applyAutoComposerReturns(genreKey, intensity)
 *   - applyAutoComposerReactor(genreKey, intensity, isPhraseBoundary)
 *   - applyAutoComposerArpeggiator(genreKey, intensity, isPhraseBoundary)
 *   - applyAutoComposerMasterFx(genreKey, intensity)
 * ============================================================================
 */

(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 11 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-fx') : Math.random());

  function applyAutoComposerReturns(genreKey, intensity) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_RETURN_PROFILES || {};

    // GÉNEROS VIRTUALES (2026-08-25): reroll-song-variation ya resolvía la clave virtual
    // para el espacio de sueño (reverb 0.88 / delay 0.42), pero eso corre UNA VEZ POR
    // CANCIÓN mientras que esto corre en el bucle por compás con genreKey =
    // state.autoComposerGenre, o sea 'ingravidez'. El lerp de abajo arrastraba los returns
    // de vuelta al 0.92/0.66 de ingravidez en pocos compases: el arreglo se deshacía solo.
    // Dos escritores del mismo control y solo uno miraba el modo.
    const claveEspacio = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(PROFILES, genreKey) : genreKey;
    const profile = PROFILES[claveEspacio] || PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (tiradaDelCompas() > 0.12 + intensity * 0.1) return actions;

    const reverbReturn = document.getElementById("returnReverbLevel");
    if (reverbReturn) {
      const current = parseFloat(reverbReturn.value) || 0.4;
      const target = (profile.reverb || 0.4) * (0.7 + intensity * 0.5);
      reverbReturn.value = String(clamp(lerp(current, target, 0.18), 0, 1));
      reverbReturn.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const delayReturn = document.getElementById("returnDelayLevel");
    if (delayReturn) {
      const current = parseFloat(delayReturn.value) || 0.3;
      const target = (profile.delay || 0.3) * (0.75 + intensity * 0.4);
      delayReturn.value = String(clamp(lerp(current, target, 0.15), 0, 1));
      delayReturn.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    return actions;
  }

  function applyAutoComposerReactor(genreKey, intensity, isPhraseBoundary) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_REACTOR_PROFILES || {};

    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (tiradaDelCompas() < 0.08 + intensity * 0.06) {
      const reactorX = document.getElementById("reactorX");
      const reactorY = document.getElementById("reactorY");

      if (reactorX && Array.isArray(profile.xRange)) {
        const targetX = profile.xRange[0] + tiradaDelCompas() * (profile.xRange[1] - profile.xRange[0]);
        const current = parseFloat(reactorX.value) || 0.5;
        reactorX.value = String(clamp(lerp(current, targetX, 0.25), 0, 1));
        reactorX.dispatchEvent(new Event("input", { bubbles: true }));
        actions++;
      }

      if (reactorY && Array.isArray(profile.yRange)) {
        const targetY = profile.yRange[0] + tiradaDelCompas() * (profile.yRange[1] - profile.yRange[0]);
        const current = parseFloat(reactorY.value) || 0.5;
        reactorY.value = String(clamp(lerp(current, targetY, 0.25), 0, 1));
        reactorY.dispatchEvent(new Event("input", { bubbles: true }));
        actions++;
      }
    }

    if (isPhraseBoundary && tiradaDelCompas() < (profile.fireChance || 0) * (0.5 + intensity * 0.8)) {
      const fireBtn = document.getElementById("reactorFireBtn");
      if (fireBtn) {
        fireBtn.click();
        actions++;
      }
    }

    return actions;
  }

  function applyAutoComposerArpeggiator(genreKey, intensity, isPhraseBoundary) {
    const state = window.state || {};
    const PROFILES = window.AUTO_COMPOSER_ARP_PROFILES || {};

    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (!isPhraseBoundary) return actions;
    if (tiradaDelCompas() > 0.15 + intensity * 0.1) return actions;

    const arpRateInput = document.getElementById("arpRate");
    if (arpRateInput && Array.isArray(profile.rates) && tiradaDelCompas() < 0.3 + intensity * 0.2) {
      const newRate = profile.rates[Math.floor(tiradaDelCompas() * profile.rates.length)];
      const options = Array.from(arpRateInput.options || []);
      const matchOpt = options.find(o => o.value === newRate || o.textContent === newRate);
      if (matchOpt) {
        arpRateInput.value = matchOpt.value;
        arpRateInput.dispatchEvent(new Event("change", { bubbles: true }));
        state.arpRate = matchOpt.value;
        actions++;
      }
    }

    const chordModeInput = document.getElementById("chordMode");
    if (chordModeInput && Array.isArray(profile.modes) && tiradaDelCompas() < 0.2 + intensity * 0.15) {
      const modes = profile.modes;
      // B0 (2026-09-16): el modo ACTUAL se lee del estado, no del <select>. El select es un reflejo
      // que solo la interfaz mantiene en sincronía; sin interfaz (bundle del motor) su value se
      // quedaba rancio y el sorteo "evitar el actual" elegía otro modo con las mismas tiradas:
      // flamenco componía en menor donde la app componía en maj7. En la app son iguales.
      const currentMode = state.chordMode || chordModeInput.value;
      const availableModes = modes.filter(m => m !== currentMode);
      if (availableModes.length > 0) {
        const newMode = availableModes[Math.floor(tiradaDelCompas() * availableModes.length)];
        const options = Array.from(chordModeInput.options || []);
        const matchOpt = options.find(o => o.value === newMode || o.textContent.toLowerCase().includes(newMode));
        if (matchOpt) {
          chordModeInput.value = matchOpt.value;
          chordModeInput.dispatchEvent(new Event("change", { bubbles: true }));
          state.chordMode = matchOpt.value;
          actions++;
        }
      }
    }

    return actions;
  }

  function applyAutoComposerMasterFx(genreKey, intensity) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_MASTER_FX_PROFILES || {};

    // GÉNEROS VIRTUALES (2026-10-28): la fila de máster de órbita solo se alcanza resolviendo la clave.
    const claveMaster = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(PROFILES, genreKey) : genreKey;
    const profile = PROFILES[claveMaster] || PROFILES.mixed || {};
    let actions = 0;

    if (tiradaDelCompas() > 0.1 + intensity * 0.08) return actions;

    const ceilingInput = document.getElementById("masterCeiling");
    if (ceilingInput) {
      const current = parseFloat(ceilingInput.value) || 0.95;
      const target = profile.ceiling || 0.92;
      ceilingInput.value = String(clamp(lerp(current, target, 0.15), 0.8, 1));
      ceilingInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const compInput = document.getElementById("masterComp");
    if (compInput) {
      const current = parseFloat(compInput.value) || 0.5;
      const target = (profile.comp || 0.5) * (0.8 + intensity * 0.35);
      compInput.value = String(clamp(lerp(current, target, 0.18), 0, 1));
      compInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const fuzzInput = document.getElementById("masterFuzz");
    if (fuzzInput) {
      const current = parseFloat(fuzzInput.value) || 0.1;
      const target = (profile.fuzz || 0.2) * (0.6 + intensity * 0.6);
      fuzzInput.value = String(clamp(lerp(current, target, 0.12), 0, 0.5));
      fuzzInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    return actions;
  }

  // Aliases globales
  window.applyAutoComposerReturns = applyAutoComposerReturns;
  window.applyAutoComposerReactor = applyAutoComposerReactor;
  window.applyAutoComposerArpeggiator = applyAutoComposerArpeggiator;
  window.applyAutoComposerMasterFx = applyAutoComposerMasterFx;

  console.log('[AutoComposer.ApplyFx] Modulo cargado (4 funciones extraídas)');

})();
