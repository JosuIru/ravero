/**
 * RESOLUCIÓN DE CLIP — ticks dentro, rejilla de 16 como vista (2026-11-03, PLAN-DIEZ F5.4, fase 1)
 * ================================================================================================
 * Todo el motor piensa en PASOS: `startStep`/`durationSteps` enteros, 16 por compás de 4/4. Esa
 * rejilla no puede escribir un tresillo exacto (un tercio de negra son 1,333 pasos), ni un 6/8 o un
 * 12/8 de verdad, ni swing que dependa del tempo, ni microtiempo escrito: hoy eso se cuela por dos
 * remiendos, `subStep` (fracción de paso del editor) y `microShift` (segundos de agógica celta).
 *
 * Este módulo es el ÚNICO sitio que sabe convertir entre las dos medidas. El modelo gana una
 * resolución fina (480 ticks por negra, la misma PPQ que ya usa la exportación MIDI: un .mid sale
 * 1:1, y 480 divide exacto la corchea, el tresillo, el quintillo y la fusa) y la rejilla de 16
 * pasa a ser una VISTA de esa resolución.
 *
 * Contrato del modelo (docs/desarrollo/nube-resolucion-en-ticks.md):
 *   - Un clip está EN TICKS si declara `midiClip.ticksPorNegra === 480`. Entonces la verdad de cada
 *     nota es `startTick`/`durationTicks`, y `startStep`/`subStep`/`durationSteps` son su vista,
 *     que escribe `sellarVista` para los ~1.800 sitios que todavía leen pasos.
 *   - Un clip SIN esa marca es un clip de pasos, como todos hoy: la verdad es `startStep` (+ `subStep`).
 *     Las funciones de aquí devuelven para él EXACTAMENTE la expresión que cada lector usaba antes:
 *     por eso la fase 1 no mueve una nota (huella idéntica en 4/4).
 * Los lectores que convierten posición en tiempo o en ticks (el disparo, la verja, la exportación)
 * preguntan aquí; los escritores se migran después, uno por uno y con huella.
 */
