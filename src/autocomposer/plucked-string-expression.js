/**
 * EXPRESIÓN DE CUERDA PULSADA — lo que separa una guitarra de un secuenciador.
 * ============================================================================
 * Nace de flamenco-idiom.js, donde estas tres capas se afinaron a oído a lo largo de meses
 * ("suena como si tocara yo", "postizo", "picoteado"). Ninguna de ellas es flamenca: son
 * propiedades FÍSICAS de un instrumento de cuerda pulsada tocado con los dedos, y valen
 * igual para el manouche, para el laúd o para el bouzouki. Vivían dentro del
 * flamenco solo porque fue el primer género en necesitarlas.
 *
 *  1) LEGATO DE CUERDA — una cuerda pulsada RESUENA hasta la siguiente pulsación. Sin esto
 *     cada nota trae su hueco de aire delante y suena a alumno articulando nota a nota. Los
 *     huecos grandes SÍ se respetan: son respiraciones de frase, no un defecto.
 *  2) ARCO DINÁMICO — la frase crece hacia su pico melódico y se apaga en la resolución. Sin
 *     él todas las notas pegan igual y suena mecánico; con él, la frase tiene tensión y
 *     descanso. Incluye el jitter de dedos: ningún guitarrista pulsa dos notas idénticas, y
 *     la alternancia p-i-m-a real da ±8 de velocity que el sampler nunca pone solo.
 *  3) ACENTO DE COMPÁS — la melodía FRASEA CON el compás: refuerza las notas que caen en sus
 *     pulsos fuertes y aligera las débiles, en vez de flotar por encima ignorándolo.
 *
 * Todo determinista por semilla (mismo compás → mismo gesto, verificable en headless) y todo
 * mutando velocity/duración, nunca los pitches: son capas de INTERPRETACIÓN, no de composición.
 *
 * Knob global: window.PLUCKED_STRING_EXPRESSION = false las apaga todas (también el barrido, 4).
 */
