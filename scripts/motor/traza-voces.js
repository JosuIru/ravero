/**
 * TRAZA DE VOCES DEL RENDER (diagnóstico Node frente a Chrome, 2026-09-17). Se evalúa IGUAL en los dos
 * lados: envuelve los disparadores de batería/percusión/one-shot y cuenta llamadas, velocidades y
 * devoluciones falsas (voz descartada) por función y por sonido. `window.__trazaVoces.volcar()` añade
 * las ganancias del bus de batería al final. Se instala solo si el CLI pide --traza=archivo.json.
 */
(function () {
  const cuentas = {};
  const envolver = (nombre, indiceSonido, indiceVelocidad) => {
    const original = window[nombre];
    if (typeof original !== 'function') return;
    window[nombre] = function (...args) {
      const resultado = original.apply(this, args);
      const sonido = indiceSonido == null ? '' : String(args[indiceSonido] ?? '');
      const clave = `${nombre}:${sonido}`;
      const fila = cuentas[clave] || (cuentas[clave] = { llamadas: 0, velocidadSuma: 0, falsas: 0 });
      fila.llamadas += 1;
      const velocidad = indiceVelocidad == null ? NaN : Number(args[indiceVelocidad]);
      if (Number.isFinite(velocidad)) fila.velocidadSuma += velocidad;
      if (resultado === false) fila.falsas += 1;
      return resultado;
    };
  };
  envolver('triggerDrumSound', 0, 1);
  envolver('triggerRealDrumSample', 0, 1);
  envolver('triggerKick', null, 0);
  // Muestras del ESTADO en cada bombo: qué multiplicadores están vivos en ese instante del render.
  const muestras = [];
  const kickEnvuelto = window.triggerKick;
  if (typeof kickEnvuelto === 'function') window.triggerKick = function (...args) {
    const st = window.state || {};
    muestras.push({ paso: st.playbackStepCounter, velocidad: Number(args[0]), busDrums: st.busLevels && st.busLevels.drums, phaseVel: st.__phaseEnergyVelMul, despedidaVel: st.__despedidaVelMul, drumsBusGain: window.drumsBus && window.drumsBus.gain.value, fase: st.autoComposerMacroPhase, energia: st.autoComposerEnergy, seccion: st.autoComposerSection, tiempoCtx: window.audioCtx && Number(window.audioCtx.currentTime.toFixed(2)) });
    return kickEnvuelto.apply(this, args);
  };
  window.__muestrasDeEstado = muestras;
  envolver('triggerSnare', null, 0);
  envolver('triggerHat', null, 0);
  envolver('triggerClap', null, 0);
  envolver('triggerElectronicPercStep', 0, null);
  envolver('triggerInstrumentOneShotAt', null, 3);
  const marcas = [];
  // ESCRITORES del nivel del bus de batería (estado y slider): pila de cada escritura, para saber quién.
  const escrituras = [];
  const pila = () => (new Error().stack || '').split('\n').slice(2, 6).map((l) => l.replace(/^\s+at\s+/, '').replace(/\(?https?:\/\/[^/]+\//, '(').slice(0, 90)).join(' < ');
  const trampa = (objeto, clave, etiqueta) => {
    if (!objeto) return;
    let valor = objeto[clave];
    Object.defineProperty(objeto, clave, { configurable: true, enumerable: true, get: () => valor, set: (nuevo) => { if (String(nuevo) !== String(valor)) escrituras.push({ que: etiqueta, de: valor, a: nuevo, paso: window.state && window.state.playbackStepCounter, pila: pila() }); valor = nuevo; } });
  };
  window.__trazaVoces = { armarTrampas() { trampa(window.state && window.state.busLevels, 'drums', 'state.busLevels.drums'); trampa(document.getElementById('busDrumsVol'), 'value', 'slider busDrumsVol'); } };
  Object.assign(window.__trazaVoces, {
    /** Foto puntual de los niveles del bus: para saber ENTRE qué dos pasos cambia. */
    marca(etiqueta) { const st = window.state || {}; marcas.push({ etiqueta, busDrums: st.busLevels && st.busLevels.drums, busMusic: st.busLevels && st.busLevels.music, drumsBusGain: window.drumsBus ? Number(window.drumsBus.gain.value.toFixed(3)) : null, sliderDom: (document.getElementById('busDrumsVol') || {}).value }); },
    volcar() {
      const ganancia = (nodo) => (nodo && nodo.gain ? Number(nodo.gain.value.toFixed(4)) : null);
      const canales = {};
      for (const [pista, canal] of Object.entries((window.state && window.state.channels) || {})) canales[pista] = { volumen: canal && Number(canal.volume), muted: Boolean(canal && canal.muted) };
      return {
        escrituras: escrituras.slice(0, 40), marcas, cuentas, muestras: (window.__muestrasDeEstado || []).filter((_m, i) => i % 6 === 0).slice(0, 12),
        buses: { drumsBus: ganancia(window.drumsBus), drumsPreGain: ganancia(window.drumsBusPreGainNode), presencia: ganancia(window.drumsBusPresenceNode), musicPreGain: ganancia(window.musicBusPreGainNode), drumRoomSend: ganancia(window.drumRoomSend), multiplicadorDrums: typeof window.getBusPlaybackMultiplier === 'function' ? window.getBusPlaybackMultiplier('drums') : null },
        canales, realDrums: window.state && window.state.realDrumsEnabled, genero: window.state && window.state.autoComposerGenre,
      };
    },
  });
})();
