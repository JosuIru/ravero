/**
 * AUTO-COMPOSER — Genre Groove (Fase 1) · app.js:9046
 * Aplica templates de groove (velocity + timing) por género al trigger de percusión.
 *
 * …Y EL GROOVE DE LAS VOCES MELÓDICAS (2026-08-03). Las 25 tablas de groove por género
 * solo traen `kick`, `snare`, `hihat` y `bass`: la batería y el bajo respiran, y la
 * guitarra rítmica, la solista, los teclados y los metales van CLAVADOS al grid
 * matemático. Medido en los snapshots: CERO notas fuera de la rejilla en todas las
 * pistas melódicas de rock, ska, punk y metal — y el skank de ska son 288 notas con UNA
 * sola duración. Eso es exactamente el "suena cutre, parece de primero de música" del
 * usuario: nadie toca así, ni siquiera un principiante con metrónomo.
 *
 * Lo que hace un músico y aquí no pasaba: NO llega en el milisegundo exacto, y su
 * desviación tiene CARÁCTER — el skank de ska y el chop del reggae empujan (entran un
 * pelo antes, es lo que da el brinco); el solista de blues/jazz se retrasa (laid back);
 * el punk y el metal van encima del tiempo (agresivo, on top). Se aplica solo microtiming
 * y NO velocity: la velocity aquí hace doble trabajo —elige capa de muestra además de
 * nivel— y moverla cambiaría el timbre, que es otro problema (ver
 * velocity-doble-trabajo-timbre-loudness).
 *
 * Knob: window.MELODIC_GROOVE = false lo devuelve al grid exacto.
 */
(function() {
  'use strict';

  const grooveResultCache = { playTime: 0, velocity: 1 };

  // Desviación BASE por rol, en fracción de step. Negativo = entra antes (empuja);
  // positivo = entra después (se recuesta). Son valores pequeños a propósito: el efecto
  // buscado es "banda", no "desafinado de tiempo".
  const EMPUJE_POR_ROL = [
    [/(guitar_rhythm|rhythm|skank|chop|comp)/, -0.030],   // la rítmica empuja: es el motor
    [/(brass|trumpet|sax|trombone|horn)/,       +0.022],  // la sección de vientos entra detrás del golpe
    [/(guitar_lead|lead|solo|melody)/,          +0.018],  // el solista canta por detrás del tiempo
    [/(keys|piano|organ|rhodes|chords)/,        +0.012],  // el comping, apenas
    [/(pad|synth_pad|strings|choir)/,           +0.006],  // el colchón casi no se mueve
  ];

  // Carácter por familia de género: multiplica el empuje base. >1 exagera, <1 aplana,
  // negativo invierte el sentido (un punk no se recuesta: se echa encima).
  const CARACTER_POR_GENERO = [
    [/^(ska|reggae|rocksteady|dub)$/,            1.8],   // el offbeat VIVE del empuje
    [/^(punk|hardcore|metal|hardrock|grunge)$/, -0.7],   // on top: todos encima del tiempo
    [/^(jazz|blues|soul|funk|bossanova)$/,       1.5],   // el laid back es la mitad del estilo
    [/^(salsa|latin|afrobeats|balkan|balkanbeats|gypsyswing)$/, 1.3],
    [/^(classical|orchestral|cinematic|medieval)$/, 0.8], // rubato suave, sin swing
  ];

  function empujeMelodico(track, genre) {
    const t = String(track || '').toLowerCase();
    let base = 0;
    for (const [re, valor] of EMPUJE_POR_ROL) { if (re.test(t)) { base = valor; break; } }
    if (!base) return 0;
    let caracter = 1;
    const g = String(genre || '').toLowerCase();
    for (const [re, mul] of CARACTER_POR_GENERO) { if (re.test(g)) { caracter = mul; break; } }
    return base * caracter;
  }

  // Dispersión determinista: un músico no tiene un offset FIJO (eso solo desplaza la
  // pista entera y se sigue oyendo cuadriculada), tiene una nube alrededor de su sitio.
  // Sembrado por (paso, compás) para que dos reproducciones del mismo clip suenen igual
  // — el azar de reloj de pared es la receta del bug de los dos relojes.
  function jitterSembrado(step, compas, track) {
    let x = ((step + 1) * 2654435761 + (compas + 1) * 40503 + String(track).length * 97) >>> 0;
    x ^= x >>> 13; x = Math.imul(x, 16777619) >>> 0; x ^= x >>> 16;
    return ((x >>> 0) % 1000) / 1000 - 0.5;   // −0.5 … +0.5
  }

  function applyAutoComposerGenreGroove(track, step, playTime, velocity, stepDur) {
    const state = window.state || {};
    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const GROOVE_TEMPLATES = window.AUTO_COMPOSER_GROOVE_TEMPLATES || {};

    if (!state.autoComposerEnabled || !state.playing) {
      grooveResultCache.playTime = playTime;
      grooveResultCache.velocity = velocity;
      return grooveResultCache;
    }
    const groove = GROOVE_TEMPLATES[state.autoComposerGenre];
    const velArr = groove?.velocity?.[track];
    const timeArr = groove?.timing?.[track];
    // La tabla del género manda donde existe (percusión y bajo, afinadas de oído).
    if (Array.isArray(velArr) || Array.isArray(timeArr)) {
      const velMul = Array.isArray(velArr) ? Number(velArr[step % STEPS]) || 1 : 1;
      const timingMul = Array.isArray(timeArr) ? Number(timeArr[step % STEPS]) || 0 : 0;
      const timingOffset = clamp(timingMul * stepDur, -stepDur * 0.06, stepDur * 0.06);
      grooveResultCache.playTime = Math.max(0, playTime + timingOffset);
      grooveResultCache.velocity = clamp(velocity * velMul, 0.05, 1.45);
      return grooveResultCache;
    }
    // Y donde no la hay —todas las voces melódicas—, el empuje por rol y carácter.
    grooveResultCache.velocity = velocity;
    if (window.MELODIC_GROOVE === false) {
      grooveResultCache.playTime = playTime;
      return grooveResultCache;
    }
    const empuje = empujeMelodico(track, state.autoComposerGenre);
    if (!empuje) {
      grooveResultCache.playTime = playTime;
      return grooveResultCache;
    }
    const compas = Math.floor(Number(state.playbackStepCounter || 0) / STEPS);
    const dispersion = jitterSembrado(step % STEPS, compas, track) * 0.020;
    const desplazamiento = clamp((empuje + dispersion) * stepDur, -stepDur * 0.09, stepDur * 0.09);
    grooveResultCache.playTime = Math.max(0, playTime + desplazamiento);
    return grooveResultCache;
  }

  window.applyAutoComposerGenreGroove = applyAutoComposerGenreGroove;
  console.log('[AutoComposer.ApplyGenreGroove] Modulo cargado');
})();
