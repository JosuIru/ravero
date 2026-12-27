/**
 * ============================================================================
 *  AUTO-COMPOSER — Apply Macro/Voice/Scene/Cue (Fase 1)
 * ============================================================================
 *  Extraído de app.js:27561-27676.
 * ============================================================================
 */

(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 10 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-macro-scene') : Math.random());

  function applyAutoComposerMacro(genreKey, intensity, isPhraseBoundary) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_MACRO_PROFILES || {};
    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (tiradaDelCompas() > 0.08 + intensity * 0.06) return actions;

    const morphInput = document.getElementById("macroMorph");
    if (morphInput && Array.isArray(profile.morphRange)) {
      const current = parseFloat(morphInput.value) || 0.5;
      const targetMin = profile.morphRange[0];
      const targetMax = profile.morphRange[1];
      const target = targetMin + tiradaDelCompas() * (targetMax - targetMin);
      const speed = (profile.morphSpeed || 0.2) * (0.5 + intensity * 0.8);
      morphInput.value = String(clamp(lerp(current, target, speed), 0, 1));
      morphInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    // CARGAR UN PRESET DE MACRO ES UN SALTO DE TIMBRE, no un movimiento: entra de golpe y
    // se oye. Corría con un dado del 3-5% en CUALQUIER compás, así que el sonido podía
    // cambiar a mitad de frase sin que nada lo justificara — parte del "se añaden sonidos
    // sin mucho sentido" (oído 07-30). Ahora espera la FRONTERA DE FRASE, igual que sus
    // vecinos de este mismo archivo (voiceMode y scene ya lo hacían). El morph de arriba
    // NO se toca: es un lerp lento y su sitio es justamente entre fronteras.
    // Compatibilidad: si el llamador no pasa el dato (rutas viejas), se comporta como antes.
    const esperaFrontera = isPhraseBoundary !== undefined;
    if ((!esperaFrontera || isPhraseBoundary) && tiradaDelCompas() < 0.03 + intensity * 0.02) {
      const loadBtn = tiradaDelCompas() < 0.5
        ? document.getElementById("macroLoadABtn")
        : document.getElementById("macroLoadBBtn");
      if (loadBtn) { loadBtn.click(); actions++; }
    }

    return actions;
  }

  function applyAutoComposerVoiceMode(genreKey, intensity, isPhraseBoundary) {
    const PROFILES = window.AUTO_COMPOSER_VOICE_PROFILES || {};
    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (!isPhraseBoundary) return actions;
    if (tiradaDelCompas() > 0.08 + intensity * 0.05) return actions;

    const voiceModeSelect = document.getElementById("voiceMode");
    if (voiceModeSelect && Array.isArray(profile.modes)) {
      const chosenMode = profile.modes[Math.floor(tiradaDelCompas() * profile.modes.length)];
      const options = Array.from(voiceModeSelect.options || []);
      const matchOpt = options.find(o => o.value === chosenMode || o.textContent.toLowerCase().includes(chosenMode));
      if (matchOpt && voiceModeSelect.value !== matchOpt.value) {
        voiceModeSelect.value = matchOpt.value;
        voiceModeSelect.dispatchEvent(new Event("change", { bubbles: true }));
        actions++;
      }
    }

    return actions;
  }

  function applyAutoComposerSceneTransitions(genreKey, intensity, isPhraseBoundary) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_SCENE_PROFILES || {};
    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    const transitionInput = document.getElementById("sceneTransitionMs");
    if (transitionInput && tiradaDelCompas() < 0.05) {
      const current = parseFloat(transitionInput.value) || 1000;
      const target = (profile.transitionMs || 1000) * (0.8 + intensity * 0.4);
      transitionInput.value = String(Math.round(clamp(lerp(current, target, 0.2), 100, 5000)));
      transitionInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    if (isPhraseBoundary && tiradaDelCompas() < 0.02 + intensity * 0.02 && Array.isArray(profile.scenes)) {
      const sceneMap = {
        minimal: "sceneMinimalBtn",
        smooth: "sceneSmoothBtn",
        soundDesign: "sceneSoundDesignBtn",
        studioFocus: "sceneStudioFocusBtn"
      };
      const chosenScene = profile.scenes[Math.floor(tiradaDelCompas() * profile.scenes.length)];
      const btn = document.getElementById(sceneMap[chosenScene]);
      if (btn) { btn.click(); actions++; }
    }

    return actions;
  }

  function applyAutoComposerCue(genreKey, intensity) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_CUE_PROFILES || {};
    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (tiradaDelCompas() > 0.05 + intensity * 0.03) return actions;

    const cueVolume = document.getElementById("cueVolume");
    if (cueVolume) {
      const current = parseFloat(cueVolume.value) || 0.75;
      const target = profile.volume || 0.75;
      cueVolume.value = String(clamp(lerp(current, target, 0.15), 0.3, 1));
      cueVolume.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    return actions;
  }

  window.applyAutoComposerMacro = applyAutoComposerMacro;
  window.applyAutoComposerVoiceMode = applyAutoComposerVoiceMode;
  window.applyAutoComposerSceneTransitions = applyAutoComposerSceneTransitions;
  window.applyAutoComposerCue = applyAutoComposerCue;

  console.log('[AutoComposer.ApplyMacroScene] Modulo cargado (4 funciones)');

})();
