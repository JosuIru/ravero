#!/usr/bin/env node
/**
 * VARA DE EQUIVALENCIA DEL MOTOR (fase A5 del plan docs/PLAN-MOTOR-LIBRERIA-2026-09-16.md).
 *
 * Pregunta: ¿`window.Motor.componer({genero, semilla, compases})` da EXACTAMENTE la misma
 * canción que el harness de la huella (`clip-midi-fingerprint.js`) para el mismo género y
 * la misma semilla? Si sí, la fachada no cambió una nota y el motor "de librería" es el
 * motor de la web. Si no, o la fachada consume el azar en otro orden, o el bundle dejó
 * fuera algo que el harness sí tenía.
 *
 * Cómo: corre el harness con --out (navegador fresco, hash por género) y después una
 * pasada propia con el MISMO entorno congelado (relojes, analysers, groove aprendido),
 * llamando a Motor.componer en un único page.evaluate síncrono, y compara hash a hash.
 * La semilla por género es la del harness: SEED + índice * 1013904223. Por eso la LISTA
 * de géneros tiene que ser la misma en los dos lados (--genres se pasa igual a ambos).
 *
 * Uso:
 *   node scripts/eval/check-motor.js                       # los géneros por defecto del harness
 *   node scripts/eval/check-motor.js --genres=house,celtic,flamenco --bars=24
 *   node scripts/eval/check-motor.js --completa --contra-app --pagina=dist/motor/motor.html --genres=house,jazz --bars=16
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const PORT = 8172;

function argVal(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
const GENRES_ARG = argVal('genres', '');
const BARS = Math.max(4, Number(argVal('bars', '24')) || 24);
const SEED = Number(argVal('seed', '20260709')) >>> 0;
// --completa: canción entera (bar-loop). El harness no la mide, así que la vara pasa a ser
// DETERMINISMO: dos pasadas en navegadores frescos deben dar el mismo hash por género, y si
// no, el primer punto de control (tirada acumulada por compás) que difiere dice dónde entra
// la entrada viva.
const COMPLETA = process.argv.includes('--completa');
// --pagina=dist/motor/motor.html: medir el BUNDLE del motor (fase A2) en vez de la app entera.
// Mismo entorno, misma semilla: si el hash coincide con el de index.html, el perfil no dejó
// fuera nada que el compositor lea. Ruta relativa a la raíz del repo, que es lo que sirve.
const PAGINA = argVal('pagina', 'index.html');
// --contra-app (con --completa): compone la misma lista en index.html y en --pagina y compara
// hash a hash. Es la vara de la fase B0: "la interfaz no escribe estado del compositor". Cada
// género que diverge es un acoplamiento por cerrar; el espía de pilas (scratchpad) dice dónde.
const CONTRA_APP = process.argv.includes('--contra-app');
const GENEROS_COMPLETA = (argVal('genres', 'house,celtic,flamenco') || '').split(',').map((g) => g.trim().toLowerCase()).filter(Boolean);

// Mismo entorno congelado que el harness. Copiado, no importado: el harness es un script
// que se ejecuta al cargarlo, y duplicar 40 líneas es más barato que refactorizarlo hoy.
const { congelarEntorno } = require('../motor/entorno-reproducible.js');

// NAVEGADOR FRESCO POR GÉNERO. Dentro de una misma instancia, la página anterior deja
// localStorage (el banco de patrones que guarda la composición, el historial de deshacer, los
// canales) y la siguiente lo hereda: la foto de techno tras house difería en state.patternBank,
// undoHistory y channels ANTES de componer, y solo el segundo género de la tanda fallaba. El
// harness lo avisa en su cabecera; aquí costó una tarde re-descubrirlo. localStorage es una
// ENTRADA del motor: quien lo use de verdad (CLI, plugin) arranca de almacenamiento limpio.
// …salvo en modo parrilla: ahí se imita al harness AL PIE DE LA LETRA, y el harness abre UN
// navegador para toda la lista. Su celtic detrás de house hereda el contador de canción y sale
// con otra cara (gavotte 130 en limpio, zortziko 126 heredado): el hash por género del harness
// depende de los géneros ANTERIORES de la lista, no solo del índice de la semilla. Trampa nueva
// para la huella; anotada en el plan.
const lanzarNavegador = () => puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream', '--incognito'],
});

async function pasadaConMotor(generos, pagina = PAGINA) {
  const porGenero = [];
  const navegadorCompartido = COMPLETA ? null : await lanzarNavegador();
  for (let indice = 0; indice < generos.length; indice += 1) {
    const genero = generos[indice];
    const browser = navegadorCompartido || await lanzarNavegador();
    try {
      const page = await browser.newPage();
      await page.evaluateOnNewDocument(congelarEntorno, COMPLETA);
      await page.goto(`http://localhost:${PORT}/${pagina}`, { waitUntil: 'networkidle2', timeout: 90000 });
      const t0 = Date.now();
      await page.waitForFunction(() => window.Motor && window.state && window.refreshAutoDjManagedClipMidi, { timeout: 120000 });
      process.stdout.write(`    ${genero}: app cargada en ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
      await page.evaluate(() => {
        try { window.scheduleModelLoad?.flushNow?.(); } catch (_e) { /* seguir */ }
        try { document.body?.dispatchEvent(new Event('pointerdown', { bubbles: true })); } catch (_e) { /* seguir */ }
      });
      await page.waitForFunction(() => ['MelodyNgramSampler', 'ChordNgramSampler', 'DrumsPositionalSampler', 'BassNgramSampler']
        .map((nombre) => window[nombre])
        .every((s) => !s || typeof s.isReady !== 'function' || s.isReady()), { timeout: 30000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 2500));
      const semilla = (SEED + indice * 1013904223) >>> 0;
      // Bancos del género en caché ANTES de componer: el bootstrap ramifica por isBankCached.
      if (COMPLETA) {
        const preparacion = await page.evaluate((genero) => window.Motor.preparar(genero), genero);
        if (preparacion.faltan.length) process.stdout.write(`    ${genero}: bancos sin cargar tras la espera: ${preparacion.faltan.join(', ')}\n`);
        if (preparacion.bateriaReal !== true) process.stdout.write(`    ${genero}: batería real no cargada (${preparacion.bateriaReal})\n`);
      }
      const resultado = await page.evaluate(({ genero, compases, semilla, completa }) => {
        // FOTO DEL ESTADO antes de componer: un hash por campo de state (y algunos globales
        // vivos). Si dos pasadas divergen, la diferencia entre fotos dice qué entrada viva
        // llegó distinta (carga de bancos, inits diferidos, sesión restaurada…).
        const fnv = (texto) => { let h = 0x811c9dc5; for (let i = 0; i < texto.length; i += 1) { h ^= texto.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); };
        const serializar = (valor) => { try { return JSON.stringify(valor, (clave, v) => (typeof v === 'function' ? '[fn]' : v)) || String(valor); } catch (_e) { return '[no serializable]'; } };
        const foto = {};
        for (const clave of Object.keys(window.state || {})) foto[`state.${clave}`] = fnv(serializar(window.state[clave]));
        foto['arrangement.clips'] = fnv(serializar((window.arrangementState?.clips || []).map((c) => [c.id, c.trackId, c.startBar, c.midiClipId])));
        foto['midiClips'] = fnv(serializar(Object.keys(window.midiClips || {}).sort()));
        foto['bancosCacheados'] = fnv(serializar((window.Motor.bancosDelGenero(genero) || []).map((b) => [b, window.isBankCached?.(b)])));
        foto['bancosCacheadosTodos'] = fnv(serializar(Object.keys(window.INSTRUMENT_REAL_SAMPLER_BANKS || {}).filter((b) => window.isBankCached?.(b)).sort()));
        foto['patternBankSinIds'] = fnv(JSON.stringify(window.state?.patternBank, (k, v) => (/^(id|createdAt|modifiedAt)$/.test(k) ? undefined : v)) || '');
        foto['gobernadorYKnobs'] = fnv(serializar(['AUDIO_ENGINE_LITE', 'ATMOSPHERE_ENABLED', 'DRONE_LAYER', 'MOBILE_DENSITY_RELIEF', '__NGM_AUDIO_TIER_VIVO', 'NGM_AUDIO_TIER', 'AUDIO_ADAPTIVE', '__NGM_REAL_MOBILE', 'FORCE_FULL_QUALITY', 'AUDIO_ENGINE_ULTRALITE'].map((k) => [k, window[k]])));
        foto['gobernadorYKnobs.valores'] = ['AUDIO_ENGINE_LITE', 'ATMOSPHERE_ENABLED', 'MOBILE_DENSITY_RELIEF', '__NGM_AUDIO_TIER_VIVO'].map((k) => `${k}=${window[k]}`).join(' ');
        // Detalle de las tres claves que más veces han salido distintas: por subclave.
        const sinRuido = (v) => JSON.stringify(v, (k, x) => (/^(id|createdAt|modifiedAt|timestamp|at|ts)$/.test(k) ? undefined : (typeof x === 'function' ? '[fn]' : x))) || '';
        for (const pista of Object.keys(window.state?.channels || {})) foto[`channels.${pista}`] = fnv(sinRuido(window.state.channels[pista]));
        for (const pista of Object.keys(window.state?.patternBank || {})) foto[`patternBank.${pista}`] = fnv(sinRuido(window.state.patternBank[pista]));
        for (const pista of ['kick', 'bass', 'theremin']) foto[`channels.${pista}.json`] = sinRuido(window.state?.channels?.[pista]).slice(0, 1200);
        foto['undoHistory.detalle'] = `${(window.state?.undoHistory || []).length} entradas: ${(window.state?.undoHistory || []).slice(-5).map((e) => e && (e.type || e.tipo || e.label || e.name || typeof e)).join(',')}`;
        foto['modelosListos'] = fnv(serializar(['MelodyNgramSampler', 'ChordNgramSampler', 'DrumsPositionalSampler', 'BassNgramSampler'].map((n) => [n, window[n]?.isReady?.()])));
        foto['variationSeeds'] = fnv(serializar([window.ProfessionalSystems?.getVariationManager?.()?.drumEngine?.variationSeed, window.ProfessionalSystems?.getVariationManager?.()?.melodyEngine?.variationSeed]));
        const cancion = window.Motor.componer({ genero, semilla, compases, completa });
        const pistasConNotas = cancion.pistas.filter((p) => p.notas.length);
        return {
          hash: cancion.huella.hash, clips: cancion.huella.clips, notas: cancion.huella.notas,
          tempo: cancion.tempo, cara: cancion.cara, errores: cancion.errores, tiradas: cancion.tiradas,
          puntosDeControl: cancion.puntosDeControl,
          ultimoCompas: Math.max(0, ...cancion.pistas.map((p) => p.inicioCompas)),
          foto,
          filas: cancion.pistas.map((p) => `${p.id}@${p.inicioCompas}#${p.escrita ? 1 : 0}:${p.generador || '-'}:${JSON.stringify(p.notas.map((n) => [n.midi, n.inicio, n.duracion, n.velocidad]))}`),
          pistasDistintas: [...new Set(pistasConNotas.map((p) => p.id))].sort(),
        };
      }, { genero, compases: BARS, semilla, completa: COMPLETA });
      porGenero.push({ genero, ...resultado });
      await page.close();
    } finally {
      if (!navegadorCompartido) await browser.close();
    }
  }
  if (navegadorCompartido) await navegadorCompartido.close();
  return porGenero;
}

