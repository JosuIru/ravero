/**
 * Conteo de referencias y control de voces del instrumento en pantalla (lote 110).
 *
 * Migrado desde app.js. Conviven con las voces reales ya en src/
 * (start-instrument-voice.js / stop-voice.js / start-arp-timer.js). El ESTADO
 * compartido (Maps `activeInstrumentVoices`, `instrumentActiveNoteRefs`,
 * `instrumentRootNotes`, `instrumentHeldRoots`; `let instrumentArpTimerId`) se queda
 * en app.js y se accede vía el entorno léxico global compartido —el mismo patrón que
 * ya usan los otros módulos de voz (p.ej. start-arp-timer.js REASIGNA
 * instrumentArpTimerId). Las funciones corren en tiempo de interacción, así que el
 * orden de carga no afecta a la resolución de ese estado.
 */
(function() {
  'use strict';

  // Conteo de referencias por nota: varias fuentes (teclado, acordes, arp) pueden
  // pedir la misma nota; solo se crea/destruye la voz real en el primer/último ref.
  function startInstrumentRef(midi, nivelDelMando) {
    const current = instrumentActiveNoteRefs.get(midi) || 0;
    if (current === 0) startInstrumentVoice(midi, undefined, nivelDelMando);
    instrumentActiveNoteRefs.set(midi, current + 1);
  }

  function stopInstrumentRef(midi) {
    const current = instrumentActiveNoteRefs.get(midi) || 0;
    if (current <= 1) {
      instrumentActiveNoteRefs.delete(midi);
      stopInstrumentVoice(midi);
      return;
    }
    instrumentActiveNoteRefs.set(midi, current - 1);
  }

  function stopAllInstrumentVoices() {
    instrumentActiveNoteRefs.clear();
    Array.from(activeInstrumentVoices.keys()).forEach((midi) => stopInstrumentVoice(midi));
  }

  // Nota transitoria del arpegiador: arranca la voz y la apaga tras `duration` seg.
  function playArpTransient(midi, duration) {
    startInstrumentVoice(midi);
    const offDelay = Math.max(0.05, duration);
    window.setTimeout(() => stopInstrumentVoice(midi), Math.floor(offDelay * 1000));
  }

  function stopArpTimer() {
    if (instrumentArpTimerId) TimerRegistry.clear(instrumentArpTimerId);
    instrumentArpTimerId = null;
  }

  function clearInstrumentHoldState() {
    stopAllInstrumentVoices();
    instrumentHeldRoots.clear();
    instrumentRootNotes.clear();
    stopArpTimer();
  }

  window.startInstrumentRef = startInstrumentRef;
  window.stopInstrumentRef = stopInstrumentRef;
  window.stopAllInstrumentVoices = stopAllInstrumentVoices;
  window.playArpTransient = playArpTransient;
  window.stopArpTimer = stopArpTimer;
  window.clearInstrumentHoldState = clearInstrumentHoldState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[Migrado] instrument-voice-refs cargado');
})();
