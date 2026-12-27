/**
 * ============================================================================
 *  PERSISTENCIA — Preset & Scene Store (Fase 2)
 * ============================================================================
 *  Extraído de app.js:23887-24046.
 *
 *  Funciones wrapper de save/load para presets y escenas. Son orquestadoras
 *  cortas: leen DOM, delegan a helpers (loadStoredPresets, getPresetSnapshot,
 *  getSceneSnapshot, performSceneRecall) y refrescan UI.
 *
 *  Funciones migradas:
 *   - savePreset()            — guarda preset actual con nombre del input
 *   - loadPreset()            — carga preset seleccionado en el <select>
 *   - refreshSceneButtons()   — actualiza estado visual de botones A/B/C
 *   - refreshSceneRecallControls() — sincroniza UI de recall suave
 *   - saveScene(slot)         — guarda escena en slot A/B/C
 *   - loadScene(slot)         — carga escena con posible recall suave
 *
 *  Dependencias globales (ya disponibles en window):
 *   - loadStoredPresets, saveStoredPresets, getPresetSnapshot, applyPreset
 *   - getSceneSnapshot, applySceneSnapshot, performSceneRecall
 *   - state (state.scenes, state.sceneRecallSmooth)
 *   - refreshPresetSelect, setElementValue
 * ============================================================================
 */

(function() {
  'use strict';

  function savePreset() {
    const nameInput = document.getElementById("presetName");
    const name = nameInput?.value?.trim?.() || "";
    if (!name) {
      (window.showToast ? window.showToast("Ponle nombre al preset.", { severity: "warning" }) : window.alert("Ponle nombre al preset."));
      return;
    }
    const presets = (typeof window.loadStoredPresets === "function") ? window.loadStoredPresets() : {};
    if (typeof window.getPresetSnapshot === "function") {
      presets[name] = window.getPresetSnapshot();
    }
    if (typeof window.saveStoredPresets === "function") window.saveStoredPresets(presets);
    if (typeof window.refreshPresetSelect === "function") window.refreshPresetSelect();
    if (typeof window.setElementValue === "function") window.setElementValue("presetSelect", name);
    nameInput.value = "";
  }

  function loadPreset() {
    const name = document.getElementById("presetSelect")?.value;
    if (!name) return;
    const presets = (typeof window.loadStoredPresets === "function") ? window.loadStoredPresets() : {};
    if (!presets[name]) return;
    if (typeof window.applyPreset === "function") window.applyPreset(presets[name]);
  }

  function refreshSceneButtons() {
    const state = window.state || {};
    const scenes = state.scenes || {};
    const buttons = [
      { id: "loadSceneABtn", ready: Boolean(scenes.A) },
      { id: "loadSceneBBtn", ready: Boolean(scenes.B) },
      { id: "loadSceneCBtn", ready: Boolean(scenes.C) },
    ];
    buttons.forEach(({ id, ready }) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.classList.toggle("scene-ready", ready);
    });
  }

  function refreshSceneRecallControls() {
    const state = window.state || {};
    const smoothBtn = document.getElementById("sceneSmoothBtn");
    if (smoothBtn) {
      smoothBtn.textContent = state.sceneRecallSmooth ? "Recall Suave On" : "Recall Suave Off";
      smoothBtn.classList.toggle("active", !!state.sceneRecallSmooth);
    }
    const durationInput = document.getElementById("sceneTransitionMs");
    if (durationInput) durationInput.value = String(state.sceneTransitionMs || 1200);
  }

  function saveScene(slot) {
    const state = window.state || {};
    if (!state.scenes) state.scenes = {};
    if (typeof window.getSceneSnapshot === "function") {
      state.scenes[slot] = window.getSceneSnapshot();
    }
    refreshSceneButtons();
  }

  function loadScene(slot) {
    const state = window.state || {};
    const scene = state.scenes?.[slot];
    if (!scene) return;
    if (typeof window.performSceneRecall === "function") {
      window.performSceneRecall(scene);
    }
  }

  // Aliases globales
  window.savePreset = savePreset;
  window.loadPreset = loadPreset;
  window.refreshSceneButtons = refreshSceneButtons;
  window.refreshSceneRecallControls = refreshSceneRecallControls;
  window.saveScene = saveScene;
  window.loadScene = loadScene;

  console.log('[Persistence.PresetStore] Modulo cargado (6 funciones)');

})();
