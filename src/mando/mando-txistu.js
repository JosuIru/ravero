/**
 * MANDO MÓVIL — EL TXISTU (2026-10-31)
 * ====================================
 * El usuario: «suena a theremín más que a txistu». Lo sintetizado (triángulo, vibrato, portamento) era justo eso. Ahora
 * suena la flauta de pico soprano de VCSL (banco `flute`), de bisel como el txistu, con su arranque y su soplo grabados.
 * Tres cosas la separan del theremín: las notas CAMBIAN de golpe con cada ataque de lengua, sin deslizar; no hay vibrato;
 * y el aire manda: soplar más da más nivel y más brillo.
 *
 *   {tipo:"txistu", accion:"preparar"}      abrir el instrumento: carga el banco
 *   {tipo:"txistu", on:true, nota, nivel}   nota MIDI entera, nivel = el soplo (0..1)
 *   {tipo:"txistu", on:false}
 *
 * 09-11, «no parece un txistu»: la flauta de pico sola es casi una senoide, redonda y escolar. El txistu es más agudo
 * (no baja del Fa5: el registro lo pone el móvil), chilla más y se le oye el AIRE en el bisel; y cada nota entra con un
 * golpe de lengua que suena. Así que, encima de la muestra: soplo de ruido en la banda del bisel, que crece con el
 * aire; un «t» corto de ruido en cada nota; y un pellizco de saturación que levanta los armónicos de arriba.
 *
 * El móvil recuerda la nota cada 400 ms; si deja de hacerlo, la voz calla sola.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const BANCO = 'flute';
  const CALLA_SIN_NOTICIAS_MS = 1200;
  const NIVEL_MAXIMO = 0.55;
  const BRILLO_SIN_AIRE_HZ = 3200;
  const BRILLO_CON_AIRE_HZ = 11000;
  const TAU_DEL_AIRE = 0.02;
  const FUNDIDO_DE_LENGUA = 0.012;    // el corte entre dos notas: sin chasquido, pero se oye la lengua
  const ENVIO_A_LA_REVERB = 0.28;
  const AIRE_DEL_BISEL = 0.05;        // el soplo que se oye, respecto a la nota
  const BANDA_DEL_BISEL_HZ = 4200;
  const LENGUA = 0.22;                // el «t» de cada nota
  const LENGUA_S = 0.025;
  const PELLIZCO = 2.2;               // la saturación: más, más chillón

  const curvaPorContexto = new WeakMap();
  // El búfer de ruido es el de RoceDeGuitarra (src/audio/roce-de-guitarra.js, 15-11): había tres copias iguales.
  const ruido = (ctx) => window.RoceDeGuitarra.ruidoBlanco(ctx);
  /** tanh suave, normalizada: a poco nivel casi no toca la nota; arriba le saca los armónicos impares. */
  function curvaDelPellizco(ctx) {
    let curva = curvaPorContexto.get(ctx);
    if (!curva) {
      curva = new Float32Array(1024);
      for (let indice = 0; indice < curva.length; indice += 1) {
        const x = (indice / (curva.length - 1)) * 2 - 1;
        curva[indice] = Math.tanh(PELLIZCO * x) / Math.tanh(PELLIZCO);
      }
      curvaPorContexto.set(ctx, curva);
    }
    return curva;
  }

  const voces = new Map();            // id → { ctx, salida, brillo, aire, fuente, nota, hora }
  let vigilante = null;
  let silencio = null;          // el silencio del pánico (mando-puente.js, 19-11): que el recuerdo no lo vuelva a encender

  function puente() { return window.MandoMovil; }
  // El contexto que SUENA: el del motor o, con la radio puesta, el de su reproductor (MandoMovil.dondeSuena, 13-11).
  function contexto() {
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === 'function' ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio) return donde.ctx;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
  }
  const bancoListo = () => typeof isBankCached === 'function' && isBankCached(BANCO);

  // Con MandoTecladoSonido.pedirBanco (15-11): antes se pedía en CADA mensaje mientras faltaba, sin freno.
  function precargar() {
    if (bancoListo()) return;
    window.MandoTecladoSonido?.pedirBanco?.(BANCO);
  }

  function crearVoz(ctx, id) {
    // 🎚 Por el canal de este móvil (mando-sonido-propio.js, 24-12): su volumen, su espacio y su eco.
    const deSiempre = () => puente().continuo.salida(ctx, ENVIO_A_LA_REVERB);
    const salida = puente().sonidoPropio ? puente().sonidoPropio.salidaPara(ctx, id, 'txistu', deSiempre) : deSiempre();
    const pellizco = ctx.createWaveShaper();
    pellizco.curve = curvaDelPellizco(ctx);
    pellizco.oversample = '2x';
    const brillo = ctx.createBiquadFilter();
    brillo.type = 'lowpass';
    brillo.frequency.value = BRILLO_SIN_AIRE_HZ;
    const aire = ctx.createGain();
    aire.gain.value = 0;
    pellizco.connect(brillo);
    brillo.connect(aire);
    aire.connect(salida);
    // El soplo en el bisel: ruido de banda, siempre puesto mientras hay aire (sube y baja con `aire`).
    const soplo = ctx.createBufferSource();
    soplo.buffer = ruido(ctx);
    soplo.loop = true;
    const bisel = ctx.createBiquadFilter();
    bisel.type = 'bandpass';
    bisel.frequency.value = BANDA_DEL_BISEL_HZ;
    bisel.Q.value = 0.9;
    const nivelDelSoplo = ctx.createGain();
    nivelDelSoplo.gain.value = AIRE_DEL_BISEL;
    soplo.connect(bisel);
    bisel.connect(nivelDelSoplo);
    nivelDelSoplo.connect(aire);
    soplo.start();
    return { ctx, salida, entrada: pellizco, brillo, aire, soplo, bisel, fuente: null, nota: null, hora: Date.now() };
  }

  /** El «t» de la lengua al empezar la nota: ruido corto, en la banda de la nota y por encima. */
  function golpeDeLengua(voz, nota) {
    const { ctx } = voz;
    const ahora = ctx.currentTime;
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido(ctx);
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.frequency.value = Math.min(9000, 2 * 440 * 2 ** ((nota - 69) / 12));
    banda.Q.value = 1.2;
    const nivel = ctx.createGain();
    nivel.gain.setValueAtTime(LENGUA, ahora);
    nivel.gain.exponentialRampToValueAtTime(0.001, ahora + LENGUA_S);
    fuente.connect(banda);
    banda.connect(nivel);
    nivel.connect(voz.aire);
    fuente.start(ahora, Math.random() * 0.5);
    fuente.stop(ahora + LENGUA_S + 0.01);
    fuente.onended = () => nivel.disconnect();
  }

  function cortarNota(voz) {
    if (!voz.fuente) return;
    const { fuente, ganancia } = voz.fuente;
    const ahora = voz.ctx.currentTime;
    ganancia.gain.setTargetAtTime(0, ahora, FUNDIDO_DE_LENGUA / 3);
    fuente.stop(ahora + FUNDIDO_DE_LENGUA * 3);
    fuente.onended = () => ganancia.disconnect();
    voz.fuente = null;
  }

  function tocarNota(voz, nota) {
    const zona = window.pickNearestSampleZoneFromBank(nota, BANCO, 0.8, 'mando:' + BANCO);
    const capa = zona && Array.isArray(zona.layers) && zona.layers.length ? zona.layers[0] : zona;
    const buffer = capa && capa.buffer;
    if (!buffer) return;
    cortarNota(voz);
    const { ctx } = voz;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    const cents = Number.isFinite(capa.centsDeAfinacion) ? capa.centsDeAfinacion : (Number(zona.centsDeAfinacion) || 0);
    fuente.playbackRate.value = 2 ** ((nota - zona.midi - cents / 100) / 12);
    const inicioDelBucle = Number.isFinite(capa.loopStartSec) ? capa.loopStartSec : zona.loopStartSec;
    const finDelBucle = Number.isFinite(capa.loopEndSec) ? capa.loopEndSec : zona.loopEndSec;
    if (Number.isFinite(inicioDelBucle) && finDelBucle > inicioDelBucle) {
      fuente.loop = true;
      fuente.loopStart = inicioDelBucle;
      fuente.loopEnd = finDelBucle;
    }
    const ganancia = ctx.createGain();
    fuente.connect(ganancia);
    ganancia.connect(voz.entrada);
    fuente.start(ctx.currentTime, Number.isFinite(capa.playStartSec) ? capa.playStartSec : 0);
    voz.fuente = { fuente, ganancia };
    voz.nota = nota;
    golpeDeLengua(voz, nota);
  }

  function apagar(id) {
    const voz = voces.get(id);
    if (!voz) return;
    voces.delete(id);
    voz.aire.gain.setTargetAtTime(0, voz.ctx.currentTime, TAU_DEL_AIRE);
    cortarNota(voz);
    voz.soplo.stop(voz.ctx.currentTime + 0.3);
    setTimeout(() => {
      try { voz.salida.disconnect(); } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'ya suelta'); }
    }, 300);
  }

  function vigilar() {
    const ahora = Date.now();
    for (const [id, voz] of voces) if (ahora - voz.hora > CALLA_SIN_NOTICIAS_MS) apagar(id);
    if (!voces.size) { clearInterval(vigilante); vigilante = null; }
  }

  function recibir(dato) {
    if (dato.accion === 'preparar') { precargar(); return; }
    const id = (dato.origen && dato.origen.id) || dato.de || 'mando';
    if (silencio && silencio.tapa(id, dato.on === true)) return;
    if (dato.on !== true) { apagar(id); return; }
    const nota = Number(dato.nota);
    const nivel = Math.max(0, Math.min(1, Number(dato.nivel) || 0));
    const ctx = contexto();
    if (!ctx || !Number.isInteger(nota) || nota < 48 || nota > 100) return;
    if (!bancoListo()) { precargar(); return; }
    try {
      let voz = voces.get(id);
      if (voz && voz.ctx !== ctx) { apagar(id); voz = null; }
      if (!voz) {
        voz = crearVoz(ctx, id);
        voces.set(id, voz);
        if (!vigilante) vigilante = setInterval(vigilar, 300);
      }
      voz.hora = Date.now();
      if (voz.nota !== nota) tocarNota(voz, nota);
      voz.aire.gain.setTargetAtTime(NIVEL_MAXIMO * nivel ** 1.4, ctx.currentTime, TAU_DEL_AIRE);
      voz.brillo.frequency.setTargetAtTime(BRILLO_SIN_AIRE_HZ * (BRILLO_CON_AIRE_HZ / BRILLO_SIN_AIRE_HZ) ** nivel, ctx.currentTime, TAU_DEL_AIRE);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'el txistu del mando');
    }
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.txistu = { recibir, soltar: () => {} };
    if (typeof p.crearSilencio === 'function') silencio = p.crearSilencio(CALLA_SIN_NOTICIAS_MS);
    p.txistu = {
      callar: () => { for (const id of [...voces.keys()]) { if (silencio) silencio.callar(id); apagar(id); } },
      cuantas: () => voces.size,
      nota: () => [...voces.values()].map((voz) => voz.nota),
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
