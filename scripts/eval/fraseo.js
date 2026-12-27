#!/usr/bin/env node
/**
 * LA VARA DEL FRASEO — ¿por qué suena arcaico? (2026-09-08)
 * EN PARTE SUSTITUIDA (2026-09-22): la rigidez por PISTA está en el lector `fraseo` del arnés (misma
 * fórmula, sin Chrome propio, dentro de `npm run radiografia`). Esta sigue siendo la única que la
 * desglosa por GENERADOR, con ligados y slides.
 * ============================================================================
 * El usuario: "el nuestro ha de ser más moderno y fluido, pero las composiciones y fraseos suenan
 * más arcaicos". Antes de tocar diez generadores a ciegas, esta vara lee de los clips escritos
 * (con su firma de generador) las cinco cosas que separan una frase de secuenciador de 1985 de
 * una frase moderna:
 *   1. REJILLA   — % de ataques en tiempo fuerte (paso múltiplo de 4) y en el 1 del compás.
 *   2. ANTICIPOS — % de notas que arrancan en los dos últimos pasos del compás y cruzan la barra.
 *   3. ACENTO    — velocity con FORMA (media en tiempos fuertes vs débiles) frente a RUIDO (desviación
 *                  una vez quitada la media de cada posición métrica). Jitter alto + acento nulo = máquina.
 *   4. DURACIÓN  — coeficiente de variación de las duraciones (todo igual = arcaico) y % de ligados
 *                  (la nota llega hasta la siguiente o la pisa).
 *   5. EVOLUCIÓN — % de compases idénticos al anterior (célula clonada) frente a mutados o distintos.
 * Índice de RIGIDEZ 0-100 por generador (más alto = más arcaico), con las cinco piezas a la vista.
 *
 * Uso: node scripts/eval/fraseo.js --genres=synthwave,acid,house --bars=96 [--port=8123]
 * Requiere el dev-server ya sirviendo en el puerto (por defecto 8123) y Chrome en /usr/bin/google-chrome.
 * Es una SONDA HEADLESS: no correrla mientras el usuario escucha (docs/TESTING.md).
 */
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', 'node_modules', 'puppeteer-core'));

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)=(.*)$/); return m ? [m[1], m[2]] : [a.replace(/^--/, ''), true]; }));
const GENRES = String(args.genres || 'synthwave,acid,house,techno,trance,minimal').split(',').map((s) => s.trim()).filter(Boolean);
const BARS = Math.max(32, Number(args.bars) || 96);
const PORT = Number(args.port) || 8123;

