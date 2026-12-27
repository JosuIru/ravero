/**
 * AUTO-MIGRATED: registerMIDILearnableControls (Fase 3)
 */
(function() {
  'use strict';

  function registerMIDILearnableControls() {
    if (!midiLearnSystem) return;
  
    // Tempo/BPM
    const tempoSlider = document.querySelector("#tempo");
    if (tempoSlider) {
      midiLearnSystem.registerControl(tempoSlider, "project.bpm", {
        min: 80,
        max: 150,
        step: 1,
        label: "BPM",
        setter: (value) => {
          tempoSlider.value = value;
          tempoSlider.dispatchEvent(new Event("input"));
          // applyBpm, no setBpm (2026-08-25): `setBpm` nunca existió — la línea era un
          // no-op. Aquí el trabajo lo hacía el dispatchEvent, así que no se notaba; con
          // applyBpm el mando MIDI sigue funcionando aunque el slider no esté en el DOM.
          if (typeof window.applyBpm === "function") window.applyBpm(value);
        }
      });
    }
  
    // Master Volume (header y panel)
    const masterVolSlider = document.querySelector("#headerMasterVol, #masterVol, #masterVolume, [data-param='masterVol']");
    if (masterVolSlider) {
      midiLearnSystem.registerControl(masterVolSlider, "mix.master.volume", {
        min: 0,
        max: 1.5,
        step: 0.01,
        label: "Master Vol",
        setter: (value) => {
          masterVolSlider.value = value;
          // Ley POST por el helper único — antes escribía masterOutputGain, que es el
          // nodo de MUTE de panel (otro escritor en conflicto) y además otra ley que el slider.
          if (typeof window.applyMasterUserVolume === "function") {
            window.applyMasterUserVolume(value);
          } else {
            state.masterVol = value;
            if (masterOutputGain && audioCtx) {
              masterOutputGain.gain.setTargetAtTime(value, audioCtx.currentTime, 0.02);
            }
          }
          // Actualizar display si existe
          const valueDisplay = document.getElementById('headerMasterVolValue');
          if (valueDisplay) {
            valueDisplay.textContent = `${Math.round(value * 100)}%`;
          }
        }
      });
    }
  
    // Knobs del mixer (tracks individuales)
    document.querySelectorAll(".channel-strip, .track-channel").forEach((strip) => {
      const trackName = strip.dataset?.track || strip.dataset?.trackId;
      if (!trackName) return;
  
      // Volume
      const volKnob = strip.querySelector("[data-param='volume'], .track-volume, input[type='range'][name='volume']");
      if (volKnob) {
        midiLearnSystem.registerControl(volKnob, `mix.channels.${trackName}.volume`, {
          min: 0,
          max: 1,
          step: 0.01,
          label: `${trackName} Vol`,
          setter: (value) => {
            volKnob.value = value;
            volKnob.dispatchEvent(new Event("input"));
          }
        });
      }
  
      // Pan
      const panKnob = strip.querySelector("[data-param='pan'], .track-pan, input[type='range'][name='pan']");
      if (panKnob) {
        midiLearnSystem.registerControl(panKnob, `mix.channels.${trackName}.pan`, {
          min: -1,
          max: 1,
          step: 0.01,
          label: `${trackName} Pan`,
          setter: (value) => {
            panKnob.value = value;
            panKnob.dispatchEvent(new Event("input"));
          }
        });
      }
    });
  
    // Efectos
    const effectControls = [
      { selector: "#reverbDecay, [data-param='reverbDecay']", key: "mix.sends.reverb.decay", label: "Reverb Decay", min: 0.1, max: 10 },
      { selector: "#reverbWet, [data-param='reverbWet']", key: "mix.sends.reverb.wet", label: "Reverb Wet", min: 0, max: 1 },
      { selector: "#delayTime, [data-param='delayTime']", key: "mix.sends.delay.time", label: "Delay Time", min: 0.05, max: 1 },
      { selector: "#delayFeedback, [data-param='delayFeedback']", key: "mix.sends.delay.feedback", label: "Delay FB", min: 0, max: 0.95 },
      { selector: "#filterFreq, [data-param='filterFreq']", key: "effects.filter.frequency", label: "Filter Freq", min: 20, max: 20000, curve: "logarithmic" },
      { selector: "#filterQ, [data-param='filterQ']", key: "effects.filter.Q", label: "Filter Q", min: 0.5, max: 20 },
    ];
  
    effectControls.forEach(({ selector, key, label, min, max, curve }) => {
      const control = document.querySelector(selector);
      if (control) {
        midiLearnSystem.registerControl(control, key, {
          min, max, step: 0.01, label, curve: curve || "linear",
          setter: (value) => {
            control.value = value;
            control.dispatchEvent(new Event("input"));
          }
        });
      }
    });
  
    console.log(`[MIDILearn] ${midiLearnSystem.registeredControls.size} controles registrados`);
  }

  window.registerMIDILearnableControls = registerMIDILearnableControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] registerMIDILearnableControls cargado');
})();
