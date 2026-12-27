/**
 * AUTO-MIGRATED: startArpTimer (Fase 3)
 */
(function() {
  'use strict';

  function startArpTimer() {
    stopArpTimer();
    if (!isArpEnabled() || instrumentHeldRoots.size === 0) return;
    // Usar timer recursivo con compensación de drift para mejor precisión
    let expectedTime = performance.now();
    const tick = () => {
      if (!instrumentArpTimerId || instrumentHeldRoots.size === 0) return;
      const dur = getArpStepDuration();
      const intervalMs = Math.max(20, Math.floor(dur * 1000));
      const roots = Array.from(instrumentHeldRoots);
      const root = roots[instrumentArpRootIndex % roots.length];
      const notes = getRootNoteSet(root);
      const midi = notes[instrumentArpNoteIndex % notes.length];
      playArpTransient(midi, dur * 0.75);
      instrumentArpRootIndex += 1;
      instrumentArpNoteIndex += 1;
      // Compensar drift: calcular delay exacto para mantener timing
      expectedTime += intervalMs;
      const drift = performance.now() - expectedTime;
      const nextDelay = Math.max(1, intervalMs - drift);
      instrumentArpTimerId = TimerRegistry.setTimeout(tick, nextDelay, "instrument");
    };
    const dur = getArpStepDuration();
    const intervalMs = Math.max(20, Math.floor(dur * 1000));
    expectedTime = performance.now() + intervalMs;
    instrumentArpTimerId = TimerRegistry.setTimeout(tick, intervalMs, "instrument");
  }

  window.startArpTimer = startArpTimer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startArpTimer cargado');
})();