async function modoCompleta() {
  const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: repo, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  let primera; let segunda;
  try {
    if (CONTRA_APP) {
      console.log(`  1/2 la APP (index.html), ${BARS} compases…`);
      primera = await pasadaConMotor(GENEROS_COMPLETA, 'index.html');
      console.log(`  2/2 el BUNDLE (${PAGINA})…`);
      segunda = await pasadaConMotor(GENEROS_COMPLETA, PAGINA);
    } else {
      console.log(`  1/2 Motor.componer completa (${BARS} compases)…`);
      primera = await pasadaConMotor(GENEROS_COMPLETA);
      console.log('  2/2 segunda pasada, navegador fresco…');
      segunda = await pasadaConMotor(GENEROS_COMPLETA);
    }
  } finally {
    server.kill('SIGTERM');
  }
  let fallos = 0;
  for (let i = 0; i < primera.length; i += 1) {
    const a = primera[i]; const b = segunda[i];
    const igual = a.hash === b.hash;
    if (!igual) fallos += 1;
    console.log(`  ${igual ? '=' : '≠'} ${a.genero.padEnd(12)} ${a.hash} ${b.hash}  clips ${a.clips}/${b.clips}  notas ${a.notas}/${b.notas}  hasta compás ${a.ultimoCompas}  tempo=${a.tempo} cara=${a.cara || '-'}`);
    console.log(`      pistas: ${a.pistasDistintas.join(', ')}`);
    if (a.errores.length) console.log(`      errores (${a.errores.length}): ${a.errores.slice(0, 3).join(' | ')}`);
    if (!igual) {
      const primerDistinto = a.puntosDeControl.findIndex((pc, k) => pc !== b.puntosDeControl[k]);
      console.log(`      DIVERGE en el punto de control ${primerDistinto}: ${a.puntosDeControl[primerDistinto]} vs ${b.puntosDeControl[primerDistinto]} (anterior: ${a.puntosDeControl[primerDistinto - 1] || '-'})`);
      const camposDistintos = Object.keys({ ...a.foto, ...b.foto }).filter((k) => a.foto[k] !== b.foto[k]);
      console.log(`      FOTO previa: ${camposDistintos.length ? camposDistintos.join(', ') : 'idéntica (la entrada viva no está en state)'}`);
      for (const pista of ['kick', 'bass', 'theremin']) {
        if (a.foto[`channels.${pista}.json`] !== b.foto[`channels.${pista}.json`]) {
          console.log(`      channels.${pista} A: ${a.foto[`channels.${pista}.json`]}\n      channels.${pista} B: ${b.foto[`channels.${pista}.json`]}`);
        }
      }
      const filasB = new Set(b.filas);
      const soloA = a.filas.filter((f) => !filasB.has(f));
      console.log(`      CLIPS DISTINTOS (${soloA.length}): ${[...new Set(soloA.map((f) => f.split('@')[0] + ':' + f.split(':')[1]))].join(', ')}`);
      try { require('fs').writeFileSync(`/tmp/check-motor-diverge-${a.genero}.json`, JSON.stringify({ a: a.filas, b: b.filas }, null, 1)); console.log(`      volcado: /tmp/check-motor-diverge-${a.genero}.json`); } catch (_e) { /* diagnóstico */ }
      for (const fila of soloA.slice(0, 6)) {
        const cabecera = fila.split(':').slice(0, 2).join(':');
        const gemela = b.filas.find((f) => f.startsWith(cabecera.split(':')[0] + ':')) || '(sin gemela en B)';
        console.log(`        A ${fila.slice(0, 160)}`);
        console.log(`        B ${gemela.slice(0, 160)}`);
      }
    }
  }
  const salida = argVal('out', '');
  if (salida) require('fs').writeFileSync(salida, JSON.stringify(primera.map((r) => ({ genero: r.genero, hash: r.hash, clips: r.clips, notas: r.notas, pistas: r.pistasDistintas, filas: r.filas, foto: r.foto })), null, 1));
  if (fallos) { console.log(`\n✗ ${CONTRA_APP ? 'APP ≠ BUNDLE' : 'NO DETERMINISTA'} en ${fallos}/${primera.length} géneros.`); process.exit(1); }
  if (CONTRA_APP) console.log(`\n✓ La app y el bundle (${PAGINA}) componen IDÉNTICO en ${primera.length}/${primera.length} géneros.`);
  else console.log(`\n✓ Canción completa determinista en ${primera.length}/${primera.length} géneros (dos navegadores frescos)${PAGINA !== 'index.html' ? ` — página ${PAGINA}` : ''}.`);
}

