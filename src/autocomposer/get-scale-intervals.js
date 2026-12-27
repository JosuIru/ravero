/**
 * AUTO-MIGRATED: getAutoComposerScaleIntervals (Fase 3)
 */
(function() {
  'use strict';

  function getAutoComposerScaleIntervals(profile) {
    // ENSAMBLE (06-10, src/mando/mando-companero.js): con otro Ravero máster en la sala, SU escala, en notas. Sin él, no existe.
    // Con la misma forma que daría la rama de aquí: una octava con «profile», tres (0..24) con una escala fija.
    const deLaSala = window.AlineacionExterna?.intervalos?.();
    if (Array.isArray(deLaSala) && deLaSala.length) {
      if (state.autoComposerScale === "profile") return deLaSala;
      return [0, 12, 24].flatMap((octava) => deLaSala.map((nota) => nota + octava)).filter((nota) => nota <= 24);
    }
    if (state.autoComposerScale === "profile") {
      if (Array.isArray(profile?.intervals) && profile.intervals.length) return profile.intervals;
      // SIN PERFIL NO SE DEVUELVE UN ACORDE (2026-09-04). Aquí había un `[0, 3, 7, 10]`
      // escrito a mano: cuatro notas, que no son una escala sino un acorde de séptima. Y
      // TREINTA Y CINCO sitios del motor llaman a esta función con `(null)` —sin perfil—,
      // así que en cuanto la canción usa la escala "profile" todos ellos cuantizan y juzgan
      // contra un arpegio. Medido en una sesión real de ambient: el mismo bajo daba 77 % de
      // notas "fuera" con esta lista, 30 % con la del perfil y 17 % con los grados
      // armónicos vivos. La diferencia no estaba en la música: estaba en contra qué se medía.
      //   Ahora, si no lo pasan, se busca el perfil; y si tampoco lo hay, se cae a una
      // ESCALA (menor natural, el mismo respaldo conservador que usa el resolvedor
      // canónico) — nunca a un acorde.
      // devuelve el comportamiento anterior.
      let propio = null;
      try {
        propio = (typeof window.getAutoComposerGenreProfile === 'function') ? window.getAutoComposerGenreProfile() : null;
      } catch (error) {
        if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'escala del perfil: leer el perfil del género');
      }
      if (Array.isArray(propio?.intervals) && propio.intervals.length) return propio.intervals;
      return (typeof gradosDeEscala === 'function')
        ? gradosDeEscala('minor', 'getAutoComposerScaleIntervals:profile')
        : (AUTO_COMPOSER_SCALE_MAP.minor || [0, 2, 3, 5, 7, 8, 10]);
    }
    // Usar cache para escalas fijas (no dependen del profile)
    const cacheKey = state.autoComposerScale;
    if (autoComposerScaleIntervalsCache.has(cacheKey)) {
      return autoComposerScaleIntervalsCache.get(cacheKey);
    }
    let result;
    if (state.autoComposerScale === "chromatic") {
      result = Array.from({ length: 25 }, (_, i) => i);
    } else {
      // Por clave canónica: "harmonicMinor" guardado con otra caja ya no se pierde
      // y deja de presentar menor natural como si fuera la escala viva.
      const base = (typeof gradosDeEscala === 'function')
        ? gradosDeEscala(state.autoComposerScale, 'getAutoComposerScaleIntervals')
        : (AUTO_COMPOSER_SCALE_MAP[state.autoComposerScale] || AUTO_COMPOSER_SCALE_MAP.minor);
      const intervals = [];
      for (let octave = 0; octave <= 2; octave += 1) {
        base.forEach((note) => intervals.push(note + octave * 12));
      }
      result = intervals.filter((v) => v >= 0 && v <= 24);
    }
    // Limitar tamaño del cache
    if (autoComposerScaleIntervalsCache.size > 20) autoComposerScaleIntervalsCache.clear();
    autoComposerScaleIntervalsCache.set(cacheKey, result);
    return result;
  }

  window.getAutoComposerScaleIntervals = getAutoComposerScaleIntervals;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerScaleIntervals cargado');
})();
