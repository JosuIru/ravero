/**
 * LA SUSPENSIÓN QUE RESUELVE — el retardo 4-3, que es lo que hace que un acorde "llegue".
 * ============================================================================
 * Del pase de oficio musical (2026-08-30): el catálogo tenía `sus2` y `sus4` en la tabla
 * de extensiones y repartidos por los `chordModes` de medio catálogo… pero como ACORDE
 * ESTÁTICO. Un acorde suspendido que dura todo el compás y se va sin resolver no es una
 * suspensión: es un color. La suspensión de verdad es un gesto EN EL TIEMPO —la cuarta
 * suena donde se espera la tercera, roza, y baja a ella— y es la mitad que faltaba: sin la
 * resolución no hay tensión, porque nada se resuelve.
 *
 * Aquí no se inventa armonía: se RETRASA la tercera que el acorde ya tenía. La cuarta que
 * suena antes sale de la misma raíz (+5), así que el acorde sigue siendo el suyo y la
 * progresión no se toca. Por eso puede correr como pase de cierre sobre el clip ya escrito,
 * igual que el sostén del pad o la respiración.
 *
 * DÓNDE SÍ Y DÓNDE NO:
 *   · Solo en voces que SOSTIENEN acordes (chords, keys, strings, pad). En un comping de
 *     house o el chank del funk las notas son golpes cortos y el retardo no tiene dónde
 *     pasar — y fundir esos golpes ya destruyó un género una vez (el ostinato de dark).
 *   · Solo si la nota empieza en el tiempo fuerte y dura media parte o más: la suspensión
 *     necesita sitio para rozar antes de bajar.
 *   · Solo si de verdad hay una TERCERA que retrasar (3 o 4 semitonos sobre la raíz). Si el
 *     acorde ya es sus o es un power chord, no hay nada que suspender y se deja.
 *   · Dosis por género, con DEFECTO 0. Es un giro de idioma, no un adorno universal: en
 *     gospel, soul y el pop de estribillo es la firma; en techno no pinta nada.
 *
 * Y no en todos los compases: cae en los de FINAL DE FRASE (el cuarto de cada cuatro), que
 * es donde el oído espera el giro. Determinista por compás y canción — sin `Math.random`,
 * para que el mismo tema suene igual dos veces, pero cambiando de canción a canción.
 *
 * Knobs: window.SUSPENSION_4_3 = false lo desactiva;
 *        window.SUSPENSION_DOSIS (0..2) escala la tabla.
 */
