/**
 * VOZ EN WORKLET — la cadena por nota de `reproducirVozSynth` como UN solo nodo (2026-11-03).
 * ================================================================================================
 * Anfitrión del procesador `audio-worklet/voz-de-sinte-processor.js`. La voz nativa montaba ~20
 * nodos por nota (eval:hiloaudio ronda 3: las notas son 50-58 puntos de un núcleo; el grafo fijo,
 * 12). Aquí se decide por nota si la cadena cabe en el worklet (misma matemática) o si sigue
 * nativa: órgano, PWM, sync, formantes, FM4, cuerda, wavetable, anillo y filtros que no sean paso
 * bajo se quedan como estaban. NO es un recorte (maxima-calidad-en-pc-capaz): la misma música con
 * menos nodos. Apagar: `window.VOZ_EN_WORKLET = false`.
 *
 * SEGUNDA VUELTA (misma noche): con un nodo POR NOTA el hilo de audio no bajó (psytrance 46 ↔ 46 %, trance
 * 47-56 ↔ 52-56, rock 43-47 ↔ 43-45): lo caro es el nodo en sí, no el DSP. Ahora la vía principal es UN nodo
 * POR PISTA que vive toda la sesión (`voces-de-pista-processor`): las automatizaciones se GRABAN en el
 * anfitrión con la misma API de AudioParam y viajan como eventos; el procesador las evalúa muestra a muestra.
 * El LfoDeTempo entra por un AudioParam del nodo de pista y cada voz lo escala a su profundidad. Lo que no
 * cabe en la suma por pista (drive por nota —saturar la suma no es saturar cada voz—, ampli de guitarra)
 * va al nodo por nota. Apagar solo esta vía: `window.VOZ_EN_WORKLET_POR_PISTA = false`.
 *
 * APAGADO DE SERIE (11-03, 23:30). Medido con eval:hiloaudio ronda 4 en psytrance, trance y rock: NI el nodo por
 * nota NI el nodo por pista bajan el hilo de audio (psytrance 51 ↔ 52 ↔ 51 %; trance y rock dentro del ruido
 * entre repeticiones). Las voces de sinte no son el cuello: la ronda 3 medía TODAS las notas (muestras, batería,
 * capas), no solo estas. Y el usuario oyó peor el violín de sinte de celtic («agudos, sin cuerpo, desafinados»)
 * con el nodo por nota puesto, aunque la vara lo dé idéntico. Sin ganancia medida no hay motivo para arriesgar
 * el sonido: queda como pieza y vara (`window.VOZ_EN_WORKLET = true` lo enciende para medir o comparar).
 *
 * `preparar` devuelve una fachada con la MISMA forma que los nodos que sustituye (filtro.frequency,
 * filtro.Q.value, cascada, envolvente, frecuencia) para que la voz anfitriona programe las rampas
 * igual que sobre un BiquadFilter y un GainNode: las automatizaciones y el LfoDeTempo las sigue
 * haciendo el navegador sobre AudioParams. `armar` manda los osciladores (tirando del mismo azar en
 * el mismo orden que la cadena nativa: la huella de AzarDeAudio no se mueve).
 */
