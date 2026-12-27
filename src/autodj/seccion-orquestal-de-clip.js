/**
 * SECCIÓN ORQUESTAL · el suelo de las cuerdas y las figuras de cada sección
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14, misma tanda que las rítmicas.
 * Cuerpo idéntico línea por línea.
 *
 * QUÉ VIVE AQUÍ: el suelo que impide que las cuerdas se hundan por debajo de su registro
 * real —subiendo por octavas, nunca recortando, que aplastaría la melodía en una nota
 * repetida—, y las tablas de figuras por género de metales, cuerda y fuelle, con las
 * funciones que las consultan. Son las que deciden EN QUÉ PASOS golpea una sección y
 * cuánto dura ese golpe.
 */
(function() {
  'use strict';

  // LÍMITE DE INTERVALO GRAVE (2026-07-29). Regla clásica de orquestación: por debajo de C3
  // los armónicos de dos notas cercanas se solapan y un intervalo estrecho suena turbio, no
  // armónico. Medido en orchestral: `strings` bajaba al MIDI 38 mientras el bajo vivía entre
  // 28 y 47 —casi una octava de solape— y salía un 13,6% de 2ª menor y 14,8% de 9ª menor
  // entre los dos, en el registro donde peor se oye (B2 contra A#2). Ninguna de las dos
  // estaba fuera de escala: el choque era de REGISTRO, por eso no lo arreglaba anclar al
  // acorde. El fondo grave lo cubre el bajo, que para eso está.
  //
  // Se sube por OCTAVAS, no se recorta: recortar aplastaría la línea contra el suelo y
  // convertiría una melodía en una nota repetida.
  //
  // Se llama desde LAS DOS ramas que escriben cuerdas —la genérica de ClipNotes y la de
  // voces secundarias— porque ponerlo sólo en la primera lo dejó como código muerto: strings
  // se genera por OrchestralMelodyGenerator, que retorna antes. Knob: ORQUESTA_SUELO_CUERDAS
  // (nota MIDI, o false para desactivar).
  function aplicarSueloDeCuerdasOrquestales(midiClip, trackId, genero) {
    if (window.ORQUESTA_SUELO_CUERDAS === false) return;
    if (!/^(classical|orchestral|cinematic)$/.test(String(genero || '').toLowerCase())) return;
    if (!/strings|viola|cello/.test(String(trackId || '').toLowerCase())) return;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const suelo = Number.isFinite(Number(window.ORQUESTA_SUELO_CUERDAS))
      ? Number(window.ORQUESTA_SUELO_CUERDAS) : 48;   // C3
    for (const nota of midiClip.notes) {
      let pitch = Math.round(Number(nota.pitch) || 0);
      if (!pitch) continue;
      while (pitch < suelo) pitch += 12;
      nota.pitch = pitch;
    }
  }

  // TERCERA DIATÓNICA (afinación 07-20, sonda eval:tuning): los acompañamientos
  // transponían una tríada de calidad FIJA (3m/3M decidida una vez por el nombre de la
  // escala) a cada raíz de compás — al moverse la progresión (bVII, bVI, V...) la tríada
  // diatónica de ese grado cambia de calidad y la 3ª forzada caía FUERA de escala
  // (medido: TranceArp 30% y SkankPattern 33% de choques de b9). Elegir la 3ª que SÍ
  // está en la escala respecto a la tónica vigente; si ninguna lo está, la pedida.
  // terceraDiatonicaDesde se retiró en r259: convivían DOS reglas para la misma decisión
  // (tercera "preferida + corrección" vs. apilar la escala) y era justo lo que hacía que dos
  // acompañamientos eligieran modos distintos. La única regla es acordeDiatonicoDesde.

  // Figuras de la sección de metales por género (ver el comentario en generarDesdeClipNotes):
  // pasos del compás (0-15) en los que la sección golpea; alternan por compás absoluto
  // (llamada/respuesta). Compartida con la ruta PatternFallback, que rellena brass cuando
  // aún no hay semilla y sin esto martilleaba una sola nota en todos los pasos del patrón.
  const FIGURAS_DE_METALES_POR_GENERO = {
    salsa: [[0, 3, 6, 8, 11, 14], [8, 11, 14], [0, 3, 6, 10, 12], [12, 14]],
    latin: [[0, 3, 6, 8, 11, 14], [8, 11, 14], [0, 3, 6, 10, 12], [12, 14]],
    blues: [[4, 12], [4, 12], [4, 12], [0, 3, 6, 12]],
    soul:  [[4, 12], [4, 10, 12], [4, 12], [0, 3, 6, 12, 14]],
    funk:  [[0, 6, 10], [0, 6, 10, 12], [0, 6, 10], [3, 6, 10, 12, 14]],
    // FUSION (2026-08-30): faltaba, y es el género que MÁS lo necesita — su brass volvió a
    // sonar al ponerle tope al veto de capas, y sin figura caía al camino genérico: una
    // nota de un paso en CADA paso de la semilla, que es la "banda del Titanic" que ya se
    // corrigió para los otros cinco el 23 de agosto. Los stabs del electro-funk son cortos
    // y sincopados, con el hueco como parte del gesto: entran a contratiempo (3, 6, 10) y
    // rematan el compás. La cuarta figura es la respuesta, más apretada.
    fusion: [[3, 6, 10], [0, 6, 10, 14], [3, 10], [0, 3, 6, 10, 14]],
    // SKA / REGGAE / BALKAN / JAZZ (2026-08-31, oído: "locura total, suena a manicomio").
    // El quienSono del usuario en ska: el trombón disparando CADA 0,1 s en grupos de tres
    // (armonía a 2 voces × apilado de sección) — treinta notas de metal por segundo. La
    // causa es la que ya avisa el comentario de arriba: sin figura, el brass cae al camino
    // genérico y pone una nota en CADA paso de la semilla. Con el patrón denso del ska y
    // los horns armonizados encima, eso es una ametralladora.
    //   ska: los horns pican en el backbeat y responden al final de la frase; el hueco es
    //     la mitad del gesto (el ska jamaicano no toca en todos los pulsos).
    //   reggae: más espaciado todavía y a contratiempo — entra donde el skank deja sitio.
    //   balkan/balkanbeats: la fanfarria SÍ es apretada, pero por figuras, no por relleno:
    //     arranca en el 1 y remata; sin esto era el caso peor de todos.
    //   jazz: hits puntuales de sección, nunca continuo.
    ska:         [[4, 12], [0, 4, 8, 12], [4, 10, 14], [12, 14]],
    reggae:      [[6, 14], [4, 12], [10, 14], [0, 6, 12]],
    balkan:      [[0, 3, 6, 8, 11, 14], [0, 6, 10, 14], [0, 2, 4, 8, 12], [8, 11, 14]],
    balkanbeats: [[0, 3, 6, 8, 11, 14], [0, 6, 10, 14], [0, 2, 4, 8, 12], [8, 11, 14]],
    jazz:        [[4, 12], [0, 6, 12], [10, 14], [4, 8, 12]],
    // TROMPAS Y VIENTOS QUE FALTABAN (2026-08-31, oído: "las trompas y trompetas en general",
    // "suena muy raro los metales"). Estos seis tienen pista `brass` y no tenían figura, así
    // que caían al camino genérico: una nota en CADA paso de la semilla. En una sección de
    // trompas eso es una ametralladora, y es lo contrario de lo que hace una trompa.
    //   La figura de la TROMPA no es un stab: es una LLAMADA larga y espaciada, anclada al 1.
    // Por eso van pocas entradas por compás y con tope de duración largo (ver METAL_DE_ALIENTO
    // _LARGO): un french-horn picando corcheas no existe en ninguna orquesta.
    classical:  [[0], [0, 8], [0], [0, 8]],
    orchestral: [[0], [0, 8], [0], [0, 6, 12]],
    cinematic:  [[0], [0, 8], [0], [0, 8]],
    // Bossa: el sax es casi un solista, frases líricas que entran en el hueco y respiran.
    bossanova:  [[0, 10], [6, 14], [0, 8], [4, 12]],
    // Manouche: hits de sección al modo del jazz (su primo directo), nunca continuo.
    gypsyswing: [[4, 12], [0, 6, 12], [10, 14], [4, 8, 12]],
    // World: fanfarria moderada — marca el 1 y remata, sin la densidad de la balcánica.
    world:      [[0, 8], [0, 6, 12], [0, 8], [0, 4, 8, 12]],
  };
  // ============================================================================
  // FIGURAS DE CUERDA POR GÉNERO — el violín tocaba como un pad
  // ============================================================================
  // Oído 2026-08-31: "las melodías de violines, acordeones, vientos y metales son un poco
  // de primaria; saben tocar pero no son buenos músicos". Los metales tenían su tabla de
  // figuras (arriba) y las CUERDAS no tenían NADA en ningún género.
  //
  // No es que picotearan —`strings` sí está en la lista de sostén, así que arcan largo—: es
  // justo lo contrario. Sin figura, la pista de cuerda tiende el acorde y lo mantiene, o sea
  // HACE DE PAD. Un violín que solo tumba acordes no está tocando el violín: le falta el
  // gesto (la respuesta entre frases, el guajeo, la pompe, el bordón).
  //
  // Misma mecánica que los metales: pasos del compás (0-15) en los que la sección ataca,
  // rotando por compás absoluto para que haya llamada y respuesta en vez de un bucle.
  //
  // SOLO donde la cuerda GESTICULA. classical, orchestral, cinematic, newage, ambient,
  // ingravidez y chillout se quedan FUERA a propósito: ahí la arcada larga y sostenida ES
  // el idioma, y darles figura sería romperles el legato. Y arabic/indian
  // también fuera: su cuerda es HETERÓFONA (dobla la melodía con adornos propios), no
  // acompañante — ver [[maqam-roce-alto-hilo-abierto]].
  const FIGURAS_DE_CUERDA_POR_GENERO = {
    // Guajeo caribeño: la cuerda del conjunto va sincopada y a contratiempo, nunca al 1 pelado.
    salsa: [[2, 6, 10, 14], [0, 3, 6, 10, 13], [2, 6, 10, 14], [6, 10, 12, 14]],
    latin: [[2, 6, 10, 14], [0, 3, 6, 10, 13], [2, 6, 10, 14], [6, 10, 12, 14]],
    // "Sweetening" de Filadelfia: la cuerda RESPONDE a la voz en los huecos, no la tapa.
    // Entra tarde en el compás y remata la frase; el primer compás casi se lo salta.
    soul: [[8, 14], [4, 8, 12], [12, 14], [0, 6, 10, 14]],
    // Bossa: entradas suaves y espaciadas, sin marcar el pulso (eso es del violão).
    bossanova: [[0, 10], [6, 12], [0, 10], [4, 12, 14]],
    // La pompe manouche: el bombeo a negras del jazz gitano, con el remate de la frase.
    gypsyswing: [[0, 4, 8, 12], [0, 4, 8, 12], [0, 4, 8, 12], [0, 4, 8, 11, 14]],
    // Fanfarria balcánica: el acompañamiento va A CONTRATIEMPO (el bajo al 1, la cuerda
    // al 2 y al 4) — es el vaivén que hace bailar, y sin él suena a marcha plana.
    balkan: [[2, 6, 10, 14], [2, 6, 10, 14], [2, 6, 10, 14], [0, 2, 6, 10, 13]],
    balkanbeats: [[2, 6, 10, 14], [2, 6, 10, 14], [2, 6, 10, 14], [0, 2, 6, 10, 13]],
    // Celta: el cello hace BORDÓN — pocas entradas y largas, ancladas al 1 y a la mitad.
    // El adorno lo lleva el fiddle, que va por el motor melódico como lead.
    celtic: [[0, 8], [0, 8], [0, 6, 12], [0, 8]],
    // Cantautor: la cuerda entra a arropar en la segunda mitad, nunca desde el principio.
    acustico: [[8], [0, 8], [8, 12], [0, 6, 12]],
    // Medieval: la viola dobla a tiempos largos, con sabor de danza en el remate.
    medieval: [[0, 8], [0, 6, 12], [0, 8], [0, 4, 8, 12]],
    // Jungle/asiandub: stabs de cuerda cortos sobre el break, al modo del jungle de los 90.
    jungle: [[0, 6], [10, 14], [0, 6, 12], [6, 14]],
    asiandub: [[0, 6], [10, 14], [0, 6, 12], [6, 14]],
    // Ragga: la cuerda entra donde el skank deja hueco, muy espaciada.
    raggamuffin: [[6, 14], [10, 14], [6, 14], [0, 6, 12]],
  };
  function figuraDeCuerdaPara(trackLower, compasAbsoluto) {
    if (!/^(strings|fiddle)/.test(String(trackLower || ''))) return null;
    const figuras = FIGURAS_DE_CUERDA_POR_GENERO[String(state.autoComposerGenre || '').toLowerCase()];
    if (!figuras) return null;
    const n = figuras.length;
    return figuras[(((Math.round(Number(compasAbsoluto) || 0) % n) + n) % n)];
  }
  function figuraDeMetalesPara(trackLower, compasAbsoluto) {
    if (!/^brass/.test(String(trackLower || ''))) return null;
    // LA CARA PUEDE TRAER LA SUYA (2026-08-31). La tabla de abajo es por GÉNERO, y en salsa
    // y jazz eso no basta: un mambo y una salsa-romántica no tienen la misma sección de
    // metal, ni un bebop y una balada. Sus ocho y siete caras sonaban idénticas aquí.
    //   Si la receta viva trae `metales` (array de figuras, mismo formato que la tabla), esa
    // manda; si no, el género, como siempre. Los demás géneros no la traen y no cambian.
    const recetaMetales = (typeof window.getActiveSongRecipe === 'function')
      ? (window.getActiveSongRecipe() || {}).metales : null;
    if (Array.isArray(recetaMetales) && recetaMetales.length
        && recetaMetales.every((f) => Array.isArray(f) && f.length)) {
      const nCara = recetaMetales.length;
      return recetaMetales[(((Math.round(Number(compasAbsoluto) || 0) % nCara) + nCara) % nCara)];
    }
    const figuras = FIGURAS_DE_METALES_POR_GENERO[String(state.autoComposerGenre || '').toLowerCase()];
    if (!figuras) return null;
    const n = figuras.length;
    return figuras[(((Math.round(Number(compasAbsoluto) || 0) % n) + n) % n)];
  }
  // ============================================================================
  // FIGURAS DE FUELLE — el acordeón tampoco tenía idioma
  // ============================================================================
  // Tercera familia de la misma queja (2026-08-31). El acordeón suena en 13 sitios y no
  // tenía figura en ninguno: en la pista `chords` se limitaba a tender el acorde, igual que
  // le pasaba a la cuerda. Y el fuelle es un instrumento de VAIVÉN — lo suyo es el
  // bajo-acorde y el contratiempo, no la nota tenida.
  //
  // Solo `chords`, y solo en los géneros donde el acompañamiento de fuelle es rítmico. Los
  // `pad` de acordeón/harmonium (arabic, indian, world, celtic, gypsyswing)
  // se quedan FUERA a propósito: ahí el fuelle hace de DRONE sostenido y esa es su función.
  const FIGURAS_DE_FUELLE_POR_GENERO = {
    // Balcánica: el fuelle ES el contratiempo (el bajo va al 1, el acordeón al 2 y al 4).
    // Sin esto la banda entera caía en el mismo pulso y sonaba a marcha plana.
    balkan: [[2, 6, 10, 14], [2, 6, 10, 14], [2, 6, 10, 14], [2, 6, 10, 13, 14]],
    balkanbeats: [[2, 6, 10, 14], [2, 6, 10, 14], [2, 6, 10, 14], [2, 6, 10, 13, 14]],
    // Manouche: la pompe, con el peso en 2 y 4 — el mismo motor que la cuerda de su género.
    gypsyswing: [[0, 4, 8, 12], [0, 4, 8, 12], [0, 4, 8, 12], [0, 4, 8, 11, 14]],
    // Celta: el melodeón acompaña la danza marcando pulso y mitad, con aire entre golpe y
    // golpe; el adorno es del fiddle y de la flauta, no suyo.
    celtic: [[0, 4, 8, 12], [0, 8], [0, 4, 8, 12], [0, 4, 8, 12, 14]],
    // World: vaivén de musette — bajo al 1, acorde al contratiempo.
    world: [[0, 6, 8, 14], [0, 6, 8, 14], [0, 8], [0, 6, 8, 12, 14]],
  };
  function figuraDeFuellePara(trackLower, compasAbsoluto) {
    if (!/^chords/.test(String(trackLower || ''))) return null;
    const figuras = FIGURAS_DE_FUELLE_POR_GENERO[String(state.autoComposerGenre || '').toLowerCase()];
    if (!figuras) return null;
    const n = figuras.length;
    return figuras[(((Math.round(Number(compasAbsoluto) || 0) % n) + n) % n)];
  }
  // UNA SOLA PUERTA para las dos secciones: metales y cuerda entran por aquí, así que
  // todo lo que ya sabía tratar figuras de brass (filtrado de pasos, duración del golpe,
  // ruta de fallback sin semilla) sirve igual para las cuerdas sin duplicar el camino.
  function figuraDeSeccionPara(trackLower, compasAbsoluto) {
    return figuraDeMetalesPara(trackLower, compasAbsoluto)
      || figuraDeCuerdaPara(trackLower, compasAbsoluto)
      || figuraDeFuellePara(trackLower, compasAbsoluto);
  }
  // La cuerda respira más largo que un stab de metal: un golpe de arco de 4 pasos (una
  // negra) es corto para un bordón celta de media redonda. El tope sube a 8 solo para ella.
  // Géneros donde el metal SOSTIENE en vez de picar: la trompa orquestal tiende la nota,
  // no la recorta. Con el tope de 4 pasos (una negra) una llamada de trompa quedaba cortada
  // a la mitad y volvía a sonar a stab, que es justo lo que se quería evitar.
  const METAL_DE_ALIENTO_LARGO = /^(classical|orchestral|cinematic)$/;
  function topeDeGolpePara(trackLower) {
    const pista = String(trackLower || '');
    if (/^(strings|fiddle)/.test(pista)) return 8;
    if (/^brass/.test(pista) && METAL_DE_ALIENTO_LARGO.test(String(state.autoComposerGenre || '').toLowerCase())) return 8;
    return 4;
  }
  function duracionDeGolpeDeFigura(figura, pasoEnCompas, pasosPorCompas, tope) {
    const siguiente = figura.find((g) => g > pasoEnCompas);
    const hasta = (siguiente !== undefined) ? siguiente : pasosPorCompas;
    return Math.max(1, Math.min(Number(tope) || 4, hasta - pasoEnCompas));
  }

  window.SeccionOrquestalDeClip = {
    aplicarSueloDeCuerdas: aplicarSueloDeCuerdasOrquestales,
    figuraDeCuerdaPara,
    figuraDeMetalesPara,
    figuraDeFuellePara,
    figuraDeSeccionPara,
    topeDeGolpePara,
    duracionDeGolpeDeFigura,
  };
})();
