/**
 * AUTO-MIGRATED: handleMidiMessage (Fase 3)
 */
(function() {
  'use strict';

  function handleMidiMessage(event) {
    const [status, data1, data2] = event.data || [];
    const command = status & 0xf0;
    if (command >= 0x80 && command < 0xf0) window.MargenDeSalida?.anotarDirecto();   // el reloj MIDI no es tocar
    if (command === 0xb0) {
      if (externalLiveControl.midiLearnArmed) {
        applyMidiLearnCc(data1);
        externalLiveControl.midiLearnArmed = false;
        refreshMidiLearnControls();
        return;
      }
      const n = clamp(data2 / 127, 0, 1);
      const target = externalLiveControl.midiCcMap[data1];
      if (!target || target === "none") return;
      if (target === "viz.glow") applyLiveControlValue(target, lerp(0, 40, n));
      else if (target === "viz.trails") applyLiveControlValue(target, lerp(0, 0.92, n));
      else if (target === "viz.particles") applyLiveControlValue(target, lerp(0, 160, n));
      else if (target === "master.drive") applyLiveControlValue(target, lerp(0, 30, n));
      else if (target === "markov.temperature") applyLiveControlValue(target, lerp(0, 2, n));
      else if (target === "markov.density") applyLiveControlValue(target, lerp(0.1, 0.9, n));
      else applyLiveControlValue(target, n);
      return;
    }
    // Las notas de control (escenas y pánico) solo por el canal 16: en cualquier canal, el mismo teclado con el que se
    // toca cargaba escenas con Do/Re/Mi4 y el Fa4 lo cortaba TODO (panicAllAudio).
    const CANAL_DE_CONTROL = 15;   // 0-15: el 16 de los aparatos
    if (command === 0x90 && data2 > 0 && (status & 0x0f) === CANAL_DE_CONTROL) {
      if (data1 === 60) loadScene("A");
      if (data1 === 62) loadScene("B");
      if (data1 === 64) loadScene("C");
      if (data1 === 65) panicAllAudio();
    }
  }

  window.handleMidiMessage = handleMidiMessage;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] handleMidiMessage cargado');
})();
