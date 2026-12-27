/**
 * LA 727 EN LAS CANCIONES — la percusión latina de máquina encima del 4×4 (2026-12-10)
 * ============================================================================
 * El usuario: «¿los instrumentos de Makina del mando se usan en goa, acid, psytrance, techno y demás géneros de club
 * que encajen?… dale, hazlo todo». La 727 (congas, bongós, cencerro, maracas y güiro de máquina) sonaba solo si
 * alguien la tocaba desde el móvil. En los discos es la compañera de la 707 y la 909 en el house de Chicago, el acid
 * house y el tech house que rueda: no sustituye nada, añade su rueda encima del kit de la cara.
 *
 * No es un kit (real-drum-samples no la pide): los patrones de batería de club solo escriben bombo, charles, caja y
 * palmada, así que nadie llamaría a sus congas. Es una capa con su propio ciclo, disparada por paso desde el
 * secuenciador como el bongó de jungle (jungle-hand-percussion.js) y por el camino de las máquinas
 * (MaquinasDeRitmo.tocar → bus de batería).
 *
 * Para que no sea un gesto que sale en todas las canciones (FB 11-17): solo en las caras de la tabla, cada canción
 * coge una de las ruedas de su cara o NINGUNA (una de cada cuatro va sin 727), calla en intro, outro y breaks, y en
 * el groove suena más bajo que en lo alto. PENDIENTE DE OÍR.
 * Sin knob (regla 10-25: se juzga de oído en Ravero); para quitársela a una cara, se borra de BARAJA_POR_CARA.
 */
(function () {
  'use strict';

  // Cada rueda: paso del compás → [pieza de la 727, fuerza]. Ninguna pisa los cuatro bombos con un golpe grave.
  const RUEDAS = {
    // El tumbao de máquina: conga abierta al final de cada mitad, bongó contestando.
    tumbao:   { 3: ['conga', 0.55], 6: ['conga', 0.8], 7: ['conga', 0.6], 11: ['bongo', 0.5], 14: ['conga', 0.85], 15: ['conga', 0.6] },
    // El cencerro del jack: dos toques a contratiempo y una conga que empuja hacia el uno.
    cencerro: { 2: ['cowbell', 0.6], 7: ['conga', 0.55], 10: ['cowbell', 0.7], 13: ['bongo', 0.5], 15: ['conga', 0.7] },
    // Maracas en semicorcheas con el acento fuera del bombo, y el bongó de vez en cuando.
    maracas:  { 1: ['maracas', 0.35], 2: ['maracas', 0.6], 3: ['maracas', 0.35], 5: ['maracas', 0.35], 6: ['maracas', 0.6], 7: ['maracas', 0.35],
      9: ['maracas', 0.35], 10: ['maracas', 0.6], 11: ['bongo', 0.55], 13: ['maracas', 0.35], 14: ['maracas', 0.6], 15: ['maracas', 0.35] },
    // El güiro que rasca el contratiempo, con los toms de máquina cerrando el compás.
    guiro:    { 2: ['guiro', 0.6], 6: ['guiro', 0.5], 10: ['guiro', 0.6], 12: ['tom-hi', 0.45], 14: ['tom-lo', 0.55] },
  };
  // La baraja de cada cara: de aquí sale la rueda de la canción (o ninguna, ver ruedaDeLaCancion).
  const BARAJA_POR_CARA = {
    'house:jackin': ['cencerro', 'tumbao', 'maracas'],
    'acid:acid-house': ['maracas', 'cencerro', 'guiro'],
    'acid:jack-track': ['cencerro', 'guiro', 'tumbao'],
    'techhouse:rodante': ['tumbao', 'maracas', 'guiro'],
    'techhouse:groove': ['maracas', 'tumbao', 'cencerro'],
  };
  const FASES_SIN_PERCUSION = /intro|outro|break/;
  const FASES_ALTAS = /peak|drop|chorus|final|pico|build/;
  const NIVEL_EN_LO_ALTO = 0.8;
  const NIVEL_EN_EL_GROOVE = 0.72;   // sobre el nivel de lo alto: en el groove acompaña, arriba empuja

  const RUEDA_DE_REFERENCIA = 4 * 4;   // cuatro tiempos de cuatro semicorcheas
  let ultimoPasoDisparado = -1;

  function caraQueSuena() {
    if (typeof state === 'undefined' || !state || !state.autoComposerEnabled) return '';
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    let nombreDeLaCara = '';
    try {
      const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
      nombreDeLaCara = String((receta && receta.name) || '').toLowerCase();
    } catch (error) { window.RedDeFallos?.avisar(error, 'percusión 727: cara que suena'); }
    return genero + ':' + nombreDeLaCara;
  }

  /** La rueda de ESTA canción, o null: la cara no lleva 727 o a esta canción le toca ir sin ella. */
  function ruedaDeLaCancion(cara, numeroDeCancion) {
    const baraja = BARAJA_POR_CARA[cara];
    if (!baraja) return null;
    const turno = ((Math.floor(Number(numeroDeCancion) || 0) % (baraja.length + 1)) + baraja.length + 1) % (baraja.length + 1);
    return turno < baraja.length ? baraja[turno] : null;
  }

  /** Llamado desde el paso del secuenciador (run-sequencer-step.js). */
  function disparar(cuando) {
    if (!window.MaquinasDeRitmo) return;
    const nombreDeLaRueda = ruedaDeLaCancion(caraQueSuena(), state.autoComposerSongCounter);
    if (!nombreDeLaRueda) return;
    // La sección que SUENA, no la etiqueta de fase: `autoComposerMacroPhase` cambia un compás después (medido 12-11: la
    // 727 entraba un compás tarde en el groove y se colaba un compás en cada break).
    const fase = String(state.arrangementSectionName || state.autoComposerMacroPhase || '').toLowerCase();
    if (FASES_SIN_PERCUSION.test(fase)) return;
    const paso = Number(state.playbackStepCounter);
    if (!Number.isFinite(paso) || paso === ultimoPasoDisparado) return;
    ultimoPasoDisparado = paso;
    const pasosPorCompas = Number(window.STEPS) || RUEDA_DE_REFERENCIA;
    if (pasosPorCompas !== RUEDA_DE_REFERENCIA) return;   // las ruedas están escritas en semicorcheas de un 4/4
    const pasoEnElCompas = ((paso % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
    const golpe = RUEDAS[nombreDeLaRueda][pasoEnElCompas];
    if (!golpe) return;
    // Hasta que carga (tocar la pide y devuelve false) la canción sigue sin ella: nunca un sinte disfrazado.
    const [pieza, fuerza] = golpe;
    const nivelDeLaFase = FASES_ALTAS.test(fase) ? 1 : NIVEL_EN_EL_GROOVE;
    // El compás par toca un punto más suelto que el impar: dos compases no suenan calcados.
    const matizDelCompas = Math.floor(paso / pasosPorCompas) % 2 === 0 ? 1 : 0.88;
    window.MaquinasDeRitmo.tocar({
      maquina: '727', pieza, cuando,
      velocidad: Math.max(0.05, Math.min(1, fuerza * NIVEL_EN_LO_ALTO * nivelDeLaFase * matizDelCompas)),
    });
  }

  window.Percusion727 = { disparar, ruedaDeLaCancion, caras: Object.keys(BARAJA_POR_CARA), ruedas: Object.keys(RUEDAS) };
})();
