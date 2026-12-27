#!/usr/bin/env node
/**
 * ¿EL CHARLES SUENA A SAMPLE REAL O SE SINTETIZA? — contado en vivo, no deducido.
 * ==============================================================================
 * Origen (oído 2026-08-18, bossanova): "lo oigo de fondo continuo, no en los golpes".
 * Medido: bossanova tiene el suelo de ruido 6,5 dB por encima de jazz y 14 dB por encima
 * de flamenco, y su charles aporta el 59 % de toda la energía aguda de la mezcla con una
 * proporción de agudos de 0,82 — es energía aguda casi pura.
 *
 * La sospecha que hay que decidir: bossanova DECLARA kit acústico y usa el kit de
 * escobillas (BRUSH_KIT_GENRES), que sí trae samples de charles. Pero la ruta real es una
 * escalera de `if` con salidas silenciosas —`realDrumsActiveNow()`, `realDrumPieceForSound()`
 * devolviendo null, el kit sin cargar todavía— y cualquiera de ellas cae a la SÍNTESIS
 * nativa: dos cuadradas a 7,5 y 8,1 kHz más ruido pasa-banda a 8 kHz. Eso es un charles
 * metálico y brillante donde debería haber una escobilla.
 *
 * En este repositorio esa clase de fallo no se ve leyendo: un `typeof fn === 'function'`
 * o un `kit[pieza]` vacío no lanza, no avisa y deja el sonido peor sin que nadie se entere.
 * La única forma de saberlo es CONTAR lo que pasa mientras suena.
 *
 * MÉTODO. Se envuelve `triggerRealDrumSample` y se anota, por pieza, cuántas veces devuelve
 * true (sonó el sample real) y cuántas false (se cayó a síntesis). Se informa además del
 * estado de los gates para poder atribuir la causa sin volver a adivinar.
 *
 * GRUPO DE CONTROL: se mide siempre contra jazz, que comparte el kit de escobillas y suena
 * bien. Si bossanova sintetiza y jazz no, el culpable está en lo que los separa.
 *
 * Uso: node scripts/eval/quien-toca-el-charles.js [--generos bossanova,jazz] [--segundos 20]
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || process.env.CHROME_BIN || '/usr/bin/google-chrome';
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac' };

const args = process.argv.slice(2);
const leerArg = (nombre, def) => {
  const i = args.indexOf('--' + nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const GENEROS = leerArg('generos', 'bossanova,jazz').split(',').map((g) => g.trim()).filter(Boolean);
const SEGUNDOS = Number(leerArg('segundos', '20')) || 20;

function arrancarServidor() {
  return new Promise((resolve) => {
    const servidor = http.createServer((peticion, respuesta) => {
      let rel = decodeURIComponent(peticion.url.split('?')[0]);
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

async function medirEnLaPagina({ generos, segundos }) {
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
  if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(true);
  try { if (window.audioCtx && window.audioCtx.state === 'suspended') await window.audioCtx.resume(); } catch (e) { /* noop */ }
  const espera = Date.now();
  while (!(window.state && window.state.playing) && Date.now() - espera < 20000) await dormir(200);
  if (!(window.state && window.state.playing)) return { error: 'el motor no llegó a sonar' };

  if (typeof window.triggerRealDrumSample !== 'function') {
    return { error: 'triggerRealDrumSample no está en window: la ruta real no se puede contar desde aquí' };
  }
  const original = window.triggerRealDrumSample;
  let cuenta = {};
  window.triggerRealDrumSample = function contado(sonido, ...resto) {
    const resultado = original.call(this, sonido, ...resto);
    const clave = String(sonido || '?');
    if (!cuenta[clave]) cuenta[clave] = { real: 0, aSintesis: 0 };
    if (resultado) cuenta[clave].real += 1; else cuenta[clave].aSintesis += 1;
    return resultado;
  };

  const resultados = [];
  for (const genero of generos) {
    if (typeof window.setAutoComposerGenre === 'function') window.setAutoComposerGenre(genero);
    else if (window.state) window.state.autoComposerGenre = genero;
    await dormir(6000);           // que cargue su kit antes de contar
    cuenta = {};
    await dormir(segundos * 1000);

    resultados.push({
      genero,
      piezas: JSON.parse(JSON.stringify(cuenta)),
      // Estado de los interruptores que deciden la ruta: sin esto, un 0 % no dice POR QUÉ.
      realDrumsEnabled: Boolean(window.state && window.state.realDrumsEnabled),
      activoAhora: (typeof window.realDrumsActiveNow === 'function') ? window.realDrumsActiveNow() : null,
      piezaParaHihat: (typeof window.realDrumPieceForSound === 'function') ? window.realDrumPieceForSound('hihat') : null,
    });
  }
  window.triggerRealDrumSample = original;
  return { resultados };
}

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const pagina = await navegador.newPage();
    pagina.on('pageerror', (e) => console.error('  [página]', e.message));
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 4000));

    const salida = await pagina.evaluate(medirEnLaPagina, { generos: GENEROS, segundos: SEGUNDOS });
    await navegador.close();
    servidor.close();
    if (salida.error) { console.error('  ✗ ' + salida.error); process.exit(1); }

    console.log(`¿SAMPLE REAL O SÍNTESIS? — golpes contados en vivo (${SEGUNDOS}s por género)\n`);
    for (const r of salida.resultados) {
      console.log(`${r.genero}  ·  realDrumsEnabled=${r.realDrumsEnabled}  activoAhora=${r.activoAhora}  pieza para 'hihat'=${JSON.stringify(r.piezaParaHihat)}`);
      const claves = Object.keys(r.piezas).sort();
      if (!claves.length) { console.log('    (ni un solo golpe pasó por triggerRealDrumSample)'); continue; }
      for (const clave of claves) {
        const { real, aSintesis } = r.piezas[clave];
        const total = real + aSintesis;
        const pct = total ? Math.round(100 * real / total) : 0;
        console.log(`    ${clave.padEnd(14)} ${String(total).padStart(4)} golpes · sample real ${String(pct).padStart(3)} %`
          + (aSintesis ? `  → ${aSintesis} a SÍNTESIS` : ''));
      }
      console.log('');
    }
    console.log('──────── LECTURA ────────');
    console.log('"a SÍNTESIS" = el sample real no se sirvió y el golpe se generó con osciladores.');
    console.log("En el charles eso significa dos cuadradas a 7,5/8,1 kHz + ruido a 8 kHz: metálico y");
    console.log('brillante donde el género declara una escobilla. Comparar SIEMPRE con el control.');

    const informe = path.join(RAIZ, 'reportes', 'quien-toca-el-charles.json');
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
