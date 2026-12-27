/**
 * Helpers del instrumento Sawblade: buffer de ruido + sincronización de readouts/UI.
 * Migrado del monolito app.js (lote 44).
 *
 * Dependencias globales (permanecen en app.js, accesibles por el entorno léxico
 * global compartido):
 *   - sawBladeNoiseBufferCache (Map, se muta) y sawBladeState (objeto de estado).
 */
(function () {
  "use strict";

  function createSawBladeNoiseBuffer(ctx) {
    const duration = 2;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function getSawBladeNoiseBuffer(ctx) {
    const key = String(ctx.sampleRate);
    if (!sawBladeNoiseBufferCache.has(key)) {
      sawBladeNoiseBufferCache.set(key, createSawBladeNoiseBuffer(ctx));
    }
    return sawBladeNoiseBufferCache.get(key);
  }

  function updateSawBladeReadout() {
    const pitchEl = sawBladeState.pitchEl || document.getElementById("sawbladePitch");
    const pressureEl = sawBladeState.pressureEl || document.getElementById("sawbladePressure");
    if (pitchEl) pitchEl.textContent = `Pitch: ${Math.round(sawBladeState.currentFreq)} Hz`;
    if (pressureEl) pressureEl.textContent = `Presion: ${Math.round(sawBladeState.currentPressure * 100)}%`;
  }

  function refreshSawBladeMalletPresetSelect() {
    const select = document.getElementById("sawbladeMalletPreset");
    if (!select) return;
    select.value = sawBladeState.malletPreset || "custom";
  }

  function refreshSawBladeInfiniteButton() {
    const btn = document.getElementById("sawbladeInfiniteBtn");
    if (!btn) return;
    btn.textContent = sawBladeState.edgeInfinite ? "Borde infinito activo" : "Borde infinito inactivo";
    btn.classList.toggle("active", sawBladeState.edgeInfinite);
  }

  window.createSawBladeNoiseBuffer = createSawBladeNoiseBuffer;
  window.getSawBladeNoiseBuffer = getSawBladeNoiseBuffer;
  window.updateSawBladeReadout = updateSawBladeReadout;
  window.refreshSawBladeMalletPresetSelect = refreshSawBladeMalletPresetSelect;
  window.refreshSawBladeInfiniteButton = refreshSawBladeInfiniteButton;
})();
