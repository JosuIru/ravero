/**
 * Theremin & Sawblade Controls Module
 * Centraliza event listeners de configuración de Theremin y Sawblade.
 * Los listeners de interacción del canvas permanecen en sus funciones originales.
 */

(function () {
  "use strict";

  const listenerRegistry = new Map();
  let isInitialized = false;

  function registerListener(elementId, eventType, handler) {
    const element = document.getElementById(elementId);
    if (!element) return false;

    const registryKey = `${elementId}:${eventType}`;
    const previousEntry = listenerRegistry.get(registryKey);
    if (previousEntry) {
      previousEntry.element.removeEventListener(eventType, previousEntry.handler);
    }

    element.addEventListener(eventType, handler);
    listenerRegistry.set(registryKey, { element, handler, eventType });
    return true;
  }

  function removeAllListeners() {
    listenerRegistry.forEach(({ element, handler, eventType }) => {
      element.removeEventListener(eventType, handler);
    });
    listenerRegistry.clear();
  }

  // ============================================================
  // THEREMIN CONTROLS
  // ============================================================

  function setupThereminControls() {
    registerListener("thereminToggle", "click", () => {
      if (typeof thereminState === "undefined") return;
      thereminState.active = !thereminState.active;
      const btn = document.getElementById("thereminToggle");
      const section = document.querySelector(".theremin");
      if (btn) {
        btn.textContent = thereminState.active ? "Theremin activo" : "Theremin inactivo";
        btn.classList.toggle("active", thereminState.active);
      }
      if (section) section.classList.toggle("active", thereminState.active);

      if (thereminState.active) {
        if (typeof initTheremin === "function") initTheremin();
      } else {
        if (thereminState.gainNode && typeof audioCtx !== "undefined" && audioCtx) {
          thereminState.gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
        }
        if (thereminState.oscillator) {
          try {
            thereminState.oscillator.stop(audioCtx.currentTime + 0.1);
            thereminState.oscillator.disconnect();
          } catch {}
          thereminState.oscillator = null;
        }
        if (thereminState.vibratoOsc) {
          try {
            thereminState.vibratoOsc.stop(audioCtx.currentTime + 0.1);
            thereminState.vibratoOsc.disconnect();
          } catch {}
          thereminState.vibratoOsc = null;
        }
        if (typeof scheduleAudioContextIdleSuspend === "function") scheduleAudioContextIdleSuspend();
      }
      if (typeof drawThereminCanvas === "function") drawThereminCanvas(-100, -100);
      if (typeof refreshWorkspacePanelControls === "function") refreshWorkspacePanelControls();
    });

    registerListener("thereminWave", "change", (event) => {
      if (typeof thereminState === "undefined") return;
      thereminState.oscillatorType = event.target.value;
      if (thereminState.oscillator) {
        thereminState.oscillator.type = thereminState.oscillatorType;
      }
    });

    registerListener("thereminQuantize", "click", () => {
      if (typeof thereminState === "undefined") return;
      thereminState.quantize = !thereminState.quantize;
      const btn = document.getElementById("thereminQuantize");
      if (btn) {
        btn.textContent = thereminState.quantize ? "Cuantización activa" : "Cuantización inactiva";
        btn.classList.toggle("active", thereminState.quantize);
      }
      if (typeof drawThereminCanvas === "function") drawThereminCanvas(-100, -100);
    });

    registerListener("thereminInfiniteBtn", "click", () => {
      if (typeof thereminState === "undefined") return;
      thereminState.edgeInfinite = !thereminState.edgeInfinite;
      const canvas = document.getElementById("thereminCanvas");
      if (!thereminState.edgeInfinite && document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
      if (typeof refreshThereminInfiniteButton === "function") refreshThereminInfiniteButton();
    });

    registerListener("thereminScale", "change", (event) => {
      if (typeof thereminState === "undefined") return;
      thereminState.scale = event.target.value;
      if (typeof drawThereminCanvas === "function") drawThereminCanvas(-100, -100);
    });

    registerListener("thereminRange", "input", (event) => {
      if (typeof thereminState === "undefined") return;
      thereminState.rangeOctaves = Number(event.target.value);
      if (typeof drawThereminCanvas === "function") drawThereminCanvas(-100, -100);
    });

    registerListener("thereminBase", "input", (event) => {
      if (typeof thereminState !== "undefined") {
        thereminState.baseMidi = Number(event.target.value);
      }
    });

    registerListener("thereminGlide", "input", (event) => {
      if (typeof thereminState !== "undefined") {
        thereminState.glideTime = Number(event.target.value);
      }
    });

    registerListener("thereminVibratoRate", "input", (event) => {
      if (typeof thereminState === "undefined") return;
      thereminState.vibratoRate = Number(event.target.value);
      if (thereminState.vibratoOsc) {
        thereminState.vibratoOsc.frequency.value = thereminState.vibratoRate;
      }
    });

    registerListener("thereminVibratoDepth", "input", (event) => {
      if (typeof thereminState === "undefined") return;
      thereminState.vibratoDepthCents = Number(event.target.value);
      if (thereminState.vibratoGain) {
        thereminState.vibratoGain.gain.value = thereminState.vibratoDepthCents;
      }
    });

    registerListener("thereminOutput", "input", (event) => {
      if (typeof thereminState !== "undefined") {
        thereminState.outputLevel = Number(event.target.value);
      }
    });

    registerListener("thereminWebcam", "click", () => {
      if (typeof toggleThereminWebcam === "function") {
        toggleThereminWebcam().catch(() => {});
      } else if (typeof thereminState !== "undefined") {
        // Fallback inline implementation
        if (thereminState.webcamActive) {
          if (typeof stopThereminWebcam === "function") stopThereminWebcam();
        } else {
          if (typeof startThereminWebcam === "function") startThereminWebcam().catch(() => {});
        }
      }
    });

    registerListener("thereminWebcamRetryBtn", "click", () => {
      if (typeof thereminState !== "undefined" && thereminState.webcamActive) {
        if (typeof stopThereminWebcam === "function") stopThereminWebcam();
      }
      if (typeof startThereminWebcam === "function") startThereminWebcam().catch(() => {});
    });

    registerListener("thereminTrackMode", "change", (event) => {
      if (typeof webcamTrackingState !== "undefined") {
        webcamTrackingState.mode = event.target.value;
      }
    });

    registerListener("thereminSmoothing", "input", (event) => {
      if (typeof webcamTrackingState !== "undefined") {
        webcamTrackingState.smoothingFactor = Number(event.target.value);
      }
    });

    registerListener("thereminSensitivity", "input", (event) => {
      if (typeof webcamTrackingState !== "undefined") {
        webcamTrackingState.sensitivity = Number(event.target.value);
      }
    });

    registerListener("thereminPreviewFps", "change", (event) => {
      if (typeof webcamTrackingState === "undefined" || typeof thereminState === "undefined") return;
      const modeValue = String(event.target.value || "balanced");
      webcamTrackingState.previewDrawStride = modeValue === "full" ? 1 : (modeValue === "eco" ? 3 : 2);
      thereminState.lastDrawSignature = "";
      if (typeof refreshWebcamPerfModeLabel === "function") refreshWebcamPerfModeLabel();
    });

    registerListener("thereminCalibrate", "click", () => {
      if (typeof thereminState === "undefined" || typeof webcamTrackingState === "undefined") return;
      if (thereminState.webcamActive && thereminState.videoElement) {
        const trackingCanvas = document.createElement("canvas");
        trackingCanvas.width = 160;
        trackingCanvas.height = 120;
        const trackCtx = trackingCanvas.getContext("2d");
        trackCtx.drawImage(thereminState.videoElement, 0, 0, trackingCanvas.width, trackingCanvas.height);
        webcamTrackingState.backgroundFrame = trackCtx.getImageData(0, 0, trackingCanvas.width, trackingCanvas.height);
        (window.showToast ? window.showToast("Fondo calibrado. Ahora mueve tu mano para que sea detectada.", { severity: "info" }) : window.alert("Fondo calibrado. Ahora mueve tu mano para que sea detectada."));
      } else {
        (window.showToast ? window.showToast("Activa la webcam primero", { severity: "warning" }) : window.alert("Activa la webcam primero"));
      }
    });

    registerListener("thereminCameraFacing", "change", (event) => {
      if (typeof thereminState === "undefined") return;
      thereminState.webcamFacingMode = String(event.target.value || "user") === "environment" ? "environment" : "user";
      if (thereminState.webcamActive) {
        if (typeof stopWebcamTracking === "function") stopWebcamTracking();
        if (typeof startThereminWebcam === "function") startThereminWebcam().catch(() => {});
      }
    });
  }

  // ============================================================
  // SAWBLADE CONTROLS
  // ============================================================

  function setupSawbladeControls() {
    registerListener("sawbladeToggle", "click", async (event) => {
      if (typeof sawBladeState === "undefined") return;
      event.preventDefault();
      event.stopPropagation();
      sawBladeState.active = !sawBladeState.active;
      const btn = document.getElementById("sawbladeToggle");
      const section = document.querySelector(".sawblade");
      if (btn) {
        btn.textContent = sawBladeState.active ? "Sierra activa" : "Sierra inactiva";
        btn.classList.toggle("active", sawBladeState.active);
      }
      if (section) section.classList.toggle("active", sawBladeState.active);

      if (sawBladeState.active) {
        if (typeof stopSonifyDrone === "function") stopSonifyDrone(true);
        if (typeof sonifyPaused !== "undefined" && !sonifyPaused) {
          if (typeof setSonifyPaused === "function") setSonifyPaused(true);
          sawBladeState.autoPausedSonify = true;
        } else {
          sawBladeState.autoPausedSonify = false;
        }
        if (typeof audioCtx === "undefined" || !audioCtx) {
          if (typeof createAudioGraph === "function") createAudioGraph();
          if (typeof attachChannelControls === "function") attachChannelControls();
        }
        if (typeof audioCtx !== "undefined" && audioCtx?.state === "suspended") {
          try { await audioCtx.resume(); } catch (error) { window.RedDeFallos?.anotar(error, 'theremin-sawblade-controls.js · setupSawbladeControls'); }
        }
        if (typeof getBusPlaybackMultiplier === "function" && getBusPlaybackMultiplier("music") <= 0) {
          if (typeof state !== "undefined") {
            state.busMuted.music = false;
            if (state.busSolo.drums && !state.busSolo.music) state.busSolo.music = true;
            if (!Number.isFinite(state.busLevels.music) || state.busLevels.music < 0.2) state.busLevels.music = 0.9;
          }
          if (typeof updateBusRouting === "function") updateBusRouting();
        }
        if (typeof initSawBlade === "function") initSawBlade();
        if (typeof updateSawBladeFromPosition === "function") updateSawBladeFromPosition(0.5, 0.42, true);
        if (typeof audioCtx !== "undefined" && audioCtx && sawBladeState.exciterGain && sawBladeState.outputGain && sawBladeState.mode === "bow") {
          const now = audioCtx.currentTime;
          sawBladeState.exciterGain.gain.setValueAtTime(0.18, now);
          sawBladeState.outputGain.gain.setValueAtTime(Math.max(0.22, sawBladeState.outputLevel * 0.6), now);
        }
      } else {
        if (typeof stopSawBladeEngine === "function") stopSawBladeEngine();
        const canvas = document.getElementById("sawbladeCanvas");
        if (document.pointerLockElement === canvas) {
          document.exitPointerLock?.();
        }
        if (sawBladeState.autoPausedSonify) {
          if (typeof setSonifyPaused === "function") setSonifyPaused(false);
          sawBladeState.autoPausedSonify = false;
        }
        if (typeof scheduleAudioContextIdleSuspend === "function") scheduleAudioContextIdleSuspend();
      }
      if (typeof drawSawBladeCanvas === "function") drawSawBladeCanvas(-100, -100);
      if (typeof refreshWorkspacePanelControls === "function") refreshWorkspacePanelControls();
    });

    registerListener("sawbladeMode", "change", (event) => {
      if (typeof sawBladeState === "undefined") return;
      sawBladeState.mode = event.target.value === "mallet" ? "mallet" : "bow";
      if (typeof audioCtx !== "undefined" && audioCtx && sawBladeState.exciterGain && sawBladeState.mode === "mallet") {
        sawBladeState.exciterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.03);
      }
    });

    registerListener("sawbladeInfiniteBtn", "click", () => {
      if (typeof sawBladeState === "undefined") return;
      sawBladeState.edgeInfinite = !sawBladeState.edgeInfinite;
      const canvas = document.getElementById("sawbladeCanvas");
      if (!sawBladeState.edgeInfinite && document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
      if (typeof refreshSawBladeInfiniteButton === "function") refreshSawBladeInfiniteButton();
    });

    registerListener("sawbladeRange", "input", (event) => {
      if (typeof sawBladeState !== "undefined") {
        sawBladeState.rangeOctaves = Number(event.target.value);
      }
    });

    registerListener("sawbladeBase", "input", (event) => {
      if (typeof sawBladeState !== "undefined") {
        sawBladeState.baseMidi = Number(event.target.value);
      }
    });

    registerListener("sawbladeBrightness", "input", (event) => {
      if (typeof sawBladeState === "undefined") return;
      sawBladeState.brightness = Number(event.target.value);
      if (typeof updateSawBladeNodesFromState === "function") updateSawBladeNodesFromState(undefined, true);
    });

    registerListener("sawbladeMetal", "input", (event) => {
      if (typeof sawBladeState === "undefined") return;
      sawBladeState.metal = Number(event.target.value);
      if (typeof updateSawBladeNodesFromState === "function") updateSawBladeNodesFromState(undefined, true);
    });

    registerListener("sawbladeVibratoRate", "input", (event) => {
      if (typeof sawBladeState === "undefined") return;
      sawBladeState.vibratoRate = Number(event.target.value);
      if (typeof updateSawBladeNodesFromState === "function") updateSawBladeNodesFromState(undefined, true);
    });

    registerListener("sawbladeVibratoDepth", "input", (event) => {
      if (typeof sawBladeState === "undefined") return;
      sawBladeState.vibratoDepthCents = Number(event.target.value);
      if (typeof updateSawBladeNodesFromState === "function") updateSawBladeNodesFromState(undefined, true);
    });

    registerListener("sawbladeOutput", "input", (event) => {
      if (typeof sawBladeState !== "undefined") {
        sawBladeState.outputLevel = Number(event.target.value);
      }
    });

    registerListener("sawbladeMalletSensitivity", "input", (event) => {
      if (typeof sawBladeState === "undefined") return;
      sawBladeState.malletSensitivity = Number(event.target.value);
      sawBladeState.malletPreset = "custom";
      if (typeof refreshSawBladeMalletPresetSelect === "function") refreshSawBladeMalletPresetSelect();
    });

    registerListener("sawbladeRoll", "change", (event) => {
      if (typeof sawBladeState === "undefined") return;
      sawBladeState.malletRollHits = Math.max(1, Math.min(4, Number(event.target.value) || 1));
      sawBladeState.malletPreset = "custom";
      if (typeof refreshSawBladeMalletPresetSelect === "function") refreshSawBladeMalletPresetSelect();
    });

    registerListener("sawbladeHardness", "input", (event) => {
      if (typeof sawBladeState === "undefined") return;
      sawBladeState.malletHardness = Number(event.target.value);
      sawBladeState.malletPreset = "custom";
      if (typeof refreshSawBladeMalletPresetSelect === "function") refreshSawBladeMalletPresetSelect();
    });

    registerListener("sawbladeMalletPreset", "change", (event) => {
      if (typeof setSawBladeMalletPreset === "function") {
        setSawBladeMalletPreset(String(event.target.value || "custom"));
      }
    });
  }

  // ============================================================
  // API PÚBLICA
  // ============================================================

  function init() {
    if (isInitialized) {
      console.warn("[ThereminSawbladeControls] Ya inicializado, usa refresh()");
      return;
    }

    setupThereminControls();
    setupSawbladeControls();

    isInitialized = true;
    console.log(`[ThereminSawbladeControls] Inicializado: ${listenerRegistry.size} listeners`);
  }

  function destroy() {
    removeAllListeners();
    isInitialized = false;
    console.log("[ThereminSawbladeControls] Destruido");
  }

  function refresh() {
    destroy();
    init();
  }

  function getStats() {
    return {
      initialized: isInitialized,
      listenerCount: listenerRegistry.size,
      listeners: Array.from(listenerRegistry.keys()),
    };
  }

  window.ThereminSawbladeControls = {
    init,
    destroy,
    refresh,
    getStats,
    get isActive() { return isInitialized; },
  };
})();
