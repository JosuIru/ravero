#!/usr/bin/env node
/**
 * DEMOS DE LA LANDING — que suene RAVERO, no un oscilador de juguete.
 * ============================================================================
 * Auditoría 2026-08-31: la landing tiene su propio motor de audio en el HTML,
 * hecho de `createOscillator` a pelo, con su tempo y su filtro. Funciona, pero
 * no tiene NINGUNA relación con el motor real: el visitante oye pitidos y se va
 * creyendo que eso es el producto. La landing vendía 13 géneros electrónicos
 * cuando hay 67 con idioma propio, y encima sonaba a ninguno de ellos.
 *
 * Esto renderiza clips CORTOS con el motor de verdad (el mismo camino que el
 * export offline del usuario: `exportarCancionOffline`, que monta la cadena
 * entera sobre un OfflineAudioContext) y los deja en assets/demos/*.ogg para
 * que los botones de la landing los reproduzcan.
 *
 * NO se inventa nada por el camino: es el motor real, con su mezcla, su máster
 * y su dramaturgia. Si un género suena mal aquí, suena mal en la app.
 *
 * ⚠️ NO LO CORRAS MIENTRAS ESCUCHAS EN DIRECTO. Levanta un Chrome headless que
 * renderiza a toda velocidad y le roba CPU al AudioContext del directo — es la
 * causa de dropouts que ya se ha cazado varias veces en este proyecto. Córrelo
 * cuando no estés oyendo nada.
 *
 * Uso:
 *   node scripts/build/render-demos-landing.js              # los 8 de la landing
 *   node scripts/build/render-demos-landing.js techno jazz  # solo esos
 *   SEGUNDOS=20 node scripts/build/render-demos-landing.js  # clips de 20 s (por defecto 30)
 *   RENDER_SEGUNDOS=120 node …                              # más canción donde buscar el mejor trozo (por defecto 90)
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const SEGUNDOS = Math.max(4, Math.min(30, Number(process.env.SEGUNDOS) || 30));
// EL MEJOR TROZO, NO EL PRINCIPIO (2026-10-28). Los clips eran los primeros SEGUNDOS de la
// canción: casi siempre la intro, lo más vacío que hace el motor. Ahora se renderiza más canción
// (RENDER_SEGUNDOS) y se publica la ventana de SEGUNDOS con más energía, con fundidos.
const RENDER_SEGUNDOS = Math.max(SEGUNDOS, Math.min(180, Number(process.env.RENDER_SEGUNDOS) || 90));
const FUNDIDO_ENTRADA_S = 1;
const FUNDIDO_SALIDA_S = 2.5;

/** Inicio (s) de la ventana de `duracionVentana` segundos con más energía media del WAV. */
function inicioDelMejorTrozo(wav, duracionVentana) {
  const MUESTRAS_POR_SEGUNDO = 8000;
  const crudo = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', String(MUESTRAS_POR_SEGUNDO),
    '-f', 'f32le', '-'], { maxBuffer: 256 * 1024 * 1024 });
  const muestras = new Float32Array(crudo.buffer, crudo.byteOffset, Math.floor(crudo.length / 4));
  const energiaPorSegundo = [];
  for (let inicio = 0; inicio + MUESTRAS_POR_SEGUNDO <= muestras.length; inicio += MUESTRAS_POR_SEGUNDO) {
    let suma = 0;
    for (let indice = inicio; indice < inicio + MUESTRAS_POR_SEGUNDO; indice++) suma += muestras[indice] * muestras[indice];
    energiaPorSegundo.push(suma / MUESTRAS_POR_SEGUNDO);
  }
  const ventana = Math.min(duracionVentana, energiaPorSegundo.length);
  let mejorInicio = 0;
  let mejorEnergia = -1;
  for (let inicio = 0; inicio + ventana <= energiaPorSegundo.length; inicio++) {
    let energia = 0;
    for (let segundo = inicio; segundo < inicio + ventana; segundo++) energia += energiaPorSegundo[segundo];
    if (energia > mejorEnergia) { mejorEnergia = energia; mejorInicio = inicio; }
  }
  return mejorInicio;
}
const DESTINO = path.join(RAIZ, 'assets', 'demos');

