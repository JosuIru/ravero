/**
 * GESTO DE ARCO ORQUESTAL — qué técnica toca esta nota de violín o chelo (classical, orchestral,
 * cinematic). Sacado de trigger-one-shot.js el 2026-09-27; la lógica de técnica es la de siempre
 * (spiccato/pizzicato en notas cortas, trémolo en la tensión, sordina en las fases quietas, trino
 * cadencial) y lo nuevo es QUIÉN decide.
 *
 * UNA TÉCNICA POR NOTA, NO POR ATRIL (2026-09-27, oído: "en clásica los adornos de violín quedan
 * muy raros"). Cada nota del violín la tocan tres voces de sección, y cada una entraba aquí y tiraba
 * su PROPIO dado (y con su propia duración, 0,44 frente a 0,47: los umbrales también las separaban).
 * Medido en vivo sobre el violín de clásica: 32 de 179 notas sonaban con técnicas MEZCLADAS a la
 * vez — trino + nota lisa en la misma altura (batido), trémolo + arco, spiccato + arco. Ahora decide
 * la voz principal y las de sección heredan su gesto (`gestoHeredado`): 1 de 207.
 *
 * Knob: window.ORCH_ARTICULATIONS = false apaga todos los gestos (como antes).
 */
(function () {
  'use strict';

  function trinoCabe(midi) {
    // El banco solo tiene trino MAYOR → solo trinar si el paso diatónico por ENCIMA de la nota es
    // de tono entero; en semitono el trino mayor sostendría una nota ajena (peor que no trinar).
    const state = window.state || {};
    const intervalos = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || !intervalos.length) return false;
    const tonica = Number(state.autoComposerPhraseRoot) || 48;
    const gradoRelativo = (((Math.round(Number(midi) || 60) - tonica) % 12) + 12) % 12;
    const indiceGrado = intervalos.indexOf(gradoRelativo);
    if (indiceGrado < 0) return false;
    const siguiente = indiceGrado + 1 < intervalos.length ? intervalos[indiceGrado + 1] : intervalos[0] + 12;
    return siguiente - gradoRelativo === 2;
  }

  /**
   * @returns {string|null} banco del gesto ('violin-trem', 'cello-spic'…) o null si toca el normal.
   *   `aplica` false = esta nota no es de la familia/género: el llamador no anota nada.
   */
  function decidir({ bancoBase, genero, duracion, articulacion, midi, esVozDeSeccion, gestoHeredado }) {
    if (window.ORCH_ARTICULATIONS === false || !/^(violin|cello)$/.test(bancoBase)
        || !/^(classical|orchestral|cinematic)$/.test(genero)) {
      return { aplica: false, gesto: null };
    }
    if (esVozDeSeccion && typeof gestoHeredado === 'string') return { aplica: true, gesto: gestoHeredado || null };
    const state = window.state || {};
    const azar = window.AzarDeAudio ? window.AzarDeAudio.tirar : Math.random;
    const duracionNota = Math.max(0, Number(duracion) || 0);
    const fase = String(state.autoComposerMacroPhase || '').toLowerCase();
    const esViolin = bancoBase === 'violin';
    let gesto = null;
    // EL ARCO SALTADO ES DE LO RÁPIDO (2026-11-22, el usuario en clásica: «hacen muchos adornos y muchas cosas, pero no
    // suenan bien del todo»). Con el umbral de 0,32 s el minueto (101 BPM) tocaba el 70 % de sus notas en spiccato y
    // cambiaba de técnica 60 veces en 277 notas (ssssaaaasss…): cada corchea saltaba a otra grabación con otra cola. Un
    // minueto se toca a la cuerda (détaché, ligado); el spiccato es de los pasajes rápidos. Medido con los dos jurados
    // del violín (violin = Medley, violin4 = mixto), canción, semilla 7, control nulo −7,90/−7,23 = base −7,92/−7,24:
    //   umbral 0,32 (antes) −7,9/−7,2 · 0,18 −5,7/−4,9 · 0,12 −3,7/−2,5 · sin spiccato −3,4/−2,0 · tutti-épico
    //   (orquestal) 0,18: −6,1/−5,4 → −3,9/−3,2.
    // Con umbral 0,12 quedaban saltadas las notas de MENOS de 0,12 s, que a 101 BPM no son un pasaje rápido sino
    // las gracias y apoyaturas: un violinista las toca DENTRO del golpe de arco, ligadas, nunca saltadas (y sus voces de
    // sección, algo más largas, heredaban el saltado). Sin saltado por duración, la frase entera va a la cuerda:
    // minueto −3,4/−2,0 (frente a −7,9/−7,2). Salta lo que la partitura escribe staccato.
    // (Ojo al medir con un envoltorio de decidir(): si solo cambia la voz principal, las de sección heredan otra
    // técnica y la nota suena con DOS a la vez — el batido del 09-27 —, y los jurados lo puntuaron +1,4 de más.)
    // El PIZZICATO de intro y break sigue con su umbral de siempre (0,32): ahí es el color de la frase entera.
    const UMBRAL_DEL_PIZZICATO_SEG = 0.32;
    const enFaseQuieta = esViolin && /(intro|break)/.test(fase);
    if (articulacion === 'staccato' || (enFaseQuieta && duracionNota > 0 && duracionNota < UMBRAL_DEL_PIZZICATO_SEG)) {
      gesto = enFaseQuieta ? 'violin-pizz' : bancoBase + '-spic';
    } else if (esViolin && duracionNota >= 0.9 && /(build|bridge|tension)/.test(fase) && azar() < 0.6) {
      gesto = 'violin-trem';
    } else if (esViolin && duracionNota >= 0.5 && /(intro|outro|break)/.test(fase) && azar() < 0.7) {
      gesto = 'violin-sord';   // el color VELADO de las fases quietas
    } else if (esViolin && duracionNota >= 0.6 && /(groove|peak|final)/.test(fase) && azar() < 0.45
               && typeof window.getSharedPhraseArc === 'function') {
      // El TRINO CADENCIAL: nota larga en el compás de cadencia de la frase de 4 (la misma rejilla
      // que la respiración del arco compartido: el trino adorna la nota que "acaba cantando").
      const compas = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / (window.STEPS || 16));
      if (window.getSharedPhraseArc(compas).role === 'cadence' && trinoCabe(midi)) gesto = 'violin-trill';
    }
    return { aplica: true, gesto };
  }

  window.GestoDeArcoOrquestal = { decidir };
})();
