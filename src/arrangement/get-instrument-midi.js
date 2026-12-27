/**
 * AUTO-MIGRATED: getArrangementInstrumentMidi (Fase 3)
 */
(function() {
  'use strict';

  function getArrangementInstrumentMidi(trackId, instrumentId, step = 0) {
    const trackLower = String(trackId || "").toLowerCase();
    const instLower = String(instrumentId || "").toLowerCase();
    const currentBar = Math.max(0, Math.floor((Number(state.playbackStepCounter) || 0) / STEPS));
  
    // Obtener el género para seleccionar patrones específicos
    const genre = String(state.autoComposerGenre || "mixed").toLowerCase();
  
    // ========== INTEGRACIÓN BAND COMPOSER ==========
    // Para géneros de banda (rock, punk, reggae, ska, metal), usar progresiones de la estructura de canción
    let chord = getArrangementDiatonicChord(currentBar);
    let bandSection = null;
    let bandChordOffset = 0;
  
    if (typeof isBandGenre === "function" && isBandGenre(genre)) {
      // Obtener información de sección con el RELOJ DE POSICIÓN (V3): usar currentBar
      // (mismo espacio que clip.startBar y que el chord diatónico de la línea 17) en
      // vez de elapsedBars (ciclos del composer, divergía de lo pintado).
      const elapsedBars = currentBar;
  
      if (typeof getBandCurrentSection === "function") {
        bandSection = getBandCurrentSection(genre, elapsedBars);
  
        // Usar el LECTOR PURO getBandChordOffsetForBar — NO getBandChordProgression,
        // que muta bandState y re-randomiza, pisando a mitad de ventana la progresión
        // que el escritor unificado (refresh-managed-clip-midi) espera reutilizar.
        const bandComposer = window.BandComposer || window._autoDjBandComposer;
        if (bandSection && bandComposer && typeof bandComposer.getBandChordOffsetForBar === "function") {
          const offsetForBar = bandComposer.getBandChordOffsetForBar(genre, elapsedBars);
          if (Number.isFinite(offsetForBar) && offsetForBar !== 0) {
            bandChordOffset = offsetForBar;
            // Aplicar offset de acorde a la raíz
            chord = [
              chord[0] + bandChordOffset,
              chord[1] + bandChordOffset,
              chord[2] + bandChordOffset,
            ];
          }
        }
      }
    }
    // ========== FIN INTEGRACIÓN BAND COMPOSER ==========
  
    const root = chord[0];
    const third = chord[1];
    const fifth = chord[2];
  
    // Notas adicionales de la escala (relativas a la raíz del acorde)
    const second = root + 2;   // 2nd
    const fourth = root + 5;   // 4th
    const sixth = root + 9;    // 6th
    const seventh = root + 11; // 7th (major) o root + 10 (minor)
  
    // Usar la barra y el step para crear variación
    const barVariation = currentBar % 4;
    const phrasePosition = Math.floor(currentBar / 4) % 4;
  
    if (/(bass|sub|808)/.test(instLower) || trackLower.includes("bass")) {
      // Bass: patrones más variados según el género
      // Bass: patrones expandidos con 10 variaciones por género
      const bassPatterns = {
        house: [
          [root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24],
          [root - 24, fifth - 24, root - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, third - 24],
          [root - 24, -999, fifth - 24, -999, root - 24, -999, third - 24, -999, fifth - 24, -999, root - 24, -999, fifth - 24, root - 24, third - 24, root - 24],
          [root - 24, third - 24, fifth - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24],
          [root - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24],
          [fifth - 24, root - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, root - 24],
          [root - 24, -999, root - 24, fifth - 24, -999, root - 24, third - 24, -999, root - 24, fifth - 24, -999, third - 24, root - 24, -999, fifth - 24, root - 24],
          [root - 24, fifth - 24, third - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24],
          [third - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24],
          [root - 24, root - 24, fifth - 24, third - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24],
        ],
        techno: [
          [root - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24],
          [root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24],
          [root - 24, -999, root - 24, -999, fifth - 24, -999, root - 24, -999, root - 24, -999, fifth - 24, -999, root - 24, -999, fifth - 24, root - 24],
          [fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24],
          [root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24],
          [root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24],
          [root - 24, -999, fifth - 24, root - 24, -999, root - 24, fifth - 24, -999, root - 24, -999, root - 24, fifth - 24, -999, root - 24, root - 24, fifth - 24],
          [fifth - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24],
          [root - 24, root - 24, third - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24],
          [root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24],
        ],
        trance: [
          [root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24],
          [root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24],
          [root - 24, -999, fifth - 24, root - 24, -999, root - 24, fifth - 24, -999, root - 24, fifth - 24, -999, root - 24, fifth - 24, -999, root - 24, fifth - 24],
          [fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24],
          [root - 24, root - 24, fifth - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24],
          [root - 24, third - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24],
          [root - 24, root - 24, root - 24, root - 24, fifth - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24],
          [fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24],
          [root - 24, -999, root - 24, fifth - 24, root - 24, -999, fifth - 24, root - 24, -999, root - 24, fifth - 24, root - 24, -999, fifth - 24, root - 24, root - 24],
          [root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24],
        ],
        reggae: [
          [root - 24, -999, fifth - 24, -999, root - 24, -999, third - 24, fifth - 24, root - 24, -999, fifth - 24, -999, third - 24, -999, root - 24, fifth - 24],
          [root - 24, -999, -999, fifth - 24, root - 24, third - 24, -999, fifth - 24, root - 24, -999, fifth - 24, -999, root - 24, -999, third - 24, -999],
          [fifth - 24, -999, root - 24, -999, third - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, -999, third - 24, root - 24, -999],
          [root - 24, -999, third - 24, -999, fifth - 24, -999, root - 24, -999, fifth - 24, third - 24, -999, root - 24, -999, fifth - 24, -999, third - 24],
          [root - 24, -999, -999, root - 24, fifth - 24, -999, -999, third - 24, root - 24, -999, -999, fifth - 24, third - 24, -999, -999, root - 24],
          [fifth - 24, -999, root - 24, -999, -999, third - 24, -999, root - 24, fifth - 24, -999, -999, root - 24, -999, third - 24, fifth - 24, -999],
          [root - 24, third - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, -999, third - 24, -999, root - 24, -999, fifth - 24, -999],
          [root - 24, -999, fifth - 24, third - 24, -999, root - 24, -999, fifth - 24, -999, third - 24, root - 24, -999, fifth - 24, -999, root - 24, -999],
          [third - 24, -999, root - 24, -999, fifth - 24, -999, root - 24, third - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, root - 24],
          [root - 24, -999, -999, fifth - 24, -999, third - 24, root - 24, -999, -999, fifth - 24, root - 24, -999, third - 24, -999, -999, fifth - 24],
        ],
        ska: [
          [root - 24, -999, fifth - 24, -999, root - 24, -999, third - 24, -999, fifth - 24, -999, root - 24, -999, third - 24, -999, fifth - 24, -999],
          [root - 24, -999, -999, fifth - 24, -999, root - 24, -999, third - 24, -999, fifth - 24, -999, root - 24, -999, fifth - 24, -999, third - 24],
          [fifth - 24, -999, root - 24, -999, third - 24, -999, root - 24, -999, fifth - 24, -999, third - 24, -999, root - 24, -999, fifth - 24, -999],
          [root - 24, -999, third - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, -999, third - 24, -999, root - 24, -999, fifth - 24],
          [root - 24, fifth - 24, -999, root - 24, -999, third - 24, fifth - 24, -999, root - 24, -999, fifth - 24, -999, third - 24, root - 24, -999, fifth - 24],
          [third - 24, -999, root - 24, fifth - 24, -999, root - 24, -999, third - 24, fifth - 24, -999, root - 24, -999, fifth - 24, -999, third - 24, -999],
          [root - 24, -999, fifth - 24, -999, -999, third - 24, root - 24, -999, fifth - 24, -999, root - 24, third - 24, -999, fifth - 24, -999, root - 24],
          [fifth - 24, -999, -999, root - 24, third - 24, -999, fifth - 24, -999, root - 24, -999, -999, third - 24, fifth - 24, -999, root - 24, -999],
          [root - 24, -999, third - 24, fifth - 24, -999, root - 24, -999, -999, fifth - 24, third - 24, -999, root - 24, fifth - 24, -999, -999, third - 24],
          [root - 24, -999, -999, fifth - 24, root - 24, -999, third - 24, -999, -999, fifth - 24, root - 24, -999, -999, third - 24, fifth - 24, root - 24],
        ],
        trap: [
          [root - 24, -999, -999, fifth - 24, -999, root - 24, -999, third - 24, -999, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24],
          [root - 24, root - 24, -999, -999, fifth - 24, -999, root - 24, fifth - 24, -999, -999, root - 24, -999, -999, fifth - 24, root - 24, -999],
          [root - 24, -999, fifth - 24, -999, -999, third - 24, -999, root - 24, -999, fifth - 24, -999, -999, root - 24, -999, third - 24, fifth - 24],
          [fifth - 24, -999, -999, root - 24, -999, -999, third - 24, -999, root - 24, -999, -999, fifth - 24, -999, root - 24, -999, -999],
          [root - 24, -999, -999, -999, fifth - 24, root - 24, -999, -999, third - 24, -999, -999, fifth - 24, root - 24, -999, -999, fifth - 24],
          [root - 24, fifth - 24, -999, -999, -999, root - 24, third - 24, -999, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, -999],
          [fifth - 24, -999, root - 24, -999, -999, -999, fifth - 24, root - 24, -999, -999, third - 24, -999, root - 24, fifth - 24, -999, -999],
          [root - 24, -999, -999, third - 24, fifth - 24, -999, -999, root - 24, -999, fifth - 24, -999, -999, root - 24, -999, third - 24, -999],
          [root - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, -999, root - 24, -999, third - 24, -999, -999, fifth - 24, root - 24],
          [fifth - 24, -999, -999, root - 24, -999, third - 24, -999, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, -999, root - 24],
        ],
        hiphop: [
          [root - 24, -999, -999, fifth - 24, -999, root - 24, -999, -999, third - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24],
          [root - 24, -999, fifth - 24, -999, root - 24, -999, -999, third - 24, -999, fifth - 24, -999, root - 24, -999, fifth - 24, -999, -999],
          [fifth - 24, -999, root - 24, -999, -999, third - 24, fifth - 24, -999, root - 24, -999, -999, fifth - 24, -999, root - 24, third - 24, -999],
          [root - 24, -999, -999, root - 24, fifth - 24, -999, -999, root - 24, -999, third - 24, fifth - 24, -999, root - 24, -999, -999, fifth - 24],
          [root - 24, fifth - 24, -999, -999, root - 24, -999, third - 24, -999, fifth - 24, -999, -999, root - 24, fifth - 24, -999, -999, third - 24],
          [root - 24, -999, third - 24, -999, fifth - 24, -999, -999, root - 24, -999, fifth - 24, -999, third - 24, -999, root - 24, -999, fifth - 24],
          [fifth - 24, -999, -999, root - 24, -999, fifth - 24, third - 24, -999, -999, root - 24, -999, fifth - 24, -999, -999, root - 24, -999],
          [root - 24, -999, fifth - 24, -999, -999, root - 24, -999, fifth - 24, third - 24, -999, root - 24, -999, -999, fifth - 24, -999, root - 24],
          [root - 24, third - 24, -999, fifth - 24, -999, -999, root - 24, -999, fifth - 24, -999, third - 24, -999, -999, root - 24, fifth - 24, -999],
          [fifth - 24, -999, root - 24, -999, third - 24, -999, -999, fifth - 24, -999, root - 24, -999, -999, third - 24, fifth - 24, -999, root - 24],
        ],
        lofi: [
          [root - 24, -999, fifth - 24, -999, root - 24, -999, -999, third - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, -999],
          [root - 24, -999, -999, fifth - 24, root - 24, -999, third - 24, -999, -999, fifth - 24, -999, root - 24, fifth - 24, -999, -999, third - 24],
          [fifth - 24, -999, root - 24, -999, -999, third - 24, -999, fifth - 24, root - 24, -999, -999, fifth - 24, -999, third - 24, root - 24, -999],
          [root - 24, third - 24, -999, fifth - 24, -999, -999, root - 24, -999, fifth - 24, -999, third - 24, -999, root - 24, -999, -999, fifth - 24],
          [root - 24, -999, -999, root - 24, fifth - 24, -999, -999, third - 24, root - 24, -999, fifth - 24, -999, -999, root - 24, third - 24, -999],
          [fifth - 24, -999, third - 24, -999, root - 24, -999, fifth - 24, -999, -999, third - 24, root - 24, -999, fifth - 24, -999, -999, root - 24],
          [root - 24, -999, fifth - 24, third - 24, -999, root - 24, -999, -999, fifth - 24, -999, root - 24, third - 24, -999, fifth - 24, -999, -999],
          [root - 24, fifth - 24, -999, -999, third - 24, -999, root - 24, fifth - 24, -999, -999, root - 24, -999, third - 24, -999, fifth - 24, -999],
          [third - 24, -999, root - 24, -999, fifth - 24, -999, -999, root - 24, third - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24],
          [root - 24, -999, -999, fifth - 24, -999, third - 24, root - 24, -999, -999, fifth - 24, -999, -999, root - 24, third - 24, -999, fifth - 24],
        ],
        rock: [
          [root - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, third - 24, root - 24],
          [root - 24, third - 24, fifth - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24],
          [root - 24, -999, fifth - 24, root - 24, -999, third - 24, fifth - 24, root - 24, fifth - 24, -999, root - 24, third - 24, -999, fifth - 24, root - 24, fifth - 24],
          [fifth - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24],
          [root - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24],
          [root - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24],
          [fifth - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24],
          [root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24],
          [root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24],
          [third - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24],
        ],
        punk: [
          [root - 24, root - 24, root - 24, root - 24, fifth - 24, fifth - 24, fifth - 24, fifth - 24, root - 24, root - 24, root - 24, root - 24, fifth - 24, fifth - 24, root - 24, root - 24],
          [root - 24, fifth - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, fifth - 24, third - 24, fifth - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, fifth - 24],
          [root - 24, root - 24, fifth - 24, fifth - 24, root - 24, root - 24, third - 24, third - 24, fifth - 24, fifth - 24, root - 24, root - 24, fifth - 24, fifth - 24, root - 24, root - 24],
          [root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24],
          [fifth - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24],
          [root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24],
          [root - 24, third - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24],
          [fifth - 24, fifth - 24, root - 24, root - 24, fifth - 24, fifth - 24, root - 24, root - 24, third - 24, third - 24, fifth - 24, fifth - 24, root - 24, root - 24, fifth - 24, fifth - 24],
          [root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24],
          [root - 24, fifth - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24],
        ],
        metal: [
          [root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, third - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24],
          [root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24],
          [root - 24, root - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24],
          [fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24],
          [root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24],
          [root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24],
          [root - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24],
          [fifth - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24],
          [root - 24, root - 24, root - 24, root - 24, fifth - 24, fifth - 24, root - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24],
          [root - 24, third - 24, fifth - 24, root - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, root - 24],
        ],
        drumandbass: [
          [root - 24, -999, fifth - 24, root - 24, -999, third - 24, fifth - 24, -999, root - 24, -999, fifth - 24, third - 24, -999, root - 24, fifth - 24, -999],
          [root - 24, fifth - 24, -999, root - 24, third - 24, -999, fifth - 24, root - 24, -999, fifth - 24, root - 24, -999, third - 24, fifth - 24, root - 24, -999],
          [fifth - 24, -999, root - 24, -999, third - 24, fifth - 24, -999, root - 24, fifth - 24, -999, root - 24, third - 24, -999, fifth - 24, -999, root - 24],
          [root - 24, -999, -999, fifth - 24, root - 24, -999, fifth - 24, -999, third - 24, fifth - 24, -999, root - 24, -999, fifth - 24, root - 24, -999],
          [fifth - 24, root - 24, -999, -999, fifth - 24, -999, root - 24, third - 24, -999, root - 24, fifth - 24, -999, -999, root - 24, fifth - 24, -999],
          [root - 24, -999, fifth - 24, third - 24, -999, root - 24, -999, fifth - 24, -999, third - 24, root - 24, fifth - 24, -999, root - 24, -999, fifth - 24],
          [root - 24, third - 24, -999, fifth - 24, -999, root - 24, fifth - 24, -999, third - 24, -999, root - 24, -999, fifth - 24, root - 24, -999, third - 24],
          [fifth - 24, -999, root - 24, fifth - 24, third - 24, -999, root - 24, -999, fifth - 24, -999, root - 24, third - 24, -999, fifth - 24, root - 24, -999],
          [root - 24, -999, third - 24, -999, fifth - 24, root - 24, -999, third - 24, fifth - 24, -999, root - 24, fifth - 24, -999, third - 24, -999, root - 24],
          [root - 24, fifth - 24, -999, third - 24, root - 24, -999, -999, fifth - 24, root - 24, third - 24, -999, fifth - 24, -999, root - 24, fifth - 24, -999],
        ],
        dubstep: [
          [root - 24, -999, root - 24, fifth - 24, -999, -999, root - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, root - 24, -999],
          [root - 24, -999, -999, root - 24, fifth - 24, -999, root - 24, -999, -999, fifth - 24, -999, root - 24, third - 24, -999, -999, fifth - 24],
          [fifth - 24, root - 24, -999, -999, root - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, root - 24, -999, -999, third - 24],
          [root - 24, -999, fifth - 24, -999, -999, root - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, -999, root - 24, -999],
          [root - 24, -999, -999, fifth - 24, root - 24, -999, -999, root - 24, fifth - 24, -999, -999, third - 24, root - 24, -999, fifth - 24, -999],
          [fifth - 24, -999, root - 24, -999, -999, fifth - 24, root - 24, -999, -999, root - 24, fifth - 24, -999, -999, root - 24, -999, fifth - 24],
          [root - 24, fifth - 24, -999, -999, root - 24, -999, -999, fifth - 24, -999, root - 24, -999, fifth - 24, -999, -999, root - 24, -999],
          [root - 24, -999, -999, root - 24, -999, fifth - 24, -999, root - 24, -999, -999, fifth - 24, -999, root - 24, fifth - 24, -999, -999],
          [fifth - 24, -999, root - 24, -999, fifth - 24, -999, -999, root - 24, -999, fifth - 24, root - 24, -999, -999, fifth - 24, -999, root - 24],
          [root - 24, -999, fifth - 24, root - 24, -999, -999, fifth - 24, -999, root - 24, -999, -999, root - 24, fifth - 24, -999, root - 24, -999],
        ],
        jazz: [
          [root - 24, -999, fifth - 24, third - 24, -999, root - 24, seventh - 24, -999, fifth - 24, -999, third - 24, root - 24, -999, seventh - 24, fifth - 24, -999],
          [root - 24, third - 24, -999, fifth - 24, seventh - 24, -999, root - 24, -999, third - 24, fifth - 24, -999, seventh - 24, root - 24, -999, fifth - 24, third - 24],
          [fifth - 24, -999, root - 24, -999, seventh - 24, third - 24, -999, fifth - 24, root - 24, -999, -999, third - 24, seventh - 24, fifth - 24, -999, root - 24],
          [root - 24, -999, -999, seventh - 24, fifth - 24, -999, third - 24, root - 24, -999, fifth - 24, seventh - 24, -999, root - 24, -999, third - 24, -999],
          [third - 24, root - 24, -999, fifth - 24, -999, seventh - 24, root - 24, -999, third - 24, -999, fifth - 24, seventh - 24, -999, root - 24, -999, fifth - 24],
          [root - 24, fifth - 24, seventh - 24, -999, third - 24, -999, root - 24, fifth - 24, -999, seventh - 24, third - 24, -999, root - 24, -999, fifth - 24, seventh - 24],
          [seventh - 24, -999, root - 24, third - 24, -999, fifth - 24, -999, seventh - 24, root - 24, -999, third - 24, fifth - 24, -999, root - 24, seventh - 24, -999],
          [root - 24, -999, third - 24, -999, fifth - 24, -999, seventh - 24, -999, root - 24, third - 24, -999, fifth - 24, seventh - 24, -999, root - 24, -999],
          [fifth - 24, third - 24, -999, root - 24, -999, seventh - 24, -999, fifth - 24, third - 24, -999, root - 24, seventh - 24, -999, fifth - 24, -999, third - 24],
          [root - 24, -999, seventh - 24, fifth - 24, third - 24, -999, root - 24, -999, fifth - 24, -999, seventh - 24, third - 24, -999, root - 24, fifth - 24, -999],
        ],
        ambient: [
          [root - 24, -999, -999, -999, fifth - 24, -999, -999, -999, root - 24, -999, -999, -999, third - 24, -999, -999, -999],
          [root - 24, -999, -999, fifth - 24, -999, -999, -999, third - 24, -999, -999, root - 24, -999, -999, -999, fifth - 24, -999],
          [fifth - 24, -999, -999, -999, -999, root - 24, -999, -999, -999, third - 24, -999, -999, -999, -999, root - 24, -999],
          [root - 24, -999, -999, -999, -999, -999, fifth - 24, -999, -999, -999, -999, third - 24, -999, -999, -999, root - 24],
          [third - 24, -999, -999, root - 24, -999, -999, -999, -999, fifth - 24, -999, -999, -999, root - 24, -999, -999, -999],
          [root - 24, -999, fifth - 24, -999, -999, -999, -999, third - 24, -999, -999, -999, root - 24, -999, -999, fifth - 24, -999],
          [fifth - 24, -999, -999, -999, root - 24, -999, -999, -999, -999, fifth - 24, -999, -999, third - 24, -999, -999, -999],
          [root - 24, -999, -999, third - 24, -999, -999, fifth - 24, -999, -999, -999, root - 24, -999, -999, -999, -999, fifth - 24],
        ],
        synthwave: [
          [root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24],
          [root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24],
          [root - 24, -999, fifth - 24, root - 24, -999, third - 24, fifth - 24, -999, root - 24, -999, fifth - 24, third - 24, -999, root - 24, fifth - 24, -999],
          [fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24],
          [root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24],
          [root - 24, root - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24],
          [fifth - 24, third - 24, root - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24],
          [root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24],
          [root - 24, -999, root - 24, fifth - 24, -999, root - 24, third - 24, -999, fifth - 24, root - 24, -999, fifth - 24, root - 24, -999, third - 24, fifth - 24],
          [third - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, third - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24],
        ],
        default: [
          [root - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24],
          [root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, third - 24, root - 24],
          [root - 24, -999, fifth - 24, -999, root - 24, -999, third - 24, fifth - 24, root - 24, -999, fifth - 24, -999, third - 24, -999, root - 24, fifth - 24],
          [fifth - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, third - 24],
          [root - 24, third - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24],
          [root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, third - 24, root - 24, root - 24, fifth - 24, third - 24],
          [fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24],
          [root - 24, -999, third - 24, fifth - 24, -999, root - 24, fifth - 24, -999, third - 24, -999, root - 24, fifth - 24, -999, third - 24, root - 24, -999],
          [root - 24, root - 24, fifth - 24, third - 24, root - 24, root - 24, fifth - 24, root - 24, third - 24, fifth - 24, root - 24, root - 24, third - 24, fifth - 24, root - 24, fifth - 24],
          [third - 24, fifth - 24, root - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24, third - 24, root - 24, fifth - 24, third - 24, root - 24, fifth - 24, root - 24],
        ]
      };
      // Variación progresiva: cambiar patrón cada 2 compases
      const patternCycle = Math.floor(currentBar / 2);
      const patterns = bassPatterns[genre] || bassPatterns.default;
      const pattern = patterns[(patternCycle + barVariation) % patterns.length];
      const note = pattern[step % pattern.length];
      return note === -999 ? null : note; // -999 = silencio
    }
  
    if (/(guitar|nylon|acoustic|electric|metal|distortion|overdrive|gtr)/.test(instLower)) {
      // Guitarra: patrones rítmicos y melódicos MÁS RICOS Y VARIADOS
      // Incluyen melodías progresivas que evolucionan con la frase
      // SKA/REGGAE: Skank en upbeats (steps 2,6,10,14) con acordes
      // El retorno de array indica acorde, número simple indica nota
      const guitarPatterns = {
        ska: [
          // Patrón 1: Skank clásico - acordes en offbeat
          [-999, -999, [root, third, fifth], -999, -999, -999, [root, third, fifth], -999,
           -999, -999, [third, fifth, root + 12], -999, -999, -999, [root, third, fifth], -999],
          // Patrón 2: Skank con variación melódica
          [-999, -999, [root, third, fifth], -999, -999, -999, [fifth - 12, root, third], -999,
           -999, -999, [root, third, fifth], -999, -999, -999, [third, fifth, seventh], -999],
          // Patrón 3: Skank progresivo
          [-999, -999, [root, fourth, fifth], -999, -999, -999, [root, third, fifth], -999,
           -999, -999, [second, fourth, sixth], -999, -999, -999, [root, third, fifth], -999],
        ],
        reggae: [
          // Patrón 1: One drop - énfasis en el 3er beat
          [-999, -999, [root, third, fifth], -999, -999, -999, [root, third, fifth], -999,
           -999, -999, [root, third, fifth], -999, -999, -999, [fifth - 12, root, third], -999],
          // Patrón 2: Reggae con movimiento
          [-999, -999, [root, third, fifth], -999, -999, -999, [third, fifth, root + 12], -999,
           -999, -999, [root, third, sixth], -999, -999, -999, [root, third, fifth], -999],
          // Patrón 3: Roots reggae
          [-999, -999, [root, third, fifth], -999, root - 12, -999, [root, third, fifth], -999,
           -999, -999, [fourth, sixth, root + 12], -999, -999, -999, [root, third, fifth], -999],
        ],
        rock: [
          // Patrón 1: Power chords con ritmo driving
          [[root - 12, fifth - 12], -999, [root - 12, fifth - 12], [root - 12, fifth - 12],
           [fifth - 12, root], -999, [fifth - 12, root], [root - 12, fifth - 12],
           [root - 12, fifth - 12], -999, [third - 12, root], [root - 12, fifth - 12],
           [fifth - 12, root], -999, [root - 12, fifth - 12], -999],
          // Patrón 2: Riff melódico
          [root - 12, third - 12, fifth - 12, root - 12, [root - 12, fifth - 12], fifth - 12, third - 12, root - 12,
           fifth - 12, third - 12, root - 12, fifth - 12, [root - 12, fifth - 12], third - 12, fifth - 12, root - 12],
          // Patrón 3: Ritmo alternado con fills
          [[root - 12, fifth - 12], root - 12, fifth - 12, third - 12, [fifth - 12, root], fifth - 12, root - 12, third - 12,
           [root - 12, fifth - 12], third - 12, root - 12, fifth - 12, [root - 12, fifth - 12, root], root - 12, fifth - 12, root - 12],
        ],
        punk: [
          // Patrón 1: Power chords rápidos
          [[root - 12, fifth - 12], [root - 12, fifth - 12], [root - 12, fifth - 12], [root - 12, fifth - 12],
           [fifth - 12, root], [fifth - 12, root], [fifth - 12, root], [fifth - 12, root],
           [fourth - 12, root - 7], [fourth - 12, root - 7], [fifth - 12, root], [fifth - 12, root],
           [root - 12, fifth - 12], [root - 12, fifth - 12], [root - 12, fifth - 12], [root - 12, fifth - 12]],
          // Patrón 2: Down-picking constante
          [[root - 12, fifth - 12], -999, [root - 12, fifth - 12], -999,
           [root - 12, fifth - 12], -999, [fifth - 12, root], -999,
           [root - 12, fifth - 12], -999, [root - 12, fifth - 12], -999,
           [fifth - 12, root], -999, [root - 12, fifth - 12], -999],
        ],
        metal: [
          // Patrón 1: Palm mute con acentos
          [root - 24, root - 24, root - 24, [root - 12, fifth - 12], root - 24, root - 24, fifth - 24, [fifth - 12, root],
           root - 24, root - 24, third - 24, [root - 12, fifth - 12], fifth - 24, root - 24, root - 24, [root - 12, fifth - 12, root]],
          // Patrón 2: Riff con cromatismos
          [root - 24, root - 24 + 1, root - 24, [root - 12, fifth - 12], fifth - 24, fifth - 24 - 1, fifth - 24, [fifth - 12, root],
           root - 24, third - 24, root - 24, [root - 12, fifth - 12], root - 24 - 2, root - 24 - 1, root - 24, [root - 12, fifth - 12]],
        ],
        pop: [
          // Patrón 1: Acordes arpegiados
          [root, -999, third, -999, fifth, -999, third, -999,
           root + 12, -999, fifth, -999, third, -999, root, -999],
          // Patrón 2: Strumming suave
          [[root, third, fifth], -999, -999, [root, third, fifth], -999, -999, [root, third, fifth], -999,
           [fifth - 12, root, third], -999, -999, [root, third, fifth], -999, -999, [root, third, fifth], -999],
        ],
        default: [
          [root - 12, fifth - 12, third - 12, fifth - 12, root - 12, third - 12, fifth - 12, third - 12,
           root - 12, third - 12, root - 12, fifth - 12, third - 12, fifth - 12, root - 12, third - 12],
          [[root - 12, third - 12, fifth - 12], -999, -999, [root - 12, third - 12, fifth - 12], -999, -999, [root - 12, third - 12, fifth - 12], -999,
           [fifth - 24, root - 12, third - 12], -999, -999, [root - 12, third - 12, fifth - 12], -999, -999, [root - 12, third - 12, fifth - 12], -999],
        ]
      };
  
      // Seleccionar patrón basado en barra y posición de frase para variación progresiva
      const hasGenrePattern = guitarPatterns.hasOwnProperty(genre);
      const genrePatterns = guitarPatterns[genre] || guitarPatterns.default;
      const patternIndex = (barVariation + Math.floor(phrasePosition / 2)) % genrePatterns.length;
      const pattern = genrePatterns[patternIndex];
      const noteOrChord = pattern[step % pattern.length];
  
      if (typeof DEBUG_PERF_LOGGING !== 'undefined' && DEBUG_PERF_LOGGING
        && (!getArrangementInstrumentMidi._lastGuitarLog || (performance.now() - getArrangementInstrumentMidi._lastGuitarLog) > 2000)) {
        const isChord = Array.isArray(noteOrChord);
        console.log(`[Guitar] genre=${genre}, pattern=${patternIndex}/${genrePatterns.length}, step=${step}, isChord=${isChord}, value=${JSON.stringify(noteOrChord)}`);
        getArrangementInstrumentMidi._lastGuitarLog = performance.now();
      }
  
      // Si es silencio
      if (noteOrChord === -999) return null;
  
      // Si es acorde (array), devolver la primera nota para compatibilidad
      // La función que llama puede manejar arrays para acordes completos
      if (Array.isArray(noteOrChord)) {
        // Devolver el array para que triggerInstrumentOneShotAt pueda tocar acordes
        return noteOrChord;
      }
  
      return noteOrChord;
    }
  
    if (/(string|violin|cello|viola)/.test(instLower)) {
      // Cuerdas: melodías más legato y expresivas
      const stringPatterns = {
        dark: [[root, root, third - 1, third, fifth, fifth, third, root],
               [fifth, third, root, third, fifth, root + 12, fifth, third]],
        ambient: [[root, second, third, fifth, third, second, root, fifth - 12],
                  [fifth, third, root, fifth, third, second, root, third]],
        classical: [[root, third, fifth, third, root, second, third, fifth],
                    [fifth, third, root, seventh - 12, root, third, fifth, root + 12]],
        default: [[root, third, fifth, third, root, fifth, third, root],
                  [root, second, third, fifth, third, root, fifth, third]]
      };
      const patterns = stringPatterns[genre] || stringPatterns.default;
      const pattern = patterns[(barVariation + phrasePosition) % patterns.length];
      return pattern[step % pattern.length];
    }
  
    if (/(brass|trumpet|trombone|sax|winds|flute)/.test(instLower)) {
      // Vientos: melodías con saltos y articulación - MEJORADOS CON MÁS VARIACIÓN
      const brassPatterns = {
        ska: [
          // Patrón 1: Stabs típicos de ska en offbeat
          [-999, -999, [root + 12, third + 12], -999, -999, -999, [fifth + 12, root + 24], -999,
           -999, -999, [third + 12, fifth + 12], -999, -999, -999, [root + 12, third + 12], -999],
          // Patrón 2: Melodía ska con fills
          [root + 12, -999, third + 12, -999, fifth + 12, -999, root + 24, -999,
           fifth + 12, -999, third + 12, -999, root + 12, fifth + 12, third + 12, root + 12],
          // Patrón 3: Fanfarria ska
          [-999, -999, [root + 12, fifth + 12], -999, -999, -999, [third + 12, root + 24], -999,
           -999, -999, [fifth + 12, root + 24], -999, fifth + 12, third + 12, root + 12, -999],
        ],
        reggae: [
          // Patrón 1: Melodía roots reggae
          [root + 12, -999, -999, third + 12, -999, -999, fifth + 12, -999,
           -999, third + 12, -999, -999, root + 12, -999, -999, -999],
          // Patrón 2: Dub horns
          [-999, -999, [root + 12, fifth + 12], -999, -999, -999, -999, -999,
           -999, -999, [third + 12, root + 24], -999, -999, -999, -999, -999],
        ],
        jazz: [
          // Patrón 1: Bebop line
          [root + 12, second + 12, third + 12, fifth + 12, seventh + 12, fifth + 12, third + 12, root + 12,
           sixth + 12, fifth + 12, third + 12, second + 12, root + 12, third + 12, fifth + 12, seventh + 12],
          // Patrón 2: Cool jazz
          [root + 12, -999, fifth + 12, third + 12, seventh + 12, -999, fifth + 12, -999,
           sixth + 12, fifth + 12, -999, third + 12, root + 12, -999, seventh + 12, fifth + 12],
        ],
        rock: [
          // Patrón 1: Rock horns
          [root + 12, root + 12, fifth + 12, -999, root + 12, third + 12, fifth + 12, -999,
           fifth + 12, third + 12, root + 12, -999, fifth + 12, root + 12, third + 12, fifth + 12],
        ],
        default: [
          [root + 12, third + 12, fifth + 12, third + 12, root + 12, fifth + 12, third + 12, root + 12,
           fifth + 12, third + 12, root + 12, fifth + 12, third + 12, root + 12, third + 12, fifth + 12],
          [root + 12, -999, third + 12, -999, fifth + 12, -999, third + 12, -999,
           root + 12, -999, fifth + 12, -999, third + 12, -999, root + 12, -999],
        ]
      };
      const genrePatterns = brassPatterns[genre] || brassPatterns.default;
      const patternIndex = (barVariation + Math.floor(phrasePosition / 2)) % genrePatterns.length;
      const pattern = genrePatterns[patternIndex];
      const noteOrChord = pattern[step % pattern.length];
  
      if (noteOrChord === -999) return null;
      if (Array.isArray(noteOrChord)) return noteOrChord;
      return noteOrChord;
    }
  
    if (/(theremin)/.test(instLower)) {
      const thereminPatterns = [
        [fifth + 12, third + 12, root + 12, third + 12, fifth + 12, root + 12, third + 12, root + 12],
        [root + 12, second + 12, third + 12, fifth + 12, third + 12, root + 12, fifth + 12, third + 12]
      ];
      const pattern = thereminPatterns[barVariation % thereminPatterns.length];
      return pattern[step % pattern.length];
    }
  
    // Patrón genérico con variación por género - MEJORADO CON MÁS PATRONES Y EVOLUCIÓN
    // Cada género tiene 6-8 patrones para mayor variedad melódica
    const genericPatterns = {
      house: [
        [root, third, fifth, third, root, fifth, root + 12, fifth, root, third, fifth, seventh, root + 12, fifth, third, root],
        [root, -999, fifth, -999, third, -999, root, -999, fifth, -999, third, -999, root, fifth, third, root],
        [fifth, root, third, fifth, root + 12, fifth, third, root, seventh, fifth, third, root, fifth, third, root, fifth],
        [root, second, third, fifth, root, -999, fifth, third, root, third, fifth, -999, root + 12, fifth, third, root],
        [root, -999, third, fifth, -999, root + 12, fifth, -999, third, root, -999, fifth, third, -999, root, fifth],
        [[root, third], -999, fifth, -999, [third, fifth], -999, root, -999, [fifth, root + 12], -999, third, -999, [root, fifth], -999, third, root],
        [root, third, root, fifth, third, root, fifth, third, root, fifth, root, third, fifth, root, third, fifth],
        [fifth, -999, root, third, fifth, -999, root, fifth, third, -999, root, fifth, root, -999, third, fifth],
        [root, fifth, third, seventh, root, fifth, third, root, seventh, fifth, third, root, fifth, third, seventh, root],
        [root, -999, -999, fifth, root, -999, third, -999, fifth, -999, -999, root, third, -999, fifth, root],
      ],
      techno: [
        [root, root, third, root, fifth, root, third, fifth, root, fifth, root, third, fifth, third, root, fifth],
        [root, -999, root, third, -999, fifth, root, -999, third, -999, fifth, root, -999, third, fifth, root],
        [root, root, root, third, root, root, fifth, root, root, root, third, fifth, root, root, root, fifth],
        [fifth, root, fifth, third, root, fifth, root, third, fifth, root, fifth, root, third, fifth, root, fifth],
        [root, -999, -999, root, third, -999, -999, fifth, root, -999, -999, third, fifth, -999, -999, root],
        [root, third, root, fifth, root, third, fifth, root, third, fifth, root, third, root, fifth, third, root],
        [root, -999, fifth, root, -999, third, root, -999, fifth, root, -999, third, fifth, -999, root, fifth],
        [root, root, fifth, fifth, root, root, third, third, fifth, fifth, root, root, fifth, fifth, third, root],
        [fifth, third, root, fifth, root, third, fifth, root, fifth, third, root, fifth, third, root, fifth, root],
        [root, -999, root, -999, fifth, -999, root, -999, third, -999, fifth, -999, root, -999, fifth, root],
      ],
      trance: [
        [root, second, third, fifth, root + 12, fifth, third, second, root, third, fifth, seventh, root + 12, seventh, fifth, third],
        [fifth, third, root, second, third, fifth, root + 12, fifth, seventh, fifth, third, root, second, third, fifth, root],
        [root, third, fifth, seventh, root + 12, seventh, fifth, third, root, second, third, fifth, seventh, fifth, third, root],
        [root + 12, seventh, fifth, third, root, second, third, fifth, seventh, fifth, third, root, fifth, third, root, fifth],
        [root, -999, third, fifth, -999, seventh, root + 12, -999, fifth, third, -999, root, second, -999, fifth, root],
        [[root, fifth], second, third, [third, seventh], fifth, seventh, [root + 12, fifth + 12], fifth, [root, third], second, third, fifth, seventh, fifth, third, root],
        [root, second, third, fifth, seventh, fifth, third, second, root, third, fifth, seventh, fifth, third, root, fifth],
        [seventh, fifth, third, root, second, third, fifth, seventh, root + 12, seventh, fifth, third, root, fifth, third, root],
        [root, -999, fifth, seventh, root + 12, -999, seventh, fifth, third, -999, root, second, third, -999, fifth, root],
        [fifth, seventh, root + 12, seventh, fifth, third, root, second, third, fifth, seventh, fifth, third, root, fifth, third],
      ],
      lofi: [
        [root, -999, third, -999, fifth, -999, -999, third, root, -999, -999, fifth, -999, third, -999, root],
        [fifth, -999, third, -999, root, -999, fifth, -999, third, -999, root, -999, fifth, -999, third, -999],
        [root, -999, -999, third, -999, -999, fifth, -999, -999, seventh, -999, -999, fifth, -999, -999, root],
        [third, -999, fifth, -999, root, -999, -999, fifth, third, -999, -999, root, -999, fifth, -999, third],
        [root, second, -999, third, -999, fifth, -999, -999, root, -999, third, -999, fifth, -999, -999, root],
        [fifth, -999, -999, third, root, -999, -999, fifth, -999, third, -999, -999, root, fifth, -999, third],
        [root, -999, fifth, -999, third, -999, root, -999, -999, fifth, -999, third, -999, root, -999, fifth],
        [third, fifth, -999, root, -999, -999, fifth, third, -999, -999, root, -999, fifth, -999, third, -999],
        [root, -999, -999, -999, fifth, -999, third, -999, -999, -999, root, -999, fifth, -999, -999, third],
        [fifth, third, -999, root, fifth, -999, -999, third, root, -999, fifth, -999, -999, root, third, -999],
      ],
      ambient: [
        [root, -999, -999, third, -999, -999, fifth, -999, -999, -999, seventh, -999, -999, fifth, -999, -999],
        [fifth, -999, -999, -999, root + 12, -999, -999, -999, seventh, -999, -999, fifth, -999, -999, third, -999],
        [root, -999, -999, -999, third, -999, -999, -999, fifth, -999, -999, -999, root + 12, -999, -999, -999],
        [seventh, -999, -999, fifth, -999, -999, third, -999, -999, root, -999, -999, fifth, -999, -999, seventh],
        [[root, fifth], -999, -999, -999, [third, seventh], -999, -999, -999, [fifth, root + 12], -999, -999, -999, [root, fifth], -999, -999, -999],
        [root, -999, -999, -999, -999, -999, fifth, -999, -999, -999, -999, -999, third, -999, -999, -999],
        [third, -999, -999, -999, fifth, -999, -999, -999, root + 12, -999, -999, -999, seventh, -999, -999, -999],
        [[root, third, fifth], -999, -999, -999, -999, -999, -999, -999, [third, fifth, seventh], -999, -999, -999, -999, -999, -999, -999],
      ],
      synthwave: [
        [root, root, third, third, fifth, fifth, root + 12, root + 12, fifth, fifth, third, third, root, root, fifth, third],
        [[root, fifth], -999, [third, root + 12], -999, [fifth, root + 12], -999, [root, fifth], -999, [third, fifth], -999, [root, third], -999, [fifth, root + 12], -999, [root, fifth], -999],
        [root, third, fifth, root + 12, fifth, third, root, fifth, root + 12, fifth, third, root, fifth, third, root, fifth],
        [fifth, root, third, fifth, root + 12, fifth, third, root, fifth, third, root, fifth, third, root, fifth, root],
        [[root, third, fifth], -999, -999, fifth, [third, fifth, root + 12], -999, -999, root + 12, [fifth, root + 12], -999, -999, third, [root, third, fifth], -999, -999, root],
        [root, -999, fifth, third, root + 12, -999, fifth, root, third, -999, root + 12, fifth, root, -999, third, fifth],
        [root, third, root, fifth, root + 12, fifth, root, third, fifth, root + 12, fifth, third, root, fifth, third, root],
        [fifth, root + 12, fifth, third, root, fifth, root + 12, fifth, third, root, fifth, third, root, fifth, root + 12, fifth],
        [[root, fifth], third, fifth, [root, third], fifth, root + 12, [third, fifth], root, third, [fifth, root + 12], third, root, [root, third, fifth], fifth, third, root],
        [root, -999, root + 12, fifth, third, -999, root, fifth, root + 12, -999, fifth, third, root, -999, fifth, third],
      ],
      dark: [
        [root, -999, root - 1, root, third, -999, root, fifth, root, third, -999, root - 1, root, -999, fifth, root],
        [root, root, -999, third, fifth, -999, root, -999, third, -999, root, fifth, -999, third, root, -999],
        [fifth, -999, root, -999, third, root - 1, root, -999, fifth, root, -999, third, -999, root, fifth, root],
        [root, -999, third, root, -999, fifth, root, third, -999, root, fifth, -999, root - 1, root, -999, fifth],
        [root - 1, root, third, -999, fifth, root, -999, third, root, -999, fifth, third, root, -999, root - 1, root],
        [[root, fifth], -999, third, root - 1, [root, third], -999, fifth, -999, [third, root], -999, root - 1, root, [fifth, root], -999, third, -999],
        [root, root - 1, root, -999, third, -999, fifth, root - 1, root, -999, third, fifth, -999, root, root - 1, root],
        [fifth, root, -999, root - 1, root, third, -999, fifth, root, -999, root - 1, root, third, -999, fifth, root],
        [root, -999, -999, root - 1, root, -999, -999, third, fifth, -999, -999, root, root - 1, -999, -999, root],
        [third, root - 1, root, fifth, -999, third, root - 1, root, -999, fifth, third, root - 1, root, -999, fifth, root],
      ],
      drumandbass: [
        [root, -999, fifth, root, -999, third, fifth, -999, root, third, -999, fifth, -999, root, fifth, third],
        [fifth, root, -999, third, fifth, -999, root, -999, third, fifth, root, -999, fifth, third, -999, root],
        [root, fifth, third, -999, root, -999, fifth, third, root, -999, third, fifth, -999, root, fifth, -999],
        [third, -999, root, fifth, -999, third, root, -999, fifth, root, third, -999, fifth, -999, root, third],
        [root, third, -999, fifth, root + 12, -999, fifth, third, -999, root, fifth, -999, third, root, -999, fifth],
        [fifth, -999, root, -999, third, fifth, -999, root, fifth, -999, third, -999, root, fifth, -999, third],
        [root, fifth, -999, third, root, fifth, -999, third, fifth, root, -999, fifth, third, -999, root, fifth],
        [third, fifth, root, -999, fifth, third, root, -999, third, fifth, root, -999, fifth, root, third, -999],
        [root, -999, third, fifth, root, -999, fifth, third, -999, root, third, fifth, -999, root, fifth, third],
        [fifth, third, -999, root, fifth, -999, root, third, fifth, -999, root, fifth, third, -999, fifth, root],
      ],
      trap: [
        [root, -999, -999, fifth, -999, root, -999, third, -999, -999, fifth, -999, root, -999, third, fifth],
        [fifth, -999, root, -999, -999, third, fifth, -999, -999, root, -999, fifth, -999, third, -999, root],
        [root, third, -999, -999, fifth, -999, root, -999, third, -999, -999, fifth, root, -999, -999, fifth],
        [root, -999, fifth, -999, third, -999, -999, root, fifth, -999, -999, third, -999, root, fifth, -999],
        [[root, fifth], -999, -999, third, [root, third], -999, fifth, -999, -999, [third, fifth], -999, root, -999, fifth, -999, -999],
        [root, -999, third, -999, -999, fifth, -999, root, -999, third, -999, -999, fifth, -999, root, -999],
        [fifth, root, -999, -999, third, -999, fifth, -999, root, -999, -999, third, fifth, -999, -999, root],
        [root, -999, -999, -999, fifth, -999, third, -999, -999, -999, root, -999, fifth, -999, -999, third],
        [third, -999, fifth, -999, -999, root, -999, fifth, third, -999, -999, root, -999, fifth, -999, third],
        [root, fifth, -999, -999, third, -999, -999, fifth, root, -999, -999, third, -999, -999, fifth, root],
      ],
      dubstep: [
        [root, -999, root, fifth, -999, -999, third, root, -999, fifth, -999, root, third, -999, fifth, -999],
        [fifth, root, -999, -999, third, fifth, -999, root, -999, -999, fifth, third, -999, root, -999, fifth],
        [root, -999, fifth, -999, -999, root, third, -999, fifth, -999, -999, root, fifth, -999, third, -999],
        [third, root, -999, fifth, -999, root, -999, third, fifth, -999, root, -999, -999, fifth, root, -999],
        [[root, fifth], -999, -999, [third, root], -999, fifth, -999, -999, [root, third], -999, fifth, -999, -999, [fifth, root], -999, third],
        [root, -999, fifth, root, -999, -999, fifth, -999, root, -999, third, fifth, -999, -999, root, fifth],
        [fifth, -999, -999, root, fifth, -999, third, -999, -999, root, fifth, -999, -999, third, root, -999],
        [root, fifth, -999, third, -999, -999, root, fifth, -999, -999, third, root, -999, fifth, -999, root],
        [third, -999, root, -999, fifth, -999, -999, root, third, -999, fifth, -999, -999, root, fifth, -999],
        [[root, third], -999, fifth, -999, [root, fifth], -999, third, -999, [third, fifth], -999, root, -999, [root, fifth], -999, third, root],
      ],
      jazz: [
        [root, second, third, fifth, sixth, seventh, root + 12, seventh, sixth, fifth, third, second, root, third, fifth, root],
        [third, fifth, seventh, root + 12, seventh, fifth, third, root, second, third, fifth, sixth, seventh, fifth, third, root],
        [root, -999, third, fifth, -999, seventh, root + 12, -999, sixth, fifth, -999, third, second, -999, root, -999],
        [fifth, sixth, seventh, fifth, third, second, root, third, fifth, seventh, sixth, fifth, third, root, second, third],
        [root, third, fifth, seventh, sixth, fifth, third, second, root, second, third, fifth, seventh, fifth, third, root],
        [seventh, sixth, fifth, third, root, second, third, fifth, sixth, seventh, fifth, third, root, third, fifth, seventh],
        [root, -999, fifth, seventh, sixth, -999, fifth, third, second, -999, root, third, fifth, -999, seventh, root],
        [second, third, fifth, sixth, seventh, fifth, third, root, third, fifth, seventh, sixth, fifth, third, root, second],
        [fifth, third, root, second, third, fifth, seventh, sixth, fifth, third, root, second, third, fifth, sixth, seventh],
        [root, second, -999, third, fifth, -999, sixth, seventh, -999, sixth, fifth, -999, third, second, -999, root],
      ],
      rock: [
        [root, third, fifth, root, fifth, third, root, fifth, third, root, fifth, third, root, fifth, root, third],
        [fifth, root, third, fifth, root, third, fifth, root, third, fifth, root, fifth, third, root, fifth, root],
        [root, -999, fifth, root, -999, third, fifth, -999, root, fifth, -999, third, root, -999, fifth, root],
        [[root, fifth], third, fifth, [root, third], fifth, root, [third, fifth], root, third, [root, fifth], third, root, [fifth, root], third, fifth, root],
        [root, root, fifth, fifth, third, third, root, root, fifth, fifth, third, third, root, root, fifth, root],
        [third, fifth, root, fifth, third, root, fifth, third, root, fifth, third, fifth, root, third, fifth, root],
        [root, fifth, root, third, fifth, root, fifth, third, root, fifth, root, third, fifth, root, third, fifth],
        [fifth, third, root, fifth, root, third, fifth, root, fifth, third, root, fifth, third, root, fifth, root],
        [[root, third, fifth], -999, fifth, third, [root, fifth], -999, third, root, [third, fifth], -999, root, fifth, [root, third], -999, fifth, root],
        [root, -999, third, -999, fifth, -999, root, -999, third, -999, fifth, -999, root, -999, third, fifth],
      ],
      punk: [
        [root, root, fifth, fifth, root, root, third, third, fifth, fifth, root, root, fifth, fifth, root, root],
        [fifth, root, fifth, root, fifth, root, fifth, root, third, fifth, third, fifth, root, fifth, root, fifth],
        [[root, fifth], [root, fifth], [third, root], [third, root], [fifth, root], [fifth, root], [root, fifth], [root, fifth], [third, fifth], [third, fifth], [root, third], [root, third], [fifth, root], [fifth, root], [root, fifth], [root, fifth]],
        [root, fifth, root, fifth, third, fifth, third, fifth, root, fifth, root, fifth, third, root, fifth, root],
        [root, -999, fifth, -999, root, -999, third, -999, fifth, -999, root, -999, fifth, -999, root, fifth],
        [fifth, fifth, root, root, third, third, fifth, fifth, root, root, fifth, fifth, third, third, root, root],
        [root, third, fifth, root, fifth, third, root, fifth, root, third, fifth, root, third, fifth, root, fifth],
        [fifth, root, third, fifth, root, third, fifth, root, fifth, third, root, fifth, root, third, fifth, root],
        [[root, fifth], root, [third, fifth], third, [root, third], fifth, [root, fifth], root, [third, root], third, [fifth, root], fifth, [root, fifth], root, [third, fifth], root],
        [root, root, root, fifth, fifth, fifth, third, third, third, root, root, root, fifth, fifth, root, root],
      ],
      metal: [
        [root, root, fifth, root, root, third, root, root, fifth, root, root, third, root, root, fifth, root],
        [[root, fifth], root, [root, fifth], third, [root, fifth], root, [third, fifth], root, [root, fifth], third, [root, fifth], root, [third, root], fifth, [root, fifth], root],
        [root, root - 1, root, fifth, root, root - 1, root, third, fifth, root - 1, root, fifth, root, root - 1, root, fifth],
        [fifth, root, third, fifth, root, fifth, third, root, fifth, root, third, fifth, root, third, fifth, root],
        [root, -999, fifth, root, -999, third, root, -999, fifth, root, -999, third, fifth, -999, root, fifth],
        [root, root, root, root, fifth, fifth, fifth, fifth, third, third, third, third, root, root, fifth, root],
        [root, fifth, root, fifth, root, third, fifth, root, fifth, third, root, fifth, root, third, fifth, root],
        [[root, fifth], [root, fifth], third, third, [root, third], [root, third], fifth, fifth, [third, fifth], [third, fifth], root, root, [root, fifth], [root, fifth], third, root],
        [root, root - 1, root, root, fifth, root - 1, root, root, third, root - 1, root, root, fifth, root - 1, root, root],
        [fifth, third, root, fifth, third, root, fifth, root, third, fifth, root, third, fifth, root, fifth, root],
      ],
      reggae: [
        [root, -999, third, -999, fifth, -999, root, -999, third, -999, fifth, -999, root, -999, third, fifth],
        [-999, -999, [root, third, fifth], -999, -999, -999, [root, third, fifth], -999, -999, -999, [root, third, fifth], -999, -999, -999, [root, third, fifth], -999],
        [root, -999, -999, third, fifth, -999, -999, root, third, -999, -999, fifth, root, -999, -999, third],
        [-999, -999, fifth, -999, -999, -999, third, -999, -999, -999, root, -999, -999, -999, fifth, -999],
        [root, -999, third, fifth, -999, root, -999, fifth, third, -999, root, -999, fifth, -999, third, root],
        [-999, root, -999, third, -999, fifth, -999, root, -999, third, -999, fifth, -999, root, -999, third],
        [fifth, -999, -999, third, root, -999, -999, fifth, third, -999, -999, root, fifth, -999, -999, third],
        [-999, -999, [root, fifth], -999, -999, -999, [third, root], -999, -999, -999, [fifth, third], -999, -999, -999, [root, fifth], -999],
        [root, -999, fifth, -999, third, -999, -999, root, -999, fifth, -999, third, -999, -999, root, fifth],
        [third, -999, -999, fifth, -999, -999, root, -999, -999, third, -999, -999, fifth, -999, -999, root],
      ],
      ska: [
        [-999, -999, [root, third, fifth], -999, -999, -999, [root, third, fifth], -999, -999, -999, [root, third, fifth], -999, -999, -999, [root, third, fifth], -999],
        [-999, -999, [root, fifth], -999, -999, -999, [third, root], -999, -999, -999, [fifth, third], -999, -999, -999, [root, fifth], -999],
        [root, -999, [root, third, fifth], -999, third, -999, [root, third, fifth], -999, fifth, -999, [root, third, fifth], -999, root, -999, [root, third, fifth], -999],
        [-999, -999, fifth, -999, -999, -999, third, -999, -999, -999, root, -999, -999, -999, fifth, -999],
        [-999, root, [root, third, fifth], -999, -999, third, [root, third, fifth], -999, -999, fifth, [root, third, fifth], -999, -999, root, [root, third, fifth], -999],
        [root, -999, [third, fifth], -999, third, -999, [root, fifth], -999, fifth, -999, [root, third], -999, root, -999, [third, fifth], -999],
        [-999, -999, [root, third, fifth], third, -999, -999, [root, third, fifth], fifth, -999, -999, [root, third, fifth], root, -999, -999, [root, third, fifth], -999],
        [-999, fifth, [root, third, fifth], -999, -999, third, [root, third, fifth], -999, -999, root, [root, third, fifth], -999, -999, fifth, [root, third, fifth], -999],
        [root, -999, [root, fifth], -999, third, -999, [third, root], -999, fifth, -999, [fifth, third], -999, root, -999, [root, fifth], -999],
        [-999, -999, [root, third], -999, -999, -999, [third, fifth], -999, -999, -999, [fifth, root], -999, -999, -999, [root, third, fifth], -999],
      ],
      hiphop: [
        [root, -999, -999, third, -999, fifth, -999, -999, root, -999, third, -999, -999, fifth, -999, root],
        [fifth, -999, root, -999, -999, third, -999, fifth, -999, root, -999, -999, third, -999, fifth, -999],
        [root, third, -999, -999, fifth, -999, root, -999, -999, third, fifth, -999, -999, root, -999, fifth],
        [root, -999, fifth, -999, third, -999, -999, root, -999, fifth, -999, third, -999, -999, root, fifth],
        [third, -999, -999, fifth, root, -999, -999, third, fifth, -999, -999, root, third, -999, -999, fifth],
        [root, -999, third, fifth, -999, -999, root, third, -999, fifth, -999, -999, root, -999, third, fifth],
        [fifth, root, -999, -999, third, fifth, -999, -999, root, third, -999, -999, fifth, root, -999, third],
        [root, -999, -999, -999, fifth, -999, third, -999, -999, -999, root, -999, fifth, -999, -999, third],
        [third, fifth, -999, root, -999, -999, fifth, third, -999, root, -999, -999, third, fifth, -999, root],
        [root, -999, fifth, -999, -999, third, root, -999, -999, fifth, -999, third, -999, root, fifth, -999],
      ],
      default: [
        [root, third, fifth, third, root, fifth, third, root, fifth, third, root, fifth, third, root, third, fifth],
        [root, -999, third, -999, fifth, -999, third, -999, root, fifth, third, root, fifth, third, root, fifth],
        [root, fifth, third, root, third, fifth, root, fifth, third, root, fifth, third, root, fifth, third, root],
        [fifth, third, root, fifth, third, root, fifth, third, root, third, fifth, root, third, fifth, root, third],
        [root, second, third, fifth, third, second, root, fifth, root, third, fifth, third, root, fifth, third, root],
        [root, -999, fifth, third, root, -999, third, fifth, root, -999, fifth, third, root, -999, third, fifth],
        [third, fifth, root, third, fifth, root, third, fifth, root, fifth, third, root, fifth, third, root, fifth],
        [root, third, root, fifth, third, root, fifth, third, root, fifth, root, third, fifth, root, third, fifth],
        [fifth, root, fifth, third, root, fifth, root, third, fifth, root, fifth, third, root, fifth, root, third],
        [root, -999, -999, fifth, root, -999, third, -999, fifth, -999, -999, root, third, -999, fifth, root],
      ]
    };
  
    // Obtener perfil de melodía para aplicar restChance dinámicamente
    const melodyProfile = (window.AUTO_COMPOSER_MELODY_PROFILES || {})[genre];
    const dynamicRestChance = melodyProfile?.restChance || 0.25;
  
    const genrePatterns = genericPatterns[genre] || genericPatterns.default;
  
    // Variación progresiva: cambiar patrón cada 2 compases para más variedad
    const patternCycle = Math.floor(currentBar / 2);
    const patternIndex = (patternCycle + phrasePosition) % genrePatterns.length;
    const pattern = genrePatterns[patternIndex];
    let noteOrChord = pattern[step % pattern.length];
  
    // Aplicar restChance dinámico del perfil de melodía
    // Más silencios en géneros como minimal, ambient, gabber
    if (noteOrChord !== -999 && Math.random() < dynamicRestChance * 0.6) {
      // Probabilidad de convertir nota en silencio basada en perfil
      // Mantener notas en beats fuertes (0, 4, 8, 12)
      const isStrongBeat = step % 4 === 0;
      if (!isStrongBeat) {
        noteOrChord = -999;
      }
    }
  
    // Aplicar octaveJump ocasional para más variedad
    const octaveJump = melodyProfile?.octaveJump || 0.05;
    if (noteOrChord !== -999 && !Array.isArray(noteOrChord) && Math.random() < octaveJump) {
      noteOrChord = Math.random() < 0.5 ? noteOrChord + 12 : noteOrChord - 12;
      // Mantener en rango MIDI válido
      if (noteOrChord < 36) noteOrChord += 24;
      if (noteOrChord > 96) noteOrChord -= 24;
    }
  
    if (noteOrChord === -999) return null;
    if (Array.isArray(noteOrChord)) return noteOrChord;
    return noteOrChord;
  }

  window.getArrangementInstrumentMidi = getArrangementInstrumentMidi;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getArrangementInstrumentMidi cargado');
})();
