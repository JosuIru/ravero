// Persistencia de preferencias de tema de interfaz y escena visual de arranque.
// Migrado del monolito app.js (lote 38). Depende solo de globals: state,
// localStorage, UI_THEME_STORAGE_KEY, STARTUP_VISUAL_SCENE_STORAGE_KEY,
// isValidUiTheme, isValidVisualSceneKey.
(function () {
  "use strict";

  function saveUiThemePreference() {
    localStorage.setItem(UI_THEME_STORAGE_KEY, state.uiTheme);
  }

  function loadUiThemePreference() {
    const raw = localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (isValidUiTheme(raw)) state.uiTheme = raw;
  }

  function saveStartupVisualScenePreference(scene) {
    const key = isValidVisualSceneKey(scene) ? scene : "none";
    state.startupVisualScene = key;
    localStorage.setItem(STARTUP_VISUAL_SCENE_STORAGE_KEY, key);
  }

  function loadStartupVisualScenePreference() {
    const raw = localStorage.getItem(STARTUP_VISUAL_SCENE_STORAGE_KEY);
    state.startupVisualScene = isValidVisualSceneKey(raw) ? raw : "none";
  }

  function refreshStartupVisualSceneControls() {
    const select = document.getElementById("startupVisualSceneSelect");
    if (select) select.value = state.startupVisualScene;
  }

  function applyStartupVisualScenePreference() {
    const scene = state.startupVisualScene;
    if (!isValidVisualSceneKey(scene) || scene === "none") return;
    applyVisualScenePreset(scene);
  }

  function applySelectedStartupVisualSceneNow() {
    const scene = state.startupVisualScene;
    if (!isValidVisualSceneKey(scene) || scene === "none") {
      refreshWorkspaceLayoutStatus("inicio: sin auto");
      return;
    }
    applyVisualScenePreset(scene);
    refreshWorkspaceLayoutStatus(`inicio aplicado: ${getVisualSceneLabel(scene)}`);
  }

  window.saveUiThemePreference = saveUiThemePreference;
  window.loadUiThemePreference = loadUiThemePreference;
  window.saveStartupVisualScenePreference = saveStartupVisualScenePreference;
  window.loadStartupVisualScenePreference = loadStartupVisualScenePreference;
  window.refreshStartupVisualSceneControls = refreshStartupVisualSceneControls;
  window.applyStartupVisualScenePreference = applyStartupVisualScenePreference;
  window.applySelectedStartupVisualSceneNow = applySelectedStartupVisualSceneNow;
})();
