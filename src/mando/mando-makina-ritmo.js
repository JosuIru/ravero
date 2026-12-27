/**
 * MANDO MÓVIL — LA MAKINA: LA CAJA DE RITMOS (2026-11-23)
 * =======================================================
 * El usuario: «el mando es nuestra Makina». En una TR de Roland el patrón corre solo —dieciséis pasos y la luz que
 * los recorre— y el que la toca cambia de patrón, mete un relleno y gira la afinación del bombo mientras suena.
 * Eso es lo que este archivo toca: el móvil pinta los pasos y Ravero los pone en su rejilla (mando-makina-reloj.js).
 *
 *   {tipo:"caja-de-ritmos", maquina, compases:[{pieza:[16 × 0|1|2]}, …], afinacion?:{pieza:st}, caida?:{pieza:×},
 *    nivel, swing?, desorden?, callaLaBateria?}
 *     maquina     "808" | "909" | "707" | "727" | "cr78" | "606"
 *     compases    uno (A o B), dos (A y B) o la cadena: el compás N toca compases[N % largo]. 0 calla, 1 golpe,
 *                 2 acento (más fuerte), como el botón de acento de una TR.
 *     afinacion   semitonos por pieza (−12..12): el Tune de la 909
 *     caida       multiplica la cola de cada pieza (0,25..2; 1 = la de fábrica): el Decay
 *     swing       0..1 — retrasa las semicorcheas pares hasta medio paso (el Shuffle de la 909)
 *     feelPorPieza {pieza: ms} — −20..20 ms: la pieza siempre un pelín antes o después (11-23, cuarta tanda: la caja
 *                 que va algo tarde es lo que hace respirar a una caja de ritmos)
 *     compases    hasta OCHO: la cadena de patrones (A A A B, el modo pista de la 909); el compás N toca el N % largo
 *     swingPorPieza {pieza: 0..1} — el shuffle de ESA pieza, por encima del general (11-23, tercera tanda: el de las
 *                 grooveboxes de los noventa, charles con swing y bombo recto). La pieza que no viene, el general.
 *     desorden    0..1 — el Scatter de la TR-8S: mientras se mantiene, el compás se trocea y se repite
 *     alCompas    true: el patrón nuevo entra en el 1 del compás siguiente (cambiar de A a B sin cortar)
 *     rellenoCada 0, 4 u 8 — el RELLENO AUTOMÁTICO (11-23, cuarta tanda): el último compás de cada frase de 4 u 8 es un
 *                 relleno, sin tocar nada, como la CR-78. 0 (o sin el campo) = solo los que se piden.
 *     silenciadas [pieza…] — SILENCIAR EN VIVO (11-23, quinta tanda): esas piezas no suenan, el patrón no se toca
 *                 (quitar el bombo en el break y meterlo de golpe). También suelto, sin compases.
 *     redobles    [{pieza:[16 × 1..4]}, …] — uno por compás, alineado con `compases`: un paso que da 2, 3 o 4 golpes
 *                 seguidos dentro de su semicorchea (el ratchet; los redobles de charles del trap y del electro)
 *     bombeo      0..1 — el bombo de la caja hunde la música de Ravero en cada golpe (el sidechain del motor,
 *                 pumpSidechain sobre musicDuckGainNode): la caja suena DENTRO de la canción, no encima
 *     probabilidades [{pieza:[16 × 0,25..1]}, …] — PROBABILIDAD POR PASO (11-23, séptima tanda): alineado con
 *                 `compases` como los redobles; ese paso suena solo esa fracción de las veces (la caja fantasma o el
 *                 charles que varían solos, sin que nadie toque). 1 = siempre; sin el campo, todos a 1.
 *   {tipo:"caja-de-ritmos", relleno:true}   el compás siguiente es un relleno, y luego vuelve el patrón
 *   {tipo:"caja-de-ritmos", golpe:pieza, maquina?, velocidad?}   un golpe YA (11-23, «grabar tocando»: el móvil escribe
 *                                           el golpe en su paso y además lo oyes al tocarlo, como en una TR)
 *   {tipo:"caja-de-ritmos", compases:[]}    calla
 *   {tipo:"caja-de-ritmos", motion:{pasos, desorden?:[…], afinacion?:{pieza:[…]}}|null}   el MOTION: lo que se giró
 *                                           durante uno o dos compases (un valor por paso, null = sin tocar), en bucle
 *
 * El móvil repite el patrón cada 3 s; si deja de hacerlo, el patrón cae solo a los 8 s.
 *
 * CÓMO SUENA. Si Ravero tiene los kits de la máquina (MaquinasDeRitmo, de la sesión de los kits 707/727/CR-78), suena
 * con ellos —también con la radio: un AudioBuffer vale en cualquier contexto, y se le pasan el de la radio y su
 * entrada para el mando—; si no, con una voz propia por máquina hecha de osciladores y ruido, como la circuitería analógica de
 * la 808 y la CR-78 (seis cuadradas desafinadas para el charles de la 808, dos para su cencerro, un seno que cae
 * para el bombo). Sale directa al máster como el resto de instrumentos del móvil, así que el fader de Batería del
 * motor no la calla: mientras suena, el grupo de batería de Ravero se aparta con un aporte (como el bajo del mando)
 * y vuelve al callarse el patrón. `callaLaBateria:false` la toca encima de la de la canción.
 *
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const PASOS = 16;
  const CADUCA_SIN_NOTICIAS_MS = 8000;
  const LARGO_DE_LA_CADENA = 8;          // compases de patrón encadenados como mucho
  const MAQUINAS = ['808', '909', '707', '727', 'cr78', '606'];
  const PIEZAS = ['kick', 'snare', 'clap', 'hihat', 'hihat-open', 'rimshot', 'cowbell', 'tom-hi', 'tom-lo', 'conga', 'bongo', 'ride', 'crash'];
  const VELOCIDAD_DEL_GOLPE = 0.72;
  const VELOCIDAD_DEL_ACENTO = 1;
  const GANANCIA_DE_LA_CAJA = 0.55;     // a nivel 1 la caja se pone a la altura de la música, sin taparla
  const ENVIO_A_LA_REVERB = 0.08;       // seca, como sale una caja de ritmos por su salida de mezcla
  const APORTE = 'cajaDeRitmosDelMovil';

  // ── LAS VOCES DE CADA MÁQUINA ───────────────────────────────────────────────────────────────────────────────────
  // Cada pieza es una receta de capas: `tono` (oscilador con caída de altura), `ruido` (ruido filtrado) y `metal`
  // (varias cuadradas desafinadas por un paso banda: el charles y el cencerro de la 808 son literalmente eso).
  // Frecuencias en Hz, caídas en segundos, niveles 0..1. Afinación y Decay del móvil escalan altura y caídas.
  const METAL_808 = [205.3, 304.4, 369.6, 522.7, 540, 800];
  const VOCES = {
    // 808: bombo largo que retumba, caja de dos tonos con ruido, palmada de tres ráfagas, cencerro de dos cuadradas.
    808: {
      kick: [{ capa: 'tono', desde: 160, hasta: 48, cae: 0.06, caida: 0.75, nivel: 1 }],
      snare: [{ capa: 'tono', desde: 238, hasta: 180, cae: 0.02, caida: 0.11, nivel: 0.45 }, { capa: 'tono', desde: 476, hasta: 330, cae: 0.02, caida: 0.07, nivel: 0.25 }, { capa: 'ruido', filtro: 'highpass', frecuencia: 1800, caida: 0.16, nivel: 0.55 }],
      clap: [{ capa: 'palmada', frecuencia: 1100, caida: 0.22, nivel: 0.7 }],
      hihat: [{ capa: 'metal', parciales: METAL_808, paso: 10000, caida: 0.045, nivel: 0.45 }],
      'hihat-open': [{ capa: 'metal', parciales: METAL_808, paso: 10000, caida: 0.32, nivel: 0.4 }],
      rimshot: [{ capa: 'tono', desde: 1700, hasta: 1650, cae: 0.01, caida: 0.018, nivel: 0.45, onda: 'triangle' }, { capa: 'tono', desde: 480, hasta: 470, cae: 0.01, caida: 0.02, nivel: 0.3 }],
      cowbell: [{ capa: 'metal', parciales: [540, 800], paso: 2640, q: 1.4, caida: 0.28, nivel: 0.55 }],
      'tom-hi': [{ capa: 'tono', desde: 260, hasta: 200, cae: 0.08, caida: 0.32, nivel: 0.7 }],
      'tom-lo': [{ capa: 'tono', desde: 150, hasta: 112, cae: 0.08, caida: 0.42, nivel: 0.75 }],
      conga: [{ capa: 'tono', desde: 340, hasta: 300, cae: 0.03, caida: 0.18, nivel: 0.6 }],
      bongo: [{ capa: 'tono', desde: 520, hasta: 470, cae: 0.02, caida: 0.12, nivel: 0.55 }],
      ride: [{ capa: 'metal', parciales: METAL_808, paso: 8000, caida: 1.1, nivel: 0.25 }],
      crash: [{ capa: 'metal', parciales: METAL_808, paso: 7000, caida: 1.4, nivel: 0.3 }, { capa: 'ruido', filtro: 'highpass', frecuencia: 5000, caida: 1.2, nivel: 0.25 }],
    },
    // 909: bombo con chasquido y menos cola, caja con más ruido y brillo, charles más fino y metálico.
    909: {
      kick: [{ capa: 'tono', desde: 230, hasta: 52, cae: 0.035, caida: 0.42, nivel: 1 }, { capa: 'ruido', filtro: 'highpass', frecuencia: 3200, caida: 0.006, nivel: 0.5 }],
      snare: [{ capa: 'tono', desde: 260, hasta: 190, cae: 0.015, caida: 0.09, nivel: 0.4 }, { capa: 'ruido', filtro: 'highpass', frecuencia: 2600, caida: 0.2, nivel: 0.7 }],
      clap: [{ capa: 'palmada', frecuencia: 1400, caida: 0.28, nivel: 0.75 }],
      hihat: [{ capa: 'metal', parciales: METAL_808.map((f) => f * 1.4), paso: 11500, caida: 0.04, nivel: 0.38 }, { capa: 'ruido', filtro: 'highpass', frecuencia: 9000, caida: 0.035, nivel: 0.25 }],
      'hihat-open': [{ capa: 'metal', parciales: METAL_808.map((f) => f * 1.4), paso: 11000, caida: 0.42, nivel: 0.33 }, { capa: 'ruido', filtro: 'highpass', frecuencia: 9000, caida: 0.4, nivel: 0.2 }],
      rimshot: [{ capa: 'tono', desde: 1900, hasta: 1800, cae: 0.01, caida: 0.016, nivel: 0.45, onda: 'triangle' }, { capa: 'ruido', filtro: 'bandpass', frecuencia: 2500, caida: 0.012, nivel: 0.3 }],
      cowbell: [{ capa: 'metal', parciales: [560, 845], paso: 2800, q: 1.4, caida: 0.22, nivel: 0.5 }],
      'tom-hi': [{ capa: 'tono', desde: 300, hasta: 210, cae: 0.06, caida: 0.26, nivel: 0.7 }, { capa: 'ruido', filtro: 'bandpass', frecuencia: 1200, caida: 0.04, nivel: 0.2 }],
      'tom-lo': [{ capa: 'tono', desde: 180, hasta: 120, cae: 0.06, caida: 0.34, nivel: 0.75 }, { capa: 'ruido', filtro: 'bandpass', frecuencia: 800, caida: 0.04, nivel: 0.2 }],
      conga: [{ capa: 'tono', desde: 330, hasta: 290, cae: 0.03, caida: 0.16, nivel: 0.6 }],
      bongo: [{ capa: 'tono', desde: 500, hasta: 450, cae: 0.02, caida: 0.1, nivel: 0.55 }],
      ride: [{ capa: 'metal', parciales: METAL_808.map((f) => f * 1.9), paso: 9000, caida: 1.3, nivel: 0.22 }, { capa: 'ruido', filtro: 'bandpass', frecuencia: 7500, caida: 0.9, nivel: 0.12 }],
      crash: [{ capa: 'ruido', filtro: 'highpass', frecuencia: 4500, caida: 1.5, nivel: 0.4 }, { capa: 'metal', parciales: METAL_808.map((f) => f * 2.3), paso: 8000, caida: 1.2, nivel: 0.2 }],
    },
    // 707: la del italo y el primer house de Chicago. Golpes cortos y secos, de muestra, sin cola analógica.
    707: {
      kick: [{ capa: 'tono', desde: 140, hasta: 58, cae: 0.03, caida: 0.26, nivel: 0.95 }, { capa: 'ruido', filtro: 'lowpass', frecuencia: 1500, caida: 0.01, nivel: 0.3 }],
      snare: [{ capa: 'tono', desde: 220, hasta: 205, cae: 0.01, caida: 0.07, nivel: 0.35 }, { capa: 'ruido', filtro: 'bandpass', frecuencia: 3000, q: 0.8, caida: 0.12, nivel: 0.7 }],
      clap: [{ capa: 'palmada', frecuencia: 1600, caida: 0.16, nivel: 0.8 }],
      hihat: [{ capa: 'ruido', filtro: 'highpass', frecuencia: 8500, caida: 0.035, nivel: 0.5 }],
      'hihat-open': [{ capa: 'ruido', filtro: 'highpass', frecuencia: 7500, caida: 0.3, nivel: 0.42 }],
      rimshot: [{ capa: 'tono', desde: 2100, hasta: 2000, cae: 0.01, caida: 0.012, nivel: 0.5, onda: 'square' }],
      cowbell: [{ capa: 'metal', parciales: [587, 845], paso: 3000, q: 2, caida: 0.16, nivel: 0.5 }],
      'tom-hi': [{ capa: 'tono', desde: 280, hasta: 240, cae: 0.04, caida: 0.2, nivel: 0.65 }],
      'tom-lo': [{ capa: 'tono', desde: 170, hasta: 145, cae: 0.04, caida: 0.26, nivel: 0.7 }],
      conga: [{ capa: 'tono', desde: 360, hasta: 330, cae: 0.02, caida: 0.14, nivel: 0.55 }],
      bongo: [{ capa: 'tono', desde: 560, hasta: 520, cae: 0.015, caida: 0.09, nivel: 0.5 }],
      ride: [{ capa: 'ruido', filtro: 'bandpass', frecuencia: 6500, q: 1.2, caida: 0.9, nivel: 0.3 }],
      crash: [{ capa: 'ruido', filtro: 'highpass', frecuencia: 4000, caida: 1.1, nivel: 0.42 }],
    },
    // 727: la percusión latina de máquina. Bongós, congas, timbal, agogó y claves, con su silbido de juguete.
    727: {
      bongo: [{ capa: 'tono', desde: 620, hasta: 560, cae: 0.015, caida: 0.1, nivel: 0.55 }],
      conga: [{ capa: 'tono', desde: 410, hasta: 360, cae: 0.02, caida: 0.16, nivel: 0.6 }],
      'tom-hi': [{ capa: 'tono', desde: 720, hasta: 690, cae: 0.01, caida: 0.14, nivel: 0.45 }, { capa: 'ruido', filtro: 'bandpass', frecuencia: 3500, caida: 0.08, nivel: 0.3 }],   // timbal
      'tom-lo': [{ capa: 'tono', desde: 250, hasta: 220, cae: 0.03, caida: 0.22, nivel: 0.65 }],   // tumbadora grave
      cowbell: [{ capa: 'metal', parciales: [910, 1360], paso: 3600, q: 2.5, caida: 0.18, nivel: 0.5 }],   // agogó
      rimshot: [{ capa: 'tono', desde: 2500, hasta: 2500, cae: 0.01, caida: 0.035, nivel: 0.45, onda: 'sine' }],   // claves
      kick: [{ capa: 'tono', desde: 140, hasta: 58, cae: 0.03, caida: 0.26, nivel: 0.9 }],
      hihat: [{ capa: 'ruido', filtro: 'bandpass', frecuencia: 6000, q: 1.5, caida: 0.05, nivel: 0.4 }],   // maraca
    },
    // CR-78: la caja de ritmos frágil del synth-pop de los 80. Bombo blando y pequeño, caja fina, charles que es
    // un «tss» de metal, y percusión de juguete.
    cr78: {
      kick: [{ capa: 'tono', desde: 100, hasta: 64, cae: 0.04, caida: 0.22, nivel: 0.8 }],
      snare: [{ capa: 'tono', desde: 320, hasta: 290, cae: 0.01, caida: 0.05, nivel: 0.3 }, { capa: 'ruido', filtro: 'bandpass', frecuencia: 2200, q: 1.1, caida: 0.09, nivel: 0.55 }],
      rimshot: [{ capa: 'tono', desde: 1250, hasta: 1200, cae: 0.01, caida: 0.02, nivel: 0.45, onda: 'triangle' }],
      hihat: [{ capa: 'metal', parciales: METAL_808.map((f) => f * 1.7), paso: 12500, q: 2, caida: 0.03, nivel: 0.42 }],
      'hihat-open': [{ capa: 'metal', parciales: METAL_808.map((f) => f * 1.7), paso: 11000, q: 1.5, caida: 0.6, nivel: 0.3 }],   // el címbalo
      cowbell: [{ capa: 'metal', parciales: [790, 1180], paso: 3200, q: 3, caida: 0.09, nivel: 0.45 }],
      bongo: [{ capa: 'tono', desde: 470, hasta: 440, cae: 0.01, caida: 0.08, nivel: 0.5 }],
      conga: [{ capa: 'tono', desde: 280, hasta: 260, cae: 0.02, caida: 0.13, nivel: 0.55 }],
      clap: [{ capa: 'ruido', filtro: 'bandpass', frecuencia: 4500, q: 0.9, caida: 0.06, nivel: 0.45 }],   // la pandereta
    },
    // 606: la hermana pequeña de la 303. Todo más fino y más corto que en la 808: bombo agudo y seco, caja de ruido
    // brillante, charles de metal más arriba.
    606: {
      kick: [{ capa: 'tono', desde: 150, hasta: 62, cae: 0.006, caida: 0.1, nivel: 0.85 }],
      snare: [{ capa: 'tono', desde: 305, hasta: 300, cae: 0.01, caida: 0.03, nivel: 0.3 }, { capa: 'ruido', filtro: 'highpass', frecuencia: 2500, caida: 0.06, nivel: 0.55 }],
      hihat: [{ capa: 'metal', parciales: METAL_808.map((f) => f * 1.2), paso: 11000, q: 1.6, caida: 0.012, nivel: 0.4 }],
      'hihat-open': [{ capa: 'metal', parciales: METAL_808.map((f) => f * 1.2), paso: 10500, q: 1.4, caida: 0.16, nivel: 0.32 }],
      'tom-hi': [{ capa: 'tono', desde: 345, hasta: 230, cae: 0.018, caida: 0.11, nivel: 0.6 }],
      'tom-lo': [{ capa: 'tono', desde: 225, hasta: 150, cae: 0.018, caida: 0.13, nivel: 0.65 }],
      crash: [{ capa: 'metal', parciales: METAL_808.map((f) => f * 1.2), paso: 9000, q: 0.9, caida: 0.7, nivel: 0.3 }],
    },
  };

  const ruidoPorContexto = new WeakMap();
  function ruido(ctx) {
    let buffer = ruidoPorContexto.get(ctx);
    if (!buffer) {
      buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate);
      const muestras = buffer.getChannelData(0);
      for (let indice = 0; indice < muestras.length; indice += 1) muestras[indice] = Math.random() * 2 - 1;
      ruidoPorContexto.set(ctx, buffer);
    }
    return buffer;
  }

  /** Una envolvente de golpe: sube en 1 ms al pico y cae exponencial; devuelve cuándo ha muerto. */
  function golpe(ganancia, cuando, pico, caida) {
    ganancia.gain.setValueAtTime(0.0001, cuando);
    ganancia.gain.linearRampToValueAtTime(Math.max(0.0002, pico), cuando + 0.001);
    ganancia.gain.setTargetAtTime(0.0001, cuando + 0.001, Math.max(0.003, caida) / 4);
    return cuando + 0.001 + Math.max(0.003, caida) * 1.6;
  }

  function capaDeTono(ctx, destino, receta, cuando, fuerza, altura, cola) {
    const oscilador = ctx.createOscillator();
    oscilador.type = receta.onda || 'sine';
    const nyquist = ctx.sampleRate / 2 - 100;
    oscilador.frequency.setValueAtTime(Math.min(nyquist, receta.desde * altura), cuando);
    oscilador.frequency.setTargetAtTime(Math.min(nyquist, receta.hasta * altura), cuando, receta.cae / 3);
    const ganancia = ctx.createGain();
    const fin = golpe(ganancia, cuando, receta.nivel * fuerza, receta.caida * cola);
    oscilador.connect(ganancia).connect(destino);
    oscilador.start(cuando);
    oscilador.stop(fin);
  }

  function capaDeRuido(ctx, destino, receta, cuando, fuerza, altura, cola) {
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido(ctx);
    const filtro = ctx.createBiquadFilter();
    filtro.type = receta.filtro;
    filtro.frequency.value = Math.min(ctx.sampleRate / 2 - 100, receta.frecuencia * altura);
    if (receta.q) filtro.Q.value = receta.q;
    const ganancia = ctx.createGain();
    const fin = golpe(ganancia, cuando, receta.nivel * fuerza, receta.caida * cola);
    fuente.connect(filtro).connect(ganancia).connect(destino);
    fuente.start(cuando, Math.random() * 0.5);
    fuente.stop(fin);
  }

  function capaDeMetal(ctx, destino, receta, cuando, fuerza, altura, cola) {
    const pasoBanda = ctx.createBiquadFilter();
    pasoBanda.type = 'bandpass';
    pasoBanda.frequency.value = Math.min(ctx.sampleRate / 2 - 100, receta.paso * altura);
    pasoBanda.Q.value = receta.q || 0.9;
    const ganancia = ctx.createGain();
    const fin = golpe(ganancia, cuando, receta.nivel * fuerza, receta.caida * cola);
    pasoBanda.connect(ganancia).connect(destino);
    const reparto = 1 / Math.sqrt(receta.parciales.length);
    for (const parcial of receta.parciales) {
      const oscilador = ctx.createOscillator();
      oscilador.type = 'square';
      oscilador.frequency.value = parcial * altura;
      const nivelDelParcial = ctx.createGain();
      nivelDelParcial.gain.value = reparto;
      oscilador.connect(nivelDelParcial).connect(pasoBanda);
      oscilador.start(cuando);
      oscilador.stop(fin);
    }
  }

  /** La palmada analógica: tres ráfagas de ruido muy seguidas (las manos que no caen a la vez) y la cola de la sala. */
  function capaDePalmada(ctx, destino, receta, cuando, fuerza, altura, cola) {
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'bandpass';
    filtro.frequency.value = receta.frecuencia * altura;
    filtro.Q.value = 1.4;
    filtro.connect(destino);
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido(ctx);
    const ganancia = ctx.createGain();
    const pico = receta.nivel * fuerza;
    ganancia.gain.setValueAtTime(0.0001, cuando);
    for (let rafaga = 0; rafaga < 3; rafaga += 1) {
      const inicio = cuando + rafaga * 0.011;
      ganancia.gain.setValueAtTime(pico, inicio);
      ganancia.gain.setTargetAtTime(pico * 0.15, inicio, 0.003);
    }
    const cuandoCola = cuando + 0.033;
    ganancia.gain.setValueAtTime(pico * 0.8, cuandoCola);
    ganancia.gain.setTargetAtTime(0.0001, cuandoCola, (receta.caida * cola) / 4);
    fuente.connect(ganancia).connect(filtro);
    fuente.start(cuando, Math.random() * 0.5);
    fuente.stop(cuandoCola + receta.caida * cola * 1.6);
  }

  const CAPAS = { tono: capaDeTono, ruido: capaDeRuido, metal: capaDeMetal, palmada: capaDePalmada };

  /** Suena una pieza con la voz propia de `maquina`; false si esa máquina no la tiene. */
  function tocarConVozPropia({ ctx, destino, maquina, pieza, velocidad, cuando, afinacion, caida }) {
    const receta = (VOCES[maquina] || VOCES['808'])[pieza];
    if (!receta) return false;
    const altura = 2 ** ((Number(afinacion) || 0) / 12);
    const cola = Math.max(0.25, Math.min(2, Number(caida) || 1));
    const fuerza = velocidad * GANANCIA_DE_LA_CAJA;
    for (const capa of receta) CAPAS[capa.capa](ctx, destino, capa, cuando, fuerza, altura, cola);
    return true;
  }

  /** Con los kits de la máquina si Ravero los tiene (MaquinasDeRitmo); si no, con la voz propia. */
  function tocarPieza(golpeDeLaCaja) {
    const kits = window.MaquinasDeRitmo;
    if (kits && typeof kits.tocar === 'function') {
      try {
        if (kits.tocar(golpeDeLaCaja) === true) return true;
      } catch (error) {
        window.RedDeFallos?.avisar(error, 'los kits de la Makina');
      }
    }
    return tocarConVozPropia(golpeDeLaCaja);
  }

  // ── EL SECUENCIADOR ───────────────────────────────────────────────────────────────────────────────────────────

  // Los redobles de cada compás, colgados de su patrón (el patrón solo tiene piezas: así no se mezclan).
  const redoblesDe = new WeakMap();
  const BAJADA_DEL_REDOBLE = 0.82;      // cada golpe del redoble, algo más flojo que el anterior
  // Y sus probabilidades, igual: en el mismo patrón, para que la cadena lleve las suyas compás a compás.
  const probabilidadesDe = new WeakMap();
  const PROBABILIDAD_MINIMA = 0.25;
  const cajas = new Map();   // origen → { maquina, compases, pendiente, afinacion, caida, nivel, swing, swingPorPieza, desorden, relleno, callaLaBateria, hora }
  // Tras el pánico, el móvil que seguía tocando calla hasta que él mismo pare: si no, su recuerdo lo volvería a encender.
  const silenciados = new Set();

  function patronSaneado(patron) {
    const limpio = {};
    if (!patron || typeof patron !== 'object') return limpio;
    for (const pieza of PIEZAS) {
      const pasos = patron[pieza];
      if (!Array.isArray(pasos)) continue;
      const fila = Array.from({ length: PASOS }, (_vacio, indice) => {
        const valor = Number(pasos[indice]);
        return valor === 1 || valor === 2 ? valor : 0;
      });
      if (fila.some((valor) => valor > 0)) limpio[pieza] = fila;
    }
    return limpio;
  }

  function numeroPorPieza(tabla, minimo, maximo, neutro) {
    const salida = {};
    for (const pieza of PIEZAS) {
      const valor = Number(tabla && tabla[pieza]);
      salida[pieza] = Number.isFinite(valor) ? Math.max(minimo, Math.min(maximo, valor)) : neutro;
    }
    return salida;
  }

  const acotado = (valor, minimo, maximo, porDefecto) => (Number.isFinite(Number(valor)) ? Math.max(minimo, Math.min(maximo, Number(valor))) : porDefecto);

  /**
   * El relleno: la primera mitad del compás es el patrón; la segunda, un redoble que crece hacia el 1 siguiente,
   * con los toms bajando si la máquina los tiene (en la 727, las congas y los bongós), y un plato en el 1 de después.
   */
  function rellenoDe(patron, maquina) {
    const voces = VOCES[maquina] || VOCES['808'];
    const relleno = {};
    for (const [pieza, pasos] of Object.entries(patron)) relleno[pieza] = pasos.map((valor, paso) => (paso < 8 ? valor : 0));
    const vacia = () => Array.from({ length: PASOS }, () => 0);
    const parche = voces.snare ? 'snare' : (voces.conga ? 'conga' : 'rimshot');
    const agudo = voces['tom-hi'] ? 'tom-hi' : (voces.bongo ? 'bongo' : parche);
    const grave = voces['tom-lo'] ? 'tom-lo' : (voces.conga ? 'conga' : parche);
    const forma = Math.floor(Math.random() * 3);
    const golpes = forma === 0
      ? [[8, parche, 1], [10, parche, 1], [12, parche, 1], [13, parche, 1], [14, parche, 2], [15, parche, 2]]
      : forma === 1
        ? [[8, parche, 1], [10, agudo, 1], [11, agudo, 1], [12, agudo, 2], [13, grave, 1], [14, grave, 2], [15, grave, 2]]
        : [[8, parche, 1], [9, parche, 1], [10, parche, 1], [11, parche, 1], [12, agudo, 2], [13, agudo, 1], [14, grave, 2], [15, parche, 2]];
    for (const [paso, pieza, fuerza] of golpes) {
      relleno[pieza] = relleno[pieza] || vacia();
      relleno[pieza][paso] = fuerza;
    }
    if (voces.kick && patron.kick) { relleno.kick = relleno.kick || vacia(); relleno.kick[8] = Math.max(relleno.kick[8], 1); }
    return relleno;
  }

  const PASOS_DE_MOTION = [16, 32];
  function filaDeMotion(fila, pasos, minimo, maximo) {
    if (!Array.isArray(fila)) return null;
    const limpia = Array.from({ length: pasos }, (_vacio, indice) => {
      const valor = fila[indice];
      return valor === null || valor === undefined || !Number.isFinite(Number(valor)) ? null : Math.max(minimo, Math.min(maximo, Number(valor)));
    });
    return limpia.some((valor) => valor !== null) ? limpia : null;
  }
  function motionSaneado(motion) {
    if (!motion || !PASOS_DE_MOTION.includes(Number(motion.pasos))) return null;
    const pasos = Number(motion.pasos);
    const limpio = { pasos, desorden: filaDeMotion(motion.desorden, pasos, 0, 1), afinacion: {} };
    for (const pieza of PIEZAS) {
      const fila = filaDeMotion(motion.afinacion && motion.afinacion[pieza], pasos, -12, 12);
      if (fila) limpio.afinacion[pieza] = fila;
    }
    return limpio.desorden || Object.keys(limpio.afinacion).length ? limpio : null;
  }
  /** Lo grabado en este paso, o lo de siempre si ese mando no se grabó. */
  function grabado(fila, paso, pasos, siNo) {
    if (!fila) return siNo;
    const valor = fila[((paso % pasos) + pasos) % pasos];
    return valor === null ? siNo : valor;
  }

  /** El Scatter: con `desorden`, algunos pasos repiten uno anterior del compás (el tartamudeo de un buffer). */
  function pasoDesordenado(pasoEnCompas, desorden) {
    if (!(desorden > 0) || Math.random() > desorden * 0.75) return pasoEnCompas;
    const atras = [1, 2, 4, 8][Math.floor(Math.random() * 4)];
    return Math.random() < 0.2 ? PASOS - 1 - pasoEnCompas : ((pasoEnCompas - atras) % PASOS + PASOS) % PASOS;
  }

  const ANTICIPO_EN_LA_RADIO_S = 0.6;   // los parones del hilo al montar cada trozo (mando-makina-reloj.js)
  function alPaso(momento) {
    const ahora = Date.now();
    for (const [origen, caja] of cajas) if (ahora - caja.hora > CADUCA_SIN_NOTICIAS_MS) cajas.delete(origen);
    if (!cajas.size) { apagar(); return; }
    const p = window.MandoMovil;
    const reloj = p && p.makina;
    if (!reloj) return;
    const destino = reloj.salida('caja-de-ritmos', momento.ctx, ENVIO_A_LA_REVERB);
    if (!destino) return;
    if (momento.sola) reloj.abrirSiNoHayMusica(momento.ctx);
    let algunaCallaLaBateria = false;
    for (const caja of cajas.values()) {
      if (momento.pasoEnCompas === 0) {
        if (caja.pendiente) { caja.compases = caja.pendiente; caja.pendiente = null; }
        // El relleno automático: el último compás de cada frase (el compás N con N + 1 múltiplo de 4 u 8).
        if (caja.rellenoCada && caja.relleno === null && (momento.compas + 1) % caja.rellenoCada === 0) caja.relleno = momento.compas;
        // El relleno pedido toca el compás que empieza ahora; el de después vuelve el patrón, con un plato en su 1.
        if (caja.relleno === 'pedido') caja.relleno = momento.compas;
        else if (Number.isFinite(caja.relleno) && caja.relleno < momento.compas) {
          const plato = (VOCES[caja.maquina] || {}).crash ? 'crash' : 'hihat-open';
          tocarPieza({ ctx: momento.ctx, destino, maquina: caja.maquina, pieza: plato, velocidad: VELOCIDAD_DEL_ACENTO * caja.nivel, cuando: momento.cuando, afinacion: caja.afinacion[plato], caida: caja.caida[plato], enRadio: momento.enRadio });
          caja.relleno = null;
        }
      }
      if (!caja.compases.length) continue;
      if (caja.callaLaBateria) algunaCallaLaBateria = true;
      const delPatron = caja.compases[((momento.compas % caja.compases.length) + caja.compases.length) % caja.compases.length];
      const patron = caja.relleno === momento.compas ? rellenoDe(delPatron, caja.maquina) : delPatron;
      const motion = caja.motion;
      const desorden = motion ? grabado(motion.desorden, momento.paso, motion.pasos, caja.desorden) : caja.desorden;
      const paso = pasoDesordenado(momento.pasoEnCompas, desorden);
      // El Shuffle: las semicorcheas pares (2.ª de cada corchea) llegan tarde, hasta medio paso. Cada pieza con el suyo.
      const esPasoPar = momento.pasoEnCompas % 2 === 1;
      const redobles = patron === delPatron ? redoblesDe.get(delPatron) : null;
      const probabilidades = patron === delPatron ? probabilidadesDe.get(delPatron) : null;
      for (const [pieza, pasos] of Object.entries(patron)) {
        if (caja.silenciadas.has(pieza)) continue;
        const swingDeLaPieza = Number.isFinite(caja.swingPorPieza[pieza]) ? caja.swingPorPieza[pieza] : caja.swing;
        const cuando = momento.cuando + (esPasoPar ? swingDeLaPieza * 0.5 * momento.duracion : 0) + (caja.feelPorPieza[pieza] || 0) / 1000;
        const fuerza = pasos[paso];
        if (!fuerza) continue;
        // El charles abierto se ahoga con el cerrado del mismo paso, como en la máquina (comparten circuito).
        if (pieza === 'hihat-open' && patron.hihat && patron.hihat[paso]) continue;
        // La probabilidad: el paso tira su dado cada vez que pasa la luz; si no sale, ese compás calla.
        const probabilidad = probabilidades && probabilidades[pieza] ? probabilidades[pieza][paso] : 1;
        if (probabilidad < 1 && Math.random() >= probabilidad) continue;
        const velocidad = (fuerza === 2 ? VELOCIDAD_DEL_ACENTO : VELOCIDAD_DEL_GOLPE) * caja.nivel;
        const afinacion = motion ? grabado(motion.afinacion[pieza], momento.paso, motion.pasos, caja.afinacion[pieza]) : caja.afinacion[pieza];
        const golpes = Math.max(1, Math.min(4, (redobles && redobles[pieza] && redobles[pieza][paso]) || 1));
        for (let golpe = 0; golpe < golpes; golpe += 1) {
          const alGolpe = cuando + (golpe * momento.duracion) / golpes;
          tocarPieza({ ctx: momento.ctx, destino, maquina: caja.maquina, pieza, velocidad: velocidad * BAJADA_DEL_REDOBLE ** golpe, cuando: alGolpe, afinacion, caida: caja.caida[pieza], enRadio: momento.enRadio });
        }
        if (pieza === 'kick' && caja.bombeo > 0) bombear(momento, cuando, caja.bombeo);
      }
    }
    if (algunaCallaLaBateria) reloj.apartar(APORTE, { bateria: -1 }, momento.ctx);
    else reloj.devolver(APORTE);
  }

  const piezasSaneadas = (lista) => new Set(lista.filter((pieza) => PIEZAS.includes(pieza)));

  function redoblesSaneados(tabla) {
    if (!tabla || typeof tabla !== 'object') return null;
    const salida = {};
    for (const pieza of PIEZAS) {
      const fila = tabla[pieza];
      if (!Array.isArray(fila)) continue;
      const limpia = Array.from({ length: PASOS }, (_vacio, paso) => Math.max(1, Math.min(4, Math.round(Number(fila[paso]) || 1))));
      if (limpia.some((golpes) => golpes > 1)) salida[pieza] = limpia;
    }
    return Object.keys(salida).length ? salida : null;
  }

  function probabilidadesSaneadas(tabla) {
    if (!tabla || typeof tabla !== 'object') return null;
    const salida = {};
    for (const pieza of PIEZAS) {
      const fila = tabla[pieza];
      if (!Array.isArray(fila)) continue;
      const limpia = Array.from({ length: PASOS }, (_vacio, paso) => acotado(fila[paso], PROBABILIDAD_MINIMA, 1, 1));
      if (limpia.some((probabilidad) => probabilidad < 1)) salida[pieza] = limpia;
    }
    return Object.keys(salida).length ? salida : null;
  }

  // El bombeo: el mismo sidechain que usa el bombo del motor, sobre el mismo nodo (cancelAndHold: si los dos bombos
  // caen juntos se respetan) y nunca por debajo de 0,38. Con la radio (12-24), el de su cadena.
  const PROFUNDIDAD_DEL_BOMBEO = 0.7;
  let bombeos = 0;
  function bombear(momento, cuando, cantidad) {
    if (typeof window.pumpSidechain !== 'function') return;
    // Con el efecto Bombeo o Picado en marcha el bus es suyo, como en trigger-kick.js: los dos hundidos sumados
    // cruzaban el cero (12-24, medido: ganancia −0,46 en el golpe), y eso es fase invertida, no silencio.
    const pedidoDelMando = window.MandoDesvio?.pedidoEnCanal;
    if (typeof pedidoDelMando === 'function' && (pedidoDelMando('bombeo') !== 0 || pedidoDelMando('picado') !== 0)) return;
    const nodo = momento.enRadio ? window.MandoMovil?.efectosEnLaRadio?.nodoDelBombeoDeLaCaja() : window.musicDuckGainNode;
    if (!nodo || nodo.context !== momento.ctx) return;
    try {
      window.pumpSidechain(nodo, cuando, cantidad * PROFUNDIDAD_DEL_BOMBEO, momento.duracion * 4);
      bombeos += 1;
    } catch (error) { window.RedDeFallos?.avisar(error, 'el bombeo de la caja del mando'); }
  }

  /** Un golpe tocado en el móvil: suena al momento, con la máquina, la afinación y la cola de su caja si la hay. */
  function golpeYa(dato, caja) {
    const reloj = window.MandoMovil && window.MandoMovil.makina;
    const pieza = PIEZAS.includes(dato.golpe) ? dato.golpe : null;
    if (!reloj || !pieza) return;
    const lugar = reloj.donde();
    if (!lugar || !lugar.ctx) return;
    const destino = reloj.salida('caja-de-ritmos', lugar.ctx, ENVIO_A_LA_REVERB);
    if (!destino) return;
    const maquina = MAQUINAS.includes(dato.maquina) ? dato.maquina : (caja ? caja.maquina : '808');
    const nivel = caja ? caja.nivel : acotado(dato.nivel, 0, 1, 0.8);
    tocarPieza({ ctx: lugar.ctx, destino, maquina, pieza, velocidad: acotado(dato.velocidad, 0, 1, VELOCIDAD_DEL_GOLPE) * nivel,
      cuando: lugar.ctx.currentTime, afinacion: caja ? caja.afinacion[pieza] : 0, caida: caja ? caja.caida[pieza] : 1, enRadio: lugar.enRadio });
    golpesYa += 1;
  }
  let golpesYa = 0;

  function recibir(dato) {
    try {
      const reloj = window.MandoMovil && window.MandoMovil.makina;
      if (!reloj) return;
      const origen = reloj.origenDe(dato);
      const caja = cajas.get(origen);
      const esParar = Array.isArray(dato.compases) && dato.compases.length === 0;
      if (esParar) silenciados.delete(origen);
      else if (silenciados.has(origen)) return;
      if (typeof dato.golpe === 'string' && !Array.isArray(dato.compases)) { golpeYa(dato, caja); return; }
      if (dato.relleno === true && !Array.isArray(dato.compases)) {
        if (caja) { caja.relleno = 'pedido'; caja.hora = Date.now(); }
        return;
      }
      // El desorden solo (la ruleta del Scatter, que va y vuelve deprisa): no toca el patrón.
      if (!Array.isArray(dato.compases)) {
        if (caja && dato.desorden !== undefined) caja.desorden = acotado(dato.desorden, 0, 1, 0);
        if (caja && dato.motion !== undefined) { caja.motion = motionSaneado(dato.motion); caja.hora = Date.now(); }
        if (caja && Array.isArray(dato.silenciadas)) caja.silenciadas = piezasSaneadas(dato.silenciadas);
        return;
      }
      const compases = dato.compases.slice(0, LARGO_DE_LA_CADENA).map((crudo, indice) => {
        const patron = patronSaneado(crudo);
        const redobles = redoblesSaneados(Array.isArray(dato.redobles) ? dato.redobles[indice] : null);
        if (redobles) redoblesDe.set(patron, redobles);
        const probabilidades = probabilidadesSaneadas(Array.isArray(dato.probabilidades) ? dato.probabilidades[indice] : null);
        if (probabilidades) probabilidadesDe.set(patron, probabilidades);
        return patron;
      }).filter((patron) => Object.keys(patron).length);
      if (!compases.length) {
        cajas.delete(origen);
        if (!cajas.size) apagar();
        return;
      }
      const nueva = {
        maquina: MAQUINAS.includes(dato.maquina) ? dato.maquina : '808',
        compases: caja && dato.alCompas === true ? caja.compases : compases,
        pendiente: caja && dato.alCompas === true ? compases : null,
        afinacion: numeroPorPieza(dato.afinacion, -12, 12, 0),
        caida: numeroPorPieza(dato.caida, 0.25, 2, 1),
        nivel: acotado(dato.nivel, 0, 1, 0.8),
        swing: acotado(dato.swing, 0, 1, 0),
        swingPorPieza: numeroPorPieza(dato.swingPorPieza, 0, 1, null),
        feelPorPieza: numeroPorPieza(dato.feelPorPieza, -20, 20, 0),
        rellenoCada: [4, 8].includes(Number(dato.rellenoCada)) ? Number(dato.rellenoCada) : 0,
        silenciadas: Array.isArray(dato.silenciadas) ? piezasSaneadas(dato.silenciadas) : (caja ? caja.silenciadas : new Set()),
        bombeo: acotado(dato.bombeo, 0, 1, 0),
        desorden: acotado(dato.desorden, 0, 1, 0),
        relleno: caja ? caja.relleno : null,
        motion: dato.motion !== undefined ? motionSaneado(dato.motion) : (caja ? caja.motion : null),
        callaLaBateria: dato.callaLaBateria !== false,
        hora: Date.now(),
      };
      cajas.set(origen, nueva);
      reloj.suscribir('caja-de-ritmos', alPaso, { anticipoEnLaRadio: ANTICIPO_EN_LA_RADIO_S });
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'la caja de ritmos del mando');
    }
  }

  /** Sin patrones: el reloj suelta la caja y la batería de Ravero vuelve. */
  function apagar() {
    cajas.clear();
    const reloj = window.MandoMovil && window.MandoMovil.makina;
    if (!reloj) return;
    reloj.soltar('caja-de-ritmos');
    reloj.devolver(APORTE);
  }

  /** Pánico: todo callado, y quien tocaba no vuelve hasta que pare él. */
  function callar() {
    for (const origen of cajas.keys()) silenciados.add(origen);
    apagar();
  }

  function iniciar() {
    const p = window.MandoMovil;
    if (!p || !p.extensiones) return;
    p.extensiones['caja-de-ritmos'] = { recibir, soltar: () => {} };
    p.cajaDeRitmos = { recibir, callar, cuantas: () => cajas.size, golpesYa: () => golpesYa, bombeos: () => bombeos, conMotion: () => [...cajas.values()].some((caja) => Boolean(caja.motion)), maquinas: MAQUINAS, piezasDe: (maquina) => Object.keys(VOCES[maquina] || {}), tocarConVozPropia, rellenoDe };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
