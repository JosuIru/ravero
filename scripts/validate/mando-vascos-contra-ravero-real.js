#!/usr/bin/env node
/**
 * LOS INSTRUMENTOS VASCOS DEL MANDO, CONTRA EL RAVERO REAL (2026-11-09).
 * ======================================================================
 * Como mando-voces-contra-ravero-real.js: Chrome headless con el Ravero de verdad → relé real → un mando falso.
 * Se mide la salida del máster (no se oye: --mute-audio), así que esto dice que SUENAN y que no lanzan, no que suenen
 * BIEN; eso es cosa de oído.
 *   1. TTUN-TTUN — `tonica` y `todas` suenan, sin música y con la canción (en su semicorchea).
 *   2. PANDERO — centro, borde y sonajas.
 *   3. ALBOKA — suena mientras se recuerda, el bordón con ella; calla al soltar y sola si el móvil se calla. Con los
 *      bancos cargados, pandero y alboka suenan con muestras; y el TXISTU, con su nota, su aire y sin saturar.
 *   4. TRIKITIXA — sigue sonando con el fuelle (la de siempre, por si algo de lo nuevo la pisa).
 *   5. GRABACIONES — recortar (se mide, se guarda el recorte y suena recortada) y renombrar.
 *
 * Uso:  node scripts/validate/mando-vascos-contra-ravero-real.js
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
      ws.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'mando', nombre: 'sonda-vascos' }));
      resolve(cliente);
    });
  });
}

/** Un WAV de 16 bits mono a 48 kHz en base64 troceado: `segundos` de tono, cada segundo con su propio nivel. */
function wavEnTrozos(segundos) {
  const muestras = Math.round(48000 * segundos);
  const wav = Buffer.alloc(44 + muestras * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + muestras * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(48000, 24); wav.writeUInt32LE(96000, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(muestras * 2, 40);
  for (let i = 0; i < muestras; i += 1) wav.writeInt16LE(Math.round(Math.sin(i / 14) * 14000), 44 + i * 2);
  const texto = wav.toString('base64');
  const trozos = [];
  for (let i = 0; i < texto.length; i += 12000) trozos.push(texto.slice(i, i + 12000));
  return trozos;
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
    comprobar(capacidades.includes('percusion') && capacidades.includes('alboka'), 'Ravero dice que sabe tocar percusión y alboka (capacidades)');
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
      window.__sondaVasca = sonda;
    });
    const pico = () => pagina.evaluate(() => { const valor = window.__sondaVasca.pico; window.__sondaVasca.pico = 0; return valor; });
    /** La frecuencia más fuerte entre `desde` y `hasta` Hz, ahora mismo. */
    const frecuenciaMasFuerte = (desde, hasta) => pagina.evaluate((d, h) => {
      const analizador = window.__sondaVasca.analizador;
      const bins = new Float32Array(analizador.frequencyBinCount);
      analizador.getFloatFrequencyData(bins);
      const anchura = window.audioCtx.sampleRate / analizador.fftSize;
      let mejor = -1;
      for (let i = Math.floor(d / anchura); i <= Math.ceil(h / anchura); i += 1) if (mejor < 0 || bins[i] > bins[mejor]) mejor = i;
      return mejor * anchura;
    }, desde, hasta);
    await esperar(800);
    await pico();

    let reloj = 2000;
    const golpear = async (instrumento, golpe) => {
      await pico();
      reloj += 700;
      mando.mandar({ tipo: 'percusion', instrumento, golpe, velocidad: 0.9, t: reloj, retraso: 30 });
      await esperar(500);
      return pico();
    };

    console.log('TTUN-TTUN, SIN MÚSICA:');
    for (const golpe of ['tonica', 'todas']) {
      const valor = await golpear('ttunttun', golpe);
      comprobar(valor > PICO_QUE_SUENA, 'el golpe «' + golpe + '» suena (pico ' + valor.toFixed(3) + ')');
    }
    console.log('PANDERO, SIN MÚSICA:');
    for (const golpe of ['centro', 'borde', 'sonajas']) {
      const valor = await golpear('pandero', golpe);
      comprobar(valor > PICO_QUE_SUENA, 'el golpe «' + golpe + '» suena (pico ' + valor.toFixed(3) + ')');
    }
    const antes = await pagina.evaluate(() => window.MandoMovil.percusion.golpes());
    mando.mandar({ tipo: 'percusion', instrumento: 'pandero', golpe: 'tambor', velocidad: 1 });
    mando.mandar({ tipo: 'percusion', instrumento: 'bombo', golpe: 'centro', velocidad: 1 });
    await esperar(300);
    comprobar(await pagina.evaluate((n) => window.MandoMovil.percusion.golpes() === n, antes), 'un golpe o un instrumento que no existe no suena');
    await sinFallos('sin excepciones en la percusión');

    console.log('ALBOKA:');
    await pico();
    for (let vez = 0; vez < 5; vez += 1) {
      mando.mandar({ tipo: 'alboka', on: true, nota: 69, nivel: 0.8 });
      await esperar(250);
    }
    comprobar(await pagina.evaluate(() => window.MandoMovil.alboka.cuantas() === 1), 'una voz de alboka mientras el móvil la recuerda');
    const valorDeLaAlboka = await pico();
    comprobar(valorDeLaAlboka > PICO_QUE_SUENA, 'la alboka suena (pico ' + valorDeLaAlboka.toFixed(3) + ')');
    const fundamental = await frecuenciaMasFuerte(380, 500);
    comprobar(Math.abs(fundamental - 440) < 12, 'la melodía da su nota: La4 (' + fundamental.toFixed(0) + ' Hz)');
    // El primer toque pide el banco: si llegó a mitad, ya suena la grabada (su bordón se mira abajo).
    if (!(await pagina.evaluate(() => window.MandoMovil.alboka.grabadas()))) {
      const bordon = await frecuenciaMasFuerte(180, 380);
      comprobar(Math.abs(bordon - 196) < 8 || Math.abs(bordon - 392) < 12 || Math.abs(bordon - 261.6) < 8, 'y el bordón suena debajo, en la tónica (' + bordon.toFixed(0) + ' Hz)');
    }
    mando.mandar({ tipo: 'alboka', on: false });
    await esperar(600);
    await pico();
    await esperar(300);
    const trasSoltar = await pico();
    comprobar(await pagina.evaluate(() => window.MandoMovil.alboka.cuantas() === 0) && trasSoltar < PICO_QUE_SUENA, 'al soltar calla (pico ' + trasSoltar.toFixed(4) + ')');
    mando.mandar({ tipo: 'alboka', on: true, nota: 72, nivel: 0.6 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.alboka.cuantas() === 0), 2500), 'y si el móvil deja de recordarla, calla sola');
    await sinFallos('sin excepciones en la alboka');

    // 09-11, «no parece una alboka» y «revisa las sonajas y el sonido del pandero»: con los bancos cargados suenan las
    // MUESTRAS (gaita, tambor de marco, pandereta). Lo de arriba pudo sonar sintetizado: el primer golpe pide el banco.
    console.log('CON LAS MUESTRAS CARGADAS:');
    const bancosListos = await esperarHasta(() => pagina.evaluate(() => ['bagpipe', 'framedrum', 'pandeireta'].every((banco) => isBankCached(banco))), 20000);
    comprobar(bancosListos, 'los bancos de la gaita, el tambor de marco y la pandereta se cargan solos con el primer toque');
    const grabadosAntes = await pagina.evaluate(() => window.MandoMovil.percusion.grabados());
    for (const golpe of ['centro', 'borde', 'sonajas']) {
      const valor = await golpear('pandero', golpe);
      comprobar(valor > PICO_QUE_SUENA && valor < 1, 'el pandero grabado, «' + golpe + '», suena sin saturar (pico ' + valor.toFixed(3) + ')');
    }
    comprobar(await pagina.evaluate((n) => window.MandoMovil.percusion.grabados() === n + 3, grabadosAntes), 'y los tres golpes salen de las muestras');
    await pico();
    for (let vez = 0; vez < 6; vez += 1) {
      mando.mandar({ tipo: 'alboka', on: true, nota: 69, nivel: 0.8 });
      await esperar(250);
    }
    comprobar(await pagina.evaluate(() => window.MandoMovil.alboka.grabadas() === 1), 'la alboka suena con la caña grabada');
    const valorGrabado = await pico();
    comprobar(valorGrabado > PICO_QUE_SUENA && valorGrabado < 1, 'y suena sin saturar (pico ' + valorGrabado.toFixed(3) + ')');
    const fundamentalGrabada = await frecuenciaMasFuerte(400, 480);
    comprobar(Math.abs(fundamentalGrabada - 440) < 12, 'la melodía grabada da su nota: La4 (' + fundamentalGrabada.toFixed(0) + ' Hz)');
    const bordonEsperado = await pagina.evaluate(() => { const escala = window.MandoInstrumento.escalaViva(); return 64 + ((((escala ? escala.tonica : 0) - 64) % 12) + 12) % 12; });
    const herciosDelBordon = 440 * 2 ** ((bordonEsperado - 69) / 12);
    // En la caña la fundamental es floja: lo que se oye son sus armónicos 2.º a 4.º (medido en las muestras de la gaita).
    const nivelDelBordon = await pagina.evaluate((hz) => {
      const analizador = window.__sondaVasca.analizador;
      const bins = new Float32Array(analizador.frequencyBinCount);
      analizador.getFloatFrequencyData(bins);
      const anchura = window.audioCtx.sampleRate / analizador.fftSize;
      const nivelEn = (frecuencia) => Math.max(...bins.slice(Math.round(frecuencia * 0.985 / anchura), Math.round(frecuencia * 1.015 / anchura) + 1));
      return Math.max(nivelEn(2 * hz), nivelEn(3 * hz), nivelEn(4 * hz)) - Math.max(...bins);
    }, herciosDelBordon);
    comprobar(nivelDelBordon > -20, 'y el bordón suena junto a ella, en la tónica y en su registro (' + herciosDelBordon.toFixed(0) + ' Hz: sus armónicos a ' + nivelDelBordon.toFixed(0) + ' dB)');
    mando.mandar({ tipo: 'alboka', on: false });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.alboka.cuantas() === 0), 1000), 'al soltar calla');
    await sinFallos('sin excepciones con las muestras');

    // 09-11, «no parece un txistu»: más agudo (desde el Fa5, eso lo pone el móvil), con el aire del bisel y la lengua.
    console.log('TXISTU:');
    mando.mandar({ tipo: 'txistu', accion: 'preparar' });
    comprobar(await esperarHasta(() => pagina.evaluate(() => isBankCached('flute')), 20000), 'el banco del txistu se carga al abrirlo');
    const soplarTxistu = async (nota, nivel) => {
      for (let vez = 0; vez < 4; vez += 1) {
        mando.mandar({ tipo: 'txistu', on: true, nota, nivel });
        await esperar(200);
      }
    };
    await pico();
    await soplarTxistu(77, 0.7);
    const valorDelTxistu = await pico();
    comprobar(valorDelTxistu > PICO_QUE_SUENA && valorDelTxistu < 1, 'el txistu suena sin saturar (pico ' + valorDelTxistu.toFixed(3) + ')');
    const faDelTxistu = await frecuenciaMasFuerte(600, 800);
    comprobar(Math.abs(faDelTxistu - 698.5) < 12, 'y da su nota: Fa5 (' + faDelTxistu.toFixed(0) + ' Hz)');
    const aireDelBisel = await pagina.evaluate(() => {
      const analizador = window.__sondaVasca.analizador;
      const bins = new Float32Array(analizador.frequencyBinCount);
      analizador.getFloatFrequencyData(bins);
      const anchura = window.audioCtx.sampleRate / analizador.fftSize;
      // Alrededor de 4 kHz, la MEDIANA de los bins: los armónicos de la nota son unos pocos picos y no la mueven; el
      // aire es el suelo entre ellos.
      const banda = Array.from(bins.slice(Math.round(3600 / anchura), Math.round(4800 / anchura))).sort((a, b) => a - b);
      return banda[Math.floor(banda.length / 2)] - Math.max(...bins);
    });
    comprobar(aireDelBisel > -75, 'se oye el aire del bisel (suelo a ' + aireDelBisel.toFixed(0) + ' dB por bin respecto a la nota)');
    await soplarTxistu(84, 0.7);
    const doDelTxistu = await frecuenciaMasFuerte(950, 1150);
    comprobar(Math.abs(doDelTxistu - 1046.5) < 15, 'cambia de nota con los dedos: Do6 (' + doDelTxistu.toFixed(0) + ' Hz)');
    mando.mandar({ tipo: 'txistu', on: false });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.txistu.cuantas() === 0), 1000), 'al soltar calla');
    await sinFallos('sin excepciones en el txistu');

    console.log('TRIKITIXA:');
    await pico();
    for (let vez = 0; vez < 4; vez += 1) {
      mando.mandar({ tipo: 'trikitixa', notas: [60, 64], fuelle: 0.7 });
      await esperar(200);
    }
    const valorDeLaTrikitixa = await pico();
    comprobar(valorDeLaTrikitixa > PICO_QUE_SUENA, 'la trikitixa suena con el fuelle (pico ' + valorDeLaTrikitixa.toFixed(3) + ')');
    // 11-11, «suena muy baja»: una nota sola con el aire de un balanceo normal se oye, y ocho a tope no saturan.
    // Se mide con el sonido ya asentado: los primeros envíos aún arrastran las notas de antes.
    for (let vez = 0; vez < 8; vez += 1) { mando.mandar({ tipo: 'trikitixa', notas: [72], fuelle: 0.35 }); await esperar(200); if (vez === 3) await pico(); }
    const valorDeUnaNota = await pico();
    comprobar(valorDeUnaNota > 0.2, 'una nota sola con poco aire suena con cuerpo (pico ' + valorDeUnaNota.toFixed(3) + ')');
    for (let vez = 0; vez < 10; vez += 1) { mando.mandar({ tipo: 'trikitixa', notas: [36, 55, 59, 62, 72, 76, 79, 84], fuelle: 1, apertura: 1 }); await esperar(200); }
    const valorDeOchoNotas = await pico();
    comprobar(valorDeOchoNotas < 0.9, 'y ocho notas a tope, con el fuelle abierto, no saturan (pico ' + valorDeOchoNotas.toFixed(3) + ')');
    // 10-11, «que según se incline esté más abierta o más cerrada»: la apertura del fuelle cambia el brillo.
    const brilloCon = async (apertura) => {
      for (let vez = 0; vez < 3; vez += 1) {
        mando.mandar({ tipo: 'trikitixa', notas: [60, 64], fuelle: 0.7, apertura });
        await esperar(150);
      }
      return pagina.evaluate(() => window.MandoMovil.trikitixa.brillo()[0]);
    };
    const brilloDelMedio = await brilloCon(undefined);   // un móvil que no dice la apertura: como siempre
    const brilloCerrada = await brilloCon(0);
    const brilloAbierta = await brilloCon(1);
    comprobar(brilloCerrada < brilloDelMedio * 0.75 && brilloAbierta > brilloDelMedio * 1.3, 'cerrada suena más oscura y abierta más brillante (' + brilloCerrada.toFixed(0) + ' / ' + brilloDelMedio.toFixed(0) + ' / ' + brilloAbierta.toFixed(0) + ' Hz)');
    mando.mandar({ tipo: 'trikitixa', notas: [], fuelle: 0 });
    await esperar(300);

    console.log('CON LA CANCIÓN:');
    await pagina.evaluate(async () => {
      window.setAutoComposerGenre('techno', { apply: true });
      window.setAutoComposerEnabled(true);
      await new Promise((r) => setTimeout(r, 3000));
    });
    comprobar(await pagina.evaluate(() => window.state.playing === true), 'la canción suena (techno)');
    const conCancion = await pagina.evaluate(() => window.MandoMovil.percusion.golpes());
    for (const golpe of ['todas', 'tonica', 'todas']) await golpear('ttunttun', golpe);
    for (const golpe of ['centro', 'borde']) await golpear('pandero', golpe);
    comprobar(await pagina.evaluate((n) => window.MandoMovil.percusion.golpes() === n + 5, conCancion), 'los cinco golpes caen en la rejilla de la canción');
    // 10-11, «el botón de sonajas hace cosas raras»: dos sonajas del mismo instante no suenan dobles; a una fusa, sí las dos.
    const antesDeLasSonajas = await pagina.evaluate(() => ({ golpes: window.MandoMovil.percusion.golpes(), repetidas: window.MandoMovil.percusion.sonajasRepetidas(), fusaMs: window.stepDuration() * 500 }));
    reloj += 700;
    for (let vez = 0; vez < 2; vez += 1) mando.mandar({ tipo: 'percusion', instrumento: 'pandero', golpe: 'sonajas', velocidad: 0.8, t: reloj, retraso: 30 });
    await esperar(600);
    const trasLasPegadas = await pagina.evaluate(() => ({ golpes: window.MandoMovil.percusion.golpes(), repetidas: window.MandoMovil.percusion.sonajasRepetidas() }));
    comprobar(trasLasPegadas.golpes === antesDeLasSonajas.golpes + 1 && trasLasPegadas.repetidas === antesDeLasSonajas.repetidas + 1, 'dos sonajas en el mismo punto de la rejilla suenan una vez');
    reloj += 700;
    // Cada una sale a su hora de verdad: Ravero descuenta la red comparando la hora del móvil con la de llegada.
    mando.mandar({ tipo: 'percusion', instrumento: 'pandero', golpe: 'sonajas', velocidad: 0.8, t: reloj, retraso: 30 });
    await esperar(antesDeLasSonajas.fusaMs);
    mando.mandar({ tipo: 'percusion', instrumento: 'pandero', golpe: 'sonajas', velocidad: 0.8, t: reloj + antesDeLasSonajas.fusaMs, retraso: 30 });
    await esperar(600);
    const trasLasFusas = await pagina.evaluate(() => ({ golpes: window.MandoMovil.percusion.golpes(), repetidas: window.MandoMovil.percusion.sonajasRepetidas() }));
    comprobar(trasLasFusas.golpes === trasLasPegadas.golpes + 2 && trasLasFusas.repetidas === trasLasPegadas.repetidas, 'y a una fusa de distancia (' + antesDeLasSonajas.fusaMs.toFixed(0) + ' ms) suenan las dos');
    await sinFallos('sin excepciones con la canción sonando');
    await pagina.evaluate(() => window.setAutoComposerEnabled(false));

    // 5. RECORTAR Y RENOMBRAR UNA GRABACIÓN.
    console.log('GRABACIONES — RECORTAR Y RENOMBRAR:');
    if (!(await pagina.evaluate(() => Boolean(window.MandoMovil.pistas && window.MandoMovil.pistas.recorteDe)))) {
      comprobar(false, 'este Ravero sabe recortar (MandoMovil.pistas.recorteDe)');
    } else {
      const nombre = 'sonda vasca ' + Date.now();
      const trozos = wavEnTrozos(3);
      trozos.forEach((datos, parte) => mando.mandar({ tipo: 'pista', id: 'pv', nombre, mime: 'audio/wav', parte, partes: trozos.length, datos }));
      comprobar(await esperarHasta(() => Boolean(mando.ultimo('pista-lista', (m) => m.id === 'pv' && m.ok)), 8000), 'una pista de 3 s llega y se guarda');
      const archivo = nombre + '.wav';
      mando.mandar({ tipo: 'pistas', accion: 'mide', nombre: archivo });
      comprobar(await esperarHasta(() => Boolean(mando.ultimo('pista-medida', (m) => m.nombre === archivo)), 5000), 'Ravero la mide (`pista-medida`)');
      const medida = mando.ultimo('pista-medida', (m) => m.nombre === archivo);
      comprobar(Boolean(medida) && Math.abs(medida.segundos - 3) < 0.05 && Array.isArray(medida.picos) && medida.picos.length > 20, 'con su duración (' + (medida && medida.segundos) + ' s) y su forma (' + (medida && medida.picos && medida.picos.length) + ' picos)');
      mando.mandar({ tipo: 'pistas', accion: 'recorta', nombre: archivo, desde: 1, hasta: 1.5 });
      comprobar(await esperarHasta(() => pagina.evaluate((a) => { const r = window.MandoMovil.pistas.recorteDe(a); return Boolean(r) && r.desde === 1 && r.hasta === 1.5; }, archivo), 3000), 'el recorte se guarda (de 1 a 1,5 s)');
      comprobar(await esperarHasta(() => Boolean(mando.ultimo('pistas', (m) => m.pistas.some((p) => p.nombre === archivo && p.recorte && p.recorte.desde === 1))), 3000), 'y la lista lo cuenta');
      mando.mandar({ tipo: 'pistas', accion: 'lanza', nombre: archivo, pad: true });
      await esperar(300);
      comprobar(await esperarHasta(() => pagina.evaluate((a) => window.MandoMovil.pistas.sonando().includes(a), archivo), 3000), 'lanzada, suena');
      comprobar(await esperarHasta(() => pagina.evaluate((a) => !window.MandoMovil.pistas.sonando().includes(a), archivo), 1500), 'y acaba al medio segundo, no a los tres');
      const nuevo = 'sonda renombrada ' + Date.now();
      mando.mandar({ tipo: 'pistas', accion: 'renombra', nombre: archivo, nuevo });
      comprobar(await esperarHasta(() => Boolean(mando.ultimo('pistas', (m) => m.pistas.some((p) => p.nombre === nuevo + '.wav') && !m.pistas.some((p) => p.nombre === archivo))), 5000), 'renombrada: la lista trae el nombre nuevo y no el viejo');
      comprobar(await pagina.evaluate((a) => { const r = window.MandoMovil.pistas.recorteDe(a); return Boolean(r) && r.desde === 1; }, nuevo + '.wav'), 'y el recorte se va con ella');
      mando.mandar({ tipo: 'pistas', accion: 'renombra', nombre: nuevo + '.wav', nuevo: '../fuera' });
      await esperar(800);
      comprobar(await pagina.evaluate(async () => {
        const raiz = await navigator.storage.getDirectory();
        try { await raiz.getFileHandle('fuera.wav'); return false; } catch (_e) { return true; }
      }), 'un nombre con rutas no sale de la carpeta');
      await sinFallos('sin excepciones al recortar y renombrar');
      await pagina.evaluate(async () => {
        const carpeta = await (await navigator.storage.getDirectory()).getDirectoryHandle('grabaciones-del-mando');
        for await (const [archivo] of carpeta.entries()) if (archivo.startsWith('sonda') || archivo.startsWith('fuera')) await carpeta.removeEntry(archivo);
      });
    }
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
  if (fallos) { console.error('INSTRUMENTOS VASCOS CONTRA RAVERO REAL: ' + fallos + ' fallo(s).'); process.exit(1); }
  console.log('INSTRUMENTOS VASCOS CONTRA RAVERO REAL: ttun-ttun, pandero, alboka, trikitixa y recortes se sostienen contra el motor de verdad.');
  process.exit(0);
})();
