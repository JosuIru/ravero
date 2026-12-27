/**
 * CHORD FITNESS — GA de progresiones armónicas (mejor-de-N + mutación)
 * ============================================================================
 * Cierra el lazo GA de fitness sobre los ACORDES (drums y melodía ya lo tienen):
 * en vez de inyectar la primera progresión que sale del n-gram de acordes, se
 * generan K candidatas, se puntúan con teoría funcional y se mutan las mejores.
 *
 * Igual que en melodía, la fitness es 100% TEORÍA a propósito: las candidatas ya
 * salen del modelo entrenado con datos reales del género (el idioma viene de
 * serie); aquí solo se elige la mejor FORMA de bucle: cadencia de vuelta (el
 * "loop seam"), variedad de acordes, movimiento de fundamentales y equilibrio
 * funcional (tónica/subdominante/dominante).
 *
 * SIN CONSUMIDOR DESDE EL 2026-12-26: chord-ngram-sampler.js ya no sortea al arrancar, lleva escritas las
 * 171 progresiones que este GA eligió con la semilla de abajo. El archivo se queda por dos cosas: pone el
 * valor por defecto de LEARNED_PROGRESSIONS_SEED, que las varas y el motor de Node siguen leyendo, y es la
 * receta con la que salió esa tabla, por si algún día se rehace con un corpus de licencia limpia.
 *
 * Diag:  window.__chordGaStats
 */
