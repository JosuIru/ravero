/**
 * PERCUSIÓN DE MUESTRAS — los tres ayudantes que comparten las percusiones de mano
 * ============================================================================
 * `asiandub-hand-percussion.js` y `jungle-hand-percussion.js` tenían copiado el mismo
 * trio de ayudantes (zona por nota, liberación de nodos y disparo de un golpe): 20 líneas
 * idénticas en dos archivos, que es exactamente lo que caza `check:cuerposgemelos`. El
 * peligro real no es la duplicación, es que se arreglen por separado — la fuga de nodos
 * del 09-15 (`electronic-percussion.js`, 973 nodos huérfanos) vivía justo en la parte que
 * aquí está copiada dos veces.
 *
 * Un solo namespace, como pide el plan antifrágil: window.PercusionDeMuestras.
 *
 * SIN ACOPLAMIENTO AL APARATO (check:motorpuro): el contexto de audio entra por PARÁMETRO
 * (`tocarBuffer(..., contextoDeAudio)`) y el reloj de la liberación sale del PROPIO nodo
 * (`fuente.context`), así que este módulo no lee `window.audioCtx` y puede correr sin la
 * app delante. Quien lo llama (asiandub/jungle, lado app) es quien lee el global.
 * El parámetro se llama `contextoDeAudio` y no `audioCtx` a propósito: el guardián cuenta
 * el IDENTIFICADOR desnudo `audioCtx` como acoplamiento, y aquí ya no hay ninguno.
 */
(function () {
  'use strict';

  /** La zona del mapa de samples que cubre esa nota (la primera si ninguna la cubre). */
  function zonaParaMidi(mapaDeZonas, midi) {
    for (let indice = 0; indice < mapaDeZonas.length; indice += 1) {
      const zona = mapaDeZonas[indice];
      const notaMinima = Number.isFinite(zona.midiMin) ? zona.midiMin : zona.midi;
      const notaMaxima = Number.isFinite(zona.midiMax) ? zona.midiMax : zona.midi;
      if (midi >= notaMinima && midi <= notaMaxima) return zona;
    }
    return mapaDeZonas[0] || null;
  }

  // Liberación idempotente onended + safety-timer (patrón arabic-percussion): sin el
  // timer, con el ctx ahogado (móvil, pantalla apagada) los nodos quedan colgados.
  // El reloj sale de `fuente.context` (el nodo conoce su contexto): es el mismo valor
  // que el `window.audioCtx.currentTime` de antes, sin leer el global.
  function liberarAlAcabar(fuente, nodos, tiempo, duracionSeg) {
    let yaLiberado = false;
    let temporizador = 0;
    const liberar = () => {
      if (yaLiberado) return;
      yaLiberado = true;
      if (temporizador) { clearTimeout(temporizador); temporizador = 0; }
      for (const nodo of nodos) { try { if (nodo) nodo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, 'desconectar un nodo de percusión de muestras'); } }
    };
    fuente.onended = liberar;
    // En un cálculo en archivo (la radio, exportar, las grabaciones de prueba) el temporizador corta el golpe ANTES de que suene: cuenta en
    // tiempo real, y allí primero se compone todo y luego se calcula, a menos velocidad que el reloj si el equipo va cargado. Medido el
    // 2026-12-29 en raíz tribal: djembé perdido, distinto en cada grabación. Ahí `onended` llega siempre y no hace falta red.
    if (typeof fuente.context.startRendering === 'function') return;
    const esperaMs = Math.max(0, ((Number(tiempo) || 0) - fuente.context.currentTime) * 1000);
    temporizador = setTimeout(liberar, Math.max(300, esperaMs + duracionSeg * 1000 + 500));
  }

  /**
   * Un golpe del banco, ya conectado a su bus y con los nodos programados para soltarse.
   * El contexto de audio llega por parámetro (el llamante lo tiene): este módulo no lo busca solo.
   * `destino` (opcional): un nodo propio del llamante en vez del bus de batería (el taller lleva su saturación).
   * `opciones` (opcional): { duracion, detuneFinal, rampa } — `duracion` (s) corta el golpe ahí con 12 ms de caída (una
   * máquina que cae a tempo no deja la cola entera); `detuneFinal` lleva el tono hasta ahí en `rampa` s (el motor que
   * arranca o se para).
   */
  function tocarBuffer(banco, midi, tiempo, gainNivel, detuneCents, contextoDeAudio, destino, opciones) {
    const duracion = opciones && opciones.duracion;
    if (typeof window.getCachedBankSampleMap !== 'function') return;
    const mapaDeZonas = window.getCachedBankSampleMap(banco);
    if (!mapaDeZonas || !mapaDeZonas.length) return;
    const zona = zonaParaMidi(mapaDeZonas, midi);
    const buffer = zona && (zona.buffer || (Array.isArray(zona.layers) && zona.layers[0] && zona.layers[0].buffer));
    if (!buffer || !(Number(buffer.duration) > 0.02)) return;
    try {
      const fuente = contextoDeAudio.createBufferSource();
      fuente.buffer = buffer;
      if (detuneCents) fuente.detune.value = detuneCents;
      if (opciones && Number.isFinite(opciones.detuneFinal) && Number(opciones.rampa) > 0) {
        fuente.detune.setValueAtTime(Number(detuneCents) || 0, tiempo);
        fuente.detune.linearRampToValueAtTime(opciones.detuneFinal, tiempo + Number(opciones.rampa));
      }
      const ganancia = contextoDeAudio.createGain();
      // Suelo solo para golpes positivos: un gainNivel 0 pedido queda mudo (cero intencional).
      ganancia.gain.value = gainNivel > 0 ? Math.max(0.02, Math.min(1.2, gainNivel)) : 0;
      fuente.connect(ganancia);
      ganancia.connect(destino && destino.context === contextoDeAudio ? destino : window.busDelContexto(contextoDeAudio, window.drumsBus, window.musicBus));
      const corte = Number(duracion) > 0.03 && Number(duracion) < buffer.duration ? Number(duracion) : 0;
      if (corte) {
        ganancia.gain.setValueAtTime(ganancia.gain.value, tiempo + corte - 0.012);
        ganancia.gain.linearRampToValueAtTime(0, tiempo + corte);
      }
      fuente.start(tiempo);
      if (corte) fuente.stop(tiempo + corte + 0.01);
      liberarAlAcabar(fuente, [fuente, ganancia], tiempo, corte || buffer.duration);
    } catch (e) { window.RedDeFallos?.avisar(e, 'disparar un golpe de percusión de muestras (la capa de color nunca tumba el beat)'); }
  }

  window.PercusionDeMuestras = { zonaParaMidi, liberarAlAcabar, tocarBuffer };
})();
