/**
 * MANDO MÓVIL — el RELOJ COMÚN de Ravero (2026-10-05)
 * ===================================================
 * Para que otra pantalla (Ravero Imagen: vídeo en un proyector, otro ordenador) lata EN EL MISMO
 * INSTANTE que la música, Ravero cuenta dos cosas con SU hora:
 *
 *   · `hora()`: la hora de este ordenador en ms (la de época, con decimales). El `eco` la añade al
 *     recibir y al contestar (t2, t3, mando-entradas.js), y la pantalla calcula con eso cuánto va
 *     su reloj por detrás o por delante del de Ravero (src/mando/reloj-comun.ts del mando).
 *
 *   · `ancla()`: «el compás N empieza a SONAR a la hora H, y cada compás dura M ms». Va dentro del
 *     estado (mando-puente.js), que sale con cada cambio de compás: la pantalla no necesita que le
 *     llegue nada a tiempo, sabe dónde va la música a cualquier hora suya.
 *
 * La hora del ancla es la de SALIDA por la tarjeta, no la de programación: el planificador va
 * 0,1-0,25 s por delante del audio, y además está la latencia de salida. getOutputTimestamp da la
 * pareja (tiempo de audio que está sonando, hora de performance en ese momento); sin ella se
 * estima con outputLatency/baseLatency.
 *
 * El planificador no se toca: se LEE lo que ya deja (nextNoteTime = tiempo de audio del próximo
 * 16avo, playbackStepCounter = su índice absoluto), como la rejilla de mando-instrumento.js. Con la
 * radio puesta el reloj es otro (el reproductor de render-ahead): no hay ancla, la pantalla se
 * queda con el compás aproximado del estado, como el Escenario del móvil.
 *
 * §0: inerte hasta que el mando se enciende, como todas las extensiones. Sin global nuevo: cuelga
 * de MandoMovil.reloj.
 */
(function () {
  'use strict';

  function hora() {
    return performance.timeOrigin + performance.now();
  }

  /** La hora (de `hora()`) a la que SALE por la tarjeta el tiempo de audio `tiempoAudio` (s). */
  function horaDeSalida(ctx, tiempoAudio) {
    if (typeof ctx.getOutputTimestamp === 'function') {
      const marca = ctx.getOutputTimestamp();
      if (marca && marca.contextTime > 0 && marca.performanceTime > 0) {
        return performance.timeOrigin + marca.performanceTime + (tiempoAudio - marca.contextTime) * 1000;
      }
    }
    const latencia = Number(ctx.outputLatency) || Number(ctx.baseLatency) || 0;
    return hora() + (tiempoAudio - ctx.currentTime + latencia) * 1000;
  }

  /** El compás que suena (o va a sonar enseguida) y la hora a la que empieza; null si no hay música. */
  function ancla() {
    const st = typeof state !== 'undefined' ? state : null;
    const ctx = window.audioCtx;
    if (!st || st.playing !== true || !ctx || ctx.state !== 'running') return null;
    const puente = window.MandoMovil;
    if (puente && typeof puente.salidaDeLaRadio === 'function' && puente.salidaDeLaRadio()) return null;
    const proximo = Number(st.nextNoteTime);
    const pasoAbsoluto = Number(st.playbackStepCounter);
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    if (!Number.isFinite(proximo) || !Number.isFinite(pasoAbsoluto) || !(duracionPaso > 0)) return null;
    // La misma base que el plan de Imagen, el conjunto y notas-compartidas (06-10, revisión): con dos
    // fuentes, un compás de 3/4 o 7/8 en la interfaz movía avisos, cortes y drop a otro compás.
    const pasosPorCompas = Number(window.STEPS) || 16;
    const pasoEnCompas = ((pasoAbsoluto % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
    const pasoDelInicio = pasoAbsoluto - pasoEnCompas;
    // La misma cuenta que el plan de Imagen y el compañero (pasos / compás). No getBarBeatPosition: sin
    // el sistema de compases inicializado devuelve el compás 0 siempre (06-10), y los avisos con
    // antelación caerían en otro compás.
    const compas = Math.floor(pasoDelInicio / pasosPorCompas);
    // Los pulsos, de la MISMA base que el compás (segunda revisión 06-10): con 3/4 en la interfaz llegaba un
    // compás de 16 pasos con 3 pulsos, y el latido, el bucle y la calibración de Imagen caían fuera.
    const pulsos = Math.max(1, Math.round(pasosPorCompas / 4));
    return {
      compas: compas,
      hora: Math.round(horaDeSalida(ctx, proximo - pasoEnCompas * duracionPaso) * 10) / 10,
      msPorCompas: Math.round(pasosPorCompas * duracionPaso * 1000 * 100) / 100,
      pulsos: pulsos,
    };
  }

  function iniciar() {
    // horaDeSalida: el reparto de pistas (mando-reparto.js) pone a cada nota la hora a la que sale.
    if (window.MandoMovil) window.MandoMovil.reloj = { hora: hora, ancla: ancla, horaDeSalida: (tiempoAudio) => window.audioCtx ? horaDeSalida(window.audioCtx, tiempoAudio) : null };
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
