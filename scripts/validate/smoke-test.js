#!/usr/bin/env node
/**
 * SMOKE TEST de runtime: carga la app real en Chrome headless y verifica que arranca
 * sin errores nuevos y que las funciones globales clave quedan definidas. Es la capa de
 * red de seguridad que el lint estático no da: detecta si un cambio ROMPE el arranque o
 * deja una global sin definir (p.ej. al unificar duplicados app.js↔src).
 *
 * Arranca su propio servidor estático (puerto efímero) → no depende de nada externo.
 * Uso: node scripts/validate/smoke-test.js          (exit 0 si OK, 1 si hay regresión)
 *
 * Errores de consola benignos en headless (permisos MIDI/cámara, autoplay) se filtran.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

// Globals que DEBEN existir tras cargar (smoke de que los subsistemas se registraron).
const GLOBALS_ESPERADOS = [
  'state', 'addPedal', 'removePedal', 'getChordNotes', 'initAutomation',
  'addAutomationPoint', 'showPianoRollPanel', 'loadInstalledProducerPacks',
  'setIngravidezJourneyForBar', 'setConvolutionReverbForBar',
];
// Patrones de error benignos en headless (no son regresiones).
const BENIGNOS = [/Web MIDI API/i, /MIDILearn/i, /NotAllowedError/i, /autoplay/i, /getUserMedia/i, /camera/i, /microphone/i, /\/__dev\//];

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const file = path.join(repo, rel);
      if (!file.startsWith(repo) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end('not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  let browser;
  try {
    browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const page = await browser.newPage();
    const errores = [];
    // Con la dirección del recurso (12-07): «Failed to load resource: 404» a secas no dice cuál, y la sonda del semáforo de
    // escucha (/__dev/…, solo la contesta el servidor de casa) daba un 404 esperado que tenía el smoke en rojo siempre.
    page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text() + (m.location() && m.location().url ? ' · ' + m.location().url : '')); });
    page.on('pageerror', (e) => errores.push('PAGEERROR: ' + String(e)));
    await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise((r) => setTimeout(r, 3500)); // dejar que inicialicen los subsistemas

    const tipos = await page.evaluate((names) => Object.fromEntries(names.map((n) => [n, typeof window[n]])), GLOBALS_ESPERADOS);
    const faltan = GLOBALS_ESPERADOS.filter((n) => tipos[n] === 'undefined');
    const erroresReales = errores.filter((e) => !BENIGNOS.some((re) => re.test(e)));

    console.log(`[smoke] globals definidas: ${GLOBALS_ESPERADOS.length - faltan.length}/${GLOBALS_ESPERADOS.length}`);
    if (faltan.length) console.log('[smoke] ✗ globals AUSENTES:', faltan.join(', '));
    console.log(`[smoke] errores de consola/page: ${errores.length} (${erroresReales.length} reales, ${errores.length - erroresReales.length} benignos filtrados)`);
    erroresReales.slice(0, 20).forEach((e) => console.log('   ✗ ' + e.slice(0, 200)));

    await browser.close();
    server.close();
    if (faltan.length || erroresReales.length) { console.log('\n[smoke] ✗ FALLO'); process.exit(1); }
    console.log('\n[smoke] ✓ OK — la app arranca limpia');
    process.exit(0);
  } catch (e) {
    if (browser) await browser.close().catch(() => {});
    server.close();
    console.error('[smoke] error de ejecución:', e.message);
    process.exit(2);
  }
})();
