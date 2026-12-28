/**
 * LA MÁQUINA DE LA PERSECUCIÓN — el tráiler que toca `cine-breaks` (2026-12-28).
 * ================================================================================================
 * El usuario: «no me gusta cómo queda». Medido en la canción del vídeo: todas las pistas sonaban de principio a fin, el
 * solista repetía la misma frase en 60 de 64 clips y la trompeta entraba en el compás 4, aunque la cara la reservaba para el
 * pico (los clips se componen antes de saber en qué sección caen). Sin entradas ni salidas no hay escena.
 *
 * Cada canción compone UN tema de ocho compases y la forma lo va descubriendo:
 *   intro       el colchón y, luego, la cuerda corta que echa a correr.
 *   verso       corre la cuerda; el solista solo insinúa la cabeza del tema.
 *   subida      la cuerda se llena y sube; los golpes se juntan; el último compás se queda vacío.
 *   estribillo  el tema entero, con el metal grave cayendo cada cuatro compases. En los de la segunda mitad el metal lo dobla.
 *   break       el metal canta el tema solo, en notas largas, sobre el colchón.
 *
 * La sección se pregunta compás a compás (TamboresDeLaTribu.momento), no por clip. Los clips vacíos son silencio A PROPÓSITO.
 * La cara lo pide con `maquinaDeLaPersecucion: true`; lo llama refresh-managed-clip-midi.js antes que a los genéricos.
 */
