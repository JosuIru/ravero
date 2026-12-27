/**
 * MANDO MÓVIL — LOS METALES (2026-11-19)
 * ======================================
 * «Lo que nos falta ahora serían los instrumentos de metal». Dos maneras de tocarlos desde el móvil:
 *
 *   · LA SECCIÓN: trompeta, dos saxos y trombón a la vez. El móvil elige las notas (el acorde que suena, la trompeta
 *     moviéndose poco de un acorde a otro) y la figura; aquí se tocan con las grabaciones:
 *       golpe   corto y con ataque (las tomas staccato de trompeta y saxo; el trombón, su toma larga cortada)
 *       subida  crece desde casi nada y se abre de brillo hasta el 1 del compás siguiente, y corta ahí
 *       caida   la nota con cuerpo y se deja caer (el «fall» de las big band), apagándose
 *       largo   sostenido mientras el móvil lo recuerde (cada 400 ms); si cambia el acorde, las voces se ligan
 *     Cada voz entra unos milisegundos desplazada y un pelo desafinada de las otras: cuatro músicos, no un acorde de
 *     teclado. Golpes, subidas y caídas caen en la semicorchea donde se tocaron (MandoInstrumento.momentoDelToque).
 *   · LA TROMPETA solista: la nota, el soplo, la sordina y el vibrato. El soplo abre el brillo (lo que hace sonar a
 *     metal: más fuerte, más armónicos arriba) y elige la capa grabada (pp/mf/ff) al empezar cada nota.
 *
 *   {tipo:"metales", instrumento:"seccion", figura, voces:[{instrumento, nota}], velocidad, on?, t?, retraso?}
 *   {tipo:"metales", instrumento:"trompeta", on, nota?, nivel?, sordina?, vibrato?, sonido?}
 *     sonido   (26-12) otro instrumento de soplo con el mismo gesto: SOLISTAS_DE_SOPLO; sin él, la trompeta
 *   {tipo:"metales", instrumento:"preparar"}            no suena: pide las grabaciones antes del primer golpe
 *
 * Mientras cargan las grabaciones, un metal sintetizado (diente de sierra con el filtro abriéndose con el soplo).
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const BANCO_LARGO = { trompeta: 'trumpet', saxo: 'sax', trombon: 'trombone' };
  // El golpe, con las tomas staccato: la trompeta habla en 60 ms (la stab de Philharmonia, `trumpet-stab-phil`, tarda 251:
  // medido en src/autodj/seccion-de-metales.js, EMISION_MS). El trombón no tiene toma corta y la suya tarda 178 ms en
  // llegar al 70 % del pico: en el golpe se empieza ya dentro del ataque (SALTO_DEL_GOLPE_S), con un fundido corto.
  const BANCO_DEL_GOLPE = { trompeta: 'trumpet-stac', saxo: 'sax-stac', trombon: 'trombone' };
  const SALTO_DEL_GOLPE_S = { trombone: 0.09 };
  const TODOS_LOS_BANCOS = ['trumpet', 'trumpet-stac', 'sax', 'sax-stac', 'trombone'];
  const NIVEL_DE_LA_VOZ = { trompeta: 0.3, saxo: 0.22, trombon: 0.26 };
  const NIVEL_DE_LA_TROMPETA = 0.42;
  // OTRO QUE SOPLA (26-12): el soplo, la sordina y el vibrato son los mismos; cambian la grabación y su nivel. Cada banco
  // está grabado a su volumen: el nivel de cada uno lo deja donde la trompeta (medido, tres notas a medio soplo).
  const SOLISTAS_DE_SOPLO = {
    trompeta: { banco: 'trumpet', nivel: NIVEL_DE_LA_TROMPETA },
    trombon: { banco: 'trombone', nivel: 0.42 },
    trompa: { banco: 'french-horn', nivel: 0.42 },
    tuba: { banco: 'tuba', nivel: 0.42 },
    saxo: { banco: 'sax', nivel: 0.42 },
    clarinete: { banco: 'clarinet', nivel: 0.42 },
    flauta: { banco: 'transverse-flute', nivel: 0.42 },
    ocarina: { banco: 'ocarina', nivel: 0.11 },
  };
  const solistaDe = (sonido) => (Object.prototype.hasOwnProperty.call(SOLISTAS_DE_SOPLO, sonido) ? sonido : 'trompeta');
  const NIVEL_SINTETIZADO = 0.35;          // la sierra suena más que una muestra normalizada
  const ENVIO_A_LA_REVERB = 0.2;
  const DESPLAZAMIENTO_MAXIMO_S = 0.012;   // cuatro músicos no atacan en el mismo milisegundo
  const DESAFINACION_MAXIMA_CENTS = 5;
  const GOLPE_S = 0.2;
  const SUELTA_DEL_GOLPE_S = 0.06;
  const CAIDA_SOSTIENE_S = 0.12;
  const CAIDA_S = 0.42;
  const CAIDA_CENTS = -1000;
  const SUBIDA_DESDE = 0.03;
  const SUBIDA_BRILLO_DESDE_HZ = 500;
  const SUBIDA_BRILLO_HASTA_HZ = 9000;
  const CORTE_DE_LA_SUBIDA_S = 0.025;
  const LIGADO_S = 0.025;
  const SUELTA_DEL_LARGO_S = 0.25;
  const CALLA_SIN_NOTICIAS_MS = 1200;
  const TAU_DEL_SOPLO = 0.03;
  const BRILLO_SIN_AIRE_HZ = 1400;
  const BRILLO_CON_AIRE_HZ = 9000;
  const VIBRATO_HZ = 5.6;
  const VIBRATO_CENTS = 38;

  const salidaPorContexto = new WeakMap();
  const largos = new Map();      // id del móvil → { ctx, voces: [{ instrumento, nota, tubo }], hora }
  const trompetas = new Map();   // id del móvil → voz de la trompeta
  let vigilante = null;
  let silencio = null;          // el silencio del pánico (mando-puente.js, 19-11): que el recuerdo no lo vuelva a encender
  let figurasTocadas = 0;        // para las sondas
  let figurasGrabadas = 0;
  let ultimoMomento = null;      // para las sondas: cuándo cayó la última figura y dónde acabó la última subida
  let ultimoFinDeSubida = null;
  let ultimaRejilla = null;      // la rejilla del motor en ese instante: el tempo puede moverse justo después

  function puente() { return window.MandoMovil; }
  // El contexto que SUENA: el del motor o, con la radio puesta, el de su reproductor (MandoMovil.dondeSuena, 13-11).
  function contexto() {
    const donde = puente() && typeof puente().dondeSuena === 'function' ? puente().dondeSuena() : null;
    if (donde && donde.enRadio) return donde.ctx;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
  }
  const hercios = (nota) => 440 * Math.pow(2, (nota - 69) / 12);
  const idDe = (dato) => (dato.origen && dato.origen.id) || dato.de || 'mando';
  const notaValida = (nota) => Number.isInteger(nota) && nota >= 36 && nota <= 96;

  function salidaNueva(ctx) {
    const p = puente();
    const salida = p && p.continuo && typeof p.continuo.salida === 'function' ? p.continuo.salida(ctx, ENVIO_A_LA_REVERB, 'metales') : ctx.createGain();
    if (!(p && p.continuo)) salida.connect(window.masterBus || ctx.destination);
    return salida;
  }
  function salida(ctx) {
    let nodo = salidaPorContexto.get(ctx);
    if (!nodo) { nodo = salidaNueva(ctx); salidaPorContexto.set(ctx, nodo); }
    return nodo;
  }
  // 🎚 Por el canal de este móvil (mando-sonido-propio.js, 24-12): su volumen, su espacio y su eco.
  function salidaDelMovil(ctx, id) {
    const p = puente();
    return p && p.sonidoPropio ? p.sonidoPropio.canal(ctx, id, 'metales', salida(ctx)) : salida(ctx);
  }

  // (15-11) MandoTecladoSonido.pedirBanco lo vuelve a pedir si la caché lo expulsó.
  function bancoListo(banco) {
    if (typeof isBankCached === 'function' && isBankCached(banco)) return true;
    window.MandoTecladoSonido?.pedirBanco?.(banco);
    return false;
  }
  function prepararTodo() { for (const banco of TODOS_LOS_BANCOS) bancoListo(banco); }

  // --- UNA NOTA: grabada o, sin el banco, sintetizada ----------------------------------------------------
  // Las dos dan lo mismo: { fuente (con .detune), nivel (GainNode a 0), brillo (lowpass), grabada }. Quien la usa pone
  // la envolvente en `nivel.gain` y para la fuente.
  function nota(ctx, destino, banco, midi, velocidad, cuando, desdeElBucle, saltoS = 0) {
    const brillo = ctx.createBiquadFilter();
    brillo.type = 'lowpass';
    brillo.frequency.value = BRILLO_CON_AIRE_HZ;
    const nivel = ctx.createGain();
    nivel.gain.value = 0;
    brillo.connect(nivel);
    nivel.connect(destino);
    let fuente = null;
    let grabada = false;
    if (bancoListo(banco) && typeof window.pickNearestSampleZoneFromBank === 'function') {
      const zona = window.pickNearestSampleZoneFromBank(midi, banco, velocidad, 'mando:metales:' + banco);
      const capa = zona && Array.isArray(zona.layers) && zona.layers.length ? zona.layers[0] : zona;
      if (capa && capa.buffer) {
        fuente = ctx.createBufferSource();
        fuente.buffer = capa.buffer;
        const cents = Number.isFinite(capa.centsDeAfinacion) ? capa.centsDeAfinacion : (Number(zona.centsDeAfinacion) || 0);
        fuente.playbackRate.value = 2 ** ((midi - zona.midi - cents / 100) / 12);
        const inicioDelBucle = Number.isFinite(capa.loopStartSec) ? capa.loopStartSec : zona.loopStartSec;
        const finDelBucle = Number.isFinite(capa.loopEndSec) ? capa.loopEndSec : zona.loopEndSec;
        const enBucle = Number.isFinite(inicioDelBucle) && finDelBucle > inicioDelBucle;
        if (enBucle) { fuente.loop = true; fuente.loopStart = inicioDelBucle; fuente.loopEnd = finDelBucle; }
        fuente.connect(brillo);
        fuente.start(cuando, desdeElBucle && enBucle ? inicioDelBucle : saltoS);
        grabada = true;
      }
    }
    if (!fuente) {
      fuente = ctx.createOscillator();
      fuente.type = 'sawtooth';
      fuente.frequency.value = hercios(midi);
      fuente.connect(brillo);
      fuente.start(cuando);
    }
    const unaNota = { fuente, nivel, brillo, grabada, escala: grabada ? 1 : NIVEL_SINTETIZADO };
    fuente.onended = () => { try { nivel.disconnect(); brillo.disconnect(); } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'ya suelta'); } };
    return unaNota;
  }

  function soltarNota(ctx, unaNota, segundos) {
    if (!unaNota) return;
    const ahora = ctx.currentTime;
    unaNota.nivel.gain.cancelScheduledValues(ahora);
    unaNota.nivel.gain.setValueAtTime(unaNota.nivel.gain.value, ahora);
    unaNota.nivel.gain.linearRampToValueAtTime(0, ahora + segundos);
    try { unaNota.fuente.stop(ahora + segundos + 0.02); } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'ya parada'); }
  }

  // --- LA SECCIÓN --------------------------------------------------------------------------------------
  function duracionDelPaso() {
    const donde = puente() && typeof puente().dondeSuena === 'function' ? puente().dondeSuena() : null;
    if (donde && donde.enRadio) return donde.rejilla ? donde.rejilla.paso : 0;
    return typeof window.stepDuration === 'function' ? Number(window.stepDuration()) || 0 : 0;
  }
  const pasosPorCompas = () => Number(window.timeSignatureSystem?.stepsPerBar) || 16;

  /** Dónde cae: en su semicorchea, como la txalaparta (o, con `pasos`, en esa rejilla); sin rejilla, ya. */
  function momento(ctx, dato, pasos) {
    const instrumento = window.MandoInstrumento;
    const toque = { t: dato.t, retraso: dato.retraso, llegada: ctx.currentTime };
    const cuando = instrumento && typeof instrumento.momentoDelToque === 'function' ? instrumento.momentoDelToque(toque, pasos) : null;
    return Number.isFinite(cuando) ? cuando : ctx.currentTime + 0.005;
  }

  /** El 1 al que llega la subida: el del compás siguiente, y al menos un tiempo después de empezar. */
  function finDeLaSubida(ctx, dato, empieza) {
    const paso = duracionDelPaso();
    const compas = paso > 0 ? paso * pasosPorCompas() : (4 * 60) / ((window.state && Number(window.state.bpm)) || 120);
    const pulso = compas / 4;
    let fin = paso > 0 ? momento(ctx, dato, pasosPorCompas()) : empieza + compas;
    while (fin < empieza + pulso) fin += compas;
    return fin;
  }

  function vocesDe(dato) {
    if (!Array.isArray(dato.voces)) return [];
    return dato.voces
      .filter((voz) => voz && BANCO_LARGO[voz.instrumento] && notaValida(Number(voz.nota)))
      .slice(0, 6)
      .map((voz) => ({ instrumento: voz.instrumento, nota: Number(voz.nota) }));
  }

  const humano = () => ({ retraso: Math.random() * DESPLAZAMIENTO_MAXIMO_S, cents: (Math.random() * 2 - 1) * DESAFINACION_MAXIMA_CENTS });

  function tocarFigura(ctx, figura, voces, velocidad, cuando, finSubida, id) {
    const destino = salidaDelMovil(ctx, id);
    const fuerza = Math.pow(velocidad, 1.2);
    for (const voz of voces) {
      const { retraso, cents } = humano();
      const empieza = cuando + retraso;
      const banco = figura === 'golpe' ? BANCO_DEL_GOLPE[voz.instrumento] : BANCO_LARGO[voz.instrumento];
      const capa = figura === 'subida' ? 0.95 : velocidad;
      const unaNota = nota(ctx, destino, banco, voz.nota, capa, empieza, false, figura === 'golpe' ? SALTO_DEL_GOLPE_S[banco] || 0 : 0);
      unaNota.fuente.detune.value = cents;
      if (unaNota.grabada) figurasGrabadas += 1;
      const tope = NIVEL_DE_LA_VOZ[voz.instrumento] * unaNota.escala * fuerza;
      const g = unaNota.nivel.gain;
      if (figura === 'golpe') {
        g.setValueAtTime(0, empieza);
        g.linearRampToValueAtTime(tope, empieza + 0.004);
        g.setValueAtTime(tope, empieza + GOLPE_S);
        g.linearRampToValueAtTime(0, empieza + GOLPE_S + SUELTA_DEL_GOLPE_S);
        unaNota.brillo.frequency.value = 3000 + 6000 * velocidad;
        unaNota.fuente.stop(empieza + GOLPE_S + SUELTA_DEL_GOLPE_S + 0.02);
      } else if (figura === 'caida') {
        const cae = empieza + CAIDA_SOSTIENE_S;
        g.setValueAtTime(tope, empieza);
        g.setValueAtTime(tope, cae);
        g.exponentialRampToValueAtTime(0.0008, cae + CAIDA_S);
        unaNota.fuente.detune.setValueAtTime(cents, cae);
        unaNota.fuente.detune.linearRampToValueAtTime(cents + CAIDA_CENTS, cae + CAIDA_S);
        unaNota.brillo.frequency.setValueAtTime(8000, cae);
        unaNota.brillo.frequency.exponentialRampToValueAtTime(1500, cae + CAIDA_S);
        unaNota.fuente.stop(cae + CAIDA_S + 0.02);
      } else {   // subida
        const fin = Math.max(empieza + 0.1, finSubida);
        g.setValueAtTime(tope * SUBIDA_DESDE, empieza);
        g.exponentialRampToValueAtTime(tope, fin);
        g.linearRampToValueAtTime(0, fin + CORTE_DE_LA_SUBIDA_S);
        unaNota.brillo.frequency.setValueAtTime(SUBIDA_BRILLO_DESDE_HZ, empieza);
        unaNota.brillo.frequency.exponentialRampToValueAtTime(SUBIDA_BRILLO_HASTA_HZ, fin);
        unaNota.fuente.stop(fin + CORTE_DE_LA_SUBIDA_S + 0.02);
      }
    }
  }

  // ✊ El largo: un juego de voces por móvil, que se liga al acorde nuevo y calla si el móvil se calla.
  function tocarLargo(ctx, id, voces, velocidad, dato) {
    let largo = largos.get(id);
    if (largo && largo.ctx !== ctx) { soltarLargo(id); largo = null; }
    const fuerza = Math.pow(velocidad, 1.2);
    if (!largo) {
      const cuando = momento(ctx, dato);
      largo = { ctx, voces: [], hora: Date.now() };
      largos.set(id, largo);
      for (const voz of voces) largo.voces.push(vozDelLargo(ctx, voz, velocidad, fuerza, cuando + humano().retraso, false, id));
      figurasTocadas += 1;
      vigilar();
      return;
    }
    largo.hora = Date.now();
    const igual = largo.voces.length === voces.length && largo.voces.every((voz, indice) => voz.nota === voces[indice].nota && voz.instrumento === voces[indice].instrumento);
    if (igual) return;
    for (const voz of largo.voces) soltarNota(ctx, voz.tubo, LIGADO_S);
    largo.voces = voces.map((voz) => vozDelLargo(ctx, voz, velocidad, fuerza, ctx.currentTime + 0.005, true, id));
  }

  function vozDelLargo(ctx, voz, velocidad, fuerza, cuando, ligada, id) {
    const tubo = nota(ctx, salidaDelMovil(ctx, id), BANCO_LARGO[voz.instrumento], voz.nota, velocidad, cuando, ligada);
    tubo.fuente.detune.value = humano().cents;
    tubo.brillo.frequency.value = 2500 + 5000 * velocidad;
    if (tubo.grabada) figurasGrabadas += 1;
    const tope = NIVEL_DE_LA_VOZ[voz.instrumento] * tubo.escala * fuerza * 0.8;
    tubo.nivel.gain.setValueAtTime(0, cuando);
    tubo.nivel.gain.linearRampToValueAtTime(tope, cuando + (ligada ? LIGADO_S : 0.03));
    return { instrumento: voz.instrumento, nota: voz.nota, tubo };
  }

  function soltarLargo(id) {
    const largo = largos.get(id);
    if (!largo) return;
    largos.delete(id);
    for (const voz of largo.voces) soltarNota(largo.ctx, voz.tubo, SUELTA_DEL_LARGO_S);
  }

  // --- LA TROMPETA -------------------------------------------------------------------------------------
  function crearTrompeta(ctx, id) {
    const p = puente();
    const destino = p && p.sonidoPropio ? p.sonidoPropio.salidaPara(ctx, id, 'metales', () => salidaNueva(ctx)) : salidaNueva(ctx);
    // Dos caminos: abierta y con sordina (la «harmon»: sin graves, un pico nasal y sin agudos); se cruzan.
    const abierta = ctx.createGain();
    const conSordina = ctx.createGain();
    abierta.connect(destino);
    const sinGraves = ctx.createBiquadFilter();
    sinGraves.type = 'highpass';
    sinGraves.frequency.value = 650;
    const nasal = ctx.createBiquadFilter();
    nasal.type = 'peaking';
    nasal.frequency.value = 1800;
    nasal.Q.value = 3;
    nasal.gain.value = 12;
    const sinAgudos = ctx.createBiquadFilter();
    sinAgudos.type = 'lowpass';
    sinAgudos.frequency.value = 3800;
    conSordina.connect(sinGraves);
    sinGraves.connect(nasal);
    nasal.connect(sinAgudos);
    sinAgudos.connect(destino);
    const entrada = ctx.createGain();
    entrada.connect(abierta);
    entrada.connect(conSordina);
    abierta.gain.value = 1;
    conSordina.gain.value = 0;
    // El vibrato: un oscilador lento que mueve la afinación de la nota que suena.
    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = VIBRATO_HZ;
    const hondura = ctx.createGain();
    hondura.gain.value = 0;
    vibrato.connect(hondura);
    vibrato.start();
    const voz = { ctx, destino, nota: null, tubo: null, hora: Date.now(), sordina: false, sonido: 'trompeta' };
    voz.tocar = (midi, soplo, sonido) => {
      const { banco, nivel } = SOLISTAS_DE_SOPLO[sonido];
      voz.sonido = sonido;
      // La trompeta estira sus puntas, como siempre; los demás se pliegan a lo que tienen grabado.
      const midiQueSuena = sonido === 'trompeta' ? midi : (window.MandoTecladoSonido?.plegarAlRegistroDelBanco?.(midi, banco) ?? midi);
      const ligada = voz.tubo !== null;
      const tubo = nota(ctx, entrada, banco, midiQueSuena, 0.3 + 0.7 * soplo, ctx.currentTime + 0.003, ligada);
      hondura.connect(tubo.fuente.detune);
      const alAcabar = tubo.fuente.onended;
      tubo.fuente.onended = () => {
        alAcabar();
        try { hondura.disconnect(tubo.fuente.detune); } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'ya suelto'); }
      };
      tubo.nivel.gain.setValueAtTime(0, ctx.currentTime);
      tubo.nivel.gain.linearRampToValueAtTime(nivel * tubo.escala * Math.pow(soplo, 1.2), ctx.currentTime + (ligada ? LIGADO_S : 0.02));
      if (voz.tubo) soltarNota(ctx, voz.tubo, LIGADO_S);
      voz.tubo = tubo;
      voz.nota = midi;
    };
    voz.soplar = (soplo, sordina, cuantoVibrato) => {
      const ahora = ctx.currentTime;
      if (voz.tubo) {
        voz.tubo.nivel.gain.setTargetAtTime(SOLISTAS_DE_SOPLO[voz.sonido].nivel * voz.tubo.escala * Math.pow(soplo, 1.2), ahora, TAU_DEL_SOPLO);
        voz.tubo.brillo.frequency.setTargetAtTime(BRILLO_SIN_AIRE_HZ * Math.pow(BRILLO_CON_AIRE_HZ / BRILLO_SIN_AIRE_HZ, soplo), ahora, TAU_DEL_SOPLO);
      }
      if (sordina !== voz.sordina) {
        voz.sordina = sordina;
        abierta.gain.setTargetAtTime(sordina ? 0 : 1, ahora, 0.02);
        conSordina.gain.setTargetAtTime(sordina ? 0.75 : 0, ahora, 0.02);
      }
      hondura.gain.setTargetAtTime(VIBRATO_CENTS * cuantoVibrato, ahora, 0.08);
    };
    voz.parar = () => {
      if (voz.tubo) soltarNota(ctx, voz.tubo, 0.08);
      voz.tubo = null;
      vibrato.stop(ctx.currentTime + 0.2);
      setTimeout(() => {
        for (const nodo of [destino, abierta, conSordina, sinGraves, nasal, sinAgudos, entrada, hondura]) {
          try { nodo.disconnect(); } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'ya suelta'); }
        }
      }, 400);
    };
    return voz;
  }

  function callarTrompeta(id) {
    const voz = trompetas.get(id);
    if (!voz) return;
    trompetas.delete(id);
    voz.parar();
  }

  function tocarTrompeta(ctx, id, dato) {
    if (dato.on !== true) { callarTrompeta(id); return; }
    const midi = Number(dato.nota);
    if (!notaValida(midi)) return;
    const soplo = Math.max(0, Math.min(1, Number(dato.nivel) || 0));
    let voz = trompetas.get(id);
    // Llegó el banco mientras sonaba la sintetizada: la nota siguiente ya sale grabada (cada nota se crea nueva).
    if (voz && voz.ctx !== ctx) { callarTrompeta(id); voz = null; }
    if (!voz) { voz = crearTrompeta(ctx, id); trompetas.set(id, voz); vigilar(); }
    voz.hora = Date.now();
    const sonido = solistaDe(dato.sonido);
    if (voz.nota !== midi || !voz.tubo || voz.sonido !== sonido) { voz.tocar(midi, soplo, sonido); figurasTocadas += 1; }
    voz.soplar(soplo, dato.sordina === true, Math.max(0, Math.min(1, Number(dato.vibrato) || 0)));
  }

  // --- vigilar a los que se callan sin decirlo ---------------------------------------------------------------
  function vigilar() {
    if (vigilante) return;
    vigilante = setInterval(() => {
      const ahora = Date.now();
      for (const [id, largo] of largos) if (ahora - largo.hora > CALLA_SIN_NOTICIAS_MS) soltarLargo(id);
      for (const [id, voz] of trompetas) if (ahora - voz.hora > CALLA_SIN_NOTICIAS_MS) callarTrompeta(id);
      if (!largos.size && !trompetas.size) { clearInterval(vigilante); vigilante = null; }
    }, 300);
  }

  function recibir(dato) {
    try {
      if (dato.instrumento === 'preparar') { if (dato.sonido) bancoListo(SOLISTAS_DE_SOPLO[solistaDe(dato.sonido)].banco); else prepararTodo(); return; }
      const ctx = contexto();
      if (!ctx) return;
      const id = idDe(dato);
      const seRecuerda = dato.instrumento === 'trompeta' || dato.figura === 'largo';
      if (seRecuerda && silencio && silencio.tapa(dato.instrumento + '|' + id, dato.on === true)) return;
      if (dato.instrumento === 'trompeta') { tocarTrompeta(ctx, id, dato); return; }
      if (dato.instrumento !== 'seccion') return;
      if (dato.figura === 'largo' && dato.on !== true) { soltarLargo(id); return; }
      const voces = vocesDe(dato);
      if (!voces.length) return;
      const velocidad = Number.isFinite(Number(dato.velocidad)) ? Math.max(0.05, Math.min(1, Number(dato.velocidad))) : 0.8;
      if (dato.figura === 'largo') { tocarLargo(ctx, id, voces, velocidad, dato); return; }
      if (['golpe', 'subida', 'caida'].indexOf(dato.figura) < 0) return;
      const cuando = momento(ctx, dato);
      const finSubida = dato.figura === 'subida' ? finDeLaSubida(ctx, dato, cuando) : 0;
      tocarFigura(ctx, dato.figura, voces, velocidad, cuando, finSubida, idDe(dato));
      ultimoMomento = cuando;
      if (dato.figura === 'subida') ultimoFinDeSubida = finSubida;
      const estado = window.state;
      ultimaRejilla = estado ? { paso: duracionDelPaso(), ancla: Number(estado.nextNoteTime), pasoDelAncla: Number(estado.step), pasosPorCompas: pasosPorCompas() } : null;
      figurasTocadas += 1;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'los metales del mando');
    }
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.metales = { recibir, soltar: () => {} };
    if (typeof p.crearSilencio === 'function') silencio = p.crearSilencio(CALLA_SIN_NOTICIAS_MS);
    p.metales = {
      callar: () => {
        for (const id of [...largos.keys()]) { if (silencio) silencio.callar('seccion|' + id); soltarLargo(id); }
        for (const id of [...trompetas.keys()]) { if (silencio) silencio.callar('trompeta|' + id); callarTrompeta(id); }
      },
      figuras: () => figurasTocadas,
      grabadas: () => figurasGrabadas,
      sonando: () => ({ largos: largos.size, trompetas: trompetas.size }),
      notaDeLaTrompeta: () => [...trompetas.values()].map((voz) => voz.nota),
      __ultimos: () => ({ momento: ultimoMomento, finDeLaSubida: ultimoFinDeSubida, rejilla: ultimaRejilla }),   // solo para las sondas
      salida,
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
