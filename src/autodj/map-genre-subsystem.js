/**
 * AUTO-MIGRATED: mapGenreForAutoDjSubsystem (Fase 3)
 */
(function() {
  'use strict';

  function mapGenreForAutoDjSubsystem(genreKey) {
    if (window.AutoDjRuntimeMonitor && typeof window.AutoDjRuntimeMonitor.mapGenreForAutoDjSubsystem === "function") {
      return window.AutoDjRuntimeMonitor.mapGenreForAutoDjSubsystem(genreKey);
    }
    const requested = String(genreKey || "mixed").toLowerCase();
    // Mapear CADA género a su vecino soportado más cercano (no "house" por defecto, que
    // causaba "cambio de género y cae en house"). band→rock, urbano→trap, mundo→ambient.
    const fallbackMap = {
      mixed: "techno", auto: "techno",
      pop: "rock", punk: "rock", metal: "rock", hardrock: "rock", funkrock: "rock",
      grunge: "rock", blues: "rock", jazz: "rock", reggae: "rock", ska: "rock",
      funk: "rock", soul: "rock", salsa: "rock", latin: "rock", bossanova: "rock",
      reggaeton: "trap", afrobeats: "trap", drill: "trap", hiphop: "trap",
      classical: "ambient", orchestral: "ambient", cinematic: "ambient", newage: "ambient", celtic: "ambient", medieval: "ambient", balkan: "ambient",
      world: "ambient", chillout: "ambient", arabic: "ambient", indian: "ambient", nativeamerican: "ambient",
      // ingravidez → ambient (sin entrada caía al último recurso "techno": theremin+
      // sawblade a tope + BPM 151; ver autodj-runtime-monitor.js, la copia VIVA).
      // orbita ya no debe caer a ambient: es la cara de club sideral, más cerca de goa/trance.
      ingravidez: "ambient", sueno: "ambient", orbita: "goa", palimpsesto: "ambient",
      deephouse: "house", techhouse: "house", psytrance: "goa", acid: "techno",
      minimal: "techno", gabber: "hardtechno", hardcore: "hardtechno", edm: "trance",
      synthwave: "trance", breakbeat: "dnb", dark: "industrial",
      drumandbass: "dnb", drum_and_bass: "dnb", "drum-and-bass": "dnb", hard_techno: "hardtechno",
    };
    // Misma regla que la copia viva (autodj-runtime-monitor.js): la lista de géneros
    // servibles se DERIVA de GENRE_PROFILES, y el perfil propio manda sobre el fallbackMap.
    // Con la lista escrita a mano, 19 de los 31 perfiles eran inalcanzables.
    const perfiles = window.AutoDJSubsystem && window.AutoDJSubsystem.GENRES;
    const soportados = (perfiles && typeof perfiles === "object" && Object.keys(perfiles).length)
      ? new Set(Object.keys(perfiles))
      : new Set([
        "house", "techno", "hardtechno", "trance", "goa", "industrial",
        "dnb", "dubstep", "trap", "ambient", "lofi", "rock"
      ]);
    if (soportados.has(requested)) return requested;
    // GÉNERO VIRTUAL (2026-08-25): órbita/sueño llegan aquí YA reescritos a 'ingravidez'
    // por el setter canónico, así que la fila `orbita: "goa"` —puesta a propósito porque
    // "órbita ya no debe caer a ambient: es la cara de club sideral"— era inalcanzable y
    // órbita usaba el subsistema de AMBIENT. Mismo helper que artistic-director.
    const claveVirtual = (typeof window.claveGeneroVirtual === "function")
      ? window.claveGeneroVirtual(fallbackMap, requested) : requested;
    const mapped = fallbackMap[claveVirtual] || fallbackMap[requested] || requested;
    if (soportados.has(mapped)) return mapped;
    return "techno";
  }

  window.mapGenreForAutoDjSubsystem = mapGenreForAutoDjSubsystem;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] mapGenreForAutoDjSubsystem cargado');
})();