(function () {
  'use strict';

  // Mismo hash que los idiomas que la usan (familia balkan/flamenco): el gesto no cambia
  // compás a compás y se puede reproducir en una sonda sin audio.
  function hashDeterminista(seed, indice) {
    let x = (Math.round(Number(seed) || 0) * 2654435761 + indice * 40503) >>> 0;
    x ^= x >>> 13;
    return (x >>> 0) % 100;
  }

  /**
   * La cuerda resuena hasta la siguiente pulsación. Muta durationSteps in situ.
   * @param {Array} notas
   * @param {Object} opciones { huecoMaximo } — huecos MAYORES se respetan (respiración de frase)
   * @returns {number} cuántas notas se ligaron
   */
  function aplicarLegatoDeCuerda(notas, opciones) {
    if (window.PLUCKED_STRING_EXPRESSION === false) return 0;
    if (!Array.isArray(notas) || notas.length < 2) return 0;
    const config = opciones || {};
    const huecoMaximo = Number.isFinite(Number(config.huecoMaximo)) ? Number(config.huecoMaximo) : 3;
    const ordenadas = notas.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    let ligadas = 0;
    for (let i = 0; i < ordenadas.length - 1; i += 1) {
      const inicio = Number(ordenadas[i].startStep) || 0;
      const fin = inicio + (Number(ordenadas[i].durationSteps) || 1);
      const siguiente = Number(ordenadas[i + 1].startStep) || 0;
      const hueco = siguiente - fin;
      if (hueco > 0 && hueco <= huecoMaximo) {
        ordenadas[i].durationSteps = Math.max(1, siguiente - inicio);
        ligadas += 1;
      }
    }
    return ligadas;
  }

  /**
   * La frase respira: crece hacia su pico melódico, se apaga en la resolución, y ninguna
   * nota pega exactamente igual que otra. Muta velocity in situ.
   * @param {Array} notas
   * @param {Object} opciones { seed, profundidad (0..1), colaMuere, jitterDedos, velocityMin, velocityMax }
   */
  function aplicarArcoDinamico(notas, opciones) {
    if (window.PLUCKED_STRING_EXPRESSION === false) return false;
    if (!Array.isArray(notas) || notas.length < 4) return false;
    const config = opciones || {};
    const semilla = Math.abs(Math.round(Number(config.seed) || 0));
    const profundidad = Number.isFinite(Number(config.profundidad)) ? Math.max(0, Math.min(0.6, Number(config.profundidad))) : 0.18;
    const factorCola = Number.isFinite(Number(config.colaMuere)) ? Number(config.colaMuere) : 0.84;
    const amplitudJitter = Number.isFinite(Number(config.jitterDedos)) ? Number(config.jitterDedos) : 8;
    const velocityMin = Number(config.velocityMin) || 14;
    const velocityMax = Number(config.velocityMax) || 124;

    let pitchMaximo = -Infinity;
    let indicePico = 0;
    for (let i = 0; i < notas.length; i += 1) {
      const pitch = Number(notas[i].pitch) || 0;
      if (pitch > pitchMaximo) { pitchMaximo = pitch; indicePico = i; }
    }
    const ultimo = notas.length - 1;
    const suelo = 1 - profundidad;
    for (let i = 0; i < notas.length; i += 1) {
      // Sube 0→1 hacia el pico y baja 1→0 después.
      const forma = (i <= indicePico)
        ? (indicePico > 0 ? suelo + profundidad * (i / indicePico) : 1)
        : (ultimo > indicePico ? suelo + profundidad * (1 - (i - indicePico) / (ultimo - indicePico)) : 1);
      const cola = (i >= ultimo - 1) ? factorCola : 1;
      const jitter = amplitudJitter > 0
        ? ((hashDeterminista(semilla + 137, i) % (amplitudJitter * 2 + 1)) - amplitudJitter) : 0;
      const velocityPrevia = Number(notas[i].velocity) || 70;
      notas[i].velocity = Math.max(velocityMin, Math.min(velocityMax, Math.round(velocityPrevia * forma * cola + jitter)));
    }
    return true;
  }

  /**
   * La melodía frasea CON el compás: refuerza sus pulsos fuertes, aligera los débiles.
   * @param {Array} notas
   * @param {Object} opciones { acentos: [pasos], pasosPorCompas, refuerzo, aligerado, tolerancia }
   */
  function aplicarAcentoDeCompas(notas, opciones) {
    if (window.PLUCKED_STRING_EXPRESSION === false) return false;
    const config = opciones || {};
    const acentos = Array.isArray(config.acentos) ? config.acentos : null;
    if (!Array.isArray(notas) || !notas.length || !acentos || !acentos.length) return false;
    const pasosPorCompas = Number(config.pasosPorCompas) || 16;
    const refuerzo = Number.isFinite(Number(config.refuerzo)) ? Number(config.refuerzo) : 1.13;
    const aligerado = Number.isFinite(Number(config.aligerado)) ? Number(config.aligerado) : 0.90;
    const tolerancia = Number.isFinite(Number(config.tolerancia)) ? Number(config.tolerancia) : 1;

    const cercaDeAcento = (paso) => acentos.some((acento) => {
      const distancia = ((paso - acento) % pasosPorCompas + pasosPorCompas) % pasosPorCompas;
      return distancia <= tolerancia || distancia >= pasosPorCompas - tolerancia;
    });
    for (const nota of notas) {
      const pasoEnCompas = ((Number(nota.startStep) || 0) % pasosPorCompas + pasosPorCompas) % pasosPorCompas;
      const factor = cercaDeAcento(pasoEnCompas) ? refuerzo : aligerado;
      nota.velocity = Math.max(12, Math.min(124, Math.round((Number(nota.velocity) || 70) * factor)));
    }
    return true;
  }

  // 4) BARRIDO DE CUERDAS (rasgueo) — 2026-08-22, manos de guitarrista. El acorde rítmico
  //    genérico lanzaba raíz, quinta y tercera en el MISMO instante: un pinchazo de teclado
  //    con timbre de guitarra. Un acorde de guitarra es la uña barriendo las cuerdas UNA
  //    DETRÁS DE OTRA —5-9 ms entre cuerdas— hacia abajo en los golpes fuertes y hacia
  //    arriba en los contras. El flamenco ya lo hacía (generarRasgueoFlamenco), y el perfil
  //    por género (clip-strum-profile.js: rock, pop, punk, metal, reggae/ska…) existía
  //    afinado desde hace meses… consumido SOLO por play-clip-step, que es la ruta muerta
  //    para el AutoDJ. Esto lo lleva a los clips del arreglo: agrupa las notas por ataque
  //    simultáneo (≥2 voces), pide el perfil del género para ese paso y vuelca el desfase a
  //    `microShift` (segundos; track-step-trigger lo suma al instante de ataque). Vaivén
  //    ±10 % determinista por paso para que dos rasgueos nunca barran igual.
  //    Solo tiempo: ni alturas ni velocity.
  function aplicarBarridoDeCuerdas(notas, opciones) {
    if (window.PLUCKED_STRING_EXPRESSION === false) return 0;
    if (!Array.isArray(notas) || notas.length < 2) return 0;
    const config = opciones || {};
    const genero = String(config.genero || '').toLowerCase();
    const SPB = Math.max(4, Number(config.stepsPerBar) || 16);
    const startBar = Math.max(0, Math.round(Number(config.startBar) || 0));
    const porAtaque = new Map();
    for (const n of notas) {
      if (!n || !Number.isFinite(Number(n.startStep))) continue;
      const clave = Math.round(Number(n.startStep));
      if (!porAtaque.has(clave)) porAtaque.set(clave, []);
      porAtaque.get(clave).push(n);
    }
    let golpes = 0;
    for (const [step, grupo] of porAtaque) {
      if (grupo.length < 2) continue;
      const pasoAbs = startBar * SPB + step;
      let perfil = null;
      if (typeof window.getAutoComposerClipStrumProfile === 'function') {
        try { perfil = window.getAutoComposerClipStrumProfile(genero, pasoAbs, 0, grupo.length, config.seccion || 'loop'); } catch (e) { perfil = null; }
      }
      // Sin perfil de género: abajo en los pulsos, arriba en las contras, 7 ms por cuerda.
      const haciaAbajo = perfil ? perfil.directionDown !== false : ((step % SPB) % 4 === 0);
      const separacion = Math.max(0.003, Math.min(0.012, Number(perfil && perfil.spreadSec) || 0.007));
      const vaiven = 1 + (((((pasoAbs + 1) * 374761393) >>> 0) % 21) - 10) / 100;
      const orden = grupo.slice().sort((a, b) => Number(a.pitch) - Number(b.pitch));   // grave → agudo
      if (!haciaAbajo) orden.reverse();                                                 // el contra entra por las primas
      for (let i = 0; i < orden.length; i += 1) {
        // COMPONIBLE E IDEMPOTENTE: la agógica (rubato) ya puede haber escrito microShift en
        // la ruta genérica; el barrido se SUMA a esa base, que se guarda una sola vez
        // (`__microBase`) para que repetir el pase no acumule.
        if (!Number.isFinite(Number(orden[i].__microBase))) orden[i].__microBase = Number(orden[i].microShift) || 0;
        orden[i].microShift = Math.round((orden[i].__microBase + i * separacion * vaiven) * 100000) / 100000;
      }
      golpes += 1;
    }
    return golpes;
  }
  window.aplicarBarridoDeCuerdas = aplicarBarridoDeCuerdas;

  window.aplicarLegatoDeCuerda = aplicarLegatoDeCuerda;
  window.aplicarArcoDinamico = aplicarArcoDinamico;
  window.aplicarAcentoDeCompas = aplicarAcentoDeCompas;
})();