// Los ocho de los botones de la landing. El orden importa: es el que se ve.
// Cada uno representa una FAMILIA distinta — enseñar ocho electrónicos era
// justamente el problema que esto viene a arreglar.
const DEMOS = [
  { clave: 'techno',     etiqueta: 'Techno' },
  { clave: 'drumandbass', etiqueta: 'Drum & Bass' },
  { clave: 'celtic',     etiqueta: 'Atlántica' },
  { clave: 'flamenco',   etiqueta: 'Flamenco' },
  { clave: 'arabic',     etiqueta: 'Maqam árabe' },
  { clave: 'balkan',     etiqueta: 'Balcánico' },
  { clave: 'orchestral', etiqueta: 'Orquestal' },
  { clave: 'jazz',       etiqueta: 'Jazz' },
];

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };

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

function esperar(ms) { return new Promise((r) => setTimeout(r, ms)); }

// Espera a que Chrome termine de escribir el .wav (la descarga aparece primero
// como .crdownload). Sin esto, ffmpeg leería un archivo a medias.
async function esperarDescarga(carpeta, yaVistos, tiempoMaxMs = 120000) {
  const t0 = Date.now();
  while (Date.now() - t0 < tiempoMaxMs) {
    const nuevos = fs.readdirSync(carpeta)
      .filter((f) => f.toLowerCase().endsWith('.wav') && !yaVistos.has(f));
    if (nuevos.length) {
      const completo = path.join(carpeta, nuevos[0]);
      const antes = fs.statSync(completo).size;
      await esperar(400);
      if (fs.statSync(completo).size === antes && antes > 1024) return completo;
    }
    await esperar(400);
  }
  return null;
}

