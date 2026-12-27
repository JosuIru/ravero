/**
 * LOS GOLPES DEL COMPÁS, DECIDIDOS AL COMPONER (2026-11-06, docs/PLAN-MOTOR-LIBRERIA-2026-09-16.md §3g).
 *
 * Hay golpes de batería que no están en ningún clip ni en el patrón: el render (schedule-note) los decidía paso a paso
 * mirando el estado de ese instante. El baterista de la banda, los fantasmas de caja y los golpes de cadencia. Así no
 * existían en ninguna partitura: ni el MIDI, ni la huella, ni las varas, ni un render que solo leyera lo compuesto los
 * veía, y al tocar con el AutoDJ apagado (Composer, export) se decidían con el estado de otra canción.
 *
 * Aquí cada fuente se registra con `decidir(pasoAbsoluto)`, que devuelve los golpes de ese paso como DATOS (qué pieza,
 * fuerza base, adelanto), sin tocarlos. El momento de decidir es uno: `prepararCompas(compas)`, que run-sequencer-step
 * llama justo después de componer el compás siguiente (y Motor.componer en cada compás de la canción). Al sonar, cada
 * fuente pide `delPaso(nombre, pasoAbsoluto)` y solo MEZCLA: nivel del arreglo, bus, mute y solo.
 *
 * La FIRMA de lo que se usó al preparar (inicio y número de canción, receta, filas del patrón): si al sonar ha cambiado,
 * lo preparado no vale y se decide al sonar. Medido con el baterista: sin firma, 1-4 pasos distintos en ~750, todos en
 * la arrancada de la canción (el compás se preparaba antes de saberse dónde empezaba).
 *
 * Espía de equivalencia: `GolpesDelCompas.espiar()` vuelve a decidir al sonar y cuenta en `.comparado` (por fuente)
 * los pasos iguales, los distintos y los que se decidieron al sonar.
 */
