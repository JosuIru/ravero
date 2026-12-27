/**
 * MANDO MÓVIL — LA TRIKITIXA (2026-10-31)
 * =======================================
 * El acordeón diatónico vasco: lengüetas dobles, un poco desafinadas entre sí, que hacen vibrar el aire. Aquí se
 * sintetiza porque lo que la define es el fuelle: el volumen cambia mientras la nota suena, y una muestra no lo hace.
 *
 *   {tipo:"trikitixa", notas:[midi…], fuelle, apertura?}   lo que suena AHORA, cuánto aire entra (0..1) y cuánto
 *                                                          está abierto el fuelle (0 cerrado, 1 abierto; 10-11)
 *
 * El móvil manda el estado entero, no «nota encendida»: un mensaje perdido no deja una nota colgada. Lo repite mientras
 * suena, y si deja de hacerlo, su voz calla sola a los CALLA_SIN_NOTICIAS_MS.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const CALLA_SIN_NOTICIAS_MS = 1200;
  const NOTAS_A_LA_VEZ = 8;
  // «La trikitixa del mando suena muy baja» (11-11): cada nota iba a 0,1 fuese una o fuesen ocho, y el volumen era el
  // aire tal cual, así que una melodía de una nota con un balanceo normal (aire 0,3-0,5) salía a un tercio de eso.
  // Ahora una nota sola suena el triple y, según se suman, cada una baja (NOTAS_QUE_SE_SUMAN) para que el acorde no sature;
  // y el aire flojo ya suena con cuerpo (curva AIRE_A_VOLUMEN), como una lengüeta, que con poco aire ya habla.
  const NIVEL_DE_UNA_NOTA = 0.3;
  const NOTAS_QUE_SE_SUMAN = 0.6;    // exponente: 0,5 sería la raíz; algo más, que ocho lengüetas en fase suman de más
  const AIRE_A_VOLUMEN = 0.6;
  const DESAFINADO_CENTS = 7;        // las dos lengüetas de cada nota: de ahí sale el trémolo del acordeón
  const BRILLO_HZ = 1800;
  const BRILLO_CON_AIRE_HZ = 2600;   // apretando, la lengüeta abre armónicos
  // «Que según se incline esté más abierta o más cerrada» (10-11): con el fuelle cerrado suena más oscura y nasal, y
  // abierto, más brillante. En el medio (o con un móvil que no lo dice), como siempre.
  const BRILLO_CERRADA = 0.6;
  const BRILLO_ABIERTA = 1.6;
  const TAU_DEL_FUELLE = 0.03;
  const TAU_DE_LA_NOTA = 0.012;
  const ENVIO_A_LA_REVERB = 0.18;

  const moviles = new Map();         // id → { salida, filtro, fuelle, notas: Map<midi, voz>, hora }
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

  function crearMovil(ctx, id) {
    // 🎚 Por el canal de este móvil (mando-sonido-propio.js, 24-12): su volumen, su espacio y su eco.
    const deSiempre = () => puente().continuo.salida(ctx, ENVIO_A_LA_REVERB);
    const salida = puente().sonidoPropio ? puente().sonidoPropio.salidaPara(ctx, id, 'trikitixa', deSiempre) : deSiempre();
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = BRILLO_HZ;
    const fuelle = ctx.createGain();
    fuelle.gain.value = 0;
    filtro.connect(fuelle);
    fuelle.connect(salida);
    return { ctx, salida, filtro, fuelle, notas: new Map(), hora: Date.now() };
  }

  function encenderNota(movil, midi) {
    const { ctx, filtro } = movil;
    const nivel = ctx.createGain();
    nivel.gain.value = 0;
    nivel.connect(filtro);
    const lenguetas = [-DESAFINADO_CENTS, DESAFINADO_CENTS].map((desafinado) => {
      const lengueta = ctx.createOscillator();
      lengueta.type = 'sawtooth';
      lengueta.frequency.value = hercios(midi);
      lengueta.detune.value = desafinado;
      lengueta.connect(nivel);
      lengueta.start();
      return lengueta;
    });
    movil.notas.set(midi, { nivel, lenguetas });
  }

  function apagarNota(movil, midi) {
    const voz = movil.notas.get(midi);
    if (!voz) return;
    const { ctx } = movil;
    voz.nivel.gain.cancelScheduledValues(ctx.currentTime);
    voz.nivel.gain.setTargetAtTime(0, ctx.currentTime, TAU_DE_LA_NOTA);
    for (const lengueta of voz.lenguetas) lengueta.stop(ctx.currentTime + TAU_DE_LA_NOTA * 8);
    voz.lenguetas[0].onended = () => voz.nivel.disconnect();
    movil.notas.delete(midi);
  }

  function retirar(id) {
    const movil = moviles.get(id);
    if (!movil) return;
    moviles.delete(id);
    for (const midi of [...movil.notas.keys()]) apagarNota(movil, midi);
    movil.fuelle.gain.setTargetAtTime(0, movil.ctx.currentTime, TAU_DEL_FUELLE);
    setTimeout(() => {
      try { movil.salida.disconnect(); } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'ya suelta'); }
    }, 400);
  }

  function vigilar() {
    const ahora = Date.now();
    for (const [id, movil] of moviles) if (ahora - movil.hora > CALLA_SIN_NOTICIAS_MS) retirar(id);
    if (!moviles.size) { clearInterval(vigilante); vigilante = null; }
  }

  function recibir(dato) {
    const id = (dato.origen && dato.origen.id) || dato.de || 'mando';
    const pedidas = (Array.isArray(dato.notas) ? dato.notas : []).filter((nota) => Number.isInteger(nota) && nota >= 24 && nota <= 96).slice(0, NOTAS_A_LA_VEZ);
    if (silencio && silencio.tapa(id, pedidas.length > 0)) return;
    if (!pedidas.length) { retirar(id); return; }
    const ctx = contexto();
    if (!ctx) return;
    try {
      let movil = moviles.get(id);
      if (movil && movil.ctx !== ctx) { retirar(id); movil = null; }
      if (!movil) {
        movil = crearMovil(ctx, id);
        moviles.set(id, movil);
        if (!vigilante) vigilante = setInterval(vigilar, 300);
      }
      movil.hora = Date.now();
      for (const midi of [...movil.notas.keys()]) if (!pedidas.includes(midi)) apagarNota(movil, midi);
      for (const midi of pedidas) if (!movil.notas.has(midi)) encenderNota(movil, midi);
      const nivelPorNota = NIVEL_DE_UNA_NOTA / Math.pow(movil.notas.size, NOTAS_QUE_SE_SUMAN);
      for (const voz of movil.notas.values()) voz.nivel.gain.setTargetAtTime(nivelPorNota, ctx.currentTime, TAU_DE_LA_NOTA);
      const aire = Math.max(0, Math.min(1, Number(dato.fuelle) || 0));
      movil.fuelle.gain.setTargetAtTime(Math.pow(aire, AIRE_A_VOLUMEN), ctx.currentTime, TAU_DEL_FUELLE);
      const apertura = Number.isFinite(Number(dato.apertura)) && dato.apertura !== null ? Math.max(0, Math.min(1, Number(dato.apertura))) : 0.5;
      const brilloDeLaApertura = apertura < 0.5 ? BRILLO_CERRADA + (1 - BRILLO_CERRADA) * apertura * 2 : 1 + (BRILLO_ABIERTA - 1) * (apertura - 0.5) * 2;
      movil.filtro.frequency.setTargetAtTime((BRILLO_HZ + (BRILLO_CON_AIRE_HZ - BRILLO_HZ) * aire) * brilloDeLaApertura, ctx.currentTime, TAU_DEL_FUELLE);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'la trikitixa del mando');
    }
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.trikitixa = { recibir, soltar: () => {} };
    if (typeof p.crearSilencio === 'function') silencio = p.crearSilencio(CALLA_SIN_NOTICIAS_MS);
    p.trikitixa = {
      callar: () => { for (const id of [...moviles.keys()]) { if (silencio) silencio.callar(id); retirar(id); } },
      cuantas: () => [...moviles.values()].reduce((suma, movil) => suma + movil.notas.size, 0),
      aire: () => [...moviles.values()].map((movil) => movil.fuelle.gain.value),
      brillo: () => [...moviles.values()].map((movil) => movil.filtro.frequency.value),
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