(async () => {
  const pedidos = process.argv.slice(2).map((s) => s.toLowerCase());
  const lista = pedidos.length ? DEMOS.filter((d) => pedidos.includes(d.clave)) : DEMOS;
  if (!lista.length) {
    console.error('Ninguna clave conocida. Disponibles: ' + DEMOS.map((d) => d.clave).join(', '));
    process.exit(1);
  }

  fs.mkdirSync(DESTINO, { recursive: true });
  const descargas = fs.mkdtempSync(path.join(os.tmpdir(), 'ravero-demos-'));
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador = null;
  const resultados = [];

  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new',
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
      // 90 s de canción con nice tardan más que los 180 s por defecto de puppeteer.
      protocolTimeout: 30 * 60 * 1000,
    });
    const pagina = await navegador.newPage();
    pagina.on('pageerror', (e) => console.error('  [página]', e.message));
    const cdp = await pagina.target().createCDPSession();
    await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: descargas });

    console.log(`RENDER DE DEMOS — ${lista.length} género(s) × ${RENDER_SEGUNDOS}s de canción → el mejor trozo de ${SEGUNDOS}s, motor real\n`);
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 90000 });
    await esperar(5000);   // que terminen de cargar bancos y subsistemas

    for (const demo of lista) {
      const yaVistos = new Set(fs.readdirSync(descargas));
      process.stdout.write(`  ${demo.etiqueta.padEnd(14)} `);

      // El camino REAL del usuario. download:true para que Chrome escriba el WAV:
      // el informe que devuelve la función no incluye el AudioBuffer (solo pico/rms),
      // así que la descarga es la única vía de sacar las muestras sin tocar el motor.
      const informe = await pagina.evaluate(async (genero, segundos) => {
        if (typeof window.exportarCancionOffline !== 'function') {
          return { error: 'exportarCancionOffline no está expuesta' };
        }
        try {
          return await window.exportarCancionOffline({
            genero, segundos, stems: false, download: true, restaurarDirecto: false,
          });
        } catch (e) { return { error: String((e && e.message) || e) }; }
      }, demo.clave, RENDER_SEGUNDOS);

      if (!informe || informe.error) {
        console.log(`✗ ${informe ? informe.error : 'sin respuesta'}`);
        resultados.push({ ...demo, ok: false, motivo: informe ? informe.error : 'sin respuesta' });
        continue;
      }
      const master = (informe.archivos || [])[0] || {};
      if (master.mudo || !(Number(master.rms) > 1e-4)) {
        // Un demo mudo es peor que no tener demo: se publicaría un botón que no suena.
        console.log(`✗ MUDO (rms ${Number(master.rms || 0).toExponential(2)})`);
        resultados.push({ ...demo, ok: false, motivo: 'render mudo' });
        continue;
      }

      const wav = await esperarDescarga(descargas, yaVistos);
      if (!wav) {
        console.log('✗ la descarga del WAV no llegó');
        resultados.push({ ...demo, ok: false, motivo: 'descarga perdida' });
        continue;
      }

      // A ogg Vorbis: la landing carga 8 clips y un WAV de 10s son ~1,7 MB cada uno.
      //
      // Y NIVELADOS A LA MISMA SONORIDAD (EBU R128, −16 LUFS). Medido en la primera
      // tanda: el volumen medio iba de −11,4 dB en drum & bass a −31,0 dB en jazz, casi
      // 20 dB de diferencia. En la app eso puede ser correcto —un jazz no pega como un
      // D&B—, pero en la landing significa que el visitante pulsa un botón, no oye nada,
      // sube el volumen, pulsa el siguiente y le revienta la cara. La nivelación es de
      // ESCAPARATE y solo afecta a estos clips: no toca la mezcla del motor.
      const ogg = path.join(DESTINO, `${demo.clave}.ogg`);
      const inicioTrozo = inicioDelMejorTrozo(wav, SEGUNDOS);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(inicioTrozo), '-t', String(SEGUNDOS), '-i', wav,
        '-af', `afade=t=in:d=${FUNDIDO_ENTRADA_S},afade=t=out:st=${SEGUNDOS - FUNDIDO_SALIDA_S}:d=${FUNDIDO_SALIDA_S},loudnorm=I=-16:TP=-1.5:LRA=11`,
        '-ac', '2', '-c:a', 'libvorbis', '-qscale:a', '4', ogg]);
      process.stdout.write(`trozo ${inicioTrozo}-${inicioTrozo + SEGUNDOS} s · `);
      fs.unlinkSync(wav);
      const kb = Math.round(fs.statSync(ogg).size / 1024);
      console.log(`✓ rms ${Number(master.rms).toFixed(4)} · pico ${Number(master.pico).toFixed(3)} · ${kb} KB`);
      resultados.push({ ...demo, ok: true, kb, rms: Number(master.rms) });
    }

    await navegador.close();
  } catch (e) {
    if (navegador) { try { await navegador.close(); } catch (_e) {} }
    servidor.close();
    console.error('\n  ✗ error del arnés:', e.message);
    process.exit(1);
  }
  servidor.close();
  try { fs.rmSync(descargas, { recursive: true, force: true }); } catch (_e) {}

  // El índice le dice a la landing QUÉ hay: sin él tendría que adivinar por 404s.
  // SE CONSTRUYE MIRANDO EL DISCO, no la tanda: renderizar un solo género para
  // rehacerlo (`... render-demos-landing.js jazz`) borraba del índice los siete
  // que ya estaban en la carpeta y los dejaba mudos en la landing sin tocarlos.
  const buenos = resultados.filter((r) => r.ok);
  const enDisco = DEMOS.filter((d) => fs.existsSync(path.join(DESTINO, `${d.clave}.ogg`)));
  if (enDisco.length) {
    fs.writeFileSync(path.join(DESTINO, 'index.json'), JSON.stringify({
      generado: new Date().toISOString(),
      segundos: SEGUNDOS,
      demos: enDisco.map((d) => ({ clave: d.clave, etiqueta: d.etiqueta, archivo: `${d.clave}.ogg` })),
    }, null, 2) + '\n');
    console.log(`  índice: ${enDisco.length} demo(s) en assets/demos/ (${enDisco.map((d) => d.clave).join(', ')})`);
  }

  const fallos = resultados.filter((r) => !r.ok);
  console.log(`\n  ${buenos.length}/${resultados.length} demos renderizados en assets/demos/`);
  if (fallos.length) {
    for (const f of fallos) console.log(`    ✗ ${f.clave}: ${f.motivo}`);
    process.exit(1);
  }
  console.log('  Ahora: node scripts/build-web-bundle.js para llevarlos al deploy.');
})();
