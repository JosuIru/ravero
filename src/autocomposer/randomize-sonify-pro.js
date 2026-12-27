/**
 * AUTO-MIGRATED: randomizeSonifyPro (Fase 3)
 */
(function() {
  'use strict';

  function randomizeSonifyPro() {
    if (sonifyPaused) {
      updateSonifyInfo("Lab Sonico en pausa. Quita Pause para random.");
      return;
    }
    const materials = ["metal", "glass", "wood", "stone", "plasma"];
    const pickA = materials[Math.floor(Math.random() * materials.length)];   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): botón de aleatorizar Sonify Pro
    const pickB = Math.random() < 0.6 ? materials[Math.floor(Math.random() * materials.length)] : "none";
    const morph = pickB === "none" ? 0 : Math.random();
    const vibe = 0.2 + Math.random() * 0.8;
    const macro = 0.25 + Math.random() * 0.75;
    const hue = Math.floor(Math.random() * 360);
    const sat = 60 + Math.floor(Math.random() * 40);
    const light = 40 + Math.floor(Math.random() * 30);
    const color = `hsl(${hue} ${sat}% ${light}%)`;
  
    setElementValue("sonifyColor", hslStringToHex(color));
    setElementValue("sonifyMaterial", pickA);
    setElementValue("sonifyMaterialB", pickB);
    setElementValue("sonifyMorph", String(morph));
    setElementValue("sonifyVibe", String(vibe));
    setElementValue("sonifyMacro", String(macro));
    mapMatterToSound({ force: true });
  }

  window.randomizeSonifyPro = randomizeSonifyPro;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] randomizeSonifyPro cargado');
})();
