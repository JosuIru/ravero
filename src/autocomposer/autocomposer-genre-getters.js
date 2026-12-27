// Getters del autocomposer por género/sección (feel, acordes, bancos, low-end, voicing).
// Migrados del monolito app.js (lote 30). Deps globales: state, STEPS, consts
// (SECTION_FEEL_*, AUTO_COMPOSER_RHYTHM_VOICE_PROFILES, AUTO_COMPOSER_GENRE_BANKS,
// AUTO_COMPOSER_SECTION_REAL_BANKS, AUTO_COMPOSER_BAND_SYNTH_FALLBACK_PRESETS,
// INSTRUMENT_REAL_SAMPLER_BANKS) y funciones globales (clamp, isAutoComposerBassHeavyGenre,
// normalizeRealSamplerBankKey, getSamplerBankFallbackPreset). Consumidos por src/.
(function () {
  "use strict";

  function getAutoComposerSectionFeel(sectionName = "") {
    const name = String(sectionName || "").toLowerCase();
    if (name.includes("drop")) return SECTION_FEEL_DROP;
    if (name.includes("build")) return SECTION_FEEL_BUILD;
    if (name.includes("break")) return SECTION_FEEL_BREAK;
    if (name.includes("verse")) return SECTION_FEEL_VERSE;
    return SECTION_FEEL_LOOP;
  }

  function getAutoComposerChordModeForGenre(genreKey) {
    if (genreKey === "punk") return "power5";
    if (genreKey === "metal" || genreKey === "rock") return "power";
    if (genreKey === "reggae") return "maj7";
    if (genreKey === "ska") return "major";
    if (genreKey === "pop") return "sus2";
    return state.chordMode || "off";
  }

  function getAutoComposerLowEndGuard(genreKey = state.autoComposerGenre) {
    if (!isAutoComposerBassHeavyGenre(genreKey)) {
      return { eqLowMax: 2.4, sidechainMin: 0.18, sidechainMax: 0.72 };
    }
    return { eqLowMax: 1.4, sidechainMin: 0.3, sidechainMax: 0.62 };
  }

  function getAutoComposerDrumFillVelocityMul(track, step) {
    if (!state.autoComposerEnabled || !state.playing) return 1;
    if ((Number(state.autoComposerDrumFillAccentBarsLeft) || 0) <= 0) return 1;
    const perTrack = state.autoComposerDrumFillAccent?.[track];
    if (!Array.isArray(perTrack)) return 1;
    return clamp(Number(perTrack[step % STEPS]) || 1, 0.7, 1.35);
  }

  function getAutoComposerBandFallbackPreset(genreKey) {
    const bankFallback = getSamplerBankFallbackPreset(state.instrumentSamplerBank, genreKey);
    if (bankFallback) return bankFallback;
    const pool = AUTO_COMPOSER_BAND_SYNTH_FALLBACK_PRESETS[genreKey];
    if (Array.isArray(pool) && pool.length) return pool[0];
    return "guitar";
  }

  function getAutoComposerRhythmVoiceProfile() {
    const genreKey = Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_RHYTHM_VOICE_PROFILES, state.autoComposerGenre)
      ? state.autoComposerGenre
      : "mixed";
    // Clave virtual (ver claveGeneroVirtual): sueño tiene aquí su propio perfil de voces
    // —kick blando, hats sin metal— y llegaba siempre como 'ingravidez'.
    const claveVoces = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(AUTO_COMPOSER_RHYTHM_VOICE_PROFILES, genreKey) : genreKey;
    return AUTO_COMPOSER_RHYTHM_VOICE_PROFILES[claveVoces] || AUTO_COMPOSER_RHYTHM_VOICE_PROFILES.mixed;
  }

  function getAutoComposerPreferredRealBanks(genreKey, sectionKey, roleSpec = null) {
    const genreBanks = AUTO_COMPOSER_GENRE_BANKS[genreKey];
    const genreBanksArray = (Array.isArray(genreBanks) ? genreBanks : (genreBanks ? [genreBanks] : []))
      .map((bankKey) => normalizeRealSamplerBankKey(bankKey));
    let sectionBanks = AUTO_COMPOSER_SECTION_REAL_BANKS[genreKey]?.[sectionKey];
    // MODO SUEÑO: fuera campanas/mallets percusivos de la paleta de sección. Ver ingravidez-sleep-mode.js.
    if (typeof window.filtrarBancosSueno === 'function') sectionBanks = window.filtrarBancosSueno(sectionBanks);
    const roleBanks = (Array.isArray(roleSpec?.banks) ? roleSpec.banks : [])
      .map((bankKey) => normalizeRealSamplerBankKey(bankKey));
    const preferred = roleBanks.length
      ? roleBanks
      : ((Array.isArray(sectionBanks) && sectionBanks.length ? sectionBanks : genreBanksArray)
        .map((bankKey) => normalizeRealSamplerBankKey(bankKey)));
    return preferred.filter((bankKey) => Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, bankKey));
  }

  window.getAutoComposerSectionFeel = getAutoComposerSectionFeel;
  window.getAutoComposerChordModeForGenre = getAutoComposerChordModeForGenre;
  window.getAutoComposerLowEndGuard = getAutoComposerLowEndGuard;
  window.getAutoComposerDrumFillVelocityMul = getAutoComposerDrumFillVelocityMul;
  window.getAutoComposerBandFallbackPreset = getAutoComposerBandFallbackPreset;
  // Patrón de steps de guitarra rítmica por género (Set de índices, null si no aplica). [lote 127]
  function getAutoComposerGuitarStepPattern(genreKey) {
    if (genreKey === "punk") return new Set([0, 2, 4, 6, 8, 10, 12, 14]);
    if (genreKey === "metal") return new Set([0, 2, 3, 4, 6, 8, 10, 11, 12, 14]);
    if (genreKey === "reggae" || genreKey === "ska") return new Set([2, 6, 10, 14]);
    if (genreKey === "pop") return new Set([0, 2, 4, 8, 10, 12, 14]);
    if (genreKey === "rock") return new Set([0, 2, 4, 6, 8, 10, 12, 14]);
    return null;
  }

  window.getAutoComposerRhythmVoiceProfile = getAutoComposerRhythmVoiceProfile;
  window.getAutoComposerPreferredRealBanks = getAutoComposerPreferredRealBanks;
  window.getAutoComposerGuitarStepPattern = getAutoComposerGuitarStepPattern;
})();
