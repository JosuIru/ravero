/**
 * AUTO-COMPOSER — Genre Phrase Profile (Fase 1) · app.js:10115
 * Inicializa bars, livePhraseBars y songForm por genero si estan en "auto".
 */
(function() {
  'use strict';

  function applyAutoComposerGenrePhraseProfile(genreKey) {
    const state = window.state || {};
    const PHRASE_PROFILES = window.AUTO_COMPOSER_GENRE_PHRASE_PROFILE || {};
    const VALID_SONG_FORMS = window.AUTO_COMPOSER_VALID_SONG_FORM_IDS || new Set(['auto']);
    const normalizeSongLength = window.normalizeAutoComposerSongLengthBars || ((v) => v);

    const profile = PHRASE_PROFILES[genreKey];
    if (!profile) return;
    const bars = Math.max(4, Math.min(32, Number(profile.bars) || 8));
    const livePhraseBars = [4, 8, 16, 32, 64].includes(Number(profile.livePhraseBars)) ? Number(profile.livePhraseBars) : 16;
    if ((Number(state.autoComposerBars) || 4) <= 4) state.autoComposerBars = bars;
    if ((Number(state.autoComposerLivePhraseBars) || 8) <= 8) state.autoComposerLivePhraseBars = livePhraseBars;
    if (state.autoComposerSongLengthBars === 'auto' || normalizeSongLength(state.autoComposerSongLengthBars) === 'auto') {
      state.autoComposerSongLengthBars = normalizeSongLength(profile.songLengthBars);
    }
    if (state.autoComposerSongForm === 'auto' && VALID_SONG_FORMS.has(profile.songForm)) {
      state.autoComposerSongForm = profile.songForm;
      state.__songFormOrigen = 'perfil';
    }
    // LAS FORMAS EXISTÍAN Y NADIE LAS PEDÍA (2026-09-08, el usuario: "todas las canciones
    // funcionan igual", "falla el éxtasis"). get-macro-phase-profile tiene ocho formas con
    // perfil propio (festival-edm: breakdown ANTES del drop y drop del 22 %; deep-house-journey:
    // dos drops; techno-peak-time: groove largo…) y ningún perfil de género traía `songForm`,
    // así que todo iba con la plantilla genérica. Aquí se asigna por familia, y en las de club
    // se alterna por canción para que dos seguidas no tengan la misma silueta. La elección
    // manual del usuario (set-song-form) manda.
    aplicarFormaAutomatica(genreKey, state);
    const barsInput = document.getElementById('autoComposerBars');
    if (barsInput) barsInput.value = String(state.autoComposerBars);
    const liveBarsInput = document.getElementById('autoComposerLivePhraseBars');
    if (liveBarsInput) liveBarsInput.value = String(state.autoComposerLivePhraseBars);
    const songLenInput = document.getElementById('autoComposerSongLength') || document.getElementById('autoComposerSongLengthBars');
    if (songLenInput) songLenInput.value = String(state.autoComposerSongLengthBars);
    const songFormInput = document.getElementById('autoComposerSongForm');
    if (songFormInput && VALID_SONG_FORMS.has(state.autoComposerSongForm)) songFormInput.value = state.autoComposerSongForm;
  }

  // TRES SILUETAS NUEVAS repartidas aquí (2026-09-15): `sin-respiro` a los hipnóticos que no
  // se cortan (techno, hardtechno, industrial, minimal, dark, techhouse), `corte-temprano` al
  // breakbeat y al garage —donde el false start es idioma— y `doble-caida` a los géneros de
  // drop (edm, dubstep, trance, psytrance, gabber, hardcore). No es decoración: techno,
  // hardtechno, industrial y dark tenían UNA SOLA forma, así que todas sus canciones salían
  // con la misma silueta y el mismo hueco en el mismo sitio. Ver get-macro-phase-profile.
  const FORMAS_POR_GENERO = {
    house: ['deep-house-journey', 'festival-edm', 'corte-temprano'], deephouse: ['deep-house-journey', 'warmup-set'], techhouse: ['deep-house-journey', 'techno-peak-time', 'sin-respiro'],
    trance: ['festival-edm', 'deep-house-journey', 'doble-caida'], edm: ['festival-edm', 'prime-time-set', 'doble-caida'], psytrance: ['auto', 'festival-edm', 'doble-caida'], goa: window.GOA_FORMA_DE_VIAJE === false ? ['auto', 'festival-edm'] : ['auto', 'deep-house-journey'],   // 'auto' = su arco psy build→breakdown→drop, no la silueta de techno
    // TECHNO: `sin-respiro` FUERA (2026-09-15, el usuario lo oyó: se hacía largo) y en su sitio
    // `corte-temprano`. La diferencia es que el respiro sigue habiéndolo —que era lo que
    // faltaba— pero cae al 28 % en vez de al 54 %: la expectativa cambia sin cambiarle el
    // carácter al género. sin-respiro sigue en hardtechno, industrial, minimal, dark y
    // techhouse, donde el machaque sin pausa sí es su idioma.
    // + warmup-set y doble-caida (2026-10-05, usuario: "sigue siendo todo el rato la misma canción con distintos
    // sonidos"; medido: las seis canciones con la misma silueta, intro 8-9 → groove → build/break → pico 12-16).
    // sin-respiro sigue fuera (el oído del 09-15).
    techno: ['techno-peak-time', 'corte-temprano', 'warmup-set', 'doble-caida'], hardtechno: ['techno-peak-time', 'sin-respiro'], minimal: ['techno-peak-time', 'warmup-set', 'sin-respiro'], acid: ['techno-peak-time', 'festival-edm', 'corte-temprano'],
    industrial: ['techno-peak-time', 'sin-respiro'], gabber: ['techno-peak-time', 'festival-edm', 'doble-caida'], hardcore: ['festival-edm', 'techno-peak-time', 'doble-caida'], dark: ['techno-peak-time', 'sin-respiro'],
    drumandbass: ['dnb-roller', 'festival-edm', 'corte-temprano'], dubstep: ['dnb-roller', 'festival-edm', 'doble-caida'], breakbeat: ['dnb-roller', 'deep-house-journey', 'corte-temprano'], jungle: ['dnb-roller', 'corte-temprano'],
    lofi: ['lofi-tape'], chillout: ['lofi-tape', 'warmup-set'], ambient: ['lofi-tape'], newage: ['lofi-tape'],
    arabic: ['arabic-journey'], indian: ['arabic-journey'], asiandub: ['arabic-journey', 'dnb-roller'],
    // fusion + dnb-roller (09-09): el big beat es forma de BREAK (intro con el break solo, drop, break desnudo) — la
    // que ya tiene el roller (prime, frases ABCB), sin abrir otra forma en cinco archivos.
    synthwave: ['festival-edm', 'auto'], fusion: ['festival-edm', 'dnb-roller', 'deep-house-journey'],
  };
  function formaAutomaticaParaGenero(genreKey, songCounter) {
    const lista = FORMAS_POR_GENERO[String(genreKey || '').toLowerCase()];
    if (!Array.isArray(lista) || !lista.length) return 'auto';
    const n = Math.abs(Math.round(Number(songCounter) || 0));
    const forma = lista[n % lista.length];
    const validas = window.AUTO_COMPOSER_VALID_SONG_FORM_IDS || new Set(['auto']);
    return validas.has(forma) ? forma : 'auto';
  }
  function aplicarFormaAutomatica(genreKey, st) {
    if (st.__songFormElegidaPorUsuario === true) return;
    // LA CARA YA ELIGIÓ (2026-10-21, el usuario: «el house cara progressive no parece en absoluto progressive»).
    // Medido con sonda: en el compás 2 la forma era deep-house-journey («cara progressive») y en el 24 era
    // corte-temprano («género nº2»): el perfil del género se vuelve a aplicar durante la canción y pisaba la
    // silueta de la cara. Si la cara fijó la forma de ESTA canción, el género no la toca.
    // Knob: window.FORMA_DE_LA_CARA_MANDA = false.
    if (window.FORMA_DE_LA_CARA_MANDA !== false && /^cara /.test(String(st.__songFormOrigen || ''))
        && st.__songFormDeLaCaraContador === st.autoComposerSongCounter) return;
    st.autoComposerSongForm = formaAutomaticaParaGenero(genreKey, st.autoComposerSongCounter);
    // ORIGEN PUBLICADO (2026-09-08, "goa usando la forma de techno" cinco canciones seguidas con
    // una lista que alterna): sin saber QUIÉN escribió la forma no se puede saber por qué no
    // alterna. La línea PLAN · lo imprime.
    st.__songFormOrigen = 'género nº' + (Math.abs(Math.round(Number(st.autoComposerSongCounter) || 0)));
  }
  // Las formas que su género admite: para que una cara sin silueta declarada derive la suya sin
  // salirse del idioma (ver el bloque FORMA_POR_CARA en reroll-song-variation).
  window.formasDeGenero = function (genreKey) {
    const lista = FORMAS_POR_GENERO[String(genreKey || '').toLowerCase()];
    return Array.isArray(lista) ? lista.slice() : [];
  };
  window.formaAutomaticaParaGenero = formaAutomaticaParaGenero;
  window.aplicarFormaAutomaticaDeCancion = aplicarFormaAutomatica;
  window.applyAutoComposerGenrePhraseProfile = applyAutoComposerGenrePhraseProfile;
  console.log('[AutoComposer.ApplyGenrePhraseProfile] Modulo cargado');
})();
