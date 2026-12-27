/**
 * AUTO-MIGRATED: triggerActiveRiffs (Fase 3)
 */
(function() {
  'use strict';

  function triggerActiveRiffs(step, time, stepDur, arrangementGain) {
    // Verificar que el riff sequencer está habilitado
    if (!state.riffSequencer?.enabled || !window.riffSequencerInstance) return;

    // VERJA ANTI-HUÉRFANO: el riff (guitar/bass) es un sistema PARALELO a los clips del
    // arrangement. Al cargar un género de banda se deja state.riffSequencer.enabled=true,
    // pero NADIE lo apaga al parar/desactivar el AutoDJ. Resultado del bug: con el AutoDJ
    // PARADO y el arrangement VACÍO, darle a Play hacía sonar 2 "pistas que no existen"
    // (los riffs de guitarra y bajo residuales). Si el arrangement gobierna (enabled), el
    // clip-gate de abajo ya filtra. Pero si NO gobierna y el AutoDJ está apagado, no debe
    // sonar ningún riff: es residuo. Reactivable con window.RIFFS_ALLOW_STANDALONE = true.
    if (!state.autoComposerEnabled && !arrangementState?.enabled
) return;

    // Validar que time sea un número finito
    if (!Number.isFinite(time)) {
      console.warn("[triggerActiveRiffs] time no es finito:", time);
      return;
    }
  
    const activeRiffs = state.riffSequencer.activeRiffs || {};
    const riffTracks = Object.keys(activeRiffs);
    if (riffTracks.length === 0) return;
  
    // FIX: Calcular step absoluto para verificar clips del arrangement
    const absoluteStep = Number.isFinite(state.playbackStepCounter) ? state.playbackStepCounter : step;
  
    for (const trackId of riffTracks) {
      // Con el AutoDJ activo el riff synth paralelo SOBRA: las notas reales ya vienen de
      // los clips del arrangement (escritor unificado). El gate de ACTIVACIÓN (garageband
      // applyGenreRiffProfile) no basta: en el arranque el género se aplica cuando
      // autoComposerEnabled aún es false → el riff quedaba enabled y doblaba guitarra y
      // bajo MUY alto (velocity 0.85-1.0, puenteando la mezcla por sección) = "guitarras
      // duplicadas y altísimas". Verja en el DISPARO, que no depende del orden de arranque.
      // (knob retirado el 2026-10-17: maduro, inlineado).
      if (state.autoComposerEnabled) {
        if (trackId === "guitar") continue;
        if (trackId === "bass") continue;
      }
      // Obtener datos de trigger para este step
      const triggerData = window.riffSequencerInstance.getTriggerData(trackId, step, state.bpm);
      if (!triggerData || !triggerData.frequency) continue;
  
      // Verificar que el track no está muteado
      const channelState = state.channels?.[trackId];
      if (channelState?.muted || state.muted.has(trackId)) continue;
  
      // FIX: Si arrangement está habilitado, verificar que el track tiene un clip activo
      if (arrangementState?.enabled && typeof getActiveArrangementClipForTrack === "function") {
        const activeClip = getActiveArrangementClipForTrack(trackId, absoluteStep);
        if (!activeClip || activeClip.muted) continue;  // No disparar si no hay clip activo
      }
  
      // Calcular ganancia final
      const levelMul = arrangementGain?.[trackId] ?? 1;
      const channelVolume = channelState?.volume ?? 1;
      const finalVelocity = triggerData.velocity * levelMul * channelVolume;
  
      // Disparar nota usando el sistema de instrumentos
      if (typeof triggerInstrumentOneShotAt === "function") {
        // Convertir frecuencia a índice de nota (piano roll usa índices de nota)
        const noteIndex = triggerData.midiNote ?? Math.round(12 * Math.log2(triggerData.frequency / 440) + 69);
        const noteDuration = triggerData.duration || stepDur || 0.2;
        // Obtener el instrumento asignado al track (no usar trackId directamente)
        const trackInstrument = channelState?.instrument || trackId;
  
        // Firma: triggerInstrumentOneShotAt(midi, time, duration, velocity, options)
        triggerInstrumentOneShotAt(
          noteIndex,           // midi note
          time,                // start time
          noteDuration,        // duration
          finalVelocity,       // velocity
          {
            trackId: trackId,
            instrumentId: trackInstrument,
            filterCutoff: triggerData.filterCutoff,
            attack: triggerData.attack,
            decay: triggerData.decay,
            pitchBend: triggerData.pitchBend,
            bendTime: triggerData.bendTime,
            technique: triggerData.technique,
          }
        );
  
        // Disparar notas adicionales (para power chords)
        if (triggerData.additionalNotes && Array.isArray(triggerData.additionalNotes)) {
          for (const addNote of triggerData.additionalNotes) {
            const additionalNoteIndex = noteIndex + (addNote.interval || 0);
            const additionalVelocity = finalVelocity * (addNote.velocity || 0.8);
            // Firma: triggerInstrumentOneShotAt(midi, time, duration, velocity, options)
            triggerInstrumentOneShotAt(
              additionalNoteIndex, // midi note
              time,                // start time
              noteDuration,        // duration
              additionalVelocity,  // velocity
              {
                trackId: trackId,
                instrumentId: trackInstrument,
                filterCutoff: triggerData.filterCutoff,
                attack: triggerData.attack,
                decay: triggerData.decay,
              }
            );
          }
        }
      }
    }
  }

  window.triggerActiveRiffs = triggerActiveRiffs;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerActiveRiffs cargado');
})();
