// Sincronización del estado visual de los controles del mixer/canales, migrada del
// monolito (lotes 83 y 124). Reflejan el state en los botones/etiquetas de la UI; son UI pura
// (document + state). Deps en app.js (lets top-level, vía global lexical scope): channelSummaryPending,
// channelSummaryRafId, channelHoverAssistRefreshRaf. Deps en src/: getChannelElements, clamp,
// formatChannelPanShort, getDefaultChannelMinimized, refreshChannelHoverAssistAnchors.
(function () {
  "use strict";

  // Refleja mute/solo de los buses (drums/music) en sus botones.
  function updateBusButtons() {
    if (document.body && document.body.classList.contains('sm-active')) return;   // bajo Ravero la mesa no se ve: no se pinta (11-03)
    const drumsMute = document.getElementById("busDrumsMuteBtn");
    const drumsSolo = document.getElementById("busDrumsSoloBtn");
    const musicMute = document.getElementById("busMusicMuteBtn");
    const musicSolo = document.getElementById("busMusicSoloBtn");
    if (drumsMute) drumsMute.classList.toggle("muted", state.busMuted.drums);
    if (musicMute) musicMute.classList.toggle("muted", state.busMuted.music);
    if (drumsSolo) drumsSolo.classList.toggle("active", state.busSolo.drums);
    if (musicSolo) musicSolo.classList.toggle("active", state.busSolo.music);
  }

  // Refleja mute/solo/cue/lock de un canal concreto y refresca su resumen compacto.
  function updateChannelButtonState(track) {
    const panel = document.querySelector(`.channel[data-channel="${track}"]`);
    if (!panel) return;
    const mute = panel.querySelector(".mute");
    const solo = panel.querySelector(".solo");
    const cue = panel.querySelector(".cue");
    const lock = panel.querySelector(".lock");
    mute.classList.toggle("muted", state.muted.has(track));
    solo.classList.toggle("active", state.soloed.has(track));
    if (cue) cue.classList.toggle("active", state.cueTracks.has(track));
    if (lock) lock.classList.toggle("locked", state.lockedTracks.has(track));
    refreshChannelCompactSummary(track);
  }

  // Muestra el estado de la medición PDC (latencia) con color según error/ok.
  function setPdcMeasureStatus(message, isError = false) {
    const statusEl = document.getElementById("pdcMeasureStatus");
    if (!statusEl) return;
    statusEl.textContent = `Medición PDC: ${message}`;
    statusEl.style.borderColor = isError ? "rgba(255, 93, 125, 0.5)" : "rgba(154, 255, 228, 0.22)";
  }

  // Formatea y muestra el valor de una banda de EQ en dB (con signo).
  function updateEqLabel(labelId, value) {
    const label = document.getElementById(labelId);
    if (!label) return;
    const formatted = `${value >= 0 ? "+" : ""}${value.toFixed(1)}`;
    label.textContent = `${formatted} dB`;
  }

  // Minimiza/expande el panel de un canal: alterna clases y actualiza el botón
  // (texto, ARIA, tooltip) y reposiciona los anclajes de hover-assist (lote 87).
  function setChannelMinimized(panel, minimized) {
    if (!panel) return;
    const nextMinimized = Boolean(minimized);
    panel.classList.toggle("channel-minimized", nextMinimized);
    const btn = panel.querySelector(".channel-minimize-btn");
    if (!btn) return;
    btn.textContent = nextMinimized ? "Expandir" : "Min";
    btn.setAttribute("aria-pressed", nextMinimized ? "true" : "false");
    btn.setAttribute("aria-label", nextMinimized ? "Expandir pista" : "Minimizar pista");
    btn.title = nextMinimized ? "Expandir pista" : "Minimizar pista";
    btn.classList.toggle("active", nextMinimized);
    requestChannelHoverAssistAnchorsRefresh();
  }

  // Refresco diferido (rAF) del resumen compacto de un canal. [lote 124]
  function refreshChannelCompactSummary(track) {
    channelSummaryPending.add(track);
    if (channelSummaryRafId) return;
    channelSummaryRafId = requestAnimationFrame(() => {
      channelSummaryRafId = null;
      for (const t of channelSummaryPending) {
        refreshChannelCompactSummaryImmediate(t);
      }
      channelSummaryPending.clear();
    });
  }

  // Pinta el resumen compacto de un canal leyendo de state (no del DOM). [lote 124]
  function refreshChannelCompactSummaryImmediate(track) {
    const els = getChannelElements(track);
    if (!els || !els.summary) return;
    const ch = state.channels?.[track] || {};
    const vol = clamp(ch.volume ?? 0.8, 0, 1);
    const pan = ch.pan ?? 0;
    const filter = ch.filterCutoff ?? 7000;
    const prob = state.channelProbability?.[track] ?? 1;
    const muteTag = state.muted.has(track) ? "M" : "-";
    const soloTag = state.soloed.has(track) ? "S" : "-";
    els.summary.textContent = `Vol ${Math.round(vol * 100)}% · Pan ${formatChannelPanShort(pan)} · Cut ${Math.round(filter)}Hz · Prob ${Math.round(prob * 100)}% · ${muteTag}/${soloTag}`;
  }

  // Aplica la densidad (minimizado) por defecto a los canales sin toque manual. [lote 124]
  function applyDefaultMixerChannelDensity(force = false) {
    document.querySelectorAll(".channel[data-channel]").forEach((panel) => {
      if (!panel) return;
      if (!force && panel.dataset.userMinimizeTouched === "1") return;
      const track = String(panel.dataset.channel || "");
      if (!track) return;
      setChannelMinimized(panel, getDefaultChannelMinimized(track));
    });
  }

  // Refresco diferido (rAF) de los anclajes del hover-assist de canales. [lote 124]
  function requestChannelHoverAssistAnchorsRefresh() {
    if (channelHoverAssistRefreshRaf) return;
    channelHoverAssistRefreshRaf = requestAnimationFrame(() => {
      channelHoverAssistRefreshRaf = 0;
      refreshChannelHoverAssistAnchors();
    });
  }

  window.updateBusButtons = updateBusButtons;
  window.updateChannelButtonState = updateChannelButtonState;
  window.setPdcMeasureStatus = setPdcMeasureStatus;
  window.updateEqLabel = updateEqLabel;
  window.setChannelMinimized = setChannelMinimized;
  window.refreshChannelCompactSummary = refreshChannelCompactSummary;
  window.refreshChannelCompactSummaryImmediate = refreshChannelCompactSummaryImmediate;
  window.applyDefaultMixerChannelDensity = applyDefaultMixerChannelDensity;
  window.requestChannelHoverAssistAnchorsRefresh = requestChannelHoverAssistAnchorsRefresh;
})();
