#!/usr/bin/env node
/**
 * ¿LA VOZ EN WORKLET SUENA COMO LA CADENA NATIVA? — equivalencia medida, caso a caso (2026-11-03)
 * ================================================================================================
 * Pregunta: `audio-worklet/voz-de-sinte-processor.js` dice hacer la misma matemática que los ~20 nodos
 * nativos de `reproducirVozSynth`. ¿Es verdad? Aquí se monta CADA caso dos veces en un OfflineAudioContext
 * dentro del Chrome real (osciladores, paneos, envolvente, filtro, cascada, sub, abanico, LFOs, FM, ruido,
 * slide) y se comparan los dos renders: nivel RMS por ventanas de 21 ms (dB) y energía por bandas de
 * octava (dB). Si una pieza se desvía, se ve en qué caso y en qué banda.
 *
 * Qué NO compara: el azar (el jitter de cents y el ruido blanco se fijan aquí a mano), ni los nodos que la
 * voz anfitriona monta igual en ambos caminos (drive, ampli, salida melódica). Y arranca las notas en borde de
 * cuadro a propósito: a mitad de cuadro la cadena NATIVA de Chromium desalinea los parámetros a-rate del primer
 * cuadro parcial (FM y LFO de detune), un defecto suyo que el worklet no reproduce (ver renderizarCaso).
 *
 * Uso: node scripts/eval/voz-en-worklet-equivalencia.js [--caso=supersaw] [--tolerancia-db=1]
 * Sale con 1 si algún caso pasa de la tolerancia (media de |Δ| por ventana o cualquier banda).
 * Vara, no juez: el veredicto final es el oído del usuario en Ravero.
 */
'use strict';

const { abrirMotorEnVivo } = require('../lib/sonda-en-vivo');

const argumentos = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => {
  const [clave, valor] = a.slice(2).split('=');
  return [clave, valor === undefined ? true : valor];
}));
const TOLERANCIA_DB = Number(argumentos['tolerancia-db']) || 1;
const SOLO_CASO = argumentos.caso ? String(argumentos.caso) : null;

const FRECUENCIA_DE_MUESTREO = 48000;
const DURACION_S = 1.2;

