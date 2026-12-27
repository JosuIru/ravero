/**
 * AUTO-MIGRATED: updateLiveControlStatus (Fase 3)
 */
(function() {
  'use strict';

  function updateLiveControlStatus(message, isError = false) {
    const el = document.getElementById("liveControlStatus");
    if (!el) return;
    const text = `Live control: ${message}`;
    setThrottledStatusText(
      "live-control-status",
      (nextText) => {
        const target = document.getElementById("liveControlStatus");
        if (!target) return;
        target.textContent = nextText;
        target.style.borderColor = isError ? "rgba(255, 93, 125, 0.5)" : "rgba(154, 255, 228, 0.22)";
      },
      text,
      150,
    );
    if (isError) showToast(text, { severity: "error", key: `live-error:${message}` });
  }

  window.updateLiveControlStatus = updateLiveControlStatus;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateLiveControlStatus cargado');
})();
