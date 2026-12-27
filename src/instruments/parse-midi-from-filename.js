/**
 * AUTO-MIGRATED: parseMidiFromSampleFilename (Fase 3)
 */
(function() {
  'use strict';

  function parseMidiFromSampleFilename(name) {
    const text = String(name || "");
    const notes = extractMidiNotesFromFilename(name);
    if (notes.length) return notes[0];
  
    // FIX BUG 8: Mejorar regex para no capturar números técnicos (hz, kHz, bit, etc.)
    // Primero eliminar patrones técnicos comunes que contienen números
    const cleanedText = text
      .replace(/\d{4,5}\s*(?:hz|khz|kHz|Hz)/gi, "")  // 44100hz, 48000Hz
      .replace(/\d+\s*(?:bit|bps)/gi, "")             // 16bit, 24bit
      .replace(/\d+\s*(?:kbps|mbps)/gi, "")           // 320kbps
      .replace(/v\d+/gi, "")                          // v1, v2 (versiones)
      .replace(/\d{2,4}x\d{2,4}/gi, "");              // resoluciones
  
    // Buscar números que podrían ser MIDI (0-127, preferiblemente 21-108 rango piano)
    const midiMatch = cleanedText.match(/(?:^|[^0-9])(1[01][0-9]|12[0-7]|[1-9]?[0-9])(?:[^0-9]|$)/);
    if (midiMatch) {
      const midi = Number(midiMatch[1]);
      // Validar que está en rango de piano extendido (más probable que sea MIDI)
      if (midi >= 21 && midi <= 108) {
        return midi;
      }
      // Para otros rangos, ser más conservador
      return Math.max(0, Math.min(127, midi));
    }
    return null;
  }

  window.parseMidiFromSampleFilename = parseMidiFromSampleFilename;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] parseMidiFromSampleFilename cargado');
})();
