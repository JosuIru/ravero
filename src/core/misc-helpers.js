/**
 * Helpers varios autocontenidos migrados de app.js 2026-06-17 (desmontaje del monolito).
 * Dependen de globals: window.* / state / UI_TIER_ORDER / PIANO_KEYMAPS (window) y
 * AUTO_COMPOSER_BASS_HEAVY_GENRES (const top-level de app.js).
 */
(function() {
  'use strict';

  function isSecureMediaContext() {
    return window.isSecureContext || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  }

  function getMacroStepIndex() {
    return state.playing ? state.step : 0;
  }

  function getUiTierRank(value) {
    return Number(UI_TIER_ORDER[value] ?? UI_TIER_ORDER.advanced);
  }

  function getActivePianoKeymap() {
    return PIANO_KEYMAPS[state.instrumentKeyboardMap] || PIANO_KEYMAPS.classic;
  }

  function isAutoComposerBassHeavyGenre(genreKey = state.autoComposerGenre) {
    return AUTO_COMPOSER_BASS_HEAVY_GENRES.has(String(genreKey || "").toLowerCase());
  }

  // --- Migrados en lote 19 ---

  // ID de tecla de piano a partir del número MIDI.
  function noteIdFromMidi(midi) {
    return `midi-${midi}`;
  }

  // Letra de tecla mapeada a un semitono (o "?" si no hay mapeo).
  function getPianoLabelForSemitone(semitone) {
    const map = getActivePianoKeymap();
    const found = Object.entries(map).find(([, mappedSemitone]) => mappedSemitone === semitone);
    if (!found) return "?";
    return found[0].toUpperCase();
  }

  // Clave de subestilo del autocomposer → etiqueta legible.
  function styleLabelFromKey(styleKey) {
    if (styleKey === "hardTechno") return "hard techno";
    if (styleKey === "electro") return "electro pro";
    if (styleKey === "acidGoa") return "acid goa";
    if (styleKey === "ritualDrone") return "ritual drone";
    return styleKey.toLowerCase();
  }

  // Elemento aleatorio de una lista (fallback si vacía/no-array).
  function pickRandomEntry(list, fallback = null) {
    if (!Array.isArray(list) || list.length === 0) return fallback;
    return list[Math.floor(Math.random() * list.length)] ?? fallback;
  }

  // Entrada de PIANO_LAYOUT mapeada a una tecla del teclado (o null). [lote 22]
  function getPianoMappedEntryFromKey(key) {
    const semitone = getActivePianoKeymap()[key];
    if (!Number.isFinite(semitone)) return null;
    return PIANO_LAYOUT.find((entry) => entry.semitone === semitone) || null;
  }

  window.isSecureMediaContext = isSecureMediaContext;
  window.getMacroStepIndex = getMacroStepIndex;
  window.getUiTierRank = getUiTierRank;
  window.getActivePianoKeymap = getActivePianoKeymap;
  window.isAutoComposerBassHeavyGenre = isAutoComposerBassHeavyGenre;
  window.noteIdFromMidi = noteIdFromMidi;
  window.getPianoLabelForSemitone = getPianoLabelForSemitone;
  window.styleLabelFromKey = styleLabelFromKey;
  window.pickRandomEntry = pickRandomEntry;
  window.getPianoMappedEntryFromKey = getPianoMappedEntryFromKey;
})();
