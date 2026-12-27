/**
 * 🎚 LOS GOLPES REALES EN LA MESA DEL TÉCNICO (2026-12-24) — sin esto, la caja lanzada al eco desde el móvil salía muda.
 * Lo usan tecnico-de-dub.js (`sumas`, una entrada más de la mesa) y real-drum-samples.js (`golpe`, por cada golpe).
 */
(function () {
  'use strict';

  // LAS BATERÍAS DE MUESTRAS NO PASAN POR LOS CANALES (medido el 12-24 en house: la palmada sonaba y su canal estaba a
  // cero): van directas al bus de batería, y la caja lanzada al eco salía muda. Cada golpe real se conecta también a una
  // suma que no suena por sí misma: solo alimenta los envíos. Se monta cuando un móvil abre la mesa.
  const sumasPorContexto = new WeakMap();
  // El golpe crudo de la muestra es muy distinto según el kit: el de house salía del eco 18 dB por debajo de la melodía.
  // La curva levanta el flojo (×3) y le pone techo al fuerte: que el gesto se oiga en todos sin que ninguno salte.
  const REALCE_DEL_GOLPE = 3;
  const TECHO_DEL_GOLPE = 0.35;
  function curvaDeLosGolpes(muestras) {
    return Float32Array.from({ length: muestras }, (_nada, indice) => TECHO_DEL_GOLPE * Math.tanh(((indice / (muestras - 1)) * 2 - 1) * REALCE_DEL_GOLPE / TECHO_DEL_GOLPE));
  }
  const SIN_BOMBO_HZ = 250;              // el sintetizador de batería lleva todas las piezas juntas: el bombo, fuera del eco
  function sumas(contexto) {
    let delContexto = sumasPorContexto.get(contexto);
    if (!delContexto) {
      const nueva = (pista) => {
        const entrada = contexto.createGain();
        const cinta = contexto.createWaveShaper();
        cinta.curve = curvaDeLosGolpes(1024);
        entrada.connect(cinta);
        return { pista, corte: entrada.gain, salida: cinta, entrada };
      };
      delContexto = { caja: nueva('snare'), charles: nueva('hihat'), sinBombo: contexto.createBiquadFilter() };
      delContexto.sinBombo.type = 'highpass'; delContexto.sinBombo.frequency.value = SIN_BOMBO_HZ;
      delContexto.sinBombo.connect(delContexto.caja.entrada);
      sumasPorContexto.set(contexto, delContexto);
    }
    // El de los golpes sintetizados del escritorio también sale directo; se envía solo en el paso de la caja.
    const sintetizador = typeof drumSynthWorkletNode !== 'undefined' ? drumSynthWorkletNode : null;
    // Cada vez: la reconexión de emergencia (ensure-audio-chain-connected.js) lo suelta de todo, y repetirla no duplica nada.
    if (sintetizador && sintetizador.context === contexto) sintetizador.connect(delContexto.sinBombo);
    return [delContexto.caja, delContexto.charles];
  }
  /** Sin mesa abierta no hay suma en ese contexto y el golpe no se toca. */
  function golpe(salidaDelGolpe, pieza) {
    const delContexto = sumasPorContexto.get(salidaDelGolpe.context);
    if (!delContexto) return;
    if (/^(snare|clap|rim|sidestick)/.test(pieza)) salidaDelGolpe.connect(delContexto.caja.entrada);
    else if (/^(hihat|hat|ride|shaker|perc)/.test(pieza)) salidaDelGolpe.connect(delContexto.charles.entrada);
  }

  window.TecnicoDeDub.golpesReales = { sumas, golpe };
})();
