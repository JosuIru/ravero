/**
 * TONADA DE ZORTZIKO (2026-10-03, «el zortiko no suena muy zortiko»).
 * ====================================================================
 * El zortziko vasco no tenía melodía propia: las plantillas del celta son tonadas irlandesas y
 * escocesas (reel, jig) y el vasco quedaba con el modelo, en 4/4. Esto compone una tonada QUE
 * NACE en 5/8: cada compás son 10 semicorcheas (5 corcheas, agrupadas 2+3; la rejilla vive en
 * celta-idiom → celtaMeter.rejilla58) y el ritmo sale de las células del zortziko:
 *   · la cojera  — corchea, negra, corchea, corchea (la figura que lo hace reconocible);
 *   · larga      — negra y tres corcheas;
 *   · corrida    — las cinco corcheas (para que la frase avance);
 *   · adornada   — dos semicorcheas de arranque y la negra al final;
 *   · reposo     — negra y negra con puntillo (media cadencia);
 *   · final      — negra con puntillo y negra (cierre).
 * FORMA de 8 compases: A (4) acaba en suspenso, en la 5ª; B (4) sube y cierra en la tónica. La
 * tonada es la MISMA toda la canción (semilla por canción): vuelve, se reconoce, se puede tararear.
 * La melodía va por grados de la escala que suena, sobre todo por pasos, con algún salto de 3ª.
 *
 * Solo la usa celta-idiom cuando la receta es zortziko y ZORTZIKO_58 está encendido.
 */
