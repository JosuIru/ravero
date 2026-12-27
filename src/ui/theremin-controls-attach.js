/**
 * AUTO-MIGRATED: attachThereminControls (Fase 3)
 */
(function() {
  'use strict';

  function attachThereminControls() {
    const canvas = document.getElementById("thereminCanvas");
    const section = document.querySelector(".theremin");
    if (!canvas || !section) return;
    canvas.style.touchAction = "none";
    let isInteracting = false;
    let lastClientX = null;
    let lastClientY = null;
    let virtualX = Number.isFinite(thereminState.lastNormX) ? thereminState.lastNormX : 0.5;
    let virtualY = Number.isFinite(thereminState.lastNormY) ? thereminState.lastNormY : 0.5;
    const canPointerLock = typeof canvas.requestPointerLock === "function";
  
    const cameraFacingSelect = document.getElementById("thereminCameraFacing");
    if (cameraFacingSelect) {
      cameraFacingSelect.value = thereminState.webcamFacingMode;
      cameraFacingSelect.addEventListener("change", (event) => {
        thereminState.webcamFacingMode = String(event.target.value || "user") === "environment" ? "environment" : "user";
        if (thereminState.webcamActive) {
          stopWebcamTracking();
          startThereminWebcam().catch(() => {});
        }
      });
    }
  
    let cachedThereminRect = null; // Cache de boundingRect para mejor rendimiento
  
    const resizeThereminSurface = () => {
      resizeCanvasToDisplaySize(canvas, THEREMIN_CANVAS_MAX_DPR);
      thereminState.lastDrawSignature = "";
      cachedThereminRect = null; // Invalidar cache en resize
      drawThereminCanvas(-100, -100);
    };
  
    function readClientPoint(event) {
      if (event.touches && event.touches[0]) return { x: event.touches[0].clientX, y: event.touches[0].clientY };
      if (event.changedTouches && event.changedTouches[0]) return { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY };
      if (Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) return { x: event.clientX, y: event.clientY };
      return null;
    }
  
    function applyThereminPointer(clientX, clientY, useDelta) {
      if (!thereminState.active) return;
      // Usar cache de boundingRect para evitar reflows en cada evento
      if (!cachedThereminRect) cachedThereminRect = canvas.getBoundingClientRect();
      const rect = cachedThereminRect;
      if (useDelta && thereminState.edgeInfinite && Number.isFinite(lastClientX) && Number.isFinite(lastClientY)) {
        virtualX += (clientX - lastClientX) / Math.max(1, rect.width);
        virtualY += (clientY - lastClientY) / Math.max(1, rect.height);
      } else {
        virtualX = (clientX - rect.left) / Math.max(1, rect.width);
        virtualY = (clientY - rect.top) / Math.max(1, rect.height);
      }
      lastClientX = clientX;
      lastClientY = clientY;
  
      const normX = thereminState.edgeInfinite ? virtualX : clamp(virtualX, 0, 1);
      const normY = thereminState.edgeInfinite ? virtualY : clamp(virtualY, 0, 1);
      thereminState.lastNormX = normX;
      thereminState.lastNormY = normY;
      updateThereminFromPosition(normX, normY);
  
      const drawX = clamp(normX, 0, 1) * canvas.width;
      const drawY = clamp(normY, 0, 1) * canvas.height;
      drawThereminCanvas(drawX, drawY);
    }
  
    function beginInteraction(event) {
      if (!thereminState.active) return;
      const point = readClientPoint(event);
      if (!point) return;
      isInteracting = true;
      lastClientX = null;
      lastClientY = null;
      applyThereminPointer(point.x, point.y, false);
      if (canPointerLock && thereminState.edgeInfinite && !event.touches && document.pointerLockElement !== canvas) {
        try {
          canvas.requestPointerLock();
        } catch (error) {
          window.RedDeFallos?.anotar(error, 'theremin-controls-attach.js · beginInteraction');
          // Ignore unsupported/blocked pointer lock attempts.
        }
      }
    }
  
    function moveInteraction(event, preferDelta = false) {
      if (!thereminState.active) return;
      const point = readClientPoint(event);
      if (!point) return;
      const useDelta = preferDelta && thereminState.edgeInfinite && isInteracting;
      applyThereminPointer(point.x, point.y, useDelta);
    }
  
    function endInteraction() {
      isInteracting = false;
      lastClientX = null;
      lastClientY = null;
      if (document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
      if (thereminState.active && thereminState.edgeInfinite) {
        const xPx = clamp(thereminState.lastNormX, 0, 1) * canvas.width;
        const yPx = clamp(thereminState.lastNormY, 0, 1) * canvas.height;
        drawThereminCanvas(xPx, yPx);
        return;
      }
      if (thereminState.gainNode && audioCtx) {
        thereminState.gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
      }
      drawThereminCanvas(-100, -100);
    }
  
    // Crear versiones throttled de los handlers de movimiento para mejor rendimiento
    const throttledCanvasMove = rafThrottle((event) => {
      if (document.pointerLockElement === canvas) return;
      if (isInteracting) moveInteraction(event, true);
      else moveInteraction(event, false);
    });
  
    const throttledDocMove = rafThrottle((event) => {
      if (!isInteracting || !thereminState.edgeInfinite) return;
      if (document.pointerLockElement === canvas) {
        if (!Number.isFinite(lastClientX) || !Number.isFinite(lastClientY)) {
          lastClientX = event.clientX;
          lastClientY = event.clientY;
        }
        const nextX = lastClientX + (Number.isFinite(event.movementX) ? event.movementX : 0);
        const nextY = lastClientY + (Number.isFinite(event.movementY) ? event.movementY : 0);
        applyThereminPointer(nextX, nextY, true);
        return;
      }
      moveInteraction(event, true);
    });
  
    canvas.addEventListener("mousedown", (event) => {
      beginInteraction(event);
    });
    canvas.addEventListener("mousemove", throttledCanvasMove);
    canvas.addEventListener("touchstart", (e) => {
      beginInteraction(e);
    }, { passive: true });
    canvas.addEventListener("touchmove", (e) => {
      moveInteraction(e, true);
    }, { passive: true });
    canvas.addEventListener("touchend", endInteraction, { passive: true });
    document.addEventListener("mouseup", endInteraction);
    document.addEventListener("touchend", endInteraction, { passive: true });
    document.addEventListener("mousemove", throttledDocMove);
    document.addEventListener("touchmove", (event) => {
      if (!isInteracting || !thereminState.edgeInfinite) return;
      moveInteraction(event, true);
    }, { passive: true });
    canvas.addEventListener("mouseleave", () => {
      if (isInteracting && thereminState.edgeInfinite) return;
      if (!isInteracting) {
        if (thereminState.gainNode && audioCtx) thereminState.gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
        drawThereminCanvas(-100, -100);
      }
    });
  
    document.getElementById("thereminToggle").addEventListener("click", () => {
      thereminState.active = !thereminState.active;
      const btn = document.getElementById("thereminToggle");
      btn.textContent = thereminState.active ? "Theremin activo" : "Theremin inactivo";
      btn.classList.toggle("active", thereminState.active);
      section.classList.toggle("active", thereminState.active);
  
      if (thereminState.active) {
        initTheremin();
      } else {
        // Cleanup completo: reducir gain y detener oscillators
        if (thereminState.gainNode && audioCtx) {
          thereminState.gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
        }
        // Detener oscillators para liberar recursos
        if (thereminState.oscillator) {
          try {
            thereminState.oscillator.stop(audioCtx.currentTime + 0.1);
            thereminState.oscillator.disconnect();
          } catch (e) { /* ya detenido */ }
          thereminState.oscillator = null;
        }
        if (thereminState.vibratoOsc) {
          try {
            thereminState.vibratoOsc.stop(audioCtx.currentTime + 0.1);
            thereminState.vibratoOsc.disconnect();
          } catch (e) { /* ya detenido */ }
          thereminState.vibratoOsc = null;
        }
        scheduleAudioContextIdleSuspend();
      }
      drawThereminCanvas(-100, -100);
      refreshWorkspacePanelControls();
    });
  
    document.getElementById("thereminWave").addEventListener("change", (e) => {
      thereminState.oscillatorType = e.target.value;
      if (thereminState.oscillator) {
        thereminState.oscillator.type = thereminState.oscillatorType;
      }
    });
  
    document.getElementById("thereminQuantize").addEventListener("click", () => {
      thereminState.quantize = !thereminState.quantize;
      const btn = document.getElementById("thereminQuantize");
      btn.textContent = thereminState.quantize ? "Cuantización activa" : "Cuantización inactiva";
      btn.classList.toggle("active", thereminState.quantize);
      drawThereminCanvas(-100, -100);
    });
    document.getElementById("thereminInfiniteBtn").addEventListener("click", () => {
      thereminState.edgeInfinite = !thereminState.edgeInfinite;
      if (!thereminState.edgeInfinite && document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
      refreshThereminInfiniteButton();
    });
  
    document.getElementById("thereminScale").addEventListener("change", (e) => {
      thereminState.scale = e.target.value;
      drawThereminCanvas(-100, -100);
    });
  
    document.getElementById("thereminRange").addEventListener("input", (e) => {
      thereminState.rangeOctaves = Number(e.target.value);
      drawThereminCanvas(-100, -100);
    });
  
    document.getElementById("thereminBase").addEventListener("input", (e) => {
      thereminState.baseMidi = Number(e.target.value);
    });
  
    document.getElementById("thereminGlide").addEventListener("input", (e) => {
      thereminState.glideTime = Number(e.target.value);
    });
  
    document.getElementById("thereminVibratoRate").addEventListener("input", (e) => {
      thereminState.vibratoRate = Number(e.target.value);
      if (thereminState.vibratoOsc) thereminState.vibratoOsc.frequency.value = thereminState.vibratoRate;
    });
  
    document.getElementById("thereminVibratoDepth").addEventListener("input", (e) => {
      thereminState.vibratoDepthCents = Number(e.target.value);
      if (thereminState.vibratoGain) thereminState.vibratoGain.gain.value = thereminState.vibratoDepthCents;
    });
  
    document.getElementById("thereminOutput").addEventListener("input", (e) => {
      thereminState.outputLevel = Number(e.target.value);
    });
  
    const startThereminWebcam = async () => {
      const btn = document.getElementById("thereminWebcam");
      if (!window.isSecureContext && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
        const msg = "bloqueada: usa HTTPS o localhost";
        updateThereminWebcamStatus(msg, true);
        if (typeof showToast === "function") {
          showToast("Cámara bloqueada: usa HTTPS o localhost.", { severity: "error" });
        }
        return;
      }
      try {
        updateThereminWebcamStatus("iniciando...");
        await refreshThereminWebcamPermissionState();
        const stream = await requestThereminWebcamStream();
        const video = document.createElement("video");
        video.autoplay = true;
        video.muted = true;
        video.playsInline = true;
        video.setAttribute("playsinline", "true");
        video.setAttribute("muted", "true");
        video.srcObject = stream;
        thereminState.videoElement = video;
        await video.play().catch(() => {});
        await waitForVideoMetadata(video);
        thereminState.webcamActive = true;
        btn.textContent = tUi("webcamOn");
        btn.classList.add("active");
        startWebcamTracking();
        refreshWebcamPerfModeLabel();
        updateThereminWebcamStatus(`activa (${thereminState.webcamFacingMode === "environment" ? "trasera" : "frontal"})`);
      } catch (err) {
        console.error("Error accediendo a webcam:", err);
        const errorMsg = getWebcamAccessErrorMessage(err);
        updateThereminWebcamStatus(errorMsg, true);
        if (typeof showToast === "function") {
          showToast(errorMsg, { severity: "error" });
        }
      }
    };
    const stopThereminWebcam = () => {
      const btn = document.getElementById("thereminWebcam");
      stopWebcamTracking();
      btn.textContent = tUi("webcamOff");
      btn.classList.remove("active");
      refreshWebcamPerfModeLabel();
      updateThereminWebcamStatus("inactiva");
    };
    const toggleThereminWebcam = async () => {
      if (thereminState.webcamActive) {
        stopThereminWebcam();
        return;
      }
      await startThereminWebcam();
    };
  
    document.getElementById("thereminWebcam").addEventListener("click", () => {
      toggleThereminWebcam().catch(() => {});
    });
    document.getElementById("thereminWebcamRetryBtn")?.addEventListener("click", () => {
      if (thereminState.webcamActive) stopThereminWebcam();
      startThereminWebcam().catch(() => {});
    });
    // EXPUESTAS AL ÁMBITO GLOBAL (2026-08-17). Viven como `const` dentro del cuerpo de
    // esta función, así que eran invisibles desde fuera — y theremin-sawblade-controls.js
    // las llama tras un `typeof X === 'function'` que siempre daba false, sin error en
    // consola. El caso que se notaba: al cambiar de cámara con la webcam ACTIVA, ese
    // fichero para el tracking (stopWebcamTracking, que sí es global) y luego intenta
    // rearrancar con startThereminWebcam — que no existía: la webcam se apagaba y NO volvía.
    window.startThereminWebcam = startThereminWebcam;
    window.stopThereminWebcam = stopThereminWebcam;
    window.toggleThereminWebcam = toggleThereminWebcam;

    refreshThereminWebcamPermissionState().then((stateLabel) => {
      if (!thereminState.webcamActive) updateThereminWebcamStatus(`permiso ${stateLabel}`);
    });
  
    document.getElementById("thereminTrackMode").addEventListener("change", (e) => {
      webcamTrackingState.mode = e.target.value;
    });
  
    document.getElementById("thereminSmoothing").addEventListener("input", (e) => {
      webcamTrackingState.smoothingFactor = Number(e.target.value);
    });
  
    document.getElementById("thereminSensitivity").addEventListener("input", (e) => {
      webcamTrackingState.sensitivity = Number(e.target.value);
    });
    const previewFpsSelect = document.getElementById("thereminPreviewFps");
    if (previewFpsSelect) {
      const currentMode = getWebcamPreviewModeLabel();
      previewFpsSelect.value = currentMode;
      previewFpsSelect.addEventListener("change", (e) => {
        const mode = String(e.target.value || "balanced");
        webcamTrackingState.previewDrawStride = mode === "full" ? 1 : (mode === "eco" ? 3 : 2);
        thereminState.lastDrawSignature = "";
        refreshWebcamPerfModeLabel();
      });
    }
    refreshWebcamPerfModeLabel();
  
    document.getElementById("thereminCalibrate").addEventListener("click", () => {
      if (thereminState.webcamActive && thereminState.videoElement) {
        const trackingCanvas = document.createElement("canvas");
        trackingCanvas.width = 160;
        trackingCanvas.height = 120;
        const trackCtx = trackingCanvas.getContext("2d");
        trackCtx.drawImage(thereminState.videoElement, 0, 0, trackingCanvas.width, trackingCanvas.height);
        webcamTrackingState.backgroundFrame = trackCtx.getImageData(0, 0, trackingCanvas.width, trackingCanvas.height);
        if (typeof showToast === "function") {
          showToast("Fondo calibrado. Mueve la mano para detectarla.", { severity: "success" });
        }
      } else if (typeof showToast === "function") {
        showToast("Activa la webcam primero", { severity: "warning" });
      }
    });
  
    const onThereminResize = createRafDebouncedHandler(resizeThereminSurface, 130);
    window.addEventListener("resize", onThereminResize, { passive: true });
    document.addEventListener("fullscreenchange", resizeThereminSurface);
    refreshThereminInfiniteButton();
    resizeThereminSurface();
    drawThereminCanvas(-100, -100);
  }

  window.attachThereminControls = attachThereminControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] attachThereminControls cargado');
})();
