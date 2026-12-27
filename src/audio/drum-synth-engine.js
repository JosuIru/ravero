/**
 * drum-synth-engine.js - Motor de síntesis de percusión
 * Módulo que encapsula la síntesis de drums, bass y FX
 *
 * Dependencias: Obtiene de window cuando es necesario
 * - window.state, window.audioCtx, window.masterBus
 * - window.clamp, window.ensureDrumNoiseBuffer
 * - window.midiToFrequency (o InstrumentEngine.midiToFrequency)
 */
(function() {
  "use strict";

  // ========================================
  // VOICE POOL MANAGEMENT
  // ========================================

  // MAX_DRUM_VOICES_MOBILE subido de 12 → 20. Clap reserva 4 voces por hit y con
  // 5+ hits/bar + kick/snare/hihat/bass el pool de 12 se agotaba rapido en movil,
  // causando silencio progresivo hasta que las voces se liberaran (lo cual
  // tambien era lento por GC). Con voice-leak fix + safety timeout + 20 voces,
  // hay margen suficiente sin saturar CPU en moviles modernos.
  const MAX_DRUM_VOICES_MOBILE = 20;
  const MAX_DRUM_VOICES_DESKTOP = 32;

  // OJO: este contador es una SOMBRA local del IIFE. Los triggers reales
  // (trigger-kick/snare/hat/clap y real-drum-samples) capan contra el
  // `let activeDrumVoiceCount` GLOBAL de app.js, no contra este. Resetear o
  // consultar el de aquí NO afecta al pool que de verdad rechaza golpes.
  let activeDrumVoiceCount = 0;
  let runtimeMaxDrumVoices = MAX_DRUM_VOICES_DESKTOP;

  // Detectar dispositivo móvil
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
  if (isMobile) {
    runtimeMaxDrumVoices = MAX_DRUM_VOICES_MOBILE;
  }

  function getVoiceCount() {
    return activeDrumVoiceCount;
  }

  function getMaxVoices() {
    return runtimeMaxDrumVoices;
  }

  function setMaxVoices(max) {
    runtimeMaxDrumVoices = Math.max(4, Math.min(64, max));
  }

  // Durante un render OFFLINE (modo Radio / export) el pool no puede gobernar: el trozo
  // entero se programa de golpe y ninguna voz ha soltado su sitio todavía, así que el
  // contador se dispara y las notas siguientes se rechazan sin llegar a sonar. Offline no
  // hay hilo de audio que proteger y el contexto se descarta entero al terminar.
  function enRenderOffline() {
    const ctxActual = (typeof window !== 'undefined') ? window.audioCtx : null;
    return !!ctxActual && typeof OfflineAudioContext !== 'undefined' && ctxActual instanceof OfflineAudioContext;
  }

  function canAllocateVoices(count = 1) {
    if (enRenderOffline()) return true;
    return (activeDrumVoiceCount + count) <= runtimeMaxDrumVoices;
  }

  function allocateVoice() {
    if (enRenderOffline()) return true;
    if (activeDrumVoiceCount >= runtimeMaxDrumVoices) return false;
    activeDrumVoiceCount++;
    return true;
  }

  function releaseVoice() {
    activeDrumVoiceCount = Math.max(0, activeDrumVoiceCount - 1);
  }

  function releaseVoices(count) {
    activeDrumVoiceCount = Math.max(0, activeDrumVoiceCount - count);
  }

  // ========================================
  // SEGADOR DE LIBERACIONES (safety-releases)
  // ========================================
  // Cada nota de percusión/bajo necesita una red de seguridad por si onended no
  // llega (ctx vivo suspendido a mitad de nota). Con un setTimeout POR NOTA eso
  // son ~15-25 timers armados y cancelados por segundo en géneros densos — churn
  // de hilo principal (heap de timers + closures al GC) del tipo que alimenta los
  // microparones en móvil. Aquí: UNA lista compartida barrida por un único
  // interval de 150 ms que se auto-apaga al vaciarse. onended sigue siendo la vía
  // primaria (cancela su entrada); las liberaciones son idempotentes, así que un
  // barrido con hasta 150 ms de retraso extra es inofensivo (el margen ya era
  // 120-600 ms y solo importa cuando onended NO va a llegar).
  const liberacionesPendientes = new Map();
  let proximoIdLiberacion = 1;
  let timerSegador = 0;
  const SEGADOR_INTERVALO_MS = 150;

  function barrerLiberacionesVencidas() {
    const ahora = performance.now();
    liberacionesPendientes.forEach((entrada, id) => {
      if (entrada.vence <= ahora) {
        liberacionesPendientes.delete(id);
        try { entrada.liberar(); } catch (_e) { window.RedDeFallos?.avisar(_e, 'liberar'); }
      }
    });
    if (liberacionesPendientes.size === 0 && timerSegador) {
      clearInterval(timerSegador);
      timerSegador = 0;
    }
  }

  function programarLiberacionVoz(liberar, retrasoMs) {
    const id = proximoIdLiberacion;
    proximoIdLiberacion += 1;
    liberacionesPendientes.set(id, {
      liberar,
      vence: performance.now() + Math.max(0, Number(retrasoMs) || 0),
    });
    if (!timerSegador) timerSegador = setInterval(barrerLiberacionesVencidas, SEGADOR_INTERVALO_MS);
    return id;
  }

  function cancelarLiberacionVoz(id) {
    if (!id) return;
    liberacionesPendientes.delete(id);
    if (liberacionesPendientes.size === 0 && timerSegador) {
      clearInterval(timerSegador);
      timerSegador = 0;
    }
  }

  // ========================================
  // SATURATION CURVES (CACHED)
  // ========================================

  let cachedKickSaturationCurve = null;
  const cachedBassSaturationCurves = new Map();

  /**
   * Curva de saturación suave para kick
   * Añade armónicos pares para más calidez
   */
  function makeKickSaturationCurve() {
    if (cachedKickSaturationCurve) return cachedKickSaturationCurve;
    const samples = 256;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      curve[i] = Math.tanh(x * 1.2) * 0.95;
    }
    cachedKickSaturationCurve = curve;
    return curve;
  }

  /**
   * Curva de saturación para bass
   * Saturación asimétrica para más armónicos pares (más cálido)
   * @param {number} drive - Cantidad de drive (0.6-1.6)
   */
  function makeBassSaturationCurve(drive = 1.1) {
    const clampFn = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    // Suelo 0.2 (no 0.6): el bajo acústico limpio pide 0.35 y el clamp lo elevaba a 0.6
    // (~70% más drive) → "bajo sucio/saturado" pese a pedir casi sin saturación.
    const safeDrive = clampFn(Number(drive) || 1.1, 0.2, 1.6);
    const cacheKey = Math.round(safeDrive * 10) / 10;

    if (cachedBassSaturationCurves.has(cacheKey)) {
      return cachedBassSaturationCurves.get(cacheKey);
    }

    const samples = 256;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      curve[i] = Math.tanh(x * safeDrive + x * x * 0.15) * 0.92;
    }

    // Límite de caché
    if (cachedBassSaturationCurves.size > 20) {
      cachedBassSaturationCurves.clear();
    }
    cachedBassSaturationCurves.set(cacheKey, curve);
    return curve;
  }

  /**
   * Curva de distorsión genérica
   * @param {number} amount - Cantidad de distorsión (0-1)
   */
  function makeDistortionCurve(amount = 0.5) {
    const samples = 256;
    const curve = new Float32Array(samples);
    const k = amount * 50;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  // ========================================
  // RISER STATE
  // ========================================

  let activeRiser = null;
  let lastRiserTriggerBar = -1;

  function hasActiveRiser() {
    return activeRiser !== null;
  }

  function clearActiveRiser() {
    activeRiser = null;
  }

  function setActiveRiser(riser, barNumber) {
    activeRiser = riser;
    lastRiserTriggerBar = barNumber;
  }

  function getLastRiserBar() {
    return lastRiserTriggerBar;
  }

  // ========================================
  // ENVELOPE HELPERS
  // ========================================

  /**
   * Aplica una envolvente ADSR básica a un GainNode
   */
  function applyADSR(gainNode, time, options = {}) {
    const {
      attack = 0.002,
      decay = 0.1,
      sustain = 0.5,
      release = 0.2,
      peak = 1.0
    } = options;

    gainNode.gain.setValueAtTime(0, time);
    gainNode.gain.linearRampToValueAtTime(peak, time + attack);
    gainNode.gain.setTargetAtTime(peak * sustain, time + attack, decay * 0.3);
    gainNode.gain.setTargetAtTime(0.001, time + attack + decay, release * 0.5);
  }

  /**
   * Aplica un pitch envelope (sweep) a un oscilador
   */
  function applyPitchSweep(oscNode, time, startFreq, endFreq, duration) {
    oscNode.frequency.setValueAtTime(startFreq, time);
    oscNode.frequency.setTargetAtTime(endFreq, time, duration * 0.4);
  }

  // ========================================
  // SYNTHESIS HELPERS
  // ========================================

  /**
   * Crea un nodo de ruido blanco
   */
  function createNoiseSource(ctx, duration = 1) {
    const bufferSize = Math.ceil(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = AzarDeAudio.tirar() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    return source;
  }

  /**
   * Crea un chain de filtros para hi-hat metálico
   */
  function createMetallicFilterChain(ctx) {
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 8000;
    bandpass.Q.value = 0.7;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 5000;
    hp.Q.value = 0.5;

    const presence = ctx.createBiquadFilter();
    presence.type = "peaking";
    presence.frequency.value = 10000;
    presence.gain.value = 1.8;
    presence.Q.value = 0.5;

    bandpass.connect(hp);
    hp.connect(presence);

    return { input: bandpass, output: presence, nodes: [bandpass, hp, presence] };
  }

  /**
   * Cleanup helper - desconecta todos los nodos de forma segura
   */
  function disconnectNodes(...nodes) {
    nodes.forEach(node => {
      try { node?.disconnect(); } catch {}
    });
  }

  // ========================================
  // FREQUENCY HELPERS
  // ========================================

  function getMidiFrequency(midi) {
    // Priorizar InstrumentEngine si está disponible
    if (window.InstrumentEngine?.midiToFrequency) {
      return window.InstrumentEngine.midiToFrequency(midi);
    }
    // Fallback
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // ========================================
  // INIT & STATS
  // ========================================

  let isInitialized = false;

  function init() {
    if (isInitialized) return;
    isInitialized = true;

    // Pre-cachear curvas comunes
    makeKickSaturationCurve();
    makeBassSaturationCurve(1.1);
    makeBassSaturationCurve(0.8);

    console.log("[DrumSynthEngine] Inicializado", {
      maxVoices: runtimeMaxDrumVoices,
      isMobile
    });
  }

  function getStats() {
    return {
      activeVoices: activeDrumVoiceCount,
      maxVoices: runtimeMaxDrumVoices,
      cachedCurves: 1 + cachedBassSaturationCurves.size,
      hasActiveRiser: activeRiser !== null,
      isInitialized
    };
  }

  // ========================================
  // EXPORT
  // ========================================

  window.DrumSynthEngine = {
    // Init
    init,
    getStats,

    // Voice management
    getVoiceCount,
    getMaxVoices,
    setMaxVoices,
    canAllocateVoices,
    allocateVoice,
    releaseVoice,
    releaseVoices,

    // Saturation curves
    makeKickSaturationCurve,
    makeBassSaturationCurve,
    makeDistortionCurve,

    // Riser state
    hasActiveRiser,
    clearActiveRiser,
    setActiveRiser,
    getLastRiserBar,

    // Envelope helpers
    applyADSR,
    applyPitchSweep,

    // Synthesis helpers
    createNoiseSource,
    createMetallicFilterChain,
    disconnectNodes,

    // Frequency
    getMidiFrequency,

    // Constants
    MAX_DRUM_VOICES_MOBILE,
    MAX_DRUM_VOICES_DESKTOP
  };

  // Alias corto
  window.DSE = window.DrumSynthEngine;

  // Segador de liberaciones: lo consumen los triggers (bare global). Debug:
  // window.__segadorLiberacionesDebug() → { pendientes, timerActivo }.
  window.programarLiberacionVoz = programarLiberacionVoz;
  window.cancelarLiberacionVoz = cancelarLiberacionVoz;
  window.__segadorLiberacionesDebug = () => ({
    pendientes: liberacionesPendientes.size,
    timerActivo: !!timerSegador,
  });

  console.log("[DrumSynthEngine] Módulo cargado");
})();
