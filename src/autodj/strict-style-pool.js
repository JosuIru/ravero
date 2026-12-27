/**
 * AUTO-MIGRATED: getAutoDjStrictStylePool (Fase 3)
 */
(function() {
  'use strict';

  function getAutoDjStrictStylePool(genreKey, pool = []) {
    const source = Array.isArray(pool) ? pool.filter(Boolean) : [];
    if (!source.length) return source;
    const families = {
      industrial: ["industrial", "ritualDrone", "hardTechno"],
      house: ["house", "ambient"],
      techno: ["hardTechno", "industrial", "acidGoa"],
      hardtechno: ["hardTechno", "industrial"],
      trance: ["goa", "acidGoa"],
      goa: ["goa", "acidGoa"],
      // +breakbeat: el pool real de dnb es ["hardTechno","breakbeat"] y esta lista blanca
      // dejaba fuera justo el preset que da el carácter de break —que ES el género—, así que
      // en modo fidelidad estricta quedaba UN solo estilo y la rotación no rotaba nada:
      // siempre el BPM, swing, sidechain y patrones de hard techno. ("dark" no es clave de
      // STYLE_PRESETS; se queda porque es inerte, pero no cuenta como opción.)
      drumandbass: ["hardTechno", "breakbeat", "industrial", "dark"],
      trap: ["trap", "dark", "industrial", "ritualDrone"],
      // +breakbeat: mismo caso que dnb — su pool real también es ["hardTechno","breakbeat"]
      // y el filtro lo dejaba con un único preset, el mismo que dnb. Dos géneros distintos
      // rotando siempre al mismo sitio.
      dubstep: ["hardTechno", "breakbeat", "dark", "ritualDrone", "industrial"],
      lofi: ["ambient", "house"],
      ambient: ["ambient"],
      dark: ["dark", "ritualDrone", "industrial", "ambient"],
      rock: ["rock", "punk"],
      punk: ["punk", "rock"],
      reggae: ["reggae", "ska"],
      ska: ["ska", "reggae", "rock"],
      pop: ["house", "rock", "ambient"],
      reggaeton: ["reggae", "house", "trap"],
      afrobeats: ["reggae", "house", "ambient"],
      metal: ["rock", "punk", "industrial", "hardTechno"],
      synthwave: ["ambient", "goa", "house"],
      drill: ["trap", "dark", "industrial"],
      mixed: source,
    };
    const allowed = families[String(genreKey || "mixed")] || [];
    if (!allowed.length) return source;
    const filtered = source.filter((styleKey) => allowed.includes(styleKey));
    return filtered.length ? filtered : source;
  }

  window.getAutoDjStrictStylePool = getAutoDjStrictStylePool;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoDjStrictStylePool cargado');
})();
