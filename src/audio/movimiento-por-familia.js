/**
 * QUÉ SE MUEVE Y CUÁNTO — la tabla que decide qué voces respiran al tempo (movimiento 5 del
 * informe "Sala de escucha").
 * ============================================================================
 * El LFO de tempo (lfo-de-tempo.js) sabe mover un parámetro; aquí se decide A QUIÉN se le pone
 * y con qué carácter, que es la parte musical. La regla es la de siempre en este motor: el
 * movimiento es idiomático, no decorativo. Un pad de trance se abre y se cierra cada compás
 * porque eso ES el trance; una guitarra acústica con el filtro respirando es un wah mal puesto.
 *
 * Por eso solo se mueven las voces SINTÉTICAS de las familias donde el filtro es un instrumento
 * más: club, trance, urbano y bass. Los acústicos, las bandas y los étnicos quedan fuera enteros
 * — su movimiento lo ponen el arco, el aliento y la púa.
 *
 * Las profundidades están en fracción del corte de la voz: 0,25 sobre un corte de 2.000 Hz hace
 * que respire entre 1.500 y 2.500. Suficiente para oírse, lejos del barrido de sección (que
 * sigue siendo el gesto grande y no se toca).
 *
 * Knob: window.MOVIMIENTO_POR_FAMILIA = false. Diagnóstico: MovimientoPorFamilia.para(pista).
 */
(function () {
  'use strict';

  // familia (la del colchón por excepción) → pista → { division, profundidad }
  const TABLA = {
    // Club: el stab respira a corcheas (el pulso del filtro que hace el house), el pad se abre
    // por compás y el arp lleva un movimiento corto que lo hace rodar.
    club: {
      synth_stab: { division: '1/8', profundidad: 0.22 },
      pad: { division: '1/1', profundidad: 0.30 },
      arp: { division: '1/4', profundidad: 0.18 },
      chords: { division: '1/2', profundidad: 0.16 },
    },
    // Trance y EDM: la sábana que se abre y se cierra por compás es la firma del género.
    trance: {
      pad: { division: '1/1', profundidad: 0.38 },
      synth_stab: { division: '1/8', profundidad: 0.20 },
      lead: { division: '1/2', profundidad: 0.14 },
      strings: { division: '1/1', profundidad: 0.30 },
    },
    // Urbano: poco y oscuro — el pad del hook respirando, nada más.
    urbano: {
      pad: { division: '1/1', profundidad: 0.26 },
    },
  };
  // El wobble: el bajo sintético de dubstep y dnb se mueve a negras. Va por género, no por
  // familia, porque en el resto del club el bajo tiene que estar quieto (es el ancla).
  const BAJO_QUE_ONDULA = /^(dubstep|drumandbass|jungle|breakbeat)$/;

  function familiaDe(genero) {
    return (window.ColchonPorExcepcion && typeof window.ColchonPorExcepcion.familiaDe === 'function')
      ? window.ColchonPorExcepcion.familiaDe(genero) : null;
  }

  /** { division, profundidad } para esta pista en el género vivo, o null si no se mueve. */
  function para(trackId, genero) {
    if (window.MOVIMIENTO_POR_FAMILIA === false) return null;
    const pista = String(trackId || '').toLowerCase();
    const g = String(genero || (window.state || {}).autoComposerGenre || '').toLowerCase();
    if (/^(bass_synth|reese|sub)$/.test(pista) && BAJO_QUE_ONDULA.test(g)) {
      return { division: '1/4', profundidad: 0.42 };
    }
    const familia = familiaDe(g);
    const fila = familia && TABLA[familia];
    return (fila && fila[pista]) || null;
  }

  window.MovimientoPorFamilia = { para, TABLA };
})();
