/**
 * NÚCLEO del comparador perceptivo A/B — FUENTE ÚNICA de tolerancias y veredicto.
 *
 * Lo comparten el script headless (scripts/eval/perceptual-compare.js, vía
 * module.exports) y el panel de calidad sonora in-app (src/ui/sound-quality-panel.js,
 * vía window.AuditCompareCore). Cambiar un umbral aquí cambia AMBOS lazos de
 * medición — nunca vuelven a divergir.
 */
(function () {
  'use strict';

  // Tolerancias por métrica: noise = margen sin-cambio; alarm = margen de regresión.
  // direction: 'higher-worse' = subir mucho es regresión; 'lower-worse' al revés;
  // 'both' = un corrimiento grande merece ojo (CAMBIO, no regresión dura).
  const METRIC_RULES = {
    lufs:            { noise: 1.5, alarm: 3.0, direction: 'lower-worse',  label: 'LUFS' },
    crestDb:         { noise: 2.0, alarm: 4.0, direction: 'lower-worse',  label: 'crest (dB)' },
    silencePct:      { noise: 6.0, alarm: 15.0, direction: 'higher-worse', label: 'silencio %' },
    clippingPct:     { noise: 0.5, alarm: 1.5, direction: 'higher-worse', label: 'clipping %' },
    onsetsPerSecond: { noise: 1.5, alarm: 3.5, direction: 'both',          label: 'onsets/s' },
    spectralRangeHz: { noise: 1200, alarm: 3000, direction: 'lower-worse', label: 'rango espectral (Hz)' },
  };

  function classifyDelta(rule, delta) {
    const abs = Math.abs(delta);
    if (abs <= rule.noise) return 'ok';
    const worse = rule.direction === 'higher-worse' ? delta > 0
      : rule.direction === 'lower-worse' ? delta < 0
      : null; // both
    if (abs >= rule.alarm) {
      if (worse === null) return 'cambio';
      return worse ? 'regresion' : 'mejora';
    }
    return 'aviso';
  }

  // Compara dos objetos de métricas (los que devuelve auditAudibleGenre / el
  // render audit) → [{metric, label, before, after, delta, klass}] + worst.
  function compareMetrics(before, after) {
    const orden = ['ok', 'aviso', 'cambio', 'mejora', 'regresion'];
    const rows = [];
    let worst = 'ok';
    for (const [metric, rule] of Object.entries(METRIC_RULES)) {
      const a = Number(before && before[metric]);
      const b = Number(after && after[metric]);
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      const delta = +(b - a).toFixed(2);
      const klass = classifyDelta(rule, delta);
      rows.push({ metric, label: rule.label, before: a, after: b, delta, klass });
      if (orden.indexOf(klass) > orden.indexOf(worst)) worst = klass;
    }
    return { rows, worst };
  }

  const api = { METRIC_RULES, classifyDelta, compareMetrics };
  if (typeof window !== 'undefined') window.AuditCompareCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
