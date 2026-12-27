#!/usr/bin/env node
/**
 * SONDA DE LOS RELOJES DE CANCIÓN — ¿dónde acaba la canción según cada uno?
 * ============================================================================
 * eval:ficha (2026-09-07, 144 canciones) midió que la cadencia final V→I cae en los compases
 * 60-61 de 63 en classical/orchestral/cinematic y en 62-63 en pop/trance; que los clips del
 * compás 62 ya llevan sección 'Intro' del contexto de arreglo; y que la fase macro pasa a
 * 'intro' en el 63. Tres relojes a ±1 compás en la frontera. Antes de tocar ninguno de los
 * tres archivos (apply-macro-structure, chord-moment, get-context-for-step) esta sonda los
 * LEE A LA VEZ, compás a compás, con el motor real en Chrome headless — el mismo camino
 * que scripts/validate/autodj-browser-snapshot.js (playbackStepCounter + runAutoComposerBar).
 *
 * Por compás publica: fase macro · compás en canción / total (run-bar) · ciclo efectivo y
 * compás final absoluto (apply-macro) · nº de canción · sección de banda · sección del
 * contexto de arreglo · offset de chord-moment · offset de acorde de banda · raíz del
 * acorde de arreglo (grado sobre la tónica).
 *
 * Uso:  node scripts/eval/sonda-relojes-de-cancion.js [--genres pop,classical] [--bars 70] [--desde 56]
 * NO correr mientras se escucha en directo (Chrome headless).
 */
'use strict';
const { spawn } = require('child_process');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const GENEROS = String(arg('genres', 'pop,classical,trance,house')).split(',').map((s) => s.trim()).filter(Boolean);
const BARS = Number(arg('bars', 70));
const DESDE = Number(arg('desde', 56));
const PUERTO = Number(arg('port', 8179));

function esperarHttp(url, ms = 20000) {
  return new Promise((res, rej) => {
    const t0 = Date.now();
    (function intenta() {
      http.get(url, (r) => { r.resume(); res(); }).on('error', () => (Date.now() - t0 > ms ? rej(new Error('dev-server no responde')) : setTimeout(intenta, 250)));
    })();
  });
}

async function sondear(page, genre, bars) {
  return page.evaluate(async ({ genre, bars }) => {
    const STEPS = window.STEPS || 16;
    window.AUTODJ_DJ_BLEND = false;
    window.pickNextAutoComposerGenre = () => genre;
    if (typeof window.setAutoComposerGenre === 'function') window.setAutoComposerGenre(genre, { apply: 'immediate' });
    else window.state.autoComposerGenre = genre;
    Object.assign(window.state, {
      autoComposerPendingGenre: null, autoComposerGenreManualLock: true, autoComposerLockedGenre: genre,
      autoComposerEnabled: true, autoComposerSongwriterMode: true, autoComposerSongLengthBars: 64,
      autoComposerLongFormBars: 64, playing: true, playbackStepCounter: 0,
    });
    try { window.setAutoComposerEnabled?.(true); } catch (_e) {}
    try { window.applyAutoComposerGenreImmediate?.(genre); } catch (_e) {}
    try { window.ensureAutoDjHandsFreeState?.({ forceSeed: true, seedBars: 64 }); } catch (_e) {}
    try { window.ensureAutoDjArrangementSeed?.({ bars: 64 }); } catch (_e) {}
    const filas = [];
    const pc = (midi) => {
      const ton = Number(window.state.autoComposerPhraseRoot);
      return Number.isFinite(midi) && Number.isFinite(ton) ? (((Math.round(midi) - ton) % 12) + 12) % 12 : null;
    };
    for (let bar = 0; bar < bars; bar += 1) {
      window.state.autoComposerGenre = genre; window.state.autoComposerPendingGenre = null; window.state.playing = true;
      window.state.playbackStepCounter = bar * STEPS;
      // Como en directo: el secuenciador publica el paso del compás ANTES de componerlo
      // (run-sequencer-step). El arnés de snapshots lo publica después, vía maintenance, y
      // eso hacía que el replantado del reloj macro en la frontera fuera un compás por detrás
      // (artefacto del arnés, no del motor — medido con esta sonda).
      window.state.autoComposerTransportAbsoluteStep = bar * STEPS;
      try { window.runAutoComposerBar?.(); } catch (_e) {}
      try { window.runAutoDjBarMaintenance?.(bar); } catch (_e) {}
      if (bar % 4 === 0) { try { window.refreshAutoDjMelodicClipsUnified?.(); } catch (_e) {} }
      const st = window.state;
      let seccionBanda = null, seccionArreglo = null, offBanda = null, offMomento = null, raizArreglo = null;
      try { seccionBanda = window.getBandCurrentSection?.(genre, bar)?.section ?? null; } catch (_e) {}
      try { const ctx = window.getArrangementContextForStep?.(bar * STEPS); seccionArreglo = ctx?.section?.name ?? ctx?.sectionName ?? (ctx?.plan?.sections?.[ctx.sectionIndex]?.name) ?? null; } catch (_e) {}
      try { offMomento = window.chordMomentOffsetAtBar?.(bar) ?? null; } catch (_e) {}
      try { const bc = window.BandComposer || window._autoDjBandComposer; offBanda = bc?.getBandChordOffsetForBar?.(genre, bar) ?? null; } catch (_e) {}
      try { const tri = window.getArrangementDiatonicChord?.(bar); raizArreglo = Array.isArray(tri) ? pc(tri[0]) : null; } catch (_e) {}
      filas.push({
        bar,
        fase: st.autoComposerMacroPhase || null,
        enCancion: st.autoComposerBarEnCancion ?? null,
        songBars: st.autoComposerSongBars ?? null,
        cicloEfectivo: st.autoComposerEffectiveCycleBars ?? null,
        finAbs: st.autoComposerCycleEndBarAbs ?? null,
        cancion: st.autoComposerSongCounter ?? null,
        inicioCancionBar: Number.isFinite(Number(st.autoComposerSongStartStep)) ? Math.floor(Number(st.autoComposerSongStartStep) / STEPS) : null,
        seccionBanda, seccionArreglo, offMomento, offBanda, raizArreglo,
      });
    }
    return { tonica: window.state.autoComposerPhraseRoot, filas };
  }, { genre, bars });
}

