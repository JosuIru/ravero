#!/usr/bin/env node
/**
 * RENDER AUDIT POR GÉNERO (headless) — Fase 1 del plan de auditoría de géneros.
 *
 * Carga la app real en Chrome headless, arranca el AutoDJ y, por cada género,
 * captura N segundos de la salida del MÁSTER (post-limiter) y mide con el auditor
 * que YA vive en la app (window.auditAudibleGenre / auditAudibleAllGenres): nivel
 * medio/pico, crest, silencio, clipping, densidad de ataques, repetición y espectro.
 * El motor de medida es el mismo que oye el usuario; esto solo es el arnés headless
 * que lo corre sin abrir Chrome a mano y saca una TABLA COMPARABLE entre géneros +
 * un JSON en disco para diffear entre runs (baseline vs cambio).
 *
 * Compensa que el asistente no puede oír: mide con datos objetivos lo que antes
 * solo se validaba a oído.
 *
 * Uso:
 *   node scripts/eval/genre-render-audit.js
 *   node scripts/eval/genre-render-audit.js --genres=hardtechno,techno,jazz,soul --secs=20
 *   node scripts/eval/genre-render-audit.js --relief=0     # A/B del fix de loudness electrónico
 *   node scripts/eval/genre-render-audit.js --relief=0.12  # (default del fix)
 *   node scripts/eval/genre-render-audit.js --out=reportes/audit-antes.json
 *
 * Flags:
 *   --genres=a,b,c   Lista de géneros a auditar (default: mezcla electrónico+acústico).
 *   --secs=N         Segundos por género (default 20). Es TIEMPO REAL: N × nGéneros.
 *   --relief=X       Fija window.ELECTRONIC_COMP_RELIEF antes de medir (para A/B del fix).
 *   --intensity=X    state.autoComposerIntensity (default 0.55).
 *   --out=ruta       Guarda el JSON de métricas (default: reportes/genre-render-audit.json).
 *   --seed=N         SEMILLA FIJA: sustituye Math.random en la página por un PRNG con
 *                    semilla ANTES de cargar la app, así todas las condiciones de un A/B
 *                    componen LA MISMA canción y la diferencia es solo la del knob. Sin
 *                    esto, cada pasada es otra canción y el ruido entre canciones (±2-4 dB)
 *                    tapa el efecto que se busca (medido 2026-09-02).
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

// ---- args ----
function argVal(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
const GENRES = String(argVal('genres',
  'hardtechno,techno,dubstep,house,trance,jazz,soul,rock,arabic,salsa'))
  .split(',').map((g) => g.trim().toLowerCase()).filter(Boolean);
const SECS = Math.max(4, Number(argVal('secs', '20')) || 20);
// --runs=N: mide cada género N veces (con reroll de canción entre pasadas) y reporta la
// MEDIA + la DISPERSIÓN por métrica. Desde que las recetas por canción amplían la varianza
// intra-género A PROPÓSITO, una sola pasada confunde "me tocó la receta oscura" con una
// regresión real; la envolvente multi-pasada se la pasa a perceptual-compare como ruido base.
const RUNS = Math.max(1, Math.min(5, Number(argVal('runs', '1')) || 1));
const RELIEF = argVal('relief', null); // null = no tocar (usa el default del código)
const DRIVE = argVal('drive', null);   // fija window.HARD_LOUDNESS_DRIVE (loudness de electrónicos)
// --overrides='{"GENRE_LOUDNESS_MAKEUP":{"salsa":2.0}}' → asigna window.<clave>=<valor> al
// arranque (mismo patrón que relief/drive) para A/B de cualquier global sin editar el fuente.
const OVERRIDES = argVal('overrides', null);
const SEED = argVal('seed', null);
// --cancion=N: mide la canción número N del género en vez de la primera.
// POR QUÉ EXISTE (2026-09-14): la CARA del género (bluegrass o balada-carretera en country,
// soulful o deep en house) la sortea `pickSongRecipe` a partir del CONTADOR DE CANCIÓN, no de
// la semilla. En una sonda headless el localStorage está vacío → el contador arranca en 0 y el
// arranque lo deja en 1 → TODA medición de este arnés ha sido siempre la misma cara del género.
// Cambiar `--seed` no lo arregla: la semilla no elige cara. Con esto se puede barrer
// (`--cancion=1`, `=2`, `=3`…) y comprobar si lo medido es del GÉNERO o de UNA de sus caras.
// Sin el flag no cambia nada: se mide la canción de siempre, y ahora la tabla DICE cuál es.
const CANCION = argVal('cancion', null);
const INTENSITY = Number(argVal('intensity', '0.55')) || 0.55;
const OUT = path.resolve(repo, argVal('out', 'reportes/genre-render-audit.json'));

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

// Arranca el AutoDJ en el primer género y espera a que la cadena de audio suene.
// Devuelve un diagnóstico del arranque (para fallar con mensaje claro si no suena).
async function bootAudio(page, firstGenre, intensity, relief, drive, overridesStr) {
  return page.evaluate(async (genre, inten, reliefStr, driveStr, ovrStr) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const state = window.state || {};
    if (reliefStr !== null && reliefStr !== undefined && reliefStr !== '') {
      window.ELECTRONIC_COMP_RELIEF = Number(reliefStr);
    }
    if (driveStr !== null && driveStr !== undefined && driveStr !== '') {
      window.HARD_LOUDNESS_DRIVE = Number(driveStr);
    }
    if (ovrStr) {
      try {
        const ovr = JSON.parse(ovrStr);
        for (const key of Object.keys(ovr)) window[key] = ovr[key];
      } catch (e) { /* JSON inválido → ignorar */ }
    }
    state.autoComposerGenre = genre;
    state.autoComposerGenreManualLock = true;      // evita rotación automática de género
    state.autoComposerLockedGenre = genre;         // el lock restaura ESTE (si no, revierte al del boot)
    state.autoComposerIntensity = inten;
    try {
      if (window.audioCtx && window.audioCtx.state === 'suspended') await window.audioCtx.resume();
    } catch (e) { /* noop */ }
    if (typeof window.setAutoComposerEnabled === 'function') {
      window.setAutoComposerEnabled(true);
    } else if (typeof window.start === 'function') {
      window.start();
    }
    // Poll hasta que exista la cadena de máster Y el transporte esté sonando.
    let waited = 0;
    while (waited < 25000) {
      try { if (window.audioCtx && window.audioCtx.state === 'suspended') await window.audioCtx.resume(); } catch (e) { /* noop */ }
      const playing = !!(window.state && window.state.playing);
      const hasBus = !!(window.masterOutputGain || window.masterBus);
      const ctxRunning = !!(window.audioCtx && window.audioCtx.state === 'running');
      if (playing && hasBus && ctxRunning) break;
      await wait(500);
      waited += 500;
    }
    // Forzamos el mastering del primer género en el arranque (lo lleva el drive correcto).
    try { if (typeof window.applyAutoDjMastering === 'function') window.applyAutoDjMastering({ genre, force: true }); } catch (e) { /* noop */ }
    return {
      playing: !!(window.state && window.state.playing),
      hasMasterOutputGain: !!window.masterOutputGain,
      ctxState: window.audioCtx ? window.audioCtx.state : 'no-ctx',
      reliefApplied: window.ELECTRONIC_COMP_RELIEF,
      driveApplied: window.HARD_LOUDNESS_DRIVE,
      hasAuditor: typeof window.auditAudibleAllGenres === 'function',
    };
  }, firstGenre, intensity, relief, drive, overridesStr);
}

