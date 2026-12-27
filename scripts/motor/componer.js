#!/usr/bin/env node
/**
 * COMPONER DESDE LA LÍNEA DE COMANDOS (fase A4 del plan docs/PLAN-MOTOR-LIBRERIA-2026-09-16.md).
 *
 * Carga la app en Chrome sin ventana, llama a `window.Motor.componer()` y escribe la canción
 * como Standard MIDI File (y, si se pide, como JSON con notas, instrumentos, generador y
 * traza por pista). Es el primer uso del motor fuera de la interfaz y el generador del
 * dataset: una semilla, un género, un archivo.
 *
 * Mientras el motor no sea puro (fase B) necesita un navegador: el compositor toca el DOM y
 * el estado de la app. Por eso va por puppeteer y no por `require`.
 *
 * Uso:
 *   node scripts/motor/componer.js --genero=house --semilla=3 --compases=64 --out=house-3.mid
 *   node scripts/motor/componer.js --genero=flamenco --semilla=7 --out=f.mid --json=f.json
 *   node scripts/motor/componer.js --generos                      # catálogo con rango de tempo
 *   --parrilla   solo la siembra (lo que mide el harness), sin bar-loop
 *   --cara=<nombre>   cara (subestilo) del género; ver --generos
 *   --wav=cancion.wav   máster renderizado offline con los instrumentos de Ravero (faders por compás repuestos)
 *   --stems=carpeta     además, una .wav por stem en esa carpeta (master, drums, music…)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');
const { congelarEntorno } = require('./entorno-reproducible.js');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const PORT = Number(process.env.MOTOR_PORT) || 8174;

function argVal(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
const genero = argVal('genero', '');
const semilla = argVal('semilla', '');
const compases = Math.max(4, Number(argVal('compases', '24')) || 24);
const salidaMidi = argVal('out', '');
const salidaJson = argVal('json', '');
const salidaWav = argVal('wav', '');       // máster renderizado con los instrumentos de Ravero
const carpetaStems = argVal('stems', '');
const soloPista = argVal('solo', '');  // render de UNA pista (diagnóstico): --solo=hihat
const salidaTraza = argVal('traza', '');   // --traza=voces.json: cuenta de disparos por sonido y ganancias del bus (diagnóstico)  // una .wav por stem (master, drums, music, …) en esta carpeta
const cara = argVal('cara', '');
const soloCatalogo = process.argv.includes('--generos');
const completa = !process.argv.includes('--parrilla'); // por defecto la canción entera; --parrilla = solo la siembra

if (!soloCatalogo && (!genero || (!salidaMidi && !salidaWav && !carpetaStems && !salidaJson))) {
  console.error('Uso: node scripts/motor/componer.js --genero=<id> [--cara=<nombre>] [--semilla=N] [--compases=N] [--out=cancion.mid] [--wav=cancion.wav] [--stems=carpeta] [--json=cancion.json]');
  process.exit(2);
}

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: repo, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream', '--incognito'],
    // Un render de 64 compases lentos son minutos de evaluate: el tope por defecto (180 s) no basta.
    protocolTimeout: 30 * 60 * 1000,
  });
  try {
    const page = await browser.newPage();
    // Sin groove aprendido: es una tabla que se carga sin API de readiness y haría que la
    // misma semilla diera hi-hats distintos según llegara antes o después.
    // Entorno reproducible (relojes y medidores congelados, azar de carga sembrado, ids fijos):
    // sin él, la misma semilla da canciones distintas según cuánto tardó en cargar la página
    // (el slew de faders resta Date.now a marcas escritas durante la carga, entre otros).
    await page.evaluateOnNewDocument(congelarEntorno, true);
    // MOTOR_KNOBS='{"USE_TRANSPORT_WORKLET":false}' (env): knobs de window fijados antes de cargar,
    // para experimentos A/B de determinismo o de coste sin tocar código.
    if (process.env.MOTOR_KNOBS) {
      await page.evaluateOnNewDocument((knobs) => { Object.assign(window, knobs); }, JSON.parse(process.env.MOTOR_KNOBS));
    }
    await page.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'networkidle2', timeout: 90000 });
    await page.waitForFunction(() => window.Motor && window.state && window.refreshAutoDjManagedClipMidi, { timeout: 120000 });

    if (soloCatalogo) {
      const catalogo = await page.evaluate(() => window.Motor.generos());
      for (const g of catalogo) {
        console.log(`  ${g.id.padEnd(16)} ${g.tempo ? `${g.tempo.min}-${g.tempo.max} BPM` : ''}  caras: ${(g.caras || []).join(', ') || '—'}`);
      }
      console.log(`${catalogo.length} géneros`);
      return;
    }

    // Los modelos n-gram se cargan en diferido al primer gesto; se fuerzan y se espera,
    // igual que el harness, para que la semilla signifique lo mismo en cada ejecución.
    await page.evaluate(() => {
      try { window.scheduleModelLoad?.flushNow?.(); } catch (_e) { /* seguir */ }
      try { document.body?.dispatchEvent(new Event('pointerdown', { bubbles: true })); } catch (_e) { /* seguir */ }
    });
    await page.waitForFunction(() => ['MelodyNgramSampler', 'ChordNgramSampler', 'DrumsPositionalSampler', 'BassNgramSampler']
      .map((nombre) => window[nombre])
      .every((s) => !s || typeof s.isReady !== 'function' || s.isReady()), { timeout: 30000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 2000));

    if (salidaTraza) await page.evaluate(fs.readFileSync(path.join(__dirname, 'traza-voces.js'), 'utf8'));
    const preparacion = await page.evaluate((genero) => window.Motor.preparar(genero), genero);
    if (salidaTraza) await page.evaluate(() => { window.__trazaVoces.armarTrampas(); window.__trazaVoces.marca('tras preparar'); });
    if (preparacion.faltan.length) console.log(`  aviso: bancos sin cargar tras la espera: ${preparacion.faltan.join(', ')}`);
    if (preparacion.bateriaReal !== true) console.log(`  aviso: batería real no cargada (${preparacion.bateriaReal})`);
    const resultado = await page.evaluate(async ({ genero, semilla, compases, completa, cara, quiereWav, quiereStems, soloPista }) => {
      const peticion = { genero, compases, completa };
      if (semilla !== '') peticion.semilla = Number(semilla);
      if (cara) peticion.cara = cara;
      const marcar = (etiqueta) => { try { window.__trazaVoces && window.__trazaVoces.marca(etiqueta); } catch (_e) { /* sin traza */ } };
      marcar('antes de componer');
      const cancion = window.Motor.componer(peticion);
      marcar('tras componer');
      const blob = window.Motor.aMidi();
      const bytes = blob ? Array.from(new Uint8Array(await blob.arrayBuffer())) : null;
      // RENDER OFFLINE (wav/stems): la canción tal cual (componer:false) con los faders grabados,
      // sin descarga (download:false) y conservando los buffers, que Node pide uno a uno.
      let render = null;
      if (quiereWav && typeof window.exportarCancionOffline === 'function' && typeof window.audioBufferToWav === 'function') {
        window.state.playing = false;
        // El entorno se congeló para COMPONER reproducible (relojes, currentTime, medidores); el
        // render los necesita VIVOS: con currentTime clavado el secuenciador apila las notas.
        if (typeof window.__descongelarEntorno === 'function') window.__descongelarEntorno();
        marcar('tras descongelar');
        // AZAR DEL RENDER RESEMBRADO: las voces tiran dados (humanize, detune, pan, punto de
        // entrada) y antes del render también los tiran las cargas asíncronas de bancos (un
        // backoff con Math.random en sampler-bank-loading), en un orden que depende del tiempo.
        // Con un PRNG propio sembrado justo aquí, lo que pasó antes no mueve el wav.
        // …y se siembra JUSTO ANTES del bucle de pasos (gancho antesDeComponer del export), no
        // antes de llamar al export: entre medias el export mide el retardo del máster y
        // reconstruye el grafo con `await`s, y en esos huecos los temporizadores vivos tiraban un
        // número variable de dados → el humanize del primer golpe salía distinto (0,738 / 0,7346).
        const sembrarAzarDelRender = () => {
          let estadoAzar = ((Number(cancion.semilla) || 0) ^ 0x2545F491) >>> 0;
          Math.random = function azarDelRender() {
            estadoAzar |= 0; estadoAzar = (estadoAzar + 0x6D2B79F5) | 0;
            let t = Math.imul(estadoAzar ^ (estadoAzar >>> 15), 1 | estadoAzar);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
          };
        };
        const segundos = Math.max(5, Math.ceil(cancion.compases * 4 * (60 / (Number(cancion.tempo) || 120))) + 2);
        const informe = await window.exportarCancionOffline({ segundos, stems: quiereStems, componer: false, download: false, conservarBuffers: true, fadersPorCompas: cancion.fadersPorCompas, antesDelGrafo: () => { marcar('antesDelGrafo'); sembrarAzarDelRender(); }, antesDeComponer: () => { marcar('antesDeComponer'); sembrarAzarDelRender(); }, soloPista });
        if (informe && informe.error) render = { error: informe.error };
        else {
          window.__renderMotor = informe.archivos || [];
          render = { segundos, archivos: window.__renderMotor.map((a) => ({ clave: a.clave, pico: a.pico, rms: a.rms, mudo: a.mudo })) };
        }
      }
      // La traza completa puede llevar referencias grandes; para el JSON basta con lo serializable.
      const pistas = cancion.pistas.map((p) => ({
        id: p.id, inicioCompas: p.inicioCompas, escrita: p.escrita, instrumento: p.instrumento,
        generador: p.generador, notas: p.notas,
      }));
      return { cancion: { ...cancion, pistas, puntosDeControl: undefined }, bytes, render };
    }, { genero, semilla, compases, completa, cara, quiereWav: Boolean(salidaWav || carpetaStems), quiereStems: Boolean(carpetaStems), soloPista });

    if (salidaMidi) {
      if (!resultado.bytes) { console.error('✗ El escritor MIDI no devolvió nada (¿arrangement vacío?). Errores:', resultado.cancion.errores); process.exit(1); }
      fs.writeFileSync(salidaMidi, Buffer.from(resultado.bytes));
    }
    if (resultado.render) {
      if (resultado.render.error) { console.error('✗ Render offline:', resultado.render.error); process.exit(1); }
      for (let indice = 0; indice < resultado.render.archivos.length; indice += 1) {
        const archivo = resultado.render.archivos[indice];
        const base64 = await page.evaluate(async (i) => {
          const a = window.__renderMotor[i];
          const wav = window.audioBufferToWav(a.buffer);
          // audioBufferToWav devuelve un Blob (o un ArrayBuffer según versión): bytes en ambos casos.
          const bytesWav = new Uint8Array(wav instanceof Blob ? await wav.arrayBuffer() : (wav instanceof ArrayBuffer ? wav : (wav.buffer || wav)));
          let s = '';
          for (let k = 0; k < bytesWav.length; k += 0x8000) s += String.fromCharCode.apply(null, bytesWav.subarray(k, k + 0x8000));
          return btoa(s);
        }, indice);
        const datos = Buffer.from(base64, 'base64');
        if (archivo.clave === 'master' && salidaWav) fs.writeFileSync(salidaWav, datos);
        if (carpetaStems) { fs.mkdirSync(carpetaStems, { recursive: true }); fs.writeFileSync(path.join(carpetaStems, `${archivo.clave}.wav`), datos); }
        console.log(`  wav ${archivo.clave.padEnd(8)} pico ${Number(archivo.pico).toFixed(2)} rms ${Number(archivo.rms).toFixed(3)}${archivo.mudo ? ' MUDO' : ''} (${(datos.length / 1048576).toFixed(1)} MB, ${resultado.render.segundos} s)`);
      }
    }
    if (salidaTraza) fs.writeFileSync(salidaTraza, JSON.stringify(await page.evaluate(() => window.__trazaVoces.volcar()), null, 1));
    if (salidaJson) fs.writeFileSync(salidaJson, JSON.stringify(resultado.cancion, null, 1));
    const c = resultado.cancion;
    const pistasEscritas = c.pistas.filter((p) => p.escrita).length;
    console.log(`✓ ${salidaMidi || salidaWav || carpetaStems || salidaJson}: ${c.genero} · cara ${c.cara || '-'} · ${c.tempo} BPM · escala ${c.escala || '-'} · ${c.huella.clips} clips (${pistasEscritas} escritos) · ${c.huella.notas} notas · huella ${c.huella.hash}${c.semilla !== null ? ` · semilla ${c.semilla}` : ''}`);
    if (c.errores.length) console.log(`  avisos (${c.errores.length}): ${c.errores.slice(0, 3).join(' | ')}`);
    if (salidaJson) console.log(`  JSON: ${salidaJson}`);
  } finally {
    await browser.close();
    server.kill('SIGTERM');
  }
})().catch((error) => { console.error('✗', error.message); process.exit(1); });
