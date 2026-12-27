/**
 * AUTO-MIGRATED: getSamplerBankFallbackPreset (Fase 3)
 */
(function() {
  'use strict';

  function getSamplerBankFallbackPreset(bankKey, genreKey = state.autoComposerGenre) {
    const normalizedBank = normalizeRealSamplerBankKey(bankKey || "none");
    const genreIdentity = AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY?.[genreKey];

    // Mapeo POR BANCO primero cuando el banco pedido NO es el primario del género. BUG CORREGIDO:
    // la identidad del género pisaba el mapeo para CUALQUIER banco → en salsa (fallback 'lead') un
    // bass-electric sin cachear sonaba con synth 'lead' MELÓDICO haciendo de bajo; en trap ('sub')
    // un banco melódico caía a 'sub'. El fallback del género es para SU instrumento estrella, no
    // para todos los timbres de la pista.
    const directBankFallback = {
      "guitar-electric": "guitar-electric-synth",
      "guitar-spanish": "guitar-spanish-synth",
      "bass-electric": "sub",
      // EL BAJO NO CAE A UNA GUITARRA (2026-09-06, BassAudit del usuario en reggae: "VOZ AJENA
      // (synth) guitar — voces: bass:(synth) guitar×4, bass:bass-electric-muted×2"). Solo
      // "bass-electric" estaba aquí; los bancos hermanos caían a la identidad del género o a
      // "guitar", y mientras el banco carga (o en una nota sin zona) el bajo sonaba a guitarra.
      "bass-electric-muted": "sub",
      "bass-electric-slap": "sub",
      "bass-electric-pick": "sub",
      "bass-electric-fingered": "sub",
      "upright-bass": "sub",
      // …Y EL CONTRABAJO DE ORQUESTA (2026-09-16, BassAudit del usuario en classical:
      // "❌ FUGA (bass:(synth) violin×1) | esperado: double-bass"). Tercera vez que muerde
      // el MISMO hueco: `bass-electric` se arregló el 08-xx, sus hermanas y `upright-bass`
      // el 09-06 por el reggae, y `double-bass` —el bajo de classical y orchestral— seguía
      // sin entrada. Sin ella caía a la identidad del GÉNERO, y la de classical es
      // `fallbackPreset: "violin"`: un violín sintético tocando la línea de bajo mientras
      // el contrabajo carga. La cadena de fallbacks no puede decidir esto por género.
      "double-bass": "sub",
      "bass-finger-kar": "sub",
      "bass-pick-kar": "sub",
      "bass-ghost-kar": "sub",
      "bass-stac-kar": "sub",
      "bass-slap": "sub",
      "bass-electric-cc0": "sub",
      violin: "violin",
      cello: "cello",
      trumpet: "lead",
      accordion: "organ",
      "accordion-real": "organ",
    };
    const bankEsPrimarioDelGenero = genreIdentity?.primaryBank
      && normalizeRealSamplerBankKey(genreIdentity.primaryBank) === normalizedBank;
    if (!bankEsPrimarioDelGenero) {
      if (Object.prototype.hasOwnProperty.call(directBankFallback, normalizedBank)) {
        return directBankFallback[normalizedBank];
      }
      if (AUTO_COMPOSER_INSTRUMENT_BANK_TUNING[normalizedBank]?.presetFallback) {
        return AUTO_COMPOSER_INSTRUMENT_BANK_TUNING[normalizedBank].presetFallback;
      }
    }

    // Identidad del género (p.ej. hardtechno → "infernalbass"): para su banco primario o
    // bancos sin mapeo propio.
    if (genreIdentity?.fallbackPreset) {
      return genreIdentity.fallbackPreset;
    }
    if (Object.prototype.hasOwnProperty.call(directBankFallback, normalizedBank)) {
      return directBankFallback[normalizedBank];
    }
    if (AUTO_COMPOSER_INSTRUMENT_BANK_TUNING[normalizedBank]?.presetFallback) {
      return AUTO_COMPOSER_INSTRUMENT_BANK_TUNING[normalizedBank].presetFallback;
    }
    // RED FINAL: UN BANCO DE BAJO NUNCA CAE A UNA VOZ MELÓDICA (2026-09-16). Las tres veces
    // que este fallback ha mordido han sido la misma: un banco de bajo SIN entrada propia
    // heredando el preset estrella del género (guitarra en reggae, violín en classical).
    // Listar bancos uno a uno arregla el caso y deja el siguiente vivo, así que aquí se corta
    // por lo que el banco ES: si su nombre lo declara bajo, suena un `sub` y no se discute.
    // Va al FINAL a propósito — cualquier mapeo explícito de arriba sigue mandando.
    if (/(^|[^a-z])(bass|contrabass|double-bass|upright)/.test(normalizedBank)) return "sub";
    if (genreKey === "reggae" || genreKey === "ska") return "guitar-spanish-synth";
    if (genreKey === "rock" || genreKey === "punk" || genreKey === "metal" || genreKey === "pop") return "guitar-electric-synth";
    return "guitar";
  }

  window.getSamplerBankFallbackPreset = getSamplerBankFallbackPreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getSamplerBankFallbackPreset cargado');
})();
