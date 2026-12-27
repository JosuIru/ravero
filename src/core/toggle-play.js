/**
 * AUTO-MIGRATED: togglePlay (Fase 3)
 */
(function() {
  'use strict';

  function togglePlay() {
    if (state.playing) {
      stop();
    } else {
      start();
    }
    // Actualizar botones de play en el arrangement
    const arrangementPlayBtn = document.getElementById("arrangementPlayBtn");
    if (arrangementPlayBtn) {
      arrangementPlayBtn.textContent = state.playing ? "⏸" : "▶";
      arrangementPlayBtn.classList.toggle("active", state.playing);
    }
    // Actualizar botón principal de play
    const mainPlayBtn = document.getElementById("playBtn");
    if (mainPlayBtn) {
      mainPlayBtn.textContent = state.playing ? "⏸" : "▶";
      mainPlayBtn.classList.toggle("active", state.playing);
    }
  }

  window.togglePlay = togglePlay;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] togglePlay cargado');
})();
