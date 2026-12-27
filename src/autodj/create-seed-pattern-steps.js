/**
 * AUTO-MIGRATED: createAutoDjSeedPatternSteps (Fase 3)
 */
(function() {
  'use strict';

  function createAutoDjSeedPatternSteps(trackId, intensity = 0.58) {
    const safeIntensity = clamp(Number(intensity) || 0.58, 0, 1);
    const lower = String(trackId || "").toLowerCase();
    const genre = String(state.autoComposerGenre || "").toLowerCase();
    const steps = Array.from({ length: STEPS }, () => 0);
    const accentVelocity = Math.round(78 + safeIntensity * 26);
    const supportVelocity = Math.round(66 + safeIntensity * 20);
  
    if (/(bass|sub|808)/.test(lower)) {
      [0, 4, 8, 12].forEach((idx, hitIndex) => {
        const offsets = [0, 0, -2, 0];
        steps[idx] = buildAutoDjSeedNoteStep(offsets[hitIndex % offsets.length], accentVelocity + 6, hitIndex % 2 === 0 ? 2 : 1);
      });
      if (safeIntensity >= 0.6) {
        steps[10] = buildAutoDjSeedNoteStep(-5, supportVelocity, 1);
      }
      return steps;
    }
  
    if (/(chord|keys|piano)/.test(lower)) {
      [0, 4, 8, 12].forEach((idx, chordIndex) => {
        const offsets = [0, 3, 7, 5];
        steps[idx] = buildAutoDjSeedNoteStep(offsets[chordIndex % offsets.length], accentVelocity, 2);
      });
      return steps;
    }
  
    if (/(pad|string|ambient|choir)/.test(lower)) {
      [0, 8].forEach((idx, padIndex) => {
        const offsets = [0, 5];
        steps[idx] = buildAutoDjSeedNoteStep(offsets[padIndex % offsets.length], supportVelocity, 4);
      });
      return steps;
    }
  
    if (/(guitar_lead|lead_guitar|solo_guitar)/.test(lower)) {
      const rockLeadStarts = /(rock|punk|metal|hardrock)/.test(genre)
        ? [0, 2, 4, 6, 8, 10, 12, 14]
        : [0, 4, 8, 12];
      const leadOffsets = /(rock|punk|metal|hardrock)/.test(genre)
        ? [0, 2, 5, 7, 5, 3, 2, 0]
        : [0, 2, 5, 3];
      rockLeadStarts.forEach((idx, noteIndex) => {
        const isAccent = idx % 4 === 0;
        steps[idx] = buildAutoDjSeedNoteStep(
          leadOffsets[noteIndex % leadOffsets.length],
          isAccent ? accentVelocity + 6 : supportVelocity + 4,
          isAccent ? 2 : 1,
        );
      });
      return steps;
    }
  
    if (/(guitar_rhythm|rhythm_guitar|guitar_chord)/.test(lower)) {
      const rhythmStarts = /(rock|punk|metal|hardrock)/.test(genre)
        ? [0, 2, 4, 6, 8, 10, 12, 14]
        : [0, 4, 8, 12];
      const rhythmOffsets = [0, 0, 5, 3, 7, 5, 0, 3];
      rhythmStarts.forEach((idx, chordIndex) => {
        const isAnchor = idx % 4 === 0;
        steps[idx] = buildAutoDjSeedNoteStep(
          rhythmOffsets[chordIndex % rhythmOffsets.length],
          isAnchor ? accentVelocity : supportVelocity,
          /(punk|metal)/.test(genre) ? 1 : (isAnchor ? 2 : 1),
        );
      });
      return steps;
    }
  
    if (/(melody|lead|arp|pluck|instrument|synth)/.test(lower)) {
      const motif = [0, 2, 5, 3];
      [0, 4, 8, 12].forEach((idx, motifIndex) => {
        steps[idx] = buildAutoDjSeedNoteStep(motif[motifIndex % motif.length], accentVelocity + (motifIndex === 2 ? 8 : 0), motifIndex % 2 === 0 ? 1 : 2);
      });
      if (safeIntensity >= 0.66) {
        steps[14] = buildAutoDjSeedNoteStep(7, supportVelocity, 1);
      }
      return steps;
    }
  
    [0, 8].forEach((idx) => {
      steps[idx] = buildAutoDjSeedNoteStep(0, accentVelocity, 2);
    });
    return steps;
  }

  window.createAutoDjSeedPatternSteps = createAutoDjSeedPatternSteps;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] createAutoDjSeedPatternSteps cargado');
})();
