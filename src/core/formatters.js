// Formateadores de texto puros. Migrados del monolito app.js (lote 17).
// Cada uno lo consume algún módulo de src/ (guide/song/autodj/instrument status).
(function () {
  "use strict";

  // ms → "MM:SS" (con relleno de ceros).
  function formatGuideTime(ms) {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  // Segundos con 2 decimales; "0.00" si no es finito.
  function formatSongSeconds(value) {
    if (!Number.isFinite(value)) return "0.00";
    return value.toFixed(2);
  }

  // Clave de género ("drum_and-bass") → etiqueta legible ("Drum And Bass").
  function formatAutoDjGenreLabel(genreKey) {
    // "sueno" es género virtual (ingravidez para dormir): etiqueta con ñ + luna.
    if (genreKey === "sueno") return "Sueño 😴";
    // La tabla de nombres visibles («Drum & Bass», «Hip-Hop», «R&B»…) manda; si no conoce el género, el formato de siempre.
    const clave = String(genreKey || "").toLowerCase();
    const nombreVisible = typeof window.nombreVisibleDeGenero === "function" ? window.nombreVisibleDeGenero(clave) : null;
    if (nombreVisible && nombreVisible !== clave.charAt(0).toUpperCase() + clave.slice(1)) return nombreVisible;
    return String(genreKey || "")
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (match) => match.toUpperCase());
  }

  // Colapsa espacios y trunca con elipsis a maxLen caracteres.
  function compactStatusText(text, maxLen = 46) {
    const value = String(text || "").replace(/\s+/g, " ").trim();
    if (!value) return "";
    if (value.length <= maxLen) return value;
    return `${value.slice(0, Math.max(8, maxLen - 1)).trimEnd()}…`;
  }

  window.formatGuideTime = formatGuideTime;
  window.formatSongSeconds = formatSongSeconds;
  window.formatAutoDjGenreLabel = formatAutoDjGenreLabel;
  window.compactStatusText = compactStatusText;
})();
