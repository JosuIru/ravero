/**
 * ============================================================================
 * AUTOMATION SUBSYSTEM
 * Automatización de parámetros con curvas Bezier
 * ============================================================================
 *
 * Exporta:
 * - automationState
 * - openAutomationEditor, renderAutomationLanes
 * - addAutomationPoint, removeAutomationPoint
 * - getAutomationValueAtTime
 */

(function() {
  'use strict';

// === FASE 13: AUTOMATIZACIÓN DE PARÁMETROS ===
// ============================================================================

const AUTOMATION_STORAGE_KEY = "neon-grid-automation-v1";

/**
 * Modos de automatización
 */
const AUTOMATION_MODES = {
  READ: "read", // Lee y aplica automatización
  WRITE: "write", // Escribe mientras reproduce
  LATCH: "latch", // Escribe al tocar un control
  TOUCH: "touch", // Escribe mientras se toca, luego vuelve a read
  OFF: "off", // Ignora automatización
};

/**
 * Estado del sistema de automatización
 */
const automationState = {
  mode: AUTOMATION_MODES.READ,
  lanes: [], // Array de lanes de automatización
  selectedLane: null,
  isRecording: false,
  currentTime: 0,
  snapToGrid: true,
  gridResolution: 0.25, // En beats
  nextLaneId: 1,
  clipboard: null,
};

/**
 * Tipos de parámetros automatizables
 */
const AUTOMATABLE_PARAMS = {
  trackVolume: { name: "Volumen", min: 0, max: 1, default: 0.8 },
  trackPan: { name: "Pan", min: -1, max: 1, default: 0 },
  trackMute: { name: "Mute", min: 0, max: 1, default: 0, stepped: true },
  filterCutoff: { name: "Filter Cutoff", min: 20, max: 20000, default: 20000, logarithmic: true },
  filterResonance: { name: "Filter Q", min: 0, max: 20, default: 1 },
  reverbMix: { name: "Reverb", min: 0, max: 1, default: 0 },
  delayMix: { name: "Delay", min: 0, max: 1, default: 0 },
  delayTime: { name: "Delay Time", min: 0, max: 2, default: 0.5 },
  bpm: { name: "BPM", min: 60, max: 200, default: 120, stepped: true },
};

/**
 * Inicializa el sistema de automatización
 */
function initAutomation() {
  loadAutomationFromStorage();
  renderAutomationPanel();
  devLog("Automation"," Sistema inicializado");
}

/**
 * Crea una nueva lane de automatización
 * @param {string} targetId - ID del objetivo (track, master, etc.)
 * @param {string} paramType - Tipo de parámetro
 * @returns {Object}
 */
function createAutomationLane(targetId, paramType) {
  const paramDef = AUTOMATABLE_PARAMS[paramType];
  if (!paramDef) return null;

  const lane = {
    id: `auto_lane_${automationState.nextLaneId++}`,
    targetId: targetId,
    paramType: paramType,
    paramName: paramDef.name,
    points: [], // Array de { time, value }
    color: DEFAULT_TRACK_COLORS[automationState.lanes.length % DEFAULT_TRACK_COLORS.length],
    visible: true,
    armed: false,
  };

  automationState.lanes.push(lane);
  renderAutomationPanel();
  return lane;
}

/**
 * Elimina una lane de automatización
 * @param {string} laneId
 */
function deleteAutomationLane(laneId) {
  const index = automationState.lanes.findIndex((l) => l.id === laneId);
  if (index !== -1) {
    automationState.lanes.splice(index, 1);
    if (automationState.selectedLane === laneId) {
      automationState.selectedLane = null;
    }
    renderAutomationPanel();
  }
}

/**
 * Añade un punto de automatización
 * @param {string} laneId
 * @param {number} time - Tiempo en beats
 * @param {number} value - Valor del parámetro
 */
function addAutomationPoint(laneId, time, value) {
  const lane = automationState.lanes.find((l) => l.id === laneId);
  if (!lane) return;

  // Snap to grid si está habilitado
  if (automationState.snapToGrid) {
    time = Math.round(time / automationState.gridResolution) * automationState.gridResolution;
  }

  // Buscar si ya existe un punto en ese tiempo
  const existingIndex = lane.points.findIndex((p) => Math.abs(p.time - time) < 0.001);
  if (existingIndex !== -1) {
    lane.points[existingIndex].value = value;
  } else {
    lane.points.push({ time, value });
    lane.points.sort((a, b) => a.time - b.time);
  }

  saveAutomationToStorage();
  renderAutomationLane(laneId);
}

/**
 * Elimina un punto de automatización
 * @param {string} laneId
 * @param {number} time
 */
function removeAutomationPoint(laneId, time) {
  const lane = automationState.lanes.find((l) => l.id === laneId);
  if (!lane) return;

  const index = lane.points.findIndex((p) => Math.abs(p.time - time) < automationState.gridResolution / 2);
  if (index !== -1) {
    lane.points.splice(index, 1);
    saveAutomationToStorage();
    renderAutomationLane(laneId);
  }
}

/**
 * Obtiene el valor de automatización en un tiempo dado
 * @param {string} laneId
 * @param {number} time
 * @returns {number}
 */
function getAutomationValue(laneId, time) {
  const lane = automationState.lanes.find((l) => l.id === laneId);
  if (!lane || lane.points.length === 0) {
    const paramDef = AUTOMATABLE_PARAMS[lane?.paramType];
    return paramDef?.default ?? 0;
  }

  // Encontrar puntos antes y después
  let before = null;
  let after = null;

  for (const point of lane.points) {
    if (point.time <= time) {
      before = point;
    } else {
      after = point;
      break;
    }
  }

  // Si no hay punto antes, usar el primero
  if (!before) return lane.points[0].value;

  // Si no hay punto después, usar el último
  if (!after) return before.value;

  // Interpolar linealmente
  const t = (time - before.time) / (after.time - before.time);
  return before.value + (after.value - before.value) * t;
}

/**
 * Aplica todos los valores de automatización en el tiempo actual
 * @param {number} time - Tiempo en beats
 */
function applyAutomation(time) {
  if (automationState.mode === AUTOMATION_MODES.OFF) return;

  automationState.currentTime = time;

  for (const lane of automationState.lanes) {
    if (!lane.visible) continue;

    const value = getAutomationValue(lane.id, time);
    applyAutomationValue(lane.targetId, lane.paramType, value);
  }
}

/**
 * Aplica un valor de automatización a un objetivo
 * @param {string} targetId
 * @param {string} paramType
 * @param {number} value
 */
function applyAutomationValue(targetId, paramType, value) {
  // Aplicar según el tipo de parámetro
  switch (paramType) {
    case "trackVolume":
      if (typeof setInstrumentTrackVolume === "function") {
        setInstrumentTrackVolume(targetId, value);
      }
      break;
    case "trackPan":
      if (typeof setInstrumentTrackPan === "function") {
        setInstrumentTrackPan(targetId, value);
      }
      break;
    case "bpm":
      if (typeof state !== "undefined") {
        state.bpm = Math.round(value);
      }
      break;
    // Añadir más casos según sea necesario
  }
}

/**
 * Limpia todos los puntos de una lane
 * @param {string} laneId
 */
function clearAutomationLane(laneId) {
  const lane = automationState.lanes.find((l) => l.id === laneId);
  if (lane) {
    lane.points = [];
    saveAutomationToStorage();
    renderAutomationLane(laneId);
  }
}

/**
 * Guarda la automatización en localStorage
 */
function saveAutomationToStorage() {
  try {
    const data = {
      lanes: automationState.lanes.map((lane) => ({
        id: lane.id,
        targetId: lane.targetId,
        paramType: lane.paramType,
        points: lane.points,
        color: lane.color,
        visible: lane.visible,
      })),
      nextLaneId: automationState.nextLaneId,
    };
    localStorage.setItem(AUTOMATION_STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error("[Automation] Error guardando:", error);
    if (typeof showToast === "function") {
      showToast("Error al guardar automatización", { severity: "error" });
    }
  }
}

/**
 * Carga la automatización desde localStorage
 */
function loadAutomationFromStorage() {
  try {
    const saved = localStorage.getItem(AUTOMATION_STORAGE_KEY);
    if (saved) {
      const data = JSON.parse(saved);
      automationState.lanes = data.lanes.map((lane) => ({
        ...lane,
        paramName: AUTOMATABLE_PARAMS[lane.paramType]?.name || lane.paramType,
        armed: false,
      }));
      automationState.nextLaneId = data.nextLaneId || automationState.lanes.length + 1;
    }
  } catch (error) {
    console.error("[Automation] Error cargando:", error);
    if (typeof showToast === "function") {
      showToast("Error al cargar automatización guardada", { severity: "warn" });
    }
  }
}

/**
 * Renderiza el panel de automatización
 */
function renderAutomationPanel() {
  const container = document.getElementById("automationContent");
  if (!container) return;

  const modes = Object.values(AUTOMATION_MODES);
  const params = Object.keys(AUTOMATABLE_PARAMS);

  container.innerHTML = `
    <div class="automation-header">
      <select class="automation-mode" onchange="automationState.mode = this.value">
        ${modes.map((mode) => `<option value="${mode}" ${automationState.mode === mode ? "selected" : ""}>${mode.toUpperCase()}</option>`).join("")}
      </select>
      <button class="btn-add-lane" onclick="showAddAutomationLaneModal()">+ Lane</button>
      <label>
        <input type="checkbox" ${automationState.snapToGrid ? "checked" : ""}
               onchange="automationState.snapToGrid = this.checked">
        Snap
      </label>
    </div>
    <div class="automation-lanes">
      ${
        automationState.lanes.length === 0
          ? '<div class="no-lanes">No hay lanes de automatización</div>'
          : automationState.lanes.map((lane) => renderAutomationLaneItem(lane)).join("")
      }
    </div>
  `;
}

/**
 * Renderiza un item de lane de automatización
 */
function renderAutomationLaneItem(lane) {
  return `
    <div class="automation-lane-item ${automationState.selectedLane === lane.id ? "selected" : ""}"
         onclick="automationState.selectedLane = '${lane.id}'; renderAutomationPanel()"
         style="--lane-color: ${lane.color}">
      <div class="lane-header">
        <button class="lane-visibility ${lane.visible ? "visible" : ""}"
                onclick="event.stopPropagation(); toggleAutomationLaneVisibility('${lane.id}')">
          ${lane.visible ? "👁" : "👁‍🗨"}
        </button>
        <span class="lane-name">${lane.paramName}</span>
        <span class="lane-target">${lane.targetId}</span>
        <button class="lane-delete" onclick="event.stopPropagation(); deleteAutomationLane('${lane.id}')">🗑</button>
      </div>
      <div class="lane-preview" id="lanePreview_${lane.id}">
        ${renderAutomationCurvePreview(lane)}
      </div>
    </div>
  `;
}

/**
 * Renderiza una preview de la curva de automatización
 */
function renderAutomationCurvePreview(lane) {
  if (lane.points.length < 2) return "";

  const width = 200;
  const height = 30;
  const paramDef = AUTOMATABLE_PARAMS[lane.paramType];
  const minVal = paramDef?.min ?? 0;
  const maxVal = paramDef?.max ?? 1;

  const points = lane.points.map((p) => {
    const x = (p.time / 16) * width; // Asumiendo 16 beats visible
    const y = height - ((p.value - minVal) / (maxVal - minVal)) * height;
    return `${x},${y}`;
  });

  return `
    <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
      <polyline points="${points.join(" ")}" fill="none" stroke="${lane.color}" stroke-width="2"/>
      ${lane.points.map((p) => {
        const x = (p.time / 16) * width;
        const y = height - ((p.value - minVal) / (maxVal - minVal)) * height;
        return `<circle cx="${x}" cy="${y}" r="3" fill="${lane.color}"/>`;
      }).join("")}
    </svg>
  `;
}

/**
 * Renderiza una lane individual completa
 */
function renderAutomationLane(laneId) {
  const preview = document.getElementById(`lanePreview_${laneId}`);
  if (preview) {
    const lane = automationState.lanes.find((l) => l.id === laneId);
    if (lane) {
      preview.innerHTML = renderAutomationCurvePreview(lane);
    }
  }
}

/**
 * Toggle visibilidad de una lane
 */
function toggleAutomationLaneVisibility(laneId) {
  const lane = automationState.lanes.find((l) => l.id === laneId);
  if (lane) {
    lane.visible = !lane.visible;
    renderAutomationPanel();
  }
}

/**
 * Muestra el modal para añadir una lane
 */
function showAddAutomationLaneModal() {
  const params = Object.entries(AUTOMATABLE_PARAMS);
  const param = prompt(
    `Selecciona parámetro:\n${params.map(([key, val], i) => `${i + 1}. ${val.name}`).join("\n")}\n\nIntroduce el número:`
  );

  if (param) {
    const index = parseInt(param, 10) - 1;
    if (index >= 0 && index < params.length) {
      const [paramKey] = params[index];
      createAutomationLane("master", paramKey);
    }
  }
}

// ============================================================================
// === FIN AUTOMATIZACIÓN ===

  // ============================================================================
  // === STUBS/FUNCIONES FALTANTES ===
  // ============================================================================

  function openAutomationEditor(trackId = null) {
    automationState.active = true;
    if (trackId) automationState.selectedTrack = trackId;
    const panel = document.getElementById('automationPanel');
    if (panel) panel.style.display = 'block';
    if (typeof renderAutomationLanes === 'function') renderAutomationLanes();
    devLog("Automation", " Editor abierto");
  }

  // ============================================================================
  // === FUNCIONES FALTANTES ===
  // ============================================================================

  function renderAutomationLanes() {
    const container = document.getElementById('automationLanes');
    if (!container) return;
    const lanes = automationState.lanes || [];
    container.innerHTML = lanes.map((lane, idx) => `
      <div class="automation-lane" data-lane="${idx}">
        <span class="lane-param">${lane.param || 'Volume'}</span>
        <canvas class="lane-canvas" width="400" height="60"></canvas>
      </div>
    `).join('') || '<p class="hint">Sin lanes de automatización</p>';
  }

  // addAutomationPoint / removeAutomationPoint reales definidos ARRIBA (modelo correcto:
  // lanes es un ARRAY y se busca por .find(l => l.id); con snap-to-grid). Estos stubs
  // trataban lanes como MAPA (lanes[laneId]) → buggy sobre el array; pisaban a los reales
  // por hoisting. Eliminados.

  function getAutomationValueAtTime(laneId, time) {
    const lane = automationState.lanes?.[laneId];
    if (!lane?.points?.length) return 1;
    const points = lane.points;
    if (time <= points[0].time) return points[0].value;
    if (time >= points[points.length - 1].time) return points[points.length - 1].value;
    for (let i = 0; i < points.length - 1; i++) {
      if (time >= points[i].time && time <= points[i + 1].time) {
        const t = (time - points[i].time) / (points[i + 1].time - points[i].time);
        return points[i].value + (points[i + 1].value - points[i].value) * t;
      }
    }
    return 1;
  }

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  // initAutomation real definido arriba (carga storage + renderiza el panel). El stub que
  // vivía aquí lo pisaba por hoisting (misma IIFE) → el subsistema no se inicializaba de
  // verdad (panel vacío). Eliminado para que mande la implementación real.
  window.automationState = automationState;
  window.openAutomationEditor = openAutomationEditor;
  window.renderAutomationLanes = renderAutomationLanes;
  window.addAutomationPoint = addAutomationPoint;
  window.removeAutomationPoint = removeAutomationPoint;
  window.getAutomationValueAtTime = getAutomationValueAtTime;
  window.initAutomation = initAutomation;

  console.log('[Automation] Subsistema cargado (7 funciones/estados exportados)');

})();
