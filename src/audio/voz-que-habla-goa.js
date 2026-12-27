/**
 * LA VOZ QUE HABLA — el «guaguagua» de goa, agudo y con su propio timbre (2026-10-16).
 * ============================================================================
 * El usuario: «a goa le falta un poco del guaguagua que tiene dubstep, pero más agudo y con otro timbre». El
 * wobble del dubstep es un filtro que abre y cierra a tempo sobre un bajo sostenido. En goa no había dónde
 * oírlo: medido en el arnés, TODAS sus voces tocan notas de 1-3 pasos (semicorcheas: lead, segunda 303, arp,
 * stab) salvo el pad, que es largo pero grave (36-59). Un wobble en una nota de una semicorchea no da tiempo a
 * oírse. Faltaba una voz AGUDA y SOSTENIDA.
 *
 * Esta capa la pone: dos sierras desafinadas y un pulso una octava arriba (Sol4-Mi5, tres octavas por encima del
 * wobble del dubstep), por un filtro resonante cuyo corte abre y cierra a tempo — «gua-gua-gua». Como en el
 * dubstep, el ritmo del filtro CAMBIA dentro de la frase (negras → corcheas → tresillos → semicorcheas), que es lo
 * que la hace hablar en vez de vibrar. Frases de uno o dos compases, con silencio entre ellas, solo en el build y
 * en el pico (en intro, groove de entrada, break y outro calla). La nota: la raíz del acorde del compás (la que
 * cree tener el pad que suena) o, si nadie la dice, la tónica — goa vive sobre su pedal.
 *
 * Todo DETERMINISTA por canción y compás: la misma canción habla igual. Va al bus de música, con un envío a la
 * reverb (la voz necesita sala). Se engancha por COMPÁS desde run-sequencer-step (el paso 0), como las máquinas
 * rítmicas de industrial; respeta el solo (pista «vozquehabla» para ?solo=).
 *
 * Knobs: window.GOA_VOZ_QUE_HABLA = true (APAGADA por defecto desde el 2026-10-19, ver abajo) · GOA_VOZ_QUE_HABLA_GAIN (def 0,22).
 *
 * APAGADA (2026-10-19, usuario: «nuestro goa parecen un montón de pollos haciendo puy puyùyùy»). Con la voz que
 * habla, el lead ácido y la segunda 303, goa llevaba TRES voces agudas de filtro resonante chillando cada una por
 * su lado; la pista de psy que grabó el usuario tiene menos 2-6 kHz que la nuestra y su potencia está abajo.
 * Diagnóstico: window.VozQueHablaGoa.estado().
 */
