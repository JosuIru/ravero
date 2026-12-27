/**
 * EL PLATILLO MARCA LA ENTRADA, NO EL COMPÁS.
 * ============================================================================
 * OÍDO (2026-09-09, el usuario en bossanova): «un adorno de percusión que se repite en loop
 * constante e igual». Medido acto seguido sobre los snapshots de 63 géneros: en 32 de ellos
 * el crash suena en el paso 0 de TODOS los compases, y siempre con la misma fila
 * (`1000000000000000`) — bossanova, salsa, soul, rock, metal, house, breakbeat, jungle,
 * drumandbass, synthwave, reggaeton…
 *
 * La causa es de libro: el patrón de crash vive en la tabla de cada género (drums-rhythm.js:
 * `crash: [1,0,0,…]`), la tabla dura UN compás y se aplica a todos por igual. Nadie decidía
 * en qué compás entra el platillo, así que entraba en todos.
 *
 * Y un platillo cada cuatro tiempos no es un adorno: es un metrónomo brillante. Un batería lo
 * usa para ABRIR algo —la entrada de una sección, el remate de un fill, el arranque de una
 * frase larga— y precisamente porque no está siempre, cuando llega significa algo. Ahí está
 * además su coste: es el golpe con más energía de agudos del kit, y repetido a cada compás se
 * come el aire de todo lo demás (la fuga brillante de drumsBus ya documentada en schedule-note).
 *
 * CUÁNDO ENTRA, entonces:
 *   · en el primer compás de una sección (la entrada de verdad),
 *   · en el compás que remata un fill (el platillo cierra el redoble),
 *   · y cada ocho compases, que es donde cae la frontera de frase larga.
 * En el resto, silencio. El ride y el hihat siguen llevando el pulso: no se pierde brillo
 * continuo, se pierde el golpe repetido.
 *
 * Knob: window.PLATILLO_DE_ENTRADA = false (vuelve al crash en todos los compases).
 * Diagnóstico: window.PlatilloDeEntrada.estado().
 */
(function () {
  'use strict';

  const CADA_N_COMPASES = 8;
  const stats = { consultas: 0, entradas: 0, callados: 0 };

  function compasActual() {
    const estado = window.state || {};
    const enCancion = Number(estado.autoComposerBarEnCancion);
    if (Number.isFinite(enCancion)) return Math.max(0, Math.round(enCancion));
    const pasos = Number(estado.playbackStepCounter) || 0;
    return Math.floor(pasos / (window.STEPS || 16));
  }

  /** Nombre de la sección que suena en un paso dado (o null si no hay arreglo). */
  function seccionEnPaso(paso) {
    if (typeof window.getArrangementForStep !== 'function') return null;
    try { return window.getArrangementForStep(paso)?.name || null; } catch (e) { return null; }
  }

  /**
   * ¿Este compás lleva platillo? Se llama solo cuando el patrón ya dice que sí, así que aquí
   * únicamente se decide si ESTE compás es de los que abren algo.
   */
  // `pasoDelPlatillo` (2026-11-06): el paso por el que se pregunta. golpes-del-compas.js lo decide al componer el compás
  // siguiente, cuando el paso que suena es todavía el último del anterior. Sin él, el que suena.
  function entraElPlatillo(pasoDelPlatillo) {
    if (window.PLATILLO_DE_ENTRADA === false) return true;
    stats.consultas += 1;
    const estado = window.state || {};
    const pasosPorCompas = window.STEPS || 16;
    const compas = compasActual();

    // 1) Primer compás de sección: se compara la sección de este paso con la del compás
    //    anterior. Es la entrada que el platillo existe para marcar.
    const pasoActual = Number.isFinite(pasoDelPlatillo) ? pasoDelPlatillo : (Number(estado.playbackStepCounter) || 0);
    const seccionAhora = seccionEnPaso(pasoActual);
    const seccionAntes = seccionEnPaso(Math.max(0, pasoActual - pasosPorCompas));
    if (seccionAhora && seccionAntes && seccionAhora !== seccionAntes) { stats.entradas += 1; return true; }

    // 2) Remate de fill: el redoble termina y el platillo lo cierra. Los campos son los que
    //    el motor escribe de verdad —el guardián check:statehuerfano cazó al vuelo los dos
    //    que me había inventado, que es exactamente para lo que está—: el contador de compases
    //    de fill de transición y el acento de fill de batería.
    const enFill = Number(estado.autoComposerTransitionFillBarsLeft) > 0
      || Number(estado.autoComposerDrumFillAccentBarsLeft) > 0
      || estado.autoComposerDrumFillAccent === true;
    if (enFill) { stats.entradas += 1; return true; }

    // 3) Frontera de frase larga.
    if (compas % CADA_N_COMPASES === 0) { stats.entradas += 1; return true; }

    stats.callados += 1;
    return false;
  }

  window.PlatilloDeEntrada = {
    entraElPlatillo,
    estado() {
      const total = stats.entradas + stats.callados;
      return {
        ...stats,
        porcentajeQueSuena: total ? Math.round(100 * stats.entradas / total) : null,
      };
    },
  };
})();
