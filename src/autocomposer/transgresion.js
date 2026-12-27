/**
 * TRANSGRESIÓN PRESUPUESTADA — la expectativa rota UNA vez, en el sitio justo.
 * ============================================================================
 * (2026-09-01, plan de sorpresa artística). El motor ya sabe CREAR expectativa:
 * la semicadencia formal deja el verso abierto en V pidiendo el estribillo
 * (bandCadenceOffsetAtBar), el estribillo cierra V→I, el chord-moment pisa la
 * submediante en el clímax y el evento único calla la banda una vez por canción.
 * Lo que no había era ROMPER una expectativa ya creada: todo resuelve donde el
 * oído espera.
 *
 * Este módulo tuerce UNA resolución por canción: en una llegada de estribillo
 * elegida (la 1ª o la 2ª, determinista por el contador de canción), el V que la
 * semicadencia dejó sonando NO cae en el I — cae en la SUBMEDIANTE (vi; VI real
 * si la escala viva tiene sexta menor). Es la cadencia engañosa/rota de manual:
 * el oyente esperaba llegar a casa y la música le enseña otra habitación. Al
 * compás siguiente el bucle normal de la sección retoma el mando y la llegada
 * "de verdad" queda para la siguiente vuelta — la espera hace el estribillo
 * más grande, no más pequeño.
 *
 * PRESUPUESTO, no sistema: no ocurre en todas las canciones (prob. por hash,
 * como TONAL_PLAN_PROB). Un gesto que ocurre siempre deja de ser transgresión
 * y pasa a ser rutina — la lección escrita en evento-unico.js.
 *
 * Reparto con los gestos hermanos (sin solaparse):
 *   · evento-unico  → silencio/corte en la entrada de peak|drop
 *   · chord-moment  → submediante en el CIERRE del último peak + cadencia final
 *   · transgresion  → resolución engañosa en la LLEGADA de un estribillo (banda)
 *                     o en la ENTRADA DEL PEAK / drop (todo lo demás, vía chord-moment)
 *
 * Punto de enganche: bandCadenceOffsetAtBar (band-composer.js) la consulta en
 * el compás 0 del estribillo — así entra por las DOS rutas de acorde (la pura
 * de los clips y el composeBar vivo) y toda la banda tuerce a una. Función PURA
 * del compás (sin estado por llamada): la ruta pura consulta bares fuera de
 * orden y repetidos, un contador mutable aquí sería el bug de los dos relojes.
 *
 * Excluidos: los idiomas sin cadencia funcional (los mismos de la cadencia
 * formal: blues/reggae/ska), los hipnóticos (su estética es el loop que no
 * resuelve — mismo criterio que FINAL_CADENCE) y los vamp/modal/virtuales
 * (mismos que chord-moment: torcer una resolución que no existe no sorprende).
 *
 * Knobs: window.TRANSGRESION = false        → apagado
 *        window.TRANSGRESION_FORZAR = true  → dispara en TODAS las canciones
 *                                             (para oírla sin esperar al sorteo)
 *        window.TRANSGRESION_PROB = 0..1    → cuota de canciones con gesto (def 0.5)
 * Sello: state.__transgresionDeLaCancion · Stats: window.__transgresionStats
 * Traza: AutoDJCompositionTrace 'Transgresion'.
 */
