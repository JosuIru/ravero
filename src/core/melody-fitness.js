/**
 * MELODY FITNESS — micro-GA de selección de frases melódicas (mejor-de-N + mutación)
 * ============================================================================
 * Extiende el lazo GA de fitness (que solo cubría DRUMS en genetic-patterns.js) a la
 * MELODÍA: en vez de aceptar la primera frase que sale del n-gram, se generan K
 * candidatas por compás, se puntúan con heurísticas de musicalidad y se muta la
 * mejor (rotación rítmica / inyección de aire) buscando algo aún mejor.
 *
 * La fitness es 100% TEORÍA a propósito: las candidatas YA salen del modelo
 * aprendido (el idioma del género viene de serie); puntuar por verosimilitud del
 * propio modelo seleccionaría las frases más probables = más cliché, matando la
 * variedad que el sampler gana con temperatura. La teoría elige la mejor FORMA
 * (contorno, aire, estabilidad en tiempos fuertes, anti-repetición).
 *
 * Consumidor: symbolic-composer.js (bucle por compás de generateMelodyForClip).
 * Solo desktop (en móvil K=1 = comportamiento previo). Maqam y acid quedan fuera
 * (tienen estructura propia: taqsim / firma de octava+slides).
 *
 * Flags: window.MELODY_GA = false (apagar) · window.MELODY_GA_CANDIDATES (def 4)
 * Diag:  window.__melodyGaStats
 */
