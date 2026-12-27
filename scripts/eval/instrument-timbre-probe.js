#!/usr/bin/env node
/**
 * SONDA DE TIMBRE POR INSTRUMENTO (headless, audio REAL del motor)
 * ============================================================================
 * `audit:timbre` mide los ARCHIVOS del banco. Esto mide lo que SALE por el altavoz:
 * el mismo banco pasado por la cadena del género (filtro por nota, domas por registro,
 * amp, correcciones de timbre, máster). Son dos preguntas distintas y hasta ahora solo
 * se sabía responder la primera:
 *
 *   archivo OK + salida MAL  → la culpa es de la CADENA (FX del género, doma, amp)
 *   archivo MAL + salida MAL → la culpa es del MATERIAL (sustituir o compensar la muestra)
 *   archivo MAL + salida OK  → la cadena ya lo está corrigiendo; no tocar nada
 *
 * Esa atribución es lo que permite arreglar sin depender del oído: dice DÓNDE está el
 * problema, no solo que existe.
 *
 * Método: toca una CROMÁTICA por el motor real (una nota por vez, separadas por silencio)
 * y mide cada nota por separado en el máster. La cromática es la frase que caza el
 * escalón de timbre — el oído humano detecta ese salto al instante y las métricas también,
 * pero solo si las notas se miden aisladas y no mezcladas con el resto de la banda.
 *
 * Uso:
 *   node scripts/eval/instrument-timbre-probe.js --instrumento=violin --genero=classical
 *   node scripts/eval/instrument-timbre-probe.js --pares=violin:classical,sax:jazz
 *   node scripts/eval/instrument-timbre-probe.js --pares=... --out=reportes/probe.json
 *
 * Salida: JSON por nota con nivel (RMS/pico), centroide y filo (energía sobre el 2º
 * armónico hasta 5 kHz — mismo criterio que audit:timbre, para que sean comparables).
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

const argVal = (name, def) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split('=').slice(1).join('=') : def;
};

// Pares instrumento:género. Por defecto, los que la revisión de bancos dejó marcados.
const PARES = String(argVal('pares', `${argVal('instrumento', 'violin')}:${argVal('genero', 'classical')}`))
  .split(',').map((s) => s.trim()).filter(Boolean)
  .map((par) => {
    const [instrumento, genero] = par.split(':');
    return { instrumento, genero: genero || 'mixed' };
  });
const OUT = path.resolve(repo, argVal('out', 'reportes/instrument-timbre-probe.json'));
const VELOCIDAD = Number(argVal('velocity', 0.95)) || 0.95;
// 3 tomas por nota: con una sola, el ruido de medición (±3,6 puntos de filo) se confundía con
// hallazgos. Subirlo da más estabilidad a cambio de tiempo lineal.
const REPETICIONES = Math.max(1, Math.min(9, Number(argVal('repeticiones', 3)) || 3));
// --knobs=SAX_DRIVE=1,SAX_PRESENCE_DB=0 fija flags globales ANTES de medir. Es lo que
// convierte la sonda en un A/B automático: en vez de conjeturar qué parte de la cadena mete
// filo, se mide con esa parte apagada y se compara. Sin esto, atribuir a "la cadena" se queda
// en un dedo señalando.
const KNOBS = String(argVal('knobs', '')).split(',').map((s) => s.trim()).filter(Boolean)
  .map((par) => {
    const [nombre, valor] = par.split('=');
    let v = valor;
    if (valor === 'false') v = false;
    else if (valor === 'true') v = true;
    else if (valor !== undefined && valor !== '' && !Number.isNaN(Number(valor))) v = Number(valor);
    return { nombre, valor: v };
  });

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
function startServer() {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const file = path.join(repo, rel);
      if (!file.startsWith(repo) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
}

/** Toca la cromática del banco en la página y devuelve la medida de cada nota. */
async function sondearPar(page, instrumento, genero, velocity, repeticiones, knobs) {
  return page.evaluate(async ({ instrumento, genero, velocity, repeticiones, knobs }) => {
    const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
    const fallo = (motivo) => ({ error: motivo });

    // 1. Grafo de audio vivo. El motor lo crea al arrancar; aquí no queremos que suene la
    //    banda entera, solo nuestras notas, así que se crea el grafo sin dar al play.
    if (typeof window.createAudioGraph === 'function' && !window.audioCtx) {
      try { window.createAudioGraph(); if (typeof window.attachChannelControls === 'function') window.attachChannelControls(); } catch (_e) {}
    }
    const ctx = window.audioCtx;
    if (!ctx) return fallo('sin audioCtx');
    try { if (ctx.state === 'suspended') await ctx.resume(); } catch (_e) {}
    if (ctx.state !== 'running') return fallo(`audioCtx en estado ${ctx.state}`);

    // 1b. Knobs pedidos por el CLI: se fijan antes de tocar una sola nota.
    for (const knob of (knobs || [])) {
      try { window[knob.nombre] = knob.valor; } catch (_e) {}
    }

    // 2. El GÉNERO define la cadena (domas, FX, amp). Setter canónico para que los
    //    virtuales se reescriban y el lock evite que la rotación lo cambie a media sonda.
    if (typeof window.setAutoComposerGenre === 'function') {
      window.setAutoComposerGenre(genero, { apply: true });
    } else if (window.state) {
      window.state.autoComposerGenre = genero;
    }
    if (window.state) {
      window.state.autoComposerGenreManualLock = true;
      window.state.autoComposerLockedGenre = genero;
    }

    // 3. Banco cargado antes de tocar: sin esto las primeras notas salen por el synth de
    //    reserva y la medida mezcla dos instrumentos distintos.
    if (typeof window.preloadInstrumentBanks === 'function') {
      try { await window.preloadInstrumentBanks([instrumento]); } catch (_e) {}
    }
    if (typeof window.isBankCached === 'function' && !window.isBankCached(instrumento)) {
      return fallo(`el banco ${instrumento} no llegó a cachearse`);
    }
    if (typeof window.triggerInstrumentOneShotAt !== 'function') return fallo('sin triggerInstrumentOneShotAt');

    // 4. Rango: el declarado por el perfil del banco (su registro real), acotado para que
    //    la sonda no tarde eternamente en bancos de 149 muestras.
    // El rango vive en REAL_BANK_PLAYBACK_PROFILE, no en INSTRUMENT_REAL_SAMPLER_BANKS (que
    // describe cómo CARGAR el banco, no cómo tocarlo). Leyéndolo del sitio equivocado, la sonda
    // caía al rango por defecto 48-84 para TODOS los bancos: medía notas que el banco no tiene
    // (y que salen estiradas) y se saltaba su registro alto. Cazado porque la ficha de la
    // página mostraba el registro vacío y el defecto era el mismo en los dos sitios.
    const perfil = (window.REAL_BANK_PLAYBACK_PROFILE || {})[instrumento]
      || (window.INSTRUMENT_REAL_SAMPLER_BANKS || {})[instrumento] || {};
    const desde = Number.isFinite(perfil.midiMin) ? Math.round(perfil.midiMin) : 48;
    const hasta = Number.isFinite(perfil.midiMax) ? Math.round(perfil.midiMax) : 84;

    // PUNTO DE ESCUCHA: el bus del INSTRUMENTO, no el máster. Medido: en el máster la misma
    // nota daba hasta 30 puntos de diferencia de filo entre tomas idénticas, porque ahí viven
    // el limitador, el lazo de loudness y la compresión multibanda — procesos con MEMORIA, que
    // responden distinto según lo que haya sonado antes. Eso hace imposible atribuir un cambio
    // espectral al instrumento. Antes del máster, la cadena del instrumento (banco, filtro por
    // nota, domas, amp) sí es determinista y comparable. Si no existiera el bus, se mide en el
    // máster y se anota, para que el informe no finja una precisión que no tiene.
    const salida = window.instrumentOutSum || window.instrumentBus || window.masterOutputGain || window.masterBus;
    const puntoDeEscucha = window.instrumentOutSum ? 'instrumentOutSum'
      : (window.instrumentBus ? 'instrumentBus' : 'master');
    if (!salida) return fallo('sin bus donde escuchar');
    const analizador = ctx.createAnalyser();
    analizador.fftSize = 4096;
    analizador.smoothingTimeConstant = 0;
    salida.connect(analizador);
    const ondas = new Float32Array(analizador.fftSize);
    const espectro = new Float32Array(analizador.frequencyBinCount);
    const hzPorBin = ctx.sampleRate / analizador.fftSize;

    const DURACION_NOTA = 0.5;
    const notas = [];
    const mediana = (xs) => {
      const v = xs.filter((x) => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b);
      return v.length ? v[Math.floor(v.length / 2)] : null;
    };
    const rmsAhora = () => {
      analizador.getFloatTimeDomainData(ondas);
      let suma = 0;
      for (let i = 0; i < ondas.length; i += 1) suma += ondas[i] * ondas[i];
      return Math.sqrt(suma / ondas.length);
    };
    for (let midi = desde; midi <= hasta; midi += 1) {
     const tomas = [];
     for (let repeticion = 0; repeticion < repeticiones; repeticion += 1) {
      // HUECO ADAPTATIVO. Con un hueco fijo (250 ms) la cola del violín —sustain largo más
      // la reverb del género— seguía sonando al medir el "silencio" previo, así que el suelo
      // salía al mismo nivel que la nota y 34 de 37 notas quedaban descartadas por no
      // superarlo. Aquí se espera a que la cola caiga de verdad, con tope para no colgarse
      // en instrumentos de cola larguísima (pad, campana): esas notas se miden igual, solo
      // que su suelo queda anotado alto y el análisis lo verá.
      let rmsSilencio = rmsAhora();
      const topeEspera = performance.now() + 1500;
      while (rmsSilencio > 0.0025 && performance.now() < topeEspera) {
        await esperar(80);
        rmsSilencio = rmsAhora();
      }
      await esperar(60);

      try {
        window.triggerInstrumentOneShotAt(midi, ctx.currentTime + 0.02, DURACION_NOTA, velocity, {
          stable: true, instrumentId: instrumento, trackId: 'instrument',
        });
      } catch (_e) { continue; }
      // (una toma; el llamador repite la nota y se queda con la mediana — ver repeticiones)

      // Ventanas dentro del cuerpo de la nota (saltando el ataque, que dispara el centroide).
      await esperar(120);
      let rmsMax = 0; let picoMax = 0;
      const acumulado = new Float64Array(analizador.frequencyBinCount);
      let ventanas = 0;
      const finVentanas = performance.now() + 320;
      while (performance.now() < finVentanas) {
        analizador.getFloatTimeDomainData(ondas);
        let suma = 0; let pico = 0;
        for (let i = 0; i < ondas.length; i += 1) {
          suma += ondas[i] * ondas[i];
          const abs = Math.abs(ondas[i]);
          if (abs > pico) pico = abs;
        }
        const rms = Math.sqrt(suma / ondas.length);
        if (rms > rmsMax) rmsMax = rms;
        if (pico > picoMax) picoMax = pico;
        analizador.getFloatFrequencyData(espectro);
        for (let i = 0; i < espectro.length; i += 1) acumulado[i] += 10 ** (espectro[i] / 10);
        ventanas += 1;
        await esperar(20);
      }

      if (!ventanas) continue;
      let total = 0; let centroidePonderado = 0;
      for (let i = 0; i < acumulado.length; i += 1) {
        const energia = acumulado[i] / ventanas;
        total += energia;
        centroidePonderado += energia * (i * hzPorBin);
      }
      const f0 = 440 * 2 ** ((midi - 69) / 12);
      const sueloFilo = Math.max(2000, f0 * 2.5);
      let energiaFilo = 0;
      if (sueloFilo < 5000) {
        for (let i = 0; i < acumulado.length; i += 1) {
          const hz = i * hzPorBin;
          if (hz >= sueloFilo && hz < 5000) energiaFilo += acumulado[i] / ventanas;
        }
      }
      tomas.push({
        nivel_db: rmsMax > 0 ? 20 * Math.log10(rmsMax) : -120,
        pico_db: picoMax > 0 ? 20 * Math.log10(picoMax) : -120,
        suelo_db: rmsSilencio > 0 ? 20 * Math.log10(rmsSilencio) : -120,
        centroide: total > 0 ? centroidePonderado / total : 0,
        filo: sueloFilo < 5000 && total > 0 ? (energiaFilo / total) * 100 : null,
      });
     }
      if (!tomas.length) continue;
      // MEDIANA DE VARIAS TOMAS, no una sola. Medido: dos pasadas de la misma nota difieren
      // 3,6 puntos de filo (hasta 21) y el nivel deriva ~6 dB entre pasadas porque el lazo de
      // loudness del máster sigue ajustando. Con una sola toma, la herramienta "descubría"
      // notas problemáticas que eran ruido de medición. La mediana de 3 tomas es lo que hace
      // que la comparación automática valga para decidir.
      const f0Nota = 440 * 2 ** ((midi - 69) / 12);
      const centroideMediano = mediana(tomas.map((t) => t.centroide)) || 0;
      const filos = tomas.map((t) => t.filo);
      notas.push({
        midi,
        f0: Math.round(f0Nota),
        tomas: tomas.length,
        nivel_db: mediana(tomas.map((t) => t.nivel_db)),
        pico_db: mediana(tomas.map((t) => t.pico_db)),
        suelo_db: mediana(tomas.map((t) => t.suelo_db)),
        centroide: centroideMediano,
        brillo: centroideMediano / f0Nota,
        filo: filos.every((x) => x === null) ? null : mediana(filos),
        dispersion_filo: filos.some((x) => x === null) ? null
          : Math.round((Math.max(...filos) - Math.min(...filos)) * 10) / 10,
      });
    }
    try { salida.disconnect(analizador); } catch (_e) {}
    return { instrumento, genero, desde, hasta, puntoDeEscucha, knobs: knobs || [], sampleRate: ctx.sampleRate, notas };
  }, { instrumento, genero, velocity, repeticiones, knobs });
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const resultados = [];
  try {
    console.log(`SONDA DE TIMBRE — ${PARES.length} par(es) instrumento×género · ${REPETICIONES} tomas por nota\n`);
    for (const { instrumento, genero } of PARES) {
      // Navegador fresco por par: mismo motivo que en track-balance — el audio del par
      // anterior contamina el suelo del siguiente y los niveles dejan de ser comparables.
      const browser = await puppeteer.launch({
        executablePath: CHROME,
        headless: 'new',
        protocolTimeout: 0,
        args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
      });
      const page = await browser.newPage();
      page.on('pageerror', () => {});
      try {
        await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'networkidle2', timeout: 45000 });
        await new Promise((r) => setTimeout(r, 3500));
        const r = await sondearPar(page, instrumento, genero, VELOCIDAD, REPETICIONES, KNOBS);
        if (r.error) { console.error(`  ✗ ${instrumento} en ${genero}: ${r.error}`); continue; }
        const sonaron = r.notas.filter((n) => n.nivel_db > n.suelo_db + 6).length;
        console.log(`  ✓ ${instrumento} en ${genero}: ${r.notas.length} notas medidas (${sonaron} por encima del suelo), midi ${r.desde}-${r.hasta}, escuchando en ${r.puntoDeEscucha}`);
        resultados.push(r);
      } finally {
        await browser.close();
      }
    }
  } finally {
    server.close();
  }

  if (!resultados.length) {
    console.error('\n✗ Ninguna sonda dio resultado.');
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ generadoPor: 'instrument-timbre-probe', velocity: VELOCIDAD, repeticiones: REPETICIONES, pares: resultados }, null, 1));
  console.log(`\nJSON guardado en ${path.relative(repo, OUT)}`);
  console.log('Cruza con la medida de los archivos:  python3 scripts/audit/timbre-por-nota.py --comparar=' + path.relative(repo, OUT));
})();
