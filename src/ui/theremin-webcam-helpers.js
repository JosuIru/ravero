// Helpers del subsistema theremin/webcam (sonificación por cámara).
// Migrados del monolito app.js (lote 10). getHueProfile lo consume
// src/autocomposer/derive-sonify-patch.js; las etiquetas de modo,
// src/ui/theremin-controls-attach.js. Las webcam leen webcamTrackingState (global app.js).
(function () {
  "use strict";

  // Mapea un tono HSL (0-360) a un perfil de síntesis (preset/octava/acorde/arp/FX).
  // Es la paleta que traduce color de cámara a sonido en la sonificación.
  function getHueProfile(hue) {
    if (hue < 35) return { name: "rojo", preset: "infernalbass", octave: 2, chord: "off", arp: "off", tone: 0.66, ring: 0.14, crush: 0.1, spread: -4, reverb: -0.08 };
    if (hue < 75) return { name: "ambar", preset: "guitar", octave: 3, chord: "minor", arp: "off", tone: 0.6, ring: 0.08, crush: 0.12, spread: -2, reverb: -0.04 };
    if (hue < 145) return { name: "verde", preset: "organ", octave: 4, chord: "sus2", arp: "1/8", tone: 0.52, ring: 0.16, crush: 0.06, spread: 3, reverb: 0.05 };
    if (hue < 215) return { name: "cian", preset: "flute", octave: 5, chord: "sus4", arp: "1/16", tone: 0.45, ring: 0.22, crush: 0.02, spread: 8, reverb: 0.12 };
    if (hue < 285) return { name: "azul", preset: "darkpad", octave: 4, chord: "minor", arp: "off", tone: 0.38, ring: 0.3, crush: 0.04, spread: 12, reverb: 0.2 };
    return { name: "magenta", preset: "supersaw", octave: 4, chord: "min7", arp: "1/16", tone: 0.56, ring: 0.26, crush: 0.08, spread: 10, reverb: 0.14 };
  }

  // Etiqueta del modo de previsualización según cada cuántos frames se redibuja.
  function getWebcamPreviewModeLabel() {
    if (webcamTrackingState.previewDrawStride <= 1) return "completa";
    if (webcamTrackingState.previewDrawStride >= 3) return "eco";
    return "equilibrada";
  }

  // Etiqueta del modo de CPU según el paso de escaneo y el procesado por frames.
  function getWebcamCpuModeLabel() {
    const scanStep = Math.max(1, Math.min(4, Math.round(webcamTrackingState.scanStep || 2)));
    const processEveryNFrames = Math.max(1, Math.min(3, Math.round(webcamTrackingState.processEveryNFrames || 2)));
    if (scanStep <= 1 && processEveryNFrames <= 1) return "alta";
    if (scanStep >= 3 || processEveryNFrames >= 3) return "eco";
    return "equilibrada";
  }

  // Cuantiza una nota MIDI a la escala del theremin seleccionada (lote 70).
  function quantizeToScaleTheremin(midiNote, scaleName) {
    const scale = THEREMIN_SCALES[scaleName] || THEREMIN_SCALES.chromatic;
    const octave = Math.floor(midiNote / 12);
    const noteInOctave = ((midiNote % 12) + 12) % 12;
    let closestNote = scale.reduce((prev, curr) =>
      Math.abs(curr - noteInOctave) < Math.abs(prev - noteInOctave) ? curr : prev
    );
    return octave * 12 + closestNote;
  }

  // Estado del acceso a la cámara en la barra de estado del theremin (lote 70).
  function updateThereminWebcamStatus(message, isError = false) {
    const el = document.getElementById("thereminWebcamStatus");
    if (!el) return;
    el.textContent = `Cámara: ${message}`;
    el.style.color = isError ? "#ff8ea6" : "";
  }

  // Botón de borde infinito del theremin (lote 70).
  function refreshThereminInfiniteButton() {
    const btn = document.getElementById("thereminInfiniteBtn");
    if (!btn) return;
    btn.textContent = thereminState.edgeInfinite ? "Borde infinito activo" : "Borde infinito inactivo";
    btn.classList.toggle("active", thereminState.edgeInfinite);
  }

  // Etiqueta del modo de rendimiento de la webcam (lote 70).
  function refreshWebcamPerfModeLabel() {
    const label = document.getElementById("thereminPerfMode");
    if (!label) return;
    const scanStep = Math.max(1, Math.min(4, Math.round(webcamTrackingState.scanStep || 2)));
    const processEveryNFrames = Math.max(1, Math.min(3, Math.round(webcamTrackingState.processEveryNFrames || 2)));
    const text = `CPU: ${getWebcamCpuModeLabel()} · escaneo ${scanStep} · proceso ${processEveryNFrames} · vista ${getWebcamPreviewModeLabel()}`;
    if (text === webcamTrackingState.perfLabelCache) return;
    webcamTrackingState.perfLabelCache = text;
    label.textContent = text;
  }

  window.getHueProfile = getHueProfile;
  window.getWebcamPreviewModeLabel = getWebcamPreviewModeLabel;
  // Consulta y observa el permiso de cámara, reflejándolo en thereminState. [lote 129]
  async function refreshThereminWebcamPermissionState() {
    if (!navigator.permissions?.query) {
      thereminState.webcamPermissionState = "unknown";
      return thereminState.webcamPermissionState;
    }
    try {
      const status = await navigator.permissions.query({ name: "camera" });
      thereminState.webcamPermissionState = String(status?.state || "unknown");
      status.onchange = () => {
        thereminState.webcamPermissionState = String(status?.state || "unknown");
        if (!thereminState.webcamActive) updateThereminWebcamStatus(`permiso ${thereminState.webcamPermissionState}`);
      };
    } catch {
      thereminState.webcamPermissionState = "unknown";
    }
    return thereminState.webcamPermissionState;
  }

  window.getWebcamCpuModeLabel = getWebcamCpuModeLabel;
  // Solicita el stream de webcam para el theremin, con fallback de facingMode y de
  // restricciones. Migrada del monolito app.js. Deps window-accesibles (hasGetUserMediaSupport,
  // getUserMediaCompat) y thereminState (global top-level de app.js).
  async function requestThereminWebcamStream() {
    if (!hasGetUserMediaSupport()) {
      throw new Error("get_user_media_unavailable");
    }
    const preferredFacingMode = thereminState.webcamFacingMode === "environment" ? "environment" : "user";
    const fallbackFacingMode = preferredFacingMode === "user" ? "environment" : "user";
    const attempts = [
      {
        video: {
          facingMode: { ideal: preferredFacingMode },
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 24, max: 30 },
        },
        audio: false,
      },
      {
        video: { facingMode: preferredFacingMode },
        audio: false,
      },
      {
        video: { facingMode: fallbackFacingMode },
        audio: false,
      },
      { video: true, audio: false },
    ];
    let lastError = null;
    for (let i = 0; i < attempts.length; i += 1) {
      try {
        return await getUserMediaCompat(attempts[i]);
      } catch (err) {
        lastError = err;
        const name = String(err?.name || "");
        if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") break;
      }
    }
    throw lastError || new Error("webcam_unavailable");
  }

  window.quantizeToScaleTheremin = quantizeToScaleTheremin;
  window.updateThereminWebcamStatus = updateThereminWebcamStatus;
  window.refreshThereminInfiniteButton = refreshThereminInfiniteButton;
  window.refreshWebcamPerfModeLabel = refreshWebcamPerfModeLabel;
  window.refreshThereminWebcamPermissionState = refreshThereminWebcamPermissionState;
  window.requestThereminWebcamStream = requestThereminWebcamStream;
})();
