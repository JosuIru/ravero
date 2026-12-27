#!/usr/bin/env node
/**
 * LOS METALES DEL MANDO, CONTRA EL RAVERO REAL (2026-11-19).
 * ==========================================================
 * Como mando-vascos-contra-ravero-real.js: Chrome headless con el Ravero de verdad → relé real → un mando falso. Se
 * mide la salida del máster (no se oye: --mute-audio): dice que SUENAN, que caen a tiempo y que callan, no que suenen
 * BIEN; eso es cosa de oído.
 *   1. Al abrir los metales («preparar») se cargan las grabaciones de trompeta, saxo y trombón.
 *   2. LA SECCIÓN — golpe y caída suenan con las cuatro voces grabadas; la subida crece y corta; lo que no existe no suena.
 *   3. EL LARGO — suena mientras se recuerda, se liga al acorde nuevo, calla al soltar y solo si el móvil se calla.
 *   4. LA TROMPETA — su nota, los pistones, la sordina, el vibrato; calla al soltar y sola.
 *   5. CON LA CANCIÓN — los golpes en su semicorchea, la subida acaba en un 1, el pánico lo calla todo.
 *
 * Uso:  node scripts/validate/mando-metales-contra-ravero-real.js   (npm run validate:mando:metales)
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');
const WebSocketCliente = require('ws');

const repo = path.resolve(__dirname, '..', '..');
const RUTA_RELE = path.resolve(repo, '..', 'mando-ravero', 'rele', 'rele.js');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const PUERTO_RELE = Number(process.env.PUERTO_RELE || 8199);
const MIME = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac',
  '.png': 'image/png', '.svg': 'image/svg+xml',
};
const PICO_QUE_SUENA = 0.01;

let fallos = 0;
function comprobar(condicion, mensaje) {
  if (condicion) console.log('  OK  ' + mensaje);
  else { console.error('  FALLA  ' + mensaje); fallos += 1; }
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function esperarHasta(condicion, ms, paso = 50) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (await condicion()) return true;
    await esperar(paso);
  }
  return Boolean(await condicion());
}

function arrancarServidor() {
  const servidor = http.createServer((req, res) => {
    let rel = decodeURIComponent(req.url.split('?')[0]);
    if (rel === '/') rel = '/index.html';
    const archivo = path.join(repo, rel);
    if (!archivo.startsWith(repo) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
      res.writeHead(404); res.end(); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(archivo)] || 'application/octet-stream' });
    fs.createReadStream(archivo).pipe(res);
  });
  return new Promise((r) => servidor.listen(0, '127.0.0.1', () => r(servidor)));
}

function abrirMando() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocketCliente('ws://127.0.0.1:' + PUERTO_RELE);
    const recibidos = [];
    const cliente = {
      ws, recibidos,
      mandar: (mensaje) => ws.send(JSON.stringify(Object.assign({ v: 1 }, mensaje))),
      ultimo: (tipo, filtro) => recibidos.filter((m) => m.tipo === tipo && (!filtro || filtro(m))).pop() || null,
      cerrar: () => { try { ws.close(); } catch (_e) {} },
    };
    ws.on('message', (buf) => { try { recibidos.push(JSON.parse(buf.toString())); } catch (_e) {} });
    ws.on('error', reject);
    ws.on('open', () => {
      ws.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'mando', nombre: 'sonda-metales' }));
      resolve(cliente);
    });
  });
}

(async () => {
  const servidor = await arrancarServidor();
  const puertoWeb = servidor.address().port;
  const rele = spawn('node', [RUTA_RELE, String(PUERTO_RELE), '--sin-token'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let logRele = '';
  rele.stdout.on('data', (d) => { logRele += d.toString(); });
  rele.stderr.on('data', (d) => { logRele += d.toString(); });

  let navegador = null;
  let mando = null;
  try {
    comprobar(await esperarHasta(() => logRele.includes('Relé del mando en'), 6000), 'el relé real arranca');
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new', protocolTimeout: 0,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio',
        '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
    });
    const pagina = await navegador.newPage();
    const erroresPagina = [];
    pagina.on('pageerror', (e) => erroresPagina.push(e.message));
    await pagina.goto('http://127.0.0.1:' + puertoWeb + '/index.html?mando=ws://127.0.0.1:' + PUERTO_RELE, { waitUntil: 'networkidle2', timeout: 60000 });
    await esperar(3000);
    comprobar(await esperarHasta(() => logRele.includes('+ ravero conectado'), 6000), 'el Ravero real abre su socket contra el relé');
    mando = await abrirMando();
    await esperarHasta(() => logRele.includes('+ mando conectado'), 6000);

    let fallosVistos = await pagina.evaluate(() => (window.RedDeFallos ? window.RedDeFallos.fallos().length : 0));
    let erroresVistos = 0;
    const sinFallos = async (mensaje) => {
      const todos = await pagina.evaluate(() => (window.RedDeFallos ? window.RedDeFallos.fallos().map((f) => String(f.contexto || '') + ': ' + String((f.error && f.error.message) || f.mensaje || f.error || '')) : []));
      const nuevos = todos.slice(fallosVistos).concat(erroresPagina.slice(erroresVistos));
      fallosVistos = todos.length;
      erroresVistos = erroresPagina.length;
      comprobar(nuevos.length === 0, mensaje + (nuevos.length ? ' — ' + nuevos.slice(0, 3).join(' | ') : ''));
    };

    mando.mandar({ tipo: 'disparo', efecto: 'zap', t: 1000 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => Boolean(window.audioCtx) && window.audioCtx.state === 'running'), 4000), 'el audio despierta');
    const capacidades = await pagina.evaluate(() => Object.keys(window.MandoMovil.extensiones));
    comprobar(capacidades.includes('metales'), 'Ravero dice que sabe tocar los metales (capacidades)');
    await pagina.evaluate(() => {
      const ctx = window.audioCtx;
      const analizador = ctx.createAnalyser();
      analizador.fftSize = 8192;
      analizador.smoothingTimeConstant = 0;   // cada lectura del espectro, la de ahora (la sordina se mide justo tras ponerla)
      window.masterBus.connect(analizador);
      const datos = new Float32Array(analizador.fftSize);
      const sonda = { pico: 0, analizador };
      setInterval(() => {
        analizador.getFloatTimeDomainData(datos);
        for (const valor of datos) sonda.pico = Math.max(sonda.pico, Math.abs(valor));
      }, 20);
      window.__sondaMetales = sonda;
    });
    const pico = () => pagina.evaluate(() => { const valor = window.__sondaMetales.pico; window.__sondaMetales.pico = 0; return valor; });
    // Las esperas que miden un final, con el reloj de AUDIO: el de la pared se desfasa del de Chrome headless (medido: más de un segundo).
    const ahoraEnAudio = () => pagina.evaluate(() => window.audioCtx.currentTime);
    const hastaElAudio = (segundos) => esperarHasta(() => pagina.evaluate((s) => window.audioCtx.currentTime >= s, segundos), 8000, 10);
    /** El pico entre `desde` y `hasta` segundos de audio después de ahora (lo de antes de `desde` se descarta). */
    const picoDentroDe = async (desde, hasta) => {
      const ahora = await ahoraEnAudio();
      await hastaElAudio(ahora + desde);
      await pico();
      await hastaElAudio(ahora + hasta);
      return pico();
    };
    const frecuenciaMasFuerte = (desde, hasta) => pagina.evaluate((d, h) => {
      const analizador = window.__sondaMetales.analizador;
      const bins = new Float32Array(analizador.frequencyBinCount);
      analizador.getFloatFrequencyData(bins);
      const anchura = window.audioCtx.sampleRate / analizador.fftSize;
      let mejor = -1;
      for (let i = Math.floor(d / anchura); i <= Math.ceil(h / anchura); i += 1) if (mejor < 0 || bins[i] > bins[mejor]) mejor = i;
      return mejor * anchura;
    }, desde, hasta);
    /** La energía (dB) por debajo de `hz` respecto al pico del espectro: la sordina se come los graves. */
    const gravesRelativos = (hz) => pagina.evaluate((corte) => {
      const analizador = window.__sondaMetales.analizador;
      const bins = new Float32Array(analizador.frequencyBinCount);
      analizador.getFloatFrequencyData(bins);
      const anchura = window.audioCtx.sampleRate / analizador.fftSize;
      return Math.max(...bins.slice(Math.round(200 / anchura), Math.round(corte / anchura))) - Math.max(...bins);
    }, hz);
    await esperar(800);
    await pico();

    console.log('LAS GRABACIONES:');
    mando.mandar({ tipo: 'metales', instrumento: 'preparar' });
    const bancos = ['trumpet', 'trumpet-stac', 'sax', 'sax-stac', 'trombone'];
    const cargados = await esperarHasta(() => pagina.evaluate((b) => b.every((banco) => isBankCached(banco)), bancos), 30000);
    const faltan = await pagina.evaluate((b) => b.filter((banco) => !isBankCached(banco)), bancos);
    comprobar(cargados, 'al abrir los metales se cargan trompeta, saxo y trombón' + (faltan.length ? ' — faltan: ' + faltan.join(', ') : ''));
    await sinFallos('sin excepciones al preparar');

    const voces = [{ instrumento: 'trompeta', nota: 72 }, { instrumento: 'saxo', nota: 67 }, { instrumento: 'saxo', nota: 64 }, { instrumento: 'trombon', nota: 48 }];
    let reloj = 2000;
    const figura = async (nombre, espera = 500, extra = {}) => {
      await pico();
      reloj += 900;
      mando.mandar(Object.assign({ tipo: 'metales', instrumento: 'seccion', figura: nombre, voces, velocidad: 0.9, t: reloj, retraso: 30 }, extra));
      await esperar(espera);
      return pico();
    };

    console.log('LA SECCIÓN, SIN MÚSICA:');
    const antes = await pagina.evaluate(() => ({ figuras: window.MandoMovil.metales.figuras(), grabadas: window.MandoMovil.metales.grabadas() }));
    const golpe = await figura('golpe');
    comprobar(golpe > PICO_QUE_SUENA && golpe < 1, 'el 💥 golpe suena sin saturar (pico ' + golpe.toFixed(3) + ')');
    const caida = await figura('caida', 700);
    const momentoDeLaCaida = await pagina.evaluate(() => window.MandoMovil.metales.__ultimos().momento);
    comprobar(caida > PICO_QUE_SUENA && caida < 1, 'la 🍂 caída suena sin saturar (pico ' + caida.toFixed(3) + ')');
    const despues = await pagina.evaluate(() => ({ figuras: window.MandoMovil.metales.figuras(), grabadas: window.MandoMovil.metales.grabadas() }));
    comprobar(despues.figuras === antes.figuras + 2 && despues.grabadas === antes.grabadas + 8, 'las dos figuras, con sus cuatro voces grabadas (' + (despues.grabadas - antes.grabadas) + ' notas grabadas)');
    await picoDentroDe(0.6, 0.7);   // que acabe la caída
    // Sin música, la subida dura un compás al último tempo: empieza flojita, crece y corta al acabar.
    reloj += 900;
    mando.mandar({ tipo: 'metales', instrumento: 'seccion', figura: 'subida', voces, velocidad: 0.9, t: reloj, retraso: 30 });
    await esperarHasta(() => pagina.evaluate((r) => window.MandoMovil.metales.__ultimos().momento !== r, momentoDeLaCaida), 2000, 10);
    const empiezaLaSubida = await pagina.evaluate(() => window.MandoMovil.metales.__ultimos().momento);
    await hastaElAudio(empiezaLaSubida);
    await pico();
    await hastaElAudio(empiezaLaSubida + 0.25);
    const alEmpezar = await pico();
    const finDeLaSubida = await pagina.evaluate(() => window.MandoMovil.metales.__ultimos().finDeLaSubida);
    await hastaElAudio(finDeLaSubida - 0.35);
    await pico();
    await hastaElAudio(finDeLaSubida - 0.02);
    const alFinal = await pico();
    await hastaElAudio(finDeLaSubida + 0.4);
    await pico();
    await hastaElAudio(finDeLaSubida + 0.7);
    const trasLaSubida = await pico();
    comprobar(alFinal > PICO_QUE_SUENA && alFinal > alEmpezar * 3, 'la 🌊 subida crece (' + alEmpezar.toFixed(3) + ' → ' + alFinal.toFixed(3) + ')');
    comprobar(trasLaSubida < PICO_QUE_SUENA, 'y corta al llegar al 1 (pico después ' + trasLaSubida.toFixed(4) + ')');
    const invalidas = await pagina.evaluate(() => window.MandoMovil.metales.figuras());
    mando.mandar({ tipo: 'metales', instrumento: 'seccion', figura: 'trino', voces, velocidad: 1 });
    mando.mandar({ tipo: 'metales', instrumento: 'seccion', figura: 'golpe', voces: [], velocidad: 1 });
    mando.mandar({ tipo: 'metales', instrumento: 'seccion', figura: 'golpe', voces: [{ instrumento: 'tuba', nota: 40 }, { instrumento: 'trompeta', nota: 300 }], velocidad: 1 });
    mando.mandar({ tipo: 'metales', instrumento: 'bombo', figura: 'golpe', voces, velocidad: 1 });
    await esperar(300);
    comprobar(await pagina.evaluate((n) => window.MandoMovil.metales.figuras() === n, invalidas), 'una figura, un instrumento o unas notas que no existen no suenan');
    await sinFallos('sin excepciones en la sección');

    console.log('EL LARGO:');
    await pico();
    for (let vez = 0; vez < 4; vez += 1) {
      mando.mandar({ tipo: 'metales', instrumento: 'seccion', figura: 'largo', on: true, voces, velocidad: 0.8, t: reloj += 10, retraso: 30 });
      await esperar(300);
    }
    const largo = await pico();
    comprobar(largo > PICO_QUE_SUENA && largo < 1 && await pagina.evaluate(() => window.MandoMovil.metales.sonando().largos === 1), 'el ✊ largo suena mientras el móvil lo recuerda (pico ' + largo.toFixed(3) + ')');
    const enFa = [{ instrumento: 'trompeta', nota: 72 }, { instrumento: 'saxo', nota: 69 }, { instrumento: 'saxo', nota: 65 }, { instrumento: 'trombon', nota: 53 }];
    for (let vez = 0; vez < 3; vez += 1) {
      mando.mandar({ tipo: 'metales', instrumento: 'seccion', figura: 'largo', on: true, voces: enFa, velocidad: 0.8 });
      await esperar(300);
    }
    const graveDeFa = await frecuenciaMasFuerte(160, 190);
    comprobar(Math.abs(graveDeFa - 174.6) < 6, 'al cambiar de acorde se liga: el trombón ya da el Fa3 (' + graveDeFa.toFixed(0) + ' Hz)');
    mando.mandar({ tipo: 'metales', instrumento: 'seccion', figura: 'largo', on: false });
    const trasElLargo = await picoDentroDe(0.55, 0.85);
    comprobar(trasElLargo < PICO_QUE_SUENA && await pagina.evaluate(() => window.MandoMovil.metales.sonando().largos === 0), 'al soltar calla (pico ' + trasElLargo.toFixed(4) + ')');
    mando.mandar({ tipo: 'metales', instrumento: 'seccion', figura: 'largo', on: true, voces, velocidad: 0.8 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.metales.sonando().largos === 0), 2500), 'y si el móvil deja de recordarlo, calla solo');
    await sinFallos('sin excepciones en el largo');

    console.log('LA TROMPETA:');
    const soplar = async (nota, nivel, extra = {}) => {
      for (let vez = 0; vez < 4; vez += 1) {
        mando.mandar(Object.assign({ tipo: 'metales', instrumento: 'trompeta', on: true, nota, nivel, sordina: false, vibrato: 0 }, extra));
        await esperar(200);
      }
    };
    await pico();
    await soplar(72, 0.8);
    const trompeta = await pico();
    comprobar(trompeta > PICO_QUE_SUENA && trompeta < 1, 'la trompeta suena sin saturar (pico ' + trompeta.toFixed(3) + ')');
    const doDeLaTrompeta = await frecuenciaMasFuerte(480, 570);
    comprobar(Math.abs(doDeLaTrompeta - 523.3) < 10, 'y da su nota: Do5 (' + doDeLaTrompeta.toFixed(0) + ' Hz)');
    await soplar(74, 0.8);
    const reDeLaTrompeta = await frecuenciaMasFuerte(550, 620);
    comprobar(Math.abs(reDeLaTrompeta - 587.3) < 10, 'cambia con los pistones: Re5 (' + reDeLaTrompeta.toFixed(0) + ' Hz)');
    await soplar(67, 0.8);
    const abierta = await gravesRelativos(500);
    await soplar(67, 0.8, { sordina: true });
    await esperar(300);
    const conSordina = await gravesRelativos(500);
    comprobar(conSordina < abierta - 6, '🔇 la sordina se come los graves (' + abierta.toFixed(0) + ' → ' + conSordina.toFixed(0) + ' dB)');
    await soplar(67, 0.8, { vibrato: 1 });
    comprobar(await pagina.evaluate(() => window.MandoMovil.metales.sonando().trompetas === 1), 'con vibrato sigue una sola trompeta');
    mando.mandar({ tipo: 'metales', instrumento: 'trompeta', on: false });
    const trasLaTrompeta = await picoDentroDe(0.4, 0.7);
    comprobar(trasLaTrompeta < PICO_QUE_SUENA && await pagina.evaluate(() => window.MandoMovil.metales.sonando().trompetas === 0), 'al dejar de soplar calla (pico ' + trasLaTrompeta.toFixed(4) + ')');
    mando.mandar({ tipo: 'metales', instrumento: 'trompeta', on: true, nota: 72, nivel: 0.7 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.metales.sonando().trompetas === 0), 2500), 'y si el móvil se calla, calla sola');
    await sinFallos('sin excepciones en la trompeta');

    console.log('CON LA CANCIÓN:');
    await pagina.evaluate(async () => {
      window.setAutoComposerGenre('techno', { apply: true });
      window.setAutoComposerEnabled(true);
      await new Promise((r) => setTimeout(r, 5000));
    });
    comprobar(await pagina.evaluate(() => window.state.playing === true), 'la canción suena (techno)');
    /** En qué paso del compás cae un momento del reloj de audio (con decimales: 0 = en el 1), con la rejilla que tenía el motor al tocarlo. */
    const pasoDelCompas = (momento, rejilla) => {
      const indice = rejilla.pasoDelAncla + (momento - rejilla.ancla) / rejilla.paso;
      return ((indice % rejilla.pasosPorCompas) + rejilla.pasosPorCompas) % rejilla.pasosPorCompas;
    };
    let enRejilla = 0;
    const pasos = [];
    for (let vez = 0; vez < 4; vez += 1) {
      await figura('golpe', 400);
      const { momento, rejilla } = await pagina.evaluate(() => window.MandoMovil.metales.__ultimos());
      const paso = pasoDelCompas(momento, rejilla);
      if (Math.abs(paso - Math.round(paso)) < 0.02) enRejilla += 1;
      pasos.push(paso.toFixed(2));
    }
    comprobar(enRejilla === 4, 'los golpes caen en su semicorchea (' + enRejilla + ' de 4: pasos ' + pasos.join(', ') + ')');
    await figura('subida', 300);
    const conMusica = await pagina.evaluate(() => window.MandoMovil.metales.__ultimos());
    const pasoDelFin = pasoDelCompas(conMusica.finDeLaSubida, conMusica.rejilla);
    comprobar(Math.min(pasoDelFin, conMusica.rejilla.pasosPorCompas - pasoDelFin) < 0.05, 'la subida acaba en el 1 de un compás (paso ' + pasoDelFin.toFixed(2) + ')');
    await soplar(72, 0.8);
    for (let vez = 0; vez < 2; vez += 1) mando.mandar({ tipo: 'metales', instrumento: 'seccion', figura: 'largo', on: true, voces, velocidad: 0.8 });
    await esperar(200);
    await pagina.evaluate(() => window.MandoMovil.metales.callar());
    comprobar(await pagina.evaluate(() => { const s = window.MandoMovil.metales.sonando(); return s.largos === 0 && s.trompetas === 0; }), 'el pánico calla la trompeta y el largo');
    // Y el móvil sigue recordando (19-11, auditoría): antes el siguiente recuerdo lo volvía a encender a los 0,4 s.
    for (let vez = 0; vez < 4; vez += 1) {
      mando.mandar({ tipo: 'metales', instrumento: 'trompeta', on: true, nota: 72, nivel: 0.8, sordina: false, vibrato: 0 });
      mando.mandar({ tipo: 'metales', instrumento: 'seccion', figura: 'largo', on: true, voces, velocidad: 0.8 });
      await esperar(400);
    }
    comprobar(await pagina.evaluate(() => { const s = window.MandoMovil.metales.sonando(); return s.largos === 0 && s.trompetas === 0; }), 'y aunque el móvil siga recordándolos, no vuelven');
    mando.mandar({ tipo: 'metales', instrumento: 'trompeta', on: false });
    mando.mandar({ tipo: 'metales', instrumento: 'trompeta', on: true, nota: 72, nivel: 0.8, sordina: false, vibrato: 0 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.metales.sonando().trompetas === 1), 1500), 'al soltar y volver a soplar, la trompeta suena otra vez');
    mando.mandar({ tipo: 'metales', instrumento: 'trompeta', on: false });
    await sinFallos('sin excepciones con la canción');
  } catch (e) {
    console.error('  FALLA excepción en la sonda:', e && e.message);
    fallos += 1;
  } finally {
    try { if (mando) mando.cerrar(); } catch (_e) {}
    try { if (navegador) await navegador.close(); } catch (_e) {}
    try { servidor.close(); } catch (_e) {}
    try { if (rele && !rele.killed) rele.kill('SIGKILL'); } catch (_e) {}
  }

  console.log('');
  if (fallos) { console.error('METALES CONTRA RAVERO REAL: ' + fallos + ' fallo(s).'); process.exit(1); }
  console.log('METALES CONTRA RAVERO REAL: la sección y la trompeta suenan, caen a tiempo y callan contra el motor de verdad.');
  process.exit(0);
})();