(function () {
  'use strict';

  const PASOS = 16;
  const fuentes = new Map();
  let preparado = { compas: null, porFuente: null, firma: null };
  let comparado = null;

  function filaComoTexto(fila) {
    return Array.isArray(fila) ? fila.map((golpe) => (golpe ? 1 : 0)).join('') : '';
  }
  function firmaDelCompas(patron = (window.state || {}).patterns || {}) {
    const estado = window.state || {};
    return [
      Number(estado.autoComposerSongStartStep) || 0,
      Number(estado.autoComposerSongCounter) || 0,
      estado.autoComposerSongRecipe?.name || '',
      filaComoTexto(patron.kick), filaComoTexto(patron.snare),
    ].join('|');
  }

  /** @param {string} nombre @param {{ decidir: (pasoAbsoluto: number) => object[] }} fuente */
  function registrar(nombre, fuente) {
    fuentes.set(nombre, fuente);
  }

  function decidirSinFallar(nombre, pasoAbsoluto) {
    try { return fuentes.get(nombre).decidir(pasoAbsoluto) || []; } catch (error) {
      window.RedDeFallos?.avisar(error, `golpes del compás: ${nombre}`);
      return [];
    }
  }

  /**
   * Las filas que SONARÁN en el compás que empieza en `primerPaso`. Si una pista tiene clip en el arreglo, en el paso 0
   * syncMixerPatternsFromArrangement pisa state.patterns con ese clip, y lo que escribió el compositor en el paso 15 no
   * llega a sonar. Medido en reggae (11-06): applyReggaeDrums escribe kick y snare al componer y el clip las pisa en el
   * 0, así que la firma no cuadraba y el 68 % de los pasos se decidía al sonar. Se prepara contra el clip, como suena.
   */
  function patronQueSonara(primerPaso) {
    const estado = window.state || {};
    const patron = estado.patterns || {};
    if (typeof window.getArrangementPatternForTrack !== 'function' || typeof window.normalizeArrangementStepValue !== 'function') return patron;
    let conClips = null;
    for (const pista of Object.keys(patron)) {
      // Con clips del motor y el autocompositor encendido suena lo compuesto (sync-mixer-patterns.js, 2026-11-16).
      if (window.syncMixerPatternsFromArrangement?.mandaLoCompuesto?.(pista, primerPaso)) continue;
      const delClip = window.getArrangementPatternForTrack(pista, primerPaso);
      if (!delClip) continue;
      conClips = conClips || { ...patron };
      conClips[pista] = Array.from({ length: PASOS }, (_, paso) => window.normalizeArrangementStepValue(delClip[paso]));
    }
    return conClips || patron;
  }

  function prepararCompas(compas) {
    const primerPaso = Math.max(0, Math.round(Number(compas) || 0)) * PASOS;
    const estado = window.state || {};
    const patronDeAhora = estado.patterns;
    const patron = patronQueSonara(primerPaso);
    const porFuente = {};
    // Las fuentes leen state.patterns (el bombo del baterista, shouldTrackPlay de los fantasmas): mientras deciden ven
    // las filas del compás que preparan. Síncrono, y se devuelve el original pase lo que pase.
    if (patron !== patronDeAhora) estado.patterns = patron;
    try {
      for (const nombre of fuentes.keys()) {
        porFuente[nombre] = [];
        for (let paso = 0; paso < PASOS; paso += 1) porFuente[nombre].push(decidirSinFallar(nombre, primerPaso + paso));
      }
    } finally {
      if (patron !== patronDeAhora) estado.patterns = patronDeAhora;
    }
    preparado = { compas: primerPaso / PASOS, porFuente, firma: firmaDelCompas(patron) };
  }

  function huellaDeGolpes(lista) {
    return lista.map((golpe) => JSON.stringify(golpe, Object.keys(golpe).sort())).sort().join(',');
  }

  /** Los golpes de una fuente en un paso: lo preparado si vale, o decidido ahora. */
  function delPaso(nombre, pasoAbsoluto) {
    if (!fuentes.has(nombre)) return [];
    const compas = Math.floor(pasoAbsoluto / PASOS);
    const paso = ((pasoAbsoluto % PASOS) + PASOS) % PASOS;
    const lista = preparado.compas === compas && preparado.firma === firmaDelCompas()
      ? preparado.porFuente?.[nombre]?.[paso] || null : null;
    if (comparado) {
      const cuenta = comparado[nombre] || (comparado[nombre] = { iguales: 0, distintos: 0, sinPreparar: 0, ejemplos: [] });
      if (!lista) cuenta.sinPreparar += 1;
      else {
        const alSonar = decidirSinFallar(nombre, pasoAbsoluto);
        if (huellaDeGolpes(lista) === huellaDeGolpes(alSonar)) cuenta.iguales += 1;
        else {
          cuenta.distintos += 1;
          if (cuenta.ejemplos.length < 6) cuenta.ejemplos.push({ pasoAbsoluto, preparado: huellaDeGolpes(lista), alSonar: huellaDeGolpes(alSonar) });
        }
      }
    }
    return lista || decidirSinFallar(nombre, pasoAbsoluto);
  }

  /** Lo de un compás como dato, para la foto de Motor.componer: { compas, porFuente } o null si no hay golpes. */
  function fotoDelCompas(compas) {
    if (preparado.compas !== compas) prepararCompas(compas);
    const hayGolpes = Object.values(preparado.porFuente || {}).some((pasos) => pasos.some((golpes) => golpes.length));
    return hayGolpes ? JSON.parse(JSON.stringify({ compas: preparado.compas, porFuente: preparado.porFuente })) : null;
  }

  /** Repone lo grabado (Composer, export): manda sobre lo que decidiría el estado de ahora. Tras reponer el patrón. */
  function reponerCompas(grabado) {
    if (!grabado || !grabado.porFuente) return;
    preparado = { compas: grabado.compas, porFuente: grabado.porFuente, firma: firmaDelCompas() };
  }

  function espiar() { comparado = {}; }

  window.GolpesDelCompas = Object.freeze({
    registrar, prepararCompas, delPaso, fotoDelCompas, reponerCompas, espiar,
    get comparado() { return comparado; },
  });
})();
