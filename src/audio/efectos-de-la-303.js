/**
 * LOS EFECTOS DE LA 303 — eco con puntillo, eco lanzado y phaser, uno por canción (2026-12-11)
 * ============================================================================
 * El usuario, tras oír la 303 con el chillido corto y el acento: «suena muy bien pero creo que le podemos dar uso más
 * creativo, más efectos y más protagonismo». En los discos la 303 casi nunca va seca: el acid house la manda a un eco a
 * corchea con puntillo, el goa la deja rebotar de lado a lado, el acid techno le pasa un phaser lento por encima, y el
 * gesto de DJ es «lanzar» el eco solo al final de la frase para que la cola llene el hueco. Aquí la voz salía seca al
 * canal de su pista y el único eco era el general del género.
 *
 * Cada canción saca UN tratamiento de la baraja de su género (como la voz y el gesto de mandos de acento-303.js), así
 * que dos canciones seguidas no llevan la 303 vestida igual:
 *   seca          como hasta hoy.
 *   eco           eco a corchea con puntillo que rebota de izquierda a derecha, siempre abierto.
 *   eco-lanzado   seca casi siempre; en la segunda mitad del último compás de cada frase de cuatro, la nota se va al eco
 *                 con mucha realimentación y la cola cruza la barra.
 *   phaser        cuatro etapas pasa-todo barridas despacio: el «remolino» sobre la línea.
 *   eco-y-phaser  las dos cosas, con el eco algo más bajo.
 *
 * Cómo entra: trigger-one-shot conecta la voz `acid`, detrás de su saturador, a `entrada(ctx, destino, cuando)` en vez de
 * al canal de la pista. La cadena es una por destino (WeakMap: cada render offline tiene la suya) y desemboca en ese
 * mismo canal, así que fader, sidechain y corte de graves siguen mandando. La 303 del mando (Makina) no pasa por aquí.
 *
 * Se cuelga de window.Acento303 (sin global nuevo). Sin knob: si un tratamiento sobra, se quita de su baraja.
 * PENDIENTE DE OÍR.
 */