(function () {
  'use strict';
  const URL_DEL_PROCESADOR = 'audio-worklet/voz-de-sinte-processor.js';
  const NOMBRE_DEL_PROCESADOR = 'voz-de-sinte-processor';
  const FORMAS_BASICAS = /^(sine|square|sawtooth|triangle)$/;
  const NOMBRE_DEL_PROCESADOR_DE_PISTA = 'voces-de-pista-processor';
  const cargaPorContexto = new WeakMap();   // ctx → { lista: bool, promesa }
  const nodosDePista = new WeakMap();       // ctx → Map(trackId → { nodo, destino, division, soltarLfo, alTerminar: Map(id → cb) })
  const contadores = { worklet: 0, pista: 0, nativa: 0, motivos: {} };
  let siguienteIdDeVoz = 1;

  /** Graba lo que la voz programaría en un AudioParam (misma API) para evaluarlo dentro del worklet. */
  function grabadoraDeAutomatizacion(porDefecto) {
    const eventos = [];
    let valorSuelto = porDefecto;
    const ultimoValor = () => (eventos.length ? eventos[eventos.length - 1].v : valorSuelto);
    return {
      eventos,
      get value() { return ultimoValor(); },
      set value(v) { valorSuelto = Number(v); },
      setValueAtTime(v, t) { eventos.push({ tipo: 'set', v: Number(v), t: Number(t) }); return this; },
      linearRampToValueAtTime(v, t) { eventos.push({ tipo: 'lineal', v: Number(v), t: Number(t) }); return this; },
      exponentialRampToValueAtTime(v, t) { eventos.push({ tipo: 'exponencial', v: Number(v), t: Number(t) }); return this; },
      setTargetAtTime(v, t, tau) { eventos.push({ tipo: 'target', v: Number(v), t: Number(t), tau: Number(tau), v0: ultimoValor() }); return this; },
      cancelScheduledValues(t) { for (let i = eventos.length - 1; i >= 0; i -= 1) if (eventos[i].t >= t) eventos.splice(i, 1); return this; },
    };
  }

  /** El nodo de la pista en este contexto (se crea la primera vez; vive toda la sesión). */
  function nodoDePista(ctx, trackId) {
    let porPista = nodosDePista.get(ctx);
    if (!porPista) { porPista = new Map(); nodosDePista.set(ctx, porPista); }
    const clave = String(trackId || 'sin-pista');
    let entrada = porPista.get(clave);
    if (!entrada) {
      const nodo = new AudioWorkletNode(ctx, NOMBRE_DEL_PROCESADOR_DE_PISTA, { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
      entrada = { nodo, destino: null, division: null, soltarLfo: null, alTerminar: new Map() };
      nodo.port.onmessage = (evento) => {
        const mensaje = evento.data || {};
        if (mensaje.tipo !== 'fin') return;
        for (const id of (mensaje.ids || [])) { const cb = entrada.alTerminar.get(id); entrada.alTerminar.delete(id); if (cb) { try { cb(); } catch (e) { window.RedDeFallos?.avisar(e, 'VozEnWorklet.fin'); } } }
      };
      porPista.set(clave, entrada);
    }
    return entrada;
  }

  /** La salida melódica de la pista puede cambiar de nodo (canales que duermen y despiertan): se sigue al último destino pedido. */
  function asegurarDestino(entrada, destino) {
    if (!destino || entrada.destino === destino) return;
    if (entrada.destino) { try { entrada.nodo.disconnect(entrada.destino); } catch (e) { void e; /* ya suelto */ } }
    try { entrada.nodo.connect(destino); entrada.destino = destino; } catch (e) { window.RedDeFallos?.avisar(e, 'VozEnWorklet: conectar la pista a su salida'); }
  }

  const encendido = () => window.VOZ_EN_WORKLET === true;   // apagado de serie: ver cabecera

  function cargar(ctx) {
    if (!ctx || !ctx.audioWorklet || !encendido()) return Promise.resolve(false);
    let carga = cargaPorContexto.get(ctx);
    if (carga) return carga.promesa;
    carga = { lista: false, promesa: null };
    carga.promesa = ctx.audioWorklet.addModule(URL_DEL_PROCESADOR)
      .then(() => { carga.lista = true; return true; })
      .catch((e) => { window.RedDeFallos?.avisar(e, 'VozEnWorklet.cargar: la voz sigue nativa'); return false; });
    cargaPorContexto.set(ctx, carga);
    return carga.promesa;
  }

  function listo(ctx) {
    const carga = ctx ? cargaPorContexto.get(ctx) : null;
    return !!(carga && carga.lista);
  }

  /** Qué deja fuera del worklet esta nota (null = cabe). Cada motivo es una pieza que el procesador no reproduce idéntica. */
  function motivoDeExclusion({ cfg, isOrganVoice, movilSinPwm, vozBajoCarga }) {
    if (!encendido()) return 'apagado';
    if (!cfg) return 'sin-config';
    if (isOrganVoice) return 'organo';
    if (cfg.motor) return 'motor:' + String(cfg.motor);
    if (cfg.ring && Number.isFinite(Number(cfg.ring.ratio))) return 'anillo';
    if (cfg.pwm && window.PWM_ENABLED !== false && !movilSinPwm && cfg.wave1 === 'sawtooth') return 'pwm';
    if (cfg.sync && Number.isFinite(Number(cfg.sync.ratio)) && !vozBajoCarga && !window.__VOZ_ECONOMICA) return 'sync';
    if (cfg.filterType && cfg.filterType !== 'lowpass') return 'filtro:' + String(cfg.filterType);
    if (!FORMAS_BASICAS.test(String(cfg.wave1)) || !FORMAS_BASICAS.test(String(cfg.wave2))) return 'onda';
    if (cfg.fm && cfg.fm.wave && !FORMAS_BASICAS.test(String(cfg.fm.wave))) return 'fm-onda';
    return null;
  }

  /** Lo que no cabe en la SUMA de la pista (no lineal por voz): drive por nota y ampli de guitarra. */
  function motivoDeExclusionDePista({ cfg, effectivePreset }) {
    if (window.VOZ_EN_WORKLET_POR_PISTA === false) return 'pista-apagada';
    const preset = String(effectivePreset || '');
    if (/guitar/.test(preset) && !/(spanish|classical|nylon|acoustic)/.test(preset)) return 'ampli-de-guitarra';
    if (Number(cfg.drive) > 0) return 'drive-por-nota';
    return null;
  }

  function anotar(motivo) {
    if (motivo) { contadores.nativa += 1; contadores.motivos[motivo] = (contadores.motivos[motivo] || 0) + 1; } else contadores.worklet += 1;
  }

  /**
   * Crea el nodo y la fachada; null si la nota no cabe o el módulo no está cargado en este contexto.
   * La fachada imita BiquadFilter (filtro, cascada) y la ganancia de envolvente: la voz anfitriona no
   * distingue uno de otro al programar rampas.
   */
  function preparar(entrada) {
    const { audioCtx } = entrada;
    const motivo = motivoDeExclusion(entrada) || (listo(audioCtx) ? null : 'modulo-sin-cargar');
    anotar(motivo);
    if (motivo) return null;
    if (!motivoDeExclusionDePista(entrada)) {
      try { return prepararEnPista(entrada); } catch (e) { window.RedDeFallos?.avisar(e, 'VozEnWorklet.prepararEnPista: cae al nodo por nota'); }
    }
    let nodo;
    try {
      nodo = new AudioWorkletNode(audioCtx, NOMBRE_DEL_PROCESADOR, { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'VozEnWorklet.preparar: la voz sigue nativa');
      return null;
    }
    const corte = nodo.parameters.get('corte');
    const resonancia = nodo.parameters.get('resonancia');
    const desconectar = () => { try { nodo.disconnect(); } catch (e) { void e; /* ya suelto */ } };
    const filtro = {
      frequency: corte,
      Q: { get value() { return resonancia.value; }, set value(v) { resonancia.value = v; } },
      set type(_tipo) { /* solo paso bajo: la exclusión lo garantiza */ },
      get type() { return 'lowpass'; },
      connect() { throw new Error('la fachada no se conecta: usa vozWorklet.nodo'); },
      disconnect: desconectar,
    };
    let cascadaPedida = false;
    const cascada = {
      frequency: corte,   // la cascada nativa recibía los MISMOS barridos que el filtro
      Q: { get value() { return 0.55; }, set value(v) { cascadaPedida = true; nodo.port.postMessage({ tipo: 'cascada', activa: true, resonancia: v }); } },
      set type(_tipo) { /* paso bajo */ }, get type() { return 'lowpass'; },
      connect() { throw new Error('la fachada no se conecta: usa vozWorklet.nodo'); },
      disconnect: desconectar,
    };
    let alTerminar = null;
    nodo.port.onmessage = (evento) => { if (evento.data && evento.data.tipo === 'fin' && alTerminar) alTerminar(); };
    return {
      nodo, filtro, cascada,
      envolvente: nodo.parameters.get('envolvente'),
      frecuencia: nodo.parameters.get('frecuencia'),
      alTerminar(cb) { alTerminar = cb; },
      armar(voz) { nodo.port.postMessage(mensajeDeArmado(voz, cascadaPedida)); },
    };
  }

  /** Fachada de la vía por pista: graba las automatizaciones y manda la nota al nodo compartido de la pista. */
  function prepararEnPista(entrada) {
    const { audioCtx, requestedTrackId } = entrada;
    const pista = nodoDePista(audioCtx, requestedTrackId);
    contadores.pista += 1;
    const corte = grabadoraDeAutomatizacion(2000);
    const envolvente = grabadoraDeAutomatizacion(0);
    const frecuencia = grabadoraDeAutomatizacion(440);
    const resonancia = { value: 0.8 };
    let cascadaPedida = false;
    let profundidadLfoTempoHz = 0;
    const id = siguienteIdDeVoz++;
    const filtro = {
      frequency: corte, Q: resonancia, context: audioCtx,
      set type(_tipo) { /* paso bajo */ }, get type() { return 'lowpass'; },
      connect() { throw new Error('la fachada no se conecta: usa vozWorklet.nodo'); }, disconnect() { /* la pista sigue viva */ },
    };
    const cascada = {
      frequency: corte, Q: { get value() { return 0.55; }, set value(_v) { cascadaPedida = true; } },
      set type(_tipo) { /* paso bajo */ }, get type() { return 'lowpass'; },
      connect() { throw new Error('la fachada no se conecta: usa vozWorklet.nodo'); }, disconnect() { /* la pista sigue viva */ },
    };
    return {
      nodo: { connect(destino) { asegurarDestino(pista, destino); }, disconnect() { /* la pista sigue viva */ } },
      filtro, cascada, envolvente, frecuencia,
      alTerminar(cb) { pista.alTerminar.set(id, cb); },
      /** Sustituye a LfoDeTempo.conectar(filter.frequency, …): el seno compartido entra UNA vez por pista y división; la voz guarda su profundidad. */
      conectarLfoDeTempo(mov, synthCutoff) {
        if (window.LFO_DE_TEMPO === false || !mov) return null;
        const escala = Number.isFinite(Number(window.LFO_TEMPO_PROFUNDIDAD)) ? Math.max(0, Number(window.LFO_TEMPO_PROFUNDIDAD)) : 1;
        profundidadLfoTempoHz = Number(synthCutoff) * Number(mov.profundidad) * escala;
        if (!(profundidadLfoTempoHz > 0)) return null;
        if (pista.division !== mov.division) {
          if (pista.soltarLfo) { try { pista.soltarLfo(); } catch (e) { void e; } }
          pista.soltarLfo = window.LfoDeTempo.conectar(pista.nodo.parameters.get('lfoDeTempo'), mov.division, 1, pista.nodo);
          pista.division = pista.soltarLfo ? mov.division : null;
        }
        return () => { /* la conexión es de la pista, no de la voz */ };
      },
      armar(voz) {
        const mensaje = mensajeDeArmado(voz, cascadaPedida);
        mensaje.tipo = 'nota';
        mensaje.id = id;
        mensaje.automatizaciones = { envolvente: envolvente.eventos, corte: corte.eventos, frecuencia: frecuencia.eventos };
        mensaje.resonancia = Number(resonancia.value) || 0;
        mensaje.profundidadLfoTempoHz = profundidadLfoTempoHz;
        pista.nodo.port.postMessage(mensaje);
      },
    };
  }

  /** El mensaje con la nota: osciladores, sub, LFOs, FM y ruido, con el azar tirado en el orden de la cadena nativa. */
  function mensajeDeArmado(voz, cascada) {
    const { cfg, frequency, time, synthDuration, maqamCents, detuneDeLaVozExtra, oscSpread, spread, aperturaPreset, trackPan,
      driftCents, randomJitterCents, dadoSynthRiff, vozBajoCarga, abanicoActivo, synthCutoff, lfoRate, lfoDepth, vozEconomica } = voz;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const osc1 = { forma: cfg.wave1, detune: -(oscSpread * 0.5) + maqamCents + randomJitterCents() + detuneDeLaVozExtra,
      pan: clamp((aperturaPreset != null ? -aperturaPreset * 0.5 : -spread / 28) + trackPan, -1, 1) };
    const osc2 = { forma: cfg.wave2, detune: cfg.detune + oscSpread * 0.5 + maqamCents + randomJitterCents() + detuneDeLaVozExtra,
      pan: clamp((aperturaPreset != null ? aperturaPreset * 0.5 : spread / 28) + trackPan, -1, 1) };
    let respiracion = null;
    if (driftCents > 0 && !vozBajoCarga) {
      respiracion = { hz: 0.08 + (dadoSynthRiff ? dadoSynthRiff(20) : AzarDeAudio.tirar()) * 0.27, cents: driftCents * 0.6 };
    }
    let fm = null;
    if (cfg.fm) {
      const fmRatio = Number(cfg.fm.ratio) || 2;
      const fmIndex = Number(cfg.fm.index) || 2;
      fm = { forma: cfg.fm.wave || 'sine', hz: frequency * fmRatio, picoHz: fmIndex * frequency * fmRatio, tau: Math.max(0.04, Number(cfg.fm.decay) || 0.3) };
    }
    const sub = (cfg.subGain ?? 0) > 0 ? { frecuencia: Math.max(30, frequency / 2), ganancia: cfg.subGain } : null;
    const laterales = [];
    if (Number(cfg.voices) >= 3 && !vozEconomica) {
      laterales.push({ forma: cfg.wave1, frecuencia: frequency, detune: -(Number(cfg.detune) || 12) * 0.85 + maqamCents + randomJitterCents(),
        pan: clamp(trackPan, -1, 1), ganancia: 0.7 });
      if (abanicoActivo) {
        const spreadBase = Number(cfg.detune) || 12;
        const fraccionesDetune = [0.18, -0.18, 0.57, -0.57];
        const extra = Math.min(4, Math.max(0, Math.floor(Number(cfg.voices)) - 3));
        for (let vi = 0; vi < extra; vi += 1) {
          laterales.push({ forma: cfg.wave1, frecuencia: frequency, detune: spreadBase * fraccionesDetune[vi] + maqamCents + randomJitterCents(),
            pan: clamp((fraccionesDetune[vi] / 0.65) * (aperturaPreset != null ? 0.8 * aperturaPreset : 0.8) + trackPan, -1, 1), ganancia: 0.5 });
        }
      }
    }
    const ruido = (cfg.noise ?? 0) > 0 ? { ganancia: Number(cfg.noise) } : null;
    const lfoDelFiltro = vozEconomica ? null : { hz: Number(lfoRate) || 0, profundidadHz: (Number(lfoDepth) || 0) * Math.min(1400, synthCutoff * 0.4) };
    return {
      tipo: 'armar', inicio: time, fin: time + Math.max(0.06, synthDuration),
      osciladores: { osc1, osc2, laterales, sub }, respiracion, lfoDelFiltro, fm, ruido,
      cascada: !!cascada, resonanciaDeCascada: 0.55,
    };
  }

  function estado() { return Object.assign({ activo: encendido() }, contadores, { motivos: Object.assign({}, contadores.motivos) }); }

  window.VozEnWorklet = Object.freeze({ cargar, listo, preparar, motivoDeExclusion, motivoDeExclusionDePista, estado, URL_DEL_PROCESADOR });
})();
