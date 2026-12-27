/**
 * INGRAVIDEZ JOURNEY — el VIAJE: de lo ancestral/prehistórico a los confines del
 * universo, y de vuelta. La "respiración" que le da DIRECCIÓN a ingravidez.
 * ============================================================================
 * Hasta ahora ingravidez era ESTACIONARIA: bonita, pero sonaba igual de principio
 * a fin. Un viaje tiene origen y destino — y se SIENTE el trayecto. Este motor es
 * un reloj absoluto que publica una sola variable, `phase01` (0 = Tierra ancestral,
 * 1 = confines del universo / vacío), siguiendo una onda de RESPIRACIÓN lenta:
 *
 *     phase01 = (1 − cos(2π · t / PERIODO)) / 2
 *
 * t=0 → Tierra (0), medio trayecto → confines (1), final → Tierra (0). La derivada
 * es 0 en los extremos: el viaje PAUSA suavemente en la cueva y en el vacío antes
 * de invertir. Periodo completo (Tierra→confines→Tierra) = 2 × INGRAVIDEZ_JOURNEY_MINUTES.
 *
 * NO genera sonido: solo dirige. Las capas existentes LEEN `window.ingravidezJourney`
 * e interpolan sus parámetros con la misma fase, todas a la vez:
 *   - drone-layer:        el suelo grave se DESVANECE al ascender (pierdes la gravedad)
 *   - psychoactive-layer: binaural alpha→theta→delta (suelta el cuerpo) + Shepard que EMERGE
 *   - convolution-reverb: cueva de piedra cercana → catedral → espacio infinito
 *
 * Además publica `speed01` (|velocidad| del trayecto, 0 en los extremos) y los timestamps
 * `takeoffTime`/`landingTime` de los EVENTOS de DESPEGUE (salir de la Tierra) y ATERRIZAJE
 * (reentrada): la capa de eventos (atmosphere `launch`) los consume para disparar el
 * whoosh/rumble de cada transición — así se SIENTEN las fases del viaje, no solo el drone.
 *
 * El reloj solo corre en ingravidez (y mientras suena). Al entrar al género, el
 * viaje arranca en la Tierra (t=0). Flag: window.INGRAVIDEZ_JOURNEY = false (congela
 * en Tierra). Tunable: window.INGRAVIDEZ_JOURNEY_MINUTES (minutos por trayecto de ida).
 */
