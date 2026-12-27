/**
 * AUTO-MIGRATED: setMasterCompression (Fase 3)
 */
(function() {
  'use strict';

  function setMasterCompression(amount) {
    // La versión canónica vive en MasterChain.setMasterCompression e incluye el
    // makeup gain que recupera nivel tras comprimir. Esta copia auto-migrada (Fase 3)
    // NO tenía makeup y pisaba el global → "mezcla floja" al mover el slider o cargar
    // preset. Delegamos siempre que MasterChain esté disponible (carga antes que este
    // módulo); la implementación local queda solo como fallback defensivo.
    if (window.MasterChain && typeof window.MasterChain.setMasterCompression === 'function') {
      window.MasterChain.setMasterCompression(amount);
      return;
    }

    if (!masterCompressor) return;

    // ====== FALLBACK: COMPRESOR MASTER sin makeup (solo si no hay MasterChain) ======
    const threshold = -18 + amount * 12; // -18dB a -6dB (más permisivo)
    const ratio = 1.2 + amount * 2;      // 1.2:1 a 3.2:1 (muy suave)
    const knee = 20 - amount * 6;        // Knee muy suave
    const attack = 0.020 - amount * 0.010; // 20ms a 10ms - transientes intactos
    const release = 0.20 + amount * 0.15;  // 200ms a 350ms - release muy musical

    masterCompressor.threshold.value = threshold;
    masterCompressor.knee.value = Math.max(8, knee);
    masterCompressor.ratio.value = ratio;
    masterCompressor.attack.value = Math.max(0.005, attack);
    masterCompressor.release.value = release;
  }

  window.setMasterCompression = setMasterCompression;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setMasterCompression cargado');
})();
