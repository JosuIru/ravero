/**
 * AUTO-MIGRATED: applySectionFx (Fase 3)
 */
(function() {
  'use strict';

  // ⚠️ OBSOLETO — SUSTITUIDO POR section-filter-sweep.js (marcado 2026-08-25).
  // Nadie llama a esta función: sus dos únicas menciones en el repo son comentarios de
  // create-audio-graph.js y section-filter-sweep.js explicando POR QUÉ se reemplazó.
  // Motivo: mueve efectos escribiendo en CONTROLES del DOM, y dos de los cinco no
  // existen (#masterFilterFreq y #driveSlider), así que el filtro y el drive de sección
  // nunca se aplicaban — el barrido de filtro por sección se hace ahora sobre el nodo de
  // audio directamente. Se conserva por si alguna ruta externa la invoca vía window,
  // pero NO revivirla: la vía buena es el sweep. Si se borra algún día, comprobar antes
  // que window.applySectionFx no se use desde consola/presets.
  function applySectionFx(section) {
    const profile = getSectionFxProfile(section);
    if (!profile) return;
  
    // Aplicar filtro si existe el control
    const filterFreq = document.getElementById('masterFilterFreq');
    if (filterFreq) {
      filterFreq.value = profile.filter.frequency;
      filterFreq.dispatchEvent(new Event('input', { bubbles: true }));
    }
  
    // Aplicar reverb
    const reverbWet = document.getElementById('freeverbWet');
    if (reverbWet) {
      reverbWet.value = profile.reverb.wet;
      reverbWet.dispatchEvent(new Event('input', { bubbles: true }));
    }
  
    const reverbRoom = document.getElementById('freeverbRoomSize');
    if (reverbRoom) {
      reverbRoom.value = profile.reverb.roomSize;
      reverbRoom.dispatchEvent(new Event('input', { bubbles: true }));
    }
  
    // Aplicar delay
    const delayWet = document.getElementById('delayMix');
    if (delayWet) {
      delayWet.value = profile.delay.wet;
      delayWet.dispatchEvent(new Event('input', { bubbles: true }));
    }
  
    // Aplicar drive
    const driveCtrl = document.getElementById('driveSlider');
    if (driveCtrl) {
      driveCtrl.value = profile.drive * 30; // Escalar a rango del slider
      driveCtrl.dispatchEvent(new Event('input', { bubbles: true }));
    }
  
    console.log(`[SectionFX] Aplicado perfil de efectos para: ${section}`);
  }

  window.applySectionFx = applySectionFx;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applySectionFx cargado');
})();
