/**
 * LA INTRO APOTEÓSICA — que dar al play sea un acontecimiento.
 * ============================================================================
 * DOS QUEJAS, UNA SOLA CAUSA (2026-08-30, el usuario): "siempre cuando le doy al play es
 * como que al principio suena un poco rara la primera canción" y "sería genial que cuando
 * le das al play el género que entra marque una intro apoteósica".
 *
 * Lo primero es un defecto conocido y tiene dos motivos que se suman:
 *   · Los BANCOS ESTÁN FRÍOS. Las primeras notas se disparan mientras los multisamples
 *     todavía se están cargando, así que suenan con lo que haya —o no suenan— y el timbre
 *     cambia a mitad de frase. El repo ya tiene esta lección escrita en varios sitios
 *     ("banco no cacheado = timbre descartado", el hueco al cambiar de género).
 *   · El WARMUP. Los primeros ciclos corren en "arranque protegido" (4 en escritorio, 6 en
 *     móvil): sin fills de sección, con el sonido bloqueado y el tempo congelado, para que
 *     el motor no se atragante mientras carga. Es correcto para el rendimiento, pero
 *     musicalmente son los peores compases de la sesión: los únicos sin dramaturgia.
 *
 * En vez de pelear contra las dos cosas, se TAPAN con música. Durante esos compases lo
 * único que suena es lo que no necesita banco —la percusión y un riser sintetizado— y las
 * voces melódicas entran DESPUÉS, ya con todo cargado, sobre un impacto. El defecto se
 * convierte en el gesto de apertura: nadie oye "un arranque raro", se oye una entrada.
 *
 * LA FORMA, que es la de cualquier DJ abriendo una sesión:
 *   compás 1-2 · el riser sube y la percusión marca — nada melódico todavía
 *   compás 3   · IMPACTO y entra todo de golpe
 *
 * Solo en el primer play de la sesión (o tras parar y volver a dar): a partir de ahí manda
 * la dramaturgia normal. No se toca el warmup: sigue protegiendo lo que protegía.
 *
 * Knobs: window.INTRO_APOTEOSICA = false lo desactiva;
 *        window.INTRO_APOTEOSICA_COMPASES (def 2) cuánto dura la subida.
 */
