(function () {
  "use strict";

  const AUTO_DJ_SONG_FORM_PROFILES = Object.freeze({
    "festival-edm": Object.freeze({ phraseMul: 1.06, mutateMul: 0.72, fillMul: 1.08, randomMul: 0.62, styleMul: 0.74, instrumentMul: 0.82, tempoCapMobile: 0.54, tempoCapDesktop: 0.82, actionCap: 2, minStyleBonus: 5, minInstrumentBonus: 4 }),
    "deep-house-journey": Object.freeze({ phraseMul: 1.38, mutateMul: 0.46, fillMul: 0.7, randomMul: 0.34, styleMul: 0.52, instrumentMul: 0.7, tempoCapMobile: 0.38, tempoCapDesktop: 0.54, actionCap: 1, minStyleBonus: 10, minInstrumentBonus: 8 }),
    "cinematic-drop": Object.freeze({ phraseMul: 1.52, mutateMul: 0.38, fillMul: 0.78, randomMul: 0.28, styleMul: 0.48, instrumentMul: 0.66, tempoCapMobile: 0.34, tempoCapDesktop: 0.5, actionCap: 1, minStyleBonus: 12, minInstrumentBonus: 10 }),
    "techno-peak-time": Object.freeze({ phraseMul: 1.08, mutateMul: 0.8, fillMul: 1.12, randomMul: 0.58, styleMul: 0.76, instrumentMul: 0.84, tempoCapMobile: 0.56, tempoCapDesktop: 0.84, actionCap: 2, minStyleBonus: 5, minInstrumentBonus: 4 }),
    "lofi-tape": Object.freeze({ phraseMul: 1.7, mutateMul: 0.24, fillMul: 0.36, randomMul: 0.2, styleMul: 0.3, instrumentMul: 0.46, tempoCapMobile: 0.22, tempoCapDesktop: 0.34, actionCap: 1, minStyleBonus: 16, minInstrumentBonus: 13 }),
    "dnb-roller": Object.freeze({ phraseMul: 0.9, mutateMul: 0.84, fillMul: 1.16, randomMul: 0.64, styleMul: 0.78, instrumentMul: 0.88, tempoCapMobile: 0.58, tempoCapDesktop: 0.88, actionCap: 2, minStyleBonus: 4, minInstrumentBonus: 3 }),
    "warmup-set": Object.freeze({ phraseMul: 1.64, mutateMul: 0.26, fillMul: 0.44, randomMul: 0.24, styleMul: 0.34, instrumentMul: 0.5, tempoCapMobile: 0.24, tempoCapDesktop: 0.36, actionCap: 1, minStyleBonus: 15, minInstrumentBonus: 12 }),
    "prime-time-set": Object.freeze({ phraseMul: 0.98, mutateMul: 0.9, fillMul: 1.2, randomMul: 0.72, styleMul: 0.88, instrumentMul: 0.92, tempoCapMobile: 0.62, tempoCapDesktop: 0.92, actionCap: 2, minStyleBonus: 3, minInstrumentBonus: 2 }),
    "closing-set": Object.freeze({ phraseMul: 1.46, mutateMul: 0.32, fillMul: 0.56, randomMul: 0.26, styleMul: 0.42, instrumentMul: 0.58, tempoCapMobile: 0.3, tempoCapDesktop: 0.44, actionCap: 1, minStyleBonus: 13, minInstrumentBonus: 10 }),
    "rock-anthem": Object.freeze({ phraseMul: 1.32, mutateMul: 0.52, fillMul: 0.86, randomMul: 0.4, styleMul: 0.58, instrumentMul: 0.72, tempoCapMobile: 0.46, tempoCapDesktop: 0.64, actionCap: 1, minStyleBonus: 10, minInstrumentBonus: 8 }),
    "metal-breakdown": Object.freeze({ phraseMul: 1.1, mutateMul: 0.5, fillMul: 0.92, randomMul: 0.32, styleMul: 0.52, instrumentMul: 0.78, tempoCapMobile: 0.44, tempoCapDesktop: 0.62, actionCap: 1, minStyleBonus: 8, minInstrumentBonus: 7 }),
    "pop-radio": Object.freeze({ phraseMul: 1.28, mutateMul: 0.46, fillMul: 0.76, randomMul: 0.38, styleMul: 0.6, instrumentMul: 0.74, tempoCapMobile: 0.42, tempoCapDesktop: 0.6, actionCap: 1, minStyleBonus: 9, minInstrumentBonus: 7 }),
    "ska-party": Object.freeze({ phraseMul: 1.12, mutateMul: 0.62, fillMul: 0.9, randomMul: 0.48, styleMul: 0.66, instrumentMul: 0.8, tempoCapMobile: 0.46, tempoCapDesktop: 0.66, actionCap: 1, minStyleBonus: 8, minInstrumentBonus: 6 }),
    "reggae-roots": Object.freeze({ phraseMul: 1.58, mutateMul: 0.28, fillMul: 0.5, randomMul: 0.24, styleMul: 0.38, instrumentMul: 0.58, tempoCapMobile: 0.28, tempoCapDesktop: 0.42, actionCap: 1, minStyleBonus: 15, minInstrumentBonus: 12 }),
    "punk-fast": Object.freeze({ phraseMul: 0.8, mutateMul: 0.78, fillMul: 1.2, randomMul: 0.62, styleMul: 0.74, instrumentMul: 0.96, tempoCapMobile: 0.52, tempoCapDesktop: 0.78, actionCap: 2, minStyleBonus: 3, minInstrumentBonus: 2 }),
    "reggae-dub": Object.freeze({ phraseMul: 1.55, mutateMul: 0.34, fillMul: 0.52, randomMul: 0.28, styleMul: 0.42, instrumentMul: 0.62, tempoCapMobile: 0.3, tempoCapDesktop: 0.45, actionCap: 1, minStyleBonus: 14, minInstrumentBonus: 10 }),
    // Taqsim: frases largas que se desarrollan de forma continua (phraseMul alto),
    // mutación/aleatoriedad moderadas; el desarrollo lo da la ornamentación melódica
    // del MaqamMelodyGenerator, no saltos de patrón.
    "arabic-journey": Object.freeze({ phraseMul: 1.5, mutateMul: 0.5, fillMul: 0.6, randomMul: 0.5, styleMul: 0.4, instrumentMul: 0.55, tempoCapMobile: 0.4, tempoCapDesktop: 0.6, actionCap: 1, minStyleBonus: 6, minInstrumentBonus: 5 }),
    classic: Object.freeze({ phraseMul: 1.28, mutateMul: 0.55, fillMul: 0.8, randomMul: 0.44, styleMul: 0.58, instrumentMul: 0.78, tempoCapMobile: 0.42, tempoCapDesktop: 0.62, actionCap: 1, minStyleBonus: 9, minInstrumentBonus: 7 }),
    auto: Object.freeze({ phraseMul: 1, mutateMul: 1, fillMul: 1, randomMul: 1, styleMul: 1, instrumentMul: 1, tempoCapMobile: 0.55, tempoCapDesktop: 0.8, actionCap: 2, minStyleBonus: 0, minInstrumentBonus: 0 }),
  });

  function getSongFormProfile(songForm) {
    const key = String(songForm || "auto");
    return AUTO_DJ_SONG_FORM_PROFILES[key] || AUTO_DJ_SONG_FORM_PROFILES.auto;
  }

  window.AutoDjSongFormProfiles = Object.freeze({
    profiles: AUTO_DJ_SONG_FORM_PROFILES,
    getSongFormProfile,
  });
})();
