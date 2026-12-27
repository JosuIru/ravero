/**
 * AUTO-COMPOSER — Snare Ghost Notes (Fase 1) · app.js:9175
 * Genera ghost notes de snare en steps especificos por genero de banda.
 */
(function() {
  'use strict';

  const PASOS = 16;
  const GENEROS_DE_BANDA = new Set(['rock', 'punk', 'reggae', 'ska', 'metal', 'funkrock', 'grunge', 'blues']);
  // JUNGLE/DNB/BREAKBEAT: el AMEN break vive de los GHOST SNARES densos y sincopados entre los golpes
  // fuertes (el "shuffle" picado del break). Sin ellos la caja suena seca en rejilla = "no es un break".
  // Se suman al gate del ghost (misma maquinaria; steps y densidad propios abajo).
  const GENEROS_DEL_AMEN = new Set(['jungle', 'drumandbass', 'breakbeat']);
  const PASOS_DEL_FANTASMA = {
    rock: [3, 6, 11, 14],
    punk: [3, 7, 11, 15],
    reggae: [5, 6, 13, 14],
    ska: [3, 6, 11, 14],
    // AMEN: ghosts densos en los HUECOS del backbeat del amen (caja principal en 2,4,7,10,12,15) →
    // el goteo de semicorcheas fantasma que hace el "shuffle" del break.
    jungle: [1, 3, 5, 6, 9, 11, 13, 14],
    drumandbass: [1, 3, 5, 6, 9, 11, 13, 14],
    breakbeat: [3, 5, 6, 11, 13, 14],
  };
  const SIN_NADIE = new Set();

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2; 2026-11-06 por compás de la canción): una tirada por compás decide si
  // los fantasmas entran (todos los pasos del compás comparten la suya, como antes), y otra por paso hace de
  // probabilidad del canal (antes un Math.random sin semilla en el render). Knob: AZAR_SEMBRADO = false → Math.random.
  function tirada(compasDeLaCancion, ...partes) {
    return window.Semillas?.tiradaPorClave ? window.Semillas.tiradaPorClave('apply-snare-ghost', compasDeLaCancion, ...partes) : Math.random();
  }

  function canTriggerSnareGhost() {
    const channels = window.channels;
    const state = window.state || {};
    if (!channels?.snare?.input) return false;
    if (state.muted?.has?.('snare')) return false;
    const soloAny = (state.soloed?.size || 0) > 0;
    if (soloAny && !state.soloed?.has?.('snare')) return false;
    return true;
  }

  /**
   * DECIDIDO AL COMPONER (2026-11-06, golpes-del-compas.js): si en este paso cae un fantasma, su fuerza ANTES de la
   * mezcla y cuánto se adelanta. La mezcla (nivel del arreglo, bus, mute y solo) se aplica al sonar.
   */
  function decidirFantasma(pasoAbsoluto) {
    const state = window.state || {};
    if (!state.autoComposerEnabled || !state.playing) return [];
    const genero = state.autoComposerGenre;
    if (!GENEROS_DE_BANDA.has(genero) && !GENEROS_DEL_AMEN.has(genero)) return [];
    const paso = ((pasoAbsoluto % PASOS) + PASOS) % PASOS;
    const pasosDelFantasma = new Set(PASOS_DEL_FANTASMA[genero] || [3, 6, 11, 14]);
    if (!pasosDelFantasma.has(paso)) return [];
    const arrangementState = window.arrangementState;
    if (arrangementState?.enabled && typeof window.getActiveArrangementClipForTrack === 'function') {
      const clipDeCaja = window.getActiveArrangementClipForTrack('snare', pasoAbsoluto);
      if (!clipDeCaja || clipDeCaja.muted) return [];
    }
    // Donde la caja principal ya suena no hay fantasma. Sin mute ni solo: eso es mezcla y se mira al sonar.
    const shouldTrackPlay = window.shouldTrackPlay || (() => false);
    if (shouldTrackPlay('snare', paso, state.patterns, SIN_NADIE, SIN_NADIE)) return [];
    const compasDeLaCancion = Math.floor((pasoAbsoluto - (Number(state.autoComposerSongStartStep) || 0)) / PASOS);
    if (tirada(compasDeLaCancion, paso, 'canal') > (state.channelProbability?.snare ?? 1) * 0.55) return [];

    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const getDrummerFeel01 = window.getAutoComposerDrummerFeel01 || (() => 0.62);
    const getDrummerStyle = window.getAutoComposerDrummerStyle || (() => 'human');
    const getDrummerFeelCurved = window.getAutoComposerDrummerFeelCurved || ((_g, f) => f);
    const getEnergy01 = window.getAutoComposerEnergy01 || (() => 0.58);
    const drummerFeel = getDrummerFeelCurved(genero, getDrummerFeel01(), getDrummerStyle());
    const seccion = typeof window.getArrangementForStep === 'function' ? window.getArrangementForStep(pasoAbsoluto) : null;
    const sectionFeel = typeof window.getAutoComposerSectionFeel === 'function' ? window.getAutoComposerSectionFeel(seccion?.name || '') : null;
    // (Probado y descartado 2026-08-08 persiguiendo "el snare machaca": bajar el
    // default de 4 posiciones a 2 no movió el conteo — porque la caja que machaca NO
    // sale de aquí. Medida la pila de llamada, el 100% de los golpes de soul viene de
    // `triggerArrangementTrackStep ← scheduleNote`, o sea del patrón del ARREGLO.)
    const energy = getEnergy01();
    const esAmen = GENEROS_DEL_AMEN.has(genero);
    // El amen es MUY denso en ghosts → multiplicador alto (suena el goteo constante, no un ghost suelto).
    const genreChanceMul = genero === 'punk' ? 0.86 : (genero === 'reggae' ? 1.24 : (esAmen ? 1.7 : 1));
    const baseChance = clamp((Number(sectionFeel?.ghostChance) || 0.16) * (0.65 + energy * 0.85) * genreChanceMul * lerp(0.55, 1.35, drummerFeel), 0.02, 0.72);
    const genreMul = genero === 'punk' ? 0.82 : (genero === 'reggae' ? 1.2 : (esAmen ? 1.5 : 1));
    if (tirada(compasDeLaCancion) > baseChance * genreMul) return [];
    const fuerzaSinMezcla = (Number(sectionFeel?.ghostVel) || 0.14) * lerp(0.75, 1.25, drummerFeel) * (0.85 + energy * 0.4);
    return [{ fuerzaSinMezcla, adelanto: lerp(0.016, 0.034, drummerFeel) }];
  }
  window.GolpesDelCompas?.registrar('fantasma-de-caja', { decidir: decidirFantasma });

  // Al sonar: solo la mezcla. `sectionFeel` ya no se usa aquí (lo decide `decidirFantasma` con la sección de su paso).
  function applyAutoComposerSnareGhost(step, time, stepDur, arrangementGain, _sectionFeel) {
    const state = window.state || {};
    if (!canTriggerSnareGhost()) return 0;
    const pasoAbsoluto = Number(state.playbackStepCounter) || 0;
    const golpes = window.GolpesDelCompas ? window.GolpesDelCompas.delPaso('fantasma-de-caja', pasoAbsoluto) : decidirFantasma(pasoAbsoluto);
    if (!golpes.length) return 0;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const getBusPlaybackMultiplier = window.getBusPlaybackMultiplier || (() => 1);
    const getTrackBus = window.getTrackBus || (() => null);
    const levelMul = arrangementGain?.snare ?? 1;
    const busMul = getBusPlaybackMultiplier(getTrackBus('snare'));
    if (levelMul <= 0 || busMul <= 0) return 0;
    const triggerSnare = window.triggerSnare;
    const audioCtx = window.audioCtx;
    const channels = window.channels;
    if (typeof triggerSnare !== 'function' || !audioCtx || !channels?.snare?.input) return 0;
    for (const golpe of golpes) {
      triggerSnare(audioCtx, channels.snare.input, Math.max(0, time - stepDur * golpe.adelanto), clamp(golpe.fuerzaSinMezcla * levelMul * busMul, 0.04, 0.29));
    }
    return golpes.length;
  }

  window.canTriggerSnareGhost = canTriggerSnareGhost;
  window.applyAutoComposerSnareGhost = applyAutoComposerSnareGhost;
  console.log('[AutoComposer.ApplySnareGhost] Modulo cargado');
})();
