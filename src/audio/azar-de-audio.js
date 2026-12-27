/**
 * AZAR DE AUDIO — el generador aleatorio propio de todo lo que SUENA (2026-09-17).
 *
 * Hasta hoy el audio (búferes de ruido, respuestas de cabina, humanize de las voces, jitter de
 * efectos, capas de atmósfera) tiraba del mismo Math.random que la COMPOSICIÓN. Consecuencias
 * medidas: qué capas de audio se inicializaban en cada entorno movía la secuencia de tiradas y
 * el compositor escribía otras notas para la misma semilla (Node frente a navegador: tirada 17,
 * createCabinetImpulseResponse contra makeNoiseBuffers); y el harness ya lo anotó en julio
 * ("las voces del trigger comparten el PRNG con la generación").
 *
 * Desde ahora `src/audio`, `src/effects` e `src/instruments` tiran de `AzarDeAudio.tirar()`, un
 * mulberry32 aparte. La composición se queda con Math.random, que Motor.componer siembra. Así:
 *   - la misma semilla compone las mismas notas en la app, en el bundle y en Node;
 *   - el render offline puede sembrar su audio con `AzarDeAudio.sembrar(n)` y salir igual;
 *   - en directo el audio sigue variando (semilla por defecto: el instante de carga).
 *
 * Knob: window.AZAR_DE_AUDIO_SEMILLA (número) fija la semilla desde antes de cargar.
 *
 * UNA SECUENCIA POR PISTA (2026-09-25, apps de educación): con una sola secuencia compartida, lo
 * que tira cada pista dependía de cuántas veces habían tirado las demás antes. Renderizar "solo la
 * batería" (las otras pistas en silencio, sin disparar) daba OTRAS muestras que la mezcla completa:
 * medido, correlación 0,77 entre dos renders de la misma batería. Ahora el disparador de pista
 * envuelve cada golpe en `enPista(clave, fn)` y sus tiradas salen de una secuencia propia, sembrada
 * con la semilla y el nombre de la pista: la batería suena igual se oiga sola o acompañada. Lo
 * que tira fuera de una pista (búferes de ruido, efectos globales) sigue en la secuencia general.
 */
(function () {
  'use strict';

  const general = { estado: 0 };
  let semillaActual = null;
  const secuenciasPorPista = new Map();
  let secuenciaEnCurso = general;

  function sembrar(semilla) {
    semillaActual = Number(semilla) >>> 0;
    general.estado = semillaActual;
    secuenciasPorPista.clear();
    return semillaActual;
  }

  // mulberry32 sobre la secuencia que toque.
  function avanzar(secuencia) {
    secuencia.estado |= 0; secuencia.estado = (secuencia.estado + 0x6D2B79F5) | 0;
    let t = Math.imul(secuencia.estado ^ (secuencia.estado >>> 15), 1 | secuencia.estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function tirar() { return avanzar(secuenciaEnCurso); }

  function secuenciaDePista(clave) {
    let secuencia = secuenciasPorPista.get(clave);
    if (!secuencia) {
      // Semilla de la pista: FNV-1a del nombre mezclado con la semilla general.
      let mezcla = (0x811c9dc5 ^ (semillaActual || 0)) >>> 0;
      for (let indice = 0; indice < clave.length; indice += 1) mezcla = Math.imul(mezcla ^ clave.charCodeAt(indice), 0x01000193) >>> 0;
      secuencia = { estado: mezcla };
      secuenciasPorPista.set(clave, secuencia);
    }
    return secuencia;
  }

  /** Ejecuta `funcion` tirando de la secuencia propia de la pista `clave`. */
  function enPista(clave, funcion) {
    const anterior = secuenciaEnCurso;
    secuenciaEnCurso = clave ? secuenciaDePista(String(clave)) : general;
    try { return funcion(); } finally { secuenciaEnCurso = anterior; }
  }

  const semillaInicial = Number.isFinite(Number(window.AZAR_DE_AUDIO_SEMILLA))
    ? Number(window.AZAR_DE_AUDIO_SEMILLA)
    // Sin reloj (el perfil del motor no lo permite): un Math.random de carga basta para que
    // cada sesión suene distinta, y el entorno reproducible ya siembra ese Math.random.
    : Math.floor(Math.random() * 0xffffffff);
  sembrar(semillaInicial);

  window.AzarDeAudio = Object.freeze({ tirar, sembrar, enPista, semilla: () => semillaActual });
})();
