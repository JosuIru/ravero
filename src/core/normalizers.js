// Normalizadores/validadores de valores de AutoDJ, autocomposer y bancos.
// Migrados del monolito app.js (lote 20). Deps: globals/consts top-level
// (AUTO_DJ_RIFF_INTENSITY_LEVELS, AUTO_DJ_GENRE_FIDELITY_MODES, INSTRUMENT_SAMPLER_BANKS,
// INSTRUMENT_REAL_SAMPLER_BANKS, state). Muy consumidos por src/ (autodj/ui/autocomposer).
(function () {
  "use strict";

  function normalizeAutoComposerSongLengthBars(value) {
    const raw = typeof value === "string" ? value.trim().toLowerCase() : value;
    if (raw === "auto") return "auto";
    const n = Math.round(Number(raw));
    // El trance pide tiempo (11-02, «hipnótica de verdad»): 192 compases, unos 5 minutos y medio. Este es el único tope del largo:
    // los demás lectores pasan por aquí. Los 32 de una prueba corta se respetan.
    if (n !== 32 && String(window.state?.autoComposerGenre || '').toLowerCase() === 'trance') return 192;
    return [32, 64, 96].includes(n) ? n : "auto";
  }

  function isInstrumentSamplerBankKey(key) {
    const value = String(key || "none");
    if (value === "none") return true;
    if (Object.prototype.hasOwnProperty.call(INSTRUMENT_SAMPLER_BANKS, value)) return true;
    if (Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, value)) return true;
    return false;
  }

  function isBassLikeTrack(trackId = "", instrumentId = "") {
    const haystack = `${String(trackId || "").toLowerCase()} ${String(instrumentId || "").toLowerCase()}`;
    return /(bass|sub|808|reese)/.test(haystack);
  }

  function normalizeAutoDjRiffIntensity(value) {
    const next = String(value || "medium").toLowerCase();
    return AUTO_DJ_RIFF_INTENSITY_LEVELS.includes(next) ? next : "medium";
  }

  function normalizeAutoDjSetAutoMode(mode = state.autoDjSetAutoMode) {
    const key = String(mode || "balanced").toLowerCase();
    return ["conservative", "balanced", "aggressive", "manual"].includes(key) ? key : "balanced";
  }

  function normalizeAutoDjGenreFidelity(mode = state.autoComposerGenreFidelity) {
    const key = String(mode || "strict").toLowerCase();
    return AUTO_DJ_GENRE_FIDELITY_MODES.has(key) ? key : "strict";
  }

  // Mapea nombres cortos de banco a las claves reales de samples.
  function normalizeRealSamplerBankKey(bankKey) {
    const key = String(bankKey || "").trim().toLowerCase();
    if (key === "accordion") return "accordion-real";
    if (key === "guitar" || key === "electric-guitar") return "guitar-electric";
    if (key === "spanish-guitar" || key === "acoustic-guitar" || key === "classical-guitar") return "guitar-spanish";
    if (key === "bass" || key === "electric-bass") return "bass-electric";
    if (key === "wurlitzer") return "rhodes";
    if (key === "djembe") return "conga";
    if (key === "tabla") return "bongo";
    if (key === "choir") return "violin";
    // El SINGULAR es la clave del banco SYNTH (instrument-sampler-banks.js) y el
    // PLURAL la del banco REAL VSCO — un id 'string-ensemble' emitido como
    // instrumento caería en silencio a synth violín (heurística /string/) en vez
    // del ensemble real. Nadie lo emite hoy (verificado 2026-07-08); esta red es
    // para el primer humano que copie el singular a una receta.
    if (key === "string-ensemble" || key === "ensemble-strings") return "strings-ensemble";
    return key;
  }

  function normalizeAutoDjSimpleBars(value) {
    const next = Math.round(Number(value));
    return [4, 8, 16, 32].includes(next) ? next : 8;
  }

  function normalizeAutoDjSimpleTemplate(value) {
    const key = String(value || "auto").toLowerCase();
    return ["auto", "edm", "pop", "urban", "rock", "ambient"].includes(key) ? key : "auto";
  }

  window.normalizeAutoComposerSongLengthBars = normalizeAutoComposerSongLengthBars;
  window.isInstrumentSamplerBankKey = isInstrumentSamplerBankKey;
  window.isBassLikeTrack = isBassLikeTrack;
  window.normalizeAutoDjRiffIntensity = normalizeAutoDjRiffIntensity;
  window.normalizeAutoDjSetAutoMode = normalizeAutoDjSetAutoMode;
  window.normalizeAutoDjGenreFidelity = normalizeAutoDjGenreFidelity;
  window.normalizeRealSamplerBankKey = normalizeRealSamplerBankKey;
  window.normalizeAutoDjSimpleBars = normalizeAutoDjSimpleBars;
  window.normalizeAutoDjSimpleTemplate = normalizeAutoDjSimpleTemplate;
})();
