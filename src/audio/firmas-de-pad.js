/**
 * LAS FIRMAS «DE PAD» (2026-10-01, oído: «los pads parecen de juguete, el mismo Ravero tiene una
 * sirena mucho más potente»)
 * ============================================================================================
 * Las firmas de genre-signature-fx.js (sirena, airhorn, zap) son ADORNOS: un oscilador, muy bajo
 * y por el bus de música, pensadas para asomar debajo de la canción. Tocadas con el dedo desde el
 * mando, eso es un juguete. Un pad es un sample de DJ: va ENCIMA. Estas son otra síntesis (gruesa,
 * con cuerpo) y otro nivel, y el mando las saca por su cadena de pads (eco y sala del género →
 * compresor → máster), no por el bus de música. Las automáticas no cambian.
 *
 * Se cuelgan de ensureGenreSignatureFx.dePad: dispararFirmaDeGenero las usa cuando le dan un
 * `destino` (solo el mando lo hace). Sin este archivo, los pads suenan con las de siempre.
 */
(function () {
  'use strict';
  // Un WaveShaper por voz que Chrome suelta al desconectarlo (src/core/audio-pool.js, 02-10).
  const shaperDeVoz = (contexto) => (window._audioPool && window._audioPool.shaperDeVoz ? window._audioPool.shaperDeVoz(contexto) : contexto.createWaveShaper());

  const firmas = window.ensureGenreSignatureFx;
  if (!firmas || !firmas.utiles) return;
  const { soltarNodos, liberarAlTerminar, bufferDeRuido } = firmas.utiles;
  // Nunca 0: es el destino de rampas exponenciales, que con 0 lanzan (GENRE_FX_GAIN = 0 dejaba el
  // impacto a medias: el sub ya había arrancado cuando fallaba el platillo). A −80 dB no se oye.
  const ganancia = () => Math.max(0.0001, firmas.utiles.ganancia());

  // Medido el 01-10 tras el compresor de la cadena de pads (Chrome sin pantalla): la sirena de
  // siempre salía a −41 dB RMS; la de pad, a unos −10, donde va una voz grabada. Las sostenidas
  // (sirena, airhorn) van algo más bajas que los golpes (zap): cuatro segundos a tope bombean el máster.
  const NIVEL_DE_PAD_SOSTENIDO = 0.17;
  const NIVEL_DE_PAD_GOLPE = 0.28;
  const NIVEL_DEL_IMPACTO = 0.5;

  /**
   * La sirena de pad: el timbre de la antiaérea de industrial-texture.js (dos sierras que baten,
   * como las bocas de un rotor) más una octava arriba que la hace cortar, en UN aullido que sube
   * la primera mitad y baja la segunda. El mando le da dos compases: sube uno, baja otro.
   */
  function sirenaDePad(ctx, destino, cuando, segundosPedidos) {
    const segundos = segundosPedidos || 4;
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('sirena', 'pad'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    const mitad = cuando + segundos / 2;
    const fin = cuando + segundos;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, cuando);
    gain.gain.exponentialRampToValueAtTime(NIVEL_DE_PAD_SOSTENIDO * ganancia(), cuando + Math.min(0.25, segundos * 0.15));
    gain.gain.setValueAtTime(NIVEL_DE_PAD_SOSTENIDO * ganancia(), cuando + segundos * 0.8);
    gain.gain.exponentialRampToValueAtTime(0.0001, fin);
    const paso = ctx.createBiquadFilter();
    paso.type = 'lowpass'; paso.frequency.value = 3400; paso.Q.value = 1.1;
    paso.connect(gain); gain.connect(destino);
    let ultimoOsc = null;
    for (const [multiplo, desafinado, nivel] of [[1, 0, 1], [1, 14, 1], [2, -9, 0.3]]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.detune.value = desafinado;
      osc.frequency.setValueAtTime(300 * multiplo, cuando);
      osc.frequency.exponentialRampToValueAtTime(780 * multiplo, mitad);
      osc.frequency.exponentialRampToValueAtTime(300 * multiplo, fin);
      const parcial = ctx.createGain();
      parcial.gain.value = nivel;
      osc.connect(parcial); parcial.connect(paso);
      liberarAlTerminar(osc, parcial);
      osc.start(cuando); osc.stop(fin + 0.05);
      ultimoOsc = osc;
    }
    ultimoOsc.addEventListener('ended', () => { soltarNodos(paso, gain); });
  }

  /**
   * El airhorn de pad: la bocina de dancehall. Un acorde menor de sierras dobladas (cada nota,
   * dos que baten), apretado contra un tanh para que rasgue; entra un pelo bajo y se cae al final.
   */
  let curvaDeLaBocina = null;
  function airhornDePad(ctx, destino, cuando, segundosPedidos) {
    const segundos = segundosPedidos || 0.9;
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('airhorn', 'pad'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    if (!curvaDeLaBocina) {
      curvaDeLaBocina = new Float32Array(513);
      for (let i = 0; i < curvaDeLaBocina.length; i += 1) curvaDeLaBocina[i] = Math.tanh(2.2 * (i / 256 - 1));
    }
    const fin = cuando + segundos;
    const mezcla = ctx.createGain();
    mezcla.gain.value = 0.3;
    const rasgado = shaperDeVoz(ctx);
    rasgado.curve = curvaDeLaBocina;
    const paso = ctx.createBiquadFilter();
    paso.type = 'lowpass'; paso.frequency.value = 4200; paso.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, cuando);
    gain.gain.exponentialRampToValueAtTime(NIVEL_DE_PAD_SOSTENIDO * ganancia(), cuando + 0.03);
    gain.gain.setValueAtTime(NIVEL_DE_PAD_SOSTENIDO * ganancia(), cuando + segundos * 0.75);
    gain.gain.exponentialRampToValueAtTime(0.0001, fin);
    mezcla.connect(rasgado); rasgado.connect(paso); paso.connect(gain); gain.connect(destino);
    let ultimoOsc = null;
    for (const hercios of [311.1, 370, 466.2]) {       // Re# menor: Re#, Fa#, La#
      for (const desafinado of [-9, 9]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.detune.value = desafinado;
        osc.frequency.setValueAtTime(hercios * 0.94, cuando);             // entra un pelo bajo
        osc.frequency.exponentialRampToValueAtTime(hercios, cuando + 0.06);
        osc.frequency.setValueAtTime(hercios, cuando + segundos * 0.7);
        osc.frequency.exponentialRampToValueAtTime(hercios * 0.93, fin);  // y se cae al soltar
        osc.connect(mezcla);
        liberarAlTerminar(osc);
        osc.start(cuando); osc.stop(fin + 0.05);
        ultimoOsc = osc;
      }
    }
    ultimoOsc.addEventListener('ended', () => { soltarNodos(mezcla, rasgado, paso, gain); });
  }

  /** El zap de pad: el láser entero — cuadrada y sierra cayendo tres octavas y media, con su chasquido de ruido delante. */
  function zapDePad(ctx, destino, cuando) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('zap', 'pad'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    const largo = 0.3;
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.setValueAtTime(7000, cuando);
    filtro.frequency.exponentialRampToValueAtTime(500, cuando + largo);
    filtro.Q.value = 11;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(NIVEL_DE_PAD_GOLPE * ganancia(), cuando);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + largo + 0.05);
    filtro.connect(gain); gain.connect(destino);
    let ultimoOsc = null;
    for (const [forma, octava] of [['square', 1], ['sawtooth', 0.5]]) {
      const osc = ctx.createOscillator();
      osc.type = forma;
      osc.frequency.setValueAtTime(3200 * octava, cuando);
      osc.frequency.exponentialRampToValueAtTime(90 * octava, cuando + largo);
      osc.connect(filtro);
      liberarAlTerminar(osc);
      osc.start(cuando); osc.stop(cuando + largo + 0.08);
      ultimoOsc = osc;
    }
    const chasquido = ctx.createBufferSource();
    chasquido.buffer = bufferDeRuido(ctx, 0.05);
    const nivelDelChasquido = ctx.createGain();
    nivelDelChasquido.gain.setValueAtTime(0.5, cuando);
    nivelDelChasquido.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.04);
    chasquido.connect(nivelDelChasquido); nivelDelChasquido.connect(gain);
    liberarAlTerminar(chasquido, nivelDelChasquido);
    chasquido.start(cuando);
    ultimoOsc.addEventListener('ended', () => { soltarNodos(filtro, gain); });
  }

  /**
   * El impacto de pad: el ¡PUM! entero, sin esperar a un drop. Un sub que cae (apretado contra un
   * tanh para que se oiga también en altavoces pequeños), el golpe seco delante y un platillo de
   * ruido que se abre y se va. `destino` es la entrada SECA de la cadena de pads: por el filtro
   * del carácter, el sub no pasaría.
   */
  let curvaDelGolpe = null;
  function impactoDePad(ctx, destino, cuando) {
    if (!destino) return false;
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('impacto', 'pad'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    if (!curvaDelGolpe) {
      curvaDelGolpe = new Float32Array(513);
      for (let i = 0; i < curvaDelGolpe.length; i += 1) curvaDelGolpe[i] = Math.tanh(3 * (i / 256 - 1));
    }
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, cuando);
    sub.frequency.exponentialRampToValueAtTime(40, cuando + 0.32);
    const empuje = ctx.createGain();
    empuje.gain.setValueAtTime(1, cuando);
    empuje.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.9);
    const pecho = shaperDeVoz(ctx);
    pecho.curve = curvaDelGolpe;
    const nivelDelSub = ctx.createGain();
    nivelDelSub.gain.value = NIVEL_DEL_IMPACTO * ganancia();
    sub.connect(empuje); empuje.connect(pecho); pecho.connect(nivelDelSub); nivelDelSub.connect(destino);
    liberarAlTerminar(sub, empuje, pecho, nivelDelSub);
    sub.start(cuando); sub.stop(cuando + 0.95);
    // El platillo: ruido con paso alto, golpe seco al entrar y cola de un segundo y medio.
    const ruido = ctx.createBufferSource();
    ruido.buffer = bufferDeRuido(ctx, 1.6);
    const brillo = ctx.createBiquadFilter();
    brillo.type = 'highpass';
    brillo.frequency.setValueAtTime(900, cuando);
    brillo.frequency.exponentialRampToValueAtTime(4200, cuando + 0.25);
    const nivelDelPlatillo = ctx.createGain();
    nivelDelPlatillo.gain.setValueAtTime(NIVEL_DEL_IMPACTO * 0.6 * ganancia(), cuando);
    nivelDelPlatillo.gain.exponentialRampToValueAtTime(NIVEL_DEL_IMPACTO * 0.16 * ganancia(), cuando + 0.12);
    nivelDelPlatillo.gain.exponentialRampToValueAtTime(0.0001, cuando + 1.5);
    ruido.connect(brillo); brillo.connect(nivelDelPlatillo); nivelDelPlatillo.connect(destino);
    liberarAlTerminar(ruido, brillo, nivelDelPlatillo);
    ruido.start(cuando); ruido.stop(cuando + 1.55);
    return true;
  }

  firmas.dePad = { sirena: sirenaDePad, airhorn: airhornDePad, zap: zapDePad, impacto: impactoDePad };
})();
