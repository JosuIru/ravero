/**
 * POLÍTICA DE GÉNEROS DEL MODO MÓVIL HONESTO — qué géneros NO deben entrar en
 * la rotación del AutoDJ cuando HONEST_MOBILE_MODE está activo.
 *
 * El modo honesto (móvil de gama baja) recorta lo que ese hardware no puede
 * pagar: reverb de convolución fuera, capas siempre-on de ambiente/drone/
 * psicoacústica fuera (audio-engine-lite), synth-only en electrónicos. La
 * mayoría de géneros sobreviven bien a esa dieta; unos pocos NO, porque su
 * identidad ES precisamente lo recortado:
 *
 *   - classical/orchestral/cinematic/newage → viven del espacio de la
 *     convolución; sin ella suenan a "juguete seco".
 *   - ambient/ingravidez/sueno/orbita → viven de las capas de atmósfera/
 *     drone/psicoacústica que el motor lite apaga; quedan destripados.
 *
 * Cuando el AutoDJ rota al azar y cae en uno de estos, el usuario oye "un
 * género roto/pobre" sin saber por qué. Este filtro los saca de la ROTACIÓN
 * AUTOMÁTICA en honesto; la selección MANUAL no se toca (si el usuario pide
 * "sueño" explícitamente, lo tiene, degradado pero suyo).
 *
 * Seguridad: si el flag honesto no está activo, o el filtrado dejara el pool
 * vacío, se devuelve el pool original — nunca puede romper la rotación.
 * Opt-out para A/B desde el móvil: ?honestpool=0 → window.HONEST_GENRE_POOL_FILTER = false.
 */
(function () {
  'use strict';

  const HONEST_MODE_GENRE_BLOCKLIST = new Set([
    'classical', 'orchestral', 'cinematic', 'newage',
    'ambient', 'ingravidez', 'sueno', 'orbita',
  ]);

  function isHonestGenrePoolFilterActive() {
    return window.HONEST_MOBILE_MODE === true
      && window.HONEST_GENRE_POOL_FILTER !== false;
  }

  /**
   * Filtra un pool de candidatos de rotación según la política del modo honesto.
   * Devuelve el pool ORIGINAL si el filtro no aplica o si dejaría el pool vacío.
   * @param {string[]} genrePool
   * @returns {string[]}
   */
  function filterGenresForHonestMode(genrePool) {
    if (!Array.isArray(genrePool) || genrePool.length === 0) return genrePool;
    if (!isHonestGenrePoolFilterActive()) return genrePool;
    const filteredPool = genrePool.filter(
      (genreKey) => !HONEST_MODE_GENRE_BLOCKLIST.has(String(genreKey).toLowerCase()),
    );
    return filteredPool.length > 0 ? filteredPool : genrePool;
  }

  window.HONEST_MODE_GENRE_BLOCKLIST = HONEST_MODE_GENRE_BLOCKLIST;
  window.filterGenresForHonestMode = filterGenresForHonestMode;
})();
