/**
 * LOS REDOBLES SOBRE EL PATRÓN, DECIDIDOS AL COMPONER (2026-11-06, golpes-del-compas.js).
 *
 * Dos redobles que subdividen un golpe del patrón en golpes rápidos con fuerza que decae:
 *  · TRAP/DRILL, charles: algunas corcheas se parten en 2-3 golpes (dobles de fusa / tresillos), el sello del trap.
 *  · JUNGLE/DNB/BREAKBEAT, caja: algunas cajas del break disparan 2-4 golpes, el «brrrap» del amen.
 * Aquí se decide SI hay redoble en un paso y DE CUÁNTOS golpes; la hora y la fuerza salen del golpe del patrón al
 * sonar (schedule-note), y solo suena si el patrón golpea en ese paso. Con el dado del compás (canción, compás de la
 * canción, pista, paso): antes de 2026-11-06 era Math.random y dos escuchas de la misma canción redoblaban en sitios
 * distintos.
 */
(function () {
  'use strict';

  const PASOS = 16;
  const REDOBLES = [
    { generos: ['trap', 'drill'], pistas: ['hihat', 'hihat-close', 'hihat-closed'], clave: 'charles',
      probabilidad: 0.22, golpes: (tirada) => (tirada < 0.55 ? 2 : 3) },
    { generos: ['jungle', 'drumandbass', 'breakbeat'], pistas: ['snare', 'rimshot'], clave: 'caja',
      probabilidad: 0.15, golpes: (tirada) => 2 + Math.floor(tirada * 3) },
  ];

  /** Los redobles de un paso: [{ pista, golpes, decae }] (decae: 'charles' | 'caja', la curva de fuerza). */
  function decidirRedobles(pasoAbsoluto) {
    const estado = window.state || {};
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    const paso = ((pasoAbsoluto % PASOS) + PASOS) % PASOS;
    const compasDeLaCancion = Math.floor((pasoAbsoluto - (Number(estado.autoComposerSongStartStep) || 0)) / PASOS);
    const salida = [];
    for (const redoble of REDOBLES) {
      if (!redoble.generos.includes(genero)) continue;
      for (const pista of redoble.pistas) {
        const tirada = (queSeDecide) => (window.Semillas?.tiradaPorClave
          ? window.Semillas.tiradaPorClave('redoble', pista, compasDeLaCancion, paso, `${redoble.clave}-${queSeDecide}`) : Math.random());
        if (tirada('entra') < redoble.probabilidad) salida.push({ pista, golpes: redoble.golpes(tirada('golpes')), decae: redoble.clave });
      }
    }
    return salida;
  }

  window.GolpesDelCompas?.registrar('redobles', { decidir: decidirRedobles });
})();