(function () {
  'use strict';

  // Tierra → confines; la vuelta dura otro tanto (ciclo completo = 2×).
  // 8→4 min: con 8 el despegue tardaba ~1,9 min (phase01>0.13) y llegar a los confines 8 min →
  // en una escucha normal (y con el AutoDJ rotando de género) NUNCA se salía de "tierra" y todo
  // el arco (binaural alpha→delta, Shepard emergente, reverb abriéndose, whoosh de despegue)
  // quedaba INVISIBLE: ingravidez "se sentía quieta" no por estar quieta, sino porque el viaje
  // no cabía en la ventana de escucha. 4 min sigue siendo lento e inmenso pero el arco SE PERCIBE
  // (despegue ~57 s, confines a 4 min). Afinable en vivo sin recargar: window.INGRAVIDEZ_JOURNEY_MINUTES.
  const DEFAULT_ONE_WAY_MINUTES = 4;
  const IDA_EN_ORBITA_MINUTOS = 1.35;

  const state = {
    t0: null,            // ctx.currentTime cuando arrancó el viaje (entrada a ingravidez)
    pausedElapsed: 0,    // segundos acumulados (para congelar/reanudar sin saltos)
    active: false,
  };

  // Objeto público que leen las demás capas. phase01: 0=Tierra, 1=confines.
  const journey = {
    active: false,
    phase01: 0,
    phaseName: 'tierra',
    ascending: true,     // true = subiendo hacia el cosmos; false = regresando a la Tierra
    minutesElapsed: 0,
    speed01: 0,          // |velocidad| del trayecto: 0 en los extremos (pausa), 1 a mitad de camino
    // Timestamps (ctx.currentTime) del último DESPEGUE y ATERRIZAJE. Las capas guardan el
    // último que ya procesaron; si cambia, disparan su whoosh/rumble. Permite N consumidores
    // independientes (atmosphere, reverb, drone…) reaccionando al MISMO evento sin pisarse.
    takeoffTime: 0,      // se actualiza al salir de la Tierra (encender motores)
    landingTime: 0,      // se actualiza en la reentrada (descenso final a la Tierra)
    arrivalTime: 0,      // se actualiza al LLEGAR a los confines (apertura cósmica) — espejo del despegue
  };
  window.ingravidezJourney = journey;

  // Histéresis para detectar los cruces de despegue/aterrizaje sin rebotes.
  let zonaTierra = true; // ¿estamos "en/cerca de la Tierra"? (para detectar el cruce de salida)
  const UMBRAL_DESPEGUE = 0.13; // sube por encima → motores encendidos
  const UMBRAL_ATERRIZAJE = 0.07; // baja por debajo → tomamos tierra
  // Histéresis para la LLEGADA al vacío: un VIAJE necesita destino, no solo trayecto. El despegue
  // ya era evento (whoosh); faltaba el momento de ARRIBO a los confines. Se arma al cruzar el
  // umbral alto subiendo y se rearma al descender por debajo (para el siguiente ciclo).
  let enConfines = false;
  const UMBRAL_CONFINES = 0.88;     // sube por encima → has llegado al vacío
  const REARME_CONFINES = 0.78;     // baja por debajo → rearmado para el próximo viaje

  function getCtx() {
    return window.audioCtx || (window.state && window.state.audioContext) || null;
  }

  function periodSeconds() {
    const mins = Number(window.INGRAVIDEZ_JOURNEY_MINUTES);
    // ÓRBITA HACE EL VIAJE ENTERO EN CADA CANCIÓN (2026-11-02, «poco viaje»): con 4 min de ida el trayecto no cabía en una canción de ~2,7.
    const idaPorDefecto = window.isIngravidezOrbitaMode?.() ? IDA_EN_ORBITA_MINUTOS : DEFAULT_ONE_WAY_MINUTES;
    const oneWay = Number.isFinite(mins) && mins > 0.1 ? mins : idaPorDefecto;
    return oneWay * 60 * 2; // ciclo completo de respiración = ida + vuelta
  }

  function nameForPhase(phase01) {
    if (phase01 < 0.18) return 'tierra';        // cueva, ritual, cuerpo
    if (phase01 < 0.45) return 'disolucion';    // el cuerpo se afloja
    if (phase01 < 0.80) return 'orbita';        // flotas, sin suelo
    return 'confines';                          // el ser despegado / vacío
  }

  // Llamada por compás desde run-bar. Avanza (o congela) el reloj y publica la fase.
  function setIngravidezJourneyForBar() {
    const genre = String(window.state && window.state.autoComposerGenre || '').toLowerCase();
    const enJuego = genre === 'ingravidez';
    const ctx = getCtx();

    if (!enJuego || !ctx) {
      // Fuera de ingravidez: el viaje se reinicia (la próxima entrada arranca en la Tierra).
      state.active = false;
      state.t0 = null;
      state.pausedElapsed = 0;
      journey.active = false;
      journey.phase01 = 0;
      journey.phaseName = 'tierra';
      journey.speed01 = 0;
      zonaTierra = true; // la próxima entrada vuelve a poder disparar despegue
      enConfines = false; // y a poder disparar la llegada a los confines
      return;
    }

    // Congelado por flag: mantiene la fase actual sin avanzar (deja el viaje en pausa).
    if (window.INGRAVIDEZ_JOURNEY === false) {
      if (state.active && state.t0 != null) {
        state.pausedElapsed += ctx.currentTime - state.t0;
        state.t0 = null;
      }
      return;
    }

    // Arranque o reanudación: fija el origen del reloj.
    if (state.t0 == null) {
      state.t0 = ctx.currentTime;
      state.active = true;
    }

    const elapsed = state.pausedElapsed + (ctx.currentTime - state.t0);
    const period = periodSeconds();
    const theta = (2 * Math.PI * elapsed) / period;
    const phase01 = (1 - Math.cos(theta)) / 2;     // 0→1→0, suave en los extremos
    const ascending = Math.sin(theta) >= 0;        // primera mitad sube, segunda baja

    // DESPEGUE: salimos de la zona-Tierra subiendo → encender motores (whoosh ascendente).
    // ATERRIZAJE: volvemos a la zona-Tierra bajando → reentrada (rumble descendente).
    if (zonaTierra && ascending && phase01 > UMBRAL_DESPEGUE) {
      zonaTierra = false;
      journey.takeoffTime = ctx.currentTime;
    } else if (!zonaTierra && !ascending && phase01 < UMBRAL_ATERRIZAJE) {
      zonaTierra = true;
      journey.landingTime = ctx.currentTime;
    }
    // LLEGADA A LOS CONFINES: cruzamos hacia el vacío total subiendo → evento de arribo (apertura
    // cósmica). Se rearma al descender bajo el umbral de rearme, para que cada viaje tenga su llegada.
    if (!enConfines && ascending && phase01 > UMBRAL_CONFINES) {
      enConfines = true;
      journey.arrivalTime = ctx.currentTime;
    } else if (enConfines && phase01 < REARME_CONFINES) {
      enConfines = false;
    }

    journey.active = true;
    journey.phase01 = phase01;
    journey.phaseName = nameForPhase(phase01);
    journey.ascending = ascending;
    journey.speed01 = Math.abs(Math.sin(theta)); // 0 en extremos (pausa), 1 a mitad de trayecto
    journey.minutesElapsed = elapsed / 60;
  }

  window.setIngravidezJourneyForBar = setIngravidezJourneyForBar;
  window.__journeyDiag = () => ({
    active: journey.active,
    fase: journey.phaseName,
    phase01: +journey.phase01.toFixed(3),
    velocidad: +journey.speed01.toFixed(3),
    subiendo: journey.ascending,
    min: +journey.minutesElapsed.toFixed(2),
    periodoMin: periodSeconds() / 60,
  });
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[IngravidezJourney] cargado');
})();
