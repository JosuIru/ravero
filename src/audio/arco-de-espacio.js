/**
 * EL ARCO DE ESPACIO — la canción empieza cerca y se abre (2026-10-15, carta de la canción, fase I4).
 * ============================================================================
 * docs/PLAN-IDEA-POR-CANCION-2026-10-15.md: «el timbre evoluciona a lo largo de toda la canción». Hoy la
 * automatización del motor es corta (bombeo, barridos de 4-8 compases); el viaje largo no existía. Y el que se
 * probó con el filtro se descartó el 10-13 por contradecir «sin tanta ola» (09-08): un filtro que sube y baja es
 * una ola. Esto es lo contrario: UN arco por canción, y en el espacio, no en el brillo.
 *
 * Cuando la carta reparte la idea `arco`, la reverb de retorno arranca seca y cercana (−7 dB) y se abre despacio,
 * compás a compás, hasta el último pico (+2 dB), que suena en la sala más grande de la canción; en la salida se
 * recoge un poco. Cada compás se mueve una fracción de decibelio: nadie oye el paso, se oye el viaje.
 *
 * Toca SOLO su nodo propio (window.arcoDeEspacioNode, en serie tras fxReverbWet en create-audio-graph): el nivel
 * que eligen el ánimo, el usuario o el mando se respeta y el arco lo multiplica. Sin la idea, el nodo vuelve a 1.
 * Límite conocido: la radio renderiza por trozos con su propio grafo y no lleva el arco.
 *
 * Knob: window.ARCO_DE_ESPACIO = false. Diagnóstico: window.ArcoDeEspacio.stats().
 */
(function () {
  'use strict';

  const SECO = 0.45;          // −7 dB: la entrada, cerca
  const ABIERTO = 1.25;       // +2 dB: el último pico, la sala grande
  const RECOGIDO = 0.85;      // la salida: se recoge sin volver al principio
  const SUAVIDAD_S = 1.5;     // constante de tiempo del cambio entre compases
  const contadores = { compases: 0, ultimo: 1, minimo: 1, maximo: 1 };

  function multiplicadorEn(plan, compas) {
    const picos = (plan.segmentos || []).filter((s) => /^(peak|drop|final)$/.test(s.key));
    const ultimoPico = picos[picos.length - 1];
    if (!ultimoPico) return 1;
    const inicio = Number(plan.inicio) || 0;
    if (compas < ultimoPico.desde) {
      const recorrido = Math.max(1, ultimoPico.desde - inicio);
      const avance = Math.max(0, Math.min(1, (compas - inicio) / recorrido));
      return SECO + (ABIERTO - SECO) * avance;
    }
    if (compas <= ultimoPico.hasta) return ABIERTO;
    return RECOGIDO;
  }

  function aplicarPorCompas() {
    if (window.ArcoDeEspacio.trance?.conducir()) return;   // en trance el espacio lo cuenta la forma entera
    const nodo = window.arcoDeEspacioNode;
    const contexto = window.audioCtx;
    if (!nodo || !contexto) return;
    const plan = window.ARCO_DE_ESPACIO === false ? null : window.PlanDeCancion?.actual?.();
    const objetivo = plan && plan.ideaDelCuerpo === 'arco'
      ? multiplicadorEn(plan, Number(window.PlanDeCancion.barActual?.()) || 0) : 1;
    if (Math.abs(objetivo - contadores.ultimo) < 0.005 && Math.abs(nodo.gain.value - objetivo) < 0.01) return;
    nodo.gain.setTargetAtTime(objetivo, contexto.currentTime, SUAVIDAD_S);
    contadores.ultimo = objetivo;
    if (objetivo !== 1) {
      contadores.compases += 1;
      contadores.minimo = Math.min(contadores.minimo, objetivo);
      contadores.maximo = Math.max(contadores.maximo, objetivo);
    }
  }

  window.ArcoDeEspacio = {
    aplicarPorCompas,
    multiplicadorEn,
    stats: () => Object.assign({ activo: window.ARCO_DE_ESPACIO !== false }, contadores),
  };
})();
