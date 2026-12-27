/**
 * SEMILLAS — un solo dueño para sembrar el azar determinista y elegir de una lista por clave. (2026-10-05)
 * ================================================================================================
 * Plan docs/PLAN-SANEAR-EL-MOTOR-2026-10-05.md, tanda S1 (contratos del núcleo). El mismo día aparecieron
 * dos fallos que hacían repetir música, los dos en esto:
 *   · `phraseStableIndex` (phrase-plan) era un hash lineal tomado módulo 7-8: claves que difieren en dos
 *     dígitos colisionaban SIEMPRE (las canciones 13 y 20 con la misma progresión, en todos los no-banda).
 *   · `StrudelPatterns.hashSeed(género, compás, sal)` usa TRES argumentos y pasa el segundo a entero: con
 *     más partes las sobrantes se perdían y un texto valía 0 (todas las candidatas con la misma semilla).
 * Y la lógica estaba copiada en tres archivos (gramática armónica, partitura única, plan de frases). Aquí
 * vive una vez, con su contrato comprobado por `npm run check:contratos`.
 *
 *   Semillas.azar(...partes)        → () => [0, 1)  determinista; TODAS las partes cuentan. Las llamadas de
 *                                      siempre (género, nº, sal) dan exactamente la secuencia de StrudelPatterns.
 *   Semillas.indiceEstable(clave, n) → entero en [0, n), repartido sin colisiones sistemáticas.
 *   Semillas.dadoDelCompas(familia, género, voz, compás) → el dado de un generador de frases en ese compás.
 *   Semillas.tiradaEnVivo(familia)   → una tirada del bucle en vivo, sembrada por el compás de la canción.
 *   Semillas.salDeLaSesion()         → '' o '@semilla': lo que las NOTAS añaden para variar entre sesiones.
 *   Semillas.tiradaPorClave(...partes) → una tirada [0, 1) por (género, canción, partes): la humanización del clip.
 *
 * Autónomo a propósito (no lee StrudelPatterns): el orden de carga no puede cambiar la música.
 */
(function () {
  'use strict';

  // Idéntico a StrudelPatterns.mulberry32 / hashSeed (strudel-drum-variation.js).
  function mulberry32(semilla) {
    let a = semilla >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function fnv1a(texto) {
    let h = 2166136261 >>> 0;
    for (let indice = 0; indice < texto.length; indice += 1) { h ^= texto.charCodeAt(indice); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  /**
   * Azar determinista sembrado por todas las partes.
   * @param {...(string|number)} partes
   * @returns {() => number}
   */
  function azar(...partes) {
    const textos = partes.map((parte) => String(parte ?? ''));
    // Compatibilidad exacta con hashSeed(género, compás, sal): la forma de siempre no cambia de música.
    if (textos.length <= 3 && /^-?\d+$/.test(textos[1] ?? '0')) {
      return mulberry32(fnv1a(`${textos[0] || ''}:${(Number(textos[1]) | 0)}:${textos[2] || ''}`));
    }
    return mulberry32(fnv1a(`${textos[0] || ''}:0:${textos.slice(1).join('|')}`));
  }

  /**
   * Índice estable de una clave en [0, modulo), con avalancha final (finalizador de murmur3) para que
   * claves parecidas no caigan juntas. Knob: window.PROGRESION_HASH_MEZCLADO = false (el lineal de antes).
   * @param {string} clave
   * @param {number} modulo
   * @returns {number}
   */
  function indiceEstable(clave, modulo) {
    const texto = String(clave);
    let h = 0;
    for (let indice = 0; indice < texto.length; indice += 1) h = (h * 31 + texto.charCodeAt(indice)) | 0;
    if (window.PROGRESION_HASH_MEZCLADO !== false) {
      h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    }
    const n = Math.max(1, Math.floor(Number(modulo) || 1));
    return ((h % n) + n) % n;
  }

  /**
   * El dado de un generador de frases POR COMPÁS (2026-10-19, PLAN-DIEZ F5.2): se resiembra con (género,
   * canción, familia, voz, compás) solo cuando cambia la clave desde la última llamada de esa familia, así
   * los candidatos del GA de un mismo compás siguen la secuencia (salen distintos) y la misma canción
   * compone las mismas frases. Sin compás conocido no hay nada que reproducir: Math.random.
   * @param {string} familia  @param {string} genero  @param {string} voz  @param {number} compas
   * @returns {() => number}
   */
  /**
   * La sal de la SESIÓN: las NOTAS dependen de la semilla de sesión (como el Math.random que resiembra
   * SemillaDeSesion cada compás); la IDENTIDAD de la canción —receta, forma, tono, progresión— no, porque el
   * enlace ?n= la reproduce por (género, nº). Sin sesión sembrada (sondas, arnés) es '' y no cambia nada.
   * @returns {string}
   */
  function salDeLaSesion() {
    const semilla = window.SemillaDeSesion && typeof window.SemillaDeSesion.semilla === 'function' ? window.SemillaDeSesion.semilla() : null;
    return semilla === null || semilla === undefined ? '' : `@${semilla}`;
  }

  const dadosPorFamilia = new Map();
  function dadoDelCompas(familia, genero, voz, compas) {
    const compasNumerico = Number(compas);
    if (!Number.isFinite(compasNumerico)) return Math.random;
    const cancion = Number((window.state && window.state.autoComposerSongCounter) || 0);
    const sesion = salDeLaSesion();
    const clave = `${genero}|${cancion}|${voz || ''}|${compasNumerico}${sesion}`;
    const previo = dadosPorFamilia.get(familia);
    if (previo && previo.clave === clave) return previo.dado;
    const dado = azar(String(genero || familia), cancion, `${familia}:${voz || ''}:${compasNumerico}${sesion}`);
    dadosPorFamilia.set(familia, { clave, dado });
    return dado;
  }

  /**
   * Una tirada del bucle EN VIVO (run-bar y compañía): el dado de la familia en el compás de la canción que
   * suena, el mismo reloj que publica run-bar (autoComposerBarEnCancion). Knob: AZAR_SEMBRADO = false.
   * @param {string} familia
   * @returns {number} en [0, 1)
   */
  function tiradaEnVivo(familia) {
    const estado = window.state || {};
    if (window.AZAR_SEMBRADO === false) return Math.random();
    const compas = Math.max(0, Math.round(Number(estado.autoComposerBarEnCancion) || 0));
    return dadoDelCompas(familia, String(estado.autoComposerGenre || ''), '', compas)();
  }

  /**
   * Una tirada por CLAVE (2026-11-03, PLAN-DIEZ F5.2): la humanización que se ESCRIBE en el clip (la velocidad
   * de un golpe, la corchea que se suelta). Sale de (género, canción, pista, compás, paso…) y no del orden de
   * las llamadas: la misma nota del mismo compás tiene la misma vida aunque otra pista se componga antes o
   * después. Lleva la sal de la sesión, como las notas. Knob: AZAR_SEMBRADO = false → Math.random.
   * @param {...(string|number)} partes
   * @returns {number} en [0, 1)
   */
  function tiradaPorClave(...partes) {
    if (window.AZAR_SEMBRADO === false) return Math.random();
    const estado = window.state || {};
    return azar('clave', String(estado.autoComposerGenre || ''), Number(estado.autoComposerSongCounter) || 0, ...partes, salDeLaSesion())();
  }

  window.Semillas = { azar, indiceEstable, mulberry32, dadoDelCompas, tiradaEnVivo, tiradaPorClave, salDeLaSesion };
})();
