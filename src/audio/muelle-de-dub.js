/**
 * MUELLE DE DUB — la caja del dub suena en un muelle (2026-11-23)
 * =================================================================
 * El usuario, explorando las Roland: «¿algo más?… dales». La máquina de eco de cinta de los estudios de dub traía,
 * además de la cinta (eco-de-cinta.js), una reverb de MUELLE, y es la otra mitad del sonido: la caja o el aro que
 * golpean un muelle y vuelven con ese «boing» metálico que gotea. Un muelle no es una sala: es dispersivo (los agudos
 * viajan más deprisa que los graves, así que cada llegada es un silbido que BAJA, el «drip») y el golpe va y vuelve
 * por el muelle a intervalos fijos, cada vez más flojo y más oscuro.
 *
 * Aquí: una respuesta al impulso sintética (dos muelles por lado, como la unidad de tres muelles), cacheada por
 * contexto, y un envío POR GOLPE desde la caja y el aro de la batería de muestras (real-drum-samples, igual que la
 * caja gated de los ochenta), solo en los géneros y caras de dub. Fuera de ellos `enviar` devuelve null y no se monta
 * un nodo. Namespace: window.MuelleDeDub.
 */
(function () {
  'use strict';

  // Cuánto muelle lleva la caja: el dub de mesa, el más hondo; el ragga digital, el más seco.
  const MUELLE_POR_GENERO = { reggae: 0.3, dub: 0.45, raggamuffin: 0.2, asiandub: 0.3 };
  const MUELLE_POR_CARA = { 'techno:deep-dub': 0.28, 'deephouse:dubby': 0.24 };
  const PIEZAS_CON_MUELLE = /^(snare|rim|sidestick)/;

  const SEGUNDOS = 2.6;
  // Ida y vuelta de cada muelle (s): dos por lado y distintos entre lados, para que las llegadas no coincidan.
  const IDAS_Y_VUELTAS = [[0.037, 0.0515], [0.0435, 0.0589]];
  const PERDIDA_POR_VUELTA = 0.8;
  const DRIP_S = 0.032;
  const DRIP_DESDE_HZ = 4200;
  const DRIP_HASTA_HZ = 180;

  const respuestas = new WeakMap();           // contexto → AudioBuffer
  const muellesPorDestino = new WeakMap();    // contexto → Map(destino → entrada del muelle)

  function respuestaDelMuelle(contexto) {
    if (respuestas.has(contexto)) return respuestas.get(contexto);
    const frecuencia = contexto.sampleRate;
    const largo = Math.round(SEGUNDOS * frecuencia);
    const buffer = contexto.createBuffer(2, largo, frecuencia);
    // Azar con semilla fija: el muelle suena igual en cada carga (y el render es determinista).
    let semilla = 20261123;
    const azar = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296 * 2 - 1; };
    const muestrasDelDrip = Math.round(DRIP_S * frecuencia);
    for (let canal = 0; canal < 2; canal += 1) {
      const datos = buffer.getChannelData(canal);
      // La cola difusa: ruido que se apaga y se oscurece (un paso bajo de un polo que se cierra con el tiempo).
      let suavizado = 0;
      for (let indice = 0; indice < largo; indice += 1) {
        const tiempo = indice / frecuencia;
        const cierre = 0.25 + 0.7 * Math.min(1, tiempo / SEGUNDOS);
        suavizado += (azar() - suavizado) * (1 - cierre);
        datos[indice] = suavizado * 0.22 * Math.exp(-tiempo / 0.75);
      }
      // Las llegadas: cada muelle devuelve el golpe cada ida y vuelta, más flojo, y el silbido baja más oscuro.
      for (const idaYVuelta of IDAS_Y_VUELTAS[canal]) {
        for (let vuelta = 0, cuando = 0.006 + canal * 0.0023; cuando < SEGUNDOS - DRIP_S; vuelta += 1, cuando += idaYVuelta) {
          const fuerza = PERDIDA_POR_VUELTA ** vuelta;
          if (fuerza < 0.008) break;
          const techo = DRIP_DESDE_HZ * (0.94 ** vuelta);
          const desde = Math.round(cuando * frecuencia);
          let fase = azar() * Math.PI;
          for (let paso = 0; paso < muestrasDelDrip && desde + paso < largo; paso += 1) {
            const avance = paso / muestrasDelDrip;
            const hercios = techo * (DRIP_HASTA_HZ / techo) ** avance;
            fase += (2 * Math.PI * hercios) / frecuencia;
            const ventana = Math.sin(Math.PI * avance) ** 2;
            datos[desde + paso] += 0.5 * fuerza * ventana * Math.sin(fase);
          }
        }
      }
    }
    respuestas.set(contexto, buffer);
    return buffer;
  }

  function muellePara(contexto, destino) {
    let porDestino = muellesPorDestino.get(contexto);
    if (!porDestino) { porDestino = new Map(); muellesPorDestino.set(contexto, porDestino); }
    let entrada = porDestino.get(destino);
    if (entrada) return entrada;
    // El muelle no lleva grave (el de verdad apenas pasa de 150 Hz hacia abajo) ni el aire de arriba.
    entrada = contexto.createBiquadFilter();
    entrada.type = 'highpass'; entrada.frequency.value = 220; entrada.Q.value = 0.6;
    const convolucion = contexto.createConvolver();
    convolucion.normalize = true;
    convolucion.buffer = respuestaDelMuelle(contexto);
    const pasoBajo = contexto.createBiquadFilter();
    pasoBajo.type = 'lowpass'; pasoBajo.frequency.value = 5200; pasoBajo.Q.value = 0.5;
    entrada.connect(convolucion);
    convolucion.connect(pasoBajo);
    pasoBajo.connect(destino);
    porDestino.set(destino, entrada);
    return entrada;
  }

  function cuantoMuelle() {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const cara = receta && receta.name ? genero + ':' + String(receta.name).toLowerCase() : '';
    return MUELLE_POR_CARA[cara] ?? MUELLE_POR_GENERO[genero] ?? 0;
  }

  /**
   * Un golpe de caja al muelle: conecta `fuente` a un envío propio hacia el muelle del destino. Devuelve el envío
   * (quien llama lo suelta con la voz) o null si esta pieza o este género no llevan muelle.
   */
  function enviar(contexto, fuente, destino, pieza, fuerza) {
    if (!contexto || !fuente || !destino || !PIEZAS_CON_MUELLE.test(String(pieza || ''))) return null;
    const nivel = cuantoMuelle();
    if (!nivel) return null;
    try {
      const envio = contexto.createGain();
      envio.gain.value = nivel * Math.max(0, Math.min(1.4, Number(fuerza) || 1));
      fuente.connect(envio);
      envio.connect(muellePara(contexto, destino));
      return envio;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'muelle de dub: enviar (la caja suena sin muelle)');
      return null;
    }
  }

  window.MuelleDeDub = Object.freeze({ enviar, enUso: () => cuantoMuelle() > 0, respuestaDelMuelle });
})();
