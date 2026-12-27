#!/usr/bin/env node
/**
 * LAS VOCES, LOS PADS Y LAS GRABACIONES DEL MANDO, CONTRA EL RAVERO REAL (2026-10-01).
 * =====================================================================================
 * check:mando prueba todo esto contra un Ravero SIMULADO (un vm con audio de mentira). Aquí se
 * prueba contra el motor DE VERDAD, con las tres piezas reales en fila, como
 * mando-contra-ravero-real.js:
 *
 *   Chrome headless (Ravero real, ?mando=ws://…) → relé real (mando-ravero/rele/rele.js) → un mando falso
 *
 * Lo que se mira es lo que un vm no puede ver: que con el grafo de audio real nada lanza, que
 * SUENA (se mide la salida de la cadena de pads) y que los archivos se guardan de verdad:
 *   1. SIN PLAY — un pad despierta el audio y suena, sin que nadie le dé al play.
 *   2. VOCES — una voz llega en trozos, se afina, y suena en todos sus modos (también en el hilo
 *      aparte de «a compás»); la sola se enciende y se apaga.
 *   3. PADS — sirena, airhorn, zap, impacto, scratch, tape stop, reverse: suenan y no lanzan.
 *   4. GRABACIONES — una pista llega en trozos y se guarda en la carpeta interna; se lista, se lanza
 *      con efectos y en bucle, se ajusta sonando, se le baja el volumen y se para.
 *   5. PLATO — la grabación entra en el disco; bucle, volumen y automático no lanzan.
 *   6. TECLADO EN FILA — una tecla fuera de las dos octavas de siempre suena.
 *
 * Uso:  node scripts/validate/mando-voces-contra-ravero-real.js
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
const PUERTO_RELE = Number(process.env.PUERTO_RELE || 8198);
const MIME = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac',
  '.png': 'image/png', '.svg': 'image/svg+xml',
};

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
      ws.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'mando', nombre: 'sonda-voces' }));
      resolve(cliente);
    });
  });
}

/** PCM de 16 bits a 16 kHz en base64, troceado como lo manda el móvil. */
function vozEnTrozos(segundos, hercios) {
  const pcm = new Int16Array(Math.round(16000 * segundos));
  for (let i = 0; i < pcm.length; i += 1) pcm[i] = Math.round(Math.sin((2 * Math.PI * hercios * i) / 16000) * 12000 * Math.min(1, i / 200, (pcm.length - i) / 200));
  const texto = Buffer.from(pcm.buffer).toString('base64');
  const trozos = [];
  for (let i = 0; i < texto.length; i += 12000) trozos.push(texto.slice(i, i + 12000));
  return trozos;
}

