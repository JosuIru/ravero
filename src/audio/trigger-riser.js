/**
 * AUTO-MIGRATED: triggerRiser (Fase 3)
 */
(function() {
  'use strict';

  function triggerRiser(ctx, destination, startTime, duration = 2, options = {}) {
    if (!ctx || !destination) return;
    const {
      intensity = 0.6,      // 0-1, controla volumen y sweep
      type = 'up',          // 'up' (build) o 'down' (downlifter)
      filterRange = [200, 12000],  // Rango de frecuencia del sweep
    } = options;
  
    // Crear buffer de ruido blanco
    const bufferSize = Math.ceil(ctx.sampleRate * (duration + 0.5));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (AzarDeAudio.tirar() * 2 - 1);
    }
  
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
  
    // Filtro con sweep
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2 + intensity * 3;
  
    const [startFreq, endFreq] = type === 'up'
      ? [filterRange[0], filterRange[1]]
      : [filterRange[1], filterRange[0]];
  
    filter.frequency.setValueAtTime(startFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);
  
    // Envolvente de volumen
    const gain = ctx.createGain();
    const peakLevel = 0.15 * intensity;
  
    if (type === 'up') {
      // Riser: crece hacia el final
      gain.gain.setValueAtTime(0.01, startTime);
      gain.gain.exponentialRampToValueAtTime(peakLevel, startTime + duration * 0.85);
      gain.gain.setTargetAtTime(0.001, startTime + duration * 0.9, 0.05);
    } else {
      // Downlifter: decrece desde el inicio
      gain.gain.setValueAtTime(peakLevel, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    }
  
    // Routing
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
  
    noise.start(startTime);
    noise.stop(startTime + duration + 0.1);
  
    // Cleanup
    noise.onended = () => {
      try { noise.disconnect(); } catch {}
      try { filter.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
    };
  
    return { noise, filter, gain };
  }

  window.triggerRiser = triggerRiser;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerRiser cargado');
})();
