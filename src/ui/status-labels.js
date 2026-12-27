// Getters de etiquetas legibles para estado de workspace/rendimiento/escena/AutoDJ.
// Migrados del monolito app.js (lote 18). Defaults referencian globals (workspaceProfilePreset,
// workspaceWorkflowMode, performanceManualMode, performanceProfile, state.*) evaluados en
// call-time. Cada uno lo consume algún módulo de src/.
(function () {
  "use strict";

  function getWorkspaceProfileLabel(profile = workspaceProfilePreset) {
    if (profile === "live") return "Directo";
    if (profile === "live-pro") return "Directo Pro";
    if (profile === "mobile-fast") return "Movil";
    return "Estudio";
  }

  function getWorkspaceWorkflowLabel(mode = workspaceWorkflowMode) {
    if (mode === "create") return "Crear";
    if (mode === "config") return "Config";
    return "Mixto";
  }

  function getWorkspaceUiTierLabel(tier = state.uiTier) {
    if (tier === "pro") return "Pro";
    if (tier === "essential") return "Esencial";
    return "Avanzado";
  }

  function getVisualSceneLabel(scene) {
    if (scene === "minimal") return "Directo minimo";
    if (scene === "studioFocus") return "Foco estudio";
    if (scene === "soundDesign") return "Diseno sonoro";
    return "Sin auto";
  }

  function getPerfPreviewModeLabel() {
    const webcam = getPerfWebcamState();
    const stride = Math.max(1, Math.min(3, Math.round(Number(webcam?.previewDrawStride ?? 2) || 2)));
    if (stride <= 1) return "full";
    if (stride >= 3) return "eco";
    return "balanced";
  }

  function getPerformanceManualModeLabel(mode = performanceManualMode) {
    if (mode === "quality") return "calidad-estable";
    if (mode === "cpu") return "cpu-bajo";
    return "auto-inteligente";
  }

  function getPerformanceProfileLabel(profile = performanceProfile) {
    if (profile === "ultra") return "ultra";
    if (profile === "eco") return "eco";
    return "equilibrado";
  }

  function getAutoDjRiffIntensityLabel(value = state.autoComposerRiffIntensity) {
    const level = normalizeAutoDjRiffIntensity(value);
    if (level === "soft") return "Suave";
    if (level === "hard") return "Agresivo";
    return "Medio";
  }

  // --- Añadidos en lote 22 ---
  function getPerformanceActionLabel(action) {
    if (action === "protect") return "proteger";
    if (action === "restore") return "restaurar";
    return "estable";
  }

  function getWorkspaceViewLabel(mode = state.viewMode) {
    if (mode === "compact") return "Compacta";
    if (mode === "steps") return "Solo Steps";
    return "Completa";
  }

  window.getPerformanceActionLabel = getPerformanceActionLabel;
  window.getWorkspaceViewLabel = getWorkspaceViewLabel;
  window.getWorkspaceProfileLabel = getWorkspaceProfileLabel;
  window.getWorkspaceWorkflowLabel = getWorkspaceWorkflowLabel;
  window.getWorkspaceUiTierLabel = getWorkspaceUiTierLabel;
  window.getVisualSceneLabel = getVisualSceneLabel;
  window.getPerfPreviewModeLabel = getPerfPreviewModeLabel;
  window.getPerformanceManualModeLabel = getPerformanceManualModeLabel;
  window.getPerformanceProfileLabel = getPerformanceProfileLabel;
  window.getAutoDjRiffIntensityLabel = getAutoDjRiffIntensityLabel;
})();
