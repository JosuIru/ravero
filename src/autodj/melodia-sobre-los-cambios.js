/**
 * MELODÍA ESCRITA SOBRE LOS CAMBIOS — la fanfarria de batalla y el salto de asombro (cine, 2026-12-25)
 * ================================================================================================
 * Las dos caras de cinematic que declaran sus acordes compás a compás (`cambiosDeFuera`) y cuya carta pide un GESTO:
 *   · batalla: fanfarria de trompeta, 4.ª y 5.ª sobre los armónicos (1-5-8) con la nota repetida que llama.
 *   · asombro: la celesta que salta una 6.ª o una 8.ª hacia arriba al abrir la frase y vuelve bajando por grados.
 * OrchestralMelodyGenerator no tiene ninguno de los dos: arpegia la tríada (terceras, que no son ni paso ni fanfarria) o
 * camina, y su escala no conoce el bVI y el bVII, así que el ancla, la posada y la cita del tema le rehacían la
 * línea después (espiado en batalla 1: 45 % de paso y 6 % de repetidas al escribir, 34 % y 20 % al sonar).
 * Aquí la melodía se escribe con los acordes DELANTE, que es como se escribe un tema de cine: ocho compases sobre los ocho
 * acordes de la cara, con las notas de los tiempos fuertes dentro del acorde (incluidas las de fuera de la escala), un
 * motivo que vuelve, y la última nota de la frase larga y con aire detrás. Lo comprueba npm run test:melodiacine.
 *
 * LA FORMA es A A' B A' de 32 compases: A' cambia los dos últimos (la cadencia), B es otro tema de la misma cara; el break
 * canta B. La cara lo pide con `melodiaSobreLosCambios` en su receta; las demás siguen con su generador.
 * Cuelga de FraseRealYTema (generarSobreLosCambios), sin global nuevo. Traza «PhraseBank:<tema>»: para el resto de la
 * cadena es una frase escrita, que no se rehace.
 */
