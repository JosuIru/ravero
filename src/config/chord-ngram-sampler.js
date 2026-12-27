/**
 * ChordNgramSampler — las progresiones armónicas «aprendidas» de cada género, CONGELADAS en una tabla.
 *
 * Hasta el 2026-12-26 este archivo bajaba assets/models/chord-ngram-v1.json (un n-grama de grados) y, al
 * cargar, sorteaba de él unas pocas progresiones por género. Desde el 2026-10-08 ese sorteo iba sembrado
 * (LEARNED_PROGRESSIONS_SEED = 20260916), así que salían SIEMPRE las mismas 171: el modelo entero solo
 * servía para volver a calcular, en cada carga, una lista fija. Nadie más lo consultaba.
 *
 * Ahora la lista va escrita aquí y el modelo no se publica ni se descarga. Por qué: el corpus del que salía
 * el modelo mezcla fuentes de licencia clara (ChoCo, CC BY 4.0) con Chordonomicon, cuya licencia no está
 * aclarada y que sus autores han retirado (PROVENANCE.md, «Corpus de los modelos»). Con la tabla, Ravero
 * compone exactamente lo mismo y deja de repartir estadísticas sacadas de esa fuente. Lo que queda son
 * progresiones de 4 y 8 grados, sin título, tonalidad ni canción. Contra el corpus de antes de añadir
 * Chordonomicon: 130 de las 171 están en las fuentes de licencia clara (121 como pasaje seguido, 9 empezando
 * por otro acorde de la misma rueda), 40 no están en ninguna fuente (las armó el sorteo y las pulió
 * chord-fitness.js) y una sola, de psytrance (I-biii_dim-iii-ii), aparecía solo en lo que vino de allí:
 * se cambió por la rueda frigia de las semillas de psytrance escritas a mano (i-bII-bVII-i), que es además
 * la que le toca a ese estilo. Y dos de las que armó el sorteo (una de metal, una de latin) llevaban un
 * tramo de cuatro acordes que solo estaba en Chordonomicon: se cambiaron por progresiones del corpus limpio
 * de su propio género. En la tabla ya no queda ninguna progresión, ni tramo de cuatro acordes, que exista
 * solo en Chordonomicon; las 38 que no vienen de ninguna fuente tienen todos sus tramos en las limpias
 * (de cuatro acordes o, donde no, de tres).
 *
 * Inyecta las progresiones en:
 *   - window.HarmonyEngine.progressions (motor armónico), con las claves learned_<género>_<n> de siempre
 *   - <select id="harmonyProgression"> (interfaz)
 *   - window.AUTO_COMPOSER_HARMONY_PROFILES[género].progressions (el pool del compositor)
 *
 * Apagado: window.USE_LEARNED_PROGRESSIONS = false.
 * Para cambiar la armonía de un género no se toca esta tabla a ciegas: es la foto de lo que sonaba el
 * 2026-12-26 (el orden de géneros y de filas es el de entonces, y de él dependen las claves).
 */