(function () {
  'use strict';

  const TRATAMIENTOS = {
    seca:           { eco: 0,    realimentacion: 0.3,  phaser: 0 },
    eco:            { eco: 0.26, realimentacion: 0.42, phaser: 0 },
    'eco-lanzado':  { eco: 0,    realimentacion: 0.5,  phaser: 0, lanzado: 0.5 },   // medido: con 0,75 y 0,6 el pico subía 4 dB y la cola duraba más de 5 s
    phaser:         { eco: 0,    realimentacion: 0.3,  phaser: 0.5 },
    'eco-y-phaser': { eco: 0.2,  realimentacion: 0.4,  phaser: 0.42 },
  };
  // La baraja de cada género. El acid lo prueba todo; goa y psy viven del eco; en los demás la 303 es una voz entre
  // otras y el efecto es un guiño (lanzado o phaser), no una nube constante.
  const BARAJA_POR_GENERO = {
    acid: ['eco', 'phaser', 'eco-lanzado', 'seca', 'eco-y-phaser'],
    goa: ['eco', 'eco-y-phaser', 'eco-lanzado'],
    psytrance: ['eco-lanzado', 'eco', 'eco-y-phaser'],
    trance: ['eco', 'eco-lanzado'],
  };
  const BARAJA_DEL_RESTO = ['eco-lanzado', 'seca', 'phaser'];
  const PASOS_DEL_ECO = 3;                 // corchea con puntillo
  const SEGUNDOS_POR_PASO_DE_RESERVA = 0.11;
  const PASOS_POR_COMPAS = Number(window.STEPS) || 4 * 4;
  const COMPASES_DE_LA_FRASE = 4;

  const cadenaPorDestino = new WeakMap();

  function sorteo(texto) {
    let mezcla = 2166136261 >>> 0;
    for (let indice = 0; indice < texto.length; indice += 1) mezcla = Math.imul(mezcla ^ texto.charCodeAt(indice), 16777619) >>> 0;
    mezcla ^= mezcla >>> 15; mezcla = Math.imul(mezcla, 2246822507) >>> 0; mezcla ^= mezcla >>> 13;
    return mezcla >>> 0;
  }

  /** El tratamiento de ESTA canción: el siguiente de la baraja de su género. */
  function tratamientoDeLaCancion() {
    const estado = window.state || {};
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    const cara = String((estado.autoComposerSongRecipe || {}).name || '');
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const baraja = BARAJA_POR_GENERO[genero] || BARAJA_DEL_RESTO;
    // Recorrido de la baraja, no sorteo por canción: el sorteo daba rachas (tres canciones seguidas con el mismo eco).
    // La cara solo decide por dónde se empieza.
    return baraja[(cancion + sorteo(`${genero}|${cara}|efectos`)) % baraja.length];
  }

  function montarCadena(contexto, destino) {
    const entrada = contexto.createGain();
    const seco = contexto.createGain();
    // Phaser: cuatro pasa-todo en serie; sumado con el seco, sus muescas barren la línea.
    const etapas = Array.from({ length: 4 }, () => {
      const etapa = contexto.createBiquadFilter();
      etapa.type = 'allpass'; etapa.frequency.value = 900; etapa.Q.value = 0.7;
      return etapa;
    });
    const nivelDelPhaser = contexto.createGain(); nivelDelPhaser.gain.value = 0;
    const vaiven = contexto.createOscillator(); vaiven.type = 'sine'; vaiven.frequency.value = 0.13;
    const hondura = contexto.createGain(); hondura.gain.value = 620;
    vaiven.connect(hondura);
    for (const etapa of etapas) hondura.connect(etapa.frequency);
    vaiven.start();
    entrada.connect(seco).connect(destino);
    etapas.reduce((anterior, etapa) => anterior.connect(etapa), entrada).connect(nivelDelPhaser).connect(destino);
    // Eco que rebota: izquierda → derecha → vuelta, con la cola recortada por abajo y por arriba para que no embarre.
    const envio = contexto.createGain(); envio.gain.value = 0;
    const sinGraves = contexto.createBiquadFilter(); sinGraves.type = 'highpass'; sinGraves.frequency.value = 320;
    const sinFilo = contexto.createBiquadFilter(); sinFilo.type = 'lowpass'; sinFilo.frequency.value = 4200;
    const ecoIzquierdo = contexto.createDelay(1.5);
    const ecoDerecho = contexto.createDelay(1.5);
    const vuelta = contexto.createGain(); vuelta.gain.value = 0.4;
    const ladoIzquierdo = contexto.createStereoPanner(); ladoIzquierdo.pan.value = -0.6;
    const ladoDerecho = contexto.createStereoPanner(); ladoDerecho.pan.value = 0.6;
    entrada.connect(envio).connect(sinGraves).connect(sinFilo).connect(ecoIzquierdo);
    ecoIzquierdo.connect(ecoDerecho);
    ecoDerecho.connect(vuelta).connect(sinGraves);
    ecoIzquierdo.connect(ladoIzquierdo).connect(destino);
    ecoDerecho.connect(ladoDerecho).connect(destino);
    return { entrada, seco, nivelDelPhaser, envio, vuelta, ecoIzquierdo, ecoDerecho, tratamiento: '' };
  }

  /** ¿Cae esta nota en la segunda mitad del último compás de la frase? Ahí se lanza el eco. */
  function tocaLanzar() {
    const paso = Number((window.state || {}).playbackStepCounter);
    if (!Number.isFinite(paso)) return false;
    const compas = Math.floor(paso / PASOS_POR_COMPAS);
    const pasoEnElCompas = ((paso % PASOS_POR_COMPAS) + PASOS_POR_COMPAS) % PASOS_POR_COMPAS;
    return compas % COMPASES_DE_LA_FRASE === COMPASES_DE_LA_FRASE - 1 && pasoEnElCompas >= PASOS_POR_COMPAS / 2;
  }

  /**
   * El nodo al que se conecta la voz de la 303 para ESTA nota. Pone la cadena en el tratamiento de la canción y el eco
   * a tempo; si algo falla, devuelve el destino y la voz sale seca, como antes.
   */
  function entrada(contexto, destino, cuando) {
    if (!contexto || !destino || typeof contexto.createStereoPanner !== 'function') return destino;
    try {
      let cadena = cadenaPorDestino.get(destino);
      if (!cadena) { cadena = montarCadena(contexto, destino); cadenaPorDestino.set(destino, cadena); }
      const nombre = tratamientoDeLaCancion();
      const tratamiento = TRATAMIENTOS[nombre] || TRATAMIENTOS.seca;
      const ahora = Math.max(contexto.currentTime, Number(cuando) || 0);
      const segundosPorPaso = (typeof window.stepDuration === 'function' && Number(window.stepDuration()) > 0)
        ? Number(window.stepDuration()) : SEGUNDOS_POR_PASO_DE_RESERVA;
      const retardo = Math.min(1.4, segundosPorPaso * PASOS_DEL_ECO);
      cadena.ecoIzquierdo.delayTime.setTargetAtTime(retardo, ahora, 0.05);
      cadena.ecoDerecho.delayTime.setTargetAtTime(retardo, ahora, 0.05);
      const lanzando = Boolean(tratamiento.lanzado) && tocaLanzar();
      cadena.envio.gain.setTargetAtTime(lanzando ? tratamiento.lanzado : tratamiento.eco, ahora, 0.012);
      // Fuera del lanzamiento la realimentación baja para que la cola del eco lanzado se apague dentro del compás siguiente.
      cadena.vuelta.gain.setTargetAtTime(tratamiento.lanzado && !lanzando ? 0.32 : tratamiento.realimentacion, ahora, 0.05);
      if (cadena.tratamiento !== nombre) {
        // El phaser se mezcla a costa del seco: la suma no sube de nivel al entrar.
        cadena.nivelDelPhaser.gain.setTargetAtTime(tratamiento.phaser, ahora, 0.08);
        cadena.seco.gain.setTargetAtTime(1 - tratamiento.phaser * 0.5, ahora, 0.08);
        cadena.tratamiento = nombre;
      }
      return cadena.entrada;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'efectos de la 303');
      return destino;
    }
  }

  if (window.Acento303) {
    window.Acento303.efectos = { entrada, tratamientoDeLaCancion, tratamientos: Object.keys(TRATAMIENTOS) };
  }
})();