(function () {
  'use strict';

  let estado = null;   // { barDeArranque, compases, riserLanzado, impactoLanzado, terminada }

  // SOLO DONDE HAY RISER (2026-08-30, cazado por eval:parones en la auditoría de la misma
  // noche). La gracia de la intro es que el riser LLENA los compases en que las voces
  // callan. Pero `edm-risers` solo suena en 22 géneros electrónicos: en pop, rock, jazz y
  // compañía no hay riser que llene, así que callar las voces dejaba… silencio. Medido en
  // pop: un parón real de 2,0 s a −64 dB justo al dar al play — es decir, exactamente el
  // "arranque raro" que esta capa venía a arreglar, pero peor.
  // En los demás géneros la intro se limita al golpe de entrada, sin callar a nadie.
  const GENEROS_CON_RISER = new Set([
    'techno', 'house', 'deephouse', 'techhouse', 'minimal', 'trance', 'psytrance', 'goa',
    'drumandbass', 'dubstep', 'trap', 'acid', 'hardtechno', 'industrial', 'gabber',
    'hardcore', 'breakbeat', 'edm', 'synthwave', 'hardstyle', 'fusion', 'jungle',
  ]);

  function hayRiserEnEsteGenero() {
    if (window.EDM_RISERS_ENABLED === false) return false;
    // La cara que abre sola (quien-abre.js, balada-que-crece: «que empiece solo con cuerda»): sin batería que marque
    // mientras las voces esperan, callarlas era silencio —medido 12-04: cuatro compases a −70 dB antes de la primera
    // nota—, y un riser con impacto no abre una balada. Como en los géneros sin riser: no se calla a nadie.
    if (window.QuienAbre?.caraAbreSola?.((window.state || {}).autoComposerGenre) === true) return false;
    return GENEROS_CON_RISER.has(String((window.state || {}).autoComposerGenre || '').toLowerCase());
  }

  /** Se llama al ACTIVAR el AutoDJ (dar al play). Deja la intro armada, no la dispara. */
  function armarIntroApoteosica() {
    if (window.INTRO_APOTEOSICA === false) { estado = null; return; }
    const compases = Math.max(1, Math.min(4,
      Number.isFinite(Number(window.INTRO_APOTEOSICA_COMPASES))
        ? Number(window.INTRO_APOTEOSICA_COMPASES) : 2));
    estado = {
      barDeArranque: null,     // se fija en el primer compás que se vea sonar
      compases,
      riserLanzado: false,
      impactoLanzado: false,
      terminada: false,
    };
  }

  /** ¿Están las voces melódicas todavía esperando su entrada? */
  // Armada ya cuenta (2026-11-03): exigir barDeArranque dejaba el compás 0 FUERA —el primer
  // avanzar llega al final de ese compás—, así que en club las voces melódicas sonaban un compás
  // entero, callaban dos para el riser y volvían en el impacto: un arranque que tartamudea.
  function introTapandoLasVoces() {
    return Boolean(estado && !estado.terminada);
  }

  // Primer tiempo del compás SIGUIENTE en el reloj del audio. run-bar corre al programar el paso 15
  // (window.__ultimoPasoProgramadoEn), por delante de currentTime: disparar «ya» adelantaba el riser
  // y el impacto 0,15-0,45 s respecto al tiempo fuerte, con el impacto flameando contra el crash.
  function primerTiempoDelCompasSiguiente(bpm) {
    const pasoProgramado = Number(window.__ultimoPasoProgramadoEn);
    if (!Number.isFinite(pasoProgramado) || pasoProgramado <= 0) return undefined;
    return pasoProgramado + (60 / Math.max(40, Math.min(220, Number(bpm) || 120))) / 4;
  }

  /**
   * Se llama UNA VEZ POR COMPÁS desde run-bar. Dispara el riser al principio y el impacto
   * cuando toca, y se apaga sola al terminar.
   * @param {number} compasActual  contador de compases del transporte
   * @param {number} bpm           para calcular cuánto dura la subida en segundos
   */
  function avanzarIntroApoteosica(compasActual, bpm) {
    if (!estado || estado.terminada) return false;
    const bar = Number(compasActual);
    if (!Number.isFinite(bar)) return false;
    if (estado.barDeArranque === null) estado.barDeArranque = bar;
    // EL RISER ES DE CLUB, Y SOLO DE CLUB (2026-09-15, el usuario: "en flamenco al empezar se
    // oye el adorno del subidón electrónico"). Lo era: `edm-risers` disparaba en TODOS los
    // géneros. La lista `GENEROS_CON_RISER` estaba bien puesta y flamenco no está en ella, pero
    // solo se consultaba en `introCallaEstaPista` —para decidir a quién callar— y NO aquí, que
    // es donde se dispara. Cazado con la pila de llamada de un espía de samples:
    //     t=1,65s  edm-risers.js:79 ← intro-apoteosica.js:94 ← run-bar.js:1916
    // La intro apoteósica de un género acústico se termina sin sonar: su entrada la hacen los
    // instrumentos, no un barrido de ruido. Es la misma regla que ya aplicaba abajo ("sin riser
    // no se calla a nadie"), que faltaba aplicar en el disparo.
    if (!hayRiserEnEsteGenero()) { estado.terminada = true; return false; }
    const transcurridos = bar - estado.barDeArranque;

    if (!estado.riserLanzado) {
      estado.riserLanzado = true;
      // El riser dura exactamente lo que la subida, para que el impacto caiga en su cima.
      const pulsos = 4 * estado.compases;
      const segundos = (60 / Math.max(40, Math.min(220, Number(bpm) || 120))) * pulsos;
      try { if (typeof window.triggerEdmRiser === 'function') window.triggerEdmRiser(segundos, primerTiempoDelCompasSiguiente(bpm)); } catch (e) { window.RedDeFallos?.avisar(e, 'triggerEdmRiser'); }
    }

    if (transcurridos >= estado.compases && !estado.impactoLanzado) {
      estado.impactoLanzado = true;
      estado.terminada = true;   // a partir de aquí, música normal
      try { if (typeof window.triggerEdmImpact === 'function') window.triggerEdmImpact(primerTiempoDelCompasSiguiente(bpm)); } catch (e) { window.RedDeFallos?.avisar(e, 'triggerEdmImpact'); }
      return true;               // el caller puede aprovechar para un crash
    }
    return false;
  }

  /**
   * ¿Debe callar esta pista mientras sube el riser? Callan las voces MELÓDICAS, que son
   * las que dependen de un banco que quizá no ha cargado. La percusión y el bajo marcan
   * (son sintéticos o cargan primero) para que la subida tenga suelo y no parezca que el
   * play no ha funcionado.
   */
  function introCallaEstaPista(trackId) {
    if (!introTapandoLasVoces()) return false;
    // Sin riser no se calla a nadie: el silencio no es una entrada, es un fallo.
    if (!hayRiserEnEsteGenero()) return false;
    const pista = String(trackId || '').toLowerCase();
    if (/^(kick|snare|hihat|clap|tom|perc|drums|fx|bass|bass_synth|sub|808)$/.test(pista)) return false;
    return true;
  }

  function estadoDeLaIntro() { return estado ? { ...estado } : null; }

  window.armarIntroApoteosica = armarIntroApoteosica;
  window.avanzarIntroApoteosica = avanzarIntroApoteosica;
  window.introCallaEstaPista = introCallaEstaPista;
  window.introApoteosicaEnCurso = introTapandoLasVoces;
  window.estadoDeLaIntroApoteosica = estadoDeLaIntro;
})();
