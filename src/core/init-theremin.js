/**
 * AUTO-MIGRATED: initTheremin (Fase 3)
 */
(function() {
  'use strict';

  function initTheremin() {
    if (!audioCtx) createAudioGraph();
    resumeAudioContextIfNeeded();
    if (thereminState.oscillator) return;
  
    thereminState.oscillator = audioCtx.createOscillator();
    thereminState.gainNode = audioCtx.createGain();
    thereminState.filterNode = audioCtx.createBiquadFilter();
    thereminState.vibratoOsc = audioCtx.createOscillator();
    thereminState.vibratoGain = audioCtx.createGain();
  
    thereminState.oscillator.type = thereminState.oscillatorType;
    thereminState.oscillator.frequency.value = 220;
    thereminState.filterNode.type = "lowpass";
    thereminState.filterNode.frequency.value = 2200;
    thereminState.filterNode.Q.value = 2;
    thereminState.vibratoOsc.type = "sine";
    thereminState.vibratoOsc.frequency.value = thereminState.vibratoRate;
    thereminState.vibratoGain.gain.value = thereminState.vibratoDepthCents;
  
    thereminState.gainNode.gain.value = 0;
  
    thereminState.vibratoOsc.connect(thereminState.vibratoGain);
    thereminState.vibratoGain.connect(thereminState.oscillator.detune);
    thereminState.oscillator.connect(thereminState.filterNode);
    thereminState.filterNode.connect(thereminState.gainNode);
    if (thereminPdcDelay) {
      thereminState.gainNode.connect(thereminPdcDelay);
      thereminPdcDelay.connect(masterBus || audioCtx.destination);
    } else {
      thereminState.gainNode.connect(masterBus || audioCtx.destination);
    }
  
    thereminState.oscillator.start();
    thereminState.vibratoOsc.start();
  }

  window.initTheremin = initTheremin;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initTheremin cargado');
})();
