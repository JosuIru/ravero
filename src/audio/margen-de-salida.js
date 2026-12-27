/**
 * MARGEN DE SALIDA — cuánta música calculada lleva por delante la tarjeta de sonido (2026-12-23).
 * ================================================================================================
 * 'playback' en Chrome/Linux deja 21 ms: cualquier pico del hilo de audio más largo se oye como un corte. Medido con
 * un worklet que se atasca cada 2 s: con atascos de 40 ms, 533 → 0 ms de huecos en 6 s; de 120 ms, 1514 → 608. A una
 * carga que no cabe NUNCA no le hace nada (órbita + reggae al 94 % de un núcleo: 15,1 → 14,7 s de huecos en 25 s);
 * de esa se ocupa el vigía.
 *
 * SE PAGA EN RETRASO: lo que se toca tarda 0,3-0,45 s en oírse en vez de 0,08. Por eso solo lo lleva quien lo necesita:
 *   · este equipo ha tenido cortes de verdad en los últimos DIAS_QUE_SE_RECUERDAN_LOS_CORTES, y
 *   · nadie toca en directo: ni un mando conectado ahora, ni mando, MIDI o «tocar encima» en las últimas horas.
 * Chrome fija el margen al CREAR el contexto y no deja cambiarlo: lo aprendido hoy vale desde la siguiente carga. Si
 * alguien se pone a tocar con el margen amplio ya puesto, se le avisa una vez de que recargando desaparece el retraso.
 */
(function () {
  'use strict';

  const MARGEN_AMPLIO_S = 0.1;
  const MARGEN_DE_SIEMPRE_S = 0.025;      // lo que da 'playback'; por debajo no hay nada que compensar
  const CORTES_PARA_APRENDER = 3;         // segundos con cortes en una sesión: uno suelto lo da abrir otro programa
  const DIAS_QUE_SE_RECUERDAN_LOS_CORTES = 14;
  const HORAS_TRAS_TOCAR_EN_DIRECTO = 12;
  const HORA_MS = 3600000;
  const CLAVE = 'NGM_MARGEN_DE_SALIDA';

  let segundosConCortes = 0;
  let ultimoDirectoGuardadoMs = -Infinity;
  let yaAvisado = false;

  function recuerdo() {
    try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (_sinRecuerdo) { return {}; }
  }
  function recordar(cambio) {
    try { localStorage.setItem(CLAVE, JSON.stringify(Object.assign(recuerdo(), cambio))); }
    catch (fallo) { window.RedDeFallos?.anotar(fallo, 'margen de salida: sin almacenamiento'); }
  }

  const haceMenosDe = (marcaMs, horas) => Number(marcaMs) > 0 && Date.now() - Number(marcaMs) < horas * HORA_MS;

  /** El margen (s) que pide el contexto que se va a crear, o null para el de siempre. */
  function paraElContexto() {
    const { cortesEn, directoEn } = recuerdo();
    if (!haceMenosDe(cortesEn, DIAS_QUE_SE_RECUERDAN_LOS_CORTES * 24)) return null;
    if (Number(window.MandoMovil?.mandos?.()) > 0 || haceMenosDe(directoEn, HORAS_TRAS_TOCAR_EN_DIRECTO)) return null;
    return MARGEN_AMPLIO_S;
  }

  /** El vigía ha contado un segundo con cortes. */
  function anotarCorte() {
    segundosConCortes += 1;
    if (segundosConCortes === CORTES_PARA_APRENDER) recordar({ cortesEn: Date.now() });
  }

  /**
   * Lo que el planificador adelanta de más: con el margen amplio el reloj del audio avanza a saltos de 100 ms, casi
   * los 120 que lleva programados, y una nota podría llegar tarde. Solo el salto: con mucho más por delante los topes
   * de voces cuentan la cola como si sonara y recortan el bombo (ver colchon-adaptativo.js).
   */
  function adelantoDeMasS() {
    const margenRealS = Number(window.audioCtx?.baseLatency) || 0;
    // En móvil el búfer grande es del sistema y su planificador ya lleva el suyo: solo se compensa lo que se pidió aquí.
    if (window.isRealMobileAudioDevice?.()) return 0;
    return Math.max(0, Math.min(MARGEN_AMPLIO_S, margenRealS) - MARGEN_DE_SIEMPRE_S);
  }

  /** Alguien toca en directo (mando, MIDI, tocar encima): se puede llamar en cada nota. */
  function anotarDirecto() {
    if (performance.now() - ultimoDirectoGuardadoMs > 60000) {
      ultimoDirectoGuardadoMs = performance.now();
      recordar({ directoEn: Date.now() });
    }
    if (yaAvisado || adelantoDeMasS() === 0) return;
    yaAvisado = true;
    try { window.refreshAutoComposerStatus?.('Para tocar en directo sin retraso, recarga la página'); }
    catch (fallo) { window.RedDeFallos?.anotar(fallo, 'margen de salida: aviso'); }
  }

  window.MargenDeSalida = { paraElContexto, anotarCorte, anotarDirecto, adelantoDeMasS };
})();
