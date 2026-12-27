#!/usr/bin/env node
/**
 * BRILLO Y DENSIDAD POR GÉNERO — el reparto espectral del máster, comparado.
 * ==========================================================================
 * Oído 2026-08-18: "el hardtechno me da la sensación de que suena saturado de por sí, poca
 * nitidez, como denso sucio".
 *
 * Ya está DESCARTADO que sea recorte: el monitor de saturación mide 0 % de techo y 0 % de
 * clip en hardtechno (con `running: true`, comprobado — un cero sin esa comprobación no
 * vale). Y tampoco es el drive: hardtechno lleva drive 6 / fuzz 0,06, MENOS que dark
 * (14 / 0,16). Así que la hipótesis pasa a ser otra: no es que se ensucie, es que está
 * APAGADO y FUERTE a la vez — su perfil recorta eqMid −1,8 y eqHigh −1,3 mientras techno
 * realza eqHigh +1,5, y es el género con el pico más alto de los medidos (−4,2 dB).
 * "Sucio" y "sin nitidez" es como el oído describe un espectro sin aire que además pega.
 *
 * QUÉ MIDE. El espectro del máster promediado a lo largo de la ventana, repartido en cinco
 * bandas y NORMALIZADO por la energía total: así se compara el REPARTO (el color) y no el
 * volumen, que es otra cosa y ya la da el pico. Más el centroide espectral, que resume en
 * un número dónde está el centro de masa del sonido.
 *
 * GRUPO DE CONTROL: se miden varios géneros a la vez y SIEMPRE con un vecino cercano
 * (techno para hardtechno). "Hardtechno tiene un 6 % de agudos" no significa nada solo;
 * "tiene la mitad que techno" sí.
 *
 * OJO: esto mide COLOR, no calidad. Un género oscuro a propósito (dark, dub) debe salir
 * oscuro. Lo que delata un problema es que un género salga apagado CONTRA SU PROPIA
 * FAMILIA, o que el pico sea alto y el aire bajo al mismo tiempo.
 *
 * Uso: node scripts/eval/brillo-y-densidad-por-genero.js [--generos hardtechno,techno]
 *      [--calentamiento 25] [--segundos 40]
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || process.env.CHROME_BIN || '/usr/bin/google-chrome';
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };

const args = process.argv.slice(2);
const leerArg = (nombre, def) => {
  const conIgual = args.find((a) => a.startsWith('--' + nombre + '='));
  if (conIgual) return conIgual.slice(nombre.length + 3);
  const i = args.indexOf('--' + nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const GENEROS = leerArg('generos', 'hardtechno,techno,industrial,dark').split(',').map((g) => g.trim()).filter(Boolean);
const SEGUNDOS = Number(leerArg('segundos', '40')) || 40;
const CALENTAMIENTO = Number(leerArg('calentamiento', '25')) || 25;

function arrancarServidor() {
  return new Promise((resolve) => {
    const servidor = http.createServer((peticion, respuesta) => {
      let rel = decodeURIComponent(String(peticion.url || '/').split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const fichero = path.join(RAIZ, rel);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) {
        respuesta.writeHead(404); respuesta.end('not found'); return;
      }
      respuesta.writeHead(200, { 'Content-Type': MIME[path.extname(fichero)] || 'application/octet-stream' });
      fs.createReadStream(fichero).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolve(servidor));
  });
}

async function medir({ generos, segundos, calentamiento }) {
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
  if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(true);
  try { if (window.audioCtx && window.audioCtx.state === 'suspended') await window.audioCtx.resume(); } catch (e) { /* noop */ }
  const arranque = Date.now();
  while (!(window.state && window.state.playing) && Date.now() - arranque < 25000) await dormir(200);
  if (!(window.state && window.state.playing)) return { error: 'el motor no llegó a sonar' };

  const ctx = window.audioCtx;
  const bus = window.masterOutputGain || window.masterBus || window.musicBus;
  if (!ctx || !bus || typeof bus.connect !== 'function') return { error: 'no hay máster donde pinchar' };
  const analizador = ctx.createAnalyser();
  analizador.fftSize = 8192;
  analizador.smoothingTimeConstant = 0;
  bus.connect(analizador);
  const espectro = new Float32Array(analizador.frequencyBinCount);
  const hzPorBin = ctx.sampleRate / 2 / analizador.frequencyBinCount;

  // Bandas al uso de mezcla. "aire" es lo que el oído llama nitidez.
  const BANDAS = [
    { nombre: 'sub', desde: 20, hasta: 80 },
    { nombre: 'graves', desde: 80, hasta: 300 },
    { nombre: 'medios', desde: 300, hasta: 2000 },
    { nombre: 'presencia', desde: 2000, hasta: 6000 },
    { nombre: 'aire', desde: 6000, hasta: 16000 },
  ];

  try { if (window.SaturationMonitor && typeof window.SaturationMonitor.start === 'function') window.SaturationMonitor.start(); } catch (e) { /* noop */ }

  const resultados = [];
  for (const genero of generos) {
    if (typeof window.setAutoComposerGenre === 'function') window.setAutoComposerGenre(genero);
    await dormir(calentamiento * 1000);

    const acumulado = new Float64Array(espectro.length);
    let ventanas = 0;
    for (let i = 0; i < segundos * 8; i += 1) {
      await dormir(125);
      analizador.getFloatFrequencyData(espectro);
      for (let b = 0; b < espectro.length; b += 1) {
        const lineal = Math.pow(10, espectro[b] / 20);
        if (Number.isFinite(lineal)) acumulado[b] += lineal;
      }
      ventanas += 1;
    }
    if (!ventanas) continue;

    const porBanda = {};
    let total = 0;
    let sumaFPond = 0;
    for (const banda of BANDAS) porBanda[banda.nombre] = 0;
    for (let b = 1; b < acumulado.length; b += 1) {
      const mag = acumulado[b] / ventanas;
      const f = b * hzPorBin;
      total += mag;
      sumaFPond += f * mag;
      for (const banda of BANDAS) {
        if (f >= banda.desde && f < banda.hasta) { porBanda[banda.nombre] += mag; break; }
      }
    }
    const reparto = {};
    for (const banda of BANDAS) reparto[banda.nombre] = total ? +(100 * porBanda[banda.nombre] / total).toFixed(1) : 0;

    let saturacion = null;
    try {
      if (window.SaturationMonitor && typeof window.SaturationMonitor.getStats === 'function') {
        saturacion = window.SaturationMonitor.getStats();
      }
    } catch (e) { /* noop */ }

    resultados.push({
      genero, reparto,
      centroide: total ? Math.round(sumaFPond / total) : 0,
      saturacion,
    });
  }
  try { bus.disconnect(analizador); } catch (e) { /* noop */ }
  return { resultados };
}

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new', protocolTimeout: 3600000,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const pagina = await navegador.newPage();
    pagina.on('pageerror', (e) => console.error('  [página]', e.message));
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 4000));
    const salida = await pagina.evaluate(medir, { generos: GENEROS, segundos: SEGUNDOS, calentamiento: CALENTAMIENTO });
    await navegador.close(); servidor.close();
    if (salida.error) { console.error('  ✗ ' + salida.error); process.exit(1); }

    console.log(`BRILLO Y DENSIDAD POR GÉNERO — reparto espectral del máster (${SEGUNDOS}s cada uno)\n`);
    console.log('género        sub  graves  medios  presencia  aire   centroide   pico    techo');
    for (const r of salida.resultados) {
      const s = r.saturacion || {};
      console.log(
        `${r.genero.padEnd(13)}`
        + `${String(r.reparto.sub).padStart(4)}%`
        + `${String(r.reparto.graves).padStart(7)}%`
        + `${String(r.reparto.medios).padStart(8)}%`
        + `${String(r.reparto.presencia).padStart(10)}%`
        + `${String(r.reparto.aire).padStart(7)}%`
        + `${String(r.centroide).padStart(10)} Hz`
        + `${String(s.peakDb === undefined ? '—' : s.peakDb).padStart(8)}`
        + `${String(s.nearCeilingPct === undefined ? '—' : s.nearCeilingPct + '%').padStart(8)}`
        + `${s.running === false ? '  ✗ MONITOR PARADO (el 0 no vale)' : ''}`);
    }
    console.log('\n──────── LECTURA ────────');
    console.log('El reparto está normalizado: compara COLOR, no volumen (el volumen es el pico).');
    console.log('"aire" (6-16 kHz) es lo que el oído llama NITIDEZ. Poco aire + pico alto = denso.');
    console.log('Un género oscuro a propósito DEBE salir oscuro: lo que delata problema es que');
    console.log('salga apagado contra su propia familia (hardtechno vs techno, no vs bossanova).');

    const informe = path.join(RAIZ, 'reportes', 'brillo-por-genero.json');
    fs.mkdirSync(path.dirname(informe), { recursive: true });
    fs.writeFileSync(informe, JSON.stringify(salida.resultados, null, 2));
    console.log(`\nInforme: ${path.relative(RAIZ, informe)}`);
  } catch (e) {
    try { if (navegador) await navegador.close(); } catch (_) { /* noop */ }
    servidor.close();
    console.error('  ✗ ' + ((e && e.message) || e));
    process.exit(1);
  }
})();