(function() {
  'use strict';

  const stats = { evaluadas: 0, compases: 0, mejorasMutacion: 0, ultimoScore: 0 };

  // ---------- utilidades ----------

  function esSilencio(degree) {
    return degree === null || degree === undefined || degree === 'rest';
  }

  function fingerprintFrase(degrees, durations) {
    return degrees.join(',') + '|' + durations.join(',');
  }

  // Puntúa cercanía de `valor` a la banda [lo, hi]: 1 dentro, decae fuera.
  function enBanda(valor, lo, hi, caida) {
    if (valor >= lo && valor <= hi) return 1;
    const distancia = valor < lo ? (lo - valor) : (valor - hi);
    return Math.max(0, 1 - distancia / caida);
  }

  // ---------- fitness ----------

  // Grados estables sobre el acorde (arranque de tiempo fuerte): fundamental,
  // tercera (mayor o menor) y quinta.
  const GRADOS_ESTABLES = new Set(['1', '3', 'b3', '5']);

  /**
   * Puntúa una frase candidata (espacio de grados + duraciones en steps).
   * @param {object} candidata {degrees, durations}
   * @param {object} ctxScore {toMidi: (degree)=>midi|null, prevFingerprint, stepsPorCompas}
   * @returns {number} score 0..1 aprox
   */
  function scorePhrase(candidata, ctxScore) {
    const degrees = candidata.degrees || [];
    const durations = candidata.durations || [];
    if (degrees.length === 0 || degrees.length !== durations.length) return 0;
    const stepsPorCompas = Number(ctxScore.stepsPorCompas) || 16;

    // Separar notas reales de silencios, con su step de arranque.
    const notas = [];
    let cursorStep = 0;
    let stepsSilencio = 0;
    for (let i = 0; i < degrees.length; i += 1) {
      const dur = Math.max(1, Number(durations[i]) || 1);
      if (esSilencio(degrees[i])) stepsSilencio += dur;
      else notas.push({ degree: degrees[i], startStep: cursorStep });
      cursorStep += dur;
    }
    const totalSteps = Math.max(1, cursorStep);
    if (notas.length < 2) return 0.05; // un compás casi vacío no compite

    // MIDI comparable (acorde fijo de referencia: solo importan los INTERVALOS).
    const midis = [];
    for (const nota of notas) {
      const midi = ctxScore.toMidi(nota.degree);
      midis.push(Number.isFinite(midi) ? midi : null);
    }

    // 1) Movimiento por grados conjuntos vs saltos (ideal ~55-80% conjunto).
    let intervalos = 0, conjuntos = 0, saltosGrandes = 0, terceras = 0;
    let cambiosDireccion = 0, direccionPrevia = 0;
    for (let i = 1; i < midis.length; i += 1) {
      if (midis[i] === null || midis[i - 1] === null) continue;
      const salto = midis[i] - midis[i - 1];
      const abss = Math.abs(salto);
      intervalos += 1;
      if (abss <= 2) conjuntos += 1;
      if (abss >= 3 && abss <= 6) terceras += 1;       // 3ªs/4ªs = arpegio (ni conjunto ni salto grande)
      if (abss > 9) saltosGrandes += 1;
      const direccion = Math.sign(salto);
      if (direccion !== 0 && direccionPrevia !== 0 && direccion !== direccionPrevia) cambiosDireccion += 1;
      if (direccion !== 0) direccionPrevia = direccion;
    }
    const ratioConjunto = intervalos > 0 ? conjuntos / intervalos : 0;
    const ratioTerceras = intervalos > 0 ? terceras / intervalos : 0;
    // CELTA (conjuntoFuerte): el fitness por defecto usa banda 0.5-0.85, pero los candidatos
    // celtas salen al 11-45% conjunto (todos bajo 0.5) → no DISCRIMINA y el GA elige el más
    // arpegiado por otros términos (el bug de escocés). Para celta: premia el conjunto en TODO el
    // rango (0→1) y PENALIZA el arpegio de 3ªs → el GA elige la frase que CAMINA.
    const scoreConjunto = ctxScore.conjuntoFuerte
      ? Math.max(0, Math.min(1, ratioConjunto / 0.6)) * (1 - 0.6 * ratioTerceras)
      : enBanda(ratioConjunto, 0.5, 0.85, 0.5);
    const scoreSaltos = Math.max(0, 1 - saltosGrandes * 0.45);

    // 2) Contorno: ni monótono (0 cambios) ni zigzag histérico (cambio en cada nota).
    const ratioCambios = intervalos > 1 ? cambiosDireccion / (intervalos - 1) : 0;
    const scoreContorno = enBanda(ratioCambios, 0.2, 0.65, 0.45);

    // 3) Estabilidad en tiempos fuertes (steps 0 y mitad del compás): fundamental/3ª/5ª.
    let fuertes = 0, fuertesEstables = 0;
    for (const nota of notas) {
      const stepEnCompas = nota.startStep % stepsPorCompas;
      if (stepEnCompas === 0 || stepEnCompas === Math.floor(stepsPorCompas / 2)) {
        fuertes += 1;
        const token = String(nota.degree);
        if (GRADOS_ESTABLES.has(token)) fuertesEstables += 1;
      }
    }
    const scoreEstabilidad = fuertes > 0 ? (0.4 + 0.6 * (fuertesEstables / fuertes)) : 0.7;

    // 4) AIRE: algo de silencio es idioma (call-response), demasiado es un hueco.
    const ratioSilencio = stepsSilencio / totalSteps;
    const scoreAire = enBanda(ratioSilencio, 0.05, 0.30, 0.3);

    // 5) Variedad rítmica: al menos 2 duraciones distintas; densidad cantable.
    const duracionesDistintas = new Set(durations.map(Number)).size;
    const scoreRitmo = duracionesDistintas >= 2 ? 1 : 0.45;
    const scoreDensidad = enBanda(notas.length, 3, 10, 8);

    // 6) Anti-repetición: clon del compás anterior = castigo fuerte; nota machacona
    //    (mismo grado >50% de la frase) = castigo medio.
    let scoreRepeticion = 1;
    if (ctxScore.prevFingerprint && fingerprintFrase(degrees, durations) === ctxScore.prevFingerprint) {
      scoreRepeticion = 0.15;
    } else {
      const conteoGrados = {};
      for (const nota of notas) conteoGrados[nota.degree] = (conteoGrados[nota.degree] || 0) + 1;
      const maxMismoGrado = Math.max(...Object.values(conteoGrados));
      if (maxMismoGrado / notas.length > 0.5 && notas.length >= 4) scoreRepeticion = 0.55;
    }

    // Mezcla ponderada. En CELTA el conjunto pesa MÁS (0.38) — robando a estabilidad/contorno —
    // para que el GA no elija la frase arpegiada (el bug de escocés). Resto de géneros: pesos base.
    if (ctxScore.conjuntoFuerte) {
      return (
        scoreConjunto * 0.38 +
        scoreSaltos * 0.10 +
        scoreContorno * 0.10 +
        scoreEstabilidad * 0.12 +
        scoreAire * 0.08 +
        scoreRitmo * 0.04 +
        scoreDensidad * 0.04 +
        scoreRepeticion * 0.14
      );
    }
    return (
      scoreConjunto * 0.20 +
      scoreSaltos * 0.10 +
      scoreContorno * 0.15 +
      scoreEstabilidad * 0.20 +
      scoreAire * 0.10 +
      scoreRitmo * 0.05 +
      scoreDensidad * 0.05 +
      scoreRepeticion * 0.15
    );
  }

  // ---------- mutaciones (GA: explotar a la mejor candidata) ----------

  // Desplazamiento rítmico: rota grados+duraciones una posición (anacrusa barata).
  function mutarRotacion(candidata) {
    const degrees = candidata.degrees.slice(1).concat(candidata.degrees.slice(0, 1));
    const durations = candidata.durations.slice(1).concat(candidata.durations.slice(0, 1));
    return { degrees, durations };
  }

  // Inyección de aire: convierte una nota interior en silencio (fusiona el hueco).
  function mutarAire(candidata, azar) {
    const degrees = candidata.degrees.slice();
    const durations = candidata.durations.slice();
    const indicesInteriores = [];
    for (let i = 1; i < degrees.length - 1; i += 1) {
      if (!esSilencio(degrees[i])) indicesInteriores.push(i);
    }
    if (indicesInteriores.length === 0) return null;
    // `azar`: la tirada la da quien llama (el solista, por la clave de su compás; ver tiradaDelSolista en symbolic-composer).
    const tirada = typeof azar === 'function' ? azar() : Math.random();
    const elegido = indicesInteriores[Math.min(indicesInteriores.length - 1, Math.floor(tirada * indicesInteriores.length))];
    degrees[elegido] = 'rest';
    return { degrees, durations };
  }

  // ---------- selección (la entrada que usa symbolic-composer) ----------

  /**
   * Genera K candidatas con `generar()`, las puntúa, muta la mejor y devuelve la
   * ganadora. Devuelve null si ninguna candidata es válida (el caller cae a su
   * comportamiento previo).
   *
   * MODO soloMutacion (generadores CON ESTADO interno entre llamadas — electronic
   * P/R, pentatónico, jazz, orchestral): se llama a `generar()` UNA sola vez (el
   * estado avanza exactamente como sin GA) y solo compiten las MUTACIONES contra
   * la original; un mutante necesita superar a la original por un MARGEN para
   * ganar (no cambiar por cambiar).
   *
   * @param {object} opts {generar, toMidi, prevFingerprint, candidates, stepsPorCompas, soloMutacion, azar}
   */
  function pickBestPhrase(opts) {
    const soloMutacion = opts.soloMutacion === true;
    const numCandidatas = soloMutacion ? 1 : Math.max(1, Math.min(8, Number(opts.candidates) || 4));
    const ctxScore = {
      toMidi: opts.toMidi,
      prevFingerprint: opts.prevFingerprint || null,
      stepsPorCompas: opts.stepsPorCompas || 16,
      conjuntoFuerte: opts.conjuntoFuerte === true,   // celta: prioriza el movimiento conjunto en el fitness
    };

    let mejor = null;
    let mejorScore = -1;
    for (let intento = 0; intento < numCandidatas; intento += 1) {
      let candidata = null;
      try { candidata = opts.generar(); } catch (_e) { candidata = null; }
      if (!candidata || !Array.isArray(candidata.degrees) || candidata.degrees.length === 0) continue;
      if (!Array.isArray(candidata.durations) || candidata.durations.length !== candidata.degrees.length) continue;
      const score = scorePhrase(candidata, ctxScore);
      stats.evaluadas += 1;
      if (score > mejorScore) { mejorScore = score; mejor = candidata; }
    }
    if (!mejor) return null;

    // Una generación de mutación sobre la mejor (rotación + aire). En soloMutacion
    // el mutante debe SUPERAR por margen (la original es la voz canónica del
    // generador; solo se sustituye si la mejora de forma es clara).
    const margenMutacion = soloMutacion ? 0.04 : 0;
    for (const mutar of [mutarRotacion, mutarAire]) {
      const mutante = mutar(mejor, opts.azar);
      if (!mutante) continue;
      const score = scorePhrase(mutante, ctxScore);
      stats.evaluadas += 1;
      if (score > mejorScore + margenMutacion) {
        mejorScore = score;
        mejor = mutante;
        stats.mejorasMutacion += 1;
      }
    }

    stats.compases += 1;
    stats.ultimoScore = +mejorScore.toFixed(3);
    return {
      degrees: mejor.degrees,
      durations: mejor.durations,
      score: mejorScore,
      fingerprint: fingerprintFrase(mejor.degrees, mejor.durations),
    };
  }

  const api = { pickBestPhrase, scorePhrase };
  if (typeof window !== 'undefined') {
    window.MelodyFitness = api;
    window.__melodyGaStats = () => ({ ...stats });
    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[MelodyFitness] cargado');
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