(function () {
  'use strict';

  const OCTAVA_DE_LA_VOZ = 64;     // la raíz cae en Mi4-Re#5: aguda, por encima del lead de goa (mediana 67-72)
  const NIVEL_POR_DEFECTO = 0.22;
  // Ritmos del filtro, en pasos de semicorchea por ciclo (4 = negra, 2 = corchea, 4/3 = tresillo de corchea,
  // 1 = semicorchea). Cada frase recorre UNA de estas secuencias, un tramo por cuarto de frase.
  const HABLAS = [
    [4, 2, 2, 1],              // wub · wub-wub · wub-wub · wububub
    [2, 2, 4 / 3, 1],          // gua-gua · gua-gua · tresillo · ametralladora
    [4, 4 / 3, 2, 4 / 3],      // lento · tresillo · corchea · tresillo
    [2, 1, 2, 4],              // corchea · rápido · corchea · se apaga en negras
  ];
  const contadores = { frases: 0, compasesHablados: 0 };
  const salidaPorCtx = new WeakMap();

  function azar(...partes) {
    let h = 2166136261;
    for (const parte of partes) { h ^= Math.round(Number(parte) || 0); h = Math.imul(h, 16777619) >>> 0; }
    return (h >>> 8) / 16777216;
  }

  function hablaEnLaFase() {
    const fase = String(window.state?.autoComposerMacroPhase || '').toLowerCase();
    return /^(build|peak|drop|final)$/.test(fase);
  }

  // ¿Habla en este compás? Frases de 1-2 compases, una de cada dos o tres frases callada: cada canción, su patrón.
  function fraseEnElCompas(compas, cancion) {
    const largoDeFrase = azar(cancion, 1) < 0.5 ? 1 : 2;
    const cicloDeFrases = azar(cancion, 2) < 0.5 ? 2 : 3;   // habla 1 de cada 2 o 3 frases
    const frase = Math.floor(compas / largoDeFrase);
    if (frase % cicloDeFrases !== 0) return null;
    return { inicio: frase * largoDeFrase, largo: largoDeFrase, habla: HABLAS[Math.floor(azar(cancion, frase, 3) * HABLAS.length)] };
  }

  function raizDelCompas(compasAbsoluto) {
    const estado = window.state || {};
    try {
      const clip = typeof window.getActiveArrangementClipForTrack === 'function'
        ? window.getActiveArrangementClipForTrack('pad', compasAbsoluto * (Number(window.STEPS) || 16)) : null;
      const midi = clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      const raices = midi && Array.isArray(midi.__chordRootPerBar) ? midi.__chordRootPerBar : null;
      if (raices && raices.length) {
        const local = Math.max(0, compasAbsoluto - Math.round(Number(clip.startBar) || 0));
        const raiz = Number(raices[Math.min(local, raices.length - 1)]);
        if (Number.isFinite(raiz)) return raiz;
      }
    } catch (error) { window.RedDeFallos?.avisar(error, 'voz que habla: raíz del compás'); }
    return (Number(estado.autoComposerPhraseRoot) || 52) + (Number(estado.autoComposerKeyShift) || 0);
  }

  function salida(ctx) {
    let nodo = salidaPorCtx.get(ctx);
    if (nodo) return nodo;
    nodo = ctx.createGain();
    const enSolo = Boolean(window.SoloPorUrl && window.SoloPorUrl.pistas.includes('vozquehabla'));
    const pedido = window.busDelContexto ? window.busDelContexto(ctx, window.musicBus, window.masterBus) : (window.musicBus || null);
    const destino = enSolo ? window.SoloPorUrl.sinMordaza(pedido) : pedido;
    if (!destino) return null;
    nodo.connect(destino);
    // fxReverbInput es un global léxico de create-audio-graph (no cuelga de window).
    const reverb = typeof fxReverbInput !== 'undefined' ? fxReverbInput : null;   // eslint-disable-line no-undef
    if (reverb && reverb.context === ctx) { const envio = ctx.createGain(); envio.gain.value = 0.3; nodo.connect(envio); envio.connect(reverb); }
    salidaPorCtx.set(ctx, nodo);
    return nodo;
  }

  // Una frase entera, programada de una vez al empezar su primer compás.
  function decirFrase(ctx, cuando, frase, raiz, segundosPorPaso, destino) {
    const pasos = frase.largo * (Number(window.STEPS) || 16);
    const duracion = pasos * segundosPorPaso;
    const fin = cuando + duracion;
    const nota = OCTAVA_DE_LA_VOZ + ((((Math.round(raiz) - OCTAVA_DE_LA_VOZ) % 12) + 12) % 12);
    const frecuencia = 440 * Math.pow(2, (nota - 69) / 12);
    const voz = ctx.createGain();
    // Entra y se va sin chasquido; el nivel lo pone la salida.
    voz.gain.setValueAtTime(0.0001, cuando);
    voz.gain.exponentialRampToValueAtTime(1, cuando + 0.03);
    voz.gain.setValueAtTime(1, Math.max(cuando + 0.04, fin - 0.08));
    voz.gain.exponentialRampToValueAtTime(0.0001, fin);
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.Q.value = 9;   // resonante: es la resonancia la que «habla»
    const osciladores = [];
    for (const [tipo, desafino, multiplo, nivel] of [['sawtooth', -9, 1, 0.5], ['sawtooth', 9, 1, 0.5], ['square', 0, 2, 0.22]]) {
      const oscilador = ctx.createOscillator();
      oscilador.type = tipo;
      oscilador.frequency.value = frecuencia * multiplo;
      oscilador.detune.value = desafino;
      const ganancia = ctx.createGain();
      ganancia.gain.value = nivel;
      oscilador.connect(ganancia);
      ganancia.connect(filtro);
      oscilador.start(cuando);
      oscilador.stop(fin + 0.05);
      osciladores.push(oscilador);
    }
    filtro.connect(voz);
    voz.connect(destino);
    // EL GUAGUAGUA: el corte salta de cerrado (~350 Hz) a abierto (~3,2 kHz) y vuelve, a cada ciclo del ritmo del
    // tramo; la subida es rápida (la «g» de gua) y la bajada más lenta (la «a»).
    const CERRADO = 350;
    const ABIERTO = 3200;
    filtro.frequency.setValueAtTime(CERRADO, cuando);
    const tramos = frase.habla.length;
    for (let tramo = 0; tramo < tramos; tramo += 1) {
      const desde = cuando + (duracion * tramo) / tramos;
      const hasta = cuando + (duracion * (tramo + 1)) / tramos;
      const ciclo = frase.habla[tramo] * segundosPorPaso;
      for (let t = desde; t < hasta - ciclo * 0.25; t += ciclo) {
        filtro.frequency.setTargetAtTime(ABIERTO, t, ciclo * 0.08);
        filtro.frequency.setTargetAtTime(CERRADO, t + ciclo * 0.35, ciclo * 0.22);
      }
    }
    osciladores[0].onended = () => {
      try { for (const nodo of [...osciladores, filtro, voz]) nodo.disconnect(); } catch (error) { window.RedDeFallos?.avisar(error, 'voz que habla: soltar'); }
    };
  }

  // Desde run-sequencer-step, en cada paso; solo actúa en el paso 0 del compás donde empieza una frase.
  function paso(numeroDePaso, cuando, pasoAbsoluto) {
    if (window.GOA_VOZ_QUE_HABLA !== true) return;
    const estado = window.state;
    if (!estado || !estado.autoComposerEnabled || estado.__songFinalTacet) return;
    if (String(estado.autoComposerGenre || '').toLowerCase() !== 'goa') return;
    const pasosPorCompas = Number(window.STEPS) || 16;
    if (((Math.round(Number(numeroDePaso)) % pasosPorCompas) + pasosPorCompas) % pasosPorCompas !== 0) return;
    if (estado.soloed && estado.soloed.size > 0 && !estado.soloed.has('vozquehabla')) return;
    if (!hablaEnLaFase()) return;
    const ctx = window.audioCtx;
    if (!ctx || !Number.isFinite(Number(cuando))) return;
    const compas = Math.floor(Math.max(0, Number(pasoAbsoluto) || Number(estado.playbackStepCounter) || 0) / pasosPorCompas);
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const frase = fraseEnElCompas(compas, cancion);
    if (!frase) return;
    contadores.compasesHablados += 1;
    if (frase.inicio !== compas) return;   // la frase se programó entera en su primer compás
    const destino = salida(ctx);
    if (!destino) return;
    const pedida = Number(window.GOA_VOZ_QUE_HABLA_GAIN);
    destino.gain.value = Number.isFinite(pedida) ? Math.max(0, Math.min(1, pedida)) : NIVEL_POR_DEFECTO;
    const bpm = Math.max(40, Number(estado.bpm) || 140);
    const segundosPorPaso = 60 / bpm / 4;
    try {
      decirFrase(ctx, Number(cuando), frase, raizDelCompas(compas), segundosPorPaso, destino);
      contadores.frases += 1;
    } catch (error) { window.RedDeFallos?.avisar(error, 'voz que habla: frase'); }
  }

  window.VozQueHablaGoa = {
    paso,
    estado: () => Object.assign({ activa: window.GOA_VOZ_QUE_HABLA === true, enLaFase: hablaEnLaFase() }, contadores),
  };
})();
