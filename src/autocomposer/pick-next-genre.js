/**
 * AUTO-MIGRATED: pickNextAutoComposerGenre (Fase 3)
 */
(function() {
  'use strict';

  function pickNextAutoComposerGenre(currentGenre = state.autoComposerGenre) {
    // Si el género está bloqueado manualmente, no cambiar
    if (state.autoComposerGenreManualLock) {
      return currentGenre;
    }
  
    const current = String(currentGenre || "mixed").toLowerCase();
  
    // Obtener géneros compatibles para una transición suave. En modo honesto
    // (móvil de gama baja) se filtran los géneros que esa dieta deja rotos
    // (ver src/config/honest-mode-genre-policy.js).
    // SORPRESA DEL TIMÓN (plan de sesiones S3): con el eje alto, a veces la rotación se salta la vecindad
    // y elige de todo el catálogo. La tirada solo se hace con el eje movido: con el timón neutro, el
    // sorteo consume los mismos números de siempre.
    const saltoLejos = window.Timon && typeof window.Timon.probabilidadDeSaltoLejos === 'function' ? window.Timon.probabilidadDeSaltoLejos() : 0;
    const vecindad = saltoLejos > 0 && Math.random() < saltoLejos ? null : AUTO_COMPOSER_GENRE_TRANSITIONS[current];   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): rotación de la SESIÓN, no de la canción: con semilla la repite SemillaDeSesion
    let compatibleGenres = window.filterGenresForHonestMode(
      vecindad || AUTO_COMPOSER_ALL_GENRES
    );
    // SESIÓN DE DJ (2026-09-08): con sesión activa, la rotación se queda dentro del pool del
    // tramo (warmup / prime / closing) — con vecindad si la hay, y si no, el pool entero.
    // El guion de una sesión con nombre (guion-de-sesion.js) manda por encima del plan de sesión por minutos.
    const poolDelGuion = (window.GuionDeSesion && typeof window.GuionDeSesion.poolActivo === 'function') ? window.GuionDeSesion.poolActivo() : null;
    const poolDeSesion = poolDelGuion || ((window.PlanDeSesion && typeof window.PlanDeSesion.poolActivo === 'function') ? window.PlanDeSesion.poolActivo() : null);
    if (Array.isArray(poolDeSesion) && poolDeSesion.length) {
      const dentro = compatibleGenres.filter((g) => poolDeSesion.includes(g));
      // Con menos de dos vecinos dentro del pool, el pool entero: en el closing, reggae solo vecinaba con ambient.
      compatibleGenres = dentro.length >= 2 ? dentro : window.filterGenresForHonestMode(poolDeSesion);
    }
  
    // Filtrar géneros que ya se usaron recientemente
    const recentGenres = new Set(autoComposerGenreHistory);
    const availableGenres = compatibleGenres.filter(genre =>
      !recentGenres.has(genre) && genre !== current
    );
  
    // Si no hay géneros disponibles (todos usados recientemente), usar todos los compatibles
    const genrePool = availableGenres.length > 0 ? availableGenres : compatibleGenres.filter(g => g !== current);
  
    // Si aún no hay opciones, seleccionar de todos los géneros (también filtrados
    // por la política honesta: este fallback era la puerta de atrás del pool).
    const finalPool = genrePool.length > 0
      ? genrePool
      : window.filterGenresForHonestMode(AUTO_COMPOSER_ALL_GENRES).filter(g => g !== current);
  
    // Seleccionar un género del pool: al azar, inclinado por el timón (orgánico ↔ máquina) y por lo que el
    // oyente ha enseñado saltando o dejando sonar (gusto-del-oyente.js). Sin ninguno de los dos, uniforme.
    const pesoDe = (genero) => (window.Timon && typeof window.Timon.pesoDeGenero === 'function' ? window.Timon.pesoDeGenero(genero) : 1)
      * (window.GustoDelOyente && typeof window.GustoDelOyente.pesoDeGenero === 'function' ? window.GustoDelOyente.pesoDeGenero(genero) : 1);
    const inclinado = finalPool.some((genero) => Math.abs(pesoDe(genero) - 1) > 0.01);
    const selectedGenre = (inclinado && window.Timon && typeof window.Timon.elegirConPeso === 'function'
      ? window.Timon.elegirConPeso(finalPool, pesoDe)
      : finalPool[Math.floor(Math.random() * finalPool.length)]) || "house";
  
    // Actualizar historial
    autoComposerGenreHistory.push(selectedGenre);
    if (autoComposerGenreHistory.length > AUTO_COMPOSER_GENRE_HISTORY_SIZE) {
      autoComposerGenreHistory.shift();
    }
  
    autoDjLog(` Transición de género: ${current} -> ${selectedGenre}`);
    return selectedGenre;
  }

  window.pickNextAutoComposerGenre = pickNextAutoComposerGenre;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] pickNextAutoComposerGenre cargado');
})();
