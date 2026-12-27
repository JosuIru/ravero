// IR sintética de reverb (migrada del monolito). Sin assets externos: ruido con cola.
//
// AMORTIGUACIÓN POR FRECUENCIA (2026-09-08, "sale más densa, sucia y menos envolvente que
// un disco"). La IR de siempre era ruido BLANCO con una cola polinómica: cada reflexión
// llevaba tanta energía a 15 kHz como a 500 Hz, y durante 2,6 s. Ninguna sala hace eso:
// el aire y las paredes se comen los agudos antes que los graves, y por eso una reverb
// real se oscurece según avanza la cola. Sin eso la cola es un "siseo" que se suma al
// charles y a la caja como suciedad —no como espacio— y ensucia los graves porque
// también reverbera el sub. Lo que hace esta versión, y por qué:
//   · pre-delay de ~14 ms: el ataque seco llega ANTES que la sala → claridad sin bajar
//     la dosis de reverb (el truco más viejo de la mezcla).
//   · un puñado de reflexiones tempranas discretas antes de la cola difusa: sensación de
//     sala, no de "eco de cinta".
//   · cola exponencial de verdad (RT60 = `seconds`), no (1 − t)^decay, que corta en seco.
//   · lowpass de un polo cuyo corte BAJA a lo largo de la cola (≈9 kHz → ≈2,5 kHz):
//     la amortiguación del aire; la cola se oscurece como en una sala.
//   · highpass de un polo (~180 Hz) sobre la cola: el sub no reverbera → los graves
//     quedan secos y definidos, la cola vive en medios/agudos.
// Misma firma (ctx, seconds, decay) para los 7 llamadores (fx, instrumentos, drum room,
// caverna industrial, renders offline). `decay` sigue mandando la pendiente: más decay =
// cola más corta relativa a `seconds`. Reversión: REVERB_IR_DAMPING (inlineado el 2026-10-16: siempre activo) = false.
(function () {
  "use strict";

  function createImpulseResponseClasica(ctx, seconds, decay) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < impulse.numberOfChannels; channel += 1) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i += 1) {
        const envelope = (1 - i / length) ** decay;
        data[i] = (AzarDeAudio.tirar() * 2 - 1) * envelope;
      }
    }
    return impulse;
  }

  // CACHÉ DE IR POR (sampleRate, segundos, decay) — 2026-09-08, revisión de CPU en móvil para
  // la radio. La radio construye el grafo ENTERO por cada trozo (OfflineAudioContext nuevo), y
  // el grafo genera 3-4 IR de ruido cada vez: medido en node, 114 ms por grafo con la IR
  // amortiguada (63 con la antigua) en escritorio, o sea varios cientos de ms de hilo
  // principal por trozo en un teléfono, tirados a la basura porque en móvil la radio además
  // RECORTA la IR a 0,8 s después de generarla completa. La IR es ruido: no hay razón para
  // que sea distinta en cada trozo (de hecho cambiaba la sala entre trozos). Un AudioBuffer
  // no pertenece a ningún contexto; solo exige el mismo sampleRate, que va en la clave.
  const cacheIR = new Map();
  // `opciones.sinColaBajoDb` (p. ej. −40): la MISMA sala, cortada donde su envolvente cae ese tanto bajo el arranque. El
  // convolver cuesta en proporción a lo que dura su impulso, oiga alguien la cola o no (ver la sala de batería en
  // create-audio-graph.js): para una reverb que suena muy por debajo de la mezcla, el final de la cola es coste puro.
  function createImpulseResponse(ctx, seconds, decay, opciones) {
    const sinColaBajoDb = opciones && Number(opciones.sinColaBajoDb) < 0 ? Number(opciones.sinColaBajoDb) : null;
    const clave = [Math.round(Number(ctx.sampleRate) || 0), Number(seconds), Number(decay), 'd'].join('|');
    let buffer = cacheIR.get(clave);
    if (!buffer || buffer.sampleRate !== ctx.sampleRate) {
      buffer = generarImpulseResponse(ctx, seconds, decay);
      cacheIR.set(clave, buffer);
    }
    if (sinColaBajoDb === null) return buffer;
    const claveDelCorte = clave + '|corte' + sinColaBajoDb;
    let recortado = cacheIR.get(claveDelCorte);
    if (!recortado || recortado.sampleRate !== ctx.sampleRate) {
      recortado = cortarLaColaInaudible(ctx, buffer, decay, sinColaBajoDb);
      cacheIR.set(claveDelCorte, recortado);
    }
    return recortado;
  }

  // Las mismas muestras del impulso entero hasta el punto en que la envolvente (la exponencial de generarImpulseResponse)
  // cae `decibelios` bajo el arranque, con un fundido corto al final para que el corte no sea un escalón.
  function cortarLaColaInaudible(ctx, impulsoEntero, decay, decibelios) {
    const muestrasDelEntero = impulsoEntero.length;
    const factorDecay = Math.max(0.7, Math.min(1.05, 1.15 - 0.11 * (Number(decay) || 1.5)));
    const alfaCola = Math.log(1000) / (muestrasDelEntero * factorDecay);
    const preDelay = Math.round(ctx.sampleRate * 0.014);
    const muestrasQueQuedan = Math.min(muestrasDelEntero, preDelay + Math.ceil(Math.log(Math.pow(10, -decibelios / 20)) / alfaCola));
    if (muestrasQueQuedan >= muestrasDelEntero) return impulsoEntero;
    const recortado = ctx.createBuffer(impulsoEntero.numberOfChannels, muestrasQueQuedan, ctx.sampleRate);
    const muestrasDelFundido = Math.min(muestrasQueQuedan, Math.round(ctx.sampleRate * 0.04));
    for (let canal = 0; canal < impulsoEntero.numberOfChannels; canal += 1) {
      const destino = recortado.getChannelData(canal);
      destino.set(impulsoEntero.getChannelData(canal).subarray(0, muestrasQueQuedan));
      for (let indice = 0; indice < muestrasDelFundido; indice += 1) destino[muestrasQueQuedan - 1 - indice] *= indice / muestrasDelFundido;
    }
    return recortado;
  }

  function generarImpulseResponse(ctx, seconds, decay) {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * seconds));
    const impulse = ctx.createBuffer(2, length, sampleRate);
    // RT60: la cola cae 60 dB en ≈`seconds`; `decay` (1,1-2,2 en los llamadores) la acorta
    // un poco (2,2 → 91 % del buffer). Medido contra la curva antigua: a 1 s la nueva va
    // ~4 dB por debajo y a 2 s ~12 dB (la antigua solo caía 60 dB en la última muestra).
    const factorDecay = Math.max(0.7, Math.min(1.05, 1.15 - 0.11 * (Number(decay) || 1.5)));
    const rt60Muestras = length * factorDecay;
    const alfaCola = Math.log(1000) / rt60Muestras;           // 60 dB = ×1000
    const preDelay = Math.round(sampleRate * 0.014);
    const corteInicialHz = Number.isFinite(Number(window.REVERB_IR_LP_INICIO_HZ)) ? Number(window.REVERB_IR_LP_INICIO_HZ) : 9000;
    const corteFinalHz = Number.isFinite(Number(window.REVERB_IR_LP_FIN_HZ)) ? Number(window.REVERB_IR_LP_FIN_HZ) : 2500;
    const corteGravesHz = Number.isFinite(Number(window.REVERB_IR_HP_HZ)) ? Number(window.REVERB_IR_HP_HZ) : 180;
    const coefHp = Math.exp(-2 * Math.PI * corteGravesHz / sampleRate);
    // Reflexiones tempranas: tiempos fijos no múltiplos entre sí (no "flutter"), distintos por
    // canal para que la sala tenga anchura desde el primer rebote.
    const tempranasMs = [[19, 0.62], [27, 0.5], [41, 0.42], [53, 0.36], [71, 0.3], [89, 0.24]];
    for (let channel = 0; channel < 2; channel += 1) {
      const data = impulse.getChannelData(channel);
      let estadoLp = 0;
      let estadoHpX = 0; let estadoHpY = 0;
      for (let i = preDelay; i < length; i += 1) {
        const avance = (i - preDelay) / Math.max(1, length - preDelay);
        // Corte que baja de forma geométrica a lo largo de la cola (el oído oye octavas).
        const corteHz = corteInicialHz * Math.pow(corteFinalHz / corteInicialHz, avance);
        const coefLp = 1 - Math.exp(-2 * Math.PI * corteHz / sampleRate);
        const envolvente = Math.exp(-alfaCola * (i - preDelay));
        // Densidad creciente: la cola arranca rala y se vuelve difusa (como una sala).
        const densidad = Math.min(1, 0.25 + avance * 6);
        const ruido = (AzarDeAudio.tirar() < densidad) ? (AzarDeAudio.tirar() * 2 - 1) : 0;
        estadoLp += coefLp * (ruido - estadoLp);
        const y = estadoLp - estadoHpX + coefHp * estadoHpY;   // highpass de un polo
        estadoHpX = estadoLp; estadoHpY = y;
        data[i] = y * envolvente;
      }
      for (const [ms, nivel] of tempranasMs) {
        const idx = preDelay + Math.round(sampleRate * (ms + (channel ? 3 : 0)) / 1000);
        if (idx < length) data[idx] += (channel ? -1 : 1) * nivel * (AzarDeAudio.tirar() * 0.4 + 0.8) * 0.5;
      }
    }
    return impulse;
  }

  window.createImpulseResponse = createImpulseResponse;
})();
