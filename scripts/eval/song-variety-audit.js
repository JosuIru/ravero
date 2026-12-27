#!/usr/bin/env node
/**
 * AUDIT DE VARIEDAD ENTRE CANCIONES (headless, app real) — sin depender del oído.
 *
 * La queja "las canciones dentro de un género se parecen" se arregló con varias
 * palancas (SONG_DRUM_VARIANT, AUTODJ_ACCOMP_REROLL, lead reroll, escala/tónica,
 * SONG_MOTIF_RESET, BAND_GUEST_SOLOIST). Este audit las verifica END-TO-END en la
 * app real: carga la app en Chrome headless, arranca el AutoDJ, y por cada género
 * dispara N rerolls de canción capturando la IDENTIDAD resultante de cada una
 * (variante de batería, timbres de acompañamiento, lead, escala, tónica, receta).
 * Informa cuántos valores DISTINTOS produce cada dimensión en N canciones.
 *
 * Caza la clase de bug más traicionera del repo: "el sorteo corre pero un mapa
 * fijo/canal asignado lo pisa" (no-op silencioso) — aquí se ve como distinct=1.
 *
 * Uso:
 *   npm run eval:variety
 *   node scripts/eval/song-variety-audit.js --genres=techno,rock,celtic --songs=10
 *   node scripts/eval/song-variety-audit.js --out=reportes/song-variety.json
 *
 * Veredicto por género:
 *   VARIA         ≥2 dimensiones varían Y la base cambia en >50% de las canciones
 *   BASE-REPETIDA varía lo demás, pero el patrón de batería se repite: en
 *                 electrónica la base ES la canción, así que esto se oye como
 *                 "siempre la misma canción" aunque el lead cambie
 *   POBRE     solo 1 dimensión varía
 *   CONGELADO 0 dimensiones varían en N canciones → algo pisa los sorteos
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

function argVal(name, fallback) {
  const conIgual = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!conIgual) {
    const idx = process.argv.indexOf(`--${name}`);
    if (idx >= 0 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) return process.argv[idx + 1];
  }
  const hit = conIgual;
  return hit ? hit.slice(name.length + 3) : fallback;
}
const GENRES = String(argVal('genres',
  'techno,house,trance,dubstep,hiphop,pop,synthwave,industrial,rock,blues,jazz,salsa,arabic,celtic,reggae,world'))
  .split(',').map((g) => g.trim().toLowerCase()).filter(Boolean);
const SONGS = Math.max(3, Number(argVal('songs', '8')) || 8);
const OUT = path.resolve(repo, argVal('out', 'reportes/song-variety.json'));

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

    // Arranque mínimo del AutoDJ (mismo patrón que genre-render-audit).
    await page.evaluate(async (firstGenre) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const state = window.state || {};
      // Por el SETTER canónico, no a pelo: el setter normaliza sinónimos (celta→celtic) y
      // fijar el estado directo creaba géneros FANTASMA — 'celta' medía BASE-REPETIDA
      // mientras el 'celtic' real de producción estaba sano (2026-08-11, tarde perdida).
      if (typeof window.setAutoComposerGenre === 'function') window.setAutoComposerGenre(firstGenre, { apply: true });
      else state.autoComposerGenre = firstGenre;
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
      const r = await page.evaluate(async (g, nSongs) => {
        const wait = (ms) => new Promise((r2) => setTimeout(r2, ms));
        const state = window.state || {};
        if (typeof window.setAutoComposerGenre === 'function') window.setAutoComposerGenre(g, { apply: true });
        else state.autoComposerGenre = g;
        g = String(state.autoComposerGenre || g);   // el setter puede normalizar sinónimos (celta→celtic)
        state.autoComposerGenreManualLock = true;
        state.autoComposerLockedGenre = g;
        if (typeof window.applyAutoComposerGenreImmediate === 'function') {
          window.applyAutoComposerGenreImmediate(g, { smoothTransition: false });
        }
        await wait(2500); // settle: carga/caché del banco primario del género
        const songs = [];
        for (let i = 0; i < nSongs; i += 1) {
          let changed = null;
          try { changed = window.rerollAutoComposerSongVariation(g) || {}; } catch (e) { changed = { error: e.message }; }
          await wait(150);
          songs.push({
            drumVariant: state.autoComposerSongDrumVariant || 'base',
            accomp: state.autoComposerSessionAccomp ? JSON.stringify(state.autoComposerSessionAccomp) : 'fijo',
            // 'none' = centinela del reroll para "preset synth activo" (no un banco):
            // sin este filtro, todos los presets colapsaban a 'none' → distinct=1 falso.
            lead: (state.autoComposerSessionLeadBank && state.autoComposerSessionLeadBank !== 'none')
              ? state.autoComposerSessionLeadBank
              : ((state.autoComposerSessionLeadPreset && state.autoComposerSessionLeadPreset !== 'none')
                ? state.autoComposerSessionLeadPreset : 'fijo'),
            scale: String(state.autoComposerScale || ''),
            root: Number(state.autoComposerPhraseRoot) || 0,
            recipe: (changed && changed.recipe) || '',
            guest: (changed && changed.guestSoloist) || '',
            error: changed && changed.error,
          });
        }
        return { genre: g, songs };
      }, genre, SONGS);

      const distinct = (key) => new Set(r.songs.map((s) => String(s[key]))).size;
      const dims = {
        drumVariant: distinct('drumVariant'),
        accomp: distinct('accomp'),
        lead: distinct('lead'),
        scale: distinct('scale'),
        root: distinct('root'),
        recipe: distinct('recipe'),
      };
      const varyingDims = Object.values(dims).filter((n) => n >= 2).length;
      const errors = r.songs.filter((s) => s.error).length;
      // BASE REPETIDA (2026-07-27) — el veredicto de arriba solo detecta CONGELACIÓN:
      // con 2 valores distintos en 8 canciones ya dice "VARIA" en verde. Eso dejaba pasar
      // justo lo que el usuario oye ("parece que siempre acaban haciendo la misma
      // canción"): la medición dio 3 patrones de batería distintos en 8 canciones en casi
      // todos los géneros, y los 16 salían en verde.
      //
      // La batería tiene señal propia porque no es una dimensión más: en electrónica la
      // base ES la canción, y si el bombo y el hat se repiten da igual que varíe el lead.
      // Listón: más de la mitad de las canciones con base distinta.
      const baseRatio = dims.drumVariant / SONGS;
      const baseRepetida = errors < SONGS && baseRatio < 0.5;
      const guests = r.songs.filter((s) => s.guest).length;
      const verdict = errors === SONGS ? 'ERROR'
        : varyingDims === 0 ? 'CONGELADO'
        : varyingDims === 1 ? 'POBRE'
        : baseRepetida ? 'BASE-REPETIDA'
        : 'VARIA';
      results.push({ genre, verdict, dims, baseRatio: Number(baseRatio.toFixed(2)), guests, errors, songs: r.songs });
      const avisoBase = baseRepetida ? `  ← base ${dims.drumVariant}/${SONGS}` : '';
      console.log(`  ${genre.padEnd(12)} ${verdict.padEnd(14)} drums=${dims.drumVariant} accomp=${dims.accomp} lead=${dims.lead} escala=${dims.scale} tónica=${dims.root} receta=${dims.recipe}${guests ? ` invitado=${guests}/${SONGS}` : ''}${errors ? ` errores=${errors}` : ''}${avisoBase}`);
    }

    console.log('\n=== VARIEDAD ENTRE CANCIONES (valores distintos en ' + SONGS + ' canciones) ===');
    const frozen = results.filter((r) => r.verdict === 'CONGELADO');
    const poor = results.filter((r) => r.verdict === 'POBRE');
    const baseRep = results.filter((r) => r.verdict === 'BASE-REPETIDA');
    console.log(`${results.filter((r) => r.verdict === 'VARIA').length} varían · ${baseRep.length} con BASE REPETIDA · ${poor.length} pobres · ${frozen.length} congelados`);
    if (frozen.length) console.log('CONGELADOS (algo pisa los sorteos): ' + frozen.map((r) => r.genre).join(', '));
    if (poor.length) console.log('POBRES: ' + poor.map((r) => r.genre).join(', '));
    if (baseRep.length) {
      console.log('BASE REPETIDA (menos de la mitad de las canciones cambian de patrón de batería):');
      console.log('  ' + baseRep.map((r) => `${r.genre} ${r.dims.drumVariant}/${SONGS}`).join(' · '));
    }

    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, JSON.stringify({ songs: SONGS, genres: GENRES, results }, null, 2));
    console.log(`JSON guardado en ${path.relative(repo, OUT)}`);

    await browser.close();
    server.close();
    process.exit(frozen.length ? 1 : 0);
  } catch (e) {
    if (browser) await browser.close().catch(() => {});
    server.close();
    console.error('error:', e.message);
    process.exit(2);
  }
})();