(async () => {
  if (COMPLETA) { await modoCompleta(); return; }
  const salidaHarness = path.join(os.tmpdir(), `huella-harness-${process.pid}.json`);
  const argsHarness = [path.join(repo, 'scripts/eval/clip-midi-fingerprint.js'), `--bars=${BARS}`, `--seed=${SEED}`, `--out=${salidaHarness}`];
  if (GENRES_ARG) argsHarness.push(`--genres=${GENRES_ARG}`);
  console.log('  1/2 harness de la huella…');
  const harness = spawnSync('node', argsHarness, { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (harness.status !== 0 || !fs.existsSync(salidaHarness)) {
    console.error(harness.stdout, harness.stderr);
    console.error('✗ El harness no terminó; sin referencia no hay vara.');
    process.exit(1);
  }
  const referencia = JSON.parse(fs.readFileSync(salidaHarness, 'utf8')).porGenero;
  fs.unlinkSync(salidaHarness);
  const generos = referencia.map((r) => r.genre);

  console.log('  2/2 Motor.componer…');
  const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: repo, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  let conMotor;
  try {
    conMotor = await pasadaConMotor(generos);
  } finally {
    server.kill('SIGTERM');
  }

  let iguales = 0;
  const distintos = [];
  for (let i = 0; i < referencia.length; i += 1) {
    const ref = referencia[i];
    const motor = conMotor[i];
    const igual = ref.hash === motor.hash && ref.clips === motor.clips;
    if (igual) iguales += 1; else distintos.push(`${ref.genre}: harness ${ref.hash}/${ref.clips} clips vs Motor ${motor.hash}/${motor.clips} clips${motor.errores.length ? ` (errores: ${motor.errores.join('; ')})` : ''}`);
    console.log(`  ${igual ? '=' : '≠'} ${ref.genre.padEnd(12)} ${ref.hash} ${motor.hash}  clips ${String(ref.clips).padStart(3)}/${String(motor.clips).padStart(3)}  tempo=${motor.tempo} cara=${motor.cara || '-'}`);
  }
  if (distintos.length) {
    console.log(`\n✗ MOTOR ≠ HARNESS en ${distintos.length} de ${referencia.length} géneros:`);
    for (const d of distintos) console.log(`    ${d}`);
    console.log('  O la fachada consume el azar en otro orden que el harness, o algo del entorno difiere. Compara puntosDeControl.');
    process.exit(1);
  }
  console.log(`\n✓ Motor.componer reproduce la huella del harness en ${iguales}/${referencia.length} géneros.`);
})();
