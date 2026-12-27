/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                  NEON GRID MIXER - Automation Lanes                       ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema de automation visual con lanes para parámetros de mezcla.       ║
 * ║  Permite grabar/reproducir cambios de parámetros en tiempo real.         ║
 * ║  Extraído de SISTEMA 4 (app.js) para modularización.                     ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
(function() {
    'use strict';

    // ============================================
    // CONSTANTES (usando var para evitar redeclaración)
    // ============================================

    var STEPS = (typeof window !== 'undefined' && window.STEPS) ? window.STEPS : 16;

    // Parámetros automáticos (fallback si no están definidos)
    var AUTOMATION_PARAMS = (typeof window !== 'undefined' && window.AUTOMATION_PARAMS) ? window.AUTOMATION_PARAMS : [
      { key: "masterFuzz", label: "Master Fuzz", min: 0, max: 1 },
      { key: "sidechain", label: "Sidechain", min: 0, max: 1 },
      { key: "returnDelayLevel", label: "Delay Level", min: 0, max: 1 },
      { key: "returnReverbLevel", label: "Reverb Level", min: 0, max: 1 },
      { key: "busDrumsVol", label: "Drums Bus", min: 0, max: 1.5 },
      { key: "busMusicVol", label: "Music Bus", min: 0, max: 1.5 },
      { key: "instrumentDistort", label: "Inst. Distort", min: 0, max: 1 },
      { key: "instrumentFold", label: "Inst. Fold", min: 0, max: 1 },
      { key: "instrumentCrush", label: "Inst. Crush", min: 0, max: 1 }
    ];

    // ============================================
    // AUTOMATION LANES
    // ============================================

    const AutomationLanes = {
      _activeLaneKeys: null,
      _cacheDirty: true,
      paramColors: {
        masterFuzz: "#ff5d7d",
        sidechain: "#2af7b2",
        returnDelayLevel: "#00d3ff",
        returnReverbLevel: "#a855f7",
        busDrumsVol: "#f59e0b",
        busMusicVol: "#10b981",
        instrumentDistort: "#ef4444",
        instrumentFold: "#8b5cf6",
        instrumentCrush: "#06b6d4"
      },

      createLane(paramKey) {
        const globalState = typeof state !== 'undefined' ? state : {};
        if (!globalState.automation) {
          globalState.automation = { lanes: {}, readEnabled: true, writeEnabled: false };
        }
        if (!globalState.automation.lanes) {
          globalState.automation.lanes = {};
        }
        if (!globalState.automation.lanes[paramKey]) {
          globalState.automation.lanes[paramKey] = {
            points: [],
            enabled: true
          };
          this._cacheDirty = true;
        }
        return globalState.automation.lanes[paramKey];
      },

      getActiveLaneKeys() {
        const globalState = typeof state !== 'undefined' ? state : {};
        if (!this._cacheDirty && Array.isArray(this._activeLaneKeys)) return this._activeLaneKeys;
        this._activeLaneKeys = Object.keys(globalState.automation?.lanes || {}).filter((paramKey) => {
          const lane = globalState.automation?.lanes?.[paramKey];
          return Boolean(lane && lane.enabled && Array.isArray(lane.points) && lane.points.length > 0);
        });
        this._cacheDirty = false;
        return this._activeLaneKeys;
      },

      addPoint(paramKey, step, value, curveType = 'linear') {
        const lane = this.createLane(paramKey);
        // createLane devuelve la lane EXISTENTE, que puede venir en formato de pasos del
        // otro sistema (array de STEPS): ahí un "punto" es el valor de ese paso, y leer
        // lane.points.findIndex lanzaba TypeError.
        if (Array.isArray(lane)) {
          const indice = Math.max(0, Math.min(lane.length - 1, Number(step) || 0));
          lane[indice] = value;
          this._cacheDirty = true;
          this.renderLane(paramKey);
          if (typeof pushUndoStateDebounced === 'function') pushUndoStateDebounced("Editar automation");
          return;
        }
        if (!Array.isArray(lane.points)) lane.points = [];
        const existingIndex = lane.points.findIndex(p => p.step === step);

        if (existingIndex >= 0) {
          lane.points[existingIndex].value = value;
        } else {
          // Crear punto con handles bezier si está disponible
          let newPoint;
          if (typeof AutomationBezier !== 'undefined') {
            newPoint = AutomationBezier.createAutomationPoint(step, value, curveType);
          } else {
            newPoint = { step, value };
          }
          lane.points.push(newPoint);
          lane.points.sort((a, b) => a.step - b.step);
        }
        this._cacheDirty = true;

        this.renderLane(paramKey);
        if (typeof pushUndoStateDebounced === 'function') {
          pushUndoStateDebounced("Editar automation");
        }
      },

      removePoint(paramKey, step) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const lane = globalState.automation?.lanes?.[paramKey];
        if (!lane) return;

        // Con la lane en formato de pasos, quitar "el punto" es poner ese paso a null.
        if (Array.isArray(lane)) {
          const indice = Math.max(0, Math.min(lane.length - 1, Number(step) || 0));
          lane[indice] = null;
        } else if (Array.isArray(lane.points)) {
          lane.points = lane.points.filter(p => p.step !== step);
        } else {
          return;
        }
        this._cacheDirty = true;
        this.renderLane(paramKey);
        if (typeof pushUndoStateDebounced === 'function') {
          pushUndoStateDebounced("Eliminar punto automation");
        }
      },

      getValueAtStep(paramKey, step) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const lane = globalState.automation?.lanes?.[paramKey];
        // Misma cautela que en renderLane: sin `points` (lane en formato de pasos) esto
        // lanzaba, y la llamada vive en el camino del scheduler.
        if (!lane || !lane.enabled || !Array.isArray(lane.points) || lane.points.length === 0) return null;

        const points = lane.points;

        // Usar interpolación bezier si está disponible
        if (typeof AutomationBezier !== 'undefined' && lane.useBezier !== false) {
          return AutomationBezier.getValueAtStepBezier(points, step);
        }

        // Fallback a interpolación lineal
        if (step <= points[0].step) return points[0].value;
        if (step >= points[points.length - 1].step) return points[points.length - 1].value;

        for (let i = 0; i < points.length - 1; i++) {
          if (step >= points[i].step && step < points[i + 1].step) {
            const ratio = (step - points[i].step) / (points[i + 1].step - points[i].step);
            return points[i].value + ratio * (points[i + 1].value - points[i].value);
          }
        }
        return null;
      },

      processStep(step) {
        const globalState = typeof state !== 'undefined' ? state : {};
        if (!globalState.automation?.readEnabled) return;
        const activeLaneKeys = this.getActiveLaneKeys();
        if (!activeLaneKeys.length) return;
        activeLaneKeys.forEach((paramKey) => {
          const value = this.getValueAtStep(paramKey, step);
          if (value !== null) {
            this.applyAutomation(paramKey, value);
          }
        });
      },

      applyAutomation(paramKey, value) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const audioContext = typeof audioCtx !== 'undefined' ? audioCtx : null;

        switch (paramKey) {
          case "masterFuzz":
            if (typeof setMasterFuzz === 'function') setMasterFuzz(value);
            const fuzzEl = document.getElementById("masterFuzz");
            if (fuzzEl) fuzzEl.value = value;
            break;
          case "sidechain":
            if (typeof state !== 'undefined') state.sidechain = value;
            const scEl = document.getElementById("sidechain");
            if (scEl) scEl.value = value;
            break;
          case "returnDelayLevel":
            if (typeof state !== 'undefined') state.returnDelayLevel = value;
            if (typeof fxDelayWet !== 'undefined' && fxDelayWet && audioContext) {
              fxDelayWet.gain.setTargetAtTime(value, audioContext.currentTime, 0.01);
            }
            const delEl = document.getElementById("returnDelayLevel");
            if (delEl) delEl.value = value;
            break;
          case "returnReverbLevel":
            if (typeof state !== 'undefined') state.returnReverbLevel = value;
            if (typeof fxReverbWet !== 'undefined' && fxReverbWet && audioContext) {
              fxReverbWet.gain.setTargetAtTime(value, audioContext.currentTime, 0.01);
            }
            const revEl = document.getElementById("returnReverbLevel");
            if (revEl) revEl.value = value;
            break;
          case "instrumentDistort":
            if (typeof state !== 'undefined') state.instrumentDistort = value;
            if (typeof setInstrumentDistort === "function") setInstrumentDistort(value);
            break;
          case "instrumentFold":
            if (typeof state !== 'undefined') state.instrumentFold = value;
            if (typeof setInstrumentFold === "function") setInstrumentFold(value);
            break;
        }
      },

      recordPoint(paramKey, value) {
        const globalState = typeof state !== 'undefined' ? state : {};
        if (!globalState.automation?.writeEnabled || !globalState.playing) return;
        this.addPoint(paramKey, globalState.step || 0, value);
      },

      renderLane(paramKey) {
        const totalSteps = typeof STEPS !== 'undefined' ? STEPS : 16;
        const canvas = document.getElementById(`automation-canvas-${paramKey}`);
        if (!canvas) return;

        const globalState = typeof state !== 'undefined' ? state : {};
        const lane = globalState.automation?.lanes?.[paramKey];
        if (!lane) return;

        const ctx = canvas.getContext("2d");
        const width = canvas.width;
        const height = canvas.height;
        const color = this.paramColors[paramKey] || "#ffffff";

        ctx.clearRect(0, 0, width, height);

        // La lane puede estar en el formato del OTRO sistema (array de STEPS valores, ver
        // src/arrangement/automation-step-lanes.js): entonces no hay `points` y leer su
        // length lanzaba TypeError. Ese canvas lo pinta el otro sistema; aquí se sale.
        if (!Array.isArray(lane.points)) return;
        if (lane.points.length === 0) return;

        // Usar renderizado bezier si está disponible
        if (typeof AutomationBezier !== 'undefined' && lane.useBezier !== false) {
          AutomationBezier.renderBezierLane(ctx, lane.points, {
            width,
            height,
            totalSteps,
            color,
            lineWidth: 2,
            showHandles: lane.showHandles || false,
            handleColor: '#00d3ff',
            pointRadius: 5,
            handleRadius: 4,
            fillArea: lane.fillArea || false
          });
        } else {
          // Fallback a renderizado lineal
          const stepWidth = width / totalSteps;

          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();

          lane.points.forEach((point, i) => {
            const x = point.step * stepWidth + stepWidth / 2;
            const y = height - (point.value * (height - 10)) - 5;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });

          ctx.stroke();

          // Dibujar puntos editables
          ctx.fillStyle = color;
          lane.points.forEach(point => {
            const x = point.step * stepWidth + stepWidth / 2;
            const y = height - (point.value * (height - 10)) - 5;
            ctx.beginPath();
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        // Indicar si está deshabilitado
        if (!lane.enabled) {
          ctx.fillStyle = "rgba(0,0,0,0.5)";
          ctx.fillRect(0, 0, width, height);
        }
      },

      renderAllLanes() {
        const globalState = typeof state !== 'undefined' ? state : {};
        Object.keys(globalState.automation?.lanes || {}).forEach(paramKey => {
          this.renderLane(paramKey);
        });
      },

      clearLane(paramKey) {
        const globalState = typeof state !== 'undefined' ? state : {};
        if (globalState.automation?.lanes?.[paramKey]) {
          const lane = globalState.automation.lanes[paramKey];
          // La misma clave la usa el sistema de lanes POR PASO (array de STEPS valores,
          // src/arrangement/automation-step-lanes.js). Sobre un array, `points = []` solo
          // le colgaba una propiedad inútil: la automation seguía sonando después de
          // pulsar "Limpiar" (y el try/catch del botón se comía cualquier pista).
          if (Array.isArray(lane)) lane.fill(null);
          else lane.points = [];
          this._cacheDirty = true;
          this.renderLane(paramKey);
          if (typeof pushUndoState === 'function') {
            pushUndoState("Limpiar automation lane");
          }
        }
      },

      toggleLaneEnabled(paramKey) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const lane = globalState.automation?.lanes?.[paramKey];
        if (lane) {
          lane.enabled = !lane.enabled;
          this._cacheDirty = true;
          this.renderLane(paramKey);
        }
      },

      // ============================================
      // MÉTODOS BEZIER
      // ============================================

      /**
       * Activa/desactiva la visualización de handles
       */
      toggleHandles(paramKey) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const lane = globalState.automation?.lanes?.[paramKey];
        if (lane) {
          lane.showHandles = !lane.showHandles;
          this.renderLane(paramKey);
        }
      },

      /**
       * Cambia el tipo de curva de un punto
       */
      setPointCurveType(paramKey, pointIndex, curveType) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const lane = globalState.automation?.lanes?.[paramKey];
        if (!lane || !lane.points[pointIndex]) return;

        if (typeof AutomationBezier !== 'undefined') {
          AutomationBezier.applyPresetToPoint(lane.points[pointIndex], curveType);
          this.renderLane(paramKey);
          if (typeof pushUndoStateDebounced === 'function') {
            pushUndoStateDebounced("Cambiar curva automation");
          }
        }
      },

      /**
       * Actualiza un handle de un punto
       */
      updatePointHandle(paramKey, pointIndex, handleType, deltaX, deltaY, symmetric = false) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const lane = globalState.automation?.lanes?.[paramKey];
        if (!lane || !lane.points[pointIndex]) return;

        if (typeof AutomationBezier !== 'undefined') {
          AutomationBezier.updateHandle(lane.points[pointIndex], handleType, deltaX, deltaY, symmetric);
          this.renderLane(paramKey);
        }
      },

      /**
       * Convierte todos los puntos de una lane a formato bezier
       */
      convertToBezier(paramKey, defaultCurve = 'linear') {
        const globalState = typeof state !== 'undefined' ? state : {};
        const lane = globalState.automation?.lanes?.[paramKey];
        if (!lane || typeof AutomationBezier === 'undefined') return;

        // Verificar si ya tienen formato bezier
        const needsConversion = lane.points.some(p => !p.handleIn || !p.handleOut);
        if (needsConversion) {
          lane.points = AutomationBezier.convertLegacyPoints(lane.points, defaultCurve);
          lane.useBezier = true;
          this._cacheDirty = true;
          this.renderLane(paramKey);
        }
      },

      /**
       * Obtiene los presets de curva disponibles
       */
      getCurvePresets() {
        if (typeof AutomationBezier !== 'undefined' && AutomationBezier.CURVE_PRESETS) {
          return Object.entries(AutomationBezier.CURVE_PRESETS).map(([key, preset]) => ({
            key,
            label: preset.label
          }));
        }
        return [{ key: 'linear', label: 'Linear' }];
      },

      /**
       * Simplifica una lane de automation
       */
      simplifyLane(paramKey, tolerance = 0.01) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const lane = globalState.automation?.lanes?.[paramKey];
        if (!lane || typeof AutomationBezier === 'undefined') return;

        const originalCount = lane.points.length;
        lane.points = AutomationBezier.simplifyAutomation(lane.points, tolerance);
        const newCount = lane.points.length;

        console.log(`[Automation] Simplificado ${paramKey}: ${originalCount} → ${newCount} puntos`);
        this._cacheDirty = true;
        this.renderLane(paramKey);

        if (typeof pushUndoState === 'function') {
          pushUndoState("Simplificar automation");
        }
      }
    };

    // ============================================
    // FUNCIONES AUXILIARES
    // ============================================

    function attachAutomationLaneEvents() {
      const totalSteps = typeof STEPS !== 'undefined' ? STEPS : 16;
      const params = typeof AUTOMATION_PARAMS !== 'undefined' ? AUTOMATION_PARAMS : [];

      params.forEach(param => {
        const canvas = document.getElementById(`automation-canvas-${param.key}`);
        if (!canvas) return;

        let isDragging = false;
        let dragTarget = null;
        let lastMousePos = { x: 0, y: 0 };

        canvas.addEventListener("mousedown", (e) => {
          const rect = canvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;

          // Verificar si estamos sobre un handle o punto
          const globalState = typeof state !== 'undefined' ? state : {};
          const lane = globalState.automation?.lanes?.[param.key];

          if (lane && lane.showHandles && typeof AutomationBezier !== 'undefined') {
            const hit = AutomationBezier.hitTestHandles(x, y, lane.points, {
              width: canvas.width,
              height: canvas.height,
              totalSteps
            });

            if (hit) {
              isDragging = true;
              dragTarget = hit;
              lastMousePos = { x, y };
              e.preventDefault();
              return;
            }
          }
        });

        canvas.addEventListener("mousemove", (e) => {
          if (!isDragging || !dragTarget) return;

          const rect = canvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;

          const deltaX = (x - lastMousePos.x) / (canvas.width / totalSteps) / 3;
          const deltaY = -(y - lastMousePos.y) / (canvas.height - 10);

          const globalState = typeof state !== 'undefined' ? state : {};
          const lane = globalState.automation?.lanes?.[param.key];

          if (lane && lane.points[dragTarget.pointIndex]) {
            if (dragTarget.handleType === 'point') {
              // Mover el punto
              const point = lane.points[dragTarget.pointIndex];
              point.value = Math.max(0, Math.min(1, point.value - deltaY * 3));
              // No mover step mientras se arrastra el punto
              AutomationLanes._cacheDirty = true;
              AutomationLanes.renderLane(param.key);
            } else if (dragTarget.handleType === 'in' || dragTarget.handleType === 'out') {
              // Mover handle
              const symmetric = e.shiftKey;
              AutomationLanes.updatePointHandle(
                param.key,
                dragTarget.pointIndex,
                dragTarget.handleType,
                deltaX,
                deltaY,
                symmetric
              );
            }
          }

          lastMousePos = { x, y };
        });

        canvas.addEventListener("mouseup", () => {
          if (isDragging && typeof pushUndoStateDebounced === 'function') {
            pushUndoStateDebounced("Editar automation handle");
          }
          isDragging = false;
          dragTarget = null;
        });

        canvas.addEventListener("mouseleave", () => {
          isDragging = false;
          dragTarget = null;
        });

        canvas.addEventListener("click", (e) => {
          // No añadir punto si estábamos arrastrando
          if (isDragging) return;

          const rect = canvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;

          // Verificar si hay handle bajo el click
          const globalState = typeof state !== 'undefined' ? state : {};
          const lane = globalState.automation?.lanes?.[param.key];

          if (lane && lane.showHandles && typeof AutomationBezier !== 'undefined') {
            const hit = AutomationBezier.hitTestHandles(x, y, lane.points, {
              width: canvas.width,
              height: canvas.height,
              totalSteps
            });
            if (hit) return; // No añadir punto si hacemos click en handle
          }

          const step = Math.floor(x / (canvas.width / totalSteps));
          const value = 1 - (y / canvas.height);
          AutomationLanes.addPoint(param.key, step, Math.max(0, Math.min(1, value)));
        });

        canvas.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          const rect = canvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const step = Math.floor(x / (canvas.width / totalSteps));
          AutomationLanes.removePoint(param.key, step);
        });

        // Doble click para toggle handles
        canvas.addEventListener("dblclick", (e) => {
          AutomationLanes.toggleHandles(param.key);
        });
      });
    }

    // ============================================
    // EXPORTAR
    // ============================================

    if (typeof module !== 'undefined' && module.exports) {
      module.exports = { AutomationLanes, attachAutomationLaneEvents };
    }

    if (typeof window !== 'undefined') {
      window.AutomationLanes = AutomationLanes;
      window.attachAutomationLaneEvents = attachAutomationLaneEvents;
    }

})();
