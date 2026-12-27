/**
 * AUTO-MIGRATED: attachSawBladeControls (Fase 3)
 */
(function() {
  'use strict';

  function attachSawBladeControls() {
    const canvas = document.getElementById("sawbladeCanvas");
    const section = document.querySelector(".sawblade");
    if (!canvas || !section) return;
    canvas.style.touchAction = "none";
    sawBladeState.pitchEl = document.getElementById("sawbladePitch");
    sawBladeState.pressureEl = document.getElementById("sawbladePressure");
    let interactionRafId = 0;
    let interactionPending = null;
    let interactionTrigger = false;
    let lastClientX = null;
    let lastClientY = null;
    const canPointerLock = typeof canvas.requestPointerLock === "function";
    let cachedCanvasRect = null; // Cache de boundingRect para mejor rendimiento
  
    const resizeSawSurface = () => {
      resizeCanvasToDisplaySize(canvas, SAWBLADE_CANVAS_MAX_DPR);
      sawBladeState.lastDrawSignature = "";
      cachedCanvasRect = null; // Invalidar cache en resize
      drawSawBladeCanvas(-100, -100);
    };
  
    function canvasCoords(event, allowOverflow = false) {
      // Usar cache de boundingRect para evitar reflows en cada evento
      if (!cachedCanvasRect) cachedCanvasRect = canvas.getBoundingClientRect();
      const rect = cachedCanvasRect;
      const point = event.touches ? event.touches[0] : event;
      const rawX = (point.clientX - rect.left) / Math.max(1, rect.width);
      const rawY = (point.clientY - rect.top) / Math.max(1, rect.height);
      const xNorm = allowOverflow ? rawX : clamp(rawX, 0, 1);
      const yNorm = allowOverflow ? rawY : clamp(rawY, 0, 1);
      const xPx = clamp(xNorm, 0, 1) * canvas.width;
      const yPx = clamp(yNorm, 0, 1) * canvas.height;
      return { xNorm, yNorm, xPx, yPx };
    }
  
    function flushSawInteraction() {
      interactionRafId = 0;
      if (!interactionPending) return;
      const { xNorm, yNorm, xPx, yPx } = interactionPending;
      const trigger = interactionTrigger;
      interactionPending = null;
      interactionTrigger = false;
      if (!sawBladeState.active) return;
      updateSawBladeFromPosition(xNorm, yNorm, trigger);
      drawSawBladeCanvas(xPx, yPx);
    }
  
    function scheduleSawInteraction(event, trigger = false, allowOverflow = false) {
      if (!sawBladeState.active) return;
      interactionPending = canvasCoords(event, allowOverflow);
      interactionTrigger = interactionTrigger || trigger;
      if (interactionRafId) return;
      interactionRafId = requestAnimationFrame(flushSawInteraction);
    }
  
    canvas.addEventListener("mousemove", (event) => {
      if (document.pointerLockElement === canvas) return;
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      const trigger = sawBladeState.mode === "mallet" && sawBladeState.pointerDown;
      scheduleSawInteraction(event, trigger, sawBladeState.edgeInfinite && sawBladeState.pointerDown);
    });
    canvas.addEventListener("mousedown", (event) => {
      sawBladeState.pointerDown = true;
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      scheduleSawInteraction(event, true, sawBladeState.edgeInfinite);
      if (canPointerLock && sawBladeState.edgeInfinite && document.pointerLockElement !== canvas) {
        try {
          canvas.requestPointerLock();
        } catch (error) {
          window.RedDeFallos?.anotar(error, 'sawblade-controls-attach.js · attachSawBladeControls');
          // Ignore unsupported/blocked pointer lock attempts.
        }
      }
    });
    canvas.addEventListener("mouseup", () => {
      sawBladeState.pointerDown = false;
      if (document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
    });
    canvas.addEventListener("touchstart", (event) => {
      sawBladeState.pointerDown = true;
      lastClientX = null;
      lastClientY = null;
      scheduleSawInteraction(event, true, sawBladeState.edgeInfinite);
    }, { passive: true });
    canvas.addEventListener("touchmove", (event) => {
      const trigger = sawBladeState.mode === "mallet" && sawBladeState.pointerDown;
      scheduleSawInteraction(event, trigger, sawBladeState.edgeInfinite && sawBladeState.pointerDown);
    }, { passive: true });
    canvas.addEventListener("touchend", () => {
      sawBladeState.pointerDown = false;
      lastClientX = null;
      lastClientY = null;
      if (sawBladeState.active && sawBladeState.edgeInfinite) {
        drawSawBladeCanvas(sawBladeState.lastNormX * canvas.width, sawBladeState.lastNormY * canvas.height);
        return;
      }
      if (sawBladeState.mode === "bow" && audioCtx && sawBladeState.outputGain && sawBladeState.exciterGain) {
        sawBladeState.outputGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.03);
        sawBladeState.exciterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.03);
      }
      drawSawBladeCanvas(-100, -100);
    }, { passive: true });
    canvas.addEventListener("mouseleave", () => {
      sawBladeState.pointerDown = false;
      lastClientX = null;
      lastClientY = null;
      if (interactionRafId) {
        cancelAnimationFrame(interactionRafId);
        interactionRafId = 0;
      }
      interactionPending = null;
      interactionTrigger = false;
      if (sawBladeState.active && sawBladeState.edgeInfinite) {
        drawSawBladeCanvas(sawBladeState.lastNormX * canvas.width, sawBladeState.lastNormY * canvas.height);
        return;
      }
      if (!audioCtx || !sawBladeState.outputGain || !sawBladeState.exciterGain) {
        drawSawBladeCanvas(-100, -100);
        return;
      }
      if (sawBladeState.mode === "bow") {
        sawBladeState.outputGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.03);
        sawBladeState.exciterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.03);
      }
      drawSawBladeCanvas(-100, -100);
    });
    document.addEventListener("mousemove", (event) => {
      if (!sawBladeState.pointerDown || !sawBladeState.active || !sawBladeState.edgeInfinite) return;
      if (document.pointerLockElement === canvas) {
        if (!Number.isFinite(lastClientX) || !Number.isFinite(lastClientY)) {
          lastClientX = event.clientX;
          lastClientY = event.clientY;
        }
        lastClientX += Number.isFinite(event.movementX) ? event.movementX : 0;
        lastClientY += Number.isFinite(event.movementY) ? event.movementY : 0;
        const triggerLocked = sawBladeState.mode === "mallet" && sawBladeState.pointerDown;
        scheduleSawInteraction({ clientX: lastClientX, clientY: lastClientY }, triggerLocked, true);
        return;
      }
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      const trigger = sawBladeState.mode === "mallet" && sawBladeState.pointerDown;
      scheduleSawInteraction(event, trigger, true);
    });
    document.addEventListener("touchmove", (event) => {
      if (!sawBladeState.pointerDown || !sawBladeState.active || !sawBladeState.edgeInfinite) return;
      const trigger = sawBladeState.mode === "mallet" && sawBladeState.pointerDown;
      scheduleSawInteraction(event, trigger, true);
    }, { passive: true });
    document.addEventListener("mouseup", () => {
      sawBladeState.pointerDown = false;
      if (document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
    });
    document.addEventListener("touchend", () => {
      sawBladeState.pointerDown = false;
      lastClientX = null;
      lastClientY = null;
    }, { passive: true });
  
    document.getElementById("sawbladeToggle").addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      sawBladeState.active = !sawBladeState.active;
      const btn = document.getElementById("sawbladeToggle");
      btn.textContent = sawBladeState.active ? "Sierra activa" : "Sierra inactiva";
      btn.classList.toggle("active", sawBladeState.active);
      section.classList.toggle("active", sawBladeState.active);
      if (sawBladeState.active) {
        stopSonifyDrone(true);
        if (!sonifyPaused) {
          setSonifyPaused(true);
          sawBladeState.autoPausedSonify = true;
        } else {
          sawBladeState.autoPausedSonify = false;
        }
        if (!audioCtx) {
          createAudioGraph();
          attachChannelControls();
        }
        if (audioCtx?.state === "suspended") {
          try {
            await audioCtx.resume();
          } catch (error) {
            window.RedDeFallos?.anotar(error, 'sawblade-controls-attach.js · attachSawBladeControls');
            // noop
          }
        }
        if (getBusPlaybackMultiplier("music") <= 0) {
          state.busMuted.music = false;
          if (state.busSolo.drums && !state.busSolo.music) state.busSolo.music = true;
          if (!Number.isFinite(state.busLevels.music) || state.busLevels.music < 0.2) state.busLevels.music = 0.9;
          updateBusRouting();
        }
        initSawBlade();
        updateSawBladeFromPosition(0.5, 0.42, true);
        if (audioCtx && sawBladeState.exciterGain && sawBladeState.outputGain && sawBladeState.mode === "bow") {
          const now = audioCtx.currentTime;
          sawBladeState.exciterGain.gain.setValueAtTime(0.18, now);
          sawBladeState.outputGain.gain.setValueAtTime(Math.max(0.22, sawBladeState.outputLevel * 0.6), now);
        }
      } else {
        stopSawBladeEngine();
        if (document.pointerLockElement === canvas) {
          document.exitPointerLock?.();
        }
        if (sawBladeState.autoPausedSonify) {
          setSonifyPaused(false);
          sawBladeState.autoPausedSonify = false;
        }
        scheduleAudioContextIdleSuspend();
      }
      drawSawBladeCanvas(-100, -100);
      refreshWorkspacePanelControls();
    });
  
    document.getElementById("sawbladeMode").addEventListener("change", (event) => {
      sawBladeState.mode = event.target.value === "mallet" ? "mallet" : "bow";
      if (audioCtx && sawBladeState.exciterGain && sawBladeState.mode === "mallet") {
        sawBladeState.exciterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.03);
      }
    });
    document.getElementById("sawbladeInfiniteBtn").addEventListener("click", () => {
      sawBladeState.edgeInfinite = !sawBladeState.edgeInfinite;
      if (!sawBladeState.edgeInfinite && document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
      refreshSawBladeInfiniteButton();
    });
    document.getElementById("sawbladeRange").addEventListener("input", (event) => {
      sawBladeState.rangeOctaves = Number(event.target.value);
    });
    document.getElementById("sawbladeBase").addEventListener("input", (event) => {
      sawBladeState.baseMidi = Number(event.target.value);
    });
    document.getElementById("sawbladeBrightness").addEventListener("input", (event) => {
      sawBladeState.brightness = Number(event.target.value);
      updateSawBladeNodesFromState(undefined, true);
    });
    document.getElementById("sawbladeMetal").addEventListener("input", (event) => {
      sawBladeState.metal = Number(event.target.value);
      updateSawBladeNodesFromState(undefined, true);
    });
    document.getElementById("sawbladeVibratoRate").addEventListener("input", (event) => {
      sawBladeState.vibratoRate = Number(event.target.value);
      updateSawBladeNodesFromState(undefined, true);
    });
    document.getElementById("sawbladeVibratoDepth").addEventListener("input", (event) => {
      sawBladeState.vibratoDepthCents = Number(event.target.value);
      updateSawBladeNodesFromState(undefined, true);
    });
    document.getElementById("sawbladeOutput").addEventListener("input", (event) => {
      sawBladeState.outputLevel = Number(event.target.value);
    });
    document.getElementById("sawbladeMalletSensitivity").addEventListener("input", (event) => {
      sawBladeState.malletSensitivity = Number(event.target.value);
      sawBladeState.malletPreset = "custom";
      refreshSawBladeMalletPresetSelect();
    });
    document.getElementById("sawbladeRoll").addEventListener("change", (event) => {
      sawBladeState.malletRollHits = Math.max(1, Math.min(4, Number(event.target.value) || 1));
      sawBladeState.malletPreset = "custom";
      refreshSawBladeMalletPresetSelect();
    });
    document.getElementById("sawbladeHardness").addEventListener("input", (event) => {
      sawBladeState.malletHardness = Number(event.target.value);
      sawBladeState.malletPreset = "custom";
      refreshSawBladeMalletPresetSelect();
    });
    document.getElementById("sawbladeMalletPreset").addEventListener("change", (event) => {
      setSawBladeMalletPreset(String(event.target.value || "custom"));
    });
  
    const onSawResize = createRafDebouncedHandler(resizeSawSurface, 130);
    window.addEventListener("resize", onSawResize, { passive: true });
    document.addEventListener("fullscreenchange", resizeSawSurface);
    refreshSawBladeInfiniteButton();
    resizeSawSurface();
    setSawBladeMalletPreset(sawBladeState.malletPreset || "wood");
    updateSawBladeReadout();
    drawSawBladeCanvas(-100, -100);
  }

  window.attachSawBladeControls = attachSawBladeControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] attachSawBladeControls cargado');
})();
