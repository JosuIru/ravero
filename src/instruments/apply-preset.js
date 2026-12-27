/**
 * AUTO-MIGRATED: applyInstrumentPreset (Fase 3)
 */
(function() {
  'use strict';

  function applyInstrumentPreset(presetName) {
    if (!presetName) return false;
    const normalizedPreset = String(presetName).toLowerCase().replace(/[\s_-]+/g, "");
  
    // Mapeo de nombres alternativos a presets válidos
    const presetAliases = {
      "neonlead": "lead",
      "neon": "lead",
      "glasspluck": "pluck",
      "glass": "pluck",
      "airpad": "pad",
      "air": "pad",
      "submono": "sub",
      "mono": "sub",
      "bass": "sub",
      "saw": "supersaw",
      "fmbell": "fm",
      "fm": "fm",
      "dark": "darkpad",
      "darkpadsynth": "darkpad",
      "acid303": "acid",
      "acid-303": "acid",
      "tb303": "acid",
      "infernal": "infernalbass",
      "infernalbassynth": "infernalbass",
      "darkorgan": "organ",
      "ghostflute": "flute",
      "ghost": "flute",
      "doomguitar": "guitar",
      "doom": "guitar",
      // 'piano' NO se aliasa aquí (lote 1 del resolver, 2026-07-08): esta tabla
      // lo mandaba a 'piano-grand' (SYNTH) mientras el camino del trigger lo
      // resuelve vía REAL_INSTRUMENT_PRESET_ALIASES a 'piano-acoustic' (SAMPLE
      // REAL) — el mismo nombre sonaba distinto según por dónde entrara. Sin
      // alias local, cae a resolveRealInstrumentPresetKey (línea de abajo), que
      // usa la MISMA tabla canónica que el trigger → converge al sample real.
      // Pedir el synth explícitamente sigue siendo posible: 'piano-grand'.
      "pianogrand": "piano-grand",
      "grandpiano": "piano-grand",
      "keys": "piano-grand",
      "keyboard": "piano-grand",
      "strings": "violin",
      "violinstrings": "violin",
      "cellostrings": "cello",
      "micsampler": "mic-sample",
      "mic": "mic-sample",
      "sampler": "mic-sample",
      "sample": "mic-sample",
    };
  
    let targetPreset = presetAliases[normalizedPreset] || normalizedPreset;
  
    const realPresetKey = resolveRealInstrumentPresetKey(targetPreset);
    if (realPresetKey && Object.prototype.hasOwnProperty.call(REAL_INSTRUMENT_PLAY_PRESETS, realPresetKey)) {
      state.instrumentPreset = "mic-sample";
      const select = document.getElementById("instrumentSelect");
      if (select) select.value = "mic-sample";
      applyInstrumentRealPreset(realPresetKey, {
        loadBank: true,
        autoSwitchPreset: true,
        updateStatus: true,
      }).catch((error) => {
        console.warn(`[Instrument] Error aplicando preset real ${realPresetKey}:`, error);
      });
      syncHeldInstrumentRoots();
      console.log(`[Instrument] Preset real aplicado: ${realPresetKey}`);
      return true;
    }
  
    // Preset no válido → el fallback lo decide el RESOLVER CENTRAL (lote 3):
    // override y heurística de familia incluidos, mismo orden que el trigger —
    // 'rhodes' escrito en el select ya no cae al 'lead' genérico.
    if (!VALID_INSTRUMENT_PRESETS.includes(targetPreset)) {
      const resolved = typeof window.resolveInstrumentId === "function"
        ? window.resolveInstrumentId(targetPreset, {})
        : null;
      const fallbackPreset = (resolved && resolved.kind === "synth-preset" && VALID_INSTRUMENT_PRESETS.includes(resolved.synthPreset))
        ? resolved.synthPreset
        : "lead";
      console.warn(`[Instrument] Preset no válido: ${presetName} (normalizado: ${targetPreset}) -> fallback ${fallbackPreset}`);
      targetPreset = fallbackPreset;
    }
  
    state.instrumentPreset = targetPreset;
    const select = document.getElementById("instrumentSelect");
    if (select) {
      select.value = targetPreset;
    }
    syncHeldInstrumentRoots();
  
    if (targetPreset === "mic-sample" && !instrumentSampleBuffer) {
      updateInstrumentMicStatus("Sampler de micro activo: graba o importa una toma para empezar.");
    }
  
    console.log(`[Instrument] Preset aplicado: ${targetPreset}`);
    return true;
  }

  window.applyInstrumentPreset = applyInstrumentPreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyInstrumentPreset cargado');
})();