(function () {
  'use strict';

  // Mismos excluidos que la cadencia formal + hipnóticos + vamp/modal/virtuales.
  const GENEROS_SIN_TRANSGRESION = new Set([
    'blues', 'reggae', 'ska',                                                   // cadencia propia
    'techno', 'hardtechno', 'minimal', 'gabber', 'hardcore', 'industrial',
    'acid', 'psytrance', 'goa', 'dark', 'darkpsy',                              // hipnóticos
    'ambient', 'newage', 'chillout', 'lofi', 'ingravidez', 'sueno', 'orbita',   // vamp/atmósfera
    'arabic', 'indian', 'asiandub', 'world', 'nativeamerican',                  // maqam/modal
    'mixed',                                                                    // virtual
  ]);

  // Hash determinista por canción (mismo patrón que tonal-plan.js): dos escuchas
  // del mismo contador traen la misma decisión — la transgresión es parte de la
  // canción, no un accidente.
  function hash(seed, salt) {
    let mezclado = ((Math.abs(Number(seed) || 0) + 1) * 2654435761 + salt * 40503) >>> 0;
    mezclado ^= mezclado >>> 13;
    mezclado = (mezclado * 1274126177) >>> 0;
    mezclado ^= mezclado >>> 16;
    // `>>> 0` obligatorio: `^=` devuelve int32 CON SIGNO y sin normalizar salían hashes
    // NEGATIVOS — que siempre son < prob, así que la cuota de TRANSGRESION_PROB no se
    // respetaba y el gesto entraba en canciones de más (medido el 2026-09-01).
    return (mezclado >>> 0) / 4294967296;
  }

  /** Decisión de ESTA canción (pura, cacheada por contador). */
  let decisionCache = null;
  function decisionDeLaCancion() {
    const contador = Number(window.state?.autoComposerSongCounter) || 0;
    if (decisionCache && decisionCache.contador === contador) return decisionCache;
    const forzada = window.TRANSGRESION_FORZAR === true;
    const prob = Number.isFinite(Number(window.TRANSGRESION_PROB))
      ? Math.max(0, Math.min(1, Number(window.TRANSGRESION_PROB))) : 0.5;
    // BARAJA DE SORPRESAS (2026-09-17): en sus géneros la cadencia engañosa solo cae cuando sale su carta.
    const baraja = window.BarajaDeSorpresas;
    const dispara = forzada || (baraja?.gobierna?.()
      ? baraja.cartaDe(contador).familia === 'engano'
      : hash(contador, 41) < prob);
    // ¿En qué llegada de estribillo? La 1ª o la 2ª — si la forma solo tiene una,
    // el objetivo 2 no llega y el presupuesto queda sin gastar (mejor que forzarlo).
    const llegadaObjetivo = 1 + (hash(contador, 53) < 0.5 ? 0 : 1);
    decisionCache = { contador, dispara, llegadaObjetivo };
    return decisionCache;
  }

  /**
   * Offset de la SUBMEDIANTE diatónica sobre la tónica, mismo criterio que
   * chord-moment: VI real (+8) si la escala viva tiene sexta menor, vi (+9) si no.
   * Extraído para que las dos llegadas (banda y clímax) no lo copien.
   */
  function offsetSubmedianteDiatonica() {
    if (typeof window.getAutoComposerScaleIntervals === 'function') {
      const intervalosDeLaEscalaViva = window.getAutoComposerScaleIntervals(null);
      if (Array.isArray(intervalosDeLaEscalaViva) && intervalosDeLaEscalaViva.includes(8)) return 8;
    }
    return 9;
  }

  /** ¿Está este género fuera del gesto? (lista negra compartida por las dos llegadas). */
  function generoExcluidoDeTransgresion(genre) {
    return GENEROS_SIN_TRANSGRESION.has(String(genre || '').toLowerCase());
  }

  /** Sella la transgresión de la canción y la deja en la traza. Devuelve el offset. */
  function sellarTransgresion(offset, llegada, etiquetaDeTraza) {
    // `state` a secas, como en el resto del proyecto: el guardián de state huérfano
    // busca la escritura por ese nombre y con un alias no la veía (check:statehuerfano).
    const state = window.state || {};
    state.__transgresionDeLaCancion = { tipo: 'cadencia-enganosa', llegada, offset };
    if (window.AutoDJCompositionTrace?.recordLayerEvents) {
      window.AutoDJCompositionTrace.recordLayerEvents('Transgresion', 1, { section: etiquetaDeTraza });
    }
    return offset;
  }

  /**
   * ¿Tuerce la transgresión el acorde de ESTE compás? La llama
   * bandCadenceOffsetAtBar con la sección ya derivada (reloj unificado incluido).
   * Pura respecto al compás: mismo bar → misma respuesta.
   * @param {string} genre — género activo
   * @param {Object} sec — sectionInfo de getCurrentSection (con ordinal)
   * @returns {number|null} offset en semitonos sobre la tónica, o null
   */
  function transgresionCadenciaEnganosa(genre, sec) {
    const stats = window.__transgresionStats || (window.__transgresionStats = {
      consultas: 0, torcidas: 0, generoExcluido: 0, sinPresupuesto: 0,
    });
    stats.consultas += 1;
    if (window.TRANSGRESION === false) return null;
    if (generoExcluidoDeTransgresion(genre)) {
      stats.generoExcluido += 1;
      return null;
    }
    if (!sec || Number(sec.barInSection) !== 0) return null;
    const decision = decisionDeLaCancion();
    if (!decision.dispara) { stats.sinPresupuesto += 1; return null; }
    if (Number(sec.ordinal) !== decision.llegadaObjetivo) return null;

    const offset = offsetSubmedianteDiatonica();
    stats.torcidas += 1;
    return sellarTransgresion(offset, decision.llegadaObjetivo,
      'chorus:enganosa+' + offset + ':llegada' + decision.llegadaObjetivo);
  }

  /**
   * LA MISMA TRANSGRESIÓN, PARA LOS GÉNEROS SIN BANDA (2026-09-04).
   * El gesto vivía en UN solo consumidor —bandCadenceOffsetAtBar— así que los 29
   * géneros que no pasan por band-composer (house, trance, drill, celtic, flamenco,
   * fusion…) NUNCA lo recibían: intención declarada sin lector. Aquí la llegada no es
   * "el estribillo" (no hay secciones con ordinal en esa ruta) sino LA ENTRADA DEL
   * PEAK — el drop, que es su estribillo. Lo llama chord-moment.js, que ya es la
   * autoridad de acorde por compás de esas ramas: una sola puerta, sin segunda verdad.
   *
   * Sin ordinal: la ruta macro tiene UN peak por ciclo, así que exigir "la 2ª llegada"
   * dejaría medio presupuesto sin gastar. Se respeta solo la cuota de la canción.
   * @param {string} genre — género activo
   * @returns {number|null} offset en semitonos sobre la tónica, o null
   */
  function transgresionCadenciaEnClimax(genre) {
    const stats = window.__transgresionStats || (window.__transgresionStats = {
      consultas: 0, torcidas: 0, generoExcluido: 0, sinPresupuesto: 0,
    });
    stats.consultas += 1;
    if (window.TRANSGRESION === false) return null;
    if (generoExcluidoDeTransgresion(genre)) { stats.generoExcluido += 1; return null; }
    if (!decisionDeLaCancion().dispara) { stats.sinPresupuesto += 1; return null; }
    const offset = offsetSubmedianteDiatonica();
    stats.torcidas += 1;
    return sellarTransgresion(offset, 1, 'peak:enganosa+' + offset + ':climax');
  }

  function transgresionDeLaCancion() {
    return (window.state && window.state.__transgresionDeLaCancion) || null;
  }

  // Un solo global por módulo (convención antifrágil del proyecto).
  window.Transgresion = {
    cadenciaEnganosa: transgresionCadenciaEnganosa,
    cadenciaEnClimax: transgresionCadenciaEnClimax,
    deLaCancion: transgresionDeLaCancion,
  };
})();
