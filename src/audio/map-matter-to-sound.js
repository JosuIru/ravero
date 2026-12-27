/**
 * AUTO-MIGRATED: mapMatterToSound (Fase 3)
 */
(function() {
  'use strict';

  function mapMatterToSound(options = {}) {
    const force = options.force === true;
    if (sonifyPaused) {
      updateSonifyInfo("Lab Sonico en pausa. Quita Pause para mapear.");
      return;
    }
    if (sonifyHardMuted && !force) {
      updateSonifyInfo("Lab Sonico en mute duro. Pulsa Mapear/Random/Drone para activarlo.");
      return;
    }
    if (force && sonifyHardMuted) {
      sonifyHardMuted = false;
      setSonifyInstrumentMute(false, true);
    }
    const color = document.getElementById("sonifyColor").value;
    const material = document.getElementById("sonifyMaterial").value;
    const materialB = document.getElementById("sonifyMaterialB").value;
    const morph = Number(document.getElementById("sonifyMorph").value);
    const macro = Number(document.getElementById("sonifyMacro").value);
    const vibe = Number(document.getElementById("sonifyVibe").value);
    const patch = deriveSonifyPatch(color, material, vibe, materialB, morph, macro);
    applySonifyPatch(patch);
    state.lastSonifyPatchAt = Date.now();
    const blendInfo = patch.materialB === "none" ? patch.materialA : `${patch.materialA}+${patch.materialB} (${Math.round(patch.morph * 100)}%)`;
    updateSonifyInfo(`Mapeado: ${blendInfo} + ${patch.hueName} (${patch.hue}°) -> ${patch.instrumentPreset} oct ${patch.instrumentOctave}, BPM ${patch.bpm}, base ${Math.round(sonifyBaseFrequency)}Hz`);
    refreshTutorialStepGate();
  }

  window.mapMatterToSound = mapMatterToSound;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] mapMatterToSound cargado');
})();
