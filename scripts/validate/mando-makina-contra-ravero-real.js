#!/usr/bin/env node
/**
 * LA MAKINA DEL MANDO, CONTRA EL RAVERO REAL (2026-11-23).
 * ========================================================
 * Como mando-metales-contra-ravero-real.js: Chrome headless con el Ravero de verdad → relé real → un mando falso. Se
 * mide la salida del máster (no se oye: --mute-audio): dice que SUENAN, que caen en la rejilla y que callan, no que
 * suenen BIEN; eso es cosa de oído.
 *   1. Ravero dice que sabe tocar la caja de ritmos, la 303 y el arpegiador.
 *   2. LA CAJA SOLA (sin música): las cinco máquinas suenan con su voz propia, el grupo de batería se aparta, el
 *      relleno, el desorden y el shuffle no rompen nada, y calla al pararla y sola si el móvil se calla.
 *   3. LA 303 SOLA: suena en la nota que dice la escala, los mandos se giran sin la línea, calla y devuelve el bajo.
 *   4. EL ARPEGIADOR: suena con el sonido del teclado y para.
 *   5. LA PALANCA, EL MOTION Y LOS ACORDES DE MEMORIA: la palanca dobla y abre la 303 y vuelve; el motion gira el corte
 *      paso a paso y se borra; la caja guarda el suyo; una tecla de memoria toca el acorde entero y lo pasa al arpegio.
 *   6. CON LA RADIO (una de mentira: otro contexto con su entrada y su rejilla): la caja suena con las muestras.
 *   7. CON LA CANCIÓN: cada golpe cae en su semicorchea y en el paso del compás que dice el patrón (con unos kits
 *      falsos, MaquinasDeRitmo, que apuntan qué se pidió); A → B cambia en el 1; el pánico calla y no vuelve.
 *
 * Uso:  node scripts/validate/mando-makina-contra-ravero-real.js   (npm run validate:mando:makina)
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
const PUERTO_RELE = Number(process.env.PUERTO_RELE || 8197);
const MIME = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac',
  '.png': 'image/png', '.svg': 'image/svg+xml',
};
const PICO_QUE_SUENA = 0.01;
const PICO_CALLADO = 0.003;

let fallos = 0;
function comprobar(condicion, mensaje) {
  if (condicion) console.log('  OK  ' + mensaje);
  else { console.error('  FALLA  ' + mensaje); fallos += 1; }
}
const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));
async function esperarHasta(condicion, ms, paso = 50) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (await condicion()) return true;
    await esperar(paso);
  }
  return Boolean(await condicion());
}

function arrancarServidor() {
  const servidor = http.createServer((peticion, respuesta) => {
    let relativa = decodeURIComponent(peticion.url.split('?')[0]);
    if (relativa === '/') relativa = '/index.html';
    const archivo = path.join(repo, relativa);
    if (!archivo.startsWith(repo) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
      respuesta.writeHead(404); respuesta.end(); return;
    }
    respuesta.writeHead(200, { 'Content-Type': MIME[path.extname(archivo)] || 'application/octet-stream' });
    fs.createReadStream(archivo).pipe(respuesta);
  });
  return new Promise((resolver) => servidor.listen(0, '127.0.0.1', () => resolver(servidor)));
}

function abrirMando() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocketCliente('ws://127.0.0.1:' + PUERTO_RELE);
    const cliente = {
      mandar: (mensaje) => ws.send(JSON.stringify(Object.assign({ v: 1 }, mensaje))),
      cerrar: () => { try { ws.close(); } catch (_e) { /* ya cerrado */ } },
    };
    ws.on('error', reject);
    ws.on('open', () => {
      ws.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'mando', nombre: 'sonda-makina' }));
      resolve(cliente);
    });
  });
}

const fila = (texto) => Array.from({ length: 16 }, (_vacio, paso) => (texto[paso] === 'x' ? 2 : texto[paso] === 'o' ? 1 : 0));
const HOUSE = { kick: fila('x...x...x...x...'), clap: fila('....x.......x...'), hihat: fila('..o...o...o...o.') };
const PATRONES = {
  808: { kick: fila('x.....o...o.....'), snare: fila('....x.......x...'), hihat: fila('o.o.o.o.o.o.o.oo'), cowbell: fila('..........o....o') },
  909: HOUSE,
  707: { kick: fila('x...x...x...x...'), snare: fila('....x.......x...'), hihat: fila('oooooooooooooooo') },
  727: { conga: fila('..o..o....o..o..'), bongo: fila('o...o.o.o...o.o.'), cowbell: fila('x.o.o.x.o.x.o.o.') },
  cr78: { kick: fila('x.....o.x.......'), rimshot: fila('....o.......o...'), hihat: fila('o.o.o.o.o.o.o.o.') },
  606: { kick: fila('x...x...x...x...'), snare: fila('....o.......o..o'), hihat: fila('oooooooooooooooo'), 'hihat-open': fila('..o...o...o...o.') },
};

