/**
 * AUTO-MIGRATED: stopInstrumentVoice (Fase 3)
 */
(function() {
  'use strict';

  function stopInstrumentVoice(midi) {
    if (!activeInstrumentVoices.has(midi)) return;
    const voice = activeInstrumentVoices.get(midi);
    const now = audioCtx.currentTime;
  
    if (voice.kind === "sample") {
      triggerInstrumentSampleReleaseTail(voice);
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
      voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + voice.release);
      voice.source.stop(now + voice.release + 0.03);
      voice.lfoOsc.stop(now + voice.release + 0.03);
      // Desconectar nodos después de terminar
      voice.source.onended = () => {
        try { voice.source.disconnect(); } catch {}
        try { voice.lfoOsc.disconnect(); } catch {}
        try { voice.lfoDepth?.disconnect(); } catch {}
        try { voice.filter?.disconnect(); } catch {}
        try { voice.pan?.disconnect(); } catch {}
        try { voice.gain.disconnect(); } catch {}
      };
      activeInstrumentVoices.delete(midi);
      if (activeInstrumentVoices.size === 0) instrumentLastFrequency = null;
      return;
    }
  
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
    voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + voice.release);
    voice.osc1.stop(now + voice.release + 0.03);
    voice.osc2.stop(now + voice.release + 0.03);
    if (voice.subOsc) voice.subOsc.stop(now + voice.release + 0.03);
    voice.lfoOsc.stop(now + voice.release + 0.03);
    // Desconectar nodos después de terminar
    voice.lfoOsc.onended = () => {
      try { voice.osc1.disconnect(); } catch {}
      try { voice.osc2.disconnect(); } catch {}
      try { voice.subOsc?.disconnect(); } catch {}
      try { voice.lfoOsc.disconnect(); } catch {}
      try { voice.lfoDepth?.disconnect(); } catch {}
      try { voice.gain.disconnect(); } catch {}
      for (const nodo of [voice.subGain, voice.pan1, voice.pan2, voice.filter]) {
        try { nodo?.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, 'soltar la voz del teclado'); }
      }
    };
  
    activeInstrumentVoices.delete(midi);
    if (activeInstrumentVoices.size === 0) instrumentLastFrequency = null;
  }

  window.stopInstrumentVoice = stopInstrumentVoice;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stopInstrumentVoice cargado');
})();
