/**
 * FADER MELÓDICO — el fader de una pista melódica, en su nodo (2026-10-06, F4 del plan «la rehostia»).
 * ============================================================================
 * Las pistas melódicas no tenían nodo de fader: cada voz nacía con su nivel y una nota sostenida no
 * cambiaba hasta la siguiente («el volumen no funciona con el bajo hasta que lo bajas a 0»). El canal
 * melódico por pista (trigger-one-shot: getCanalMelodicoDePista) lleva desde hoy un GainNode `fader`
 * entre el filtro y el destino. Este módulo es quien lo mueve:
 *
 *   · aplicar(pista, volumen): lo escribe setChannelVolume con cada cambio (rampa de 15 ms), en todos
 *     los canales de esa pista (una pista puede salir por dos rutas).
 *   · seguir(canal, ctx, pista): al arrancar CADA voz, compara el nodo con state.channels[x].volume y
 *     corrige. Hace falta porque hay seis escritores conocidos que tocan ese volumen a pelo sin pasar
 *     por el setter (check:faderusuario los lista): un canal nacido callado por la orquestación se
 *     quedaba a 0 aunque el gobernador lo subiera después, y solo despertaba al tocar el fader
 *     («deja de sonar y vuelve al tocar volúmenes», las dos casas, 10-06).
 *
 * Knob: window.FADER_MELODICO_EN_NODO = false → el nodo se queda a 1 y la velocidad vuelve a
 * multiplicar por el canal (track-step-trigger: volumenDeVoz). Namespace único: window.FaderMelodico.
 */
(function () {
  'use strict';

  const RAMPA_S = 0.015;

  // EN UN RENDER OFFLINE EL NODO NO SIRVE (10-31, «mira el fader»). El motor programa toda la canción con currentTime
  // clavado en 0, así que todas las rampas caían en el instante 0 y el fader se quedaba en un solo valor para todo el
  // render: las secciones no movían las pistas melódicas y bajar el bajo de −6 a +3 dB no cambiaba una muestra. Offline,
  // el canal va en la velocidad de cada nota (track-step-trigger: volumenDeVoz), que sí conoce el valor de su momento.
  function esRenderOffline() {
    const contextoOffline = window.OfflineAudioContext;
    return Boolean(contextoOffline) && window.audioCtx instanceof contextoOffline;
  }

  function activo() {
    return window.FADER_MELODICO_EN_NODO !== false && !esRenderOffline();
  }

  function rampar(ganancia, objetivo, ctx) {
    // En la rejilla si lo mueve el compositor (rejilla-del-compas.js); currentTime si lo mueve el usuario.
    const ahora = window.RejillaDelCompas ? window.RejillaDelCompas.instante(ctx) : ctx.currentTime;
    try {
      ganancia.cancelScheduledValues(ahora);
      ganancia.setValueAtTime(ganancia.value, ahora);
      ganancia.linearRampToValueAtTime(objetivo, ahora + RAMPA_S);
    } catch (e) { ganancia.value = objetivo; }
  }

  function volumenVivoDe(pista) {
    const st = window.state;
    const vivo = Number(st && st.channels && st.channels[String(pista)] && st.channels[String(pista)].volume);
    return Number.isFinite(vivo) ? Math.max(0, Math.min(1, vivo)) : null;
  }

  /** El fader de una pista, en todos sus canales melódicos. Devuelve cuántos nodos tocó. */
  function aplicar(pista, volumen) {
    if (!activo() || typeof window.canalesMelodicosActivos !== 'function') return 0;
    const ctx = window.audioCtx;
    if (!ctx) return 0;
    const objetivo = Math.max(0, Math.min(1, Number(volumen) || 0));
    const nombre = String(pista);
    let tocados = 0;
    for (const canal of window.canalesMelodicosActivos({ todos: true })) {
      if (!canal || canal.__pista !== nombre || !canal.fader) continue;
      rampar(canal.fader.gain, objetivo, ctx);
      tocados += 1;
    }
    return tocados;
  }

  /** Al arrancar una voz: el nodo sigue al estado, lo haya escrito quien lo haya escrito. */
  function seguir(canal, ctx, pista) {
    if (!activo() || !canal || !canal.fader || !ctx) return;
    const objetivo = volumenVivoDe(pista);
    if (objetivo === null || Math.abs(canal.fader.gain.value - objetivo) < 0.002) return;
    rampar(canal.fader.gain, objetivo, ctx);
  }

  /** El valor con el que nace el nodo de una pista. */
  function inicial(pista) {
    if (!activo()) return 1;
    const vivo = volumenVivoDe(pista);
    return vivo === null ? 1 : vivo;
  }

  window.FaderMelodico = { aplicar, seguir, inicial, activo };
})();
