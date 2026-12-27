/**
 * RESOLVER CENTRAL DE INSTRUMENTOS (norte arquitectónico, paso 1 — lote 0).
 * ============================================================================
 * Un id de instrumento puede venir de 6 espacios de nombres distintos (bancos
 * reales, bancos synth, presets synth, aliases, virtuales, packs) y hasta hoy
 * lo interpretaban 5 normalizadores parciales con 4 fallbacks silenciosos
 * diferentes — el bug 'piano' (sample real por el trigger, synth por la UI) es
 * el síntoma canónico. Ver docs/historico/planes-cumplidos/RESOLVER-INSTRUMENTOS.md (diseño y lotes).
 *
 * Este resolver NO duplica datos: consulta las tablas existentes en window y
 * unifica el ORDEN de resolución. Devuelve un descriptor, no un string:
 *
 *   resolveInstrumentId(raw, { trackId, genre }) → {
 *     id,          // id canónico (bank key real si hay banco; si no, preset synth)
 *     kind,        // 'real-bank' | 'synth-preset' | 'unknown'
 *     bankKey,     // clave de INSTRUMENT_REAL_SAMPLER_BANKS o null
 *     playPreset,  // clave de REAL_INSTRUMENT_PLAY_PRESETS o null (la que pide
 *                  //   applyInstrumentRealPreset — el camino de la UI)
 *     synthPreset, // preset synth de fallback (banco sin cargar) — siempre
 *     source,      // 'bank' | 'alias' | 'preset' | 'override' | 'heuristica' | 'default'
 *   }
 *
 * Consumidores (lote 3): la cascada synth de trigger-one-shot, el wrapper
 * resolveRealInstrumentPresetKey (UI select) y el fallback de applyInstrumentPreset.
 */
