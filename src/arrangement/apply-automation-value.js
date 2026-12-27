/**
 * AUTO-MIGRATED: applyArrangementAutomationValue (Fase 3)
 */
(function() {
  'use strict';

  function applyArrangementAutomationValue(targetId, paramType, value) {
    // Inicializar channels si no existe
    if (!state.channels) state.channels = {};
    if (!state.channels[targetId]) state.channels[targetId] = {};
  
    switch (paramType) {
      case 'trackVolume':
        // ARBITRAJE (2026-07-08): sin pre-escritura redundante — el setter canónico
        // ya escribe estado+nodo+sistema unificado+UI. Rampa corta: la automatización
        // de arrangement dispara valores en playback y sin rampa hace clicks.
        if (typeof setChannelVolume === 'function') {
          setChannelVolume(targetId, value, { smoothSec: 0.01 });
        }
        // Actualizar gain node si existe
        const volumeGain = state.trackGainNodes?.[targetId];
        if (volumeGain) {
          volumeGain.gain.setTargetAtTime(value, audioCtx.currentTime, 0.01);
        }
        break;
  
      case 'trackPan':
        state.channels[targetId].pan = value;
        if (typeof setChannelPan === 'function') {
          setChannelPan(targetId, value);
        }
        // (state.trackPanners no existe en el repo — rama retirada 2026-08-17;
        // el pan real ya llegó por setChannelPan arriba.)
        break;
  
      case 'trackMute':
        state.channels[targetId].muted = value > 0.5;
        break;
  
      case 'filterCutoff':
      case 'filterResonance':
        // REVERTIDO (2026-08-17, el mismo día). Por la mañana se "arregló" esto para que
        // escribiera en state.channels[id].filterCutoff, que track-step-trigger sí lee
        // como techo del filtro de cada nota. Técnicamente correcto y funcionalmente
        // PEOR: el valor se queda PEGADO en el canal cuando la automatización deja de
        // correr (stop, cambio de sección, lane desactivada) y nada lo restaura → la
        // pista se queda oscura para siempre hasta recargar. Un no-op es mejor que un
        // filtro que no vuelve.
        //   Para revivirlo de verdad hace falta guardar el valor previo del canal al
        // entrar la lane y restaurarlo al salir; hasta entonces se queda como estaba
        // (state.trackFilters no lo crea nadie, así que esto no hace nada).
        break;
  
      case 'reverbMix':
        // FIX dead-call 2026-07-05: setReverbSend nunca existió (no-op silencioso, la
        // lane de automation no hacía nada). Ruta real: state.channelSends + routing.
        if (state.channelSends?.[targetId]) {
          state.channelSends[targetId].reverb = Math.max(0, Math.min(1, Number(value) || 0));
          if (typeof applyChannelSendRouting === 'function') applyChannelSendRouting(targetId);
        }
        break;
  
      case 'delayMix':
        // FIX dead-call 2026-07-05: setDelaySend nunca existió (ídem reverbMix).
        if (state.channelSends?.[targetId]) {
          state.channelSends[targetId].delay = Math.max(0, Math.min(1, Number(value) || 0));
          if (typeof applyChannelSendRouting === 'function') applyChannelSendRouting(targetId);
        }
        break;
  
      case 'bpm':
        // Cambiar BPM global
        if (state.bpm !== Math.round(value)) {
          state.bpm = Math.round(value);
          if (transportWorkletNode) {
            transportWorkletNode.port.postMessage({ type: 'bpm', bpm: state.bpm });
          }
        }
        break;
  
      default:
        // Para parámetros personalizados, emitir evento
        if (typeof ArrangementHub !== 'undefined') {
          ArrangementHub.emit('automation:apply', { targetId, paramType, value });
        }
    }
  }

  window.applyArrangementAutomationValue = applyArrangementAutomationValue;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyArrangementAutomationValue cargado');
})();