(function () {
  'use strict';

  // Dosis = probabilidad de que un final de frase lleve suspensión. Defecto 0: un género
  // que no está aquí no la lleva (fallback conservador, la lección de siempre).
  const DOSIS_POR_GENERO = {
    // Donde el retardo 4-3 ES el idioma: la música de iglesia y sus hijas.
    gospel: 0.7, soul: 0.6, blues: 0.45,
    // Cantables: el sus4 que cae en el estribillo antes de la tercera.
    pop: 0.5, rock: 0.45, hardrock: 0.4, country: 0.45, indie: 0.45, emo: 0.5,
    // Escrita: la suspensión es material de contrapunto, no adorno.
    classical: 0.6, orchestral: 0.55, cinematic: 0.55, medieval: 0.5, celtic: 0.45,
    // Electrónica de acordes tenidos: el sus del house y el pad de trance viven de esto.
    house: 0.4, deephouse: 0.45, progressive: 0.4, trance: 0.4, ambient: 0.4,
    synthwave: 0.35, postrock: 0.5, shoegaze: 0.45,
  };

  const PISTAS_QUE_SOSTIENEN = /^(chords|keys|strings|pad|synth_pad)$/;

  function dosisDelGenero(genero) {
    if (window.SUSPENSION_4_3 === false) return 0;
    const clave = String(genero || '').toLowerCase();
    const base = DOSIS_POR_GENERO[clave] ?? DOSIS_POR_GENERO[clave.split('-')[0]];
    if (!Number.isFinite(Number(base))) return 0;
    const escala = Number.isFinite(Number(window.SUSPENSION_DOSIS))
      ? Math.max(0, Math.min(2, Number(window.SUSPENSION_DOSIS))) : 1;
    return Math.max(0, Math.min(1, Number(base) * escala));
  }

  /** Sorteo determinista: mismo compás de la misma canción → misma decisión. */
  function dadoDeterminista(compasAbsoluto, cancion) {
    const x = Math.sin((Number(compasAbsoluto) || 0) * 12.9898 + (Number(cancion) || 0) * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  /**
   * Reescribe las notas de UN compás para que la tercera llegue tarde.
   * Función pura: recibe y devuelve notas, no toca estado.
   *
   * @param {Array} notas          notas del compás {pitch, startStep, durationSteps, velocity}
   * @param {number} raizDelCompas midi de la raíz del acorde (para saber cuál es la tercera)
   * @param {Object} opciones      {pasosPorCompas, inicioDelCompas}
   * @returns {Array|null} notas nuevas, o null si este compás no admite suspensión
   */
  function retrasarLaTercera(notas, raizDelCompas, opciones) {
    if (!Array.isArray(notas) || !notas.length || !Number.isFinite(Number(raizDelCompas))) return null;
    const pasosPorCompas = Number((opciones || {}).pasosPorCompas) || 16;
    const inicio = Number((opciones || {}).inicioDelCompas) || 0;
    const mitad = Math.floor(pasosPorCompas / 2);
    const raiz = Math.round(Number(raizDelCompas));

    // La candidata: tercera del acorde, en el tiempo fuerte, con sitio para rozar.
    let candidata = null;
    for (const nota of notas) {
      const inicioRelativo = (Number(nota.startStep) || 0) - inicio;
      if (inicioRelativo !== 0) continue;
      const duracion = Number(nota.durationSteps) || 0;
      if (duracion < mitad) continue;
      const intervalo = ((Math.round(Number(nota.pitch) || 0) - raiz) % 12 + 12) % 12;
      if (intervalo !== 3 && intervalo !== 4) continue;
      // De haber varias (dobladas en octava), la más grave: es la que conduce.
      if (!candidata || Number(nota.pitch) < Number(candidata.pitch)) candidata = nota;
    }
    if (!candidata) return null;

    // ¿Está la CUARTA ya sonando en otra voz? Entonces no se suspende: la suspensión
    // quedaría al unísono con ella y el roce —que es el efecto— no se oiría.
    const cuartaEnClaseDeAltura = (raiz + 5) % 12;
    for (const nota of notas) {
      if (nota === candidata) continue;
      if (((Math.round(Number(nota.pitch) || 0)) % 12 + 12) % 12 === cuartaEnClaseDeAltura) return null;
    }

    const salida = [];
    for (const nota of notas) {
      if (nota !== candidata) { salida.push(nota); continue; }
      const duracion = Number(nota.durationSteps) || 0;
      const pitchTercera = Math.round(Number(nota.pitch) || 0);
      // Un tono o semitono por encima: la CUARTA JUSTA sobre la raíz, en la misma octava
      // que la tercera que sustituye (por eso se calcula desde el pitch, no desde la raíz:
      // así la voz no salta de registro).
      const pitchCuarta = pitchTercera + (5 - (((pitchTercera - raiz) % 12 + 12) % 12));
      salida.push({
        ...nota,
        pitch: pitchCuarta,
        durationSteps: mitad,
      });
      salida.push({
        ...nota,
        pitch: pitchTercera,
        startStep: inicio + mitad,
        durationSteps: Math.max(1, duracion - mitad),
        // La resolución entra MÁS SUAVE que la suspensión: la tensión está en la cuarta y
        // la tercera es el descanso. Tocarlas igual de fuerte deshace el gesto.
        velocity: Math.max(1, Math.round((Number(nota.velocity) || 90) * 0.88)),
      });
    }
    return salida;
  }

  /** ¿Lleva suspensión este compás? Final de frase + dosis del género. */
  function esteCompasSuspende(compasAbsoluto, genero, cancion) {
    const dosis = dosisDelGenero(genero);
    if (dosis <= 0) return false;
    const compas = Number(compasAbsoluto) || 0;
    if (((compas % 4) + 4) % 4 !== 3) return false;   // el cuarto de cada cuatro: el giro
    return dadoDeterminista(compas, cancion) < dosis;
  }

  window.retrasarLaTercera = retrasarLaTercera;
  window.esteCompasSuspende = esteCompasSuspende;
})();
