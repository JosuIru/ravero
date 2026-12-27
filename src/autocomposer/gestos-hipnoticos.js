/**
 * GESTOS DE SORPRESA DE LA FAMILIA HIPNÓTICA — rítmicos y estructurales.
 * ============================================================================
 * Censo de gestos 2026-09-01: a techno/hardtechno/minimal/acid/industrial/gabber/
 * hardcore les están apagados los cuatro gestos construidos (cadencia final,
 * transgresión, modulación, agógica) — y con razón: los cuatro son armónicos o de
 * tempo, y ahí no hay resolución que torcer ni rubato que estirar. Su única fuente de
 * sorpresa era el evento único. Lo tímbrico ya existe (section-filter-sweep cierra el
 * bus de música por sección; drum-phase-mask quita el kick en el break). Lo que NO
 * existía era lo RÍTMICO dentro del machaque — que es donde el techno sorprende:
 *
 *   · BOMBO FUERA   — en mitad del peak el kick se va dos compases y todo lo demás
 *                     sigue; cuando vuelve, la pista salta. (Estructural.)
 *   · REDOBLE       — el último compás del build: el kick se lanza a semicorcheas
 *                     subiendo de fuerza y el hueco pre-drop (DROP_GAP) lo corta en
 *                     seco justo antes del golpe. (Rítmico.)
 *   · TARTAMUDEO    — un compás del peak donde la percusión repite su primer tiempo
 *                     cuatro veces (el "stutter" de sampler): la misma cosa, rota.
 *
 * Determinista por canción + compás de inicio de la fase (dos escuchas del mismo tema
 * traen los mismos gestos). Solo la familia hipnótica; el resto no se entera.
 * Los tres actúan sobre el bucle de pistas de schedule-note (silencio/forzado/remapeo de
 * paso real), así que valen igual en directo y en el render de la radio.
 *
 * Knobs: window.GESTOS_HIPNOTICOS = false apaga todo;
 *        window.GESTOS_HIPNOTICOS_FORZAR = 'bombo' | 'redoble' | 'tartamudeo' dispara esa
 *        variante en TODOS sus sitios elegibles, para oírla sin esperar al sorteo.
 * Diagnóstico: window.GestosHipnoticos.stats.
 */
