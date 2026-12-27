/**
 * FIDDLE DE COUNTRY — el violín acompaña como un fiddle de banda, no como una melodía al azar (2026-10-10)
 * ============================================================================
 * El usuario: «los violines del country suenan como si los tocara un mono borracho». Medido con el arnés
 * (3 canciones): la pista `strings` de country —el fiddle, «la voz que hace country al country» en el mapa—
 * NO tenía escritor: la escribía siempre PentatonicMelodyGenerator:secondary-pad, la ruta genérica de voces
 * secundarias. Notas pentatónicas sueltas de duraciones al azar, la misma nota machacada siete veces en un
 * compás a destiempo, sin acompañar ni contestar a nada.
 *
 * Aquí hace lo que hace un fiddle de banda detrás de una voz: DOBLES CUERDAS TENIDAS — dos tonos del acorde a
 * la vez, largos, que cambian con el acorde y se ligan si el acorde sigue (la cuerda común se queda), con el
 * voicing que menos se mueve respecto al anterior. Por encima del canto, sin pelearle el sitio.
 *
 * SIN RELLENOS, a propósito: desde el 10-10 el solista canta en verso y estribillo (voz-que-canta.js) y su lick
 * contesta en los compases 4 y 8 de cada frase — dos respuestas a la vez emborronan —, el arreglo deja al violín
 * sin clip en los compases 7-8 de cada frase, y los rellenos que se probaron en el puente salían recortados por
 * las pasadas de acabado a una semicorchea suelta: justo el «mono borracho». Mejor una cosa, limpia.
 *
 * Velocidad por la sección DEL CLIP (no la fase de ahora: la siembra escribe la canción entera en el compás 0):
 * floja en intro, puente, outro; más en el estribillo. Knob: FIDDLE_DE_COUNTRY = false (vuelve la ruta genérica).
 */
