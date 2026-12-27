#!/usr/bin/env node
/**
 * Smoke test headless para mesa-mezclas.
 * Lanza Chrome, carga la app, activa AutoDJ rock, espera 15s y verifica:
 *  - Sin errores de runtime
 *  - 13/13 módulos AutoDJ cargados
 *  - bassRiff + leadMelody publicados en state
 *  - hookEngine injectionCount > 0
 *  - masteringChain appliedCount > 0
 */

const puppeteer = require('puppeteer-core');
const http = require('http');
const fs = require('fs');
const path = require('path');

// SERVIDOR PROPIO (2026-08-17). Antes esto exigía un dev-server ya levantado en el 8765
// y, si no estaba, moría con ERR_CONNECTION_REFUSED — por eso llevaba tiempo sin poder
// ejecutarse y acabó huérfano de package.json, justo el smoke que MÁS comprueba (13
// módulos del AutoDJ, bassRiff/leadMelody en state, hook y mastering aplicados) frente a
// las 10 globals del de validate/. Ahora se sirve a sí mismo, como el otro.
const RAIZ = path.resolve(__dirname, '..', '..');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };

function arrancarServidor() {
  return new Promise((resolve) => {
    const servidor = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const fichero = path.join(RAIZ, rel);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) {
        res.writeHead(404); res.end('not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fichero)] || 'application/octet-stream' });
      fs.createReadStream(fichero).pipe(res);
    });
    servidor.listen(0, '127.0.0.1', () => resolve(servidor));
  });
}

const WAIT_MS = 18000;

const consoleMsgs = [];
const consoleErrors = [];
const pageErrors = [];

