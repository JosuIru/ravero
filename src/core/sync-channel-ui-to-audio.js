/**
 * AUTO-MIGRATED: syncChannelUiToAudio (Fase 3)
 */
(function() {
  'use strict';

  function syncChannelUiToAudio(track, vol, pan, filter) {
    const nextVol = clamp(Number(vol) || 0, 0, 1);
    const nextPan = clamp(Number(pan) || 0, -1, 1);
    // Un valor no válido o 0 dejaba el lowpass del canal a 0 Hz = canal MUDO. Sin filtro
    // válido = ABIERTO (12000), y si es válido se acota a [120, 20000].
    const rawFilter = Number(filter);
    const nextFilter = Number.isFinite(rawFilter) && rawFilter > 0
      ? Math.max(120, Math.min(20000, rawFilter))
      : 12000;
  
    if (!state.channels) state.channels = {};
    if (!state.channels[track]) state.channels[track] = {};
    // ARBITRAJE (2026-07-08): el VOLUMEN va por el setter canónico con la misma
    // rampa de 15ms. Antes esta ruta de UI escribía estado+nodo por su cuenta y
    // SALTABA el sistema unificado (trackAudioChannels) → el canal interno quedaba
    // desincronizado con el fader ("toco y no afecta"). Pan/filtro siguen aquí:
    // no tienen setter canónico con rampa.
    setChannelVolume(track, nextVol, { smoothSec: 0.015 });
    state.channels[track].pan = nextPan;
    state.channels[track].filterCutoff = nextFilter;

    if (!channels[track]) return;

    // Usar rampas suaves en lugar de asignación directa para evitar clicks
    const ctx = audioCtx;
    const now = ctx ? ctx.currentTime : 0;
    const rampTime = 0.015; // 15ms de rampa para evitar clicks

    if (ctx && channels[track].pan?.pan) {
      channels[track].pan.pan.setTargetAtTime(nextPan, now, rampTime);
    } else {
      channels[track].pan.pan.value = nextPan;
    }
  
    if (ctx && channels[track].filter?.frequency) {
      channels[track].filter.frequency.setTargetAtTime(nextFilter, now, rampTime);
    } else {
      channels[track].filter.frequency.value = nextFilter;
    }
  }

  window.syncChannelUiToAudio = syncChannelUiToAudio;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] syncChannelUiToAudio cargado');
})();