(function () {
  'use strict';

  // 480 y no 96 (el ejemplo del plan): 96 no divide el quintillo de negra (19,2) y la exportación ya
  // escribe 480 por negra; con la misma cifra no hay una segunda conversión que redondee.
  const TICKS_POR_NEGRA = 480;
  // La vista de siempre: la semicorchea. En 4/4 son los 16 pasos del compás que lee todo el motor.
  const PASOS_POR_NEGRA = 4;
  const TICKS_POR_PASO = TICKS_POR_NEGRA / PASOS_POR_NEGRA;   // 120

  const pasosATicks = (pasos) => Math.round((Number(pasos) || 0) * TICKS_POR_PASO);
  const ticksAPasos = (ticks) => (Number(ticks) || 0) / TICKS_POR_PASO;

  function clipEnTicks(midiClip) {
    return Boolean(midiClip && midiClip.ticksPorNegra === TICKS_POR_NEGRA);
  }
  const notaEnTicks = (nota, midiClip) => clipEnTicks(midiClip) && nota && Number.isFinite(Number(nota.startTick));

  // La CELDA de la rejilla en la que dispara la nota. En un clip de pasos es el redondeo de
  // `startStep` que el disparo y la verja hacían ya (el `subStep` no cambia de celda: se agenda
  // como desplazamiento dentro de ella). En un clip de ticks, la celda que contiene el tick.
  function celdaDeInicio(nota, midiClip) {
    if (notaEnTicks(nota, midiClip)) return Math.floor(Number(nota.startTick) / TICKS_POR_PASO);
    return Math.round(Number(nota && nota.startStep) || 0);
  }
  // Lo que la nota se aparta de su celda, en fracción de paso (0..1): el `subStep` del editor, o el
  // resto del tick. El disparo lo convierte en segundos con el paso VIVO, así sigue al tempo.
  function fraccionDePaso(nota, midiClip) {
    if (notaEnTicks(nota, midiClip)) return (Number(nota.startTick) % TICKS_POR_PASO) / TICKS_POR_PASO;
    return Number(nota && nota.subStep) || 0;
  }
  // Duración en pasos, con fracción si la tiene. El clip de pasos devuelve el campo tal cual: cada
  // lector conserva su propio `Math.max(1, Math.round(...))`, que es parte de su comportamiento.
  function duracionEnPasos(nota, midiClip) {
    if (notaEnTicks(nota, midiClip) && Number.isFinite(Number(nota.durationTicks))) return ticksAPasos(nota.durationTicks);
    return Number(nota && nota.durationSteps);
  }
  // Inicio exacto en ticks: lo que necesita la exportación MIDI (480 por negra, la misma cifra).
  function inicioEnTicks(nota, midiClip) {
    if (notaEnTicks(nota, midiClip)) return Number(nota.startTick);
    return ((Number(nota && nota.startStep) || 0) + (Number(nota && nota.subStep) || 0)) * TICKS_POR_PASO;
  }
  function duracionEnTicks(nota, midiClip) {
    if (notaEnTicks(nota, midiClip) && Number.isFinite(Number(nota.durationTicks))) return Number(nota.durationTicks);
    return (Number(nota && nota.durationSteps) || 0) * TICKS_POR_PASO;
  }

  // LA VISTA DE UN CLIP EN TICKS. Cada escritor migrado escribe ticks y llama a esto al terminar,
  // para que las pasadas y lectores que aún piensan en pasos vean la nota donde suena. La vista
  // se REESCRIBE entera: lo que se edite en pasos sobre un clip en ticks se pierde, y eso es lo que
  // `vistaDesincronizada` delata.
  function sellarVista(midiClip) {
    if (!clipEnTicks(midiClip) || !Array.isArray(midiClip.notes)) return 0;
    let selladas = 0;
    for (const nota of midiClip.notes) {
      if (!nota || !Number.isFinite(Number(nota.startTick))) continue;
      const inicio = Number(nota.startTick);
      nota.startStep = Math.floor(inicio / TICKS_POR_PASO);
      const resto = (inicio % TICKS_POR_PASO) / TICKS_POR_PASO;
      if (resto > 0) nota.subStep = resto; else delete nota.subStep;
      if (Number.isFinite(Number(nota.durationTicks))) nota.durationSteps = Math.max(1, Math.round(Number(nota.durationTicks) / TICKS_POR_PASO));
      selladas += 1;
    }
    return selladas;
  }
  // Notas de un clip en ticks cuya vista ya no dice lo mismo que sus ticks: una pasada en pasos las
  // movió (o un `{ ...nota, startStep }` copió ticks viejos). Es la vara de la fase 2: cada escritor
  // migrado debe dejar esto en 0 al final de la cadena de acabado.
  function vistaDesincronizada(midiClip) {
    if (!clipEnTicks(midiClip) || !Array.isArray(midiClip.notes)) return [];
    return midiClip.notes.filter((nota) => nota && Number.isFinite(Number(nota.startTick)) && (
      Math.floor(Number(nota.startTick) / TICKS_POR_PASO) !== Number(nota.startStep)
      || (Number.isFinite(Number(nota.durationTicks))
        && Math.max(1, Math.round(Number(nota.durationTicks) / TICKS_POR_PASO)) !== Number(nota.durationSteps))));
  }

  window.ResolucionDeClip = Object.freeze({
    TICKS_POR_NEGRA, PASOS_POR_NEGRA, TICKS_POR_PASO,
    pasosATicks, ticksAPasos, clipEnTicks,
    celdaDeInicio, fraccionDePaso, duracionEnPasos, inicioEnTicks, duracionEnTicks,
    sellarVista, vistaDesincronizada,
  });
})();
