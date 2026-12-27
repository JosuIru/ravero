/**
 * SIRENAS, BOCINAS Y CAMPANAS DE PAD (2026-11-02, «¿se te ocurre algún otro sonido de este tipo sirena? dales»)
 * ============================================================================================
 * La antiaérea, la bocina de cambio de turno, el klaxon de submarino, el paso a nivel y el toque de difuntos, sin muestras.
 * Se cuelgan de ensureGenreSignatureFx.dePad, como firmas-de-pad.js: los piden los pads del mando y, de vez en cuando, la
 * maquinaria de industrial. Comparten una sala exterior porque ninguno de estos sonidos se oye de cerca.
 */
(function () {
  'use strict';
  const firmas = window.ensureGenreSignatureFx;
  if (!firmas || !firmas.utiles || !firmas.dePad) return;
  const { soltarNodos, liberarAlTerminar, bufferDeRuido } = firmas.utiles;
  const shaperDeVoz = (contexto) => (window._audioPool && window._audioPool.shaperDeVoz ? window._audioPool.shaperDeVoz(contexto) : contexto.createWaveShaper());
  const ganancia = () => Math.max(0.0001, firmas.utiles.ganancia());
  const NIVEL_DE_PAD_SOSTENIDO = 0.17;
  const NIVEL_DE_PAD_GOLPE = 0.28;
  // Saturación suave y simétrica: la mugre de la membrana y del vapor.
  const curvaDeRasgado = new Float32Array(513).map((_, indice) => Math.tanh(((indice - 256) / 256) * 3.5));

  // Una voz: oscilador con su recorrido de frecuencia [segundo, Hz] y envolvente propia, hacia un destino común.
  function vozConRecorrido(ctx, destino, cuando, { tipo, recorrido, desafinado = 0, ataque, nivel, fin }) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = tipo;
    osc.detune.value = desafinado;
    recorrido.forEach(([segundo, hercios], indice) => {
      if (indice === 0) osc.frequency.setValueAtTime(hercios, cuando);
      else osc.frequency.exponentialRampToValueAtTime(hercios, cuando + segundo);
    });
    gain.gain.setValueAtTime(0.0001, cuando);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, nivel), cuando + ataque);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + fin);
    osc.connect(gain); gain.connect(destino);
    liberarAlTerminar(osc, gain);
    osc.start(cuando); osc.stop(cuando + fin + 0.05);
  }
  // Un filtro que se suelta solo cuando ya no suena nada de lo que pasa por él.
  function filtroDeVoces(ctx, destino, tipo, hercios, q, segundos) {
    const filtro = ctx.createBiquadFilter();
    filtro.type = tipo; filtro.frequency.value = hercios; filtro.Q.value = q;
    filtro.connect(destino);
    window.setTimeout(() => soltarNodos(filtro), (segundos + 1) * 1000);
    return filtro;
  }
  const marcar = (gesto) => { try { window.TrazaDeGestos?.marcar(gesto, 'pad'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); } };

  /** La antiaérea de verdad: la del tramo de industrial, grave y lenta, en un ciclo entero (5,5 s arriba, 5,5 abajo). */
  function sirenaDeGuerra(ctx, destino, cuando, segundosPedidos) {
    marcar('sirena-guerra');
    const fin = segundosPedidos || 11;
    const filtro = filtroDeVoces(ctx, destino, 'lowpass', 2600, 0.9, fin);
    const recorrido = (multiplo) => [[0, 240 * multiplo], [fin / 2, 560 * multiplo], [fin, 240 * multiplo]];
    const nivel = NIVEL_DE_PAD_SOSTENIDO * ganancia();
    for (const desafinado of [0, 14]) vozConRecorrido(ctx, filtro, cuando, { tipo: 'sawtooth', recorrido: recorrido(1), desafinado, ataque: 1.2, nivel, fin });
  }
  // EL AIRE DONDE SUENAN (11-02, «la campana falta mucho, el paso a nivel es de broma»). Secas parecían juguetes: una campana, una
  // bocina o un paso a nivel se oyen siempre de lejos, en la calle. Una sala por destino, hecha una vez: cola de ruido filtrado.
  const salasExteriores = new WeakMap();
  function salaExterior(ctx, destino) {
    let sala = salasExteriores.get(destino);
    if (sala) return sala;
    const muestras = Math.floor(ctx.sampleRate * 3.5);
    const respuesta = ctx.createBuffer(2, muestras, ctx.sampleRate);
    for (let canal = 0; canal < 2; canal += 1) {
      const datos = respuesta.getChannelData(canal);
      let suave = 0;
      for (let i = 0; i < muestras; i += 1) {
        suave += 0.35 * ((AzarDeAudio.tirar() * 2 - 1) - suave);
        datos[i] = suave * Math.exp(-i / (ctx.sampleRate * 0.9));
      }
    }
    sala = ctx.createConvolver();
    sala.buffer = respuesta;
    sala.connect(destino);
    salasExteriores.set(destino, sala);
    return sala;
  }
  // Un bus que va directo y, en la proporción pedida, a la sala. Se suelta solo al acabar.
  function busConSala(ctx, destino, proporcion, segundos) {
    const bus = ctx.createGain();
    const envio = ctx.createGain();
    envio.gain.value = proporcion;
    bus.connect(destino);
    bus.connect(envio); envio.connect(salaExterior(ctx, destino));
    window.setTimeout(() => soltarNodos(bus, envio), (segundos + 1) * 1000);
    return bus;
  }
  // El golpe del badajo: un instante de ruido en la banda del metal.
  function golpeDeRuido(ctx, destino, cuando, hercios, nivel, segundos) {
    const ruido = ctx.createBufferSource();
    ruido.buffer = bufferDeRuido(ctx, segundos + 0.02);
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass'; banda.frequency.value = hercios; banda.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, nivel), cuando);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + segundos);
    ruido.connect(banda); banda.connect(gain); gain.connect(destino);
    liberarAlTerminar(ruido, banda, gain);
    ruido.start(cuando); ruido.stop(cuando + segundos + 0.02);
  }
  // Las oscilaciones entran fuerte en un rasgado: de ahí sale la mugre de la membrana o del vapor.
  function rasgadoHacia(ctx, destino, entrada, segundos) {
    const previo = ctx.createGain();
    previo.gain.value = entrada;
    const rasgado = shaperDeVoz(ctx);
    rasgado.curve = curvaDeRasgado;
    previo.connect(rasgado); rasgado.connect(destino);
    window.setTimeout(() => soltarNodos(previo, rasgado), (segundos + 1) * 1000);
    return previo;
  }

  /** La bocina de turno: tubos de vapor graves que entran de abajo con la presión, tiemblan y se hunden al cerrar la válvula. */
  function bocinaDeTurno(ctx, destino, cuando, segundosPedidos) {
    marcar('bocina-turno');
    const fin = segundosPedidos || 5;
    const bus = busConSala(ctx, destino, 0.45, fin);
    const nivel = NIVEL_DE_PAD_GOLPE * ganancia();
    const salida = ctx.createGain();
    salida.gain.value = nivel * 1.5;
    salida.connect(bus);
    const cuerpo = filtroDeVoces(ctx, salida, 'lowpass', 1100, 2, fin);
    const rasgado = rasgadoHacia(ctx, cuerpo, 0.5, fin);
    for (const [hercios, desafinado] of [[55, 0], [82.4, 8], [110, -6], [164.8, 11], [220, -10]]) {
      const recorrido = [[0, hercios * 0.89], [0.4, hercios], [fin * 0.82, hercios], [fin, hercios * 0.78]];
      vozConRecorrido(ctx, rasgado, cuando, { tipo: 'sawtooth', recorrido, desafinado, ataque: 0.35, nivel: 0.5, fin });
    }
    golpeDeRuido(ctx, bus, cuando, 2600, nivel * 0.35, fin);
  }
  /** El klaxon de inmersión: una membrana que vibra, sube con la manivela (a-OO) y cae (ga). Es casi todo rasgado y medios. */
  function klaxon(ctx, destino, cuando) {
    marcar('klaxon');
    const fin = 1.3;
    const bus = busConSala(ctx, destino, 0.2, fin);
    const nivel = NIVEL_DE_PAD_GOLPE * ganancia() * 2.2;
    const boca = ctx.createGain();
    boca.gain.value = nivel;
    boca.connect(bus);
    const garganta = filtroDeVoces(ctx, boca, 'peaking', 1200, 1.6, fin);
    garganta.gain.value = 12;
    const brillo = filtroDeVoces(ctx, garganta, 'peaking', 2700, 2.4, fin);
    brillo.gain.value = 9;
    const rasgado = rasgadoHacia(ctx, brillo, 0.9, fin);
    const recorrido = [[0, 150], [0.1, 165], [0.55, 520], [0.88, 500], [fin, 320]];
    vozConRecorrido(ctx, rasgado, cuando, { tipo: 'sawtooth', recorrido, ataque: 0.02, nivel: 0.8, fin });
    vozConRecorrido(ctx, rasgado, cuando, { tipo: 'square', recorrido, desafinado: 15, ataque: 0.02, nivel: 0.5, fin });
  }
  // Una campanilla de metal: parciales nada armónicos, cada uno con su caída, y un golpe seco de martillo eléctrico.
  const PARCIALES_DE_CAMPANILLA = [[1, 1, 1.5], [1.51, 0.55, 1.1], [2.13, 0.7, 0.85], [2.76, 0.35, 0.6], [3.76, 0.25, 0.38], [5.1, 0.12, 0.22]];
  function campanilla(ctx, destino, cuando, base, nivel) {
    for (const [razon, peso, caida] of PARCIALES_DE_CAMPANILLA) {
      vozConRecorrido(ctx, destino, cuando, { tipo: 'sine', recorrido: [[0, base * razon]], ataque: 0.002, nivel: nivel * peso, fin: caida });
    }
    golpeDeRuido(ctx, destino, cuando, 3200, nivel * 1.5, 0.012);
  }
  /** El paso a nivel: dos campanas de hierro que se turnan, a tempo, oídas desde la carretera. */
  function pasoANivel(ctx, destino, cuando) {
    marcar('paso-a-nivel');
    const entreCampanas = (Number(window.stepDuration?.()) || 0.1) * 4;
    const bus = busConSala(ctx, destino, 0.5, entreCampanas + 2);
    const nivel = NIVEL_DE_PAD_GOLPE * ganancia() * 0.7;
    campanilla(ctx, bus, cuando, 640, nivel);
    campanilla(ctx, bus, cuando + entreCampanas, 530, nivel);
  }
  // EL TOQUE DE DIFUNTOS: una campana grande de bronce. Sus parciales no son armónicos: el zumbido, la fundamental, la tercera MENOR
  // que la hace sonar a luto, la quinta, el nominal —la nota que se oye— y los altos que se apagan pronto. Una campana real no es
  // redonda: cada parcial grave son dos casi iguales, y ese batido lento es el temblor del bronce. [razón, peso, caída, se dobla].
  const PARCIALES_DE_BRONCE = [[0.5, 0.4, 16, true], [1, 0.8, 13, true], [1.19, 0.4, 10, true], [1.5, 0.15, 7, false], [2, 0.7, 7, true], [2.51, 0.1, 3.5, false], [3, 0.18, 3, false], [4, 0.07, 1.8, false]];
  function campanaDeDifuntos(ctx, destino, cuando, segundosPedidos) {
    marcar('campana-difuntos');
    const escala = (segundosPedidos || 14) / 14;
    const bus = busConSala(ctx, destino, 0.35, 16 * escala);
    const nominal = NIVEL_DE_PAD_GOLPE * ganancia() * 0.75;
    for (const [razon, peso, caida, seDobla] of PARCIALES_DE_BRONCE) {
      const recorrido = [[0, 87.3 * razon]];
      vozConRecorrido(ctx, bus, cuando, { tipo: 'sine', recorrido, ataque: 0.008, nivel: nominal * peso, fin: caida * escala });
      if (seDobla) vozConRecorrido(ctx, bus, cuando, { tipo: 'sine', recorrido, desafinado: 1.6, ataque: 0.008, nivel: nominal * peso * 0.7, fin: caida * escala });
    }
    golpeDeRuido(ctx, bus, cuando, 700, nominal * 0.35, 0.06);   // el badajo se intuye; no chasca (11-02, «más sobria»)
  }

  Object.assign(firmas.dePad, { sirenaGuerra: sirenaDeGuerra, bocinaTurno: bocinaDeTurno, klaxon, pasoANivel, campanaDifuntos: campanaDeDifuntos });
})();