(function() {
  'use strict';

  const MAX_INJECTION_ATTEMPTS = 80;
  const INJECTION_POLL_MS = 75;

  // Cada fila es una progresión en grados, separados por guiones, en el orden en que se registraban.
  const PROGRESIONES_CONGELADAS = {
    rock: ['I-bVI-V-i-v-i-iv-V', 'II-V-ii-vi-iii-IV-I-bVII', 'I-IV-i-IV-i-ii-V-v'],
    hardrock: ['i-i-bVI-bVII-i-bVII-IV-V', 'bVII-IV-I-IV-V-IV-I-IV', 'I-bVII-IV-V-I-I-bVII-IV'],
    metal: ['i-bIII-bVII-iv-i-bIII-bVII-v', 'I-II-I-V-bVII-bIII-i-IV', 'i-bIII-iv-v-bVI-bVII-bIII-II', 'IV-i-bIII-V-bIII-bVII-v-bVI'],
    punk: ['IV-bII-I-V-VI-V-IV-bvii', 'V-IV-V-vi-iii-II-I-iii', 'bIII-V-bVI-IV-bVI-bIII-II-bVII'],
    house: ['III-i-V-ii', 'IV-v-bVI-i', 'IV-V-ii-I', 'IV-v-IV-i', 'V-I-IV-I'],
    techno: ['I-V-II-iii', 'vi-V-I-II', 'v-bVII-I-ii', 'bvii-iv-I-II', 'II-iii-bIII-I'],
    industrial: ['i-bII-i-iv', 'i-iv-bVI-V', 'i-bVII-bVI-v', 'i-v-bVI-V', 'i-VII-iv-v'],
    trance: ['I-V-IV-V', 'V-bIII-II-I', 'bIII-IV-bIII-bVII', 'I-v-bIII-IV', 'bIII-IV-i-bVII', 'iii-I-V-II'],
    goa: ['i-bVI-i-bVII', 'v-bVII-i-bII', 'i-bVI-bVII-V', 'i-bVII-bVI-bII', 'i-bII-i-bVII', 'i-bII-iv-V'],
    drumandbass: ['IV-i-bIII-bVII', 'i-bIII-IV-v', 'I-ii-I-bVII', 'ii-I-bVII-bVI', 'IV-V-vi-I'],
    trap: ['i-bII-bVII-bVI', 'i-v-iv-bVII', 'i-v-iv-V', 'bVII-bVI-i-iv', 'i-VII-VI-v'],
    dubstep: ['i-bVII-bIII-iv', 'bVI-i-bVII-bIII', 'I-V-bIII-bVII', 'iii-IV-V-vi', 'ii-bIII-IV-v'],
    lofi: ['IV-iii-V-I', 'V-I-bii-ii', 'I-ii-I-V', 'I-IV-ii-V', 'I-bii-ii-V'],
    ambient: ['IV-I-bIII-bVII', 'I-ii-V-IV', 'I-bVI-V-IV', 'V-I-V-IV'],
    reggae: ['V-I-bII-II', 'I-V-II-III', 'IV-bIII-v-i'],
    ska: ['VI-VII-I-V', 'V-I-II-I', 'I-iii-II-V'],
    pop: ['I-iii-ii-V-I-IV-I-IV', 'I-iv-ii-V-I-ii-vi-V', 'III-VI-ii-V-I-vi-II-V'],
    dark: ['iv-i-bVI-i', 'i-bVII-bIII-bVI', 'i-bII-bVI-V', 'i-iv-i-v', 'i-iv-VI-VII'],
    mixed: ['ii-I-V-vi', 'ii-V-I-vi', 'vi-IV-I-V'],
    arabic: ['i-iv-bII-V', 'i-V-i-bII', 'i-VII-VI-bII', 'i-VII-VI-V', 'i-VII-i-bII'],
    jazz: ['bVI-iii-ii-V-I-IV-bVII-bIII', 'I-IV-iii-IV-iv-I-iv-V', 'I-bVII-I-IV-iii-VI-ii-V', 'VI-bVI-V-bVI-V-I-vi-ii', 'II-ii-iv-V-I-IV-i-vi'],
    funk: ['V-IV-V-bIII-IV-i-bIII-II', 'II-I-II-V-bIII-I-II-vi', 'I-II-V-I-IV-v-i-v', 'II-v-bIII-i-bVII-bVI-v-iv'],
    blues: ['IV-i-v-i', 'V-IV-V-I', 'I-V-I-IV', 'V-IV-I-II'],
    afrobeats: ['II-I-II-I', 'V-I-iii-II', 'IV-bIII-ii-I', 'V-bVI-I-ii'],
    reggaeton: ['i-iv-VI-V', 'i-bVII-VI-V', 'i-VI-iv-V', 'i-VI-VII-i'],
    synthwave: ['I-II-III-V', 'bIII-IV-i-v', 'VI-II-I-V', 'I-II-V-iii', 'II-bIII-V-I'],
    hiphop: ['V-I-bIII-ii', 'i-v-iv-bIII', 'IV-I-bVII-bIII', 'I-V-iii-II'],
    drill: ['i-V-i-i', 'i-III-i-V', 'i-i-bII-i', 'i-bVI-i-V'],
    chillout: ['I-v-I-IV', 'ii-V-I-IV', 'I-V-IV-v', 'I-V-II-I'],
    deephouse: ['bIII-V-i-bVII', 'I-V-II-vi', 'i-bIII-ii-V', 'vi-V-I-IV', 'V-II-iii-I'],
    techhouse: ['ii-I-IV-vi', 'I-II-V-IV', 'i-IV-bVI-V', 'I-V-II-V', 'ii-vi-V-IV'],
    acid: ['i-iv-i-bVII', 'i-i-bVII-i', 'i-bVII-i-bVI', 'i-i-i-bVI', 'bVI-i-i-i'],
    psytrance: ['i-bII-bVII-i', 'v-iv-bVII-i', 'v-i-iv-v', 'iv-I-V-I', 'V-II-bIII-II'],
    hardcore: ['i-i-iv-V', 'i-i-bVI-V', 'i-i-bVI-bVII'],
    hardtechno: ['i-bII-i-i', 'i-iv-bII-i', 'i-i-iv-bII', 'i-i-i-bII'],
    soul: ['IV-V-I-V-IV-I-v-I', 'I-vi-iv-bIII-i-v-iv-v', 'V-i-iv-v-bIII-IV-v-i', 'I-V-vi-V-IV-I-ii-V', 'IV-#iv-i-V-i-iv-v-i'],
    latin: ['i-v-bIII-bVII-I-II-VI-VII', 'IV-V-I-IV-bVII-v-bIII-i', 'bVII-I-IV-bVII-bIII-i-bVI-bIII', 'i-IV-v-IV-iv-V-i-iv', 'iv-i-V-i-iv-i-V-i'],
    salsa: ['V-i-iii-iv-bVII-bIII-I-II', 'iv-bVII-bIII-IV-i-IV-bVII-I', 'I-ii-VI-v-VI-I-II-V', 'I-II-I-v-I-IV-V-bVI', 'bVI-V-bVI-V-i-iv-ii_dim-V'],
    bossanova: ['i-IV-bIII-II-V-v_dim-I-IV', 'I-V-I-V-vi-v-vi-v', 'I-IV-II-V-IV-V-IV-bVII', 'bVI-iv-bVII-V-i-vi-bVII-bIII', 'i-bVI-bIII-v-II-V-I-V'],
  };

  const state = {
    injected: false,
    injectedKeys: []
  };

  function sequenceFingerprint(sequence) {
    return Array.isArray(sequence) ? sequence.join('-') : '';
  }

  function registerProgression(harmonyEngine, progressionSelect, harmonyProfiles, genreKey, sequence, index) {
    const fingerprint = sequenceFingerprint(sequence);
    const progressionKey = `learned_${genreKey}_${index + 1}`;

    harmonyEngine.progressions[progressionKey] = sequence.slice();

    if (progressionSelect) {
      const alreadyHasOption = Array.from(progressionSelect.options).some((option) => option.value === progressionKey);
      if (!alreadyHasOption) {
        const option = document.createElement('option');
        option.value = progressionKey;
        option.textContent = `Aprendida ${typeof window.nombreVisibleDeGenero === "function" ? window.nombreVisibleDeGenero(genreKey) : genreKey} (${fingerprint})`;
        option.dataset.learned = 'true';
        progressionSelect.appendChild(option);
      }
    }

    const profile = harmonyProfiles[genreKey];
    if (profile && Array.isArray(profile.progressions) && !profile.progressions.includes(fingerprint)) {
      profile.progressions.push(fingerprint);
    }

    return progressionKey;
  }

  function canInject() {
    return Boolean(
      window.HarmonyEngine && window.HarmonyEngine.progressions &&
      window.AUTO_COMPOSER_HARMONY_PROFILES &&
      document.getElementById('harmonyProgression')
    );
  }

  function injectLearnedProgressions() {
    if (state.injected) return state.injectedKeys;
    if (window.USE_LEARNED_PROGRESSIONS === false) {
      console.log('[ChordNgramSampler] Inyeccion desactivada (window.USE_LEARNED_PROGRESSIONS === false)');
      return [];
    }
    if (!canInject()) return null;

    const progressionSelect = document.getElementById('harmonyProgression');
    const harmonyProfiles = window.AUTO_COMPOSER_HARMONY_PROFILES;
    const harmonyEngine = window.HarmonyEngine;
    const injectedKeys = [];

    for (const genreKey of Object.keys(PROGRESIONES_CONGELADAS)) {
      // Sin perfil armónico el género no tiene pool donde dejarlas (auto-composer.js lo explica).
      if (!harmonyProfiles[genreKey]) continue;
      PROGRESIONES_CONGELADAS[genreKey].forEach((fingerprint, index) => {
        injectedKeys.push(registerProgression(harmonyEngine, progressionSelect, harmonyProfiles, genreKey, fingerprint.split('-'), index));
      });
    }

    state.injected = true;
    state.injectedKeys = injectedKeys;
    console.log(`[ChordNgramSampler] Inyectadas ${injectedKeys.length} progresiones aprendidas en ${Object.keys(PROGRESIONES_CONGELADAS).length} generos`);
    return injectedKeys;
  }

  function waitAndInject() {
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      if (canInject()) {
        clearInterval(timer);
        injectLearnedProgressions();
      } else if (attempts >= MAX_INJECTION_ATTEMPTS) {
        clearInterval(timer);
        console.warn('[ChordNgramSampler] Timeout esperando a HarmonyEngine / auto-composer / select. Sin inyeccion.');
      }
    }, INJECTION_POLL_MS);
  }

  function init() {
    if (window.SYMBOLIC_SAMPLERS_ENABLED === false) {
      console.log('[ChordNgramSampler] Desactivado por flag.');
      return;
    }
    // Sigue entrando por la cola de modelos, como cuando había que bajar uno: así las progresiones llegan al
    // pool en el mismo momento que antes y la primera canción de una sesión no cambia.
    window.scheduleModelLoad(() => {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', waitAndInject, { once: true });
      } else {
        waitAndInject();
      }
    });
  }

  // `load` e `isReady` se conservan porque Motor.preparar y las varas esperan a los cuatro muestreadores por igual.
  window.ChordNgramSampler = {
    load: () => Promise.resolve(PROGRESIONES_CONGELADAS),
    isReady: () => true,
    injectLearnedProgressions,
    getInjectedKeys: () => state.injectedKeys.slice()
  };

  init();
})();
