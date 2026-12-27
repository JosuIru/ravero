/**
 * ESCALA VIVA EN GRADOS — helper compartido para los generadores melódicos.
 * ============================================================================
 * Los generadores idiomáticos (electronic/orchestral/pop/pentatonic/acid)
 * componían en una escala FIJA por familia/género y la recuantización a la
 * escala de la canción (reroll) APLASTABA su intención nota a nota: el contorno
 * se pensaba en una escala y se plegaba a otra. Este helper expone la escala
 * ACTIVA de la canción en el formato de grados que ya usan los generadores
 * ('1','b3','5'...), con reposos/arpegio/pentatónica derivados del modo real.
 * Si no hay escala viva utilizable devuelve null y cada generador cae a su
 * escala de familia (comportamiento previo).
 */
(function() {
  'use strict';

  const SEMITONE_TO_DEGREE = {
    0: '1', 1: 'b2', 2: '2', 3: 'b3', 4: '3', 5: '4',
    6: 'b5', 7: '5', 8: 'b6', 9: '6', 10: 'b7', 11: '7',
  };

  function getLiveScaleDegrees() {
    const intervals = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null)
      : null;
    if (!Array.isArray(intervals)) return null;
    const semis = [...new Set(intervals.map(Number).filter((n) => Number.isFinite(n) && n >= 0 && n < 12))]
      .sort((a, b) => a - b);
    // Con menos de 5 grados (o sin tónica) no hay modo utilizable: fallback de familia.
    if (semis.length < 5 || semis[0] !== 0) return null;

    const closest = (target) => semis.reduce(
      (best, s) => (Math.abs(s - target) < Math.abs(best - target) ? s : best), semis[0]);
    // Grados funcionales del MODO real: la 3ª puede ser mayor o menor (closest a 3.5),
    // la 7ª b7 o maj7 (closest a 10.5) — así reposo/arpegio llevan el color del modo.
    const tercera = closest(3.5);
    const quinta = closest(7);
    const septima = closest(10.5);
    const segunda = closest(2);
    // 9.5 (no 9): en modos menores la "6ª" de la pentatónica debe caer en b7 (10), no
    // en b6 (8) — la pentatónica estándar del modo menor usa b7; en mayores cae en 6.
    const sexta = closest(9.5);

    const toDeg = (s) => SEMITONE_TO_DEGREE[s];
    return {
      escala: semis.map(toDeg),
      reposo: [...new Set([0, quinta, tercera])].map(toDeg),
      arpeggio: [...new Set([0, tercera, quinta, septima])].map(toDeg),
      // Pentatónica DEL MODO (1-2-3-5-6 aproximados): mayor en modos mayores,
      // menor en menores, sin que el generador tenga que saber cuál es.
      pentatonica: [...new Set([0, segunda, tercera, quinta, sexta])].sort((a, b) => a - b).map(toDeg),
      semis,
    };
  }

  window.getLiveScaleDegrees = getLiveScaleDegrees;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[LiveScaleDegrees] cargado');
})();
