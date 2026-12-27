/**
 * EL COLCHÓN DE LAS BANDAS — acordes sostenidos donde antes había relleno
 * ============================================================================
 * EL HUECO, medido el 2026-09-04 con `npm run audita` sobre 19 géneros: en punk, metal,
 * rock y blues la pista `synth_pad` la escribía ClipNotes —la ruta genérica, que convierte
 * el patrón del secuenciador en notas— con 153 a 315 notas por ficha. En punk eso eran MÁS
 * notas que la propia guitarra rítmica (315 contra 300), y 11,8 por compás contra sus 4,9.
 * Un colchón que mete el doble de notas que la guitarra no es un colchón: es una pista
 * peleándose con ella (6 choques de semitono medidos entre las dos).
 *
 * POR QUÉ ESTABA ASÍ, y no fue un descuido: el pad acordal genérico (generarPadTrance)
 * excluye a las bandas a propósito, y su comentario lo explica — "tienen su propia
 * maquinaria de teclas". La tiene: HammondSostiene. Pero el Hammond escribe en `keys`, y
 * `synth_pad` se quedó sin nadie. La exclusión era correcta; el hueco que dejaba, no.
 *
 * QUÉ TOCA ESTE COLCHÓN, y por qué así:
 *
 *  · LA TERCERA, que es lo que el género no tiene. La guitarra de rock toca POWER CHORDS:
 *    fundamental y quinta, sin tercera — por eso suenan igual de bien en mayor que en
 *    menor. El teclado de una banda existe justo para eso, para decir de qué color es el
 *    acorde. Doblar la fundamental y la quinta sería añadir volumen y ninguna información.
 *
 *  · REGISTRO ALTO, por encima del muro. La rítmica vive entre 40 y 55; el bajo, debajo.
 *    Meter el colchón ahí es competir por el mismo sitio, y eso es lo que medían los
 *    choques. Aquí va de 62 para arriba: se oye como aire, no como otra guitarra.
 *
 *  · UNA NOTA POR COMPÁS, sostenida. Es la diferencia entre un colchón y un acompañamiento.
 *    El Hammond de al lado PUNTÚA (medio compás, alternos); este SOSTIENE. Dos maneras
 *    distintas de estar, y por eso pueden convivir sin taparse.
 *
 *  · VELOCIDAD BAJA (46-58). Un colchón que se oye por encima de la banda deja de ser
 *    colchón. Debe notarse cuando desaparece, no cuando está.
 *
 *  · SILENCIO SI ROZA. Si la voz que iba a sostener choca a semitono con lo que la guitarra
 *    toca en ese compás, se calla ese compás. Es la misma regla del Hammond, y por la misma
 *    razón medida: un roce SOSTENIDO es mucho peor que un hueco.
 *
 * Knob: window.BAND_PAD = false → vuelve a la ruta genérica.
 */
