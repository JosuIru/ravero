#!/usr/bin/env node
/**
 * SALUD DE SESIÓN (headless) — los dos huecos reales que señaló la auditoría 07-06:
 *
 *  A) FUGAS PLAY/STOP: tras stop, nada debe seguir creando fuentes de audio, el
 *     máster debe callar (< -55 dB), el transporte debe congelarse, y un play
 *     posterior debe volver a sonar. Caza timers/schedulers colgados y voces zombi.
 *
 *  B) PISTAS MUDAS TRAS CAMBIO DE GÉNERO: para cada género de la lista, tras
 *     aterrizar el cambio deben dispararse voces melódicas Y (si el género tiene
 *     batería) golpes de percusión, con el máster por encima del umbral de silencio.
 *     El instrument-health-guard cura en runtime; esto lo convierte en regresión.
 *
 * Uso:  node scripts/eval/session-health.js [--genres=house,techno,...] [--secs=10]
 *       npm run eval:health
 * Sale != 0 si hay fugas o géneros mudos.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const ROOT = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome-stable';

const argOf = (name, def) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  const idx = process.argv.indexOf(`--${name}`);
  if (hit) return hit.split('=')[1];
  if (idx >= 0 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) return process.argv[idx + 1];
  return def;
};
// Muestra representativa por familias (electrónica/banda/folk/étnico/ambiente).
const GENRES = String(argOf('genres', 'house,techno,acid,psytrance,dark,drumandbass,rock,punk,jazz,celtic,arabic,ingravidez')).split(',').map((s) => s.trim()).filter(Boolean);
const SECS = Math.max(6, Number(argOf('secs', 10)) || 10);
// Géneros sin batería POR DISEÑO: no exigirles percusión.
const SIN_BATERIA = new Set(['ambient', 'classical', 'orchestral', 'cinematic', 'newage', 'ingravidez', 'sueno']);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.png': 'image/png' };
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const abs = path.join(ROOT, rel);
      if (!abs.startsWith(ROOT) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(abs)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(abs).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  let browser;
  let fallos = 0;
  try {
    browser = await puppeteer.launch({
      executablePath: CHROME,
      headless: 'new',
      protocolTimeout: 0,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('  [pageerror]', e.message));
    await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 3500));

    // ── Espías de DISPAROS (antes de arrancar; los de contexto van tras el play,
    // porque window.audioCtx no existe hasta el primer play) ──
    await page.evaluate(() => {
      window.__salud = { fuentesCreadas: 0, disparos: {}, drumWorklet: 0 };
      const oShot = window.triggerInstrumentOneShotAt;
      if (typeof oShot === 'function') {
        window.triggerInstrumentOneShotAt = function (m, t, d, v, opts) {
          const k = (opts && opts.trackId) || 'sin-track';
          window.__salud.disparos[k] = (window.__salud.disparos[k] || 0) + 1;
          return oShot.apply(this, arguments);
        };
      }
      const oWk = window.triggerDrumViaWorklet;
      if (typeof oWk === 'function') {
        window.triggerDrumViaWorklet = function () {
          const r = oWk.apply(this, arguments);
          if (r) window.__salud.drumWorklet += 1;
          return r;
        };
      }
      // Batería REAL por samples (bodhrán celta, darbuka árabe, kit acústico,
      // percusión latina): puentea el worklet — sin esto celta/arabic daban
      // falso MUDO de batería.
      for (const fnDrum of ['triggerRealDrumSample', 'maybeTriggerCelticDrum', 'maybeTriggerArabicDrum', 'maybeTriggerLatinDrum']) {
        const originalDrum = window[fnDrum];
        if (typeof originalDrum !== 'function') continue;
        window[fnDrum] = function () {
          const r = originalDrum.apply(this, arguments);
          if (r) window.__salud.drumWorklet += 1;
          return r;
        };
      }
    });

    // ══ FASE A: FUGAS PLAY/STOP ══
    console.log('FASE A — fugas play/stop…');
    await page.evaluate(() => {
      document.getElementById('playBtn')?.click();
      window.setAutoComposerEnabled?.(true);
    });
    await new Promise((r) => setTimeout(r, 2000));
    // Espías de CONTEXTO (audioCtx ya existe tras el play): fuentes + medidor RMS.
    await page.evaluate(() => {
      const ctx = window.audioCtx;
      for (const metodo of ['createOscillator', 'createBufferSource']) {
        const original = ctx[metodo].bind(ctx);
        ctx[metodo] = function (...args) { window.__salud.fuentesCreadas += 1; return original(...args); };
      }
      const an = ctx.createAnalyser(); an.fftSize = 8192;
      (window.masterOutputGain || window.masterBus).connect(an);
      window.__saludRms = async (ventanas = 6) => {
        const datos = new Float32Array(an.fftSize);
        let rms = 0, total = 0;
        for (let v = 0; v < ventanas; v += 1) {
          an.getFloatTimeDomainData(datos);
          for (let i = 0; i < datos.length; i += 1) { rms += datos[i] * datos[i]; total += 1; }
          await new Promise((r) => setTimeout(r, 350));
        }
        return +(20 * Math.log10(Math.sqrt(rms / total) || 1e-9)).toFixed(1);
      };
    });
    await new Promise((r) => setTimeout(r, 8000));
    const sonandoAntes = await page.evaluate(() => window.__saludRms(4));
    const parada = await page.evaluate(async () => {
      document.getElementById('stopBtn')?.click();
      await new Promise((r) => setTimeout(r, 4000)); // colas de release
      const paso1 = Number(window.state.playbackStepCounter) || 0;
      const base = window.__salud.fuentesCreadas;
      await new Promise((r) => setTimeout(r, 4000)); // ventana de vigilancia post-stop
      return {
        rmsTrasStop: await window.__saludRms(4),
        fuentesTrasStop: window.__salud.fuentesCreadas - base,
        transporteCongelado: (Number(window.state.playbackStepCounter) || 0) === paso1,
        playingFlag: !!window.state.playing,
      };
    });
    const rearranque = await page.evaluate(async () => {
      document.getElementById('playBtn')?.click();
      await new Promise((r) => setTimeout(r, 8000));
      return { rms: await window.__saludRms(4), playing: !!window.state.playing };
    });
    const fugaFuentes = parada.fuentesTrasStop > 4; // tolerancia mínima (colas ya agendadas)
    const fugaSonido = parada.rmsTrasStop > -55;
    const fugaTransporte = !parada.transporteCongelado || parada.playingFlag;
    const rearrancaMal = rearranque.rms < -45 || !rearranque.playing;
    console.log(`  sonando=${sonandoAntes}dB → stop: rms=${parada.rmsTrasStop}dB fuentesNuevas=${parada.fuentesTrasStop} congelado=${parada.transporteCongelado} | re-play: rms=${rearranque.rms}dB`);
    if (fugaFuentes) { console.error('  ✗ FUGA: se siguen creando fuentes de audio tras stop'); fallos += 1; }
    if (fugaSonido) { console.error('  ✗ FUGA: el máster no calla tras stop'); fallos += 1; }
    if (fugaTransporte) { console.error('  ✗ FUGA: el transporte no se congela tras stop'); fallos += 1; }
    if (rearrancaMal) { console.error('  ✗ el re-play tras stop no vuelve a sonar'); fallos += 1; }
    if (!fugaFuentes && !fugaSonido && !fugaTransporte && !rearrancaMal) console.log('  ✓ sin fugas y re-play OK');

    // ══ FASE B: PISTAS MUDAS TRAS CAMBIO DE GÉNERO ══
    console.log(`FASE B — géneros mudos (${GENRES.length} géneros × ${SECS}s)…`);
    for (const genre of GENRES) {
      const medida = await page.evaluate(async (g, secs) => {
        const st = window.state;
        st.autoComposerGenre = g;
        st.autoComposerGenreManualLock = true;
        st.autoComposerLockedGenre = g;
        if (typeof window.applyAutoComposerGenreImmediate === 'function') {
          window.applyAutoComposerGenreImmediate(g, { smoothTransition: false });
        }
        await new Promise((r) => setTimeout(r, 4000)); // settle
        window.__salud.disparos = {};
        window.__salud.drumWorklet = 0;
        const rmsPromesa = window.__saludRms(Math.max(4, Math.round(secs * 1000 / 350) - 2));
        await new Promise((r) => setTimeout(r, secs * 1000));
        const rms = await rmsPromesa;
        const melodicas = Object.entries(window.__salud.disparos)
          .filter(([k]) => !/kick|snare|hihat|clap|perc|tom|cymbal/.test(k));
        return {
          rms,
          disparosMelodicos: melodicas.reduce((a, [, n]) => a + n, 0),
          pistas: Object.keys(window.__salud.disparos).join(','),
          drumWorklet: window.__salud.drumWorklet,
          generoReal: st.autoComposerGenre,
        };
      }, genre, SECS);
      const mudoMaster = medida.rms < -40;
      const mudoMelodia = medida.disparosMelodicos < 3;
      const mudaBateria = !SIN_BATERIA.has(genre) && medida.drumWorklet === 0;
      const veredicto = (mudoMaster || mudoMelodia || mudaBateria) ? '✗ MUDO' : '✓';
      console.log(`  ${String(genre).padEnd(12)} rms=${String(medida.rms).padStart(6)}dB melódicas=${String(medida.disparosMelodicos).padStart(4)} drums=${String(medida.drumWorklet).padStart(4)} ${veredicto}${veredicto !== '✓' ? ` (master:${mudoMaster} melodia:${mudoMelodia} bateria:${mudaBateria}) pistas=[${medida.pistas}]` : ''}`);
      if (veredicto !== '✓') fallos += 1;
    }

    console.log(fallos === 0 ? '\nSALUD DE SESIÓN: PASS' : `\nSALUD DE SESIÓN: FAIL (${fallos} problemas)`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.close();
  }
  process.exit(fallos === 0 ? 0 : 1);
})();