(function () {
  'use strict';

  const PASOS = 16;
  const COMPASES_DEL_TEMA = 8;
  const MITAD_DE_LA_CANCION = 64;    // compases: a 173 BPM la forma ronda los 140
  const SUELO_DEL_TEMA = 62;         // Re4: el tema vive entre aquí y una octava y media más arriba
  const TECHO_DEL_TEMA = 84;
  const SUELO_DE_LA_CUERDA = 50;     // la cuerda corre por debajo del tema: arriba chirriaba y lo tapaba
  const SUELO_DEL_METAL = 43;
  const SUELO_DEL_GOLPE = 55;
  const SUELO_DEL_COLCHON = 50;

  // Los ritmos del tema: [paso, duración, papel]. El ancla es nota del acorde; el paso va al grado vecino y empuja hacia la
  // siguiente. Notas largas sobre una batería que corre al doble: de ahí sale lo épico.
  const RITMOS_DE_FRASE = [
    [[[0, 12, 'ancla'], [12, 4, 'paso']], [[0, 6, 'ancla'], [6, 6, 'paso'], [12, 4, 'ancla']]],
    [[[0, 6, 'ancla'], [6, 2, 'paso'], [8, 8, 'ancla']], [[0, 16, 'ancla']]],
    [[[0, 8, 'ancla'], [8, 4, 'paso'], [12, 4, 'paso']], [[0, 12, 'ancla'], [12, 4, 'paso']]],
    [[[4, 4, 'ancla'], [8, 4, 'paso'], [12, 4, 'ancla']], [[0, 14, 'ancla']]],
    [[[0, 6, 'ancla'], [6, 6, 'ancla'], [12, 4, 'paso']], [[0, 6, 'ancla'], [6, 10, 'ancla']]],
    [[[0, 4, 'ancla'], [4, 12, 'ancla']], [[0, 8, 'ancla'], [8, 8, 'paso']]],
  ];
  const CIERRE_DEL_TEMA = [[[0, 8, 'ancla'], [8, 8, 'paso']], [[0, 16, 'ancla']]];

  // Cómo se reparten los acentos de la cuerda en el compás: grupos de tres y dos que empujan contra la caja.
  const ACENTOS_DE_LA_CUERDA = [[0, 3, 6, 8, 11, 14], [0, 3, 6, 9, 12, 14], [0, 2, 5, 8, 10, 13], [0, 3, 4, 8, 11, 12], [0, 4, 7, 8, 12, 15]];
  const VUELTAS_DE_LA_CUERDA = [[0, 1, 2, 1], [0, 2, 1, 2], [0, 0, 1, 2], [2, 1, 0, 1], [0, 1, 0, 2]];
  const GOLPES_DEL_ESTRIBILLO = [[0, 6], [0, 10], [6, 14], [0, 3], [10, 14]];

  const elegir = (lista, tirar) => lista[Math.floor(tirar() * lista.length)];

  // La silueta: semitonos sobre el suelo a los que apunta cada compás. Pregunta, la misma más arriba, la cima y la bajada.
  function componerSilueta(tirar) {
    const arranque = 3 + Math.floor(tirar() * 5);
    const vaiven = elegir([-3, 3, 4, -2], tirar);
    const escalon = 2 + Math.floor(tirar() * 3);
    const cima = arranque + escalon + 5 + Math.floor(tirar() * 3);
    return [arranque, arranque + vaiven, arranque + escalon, arranque + escalon + vaiven, cima - 3, cima, arranque + 4, arranque];
  }

  function componerPersecucion(tirar) {
    return {
      silueta: componerSilueta(tirar),
      ritmo: elegir(RITMOS_DE_FRASE, tirar),
      ritmoDeLaCima: elegir(RITMOS_DE_FRASE, tirar),
      acentos: elegir(ACENTOS_DE_LA_CUERDA, tirar),
      acentosDelRegreso: elegir(ACENTOS_DE_LA_CUERDA, tirar),
      vuelta: elegir(VUELTAS_DE_LA_CUERDA, tirar),
      golpes: elegir(GOLPES_DEL_ESTRIBILLO, tirar),
      golpesDelCierre: elegir(GOLPES_DEL_ESTRIBILLO, tirar),
    };
  }

  let laDeAhora = { clave: '', material: null };
  function materialDeLaCancion() {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const clave = `${cancion}${window.Semillas ? window.Semillas.salDeLaSesion() : ''}`;
    if (laDeAhora.clave !== clave || !laDeAhora.material) {
      const tirar = window.Semillas ? window.Semillas.azar('fusion', 'persecucion', 'tema', clave) : Math.random;
      laDeAhora = { clave, material: componerPersecucion(tirar) };
    }
    return laDeAhora.material;
  }

  function recetaDeLaPersecucion() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return receta && receta.maquinaDeLaPersecucion === true && String(receta.genre || '').toLowerCase() === 'fusion' ? receta : null;
  }

  const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;
  const enSuOctava = (altura, suelo) => suelo + clase(altura - suelo);
  const nota = (altura, paso, duracion, velocidad) => ({
    pitch: altura, startStep: paso, durationSteps: Math.max(1, duracion), velocity: Math.round(Math.max(40, Math.min(127, velocidad))),
  });

  function acordeDelCompas(raiz) {
    const calidad = window.UtilesDeClipMidi?.acordeDiatonicoDesde?.(raiz, 3, 10) || { tercera: 3, quinta: 7 };
    return [raiz, raiz + calidad.tercera, raiz + calidad.quinta];
  }

  // La nota de la lista (por clases de altura) más cercana a donde apunta la silueta.
  function laMasCercana(clases, objetivo) {
    for (let distancia = 0; distancia < 12; distancia += 1) {
      if (clases.includes(clase(objetivo + distancia))) return objetivo + distancia;
      if (clases.includes(clase(objetivo - distancia))) return objetivo - distancia;
    }
    return objetivo;
  }

  function gradoVecino(altura, sentido, clasesDeLaEscala) {
    let vecina = altura + sentido;
    while (!clasesDeLaEscala.includes(clase(vecina)) && Math.abs(vecina - altura) < 4) vecina += sentido;
    return vecina;
  }

  /** Un compás del tema: [paso, altura, duración]. No guarda memoria: sale igual lo pregunte quien lo pregunte. */
  function compasDelTema(orden, armonia) {
    const { silueta, ritmo, ritmoDeLaCima } = materialDeLaCancion();
    const enElTema = orden % COMPASES_DEL_TEMA;
    const frase = enElTema >= 6 ? CIERRE_DEL_TEMA : (enElTema >= 4 ? ritmoDeLaCima : ritmo);
    const clasesDelAcorde = armonia.acorde.map(clase);
    const objetivo = SUELO_DEL_TEMA + silueta[enElTema];
    const siguiente = SUELO_DEL_TEMA + silueta[(enElTema + 1) % COMPASES_DEL_TEMA];
    const sentido = siguiente >= objetivo ? 1 : -1;
    let altura = laMasCercana(clasesDelAcorde, objetivo);
    return frase[enElTema % 2].map(([paso, duracion, papel], indice) => {
      if (papel === 'paso') altura = gradoVecino(altura, sentido, armonia.escala);
      else if (indice > 0) altura = laMasCercana(clasesDelAcorde, altura + sentido * 2);
      return [paso, altura, duracion];
    });
  }

  const enTemaAgudo = (altura) => (altura + 12 <= TECHO_DEL_TEMA ? altura + 12 : altura);
  const esElRegreso = (momento, compasAbsoluto) => compasAbsoluto - momento.dentro >= MITAD_DE_LA_CANCION;
  // El vacío antes del golpe: el último compás de la subida calla y el estribillo cae sobre el silencio.
  const esElVacio = (momento) => momento.papel === 'build' && momento.quedan <= 1 && momento.dentro > 0;

  function solista(momento, armonia, compasAbsoluto) {
    if (momento.papel === 'groove') {
      // La cabeza del tema, dos compases de cada ocho: se insinúa y no se cumple hasta el estribillo.
      if (momento.dentro < 4 || momento.dentro % 8 < 4 || momento.dentro % 8 > 5) return [];
      return compasDelTema(momento.dentro % 8 - 4, armonia).map(([paso, altura, duracion]) => nota(altura, paso, duracion, 88));
    }
    if (momento.papel !== 'estribillo') return [];
    const arriba = esElRegreso(momento, compasAbsoluto) && momento.dentro % 16 >= 8;
    return compasDelTema(momento.dentro, armonia).map(([paso, altura, duracion]) => nota(arriba ? enTemaAgudo(altura) : altura, paso, duracion, paso === 0 ? 112 : 102));
  }

  function metal(momento, armonia, compasAbsoluto) {
    const [raiz, , quinta] = armonia.acorde;
    const grave = enSuOctava(raiz, SUELO_DEL_METAL);
    if (momento.papel === 'break') {
      return compasDelTema(momento.dentro, armonia).filter(([, , duracion]) => duracion >= 6)
        .map(([paso, altura, duracion]) => nota(altura - 12, paso, duracion, 80));
    }
    if (momento.papel !== 'estribillo') return [];
    if (momento.dentro % 4 === 0) return [nota(grave, 0, 14, 116), nota(grave + quinta - raiz, 0, 14, 106)];
    if (!esElRegreso(momento, compasAbsoluto)) return [];
    return compasDelTema(momento.dentro, armonia).map(([paso, altura, duracion]) => nota(altura - 12, paso, duracion, 96));
  }

  function cuerda(momento, armonia, compasAbsoluto) {
    if (momento.papel === 'break' || esElVacio(momento) || (momento.papel === 'intro' && momento.dentro < 4)) return [];
    if (momento.papel === 'outro' && momento.quedan <= 4) return [];
    const { acentos, acentosDelRegreso, vuelta } = materialDeLaCancion();
    const losAcentos = esElRegreso(momento, compasAbsoluto) ? acentosDelRegreso : acentos;
    const raizDeLaCuerda = enSuOctava(armonia.acorde[0], SUELO_DE_LA_CUERDA);
    const voces = armonia.acorde.map((altura) => raizDeLaCuerda + altura - armonia.acorde[0]);
    const llena = momento.papel === 'build' && momento.quedan <= 9;
    const sube = momento.papel === 'build' && momento.quedan <= 5 ? 12 : 0;
    const pasos = llena ? Array.from({ length: PASOS }, (sinUso, paso) => paso) : losAcentos;
    // En el estribillo acompaña: mismo dibujo, más flojo, para no pelear con el tema.
    const base = momento.papel === 'estribillo' ? 70 : (momento.papel === 'intro' ? 74 : 86);
    return pasos.map((paso, orden) => nota(voces[vuelta[orden % vuelta.length]] + sube, paso, 1, base + (losAcentos.includes(paso) ? 12 : -6)));
  }

  function golpes(momento, armonia) {
    const grave = enSuOctava(armonia.acorde[0], SUELO_DEL_GOLPE);
    const voces = armonia.acorde.map((altura) => grave + altura - armonia.acorde[0]);
    const conTodo = (paso, velocidad) => voces.map((altura) => nota(altura, paso, 2, velocidad));
    if (momento.papel === 'build') {
      if (esElVacio(momento)) return [];
      if (momento.quedan <= 3) return [0, 4, 8, 12].flatMap((paso) => conTodo(paso, 94 + paso));
      return momento.quedan <= 9 ? conTodo(0, 92) : [];
    }
    if (momento.papel !== 'estribillo' || momento.dentro % 2 === 0) return [];
    const { golpes: losDeSiempre, golpesDelCierre } = materialDeLaCancion();
    return (momento.dentro % 8 === 7 ? golpesDelCierre : losDeSiempre).flatMap((paso) => conTodo(paso, 102));
  }

  function colchon(momento, armonia) {
    if (esElVacio(momento)) return [];
    const grave = enSuOctava(armonia.acorde[0], SUELO_DEL_COLCHON);
    const velocidad = /^(intro|break|outro)$/.test(momento.papel) ? 78 : 58;
    return armonia.acorde.map((altura) => nota(grave + altura - armonia.acorde[0], 0, PASOS, velocidad));
  }

  const ESCRITORES = { lead: solista, brass: metal, arp: cuerda, synth_stab: golpes, pad: colchon };

  /** Escribe el clip si la cara lo pide y la pista es suya. Devuelve true si lo ha escrito (aunque quede en silencio). */
  function escribir(midiClip, { trackLower, clip, chordRootForClip, chordRootPerBarForClip, keyShiftForClip, traceComposition } = {}) {
    const escribirElCompas = ESCRITORES[trackLower];
    if (!escribirElCompas || !midiClip || !clip || !window.TamboresDeLaTribu || !recetaDeLaPersecucion()) return false;
    const estado = window.state || {};
    const desplazamiento = Number.isFinite(Number(keyShiftForClip)) ? Number(keyShiftForClip) : (Number(estado.autoComposerKeyShift) || 0);
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + desplazamiento;
    const grados = window.gradosArmonicosVivos?.('persecucion') || [0, 2, 3, 5, 7, 8, 10];
    const escala = grados.map((grado) => clase(tonica + Number(grado)));
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const notas = [];
    for (let indice = 0; indice < compases; indice += 1) {
      const raizDelCompas = Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[indice]))
        ? Number(chordRootPerBarForClip[indice]) : Number(chordRootForClip);
      if (!Number.isFinite(raizDelCompas)) continue;
      const compasAbsoluto = compasInicial + indice;
      const armonia = { acorde: acordeDelCompas(raizDelCompas), escala };
      for (const golpe of escribirElCompas(window.TamboresDeLaTribu.momento(compasAbsoluto), armonia, compasAbsoluto)) {
        notas.push({ ...golpe, startStep: golpe.startStep + indice * PASOS });
      }
    }
    midiClip.notes = notas;
    midiClip.length = compases * PASOS;
    window.normalizeMidiClipNotePositionsInClip?.(midiClip);
    window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
    if (typeof traceComposition === 'function') traceComposition({ generator: 'MaquinaDeLaPersecucion', role: notas.length ? trackLower : 'silencio' });
    // La foto que el final de refresh-managed-clip-midi restaura: los pases genéricos deshacían las entradas y salidas.
    midiClip.__notasDelRiffDeBanda = midiClip.notes.map((golpe) => ({ ...golpe }));
    return true;
  }

  window.MaquinaDeLaPersecucion = { escribir, materialDeLaCancion };
})();