function fmt(n, w) { return String(n == null ? '·' : n).padStart(w); }

(async () => {
  const server = await startServer();
  const port = server.address().port;
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: CHROME,
      headless: 'new',
      protocolTimeout: 0, // el audit es largo (tiempo real); no cortar el evaluate
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('  [pageerror]', e.message));
    if (SEED != null) {
      // mulberry32: el mismo PRNG que usa el golden del compositor (golden-compositor.js).
      await page.evaluateOnNewDocument((semilla) => {
        let estado = (Number(semilla) >>> 0) || 1;
        Math.random = function () {
          estado = (estado + 0x6D2B79F5) >>> 0;
          let t = estado;
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        window.__RENDER_AUDIT_SEED = semilla;
      }, SEED);
      console.log(`Semilla fija: ${SEED} (Math.random determinista en la página)`);
    }
    await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'networkidle2', timeout: 45000 });
    await new Promise((r) => setTimeout(r, 3500));

    console.log(`Arrancando audio (género inicial: ${GENRES[0]}, relief=${RELIEF ?? 'default'}, drive=${DRIVE ?? 'default'})…`);
    const boot = await bootAudio(page, GENRES[0], INTENSITY, RELIEF, DRIVE, OVERRIDES);
    console.log('  arranque:', JSON.stringify(boot));
    if (!boot.playing || !boot.hasMasterOutputGain || boot.ctxState !== 'running') {
      throw new Error('El audio no arrancó en headless (playing/masterOutputGain/ctx). Revisa el arranque.');
    }
    if (!boot.hasAuditor) throw new Error('window.auditAudibleAllGenres no está disponible.');

    console.log(`Auditando ${GENRES.length} géneros × ${SECS}s (≈${Math.round(GENRES.length * SECS / 60 * 10) / 10} min de tiempo real)…`);
    // Fijamos el género con el flujo OFICIAL de la UI (autoComposerGenre + manualLock +
    // lockedGenre) para que persista y apply-macro-structure aplique el mastering/drive del
    // género correcto. applyAutoComposerGenreImmediate NO fija state.autoComposerGenre, así
    // que auditAudibleAllGenres (que lo usa) medía con el género/mastering del anterior.
    const NUMERIC_METRICS = ['lufs', 'meanDb', 'peakDb', 'crestDb', 'silencePct', 'clippingPct', 'onsetsPerSecond', 'spectralRangeHz', 'spectralCentroidHz', 'spectralFlux', 'centroidWobble', 'stereoCorrelation'];
    const results = [];
    for (const genre of GENRES) {
      const runsForGenre = [];
      for (let runIdx = 0; runIdx < RUNS; runIdx += 1) {
        const r = await page.evaluate(async (g, secs, isRepeatRun, cancionPedida) => {
          const st = window.state;
          st.autoComposerGenre = g;
          st.autoComposerGenreManualLock = true;
          st.autoComposerLockedGenre = g;
          if (typeof window.applyAutoComposerGenreImmediate === 'function') {
            window.applyAutoComposerGenreImmediate(g, { smoothTransition: false });
          }
          if (typeof window.applyAutoDjMastering === 'function') {
            window.applyAutoDjMastering({ genre: g, force: true });
          }
          // En pasadas repetidas: canción nueva (receta/variante/timbres distintos) para
          // que la envolvente capture la varianza INTER-CANCIÓN real del género.
          if (isRepeatRun && typeof window.rerollAutoComposerSongVariation === 'function') {
            try { window.rerollAutoComposerSongVariation(g); } catch (e) { /* tolerar */ }
          }
          // LA CANCIÓN PEDIDA (--cancion=N): el contador es lo que elige la cara, y el reroll lo
          // incrementa antes de sortear — por eso se fija en N-1 y se dispara el reroll.
          if (cancionPedida != null && typeof window.rerollAutoComposerSongVariation === 'function') {
            try {
              st.autoComposerSongCounter = Math.max(0, Math.round(Number(cancionPedida)) - 1);
              window.rerollAutoComposerSongVariation(g);
            } catch (e) { /* tolerar: se queda con la cara que hubiera */ }
          }
          await new Promise((res) => setTimeout(res, 4000)); // settle de la transición
          const medida = await window.auditAudibleGenre(null, secs); // mide el género ya activo en state
          // QUÉ CARA SE HA MEDIDO, dicho en la propia medida (2026-09-14). Un número de este
          // arnés sin la cara al lado no es del género: es de UNA de sus caras, y dos fichas de
          // caras distintas no son comparables. Antes esto era invisible y los barridos de
          // géneros se leían como si midieran el género entero.
          try {
            const receta = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
            medida.cara = (receta && (receta.name || receta.subgenre)) || null;
            medida.cancion = Number(st.autoComposerSongCounter) || 0;
          } catch (e) { medida.cara = null; }
          // LO QUE EL MOTOR DECIDIÓ, publicado (2026-09-08): el corte del lowpass de cada canal
          // de percusión tal y como quedó tras preset de estilo + perfil de tono. Sin esto,
          // un cambio en los perfiles solo se puede "medir" por el sistema entero, donde el
          // ruido entre canciones (±2-4 dB) tapa cualquier efecto.
          try {
            const canales = (typeof channels !== 'undefined' && channels) ? channels : (window.channels || {});
            medida.cortesHz = {};
            for (const pista of ['kick', 'snare', 'hihat', 'clap']) {
              const f = canales[pista] && canales[pista].filter && canales[pista].filter.frequency;
              if (f) medida.cortesHz[pista] = Math.round(f.value);
            }
            medida.spreadSintes = Number(window.state && window.state.instrumentSpread);
            const cortesSample = (window.state && window.state.__sampleCutoffStats) || {};
            medida.cortesSample = Object.entries(cortesSample).map(([banco, f]) => banco + ':' + Math.round(f.suma / f.n) + '(' + Math.round(f.min) + '-' + Math.round(f.max) + ')x' + f.n).join(' ');
            if (window.state) window.state.__sampleCutoffStats = {};
            medida.grainPunch = [Number(window.state?.instrumentSampleGrain), Number(window.state?.instrumentSamplePunch)].map((v) => +v.toFixed(2)).join('/');
          } catch (e) { /* sin canales → sin cortes */ }
          return medida;
        }, genre, SECS, runIdx > 0, CANCION);
        runsForGenre.push(r);
        console.log(`  ${String(genre).padEnd(12)}${RUNS > 1 ? ` [${runIdx + 1}/${RUNS}]` : ''} LUFS=${fmt(r.lufs, 6)} crest=${fmt(r.crestDb, 5)} clip=${r.clippingPct}% flux=${r.spectralFlux} wobble=${r.centroidWobble} corrLR=${r.stereoCorrelation} corr>300=${r.stereoCorrelationAgudos} graves=${r.gravesDb} aire=${r.aireDb} aspereza=${r.asperezaDb} spread=${r.spreadSintes} grain/punch=${r.grainPunch} cara=${r.cara || '?'}#${r.cancion ?? '?'} samples[${r.cortesSample}] cortes=${r.cortesHz ? Object.entries(r.cortesHz).map(([k, v]) => k + ':' + v).join('/') : '·'}`);
      }
      const valid = runsForGenre.filter((r) => r && r.verdict !== 'ERROR' && r.lufs != null);
      if (!valid.length) { results.push(runsForGenre[0]); continue; }
      // Agregado: media por métrica + dispersión (max−min) para perceptual-compare.
      const aggregated = { ...valid[0] };
      if (valid.length > 1) {
        aggregated.spread = {};
        for (const metric of NUMERIC_METRICS) {
          const values = valid.map((r) => Number(r[metric])).filter(Number.isFinite);
          if (!values.length) continue;
          aggregated[metric] = +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(2);
          aggregated.spread[metric] = +(Math.max(...values) - Math.min(...values)).toFixed(2);
        }
        aggregated.runs = valid.length;
      }
      results.push(aggregated);
    }

    // ---- Tabla comparativa ----
    console.log('\n=== RENDER AUDIT POR GÉNERO ===');
    console.log(`relief=${boot.reliefApplied}  drive=${boot.driveApplied}  secs/género=${SECS}\n`);
    const H = ['género', 'LUFS', 'meanDb', 'peakDb', 'crest', 'sil%', 'clip%', 'onset/s', 'rango', 'flux', 'wobble', 'corrLR', 'graves', 'aire', 'asper', 'veredicto'];
    console.log([H[0].padEnd(14), fmt(H[1], 7), fmt(H[2], 7), fmt(H[3], 7), fmt(H[4], 6), fmt(H[5], 6), fmt(H[6], 6), fmt(H[7], 8), fmt(H[8], 7), fmt(H[9], 6), fmt(H[10], 7), fmt(H[11], 7), fmt(H[12], 7), fmt(H[13], 6), fmt(H[14], 6), '  ' + H[15]].join(' '));
    for (const r of results) {
      if (r.verdict === 'ERROR') { console.log(`${String(r.genre).padEnd(14)}  ERROR: ${r.error}`); continue; }
      console.log([
        String(r.genre).padEnd(14),
        fmt(r.lufs, 7), fmt(r.meanDb, 7), fmt(r.peakDb, 7), fmt(r.crestDb, 6),
        fmt(r.silencePct, 6), fmt(r.clippingPct, 6), fmt(r.onsetsPerSecond, 8),
        fmt(r.spectralRangeHz, 7), fmt(r.spectralFlux, 6), fmt(r.centroidWobble, 7), fmt(r.stereoCorrelation, 7),
        fmt(r.gravesDb, 7), fmt(r.aireDb, 6), fmt(r.asperezaDb, 6), '  ' + r.verdict,
      ].join(' '));
    }

    // Resumen electrónico vs acústico (el foco del fix de hoy)
    const byGenre = Object.fromEntries(results.filter((r) => r.lufs != null).map((r) => [r.genre, r]));
    const elec = GENRES.filter((g) => ['hardtechno', 'techno', 'dubstep', 'house', 'trance', 'goa', 'psytrance', 'acid', 'industrial', 'gabber', 'hardcore', 'edm', 'minimal', 'dnb', 'drumandbass'].includes(g) && byGenre[g]);
    const acus = GENRES.filter((g) => ['jazz', 'soul', 'blues', 'rock', 'arabic', 'salsa', 'latin', 'funk', 'classical', 'celtic'].includes(g) && byGenre[g]);
    const avgLufs = (list) => list.length ? +(list.reduce((a, g) => a + byGenre[g].lufs, 0) / list.length).toFixed(1) : null;
    const avgRms = (list) => list.length ? +(list.reduce((a, g) => a + byGenre[g].meanDb, 0) / list.length).toFixed(1) : null;
    if (elec.length && acus.length) {
      console.log(`\nLUFS medio (percibido) — electrónico: ${avgLufs(elec)}  |  acústico: ${avgLufs(acus)}  |  hueco: ${(+(avgLufs(acus) - avgLufs(elec)).toFixed(1))} LU`);
      console.log(`meanDb medio (RMS plano) — electrónico: ${avgRms(elec)}  |  acústico: ${avgRms(acus)}  |  hueco: ${(+(avgRms(acus) - avgRms(elec)).toFixed(1))} dB`);
      console.log('(si el hueco LUFS > hueco RMS → el electrónico se PERCIBE más bajo de lo que el RMS sugiere: es balance espectral, no nivel bruto)');
    }

    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, JSON.stringify({ relief: boot.reliefApplied, secs: SECS, genres: GENRES, results }, null, 2));
    console.log(`\nJSON guardado en ${path.relative(repo, OUT)}`);

    await browser.close();
    server.close();
  } catch (e) {
    if (browser) await browser.close().catch(() => {});
    server.close();
    console.error('error:', e.message);
    process.exit(1);
  }
})();
