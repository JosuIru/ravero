/**
 * LA VOZ DE ARRIBA DEL COMPING CANTA (2026-12-21)
 * ================================================
 * El usuario: «las melodías de acompañantes siempre son como familiares en todos los géneros». Medido en 30 géneros:
 * ningún acompañamiento copia frases de otro, pero todos se escriben igual. La nota de ARRIBA de la guitarra rítmica y
 * de las teclas se repite en el 50-86 % de los ataques (pop, rock, hard rock…) y casi nada se mueve por grado. Un
 * guitarrista o un teclista de verdad mueve esa voz aunque el acorde no cambie, y ese gesto es lo que distingue a cada
 * estilo:
 *   vaiven      rock / hard rock: la quinta sube a la sexta en el 2 y el 4 y vuelve (el boogie de toda la vida).
 *   bordadura   pop: la nota de arriba sube a su vecina de la escala en el centro del compás y vuelve.
 *   descenso    soul / funk / gospel / r&b: la voz de arriba baja por grados sobre el acorde quieto (8-♭7-6, la línea
 *               de cliché de soul): tal cual en la primera mitad, un grado abajo en la tercera negra, dos en la cuarta.
 *   alterna     reggae / ska: el skank alterna dos posturas, golpe sí golpe no con la vecina de arriba (el «sus» que
 *               entra y sale entre chop y chop).
 * No se inventa armonía: solo la voz de arriba de un acorde QUIETO (misma nota arriba en tres ataques o más) se mueve a
 * su vecina diatónica de arriba, y solo si no roza a semitono con otra voz del mismo golpe. No toca el riff de la
 * canción (__delRiff) ni el compás donde ya cae la suspensión 4→3 (suspension-que-resuelve.js).
 * Knob: window.VOZ_DE_ARRIBA_QUE_CANTA = false.
 */
