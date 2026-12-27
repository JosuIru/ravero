#!/usr/bin/env node
/**
 * LOS VOLÚMENES DE LOS INSTRUMENTOS DEL MANDO, CONTRA EL RAVERO REAL (2026-11-19, «el volumen de la guitarra no parece
 * funcionar: aunque lo suba o lo baje suena igual; revisa todos los instrumentos»).
 * ======================================================================================================================
 * Chrome headless con el Ravero de verdad → relé real → un mando falso, sin música. Cada instrumento con regulador de
 * volumen en el móvil (teclado, guitarra, bajo, violín, omnichord) toca LO MISMO con el regulador a 0,15, 0,5 y 1, y se
 * mide la energía que sale del máster (RMS de toda la nota, en dB). Un regulador que funciona separa 0,15 de 1 en
 * unos 16 dB (20·log10(1/0,15)); se pide al menos DIFERENCIA_MINIMA_DB y que suba en orden.
 *
 * Uso:  node scripts/validate/mando-volumenes-contra-ravero-real.js   (npm run validate:mando:volumenes)
 *       SOLO=guitarra  para medir un instrumento.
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
      ws.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'mando', nombre: 'sonda-volumenes' }));
      resolve(cliente);
    });
  });
}

const DIFERENCIA_MINIMA_DB = 10;
const NIVELES = [0.15, 0.5, 1];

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
    mando.mandar({ tipo: 'disparo', efecto: 'zap', t: 1000 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => Boolean(window.audioCtx) && window.audioCtx.state === 'running'), 4000), 'el audio despierta');
    // La energía: cada 20 ms, la suma de cuadrados de lo último que pasó por el máster.
    await pagina.evaluate(() => {
      const analizador = window.audioCtx.createAnalyser();
      analizador.fftSize = 1024;
      window.masterBus.connect(analizador);
      const datos = new Float32Array(analizador.fftSize);
      const sonda = { suma: 0, cuenta: 0, pico: 0 };
      setInterval(() => {
        analizador.getFloatTimeDomainData(datos);
        for (const valor of datos) { sonda.suma += valor * valor; sonda.pico = Math.max(sonda.pico, Math.abs(valor)); }
        sonda.cuenta += datos.length;
      }, 20);
      window.__sondaVolumen = sonda;
    });
    const empezar = () => pagina.evaluate(() => { Object.assign(window.__sondaVolumen, { suma: 0, cuenta: 0, pico: 0 }); });
    const leer = () => pagina.evaluate(() => { const s = window.__sondaVolumen; return { db: 10 * Math.log10(s.suma / Math.max(1, s.cuenta) + 1e-12), pico: s.pico }; });
    const callar = async (ms = 1500) => { await esperar(ms); };

    let reloj = 5000;
    const ahora = () => (reloj += 50);
    // Cada instrumento: `preparar` (que cargue el banco) y `tocar(nivel)` lo mismo cada vez.
    const INSTRUMENTOS = [];
    for (const sonido of ['piano', 'electrico', 'organo', 'cuerdas', 'guitarra', 'bajo', 'defecto']) {
      INSTRUMENTOS.push({ nombre: 'teclado ' + sonido, async tocar(nivel) {
        mando.mandar({ tipo: 'nota', tecla: 12, on: true, velocidad: 0.8, sonido, nivel, t: ahora(), retraso: 20 });
        await esperar(700);
        mando.mandar({ tipo: 'nota', tecla: 12, on: false, velocidad: 0 });
      } });
    }
    for (const sonido of ['electrica', 'guitarra']) {
      for (const pedales of [[], ['distorsion'], ['metal']]) {
        if (sonido === 'guitarra' && pedales.length) continue;
        INSTRUMENTOS.push({ nombre: 'guitarra ' + sonido + (pedales.length ? ' + ' + pedales[0] : ''), async tocar(nivel) {
          const gesto = Math.floor(Math.random() * 100000);
          for (let cuerda = 0; cuerda < 6; cuerda += 1) {
            mando.mandar({ tipo: 'guitarra', cuerda, gesto, velocidad: 0.8, nivel, sonido, acorde: [0, 4, 7], pedales, t: ahora(), retraso: 20 });
            await esperar(15);
          }
          await esperar(700);
          mando.mandar({ tipo: 'guitarra', apagar: true });
        } });
      }
    }
    for (const sonido of ['bajo', 'bajo-pua', 'bajo-slap', 'contrabajo']) {
      INSTRUMENTOS.push({ nombre: 'bajo ' + sonido, async tocar(nivel) {
        mando.mandar({ tipo: 'bajo', cual: 'raiz', on: true, velocidad: 0.8, nivel, sonido, t: ahora(), retraso: 20 });
        await esperar(700);
        mando.mandar({ tipo: 'bajo', cual: 'raiz', on: false });
      } });
    }
    for (const sonido of ['violin', 'chelo', 'cuerdas']) {
      INSTRUMENTOS.push({ nombre: 'violín ' + sonido, async tocar(nivel) {
        mando.mandar({ tipo: 'violin', grado: 5, sonido, nivel });
        for (let vez = 0; vez < 6; vez += 1) { mando.mandar({ tipo: 'violin', arco: 0.7 }); await esperar(120); }
        mando.mandar({ tipo: 'violin', arco: 0 });
      } });
    }
    for (const sonido of ['omnichord', 'arpa', 'guitarra', 'vibrafono']) {
      INSTRUMENTOS.push({ nombre: 'omnichord ' + sonido, async tocar(nivel) {
        for (const cuerda of [4, 6, 8]) { mando.mandar({ tipo: 'cuerda', cuerda, nivel, velocidad: 0.8, sonido, acorde: [0, 4, 7] }); await esperar(40); }
        await esperar(650);
      } });
    }

    const solo = process.env.SOLO;
    const resumen = [];
    for (const instrumento of INSTRUMENTOS) {
      if (solo && !instrumento.nombre.includes(solo)) continue;
      // Dos pasadas de calentamiento: que carguen los bancos (mientras, algunos suenan con su voz de reserva).
      for (let vez = 0; vez < 2; vez += 1) { await instrumento.tocar(0.5); await callar(2500); }
      const medidas = [];
      for (const nivel of NIVELES) {
        const tomas = [];
        for (let vez = 0; vez < 2; vez += 1) {
          await callar(900);
          await empezar();
          await instrumento.tocar(nivel);
          await esperar(500);
          tomas.push(await leer());
        }
        medidas.push({ nivel, db: (tomas[0].db + tomas[1].db) / 2, pico: Math.max(tomas[0].pico, tomas[1].pico) });
      }
      const diferencia = medidas[2].db - medidas[0].db;
      const enOrden = medidas[1].db > medidas[0].db + 1 && medidas[2].db > medidas[1].db + 1;
      const texto = medidas.map((m) => m.nivel + '→' + m.db.toFixed(1) + ' dB (pico ' + m.pico.toFixed(2) + ')').join('  ');
      resumen.push({ nombre: instrumento.nombre, diferencia, texto });
      comprobar(medidas[2].pico > PICO_QUE_SUENA && diferencia >= DIFERENCIA_MINIMA_DB && enOrden,
        instrumento.nombre + ': de 0,15 a 1 sube ' + diferencia.toFixed(1) + ' dB — ' + texto);
    }
    // EL ARCO SIN NOTICIAS (19-11, auditoría): un móvil que promete recordar el arco (`recuerda`) y se calla —congelado
    // con el dedo puesto— deja de sonar solo; uno de antes, sin la promesa, sigue sonando como siempre.
    if (!solo || 'violín'.includes(solo)) {
      await callar(1500);
      mando.mandar({ tipo: 'violin', grado: 5, sonido: 'violin', nivel: 0.7 });
      mando.mandar({ tipo: 'violin', arco: 0.7, recuerda: true });
      await esperar(600);
      await empezar(); await esperar(300);
      const conNoticias = await leer();
      await esperar(1200);
      await empezar(); await esperar(400);
      const sinNoticias = await leer();
      comprobar(conNoticias.pico > PICO_QUE_SUENA && sinNoticias.pico < conNoticias.pico / 10,
        `violín: un arco con «recuerda» que deja de llegar se calla solo (pico ${conNoticias.pico.toFixed(3)} → ${sinNoticias.pico.toFixed(3)})`);
      mando.mandar({ tipo: 'violin', arco: 0.7 });
      await esperar(2200);
      await empezar(); await esperar(300);
      const deAntes = await leer();
      mando.mandar({ tipo: 'violin', arco: 0 });
      comprobar(deAntes.pico > PICO_QUE_SUENA, `y sin «recuerda» (un mando de antes) sigue sonando a los 2 s (pico ${deAntes.pico.toFixed(3)})`);
    }
    comprobar(erroresPagina.length === 0, 'sin excepciones en la página' + (erroresPagina.length ? ': ' + erroresPagina.slice(0, 3).join(' | ') : ''));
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
  if (fallos) { console.error('VOLÚMENES CONTRA RAVERO REAL: ' + fallos + ' fallo(s).'); process.exit(1); }
  console.log('VOLÚMENES CONTRA RAVERO REAL: cada regulador de volumen del mando cambia de verdad lo que suena.');
  process.exit(0);
})();