(function () {
  'use strict';

  // El censo (scripts/audit/censo-gestos-por-genero.js) lee esta lista: quién RECIBE el gesto.
  // + familia house (2026-09-07 noche, "no sorprenden con nada de verdad"): el bombo fuera antes
  // del drop y el redoble de entrada son tan de house como de techno; house no tenía NINGÚN
  // gesto de sorpresa. Knob: window.GESTOS_EN_HOUSE = false.
  const GENEROS_HIPNOTICOS = window.GESTOS_EN_HOUSE === false
    ? /^(techno|hardtechno|minimal|acid|industrial|gabber|hardcore|dark)$/
    : /^(techno|hardtechno|minimal|acid|industrial|gabber|hardcore|dark|house|deephouse|techhouse)$/;

  // 'ruptura' y 'ruptura-corte' (2026-10-08) solo llegan PLANIFICADAS (plan-de-cancion.js, techno, hardtechno e
  // industrial): su probabilidad aquí no se sortea nunca, solo las da por conocidas para ejecutarlas.
  // 'medio-tiempo' (2026-11-21) igual: solo lo planifica la cara «descontrol» de hardtechno (descontrol.js).
  const PROB = { bombo: 0.7, tartamudeo: 0.5, redoble: 0.8, ruptura: 0, 'ruptura-corte': 0, 'medio-tiempo': 0 };
  const BOMBO_DESDE = 8;       // compás de la fase en que el kick se va (dos compases)
  const TARTAMUDEO_EN = 12;    // compás de la fase que tartamudea

  const stats = { bombo: 0, redoble: 0, tartamudeo: 0, ruptura: 0, 'ruptura-corte': 0, 'medio-tiempo': 0 };
  let faseVista = null;
  let inicioDeFase = 0;

  function hashEntero(a, b) {
    return (((Math.abs(a) + 1) * 2654435761) ^ ((Math.abs(b) + 7) * 40503)) >>> 0;
  }

  // Longitud de la fase que empieza en `inicio` (mismo reloj puro que el lookahead del gap).
  function largoDeFase(inicio, clave) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return 0;
    for (let k = 1; k <= 48; k += 1) {
      const f = window.getAutoComposerPhaseAtBar(inicio + k);
      if (!f || f.key !== clave) return k;
    }
    return 48;
  }

  /**
   * Una vez por compás (run-bar). Publica state.__gestoHipnotico = { tipo } o null.
   */
  function armarCompas(barAbs) {
    const state = window.state || {};
    state.__gestoHipnotico = null;
    if (window.GESTOS_HIPNOTICOS === false || !state.autoComposerEnabled) return null;
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    // EL PLAN DE CANCIÓN MANDA (2026-09-08): si hay un evento planificado para este compás, se
    // ejecuta en CUALQUIER género con batería — el gesto deja de ser un sorteo de la familia
    // techno y pasa a ser una decisión del director (ver plan-de-cancion.js). Sin plan (knob
    // apagado o familia sin batería) sigue el sorteo antiguo para los hipnóticos.
    if (window.PlanDeCancion && window.PLAN_DE_CANCION !== false) {
      const evento = window.PlanDeCancion.eventoEn(barAbs);
      if (evento && PROB[evento.tipo] !== undefined) {
        state.__gestoHipnotico = { tipo: evento.tipo, bar: barAbs, planificado: true };
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('hipnotico:' + state.__gestoHipnotico.tipo, 'gestos-hipnoticos', state.__gestoHipnotico.planificado ? 'plan' : 'sorteo'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
        const esSegundoCompasDeBombo = evento.tipo === 'bombo' && window.PlanDeCancion.eventoEn(barAbs - 1)?.tipo === 'bombo';
        if (!esSegundoCompasDeBombo) stats[evento.tipo] = (stats[evento.tipo] || 0) + 1;
        return state.__gestoHipnotico;
      }
      if (window.PlanDeCancion.actual()) return null;   // hay plan: los gestos son solo los planificados
    }
    if (!GENEROS_HIPNOTICOS.test(genero)) return null;
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return null;
    const aqui = window.getAutoComposerPhaseAtBar(barAbs);
    const sig = window.getAutoComposerPhaseAtBar(barAbs + 1);
    if (!aqui || !aqui.key) return null;
    if (aqui.key !== faseVista) { faseVista = aqui.key; inicioDeFase = barAbs; }
    const enFase = barAbs - inicioDeFase;
    const forzar = String(window.GESTOS_HIPNOTICOS_FORZAR || '').toLowerCase();
    const cancion = Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0));
    const semilla = hashEntero(cancion, inicioDeFase);
    const toca = (tipo, sal) => forzar === tipo || (forzar === '' && ((semilla >> sal) % 100) < PROB[tipo] * 100);

    let tipo = null;
    if (/^(peak|drop)$/.test(aqui.key)) {
      const largo = largoDeFase(inicioDeFase, aqui.key);
      if (largo >= 12 && enFase >= BOMBO_DESDE && enFase < BOMBO_DESDE + 2 && toca('bombo', 3)) tipo = 'bombo';
      else if (largo >= 16 && enFase === TARTAMUDEO_EN && toca('tartamudeo', 9)) tipo = 'tartamudeo';
    } else if (aqui.key === 'build' && sig && sig.key !== aqui.key && /^(peak|drop)$/.test(String(sig.key))) {
      if (toca('redoble', 15)) tipo = 'redoble';
    }
    if (!tipo) return null;
    state.__gestoHipnotico = { tipo, bar: barAbs };
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('hipnotico:' + state.__gestoHipnotico.tipo, 'gestos-hipnoticos', state.__gestoHipnotico.planificado ? 'plan' : 'sorteo'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    if (tipo !== 'bombo' || enFase === BOMBO_DESDE) stats[tipo] = (stats[tipo] || 0) + 1;
    return state.__gestoHipnotico;
  }

  window.GestosHipnoticos = { armarCompas, GENEROS_HIPNOTICOS, stats };
})();
