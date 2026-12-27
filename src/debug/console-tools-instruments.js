/**
 * Herramientas de consola de INSTRUMENTOS (desmontaje de app.js): notas de
 * prueba, audición de gaita, latencia, modo solo y toggle real/synth.
 *
 * Se invocan a mano tras la init; referencias (audioCtx, state, buses,
 * instrumentSampleBuffer, loadInstrumentSamplerBank…) resuelven en tiempo de
 * llamada. En tiempo de carga solo lee window.testInstrumentsSolo/Normal,
 * definidos en src/core/debug-utils.js, que carga antes en index.html.
 *
 * OJO (heredado): instrumentSoloMode.isActive() lee la copia local, no el
 * estado real de testInstrumentsSolo (vive en el closure de debug-utils.js).
 */
(function() {
  'use strict';

// ===== DIAGNÓSTICO: Modo Solo Instrumentos =====
let instrumentSoloModeActive = false;
let instrumentSoloModePreviousState = null;



window.triggerTestNotes = function(octaveOffset = 0) {
  if (!audioCtx || audioCtx.state !== "running") {
    devLog("TestNotes"," AudioContext no está corriendo. Haz click en play primero.");
    return;
  }

  console.log("=== DISPARANDO NOTAS DE PRUEBA ===");
  console.log("Preset:", state.instrumentPreset);
  console.log("Banco:", state.instrumentSamplerBank);
  console.log("Buffer:", instrumentSampleBuffer ? `${(instrumentSampleBuffer.duration || 0).toFixed(2)}s` : "NO CARGADO");
  console.log("Volumen:", state.instrumentVol);
  console.log("");

  // Escala de prueba: Do mayor (C4, D4, E4, F4, G4, A4, B4, C5)
  const baseMidi = 60 + (octaveOffset * 12); // C4 = MIDI 60
  const scale = [0, 2, 4, 5, 7, 9, 11, 12]; // Intervalos de escala mayor
  const now = audioCtx.currentTime;
  const noteDuration = 0.5;
  const noteGap = 0.6;

  scale.forEach((interval, idx) => {
    const midi = baseMidi + interval;
    const time = now + (idx * noteGap);
    const noteName = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][midi % 12];
    const octave = Math.floor(midi / 12) - 1;

    console.log(`  → Nota ${idx + 1}: ${noteName}${octave} (MIDI ${midi}) @ ${(time - now).toFixed(2)}s`);
    triggerInstrumentOneShotAt(midi, time, noteDuration, 0.9, { stable: true });
  });

  console.log("");
  console.log("Si no escuchas las notas:");
  console.log("  1. Verifica que hay un banco de samples cargado");
  console.log("  2. Prueba cambiar el preset del instrumento");
  console.log("  3. Verifica que el volumen master no está en 0");
  console.log("  4. Ejecuta window.diagnoseLatency() para verificar latencia");
};

// Audición de la GAITA en aislado: carga el banco y toca una escala en su registro
// nativo (G4-G5) para confirmar que el banco suena, sin depender del AutoDJ ni de qué
// nota toque el lead. Uso: window.auditionBagpipe()
window.auditionBagpipe = function() {
  if (!audioCtx || audioCtx.state !== "running") {
    console.log("[Gaita] Pulsa play primero (AudioContext parado).");
    return;
  }
  if (typeof loadInstrumentSamplerBank !== "function") { console.log("[Gaita] loader no disponible"); return; }
  console.log("[Gaita] Cargando banco bagpipe...");
  loadInstrumentSamplerBank("bagpipe", true).then(() => {
    state.instrumentSamplerBank = "bagpipe";
    const now = audioCtx.currentTime;
    // Escala del chanter en su zona nativa: G4..G5 (MIDI 67-79).
    const notas = [67, 69, 71, 72, 74, 76, 78, 79, 78, 76, 74, 72, 71, 69, 67];
    notas.forEach((midi, i) => {
      triggerInstrumentOneShotAt(midi, now + i * 0.45, 0.4, 1.0, { stable: true });
    });
    console.log("[Gaita] Sonando escala G4-G5 (15 notas). Si NO se oye: banco no cargó o gain a 0.");
  }).catch((e) => console.log("[Gaita] Error cargando banco:", e && e.message));
};

window.diagnoseLatency = function() {
  console.log("=== DIAGNÓSTICO DE LATENCIA ===");

  if (!audioCtx) {
    console.log("❌ AudioContext no existe");
    return;
  }

  console.log("AudioContext state:", audioCtx.state);
  console.log("AudioContext sampleRate:", audioCtx.sampleRate, "Hz");
  console.log("AudioContext baseLatency:", (audioCtx.baseLatency * 1000).toFixed(2), "ms");
  console.log("AudioContext outputLatency:", (audioCtx.outputLatency * 1000).toFixed(2), "ms");
  console.log("AudioContext currentTime:", audioCtx.currentTime.toFixed(3), "s");

  // Latencia total estimada
  const totalLatency = ((audioCtx.baseLatency || 0) + (audioCtx.outputLatency || 0)) * 1000;
  console.log("Latencia total estimada:", totalLatency.toFixed(2), "ms");

  // Verificar scheduler
  const stepDur = typeof stepDuration === "function" ? stepDuration() : 0;
  console.log("Duración de step actual:", (stepDur * 1000).toFixed(2), "ms");
  console.log("BPM:", state.bpm);

  // Estado del instrumento
  console.log("");
  console.log("--- Estado del Instrumento ---");
  console.log("Preset:", state.instrumentPreset);
  console.log("Banco:", state.instrumentSamplerBank);
  console.log("Buffer:", instrumentSampleBuffer ? "CARGADO" : "NO CARGADO");
  console.log("Volumen:", state.instrumentVol);
  console.log("Voces activas:", activeInstrumentVoiceCount);
  console.log("Límite de voces:", runtimeMaxInstrumentVoices);

  // Verificar conexiones de audio
  console.log("");
  console.log("--- Conexiones de Audio ---");
  console.log("instrumentBus:", instrumentBus ? "OK" : "FALTA");
  console.log("masterOutputGain:", masterOutputGain ? "OK" : "FALTA");

  if (totalLatency > 50) {
    console.log("");
    console.log("⚠️ LATENCIA ALTA DETECTADA");
    console.log("Esto puede causar que los instrumentos suenen desincronizados.");
    console.log("Sugerencias:");
    console.log("  1. Cierra otras pestañas del navegador");
    console.log("  2. Reduce el número de voces activas");
    console.log("  3. Prueba con otro navegador");
  }
};

// Exponer funciones de diagnóstico
window.instrumentSoloMode = {
  enable: window.testInstrumentsSolo,
  disable: window.testInstrumentsNormal,
  testNotes: window.triggerTestNotes,
  diagnose: window.diagnoseLatency,
  isActive: () => instrumentSoloModeActive,
};

devLog("Debug"," Modo Solo Instrumentos disponible:");
console.log("  → window.testInstrumentsSolo() - Aislar instrumentos");
console.log("  → window.testInstrumentsNormal() - Restaurar");
console.log("  → window.triggerTestNotes() - Disparar notas de prueba");
console.log("  → window.diagnoseLatency() - Diagnosticar latencia");

// ===============================================
// TOGGLE INSTRUMENTOS REALES / SINTETIZADOS
// ===============================================
let instrumentSynthModeForced = false;
let instrumentRealModeForced = false;

// Forzar uso de sintetizadores (fallback synth)
window.useSynthInstruments = function() {
  instrumentSynthModeForced = true;
  instrumentRealModeForced = false;

  // Limpiar buffer de samples para forzar synth
  if (typeof instrumentSampleBuffer !== "undefined") {
    instrumentSampleBuffer = null;
  }

  // Cambiar a un preset de synth
  const synthPresets = ["lead", "supersaw", "pad", "sub", "organ", "bell", "infernalbass", "darkpad"];
  const instrumentSelect = document.getElementById("instrumentSelect");
  if (instrumentSelect) {
    const currentPreset = instrumentSelect.value;
    if (!synthPresets.includes(currentPreset)) {
      instrumentSelect.value = "lead";
      instrumentSelect.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  console.log("=== MODO SINTETIZADORES ACTIVADO ===");
  console.log("• Los instrumentos usarán síntesis FM/wavetable");
  console.log("• Presets disponibles: lead, supersaw, pad, sub, organ, bell, etc.");
  console.log("• Usa window.useRealInstruments() para volver a samples reales");
};

// Forzar uso de instrumentos reales (samples)
window.useRealInstruments = function() {
  instrumentSynthModeForced = false;
  instrumentRealModeForced = true;

  // Cargar el banco de samples del género actual
  const genreBanks = {
    rock: "guitar-electric",
    punk: "guitar-electric",
    metal: "guitar-electric",
    hardcore: "guitar-electric",
    reggae: "guitar-spanish",
    ska: "guitar-spanish",
    pop: "guitar-spanish",
    reggaeton: "bass-electric",
    afrobeats: "guitar-spanish",
    synthwave: "violin",
    drill: "bass-electric",
  };

  const genre = state.autoComposerGenre || "rock";
  const targetBank = genreBanks[genre] || "guitar-electric";

  const bankSelect = document.getElementById("instrumentSamplerBank");
  if (bankSelect) {
    bankSelect.value = targetBank;
    bankSelect.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // Intentar cargar el banco
  if (typeof loadInstrumentSamplerBank === "function") {
    loadInstrumentSamplerBank(targetBank, true).then(() => {
      console.log(`✓ Banco "${targetBank}" cargado para género ${genre}`);
    }).catch(() => {
      console.log(`⚠ Error cargando banco "${targetBank}". Usando synth fallback.`);
    });
  }

  console.log("=== MODO INSTRUMENTOS REALES ACTIVADO ===");
  console.log(`• Banco: ${targetBank} (para género: ${genre})`);
  console.log("• Se cargarán samples reales de guitarra/bajo/etc.");
  console.log("• Usa window.useSynthInstruments() para usar sintetizadores");
};

// Toggle entre modos
window.toggleInstrumentMode = function() {
  if (instrumentSynthModeForced) {
    window.useRealInstruments();
  } else {
    window.useSynthInstruments();
  }
};

// Estado actual
window.getInstrumentMode = function() {
  if (instrumentSynthModeForced) return "synth";
  if (instrumentRealModeForced) return "real";
  return "auto";
};

// Exponer para consola
window.instrumentMode = {
  synth: window.useSynthInstruments,
  real: window.useRealInstruments,
  toggle: window.toggleInstrumentMode,
  status: window.getInstrumentMode,
};

devLog("Debug"," Control de Instrumentos disponible:");
console.log("  → window.useSynthInstruments() - Usar sintetizadores");
console.log("  → window.useRealInstruments() - Usar samples reales");
console.log("  → window.toggleInstrumentMode() - Alternar entre modos");
console.log("  → window.getInstrumentMode() - Ver modo actual");

// ====== DIAGNÓSTICO DE SONIDO ======
window.diagnoseSound = function() {
  console.log("=== DIAGNÓSTICO DE SONIDO ===");
  console.log("Transport:", transportWorkletReady ? "WORKLET" : "FALLBACK setInterval");
  console.log("Playing:", state.playing);
  console.log("Auto DJ:", state.autoComposerEnabled);
  console.log("Arrangement:", arrangementState?.enabled);
  console.log("BPM:", state.bpm);
  console.log("");
  console.log("=== PATRONES ACTIVOS (state.patterns) ===");
  Object.keys(state.patterns || {}).forEach(track => {
    const pattern = state.patterns[track];
    const activeSteps = pattern ? pattern.filter(v => v).length : 0;
    if (activeSteps > 0) {
      console.log(`  ${track}: ${activeSteps} steps activos`);
    }
  });
  console.log("");
  console.log("=== CLIPS EN ARRANGEMENT ===");
  if (Array.isArray(arrangementState?.clips) && arrangementState.clips.length > 0) {
    const clipsByTrack = arrangementState.clips.reduce((acc, clip) => {
      const trackId = String(clip?.trackId || "unknown");
      if (!acc[trackId]) acc[trackId] = [];
      acc[trackId].push(clip);
      return acc;
    }, {});
    Object.entries(clipsByTrack).forEach(([trackId, clips]) => {
      console.log(`  ${trackId}: ${clips.length} clips`);
      clips.forEach((clip, i) => {
        const audit = inspectArrangementClipAudibility(clip);
        console.log(`    [${i}] bar ${clip.startBar}-${clip.startBar + (clip.durationBars || 1)}, midiClipId: ${clip.midiClipId || 'ninguno'}, audible=${audit.audible}, reasons=${audit.reasons.join("|") || "ok"}`);
      });
    });
  }
  const silentClips = typeof debugSilentArrangementClips === "function" ? debugSilentArrangementClips() : [];
  console.log("");
  console.log(`=== CLIPS MUDOS DETECTADOS: ${silentClips.length} ===`);
  console.log("");
  console.log("=== CANALES (mute/solo/volume) ===");
  Object.keys(state.channels || {}).forEach(ch => {
    const channel = state.channels[ch];
    console.log(`  ${ch}: vol=${channel?.volume?.toFixed(2)}, mute=${channel?.muted}, solo=${channel?.solo}, inst=${channel?.instrument || 'default'}`);
  });
  return "Diagnóstico completado - revisa la consola";
};
})();
