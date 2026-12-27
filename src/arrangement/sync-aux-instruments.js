/**
 * AUTO-MIGRATED: syncAuxInstrumentsToClip (Fase 3)
 */
(function() {
  'use strict';

  function syncAuxInstrumentsToClip(step, time, stepDur) {
    if (!state.clipEnabled || !audioCtx) return;
  
    // FIX: Si arrangement está habilitado, no sincronizar desde state.clipNotes
    // ya que la reproducción se controla desde los clips del arrangement
    if (arrangementState?.enabled) return;
  
    const note = state.clipNotes[step];
    if (!note || !note.midi) return;
  
    const midi = note.midi;
    const frequency = midiToFrequency(midi);
    const glideTime = stepDur * 0.15;
  
    // Helper para verificar si un track auxiliar está muteado
    const isTrackMuted = (trackId) => {
      const ch = state.channels?.[trackId];
      if (state.muted.has(trackId) || Boolean(ch?.muted)) return true;
      const anyChannelSolo = Object.values(state.channels || {}).some((c) => Boolean(c?.solo));
      const trackSolo = Boolean(ch?.solo);
      return (state.soloed.size > 0 && !state.soloed.has(trackId)) || (anyChannelSolo && !trackSolo);
    };
  
    // Theremin: SOLO si el usuario lo puso explícitamente en modo "autoDj".
    // Esta vía gliss­a la frecuencia de forma continua (tono sostenido); sin el
    // gate de controlMode podía sonar como un pitido constante molesto cuando
    // el theremin quedaba activo. El Auto DJ no lo activa por su cuenta.
    // EL FADER DEL MIXER NO LLEGABA A ESTAS DOS (2026-07-31). Oído: "lo he puesto a 0 y sigue
    // sonando". Medido con medirSalidas en techno: `theremin` con el fader a 0,0001 —o sea
    // apagado por el force-off del runtime estable— sonando a −30 dB, MÁS ALTO que los chords, el
    // synth_stab y el pad, que sí tienen fader de verdad.
    //
    // La razón es que estas dos no son voces por nota: son OSCILADORES CONTINUOS con su propia
    // ganancia (thereminState.volume, sawBladeState.outputGain), y por aquí solo se les cambiaba
    // la FRECUENCIA. El `isTrackMuted` de abajo bloquea ese cambio, no el sonido: con el mute
    // puesto el tono se queda clavado en su última nota, sonando igual. Un drone que ni el fader
    // ni el force-off callan, en todos los géneros.
    //
    // Se les cabla el volumen del canal a la ganancia viva, cada vez que pasa por aquí. Con 0 (o
    // el 0,0001 del force-off) se van a silencio de verdad, y al subir el fader vuelven.
    if ((typeof audioCtx !== "undefined") && audioCtx) {
      const volumenDeCanal = (id) => {
        const ch = state.channels?.[id];
        const v = Number(ch?.volume);
        if (isTrackMuted(id)) return 0;
        return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
      };
      if (thereminState?.gainNode && thereminState?.playing) {
        const objetivo = (Number(thereminState.volume) || 0) * volumenDeCanal("theremin");
        try { thereminState.gainNode.gain.setTargetAtTime(objetivo, audioCtx.currentTime, 0.05); }
        catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      }
      if (sawBladeState?.outputGain && sawBladeState?.active) {
        const volSaw = volumenDeCanal("sawblade");
        if (volSaw <= 0.002) {
          try { sawBladeState.outputGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05); }
          catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
        }
      }
    }

    if (state.autoComposerThereminEnabled && thereminState?.active && thereminState?.oscillator
        && thereminState?.controlMode === "autoDj") {
      if (!isTrackMuted("theremin")) {
        thereminState.oscillator.frequency.setTargetAtTime(frequency, time, glideTime);
        thereminState.currentFreq = frequency;
      }
    }

    // Sawblade: mismo criterio — solo en modo autoDj explícito.
    if (state.autoComposerSawbladeEnabled && sawBladeState?.active && sawBladeState?.oscillator
        && sawBladeState?.controlMode === "autoDj") {
      if (!isTrackMuted("sawblade")) {
        const sawFreq = frequency * 0.5; // Octava abajo para sawblade
        sawBladeState.oscillator.frequency.setTargetAtTime(sawFreq, time, glideTime);
      }
    }
  }

  window.syncAuxInstrumentsToClip = syncAuxInstrumentsToClip;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] syncAuxInstrumentsToClip cargado');
})();
