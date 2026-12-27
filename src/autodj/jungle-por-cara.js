/**
 * JUNGLE POR CARA — quién suena en cada cara de jungle (2026-10-08).
 * ============================================================================
 * Usuario: «el jungle se me queda un poco pobre». Medido con el arnés (3 canciones × 96 compases):
 * 3,5 voces a la vez y NINGUNA cantaba — el blueprint del 09-14 dejó a jungle con bajo sub, skank, pad y
 * cuerdas, sin solista ni segunda capa de bajo. Y las caras prometían lo que no sonaba: techstep declaraba
 * solista dark-chord, stabs, arp ácido y bajo reese (pistas que no existían), así que sonaba con el mismo
 * skank de pluck que rollers; y la paleta de solistas de jungle (cuerdas, rhodes, órgano) no se usaba nunca.
 *
 * El blueprint (composer-track-blueprints.js) gana tres pistas —lead, reese, synth_stab— y la CARA decide cuáles suenan:
 *   · atmospheric  — el dnb atmosférico de los 90: solista suave (paleta: rhodes, órgano o lead), sub limpio, sin reese ni stabs.
 *   · raggajungle  — el skank al frente y el TOASTING: el solista canta las frases ragga de raggamuffin.
 *   · rollers, jumpup — groove rodante: solista, y el reese que rueda bajo el sub.
 *   · darkside, techstep — oscuro y mecánico: reese, stabs (dark-chord) y SIN el skank amable.
 * Lo que una cara no lleva calla con clip vacío (el enrutador pregunta aquí antes de escribir).
 *
 * Knob: window.JUNGLE_POR_CARA = false (el jungle de cuatro pistas de antes). Namespace: window.JunglePorCara.
 */
