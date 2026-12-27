// Conversores de unidades (audio/color) puros. Migrados del monolito app.js (lote 11).
// Consumidos por src/core/get-master-meter-stats.js (ampToDb),
// src/ui/update-master-meter-ui.js (meterDbToPercent) y
// src/autocomposer/randomize-sonify-pro.js (hslStringToHex).
(function () {
  "use strict";

  // Amplitud lineal (0..1) a decibelios; piso de -120 dB para silencio/no finitos.
  function ampToDb(value) {
    if (!Number.isFinite(value) || value <= 0.000001) return -120;
    return 20 * Math.log10(value);
  }

  // dB del medidor a fracción 0..1 sobre el rango visible [-60, +3] dB.
  function meterDbToPercent(db) {
    const min = -60;
    const max = 3;
    const normalized = (Math.max(min, Math.min(max, db)) - min) / (max - min);
    return Math.max(0, Math.min(1, normalized));
  }

  // Resuelve cualquier color CSS (incl. hsl()) a hex usándo el motor del navegador.
  function hslStringToHex(hsl) {
    const temp = document.createElement("div");
    temp.style.color = hsl;
    document.body.appendChild(temp);
    const computed = getComputedStyle(temp).color;
    document.body.removeChild(temp);
    const match = computed.match(/\d+/g);
    if (!match || match.length < 3) return "#3a6cff";
    const r = Number(match[0]).toString(16).padStart(2, "0");
    const g = Number(match[1]).toString(16).padStart(2, "0");
    const b = Number(match[2]).toString(16).padStart(2, "0");
    return `#${r}${g}${b}`;
  }

  window.ampToDb = ampToDb;
  window.meterDbToPercent = meterDbToPercent;
  window.hslStringToHex = hslStringToHex;
})();
