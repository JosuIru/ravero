/**
 * GRABADOR DE CONGELACIONES — para cazar "la música se congela de vez en cuando".
 *
 * Existe porque el síntoma NO se reproduce en el equipo de desarrollo: midiendo 150 s en
 * headless salieron CERO congelaciones, mientras el usuario las oye en su navegador. Sin
 * poder reproducirlo, la única salida honesta es instrumentar la máquina donde ocurre.
 *
 * Mide las DOS cosas que pueden cortar el sonido, que son distintas y se confunden:
 *   · CONGELACIÓN DE AUDIO — `audioCtx.currentTime` deja de avanzar al ritmo del reloj de
 *     pared. Es el corte de verdad: el motor de audio no llegó a tiempo.
 *   · BLOQUEO DEL HILO PRINCIPAL — una tarea larga (>50 ms). El transporte programa con
 *     0,12-0,24 s de horizonte, así que un bloqueo mayor que eso vacía la cola y corta.
 * Puede haber lo uno sin lo otro: un grafo de audio pesado corta sin bloquear la interfaz,
 * y un `JSON.parse` gordo bloquea la interfaz sin que el audio llegue a cortarse.
 *
 * NO se arranca solo, a propósito: el diagnóstico no debe robarle CPU al directo. Se pide.
 *
 *   grabarCongelaciones()        → empieza a grabar (sigue mientras suenas)
 *   informeCongelaciones()       → resumen de lo capturado hasta ahora
 *   pararCongelaciones()         → para y saca el informe
 */
(function () {
  'use strict';

  let temporizador = null;
  let observador = null;
  let sucesos = [];
  let bloqueos = [];
  let inicio = 0;
  let relojPared = 0;
  let relojAudio = 0;

  // Un déficit de 60 ms es ya perceptible como corte; por debajo es jitter normal.
  const UMBRAL_CORTE_MS = 60;

  function contexto() {
    const st = window.state || {};
    return {
      genero: String(st.autoComposerGenre || ''),
      fase: String(st.autoComposerMacroPhase || ''),
      bpm: Number(st.bpm) || 0,
      // memoria del heap: si crece sin parar entre cortes, apunta a fuga
      heapMB: (performance.memory && performance.memory.usedJSHeapSize)
        ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    };
  }

  function grabarCongelaciones() {
    if (temporizador) { console.log('[congelaciones] ya estaba grabando'); return; }
    const ctx = window.audioCtx;
    if (!ctx) { console.warn('[congelaciones] no hay audioCtx: dale a Play primero'); return; }

    sucesos = []; bloqueos = [];
    inicio = performance.now();
    relojPared = performance.now();
    relojAudio = ctx.currentTime;

    temporizador = setInterval(function () {
      const ahoraPared = performance.now();
      const ahoraAudio = ctx.currentTime;
      const avanzoPared = (ahoraPared - relojPared) / 1000;
      const avanzoAudio = ahoraAudio - relojAudio;
      relojPared = ahoraPared; relojAudio = ahoraAudio;
      // Cuánto NO avanzó el audio respecto al tiempo real: eso es el corte.
      const deficitMs = Math.round((avanzoPared - avanzoAudio) * 1000);
      if (deficitMs >= UMBRAL_CORTE_MS) {
        sucesos.push(Object.assign({
          enSegundo: Math.round((ahoraPared - inicio) / 1000),
          deficitMs,
        }, contexto()));
      }
    }, 100);

    try {
      // vía window: es una API del navegador, y así el guardián de llamadas
      // indefinidas no la confunde con una función del proyecto que no existe.
      observador = new window.PerformanceObserver(function (lista) {
        for (const entrada of lista.getEntries()) {
          bloqueos.push({
            enSegundo: Math.round((entrada.startTime - inicio) / 1000),
            duracionMs: Math.round(entrada.duration),
            genero: String((window.state || {}).autoComposerGenre || ''),
          });
        }
      });
      observador.observe({ entryTypes: ['longtask'] });
    } catch (_e) { observador = null; }

    console.log('%c[congelaciones] grabando… deja sonar y, cuando hayas oído varios cortes, pide informeCongelaciones()', 'color:#6cf');
  }

  function informeCongelaciones() {
    const duracionS = Math.max(1, Math.round((performance.now() - inicio) / 1000));
    console.log('%c══ CONGELACIONES — ' + duracionS + ' s grabados ══', 'color:#6cf;font-weight:700');

    console.log('CORTES DE AUDIO (el reloj del audio se quedó atrás): ' + sucesos.length);
    if (sucesos.length) {
      console.table(sucesos.slice().sort(function (a, b) { return b.deficitMs - a.deficitMs; }).slice(0, 15));
      const porGenero = {};
      sucesos.forEach(function (s) { porGenero[s.genero || '?'] = (porGenero[s.genero || '?'] || 0) + 1; });
      console.log('  reparto por género:', porGenero);
      const heaps = sucesos.map(function (s) { return s.heapMB; }).filter(function (h) { return h != null; });
      if (heaps.length > 1) {
        console.log('  heap en el primer corte: ' + heaps[0] + ' MB · en el último: ' + heaps[heaps.length - 1] + ' MB'
          + (heaps[heaps.length - 1] > heaps[0] * 1.5 ? '  ⚠ crece mucho → mira fugas' : ''));
      }
    }

    console.log('BLOQUEOS DEL HILO PRINCIPAL (>50 ms): ' + bloqueos.length);
    if (bloqueos.length) {
      const peores = bloqueos.slice().sort(function (a, b) { return b.duracionMs - a.duracionMs; });
      console.table(peores.slice(0, 15));
      const total = bloqueos.reduce(function (a, b) { return a + b.duracionMs; }, 0);
      console.log('  bloqueo total: ' + total + ' ms de ' + (duracionS * 1000) + ' ms ('
        + (total / (duracionS * 10)).toFixed(1) + '% del tiempo) · la peor: ' + peores[0].duracionMs + ' ms');
    }

    // La lectura que importa: ¿corta el audio, se bloquea la interfaz, o las dos?
    if (!sucesos.length && !bloqueos.length) {
      console.log('%c→ No se capturó nada. Si aun así lo oyes, puede estar en el DISPOSITIVO de salida '
        + '(otra app, bluetooth) y no en la web.', 'color:#fa0');
    } else if (sucesos.length && !bloqueos.length) {
      console.log('%c→ Corta el AUDIO sin bloquear la interfaz: el grafo pesa demasiado para el hilo de audio. '
        + 'Prueba a bajar capas (window.FREEVERB_ENABLED=false, modo lite) antes que a tocar la UI.', 'color:#fa0');
    } else if (!sucesos.length && bloqueos.length) {
      console.log('%c→ Se bloquea la INTERFAZ pero el audio aguanta: mira las tareas largas de arriba.', 'color:#fa0');
    } else {
      console.log('%c→ Las dos cosas: un bloqueo del hilo principal está arrastrando al audio. '
        + 'Compara los segundos de una y otra tabla: si coinciden, la causa es el bloqueo.', 'color:#fa0');
    }
    return { cortes: sucesos.slice(), bloqueos: bloqueos.slice(), duracionS: duracionS };
  }

  function pararCongelaciones() {
    if (temporizador) { clearInterval(temporizador); temporizador = null; }
    if (observador) { try { observador.disconnect(); } catch (_e) { /* ya */ } observador = null; }
    return informeCongelaciones();
  }

  window.grabarCongelaciones = grabarCongelaciones;
  window.informeCongelaciones = informeCongelaciones;
  window.pararCongelaciones = pararCongelaciones;
})();
