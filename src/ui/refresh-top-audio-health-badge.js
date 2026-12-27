/**
 * AUTO-MIGRATED: refreshTopAudioHealthBadge (Fase 3)
 */
(function() {
  'use strict';

  function refreshTopAudioHealthBadge(audioHealth, lagPeak, fps = 0, hidden = false) {
    const badge = document.getElementById("topAudioHealthBadge");
    if (!badge) return;
    const health = String(audioHealth || "off");
    const peak = Number(lagPeak) || 0;
    const frames = Number(fps) || 0;
    let levelClass = "audio-health-sleep";
    let label = "Audio: --";
    if (hidden || health === "off" || health === "sleep") {
      levelClass = "audio-health-sleep";
      label = health === "off" ? "Audio: Off" : "Audio: Sleep";
    } else if (health === "clip") {
      levelClass = "audio-health-bad";
      label = "Audio: Clip";
    } else if (health === "load" || peak > 56 || (frames > 0 && frames < 42)) {
      levelClass = "audio-health-warn";
      label = "Audio: Carga";
    } else {
      levelClass = "audio-health-good";
      label = "Audio: OK";
    }
    const signature = `${label}|${levelClass}|${health}|${Math.round(peak / 3)}|${Math.round(frames)}`;
    if (signature === topAudioHealthLastSignature) return;
    topAudioHealthLastSignature = signature;
    badge.classList.remove("audio-health-good", "audio-health-warn", "audio-health-bad", "audio-health-sleep");
    badge.classList.add(levelClass);
    badge.textContent = label;
    badge.title = `Estado audio: ${health} · pico ${Math.round(peak)}ms`;
  }

  window.refreshTopAudioHealthBadge = refreshTopAudioHealthBadge;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshTopAudioHealthBadge cargado');
})();