/** Cada caso: la nota (como el mensaje 'armar') + automatizaciones (envolvente, corte, frecuencia, resonancia). */
const CASOS = [
  {
    nombre: 'sierra+cuadrada, La3, paso bajo 2 kHz',
    nota: { osciladores: { osc1: { forma: 'sawtooth', detune: -3.5, pan: -0.2 }, osc2: { forma: 'square', detune: 15.5, pan: 0.2 }, laterales: [], sub: null } },
    frecuencia: 220, corte: 2000, resonancia: 0.8, envolvente: { pico: 0.3, ataque: 0.01, caida: 0.2, sostenido: 0.15, fin: 0.9, suelta: 0.1 },
  },
  {
    nombre: 'seno+triángulo con sub, Mi5',
    nota: { osciladores: { osc1: { forma: 'sine', detune: 0, pan: 0 }, osc2: { forma: 'triangle', detune: 7, pan: 0 }, laterales: [], sub: { frecuencia: 329.63, ganancia: 0.5 } } },
    frecuencia: 659.26, corte: 6000, resonancia: 0.8, envolvente: { pico: 0.25, ataque: 0.02, caida: 0.3, sostenido: 0.12, fin: 0.9, suelta: 0.15 },
  },
  {
    nombre: 'supersaw 7 voces + respiración + LFO del filtro',
    nota: {
      osciladores: {
        osc1: { forma: 'sawtooth', detune: -3.5, pan: -0.25 }, osc2: { forma: 'sawtooth', detune: 15.5, pan: 0.25 },
        laterales: [
          { forma: 'sawtooth', frecuencia: 440, detune: -10.2, pan: 0, ganancia: 0.7 },
          { forma: 'sawtooth', frecuencia: 440, detune: 2.16, pan: 0.22, ganancia: 0.5 },
          { forma: 'sawtooth', frecuencia: 440, detune: -2.16, pan: -0.22, ganancia: 0.5 },
          { forma: 'sawtooth', frecuencia: 440, detune: 6.84, pan: 0.7, ganancia: 0.5 },
          { forma: 'sawtooth', frecuencia: 440, detune: -6.84, pan: -0.7, ganancia: 0.5 },
        ],
        sub: null,
      },
      respiracion: { hz: 0.2, cents: 2.4 }, lfoDelFiltro: { hz: 3, profundidadHz: 300 },
    },
    frecuencia: 440, corte: 3500, resonancia: 1.2, envolvente: { pico: 0.2, ataque: 0.05, caida: 0.3, sostenido: 0.12, fin: 1.0, suelta: 0.15 },
  },
  {
    nombre: 'aislado: 7 sierras sin LFOs',
    nota: { osciladores: { osc1: { forma: 'sawtooth', detune: -3.5, pan: -0.25 }, osc2: { forma: 'sawtooth', detune: 15.5, pan: 0.25 },
      laterales: [{ forma: 'sawtooth', frecuencia: 440, detune: -10.2, pan: 0, ganancia: 0.7 }, { forma: 'sawtooth', frecuencia: 440, detune: 2.16, pan: 0.22, ganancia: 0.5 }, { forma: 'sawtooth', frecuencia: 440, detune: -2.16, pan: -0.22, ganancia: 0.5 }, { forma: 'sawtooth', frecuencia: 440, detune: 6.84, pan: 0.7, ganancia: 0.5 }, { forma: 'sawtooth', frecuencia: 440, detune: -6.84, pan: -0.7, ganancia: 0.5 }], sub: null } },
    frecuencia: 440, corte: 3500, resonancia: 1.2, envolvente: { pico: 0.2, ataque: 0.05, caida: 0.3, sostenido: 0.12, fin: 1.0, suelta: 0.15 },
  },
  {
    nombre: 'aislado: 2 sierras + respiración',
    nota: { osciladores: { osc1: { forma: 'sawtooth', detune: -3.5, pan: -0.25 }, osc2: { forma: 'sawtooth', detune: 15.5, pan: 0.25 }, laterales: [], sub: null }, respiracion: { hz: 0.2, cents: 2.4 } },
    frecuencia: 440, corte: 3500, resonancia: 1.2, envolvente: { pico: 0.2, ataque: 0.05, caida: 0.3, sostenido: 0.12, fin: 1.0, suelta: 0.15 },
  },
  {
    nombre: 'aislado: 2 sierras + LFO del filtro',
    nota: { osciladores: { osc1: { forma: 'sawtooth', detune: -3.5, pan: -0.25 }, osc2: { forma: 'sawtooth', detune: 15.5, pan: 0.25 }, laterales: [], sub: null }, lfoDelFiltro: { hz: 3, profundidadHz: 300 } },
    frecuencia: 440, corte: 3500, resonancia: 1.2, envolvente: { pico: 0.2, ataque: 0.05, caida: 0.3, sostenido: 0.12, fin: 1.0, suelta: 0.15 },
  },
  {
    nombre: 'aislado: FM sin detune, un portador',
    nota: { osciladores: { osc1: { forma: 'sine', detune: 0, pan: 0 }, osc2: { forma: 'sine', detune: 0, pan: 0 }, laterales: [], sub: null }, fm: { forma: 'sine', hz: 523.26, picoHz: 2 * 261.63 * 2, tau: 0.3 } },
    frecuencia: 261.63, corte: 8000, resonancia: 0.8, envolvente: { pico: 0.3, ataque: 0.01, caida: 0.4, sostenido: 0.1, fin: 0.9, suelta: 0.1 },
  },
  {
    nombre: 'aislado: FM índice 0,5 constante (tau enorme)',
    nota: { osciladores: { osc1: { forma: 'sine', detune: 0, pan: 0 }, osc2: { forma: 'sine', detune: 0, pan: 0 }, laterales: [], sub: null }, fm: { forma: 'sine', hz: 523.26, picoHz: 0.5 * 523.26, tau: 1000 } },
    frecuencia: 261.63, corte: 8000, resonancia: 0.8, envolvente: { pico: 0.3, ataque: 0.01, caida: 0.4, sostenido: 0.1, fin: 0.9, suelta: 0.1 },
  },
  {
    nombre: 'acid: barrido del filtro con cascada (Q 8)',
    nota: { osciladores: { osc1: { forma: 'sawtooth', detune: 0, pan: 0 }, osc2: { forma: 'square', detune: 0, pan: 0 }, laterales: [], sub: null }, cascada: true, resonanciaDeCascada: 0.55 },
    frecuencia: 110, corte: 900, resonancia: 8, barrido: { inicio: 900, pico: 4000, abre: 0.012, caida: 0.18 },
    envolvente: { pico: 0.3, ataque: 0.005, caida: 0.1, sostenido: 0.1, fin: 0.6, suelta: 0.08 },
  },
  {
    nombre: 'FM clásica (ratio 2, índice 2)',
    nota: { osciladores: { osc1: { forma: 'sine', detune: 0, pan: -0.1 }, osc2: { forma: 'sine', detune: 5, pan: 0.1 }, laterales: [], sub: null }, fm: { forma: 'sine', hz: 523.26, picoHz: 2 * 261.63 * 2, tau: 0.3 } },
    frecuencia: 261.63, corte: 8000, resonancia: 0.8, envolvente: { pico: 0.3, ataque: 0.01, caida: 0.4, sostenido: 0.1, fin: 0.9, suelta: 0.1 },
  },
  {
    nombre: 'slide de acid (exponencial 80 ms)',
    nota: { osciladores: { osc1: { forma: 'sawtooth', detune: 0, pan: 0 }, osc2: { forma: 'sawtooth', detune: 12, pan: 0 }, laterales: [], sub: null } },
    frecuencia: 164.81, slideDesde: 110, corte: 1500, resonancia: 3, envolvente: { pico: 0.3, ataque: 0.005, caida: 0.15, sostenido: 0.15, fin: 0.7, suelta: 0.1 },
  },
];

