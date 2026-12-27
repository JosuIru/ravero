/**
 * ALIVIO DE CARGA — quitar lo caro y silencioso ANTES que la música.
 * ============================================================================
 * EL PROBLEMA (hilo abierto del 2026-09-08, "en un PC flojo se ralentiza y suena muy pobre en
 * composición"). Cuando el planificador se atasca, el guard de rendimiento dispara el freeze
 * anti-saturación: bloqueo estable, modo ultraestable, intensidad ≤ 0,32 y arreglo mínimo. O
 * sea, lo primero que sacrifica es la COMPOSICIÓN — deja de haber capas, de haber dramaturgia y
 * de haber canción — mientras mantiene intacto todo el DSP caro que nadie identificaría de oído:
 * el tercer oscilador de cada voz, los LFO por nota, el movimiento de filtro, la atmósfera.
 * Está al revés. Un músico al que le falta tiempo no toca menos notas: quita el eco.
 *
 * EL ESCALÓN QUE FALTABA. Ahora el freeze tiene dos peldaños:
 *   1º  ALIVIO: se suelta el lastre de DSP y la composición NO se toca. Cuatro palancas que ya
 *       existían y estaban pensadas justo para esto (la voz económica del modo radio, el LFO de
 *       tempo, el movimiento por familia y la atmósfera). Es mucha CPU por nota y casi nada de
 *       música: nadie echa de menos el tercer oscilador de un supersaw, todo el mundo echa de
 *       menos que la canción se quede en un bucle plano.
 *   2º  Si aun así el planificador sigue atascado, entra el freeze de siempre, intacto.
 *
 * Y SE DEVUELVE. Cuando la presión baja y se mantiene baja unos ciclos, las palancas vuelven a
 * su sitio: el alivio es un préstamo, no una degradación permanente — que es justo lo que se le
 * critica al modo eco ("arranca en eco y NO recupera calidad").
 *
 * Solo toca lo que él mismo ha puesto: si el usuario o la radio ya habían apagado algo, se
 * respeta y no se le devuelve encendido al restaurar.
 *
 * Knobs: window.ALIVIO_DE_CARGA = false (vuelve al freeze de un solo escalón).
 * Diagnóstico: window.AlivioDeCarga.estado().
 */
(function () {
  'use strict';

  let aliviado = false;
  let previos = null;          // lo que había antes, para devolverlo tal cual
  let ciclosTranquilos = 0;
  const contadores = { alivios: 0, restauraciones: 0, freezesEvitados: 0 };

  function soltarLastre() {
    if (aliviado) return false;
    previos = {
      vozEconomica: window.__VOZ_ECONOMICA,
      lfoDeTempo: window.LFO_DE_TEMPO,
      movimiento: window.MOVIMIENTO_POR_FAMILIA,
      atmosfera: null,
    };
    // Voz económica: se cae el 3er oscilador del supersaw/reese y los extras por nota. Es la
    // palanca más rentable — el coste está en los osciladores por nota, medido en agosto.
    window.__VOZ_ECONOMICA = true;
    window.LFO_DE_TEMPO = false;
    window.MOVIMIENTO_POR_FAMILIA = false;
    try {
      if (window.AtmosphereLayer && typeof window.AtmosphereLayer.setIntensity === 'function') {
        // Se guarda la intensidad que había (por defecto 0,85, no 1): devolver 1 dejaba la capa
        // ~0,8 dB más alta tras cada alivio (auditoría 12-14).
        previos.atmosfera = window.ATMOSPHERE_INTENSITY;
        window.AtmosphereLayer.setIntensity(0);
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'AlivioDeCarga.atmosfera'); }
    aliviado = true;
    ciclosTranquilos = 0;
    contadores.alivios += 1;
    return true;
  }

  /**
   * El guard llama aquí ANTES de congelar. Devuelve true si ha soltado lastre (y entonces el
   * freeze no debe tocar la composición todavía); false si ya estaba aliviado y no queda nada
   * barato que quitar — ahí sí toca el freeze de verdad.
   */
  function intentar() {
    if (window.ALIVIO_DE_CARGA === false) return false;
    const soltado = soltarLastre();
    if (soltado) contadores.freezesEvitados += 1;
    return soltado;
  }

  /** La presión ha bajado: se devuelve lo prestado tras unos ciclos tranquilos seguidos. */
  function alRespirar(hayPresion) {
    if (!aliviado) return false;
    // El VIGÍA DE FLUIDEZ lo sostiene mientras el HILO DE AUDIO no llega (vigia-de-fluidez.js): el guardián solo ve el
    // hilo principal y, sin esto, devolvía el lastre a los ocho ciclos con el audio aún cortándose.
    if (window.VigiaDeFluidez && typeof window.VigiaDeFluidez.sostieneElAlivio === 'function'
        && window.VigiaDeFluidez.sostieneElAlivio()) hayPresion = true;
    if (hayPresion) { ciclosTranquilos = 0; return false; }
    ciclosTranquilos += 1;
    if (ciclosTranquilos < 8) return false;   // ocho ciclos limpios: que no rebote al primer respiro
    if (previos) {
      // Se devuelve el valor ANTERIOR, no "encendido": si la radio o el usuario ya lo tenían
      // apagado, sigue apagado.
      window.__VOZ_ECONOMICA = previos.vozEconomica;
      window.LFO_DE_TEMPO = previos.lfoDeTempo;
      window.MOVIMIENTO_POR_FAMILIA = previos.movimiento;
      try {
        if (previos.atmosfera !== null && window.AtmosphereLayer && typeof window.AtmosphereLayer.setIntensity === 'function') {
          window.AtmosphereLayer.setIntensity(previos.atmosfera);
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'AlivioDeCarga.restaurarAtmosfera'); }
    }
    aliviado = false;
    previos = null;
    ciclosTranquilos = 0;
    contadores.restauraciones += 1;
    return true;
  }

  function estado() {
    return Object.assign({
      activo: window.ALIVIO_DE_CARGA !== false,
      aliviado,
      ciclosTranquilos,
    }, contadores);
  }

  window.AlivioDeCarga = { intentar, alRespirar, estado };
})();
