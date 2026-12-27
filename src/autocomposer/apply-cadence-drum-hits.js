/**
 * AUTO-COMPOSER — Cadence Drum Hits (Fase 1) · app.js:9230
 * Refuerza finales de frase (bar 8/16) con hits extra de drums segun genero.
 */
(function() {
  'use strict';

  function canTriggerForcedTrack(track) {
    const channels = window.channels;
    const state = window.state || {};
    const arrangementState = window.arrangementState;
    if (!channels?.[track]?.input) return false;
    if (state.muted?.has(track)) return false;
    if (state.soloed?.size > 0 && !state.soloed?.has(track)) return false;

    if (arrangementState?.enabled && typeof window.getActiveArrangementClipForTrack === 'function') {
      const absoluteStep = Number(state.playbackStepCounter) || 0;
      const activeClip = window.getActiveArrangementClipForTrack(track, absoluteStep);
      if (!activeClip || activeClip.muted) return false;
    }
    return true;
  }

  const PASOS = 16;
  // Los remates de cada idioma: [pista, fuerza base, adelanto] en el compás 16 y en el 8.
  const REMATES = {
    punk: {
      de16: [['snare', 0.42, -0.02], ['snare', 0.58, 0.02], ['kick', 0.9, 0.015], ['hihat', 0.72, 0.03]],
      de8: [['snare', 0.34, -0.015], ['kick', 0.78, 0.01]],
    },
    reggae: {
      de16: [['snare', 0.36, -0.018], ['clap', 0.24, 0.01], ['kick', 0.62, 0.02], ['hihat', 0.66, 0.028]],
      de8: [['snare', 0.3, -0.014], ['hihat', 0.58, 0.02]],
    },
    rock: {
      de16: [['snare', 0.4, -0.016], ['kick', 0.82, 0.01], ['clap', 0.22, 0.02], ['hihat', 0.64, 0.03]],
      de8: [['snare', 0.32, -0.014], ['kick', 0.7, 0.01]],
    },
  };
  REMATES.ska = REMATES.reggae;

  /**
   * DECIDIDO AL COMPONER (2026-11-06, golpes-del-compas.js): los golpes que rematan la frase de 8 y de 16 en este paso,
   * con su fuerza ANTES de la mezcla y su adelanto. La mezcla (nivel, bus, mute, solo, clip activo) se aplica al sonar.
   */
  function decidirRemate(pasoAbsoluto) {
    const state = window.state || {};
    if (!state.autoComposerEnabled || !state.playing) return [];
    const REAL_BAND_GENRES = window.AUTO_COMPOSER_REAL_BAND_GENRES || new Set();
    const genre = state.autoComposerGenre;
    if (!REAL_BAND_GENRES.has(genre) || !REMATES[genre]) return [];
    // La cara sin batería (bluegrass) no remata con batería: no hay baterista.
    if (state.autoComposerSongDrumVariant === 'sin-bateria') return [];
    const paso = ((pasoAbsoluto % PASOS) + PASOS) % PASOS;
    if (paso !== 14 && paso !== 15) return [];
    const barNumber = Math.max(1, Math.floor(pasoAbsoluto / PASOS) + 1);
    const isBar16 = barNumber % 16 === 0;
    const isBar8 = !isBar16 && barNumber % 8 === 0;
    if (!isBar16 && !isBar8) return [];

    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const getDrummerFeel01 = window.getAutoComposerDrummerFeel01 || (() => 0.62);
    const getDrummerStyle = window.getAutoComposerDrummerStyle || (() => 'human');
    const getDrummerFeelCurved = window.getAutoComposerDrummerFeelCurved || ((_g, f) => f);
    const getEnergy01 = window.getAutoComposerEnergy01 || (() => 0.58);
    const drummerFeel = getDrummerFeelCurved(genre, getDrummerFeel01(), getDrummerStyle());
    const seccion = typeof window.getArrangementForStep === 'function' ? window.getArrangementForStep(pasoAbsoluto) : null;
    const sectionFeel = typeof window.getAutoComposerSectionFeel === 'function' ? window.getAutoComposerSectionFeel(seccion?.name || '') : null;
    const energy = getEnergy01();
    const sectionMul = clamp(lerp(1, Number(sectionFeel?.velocityMul) || 1, drummerFeel), 0.8, 1.22);
    return REMATES[genre][isBar16 ? 'de16' : 'de8'].map(([pista, fuerzaBase, adelanto]) => ({
      pista,
      fuerzaSinMezcla: fuerzaBase * lerp(0.86, 1.16, drummerFeel) * (0.85 + energy * 0.35) * sectionMul,
      desplazamiento: adelanto * lerp(0.7, 1.15, drummerFeel),
    }));
  }
  window.GolpesDelCompas?.registrar('remate-de-frase', { decidir: decidirRemate });

  const DISPARO_DE_LA_PISTA = { snare: 'triggerSnare', kick: 'triggerKick', hihat: 'triggerHat', clap: 'triggerClap' };

  // Al sonar: solo la mezcla. `sectionFeel` ya no se usa aquí (lo decide `decidirRemate` con la sección de su paso).
  function applyAutoComposerCadenceDrumHits(step, time, stepDur, arrangementGain, _sectionFeel) {
    const state = window.state || {};
    const pasoAbsoluto = Number(state.playbackStepCounter) || 0;
    const golpes = window.GolpesDelCompas ? window.GolpesDelCompas.delPaso('remate-de-frase', pasoAbsoluto) : decidirRemate(pasoAbsoluto);
    if (!golpes.length) return 0;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const getBusPlaybackMultiplier = window.getBusPlaybackMultiplier || (() => 1);
    const getTrackBus = window.getTrackBus || (() => null);
    const audioCtx = window.audioCtx;
    const channels = window.channels;
    let hits = 0;
    for (const golpe of golpes) {
      const disparar = window[DISPARO_DE_LA_PISTA[golpe.pista]];
      if (!canTriggerForcedTrack(golpe.pista)) continue;
      if (typeof disparar !== 'function' || !audioCtx || !channels?.[golpe.pista]?.input) continue;
      const levelMul = arrangementGain?.[golpe.pista] ?? 1;
      const busMul = getBusPlaybackMultiplier(getTrackBus(golpe.pista));
      if (levelMul <= 0 || busMul <= 0) continue;
      disparar(audioCtx, channels[golpe.pista].input, time + stepDur * golpe.desplazamiento, clamp(golpe.fuerzaSinMezcla * levelMul * busMul, 0.05, 1.3));
      hits += 1;
    }
    return hits;
  }

  window.canTriggerForcedTrack = canTriggerForcedTrack;
  window.applyAutoComposerCadenceDrumHits = applyAutoComposerCadenceDrumHits;
  console.log('[AutoComposer.ApplyCadenceDrumHits] Modulo cargado');
})();
