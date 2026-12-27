/**
 * AUTO-MIGRATED: generateInstrumentSamplerBankBuffer (Fase 3)
 */
(function() {
  'use strict';

  function generateInstrumentSamplerBankBuffer(bankKey, variantOffset = 0) {
    const spec = INSTRUMENT_SAMPLER_BANKS[bankKey];
    if (!spec || !audioCtx) return null;
    const sampleRate = Math.max(22050, Math.min(44100, audioCtx.sampleRate || 44100));
    const duration = Math.max(0.8, Math.min(4.5, Number(spec.duration) || 2));
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = audioCtx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    const partials = Array.isArray(spec.partials) && spec.partials.length ? spec.partials : [1, 0.45, 0.24];
    const baseFreq = midiToFrequency(spec.rootMidi || 60);
    const attack = Math.max(0.001, Number(spec.attack) || 0.01);
    const decay = Math.max(0.02, Number(spec.decay) || 0.2);
    const sustain = Math.max(0, Math.min(1, Number(spec.sustain) || 0.3));
    const release = Math.max(0.06, Number(spec.release) || 0.3);
    const vibratoRate = Math.max(0, Number(spec.vibratoRate) || 0) * (1 + variantOffset * 0.05);
    const vibratoDepth = Math.max(0, Number(spec.vibratoDepth) || 0) * (1 + variantOffset * 0.08);
    const brightness = Math.max(0.02, Math.min(0.9, Number(spec.brightness) || 0.2));
    const drive = Math.max(0.7, Math.min(2.4, Number(spec.drive) || 1.2));
    const inharmonic = Math.max(0, Math.min(0.08, Number(spec.inharmonic) || 0));
    const noiseAmount = Math.max(0, Math.min(0.25, Number(spec.noise) || 0));
    const relStart = Math.max(0, duration - release);
    const noiseSeed = { value: getSamplerBankSeed(`${bankKey}:${variantOffset.toFixed(4)}`) };
    let onePole = 0;
    let peak = 0;
  
    for (let i = 0; i < length; i += 1) {
      const t = i / sampleRate;
      let env = 0;
      if (t < attack) env = t / attack;
      else if (t < attack + decay) env = 1 - (1 - sustain) * ((t - attack) / decay);
      else if (t < relStart) env = sustain;
      else env = sustain * Math.max(0, 1 - (t - relStart) / release);
  
      const vib = vibratoRate > 0 ? 1 + Math.sin(Math.PI * 2 * vibratoRate * t) * vibratoDepth : 1;
      let sample = 0;
      for (let p = 0; p < partials.length; p += 1) {
        const harmonic = p + 1;
        const detune = 1 + inharmonic * harmonic * harmonic * (0.075 + variantOffset * 0.01);
        const frequency = baseFreq * harmonic * detune * vib;
        const phase = Math.PI * 2 * frequency * t;
        sample += Math.sin(phase) * partials[p];
      }
      if (noiseAmount > 0) {
        const pickEnv = Math.exp(-t * 15);
        sample += nextDeterministicNoise(noiseSeed) * noiseAmount * pickEnv;
      }
      sample *= env;
      onePole += (sample - onePole) * brightness;
      const shaped = Math.tanh(onePole * drive) * 0.9;
      data[i] = shaped;
      const abs = Math.abs(shaped);
      if (abs > peak) peak = abs;
    }
  
    const norm = peak > 0.98 ? 0.98 / peak : 1;
    if (norm < 0.999) {
      for (let i = 0; i < length; i += 1) data[i] *= norm;
    }
    return buffer;
  }

  window.generateInstrumentSamplerBankBuffer = generateInstrumentSamplerBankBuffer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] generateInstrumentSamplerBankBuffer cargado');
})();
