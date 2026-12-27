/**
 * AUTO-MIGRATED: attachLiveSyncDomMirroring (Fase 3)
 */
(function() {
  'use strict';

  function attachLiveSyncDomMirroring() {
    const mirrorFromEvent = (event) => {
      if (!event?.isTrusted) return;
      scheduleLiveSyncSnapshot();
    };
    document.addEventListener("input", mirrorFromEvent, true);
    document.addEventListener("change", mirrorFromEvent, true);
    document.addEventListener("click", (event) => {
      if (!event?.isTrusted) return;
      const target = event.target;
      if (!target || !(target instanceof Element)) return;
      if (!target.closest("button, .step, .track-action, .panel-action, .mini, .btn")) return;
      scheduleLiveSyncSnapshot();
    }, true);
    document.addEventListener("keydown", (event) => {
      if (!event?.isTrusted) return;
      const target = event.target;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      scheduleLiveSyncSnapshot();
    }, true);
  }

  window.attachLiveSyncDomMirroring = attachLiveSyncDomMirroring;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] attachLiveSyncDomMirroring cargado');
})();
