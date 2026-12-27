/**
 * AUTO-MIGRATED: renderPianoKeyboard (Fase 3)
 */
(function() {
  'use strict';

  function renderPianoKeyboard() {
    const piano = document.getElementById("piano");
    // Sin teclado en el DOM no hay nada que pintar. En el camino de la radio el markup del
    // estudio no se construye (ver "estudio bajo demanda" en build-web-bundle.js) y esto
    // lanzaba sobre null, abortando a quien llama (attachMasterControls).
    if (!piano) return;
    piano.innerHTML = "";
    const octave = state.instrumentOctave;
  
    PIANO_LAYOUT.forEach((keyData) => {
      const midi = 12 * (octave + 1) + keyData.semitone;
      const noteOctave = octave + Math.floor(keyData.semitone / 12);
      const button = document.createElement("button");
      button.className = `piano-key ${keyData.type}`;
      button.type = "button";
      button.dataset.noteId = noteIdFromMidi(midi);
      button.dataset.midi = String(midi);
      button.textContent = `${keyData.note}${noteOctave} ${getPianoLabelForSemitone(keyData.semitone)}`;
  
      const handlePress = () => {
        warmupAudioFromUserGesture();
        if (state.instrumentKeyLatch) {
          if (instrumentHeldRoots.has(midi)) stopInstrumentNote(midi);
          else startInstrumentNote(midi);
          return;
        }
        startInstrumentNote(midi);
      };
      const handleRelease = () => {
        if (state.instrumentKeyLatch) return;
        stopInstrumentNote(midi);
      };
      const downMouse = (event) => {
        event.preventDefault();
        handlePress();
      };
      const upMouse = (event) => {
        event.preventDefault();
        handleRelease();
      };
      const downTouch = () => {
        handlePress();
      };
      const upTouch = () => {
        handleRelease();
      };
  
      button.addEventListener("mousedown", downMouse);
      button.addEventListener("mouseup", upMouse);
      button.addEventListener("mouseleave", () => stopInstrumentNote(midi));
      button.addEventListener("touchstart", downTouch, { passive: true });
      button.addEventListener("touchend", upTouch, { passive: true });
      piano.appendChild(button);
    });
  }

  window.renderPianoKeyboard = renderPianoKeyboard;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] renderPianoKeyboard cargado');
})();
