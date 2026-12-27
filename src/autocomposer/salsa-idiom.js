// IDIOMA DE SALSA — la batería escrita en el compás de la salsa (2026-10-15)
// ============================================================================================
// La salsa del motor estaba escrita con DOS relojes. Lo que le da identidad —el montuno del
// piano a corcheas, el tumbao con la anticipación en el «y» del 4, los mambos de los metales,
// la clave de clave-grid repartida en DOS compases— está en notación completa: pide ~200 de
// negra, el tempo real de una salsa dura. La batería de kit, en cambio, estaba COMPRIMIDA en un
// compás (la clave entera en la caja, la cáscara entera en el charles, charles a semicorcheas):
// pide ~100. En junio se probó a 180-220 y sonó «frenético» —era la batería— y se bajó el
// género a 92-106, con lo que todo lo demás quedó a medio gas: la vara CLAP del 09-29 oía la
// salsa como jazz (puesto 21).
//
// Este idioma es el ÚNICO dueño de kick/snare/hihat/clap en salsa, como reggae-idiom lo es en
// reggae: run-bar le cede la rejilla (no aplica la tabla estática debajo) y lo llama en CADA
// compás, en el sitio de la batería de banda —no en el tramo de los idiomas, que corre una vez
// cada 4 compases—, y apply-genre-drum-fill le cede los redobles. Todo va en notación completa y anclado
// a la MISMA clave que el montuno y la percusión latina (getClaveStepsAtBar): el lado «3» y el
// lado «2» de cada ciclo de dos compases.
//
// El kit hace de sección rítmica de salsa, que no tiene batería:
//   · charles = cáscara del timbal (lateral del parche) en los versos; en la cima, corcheas
//     llenas con acento en la cáscara (el timbalero pasa a la campana y aprieta).
//   · bombo   = el «bombo» del lado 3 (el «y» del 2) y, en la cima, el ponche del 4.
//   · caja (rim) = el slap de la conga en el 2; un redoble corto cierra cada frase de 8.
//   · palmas  = nada: la clave ya suena en claves de verdad (latin-aux-percussion).
// El chachachá tiene otro cuerpo: campana a negras y el «cha-cha» en el 4 y su «y».
//
// Knob: SALSA_A_SU_TEMPO = true enciende a la vez este idioma y el tempo propio de las caras de
// salsa (recetas-y-paletas-data, `tempoPropio.knob`): sin uno, el otro no tiene sentido.
(function () {
  'use strict';

  const PASOS_POR_COMPAS = 16;
  // Cáscara en corcheas (paso = semicorchea), repartida en el ciclo de clave.
  const CASCARA_LADO_TRES = [0, 4, 6, 10, 14];
  const CASCARA_LADO_DOS = [0, 4, 8, 10, 14];
  const CORCHEAS = [0, 2, 4, 6, 8, 10, 12, 14];
  const NEGRAS = [0, 4, 8, 12];
  const SLAP_DE_CONGA = 4;
  const BOMBO_DEL_LADO_TRES = 6;
  const PONCHE = 12;
  const REDOBLE_DE_CIERRE = [12, 13, 14];
  const COMPASES_POR_FRASE = 8;

  // APAGADO POR DEFECTO (2026-10-15 noche): la vara CLAP («¿suena a su género?», songo, tres canciones) lo midió
  // PEOR con el cambio: 0,294 / 0,331 / 0,306 frente a 0,407 / 0,401 / 0,400 sin él (p10 de la salsa real: 0,602).
  // El diagnóstico de los dos relojes no lo respalda la medida; se queda escrito y apagado para replantearlo.
  // Knob: window.SALSA_A_SU_TEMPO = true lo enciende (tempo e idioma a la vez).
  function activo() {
    return window.SALSA_A_SU_TEMPO === true;
  }

  // EL CHACHACHÁ, SIEMPRE (2026-11-07, censo con su carta: campana a negras en el 23 % de compases). Lo que se
  // midió peor el 10-15 fue el songo con el tempo doblado; el chachachá se cuenta a la negra (su tempoPropio ya no
  // lleva el knob) y su rama no usa la cáscara ni el lado de la clave: campana, «cha-cha» y bombo del pico.
  function escribeLaBateria(genero) {
    if (String(genero || '').toLowerCase() !== 'salsa') return false;
    // …Y EL SONGO (2026-11-20, juez de caras: charles a negras en el 29 % de compases). Su rama, como la del chachachá,
    // no usa la cáscara ni dobla el tempo: lo que se midió peor el 10-15 era el tempo, no esta batería.
    const subestilo = subestiloDeLaReceta(window.state || {});
    return activo() || subestilo === 'chacha' || subestilo === 'songo';
  }

  function subestiloDeLaReceta(estado) {
    return String(((estado.autoComposerSongRecipe) || {}).subgenre || '').toLowerCase();
  }

  // Lado de la clave en este compás: el de clave-grid, para que charles y bombo respiren con el
  // montuno y con las claves. Sin clave-grid, el compás par es el lado 3.
  function esLadoTres(compasAbsoluto) {
    if (typeof window.getClaveStepsAtBar === 'function') {
      return window.getClaveStepsAtBar(compasAbsoluto).length === 3;
    }
    return compasAbsoluto % 2 === 0;
  }

  function aplicarBateria(estado) {
    estado = estado || window.state;
    if (!estado || !estado.patterns || !escribeLaBateria(estado.autoComposerGenre)) return;

    const pistaBloqueada = (pista) => estado.lockedTracks
      && typeof estado.lockedTracks.has === 'function' && estado.lockedTracks.has(pista);
    // Escribe los 16 pasos de una pista con su dinámica: los golpes que caen en la clave pesan.
    const escribir = (pista, pasos, acentos, velocidadAcento, velocidadResto) => {
      const rejilla = estado.patterns[pista];
      if (!Array.isArray(rejilla) || pistaBloqueada(pista)) return;
      const golpes = new Set(pasos);
      for (let paso = 0; paso < PASOS_POR_COMPAS; paso += 1) rejilla[paso] = golpes.has(paso);
      const velocidades = estado.patternVelocities && estado.patternVelocities[pista];
      if (Array.isArray(velocidades)) {
        for (let paso = 0; paso < PASOS_POR_COMPAS; paso += 1) {
          velocidades[paso] = golpes.has(paso) ? (acentos.has(paso) ? velocidadAcento : velocidadResto) : 0;
        }
      }
      if (typeof window.syncPatternToBank === 'function') {
        try { window.syncPatternToBank(pista); } catch (error) { window.RedDeFallos?.avisar(error, 'SalsaIdiom.syncPatternToBank'); }
      }
    };

    const pasosPorCompas = Math.max(4, Math.round(Number(window.STEPS) || PASOS_POR_COMPAS));
    const compasAbsoluto = Math.floor(Math.max(0, Number(estado.autoComposerTransportAbsoluteStep) || 0) / pasosPorCompas);
    const ladoTres = esLadoTres(compasAbsoluto);
    const golpesDeClave = new Set(typeof window.getClaveStepsAtBar === 'function'
      ? window.getClaveStepsAtBar(compasAbsoluto)
      : (ladoTres ? [0, 6, 12] : [4, 8]));
    const fase = (typeof window.faseMacroDelArreglo === 'function')
      ? window.faseMacroDelArreglo()
      : { raw: '', valle: false, subida: false, cima: false };
    // El valle de la intro y el final es piano y clave solos; el del puente/break conserva la
    // conga para que el pulso no se caiga.
    const valleDesnudo = fase.valle && /intro|outro/.test(fase.raw || '');
    const cierraFrase = compasAbsoluto % COMPASES_POR_FRASE === COMPASES_POR_FRASE - 1;
    const subestilo = subestiloDeLaReceta(estado);

    if (subestilo === 'chacha') {
      // CHACHACHÁ: la campana marca las negras y el «cha-cha» cae en el 4 y su «y» (el «chá»
      // es el 1 siguiente). Sin cáscara: no es música de timbal lateral.
      escribir('hihat', valleDesnudo ? [] : NEGRAS, new Set([0]), 0.6, 0.42);
      escribir('snare', valleDesnudo ? [] : [12, 14], new Set([14]), 0.62, 0.5);
      escribir('kick', fase.cima ? [0] : [], new Set([0]), 0.7, 0.6);
      escribir('clap', [], new Set(), 0, 0);
      return;
    }

    if (subestilo === 'songo') {
      // SONGO (2026-11-20, juez de caras: sonaba con la cáscara del timbal, como el son; 29 % de compases con el pulso a
      // negras). El songo es la salsa de la BATERÍA: la mano derecha lleva el pulso a negras en el charles o la campana
      // (corcheas en la cima), el bombo no cae en el 1 sino que se anticipa —el «y» del 2 y el «y» del 4— y la izquierda
      // rellena con notas fantasma en la caja, con un solo golpe de aro que cambia de sitio con el lado de la clave.
      const fantasmasDeLaCaja = valleDesnudo ? [] : [2, 7, 10, 15];
      const aroDelSongo = ladoTres ? 12 : 4;
      escribir('hihat', valleDesnudo ? (ladoTres ? [0, 6] : [4, 8]) : (fase.cima ? CORCHEAS : NEGRAS), new Set(NEGRAS), 0.62, 0.4);
      escribir('kick', fase.valle ? [] : (fase.cima ? [6, 14] : (ladoTres ? [6] : [14])), new Set([6]), 0.76, 0.66);
      escribir('snare', valleDesnudo ? [] : fantasmasDeLaCaja.concat(fase.valle ? [] : [aroDelSongo]), new Set([aroDelSongo]), 0.64, 0.36);
      escribir('clap', [], new Set(), 0, 0);
      return;
    }

    const romantica = subestilo === 'romantica';
    const cascara = ladoTres ? CASCARA_LADO_TRES : CASCARA_LADO_DOS;
    let charles = fase.cima && !romantica ? CORCHEAS : cascara;
    if (valleDesnudo) charles = ladoTres ? [0, 6] : [4, 8];   // un soplo en los golpes de clave
    const acentosDelCharles = new Set(fase.cima ? cascara : [...golpesDeClave]);

    let bombo = ladoTres ? [BOMBO_DEL_LADO_TRES] : [];
    if (fase.cima && !romantica) bombo = bombo.concat([PONCHE]);
    if (fase.valle) bombo = [];

    let caja = valleDesnudo ? [] : [SLAP_DE_CONGA];
    if (cierraFrase && !fase.valle && !romantica) caja = caja.concat(REDOBLE_DE_CIERRE);

    const suave = romantica || fase.valle;
    escribir('hihat', charles, acentosDelCharles, suave ? 0.5 : 0.62, suave ? 0.3 : 0.4);
    escribir('kick', bombo, new Set([BOMBO_DEL_LADO_TRES]), suave ? 0.62 : 0.78, suave ? 0.55 : 0.68);
    escribir('snare', caja, new Set([SLAP_DE_CONGA, 14]), suave ? 0.5 : 0.66, 0.48);
    escribir('clap', [], new Set(), 0, 0);
  }

  window.SalsaIdiom = { escribeLaBateria, aplicarBateria };
})();
