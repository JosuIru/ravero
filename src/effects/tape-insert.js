/**
 * INSERCIÓN DE CINTA (TapeEmulation) PARA LOFI/CHILLOUT
 * ============================================================================
 * La clase TapeEmulation (saturación de cinta + wow/flutter + head bump + roll-off
 * + hiss) existía en saturation.js pero NUNCA se instanció. Este módulo la inserta
 * EN SERIE en la cadena del bus de instrumentos (instrumentSaturator → cinta →
 * instrumentWavefolder) UNA sola vez, y por género solo mueve el MIX interno de la
 * clase (0 = bypass dry, 1 = cinta), sin re-cablear nada en caliente.
 *
 * OJO mix intermedio: el wet lleva un delay de ~2 ms (wow/flutter) → mezclar dry+wet
 * produce filtro de peine. Por eso solo se usan 0 (bypass) o 1 (cinta completa).
 *
 * Patrón espejo de kick-rumble (setRumbleForGenre): se llama por compás desde
 * run-bar. (El opt-out por knob se retiró el 2026-10-19: 129 días sin tocar.)
 */
(function() {
  'use strict';

  let tape = null;
  let spliced = false;
  let lastMix = null;
  let tapeCtx = null; // contexto en el que se empalmó la cadena (detecta cambios)

  // Géneros con cinta: el carácter lofi ES la cinta (wow/flutter + roll-off + hiss).
  const TAPE_GENRES = new Set(['lofi', 'chillout']);

  function ensureTapeSplice() {
    if (typeof audioCtx === 'undefined' || !audioCtx) return false;
    // CTX-CHECK (el patrón espejo de kick-rumble, que este módulo dice seguir y no seguía).
    // Sin él, `spliced` se quedaba en true para siempre: el pre-render de radio crea un
    // OfflineAudioContext POR TROZO y reconstruye el grafo, así que la segunda llamada
    // devolvía true de inmediato con `tape` apuntando a nodos de un contexto muerto — y la
    // cinta, que en lofi/chillout ES el carácter del género, desaparecía sin avisar. El
    // barrido de 2026-07-16 que curó "las 3 capas restantes" solo tocó src/audio/.
    if (spliced && tapeCtx === audioCtx) return true;
    if (spliced && tapeCtx !== audioCtx) {
      // Contexto nuevo: los nodos viejos ya no valen. Se descartan y se vuelve a empalmar.
      tape = null;
      spliced = false;
      lastMix = null;
    }
    if (typeof instrumentSaturator === 'undefined' || !instrumentSaturator) return false;
    if (typeof instrumentWavefolder === 'undefined' || !instrumentWavefolder) return false;
    if (typeof window.TapeEmulation !== 'function') return false;
    try {
      tape = new window.TapeEmulation(audioCtx, {
        drive: 1.35,
        wowFlutter: 0.0016,   // sutil: ondulación de pitch perceptible sin marearse
        wowFlutterRate: 0.4,
        headBump: 0.35,       // calidez de graves
        hiss: 0.006,          // soplido leve (carácter, no molestia)
        mix: 0,               // arranca en BYPASS
      });
      // Empalme en serie: instrumentSaturator tiene UNA única salida (wavefolder).
      instrumentSaturator.disconnect();
      instrumentSaturator.connect(tape.input);
      tape.output.connect(instrumentWavefolder);
      spliced = true;
      tapeCtx = audioCtx;
      lastMix = 0;
      return true;
    } catch (err) {
      // Revertir el empalme si algo falló a medias (no dejar el bus mudo).
      try { instrumentSaturator.disconnect(); } catch (_e) { /* tolerar */ }
      try { instrumentSaturator.connect(instrumentWavefolder); } catch (_e) { window.RedDeFallos?.anotar(_e, 'tape-insert.js · ensureTapeSplice'); /* tolerar */ }
      tape = null;
      spliced = false;
      tapeCtx = null;
      return false;
    }
  }

  // Llamar por compás (idempotente y barata): activa/desactiva la cinta por género.
  function setTapeForGenre() {
    const genre = String(window.state?.autoComposerGenre || '').toLowerCase();
    const quiereCinta = TAPE_GENRES.has(genre);
    // No montar el empalme hasta que un género de cinta lo pida (coste cero fuera de lofi).
    if (!quiereCinta && !spliced) return;
    if (!ensureTapeSplice()) return;
    const mixObjetivo = quiereCinta ? 1 : 0;
    if (mixObjetivo !== lastMix) {
      tape.setMix(mixObjetivo);
      lastMix = mixObjetivo;
    }
  }

  window.setTapeForGenre = setTapeForGenre;
  // Diagnóstico runtime (los internos viven en el closure y no se ven desde fuera).
  window.__tapeInsertDiag = () => ({ spliced, lastMix, mixReal: tape ? tape.mix : null, wetGain: tape ? tape.wetGain.gain.value : null });
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[TapeInsert] cargado');
})();
