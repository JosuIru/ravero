#!/usr/bin/env node
/**
 * AUDIT DE BATERÍA REAL (headless, app real) — ¿los samples reales SUENAN de verdad?
 *
 * El sistema de batería/percusión real tiene muchas piezas (real-drum-samples.js con
 * 4 kits + latin-percussion + arabic-percussion + celtic-percussion) todas enganchadas
 * a la cadena de triggers con gating por género. Este audit verifica EN VIVO que la
 * cadena entera funciona: arranca la app, y por cada género cuenta durante unos
 * segundos cuántos golpes salen por SAMPLE REAL y cuántos por el motor SINTÉTICO
 * (envolviendo triggerRealDrumSample/maybeTrigger*Drum sin alterar su resultado).
 *
 * Caza la clase de fallo "todo cableado pero mudo": kit que no cargó (404/decode),
 * realDrumsEnabled pisado, género que cae al gate equivocado.
 *
 * Uso:
 *   npm run eval:drums
 *   node scripts/eval/real-drums-audit.js --genres=rock,jazz,salsa --secs=6
 *
 * Veredicto por género:
 *   REAL      la mayoría de golpes van por sample real (esperado en banda/acústicos)
 *   MIXTO     hay reales y synth conviviendo (esperado: p.ej. industrial snare real+kick synth)
 *   SYNTH     todo sintético (esperado SOLO en electrónicos: techno/trap/dnb...)
 *   MUDO      no hubo golpes (algo va mal o el género no lleva batería)
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

function argVal(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
const GENRES = String(argVal('genres',
  'rock,metal,punk,jazz,bossanova,blues,funk,soul,pop,reggae,ska,salsa,latin,afrobeats,world,arabic,celtic,balkan,industrial,techno,trap,drumandbass'))
  .split(',').map((g) => g.trim().toLowerCase()).filter(Boolean);
const SECS = Math.max(3, Number(argVal('secs', '6')) || 6);
// Géneros donde TODO-SYNTH es lo correcto (los 808/909 son su idioma).
const SYNTH_OK = new Set(['techno', 'house', 'trance', 'goa', 'psytrance', 'minimal', 'techhouse',
  'deephouse', 'acid', 'edm', 'drumandbass', 'breakbeat', 'dubstep', 'hardtechno',
  'gabber', 'hardcore', 'trap', 'drill', 'reggaeton', 'hiphop', 'synthwave']);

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

(async () => {
  const server = await startServer();
  const port = server.address().port;
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: CHROME,
      headless: 'new',
      protocolTimeout: 0,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('  [pageerror]', e.message));
    await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'networkidle2', timeout: 45000 });
    await new Promise((r) => setTimeout(r, 3500));

    // Arranque + contadores: envolvemos los puntos de desvío a sample real SIN alterar
    // su resultado. "synthHits" se estima con los triggers sintéticos base.
    await page.evaluate(async (firstGenre) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      window.__drumAudit = { real: 0, latin: 0, arabic: 0, celtic: 0, total: 0 };
      const wrapCounting = (fnName, counterKey) => {
        const original = window[fnName];
        if (typeof original !== 'function') return;
        window[fnName] = function(...args) {
          const played = original.apply(this, args);
          if (played) window.__drumAudit[counterKey] += 1;
          return played;
        };
      };
      wrapCounting('triggerRealDrumSample', 'real');
      wrapCounting('maybeTriggerLatinDrum', 'latin');
      wrapCounting('maybeTriggerArabicDrum', 'arabic');
      wrapCounting('maybeTriggerCelticDrum', 'celtic');
      // TOTAL de golpes núcleo: la síntesis es INLINE en triggerKick/Snare/Hat (no hay
      // playKickSynth aparte), así que contamos las llamadas totales a los triggers y
      // synth = total − reales (el desvío real hace return antes de sintetizar).
      for (const coreFn of ['triggerKick', 'triggerSnare', 'triggerHat']) {
        const orig = window[coreFn];
        if (typeof orig !== 'function') continue;
        window[coreFn] = function(...args) { window.__drumAudit.total += 1; return orig.apply(this, args); };
      }
      const state = window.state || {};
      state.autoComposerGenre = firstGenre;
      state.autoComposerGenreManualLock = true;
      state.autoComposerLockedGenre = firstGenre;
      try { if (window.audioCtx && window.audioCtx.state === 'suspended') await window.audioCtx.resume(); } catch (e) { /* noop */ }
      if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(true);
      let waited = 0;
      while (waited < 20000) {
        if (window.state && window.state.playing) break;
        await wait(500); waited += 500;
      }
    }, GENRES[0]);

    const results = [];
    for (const genre of GENRES) {
      const r = await page.evaluate(async (g, secs) => {
        const wait = (ms) => new Promise((r2) => setTimeout(r2, ms));
        const state = window.state || {};
        state.autoComposerGenre = g;
        state.autoComposerGenreManualLock = true;
        state.autoComposerLockedGenre = g;
        if (typeof window.applyAutoComposerGenreImmediate === 'function') {
          window.applyAutoComposerGenreImmediate(g, { smoothTransition: false });
        }
        await wait(3000); // settle + precarga de bancos de percusión del género
        window.__drumAudit = { real: 0, latin: 0, arabic: 0, celtic: 0, total: 0 };
        await wait(secs * 1000);
        return {
          genre: g,
          counts: { ...window.__drumAudit },
          gateActive: (typeof window.realDrumsActiveNow === 'function') ? window.realDrumsActiveNow() : null,
          enabled: !!(window.state && window.state.realDrumsEnabled),
        };
      }, genre, SECS);
      const c = r.counts;
      const realTotal = c.real + c.latin + c.arabic + c.celtic;
      const synthHits = Math.max(0, c.total - realTotal);
      const verdict = (c.total === 0 && realTotal === 0) ? 'MUDO'
        : realTotal === 0 ? (SYNTH_OK.has(genre) ? 'SYNTH (ok)' : 'SYNTH (¡!)')
        : synthHits > realTotal ? 'MIXTO'
        : 'REAL';
      results.push({ ...r, realTotal, synthHits, verdict });
      console.log(`  ${genre.padEnd(12)} ${verdict.padEnd(11)} real=${c.real} latin=${c.latin} arabic=${c.arabic} celtic=${c.celtic} synth=${synthHits} gate=${r.gateActive}`);
    }

    const bad = results.filter((r) => r.verdict === 'SYNTH (¡!)' || r.verdict === 'MUDO');
    console.log(`\n=== BATERÍA REAL: ${results.filter((r) => r.verdict === 'REAL' || r.verdict === 'MIXTO').length} con sample real · ${results.filter((r) => r.verdict === 'SYNTH (ok)').length} synth-por-diseño · ${bad.length} SOSPECHOSOS`);
    if (bad.length) console.log('SOSPECHOSOS: ' + bad.map((r) => `${r.genre}(${r.verdict})`).join(', '));

    await browser.close();
    server.close();
    process.exit(bad.length ? 1 : 0);
  } catch (e) {
    if (browser) await browser.close().catch(() => {});
    server.close();
    console.error('error:', e.message);
    process.exit(2);
  }
})();
