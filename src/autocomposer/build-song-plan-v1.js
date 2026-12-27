/**
 * AUTO-MIGRATED: buildAutoComposerSongPlanV1 (Fase 3)
 */
(function() {
  'use strict';

  function buildAutoComposerSongPlanV1(plan, options = {}) {
    if (!plan || !Array.isArray(plan.sections) || !Array.isArray(plan.offsets)) return null;
    const songForm = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(options.songForm) ? options.songForm : "auto";
    const genreKey = Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, options.genreKey) ? options.genreKey : "mixed";
    const familyOffsets = { A: 0, B: 5, C: 7, D: 3 };
    if (genreKey === "reggae" || genreKey === "ska") {
      familyOffsets.B = 7;
      familyOffsets.C = 5;
    } else if (genreKey === "metal" || genreKey === "drill") {
      familyOffsets.B = 3;
      familyOffsets.C = 7;
      familyOffsets.D = 1;
    } else if (genreKey === "pop" || genreKey === "afrobeats") {
      familyOffsets.B = 5;
      familyOffsets.C = 9;
    }
    const totalBarsResolved = resolveAutoComposerLongFormBars(
      Math.max(1, Number(plan.totalBars) || 64),
      songForm,
      state.bpm,
    );
    state.autoComposerLongFormBars = totalBarsResolved;
    const goals = plan.sections.map((section, index) => {
      const sectionName = String(section?.name || "Loop");
      const sectionKey = getAutoComposerSectionKey(sectionName);
      const target = AUTO_DJ_SONG_PLANNER_SECTION_TARGETS[sectionKey] || AUTO_DJ_SONG_PLANNER_SECTION_TARGETS.loop;
      const family = getAutoComposerMotifFamilyKey(songForm, sectionKey, sectionName);
      return {
        index,
        startBar: Math.max(0, Number(plan.offsets[index]) || 0),
        bars: Math.max(1, Number(section?.bars) || 1),
        sectionName,
        sectionKey,
        family,
        familyOffset: Number(familyOffsets[family] || 0),
        ...target,
      };
    });
    const primaryGoal = goals.find((goal) => goal.sectionKey === "chorus" || goal.sectionKey === "drop")
      || goals.find((goal) => goal.sectionKey === "verse")
      || goals[0]
      || null;
    return {
      version: 1,
      createdAtCycle: Number(state.autoComposerCycleCounter) || 0,
      totalBars: totalBarsResolved,
      songForm,
      genreKey,
      goals,
      primaryFamily: primaryGoal?.family || "A",
      familyOffsets,
    };
  }

  window.buildAutoComposerSongPlanV1 = buildAutoComposerSongPlanV1;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] buildAutoComposerSongPlanV1 cargado');
})();
