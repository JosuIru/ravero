/**
 * ============================================================================
 * ARRANGEMENT TRANSPORT MODULE
 * Loop region, Punch In/Out, playhead, seek
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias
  const getState = () => window._arrangementState || {};
  const STEPS = 16;

  // ============================================
  // PLAYHEAD STATE
  // ============================================

  let playheadRafId = 0;
  let playheadPendingStep = null;
  let playheadRenderedStep = -1;
  let playheadRenderedBar = -1;
  let playheadLastAbsoluteStep = 0;
  let playheadLastTickAudioTime = 0;
  let playheadLastRenderAt = 0;

  // ============================================
  // PUNCH IN/OUT STATE
  // ============================================

  let punchLastProcessedBar = -1;
  let punchWasInRegion = false;

  // ============================================
  // LOOP REGION
  // ============================================

  function setArrangementLoop(startBar, endBar, enabled = true) {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    const nextStart = Math.max(0, Math.min(startBar, arrangementState.length - 1));
    const nextEnd = Math.max(nextStart + 1, Math.min(endBar, arrangementState.length));
    // IDEMPOTENTE: la resiembra del AutoDJ llama esto cada 2 compases con los MISMOS
    // valores; sin este guard, cada llamada disparaba updateArrangementUI (repintado
    // completo = "parpadea y recarga todo lo visual") + saveArrangementToStorage
    // (serialización de 200+ clips en el hilo principal) sin que nada hubiera cambiado.
    if (
      arrangementState.loopStart === nextStart
      && arrangementState.loopEnd === nextEnd
      && arrangementState.loopEnabled === enabled
    ) return;

    arrangementState.loopStart = nextStart;
    arrangementState.loopEnd = nextEnd;
    arrangementState.loopEnabled = enabled;

    if (enabled && !arrangementState.enabled) {
      safeCall(window.toggleArrangementMode, true);
      return;
    }

    if (window.transportWorkletNode) {
      window.transportWorkletNode.port.postMessage({
        type: "setLoop",
        start: arrangementState.loopStart * STEPS,
        end: arrangementState.loopEnd * STEPS,
        enabled: arrangementState.loopEnabled,
      });
    }

    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);
  }

  // ============================================
  // PUNCH IN/OUT
  // ============================================

  function togglePunchInOut() {
    const { punchInOutState } = getState();
    if (!punchInOutState) return;

    punchInOutState.enabled = !punchInOutState.enabled;

    const punchBtn = document.getElementById("arrangementPunchBtn");
    const punchRangeDiv = document.querySelector(".arrangement-punch-range");

    if (punchBtn) {
      punchBtn.classList.toggle("active", punchInOutState.enabled);
      punchBtn.innerHTML = punchInOutState.enabled ? "🎯 Punch ON" : "🎯 Punch";
    }

    if (punchRangeDiv) {
      punchRangeDiv.style.display = punchInOutState.enabled ? "flex" : "none";
    }

    updatePunchRegion();
    safeCall(window.showToast, `Punch In/Out ${punchInOutState.enabled ? "activado" : "desactivado"}`, { severity: "info" });
  }

  function setPunchRange(punchIn, punchOut) {
    const { arrangementState, punchInOutState } = getState();
    if (!punchInOutState || !arrangementState) return;

    punchInOutState.punchIn = Math.max(0, Math.min(punchIn, arrangementState.length - 1));
    punchInOutState.punchOut = Math.max(punchInOutState.punchIn + 1, Math.min(punchOut, arrangementState.length));

    const punchInInput = document.getElementById("punchInInput");
    const punchOutInput = document.getElementById("punchOutInput");

    if (punchInInput) punchInInput.value = punchInOutState.punchIn + 1;
    if (punchOutInput) punchOutInput.value = punchInOutState.punchOut;

    updatePunchRegion();
  }

  function updatePunchRegion() {
    const { punchInOutState, getArrangementBarWidth } = getState();
    if (!punchInOutState) return;

    let punchRegion = document.getElementById("arrangementPunchRegion");
    const timelineContainer = document.getElementById("arrangementTimelineContainer");

    if (!punchInOutState.enabled) {
      if (punchRegion) punchRegion.remove();
      return;
    }

    if (!timelineContainer) return;

    if (!punchRegion) {
      punchRegion = document.createElement("div");
      punchRegion.id = "arrangementPunchRegion";
      punchRegion.className = "arrangement-punch-region";
      punchRegion.style.cssText = `
        position: absolute;
        top: 0;
        height: 100%;
        background: rgba(231, 76, 60, 0.15);
        border-left: 2px solid #E74C3C;
        border-right: 2px solid #E74C3C;
        pointer-events: none;
        z-index: 5;
      `;
      timelineContainer.appendChild(punchRegion);
    }

    const barWidth = typeof getArrangementBarWidth === 'function' ? getArrangementBarWidth() : 60;
    const left = punchInOutState.punchIn * barWidth;
    const width = (punchInOutState.punchOut - punchInOutState.punchIn) * barWidth;

    punchRegion.style.left = `${left}px`;
    punchRegion.style.width = `${width}px`;

    punchRegion.innerHTML = `
      <div style="position: absolute; top: 2px; left: 4px; font-size: 0.6rem; color: #E74C3C; font-weight: bold;">IN</div>
      <div style="position: absolute; top: 2px; right: 4px; font-size: 0.6rem; color: #E74C3C; font-weight: bold;">OUT</div>
    `;
  }

  function isInPunchRegion(currentBar) {
    const { punchInOutState } = getState();
    if (!punchInOutState?.enabled) return true;
    return currentBar >= punchInOutState.punchIn && currentBar < punchInOutState.punchOut;
  }

  function processPunchInOutTick(currentBar, step) {
    const { punchInOutState } = getState();
    if (!punchInOutState?.enabled) return;
    if (!window.state?.playing) return;

    if (currentBar === punchLastProcessedBar && step !== 0) return;
    punchLastProcessedBar = currentBar;

    const wasInRegion = punchWasInRegion;
    const isNowInRegion = isInPunchRegion(currentBar);
    punchWasInRegion = isNowInRegion;

    // PUNCH IN
    if (!wasInRegion && isNowInRegion && step === 0) {
      if (punchInOutState.activeTrackId) {
        if (typeof window.audioRecordingState !== "undefined" && !window.audioRecordingState.isRecording) {
          safeCall(window.startRecording, { withCountIn: false });
        }
      }

      if (!window.state.isRecording) {
        window.state.isRecording = true;
        const recBtn = document.getElementById("recordBtn");
        if (recBtn) recBtn.classList.add("recording");
      }

      safeCall(window.devLog, "PunchInOut", ` PUNCH IN en bar ${currentBar + 1}`);
      safeCall(window.showToast, `🎯 Punch IN - Grabando desde bar ${currentBar + 1}`, { severity: "info", duration: 1500 });
    }

    // PUNCH OUT
    if (wasInRegion && !isNowInRegion && step === 0) {
      if (typeof window.audioRecordingState !== "undefined" && window.audioRecordingState.isRecording) {
        safeCall(window.stopRecording);
      }

      if (window.state.isRecording) {
        window.state.isRecording = false;
        const recBtn = document.getElementById("recordBtn");
        if (recBtn) recBtn.classList.remove("recording");
      }

      safeCall(window.devLog, "PunchInOut", ` PUNCH OUT en bar ${currentBar + 1}`);
      safeCall(window.showToast, `🎯 Punch OUT - Grabacion detenida`, { severity: "success", duration: 1500 });

      if (punchInOutState.autoStop) {
        const postRollBars = punchInOutState.postRoll || 0;
        if (postRollBars > 0) {
          // BUG DOBLE CORREGIDO: safeCall(obj?.metodo) desanclaba `this` de TimerRegistry (gotcha
          // conocido) Y el orden de args estaba invertido (la API es (callback, delayMs, category) —
          // el callback recibía "punch-in-out") → el auto-stop del post-roll NUNCA paraba.
          safeCallWith(window.TimerRegistry, window.TimerRegistry?.setTimeout, () => {
            if (window.state.playing) {
              safeCall(window.togglePlay);
              safeCall(window.showToast, "Reproduccion detenida (post-roll completado)", { severity: "info" });
            }
          }, postRollBars * (60000 / window.state.bpm) * 4, "punch-in-out");
        } else {
          safeCall(window.togglePlay);
        }
      }
    }
  }

  function resetPunchInOutTracking() {
    punchLastProcessedBar = -1;
    punchWasInRegion = false;
  }

  function startPunchRecording(trackId) {
    const { punchInOutState } = getState();
    if (!punchInOutState?.enabled) {
      safeCall(window.showToast, "Activa Punch In/Out primero", { severity: "warning" });
      return;
    }

    punchInOutState.activeTrackId = trackId;
    const startBar = Math.max(0, punchInOutState.punchIn - punchInOutState.preRoll);

    seekToBar(startBar);

    // (toggleRecordingMode eliminado: nunca existió; safeCall lo silenciaba)

    if (!window.state?.playing) {
      safeCall(window.togglePlay);
    }

    safeCall(window.showToast, `Punch recording: pre-roll desde bar ${startBar + 1}, grabando ${punchInOutState.punchIn + 1}-${punchInOutState.punchOut}`, { severity: "info" });
  }

  // ============================================
  // SEEK
  // ============================================

  function seekToBar(bar) {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    const clampedBar = Math.max(0, Math.min(bar, arrangementState.length - 1));
    const targetStep = clampedBar * STEPS;

    arrangementState.currentBar = clampedBar;
    arrangementState.currentStep = 0;

    if (window.state) {
      // EL SEEK ADELANTE MUEVE EL CABEZAL, NO LA CANCIÓN (2026-11-01). Con el cabezal por delante del transporte
      // la normalización de relojes no aplica: hasta la vuelta de la ventana, fase y sección se calculaban con el
      // compás del clic, y pasada la primera vuelta el mantenimiento devolvía el cabezal al siguiente compás. Los
      // tres relojes avanzan juntos: se conserva el desfase y el tiempo transcurrido de la canción no cambia.
      const pasosAdelantados = targetStep - (Number(window.state.playbackStepCounter) || 0);
      const pasoDeTransporte = Number(window.state.autoComposerTransportAbsoluteStep);
      if (Number.isFinite(pasoDeTransporte)) {
        const inicioDeCancion = Number(window.state.autoComposerSongStartStep) || 0;
        // HACIA ATRÁS EL COMPÁS A MEDIAS VUELVE A EMPEZAR EN LOS DOS RELOJES (2026-12-25). Solo volvía el cabezal: el
        // transporte seguía a mitad de compás y ya no cuadraban nunca, y en la vuelta del arreglo se saltaba un compás y
        // se repetía otro (medido en techno con un clic a mitad del 20: 61, 1 y luego 63, 63, 1). Le pasó a cuatro de las
        // diez sesiones medidas sin tocar nada: si la siembra llega con el primer compás sonando, rebobina.
        const pasoNuevo = pasosAdelantados > 0 ? pasoDeTransporte + pasosAdelantados : pasoDeTransporte - (pasoDeTransporte % STEPS);
        window.state.autoComposerTransportAbsoluteStep = pasoNuevo;
        window.state.autoComposerSongStartStep = pasosAdelantados > 0 ? inicioDeCancion + pasosAdelantados : Math.min(inicioDeCancion, pasoNuevo);
        // Y la ventana del arreglo empieza donde manda el cabezal: el mantenimiento poda y siembra alrededor de él.
        window.state.autoComposerWindowStartBar = Math.max(0, Math.floor(pasoNuevo / STEPS) - clampedBar);
      }
      window.state.playbackStepCounter = targetStep;
      window.state.step = targetStep % STEPS;
    }

    if (window.transportWorkletNode) {
      // El worklet cuenta el transporte entero, salvo en bucle, que da la vuelta él mismo dentro del arreglo.
      const pasoDelWorklet = arrangementState.loopEnabled ? targetStep : (window.state?.autoComposerTransportAbsoluteStep ?? targetStep);
      lastTransportAbsoluteTick = pasoDelWorklet - 1;   // tras un salto atrás no se descartan sus ticks por viejos
      window.transportWorkletNode.port.postMessage({
        type: "seek",
        step: pasoDelWorklet,
        immediate: true,
      });
    }

    updateArrangementPlayhead(0);
  }

  // ============================================
  // PLAYHEAD
  // ============================================

  // CACHÉS DEL PLAYHEAD (2026-09-15, medido con `eval/perfil-de-cpu-directo.js`). Este rAF se
  // reencola SOLO mientras suena, o sea 60 veces por segundo, y era lo más caro del hilo
  // principal: 2,08 % aquí + 0,32 % en `syncPlayheadGeometry` — más que todo el compositor
  // junto (`scheduleNote` 0,16 %). No era el dibujo: eran las lecturas de layout
  // (`offsetWidth`, `scrollHeight`) y los `querySelector` repetidos en cada frame, que
  // fuerzan un reflow sincrónico. Nada de esto cambia de un frame al siguiente: el ancho de
  // la cabecera y la altura de las pistas solo se mueven al redimensionar o al añadir pistas.
  // Se cachean y se refrescan por tiempo (o al resize). La posición del playhead se sigue
  // escribiendo en CADA frame: el movimiento se ve exactamente igual.
  let cacheHeaderOffset = 0;
  let cacheHeaderOffsetAt = 0;
  let cacheBpmElement = null;
  let geometriaSincronizadaAt = 0;
  // Ancho del contenedor del arreglo, medido como mucho cada MS_ENTRE_REFRESCOS_DE_LAYOUT (ver el auto-scroll).
  let anchoDelContenedorCache = 0;
  let anchoDelContenedorMedidoAt = 0;
  const MS_ENTRE_REFRESCOS_DE_LAYOUT = 500;
  function invalidarCachesDePlayhead() {
    cacheHeaderOffsetAt = 0;
    geometriaSincronizadaAt = 0;
    cacheBpmElement = null;
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('resize', invalidarCachesDePlayhead);
  }

  function getPlayheadHeaderOffset() {
    const ahora = performance.now();
    if (cacheHeaderOffset > 0 && (ahora - cacheHeaderOffsetAt) < MS_ENTRE_REFRESCOS_DE_LAYOUT) return cacheHeaderOffset;
    cacheHeaderOffsetAt = ahora;
    cacheHeaderOffset = medirHeaderOffset();
    return cacheHeaderOffset;
  }

  function medirHeaderOffset() {
    const firstHeader = document.querySelector(".arrangement-track-header");
    if (firstHeader && firstHeader.offsetWidth > 0) return firstHeader.offsetWidth;
    const ruler = safeCall(window.getEl, "arrangementRuler");
    if (ruler) {
      const paddingLeft = Number.parseFloat(window.getComputedStyle(ruler).paddingLeft || "0");
      if (Number.isFinite(paddingLeft) && paddingLeft > 0) return paddingLeft;
    }
    return 200;
  }

  function syncPlayheadGeometry(playhead) {
    if (!playhead) return;
    const tracks = safeCall(window.getEl, "arrangementTracks");
    const ruler = safeCall(window.getEl, "arrangementRuler");
    const rulerHeight = ruler?.offsetHeight || 24;
    const tracksHeight = Math.max(tracks?.scrollHeight || 0, tracks?.offsetHeight || 0);
    const totalHeight = Math.max(rulerHeight + tracksHeight, rulerHeight + 120);
    const nextHeight = `${totalHeight}px`;
    if (playhead.style.height !== nextHeight) playhead.style.height = nextHeight;
  }

  function updateArrangementPlayhead(stepInBar = 0, options = {}) {
    const { arrangementState, getArrangementBarWidth } = getState();
    if (!arrangementState) return;

    const absoluteStep = Number.isFinite(Number(options.absoluteStep)) ? Number(options.absoluteStep) : null;
    const audioTime = Number.isFinite(Number(options.audioTime)) ? Number(options.audioTime) : null;

    playheadPendingStep = stepInBar;
    if (absoluteStep != null) playheadLastAbsoluteStep = Math.max(0, absoluteStep);
    if (audioTime != null) playheadLastTickAudioTime = Math.max(0, audioTime);
    if (playheadRafId) return;

    playheadRafId = requestAnimationFrame(() => {
      playheadRafId = 0;
      if (playheadPendingStep == null) return;
      // BAJO RAVERO NO HAY CABEZAL QUE PINTAR (2026-11-03, «el rendimiento me preocupa»). La fachada sencilla
      // esconde el panel Pro con visibility:hidden, que NO quita la maquetación: este bucle seguía a 60 fps
      // escribiendo el cabezal y leyendo clientWidth/scrollLeft justo después, un reflow forzado de todo el DOM
      // Pro por fotograma (en septiembre ya era lo más caro del hilo principal). No se reprograma: el siguiente
      // tick del transporte lo relanza en cuanto se vuelve al panel Pro. Mismo criterio que ui-tracks.js.
      if (document.body && document.body.classList.contains("sm-active")) { playheadPendingStep = null; return; }

      let targetStep = playheadPendingStep;
      let targetBar = arrangementState.currentBar;
      playheadPendingStep = null;

      const stepDur = Math.max(0.01, safeCall(window.stepDuration) || 0.125);
      const nowAudio = Math.max(0, Number(window.audioCtx?.currentTime) || 0);

      if (window.state?.playing && playheadLastTickAudioTime > 0) {
        const clampFn = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
        const stepProgress = clampFn((nowAudio - playheadLastTickAudioTime) / stepDur, 0, 0.98);
        const absoluteFloat = Math.max(0, playheadLastAbsoluteStep + stepProgress);
        targetBar = Math.floor(absoluteFloat / STEPS);
        targetStep = absoluteFloat % STEPS;
      }

      if (Math.abs(playheadRenderedStep - targetStep) < 0.001 && playheadRenderedBar === targetBar) {
        if (window.state?.playing) {
          updateArrangementPlayhead(targetStep, { absoluteStep: playheadLastAbsoluteStep, audioTime: playheadLastTickAudioTime });
        }
        return;
      }

      playheadRenderedStep = targetStep;
      playheadRenderedBar = targetBar;
      playheadLastRenderAt = performance.now();

      const playhead = safeCall(window.getEl, "arrangementPlayhead");
      if (!playhead) return;
      // La ALTURA del playhead solo cambia al añadir/quitar pistas o redimensionar, y medirla
      // lee `scrollHeight` (reflow forzado). Cada medio segundo basta y ahorra 59 reflows.
      const ahoraMs = performance.now();
      if ((ahoraMs - geometriaSincronizadaAt) >= MS_ENTRE_REFRESCOS_DE_LAYOUT) {
        geometriaSincronizadaAt = ahoraMs;
        syncPlayheadGeometry(playhead);
      }

      const barWidth = typeof getArrangementBarWidth === 'function' ? getArrangementBarWidth() : 60;
      const headerOffset = getPlayheadHeaderOffset();
      const stepFraction = targetStep / STEPS;
      const position = headerOffset + (targetBar + stepFraction) * barWidth;
      playhead.style.transform = `translate3d(${position}px, 0, 0)`;

      const isPlaying = window.state?.playing;
      if (isPlaying && !playhead.classList.contains("playing")) {
        playhead.classList.add("playing");
      } else if (!isPlaying && playhead.classList.contains("playing")) {
        playhead.classList.remove("playing");
      }

      const positionElement = safeCall(window.getEl, "arrangementPosition");
      if (positionElement) {
        const beat = Math.floor(targetStep / 4) + 1;
        const textoDePosicion = `Compás ${targetBar + 1}.${beat} / ${arrangementState.length}`;
        if (positionElement.textContent !== textoDePosicion) positionElement.textContent = textoDePosicion;
      }

      // EL BPM DE LA VISTA DE ARREGLO, QUE ESTABA CONGELADO (2026-09-09, medido en vivo con
      // el usuario: el motor a 69 BPM y la pantalla diciendo 120). Se pintaba UNA vez al
      // construir el panel —`${state.bpm || 120} BPM` en panel-setup.js— y nadie lo volvía a
      // tocar, así que enseñaba el tempo de arranque para siempre. Su vecino de al lado, la
      // posición, sí se refresca en cada tick; el tempo se quedó sin nadie. Va aquí, en el
      // mismo sitio y con el mismo reloj, para que no vuelvan a separarse.
      if (!cacheBpmElement || !cacheBpmElement.isConnected) cacheBpmElement = document.querySelector(".arrangement-bpm-display");
      const bpmElement = cacheBpmElement;
      if (bpmElement) {
        const bpmVivo = Math.round(Number(state.bpm) || 0) || 120;
        const texto = `${bpmVivo} BPM`;
        if (bpmElement.textContent !== texto) bpmElement.textContent = texto;
      }

      // Auto-scroll: seguir al playhead en cuanto se acerque al borde visible.
      // Antes solo se comprobaba al inicio de cada 4º compás (targetStep<0.05 &&
      // targetBar%4===0), así que entre medias el playhead se salía de pantalla y
      // parecía "reiniciarse"/detenerse. Ahora se comprueba en CADA actualización
      // (ya throttleada por rAF), pero solo se ESCRIBE scrollLeft al cruzar el margen
      // (una vez por página, no por frame) -> sigue al playhead sin reflows extra.
      if (isPlaying) {
        const timelineContainer = safeCall(window.getEl, "arrangementTimelineContainer");
        if (timelineContainer) {
          // El ancho solo cambia al redimensionar: medirlo cada fotograma tras escribir el transform forzaba un reflow.
          if (anchoDelContenedorCache <= 0 || (ahoraMs - anchoDelContenedorMedidoAt) >= MS_ENTRE_REFRESCOS_DE_LAYOUT) {
            anchoDelContenedorCache = timelineContainer.clientWidth;
            anchoDelContenedorMedidoAt = ahoraMs;
          }
          const containerWidth = anchoDelContenedorCache;
          const scrollLeft = timelineContainer.scrollLeft;
          const margin = Math.max(80, Math.min(180, containerWidth * 0.18));
          const playheadScreenX = position - scrollLeft;
          if (playheadScreenX > containerWidth - margin) {
            // Cerca del borde derecho: recolocar el playhead a ~1/3 del ancho para
            // que se vea por delante lo que viene, y siga avanzando sin perderse.
            timelineContainer.scrollLeft = Math.max(0, position - containerWidth / 3);
          } else if (playheadScreenX < margin) {
            timelineContainer.scrollLeft = Math.max(0, position - margin);
          }
        }
      }

      if (isPlaying) {
        updateArrangementPlayhead(targetStep, {
          absoluteStep: playheadLastAbsoluteStep,
          audioTime: playheadLastTickAudioTime,
        });
      }
    });
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const TransportModule = {
    setArrangementLoop,
    togglePunchInOut,
    setPunchRange,
    updatePunchRegion,
    isInPunchRegion,
    processPunchInOutTick,
    resetPunchInOutTracking,
    startPunchRecording,
    seekToBar,
    updateArrangementPlayhead,
    getPlayheadHeaderOffset,
    syncPlayheadGeometry,
  };

  // Export interno
  window._arrangementTransport = TransportModule;

  // Exports publicos
  window.setArrangementLoop = setArrangementLoop;
  window.togglePunchInOut = togglePunchInOut;
  window.setPunchRange = setPunchRange;
  window.updatePunchRegion = updatePunchRegion;
  window.isInPunchRegion = isInPunchRegion;
  window.processPunchInOutTick = processPunchInOutTick;
  window.resetPunchInOutTracking = resetPunchInOutTracking;
  window.startPunchRecording = startPunchRecording;
  window.seekToBar = seekToBar;
  window.updateArrangementPlayhead = updateArrangementPlayhead;

  console.log('[ArrangementTransport] Modulo cargado');

})();