(function () {
  'use strict';
  if (!window.FraseRealYTema) return;
  const _ = null;   // silencio

  // Un compás = [[semitonos sobre la tónica, corcheas], …] y suma 8 corcheas. `otraCadencia`: los compases 7 y 8 de A'.
  // FANFARRIA: I | bVI | bVII | I | IV | bVI | bVII | I. Los temas de la trompeta arriba andan de la tónica a la octava; los
  // de la trompeta que entra desde abajo, de la 5.ª grave a la 6.ª.
  const FANFARRIAS = [
    { nombre: 'cine-fanfarria-llamada', compases: [
      [[0, 1.5], [0, 0.5], [7, 3], [9, 1], [7, 2]], [[8, 2], [3, 2], [8, 4]], [[10, 2], [5, 2], [10, 4]], [[12, 4], [7, 2], [_, 2]],
      [[5, 2], [12, 3], [10, 1], [9, 2]], [[8, 2], [3, 2], [8, 3], [7, 1]], [[5, 2], [10, 3], [9, 1], [10, 2]], [[12, 6], [_, 2]]],
      otraCadencia: [[[5, 2], [10, 3], [9, 1], [5, 2]], [[7, 2], [12, 4], [_, 2]]] },
    { nombre: 'cine-fanfarria-cuerno', compases: [
      [[-5, 2], [0, 3], [0, 1], [2, 2]], [[3, 4], [-4, 2], [3, 2]], [[2, 2], [-3, 2], [2, 3], [3, 1]], [[4, 3], [5, 1], [7, 2], [_, 2]],
      [[5, 2], [0, 2], [5, 3], [7, 1]], [[8, 2], [3, 2], [8, 2], [7, 2]], [[5, 2], [-2, 2], [5, 2], [3, 1], [2, 1]], [[0, 6], [_, 2]]],
      otraCadencia: [[[5, 3], [3, 1], [2, 2], [-3, 2]], [[-5, 2], [0, 4], [_, 2]]] },
    { nombre: 'cine-fanfarria-toque', compases: [
      [[7, 1.5], [7, 0.5], [12, 4], [7, 2]], [[8, 3], [7, 1], [8, 2], [3, 2]], [[5, 2], [10, 4], [5, 2]], [[7, 2], [12, 4], [_, 2]],
      [[12, 3], [10, 1], [9, 4]], [[8, 2], [7, 2], [8, 2], [3, 2]], [[5, 2], [10, 4], [9, 1], [10, 1]], [[12, 1], [7, 1], [12, 4], [_, 2]]],
      otraCadencia: [[[5, 2], [10, 2], [5, 2], [10, 1], [9, 1]], [[7, 6], [_, 2]]] },
    { nombre: 'cine-fanfarria-diana', compases: [
      [[-5, 1.5], [-5, 0.5], [0, 4], [2, 2]], [[3, 4], [-4, 2], [3, 2]], [[5, 3], [3, 1], [2, 2], [-3, 2]], [[-5, 2], [0, 4], [_, 2]],
      [[0, 2], [5, 3], [4, 1], [5, 2]], [[3, 2], [8, 4], [7, 2]], [[5, 2], [-2, 2], [5, 3], [2, 1]], [[0, 1], [-5, 1], [0, 4], [_, 2]]],
      otraCadencia: [[[5, 2], [3, 1], [2, 1], [-3, 4]], [[-5, 2], [0, 4], [_, 2]]] },
    { nombre: 'cine-fanfarria-himno', compases: [
      [[0, 4], [7, 4]], [[8, 4], [3, 4]], [[5, 2], [10, 4], [9, 2]], [[7, 6], [_, 2]],
      [[5, 2], [12, 4], [10, 1], [9, 1]], [[8, 4], [3, 4]], [[5, 4], [10, 4]], [[12, 6], [_, 2]]],
      otraCadencia: [[[5, 2], [10, 4], [9, 2]], [[12, 2], [7, 4], [_, 2]]] },
    { nombre: 'cine-fanfarria-estandarte', compases: [
      [[0, 2], [7, 4], [5, 1], [4, 1]], [[3, 2], [-4, 3], [-2, 1], [0, 2]], [[2, 2], [-3, 2], [2, 3], [3, 1]], [[4, 3], [5, 1], [4, 2], [_, 2]],
      [[5, 2], [0, 2], [5, 2], [7, 2]], [[8, 4], [3, 4]], [[-2, 2], [5, 4], [2, 2]], [[0, 1], [-5, 1], [0, 4], [_, 2]]],
      otraCadencia: [[[-2, 3], [0, 1], [2, 2], [-3, 2]], [[-5, 2], [0, 4], [_, 2]]] },
    { nombre: 'cine-fanfarria-cabalgata', compases: [
      [[0, 1], [0, 0.5], [0, 0.5], [7, 4], [5, 1], [7, 1]], [[8, 2], [3, 2], [8, 3], [9, 1]], [[10, 2], [5, 2], [10, 2], [9, 1], [10, 1]], [[12, 4], [7, 2], [_, 2]],
      [[5, 2], [0, 2], [5, 2], [7, 2]], [[8, 2], [3, 2], [8, 2], [7, 2]], [[5, 2], [10, 2], [5, 2], [10, 2]], [[12, 6], [_, 2]]],
      otraCadencia: [[[5, 2], [10, 2], [9, 2], [5, 2]], [[7, 2], [0, 4], [_, 2]]] },
  ];

  // MARAVILLA (lidio): I | II | I | V | vi | II | V | I. Cada frase de dos compases salta arriba desde una nota corta y la
  // celesta baja andando; el salto es el acento y por eso hay uno, no tres. (12-27, juez: su carta pide un 20 % de saltos de 6.ª u 8.ª
  // y daba 15-18: la cadencia, que solo bajaba, también se asoma.)
  const MARAVILLAS = [
    { nombre: 'cine-maravilla-descubrimiento', compases: [
      [[0, 2], [12, 4], [11, 2]], [[9, 3], [7, 1], [6, 4]], [[4, 2], [12, 4], [11, 2]], [[9, 2], [7, 4], [_, 2]],
      [[4, 2], [12, 3], [11, 1], [9, 2]], [[6, 2], [14, 4], [12, 2]], [[2, 2], [11, 4], [9, 2]], [[7, 6], [_, 2]]],
      otraCadencia: [[[2, 2], [11, 2], [14, 4]], [[12, 6], [_, 2]]] },
    { nombre: 'cine-maravilla-estrella', compases: [
      [[7, 2], [16, 4], [14, 2]], [[12, 3], [11, 1], [9, 4]], [[7, 2], [16, 3], [14, 1], [12, 2]], [[11, 2], [9, 2], [7, 2], [_, 2]],
      [[4, 2], [12, 3], [11, 1], [9, 2]], [[6, 2], [14, 4], [12, 2]], [[2, 2], [11, 4], [9, 2]], [[7, 6], [_, 2]]],
      otraCadencia: [[[2, 2], [11, 2], [14, 4]], [[12, 6], [_, 2]]] },
    { nombre: 'cine-maravilla-vuelo', compases: [
      [[0, 2], [9, 4], [7, 2]], [[6, 3], [4, 1], [2, 4]], [[0, 2], [12, 4], [11, 2]], [[9, 2], [7, 2], [6, 2], [_, 2]],
      [[4, 2], [12, 3], [11, 1], [9, 2]], [[2, 2], [14, 4], [12, 2]], [[2, 2], [11, 4], [9, 2]], [[7, 6], [_, 2]]],
      otraCadencia: [[[2, 2], [11, 3], [9, 1], [7, 2]], [[7, 6], [_, 2]]] },
    { nombre: 'cine-maravilla-campanas', compases: [
      [[4, 2], [12, 4], [14, 2]], [[12, 3], [11, 1], [9, 4]], [[7, 2], [0, 2], [12, 4]], [[11, 3], [9, 1], [7, 2], [_, 2]],
      [[4, 2], [12, 4], [9, 2]], [[2, 2], [14, 4], [12, 2]], [[2, 2], [11, 2], [14, 4]], [[12, 6], [_, 2]]],
      otraCadencia: [[[2, 2], [11, 4], [9, 2]], [[7, 6], [_, 2]]] },
    { nombre: 'cine-maravilla-asomarse', compases: [
      [[4, 2], [12, 4], [11, 2]], [[6, 2], [14, 4], [12, 2]], [[11, 3], [9, 1], [7, 4]], [[2, 2], [11, 3], [9, 1], [7, 2]],
      [[4, 2], [12, 3], [14, 1], [16, 2]], [[14, 3], [12, 1], [9, 4]], [[7, 2], [2, 2], [11, 4]], [[12, 6], [_, 2]]],
      otraCadencia: [[[2, 2], [11, 4], [9, 2]], [[7, 6], [_, 2]]] },
    { nombre: 'cine-maravilla-constelacion', compases: [
      [[4, 2], [12, 4], [11, 2]], [[9, 2], [6, 2], [14, 4]], [[12, 3], [11, 1], [9, 2], [7, 2]], [[6, 2], [14, 3], [12, 1], [11, 2]],
      [[4, 2], [12, 3], [11, 1], [9, 2]], [[2, 2], [14, 4], [12, 2]], [[2, 2], [11, 4], [9, 2]], [[7, 6], [_, 2]]],
      otraCadencia: [[[2, 2], [11, 2], [14, 4]], [[12, 6], [_, 2]]] },
  ];

  // `registro`: dónde canta el solista, en MIDI. La trompeta de La♭3 a Do6 (el cuerpo y el brillo de su banco, 52-86) y la
  // celesta por encima de la orquesta. Son dos octavas largas para que CADA tema quepa en las doce tónicas sin partirse.
  const REPERTORIO = {
    fanfarria: { temas: FANFARRIAS, cambios: [0, 8, 10, 0, 5, 8, 10, 0], registro: [56, 84] },
    maravilla: { temas: MARAVILLAS, cambios: [0, 2, 0, 7, 9, 2, 7, 0], registro: [66, 93] },
  };
  const COMPASES_DEL_TEMA = 8;
  const PASOS_POR_CORCHEA = 2;

  // El repertorio que pide la cara, solo si sus acordes son aquellos sobre los que está escrito.
  function repertorioDeLaCara() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const repertorio = receta ? REPERTORIO[receta.melodiaSobreLosCambios] : null;
    const cambios = repertorio && window.BandComposer?.cambiosDeFuera?.();
    return cambios && cambios.join() === repertorio.cambios.join() ? repertorio : null;
  }

  // La tónica en la octava que centra el tema en el registro de la voz. Al modular sube o baja CON la canción, y solo
  // cambia de octava si se sale: la modulación se oye como subida, no como un salto atrás.
  function tonicaDelTema(tema, [suelo, techo], subidaDeTono) {
    const semitonos = [...tema.compases, ...tema.otraCadencia].flat().map(([semitono]) => semitono).filter((semitono) => semitono !== null);
    const grave = Math.min(...semitonos); const aguda = Math.max(...semitonos);
    const claseDeLaTonica = (((Number(state.autoComposerPhraseRoot) || 0) % 12) + 12) % 12;
    const centroDelTema = (suelo + techo) / 2 - (grave + aguda) / 2;
    let tonica = claseDeLaTonica + 12 * Math.round((centroDelTema - claseDeLaTonica) / 12) + subidaDeTono;
    while (tonica + aguda > techo) tonica -= 12;
    while (tonica + grave < suelo) tonica += 12;
    return tonica;
  }

  function faseDelCompas(compas) {
    return typeof window.getAutoComposerPhaseAtBar === 'function' ? String(window.getAutoComposerPhaseAtBar(compas)?.key || '') : '';
  }

  // Lo que canta la voz en ese compás de la canción: [{ paso, pitch, dur }], o null si la cara no lleva melodía escrita.
  // La pregunta también quien le cambia los acordes (gancho-rearmonizado.js), para juzgarlos contra lo que suena.
  function melodiaDelCompas(compas, subidaDeTono) {
    const repertorio = repertorioDeLaCara();
    if (!repertorio) return null;
    const cancion = Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0));
    const vuelta = Math.floor(compas / COMPASES_DEL_TEMA) % 4;   // A A' B A'
    const cantaB = vuelta === 2 || /^(break|breakdown)$/.test(faseDelCompas(compas));
    const tema = repertorio.temas[(cancion * 5 + (cantaB ? 3 : 0)) % repertorio.temas.length];
    const tonica = tonicaDelTema(tema, repertorio.registro, subidaDeTono);
    const posicion = compas % COMPASES_DEL_TEMA;
    const figuras = vuelta % 2 === 1 && posicion >= 6 ? tema.otraCadencia[posicion - 6] : tema.compases[posicion];
    const notas = [];
    let paso = 0;
    for (const [semitono, corcheas] of figuras) {
      const dur = Math.round(corcheas * PASOS_POR_CORCHEA);
      if (semitono !== null) notas.push({ paso, pitch: tonica + semitono, dur });
      paso += dur;
    }
    return { nombre: tema.nombre, notas };
  }

  function generarSobreLosCambios(midiClip, contexto) {
    const { clip, trackLower, keyShiftForClip, isLeadForModel, traceComposition } = contexto;
    if (!midiClip || !clip || String(trackLower || '') !== 'lead' || !isLeadForModel || !repertorioDeLaCara()) return false;
    const pasosPorCompas = window.STEPS;
    const compasesDelClip = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const inicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const compases = Array.from({ length: compasesDelClip }, (_vacio, indice) => melodiaDelCompas(inicio + indice, Number(keyShiftForClip) || 0));
    const fase = faseDelCompas(inicio);
    const fuerza = /^(peak|drop|final)$/.test(fase) ? 112 : (/^(build|chorus)$/.test(fase) ? 104 : 96);
    const acentoDelPaso = (paso) => (paso === 0 ? 6 : (paso % 4 === 0 ? 0 : -8));
    midiClip.notes = compases.flatMap(({ notas }, indice) => notas.map(({ paso, pitch, dur }) => window.createMidiNote(
      pitch, indice * pasosPorCompas + paso, dur, Math.min(122, fuerza + acentoDelPaso(paso)))));
    midiClip.length = compasesDelClip * pasosPorCompas;
    midiClip.__phraseReal = true;   // frase escrita: los idiomas de género no la rehacen
    midiClip.__melodiaConSuForma = true;   // …ni los pases que dan forma a lo generado (CeltaDeClip.esTonadaIntacta, el período)
    midiClip.__figuraQueNoSeRalea = true;   // en la subida y el pico el lead «responde» (3 golpes por compás): se toca entera
    // La física del instrumento, como en la frase del banco: respira el metal y resuena la lámina.
    const banco = window.UtilesDeClipMidi.bancoEfectivoDePista(trackLower);
    window.applyWindBreathToClipNotes?.(midiClip.notes, { bankId: banco });
    window.applyInstrumentArticulation?.(midiClip.notes, { bankId: banco });
    window.normalizeMidiClipNotePositionsInClip?.(midiClip);
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // versión, no hora (check:motorpuro)
    traceComposition({ generator: 'PhraseBank:' + compases[0].nombre, role: 'lead' });
    return true;
  }

  Object.assign(window.FraseRealYTema, { generarSobreLosCambios, melodiaDelCompas, REPERTORIO_SOBRE_LOS_CAMBIOS: REPERTORIO });
})();