(function () {
  'use strict';

  const PASOS_POR_COMPAS = 16;
  // La FRANJA de las cuerdas en banda es 70-84 (acabado-saneo-y-registro, reparto por rol): si la mediana del clip cae
  // debajo, el clip ENTERO sube una octava. Por eso la nota de arriba de cada doble cuerda va de 70 a 81 (por encima, el
  // violín chilla: el «pitido» de [69,88], 10-07) y la de abajo no baja de 65. Encima del canto (57-76), no dentro.
  const NOTA_MAS_GRAVE = 65;
  const NOTA_MAS_AGUDA = 81;
  const AGUDA_MINIMA = 70;

  const crearNota = (altura, inicio, duracion, velocidad) => (typeof window.createMidiNote === 'function'
    ? window.createMidiNote(altura, inicio, duracion, velocidad)
    : { pitch: altura, startStep: inicio, durationSteps: duracion, velocity: velocidad, selected: false });
  const claseDe = (nota) => ((Math.round(nota) % 12) + 12) % 12;

  /** Los tres voicings de dos cuerdas del acorde, en el registro del fiddle; elige el que menos se mueve. */
  function dobleCuerda(raiz, tercera, quinta, agudaAnterior) {
    const clases = [[tercera, quinta], [quinta, 12], [0, tercera]].map(([abajo, arriba]) => [claseDe(raiz + abajo), claseDe(raiz + arriba)]);
    const candidatos = [];
    for (const [claseAbajo, claseArriba] of clases) {
      for (let octava = 4; octava <= 6; octava += 1) {
        const abajo = 12 * octava + claseAbajo;
        let arriba = 12 * octava + claseArriba;
        if (arriba <= abajo) arriba += 12;
        if (abajo >= NOTA_MAS_GRAVE && arriba >= AGUDA_MINIMA && arriba <= NOTA_MAS_AGUDA) candidatos.push([abajo, arriba]);
      }
    }
    if (!candidatos.length) return [NOTA_MAS_GRAVE + claseDe(raiz - NOTA_MAS_GRAVE), NOTA_MAS_GRAVE + claseDe(raiz + quinta - NOTA_MAS_GRAVE)];
    const referencia = Number.isFinite(agudaAnterior) ? agudaAnterior : 74;
    candidatos.sort((a, b) => Math.abs(a[1] - referencia) - Math.abs(b[1] - referencia));
    return candidatos[0];
  }

  function escribir(midiClip, contexto) {
    if (window.FIDDLE_DE_COUNTRY === false || !midiClip || !contexto) return false;
    const { clip, genero, trackLower, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition } = contexto;
    if (String(genero || '') !== 'country' || String(trackLower || '') !== 'strings' || !Number.isFinite(chordRootForClip)) return false;
    const utiles = window.UtilesDeClipMidi;
    if (!utiles || typeof utiles.acordeDiatonicoDesde !== 'function') return false;
    // CON UN VIOLÍN DE SOLISTA, CALLA (2026-10-13, «hay veces que los violines parecen gaitas»). Las dos cuerdas tenidas
    // y ligadas mientras dura el acorde, por ENCIMA de un solista que ya es violín, son un roncón fijo sobre la melodía:
    // la gaita. En western swing, cajún, bluegrass o balada de carretera el fiddle ya está en el lead; un segundo fiddle
    // inmóvil encima no lo hace ninguna banda. Silencio firmado, no la ruta genérica.
    // Knob: window.FIDDLE_DE_COUNTRY_CON_VIOLIN_SOLISTA = true lo devuelve.
    const bancoDelSolista = typeof utiles.bancoEfectivoDePista === 'function' ? String(utiles.bancoEfectivoDePista('lead') || '') : '';
    if (window.FIDDLE_DE_COUNTRY_CON_VIOLIN_SOLISTA !== true && /violin|fiddle/.test(bancoDelSolista.toLowerCase())) {
      midiClip.notes = [];
      midiClip.__intentionalRest = true;
      if (typeof traceComposition === 'function') traceComposition({ generator: 'FiddleDeCountry:calla-ante-violin', role: 'secondary-pad' });
      return true;
    }
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip && clip.durationBars) || 1)));
    const seccion = String(sectionForClip || (window.state || {}).autoComposerMacroPhase || '').toLowerCase();
    const velocidadBase = /intro|bridge|break|outro|final/.test(seccion) ? 40 : (/chorus|peak|estribillo/.test(seccion) ? 60 : 50);
    const raizDe = (compas) => {
      const porCompas = Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length
        ? Number(chordRootPerBarForClip[compas % chordRootPerBarForClip.length]) : NaN;
      return Math.round(Number.isFinite(porCompas) ? porCompas : Number(chordRootForClip));
    };

    const notas = [];
    let tenidas = null;        // las dos notas que siguen sonando (para ligar si el acorde no cambia)
    let claseAnterior = null;
    for (let compas = 0; compas < compases; compas += 1) {
      const raiz = raizDe(compas);
      if (tenidas && claseAnterior === claseDe(raiz)) {
        for (const nota of tenidas) nota.durationSteps += PASOS_POR_COMPAS;
        continue;
      }
      const acorde = utiles.acordeDiatonicoDesde(raiz, 4, 10) || { tercera: 4, quinta: 7 };
      const [abajo, arriba] = dobleCuerda(raiz, Number(acorde.tercera) || 4, Number(acorde.quinta) || 7, tenidas ? tenidas[1].pitch : undefined);
      tenidas = [crearNota(abajo, compas * PASOS_POR_COMPAS, PASOS_POR_COMPAS, velocidadBase - 6),
        crearNota(arriba, compas * PASOS_POR_COMPAS, PASOS_POR_COMPAS, velocidadBase)];
      notas.push(...tenidas);
      claseAnterior = claseDe(raiz);
    }
    if (!notas.length) return false;
    midiClip.notes = notas;
    if (typeof traceComposition === 'function') traceComposition({ generator: 'FiddleDeCountry', role: 'secondary-pad' });
    return true;
  }

  // EL PIANO DEL WESTERN SWING ACOMPAÑA (2026-10-13, «se escucha un poco raro en algún punto»). La pista `instrument`
  // de la cara (piano) no tenía escritor y caía en PentatonicMelodyGenerator: una melodía suelta a contratiempo contra
  // el violín, la misma pelea que el acordeón del cajún. En la banda de western swing el piano hace comping de jazz
  // (séptimas conducidas, golpes de Charleston): refresh-managed-clip-midi le da el comping de jazz cuando esto dice sí.
  // Knob: window.WESTERN_SWING_PIANO_COMPING = false.
  function pianoDeWesternSwing(genero, pista) {
    if (window.WESTERN_SWING_PIANO_COMPING === false || String(genero || '') !== 'country' || String(pista || '') !== 'instrument') return false;
    const receta = window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.recetaVivaDeCancion === 'function'
      ? window.UtilesDeClipMidi.recetaVivaDeCancion() : null;
    return String((receta && receta.name) || '') === 'western-swing';
  }

  window.FiddleDeCountry = { escribir, pianoDeWesternSwing };
})();
