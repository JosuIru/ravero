/**
 * AUTO-MIGRATED: refreshInstrumentCompactStatusLine (Fase 3)
 */
(function() {
  'use strict';

  function refreshInstrumentCompactStatusLine() {
    const compactLine = document.getElementById("instrumentCompactStatusLine");
    if (!compactLine) return;
    const panel = compactLine.closest('.workspace-panel[data-panel="instrument"]');
    const panelWidth = Number(panel?.clientWidth) || Number(compactLine?.clientWidth) || window.innerWidth;
    const narrow = panelWidth < 430 || window.innerWidth < 430;
    if (narrow) {
      const micCore = compactStatusText(String(instrumentCompactMicText || "").replace(/^Sampler de micro:\s*/i, ""), 28);
      const songCore = compactStatusText(String(instrumentCompactSongText || "").replace(/^Canción:\s*/i, ""), 28);
      compactLine.textContent = `Mic: ${micCore || "-"} · Cancion: ${songCore || "-"}`;
    } else {
      compactLine.textContent = `${instrumentCompactMicText} · ${instrumentCompactSongText}`;
    }
    compactLine.classList.toggle("hint-error", Boolean(instrumentCompactMicError || instrumentCompactSongError));
  }

  window.refreshInstrumentCompactStatusLine = refreshInstrumentCompactStatusLine;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshInstrumentCompactStatusLine cargado');
})();