(function () {
  'use strict';

  const MANERAS = [
    { generos: /^(rock|hardrock)$/, manera: 'vaiven', dosis: { rock: 0.5, hardrock: 0.35 } },
    { generos: /^(pop)$/, manera: 'bordadura', dosis: { pop: 0.5 } },
    // 12-21, segunda tanda: soul, funk y reggae. El chank de funk quieto en el acorde de novena ES el idioma: dosis baja.
    { generos: /^(soul|gospel|rnb|funk|funkrock)$/, manera: 'descenso', dosis: { soul: 0.5, gospel: 0.5, rnb: 0.45, funk: 0.3, funkrock: 0.3 } },
    { generos: /^(reggae|ska|rocksteady)$/, manera: 'alterna', dosis: { reggae: 0.3, ska: 0.35, rocksteady: 0.4 } },
  ];
  const PISTAS = /^(guitar_rhythm|keys|chords|organ)$/;

  function maneraDelGenero(genero) {
    const fila = MANERAS.find((una) => una.generos.test(genero));
    return fila ? { manera: fila.manera, dosis: fila.dosis[genero] ?? 0.4 } : null;
  }

  function gradosDeLaEscala() {
    const madre = typeof window.gradosParaJuzgarAfinacion === 'function' ? window.gradosParaJuzgarAfinacion('vozDeArriba') : null;
    const viva = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    const grados = Array.isArray(viva) && viva.length >= 7 ? viva : madre;
    if (!Array.isArray(grados) || grados.length < 7) return null;
    return new Set(grados.map((grado) => ((Number(grado) % 12) + 12) % 12));
  }

  // La vecina diatónica de arriba, a uno o dos semitonos.
  function vecinaDeArriba(altura, grados, tonica) {
    for (const salto of [1, 2]) {
      if (grados.has((((altura + salto - tonica) % 12) + 12) % 12)) return altura + salto;
    }
    return null;
  }

  function vecinaDeAbajo(altura, grados, tonica) {
    for (const salto of [1, 2]) {
      if (grados.has((((altura - salto - tonica) % 12) + 12) % 12)) return altura - salto;
    }
    return null;
  }

  // Un dado fijo por canción y célula de dos compases: la misma canción suena igual cada vez que se rehace el clip.
  function dado(celula, cancion) {
    let valor = (Math.imul(celula + 1, 2654435761) ^ Math.imul(cancion + 7, 40503)) >>> 0;
    valor ^= valor >>> 15;
    return (valor % 1000) / 1000;
  }

  // Cuántos grados se mueve la voz de arriba en este golpe: +1 sube a la vecina, −1/−2 baja, 0 se queda.
  function gradosAMover(manera, pasoEnElCompas, pasosPorCompas, indiceDelGolpe) {
    const negra = pasosPorCompas / 4;
    if (manera === 'vaiven') return Math.floor(pasoEnElCompas / negra) % 2 === 1 ? 1 : 0;   // el 2 y el 4
    if (manera === 'descenso') return pasoEnElCompas >= negra * 3 ? -2 : (pasoEnElCompas >= negra * 2 ? -1 : 0);
    if (manera === 'alterna') return indiceDelGolpe % 2 === 1 ? 1 : 0;
    return (pasoEnElCompas >= negra * 1.5 && pasoEnElCompas < negra * 3) ? 1 : 0;           // el centro del compás
  }

  function aplicar(clip) {
    if (window.VOZ_DE_ARRIBA_QUE_CANTA === false || !clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!PISTAS.test(pista)) return;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const eleccion = maneraDelGenero(genero);
    if (!eleccion) return;
    const midiClip = window.midiClips && window.midiClips[clip.midiClipId];
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 6) return;
    const grados = gradosDeLaEscala();
    if (!grados) return;
    const tonica = (Number(window.state?.autoComposerPhraseRoot) || 48) + (Number(window.state?.autoComposerKeyShift) || 0);
    // Sin compás conocido no se mueve nada: suponer dieciséis pasos metería el gesto a destiempo en un metro impar.
    const pasosPorCompas = Number(window.STEPS);
    if (!(pasosPorCompas > 0)) return;
    const compasInicial = Math.round(Number(clip.startBar) || 0);
    const cancion = Number(window.state?.autoComposerSongCounter) || 0;
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    let movidas = 0;
    for (let compas = 0; compas < compases; compas += 1) {
      const compasAbsoluto = compasInicial + compas;
      if (dado(Math.floor(compasAbsoluto / 2), cancion) >= eleccion.dosis) continue;
      if (pista !== 'guitar_rhythm' && typeof window.esteCompasSuspende === 'function'
        && window.esteCompasSuspende(compasAbsoluto, genero, cancion)) continue;
      const desde = compas * pasosPorCompas;
      const delCompas = midiClip.notes.filter((nota) => {
        const paso = Number(nota.startStep) || 0;
        return paso >= desde && paso < desde + pasosPorCompas;
      });
      if (delCompas.some((nota) => nota.__delRiff)) continue;
      const golpes = new Map();
      for (const nota of delCompas) {
        const paso = Math.round(Number(nota.startStep) || 0);
        if (!golpes.has(paso)) golpes.set(paso, []);
        golpes.get(paso).push(nota);
      }
      if (golpes.size < 3) continue;
      const arribas = [...golpes.values()].map((golpe) => Math.max(...golpe.map((nota) => Number(nota.pitch) || 0)));
      if (new Set(arribas).size !== 1) continue;   // solo el acorde quieto: si la voz ya se mueve, se la deja
      const arriba = arribas[0];
      const unaAbajo = vecinaDeAbajo(arriba, grados, tonica);
      const destinos = { 1: vecinaDeArriba(arriba, grados, tonica), [-1]: unaAbajo,
        [-2]: unaAbajo === null ? null : vecinaDeAbajo(unaAbajo, grados, tonica) };
      const pasosOrdenados = [...golpes.keys()].sort((uno, otro) => uno - otro);
      for (const [paso, golpe] of golpes) {
        const mover = gradosAMover(eleccion.manera, paso - desde, pasosPorCompas, pasosOrdenados.indexOf(paso));
        const vecina = mover ? destinos[mover] : null;
        if (vecina === null || vecina === undefined) continue;
        const notaDeArriba = golpe.find((nota) => (Number(nota.pitch) || 0) === arriba);
        const roza = golpe.some((nota) => nota !== notaDeArriba
          && [1, 11].includes((((vecina - (Number(nota.pitch) || 0)) % 12) + 12) % 12));
        // Al bajar, la voz de arriba no se cruza con la de debajo ni se le funde en unísono: sigue siendo la de arriba.
        const seCruza = golpe.some((nota) => nota !== notaDeArriba && (Number(nota.pitch) || 0) >= vecina);
        if (!notaDeArriba || roza || seCruza) continue;
        notaDeArriba.pitch = vecina;
        notaDeArriba.velocity = Math.max(1, Math.round((Number(notaDeArriba.velocity) || 80) * 0.92));
        movidas += 1;
      }
    }
    if (movidas) {
      midiClip.__vozDeArribaQueCanta = movidas;
      midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // versión, no hora (check:motorpuro)
    }
  }

  window.VozDeArribaQueCanta = { aplicar, maneraDelGenero };
})();