(function() {
  'use strict';

  const stats = { evaluadas: 0, progresiones: 0, mejorasMutacion: 0, ultimoScore: 0 };

  // AZAR DE LAS MUTACIONES (2026-09-16). El GA corre al CARGAR (inyección de progresiones
  // aprendidas) y sus mutaciones tiraban del Math.random compartido: el resultado dependía de
  // cuántos scripts habían tirado dados antes → 35 géneros con un pool distinto entre la app y
  // el bundle del motor (rotaciones de la misma progresión). Mismo criterio que
  // chord-ngram-sampler: con window.LEARNED_PROGRESSIONS_SEED (número) azar propio y estable;
  // sin él, Math.random como siempre.
  // SEMBRADO POR DEFECTO EN LA APP (2026-10-08, decisión del usuario): sin semilla, cada sesión del
  // navegador sorteaba otro pool y un enlace de canción abierto otro día traía otra armonía. Ahora la
  // app usa la del motor de Node, la radio y la huella; la variedad sigue viniendo de la gramática
  // armónica y del sorteo por canción y sección. Este archivo carga antes que chord-ngram-sampler, así
  // que el valor por defecto se pone aquí, una vez. Vuelta atrás: LEARNED_PROGRESSIONS_SEED = false.
  if (window.LEARNED_PROGRESSIONS_SEED === undefined) window.LEARNED_PROGRESSIONS_SEED = 20260916;
  let azarPropio = null;
  function azarDeMutacion() {
    if (window.LEARNED_PROGRESSIONS_SEED === false) return Math.random();   // Number(false) es 0: sembraría
    const semilla = Number(window.LEARNED_PROGRESSIONS_SEED);
    if (!Number.isFinite(semilla)) return Math.random();
    if (!azarPropio) {
      let estadoAzar = (semilla ^ 0x5bd1e995) >>> 0;
      azarPropio = function mulberry32() {
        estadoAzar |= 0; estadoAzar = (estadoAzar + 0x6D2B79F5) | 0;
        let t = Math.imul(estadoAzar ^ (estadoAzar >>> 15), 1 | estadoAzar);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    return azarPropio();
  }

  // ---------- parseo de grados romanos ----------

  const NUMERAL_SEMIS = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };

  // "bVII" → {rootPc:10, quality:'maj'} · "ii_dim" → {rootPc:2, quality:'dim'}
  function parseRoman(token) {
    const m = /^([#b]?)([ivIV]+)(_dim)?$/.exec(String(token || '').trim());
    if (!m) return null;
    const numeral = m[2];
    const base = NUMERAL_SEMIS[numeral.toLowerCase()];
    if (base === undefined) return null;
    let rootPc = base;
    if (m[1] === 'b') rootPc = (rootPc + 11) % 12;
    else if (m[1] === '#') rootPc = (rootPc + 1) % 12;
    const quality = m[3] ? 'dim' : (numeral === numeral.toLowerCase() ? 'min' : 'maj');
    return { rootPc, quality };
  }

  function fingerprintProgresion(sequence) {
    return Array.isArray(sequence) ? sequence.join('-') : '';
  }

  // ---------- fitness ----------

  /**
   * Puntúa una progresión (array de grados romanos) como BUCLE de 4-8 acordes.
   * @returns {number} score 0..1 aprox; 0 si no parsea.
   */
  function scoreProgression(sequence) {
    if (!Array.isArray(sequence) || sequence.length < 2) return 0;
    const acordes = sequence.map(parseRoman);
    if (acordes.some((a) => a === null)) return 0;

    // 1) CADENCIA DE VUELTA (loop seam: último → primero). El bucle se recorre en
    //    círculo; la vuelta fuerte es lo que hace que "pida" repetirse.
    const intervaloVuelta = ((acordes[0].rootPc - acordes[acordes.length - 1].rootPc) + 12) % 12;
    let scoreCadencia;
    if (intervaloVuelta === 5) scoreCadencia = 1.0;        // V→I (autentica)
    else if (intervaloVuelta === 2) scoreCadencia = 0.85;  // bVII→I / IV→V (modal)
    else if (intervaloVuelta === 7) scoreCadencia = 0.8;   // IV→I (plagal)
    else if (intervaloVuelta === 1 || intervaloVuelta === 11) scoreCadencia = 0.75; // semitono (frigia)
    else if (intervaloVuelta === 0) scoreCadencia = 0.3;   // mismo acorde en la costura: bucle estático
    else scoreCadencia = 0.55;

    // 2) ANCLA: empezar en la tónica (mayor o menor) ancla la tonalidad; empezar
    //    fuera (vi-IV-I-V) es válido pero un punto menos.
    const scoreAncla = acordes[0].rootPc === 0 ? 1 : 0.65;

    // 3) VARIEDAD: acordes distintos y sin repeticiones inmediatas (I-I-x suena
    //    a relleno en un bucle corto).
    const distintos = new Set(sequence.map(String)).size;
    let repeticionesInmediatas = 0;
    for (let i = 1; i < sequence.length; i += 1) {
      if (String(sequence[i]) === String(sequence[i - 1])) repeticionesInmediatas += 1;
    }
    const ratioDistintos = distintos / sequence.length;
    const scoreVariedad = Math.max(0, Math.min(1, (ratioDistintos - 0.4) / 0.6)) * Math.max(0, 1 - repeticionesInmediatas * 0.5);

    // 4) MOVIMIENTO de fundamentales: cuartas/quintas (motor funcional) y pasos
    //    (suavidad) son fuertes; el tritono de raíz, áspero salvo idioma concreto.
    let movimientos = 0, fuertes = 0, tritonos = 0;
    for (let i = 1; i < acordes.length; i += 1) {
      const intervalo = ((acordes[i].rootPc - acordes[i - 1].rootPc) + 12) % 12;
      movimientos += 1;
      if (intervalo === 5 || intervalo === 7 || intervalo === 1 || intervalo === 2 || intervalo === 10 || intervalo === 11) fuertes += 1;
      if (intervalo === 6) tritonos += 1;
    }
    const scoreMovimiento = movimientos > 0
      ? Math.max(0, (fuertes / movimientos) - tritonos * 0.3)
      : 0;

    // 5) EQUILIBRIO FUNCIONAL: que haya algo de subdominante (IV/ii) y algo de
    //    dominante (V/vii/bVII) además de la tónica — el ciclo de tensión-reposo.
    const raices = new Set(acordes.map((a) => a.rootPc));
    const haySubdominante = raices.has(5) || raices.has(2);
    const hayDominante = raices.has(7) || raices.has(11) || raices.has(10);
    const scoreFuncion = 0.5 + (haySubdominante ? 0.25 : 0) + (hayDominante ? 0.25 : 0);

    const scoreBase = (
      scoreCadencia * 0.25 +
      scoreAncla * 0.10 +
      scoreVariedad * 0.25 +
      scoreMovimiento * 0.20 +
      scoreFuncion * 0.20
    );

    // 6) PERIODO ANTECEDENTE/CONSECUENTE (auditoría 07-23, progresiones de 8): el punto
    //    medio (compás 4) en dominante = SEMICADENCIA (la pregunta queda abierta) y la
    //    vuelta del bucle resuelve (ya premiada en scoreCadencia) = la respuesta. Es la
    //    forma del periodo clásico de 8. Solo pesa en secuencias largas (≥8).
    if (acordes.length >= 8) {
      const medio = acordes[Math.floor(acordes.length / 2) - 1];
      const esDominanteMedio = medio && (medio.rootPc === 7 || medio.rootPc === 11 || medio.rootPc === 10);
      const scorePeriodo = esDominanteMedio ? 1 : 0.45;
      return scoreBase * 0.88 + scorePeriodo * 0.12;
    }
    return scoreBase;
  }

  // ---------- mutaciones ----------

  // Rotación: empezar el bucle por otro acorde (cambia ancla y costura a la vez).
  function mutarRotacion(sequence) {
    const k = 1 + Math.floor(azarDeMutacion() * (sequence.length - 1));
    return sequence.slice(k).concat(sequence.slice(0, k));
  }

  // Intercambio de dos acordes interiores adyacentes (re-ordena la tensión).
  function mutarIntercambio(sequence) {
    if (sequence.length < 4) return null;
    const i = 1 + Math.floor(azarDeMutacion() * (sequence.length - 3));
    const copia = sequence.slice();
    const temporal = copia[i];
    copia[i] = copia[i + 1];
    copia[i + 1] = temporal;
    return copia;
  }

  // ---------- selección ----------

  /**
   * Genera K candidatas con `generar()` (que devuelve un array de grados romanos),
   * las puntúa, muta la mejor y devuelve la ganadora que NO esté en
   * `evitarFingerprints` (dedup del pool). null si ninguna vale.
   * @param {object} opts {generar, candidates, evitarFingerprints}
   */
  function pickBestProgression(opts) {
    const numCandidatas = Math.max(1, Math.min(10, Number(opts.candidates) || 6));
    const evitar = opts.evitarFingerprints || new Set();

    let mejor = null;
    let mejorScore = -1;
    for (let intento = 0; intento < numCandidatas; intento += 1) {
      let candidata = null;
      try { candidata = opts.generar(); } catch (_e) { candidata = null; }
      if (!Array.isArray(candidata) || candidata.length < 2) continue;
      if (evitar.has(fingerprintProgresion(candidata))) continue;
      const score = scoreProgression(candidata);
      stats.evaluadas += 1;
      if (score > mejorScore) { mejorScore = score; mejor = candidata; }
    }
    if (!mejor) return null;

    for (const mutar of [mutarRotacion, mutarIntercambio]) {
      const mutante = mutar(mejor);
      if (!mutante || evitar.has(fingerprintProgresion(mutante))) continue;
      const score = scoreProgression(mutante);
      stats.evaluadas += 1;
      if (score > mejorScore) {
        mejorScore = score;
        mejor = mutante;
        stats.mejorasMutacion += 1;
      }
    }

    stats.progresiones += 1;
    stats.ultimoScore = +mejorScore.toFixed(3);
    return { sequence: mejor, score: mejorScore, fingerprint: fingerprintProgresion(mejor) };
  }

  const api = { pickBestProgression, scoreProgression, parseRoman };
  if (typeof window !== 'undefined') {
    window.ChordFitness = api;
    window.__chordGaStats = () => ({ ...stats });
    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[ChordFitness] cargado');
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
