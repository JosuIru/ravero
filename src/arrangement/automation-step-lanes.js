/**
 * Sistema de automation por LANES de step (arrays de STEPS con valor|null por paso):
 * ensure/capture/paint/toggle/clear de lanes, modos de escritura y trim por parámetro.
 * Migrado del monolito app.js (lote 55). NO confundir con src/core/automation-lanes.js
 * (subsistema AutomationLanes de puntos/bezier, otra cosa).
 *
 * Dependencias globales que permanecen en app.js o ya viven en src/:
 *   - state.automation.*, STEPS, AUTOMATION_PARAMS (src/config/input-configs.js).
 *   - los `let`/Map/Set top-level de app.js: automationLaneDragValue (se reasigna por otros),
 *     automationTweenRafByParam, automationWriteActiveParams, automationWriteLatchedParams.
 *   - normalizeAutomationValue (src/core/audio-math.js), getAutomationCurrentValue
 *     (src/core/state-getters.js), refreshAutomationUi (src/ui/refresh-automation-ui.js).
 */
(function () {
  "use strict";

  // DOS SISTEMAS, UNA CLAVE (2026-08-17). `state.automation.lanes` la comparten este
  // sistema (array de STEPS valores, el que aplica apply-automation-step en el reloj) y
  // src/core/automation-lanes.js (objeto { points, enabled }, el editor de puntos/bezier).
  // La comprobación de antes era `lanes[k].length !== STEPS`: un objeto de puntos tiene
  // length undefined, así que lo REEMPLAZABA por 16 nulls — y como refresh-automation-ui
  // llama aquí al refrescar, bastaba abrir el panel para borrar los puntos dibujados, sin
  // aviso. Ahora se CONVIERTE: se muestrea la curva paso a paso y se conserva la
  // intención en el formato que suena.
  function convertirLaneDePuntosAPasos(paramKey, lanePuntos) {
    const pasos = Array.from({ length: STEPS }, () => null);
    const puntos = Array.isArray(lanePuntos?.points) ? lanePuntos.points : [];
    if (puntos.length === 0) return pasos;
    const lector = (typeof window.AutomationLanes !== "undefined" && window.AutomationLanes)
      ? window.AutomationLanes
      : null;
    for (let paso = 0; paso < STEPS; paso += 1) {
      let valor = null;
      // getValueAtStep entiende los puntos {step, value} (con bezier si está disponible);
      // si el editor guardó otro esquema, el muestreo da null y queda como estaba.
      if (lector && typeof lector.getValueAtStep === "function") {
        try { valor = lector.getValueAtStep(paramKey, paso); } catch { valor = null; }
      }
      if (valor == null) {
        const exacto = puntos.find((punto) => Number(punto?.step) === paso);
        valor = Number.isFinite(Number(exacto?.value)) ? Number(exacto.value) : null;
      }
      pasos[paso] = valor;
    }
    return pasos;
  }

  function ensureAutomationLane(paramKey) {
    const laneActual = state.automation.lanes[paramKey];
    if (laneActual && !Array.isArray(laneActual) && Array.isArray(laneActual.points)) {
      state.automation.lanes[paramKey] = convertirLaneDePuntosAPasos(paramKey, laneActual);
      return state.automation.lanes[paramKey];
    }
    if (!laneActual || laneActual.length !== STEPS) {
      state.automation.lanes[paramKey] = Array.from({ length: STEPS }, () => null);
    }
    return state.automation.lanes[paramKey];
  }

  function ensureAutomationMode(paramKey) {
    const current = state.automation.modeByParam[paramKey];
    if (current === "step" || current === "linear" || current === "smooth") return current;
    state.automation.modeByParam[paramKey] = "smooth";
    return "smooth";
  }

  function ensureAutomationWriteMode() {
    const mode = state.automation.writeMode;
    if (mode === "write" || mode === "touch" || mode === "latch") return mode;
    state.automation.writeMode = "write";
    return "write";
  }

  function ensureAutomationTrim(paramKey) {
    const raw = state.automation.trimByParam?.[paramKey];
    const normalized = Number.isFinite(raw) ? Math.max(-0.5, Math.min(0.5, Number(raw))) : 0;
    if (!state.automation.trimByParam || typeof state.automation.trimByParam !== "object") {
      state.automation.trimByParam = {};
    }
    state.automation.trimByParam[paramKey] = normalized;
    return normalized;
  }

  function clearAutomationWriteLatches() {
    automationWriteLatchedParams.clear();
    automationWriteActiveParams.clear();
  }

  function ensureAllAutomationLanes() {
    ensureAutomationWriteMode();
    AUTOMATION_PARAMS.forEach((param) => {
      ensureAutomationLane(param.key);
      ensureAutomationMode(param.key);
      ensureAutomationTrim(param.key);
    });
  }

  function stopAutomationTween(paramKey) {
    const rafId = automationTweenRafByParam.get(paramKey);
    if (rafId != null) {
      cancelAnimationFrame(rafId);
      automationTweenRafByParam.delete(paramKey);
    }
  }

  function captureAutomationPoint(paramKey, step, value = null) {
    if (!paramKey) return;
    const lane = ensureAutomationLane(paramKey);
    const idx = Math.max(0, Math.min(STEPS - 1, Number(step)));
    const nextValue = normalizeAutomationValue(paramKey, value == null ? getAutomationCurrentValue(paramKey) : value);
    lane[idx] = nextValue;
    refreshAutomationUi();
  }

  function setAutomationLaneStep(paramKey, step, valueOrNull) {
    const lane = ensureAutomationLane(paramKey);
    const idx = Math.max(0, Math.min(STEPS - 1, Number(step)));
    lane[idx] = valueOrNull == null ? null : normalizeAutomationValue(paramKey, valueOrNull);
  }

  function paintAutomationLaneStep(step, erase = false) {
    const paramKey = state.automation.selectedParam;
    const value = erase ? null : (automationLaneDragValue == null ? getAutomationCurrentValue(paramKey) : automationLaneDragValue);
    setAutomationLaneStep(paramKey, step, value);
    refreshAutomationUi();
  }

  function paintAutomationMiniStep(paramKey, step, erase = false) {
    const value = erase ? null : getAutomationCurrentValue(paramKey);
    setAutomationLaneStep(paramKey, step, value);
    refreshAutomationUi();
  }

  function maybeCaptureAutomationFromParam(paramKey, value) {
    if (!state.automation.writeEnabled) return;
    const mode = ensureAutomationWriteMode();
    if (mode === "touch" && !automationWriteActiveParams.has(paramKey)) return;
    if (mode === "latch" && !automationWriteLatchedParams.has(paramKey)) return;
    const step = state.playing ? state.step : 0;
    captureAutomationPoint(paramKey, step, value);
  }

  function toggleAutomationWrite() {
    state.automation.writeEnabled = !state.automation.writeEnabled;
    if (!state.automation.writeEnabled) clearAutomationWriteLatches();
    refreshAutomationUi();
  }

  function toggleAutomationRead() {
    state.automation.readEnabled = !state.automation.readEnabled;
    refreshAutomationUi();
  }

  function clearSelectedAutomationLane() {
    const lane = ensureAutomationLane(state.automation.selectedParam);
    lane.fill(null);
    refreshAutomationUi();
  }

  function clearAutomationLatch() {
    clearAutomationWriteLatches();
    refreshAutomationUi();
  }

  window.ensureAutomationLane = ensureAutomationLane;
  window.ensureAutomationMode = ensureAutomationMode;
  window.ensureAutomationWriteMode = ensureAutomationWriteMode;
  window.ensureAutomationTrim = ensureAutomationTrim;
  window.clearAutomationWriteLatches = clearAutomationWriteLatches;
  window.ensureAllAutomationLanes = ensureAllAutomationLanes;
  window.stopAutomationTween = stopAutomationTween;
  window.captureAutomationPoint = captureAutomationPoint;
  window.setAutomationLaneStep = setAutomationLaneStep;
  window.paintAutomationLaneStep = paintAutomationLaneStep;
  window.paintAutomationMiniStep = paintAutomationMiniStep;
  window.maybeCaptureAutomationFromParam = maybeCaptureAutomationFromParam;
  window.toggleAutomationWrite = toggleAutomationWrite;
  window.toggleAutomationRead = toggleAutomationRead;
  window.clearSelectedAutomationLane = clearSelectedAutomationLane;
  window.clearAutomationLatch = clearAutomationLatch;
})();
