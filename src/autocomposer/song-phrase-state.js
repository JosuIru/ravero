/**
 * AUTO-MIGRATED: getAutoComposerSongPhraseState (Fase 3)
 */
(function() {
  'use strict';

  function getAutoComposerSongPhraseState(songPlanState, options = {}) {
    if (!songPlanState || !songPlanState.goal) return null;
    const phraseUnitBars = Math.max(1, Math.round(Number(options.phraseUnitBars) || Number(state.autoComposerBars) || 4));
    const phrasePattern = getAutoComposerSongPhrasePattern(
      options.songForm || state.autoComposerSongForm,
      options.genreKey || state.autoComposerGenre,
    );
    const phraseIndex = Math.floor(Math.max(0, Number(songPlanState.barInSong) || 0) / phraseUnitBars);
    const baseSlot = phrasePattern[phraseIndex % phrasePattern.length] || "A";
    if (!state.autoComposerPhraseSlotMemory || typeof state.autoComposerPhraseSlotMemory !== "object") {
      state.autoComposerPhraseSlotMemory = {};
    }
    const memory = state.autoComposerPhraseSlotMemory;
    const memoryKey = `${Math.max(0, Number(songPlanState.cycleIndex) || 0)}:${phraseIndex}`;
    const slotChoices = ["A", "B", "C", "D"];
    let slot = memory[memoryKey];
    if (!slotChoices.includes(slot)) {
      slot = baseSlot;
      const songwriterMode = state.autoComposerSongwriterMode !== false;
      const stableMode = Boolean(state.autoComposerStableSoundLock || state.autoComposerUltraStableMode);
      const adaptiveNovelty = clamp(
        0.16
        + (1 - clamp(Number(state.autoComposerStability) || 0.72, 0, 1)) * 0.28
        + clamp(Number(state.autoComposerIntensity) || 0.55, 0, 1) * 0.22
        + clamp(Number(state.autoComposerMelody) || 0.62, 0, 1) * 0.18,
        0.06,
        0.86,
      );
      const userNovelty = clamp(Number(state.autoComposerMelodyNovelty) || 0.42, 0, 1);
      const novelty = clamp(adaptiveNovelty * 0.35 + userNovelty * 0.65, 0.02, 0.95);
      if (songwriterMode && !stableMode && phraseIndex > 0) {
        // Variación determinista por frase para evitar loops melódicos idénticos.
        const hashSeed = `${memoryKey}:${options.genreKey || state.autoComposerGenre}:${options.songForm || state.autoComposerSongForm}`;
        let hash = 0;
        for (let i = 0; i < hashSeed.length; i += 1) {
          hash = ((hash << 5) - hash + hashSeed.charCodeAt(i)) | 0;
        }
        const rand = Math.abs((Math.sin(hash) * 10000) % 1);
        if (rand < novelty) {
          const baseIdx = Math.max(0, slotChoices.indexOf(baseSlot));
          const dir = ((hash >>> 1) & 1) === 0 ? 1 : -1;
          slot = slotChoices[(baseIdx + dir + slotChoices.length) % slotChoices.length] || baseSlot;
        }
      }
      memory[memoryKey] = slot;
      const keys = Object.keys(memory);
      if (keys.length > 512) {
        keys.sort((a, b) => {
          const [ca, pa] = a.split(":").map((v) => Number(v) || 0);
          const [cb, pb] = b.split(":").map((v) => Number(v) || 0);
          if (ca !== cb) return ca - cb;
          return pa - pb;
        });
        const removeCount = keys.length - 384;
        for (let i = 0; i < removeCount; i += 1) delete memory[keys[i]];
      }
    }
    return {
      slot,
      phraseIndex,
      phraseUnitBars,
      pattern: phrasePattern,
    };
  }

  window.getAutoComposerSongPhraseState = getAutoComposerSongPhraseState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerSongPhraseState cargado');
})();
