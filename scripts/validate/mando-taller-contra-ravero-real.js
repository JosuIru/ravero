#!/usr/bin/env node
/**
 * EL TALLER DEL MANDO, CONTRA EL RAVERO REAL (2026-11-15).
 * =======================================================
 * Como mando-vascos-contra-ravero-real.js: Chrome headless con el Ravero de verdad → relé real → un mando falso. Se
 * mide la salida del máster (no se oye: --mute-audio): dice que SUENAN y que no lanzan, no que suenen BIEN.
 *   1. Los doce golpes suenan con las grabaciones, sin música.
 *   2. La radial, el taladro y el vapor: una voz mientras se recuerdan, callan al soltar, y SOLOS si el móvil se calla o se va.
 *   3. Con la canción, en la rejilla; dos meneos de cadena en el mismo punto, uno.
 *   4. Con la canción, si la caché expulsa sus bancos, los vuelve a pedir y vuelve a sonar; «preparar» los carga sin sonar.
 *   5. Lo mismo para el omnichord con guitarra (mando-teclado-sonido.js) y el pandero.
 *
 * Uso:  node scripts/validate/mando-taller-contra-ravero-real.js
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
      ws.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'mando', nombre: 'sonda-taller' }));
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

    // Despertar el audio con un pad (sin play no hay contexto corriendo) y colgar la sonda del máster.
    mando.mandar({ tipo: 'disparo', efecto: 'zap', t: 1000 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => Boolean(window.audioCtx) && window.audioCtx.state === 'running'), 4000), 'el audio despierta');
    const capacidades = await pagina.evaluate(() => Object.keys(window.MandoMovil.extensiones));
    comprobar(capacidades.includes('percusion') && capacidades.includes('taller'), 'Ravero dice que tiene taller (capacidades)');
    await pagina.evaluate(() => {
      const ctx = window.audioCtx;
      const analizador = ctx.createAnalyser();
      analizador.fftSize = 8192;
      window.masterBus.connect(analizador);
      const datos = new Float32Array(analizador.fftSize);
      const sonda = { pico: 0, analizador };
      setInterval(() => {
        analizador.getFloatTimeDomainData(datos);
        for (const valor of datos) sonda.pico = Math.max(sonda.pico, Math.abs(valor));
      }, 20);
      window.__sondaDelTaller = sonda;
    });

    const pico = () => pagina.evaluate(() => { const valor = window.__sondaDelTaller.pico; window.__sondaDelTaller.pico = 0; return valor; });
    const taller = () => pagina.evaluate(() => ({ pedidos: window.MandoMovil.taller.pedidos(), golpes: window.MandoMovil.taller.golpes(), sonando: window.MandoMovil.taller.sonando(), abiertos: window.MandoMovil.taller.abiertos(), repetidas: window.MandoMovil.taller.cadenasRepetidas() }));
    let reloj = 2000;

    // El primer mensaje del taller pide los bancos; hasta que llegan, calla.
    mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: 'yunque', velocidad: 0.9, t: reloj, retraso: 30 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => isBankCached('taller') && isBankCached('metal-perc')), 30000, 200), 'el primer golpe pide los bancos taller y metal-perc, y llegan');
    await esperar(600);
    await pico();

    const golpear = async (golpe, velocidad = 0.9) => {
      await pico();
      reloj += 900;
      mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe, velocidad, t: reloj, retraso: 30 });
      await esperar(650);
      return pico();
    };

    console.log('GOLPES, SIN MÚSICA:');
    for (const golpe of ['bidon', 'yunque', 'chapa', 'prensa', 'mazo', 'remache', 'cadena', 'pico', 'llave', 'cristales', 'silbato', 'explosion']) {
      // Varias veces: cada golpe elige una grabación al azar y tienen que sonar todas las que puedan salir.
      let flojo = Infinity;
      for (let vez = 0; vez < 4; vez += 1) flojo = Math.min(flojo, await golpear(golpe));
      comprobar(flojo > PICO_QUE_SUENA, '«' + golpe + '» suena, las cuatro veces (el más flojo, pico ' + flojo.toFixed(3) + ')');
    }
    await esperar(4500);   // la explosión dura 4 s: que se apague antes de medir lo siguiente
    const flojoDelYunque = await golpear('yunque', 0.15);
    const fuerteDelYunque = await golpear('yunque', 1);
    console.log('  (yunque flojo ' + flojoDelYunque.toFixed(3) + ' · a tope ' + fuerteDelYunque.toFixed(3) + ')');
    const antes = (await taller()).golpes;
    mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: 'martillo-de-thor', velocidad: 1 });
    await esperar(300);
    comprobar((await taller()).golpes === antes, 'un cacharro que no existe no suena');
    await sinFallos('sin excepciones en los golpes del taller');

    console.log('SOSTENIDOS:');
    for (const sostenido of ['radial', 'taladro', 'vapor']) {
      await pico();
      for (let vez = 0; vez < 6; vez += 1) {
        mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: sostenido, velocidad: vez < 3 ? 0.35 : 1 });
        await esperar(200);
      }
      comprobar((await taller()).sonando === 1, sostenido + ': una sola voz mientras el móvil la recuerda');
      const valor = await pico();
      comprobar(valor > PICO_QUE_SUENA, sostenido + ': suena (pico ' + valor.toFixed(3) + ')');
      mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: sostenido, velocidad: 0 });
      await esperar(500);
      comprobar((await taller()).sonando === 0, sostenido + ': calla al soltar');
      await esperar(2000);   // la cola de la sala (el envío a la reverb) también se apaga: a 1 s, el vapor a tope aún deja 0,03
      await pico();
      await esperar(300);
      const tras = await pico();
      comprobar(tras < PICO_QUE_SUENA, sostenido + ': y de verdad no suena (pico ' + tras.toFixed(4) + ')');
    }
    mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: 'radial', velocidad: 0.8 });
    await esperar(300);
    comprobar((await taller()).sonando === 1, 'la radial vuelve a sonar');
    comprobar(await esperarHasta(async () => (await taller()).sonando === 0, 2500), 'y se calla SOLA si el móvil deja de recordarla');
    // Dos móviles no comparten radial: la del otro es otra voz.
    const otro = await abrirMando();
    await esperar(500);
    mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: 'radial', velocidad: 0.8 });
    otro.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: 'radial', velocidad: 0.8 });
    await esperar(300);
    comprobar((await taller()).sonando === 2, 'dos móviles, dos radiales');
    otro.cerrar();
    comprobar(await esperarHasta(async () => (await taller()).sonando === 0, 3000), 'si un móvil se va, no queda ninguna radial colgada');
    await sinFallos('sin excepciones en los sostenidos');

    console.log('CON LA CANCIÓN:');
    await pagina.evaluate(async () => {
      window.setAutoComposerGenre('industrial', { apply: true });
      window.setAutoComposerEnabled(true);
      await new Promise((r) => setTimeout(r, 3000));
    });
    comprobar(await pagina.evaluate(() => window.state.playing === true), 'la canción suena (industrial)');
    // 🔨 El martillo pilón: el móvil manda golpes seguidos a una corchea, cada uno con su hora; caen todos.
    const corcheaMs = await pagina.evaluate(() => window.stepDuration() * 2000);
    const antesDelPilon = (await taller()).golpes;
    reloj += 1000;
    for (let golpe = 0; golpe < 8; golpe += 1) {
      mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: 'yunque', velocidad: 0.9, t: reloj + golpe * corcheaMs, retraso: 30 });
      await esperar(corcheaMs);
    }
    reloj += 8 * corcheaMs;
    await esperar(400);
    comprobar((await taller()).golpes === antesDelPilon + 8, 'martillo pilón: ocho corcheas seguidas, ocho golpes (' + Math.round(corcheaMs) + ' ms cada una)');
    const conCancion = (await taller()).golpes;
    for (const golpe of ['bidon', 'prensa', 'chapa', 'yunque']) await golpear(golpe);
    comprobar((await taller()).golpes === conCancion + 4, 'los cuatro golpes caen en la rejilla de la canción');
    const antesDeLaCadena = await taller();
    reloj += 900;
    for (let vez = 0; vez < 2; vez += 1) mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: 'cadena', velocidad: 0.8, t: reloj, retraso: 30 });
    await esperar(600);
    const trasLaCadena = await taller();
    comprobar(trasLaCadena.golpes === antesDeLaCadena.golpes + 1 && trasLaCadena.repetidas === antesDeLaCadena.repetidas + 1, 'dos meneos de cadena en el mismo punto suenan una vez (antes ' + JSON.stringify(antesDeLaCadena) + ' · después ' + JSON.stringify(trasLaCadena) + ')');
    // 15-11, «no suena cuando hay música»: con la canción, la caché expulsa los bancos que llevan rato sin sonar para
    // meter los del género, y el taller los pedía UNA vez: se quedaba mudo. Ahora los vuelve a pedir solo.
    console.log('LA CACHÉ EXPULSA LOS BANCOS DEL TALLER, CON LA CANCIÓN:');
    const expulsar = () => pagina.evaluate(() => { for (const banco of ['taller', 'metal-perc']) loadedRealInstrumentBanks.delete(normalizeRealSamplerBankKey(banco)); return !isBankCached('taller') && !isBankCached('metal-perc'); });
    comprobar(await expulsar(), 'fuera los dos bancos');
    const antesDeExpulsar = (await taller()).golpes;
    let golpesTrasExpulsar = 0;
    const recuperados = await esperarHasta(async () => {
      reloj += 900;
      mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: 'yunque', velocidad: 0.9, t: reloj, retraso: 30 });
      await esperar(800);
      golpesTrasExpulsar = (await taller()).golpes - antesDeExpulsar;
      return golpesTrasExpulsar >= 3;
    }, 45000, 10);
    comprobar(recuperados, 'el taller vuelve a pedir sus bancos y vuelve a sonar (' + golpesTrasExpulsar + ' golpes)');
    console.log('ABRIR EL TALLER (preparar) CARGA LOS BANCOS ANTES DEL PRIMER GOLPE:');
    comprobar(await expulsar(), 'fuera otra vez');
    const golpesAntesDePreparar = (await taller()).golpes;
    mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: 'preparar', velocidad: 0 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => isBankCached('taller') && isBankCached('metal-perc')), 45000, 200), 'con solo «preparar», los dos bancos llegan');
    comprobar((await taller()).golpes === golpesAntesDePreparar, 'y «preparar» no suena');
    // 15-11, «en omnichord pone guitarra pero no suena guitarra»: el mismo fallo en mando-teclado-sonido.js (teclado,
    // guitarra, bajo, violín, omnichord) y en el pandero: el banco se pedía UNA vez y, expulsado, no volvía.
    console.log('OMNICHORD CON GUITARRA Y PANDERO, CON LA CANCIÓN, SI LA CACHÉ EXPULSA SUS BANCOS:');
    const recupera = async (banco, tocar, sonando, nombre) => {
      await pagina.evaluate((b) => loadedRealInstrumentBanks.delete(normalizeRealSamplerBankKey(b)), banco);
      let vez = 0;
      const vuelve = await esperarHasta(async () => {
        tocar(vez);
        vez += 1;
        await esperar(700);
        return pagina.evaluate((b) => isBankCached(b), banco);
      }, 45000, 10);
      comprobar(vuelve, nombre + ': vuelve a pedir «' + banco + '» y llega');
      if (sonando) { tocar(vez); await esperar(200); comprobar(await pagina.evaluate(sonando), nombre + ': y suena con la grabación'); }
    };
    await recupera('guitar-acoustic-steel', (vez) => mando.mandar({ tipo: 'cuerda', cuerda: vez % 12, nivel: 0.8, velocidad: 0.8, sonido: 'guitarra' }), () => window.MandoTecladoSonido.__voces() > 0, 'el omnichord con guitarra');
    const grabadosAntes = await pagina.evaluate(() => window.MandoMovil.percusion.grabados());
    await recupera('framedrum', () => { reloj += 900; mando.mandar({ tipo: 'percusion', instrumento: 'pandero', golpe: 'centro', velocidad: 0.9, t: reloj, retraso: 30 }); }, null, 'el pandero');
    reloj += 900;
    mando.mandar({ tipo: 'percusion', instrumento: 'pandero', golpe: 'centro', velocidad: 0.9, t: reloj, retraso: 30 });
    await esperar(700);
    comprobar(await pagina.evaluate((n) => window.MandoMovil.percusion.grabados() > n, grabadosAntes), 'el pandero: y vuelve a sonar con sus grabaciones');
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
  if (fallos) { console.error('EL TALLER CONTRA RAVERO REAL: ' + fallos + ' fallo(s).'); process.exit(1); }
  console.log('EL TALLER CONTRA RAVERO REAL: los doce golpes, el martillo pilón, la radial, el taladro y el vapor suenan con el motor de verdad.');
  process.exit(0);
})();