/** Corre DENTRO de la página: monta nativa y worklet con la misma nota y devuelve los dos renders. */
async function renderizarCaso(caso, FS, duracionS, urlDelProcesador) {
  // Arranque en BORDE de cuadro (4736 muestras = 37 × 128). Medido 11-03: si la nota arranca a mitad de cuadro,
  // Chromium alimenta el primer cuadro parcial de un oscilador con parámetros a-rate (frecuencia con FM, detune
  // con LFO) desalineados —usa los valores desde el inicio del cuadro, no desde la muestra de arranque—: la fase
  // relativa modulador/portador cambia con el instante de arranque (< 3 ms, pero el timbre FM varía nota a nota).
  // El worklet hace la versión exacta; para comparar la MATEMÁTICA se arranca donde Chromium no tiene el defecto.
  const inicio = 4736 / FS;
  const fin = inicio + caso.envolvente.fin;
  const notaArmada = Object.assign({ tipo: 'armar', inicio, fin, ruido: null, respiracion: null, lfoDelFiltro: null, fm: null, cascada: false }, caso.nota);

  const programarEnvolvente = (param) => {
    const e = caso.envolvente;
    param.setValueAtTime(0.0001, inicio);
    param.exponentialRampToValueAtTime(e.pico, inicio + e.ataque);
    param.exponentialRampToValueAtTime(e.sostenido, inicio + e.ataque + e.caida);
    param.setValueAtTime(e.sostenido, fin - e.suelta);
    param.exponentialRampToValueAtTime(Math.max(e.sostenido * 0.01, 0.00001), fin - 0.003);
    param.linearRampToValueAtTime(0, fin);
  };
  const programarCorte = (param) => {
    param.setValueAtTime(caso.corte, inicio);
    if (caso.barrido) {
      const b = caso.barrido;
      param.cancelScheduledValues(inicio);
      param.setValueAtTime(b.inicio, inicio);
      param.linearRampToValueAtTime(b.pico, inicio + b.abre);
      param.exponentialRampToValueAtTime(Math.max(160, caso.corte), inicio + Math.max(b.caida, b.abre + 0.02));
    }
  };
  const programarFrecuencia = (params) => {
    for (const p of params) p.setValueAtTime(caso.frecuencia, inicio);
    if (caso.slideDesde) for (const p of params) { p.setValueAtTime(caso.slideDesde, inicio); p.exponentialRampToValueAtTime(caso.frecuencia, inicio + 0.08); }
  };

  async function renderNativa() {
    const ctx = new OfflineAudioContext(2, Math.round(FS * duracionS), FS);
    const o = notaArmada.osciladores;
    const gain = ctx.createGain();
    programarEnvolvente(gain.gain);
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = caso.resonancia; programarCorte(filter.frequency);
    let cascada = null;
    if (notaArmada.cascada) { cascada = ctx.createBiquadFilter(); cascada.type = 'lowpass'; cascada.Q.value = 0.55; programarCorte(cascada.frequency); }
    const fuentes = [];
    const detuneMods = [];
    const hacerOsc = (d, sigue) => {
      const osc = ctx.createOscillator(); osc.type = d.forma; osc.detune.value = d.detune;
      if (sigue) programarFrecuencia([osc.frequency]); else osc.frequency.setValueAtTime(d.frecuencia, inicio);
      const pan = ctx.createStereoPanner(); pan.pan.value = d.pan;
      osc.connect(pan);
      if (d.ganancia != null) { const g = ctx.createGain(); g.gain.value = d.ganancia; pan.connect(g); g.connect(gain); } else pan.connect(gain);
      fuentes.push(osc); detuneMods.push(osc.detune);
      return osc;
    };
    const osc1 = hacerOsc(o.osc1, true), osc2 = hacerOsc(o.osc2, true);
    for (const l of (o.laterales || [])) hacerOsc(l, false);
    if (o.sub) { const s = ctx.createOscillator(); s.type = 'sine'; s.frequency.setValueAtTime(o.sub.frecuencia, inicio); const g = ctx.createGain(); g.gain.setValueAtTime(o.sub.ganancia, inicio); s.connect(g); g.connect(gain); fuentes.push(s); }
    if (notaArmada.respiracion) { const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.setValueAtTime(notaArmada.respiracion.hz, inicio); const g = ctx.createGain(); g.gain.setValueAtTime(notaArmada.respiracion.cents, inicio); lfo.connect(g); for (const d of detuneMods) g.connect(d); fuentes.push(lfo); }
    if (notaArmada.lfoDelFiltro) { const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.setValueAtTime(notaArmada.lfoDelFiltro.hz, inicio); const g = ctx.createGain(); g.gain.setValueAtTime(notaArmada.lfoDelFiltro.profundidadHz, inicio); lfo.connect(g); g.connect(filter.frequency); if (cascada) g.connect(cascada.frequency); fuentes.push(lfo); }
    if (notaArmada.fm) { const m = ctx.createOscillator(); m.type = notaArmada.fm.forma; m.frequency.setValueAtTime(notaArmada.fm.hz, inicio); const g = ctx.createGain(); g.gain.setValueAtTime(notaArmada.fm.picoHz, inicio); g.gain.setTargetAtTime(notaArmada.fm.picoHz * 0.12, inicio, notaArmada.fm.tau); m.connect(g); g.connect(osc1.frequency); g.connect(osc2.frequency); fuentes.push(m); }
    gain.connect(filter);
    (cascada ? (filter.connect(cascada), cascada) : filter).connect(ctx.destination);
    for (const f of fuentes) { f.start(inicio); f.stop(fin); }
    const buf = await ctx.startRendering();
    return [Array.from(buf.getChannelData(0)), Array.from(buf.getChannelData(1))];
  }

  async function renderWorklet() {
    const ctx = new OfflineAudioContext(2, Math.round(FS * duracionS), FS);
    await ctx.audioWorklet.addModule(urlDelProcesador);
    const nodo = new AudioWorkletNode(ctx, 'voz-de-sinte-processor', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
    programarEnvolvente(nodo.parameters.get('envolvente'));
    programarCorte(nodo.parameters.get('corte'));
    nodo.parameters.get('resonancia').value = caso.resonancia;
    programarFrecuencia([nodo.parameters.get('frecuencia')]);
    // Offline, el render arranca de golpe: se espera a que el procesador confirme la nota antes de renderizar.
    const armada = new Promise((resolver) => { nodo.port.onmessage = (ev) => { if (ev.data && ev.data.tipo === 'armada') resolver(); }; });
    nodo.port.postMessage(notaArmada);
    nodo.connect(ctx.destination);
    await armada;
    const buf = await ctx.startRendering();
    return [Array.from(buf.getChannelData(0)), Array.from(buf.getChannelData(1))];
  }

  async function renderPista() {
    // La vía por pista: las automatizaciones se graban con la API de AudioParam y viajan como eventos.
    const grabadora = (porDefecto) => { const eventos = []; let suelto = porDefecto; const ultimo = () => (eventos.length ? eventos[eventos.length - 1].v : suelto); return { eventos,
      get value() { return ultimo(); }, set value(v) { suelto = v; },
      setValueAtTime(v, t) { eventos.push({ tipo: 'set', v, t }); }, linearRampToValueAtTime(v, t) { eventos.push({ tipo: 'lineal', v, t }); },
      exponentialRampToValueAtTime(v, t) { eventos.push({ tipo: 'exponencial', v, t }); }, setTargetAtTime(v, t, tau) { eventos.push({ tipo: 'target', v, t, tau, v0: ultimo() }); },
      cancelScheduledValues(t) { for (let i = eventos.length - 1; i >= 0; i -= 1) if (eventos[i].t >= t) eventos.splice(i, 1); } }; };
    const ctx = new OfflineAudioContext(2, Math.round(FS * duracionS), FS);
    await ctx.audioWorklet.addModule(urlDelProcesador);
    const nodo = new AudioWorkletNode(ctx, 'voces-de-pista-processor', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
    const envolvente = grabadora(0), corte = grabadora(2000), frecuencia = grabadora(440);
    programarEnvolvente(envolvente); programarCorte(corte); programarFrecuencia([frecuencia]);
    const mensaje = Object.assign({}, notaArmada, { tipo: 'nota', id: 1, automatizaciones: { envolvente: envolvente.eventos, corte: corte.eventos, frecuencia: frecuencia.eventos }, resonancia: caso.resonancia, profundidadLfoTempoHz: 0 });
    nodo.port.postMessage(mensaje);
    nodo.connect(ctx.destination);
    await new Promise((r) => setTimeout(r, 30));   // que el mensaje llegue antes de renderizar (offline arranca de golpe)
    const buf = await ctx.startRendering();
    return [Array.from(buf.getChannelData(0)), Array.from(buf.getChannelData(1))];
  }

  return { nativa: await renderNativa(), worklet: await renderWorklet(), pista: await renderPista() };
}

// ---------- análisis (en Node) ----------
function db(x) { return 20 * Math.log10(Math.max(x, 1e-9)); }
function rmsPorVentanas(canal, ventana) {
  const salida = [];
  for (let i = 0; i + ventana <= canal.length; i += ventana) {
    let suma = 0;
    for (let j = i; j < i + ventana; j += 1) suma += canal[j] * canal[j];
    salida.push(Math.sqrt(suma / ventana));
  }
  return salida;
}
function energiaPorBandas(canal, fs) {
  // DFT directa sobre 8 bandas de octava con 48 bins log-espaciados por banda: barato y suficiente para comparar dos renders.
  const bordes = [40, 80, 160, 320, 640, 1280, 2560, 5120, 10240];
  const n = Math.min(canal.length, 16384);
  const desde = Math.floor((canal.length - n) / 2);
  const bandas = [];
  for (let b = 0; b < bordes.length - 1; b += 1) {
    let energia = 0;
    for (let k = 0; k < 24; k += 1) {
      const f = bordes[b] * Math.pow(bordes[b + 1] / bordes[b], (k + 0.5) / 24);
      let re = 0, im = 0;
      const w = 2 * Math.PI * f / fs;
      for (let i = 0; i < n; i += 1) { const v = canal[desde + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); re += v * Math.cos(w * i); im -= v * Math.sin(w * i); }   // Hann: sin ella la fuga de los parciales grandes ensucia las bandas vacías
      energia += (re * re + im * im) / (n * n);
    }
    bandas.push(Math.sqrt(energia / 24));
  }
  return bandas;
}

(async () => {
  const motor = await abrirMotorEnVivo({ esperaDeCarga: 1500 });
  let fallos = 0;
  try {
    const casos = CASOS.filter((c) => !SOLO_CASO || c.nombre.includes(SOLO_CASO));
    console.log(`Equivalencia voz nativa ↔ worklet (nodo por nota y nodo por pista) · ${casos.length} casos · tolerancia ${TOLERANCIA_DB} dB\n`);
    for (const caso of casos) {
      const renders = await motor.pagina.evaluate(renderizarCaso, caso, FRECUENCIA_DE_MUESTREO, DURACION_S, 'audio-worklet/voz-de-sinte-processor.js');
      const nativa = renders.nativa;
      for (const [via, worklet] of [['nodo por nota', renders.worklet], ['nodo por pista', renders.pista]]) {
      const ventana = 1024;
      const difsVentana = [];
      let peorVentana = { dif: 0, t: 0 };
      for (const canal of [0, 1]) {
        const a = rmsPorVentanas(nativa[canal], ventana), b = rmsPorVentanas(worklet[canal], ventana);
        for (let i = 0; i < a.length; i += 1) if (a[i] > 0.002 || b[i] > 0.002) {
          const dif = Math.abs(db(a[i]) - db(b[i]));
          difsVentana.push(dif);
          if (dif > peorVentana.dif) peorVentana = { dif, t: (i * ventana) / FRECUENCIA_DE_MUESTREO };
        }
      }
      const media = difsVentana.reduce((x, y) => x + y, 0) / Math.max(1, difsVentana.length);
      const maxima = Math.max(0, ...difsVentana);
      const continua = (c) => c.reduce((x, y) => x + y, 0) / c.length;
      const bandasA = energiaPorBandas(nativa[0], FRECUENCIA_DE_MUESTREO), bandasB = energiaPorBandas(worklet[0], FRECUENCIA_DE_MUESTREO);
      const bandaMayor = Math.max(...bandasA);
      const difBandas = bandasA.map((e, i) => (e > bandaMayor * 0.01 || bandasB[i] > bandaMayor * 0.01) ? db(bandasB[i]) - db(e) : 0);   // bandas a −40 dB de la mayor: ruido de análisis, no sonido
      const peorBanda = Math.max(...difBandas.map(Math.abs));
      const picoA = Math.max(...nativa[0].map(Math.abs)), picoB = Math.max(...worklet[0].map(Math.abs));
      const pasa = media <= TOLERANCIA_DB && peorBanda <= TOLERANCIA_DB * 1.5;
      if (!pasa) fallos += 1;
      console.log(`${pasa ? '✓' : '✗'} ${caso.nombre} · ${via}`);
      console.log(`    nivel por ventana |Δ| media ${media.toFixed(2)} dB · máx ${maxima.toFixed(2)} dB en t=${peorVentana.t.toFixed(3)} s · pico nativa ${db(picoA).toFixed(1)} / worklet ${db(picoB).toFixed(1)} dBFS · continua ${continua(nativa[0]).toExponential(1)} / ${continua(worklet[0]).toExponential(1)}`);
      if (argumentos.detalle) {
        const a = rmsPorVentanas(nativa[0], ventana), b = rmsPorVentanas(worklet[0], ventana);
        console.log('    ventanas (t: nativa/worklet dBFS): ' + a.map((x, i) => `${((i * ventana) / FRECUENCIA_DE_MUESTREO).toFixed(2)}: ${db(x).toFixed(1)}/${db(b[i]).toFixed(1)}`).slice(3, 14).join('  '));
      }
      console.log(`    bandas (worklet − nativa, dB): ${difBandas.map((d) => (d >= 0 ? '+' : '') + d.toFixed(1)).join('  ')}   [40·80·160·320·640·1,3k·2,6k·5k·10k]`);
      }
    }
  } finally {
    await motor.cerrar();
  }
  console.log(fallos ? `\n✗ ${fallos} caso(s) fuera de tolerancia` : '\n✓ todos los casos dentro de tolerancia');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
