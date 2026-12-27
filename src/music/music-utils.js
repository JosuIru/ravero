// Utilidades de música/arreglo: duración de step, fills, progresiones y parámetros de
// transición. Migradas del monolito app.js (lote 117). Deps globales (runtime):
// GENRE_FILL_PATTERNS (src/config/pattern-configs.js), TRANSITION_TYPES
// (src/config/music-configs.js), suggestNextChord, getRecommendedTransition (src/) y state.
// Las caches de stepDuration son PROPIAS de este archivo (ver nota dentro): dependían de
// app.js y eso rompía el arranque.
(function () {
  "use strict";

  // CACHES PROPIAS (2026-07-28). Antes eran `let` top-level en app.js y este archivo las
  // reasignaba "vía el global lexical scope". Ese patrón depende de que app.js —que es el
  // ÚLTIMO script de index.html— ya se haya ejecutado: un `let` top-level vive en zona
  // muerta hasta que corre su script, así que CUALQUIER llamada a stepDuration() antes de
  // ese momento lanza "ReferenceError: _stepDurationBpmCache is not defined" y se lleva por
  // delante lo que estuviera arrancando. Es el mismo patrón de globales bare que ya ha
  // mordido otras veces en el arranque.
  //
  // Viven aquí, dentro del IIFE, que es donde se usan: nadie más las lee (comprobado) y así
  // el módulo deja de depender del orden de carga.
  let _stepDurationCache = 0;
  let _stepDurationBpmCache = 0;

  // Duración (s) de un step a 16ths del BPM actual, con caché por BPM.
  function stepDuration() {
    if (state.bpm === _stepDurationBpmCache && _stepDurationCache > 0) {
      return _stepDurationCache;
    }
    const safeBpm = (Number.isFinite(state.bpm) && state.bpm > 0) ? state.bpm : 120;
    _stepDurationBpmCache = state.bpm;
    _stepDurationCache = 60 / safeBpm / 4;
    return _stepDurationCache;
  }

  /**
   * Duración REAL (s) de una nota de N pasos, con los límites atados al TEMPO.
   * ==========================================================================
   * "Cuando baja la velocidad de las canciones se alargan las notas, y al revés cuando
   * sube" (oído 07-26). El mecanismo era ese — límites que no siguen al tempo — aunque
   * el efecto iba justo del revés: las duraciones se clampaban a un intervalo FIJO en
   * segundos de reloj de pared (0.12 … 2.2), y un segundo no significa lo mismo a 64 BPM
   * que a 190. Medido:
   *
   *   BPM  64 (soleá, siguiriya, ambient) → una nota de compás entero pide 3.75 s y
   *        sonaba 2.20: se CORTABA el 41%. Los pads, las cuerdas sostenidas y la nota
   *        final de una falseta se quedaban a medias justo en los géneros más lentos.
   *   BPM 190 (gabber, drum&bass)         → una semicorchea pide 0.079 s y sonaba 0.12:
   *        se ALARGABA un 52%, así que las notas se pisaban unas a otras y embarraban.
   *
   * Los dos límites existían por buenas razones y siguen existiendo, pero ahora en
   * unidades musicales: el suelo es "nunca más larga que su propio paso" (que es lo que
   * evita el solape) y el techo "nunca más de un compás" (que es lo que evita las notas
   * colgadas acaparando voces). Encima quedan dos topes absolutos de seguridad, que solo
   * actúan en tempos extremos: 0.05 s abajo (por debajo no se oye como nota) y el techo
   * duro de arriba, que en modo lite se aprieta porque una nota larga = una voz ocupada.
   *
   * Knob: window.NOTE_DURATION_TEMPO_AWARE = false vuelve al clamp fijo de antes.
   */
  function noteSecondsFromSteps(steps, opciones) {
    const config = opciones || {};
    const pasos = Math.max(0.25, Number(steps) || 1);
    const duracionDePaso = (Number(config.stepDur) > 0) ? Number(config.stepDur) : stepDuration();
    const pedido = duracionDePaso * pasos;
    if (window.NOTE_DURATION_TEMPO_AWARE === false) {
      return Math.max(Number(config.sueloFijo) || 0.12, Math.min(Number(config.techoDuro) || 2.2, pedido));
    }
    // Techo duro: en modo lite se mantiene el de siempre — con el hilo de audio justo, una
    // nota que dura el doble es una voz retenida el doble, y eso es lo que ahoga al móvil.
    const modoLite = window.__NGM_REAL_MOBILE === true;
    // EL TECHO DE MÓVIL NO PUEDE CORTAR UNA NOTA QUE SOLO PIDE SU PROPIO COMPÁS
    // (2026-09-22, oído desde el teléfono: "el sonido de fondo tiene un montón de cortes
    // todo el rato, es como un sssss ss ssss… es el ruido gris de fondo de algunas caras").
    //
    // Ese ruido es LA CAMA (preset `cama`, noise 0.10, ataque 0,5 s y release 1,4 s), que se
    // escribe como UNA nota por compás justamente para sonar CONTINUA. El techo duro de
    // modo lite, 2,2 s, la cortaba a media nota y dejaba el resto del compás en silencio: la
    // cama entraba y se iba una vez por compás, y eso es exactamente un `sssss ss ssss`.
    // Medido en punto único, nota de compás entero, con escritorio como control:
    //
    //     BPM    55    64    72    85   100   120   140
    //     móvil  50%   41%   34%   22%    8%    0%    0%   ← porcentaje que se CORTA
    //     escr.   0%    0%    0%    0%    0%    0%    0%
    //
    // O sea que por debajo de ~110 BPM se cortaba SIEMPRE, y "algunas caras" son las lentas.
    // No era un tempo extremo: era medio catálogo (ambient, chill, blues, flamenco hondo).
    //
    // El techo de modo lite existe por una razón buena y se conserva — "una nota que dura el
    // doble es una voz retenida el doble, y eso es lo que ahoga al móvil"— pero NO se aplica
    // a una nota que solo pide su propio compás: ahí no ahorra nada real (el compás siguiente
    // vuelve a disparar la misma voz, con su ataque) y cuesta un agujero audible. Se sube
    // hasta un compás y nunca más allá del techo de escritorio, así que una nota colgada de
    // varios compases sigue acotada.
    //
    // SIN PRECIPICIO (2026-10-01, oído: "en ingravidez y sus derivados, en radio, algo corta las
    // notas"). La excepción de arriba solo valía si la nota pedía UN compás o menos; en cuanto
    // pedía un paso más caía de golpe a 2,2 s. Y la cuna de sueño escribe notas de 18 pasos (un
    // compás y dos pasos de ligado): a 60 BPM, 16 pasos sonaban 4,0 s y 18 pasos sonaban 2,2.
    // Medido en la radio de sueño como móvil: 15 de 130 notas recortadas, el 19 % del sonido
    // pedido (en escritorio, 2,5 %). Ahora la nota que pide más de un compás suena UN compás
    // —lo mismo que ya concede el escritorio— y sigue acotada: nunca más de 5 s.
    const unCompas = duracionDePaso * 16;
    const techoLite = Math.max(2.2, Math.min(unCompas, 5.0));
    const techoDuro = Number(config.techoDuro) || (modoLite ? techoLite : 5.0);
    const compasesDeCola = Number(config.compasesDeCola) > 0 ? Number(config.compasesDeCola) : 1;
    const techo = Math.min(techoDuro, Math.max(2.2, duracionDePaso * 16 * compasesDeCola));
    const suelo = Math.max(0.05, Math.min(Number(config.sueloFijo) || 0.12, duracionDePaso * 0.9));
    return Math.max(suelo, Math.min(techo, pedido));
  }

  /**
   * Desplazamiento (s) de un adorno expresado como FRACCIÓN DE PASO.
   * Los idiomas escriben microShift en segundos, y varios de ellos documentan la intención
   * en unidades musicales ("a medio paso", "apretujada justo antes del pulso"). Un valor
   * fijo solo cumple esa intención a un tempo: 0.09 s es medio paso a 83 BPM, pero el 72%
   * del paso a 120 y el 38% a 64 — el mismo adorno cae en sitios distintos según lo rápida
   * que vaya la canción. Esto lo expresa donde debe estar, en fracción del paso.
   */
  function microShiftDePaso(fraccionDePaso, stepDurOpcional) {
    const duracionDePaso = (Number(stepDurOpcional) > 0) ? Number(stepDurOpcional) : stepDuration();
    return Number((duracionDePaso * (Number(fraccionDePaso) || 0)).toFixed(4));
  }

  // Patrón de fill aleatorio para género/pista (fallback techno).
  function getGenreFillPattern(genre, track) {
    const genreFills = GENRE_FILL_PATTERNS[genre] || GENRE_FILL_PATTERNS.techno;
    const trackFills = genreFills[track];
    if (!trackFills || trackFills.length === 0) return null;
    return trackFills[Math.floor(Math.random() * trackFills.length)];
  }

  // getGenreEnergyAtPosition y suggestNextSection RETIRADAS (auditoría 07-29): ningún
  // llamador en todo el repo, y su tabla (GENRE_ENERGY_CURVES) también se retiró. La
  // energía por género que suena de verdad es GENRE_ENERGY_PROFILES
  // (src/autocomposer/get-macro-phase-profile.js); las secciones las decide el plan de
  // canción (build-song-plan-v1). No mejorar código muerto.

  // Genera una progresión de acordes (índices) encadenando suggestNextChord.
  function generateChordProgression(length = 4, genre = 'house', startChord = 0) {
    const progression = [startChord];
    let current = startChord;
    for (let i = 1; i < length; i++) {
      current = suggestNextChord(current, genre);
      progression.push(current);
    }
    return progression;
  }

  // Parámetros de la transición recomendada entre dos secciones.
  function getTransitionParams(fromSection, toSection) {
    const type = getRecommendedTransition(fromSection, toSection);
    return TRANSITION_TYPES[type] || TRANSITION_TYPES.smooth;
  }

  // EL DESLIZAMIENTO VIAJA CON LA NOTA (2026-10-11). Los idiomas escriben `slideFromMidi` como altura ABSOLUTA
  // (celta-idiom, maqam, la 303…) y después el pliegue de registro (refresh-managed-clip-midi) mueve la nota de
  // octava: el origen quedaba a 12 semitonos, el sampler lo tomaba por salto (acota a ≤7) y la nota entraba seca.
  // Espiado en balcánico: de 61 glissandi escritos, cero audibles. Quien mueva una nota, que la mueva con esto.
  // Knob: window.DESLIZA_CON_LA_NOTA = false.
  function moverNotaConSuDeslizamiento(nota, semitonos) {
    nota.pitch = Number(nota.pitch) + semitonos;
    if (window.DESLIZA_CON_LA_NOTA !== false && Number(nota.slideFromMidi) > 0) nota.slideFromMidi = Number(nota.slideFromMidi) + semitonos;
  }
  window.moverNotaConSuDeslizamiento = moverNotaConSuDeslizamiento;
  window.stepDuration = stepDuration;
  window.noteSecondsFromSteps = noteSecondsFromSteps;
  window.microShiftDePaso = microShiftDePaso;
  window.getGenreFillPattern = getGenreFillPattern;
  window.generateChordProgression = generateChordProgression;
  window.getTransitionParams = getTransitionParams;
})();
