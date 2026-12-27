/**
 * AUTO-MIGRATED: applyBpm (Fase 3)
 */
(function() {
  'use strict';

  // `exacto` (2026-10-08, «tocar encima»): con dos decimales (una grabación no tiene corrección continua: 0,05 BPM de
  // redondeo eran 30-50 ms de deriva por minuto a 60-90 BPM). Para seguir un tema que suena, 0,4 BPM de
  // redondeo son ~200 ms de desfase por minuto. La interfaz sigue enseñando el entero.
  function applyBpm(nextBpm, opciones) {
    const pedido = Number(nextBpm) || 120;
    const bpm = clamp(opciones && opciones.exacto ? Math.round(pedido * 100) / 100 : Math.round(pedido), (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200));   // techo por cara (auto-composer.js)
    state.bpm = bpm;
  
    const tempoEl = document.getElementById("tempo");
    const tempoValueEl = document.getElementById("tempoValue");
    const hubBpmInputEl = document.getElementById("hubBpmInput");
    if (tempoEl) tempoEl.value = String(Math.round(bpm));
    if (tempoValueEl) tempoValueEl.textContent = String(Math.round(bpm));
    if (hubBpmInputEl) hubBpmInputEl.value = String(Math.round(bpm));
  
    if (typeof ArrangementHub !== "undefined" && typeof ArrangementHub.setBpm === "function") {
      ArrangementHub.setBpm(bpm);
    }
  
    if (typeof TransportSubsystem !== "undefined" && typeof TransportSubsystem.setBpm === "function") {
      TransportSubsystem.setBpm(bpm);
    }
    // El transporte redondea a entero al sincronizar: en modo exacto, el decimal se repone aquí.
    if (opciones && opciones.exacto) state.bpm = bpm;
  }

  window.applyBpm = applyBpm;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyBpm cargado');
})();