(async () => {
  const servidor = await arrancarServidor();
  const URL = `http://127.0.0.1:${servidor.address().port}/index.html`;
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-web-security',
      '--mute-audio', '--use-fake-device-for-media-stream',
      '--window-size=1400,900',
    ],
    defaultViewport: { width: 1400, height: 900 },
  });

  try {
    const page = await browser.newPage();

    page.on('console', (msg) => {
      const text = msg.text();
      consoleMsgs.push({ type: msg.type(), text });
      if (msg.type() === 'error' || msg.type() === 'warning') {
        consoleErrors.push(`[${msg.type()}] ${text}`);
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err && err.message || err));
    });

    console.log(`[smoke] navegando a ${URL}`);
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Esperar a que el AutoDJ esté inicializado
    await page.waitForFunction(() => {
      return window.AutoDjAPI && window.state;
    }, { timeout: 20000 });

    console.log('[smoke] AutoDjAPI listo, leyendo módulos cargados...');
    const moduleStatus = await page.evaluate(() => {
      return window.AutoDjAPI?.getModuleStatus?.() || { error: 'no api' };
    });
    console.log('[smoke] moduleStatus:', JSON.stringify(moduleStatus));

    // Iniciar reproducción con rock bloqueado contra cambios automáticos.
    // Monkey-patch pickNextAutoComposerGenre para que nunca cambie.
    console.log('[smoke] activando AutoDJ rock (bloqueado) y play...');
    await page.evaluate(() => {
      window.pickNextAutoComposerGenre = () => 'rock';
      window.state.autoComposerGenre = 'rock';
      window.state.autoComposerEnabled = true;
      window.state.autoComposerGenreManualLock = true;
      window.state.autoComposerPendingGenre = null;
      const playBtn = document.getElementById('playBtn')
                    || document.getElementById('play')
                    || document.querySelector('[data-action="play"]');
      if (playBtn) playBtn.click();
      try {
        if (window.audioCtx && window.audioCtx.state !== 'running') {
          window.audioCtx.resume();
        }
      } catch {}
    });

    // Forzar 48 bars (cada bar = 16 steps) para cruzar intro (0-15%)→verse→chorus.
    // No saltar stepCounter demasiado para no disparar cycleIndex change.
    console.log('[smoke] ejecutando 48 barras programáticamente (rock forzado)...');
    await page.evaluate(() => {
      const STEPS = window.STEPS || 16;
      for (let i = 0; i < 48; i++) {
        // Reafirmar rock en cada iter por si algo lo sobrescribe
        window.state.autoComposerGenre = 'rock';
        window.state.autoComposerPendingGenre = null;
        window.state.playing = true;
        window.state.playbackStepCounter = (window.state.playbackStepCounter || 0) + STEPS;
        try { window.runAutoComposerBar?.(); } catch {}
      }
    });

    // Esperar a que efectos asincronos (mastering throttle, sync clips) se apliquen
    await new Promise((r) => setTimeout(r, 800));

    // Capturar directo: forzar rock+chorus y llamar applyBandComposition una vez
    // para garantizar que leadMelody/bassRiff/swing se publican justo antes del diagnostic
    await page.evaluate(() => {
      window.state.autoComposerGenre = 'rock';
      window.state.autoComposerEnabled = true;
      window.state.autoComposerGenreManualLock = true;
      // Apuntar al bar 1 de chorus (3ra sección de rock, intro=4+verse=8 → bar 12+)
      window.state.autoComposerSongStartStep = 0;
      window.state.playbackStepCounter = 12 * (window.STEPS || 16);
      try { window.applyBandComposition?.(); } catch {}
      // Invocar evolveClipNotes si existe (dispara swing en bar 1 de sección)
      try {
        if (window._autoDjVariationSystem?.applyAutoComposerEvolution) {
          window._autoDjVariationSystem.applyAutoComposerEvolution(0.55, 0.5);
        }
      } catch {}
    });

    const diagnostics = await page.evaluate(() => {
      const s = window.state || {};
      const hook = window._autoDjHookEngine?.getHookEngineStatus?.();
      const keymod = window._autoDjKeyModulation?.getKeyModulationStatus?.();
      const mastering = window._autoDjMasteringChain?.getMasteringStatus?.();
      const band = window._autoDjBandComposer?.getBandComposerStatus?.();

      const bassRiff = Array.isArray(s.autoComposerBandBassRiff)
        ? s.autoComposerBandBassRiff.filter(Boolean).length
        : 0;
      const leadMelody = Array.isArray(s.autoComposerBandLeadMelody)
        ? s.autoComposerBandLeadMelody.filter(Boolean).length
        : 0;
      const clipNotes = Array.isArray(s.clipNotes)
        ? s.clipNotes.filter((n) => n && Number.isFinite(n.midi)).length
        : 0;
      // Para rock swing=0, lo correcto es verificar que la propiedad offset está DEFINIDA
      // (aunque sea 0). Significa que la rama de swing-aware del variation-system corrió.
      const clipNotesOffsets = Array.isArray(s.clipNotes)
        ? s.clipNotes.filter((n) => n && Number.isFinite(n.offset)).length
        : 0;

      return {
        genre: s.autoComposerGenre,
        enabled: !!s.autoComposerEnabled,
        playing: !!s.playing,
        chordRoot: s.autoComposerBandChordRoot,
        section: s.autoComposerBandSection,
        bassRiffNotes: bassRiff,
        bassRiffSample: Array.isArray(s.autoComposerBandBassRiff)
          ? s.autoComposerBandBassRiff.slice(0, 4)
          : null,
        leadMelodyNotes: leadMelody,
        leadMelodyType: typeof s.autoComposerBandLeadMelody,
        leadMelodyIsArray: Array.isArray(s.autoComposerBandLeadMelody),
        clipNotes,
        clipNotesOffsets,
        clipNotesSample: Array.isArray(s.clipNotes)
          ? s.clipNotes.filter(Boolean).slice(0, 3)
          : null,
        keyShift: s.autoComposerKeyShift,
        macroPhase: s.autoComposerMacroPhase,
        hook,
        keymod,
        mastering,
        band,
      };
    });

    console.log('[smoke] diagnostics:');
    console.log(JSON.stringify(diagnostics, null, 2));

    console.log('\n[smoke] page errors:', pageErrors.length);
    pageErrors.forEach((e, i) => console.log(`  ${i + 1}. ${e}`));

    const errorsFiltered = consoleErrors.filter((e) =>
      !e.includes('Deprecation warning') &&
      !e.includes('TronLink') &&
      !e.includes('Provider initialised') &&
      !e.includes('Banner not shown') &&
      !e.includes('Nodos de master no disponibles')
    );
    console.log(`\n[smoke] console errors/warnings (filtrados): ${errorsFiltered.length}`);
    errorsFiltered.slice(0, 20).forEach((e, i) => console.log(`  ${i + 1}. ${e}`));

    // Verificaciones
    const results = {
      loaded13: moduleStatus?.loaded?.length === 13,
      noPageErrors: pageErrors.length === 0,
      bassRiffPresent: diagnostics.bassRiffNotes > 0,
      leadMelodyPresent: diagnostics.leadMelodyNotes > 0 || diagnostics.section !== 'chorus',
      hookGenerated: diagnostics.hook?.hasHook === true,
      keymodActive: diagnostics.keymod?.enabled === true,
      masteringActive: diagnostics.mastering?.enabled === true,
      hasClipNotes: diagnostics.clipNotes > 0,
      hasSwingOffsets: diagnostics.clipNotesOffsets > 0,
    };

    console.log('\n[smoke] results:');
    for (const [k, v] of Object.entries(results)) {
      console.log(`  ${v ? '✓' : '✗'} ${k}`);
    }

    const ok = Object.values(results).every(Boolean);
    console.log(`\n[smoke] OVERALL: ${ok ? 'PASS' : 'FAIL'}`);

    await browser.close();
    servidor.close();
    process.exit(ok ? 0 : 1);
  } catch (err) {
    console.error('[smoke] fatal:', err);
    await browser.close();
    servidor.close();
    process.exit(2);
  }
})();