(async () => {
  const servidor = await arrancarServidor();
  const puertoWeb = servidor.address().port;
  const rele = spawn('node', [RUTA_RELE, String(PUERTO_RELE), '--sin-token'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let logRele = '';
  rele.stdout.on('data', (dato) => { logRele += dato.toString(); });
  rele.stderr.on('data', (dato) => { logRele += dato.toString(); });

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
    pagina.on('pageerror', (error) => erroresPagina.push(error.message));
    await pagina.goto('http://127.0.0.1:' + puertoWeb + '/index.html?mando=ws://127.0.0.1:' + PUERTO_RELE, { waitUntil: 'networkidle2', timeout: 60000 });
    await esperar(3000);
    comprobar(await esperarHasta(() => logRele.includes('+ ravero conectado'), 6000), 'el Ravero real abre su socket contra el relé');
    mando = await abrirMando();
    await esperarHasta(() => logRele.includes('+ mando conectado'), 6000);

    let fallosVistos = await pagina.evaluate(() => (window.RedDeFallos ? window.RedDeFallos.fallos().length : 0));
    let erroresVistos = 0;
    const sinFallos = async (mensaje) => {
      const todos = await pagina.evaluate(() => (window.RedDeFallos ? window.RedDeFallos.fallos().map((fallo) => String(fallo.contexto || '') + ': ' + String((fallo.error && fallo.error.message) || fallo.mensaje || fallo.error || '')) : []));
      const nuevos = todos.slice(fallosVistos).concat(erroresPagina.slice(erroresVistos));
      fallosVistos = todos.length;
      erroresVistos = erroresPagina.length;
      comprobar(nuevos.length === 0, mensaje + (nuevos.length ? ' — ' + nuevos.slice(0, 3).join(' | ') : ''));
    };

    mando.mandar({ tipo: 'disparo', efecto: 'zap', t: 1000 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => Boolean(window.audioCtx) && window.audioCtx.state === 'running'), 4000), 'el audio despierta');
    const capacidades = await pagina.evaluate(() => Object.keys(window.MandoMovil.extensiones));
    comprobar(['caja-de-ritmos', 'acid', 'arpegiador'].every((capacidad) => capacidades.includes(capacidad)), 'Ravero dice que sabe tocar la caja de ritmos, la 303 y el arpegiador');
    await pagina.evaluate(() => {
      const ctx = window.audioCtx;
      const analizador = ctx.createAnalyser();
      analizador.fftSize = 16384;
      analizador.smoothingTimeConstant = 0;
      window.masterBus.connect(analizador);
      const datos = new Float32Array(analizador.fftSize);
      const sonda = { pico: 0, analizador };
      setInterval(() => {
        analizador.getFloatTimeDomainData(datos);
        for (const valor of datos) sonda.pico = Math.max(sonda.pico, Math.abs(valor));
      }, 20);
      window.__sondaMakina = sonda;
    });
    const pico = () => pagina.evaluate(() => { const valor = window.__sondaMakina.pico; window.__sondaMakina.pico = 0; return valor; });
    const ahoraEnAudio = () => pagina.evaluate(() => window.audioCtx.currentTime);
    const hastaElAudio = (segundos) => esperarHasta(() => pagina.evaluate((hasta) => window.audioCtx.currentTime >= hasta, segundos), 8000, 10);
    const picoDentroDe = async (desde, hasta) => {
      const ahora = await ahoraEnAudio();
      await hastaElAudio(ahora + desde);
      await pico();
      await hastaElAudio(ahora + hasta);
      return pico();
    };
    const aportes = () => pagina.evaluate(() => Object.keys(window.MandoMovil.aportes || {}));
    await esperar(800);
    await pico();

    console.log('LA CAJA SOLA, SIN MÚSICA:');
    comprobar(await pagina.evaluate(() => window.state.playing !== true), 'Ravero está parado');
    for (const maquina of ['808', '909', '707', '727', 'cr78', '606']) {
      mando.mandar({ tipo: 'caja-de-ritmos', maquina, compases: [PATRONES[maquina]], nivel: 0.8 });
      const suena = await picoDentroDe(0.3, 1.5);
      comprobar(suena > PICO_QUE_SUENA && suena < 1, 'la ' + maquina + ' suena sola, sin saturar (pico ' + suena.toFixed(3) + ')');
    }
    const aportesDeLaCaja = await aportes();
    comprobar(aportesDeLaCaja.includes('cajaDeRitmosDelMovil'), 'mientras suena, el grupo de batería de Ravero se aparta (' + aportesDeLaCaja.join(', ') + ')');
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '909', compases: [HOUSE], nivel: 0.8, swing: 0.5, afinacion: { kick: -5 }, caida: { kick: 1.8, clap: 0.4 } });
    mando.mandar({ tipo: 'caja-de-ritmos', relleno: true });
    mando.mandar({ tipo: 'caja-de-ritmos', desorden: 0.7 });
    const conTodo = await picoDentroDe(0.3, 2.5);
    mando.mandar({ tipo: 'caja-de-ritmos', desorden: 0 });
    comprobar(conTodo > PICO_QUE_SUENA && conTodo < 1, 'con shuffle, afinación, cola, relleno y desorden sigue sonando (pico ' + conTodo.toFixed(3) + ')');
    await sinFallos('sin excepciones en la caja sola');
    mando.mandar({ tipo: 'caja-de-ritmos', compases: [] });
    // Lo ya programado acaba su cola (la del bombo con Cola 1,8 y el plato tras el relleno duran más de un segundo).
    const trasParar = await picoDentroDe(2.2, 3);
    comprobar(trasParar < PICO_CALLADO, 'al pararla calla (pico ' + trasParar.toFixed(4) + ')');
    comprobar(!(await aportes()).includes('cajaDeRitmosDelMovil'), 'y Ravero recupera su batería');
    // Grabar tocando (11-23): el golpe del móvil suena al momento, también sin patrón.
    const golpesAntes = await pagina.evaluate(() => window.MandoMovil.cajaDeRitmos.golpesYa());
    mando.mandar({ tipo: 'caja-de-ritmos', golpe: 'snare', maquina: '909', velocidad: 1 });
    const elGolpe = await picoDentroDe(0, 0.8);
    const golpesDespues = await pagina.evaluate(() => window.MandoMovil.cajaDeRitmos.golpesYa());
    comprobar(golpesDespues === golpesAntes + 1 && elGolpe > PICO_QUE_SUENA && elGolpe < 1, '✋ un golpe tocado en el móvil suena al momento, sin patrón (pico ' + elGolpe.toFixed(3) + ')');
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '808', compases: [PATRONES['808']], nivel: 0.8 });
    // PRIMERO que llegue (11-23): la caja anterior estaba callada, así que «ninguna caja» era cierto ANTES de que el
    // patrón cruzase el relé; la prueba pasaba sin ver la caducidad y la 808 sonaba luego encima de la medida de la 303
    // («la tónica medida 49,8 Hz»: su bombo), una de cada dos o tres pasadas.
    const llegoLaCaja = await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.cajaDeRitmos.cuantas() === 1), 4000, 50);
    comprobar(llegoLaCaja && await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.cajaDeRitmos.cuantas() === 0), 11000, 200), 'si el móvil se calla, la caja para sola (8 s)');
    // Los últimos golpes ya estaban programados por delante y el bombo de la 808 dura 1,1 s: se espera a su cola.
    await picoDentroDe(0, 1.6);

    console.log('LA 303 SOLA:');
    // Una sola nota ligada (slide en todos los pasos): un tono continuo cuya fundamental se puede medir.
    const ligada = Array.from({ length: 16 }, () => ({ g: 0, s: true }));
    mando.mandar({ tipo: 'acid', pasos: ligada, corte: 0.5, resonancia: 0.3, envolvente: 0.2, caida: 0.5, onda: 'sierra', nivel: 0.8 });
    const suenaLa303 = await picoDentroDe(0.4, 1.2);
    comprobar(suenaLa303 > PICO_QUE_SUENA && suenaLa303 < 1, 'la 303 suena sola, sin saturar (pico ' + suenaLa303.toFixed(3) + ')');
    const { esperada, medida } = await pagina.evaluate(() => {
      const midi = window.MandoMovil.acid.notaDelPaso({ g: 0, o: 0 }, 0);
      const esperadaHz = 440 * 2 ** ((midi - 69) / 12);
      const analizador = window.__sondaMakina.analizador;
      const bins = new Float32Array(analizador.frequencyBinCount);
      analizador.getFloatFrequencyData(bins);
      const anchura = window.audioCtx.sampleRate / analizador.fftSize;
      let mejor = Math.floor(35 / anchura);
      for (let indice = mejor; indice <= Math.ceil(170 / anchura); indice += 1) if (bins[indice] > bins[mejor]) mejor = indice;
      return { esperada: esperadaHz, medida: mejor * anchura };
    });
    // Si falla, qué más sonaba (11-23: una de cada tres pasadas medía 49,8 Hz con la 303 sola).
    const queSuena = Math.abs(medida - esperada) < 4 ? '' : ' — suena: ' + JSON.stringify(await pagina.evaluate(() => ({ playing: window.state.playing, genero: window.state.autoComposerGenre, cajas: window.MandoMovil.cajaDeRitmos.cuantas(), lineas: window.MandoMovil.acid.__estado().map((linea) => linea.voz + ':' + linea.midi), aportes: Object.keys(window.MandoMovil.aportes || {}), arpegio: window.MandoMovil.arpegiador && window.MandoMovil.arpegiador.cuantos && window.MandoMovil.arpegiador.cuantos() })));
    comprobar(Math.abs(medida - esperada) < 4, 'en la nota de la escala: la tónica (' + esperada.toFixed(1) + ' Hz, medida ' + medida.toFixed(1) + ' Hz)' + queSuena);
    comprobar((await aportes()).includes('acidDelMovil'), 'mientras suena, el grupo de bajo de Ravero se aparta');
    mando.mandar({ tipo: 'acid', mandos: { corte: 0.9, resonancia: 0.95 } });
    await esperar(300);
    comprobar(await pagina.evaluate(() => Object.values(window.MandoMovil.acid.mandosDe('sonda-makina') || window.MandoMovil.acid.mandosDe('mando') || {}).length === 4 || window.MandoMovil.acid.cuantas() === 1), 'girar los mandos sin la línea no la para');
    const lineaDeAcid = [{ g: 0, a: true }, null, { g: 0, o: 1 }, { g: 3, s: true }, { g: 4 }, null, { g: 0, a: true }, { g: 6, o: -1 }, null, { g: 2 }, { g: 0, s: true }, { g: 0, a: true, o: 1 }, null, { g: 4 }, { g: 2, a: true }, null];
    mando.mandar({ tipo: 'acid', pasos: lineaDeAcid, corte: 0.3, resonancia: 0.8, envolvente: 0.7, caida: 0.3, onda: 'cancion', nivel: 0.8 });
    const conAcentos = await picoDentroDe(0.3, 1.5);
    comprobar(conAcentos > PICO_QUE_SUENA && conAcentos < 1, 'una línea con acentos, slides y octavas suena con la 303 de la canción (pico ' + conAcentos.toFixed(3) + ')');
    // El pedal (11-23): detrás del filtro, ensucia (más agudos que la limpia) sin saturar, y sin pedal se desconecta.
    const brillo = () => pagina.evaluate(async () => {
      const analizador = window.__sondaMakina.analizador;
      const bins = new Float32Array(analizador.frequencyBinCount);
      const anchura = window.audioCtx.sampleRate / analizador.fftSize;
      let agudos = 0;
      let todo = 0;
      for (let foto = 0; foto < 12; foto += 1) {
        analizador.getFloatFrequencyData(bins);
        bins.forEach((decibelios, indice) => { const energia = 10 ** (decibelios / 10); todo += energia; if (indice * anchura > 1500) agudos += energia; });
        await new Promise((listo) => setTimeout(listo, 60));
      }
      return todo > 0 ? agudos / todo : 0;
    });
    const brilloLimpio = await brillo();
    mando.mandar({ tipo: 'acid', pedal: 0.9 });
    await picoDentroDe(0.2, 0.4);
    const conPedal = await picoDentroDe(0.2, 1.4);
    const brilloRoto = await brillo();
    const estadoDelPedal = await pagina.evaluate(() => window.MandoMovil.acid.__estado()[0]);
    mando.mandar({ tipo: 'acid', pedal: 0 });
    await esperar(600);
    const trasQuitarlo = await pagina.evaluate(() => window.MandoMovil.acid.__estado()[0]);
    comprobar(estadoDelPedal.pedal === 0.9 && estadoDelPedal.pedalConectado && conPedal > PICO_QUE_SUENA && conPedal < 1 && brilloRoto > brilloLimpio * 1.5 && !trasQuitarlo.pedalConectado,
      '🔥 pedal: la 303 se rompe sin saturar y al quitarlo se desconecta (pico ' + conPedal.toFixed(3) + ', agudos ' + (100 * brilloLimpio).toFixed(1) + ' % → ' + (100 * brilloRoto).toFixed(1) + ' %)');
    await sinFallos('sin excepciones en la 303');

    console.log('LA VOZ MONO, ENCIMA DE LA 303:');
    comprobar((await pagina.evaluate(() => Object.keys(window.MandoMovil.extensiones))).includes('acid-mono'), 'Ravero dice que sabe tocar la voz mono');
    mando.mandar({ tipo: 'acid', voz: 'mono', pasos: ligada, corte: 0.6, resonancia: 0.2, envolvente: 0.3, caida: 0.5, onda: 'sierra', nivel: 0.8 });
    const lasDos = await picoDentroDe(0.4, 1.4);
    const voces = await pagina.evaluate(() => ({ estado: window.MandoMovil.acid.__estado(), tonica303: window.MandoMovil.acid.notaDelPaso({ g: 0, o: 0 }, 0) }));
    const mono = voces.estado.find((linea) => linea.voz === 'mono');
    comprobar(voces.estado.length === 2 && voces.estado.some((linea) => linea.voz === '303'), 'la 303 y la mono suenan a la vez, cada una con su línea');
    comprobar(lasDos > PICO_QUE_SUENA && lasDos < 1, 'las dos juntas, sin saturar (pico ' + lasDos.toFixed(3) + ')');
    comprobar(mono && mono.midi === voces.tonica303 + 12, 'la mono, una octava por encima de la 303 (midi ' + (mono && mono.midi) + ' frente a ' + voces.tonica303 + ')');
    // Transportar en vivo (11-23): la línea entera sube los peldaños de la tecla, con la línea o en un mensaje suelto.
    mando.mandar({ tipo: 'acid', voz: 'mono', pasos: ligada, corte: 0.6, resonancia: 0.2, envolvente: 0.3, caida: 0.5, onda: 'sierra', nivel: 0.8, desplazamiento: 4 });
    await picoDentroDe(0.3, 0.8);
    const subida4 = await pagina.evaluate(() => ({ midi: window.MandoMovil.acid.__estado().find((linea) => linea.voz === 'mono').midi, esperada: window.MandoMovil.acid.notaDelPaso({ g: 4, o: 0 }, 0, 48) }));
    mando.mandar({ tipo: 'acid', voz: 'mono', desplazamiento: 2 });
    await picoDentroDe(0.3, 0.8);
    const subida2 = await pagina.evaluate(() => ({ midi: window.MandoMovil.acid.__estado().find((linea) => linea.voz === 'mono').midi, esperada: window.MandoMovil.acid.notaDelPaso({ g: 2, o: 0 }, 0, 48) }));
    comprobar(subida4.midi === subida4.esperada && subida2.midi === subida2.esperada, '🎹 transportar en vivo: la línea sube a la tecla (midi ' + subida4.midi + ' y ' + subida2.midi + ', esperadas ' + subida4.esperada + ' y ' + subida2.esperada + ')');
    mando.mandar({ tipo: 'acid', voz: 'mono', pasos: [] });
    await esperar(300);
    comprobar(await pagina.evaluate(() => window.MandoMovil.acid.cuantas() === 1 && window.MandoMovil.acid.__estado()[0].voz === '303'), 'callar la mono deja sonando la 303');
    await sinFallos('sin excepciones en la voz mono');
    mando.mandar({ tipo: 'acid', pasos: [] });
    const trasLa303 = await picoDentroDe(1.5, 2.3);   // tras la cola de la reverb
    comprobar(trasLa303 < PICO_CALLADO && !(await aportes()).includes('acidDelMovil'), 'al pararla calla y el bajo vuelve (pico ' + trasLa303.toFixed(4) + ')');

    console.log('EL ARPEGIADOR:');
    mando.mandar({ tipo: 'arpegiador', on: true, modo: 'vaiven', division: 1, octavas: 2, compuerta: 0.6, sonido: 'piano', nivel: 0.8 });
    const arpegia = await esperarHasta(async () => (await picoDentroDe(0, 0.4)) > PICO_QUE_SUENA, 20000, 100);
    comprobar(arpegia, 'el arpegio suena con el piano del teclado (cuando su banco ha llegado)');
    mando.mandar({ tipo: 'arpegiador', on: false });
    const trasElArpegio = await picoDentroDe(1.2, 2);
    comprobar(trasElArpegio < PICO_CALLADO && await pagina.evaluate(() => window.MandoMovil.arpegiador.cuantos() === 0), 'al soltarlo para (pico ' + trasElArpegio.toFixed(4) + ')');
    // EL VIOLÍN (24-12): en semicorcheas y con la compuerta corta es donde un arco lento se quedaría mudo.
    mando.mandar({ tipo: 'arpegiador', on: true, modo: 'sube', division: 1, octavas: 2, compuerta: 0.6, sonido: 'violin', nivel: 0.8 });
    let picoDelViolin = 0;
    const suenaElViolin = await esperarHasta(async () => (picoDelViolin = await picoDentroDe(0, 0.4)) > PICO_QUE_SUENA, 20000, 100);
    comprobar(suenaElViolin, 'el arpegio suena con el violín, en semicorcheas (pico ' + picoDelViolin.toFixed(4) + ')');
    mando.mandar({ tipo: 'arpegiador', on: false });
    const trasElViolin = await picoDentroDe(1.2, 2);
    comprobar(trasElViolin < PICO_CALLADO, 'y al soltarlo calla (pico ' + trasElViolin.toFixed(4) + ')');
    await sinFallos('sin excepciones en el arpegiador');

    console.log('LA PALANCA, EL MOTION Y LOS ACORDES DE MEMORIA:');
    mando.mandar({ tipo: 'acid', pasos: ligada, corte: 0.3, resonancia: 0.3, envolvente: 0.2, caida: 0.5, onda: 'sierra', nivel: 0.8 });
    await picoDentroDe(0.2, 0.5);
    mando.mandar({ tipo: 'acid', bender: { tono: 1, filtro: 1 } });
    await picoDentroDe(0.3, 0.5);
    const conPalanca = await pagina.evaluate(() => window.MandoMovil.acid.__estado()[0]);
    comprobar(Math.abs(conPalanca.detune - 200) < 25 && conPalanca.efectivos && conPalanca.efectivos.corte > 0.8, '🕹 la palanca de la 303 sube un tono (detune ' + Math.round(conPalanca.detune) + ' c) y abre el filtro (corte ' + (conPalanca.efectivos ? conPalanca.efectivos.corte.toFixed(2) : '—') + ')');
    mando.mandar({ tipo: 'acid', bender: { tono: 0, filtro: 0 } });
    await picoDentroDe(0.3, 0.5);
    const sinPalanca = await pagina.evaluate(() => window.MandoMovil.acid.__estado()[0]);
    comprobar(Math.abs(sinPalanca.detune) < 25 && sinPalanca.efectivos === null, 'y al soltarla vuelve a su sitio');
    // Un vaivén 0,1 / 0,9 y no una rampa (11-23): la lectura cae en un paso cualquiera, y la rampa pasaba por 0,27 y 0,33
    // —a menos de 0,05 del corte de base—, así que la prueba fallaba una de cada ocho veces con el motion bien.
    const vaiven = Array.from({ length: 16 }, (_vacio, paso) => (paso % 2 ? 0.9 : 0.1));
    mando.mandar({ tipo: 'acid', motion: { pasos: 16, corte: vaiven } });
    await picoDentroDe(0.3, 1.2);
    const conMotion = await pagina.evaluate(() => window.MandoMovil.acid.__estado()[0]);
    comprobar(conMotion.motion && conMotion.efectivos && Math.abs(conMotion.efectivos.corte - 0.3) > 0.05, '⏺ el motion de la 303 gira el corte paso a paso (ahora ' + (conMotion.efectivos ? conMotion.efectivos.corte.toFixed(2) : '—') + ' en vez de 0,30)');
    mando.mandar({ tipo: 'acid', pasos: ligada, corte: 0.3, resonancia: 0.3, envolvente: 0.2, caida: 0.5, onda: 'sierra', nivel: 0.8 });
    await picoDentroDe(0.2, 0.4);
    comprobar(await pagina.evaluate(() => window.MandoMovil.acid.__estado()[0].motion), 'el motion sigue aunque el móvil recuerde la línea');
    mando.mandar({ tipo: 'acid', motion: null });
    await picoDentroDe(0.2, 0.4);
    comprobar(await pagina.evaluate(() => !window.MandoMovil.acid.__estado()[0].motion), 'y se borra con motion:null');
    mando.mandar({ tipo: 'acid', pasos: [] });
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '909', compases: [HOUSE], nivel: 0.8 });
    mando.mandar({ tipo: 'caja-de-ritmos', motion: { pasos: 32, desorden: Array.from({ length: 32 }, (_v, paso) => (paso < 16 ? 0 : 0.7)), afinacion: { kick: Array.from({ length: 32 }, (_v, paso) => (paso % 4) - 2) } } });
    const cajaConMotion = await picoDentroDe(0.3, 1.5);
    comprobar(await pagina.evaluate(() => window.MandoMovil.cajaDeRitmos.conMotion()) && cajaConMotion > PICO_QUE_SUENA, '⏺ la caja guarda su motion (desorden y afinación del bombo) y sigue sonando');
    mando.mandar({ tipo: 'caja-de-ritmos', compases: [] });
    await sinFallos('sin excepciones en la palanca y el motion');
    await picoDentroDe(1.5, 2);
    mando.mandar({ tipo: 'stab', tecla: 0, on: true, raiz: 9, forma: [0, 3, 7, 10], sonido: 'piano', nivel: 0.8, velocidad: 0.85, t: 5000 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.arpegiador.stabs() === 1), 3000), '🎹 una tecla de memoria toca el acorde entero');
    const stab = await picoDentroDe(0, 0.4);
    comprobar(stab > PICO_QUE_SUENA && stab < 1, 'y suena (pico ' + stab.toFixed(3) + ')');
    comprobar(JSON.stringify(await pagina.evaluate(() => window.MandoMovil.arpegiador.notasDelStab(9, [0, 3, 7, 10]))) === JSON.stringify([57, 60, 64, 67]), 'La menor 7 sobre La3: La, Do, Mi, Sol');
    mando.mandar({ tipo: 'stab', tecla: 0, on: false });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.arpegiador.stabs() === 0), 2000), 'al soltar la tecla se suelta el acorde');
    mando.mandar({ tipo: 'arpegiador', on: true, modo: 'sube', division: 1, octavas: 1, compuerta: 0.6, sonido: 'piano', nivel: 0.8 });
    mando.mandar({ tipo: 'stab', tecla: 3, on: true, raiz: 2, forma: [0, 4, 7], sonido: 'piano', nivel: 0.8 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.arpegiador.acordesDelStab().some((acorde) => JSON.stringify(acorde) === '[2,6,9]')), 2000), 'arpegiando, la tecla de memoria pone su acorde al arpegio (Re mayor)');
    mando.mandar({ tipo: 'arpegiador', bender: { tono: -1, brillo: 0.8 } });
    await picoDentroDe(0.2, 0.5);
    mando.mandar({ tipo: 'stab', tecla: 3, on: false });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.arpegiador.acordesDelStab().every((acorde) => acorde === null)), 2000), 'y al soltarla el arpegio vuelve al acorde que suena');
    mando.mandar({ tipo: 'arpegiador', on: false });
    await sinFallos('sin excepciones en los acordes de memoria y la palanca del arpegio');

    console.log('CON LA RADIO:');
    // Una radio de mentira: otro AudioContext con su entrada para el mando y su rejilla, como la deja el reproductor.
    const radio = await pagina.evaluate(async () => {
      const ctx = new AudioContext();
      await ctx.resume();
      const salida = ctx.createGain();
      const analizador = ctx.createAnalyser();
      analizador.fftSize = 2048;
      salida.connect(analizador);
      salida.connect(ctx.destination);
      const datos = new Float32Array(analizador.fftSize);
      const sonda = { pico: 0, porLasMaquinas: 0, ctx };
      setInterval(() => { analizador.getFloatTimeDomainData(datos); for (const valor of datos) sonda.pico = Math.max(sonda.pico, Math.abs(valor)); }, 20);
      const original = window.MandoMovil.dondeSuena;
      window.MandoMovil.dondeSuena = () => ({ ctx, salida, enRadio: true, rejilla: { ancla: 0, paso: 0.125 } });
      // MaquinasDeRitmo está congelado: se espía sustituyendo el objeto entero.
      const deVerdad = window.MaquinasDeRitmo;
      window.MaquinasDeRitmo = Object.assign({}, deVerdad, { tocar: (golpe) => { const sono = deVerdad.tocar(golpe); if (sono && golpe.ctx === ctx) sonda.porLasMaquinas += 1; return sono; } });
      window.__radioDeMentira = { sonda, deshacer: () => { window.MandoMovil.dondeSuena = original; window.MaquinasDeRitmo = deVerdad; ctx.close(); } };
      return ctx.state;
    });
    comprobar(radio === 'running', 'la radio de mentira suena');
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [PATRONES['707']], nivel: 0.8 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.__radioDeMentira.sonda.porLasMaquinas >= 4), 15000), 'con la radio, la caja suena con las muestras de la 707 (MaquinasDeRitmo en el contexto de la radio)');
    await esperar(900);   // en la radio la caja programa 0,6 s por delante (12-24): que lo repartido llegue a sonar
    const picoEnLaRadio = await pagina.evaluate(() => { const valor = window.__radioDeMentira.sonda.pico; window.__radioDeMentira.sonda.pico = 0; return valor; });
    comprobar(picoEnLaRadio > PICO_QUE_SUENA && picoEnLaRadio < 1, 'y se oye por la entrada de la radio, sin saturar (pico ' + picoEnLaRadio.toFixed(3) + ')');
    mando.mandar({ tipo: 'caja-de-ritmos', compases: [] });
    await esperar(500);
    await pagina.evaluate(() => window.__radioDeMentira.deshacer());
    await sinFallos('sin excepciones con la radio');

    console.log('CON LA CANCIÓN:');
    await pagina.evaluate(async () => {
      window.setAutoComposerGenre('techno', { apply: true });
      window.setAutoComposerEnabled(true);
      await new Promise((resolver) => setTimeout(resolver, 5000));
      // Unos kits falsos: apuntan qué pieza se pidió y cuándo, y no suenan.
      window.__golpesDeLaMakina = [];
      // El paso del compás de cada golpe se mide AL PEDIRLO, con la rejilla del motor de ese momento (step + nextNoteTime):
      // medido después, un cambio de tempo de la canción lo movería.
      window.MaquinasDeRitmo = {
        tocar: (golpe) => {
          const indice = Number(window.state.step) + (golpe.cuando - Number(window.state.nextNoteTime)) / window.stepDuration();
          window.__golpesDeLaMakina.push({ pieza: golpe.pieza, cuando: golpe.cuando, maquina: golpe.maquina, desvio: Math.abs(indice - Math.round(indice)), paso: ((Math.round(indice) % 16) + 16) % 16,
            absoluto: Math.round(Number(window.state.playbackStepCounter) + (golpe.cuando - Number(window.state.nextNoteTime)) / window.stepDuration()) });
          return true;
        },
      };
    });
    comprobar(await pagina.evaluate(() => window.state.playing === true), 'la canción suena (techno)');
    const soloBombo = { kick: fila('x.......o.......') };
    const soloCaja = { snare: fila('....x.......x...') };
    // Se espera por el reloj de AUDIO: en Chrome headless va más despacio que el de la pared (medido: 1 s de audio en 2,5 s).
    const segundosDeAudio = async (segundos) => { const desde = await ahoraEnAudio(); await esperarHasta(() => pagina.evaluate((hasta) => window.audioCtx.currentTime >= hasta, desde + segundos), 20000, 20); };
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [soloBombo], nivel: 0.8 });
    await segundosDeAudio(2.5);
    const enLaRejilla = await pagina.evaluate(() => window.__golpesDeLaMakina.slice());
    comprobar(enLaRejilla.length >= 2, 'la caja toca con la canción (' + enLaRejilla.length + ' golpes en 2,5 s de audio)');
    comprobar(enLaRejilla.every((golpe) => golpe.desvio < 0.01), 'cada golpe cae en su semicorchea');
    comprobar(enLaRejilla.every((golpe) => golpe.pieza === 'kick' && golpe.maquina === '707' && (golpe.paso === 0 || golpe.paso === 8)), 'y en los pasos del patrón, el 1 y el 9 (' + [...new Set(enLaRejilla.map((golpe) => golpe.paso))].join(', ') + ')');
    // A → B: el cambio entra en el 1 del compás siguiente, no a mitad.
    await pagina.evaluate(() => { window.__golpesDeLaMakina = []; });
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [soloCaja], nivel: 0.8, alCompas: true });
    await segundosDeAudio(3);
    const cambio = await pagina.evaluate(() => {
      const golpes = window.__golpesDeLaMakina.map((golpe) => ({ pieza: golpe.pieza, indice: golpe.absoluto }));
      const primeraCaja = golpes.find((golpe) => golpe.pieza === 'snare');
      const bomboTrasLaCaja = primeraCaja ? golpes.some((golpe) => golpe.pieza === 'kick' && golpe.indice > primeraCaja.indice) : true;
      const compasDeLaCaja = primeraCaja ? Math.floor(primeraCaja.indice / 16) : null;
      const bomboEnEseCompas = primeraCaja ? golpes.some((golpe) => golpe.pieza === 'kick' && Math.floor(golpe.indice / 16) === compasDeLaCaja) : true;
      return { hayCaja: Boolean(primeraCaja), bomboTrasLaCaja, bomboEnEseCompas, golpes: golpes.map((golpe) => golpe.pieza[0] + golpe.indice).join(' ') };
    });
    comprobar(cambio.hayCaja && !cambio.bomboTrasLaCaja && !cambio.bomboEnEseCompas, 'A → B cambia en el 1: el compás de la caja ya no tiene bombo (' + cambio.golpes + ')');
    // El shuffle por pieza (11-23): con swing 0,6 general y el bombo a 0, las semicorcheas pares del charles llegan 0,3
    // pasos tarde y las del bombo, en su sitio.
    await pagina.evaluate(() => { window.__golpesDeLaMakina = []; });
    const todasLasSemicorcheas = { kick: fila('oooooooooooooooo'), hihat: fila('oooooooooooooooo') };
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [todasLasSemicorcheas], nivel: 0.8, swing: 0.6, swingPorPieza: { kick: 0 } });
    await segundosDeAudio(1.5);
    const conSwing = await pagina.evaluate(() => {
      const pares = (pieza) => window.__golpesDeLaMakina.filter((golpe) => golpe.pieza === pieza && golpe.desvio > 0.01 || (golpe.pieza === pieza && golpe.absoluto % 2 === 1));
      const retraso = (pieza) => { const golpes = pares(pieza); return golpes.length ? golpes.reduce((suma, golpe) => suma + golpe.desvio, 0) / golpes.length : null; };
      return { bombo: retraso('kick'), charles: retraso('hihat') };
    });
    comprobar(conSwing.bombo !== null && conSwing.bombo < 0.02 && conSwing.charles !== null && Math.abs(conSwing.charles - 0.3) < 0.04,
      '🚶 shuffle por pieza: el charles llega tarde y el bombo recto (retraso medio ' + (conSwing.charles ?? NaN).toFixed(2) + ' y ' + (conSwing.bombo ?? NaN).toFixed(2) + ' pasos)');
    // El relleno automático (11-23): con rellenoCada 4 y solo bombo, en el último compás de la frase entran caja o toms.
    await pagina.evaluate(() => { window.__golpesDeLaMakina = []; });
    let hayRelleno = false;
    for (let vuelta = 0; vuelta < 20 && !hayRelleno; vuelta += 1) {
      mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [soloBombo], nivel: 0.8, rellenoCada: 4 });   // como el móvil, cada poco
      await segundosDeAudio(1);
      hayRelleno = await pagina.evaluate(() => window.__golpesDeLaMakina.some((golpe) => golpe.pieza !== 'kick' && golpe.pieza !== 'crash' && golpe.pieza !== 'hihat-open'));
    }
    const delRelleno = await pagina.evaluate(() => {
      const golpes = window.__golpesDeLaMakina;
      const primero = golpes.find((golpe) => golpe.pieza !== 'kick' && golpe.pieza !== 'crash' && golpe.pieza !== 'hihat-open');
      if (!primero) return null;
      const compas = Math.floor(primero.absoluto / 16);
      const compasesConRelleno = new Set(golpes.filter((golpe) => golpe.pieza !== 'kick' && golpe.pieza !== 'crash' && golpe.pieza !== 'hihat-open').map((golpe) => Math.floor(golpe.absoluto / 16)));
      return { compas, compasesConRelleno: [...compasesConRelleno], segundaMitad: golpes.filter((golpe) => Math.floor(golpe.absoluto / 16) === compas && golpe.pieza !== 'kick').every((golpe) => golpe.absoluto % 16 >= 8) };
    });
    comprobar(hayRelleno && delRelleno && delRelleno.compasesConRelleno.length === 1 && delRelleno.segundaMitad,
      '🥁 relleno automático: un compás de cada frase, en su segunda mitad (' + JSON.stringify(delRelleno) + ')');
    // El feel por pieza (11-23): la caja siempre 15 ms tarde, el bombo en su sitio.
    await pagina.evaluate(() => { window.__golpesDeLaMakina = []; });
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [{ kick: fila('o...o...o...o...'), snare: fila('..o...o...o...o.') }], nivel: 0.8, feelPorPieza: { snare: 15 } });
    await segundosDeAudio(1.5);
    const conFeel = await pagina.evaluate(() => {
      const paso = window.stepDuration();
      const media = (pieza) => { const golpes = window.__golpesDeLaMakina.filter((golpe) => golpe.pieza === pieza); return golpes.length ? 1000 * paso * golpes.reduce((suma, golpe) => suma + golpe.desvio, 0) / golpes.length : null; };
      return { caja: media('snare'), bombo: media('kick') };
    });
    comprobar(conFeel.caja !== null && Math.abs(conFeel.caja - 15) < 2 && conFeel.bombo !== null && conFeel.bombo < 1,
      '🕰 feel por pieza: la caja 15 ms tarde y el bombo en su sitio (' + (conFeel.caja ?? NaN).toFixed(1) + ' y ' + (conFeel.bombo ?? NaN).toFixed(1) + ' ms)');
    // La cadena (11-23): A A A B — el compás de caja solo en el cuarto de cada cuatro.
    await pagina.evaluate(() => { window.__golpesDeLaMakina = []; });
    for (let vuelta = 0; vuelta < 4; vuelta += 1) {
      mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [soloBombo, soloBombo, soloBombo, soloCaja], nivel: 0.8 });
      await segundosDeAudio(2.2);
    }
    const cadena = await pagina.evaluate(() => {
      const compasDe = (golpe) => Math.floor(golpe.absoluto / 16);
      const cajas = window.__golpesDeLaMakina.filter((golpe) => golpe.pieza === 'snare');
      const bombos = window.__golpesDeLaMakina.filter((golpe) => golpe.pieza === 'kick');
      return { cajas: cajas.length, bombos: bombos.length, cajasEnSuCompas: cajas.every((golpe) => compasDe(golpe) % 4 === 3), bomboFueraDeEse: bombos.every((golpe) => compasDe(golpe) % 4 !== 3) };
    });
    comprobar(cadena.cajas > 0 && cadena.bombos > 0 && cadena.cajasEnSuCompas && cadena.bomboFueraDeEse, '⛓ cadena A A A B: la caja solo en el cuarto compás de cada cuatro (' + JSON.stringify(cadena) + ')');
    // Silenciar en vivo (11-23): el bombo silenciado no suena y vuelve al quitarlo, sin tocar el patrón.
    const bomboYCaja = { kick: fila('o...o...o...o...'), snare: fila('....o.......o...') };
    await pagina.evaluate(() => { window.__golpesDeLaMakina = []; });
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [bomboYCaja], nivel: 0.8, silenciadas: ['kick'] });
    await segundosDeAudio(1.5);
    const silenciado = await pagina.evaluate(() => ({ bombos: window.__golpesDeLaMakina.filter((golpe) => golpe.pieza === 'kick').length, cajas: window.__golpesDeLaMakina.filter((golpe) => golpe.pieza === 'snare').length }));
    await pagina.evaluate(() => { window.__golpesDeLaMakina = []; });
    mando.mandar({ tipo: 'caja-de-ritmos', silenciadas: [] });
    await segundosDeAudio(1.5);
    const devuelto = await pagina.evaluate(() => window.__golpesDeLaMakina.filter((golpe) => golpe.pieza === 'kick').length);
    comprobar(silenciado.bombos === 0 && silenciado.cajas > 0 && devuelto > 0, '🔇 silenciar en vivo: sin bombo mientras está silenciado, y vuelve (' + JSON.stringify({ ...silenciado, devuelto }) + ')');
    // Redobles (11-23): el charles del paso 1 da tres golpes dentro de su semicorchea.
    await pagina.evaluate(() => { window.__golpesDeLaMakina = []; });
    const tresEnElUno = Array.from({ length: 16 }, (_vacio, paso) => (paso === 0 ? 3 : 1));
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [{ hihat: fila('o...............') }], redobles: [{ hihat: tresEnElUno }], nivel: 0.8 });
    await segundosDeAudio(2);
    const redoble = await pagina.evaluate(() => {
      const porCompas = {};
      for (const golpe of window.__golpesDeLaMakina.filter((golpe) => golpe.pieza === 'hihat')) {
        const compas = Math.floor((golpe.absoluto + 0.5) / 16);
        (porCompas[compas] = porCompas[compas] || []).push(Math.round(golpe.desvio * 100) / 100);
      }
      return Object.values(porCompas);
    });
    const completos = redoble.filter((golpes) => golpes.length === 3);
    comprobar(completos.length > 0 && completos.every((golpes) => golpes.sort().join() === '0,0.33,0.33'), '🔁 redoble: tres golpes del charles repartidos en su paso (' + JSON.stringify(redoble) + ')');
    // El bombeo (11-23): con bombeo, cada bombo de la caja hunde la música de Ravero.
    const antesDelBombeo = await pagina.evaluate(() => window.MandoMovil.cajaDeRitmos.bombeos());
    await pagina.evaluate(() => {
      window.__minimoDelDuck = 1;
      window.__vigiaDelDuck = setInterval(() => { window.__minimoDelDuck = Math.min(window.__minimoDelDuck, window.musicDuckGainNode.gain.value); }, 4);
    });
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [soloBombo], nivel: 0.8, bombeo: 0.8 });
    await segundosDeAudio(2);
    const bombeo = await pagina.evaluate((antes) => { clearInterval(window.__vigiaDelDuck); return { bombeos: window.MandoMovil.cajaDeRitmos.bombeos() - antes, minimo: Math.round(window.__minimoDelDuck * 100) / 100 }; }, antesDelBombeo);
    comprobar(bombeo.bombeos > 0 && bombeo.minimo < 0.8 && bombeo.minimo >= 0.3, '🫁 bombeo: el bombo de la caja hunde la música, sin pasarse (' + JSON.stringify(bombeo) + ')');
    // La probabilidad (11-23): charles a semicorcheas al 50 % y bombo a semicorcheas siempre: el charles suena la mitad.
    await pagina.evaluate(() => { window.__golpesDeLaMakina = []; });
    const mitad = Array.from({ length: 16 }, () => 0.5);
    for (let vuelta = 0; vuelta < 2; vuelta += 1) {
      mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [todasLasSemicorcheas], probabilidades: [{ hihat: mitad }], nivel: 0.8 });
      await segundosDeAudio(2);
    }
    const alAzar = await pagina.evaluate(() => ({ charles: window.__golpesDeLaMakina.filter((golpe) => golpe.pieza === 'hihat').length, bombos: window.__golpesDeLaMakina.filter((golpe) => golpe.pieza === 'kick').length }));
    const fraccion = alAzar.bombos ? alAzar.charles / alAzar.bombos : 0;
    comprobar(alAzar.bombos >= 24 && fraccion > 0.25 && fraccion < 0.75, '🎲 probabilidad: el charles al 50 % suena más o menos la mitad que el bombo (' + JSON.stringify(alAzar) + ')');
    await sinFallos('sin excepciones con la canción');
    // El pánico calla, y aunque el móvil siga recordando su patrón no vuelve hasta que pare él.
    // Como el móvil, que repite su patrón cada 3 s: con el reloj lento de headless, sin esto la caja ya habría caducado.
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [soloCaja], nivel: 0.8 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.cajaDeRitmos.cuantas() === 1), 3000), 'la caja sigue sonando antes del pánico');
    await pagina.evaluate(() => { window.MandoMovil.cajaDeRitmos.callar(); window.__golpesDeLaMakina = []; });
    for (let vez = 0; vez < 3; vez += 1) {
      mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [soloBombo], nivel: 0.8 });
      await segundosDeAudio(0.4);
    }
    const trasElPanico = await pagina.evaluate(() => ({ golpes: window.__golpesDeLaMakina.length, cajas: window.MandoMovil.cajaDeRitmos.cuantas() }));
    comprobar(trasElPanico.golpes === 0 && trasElPanico.cajas === 0, 'el pánico la calla y el recuerdo del móvil no la vuelve a encender (' + JSON.stringify(trasElPanico) + ')');
    mando.mandar({ tipo: 'caja-de-ritmos', compases: [] });
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [soloBombo], nivel: 0.8 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.__golpesDeLaMakina.length > 0), 10000), 'al pararla y arrancarla otra vez, vuelve');
    mando.mandar({ tipo: 'caja-de-ritmos', compases: [] });
    await sinFallos('sin excepciones al final');
  } catch (error) {
    console.error('  FALLA excepción en la sonda:', error && error.message);
    fallos += 1;
  } finally {
    try { if (mando) mando.cerrar(); } catch (_e) { /* ya cerrado */ }
    try { if (navegador) await navegador.close(); } catch (_e) { /* ya cerrado */ }
    try { servidor.close(); } catch (_e) { /* ya cerrado */ }
    try { if (rele && !rele.killed) rele.kill('SIGKILL'); } catch (_e) { /* ya muerto */ }
  }

  console.log('');
  if (fallos) { console.error('MAKINA CONTRA RAVERO REAL: ' + fallos + ' fallo(s).'); process.exit(1); }
  console.log('MAKINA CONTRA RAVERO REAL: la caja de ritmos, la 303 y el arpegiador suenan, caen en la rejilla y callan contra el motor de verdad.');
  process.exit(0);
})();