(async () => {
  const srv = spawn('python3', ['scripts/dev-server-nocache.py', String(PUERTO)], { cwd: RAIZ, stdio: 'ignore' });
  let navegador = null;
  try {
    await esperarHttp(`http://127.0.0.1:${PUERTO}/index.html`);
    navegador = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'] });
    const salida = {};
    for (const genre of GENEROS) {
      const page = await navegador.newPage();
      await page.setBypassServiceWorker(true);
      await page.goto(`http://127.0.0.1:${PUERTO}/index.html`, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForFunction(() => typeof window.runAutoComposerBar === 'function' && window.state, { timeout: 60000 });
      const r = await sondear(page, genre, BARS);
      salida[genre] = r;
      console.log(`\n${genre.toUpperCase()}  tónica midi ${r.tonica}`);
      console.log('  bar  fase      enCanc/total  ciclo  finAbs  canc  inicio | sec.banda   sec.arreglo   momento  offBanda  raízArr');
      for (const f of r.filas) {
        if (f.bar < DESDE) continue;
        console.log(`  ${String(f.bar).padStart(3)}  ${String(f.fase).padEnd(8)}  ${String(f.enCancion).padStart(5)}/${String(f.songBars).padEnd(5)}  ${String(f.cicloEfectivo).padStart(5)}  ${String(f.finAbs).padStart(6)}  ${String(f.cancion).padStart(4)}  ${String(f.inicioCancionBar).padStart(6)} | ${String(f.seccionBanda).padEnd(11)} ${String(f.seccionArreglo).padEnd(13)} ${String(f.offMomento).padStart(7)}  ${String(f.offBanda).padStart(8)}  ${String(f.raizArreglo).padStart(7)}`);
      }
      await page.close();
    }
    const fs = require('fs'); fs.mkdirSync(path.join(RAIZ, 'reportes'), { recursive: true });
    fs.writeFileSync(path.join(RAIZ, 'reportes', 'sonda-relojes-de-cancion.json'), JSON.stringify(salida, null, 1));
    console.log('\n  JSON: reportes/sonda-relojes-de-cancion.json');
  } catch (e) { console.error('ERROR', e && e.message); process.exitCode = 1; }
  finally { if (navegador) await navegador.close(); srv.kill(); }
})();
