/**
 * AUTO-MIGRATED: applyAutoDjCleanClubDefaults (Fase 3)
 */
(function() {
  'use strict';

  function applyAutoDjCleanClubDefaults(force = false) {
    const safeSet = (id, value, min, max) => {
      // Por la tabla del motor cuando el ajuste está en ella (ver setControlValue en
      // reroll-song-variation.js): sin UI (motor de Node) empujar el slider no hacía nada.
      if (window.AjustesDelMotor && typeof window.setRangeValueWithInput === 'function' && window.AjustesDelMotor.ids().includes(id)) {
        const actualMotor = Number(window.AjustesDelMotor.valorActual(id));
        const objetivo = clamp(Number(value), min, max);
        if (!force && Number.isFinite(actualMotor) && Math.abs(actualMotor - objetivo) < 0.001) return false;
        window.setRangeValueWithInput(id, objetivo);
        return true;
      }
      const input = document.getElementById(id);
      if (!input) return false;
      const current = Number(input.value);
      const target = clamp(Number(value), min, max);
      if (!force && Number.isFinite(current) && Math.abs(current - target) < 0.001) return false;
      input.value = String(target);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    };
    const changed = {
      masterComp: false,
      masterFuzz: false,
      sidechain: false,
      tone: false,
    };
    // Perfil base estable para evitar dureza y bombeo excesivo al arrancar Auto DJ.
    changed.masterComp = safeSet("masterComp", Math.min(Number(state.masterComp) || 0.58, 0.62), 0, 1);
    changed.masterFuzz = safeSet("masterFuzz", Math.min(Number(state.masterFuzz) || 0.08, 0.12), 0, 1);
    changed.sidechain = safeSet("sidechain", Math.min(Number(state.sidechain) || 0.52, 0.34), 0, 1);
    const toneFloor = ["trance", "goa", "house", "techno", "hardtechno", "synthwave"].includes(String(state.autoComposerGenre || "").toLowerCase()) ? 0.4 : 0.3;
    const toneInput = document.getElementById("autoComposerToneAmount");
    if (toneInput) {
      const currentTone = clamp(Number(toneInput.value) || Number(state.autoComposerToneAmount) || 0.78, 0, 1);
      const nextTone = Math.max(currentTone, toneFloor);
      if (force || Math.abs(nextTone - currentTone) > 0.001) {
        toneInput.value = String(nextTone);
        toneInput.dispatchEvent(new Event("input", { bubbles: true }));
        changed.tone = true;
      }
    }
    return changed.masterComp || changed.masterFuzz || changed.sidechain || changed.tone;
  }

  window.applyAutoDjCleanClubDefaults = applyAutoDjCleanClubDefaults;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjCleanClubDefaults cargado');
})();
