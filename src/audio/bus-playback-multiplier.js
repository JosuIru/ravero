// Multiplicador de ganancia de bus en el PUNTO ÚNICO de salida (música/drums/bass). Migrado del
// monolito app.js (lote 135). Son CÁLCULOS PUROS desde state (solo/mute/levels) + loudnessComp por
// género + trim de batería en banda; deterministas → migración verificable por diff numérico (sin oído).
// Deps globales (runtime): state, window.AUTO_COMPOSER_TONE_PROFILES, window.isBandGenre.
(function () {
  "use strict";

  // LA BATERÍA MANDA EN EL CLUB (2026-10-21, el usuario oyendo goa y acid: «mucho líder, muchos sonidillos y poca
  // percusión, batería; pocos graves y mucho agudo»). Medido con --stems (goa forest, semilla 7): bus de música
  // RMS −13,7 dB frente a batería −22,7 — la música iba NUEVE dB por encima de la batería, con el perfil ya pidiendo
  // busMusic 0,80 y busDrums 0,92: el reparto no se arregla desde los faders de sección porque el automix tiene
  // suelo 0,70 para la música. Aquí, en el punto único de salida, el bus de música de goa/psytrance/acid/trance
  // baja 4,4 dB; el bajo va por su propio bus y no se toca. Knob: window.CLUB_BATERIA_MANDA = false ·
  // CLUB_BATERIA_MANDA_MUSICA (def 0,6).
  const GENEROS_DONDE_MANDA_LA_BATERIA = /^(goa|psytrance|acid|trance)$/;
  function recorteDeMusicaDeClub(genero) {
    if (window.CLUB_BATERIA_MANDA === false) return 1;
    if (!GENEROS_DONDE_MANDA_LA_BATERIA.test(String(genero || "").toLowerCase())) return 1;
    const recorte = Number(window.CLUB_BATERIA_MANDA_MUSICA);
    return Number.isFinite(recorte) ? Math.max(0.3, Math.min(1, recorte)) : 0.6;
  }

  // Ganancia efectiva del bus en vivo (0 si mute/solo lo silencia).
  function getBusPlaybackMultiplier(busName) {
    // No delegar esta función porque usa state.busSolo/busMuted que son locales
    const hasSolo = state.busSolo.drums || state.busSolo.music;
    if (hasSolo && !state.busSolo[busName]) return 0;
    if (state.busMuted[busName]) return 0;
    let mult = Math.max(0, Math.min(1.5, Number(state.busLevels[busName] ?? 1)));
    // loudnessComp POR GÉNERO en el PUNTO ÚNICO de salida del bus de música. Varios
    // sistemas de gain-staging (section-automix, session-maintenance, gain-staging)
    // nudge-an state.busLevels.music a su antojo y se pisan entre sí, así que compensar
    // en cualquiera de ellos no bastaba (otro lo revertía). Aquí, al borde del audio,
    // el factor SIEMPRE se aplica y ningún guardián puede revertirlo. Para géneros
    // acústicos/dinámicos (arabic) que generan menos energía que la electrónica y
    // sonaban ~2-3 dB por debajo. loudnessComp se define en AUTO_COMPOSER_TONE_PROFILES.
    if (busName === "music") {
      const lc = Number((window.AUTO_COMPOSER_TONE_PROFILES || {})[state.autoComposerGenre]?.loudnessComp) || 1;
      if (lc > 1) mult = Math.min(1.6, mult * Math.max(1, Math.min(1.5, lc)));
      mult *= recorteDeMusicaDeClub(state.autoComposerGenre);
    }
    // TRIM de batería en géneros de BANDA: la batería (samples punchy) tapaba la
    // melodía (~7 dB por debajo) y empujaba el máster a clipping → el limiter
    // machacaba y la melodía desaparecía bajo cada golpe. Un trim modesto da
    // headroom y deja respirar al lead SIN tocar la electrónica (techno/house
    // siguen drum-forward). Simétrico al loudnessComp de música. Tunable.
    if (busName === "drums" && typeof window.isBandGenre === "function" && window.isBandGenre(state.autoComposerGenre)) {
      // 0.85→0.92 (2026-09-01, oído: "batería débil/sin pegada" en rock/metal). El 0.85
      // se puso en junio cuando la batería TAPABA la melodía; desde entonces el Hammond
      // descansa por sección, hay doble-tracking de rítmica y la mezcla se recalibró —
      // el contexto que pedía el recorte ya no es el mismo. Knob: BAND_DRUM_TRIM.
      const trimBanda = Number.isFinite(Number(window.BAND_DRUM_TRIM))
        ? Math.max(0.5, Math.min(1.1, Number(window.BAND_DRUM_TRIM))) : 0.92;
      mult *= trimBanda;
    }
    // MODO ÓRBITA 🛰: ingravidez siembra busLevels.drums ≈ 0.17 (etéreo por
    // diseño, y la automatización lo hunde aún más) — el pulso de órbita
    // disparaba (kicks ✓, canales ✓) pero el BUS entero estaba a −15..−28 dB
    // ("sigue muy ingravidez y poco órbita", medido). Suelo del modo en el
    // punto único de salida (también en la variante snapshot, abajo).
    // Knob: ORBITA_DRUMS_FLOOR (def 1).
    if (busName === "drums" && typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode()) {
      const suelo = Number.isFinite(Number(window.ORBITA_DRUMS_FLOOR))
        ? Math.max(0, Math.min(1.2, Number(window.ORBITA_DRUMS_FLOOR))) : 1.0;
      mult = Math.max(mult, suelo);
    }
    return mult;
  }

  // Igual que la anterior pero desde un snapshot congelado de buses (modo estable).
  function getSnapshotBusPlaybackMultiplier(snapshot, busName) {
    const levels = snapshot?.buses?.levels || {};
    const muted = snapshot?.buses?.muted || {};
    const solo = snapshot?.buses?.solo || {};
    const hasSolo = Boolean(solo.drums || solo.music);
    if (hasSolo && !solo[busName]) return 0;
    if (muted[busName]) return 0;
    let mult = Math.max(0, Math.min(1.5, Number(levels[busName] ?? 1)));
    // loudnessComp por género también en la ruta de snapshot (modo estable), coherente
    // con getBusPlaybackMultiplier. Usa el género activo (el snapshot congela niveles,
    // no la identidad de género).
    if (busName === "music") {
      const lc = Number((window.AUTO_COMPOSER_TONE_PROFILES || {})[state.autoComposerGenre]?.loudnessComp) || 1;
      if (lc > 1) mult = Math.min(1.6, mult * Math.max(1, Math.min(1.5, lc)));
      mult *= recorteDeMusicaDeClub(state.autoComposerGenre);
    }
    // Mismo trim de batería en banda que getBusPlaybackMultiplier (coherencia en modo estable).
    if (busName === "drums" && typeof window.isBandGenre === "function" && window.isBandGenre(state.autoComposerGenre)) {
      // 0.85→0.92 (2026-09-01, oído: "batería débil/sin pegada" en rock/metal). El 0.85
      // se puso en junio cuando la batería TAPABA la melodía; desde entonces el Hammond
      // descansa por sección, hay doble-tracking de rítmica y la mezcla se recalibró —
      // el contexto que pedía el recorte ya no es el mismo. Knob: BAND_DRUM_TRIM.
      const trimBanda = Number.isFinite(Number(window.BAND_DRUM_TRIM))
        ? Math.max(0.5, Math.min(1.1, Number(window.BAND_DRUM_TRIM))) : 0.92;
      mult *= trimBanda;
    }
    if (busName === "drums" && typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode()) {
      const sueloSnap = Number.isFinite(Number(window.ORBITA_DRUMS_FLOOR))
        ? Math.max(0, Math.min(1.2, Number(window.ORBITA_DRUMS_FLOOR))) : 1.0;
      mult = Math.max(mult, sueloSnap);
    }
    return mult;
  }

  window.getBusPlaybackMultiplier = getBusPlaybackMultiplier;
  window.getSnapshotBusPlaybackMultiplier = getSnapshotBusPlaybackMultiplier;
})();
