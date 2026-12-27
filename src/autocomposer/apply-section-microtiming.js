/**
 * AUTO-COMPOSER — Section Microtiming (Fase 1) · app.js:9120
 * Añade nudges de timing/velocity por seccion de cancion para generos de banda real.
 */
(function() {
  'use strict';

  const microtimingResultCache = { playTime: 0, velocity: 1 };
  const bandGenresSet = new Set(['rock', 'punk', 'reggae', 'ska', 'metal', 'funkrock', 'grunge', 'blues']);

  function applyAutoComposerSectionMicrotiming(track, step, playTime, velocity, stepDur, sectionFeel, sectionName = 'loop') {
    const state = window.state || {};
    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const REAL_DRUM_MICRO = window.AUTO_COMPOSER_REAL_DRUM_MICRO || {};

    if (!state.autoComposerEnabled || !state.playing || !sectionFeel) {
      microtimingResultCache.playTime = playTime;
      microtimingResultCache.velocity = velocity;
      return microtimingResultCache;
    }
    if (!bandGenresSet.has(state.autoComposerGenre)) {
      microtimingResultCache.playTime = playTime;
      microtimingResultCache.velocity = velocity;
      return microtimingResultCache;
    }
    const getDrummerFeel01 = window.getAutoComposerDrummerFeel01 || (() => 0.62);
    const getDrummerStyle = window.getAutoComposerDrummerStyle || (() => 'human');
    const getDrummerFeelCurved = window.getAutoComposerDrummerFeelCurved || ((_g, f) => f);
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');

    const drummerFeel = getDrummerFeelCurved(
      state.autoComposerGenre,
      getDrummerFeel01(),
      getDrummerStyle(),
    );
    const sectionKey = getSectionKey(sectionName);
    const genreProfile = REAL_DRUM_MICRO[state.autoComposerGenre];
    const sectionProfile = genreProfile?.[sectionKey] || genreProfile?.loop || null;
    const barNumber = Math.max(1, Math.floor((Number(state.playbackStepCounter) || 0) / STEPS) + 1);
    const oddBar = barNumber % 2 === 1;
    const odd = step % 2 === 1;
    let nudge = 0;
    if (track === 'hihat') nudge = odd ? -0.009 : 0.003;
    if (track === 'snare') nudge = odd ? 0.004 : 0;
    if (track === 'bass') nudge = odd ? -0.005 : 0.002;
    const profileNudge = Number(sectionProfile?.timing?.[track]) || 0;
    const feelTimingMul = lerp(0.45, 1.2, drummerFeel);
    const timingOffset = clamp((nudge + profileNudge) * stepDur * (sectionFeel.timingMul || 1) * feelTimingMul, -stepDur * 0.045, stepDur * 0.045);
    const vMul = track === 'snare'
      ? lerp(1, sectionFeel.velocityMul || 1, drummerFeel)
      : (track === 'hihat'
        ? clamp(lerp(1, (sectionFeel.velocityMul || 1) * 0.96, drummerFeel), 0.88, 1.08)
        : 1);
    const profileVMul = Number(sectionProfile?.velocity?.[track]) || 1;
    let stickMul = 1;
    if (track === 'hihat') {
      const alt = clamp((Number(sectionProfile?.hatAlt) || 0.1) * lerp(0.45, 1.2, drummerFeel), 0.02, 0.24);
      stickMul = oddBar
        ? (odd ? (1 + alt) : (1 - alt))
        : (odd ? (1 - alt) : (1 + alt));
    }
    // INTENSIDAD DE LA HUMANIZACIÓN (2026-09-01, oído: "la batería suena mecánica").
    // Los nudges de las tablas son de ±2-8% de velocity y 1-8 ms: existían pero a dosis
    // que no se oyen (la lección del theremin: el nivel "prudente" se queda dos escalones
    // corto). El knob escala la DESVIACIÓN respecto al neutro (timing respecto a 0,
    // velocity respecto a 1), no los valores absolutos: con 1.0 se recupera el
    // comportamiento anterior exacto. Knob: window.DRUM_MICRO_INTENSITY (def 1.6).
    const intensidadMicro = Number.isFinite(Number(window.DRUM_MICRO_INTENSITY))
      ? Math.max(0, Math.min(3, Number(window.DRUM_MICRO_INTENSITY))) : 1.6;
    const timingEscalado = clamp(timingOffset * intensidadMicro, -stepDur * 0.075, stepDur * 0.075);
    const vTotal = vMul * profileVMul * stickMul;
    const vEscalado = clamp(1 + (vTotal - 1) * intensidadMicro, 0.72, 1.35);
    microtimingResultCache.playTime = Math.max(0, playTime + timingEscalado);
    microtimingResultCache.velocity = clamp(velocity * vEscalado, 0.05, 1.45);
    return microtimingResultCache;
  }

  window.applyAutoComposerSectionMicrotiming = applyAutoComposerSectionMicrotiming;
  console.log('[AutoComposer.ApplySectionMicrotiming] Modulo cargado');
})();