(function () {
  "use strict";

  const idsDesconocidosAvisados = new Set();

  // Cascada heurística por keywords. Desde el lote 3 esta es la ÚNICA copia:
  // la que vivía inline en trigger-one-shot.js (rama else final) delega aquí.
  function presetHeuristico(idCrudo, trackId) {
    const pista = String(trackId || "").toLowerCase();
    if (/(bass|sub|808)/.test(idCrudo) || pista.includes("bass")) return "sub";
    if (/(theremin)/.test(idCrudo) || pista.includes("theremin")) return "pad";
    if (/(sawblade|sierra|supersaw)/.test(idCrudo) || pista.includes("sawblade") || pista.includes("sierra")) return "supersaw";
    if (/(guitar|nylon|acoustic|electric|gtr)/.test(idCrudo)) return "guitar";
    if (/(string|violin|cello|viola|pad)/.test(idCrudo)) return /(cello)/.test(idCrudo) ? "cello" : "violin";
    if (/(brass|trumpet|trombone|sax|winds|flute)/.test(idCrudo)) return "lead";
    if (/(piano|keys|rhodes|wurlitzer)/.test(idCrudo)) return "piano-grand";
    return "lead";
  }

  // Preset synth de fallback para un BANCO real (cuando el banco no está
  // cargado): delega en la maquinaria existente si está, si no heurística.
  function synthFallbackDeBanco(bankKey, idCrudo, trackId) {
    if (typeof window.getSamplerBankFallbackPreset === "function") {
      const fallback = window.getSamplerBankFallbackPreset(bankKey);
      if (fallback) return fallback;
    }
    return presetHeuristico(idCrudo, trackId);
  }

  function resolveInstrumentId(raw, context = {}) {
    const idCrudo = String(raw || "").trim().toLowerCase();
    const trackId = context.trackId || "";
    const bancos = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
    const playPresets = window.REAL_INSTRUMENT_PLAY_PRESETS || {};
    const presetsValidos = (typeof VALID_INSTRUMENT_PRESETS !== "undefined" && Array.isArray(VALID_INSTRUMENT_PRESETS))
      ? VALID_INSTRUMENT_PRESETS
      : (window.VALID_INSTRUMENT_PRESETS || []);

    if (!idCrudo) {
      const preset = presetHeuristico("", trackId);
      return { id: preset, kind: "synth-preset", bankKey: null, playPreset: null, synthPreset: preset, source: "default" };
    }

    // 1. Bank key real exacta.
    if (Object.prototype.hasOwnProperty.call(bancos, idCrudo)) {
      return {
        id: idCrudo, kind: "real-bank", bankKey: idCrudo,
        playPreset: Object.prototype.hasOwnProperty.call(playPresets, idCrudo) ? idCrudo : null,
        synthPreset: synthFallbackDeBanco(idCrudo, idCrudo, trackId), source: "bank",
      };
    }

    // 2. Alias canónico (la MISMA tabla que usa el camino real del trigger:
    //    REAL_INSTRUMENT_PRESET_ALIASES vía el resolver estricto).
    if (typeof window.resolveRealInstrumentPresetKeyStrict === "function") {
      const clavePreset = window.resolveRealInstrumentPresetKeyStrict(idCrudo);
      if (clavePreset) {
        const bankKey = (playPresets[clavePreset] && playPresets[clavePreset].bankKey) || clavePreset;
        if (Object.prototype.hasOwnProperty.call(bancos, bankKey)) {
          return {
            id: bankKey, kind: "real-bank", bankKey,
            playPreset: Object.prototype.hasOwnProperty.call(playPresets, clavePreset) ? clavePreset : null,
            synthPreset: synthFallbackDeBanco(bankKey, idCrudo, trackId), source: "alias",
          };
        }
      }
    }

    // 3. Normalizador de bancos (short→bank: accordion→accordion-real…).
    if (typeof window.normalizeRealSamplerBankKey === "function") {
      const bankNormalizada = window.normalizeRealSamplerBankKey(idCrudo);
      if (bankNormalizada && bankNormalizada !== idCrudo
          && Object.prototype.hasOwnProperty.call(bancos, bankNormalizada)) {
        return {
          id: bankNormalizada, kind: "real-bank", bankKey: bankNormalizada,
          playPreset: Object.prototype.hasOwnProperty.call(playPresets, bankNormalizada) ? bankNormalizada : null,
          synthPreset: synthFallbackDeBanco(bankNormalizada, idCrudo, trackId), source: "alias",
        };
      }
    }

    // 4. Preset synth válido tal cual (industrial-stab, acid, supersaw…).
    if (presetsValidos.includes(idCrudo)) {
      return { id: idCrudo, kind: "synth-preset", bankKey: null, playPreset: null, synthPreset: idCrudo, source: "preset" };
    }

    // 5. Override id→preset synth (misc-configs).
    const overrides = window.TRACK_INSTRUMENT_PRESET_OVERRIDES || {};
    const presetOverride = overrides[idCrudo] || "";
    if (presetOverride && presetsValidos.includes(presetOverride)) {
      return { id: presetOverride, kind: "synth-preset", bankKey: null, playPreset: null, synthPreset: presetOverride, source: "override" };
    }

    // 6. Heurística por keywords (espejo del trigger). Si la heurística decide
    //    algo DISTINTO de 'lead' es que reconoció una familia → synth-preset;
    //    'lead' pelado sin match previo = id realmente desconocido.
    const presetHeuristica = presetHeuristico(idCrudo, trackId);
    if (presetHeuristica !== "lead") {
      return { id: presetHeuristica, kind: "synth-preset", bankKey: null, playPreset: null, synthPreset: presetHeuristica, source: "heuristica" };
    }

    // 7. Desconocido de verdad: fallback 'lead' con AVISO (una vez por id) —
    //    la observabilidad que ningún fallback silencioso daba.
    if (!idsDesconocidosAvisados.has(idCrudo)) {
      idsDesconocidosAvisados.add(idCrudo);
      console.warn(`[resolveInstrumentId] id de instrumento desconocido: "${idCrudo}" → fallback 'lead' (pista=${trackId || "?"})`);
    }
    return { id: "lead", kind: "unknown", bankKey: null, playPreset: null, synthPreset: "lead", source: "default" };
  }

  window.resolveInstrumentId = resolveInstrumentId;
})();