(function () {
  'use strict';

  // Qué calla en cada cara (lo que no está aquí, suena).
  const CALLA_POR_CARA = {
    atmospheric: ['reese', 'synth_stab'],
    raggajungle: ['reese', 'synth_stab'],
    rollers: ['synth_stab'],
    jumpup: ['synth_stab'],
    darkside: ['chords'],
    techstep: ['chords'],
  };

  function activo() { return window.JUNGLE_POR_CARA !== false; }
  function esJungle(genero) { return String(genero || '').toLowerCase() === 'jungle'; }
  function cara() {
    const receta = (window.state || {}).autoComposerSongRecipe || {};
    return String(receta.name || '').toLowerCase();
  }

  /** ¿Suena esta pista en la cara de esta canción? */
  function suena(pista) {
    if (!activo() || !esJungle((window.state || {}).autoComposerGenre)) return true;
    const callan = CALLA_POR_CARA[cara()] || [];
    return !callan.includes(String(pista || '').toLowerCase());
  }

  /** Clave del banco de frases: raggajungle canta el toasting de raggamuffin; el resto, sin banco. */
  function claveDeFrases() {
    return activo() && cara() === 'raggajungle' ? 'raggamuffin' : null;
  }

  // EL SUB DE LA CARA (2026-12-04, juez de caras: atmospheric con el 43 % del bajo dentro de su carta y raggajungle con el
  // 72 % y solo un 25 % de notas largas, las dos al 50 % desde el 11-14). El generador de bajo las trataba como una banda:
  // la quinta y la octava subían hasta MIDI 55, el registro del skank y del pad, y el riff de reggae corría a la
  // velocidad del break. En el jungle del 94 el bajo es un SUB: vive bajo el break, no encima, y en el ragga es un riddim
  // de reggae a MEDIO tiempo (la línea de 80 BPM bajo el Amen de 160), que es lo que hace que el break parezca volar.
  // El suelo no baja de Re1: la octava de 31 Hz no la reproduce casi ningún altavoz y solo come margen.
  const VENTANA_DEL_SUB = {
    atmospheric: { suelo: 26, techo: 38 },
    raggajungle: { suelo: 26, techo: 40 },
  };

  // LA MISMA VENTANA, FUERA DE JUNGLE (2026-12-05, juez de caras: dancehall con el 78 % del bajo en su registro donde su
  // carta pide el 80 %, digitalroots con el 73 % y deep con el 78 %). Las tres piden un bajo que se queda abajo —riff
  // grave de dancehall, sub sintético del roots digital, sub redondo de deep house— y la quinta y la octava de la figura
  // subían hasta MIDI 51-55. Mismo plegado: el dibujo no cambia, la nota alta baja una octava. Clave «género:cara».
  const VENTANA_DEL_BAJO_DE_OTRAS_CARAS = {
    'reggae:dancehall': { suelo: 28, techo: 45 },
    'raggamuffin:digitalroots': { suelo: 26, techo: 40 },
    'deephouse:deep': { suelo: 28, techo: 43 },
    // EL RIFF GRAVE DEL STEPPERS (2026-12-25, juez de caras: asiandub steppers con el 74 % del bajo en su registro en la
    // canción 1 —y 82, 80 y 87 % en las tres siguientes— donde su carta pide MIDI 28-43 en el 80 %). El riff de soundsystem
    // manda desde abajo: la quinta y la octava de la figura subían hasta MIDI 49-51, la zona del órgano del skank y del
    // chelo. La ventana es la de su carta; solo esta cara: las otras diez de asiandub no piden registro.
    'asiandub:steppers': { suelo: 28, techo: 43 },
  };

  function ventanaDelSub(genero) {
    if (!activo()) return null;
    const generoQueSuena = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const ventanaDeOtraCara = VENTANA_DEL_BAJO_DE_OTRAS_CARAS[generoQueSuena + ':' + cara()];
    if (ventanaDeOtraCara && String(genero || '').toLowerCase() === generoQueSuena) return ventanaDeOtraCara;
    if (!esJungle(genero)) return null;
    if (!esJungle((window.state || {}).autoComposerGenre)) return null; // en una mezcla, el otro género lleva su bajo
    return VENTANA_DEL_SUB[cara()] || null;
  }

  /** ¿Toca esta cara el riddim de reggae a medio tiempo? */
  function riddimAMedioTiempo(genero) {
    return Boolean(ventanaDelSub(genero)) && cara() === 'raggajungle';
  }

  /**
   * Un compás del riff de reggae repartido en DOS compases de jungle: la mitad que toca (0 = pasos 0-7, 1 = pasos 8-15)
   * se estira al doble. `inicioDelCompas` es el paso donde empieza el compás dentro del clip.
   */
  function estirarAMedioTiempo(notasDelRiff, inicioDelCompas, mitadDelRiff, pasosPorCompas) {
    const pasosDelCompas = Number(pasosPorCompas) || 16;
    const mediaVuelta = pasosDelCompas / 2;
    const estiradas = [];
    for (const notaDelRiff of notasDelRiff || []) {
      if (!notaDelRiff) continue;
      const pasoEnElRiff = notaDelRiff.startStep - inicioDelCompas;
      if (Math.floor(pasoEnElRiff / mediaVuelta) !== mitadDelRiff) continue;
      const pasoEstirado = (pasoEnElRiff - mitadDelRiff * mediaVuelta) * 2;
      const duracionEstirada = Math.min(pasosDelCompas - pasoEstirado, Math.max(1, notaDelRiff.durationSteps || 1) * 2);
      estiradas.push({ ...notaDelRiff, startStep: inicioDelCompas + pasoEstirado, durationSteps: duracionEstirada });
    }
    return estiradas;
  }

  /** Pliega la línea a la ventana del sub de la cara: mismo dibujo, en la octava donde el bajo no pelea con nadie. */
  function alRegistroDelSub(notasDelCompas, genero) {
    const ventana = ventanaDelSub(genero);
    if (!ventana || !Array.isArray(notasDelCompas)) return notasDelCompas;
    for (const notaDelBajo of notasDelCompas) {
      if (!notaDelBajo || !Number.isFinite(notaDelBajo.pitch)) continue;
      while (notaDelBajo.pitch > ventana.techo) notaDelBajo.pitch -= 12;
      while (notaDelBajo.pitch < ventana.suelo) notaDelBajo.pitch += 12;
    }
    return notasDelCompas;
  }

  // LA SUBIDA QUITA ALGO Y EL DROP LO DEVUELVE (2026-12-26, el usuario: «sigue con jungle, que es el que más se repite»).
  // Medido con el arnés (jumpup, canción 1): del groove a la subida y de la subida al pico no entraba ni salía NADIE —diez
  // pistas y la misma densidad en 112 compases—, y el juez la daba por plana. La baraja de subidas (baraja-de-builds.js)
  // no toca el bajo, que en el cuatro al suelo es el suelo; en jungle es al revés: el break sigue corriendo y lo que se
  // va antes del drop es el sub. Cada canción saca una carta, en rotación, y vale en los últimos 16 compases de la subida.
  const CARTAS_DE_LA_SUBIDA = [
    { nombre: 'sin-bajo', callan: ['bass', 'reese'] },                              // el break y las voces, sin suelo
    { nombre: 'break-y-bajo', callan: ['lead', 'chords', 'strings', 'synth_stab'] }, // el break pelado sobre el sub
    { nombre: 'break-y-voz', callan: ['bass', 'reese', 'chords', 'pad'] },           // el solista solo sobre el break
  ];
  const COMPASES_DE_LA_CARTA = 16;

  // LA MISMA SUBIDA EN BREAKBEAT (2026-12-26): en ninguna de sus cinco caras entraba ni salía nadie del groove a la subida, y
  // en funky el segundo pico era la subida (contraste 0,03-0,08). A 130 BPM bastan ocho compases: con dieciséis el hueco
  // dura medio minuto. En oldskool la tercera carta deja solo el piano, que es como subía el rave del 92.
  const SIN_BAJO = { nombre: 'sin-bajo', callan: ['bass', 'bass_synth', 'reese'] };
  const BREAK_Y_BAJO = { nombre: 'break-y-bajo', callan: ['lead', 'instrument', 'pad'] };
  const BREAK_Y_VOZ = { nombre: 'break-y-voz', callan: ['bass', 'bass_synth', 'reese', 'instrument', 'pad'] };
  const SUBIDA_DE_OTRAS_CARAS = {
    'breakbeat:nuskool': { compases: 8, cartas: [SIN_BAJO, BREAK_Y_BAJO, BREAK_Y_VOZ] },
    'breakbeat:electro': { compases: 8, cartas: [SIN_BAJO, BREAK_Y_BAJO, BREAK_Y_VOZ] },
    'breakbeat:bigbeat': { compases: 8, cartas: [SIN_BAJO, BREAK_Y_BAJO, BREAK_Y_VOZ] },
    'breakbeat:funky': { compases: 8, cartas: [SIN_BAJO, BREAK_Y_BAJO, BREAK_Y_VOZ] },
    'breakbeat:oldskool': { compases: 8, cartas: [SIN_BAJO, BREAK_Y_BAJO, { nombre: 'break-y-piano', callan: ['bass', 'bass_synth', 'reese', 'lead', 'pad'] }] },
  };

  /** La subida de la cara que suena: { compases, cartas }, o null si ese género no la lleva. */
  function subidaDeLaCara(genero) {
    if (esJungle(genero)) return activo() ? { compases: COMPASES_DE_LA_CARTA, cartas: CARTAS_DE_LA_SUBIDA } : null;
    return SUBIDA_DE_OTRAS_CARAS[`${String(genero || '').toLowerCase()}:${cara()}`] || null;
  }
  function cartaDeLaSubida(genero = 'jungle') {
    const subida = subidaDeLaCara(genero);
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    return subida ? subida.cartas[cancion % subida.cartas.length] : null;
  }
  const esSubida = (compas) => String(window.getAutoComposerPhaseAtBar(compas)?.key || '').toLowerCase() === 'build';
  function caeEnLaCarta(compas, compasesDeLaCarta) {
    if (!esSubida(compas)) return false;
    for (let adelante = 1; adelante <= compasesDeLaCarta; adelante += 1) if (!esSubida(compas + adelante)) return true;
    return false;
  }

  /** Quita del clip las notas de los compases en los que la subida de esta canción calla su pista (lo llama escenas-ab.js). */
  function aplicarSubidaAlClip(clip, clipMidi, genero, pista) {
    const subida = subidaDeLaCara(genero);
    if (!subida || typeof window.getAutoComposerPhaseAtBar !== 'function') return;
    if (!cartaDeLaSubida(genero).callan.includes(pista)) return;
    const pasosPorCompas = Number(window.STEPS) || 16;
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const callaPorCompas = new Map();   // una consulta de la forma por compás, no por nota
    clipMidi.notes = clipMidi.notes.filter((nota) => {
      const compas = compasDeInicio + Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
      if (!callaPorCompas.has(compas)) callaPorCompas.set(compas, caeEnLaCarta(compas, subida.compases));
      return !callaPorCompas.get(compas);
    });
  }

  window.JunglePorCara = { aplicarSubidaAlClip, cartaDeLaSubida, CALLA_POR_CARA, VENTANA_DEL_SUB, suena, claveDeFrases, cara, riddimAMedioTiempo, estirarAMedioTiempo, alRegistroDelSub };
})();
