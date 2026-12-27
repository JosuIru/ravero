/**
 * EL HILO QUE CRUZA LA FRONTERA — para que la canción sea una y no trozos pegados.
 *
 * EL PROBLEMA (2026-08-28, el usuario: "le falta ser un todo… parecen trozos de canciones
 * pegados entre sí"). En cada `isSectionStart` se disparan a la vez la replanificación de
 * armonía, la reescritura del arreglo, el hook, el reinicio del counterline, el plan de
 * capas, el respirador de volúmenes y el "slam" del filtro. Cada una de esas decisiones es
 * correcta por separado; el problema es que ocurren TODAS en el mismo compás. En el compás
 * N-1 suena una cosa y en el N otra distinta en todas las capas: eso, oído, son dos trozos
 * pegados, por muy bien resuelto que esté cada trozo.
 *
 * CÓMO LO RESUELVE LA MÚSICA DE VERDAD: con ELISIÓN. Nunca cambia todo a la vez. El groove
 * sigue mientras entra la voz nueva, o el bajo mantiene su figura dos compases más y se
 * suma después. Siempre queda un hilo del que tirar, y ese hilo es lo que hace que el
 * oyente entienda que sigue en la misma canción.
 *
 * QUÉ HACE ESTO: en cada frontera elige UNA capa de acompañamiento —rotando, para que no
 * sea siempre la misma— y la deja EN PAZ durante los primeros compases de la sección
 * nueva. No cambia nada más: las otras capas hacen su transición completa, el filtro pega
 * su golpe, la armonía se replanifica. Solo que una cosa cruza.
 *
 * QUIÉN NO ES NUNCA EL ANCLA: el lead y el bajo. El solista debe cambiar —es quien anuncia
 * la sección nueva— y el bajo es quien sostiene el cambio armónico; anclarlo lo dejaría
 * tocando sobre acordes que ya no están. El ancla vive entre el acompañamiento, que es
 * exactamente donde la música pone sus hilos.
 *
 * Knobs: window.ANCLA_CONTINUIDAD = false lo desactiva;
 *        window.ANCLA_CONTINUIDAD_BARS (def 2) cuántos compases cruza el hilo.
 */
(function() {
  'use strict';

  // Capas candidatas, en orden de preferencia: las que sostienen sin protagonizar.
  // LISTA CANÓNICA (2026-09-09): la comparte sitio-del-solista.js, que necesita exactamente
  // la misma noción de "quién acompaña" para saber quién debe apartarse del solista. El
  // guardián check:gemelas cazó las dos listas nada más nacer la segunda — se publica esta y
  // aquella la consume. `organ` entró al unificar: es capa de acompañamiento en gospel, soul
  // y reggae igual que keys, y faltaba aquí por olvido, no por criterio. `synth_pad` y
  // `texture` entraron por lo mismo: salen con notas en los snapshots de 63 géneros y
  // ninguna lista las nombraba, así que no acompañaban a efectos de nadie.
  const CAPAS_DE_ACOMPANAMIENTO = ['guitar_rhythm', 'chords', 'keys', 'pad', 'synth_pad', 'arp', 'synth_stab', 'strings', 'texture', 'organ'];

  function compasActual() {
    const pasos = Number(window.STEPS) || 16;
    return Math.floor(Math.max(0, Number(window.state?.playbackStepCounter) || 0) / pasos);
  }

  /**
   * Qué pista hace de hilo en la sección que empieza en `compasDeFrontera`. Determinista:
   * la misma frontera elige siempre la misma capa, así que dos voces no pueden creerse
   * ancla a la vez ni el hilo cambia a mitad de la frontera.
   */
  function anclaDeLaSeccion(compasDeFrontera) {
    const capasVivas = CAPAS_DE_ACOMPANAMIENTO.filter((trackId) => {
      const canal = window.state?.channels?.[trackId];
      return canal && !canal.muted;
    });
    if (!capasVivas.length) return null;
    // Rotación por número de sección, no aleatoria: si el ancla se sorteara, en un tramo
    // corto podría tocarle tres veces seguidas a la misma capa y el hilo dejaría de
    // repartirse. Con la rotación, cada frontera le toca a una distinta.
    const indice = Math.abs(Math.round(compasDeFrontera / 8)) % capasVivas.length;
    return capasVivas[indice];
  }

  /**
   * ¿Esta pista es el hilo que está cruzando ahora mismo? Se responde con el compás
   * ACTUAL: la frontera se recuerda en `state.__anclaDesdeCompas`, que fija el arranque
   * de sección (abajo).
   */
  function esAnclaDeContinuidadAhora(trackId) {
    // Opt-in (2026-08-29): congela una capa durante dos compases en cada frontera, en
    // todos los géneros. Si algo se oye 'pegado' o repetido, es el primer sospechoso.
    if (window.ANCLA_CONTINUIDAD !== true) return false;
    const pista = String(trackId || '').trim().toLowerCase();
    if (!pista) return false;
    // El lead y el bajo nunca: uno anuncia la sección, el otro sostiene la armonía nueva.
    if (/(lead|solo|melody|^bass|sub|808)/.test(pista)) return false;

    const desde = Number(window.state?.__anclaDesdeCompas);
    if (!Number.isFinite(desde)) return false;
    const cuantos = Number.isFinite(Number(window.ANCLA_CONTINUIDAD_BARS))
      ? Math.max(0, Math.round(Number(window.ANCLA_CONTINUIDAD_BARS))) : 2;
    if (cuantos <= 0) return false;
    const ahora = compasActual();
    if (ahora < desde || ahora >= desde + cuantos) return false;

    return String(window.state?.__anclaDeLaSeccion || '') === pista;
  }

  /** Lo llama el tick por compás cuando detecta arranque de sección. */
  function marcarFronteraDeSeccion(compasDeFrontera) {
    if (window.ANCLA_CONTINUIDAD !== true) return null;
    const compas = Number.isFinite(Number(compasDeFrontera)) ? Math.round(Number(compasDeFrontera)) : compasActual();
    const ancla = anclaDeLaSeccion(compas);
    if (!window.state) return null;
    window.state.__anclaDesdeCompas = compas;
    window.state.__anclaDeLaSeccion = ancla || '';
    return ancla;
  }

  window.esAnclaDeContinuidadAhora = esAnclaDeContinuidadAhora;
  window.marcarFronteraDeSeccion = marcarFronteraDeSeccion;
  window.AnclaDeContinuidad = { esAnclaDeContinuidadAhora, marcarFronteraDeSeccion, anclaDeLaSeccion, CAPAS_DE_ACOMPANAMIENTO };

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AnclaDeContinuidad] cargado');
})();
