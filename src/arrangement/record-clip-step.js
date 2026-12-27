/**
 * AUTO-MIGRATED: recordClipStep (Fase 3)
 */
(function() {
  'use strict';

  function recordClipStep(midi) {
    if (!state.clipArmed) return;
    const targetStep = state.playing ? state.step : 0;
    const stepDur = stepDuration();
    let offset = 0;
    if (state.playing && audioCtx) {
      const current = Number(audioCtx.currentTime) || 0;
      const cycleStart = state.nextNoteTime - ((state.step + 1) % STEPS) * stepDur;
      const rel = current - cycleStart;
      const inStep = rel - Math.floor(rel / stepDur) * stepDur;
      if (Number.isFinite(inStep)) offset = Math.max(0, Math.min(0.95, inStep / stepDur));
    }
    state.clipNotes[targetStep] = {
      midi,
      notes: state.clipMelodyDirectMode ? [midi] : Array.from(new Set(getRootNoteSet(midi))).filter((value) => Number.isFinite(value)),
      velocity: 1,
      duration: 0.82,
      offset,
    };
    if (state.playing && audioCtx) {
      clipRecordActiveNotes.set(midi, {
        step: targetStep,
        startedAt: Number(audioCtx.currentTime) || 0,
      });
    }
    updateClipStatus();
  }

  window.recordClipStep = recordClipStep;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] recordClipStep cargado');
})();
