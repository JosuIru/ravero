/**
 * AUTO-MIGRATED: getAutoDjProfilerSnapshot (Fase 3)
 */
(function() {
  'use strict';

  function getAutoDjProfilerSnapshot() {
    return {
      cycles: autoDjProfilerCycleCount,
      total: {
        lastMs: Number(autoDjProfilerLastTotalMs.toFixed(2)),
        emaMs: Number(autoDjProfilerTotalMsEma.toFixed(2)),
      },
      sections: Object.fromEntries(
        Object.entries(autoDjProfilerSections).map(([key, bucket]) => [key, {
          lastMs: Number(bucket.lastMs.toFixed(2)),
          emaMs: Number(bucket.emaMs.toFixed(2)),
          maxMs: Number(bucket.maxMs.toFixed(2)),
        }]),
      ),
    };
  }

  window.getAutoDjProfilerSnapshot = getAutoDjProfilerSnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoDjProfilerSnapshot cargado');
})();