/** Un WAV de 16 bits mono a 48 kHz, en base64 troceado: un golpe de tono y silencio. */
function wavEnTrozos(segundos) {
  const muestras = Math.round(48000 * segundos);
  const wav = Buffer.alloc(44 + muestras * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + muestras * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(48000, 24); wav.writeUInt32LE(96000, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(muestras * 2, 40);
  for (let i = 0; i < muestras; i += 1) wav.writeInt16LE(Math.round(Math.sin(i / 14) * 14000 * (i < 24000 ? 1 : 0.15)), 44 + i * 2);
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

    // Lo que ha fallado dentro de Ravero desde la última vez que se preguntó (RedDeFallos + excepciones de página).
    let fallosVistos = await pagina.evaluate(() => (window.RedDeFallos ? window.RedDeFallos.fallos().length : 0));
    let erroresVistos = 0;
    const fallosNuevos = async () => {
      const todos = await pagina.evaluate(() => (window.RedDeFallos ? window.RedDeFallos.fallos().map((f) => String(f.contexto || '') + ': ' + String((f.error && f.error.message) || f.mensaje || f.error || '')) : []));
      const nuevos = todos.slice(fallosVistos).concat(erroresPagina.slice(erroresVistos));
      fallosVistos = todos.length;
      erroresVistos = erroresPagina.length;
      return nuevos;
    };
    const sinFallos = async (mensaje) => {
      const nuevos = await fallosNuevos();
      comprobar(nuevos.length === 0, mensaje + (nuevos.length ? ' — ' + nuevos.slice(0, 3).join(' | ') : ''));
    };
    // El pico que sale de la cadena de pads del mando (tras su compresor) desde la última lectura.
    const picoDeLosPads = () => pagina.evaluate(() => {
      const sonda = window.__sondaDePads;
      if (!sonda) return -1;
      const pico = sonda.pico;
      sonda.pico = 0;
      return pico;
    });
    const ponerSonda = () => pagina.evaluate(() => {
      if (window.__sondaDePads) return true;
      const ctx = window.audioCtx;
      const voz = window.MandoMovil && window.MandoMovil.voz;
      const salida = ctx && voz ? voz.salida(ctx) : null; // el compresor de la cadena de pads
      if (!salida) return false;
      const analizador = ctx.createAnalyser();
      analizador.fftSize = 2048;
      salida.connect(analizador);
      const datos = new Float32Array(analizador.fftSize);
      const sonda = { pico: 0 };
      setInterval(() => {
        analizador.getFloatTimeDomainData(datos);
        for (const valor of datos) sonda.pico = Math.max(sonda.pico, Math.abs(valor));
      }, 20);
      window.__sondaDePads = sonda;
      return true;
    });

    // 1. SIN PLAY: un pad despierta el audio.
    console.log('SIN DARLE AL PLAY:');
    const audioAntes = await pagina.evaluate(() => (window.audioCtx ? window.audioCtx.state : 'sin contexto'));
    mando.mandar({ tipo: 'disparo', efecto: 'zap', t: 1000 });
    const despierto = await esperarHasta(() => pagina.evaluate(() => Boolean(window.audioCtx) && window.audioCtx.state === 'running'), 4000);
    comprobar(despierto, 'un pad, sin play y sin tocar el teclado, despierta el audio (antes: ' + audioAntes + ')');
    comprobar(await ponerSonda(), 'la cadena de pads del mando existe en el grafo real');
    await picoDeLosPads();
    mando.mandar({ tipo: 'disparo', efecto: 'zap', t: 2000 });
    await esperar(700);
    comprobar((await picoDeLosPads()) > 0.05, 'y el siguiente pad SUENA por la cadena de pads, sin música');
    await sinFallos('sin excepciones al tocar pads sin play');

    // 2. VOCES.
    console.log('VOCES:');
    const trozosDeVoz = vozEnTrozos(0.6, 220);
    trozosDeVoz.forEach((datos, parte) => mando.mandar({ tipo: 'voz', id: 'v1', hueco: 0, parte, partes: trozosDeVoz.length, datos }));
    comprobar(await esperarHasta(() => Boolean(mando.ultimo('voz-lista', (m) => m.id === 'v1' && m.ok)), 4000), 'la voz llega en ' + trozosDeVoz.length + ' trozos y Ravero la tiene');
    const tono = await pagina.evaluate(() => window.MandoMovil.voz.tono(0));
    comprobar(tono !== null && Math.abs(tono - 57) < 0.4, 'su tono se mide (La de 220 Hz → ' + (tono === null ? 'sin tono' : tono.toFixed(2)) + ')');
    let reloj = 3000;
    for (const modo of ['entera', 'tartamudeo', 'reves', 'grave', 'aguda', 'compas', 'compas', 'robot']) {
      await picoDeLosPads();
      reloj += 1000;
      mando.mandar({ tipo: 'disparo', efecto: 'voz', modo, t: reloj });
      await esperar(1100);
      const pico = await picoDeLosPads();
      comprobar(pico > 0.03, 'la voz suena en modo «' + modo + '» (pico ' + pico.toFixed(2) + ')');
    }
    await sinFallos('sin excepciones en ningún modo de la voz (incluido el hilo aparte de «a compás» y el robot)');
    mando.mandar({ tipo: 'voz', sola: true });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.voz.sola() === true), 2000), 'la sola se enciende');
    mando.mandar({ tipo: 'voz', sola: false });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.voz.sola() === false), 2000), 'y se apaga');

    // 3. PADS, con la canción sonando.
    console.log('PADS CON LA CANCIÓN:');
    await pagina.evaluate(async () => {
      const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
      window.setAutoComposerGenre('techno', { apply: true });
      window.setAutoComposerEnabled(true);
      await dormir(3000);
    });
    comprobar(await pagina.evaluate(() => window.state.playing === true), 'la canción suena (techno)');
    comprobar(await pagina.evaluate(() => window.MandoMovil.voz.caracter()) === 'club', 'el carácter de la cadena es el del género (club)');
    for (const efecto of ['sirena', 'airhorn', 'zap', 'impacto', 'baby', 'chirp', 'reverseCrash']) {
      await picoDeLosPads();
      reloj += 1000;
      mando.mandar({ tipo: 'disparo', efecto, t: reloj });
      await esperar(efecto === 'reverseCrash' ? 2600 : 900);
      const pico = await picoDeLosPads();
      comprobar(pico > 0.05, 'el pad «' + efecto + '» suena por la cadena de pads (pico ' + pico.toFixed(2) + ')');
    }
    const duckAntes = await pagina.evaluate(() => window.musicDuckGainNode.gain.value);
    reloj += 3000;
    mando.mandar({ tipo: 'disparo', efecto: 'tapestop', t: reloj });
    await esperar(2500);
    await sinFallos('sin excepciones en los pads con la canción sonando (incluido el tape stop)');
    comprobar(await pagina.evaluate((antes) => Math.abs(window.musicDuckGainNode.gain.value - antes) < 0.01, duckAntes), 'tras el tape stop, el duck de la música vuelve a su valor');

    // 4. GRABACIONES.
    console.log('GRABACIONES:');
    const nombreDePista = 'sonda ' + Date.now();
    const trozosDePista = wavEnTrozos(1.5);
    trozosDePista.forEach((datos, parte) => mando.mandar({ tipo: 'pista', id: 'p1', nombre: nombreDePista, mime: 'audio/wav', parte, partes: trozosDePista.length, datos }));
    comprobar(await esperarHasta(() => Boolean(mando.ultimo('pista-lista', (m) => m.id === 'p1')), 6000), 'la pista llega en ' + trozosDePista.length + ' trozos');
    const guardada = mando.ultimo('pista-lista', (m) => m.id === 'p1');
    comprobar(Boolean(guardada && guardada.ok && guardada.nombre === nombreDePista + '.wav'), 'y se guarda como archivo (' + (guardada && guardada.nombre) + ')');
    const archivo = guardada && guardada.nombre;
    mando.mandar({ tipo: 'pistas', accion: 'lista' });
    comprobar(await esperarHasta(() => Boolean(mando.ultimo('pistas', (m) => m.pistas.some((p) => p.nombre === archivo))), 3000), 'aparece en la lista');
    await picoDeLosPads();
    mando.mandar({ tipo: 'pistas', accion: 'lanza', nombre: archivo, efectos: true, bucle: true });
    comprobar(await esperarHasta(() => Boolean(mando.ultimo('pistas', (m) => m.pistas.some((p) => p.nombre === archivo && p.sonando))), 6000), 'lanzada con efectos y en bucle: el móvil la ve sonando');
    await esperar(2500);
    comprobar((await picoDeLosPads()) > 0.03, 'y SUENA');
    mando.mandar({ tipo: 'pistas', accion: 'volumen', volumen: 0.2 });
    mando.mandar({ tipo: 'pistas', accion: 'ajusta', nombre: archivo, bucle: false, efectos: false });
    await esperar(600);
    await sinFallos('ajustarla sonando (sin bucle, sin efectos) y bajarle el volumen no lanza');
    for (const modo of ['reves', 'grave', 'robot']) {
      mando.mandar({ tipo: 'pistas', accion: 'lanza', nombre: archivo, modo });
      await esperar(1400);
    }
    await sinFallos('lanzarla al revés, grave y de robot no lanza');
    mando.mandar({ tipo: 'pistas', accion: 'para' });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.pistas.sonando().length === 0), 3000), '«para» las calla todas');

    // 5. PLATO con la grabación.
    console.log('PLATO:');
    mando.mandar({ tipo: 'plato', abierto: true, fuente: 'pista', pista: archivo, bucle: true, volumen: 0.5, auto: true });
    comprobar(await esperarHasta(() => Boolean(mando.ultimo('plato-listo', (m) => m.ok && m.fuente === 'pista')), 8000), 'la grabación entra en el disco del plato');
    const hora = Date.now();
    mando.mandar({ tipo: 'plato', puntos: [[hora, 0.1], [hora + 200, 0.4]] });
    await esperar(300);
    mando.mandar({ tipo: 'plato', suelta: { t: hora + 300, vueltas: 0.4, velocidad: 0.55 } });
    mando.mandar({ tipo: 'plato', volumen: 0.9, auto: false });
    await esperar(2200); // el disco suelto en bucle, y una mirada al tempo
    mando.mandar({ tipo: 'plato', abierto: false });
    await esperar(300);
    await sinFallos('rascarla, soltarla en bucle a tempo, moverle el volumen y cerrar el plato no lanza');

    // 5a. UNA GRABACIÓN LARGA ENTERA EN EL DISCO (02-10, «se cortan antes de llegar a su fin»: solo
    // entraban 14 s). 30 s de tono en el disco; suelto, a los 20 s el plato tiene que seguir sonando.
    const larga = await pagina.evaluate(async () => {
      const muestras = 48000 * 30;
      const wav = new DataView(new ArrayBuffer(44 + muestras * 2));
      const escribir = (desde, texto) => { for (let i = 0; i < texto.length; i += 1) wav.setUint8(desde + i, texto.charCodeAt(i)); };
      escribir(0, 'RIFF'); wav.setUint32(4, 36 + muestras * 2, true); escribir(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
      wav.setUint32(24, 48000, true); wav.setUint32(28, 96000, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); escribir(36, 'data'); wav.setUint32(40, muestras * 2, true);
      for (let i = 0; i < muestras; i += 1) wav.setInt16(44 + i * 2, Math.round(Math.sin(i / 9) * 14000), true);
      // Se espía la salida de los procesadores del plato: es lo que suena del disco, sin la canción.
      window.__salidasDelPlato = [];
      const Original = window.AudioWorkletNode;
      window.AudioWorkletNode = function (ctx, nombre, opciones) {
        const nodo = new Original(ctx, nombre, opciones);
        if (nombre === 'ng-plato') {
          const analizador = ctx.createAnalyser();
          nodo.connect(analizador);
          const datos = new Float32Array(2048);
          const medida = { pico: 0 };
          setInterval(() => { analizador.getFloatTimeDomainData(datos); for (const valor of datos) medida.pico = Math.max(medida.pico, Math.abs(valor)); }, 50);
          window.__salidasDelPlato.push(medida);
        }
        return nodo;
      };
      window.AudioWorkletNode.prototype = Original.prototype;
      return window.MandoMovil.pistas.guardarArchivo('larga de prueba ' + Date.now(), 'wav', new Uint8Array(wav.buffer));
    });
    mando.mandar({ tipo: 'plato', abierto: false });
    await esperar(300);
    mando.mandar({ tipo: 'plato', abierto: true, fuente: 'pista', pista: larga, bucle: false, volumen: 0.7, auto: true });
    const listoLarga = await esperarHasta(() => Boolean(mando.ultimo('plato-listo', (m) => m.ok && m.fuente === 'pista' && m.vueltas >= 17)), 15000);
    comprobar(listoLarga, 'una grabación de 30 s entra ENTERA en el disco (' + ((mando.ultimo('plato-listo', (m) => m.fuente === 'pista') || {}).vueltas) + ' vueltas; antes, 8)');
    const horaLarga = Date.now();
    mando.mandar({ tipo: 'plato', puntos: [[horaLarga, 0.05], [horaLarga + 100, 0.06]] });
    await esperar(150);
    mando.mandar({ tipo: 'plato', suelta: { t: horaLarga + 150, vueltas: 0.06, velocidad: 0.55 } });
    await esperar(19000);
    const salidas = await pagina.evaluate(() => window.__salidasDelPlato.map((medida) => { const pico = medida.pico; medida.pico = 0; return pico; }));
    await esperar(1500);
    const aLos20 = await pagina.evaluate(() => Math.max(0, ...window.__salidasDelPlato.map((medida) => medida.pico)));
    comprobar(aLos20 > 0.01, 'suelto, a los 20 s el disco sigue sonando (pico ' + aLos20.toFixed(3) + '; antes se callaba a los 14 s)');
    void salidas;
    mando.mandar({ tipo: 'plato', abierto: false });
    await esperar(300);
    await sinFallos('una grabación larga en el disco no lanza');

    // 5b. UN PLATO POR MÓVIL: un segundo móvil abre el suyo con otra fuente y los dos rascan a la vez.
    const otroMando = await abrirMando();
    await esperar(400);
    mando.mandar({ tipo: 'plato', abierto: true, fuente: 'musica' });
    otroMando.mandar({ tipo: 'plato', abierto: true, fuente: 'vinilo' });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.plato.cuantos() === 2), 6000), 'dos móviles, dos platos a la vez (uno la canción, otro el «aaah»)');
    comprobar(await esperarHasta(() => Boolean(otroMando.ultimo('plato-listo', (m) => m.ok && m.fuente === 'vinilo')) && !mando.recibidos.some((m) => m.tipo === 'plato-listo' && m.fuente === 'vinilo'), 4000), 'cada uno recibe la respuesta de SU plato');
    const ahora = Date.now();
    for (const [movil, desfase] of [[mando, 0], [otroMando, 0.3]]) {
      movil.mandar({ tipo: 'plato', puntos: [[ahora, desfase], [ahora + 150, desfase + 0.2], [ahora + 300, desfase - 0.1]] });
      movil.mandar({ tipo: 'plato', suelta: { t: ahora + 400, vueltas: desfase - 0.1, velocidad: 0.5 } });
    }
    await esperar(1500);
    otroMando.cerrar();
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.plato.cuantos() === 1), 6000), 'se va el segundo móvil y solo se desmonta su plato');
    mando.mandar({ tipo: 'plato', abierto: false });
    await esperar(300);
    await sinFallos('rascar en dos platos a la vez y cerrarlos no lanza');

    // 5c. UNA GRABACIÓN QUE ES VOZ, AFINADA NOTA A NOTA (02-10): una «voz» desafinada (0,4 semitonos
    // por encima de una nota) sale en una nota de la escala que suena, sin cambiar de duración; y
    // lanzada desde el móvil con `afinar` suena (la lista la da por sonando) sin excepciones.
    console.log('VOZ AFINADA:');
    const afinado = await pagina.evaluate(async () => {
      const escala = window.MandoMovil.voz.escala();
      if (!escala || !window.MandoMovil.afinado) return { sinEscala: true };
      const clases = escala.grados.map((grado) => (((escala.tonica + grado) % 12) + 12) % 12);
      // Una nota de la escala, 0,4 semitonos alta, con armónicos (como una voz cantando una vocal).
      const nota = 57 + ((clases.find((clase) => clase >= 9) ?? clases[0] + 12) - 9);
      const hz = 440 * Math.pow(2, (nota + 0.4 - 69) / 12);
      const ctx = window.audioCtx;
      const buffer = ctx.createBuffer(1, 48000 * 2, 48000);
      const datos = buffer.getChannelData(0);
      let fase = 0;
      for (let i = 0; i < datos.length; i += 1) { fase += 2 * Math.PI * hz / 48000; let suma = 0; for (let h = 1; h <= 10; h += 1) suma += Math.sin(h * fase) / h; datos[i] = 0.25 * suma * Math.min(1, i / 2000, (datos.length - i) / 2000); }
      const tonoDe = (canal) => {
        // Autocorrelación: el primer pico casi tan alto como el mejor (el periodo, no su doble).
        const parecidos = [];
        for (let retraso = 0; retraso < 700; retraso += 1) { let suma = 0; for (let i = 40000; i < 42000; i += 1) suma += canal[i] * canal[i + retraso]; parecidos.push(suma); }
        const mejor = Math.max(...parecidos.slice(40));
        let periodo = 40;
        while (parecidos[periodo] < mejor * 0.9 || parecidos[periodo + 1] > parecidos[periodo]) periodo += 1;
        const curva = parecidos[periodo - 1] + parecidos[periodo + 1] - 2 * parecidos[periodo];
        const exacto = curva < 0 ? periodo + (parecidos[periodo - 1] - parecidos[periodo + 1]) / (2 * curva) : periodo;
        return 69 + 12 * Math.log2(48000 / exacto / 440);
      };
      const hecho = await window.MandoMovil.afinado.afinada(ctx, 'sonda', buffer, 'tope');
      // Con «aguda» (una quinta arriba al sonar) se afina a la escala movida: tras subirla, en la que suena.
      const paraLaAguda = await window.MandoMovil.afinado.afinada(ctx, 'sonda-aguda', buffer, 'tope', 7);
      const alSonar = tonoDe(paraLaAguda.getChannelData(0)) + 7;
      const claseAlSonar = ((Math.round(alSonar) % 12) + 12) % 12;
      const aguda = { enLaEscala: clases.includes(claseAlSonar) && Math.abs(alSonar - Math.round(alSonar)) < 0.15, alSonar: alSonar };
      // Dos pedidos iguales a la vez comparten el trabajo (los toques seguidos de un pad).
      const [uno, otro] = await Promise.all([window.MandoMovil.afinado.afinada(ctx, 'sonda-doble', buffer, 'suave'), window.MandoMovil.afinado.afinada(ctx, 'sonda-doble', buffer, 'suave')]);
      return { nota: nota, antes: tonoDe(datos), despues: tonoDe(hecho.getChannelData(0)), mismoLargo: hecho.length === buffer.length, distinto: hecho !== buffer, aguda: aguda, compartido: uno === otro };
    });
    if (afinado.sinEscala) comprobar(false, 'hay escala viva y afinador (MandoMovil.voz.escala / MandoMovil.afinado)');
    else {
      comprobar(afinado.distinto && afinado.mismoLargo, 'la voz sale afinada y con la misma duración');
      comprobar(afinado.aguda.enLaEscala, 'afinada para sonar «aguda», al sonar queda en la escala (' + afinado.aguda.alSonar.toFixed(2) + ')');
      comprobar(afinado.compartido, 'dos afinados iguales a la vez se hacen una sola vez');
      comprobar(Math.abs(afinado.despues - afinado.nota) < 0.15 && Math.abs(afinado.antes - afinado.nota) > 0.3, 'una voz 0,4 semitonos alta queda en la nota de la escala (antes ' + afinado.antes.toFixed(2) + ', después ' + afinado.despues.toFixed(2) + ', nota ' + afinado.nota + ')');
    }
    mando.mandar({ tipo: 'pistas', accion: 'lanza', nombre: archivo, afinar: 'suave', efectos: true });
    comprobar(await esperarHasta(() => Boolean(mando.ultimo('pistas', (m) => (m.pistas || []).some((p) => p.nombre === archivo && p.sonando))), 12000), 'lanzada con «afinar» desde el móvil, suena');
    mando.mandar({ tipo: 'pistas', accion: 'para' });
    await esperar(400);
    await sinFallos('afinar una grabación no lanza');

    // 5d. GRABAR LA SESIÓN (02-10): el móvil la empieza y la termina; queda en la carpeta de las
    // grabaciones, con sonido de verdad (no silencio), y los móviles se enteran.
    console.log('SESIÓN:');
    mando.mandar({ tipo: 'sesion', accion: 'graba' });
    comprobar(await esperarHasta(() => Boolean(mando.ultimo('sesion', (m) => m.grabando === true)), 4000), 'empezar a grabar la sesión desde el móvil: Ravero dice que graba');
    await esperar(4000);
    mando.mandar({ tipo: 'sesion', accion: 'para' });
    const terminada = await esperarHasta(() => Boolean(mando.ultimo('sesion', (m) => m.grabando === false && m.ultima && m.ultima.guardada)), 12000);
    const final = mando.ultimo('sesion', (m) => m.ultima && m.ultima.guardada) || {};
    comprobar(terminada, 'al terminar, la sesión queda guardada en la carpeta (' + ((final.ultima || {}).nombre) + ')');
    if (terminada) {
      const pico = await pagina.evaluate(async (nombre) => {
        const carpeta = await (await navigator.storage.getDirectory()).getDirectoryHandle('grabaciones-del-mando');
        const archivo = await (await carpeta.getFileHandle(nombre)).getFile();
        const sonido = await window.audioCtx.decodeAudioData(await archivo.arrayBuffer());
        let maximo = 0; const datos = sonido.getChannelData(0); for (let i = 0; i < datos.length; i += 7) maximo = Math.max(maximo, Math.abs(datos[i]));
        await carpeta.removeEntry(nombre);
        return { pico: maximo, segundos: sonido.duration };
      }, final.ultima.nombre);
      comprobar(pico.pico > 0.01 && pico.segundos > 2.5, 'la sesión guardada suena (pico ' + pico.pico.toFixed(3) + ', ' + pico.segundos.toFixed(1) + ' s)');
    }
    await sinFallos('grabar la sesión no lanza');

    // 5e. LA RULETA DE LA MÚSICA (03-10): baja SOLO la canción; lo del mando sigue encima, y al
    // volver a 100 % la música vuelve. Se mide la salida del máster con la canción sonando.
    console.log('RULETA DE LA MÚSICA:');
    await pagina.evaluate(() => {
      if (!window.__medidorDeSalida) { const a = window.audioCtx.createAnalyser(); a.fftSize = 2048; window.masterOutputGain.connect(a); window.__medidorDeSalida = a; }
      window.__rmsDeSalida = async (ms) => { const a = window.__medidorDeSalida; const d = new Float32Array(a.fftSize); let suma = 0; let n = 0; const fin = performance.now() + ms; while (performance.now() < fin) { a.getFloatTimeDomainData(d); for (const v of d) { suma += v * v; n += 1; } await new Promise((r) => setTimeout(r, 40)); } return Math.sqrt(suma / Math.max(1, n)); };
    });
    const musicaEntera = await pagina.evaluate(() => window.__rmsDeSalida(2500));
    mando.mandar({ tipo: 'musica', nivel: 0.1 });
    await esperar(600);
    const musicaBajada = await pagina.evaluate(() => window.__rmsDeSalida(2500));
    comprobar(musicaBajada < musicaEntera * 0.45, 'la ruleta al 10 %: la canción baja (RMS ' + musicaEntera.toFixed(3) + ' → ' + musicaBajada.toFixed(3) + ')');
    comprobar(Boolean(mando.ultimo('musica', (m) => m.nivel === 0.1)), 'Ravero cuenta el nivel a los móviles (para que todas las ruletas digan lo mismo)');
    const relojDeLaVoz = Date.now();
    mando.mandar({ tipo: 'disparo', efecto: 'voz', t: relojDeLaVoz });
    const conVoz = await pagina.evaluate(() => window.__rmsDeSalida(1800));
    comprobar(conVoz > musicaBajada * 1.8, 'una voz del mando suena DELANTE con la música baja (RMS ' + musicaBajada.toFixed(3) + ' → ' + conVoz.toFixed(3) + ' con la voz)');
    await esperar(3000);
    mando.mandar({ tipo: 'musica', nivel: 1 });
    await esperar(800);
    const deVuelta = await pagina.evaluate(() => window.__rmsDeSalida(2500));
    comprobar(deVuelta > musicaEntera * 0.6, 'al volver a 100 %, la música vuelve (RMS ' + deVuelta.toFixed(3) + ')');
    await sinFallos('la ruleta de la música no lanza');

    // 6. TECLADO EN FILA.
    console.log('TECLADO EN FILA:');
    await pagina.evaluate(() => {
      window.__notasDeLaSonda = [];
      const empezar = window.startInstrumentNote;
      window.startInstrumentNote = function (midi) { window.__notasDeLaSonda.push(midi); return empezar.apply(this, arguments); };
    });
    mando.mandar({ tipo: 'nota', tecla: 30, on: true, velocidad: 0.7 });
    mando.mandar({ tipo: 'nota', tecla: -12, on: true, velocidad: 0.7 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.__notasDeLaSonda.length >= 2), 3000), 'dos teclas fuera de las dos octavas de siempre (−12 y 30) suenan');
    mando.mandar({ tipo: 'nota', tecla: 30, on: false });
    mando.mandar({ tipo: 'nota', tecla: -12, on: false });
    await esperar(400);
    await sinFallos('sin excepciones en el teclado en fila');

    // Limpieza: la pista de la sonda, fuera de la carpeta interna del navegador de la prueba.
    await pagina.evaluate(async (nombre) => {
      try {
        const carpeta = await (await navigator.storage.getDirectory()).getDirectoryHandle('grabaciones-del-mando');
        await carpeta.removeEntry(nombre);
      } catch (_e) { /* si no está, nada que limpiar */ }
    }, archivo);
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
  if (fallos) { console.error('VOCES DEL MANDO CONTRA RAVERO REAL: ' + fallos + ' fallo(s).'); process.exit(1); }
  console.log('VOCES DEL MANDO CONTRA RAVERO REAL: voces, pads, grabaciones, plato y teclado se sostienen contra el motor de verdad.');
  process.exit(0);
})();
