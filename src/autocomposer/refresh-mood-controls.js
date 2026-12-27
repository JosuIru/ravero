/**
 * AUTO-MIGRATED: refreshAutoComposerMoodControls (Fase 3)
 */
(function() {
  'use strict';

  function refreshAutoComposerMoodControls() {
    const happyInput = document.getElementById("autoComposerMoodHappy");
    const brightInput = document.getElementById("autoComposerMoodBright");
    const aggroInput = document.getElementById("autoComposerMoodAggro");
    const melodicInput = document.getElementById("autoComposerMoodMelodic");
    const energyInput = document.getElementById("autoComposerMoodEnergy");
    const spaceInput = document.getElementById("autoComposerMoodSpace");
  
    if (happyInput) happyInput.value = String(state.autoComposerMoodHappy);
    if (brightInput) brightInput.value = String(state.autoComposerMoodBright);
    if (aggroInput) aggroInput.value = String(state.autoComposerMoodAggro);
    if (melodicInput) melodicInput.value = String(state.autoComposerMoodMelodic);
    if (energyInput) energyInput.value = String(state.autoComposerMoodEnergy);
    if (spaceInput) spaceInput.value = String(state.autoComposerMoodSpace);
  }

  window.refreshAutoComposerMoodControls = refreshAutoComposerMoodControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshAutoComposerMoodControls cargado');
})();