(function () {
  'use strict';

  const GENEROS_DE_BANDA = /^(rock|punk|metal|hardrock|grunge|stoner|funkrock|postpunk|indie|britpop|garage)$/;
  const REGISTRO_MIN = 62;
  const REGISTRO_MAX = 84;

  /**
   * Clases de altura que ya suenan en ese compás y con las que no hay que rozar.
   *
   * Mira la GUITARRA y las TECLAS. Lo segundo se añadió tras medir: la primera versión solo
   * esquivaba la guitarra, y en metal aparecieron 7 choques de semitono `keys × synth_pad`.
   * Tiene sentido — el Hammond de al lado también sostiene armonía, y dos colchones que se
   * rozan a semitono suenan peor que uno solo. Quien llega después esquiva.
   */
  function clasesQueYaSuenan(compasAbsoluto) {
    const clases = new Set();
    try {
      const estado = window.state || {};
      const clips = (window.arrangementState && Array.isArray(window.arrangementState.clips))
        ? window.arrangementState.clips : [];
      const pasosPorCompas = Number(window.STEPS) || 16;
      for (const clip of clips) {
        if (!clip || !/guitar_rhythm|guitar|keys|chords/.test(String(clip.trackId || ''))) continue;
        const midi = (window.midiClips || {})[clip.midiClipId];
        if (!midi || !Array.isArray(midi.notes)) continue;
        for (const nota of midi.notes) {
          const compasNota = (Number(clip.startBar) || 0) + Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
          if (compasNota !== compasAbsoluto) continue;
          clases.add(((Math.round(Number(nota.pitch)) % 12) + 12) % 12);
        }
      }
      void estado;
    } catch (error) {
      if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'pad de banda: leer las voces que ya suenan');
    }
    return clases;
  }

  const rozaASemitono = (altura, clases) => {
    if (!clases || !clases.size) return false;
    const clase = ((Math.round(altura) % 12) + 12) % 12;
    return clases.has((clase + 1) % 12) || clases.has((clase + 11) % 12);
  };

  function plegarAlRegistro(altura) {
    let nota = Math.round(altura);
    while (nota > REGISTRO_MAX) nota -= 12;
    while (nota < REGISTRO_MIN) nota += 12;
    return nota;
  }

  /**
   * Escribe el colchón. Devuelve true si lo ha hecho (el llamador corta ahí la cadena de
   * generadores), false si este género o esta pista no son suyos.
   */
  function generarPadDeBanda(midiClip, contexto) {
    if (window.BAND_PAD === false) return false;
    // `acordeDiatonicoDesde` llega por el CONTEXTO, no por window: es local del módulo que
    // llama y exponerla sería un global más sólo para esto. El plan antifrágil pide lo
    // contrario — pasar lo que se necesita, no colgarlo del ámbito global.
    const { clip, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition,
      acordeDiatonicoDesde } = contexto || {};
    if (!midiClip || !clip) return false;
    if (!/^(pad|synth_pad)/.test(String(trackLower || ''))) return false;

    const estado = window.state || {};
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    if (!GENEROS_DE_BANDA.test(genero)) return false;
    if (typeof acordeDiatonicoDesde !== 'function') return false;

    const pasosPorCompas = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const raicesPorCompas = Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length
      ? chordRootPerBarForClip : null;
    const notas = [];

    for (let compas = 0; compas < compases; compas += 1) {
      const crudaRaiz = raicesPorCompas
        ? Number(raicesPorCompas[Math.min(compas, raicesPorCompas.length - 1)])
        : Number(chordRootForClip);
      if (!Number.isFinite(crudaRaiz)) continue;

      const calidad = acordeDiatonicoDesde(crudaRaiz, null, null) || {};
      const tercera = Number.isFinite(Number(calidad.tercera)) ? Number(calidad.tercera) : 3;
      const quinta = Number.isFinite(Number(calidad.quinta)) ? Number(calidad.quinta) : 7;

      // La TERCERA es la voz principal —lo que el power chord no dice—; la quinta va como
      // apoyo suave y solo cuando el acorde dura, para no engordar el muro.
      const voces = [plegarAlRegistro(crudaRaiz + tercera)];
      if (compases <= 4) voces.push(plegarAlRegistro(crudaRaiz + quinta + 12));

      const clasesOcupadas = clasesQueYaSuenan(compasInicial + compas);
      const inicio = compas * pasosPorCompas;
      let voz = 0;
      for (const altura of voces) {
        if (rozaASemitono(altura, clasesOcupadas)) continue;   // mejor hueco que roce sostenido
        notas.push(typeof window.createMidiNote === 'function'
          ? window.createMidiNote(altura, inicio, pasosPorCompas - 1, voz === 0 ? 58 : 46)
          : { pitch: altura, startStep: inicio, durationSteps: pasosPorCompas - 1, velocity: voz === 0 ? 58 : 46, selected: false });
        voz += 1;
      }
    }

    // LO QUE NO VA A SONAR NO SE ESCRIBE (2026-10-06, censo de funkrock: synth_pad «MUDA», 32 de 64 compases
    // escritos con el canal a cero). La misma pregunta que el Hammond (SectionOrchestration.quitarNotasCalladas),
    // a la autoridad que pone el fader. Si calla el clip entero se entrega VACÍO: devolver false dejaría que la
    // ruta genérica le escribiera notas igual.
    const habiaNotas = notas.length > 0;
    if (habiaNotas && window.SectionOrchestration && typeof window.SectionOrchestration.quitarNotasCalladas === 'function'
        && window.SectionOrchestration.quitarNotasCalladas(notas, genero, String(trackLower), compasInicial, compases, pasosPorCompas) === 0) {
      midiClip.notes = [];
      midiClip.length = compases * pasosPorCompas;
      midiClip.modifiedAt = Date.now();
      if (typeof traceComposition === 'function') traceComposition({ generator: 'PadDeBanda', role: 'calla-por-seccion' });
      return true;
    }
    if (notas.length < 2) return false;   // sin material no se pisa la ruta anterior
    midiClip.notes = notas;
    midiClip.length = compases * pasosPorCompas;
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') {
      window.normalizeMidiClipNotePositionsInClip(midiClip);
    }
    midiClip.modifiedAt = Date.now();
    if (typeof traceComposition === 'function') traceComposition({ generator: 'PadDeBanda', role: 'colchon' });
    return true;
  }

  window.generarPadDeBanda = generarPadDeBanda;
})();