function medirNotas(notas, STEPS) {
  const n = notas.length;
  if (!n) return null;
  const pos = (x) => ((Math.round(x.startStep) % STEPS) + STEPS) % STEPS;
  const enTiempo = notas.filter((x) => pos(x) % 4 === 0).length / n;
  const enUno = notas.filter((x) => pos(x) === 0).length / n;
  // Anticipo = nota que arranca en los dos últimos pasos del compás y LLEGA a la barra (la
  // normalización de clips recorta la ligadura justo en la barra, así que 'toca' vale como 'cruza').
  // Se excluyen los compases con ≥ 10 ataques (arpegios/charles: ahí el paso 14 es rejilla, no anticipo).
  const ataquesPorCompas = new Map();
  for (const x of notas) { const c = Math.floor(Math.round(x.startStep) / STEPS); ataquesPorCompas.set(c, (ataquesPorCompas.get(c) || 0) + 1); }
  const anticipos = notas.filter((x) => { const c = Math.floor(Math.round(x.startStep) / STEPS); return pos(x) >= STEPS - 2 && (ataquesPorCompas.get(c) || 0) < 10 && (Math.round(x.startStep) + Math.max(1, Math.round(x.durationSteps || x.duration || 1))) >= (c + 1) * STEPS; }).length / n;
  const vel = notas.map((x) => Number(x.velocity) || 0);
  const media = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1);
  const velFuerte = media(notas.filter((x) => pos(x) % 4 === 0).map((x) => Number(x.velocity) || 0));
  const velDebil = media(notas.filter((x) => pos(x) % 4 !== 0).map((x) => Number(x.velocity) || 0));
  const nFuerte = notas.filter((x) => pos(x) % 4 === 0).length;
  const acento = (velDebil > 0 && nFuerte >= n * 0.1 && nFuerte <= n * 0.9) ? velFuerte / velDebil : 1;
  // jitter: desviación de la velocity una vez quitada la media de su posición métrica
  const porPos = new Map();
  for (const x of notas) { const p = pos(x); if (!porPos.has(p)) porPos.set(p, []); porPos.get(p).push(Number(x.velocity) || 0); }
  let sq = 0;
  for (const x of notas) { const m = media(porPos.get(pos(x))); sq += (Number(x.velocity) - m) ** 2; }
  const jitter = Math.sqrt(sq / n);
  const durs = notas.map((x) => Math.max(1, Math.round(x.durationSteps || x.duration || 1)));
  const mDur = media(durs); const cvDur = mDur ? Math.sqrt(media(durs.map((d) => (d - mDur) ** 2))) / mDur : 0;
  const ord = notas.slice().sort((a, b) => a.startStep - b.startStep);
  let ligados = 0; let slides = 0;
  for (let i = 0; i < ord.length - 1; i += 1) {
    const fin = Math.round(ord[i].startStep) + Math.max(1, Math.round(ord[i].durationSteps || ord[i].duration || 1));
    if (Math.round(ord[i + 1].startStep) > Math.round(ord[i].startStep) && fin >= Math.round(ord[i + 1].startStep)) ligados += 1;
    if (ord[i + 1].slideFromMidi !== undefined || ord[i + 1].slide || ord[i + 1].glide) slides += 1;
  }
  // evolución: compases idénticos al anterior (misma huella de pasos+alturas)
  const porCompas = new Map();
  for (const x of ord) { const c = Math.floor(Math.round(x.startStep) / STEPS); if (!porCompas.has(c)) porCompas.set(c, []); porCompas.get(c).push(pos(x) + ':' + Math.round(x.pitch)); }
  const compases = [...porCompas.keys()].sort((a, b) => a - b);
  let identicos = 0; let comparables = 0;
  for (let i = 1; i < compases.length; i += 1) {
    if (compases[i] !== compases[i - 1] + 1) continue;
    comparables += 1;
    const a = porCompas.get(compases[i - 1]).slice().sort().join('|'); const b = porCompas.get(compases[i]).slice().sort().join('|');
    if (a === b) identicos += 1;
  }
  const clonados = comparables ? identicos / comparables : 0;
  // RIGIDEZ 0-100: cinco piezas, 20 puntos cada una
  const r1 = 20 * Math.max(0, Math.min(1, (enTiempo - 0.5) / 0.5));          // >50 % en tiempo fuerte suma
  const r2 = 20 * Math.max(0, Math.min(1, 1 - anticipos / 0.12));            // 12 % de anticipos = 0 rigidez
  const r3 = 20 * Math.max(0, Math.min(1, (jitter / 12) * 0.5 + Math.max(0, 1.15 - acento) / 0.15 * 0.5));   // ruido sin forma
  const r4 = 20 * Math.max(0, Math.min(1, 1 - cvDur / 0.6));                 // duraciones iguales
  const r5 = 20 * Math.max(0, Math.min(1, clonados));                        // clonado exacto
  return { n, enTiempo, enUno, anticipos, acento, jitter, cvDur, ligados: ord.length > 1 ? ligados / (ord.length - 1) : 0, slides: ord.length > 1 ? slides / (ord.length - 1) : 0, clonados, rigidez: Math.round(r1 + r2 + r3 + r4 + r5), piezas: [r1, r2, r3, r4, r5].map((v) => Math.round(v)) };
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--mute-audio', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const porGenerador = new Map();   // clave → { generador, genero, pista, notas[] }
  for (const genre of GENRES) {
    const page = await browser.newPage();
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e.message || e)));
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForFunction(() => window.state && window.ensureAutoDjArrangementSeed && window.runAutoComposerBar, { timeout: 45000 });
    const recogido = await page.evaluate((g, bars) => {
      const STEPS = window.STEPS || 16;
      window.setAutoComposerGenre(g, { apply: 'immediate' });
      Object.assign(window.state, { autoComposerEnabled: true, autoComposerSongwriterMode: true, playing: true, playbackStepCounter: 0 });
      try { window.setAutoComposerEnabled(true); } catch (e) {} try { window.applyAutoComposerGenreImmediate(g); } catch (e) {}
      try { window.ensureAutoDjHandsFreeState({ forceSeed: true, seedBars: 64 }); } catch (e) {} try { window.ensureAutoDjArrangementSeed({ bars: 64 }); } catch (e) {}
      const vistos = new Map();   // midiClipId+modifiedAt → snapshot
      const foto = () => {
        for (const [id, mc] of Object.entries(window.midiClips || {})) {
          if (!mc || !Array.isArray(mc.notes) || !mc.notes.length) continue;
          const tr = mc.__compositionTrace || {};
          const clave = id;   // última versión de cada clip (las reescrituras no duplican compases)
          const desplaz = (Number.isFinite(Number(tr.startBar)) ? Number(tr.startBar) : 0) * STEPS;
          vistos.set(clave, { generador: String(tr.generator || '?').split(',')[0], pista: String(tr.trackId || '?'), notas: mc.notes.map((n) => ({ startStep: (Number(n.startStep) || 0) + desplaz, durationSteps: n.durationSteps ?? n.duration, velocity: n.velocity, pitch: n.pitch, slideFromMidi: n.slideFromMidi, slide: n.slide, glide: n.glide })) });
        }
      };
      for (let b = 0; b < bars; b += 1) {
        // EL TRANSPORTE DA LA VUELTA (2026-09-08): el arreglo vive en 0..loopEnd (64) y el cabezal
        // vuelve al principio; el reloj musical (transporte absoluto) sigue creciendo. Sin el módulo,
        // a partir del compás ~80 no había clips y la vara contaba 'sin clip 50 %' de fantasma.
        const LOOP = Math.max(8, Number(window.arrangementState && window.arrangementState.loopEnd) || Number(window.state.autoComposerEffectiveCycleBars) || 64);
        const bLoop = b % LOOP;
        window.state.playing = true; window.state.autoComposerTransportAbsoluteStep = b * STEPS; window.state.playbackStepCounter = bLoop * STEPS;
        try { window.runAutoComposerBar(); } catch (e) {} try { window.runAutoDjBarMaintenance?.(bLoop); } catch (e) {}
        if (b % 4 === 0) { try { window.refreshAutoDjMelodicClipsUnified(); } catch (e) {} }
        if (b % 2 === 1) foto();
      }
      foto();
      return { clips: [...vistos.values()], STEPS, genero: window.state.autoComposerGenre };
    }, genre, BARS);
    for (const c of recogido.clips) {
      if (/^(kick|snare|hihat|clap|perc|tom|fx)$/.test(c.pista)) continue;
      const clave = `${genre}·${c.pista}·${c.generador}`;
      if (!porGenerador.has(clave)) porGenerador.set(clave, { genero: genre, pista: c.pista, generador: c.generador, notas: [], clips: 0 });
      const e = porGenerador.get(clave); e.clips += 1;
      for (const n of c.notas) e.notas.push(n);
    }
    const bloqueantes = errores.filter((e) => !/AudioContext|autoplay|user gesture/i.test(e));
    console.error(`[fraseo] ${genre}: ${recogido.clips.length} clips · ${bloqueantes.length} errores de página`);
    await page.close();
  }
  await browser.close();

  const filas = [];
  for (const e of porGenerador.values()) {
    if (e.notas.length < 24) continue;
    const m = medirNotas(e.notas, 16);
    if (m) filas.push({ ...e, ...m });
  }
  filas.sort((a, b) => b.rigidez - a.rigidez);
  const pct = (v) => (Math.round(v * 100) + '%').padStart(5);
  console.log(`\nLA VARA DEL FRASEO — ${GENRES.join(', ')} × ${BARS} compases · ${filas.length} generadores con ≥24 notas`);
  console.log('RIGIDEZ 0-100 (alto = arcaico) · piezas [rejilla · sin anticipos · acento/ruido · duraciones iguales · clonado]\n');
  console.log('rig  género      pista        generador                       notas  fuerte  en1  antic  acento  jitter  cvDur  ligado slide  clon');
  for (const f of filas) {
    console.log(`${String(f.rigidez).padStart(3)}  ${f.genero.padEnd(10)}  ${f.pista.padEnd(11)}  ${f.generador.slice(0, 30).padEnd(30)}  ${String(f.n).padStart(5)}  ${pct(f.enTiempo)} ${pct(f.enUno)} ${pct(f.anticipos)}  ${f.acento.toFixed(2).padStart(6)}  ${f.jitter.toFixed(1).padStart(6)}  ${f.cvDur.toFixed(2).padStart(5)}  ${pct(f.ligados)} ${pct(f.slides)} ${pct(f.clonados)}   [${f.piezas.join(' ')}]`);
  }
  // resumen por género
  console.log('\nPOR GÉNERO (media ponderada por notas):');
  for (const g of GENRES) {
    const fs = filas.filter((f) => f.genero === g); const tot = fs.reduce((a, f) => a + f.n, 0);
    if (!tot) continue;
    const w = (k) => fs.reduce((a, f) => a + f[k] * f.n, 0) / tot;
    console.log(`  ${g.padEnd(10)} rigidez ${Math.round(w('rigidez'))} · fuerte ${pct(w('enTiempo'))} · anticipos ${pct(w('anticipos'))} · acento ${w('acento').toFixed(2)} · jitter ${w('jitter').toFixed(1)} · cvDur ${w('cvDur').toFixed(2)} · ligado ${pct(w('ligados'))} · clonado ${pct(w('clonados'))}`);
  }
  console.log('\nLectura: rejilla > 70 % y anticipos < 3 % = todo en la casilla · acento ≈ 1,00 con jitter > 8 = velocity al azar · cvDur < 0,25 = todas las notas iguales · clonado > 60 % = bucle literal.');
})().catch((e) => { console.error(e); process.exit(1); });
