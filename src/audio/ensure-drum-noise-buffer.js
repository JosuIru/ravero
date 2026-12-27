/**
 * AUTO-MIGRATED: ensureDrumNoiseBuffer (Fase 3)
 */
(function() {
  'use strict';

  function ensureDrumNoiseBuffer(ctx, type) {
    // Recrear si cambió el sample rate
    if (drumNoiseBufferCache.sampleRate !== ctx.sampleRate) {
      drumNoiseBufferCache.snare = null;
      drumNoiseBufferCache.hihat = null;
      drumNoiseBufferCache.clap = null;
      drumNoiseBufferCache.sampleRate = ctx.sampleRate;
    }
  
    if (drumNoiseBufferCache[type]) return drumNoiseBufferCache[type];
  
    let length;
    if (type === "snare") length = Math.floor(ctx.sampleRate * 0.18);
    else if (type === "hihat") length = Math.floor(ctx.sampleRate * 0.08);
    else if (type === "clap") length = Math.floor(ctx.sampleRate * 0.11);
    else return null;
  
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < output.length; i++) output[i] = AzarDeAudio.tirar() * 2 - 1;
  
    drumNoiseBufferCache[type] = buffer;
    return buffer;
  }

  window.ensureDrumNoiseBuffer = ensureDrumNoiseBuffer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureDrumNoiseBuffer cargado');
})();
