/**
 * AUTO-MIGRATED: getAutoDjSimpleGenreDefaultBpm (Fase 3)
 */
(function() {
  'use strict';

  function getAutoDjSimpleGenreDefaultBpm(genre) {
    const map = {
      house: 124,
      techno: 130,
      hardtechno: 145,
      trance: 138,
      drumandbass: 174,
      trap: 140,
      lofi: 86,
      ambient: 76,
      reggaeton: 95,
      synthwave: 112,
      rock: 120,
      metal: 150,
      ska: 135,   // ska es rápido (skank a contratiempo); el promedio de GENRE_TEMPOS daba 108 (lento)
      pop: 122,   // pop moderno ~120-128; el promedio daba 110 (lento)
      salsa: 108, // antes ~99 (promedio) = "lento"; sube un punto sin llegar al 180+ frenético
      latin: 104,
      bossanova: 132, // bossa va en tempo doble sentido; 128-138 da el balanceo vivo (antes lento)
      mixed: 120,
    };
    const key = String(genre || "mixed");
    if (Object.prototype.hasOwnProperty.call(map, key)) return map[key];
    const tempo = (typeof window.rangoTempoDelGenero === "function")
      ? window.rangoTempoDelGenero(key)
      : AUTO_COMPOSER_GENRE_TEMPOS[key];
    if (tempo && Number.isFinite(tempo.min) && Number.isFinite(tempo.max)) {
      return Math.round((Number(tempo.min) + Number(tempo.max)) / 2);
    }
    return 120;
  }

  window.getAutoDjSimpleGenreDefaultBpm = getAutoDjSimpleGenreDefaultBpm;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoDjSimpleGenreDefaultBpm cargado');
})();
