// Resolvers de género/preset/forma de canción del autocomposer/AutoDJ. Migrados del
// monolito app.js (lote 32). Deps globales/consts: REAL_INSTRUMENT_PRESET_ALIASES,
// REAL_INSTRUMENT_PLAY_PRESETS, AUTO_COMPOSER_RANDOM_GENRES, AUTO_COMPOSER_VALID_SONG_FORM_IDS,
// AUTO_DJ_SONG_PHRASE_FORMS, state. Consumidos por src/.
(function () {
  "use strict";

  // Clave canónica de preset de instrumento real (alias o match exacto normalizado), o "".
  function resolveRealInstrumentPresetKeyStrict(presetKey) {
    const normalized = String(presetKey || "").toLowerCase().replace(/[\s_-]+/g, "");
    if (!normalized) return "";
    if (REAL_INSTRUMENT_PRESET_ALIASES[normalized]) return REAL_INSTRUMENT_PRESET_ALIASES[normalized];
    const exactKey = Object.keys(REAL_INSTRUMENT_PLAY_PRESETS).find(
      (key) => key.toLowerCase().replace(/[\s_-]+/g, "") === normalized,
    );
    return exactKey || "";
  }

  // Resuelve "auto"/vacío a un género aleatorio; si no, lo devuelve tal cual.
  // El sorteo pasa por la política del modo honesto (móvil de gama baja): los
  // géneros que esa dieta deja rotos no entran (honest-mode-genre-policy.js).
  function resolveAutoComposerGenre(genreKey) {
    if (genreKey === "auto" || !genreKey) {
      const randomPool = window.filterGenresForHonestMode(AUTO_COMPOSER_RANDOM_GENRES);
      return randomPool[Math.floor(Math.random() * randomPool.length)];   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): género «auto»: sorteo de sesión
    }
    return genreKey;
  }

  // Patrón de frase (AABA/ABAC/ABCB/ABBA) según forma de canción y género.
  function getAutoComposerSongPhrasePattern(songForm, genreKey) {
    const form = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(songForm) ? songForm : "auto";
    const genre = String(genreKey || "mixed").toLowerCase();
    if (form === "pop-radio" || form === "classic" || genre === "pop") return AUTO_DJ_SONG_PHRASE_FORMS.AABA;
    if (form === "cinematic-drop" || form === "deep-house-journey" || genre === "ambient" || genre === "synthwave") return AUTO_DJ_SONG_PHRASE_FORMS.ABAC;
    if (form === "techno-peak-time" || form === "dnb-roller" || genre === "techno" || genre === "drumandbass") return AUTO_DJ_SONG_PHRASE_FORMS.ABCB;
    if (genre === "rock" || genre === "punk" || genre === "metal") return AUTO_DJ_SONG_PHRASE_FORMS.ABBA;
    return AUTO_DJ_SONG_PHRASE_FORMS.AABA;
  }

  // Fase del set (warmup/prime/closing/"") inferida de la forma de canción.
  function getAutoDjCurrentPhaseFromSongForm(songForm = state.autoComposerSongForm) {
    const form = String(songForm || "auto");
    if (form === "warmup-set" || form === "lofi-tape" || form === "deep-house-journey") return "warmup";
    if (form === "prime-time-set" || form === "festival-edm" || form === "techno-peak-time" || form === "dnb-roller") return "prime";
    if (form === "closing-set" || form === "cinematic-drop" || form === "reggae-dub" || form === "reggae-roots") return "closing";
    return "";
  }

  // Avanza a la siguiente forma de canción del orden definido y emite estado. [lote 36]
  function cycleAutoComposerSongForm() {
    const current = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : "auto";
    const idx = AUTO_COMPOSER_SONG_FORM_ORDER.indexOf(current);
    const next = AUTO_COMPOSER_SONG_FORM_ORDER[(idx + 1) % AUTO_COMPOSER_SONG_FORM_ORDER.length];
    setAutoComposerSongForm(next, { emitStatus: true });
  }

  window.resolveRealInstrumentPresetKeyStrict = resolveRealInstrumentPresetKeyStrict;
  window.resolveAutoComposerGenre = resolveAutoComposerGenre;
  window.getAutoComposerSongPhrasePattern = getAutoComposerSongPhrasePattern;
  window.getAutoDjCurrentPhaseFromSongForm = getAutoDjCurrentPhaseFromSongForm;
  window.cycleAutoComposerSongForm = cycleAutoComposerSongForm;
})();
