/**
 * MANDO MÓVIL — LA ALBOKA (2026-11-09)
 * ====================================
 * Dos tubos de caña con lengüeta simple metidos en un cuerno. Un tubo da la melodía; el otro, el BORDÓN, se queda en
 * la tónica de la canción y suena siempre debajo. La lengüeta simple da sobre todo armónicos impares (de ahí lo nasal
 * y lo «de clarinete»), y el cuerno los empuja hacia arriba: dos picos de resonancia. El albokari respira en círculo:
 * el soplo no se corta, y la nota cambia de golpe con los dedos, sin deslizar.
 *
 *   {tipo:"alboka", on:true, nota, nivel}   la nota de la melodía (MIDI entera) y el soplo (0..1)
 *   {tipo:"alboka", on:false}
 *
 * SUENA CON MUESTRAS (09-11, «no parece una alboka»: la onda sintética, limpia y quieta, sonaba a órgano): el puntero de
 * gaita de VCSL (`bagpipe`), que es caña como la alboka, nasal y con los armónicos de arriba fuertes. Los dos tubos de la
 * alboka son igual de largos, así que el bordón suena en el MISMO registro que la melodía y de la misma caña (antes iba
 * una octava por debajo, a órgano). Los dedos cambian de nota sin cortar el aire: la nueva entra ya sostenida, sin
 * ataque. Mientras el banco carga, la voz sintetizada de antes.
 *
 * El móvil la recuerda cada 400 ms; si deja de hacerlo, la voz calla sola.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const CALLA_SIN_NOTICIAS_MS = 1200;
  const NIVEL_MAXIMO = 0.12;
  const NIVEL_DEL_BORDON = 0.55;          // respecto a la melodía
  const BORDON_DESDE = 55;                // Sol3: la tónica del bordón cae entre 55 y 66
  const ARMONICOS = [1, 0.08, 0.55, 0.06, 0.35, 0.05, 0.22, 0.04, 0.14, 0.03, 0.09, 0.02];   // impares fuertes
  const PICOS_DEL_CUERNO = [{ hz: 1350, db: 7 }, { hz: 3100, db: 5 }];
  const BRILLO_SIN_AIRE_HZ = 2200;
  const BRILLO_CON_AIRE_HZ = 7000;
  const AIRE_DEL_SOPLO = 0.025;           // el ruido del aire en la caña
  const TAU_DEL_AIRE = 0.03;
  const CAMBIO_DE_DEDO_S = 0.006;
  const ENVIO_A_LA_REVERB = 0.22;

  const BANCO = 'bagpipe';
  const NIVEL_GRABADO = 0.42;
  const BORDON_GRABADO_DESDE = 64;        // Mi4: entre 64 y 75, al lado de la melodía y casi sin estirar la muestra
  const NIVEL_DEL_BORDON_GRABADO = 0.45;
  const BRILLO_GRABADO_SIN_AIRE_HZ = 3500;
  const LIGADO_S = 0.012;                 // el cruce entre dos notas: el aire no se corta

  const voces = new Map();                // id → voz (grabada o sintetizada), con { ctx, salida, nota, hora, grabada }
  const ondaPorContexto = new WeakMap();
  let vigilante = null;
  let silencio = null;          // el silencio del pánico (mando-puente.js, 19-11): que el recuerdo no lo vuelva a encender

  function puente() { return window.MandoMovil; }
  // El contexto que SUENA: el del motor o, con la radio puesta, el de su reproductor (MandoMovil.dondeSuena, 13-11).
  function contexto() {
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === 'function' ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio) return donde.ctx;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
  }
  const hercios = (nota) => 440 * Math.pow(2, (nota - 69) / 12);

  function ondaDeLaLengueta(ctx) {
    let onda = ondaPorContexto.get(ctx);
    if (!onda) {
      const reales = new Float32Array(ARMONICOS.length + 1);
      const imaginarios = new Float32Array([0, ...ARMONICOS]);
      onda = ctx.createPeriodicWave(reales, imaginarios);
      ondaPorContexto.set(ctx, onda);
    }
    return onda;
  }

  function notaDelBordon(desde) {
    const escala = window.MandoInstrumento && typeof window.MandoInstrumento.escalaViva === 'function' ? window.MandoInstrumento.escalaViva() : null;
    const tonica = escala ? escala.tonica : 0;
    return desde + (((tonica - desde) % 12) + 12) % 12;
  }

  function salidaDeSiempre(ctx) {
    const p = puente();
    const salida = p && p.continuo && typeof p.continuo.salida === 'function' ? p.continuo.salida(ctx, ENVIO_A_LA_REVERB, 'alboka') : ctx.createGain();
    if (!(p && p.continuo)) salida.connect(window.masterBus || ctx.destination);
    return salida;
  }

  // 🎚 Por el canal de este móvil (mando-sonido-propio.js, 24-12): su volumen, su espacio y su eco.
  function salidaNueva(ctx, id) {
    const p = puente();
    return p && p.sonidoPropio ? p.sonidoPropio.salidaPara(ctx, id, 'alboka', () => salidaDeSiempre(ctx)) : salidaDeSiempre(ctx);
  }

  // --- LA GRABADA: el puntero de gaita ----------------------------------------------------------------
  // (15-11: pedido UNA vez, si la caché lo expulsaba con la canción ya no volvía; ahora MandoTecladoSonido.pedirBanco lo vuelve a pedir)
  function bancoListo() {
    if (typeof isBankCached === 'function' && isBankCached(BANCO)) return true;
    window.MandoTecladoSonido?.pedirBanco?.(BANCO);
    return false;
  }

  /** Una nota en bucle, desde lo sostenido (sin el ataque de la muestra), entrando en `LIGADO_S`. */
  function tuboGrabado(ctx, destino, nota, nivel) {
    const zona = window.pickNearestSampleZoneFromBank(nota, BANCO, 0.8, 'mando:alboka');
    const capa = zona && Array.isArray(zona.layers) && zona.layers.length ? zona.layers[0] : zona;
    if (!capa || !capa.buffer) return null;
    const fuente = ctx.createBufferSource();
    fuente.buffer = capa.buffer;
    const cents = Number.isFinite(capa.centsDeAfinacion) ? capa.centsDeAfinacion : (Number(zona.centsDeAfinacion) || 0);
    fuente.playbackRate.value = 2 ** ((nota - zona.midi - cents / 100) / 12);
    const inicioDelBucle = Number.isFinite(capa.loopStartSec) ? capa.loopStartSec : zona.loopStartSec;
    const finDelBucle = Number.isFinite(capa.loopEndSec) ? capa.loopEndSec : zona.loopEndSec;
    const enBucle = Number.isFinite(inicioDelBucle) && finDelBucle > inicioDelBucle;
    if (enBucle) {
      fuente.loop = true;
      fuente.loopStart = inicioDelBucle;
      fuente.loopEnd = finDelBucle;
    }
    const ganancia = ctx.createGain();
    const ahora = ctx.currentTime;
    ganancia.gain.setValueAtTime(0, ahora);
    ganancia.gain.linearRampToValueAtTime(nivel, ahora + LIGADO_S);
    fuente.connect(ganancia);
    ganancia.connect(destino);
    fuente.start(ahora, enBucle ? inicioDelBucle : 0);
    return { fuente, ganancia };
  }

  function soltarTubo(ctx, tubo) {
    if (!tubo) return;
    const ahora = ctx.currentTime;
    tubo.ganancia.gain.cancelScheduledValues(ahora);
    tubo.ganancia.gain.setValueAtTime(tubo.ganancia.gain.value, ahora);
    tubo.ganancia.gain.linearRampToValueAtTime(0, ahora + LIGADO_S);
    tubo.fuente.stop(ahora + LIGADO_S * 2);
    tubo.fuente.onended = () => tubo.ganancia.disconnect();
  }

  function crearVozGrabada(ctx, id) {
    const salida = salidaNueva(ctx, id);
    const brillo = ctx.createBiquadFilter();
    brillo.type = 'lowpass';
    brillo.frequency.value = BRILLO_GRABADO_SIN_AIRE_HZ;
    brillo.connect(salida);
    const nivel = ctx.createGain();
    nivel.gain.value = 0;
    nivel.connect(brillo);
    const voz = { ctx, salida, grabada: true, nota: null, notaDelBordon: null, melodia: null, bordon: null, hora: Date.now() };
    voz.tocar = (nota) => {
      const nueva = tuboGrabado(ctx, nivel, nota, 1);
      if (!nueva) return;
      soltarTubo(ctx, voz.melodia);
      voz.melodia = nueva;
    };
    voz.afinarElBordon = () => {
      const nota = notaDelBordon(BORDON_GRABADO_DESDE);
      if (nota === voz.notaDelBordon) return;
      const nuevo = tuboGrabado(ctx, nivel, nota, NIVEL_DEL_BORDON_GRABADO);
      if (!nuevo) return;
      soltarTubo(ctx, voz.bordon);
      voz.bordon = nuevo;
      voz.notaDelBordon = nota;
    };
    voz.soplar = (soplo) => {
      const ahora = ctx.currentTime;
      nivel.gain.setTargetAtTime(NIVEL_GRABADO * Math.pow(soplo, 1.2), ahora, TAU_DEL_AIRE);
      brillo.frequency.setTargetAtTime(BRILLO_GRABADO_SIN_AIRE_HZ * Math.pow(BRILLO_CON_AIRE_HZ * 2 / BRILLO_GRABADO_SIN_AIRE_HZ, soplo), ahora, TAU_DEL_AIRE);
    };
    voz.parar = () => {
      nivel.gain.cancelScheduledValues(ctx.currentTime);
      nivel.gain.setTargetAtTime(0, ctx.currentTime, TAU_DEL_AIRE);
      for (const tubo of [voz.melodia, voz.bordon]) if (tubo) tubo.fuente.stop(ctx.currentTime + 0.3);
    };
    return voz;
  }

  // --- LA SINTETIZADA: mientras carga el banco --------------------------------------------------------
  function crearVozSintetizada(ctx, id) {
    const salida = salidaNueva(ctx, id);
    let cadena = salida;
    for (const pico of PICOS_DEL_CUERNO) {
      const resonancia = ctx.createBiquadFilter();
      resonancia.type = 'peaking';
      resonancia.frequency.value = pico.hz;
      resonancia.Q.value = 1.4;
      resonancia.gain.value = pico.db;
      resonancia.connect(cadena);
      cadena = resonancia;
    }
    const brillo = ctx.createBiquadFilter();
    brillo.type = 'lowpass';
    brillo.frequency.value = BRILLO_SIN_AIRE_HZ;
    brillo.connect(cadena);
    const nivel = ctx.createGain();
    nivel.gain.value = 0;
    nivel.connect(brillo);
    const onda = ondaDeLaLengueta(ctx);
    const tubo = (nota, ganancia) => {
      const oscilador = ctx.createOscillator();
      oscilador.setPeriodicWave(onda);
      oscilador.frequency.value = hercios(nota);
      const nivelDelTubo = ctx.createGain();
      nivelDelTubo.gain.value = ganancia;
      oscilador.connect(nivelDelTubo);
      nivelDelTubo.connect(nivel);
      oscilador.start();
      return oscilador;
    };
    const bordon = tubo(notaDelBordon(BORDON_DESDE), NIVEL_DEL_BORDON);
    const melodia = tubo(notaDelBordon(BORDON_DESDE) + 12, 1);
    // El aire en la caña: ruido de banda, que sube con el soplo.
    const ruido = ctx.createBufferSource();
    const largo = ctx.sampleRate;
    ruido.buffer = ctx.createBuffer(1, largo, ctx.sampleRate);
    const muestras = ruido.buffer.getChannelData(0);
    for (let indice = 0; indice < largo; indice += 1) muestras[indice] = Math.random() * 2 - 1;
    ruido.loop = true;
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.frequency.value = 2400;
    banda.Q.value = 0.8;
    const soplo = ctx.createGain();
    soplo.gain.value = 0;
    ruido.connect(banda);
    banda.connect(soplo);
    soplo.connect(nivel);
    ruido.start();
    const voz = { ctx, salida, grabada: false, nota: null, hora: Date.now() };
    // De golpe, con los dedos: sin portamento (eso era lo que hacía sonar el txistu a theremín).
    voz.tocar = (nota) => melodia.frequency.setTargetAtTime(hercios(nota), ctx.currentTime, CAMBIO_DE_DEDO_S / 3);
    // El bordón sigue a la canción: si cambia de tono, se reafina despacio, como quien recoloca la caña.
    voz.afinarElBordon = () => bordon.frequency.setTargetAtTime(hercios(notaDelBordon(BORDON_DESDE)), ctx.currentTime, 0.08);
    voz.soplar = (fuerza) => {
      const ahora = ctx.currentTime;
      nivel.gain.setTargetAtTime(NIVEL_MAXIMO * Math.pow(fuerza, 1.2), ahora, TAU_DEL_AIRE);
      soplo.gain.setTargetAtTime(AIRE_DEL_SOPLO * fuerza / NIVEL_MAXIMO, ahora, TAU_DEL_AIRE);
      brillo.frequency.setTargetAtTime(BRILLO_SIN_AIRE_HZ * Math.pow(BRILLO_CON_AIRE_HZ / BRILLO_SIN_AIRE_HZ, fuerza), ahora, TAU_DEL_AIRE);
    };
    voz.parar = () => {
      const ahora = ctx.currentTime;
      nivel.gain.cancelScheduledValues(ahora);
      nivel.gain.setTargetAtTime(0, ahora, TAU_DEL_AIRE);
      for (const fuente of [melodia, bordon, ruido]) fuente.stop(ahora + 0.3);
    };
    return voz;
  }

  function apagar(id) {
    const voz = voces.get(id);
    if (!voz) return;
    voces.delete(id);
    voz.parar();
    setTimeout(() => {
      try { voz.salida.disconnect(); } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'ya suelta'); }
    }, 400);
  }

  function vigilar() {
    const ahora = Date.now();
    for (const [id, voz] of voces) if (ahora - voz.hora > CALLA_SIN_NOTICIAS_MS) apagar(id);
    if (!voces.size) { clearInterval(vigilante); vigilante = null; }
  }

  function recibir(dato) {
    const id = (dato.origen && dato.origen.id) || dato.de || 'mando';
    if (silencio && silencio.tapa(id, dato.on === true)) return;
    if (dato.on !== true) { apagar(id); return; }
    const nota = Number(dato.nota);
    const nivel = Math.max(0, Math.min(1, Number(dato.nivel) || 0));
    const ctx = contexto();
    if (!ctx || !Number.isInteger(nota) || nota < 48 || nota > 96) return;
    try {
      let voz = voces.get(id);
      const grabada = bancoListo();
      // Llegó el banco mientras sonaba la sintetizada: se cambia a la de verdad.
      if (voz && (voz.ctx !== ctx || (grabada && !voz.grabada))) { apagar(id); voz = null; }
      if (!voz) {
        voz = grabada ? crearVozGrabada(ctx, id) : crearVozSintetizada(ctx, id);
        voces.set(id, voz);
        if (!vigilante) vigilante = setInterval(vigilar, 300);
      }
      voz.hora = Date.now();
      if (voz.nota !== nota) {
        voz.tocar(nota);
        voz.nota = nota;
      }
      voz.afinarElBordon();
      voz.soplar(nivel);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'la alboka del mando');
    }
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.alboka = { recibir, soltar: () => {} };
    if (typeof p.crearSilencio === 'function') silencio = p.crearSilencio(CALLA_SIN_NOTICIAS_MS);
    p.alboka = {
      callar: () => { for (const id of [...voces.keys()]) { if (silencio) silencio.callar(id); apagar(id); } },
      cuantas: () => voces.size,
      nota: () => [...voces.values()].map((voz) => voz.nota),
      grabadas: () => [...voces.values()].filter((voz) => voz.grabada).length,
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
