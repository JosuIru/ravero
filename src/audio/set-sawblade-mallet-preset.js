/**
 * AUTO-MIGRATED: setSawBladeMalletPreset (Fase 3)
 */
(function() {
  'use strict';

  function setSawBladeMalletPreset(presetKey) {
    const key = SAW_MALLET_PRESETS[presetKey] ? presetKey : "custom";
    sawBladeState.malletPreset = key;
    if (key !== "custom") {
      const preset = SAW_MALLET_PRESETS[key];
      sawBladeState.malletSensitivity = preset.sensitivity;
      sawBladeState.malletRollHits = preset.roll;
      sawBladeState.malletHardness = preset.hardness;
      const sens = document.getElementById("sawbladeMalletSensitivity");
      const roll = document.getElementById("sawbladeRoll");
      const hard = document.getElementById("sawbladeHardness");
      if (sens) sens.value = String(sawBladeState.malletSensitivity);
      if (roll) roll.value = String(sawBladeState.malletRollHits);
      if (hard) hard.value = String(sawBladeState.malletHardness);
    }
    refreshSawBladeMalletPresetSelect();
  }

  window.setSawBladeMalletPreset = setSawBladeMalletPreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setSawBladeMalletPreset cargado');
})();
