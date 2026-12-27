/**
 * AUTO-MIGRATED: isGuideObjectiveDone (Fase 3)
 */
(function() {
  'use strict';

  function isGuideObjectiveDone(key, guide) {
    if (key === "style") return state.currentStyleLabel === styleLabelFromKey(guide.styleKey);
    if (key === "play") return state.playing;
    if (key === "kick_boom_mid") return state.kickBoom >= (state.guideExpertMode ? 0.78 : 0.65);
    if (key === "reactor_x_mid") return state.reactorX >= (state.guideExpertMode ? 0.72 : 0.55);
    if (key === "macro_recorded") return state.reactorMacro.filter(Boolean).length >= (state.guideExpertMode ? 6 : 3);
    if (key === "kick_sub_extreme") return state.kickTune <= (state.guideExpertMode ? -14 : -10) && state.kickBoom >= (state.guideExpertMode ? 0.9 : 0.8);
    if (key === "sidechain_high") return state.sidechain >= (state.guideExpertMode ? 0.78 : 0.65);
    if (key === "reactor_hit") return Date.now() - state.lastReactorHitAt < (state.guideExpertMode ? 2200 : 4000);
    if (key === "arp_on") return state.arpRate !== "off";
    if (key === "chord_on") return state.chordMode !== "off";
    if (key === "ring_mid") return state.instrumentRing >= (state.guideExpertMode ? 0.48 : 0.35);
    if (key === "sonify_mapped") return state.lastSonifyPatchAt > 0;
    if (key === "bpm_low") return state.bpm <= (state.guideExpertMode ? 102 : 118);
    if (key === "reverb_high") return state.instrumentReverb >= (state.guideExpertMode ? 0.58 : 0.45);
    if (key === "disperse_high") return state.instrumentDisperse >= (state.guideExpertMode ? 0.6 : 0.45);
    if (key === "drone_on") return Boolean(sonifyDroneOsc);
    if (key === "lock_kick_bass") {
      return state.guideExpertMode
        ? state.lockedTracks.has("kick") && state.lockedTracks.has("bass") && state.lockedTracks.has("snare")
        : state.lockedTracks.has("kick") && state.lockedTracks.has("bass");
    }
    if (key === "evolve_on") return state.reactorEvolveEnabled && (!state.guideExpertMode || state.reactorEvolveBars <= 2);
    if (key === "latch_on") return state.reactorLatch;
    return false;
  }

  window.isGuideObjectiveDone = isGuideObjectiveDone;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] isGuideObjectiveDone cargado');
})();
