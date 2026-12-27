/**
 * LFO DE TEMPO — que el sonido siga cambiando después de atacar (movimiento 5 del informe
 * "Sala de escucha", docs/informe-caras-2026-09-09.html).
 * ============================================================================
 * EL DATO QUE LO MOTIVA. Conté las modulaciones que declaran los presets del motor: 27
 * envolventes de filtro, 4 de ancho de pulso, 2 de FM y 1 de tono. Eso es todo. Una envolvente
 * dispara al atacar y se acaba; después, la nota se queda quieta hasta que muere. Un sonido de
 * disco actual lleva tres o cuatro modulaciones a la vez y varias son CÍCLICAS y atadas al
 * tempo: el filtro que respira a corcheas, el pad que se abre y se cierra cada compás, el
 * wobble del bajo. Eso es lo que el usuario oye como "plano", y no se arregla con más presets.
 *
 * CÓMO, SIN FUNDIR LA CPU. La tentación es un LFO por voz, y eso es justo lo que tumbó el
 * apilado en agosto (triplicar nodos por nota). Aquí los osciladores son COMPARTIDOS: uno por
 * cada división musical (compás, blanca, negra, corchea), creados la primera vez que alguien
 * los pide y conectados a tantos destinos como haga falta — un oscilador de Web Audio puede
 * alimentar N parámetros. Cada voz solo añade un GainNode (la profundidad), que es barato, y lo
 * suelta al terminar. Con cuatro osciladores en todo el motor se mueve la mezcla entera.
 *
 * Y ATADO AL TEMPO, no al reloj de pared: la división se traduce a hercios desde el BPM vivo y
 * se reajusta cuando cambia. Es la lección de unidades que ya costó dos bugs (el movimiento de
 * filtro de EDM medía en segundos y duraba el doble de frases en un género que en otro).
 *
 * Knobs: window.LFO_DE_TEMPO = false · LFO_TEMPO_PROFUNDIDAD (multiplicador global, def 1).
 * Diagnóstico: window.LfoDeTempo.estado().
 */
(function () {
  'use strict';

  // Ciclos por compás de cada división: '1/1' = un ciclo por compás.
  const DIVISIONES = { '1/1': 1, '1/2': 2, '1/4': 4, '1/8': 8 };
  // CACHÉ POR CONTEXTO (2026-09-09, capturado por RedDeFallos: "cannot connect to an AudioNode
  // belonging to a different audio context"). La radio pre-renderiza cada trozo en un
  // OfflineAudioContext propio y apunta window.audioCtx a él; con una sola caché, el oscilador
  // del contexto anterior sobrevivía y conectarlo al filtro del nuevo lanzaba en CADA voz.
  // Misma lección que orbita-telemetry (ctx-check): el contexto es parte de la clave. WeakMap
  // para que un contexto offline muerto se lleve sus osciladores consigo.
  const osciladoresPorCtx = new WeakMap();   // ctx → Map(división → { osc })
  const bpmVigentePorCtx = new WeakMap();    // ctx → bpm con el que se sincronizó
  function osciladoresDe(ctx) {
    let mapa = osciladoresPorCtx.get(ctx);
    if (!mapa) { mapa = new Map(); osciladoresPorCtx.set(ctx, mapa); }
    return mapa;
  }
  const contadores = { conexiones: 0, osciladores: 0 };

  function ctxAudio() {
    return (typeof window.audioCtx !== 'undefined' && window.audioCtx) ? window.audioCtx : null;
  }

  function hzDe(division) {
    const st = window.state || {};
    const bpm = Math.max(40, Math.min(220, Number(st.bpm) || 120));
    const ciclosPorCompas = DIVISIONES[division] || 1;
    return (bpm / 60 / 4) * ciclosPorCompas;   // un compás de 4/4 = 4 negras
  }

  /** El oscilador compartido de una división, creado la primera vez y resincronizado al BPM. */
  function osciladorDe(division, ctx) {
    if (!ctx) return null;
    const osciladores = osciladoresDe(ctx);
    const bpmAhora = Math.round(Number((window.state || {}).bpm) || 120);
    let entrada = osciladores.get(division);
    if (!entrada) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = hzDe(division);
      try { osc.start(0); } catch (e) { window.RedDeFallos?.avisar(e, 'LfoDeTempo.start'); }
      entrada = { osc };
      osciladores.set(division, entrada);
      contadores.osciladores += 1;
    }
    if (bpmAhora !== bpmVigentePorCtx.get(ctx)) {
      bpmVigentePorCtx.set(ctx, bpmAhora);
      for (const [div, e] of osciladores) {
        try { e.osc.frequency.setTargetAtTime(hzDe(div), ctx.currentTime, 0.05); }
        catch (err) { window.RedDeFallos?.avisar(err, 'LfoDeTempo.resync'); }
      }
    }
    return entrada.osc;
  }

  /**
   * Conecta un LFO al parámetro dado. `profundidad` está en las unidades del parámetro (Hz si
   * es un cutoff, cents si es un detune). Devuelve una función para soltarlo, que el llamador
   * DEBE invocar en el onended de la voz: un GainNode colgando es una fuga.
   * `nodoDestino` (opcional) es el AudioNode dueño del parámetro: su `.context` es la única
   * fuente fiable del contexto en el que hay que crear el LFO (un AudioParam no expone el suyo).
   */
  function conectar(param, division, profundidad, nodoDestino) {
    if (window.LFO_DE_TEMPO === false || !param) return null;
    const ctx = (nodoDestino && nodoDestino.context) ? nodoDestino.context : ctxAudio();
    const prof = Number(profundidad) * (Number.isFinite(Number(window.LFO_TEMPO_PROFUNDIDAD))
      ? Math.max(0, Number(window.LFO_TEMPO_PROFUNDIDAD)) : 1);
    if (!ctx || !(prof > 0)) return null;
    const osc = osciladorDe(DIVISIONES[division] ? division : '1/1', ctx);
    if (!osc) return null;
    try {
      const ganancia = ctx.createGain();
      ganancia.gain.value = prof;
      osc.connect(ganancia);
      ganancia.connect(param);
      contadores.conexiones += 1;
      // Se sueltan LAS DOS aristas (02-10): con solo `ganancia.disconnect()` quedaba `osc → ganancia`,
      // y el oscilador compartido (vive toda la sesión) retenía para siempre un GainNode por voz.
      return () => {
        try { osc.disconnect(ganancia); } catch (e) { void e; /* ya suelto */ }
        try { ganancia.disconnect(); } catch (e) { void e; /* ya suelto */ }
      };
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'LfoDeTempo.conectar');
      return null;
    }
  }

  function estado() {
    const ctx = ctxAudio();
    return Object.assign({
      activo: window.LFO_DE_TEMPO !== false,
      bpm: ctx ? (bpmVigentePorCtx.get(ctx) || 0) : 0,
      divisiones: ctx ? [...osciladoresDe(ctx).keys()] : [],
    }, contadores);
  }

  window.LfoDeTempo = { conectar, estado, DIVISIONES };
})();