(function () {
  'use strict';

  // [semicorchea de inicio (0-9), duración en semicorcheas]
  const CELULAS = {
    cojera: [[0, 2], [2, 4], [6, 2], [8, 2]],
    larga: [[0, 4], [4, 2], [6, 2], [8, 2]],
    corrida: [[0, 2], [2, 2], [4, 2], [6, 2], [8, 2]],
    adornada: [[0, 1], [1, 1], [2, 2], [4, 2], [6, 4]],
    reposo: [[0, 4], [4, 6]],
    final: [[0, 6], [6, 4]],
  };
  // El ritmo de los 8 compases (A: 0-3, B: 4-7), con dos variantes por canción para no ser siempre igual.
  const PLANES = [
    ['cojera', 'larga', 'cojera', 'reposo', 'corrida', 'cojera', 'larga', 'final'],
    ['larga', 'cojera', 'corrida', 'reposo', 'cojera', 'adornada', 'cojera', 'final'],
  ];
  const PASOS_POR_SEMICORCHEA = 1.6;
  const tonadasPorCancion = new Map(); // clave de canción y escala → las notas de los 8 compases (en grados)

  function azar(semilla) {
    let estado = (semilla >>> 0) || 1;
    return () => {
      estado ^= estado << 13; estado >>>= 0;
      estado ^= estado >>> 17;
      estado ^= estado << 5; estado >>>= 0;
      return estado / 4294967296;
    };
  }

  /** Grado (1 = tónica, puede pasar de 7) → MIDI sobre la escala viva, tónica en [55,64] como el resto del celta. */
  function gradoAMidi(grado, intervalos, tonica) {
    const escala = Array.isArray(intervalos) && intervalos.length ? intervalos : [0, 2, 3, 5, 7, 9, 10];
    const indice = Math.round(grado) - 1;
    const octava = Math.floor(indice / escala.length);
    // La tónica, en [55,64] (G3-E4), igual que gradoAPitch del celta: el cuerpo de la tonada en A4-D5.
    let base = 55 + ((((Number(tonica) || 62) - 55) % 12) + 12) % 12;
    if (base > 64) base -= 12;
    return base + octava * 12 + escala[((indice % escala.length) + escala.length) % escala.length];
  }

  /** Las notas (en grados) de los 8 compases de la tonada de esta canción. */
  function componer(semilla) {
    const tirar = azar(semilla);
    const plan = PLANES[Math.floor(tirar() * PLANES.length)];
    const compases = [];
    // A arranca en 1, 3 o 5 y se mueve por la 4ª-6ª; B arranca arriba (5-8) y baja a la tónica.
    let grado = [1, 3, 5][Math.floor(tirar() * 3)];
    for (let compas = 0; compas < 8; compas += 1) {
      const celula = CELULAS[plan[compas]];
      const notas = [];
      if (compas === 4) grado = 5 + Math.floor(tirar() * 4);
      celula.forEach(([inicio, duracion], indice) => {
        const ultimaDelCompas = indice === celula.length - 1;
        if (compas === 3 && ultimaDelCompas) grado = 5;          // A: suspenso en la 5ª
        else if (compas === 7 && ultimaDelCompas) grado = 1;     // B: cierra en la tónica
        else if (compas === 7 && indice === celula.length - 2) grado = 2; // y llega por el paso de arriba
        else if (!(compas === 0 && indice === 0) && !(compas === 4 && indice === 0)) {
          // Por pasos casi siempre; algún salto de 3ª; la nota larga de la cojera (la negra) tiende a quedarse.
          const r = tirar();
          const paso = r < 0.36 ? 1 : r < 0.72 ? -1 : r < 0.84 ? 2 : r < 0.94 ? -2 : 0;
          grado += paso;
          const techo = compas < 4 ? 6 : 8;
          if (grado > techo) grado -= 2;
          if (grado < 1) grado += 2;
        }
        notas.push({ grado, inicio, duracion, acento: inicio === 0 ? 1 : inicio === 4 || inicio === 6 ? 0.5 : 0 });
      });
      compases.push(notas);
    }
    return compases;
  }

  /**
   * La tonada para los compases [compasDeInicio, +compases) de un clip, como notas MIDI en la
   * rejilla de 16 pasos (cada semicorchea de 5/8 en su paso: el microtiempo lo pone getStepTiming).
   */
  function tonadaDeZortziko(compasDeInicio, compases, pasosPorCompas, intervalos, tonica, crearNota) {
    const rejilla = window.celtaMeter && window.celtaMeter.rejilla58;
    if (!rejilla) return null;
    const estado = window.state || {};
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const clave = cancion + '|' + (Array.isArray(intervalos) ? intervalos.join(',') : '') + '|' + tonica;
    if (!tonadasPorCancion.has(clave)) {
      if (tonadasPorCancion.size > 8) tonadasPorCancion.clear();
      tonadasPorCancion.set(clave, componer(cancion * 7919 + 1013));
    }
    const tonada = tonadasPorCancion.get(clave);
    const notas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const delPeriodo = tonada[(((compasDeInicio + compas) % 8) + 8) % 8];
      for (const { grado, inicio, duracion, acento } of delPeriodo) {
        const paso = compas * pasosPorCompas + rejilla.pasos[inicio];
        const pasos = Math.max(1, Math.round(duracion * PASOS_POR_SEMICORCHEA));
        const fuerza = Math.round(82 + acento * 22);
        notas.push(crearNota(gradoAMidi(grado, intervalos, tonica), paso, pasos, fuerza));
      }
    }
    return notas.length ? notas : null;
  }

  /**
   * Dos pasos vecinos de la rejilla caen en la MISMA semicorchea de 5/8 (1 y 2, 4 y 5, 6 y 7, 9 y 10,
   * 11 y 12, 14 y 15): un adorno o un anticipo un paso antes de su nota sonaría A LA VEZ que ella.
   * Cada semicorchea tiene su paso titular (rejilla58.pasos); si en un compás hay notas en el titular
   * y en el otro, se quitan las del otro. Las notas del MISMO paso (los acordes) no se tocan.
   */
  function limpiarColisiones58(notas, pasosPorCompas) {
    const rejilla = window.celtaMeter && window.celtaMeter.rejilla58;
    if (!rejilla || !Array.isArray(notas)) return notas;
    const sitioDe = (nota) => {
      const inicio = Math.round(Number(nota.startStep) || 0);
      const dentro = ((inicio % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
      const paso = Math.min(15, Math.round(dentro * 16 / pasosPorCompas));
      const slot = rejilla.slotDePaso[paso];
      return { clave: Math.floor(inicio / pasosPorCompas) * 10 + slot, titular: rejilla.pasos[slot] === paso };
    };
    const conTitular = new Set();
    for (const nota of notas) { const sitio = sitioDe(nota); if (sitio.titular) conTitular.add(sitio.clave); }
    return notas.filter((nota) => { const sitio = sitioDe(nota); return sitio.titular || !conTitular.has(sitio.clave); });
  }

  /** Lo mismo para un clip entero, al final de todos los retoques (refresh-managed-clip-midi). */
  function limpiarClipEn58(clip) {
    const estado = window.state || {};
    if (window.ZORTZIKO_58 === false || String(estado.autoComposerGenre || '').toLowerCase() !== 'celtic' || window.celtaMeter() !== '5/8') return;
    const midi = clip && (clip.midiClip || (window.midiClips && clip.midiClipId != null ? window.midiClips[clip.midiClipId] : null)
      || (typeof window.getMidiClip === 'function' && clip.midiClipId != null ? window.getMidiClip(clip.midiClipId) : null));
    if (!midi || !Array.isArray(midi.notes) || midi.notes.length < 2) return;
    const limpias = limpiarColisiones58(midi.notes, window.STEPS || 16);
    if (limpias.length !== midi.notes.length) midi.notes = limpias;
  }

  if (typeof window.celtaMeter === 'function') {
    window.celtaMeter.tonadaDeZortziko = tonadaDeZortziko;
    window.celtaMeter.limpiarColisiones58 = limpiarColisiones58;
    window.celtaMeter.limpiarClipEn58 = limpiarClipEn58;
  }
})();
