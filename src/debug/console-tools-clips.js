/**
 * Herramientas de DEBUG/consola de clips melódicos (Fase 3 — desmontaje de app.js).
 *
 * Se ejecutan a mano desde consola DESPUÉS de la init; sus únicas dependencias son
 * globals de runtime (state, arrangementState) ya presentes en window al invocarlas.
 */
(function() {
  'use strict';

  // ====== DIAGNÓSTICO DE CLIPS MELÓDICOS ======
  window.diagnoseMelodicClips = function() {
    const melodicTracks = ["guitar_lead", "guitar_rhythm", "lead", "pad", "synth_pad", "melody", "keys", "instrument"];
    console.log("=== DIAGNÓSTICO DE CLIPS MELÓDICOS ===");
    console.log("Género actual:", state.autoComposerGenre);
    console.log("Arrangement habilitado:", arrangementState?.enabled);
    console.log("Total clips:", arrangementState?.clips?.length || 0);

    melodicTracks.forEach(trackId => {
      const trackClips = (arrangementState?.clips || []).filter(c => String(c?.trackId || "") === trackId);
      const withMidi = trackClips.filter(c => c?.midiClipId);
      const channel = state.channels?.[trackId];
      console.log(`\n[${trackId}]`);
      console.log(`  Clips: ${trackClips.length}, Con MIDI: ${withMidi.length}`);
      console.log(`  Muted: ${state.muted?.has?.(trackId) || channel?.muted || false}`);
      console.log(`  Instrumento: ${channel?.instrument || "ninguno"}`);
      console.log(`  Volume: ${channel?.volume ?? "N/A"}`);
      if (trackClips.length > 0) {
        console.log(`  Primer clip:`, trackClips[0]);
      }
    });

    // Ver patrón actual de guitarra
    const guitarPattern = state.patterns?.guitar_lead || state.patterns?.guitar_rhythm;
    if (guitarPattern) {
      const density = guitarPattern.filter(v => v > 0).length;
      console.log(`\nPatrón guitarra: ${density} steps activos de ${guitarPattern.length}`);
    }
    return "Diagnóstico completado";
  };
})();
