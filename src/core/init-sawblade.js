/**
 * AUTO-MIGRATED: initSawBlade (Fase 3)
 */
(function() {
  'use strict';

  function initSawBlade() {
    if (!audioCtx) createAudioGraph();
    resumeAudioContextIfNeeded();
    if (sawBladeState.noiseSource) return;
  
    sawBladeState.noiseSource = audioCtx.createBufferSource();
    sawBladeState.frictionFilter = audioCtx.createBiquadFilter();
    sawBladeState.noiseColorFilter = audioCtx.createBiquadFilter();
    sawBladeState.exciterGain = audioCtx.createGain();
    sawBladeState.outputGain = audioCtx.createGain();
    sawBladeState.vibratoOsc = audioCtx.createOscillator();
    sawBladeState.vibratoGain = audioCtx.createGain();
    sawBladeState.toneOsc = audioCtx.createOscillator();
    sawBladeState.toneGain = audioCtx.createGain();
    sawBladeState.resonators = [audioCtx.createBiquadFilter(), audioCtx.createBiquadFilter(), audioCtx.createBiquadFilter()];
    sawBladeState.resonatorGains = [audioCtx.createGain(), audioCtx.createGain(), audioCtx.createGain()];
  
    sawBladeState.noiseSource.buffer = getSawBladeNoiseBuffer(audioCtx);
    sawBladeState.noiseSource.loop = true;
    sawBladeState.frictionFilter.type = "bandpass";
    sawBladeState.noiseColorFilter.type = "lowpass";
    sawBladeState.noiseColorFilter.frequency.value = 2200;
    sawBladeState.noiseColorFilter.Q.value = 0.5;
    sawBladeState.exciterGain.gain.value = 0.0001;
    sawBladeState.outputGain.gain.value = 0;
    sawBladeState.vibratoOsc.type = "sine";
    sawBladeState.vibratoOsc.frequency.value = sawBladeState.vibratoRate;
    sawBladeState.vibratoGain.gain.value = sawBladeState.vibratoDepthCents;
    sawBladeState.toneOsc.type = "triangle";
    sawBladeState.toneOsc.frequency.value = sawBladeState.currentFreq;
    sawBladeState.toneGain.gain.value = 0.16;
  
    sawBladeState.resonators.forEach((resonator, idx) => {
      resonator.type = "bandpass";
      resonator.frequency.value = 220 * (idx + 1);
      resonator.Q.value = 16;
    });
    sawBladeState.resonatorGains.forEach((gain, idx) => {
      gain.gain.value = idx === 0 ? 0.95 : idx === 1 ? 0.58 : 0.4;
    });
  
    sawBladeState.noiseSource.connect(sawBladeState.frictionFilter);
    sawBladeState.frictionFilter.connect(sawBladeState.noiseColorFilter);
    sawBladeState.noiseColorFilter.connect(sawBladeState.exciterGain);
    sawBladeState.resonators.forEach((resonator, idx) => {
      sawBladeState.exciterGain.connect(resonator);
      resonator.connect(sawBladeState.resonatorGains[idx]);
      sawBladeState.resonatorGains[idx].connect(sawBladeState.outputGain);
      sawBladeState.vibratoGain.connect(resonator.detune);
    });
    sawBladeState.vibratoOsc.connect(sawBladeState.vibratoGain);
    sawBladeState.toneOsc.connect(sawBladeState.toneGain);
    sawBladeState.toneGain.connect(sawBladeState.outputGain);
    sawBladeState.vibratoGain.connect(sawBladeState.toneOsc.detune);
    if (sawBladePdcDelay) {
      sawBladeState.outputGain.connect(sawBladePdcDelay);
      sawBladePdcDelay.connect(musicBus || masterBus || audioCtx.destination);
    } else {
      sawBladeState.outputGain.connect(musicBus || masterBus || audioCtx.destination);
    }
  
    sawBladeState.noiseSource.start();
    sawBladeState.vibratoOsc.start();
    sawBladeState.toneOsc.start();
    updateSawBladeNodesFromState(sawBladeState.currentFreq, true);
  }

  window.initSawBlade = initSawBlade;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initSawBlade cargado');
})();
