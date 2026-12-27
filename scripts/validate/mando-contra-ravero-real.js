#!/usr/bin/env node
/**
 * MANDO CONTRA RAVERO REAL — última milla de las fases 2 y 4 (PLAN-MANDO-MOVIL, 2026-09-27).
 * ==========================================================================================
 * check:mando demuestra el puente contra un Ravero SIMULADO (un vm con DOM y
 * WebSocket de mentira). Esto lo demuestra contra el motor DE VERDAD, con las tres
 * piezas reales en fila:
 *
 *   Chrome headless (Ravero real, ?mando=ws://…) -> relé real (mando-ravero/rele/rele.js) -> cliente mando
 *
 * Comprueba los cuatro casos que se probaron contra el simulado, ahora contra el motor:
 *   1. ESTADO INVERSO — Ravero -> relé -> mando: el mando recibe estado (género, bpm, compás).
 *   2. BOTONES EN ORDEN — siguiente rehace la canción de verdad (el contador avanza con el estilo fijado).
 *   3. RECONEXIÓN Y CAÍDA — el mando se reconecta y vuelve a recibir estado; y al caer el
 *      relé con un desvío a tope, el filtro vuelve a neutro (~1 s), no se queda enganchado.
 *   4. FASE 4 — la txalaparta (un golpe suena por la pista perc, cuantizado) y el tempo
 *      sugerido (dentro del rango del género acerca el BPM; fuera se ignora).
 *
 * El relé se levanta con --sin-token: la sonda mide la TUBERÍA, no la puerta (esa la
 * cubre npm run prueba en mando-ravero). Así no toca ni rota el token de verdad.
 *
 * Uso:  node scripts/validate/mando-contra-ravero-real.js
 *       CHROME_PATH=/ruta/a/chrome PUERTO_RELE=8197 node scripts/validate/mando-contra-ravero-real.js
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

let fallos = 0;
function comprobar(condicion, mensaje) {
  if (condicion) console.log('  OK  ' + mensaje);
  else { console.error('  FALLA  ' + mensaje); fallos += 1; }
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function esperarHasta(condicion, ms, paso = 50) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (await condicion()) return true;   // 12-11: la condición puede ser asíncrona (lo que se pregunta a la página)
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

/** Cliente mando: se conecta al relé, dice hola y acumula lo que reciba. */
function abrirMando() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocketCliente('ws://127.0.0.1:' + PUERTO_RELE);
    const recibidos = [];
    const cliente = { ws, recibidos, cerrar: () => { try { ws.close(); } catch (_e) {} } };
    ws.on('message', (buf) => { try { recibidos.push(JSON.parse(buf.toString())); } catch (_e) {} });
    ws.on('error', reject); // tras resolver, un error posterior se ignora (promesa ya asentada)
    ws.on('open', () => {
      ws.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'mando', nombre: 'sonda-e2e' }));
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
    const relListo = await esperarHasta(() => logRele.includes('Relé del mando en'), 6000);
    comprobar(relListo, 'el relé real arranca (ws://0.0.0.0:' + PUERTO_RELE + ')');
    if (!relListo) throw new Error('el relé no arrancó');

    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new', protocolTimeout: 0,
      args: [
        '--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio',
        '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
        '--disable-backgrounding-occluded-windows',
      ],
    });
    const pagina = await navegador.newPage();
    const erroresPagina = [];
    pagina.on('pageerror', (e) => erroresPagina.push(e.message));
    await pagina.goto(
      'http://127.0.0.1:' + puertoWeb + '/index.html?mando=ws://127.0.0.1:' + PUERTO_RELE,
      { waitUntil: 'networkidle2', timeout: 60000 }
    );
    await esperar(4000);

    comprobar(await pagina.evaluate(() => !!window.MandoMovil), 'con ?mando=, window.MandoMovil existe en el Ravero real');
    const raveroConectado = await esperarHasta(() => logRele.includes('+ ravero conectado'), 6000);
    comprobar(raveroConectado, 'el Ravero real abre su socket contra el relé');

    // 1. ESTADO INVERSO: Ravero -> relé -> mando.
    mando = await abrirMando();
    const mandoConectado = await esperarHasta(() => logRele.includes('+ mando conectado'), 6000);
    comprobar(mandoConectado, 'el mando entra por el relé con su hola');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'pide-estado' }));
    const llegoEstado = await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'estado'), 6000);
    const estado = mando.recibidos.find((m) => m.tipo === 'estado');
    comprobar(llegoEstado, 'estado inverso: Ravero -> relé -> mando (llega estado)');
    if (estado) console.log('     estado: genero=' + estado.genero + ' bpm=' + estado.bpm + ' compas=' + estado.compas);

    // 2. BOTONES EN ORDEN: siguiente rehace la canción de verdad (estilo fijado).
    const antes = await pagina.evaluate(async () => {
      const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
      window.setAutoComposerGenre('techno', { apply: true });
      const st = window.state || {};
      st.autoComposerGenreManualLock = true;
      st.autoComposerLockedGenre = 'techno';
      try { if (window.audioCtx) await window.audioCtx.resume(); } catch (_e) {}
      window.setAutoComposerEnabled(true);
      await dormir(2500);
      return Number(window.state.autoComposerSongCounter) || 0;
    });
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'accion', accion: 'siguiente' }));
    // ESPERAS POR CONDICIÓN, NO FIJAS (2026-12-11): con la máquina cargada, 1,5 s no bastaban y la vara fallaba al azar
    // 2-5 comprobaciones (siguiente, plato, subida, repetir, tempo), igual antes y después de cualquier cambio.
    const contadorDeCanciones = () => pagina.evaluate(() => Number(window.state.autoComposerSongCounter) || 0);
    await esperarHasta(async () => (await contadorDeCanciones()) > antes, 10000, 100);
    const despues = await contadorDeCanciones();
    comprobar(despues > antes, 'botones en orden: siguiente rehace la canción (contador ' + antes + ' -> ' + despues + ')');

    // drop y energia: una por compás (se espera entre ellas), y no deben reventar.
    await esperar(2200);
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'accion', accion: 'drop' }));
    await esperar(2200);
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'accion', accion: 'energia' }));
    await esperar(800);
    comprobar(erroresPagina.length === 0, 'drop y energia no lanzan excepciones en el motor real');
    // 29-09: en el escritorio se ve lo que hace el mando (mando-actividad.js).
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'desvio', destino: 'filtro', valor: -0.4 }));
    for (let golpe = 0; golpe < 3; golpe += 1) mando.ws.send(JSON.stringify({ v: 1, tipo: 'golpe', mano: 'izq', velocidad: 0.5, tabla: 0 }));
    await esperarHasta(() => pagina.evaluate(() => { const t = (document.getElementById('mandoActividad') || {}).textContent || ''; return /Filtro −40 %/.test(t) && /Txalaparta · grave ×3/.test(t); }), 5000, 100);
    const actividad = await pagina.evaluate(() => {
      const columna = document.getElementById('mandoActividad');
      return columna ? columna.textContent : '';
    });
    comprobar(/Energía|Drop/.test(actividad) && /Filtro −40 %/.test(actividad) && /Txalaparta · grave ×3/.test(actividad),
      'escritorio: se ve lo que hace el mando (' + actividad.replace(/\s+/g, ' ').slice(0, 90) + ')');
    if (process.env.CAPTURA_ACTIVIDAD) await pagina.screenshot({ path: process.env.CAPTURA_ACTIVIDAD });
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'soltar', destino: 'filtro' }));

    // 4. FASE 4: txalaparta y tempo sugerido (dentro/fuera de rango).
    // La txalaparta suena por el motor (se espía el one-shot real, sin tocar su código) y, en los
    // estilos que entierran el bus de música bajo la batería, con un refuerzo propio del mando.
    await pagina.evaluate(() => {
      window.__tirosMando = [];
      const originalOneShot = window.triggerInstrumentOneShotAt;
      window.triggerInstrumentOneShotAt = function (midi, t, dur, vel, opts) {
        // Solo la txalaparta: el motor toca a la vez sus propias notas (29-09: el bajo se colaba
        // entre golpe y golpe y la prueba lo tomaba por la tabla siguiente).
        if (opts && opts.instrumentId === 'txalaparta') window.__tirosMando.push({ midi: midi, t: t, dur: dur, vel: vel, opts: opts });
        return originalOneShot.apply(this, arguments);
      };
    });
    const ahoraAudio = () => pagina.evaluate(() => Number((window.audioCtx && window.audioCtx.currentTime) || 0) || 0);
    const tEnvioGolpe = await ahoraAudio();
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'golpe', mano: 'der', velocidad: 0.7 }));
    await esperar(600);
    const tiroAgudo = await pagina.evaluate(() => window.__tirosMando[0] || null);
    comprobar(!!tiroAgudo && tiroAgudo.midi === 43, 'txalaparta: un golpe der toca la tabla aguda (43)');
    comprobar(!!tiroAgudo && tiroAgudo.opts.instrumentId === 'txalaparta' && tiroAgudo.opts.trackId === 'perc',
      'txalaparta: suena por el instrumento y la pista del banco (txalaparta/perc): la que encaja en la canción');
    comprobar(!!tiroAgudo && Number(tiroAgudo.t) >= tEnvioGolpe,
      'txalaparta: el golpe se agenda en el futuro (cuantizado a la rejilla), no en el pasado');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'golpe', mano: 'izq', velocidad: 0.6 }));
    await esperar(600);
    const tiroGrave = await pagina.evaluate(() => window.__tirosMando[1] || null);
    comprobar(!!tiroGrave && tiroGrave.midi === 36, 'txalaparta: un golpe izq toca la tabla grave (36)');
    const colaVacia = await pagina.evaluate(() => window.MandoMovil.golpes.length);
    comprobar(colaVacia === 0, 'txalaparta: la cola de golpes se drena al tocarlos');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'golpe', mano: 'izq', velocidad: 0.6, tabla: 1, t: 5000, retraso: 60 }));
    await esperar(600);
    const tiroTabla = await pagina.evaluate(() => window.__tirosMando[2] || null);
    comprobar(!!tiroTabla && tiroTabla.midi === 38, 'txalaparta: la tabla 1 (con hora y retraso) toca su nota (38)');
    comprobar(!!tiroTabla && Number(tiroTabla.t) >= tEnvioGolpe, 'txalaparta: descontar el retraso nunca agenda en el pasado');
    // EL REFUERZO (29-09): solo donde el estilo entierra la música bajo la batería.
    const txalapartaPropia = () => pagina.evaluate(() => window.MandoInstrumento.__txalapartaPropia());
    let cargada = false;
    for (let intento = 0; intento < 40 && !cargada; intento += 1) {
      cargada = (await txalapartaPropia()).cargada;
      if (!cargada) await esperar(100);
    }
    comprobar(cargada, 'txalaparta: el mando carga las muestras del refuerzo (el manifiesto del banco)');
    const sinHueco = await txalapartaPropia();
    // Desde el 24-12 con la canción sonando siempre hay un refuerzo mínimo («se escucha un poco baja»).
    comprobar(sinHueco.refuerzo >= 0.4 && sinHueco.refuerzo < 1,
      'txalaparta: en un estilo que no entierra la música, solo el refuerzo mínimo (' + sinHueco.refuerzo.toFixed(2) + ')');
    // Como en hardtechno: la música 14 dB bajo la batería.
    const preganancia = await pagina.evaluate(() => Number(musicBusPreGainNode.gain.value));
    await pagina.evaluate(() => { musicBusPreGainNode.gain.cancelScheduledValues(0); musicBusPreGainNode.gain.value = Number(drumsBusPreGainNode.gain.value) / 5.2; });
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'golpe', mano: 'izq', velocidad: 0.8, tabla: 0 }));
    await esperar(600);
    const conHueco = await txalapartaPropia();
    await pagina.evaluate((valor) => { musicBusPreGainNode.gain.value = valor; }, preganancia);
    const refuerzo = conHueco.ultimos[conHueco.ultimos.length - 1];
    // (La preganancia la reescribe el motor al poco: se mira el golpe, no el valor de después.)
    comprobar(conHueco.golpes === sinHueco.golpes + 1, 'txalaparta: con la música 14 dB bajo la batería (hardtechno), el golpe lleva refuerzo');
    comprobar(!!refuerzo && refuerzo.lectura === 1 && refuerzo.cuando >= refuerzo.ahora,
      'txalaparta: el refuerzo va a su tono, sin estirar, y a su hora');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'eco', t: 4321 }));
    const volvioEco = await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'eco' && m.t === 4321), 3000);
    comprobar(volvioEco, 'eco: Ravero lo devuelve con la hora tal cual (el móvil mide la red)');

    // 29-09: el plato de scratch. Se espía el AudioWorkletNode para escuchar SOLO al plato.
    await pagina.evaluate(() => {
      const Original = window.AudioWorkletNode;
      window.AudioWorkletNode = class extends Original {
        constructor(ctx, nombre, opciones) {
          super(ctx, nombre, opciones);
          if (nombre === 'ng-plato') {
            window.__oidoDelPlato = ctx.createAnalyser();
            window.__oidoDelPlato.fftSize = 2048;
            this.connect(window.__oidoDelPlato);
          }
        }
      };
    });
    const erroresAntesDelPlato = erroresPagina.length;
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'plato', abierto: true, fuente: 'vinilo' }));
    const montoPlato = await esperarHasta(() => pagina.evaluate(() => !!(window.MandoMovil.plato && window.MandoMovil.plato.montado())), 4000);
    comprobar(montoPlato, 'plato: al abrirlo, Ravero monta su worklet en el motor real');
    const contestoPlato = await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'plato-listo' && m.ok === true && m.fuente === 'vinilo'), 3000);
    comprobar(contestoPlato, 'plato: Ravero le contesta al móvil que está listo (y con qué fuente)');
    // Un rascado de medio segundo: adelante y atrás sobre el sonido, 40 lotes por segundo.
    const nivelDelPlato = () => pagina.evaluate(() => {
      const datos = new Float32Array(2048);
      window.__oidoDelPlato.getFloatTimeDomainData(datos);
      return datos.reduce((maximo, valor) => Math.max(maximo, Math.abs(valor)), 0);
    });
    let maximoOido = 0;
    for (let lote = 0; lote < 24; lote += 1) {
      const hora = 100000 + lote * 25;
      const vueltas = 0.1 + 0.08 * Math.sin(lote / 3);
      mando.ws.send(JSON.stringify({ v: 1, tipo: 'plato', puntos: [[hora, vueltas]] }));
      await esperar(25);
      if (lote > 4) maximoOido = Math.max(maximoOido, await nivelDelPlato());
    }
    comprobar(maximoOido > 0.01, 'plato: al rascar el aaah, el worklet suena (pico ' + maximoOido.toFixed(3) + ')');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'plato', puntos: [[100700, 0.1]] }));
    comprobar(await esperarHasta(async () => (await nivelDelPlato()) < 0.01, 4000, 100), 'plato: con el disco quieto bajo el dedo, silencio');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'plato', suelta: { t: 100725, vueltas: 0.1 } }));
    // v2: la canción. Se deja grabar un momento y se rasca lo que acaba de sonar.
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'plato', abierto: true, fuente: 'musica' }));
    await esperar(1500);
    comprobar((await pagina.evaluate(() => window.MandoMovil.plato.fuente())) === 'musica', 'plato: cambia a rascar la canción');
    let maximoDeLaCancion = 0;
    for (let lote = 0; lote < 24; lote += 1) {
      const hora = 200000 + lote * 25;
      const vueltas = 5 - 0.15 * Math.abs(Math.sin(lote / 3)); // hacia atrás, sobre lo grabado
      mando.ws.send(JSON.stringify({ v: 1, tipo: 'plato', puntos: [[hora, vueltas]] }));
      await esperar(25);
      if (lote > 4) maximoDeLaCancion = Math.max(maximoDeLaCancion, await nivelDelPlato());
    }
    comprobar(maximoDeLaCancion > 0.01, 'plato: al rascar la canción suena lo grabado (pico ' + maximoDeLaCancion.toFixed(3) + ')');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'plato', suelta: { t: 200600, vueltas: 4.9 } }));
    await esperar(800);
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'plato', abierto: false }));
    await esperar(200);
    comprobar(!(await pagina.evaluate(() => window.MandoMovil.plato.montado())), 'plato: al cerrarlo se desmonta');
    comprobar(erroresPagina.length === erroresAntesDelPlato, 'plato: sin excepciones en el motor real');

    // 29-09: MANTÉN PARA SUBIR, SUELTA PARA EL DROP, en el motor real.
    await pagina.evaluate(() => {
      window.__cajasSubida = 0; window.__impactosSubida = [];
      const caja = window.triggerSnare;
      window.triggerSnare = function () { window.__cajasSubida += 1; return caja.apply(this, arguments); };
      const impacto = window.triggerDropImpact;
      window.triggerDropImpact = function (t) { window.__impactosSubida.push({ t: t, ahora: window.audioCtx.currentTime }); return impacto.apply(this, arguments); };
    });
    const erroresAntesDeLaSubida = erroresPagina.length;
    mando.recibidos.length = 0;
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'subida', accion: 'empieza' }));
    const aceptoSubida = await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'acuse' && m.accion === 'subida' && m.aceptada), 3000);
    comprobar(aceptoSubida, 'subida: Ravero la acepta (con música)');
    await esperarHasta(() => pagina.evaluate(() => window.__cajasSubida >= 3 && window.MandoDesvio.pedidoEnCanal('bajo') < -0.3), 12000, 100);
    const tenso = await pagina.evaluate(() => ({ aportes: window.MandoMovil.aportes && window.MandoMovil.aportes.subida, bajo: window.MandoDesvio.pedidoEnCanal('bajo'), cajas: window.__cajasSubida }));
    comprobar(tenso.cajas >= 3, 'subida: el redoble suena con la caja del motor (' + tenso.cajas + ' golpes)');
    comprobar(!!tenso.aportes && tenso.bajo < -0.3, 'subida: el bajo se va (' + Number(tenso.bajo).toFixed(2) + ')');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'subida', accion: 'suelta', retraso: 30 }));
    await esperar(300);
    const impactos = await pagina.evaluate(() => window.__impactosSubida);
    comprobar(impactos.length === 1 && impactos[0].t >= impactos[0].ahora - 0.001, 'subida: al soltar, el impacto del drop se agenda (en el siguiente 1)');
    const segundosHastaDrop = impactos.length ? impactos[0].t - impactos[0].ahora : 0;
    comprobar(await esperarHasta(() => pagina.evaluate(() => !(window.MandoMovil.aportes && window.MandoMovil.aportes.subida) && window.MandoDesvio.pedidoEnCanal('bajo') === 0),
      Math.max(0, segundosHastaDrop * 1000) * 3 + 12000, 100),   // con la máquina cargada el reloj de audio va por detrás del de pared
    'subida: en el drop la tensión desaparece (el bajo vuelve)');
    comprobar(erroresPagina.length === erroresAntesDeLaSubida, 'subida: sin excepciones en el motor real');

    // 29-09: TU VOZ COMO PAD, en el motor real (0,4 s de «voz» sintética, en dos trozos).
    const pcmVoz = new Int16Array(6400);
    for (let i = 0; i < pcmVoz.length; i += 1) pcmVoz[i] = Math.round(Math.sin(i / 9) * 16000);
    const textoVoz = Buffer.from(pcmVoz.buffer).toString('base64');
    const mitadVoz = Math.ceil(textoVoz.length / 8) * 4;
    mando.recibidos.length = 0;
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'voz', id: 'e2e', parte: 0, partes: 2, datos: textoVoz.slice(0, mitadVoz) }));
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'voz', id: 'e2e', parte: 1, partes: 2, datos: textoVoz.slice(mitadVoz) }));
    const vozLista = await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'voz-lista' && m.id === 'e2e' && m.ok), 3000);
    comprobar(vozLista, 'voz: Ravero junta los trozos y contesta que tiene la voz');
    await pagina.evaluate(() => {
      window.__arranquesVoz = 0;
      const arrancar = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function () { if (this.buffer && this.buffer.sampleRate === 16000) window.__arranquesVoz += 1; return arrancar.apply(this, arguments); };
    });
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'disparo', efecto: 'voz' }));
    await esperar(500);
    comprobar((await pagina.evaluate(() => window.__arranquesVoz)) === 1, 'voz: el pad «voz» la toca en el motor real');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'plato', abierto: true, fuente: 'voz' }));
    const platoConVoz = await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'plato-listo' && m.ok && m.fuente === 'voz'), 4000);
    comprobar(platoConVoz, 'voz: el plato la pone en su disco para rascarla');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'plato', abierto: false }));

    // 29-09: REPETIR AL MANTENER, en el motor real.
    const erroresAntesDelRepetir = erroresPagina.length;
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'repetir', accion: 'prepara' }));
    const montoRepetir = await esperarHasta(() => false, 0) || await (async () => {
      for (let intento = 0; intento < 40; intento += 1) { if ((await pagina.evaluate(() => window.MandoMovil.repetir.estado().montado))) return true; await esperar(100); }
      return false;
    })();
    comprobar(montoRepetir, 'repetir: se monta su worklet (graba música y batería antes del máster)');
    await esperar(1500); // que haya pulsos grabados
    mando.recibidos.length = 0;
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'repetir', accion: 'empieza' }));
    const aceptoRepetir = await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'acuse' && m.accion === 'repetir' && m.aceptada), 3000);
    comprobar(aceptoRepetir, 'repetir: Ravero lo acepta');
    await pagina.evaluate(() => {
      if (!window.__oidoRepetir) { window.__oidoRepetir = window.audioCtx.createAnalyser(); window.__oidoRepetir.fftSize = 2048; window.masterOutputGain.connect(window.__oidoRepetir); }
    });
    await esperarHasta(() => pagina.evaluate(() => { const e = window.MandoMovil.repetir.estado(); return e.repitiendo && e.pasos < 4; }), 12000, 100);
    const repitiendo = await pagina.evaluate(async () => {
      const d = new Float32Array(2048); let pico = 0;
      for (let vez = 0; vez < 10; vez += 1) { window.__oidoRepetir.getFloatTimeDomainData(d); for (const v of d) pico = Math.max(pico, Math.abs(v)); await new Promise((r) => setTimeout(r, 30)); }
      return Object.assign({ pico }, window.MandoMovil.repetir.estado());
    });
    comprobar(repitiendo.repitiendo && repitiendo.pasos < 4, 'repetir: repite y el trozo se ha acortado (' + repitiendo.pasos + ' semicorcheas)');
    comprobar(repitiendo.pico > 0.01, 'repetir: mientras repite, por el máster sigue saliendo sonido (pico ' + repitiendo.pico.toFixed(3) + ')');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'repetir', accion: 'suelta' }));
    await esperar(600);
    comprobar(!(await pagina.evaluate(() => window.MandoMovil.repetir.estado().repitiendo)), 'repetir: al soltar, vuelve la canción');
    comprobar(erroresPagina.length === erroresAntesDelRepetir, 'repetir: sin excepciones en el motor real');

    // 29-09: GUARDAR EL MOMENTO, en el motor real (el WAV se descarga en el ordenador).
    const erroresAntesDelMomento = erroresPagina.length;
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'momento', accion: 'prepara' }));
    let montoMomento = false;
    for (let intento = 0; intento < 40 && !montoMomento; intento += 1) {
      montoMomento = await pagina.evaluate(() => window.MandoMovil.momento.montado());
      if (!montoMomento) await esperar(100);
    }
    comprobar(montoMomento, 'momento: se monta su grabadora (escucha lo que va a los altavoces)');
    await pagina.evaluate(() => {
      window.__descargas = [];
      const clic = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__descargas.push(this.download); return; } return clic.apply(this, arguments); };
    });
    await esperar(2500);
    mando.recibidos.length = 0;
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'momento', accion: 'guarda' }));
    const guardado = await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'momento-guardado'), 5000);
    const aviso = mando.recibidos.find((m) => m.tipo === 'momento-guardado');
    const descargas = await pagina.evaluate(() => window.__descargas);
    comprobar(guardado && aviso.segundos >= 2 && /^ravero-momento-\d{8}-\d{6}\.wav$/.test(aviso.archivo) && descargas[0] === aviso.archivo,
      'momento: se descarga el WAV de lo último que sonó (' + (aviso ? aviso.segundos + ' s, ' + aviso.archivo : 'nada') + ') y el móvil lo sabe');
    comprobar(erroresPagina.length === erroresAntesDelMomento, 'momento: sin excepciones en el motor real');

    // Tempo sugerido: el motor lo acepta dentro del rango del género y lo ignora fuera.
    const rangoTempo = await pagina.evaluate(() => {
      const r = window.rangoTempoDelGenero && window.rangoTempoDelGenero('techno');
      return r ? { min: Number(r.min), max: Number(r.max) } : null;
    });
    comprobar(!!rangoTempo, 'tempo: el accesor único da el rango del género (techno '
      + (rangoTempo ? rangoTempo.min + '-' + rangoTempo.max : '?') + ')');
    await pagina.evaluate(() => { window.state.autoComposerTempoLockEnabled = false; });
    const bpmAntes = await pagina.evaluate(() => Number(window.state.bpm) || 0);
    // Empujamos hacia el lado del rango con más margen, para que la sugerencia tenga recorrido.
    const sube = !rangoTempo || (rangoTempo.max - bpmAntes) >= (bpmAntes - rangoTempo.min);
    const signo = sube ? 1 : -1;
    const dentro = rangoTempo
      ? (sube ? Math.min(rangoTempo.max, bpmAntes + 5) : Math.max(rangoTempo.min, bpmAntes - 5))
      : bpmAntes + 5;
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'tempo', valor: dentro }));
    await esperar(400);
    const deltaDentro = await pagina.evaluate(() => Number(window.MandoInstrumento.desvioDeTempo()) || 0);
    comprobar(deltaDentro * signo > 0.5, 'tempo dentro de rango: el motor acepta la sugerencia (delta ' + deltaDentro.toFixed(2) + ' BPM)');
    // Fuera de rango: se ignora (delta 0), sin recortar en silencio.
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'tempo', valor: (rangoTempo ? rangoTempo.max : 200) + 30 }));
    await esperar(400);
    const deltaFuera = await pagina.evaluate(() => Number(window.MandoInstrumento.desvioDeTempo()) || 0);
    comprobar(deltaFuera === 0, 'tempo fuera del rango del género: se ignora (delta 0)');
    // Y "acerca el BPM": el motor TOPA el cambio de tempo por ciclo (arranque), así que la
    // deriva natural puede enmascarar el desvío en una ventana corta. Para aislarlo, comparamos
    // el DESTINO de la rampa del motor (state.autoComposerTempoRampToBpm) con una sugerencia
    // hacia arriba y otra hacia abajo: la deriva natural es la misma en ambas y se cancela.
    // El motor recalcula ese destino solo en ciertos compases: una espera FIJA de 9 s a veces no
    // incluía ninguno (29-09: bastaba con que otra prueba anterior durase 5 s más para fallar
    // siempre). Se espera a que el destino cambie tras cada sugerencia, con un tope.
    const destinoDeLaRampa = () => pagina.evaluate(() => Number(window.state.autoComposerTempoRampToBpm) || 0);
    async function destinoTrasSugerir(valor) {
      const antes = await destinoDeLaRampa();
      mando.ws.send(JSON.stringify({ v: 1, tipo: 'tempo', valor: valor }));
      const fin = Date.now() + 90000;   // un ciclo de tempo son varios compases, y con la máquina cargada el audio va lento
      let ahora = antes;
      while (Date.now() < fin) {
        await esperar(500);
        ahora = await destinoDeLaRampa();
        if (Math.abs(ahora - antes) > 1e-6) { await esperar(1500); return destinoDeLaRampa(); }
      }
      return ahora;
    }
    const destinoArriba = await destinoTrasSugerir(rangoTempo ? rangoTempo.max : bpmAntes + 6);
    // Hacia abajo se espera a que el destino BAJE del de arriba (12-11): quedarse con el primer cambio cazaba a veces
    // un recálculo que aún no llevaba la sugerencia nueva (salía 122,3 → 122,3, o al revés).
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'tempo', valor: rangoTempo ? rangoTempo.min : bpmAntes - 6 }));
    await esperarHasta(async () => (await destinoDeLaRampa()) < destinoArriba - 1, 90000, 500);
    const destinoAbajo = await destinoDeLaRampa();
    // 12-11: el motor topaba el gesto a ~0,3 BPM por ciclo y esto fallaba casi siempre; ahora la ruleta manda
    // (run-bar.js, «LA RULETA DE TEMPO DEL MANDO MANDA») y la diferencia es de varios BPM.
    // Con el audio en apuros el motor NO mueve el tempo (a propósito): con la máquina cargada esto no se puede comprobar.
    const fotoDelTempo = await pagina.evaluate(() => {
      let apuro = null; try { apuro = Boolean(audioStressProtectionActive); } catch (_e) { /* no visible */ }
      const s = window.state;
      return { apuro, bpm: +Number(s.bpm).toFixed(2), sugerido: window.MandoMovil.tempoSugerido, desvio: window.MandoInstrumento.desvioDeTempo(), compas: s.autoComposerBarEnCancion, suena: !!s.playing, vigia: window.VigiaDeFluidez && window.VigiaDeFluidez.nivel && window.VigiaDeFluidez.nivel() };
    });
    console.log('     tempo: ' + JSON.stringify(fotoDelTempo));
    if (fotoDelTempo.apuro === true) console.log('  AVISO  tempo dentro de rango acerca el BPM: sin comprobar, el audio está en apuros (máquina cargada) y el motor congela el tempo');
    else comprobar(destinoArriba - destinoAbajo > 1,
      'tempo dentro de rango acerca el BPM (destino de la rampa ' + destinoAbajo.toFixed(1) + ' -> ' + destinoArriba.toFixed(1) + ')');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'tempo', valor: null })); // soltar la sugerencia
    await esperar(200);

    // 4b. LA MANO (Fase 4): el canal `aire` mueve los buses y SUMA al del giro (`envios`).
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'desvio', destino: 'aire', valor: 1 }));
    await esperar(400);
    const aireSolo = await pagina.evaluate(() =>
      window.__desvioAireAplicado ? window.__desvioAireAplicado() : null);
    comprobar(!!aireSolo && aireSolo.delay > 0,
      'aire: la mano mueve los buses de envío (delay = ' + (aireSolo ? aireSolo.delay.toFixed(4) : 'n/d') + ')');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'desvio', destino: 'envios', valor: 1 }));
    await esperar(400);
    const ambos = await pagina.evaluate(() => ({
      envios: window.__desvioEnviosAplicado ? window.__desvioEnviosAplicado() : null,
      aire: window.__desvioAireAplicado ? window.__desvioAireAplicado() : null,
    }));
    comprobar(!!ambos.envios && !!ambos.aire && ambos.envios.delay > 0 && ambos.aire.delay > 0 &&
      Math.abs(ambos.envios.delay - ambos.aire.delay) < 1e-6,
      'aire y envios suman sin pisarse (envios.delay = ' + (ambos.envios ? ambos.envios.delay.toFixed(4) : 'n/d') +
        ', aire.delay = ' + (ambos.aire ? ambos.aire.delay.toFixed(4) : 'n/d') + ')');
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'soltar', destino: 'aire' }));
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'soltar', destino: 'envios' }));
    // 2600 ms: el desvanecido del puente (~1 s a 60 Hz) con el mismo margen que la prueba de
    // caída de más abajo, porque en headless el requestAnimationFrame va más lento que en pantalla.
    await esperar(2600);
    const aireSoltado = await pagina.evaluate(() =>
      window.__desvioAireAplicado ? window.__desvioAireAplicado() : null);
    comprobar(!!aireSoltado && Math.abs(aireSoltado.delay) < 0.002,
      'aire: al soltar, el bus vuelve a neutro (delay = ' + (aireSoltado ? aireSoltado.delay.toFixed(5) : 'n/d') + ')');

    // 3a. RECONEXIÓN del mando.
    mando.cerrar();
    await esperar(300);
    mando = await abrirMando();
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'pide-estado' }));
    const reEstado = await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'estado'), 6000);
    comprobar(reEstado, 'reconexión: el mando vuelve y recibe estado otra vez');

    // 5. LO NUEVO DEL APK (play/pausa, catálogo y elegir estilo). Va aquí, antes de la caída,
    // porque la caída se lleva el relé y ya no habría con quién hablar.
    // Play/pausa: es un INTERRUPTOR (mira `state.playing`, el MISMO estado que mira #smPlay) y
    // además es INMEDIATA, así que no espera al compás.
    const sonandoAntes = await pagina.evaluate(() => !!window.state.playing);
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'accion', accion: 'play' }));
    await esperar(900);
    const sonandoTras = await pagina.evaluate(() => !!window.state.playing);
    comprobar(sonandoTras !== sonandoAntes,
      'play: el interruptor cambia la reproducción (' + sonandoAntes + ' -> ' + sonandoTras + ')');
    // La vuelta llega DENTRO del mismo compás (900 ms < 2 s a 120 BPM): si el freno de una acción
    // por compás la cortara, no volvería.
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'accion', accion: 'play' }));
    await esperar(900);
    const sonandoVuelta = await pagina.evaluate(() => !!window.state.playing);
    comprobar(sonandoVuelta === sonandoAntes,
      'play/pausa: dos play dentro del mismo compás se aplican los dos (vuelve a ' + sonandoVuelta + ')');

    // Catálogo: el móvil que llega tarde lo pide y recibe los estilos REALES de Ravero.
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'pide-catalogo' }));
    const llegoCatalogo = await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'catalogo'), 6000);
    const catalogo = mando.recibidos.find((m) => m.tipo === 'catalogo');
    const generos = catalogo && Array.isArray(catalogo.generos) ? catalogo.generos : [];
    comprobar(llegoCatalogo && generos.length > 0 && generos.every((g) => typeof g.id === 'string' && g.id),
      'catálogo: pide-catalogo devuelve los estilos reales (' + generos.length + ')');
    // ¿De dónde los saca? El puente puede leer la fachada del modo simple o el selector unificado
    // del panel AutoDJ. Comparamos con la fuente real con la que coincide y decimos CUÁL es: así
    // la prueba canta si la lista se mangle o se queda corta, sin casarse con una sola fuente.
    const fuentes = await pagina.evaluate(() => {
      const porDataGenero = (selector) => Array.from(document.querySelectorAll(selector))
        .map((n) => n.dataset.genero).filter(Boolean);
      const select = document.getElementById('autoDjGenreUnified');
      return {
        tarjetasEnCatalogo: porDataGenero('#smCatalogo .sm-tarjeta'),
        chipsEnCatalogo: porDataGenero('#smCatalogo .sm-chip-estilo'),
        opcionesDelSelect: select && select.options
          ? Array.from(select.options).map((o) => o.value).filter(Boolean) : [],
        tarjetasFuera: document.querySelectorAll('.sm-tarjeta').length,
      };
    });
    const idsDelMando = generos.map((g) => g.id).join(',');
    const fuente = [
      ['las tarjetas de la portada', fuentes.tarjetasEnCatalogo],
      ['los chips de la portada', fuentes.chipsEnCatalogo],
      ['el selector unificado del panel AutoDJ', fuentes.opcionesDelSelect],
    ].find(([, ids]) => ids.length > 0 && ids.slice().sort().join(',') === idsDelMando.split(',').sort().join(','));
    // Los MISMOS estilos, no el mismo orden (12-07): desde el 11-16 el mando los manda AGRUPADOS y con nombre, como los de
    // la radio (mando-catalogo.js), y esta comprobación seguía pidiendo el orden del selector: llevaba en rojo desde entonces.
    comprobar(!!fuente, 'catálogo: son los mismos estilos que '
      + (fuente ? fuente[0] : 'ninguna fuente de la portada') + ' (' + generos.length + ')');
    // Aviso (no es un fallo): `#smCatalogo` de hoy trae chips, no tarjetas. Mientras siga así, el
    // puente elige por el selector unificado, un repliegue con la misma lista pero sin la
    // intención del clic real (arrancar si estaba parado).
    if (fuentes.tarjetasEnCatalogo.length === 0 && fuentes.chipsEnCatalogo.length > 0) {
      console.log('  aviso  el puente no ve #smCatalogo .sm-tarjeta (0); dentro hay '
        + fuentes.chipsEnCatalogo.length + ' chips y fuera ' + fuentes.tarjetasFuera
        + ' tarjetas: elige por el selector unificado');
    }

    // Elegir estilo: el puente tiene que usar la vía REAL de Ravero, la misma que el ratón.
    // Espiamos las tres puertas posibles —clic de tarjeta, clic de chip y cambio del selector— y
    // exigimos que la elegida pase por una de ellas, sin tocar el código del motor.
    await pagina.evaluate(() => {
      window.__elegidoPor = [];
      document.querySelectorAll('#smCatalogo .sm-tarjeta, #smCatalogo .sm-chip-estilo').forEach((n) => {
        n.addEventListener('click', () => { window.__elegidoPor.push(n.dataset.genero); }, true);
      });
      const select = document.getElementById('autoDjGenreUnified');
      if (select) select.addEventListener('change', () => { window.__elegidoPor.push(select.value); }, true);
    });
    const idElegido = (generos.find((g) => g.id !== 'auto' && g.id !== 'mixed') || generos[0] || {}).id || null;
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'genero', genero: idElegido }));
    await esperar(600);
    const elegidos = await pagina.evaluate(() => (window.__elegidoPor || []).slice());
    comprobar(!!idElegido && elegidos.indexOf(idElegido) >= 0,
      'género: el móvil elige por la vía real de Ravero (' + idElegido + ')');
    // Un estilo que no está en Ravero no puede tocar nada: el id viene de fuera, sin interpolar.
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'genero', genero: 'no-existe-xyz' }));
    await esperar(600);
    const elegidosDespues = await pagina.evaluate(() => (window.__elegidoPor || []).length);
    comprobar(elegidosDespues === elegidos.length,
      'género: un estilo que no está en Ravero se ignora (sin tocar nada)');

    // 5b. FASE 6: el piano. La mano en el aire manda «tecla N on/off» y Ravero la toca con su
    // instrumento y SU octava, sin esperar al compás. Espiamos start/stop reales, sin tocar su
    // código (el mismo truco que con el one-shot de la txalaparta).
    await pagina.evaluate(async () => {
      if (typeof window.warmupAudioFromUserGesture === 'function') window.warmupAudioFromUserGesture();
      try {
        if (window.audioCtx && window.audioCtx.state === 'suspended') await window.audioCtx.resume();
      } catch (_e) {}
    });
    await esperar(600);
    comprobar(await pagina.evaluate(() => !!window.audioCtx), 'piano: el audio está despierto para poder tocar');
    await pagina.evaluate(() => {
      window.__notasMando = [];
      const start = window.startInstrumentNote;
      const stop = window.stopInstrumentNote;
      window.startInstrumentNote = function (midi) {
        window.__notasMando.push({ on: true, midi: midi });
        return start.apply(this, arguments);
      };
      window.stopInstrumentNote = function (midi) {
        window.__notasMando.push({ on: false, midi: midi });
        return stop.apply(this, arguments);
      };
    });
    const octavaReal = await pagina.evaluate(() => Number(window.state.instrumentOctave) || 3);
    const semitonos = await pagina.evaluate(() => (window.PIANO_LAYOUT || []).map((f) => f.semitone));
    const midiDe = (tecla) => 12 * (octavaReal + 1) + Number(semitonos[tecla]);
    // Ravero cambia la octava del teclado con la música: entre dos notas puede moverse. Lo que no
    // cambia es la CLASE de nota de cada tecla, y que al soltar se suelte el midi que sonó.
    // Desde el 20-10 la tecla suena SU nota (del 30-09 al 19-10 caía en la vecina de la escala, y cinco
    // teclas repetían a la de al lado): vale solo su clase de nota.
    const esLaTecla = (midi, tecla) => Number.isFinite(midi) && (((midi - Number(semitonos[tecla])) % 12) + 12) % 12 === 0;

    // La tecla 7: el móvil solo dice «tecla 7», el semitono y la octava los pone Ravero.
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'nota', tecla: 7, on: true, velocidad: 0.8 }));
    await esperar(500);
    const notaEncendida = await pagina.evaluate(() => window.__notasMando[0] || null);
    comprobar(!!notaEncendida && notaEncendida.on === true && esLaTecla(notaEncendida.midi, 7),
      'piano: la tecla 7 enciende su nota en el teclado de Ravero (' + midiDe(7) + '; sonó ' + (notaEncendida && notaEncendida.midi) + ')');

    // El relé reenvía: el mismo `on` no vuelve a atacar la nota.
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'nota', tecla: 7, on: true, velocidad: 0.8 }));
    await esperar(400);
    comprobar(await pagina.evaluate(() => window.__notasMando.length) === 1,
      'piano: repetir el on de la misma tecla no repite el ataque');

    // Cambio de tecla: se suelta la vieja y se ataca la nueva, cada una en su midi.
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'nota', tecla: 7, on: false, velocidad: 0 }));
    await esperar(300);
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'nota', tecla: 12, on: true, velocidad: 0.6 }));
    await esperarHasta(() => pagina.evaluate(() => window.__notasMando.length >= 3), 6000, 100);   // van a la rejilla del motor
    const cambio = await pagina.evaluate(() => window.__notasMando.slice(1));
    comprobar(cambio.length === 2 && cambio[0].on === false && cambio[0].midi === notaEncendida.midi
      && cambio[1].on === true && esLaTecla(cambio[1].midi, 12),
      'piano: soltar la vieja (el midi que sonó) y atacar la nueva, cada una en su midi');

    // Fuera del teclado de Ravero: se ignora sin tocar nada.
    const antesDeBasura = await pagina.evaluate(() => window.__notasMando.length);
    // Desde el teclado en fila (01-10) el mando llega de −24 a 60: fuera de eso, nada.
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'nota', tecla: 99, on: true }));
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'nota', tecla: -25, on: true }));
    await esperar(500);
    comprobar(await pagina.evaluate(() => window.__notasMando.length) === antesDeBasura,
      'piano: una tecla fuera del teclado de Ravero se ignora');

    // Dejamos una nota sonando: la caída del relé tiene que soltarla (nada queda colgado).
    const notasAntesDeLaViva = await pagina.evaluate(() => window.__notasMando.length);
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'nota', tecla: 12, on: false, velocidad: 0 }));
    await esperar(200);
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'nota', tecla: 4, on: true, velocidad: 0.7 }));
    await esperarHasta(() => pagina.evaluate((antes) => { const n = window.__notasMando; return n.length >= antes + 2 && n[n.length - 1].on === true; }, notasAntesDeLaViva), 6000, 100);
    const notaViva = await pagina.evaluate(() => window.__notasMando[window.__notasMando.length - 1] || null);
    comprobar(!!notaViva && notaViva.on === true && esLaTecla(notaViva.midi, 4),
      'piano: queda una nota sonando antes de la caída (' + (notaViva && notaViva.midi) + ')');

    // 3b. CAÍDA con desvío a tope -> el filtro vuelve a neutro.
    mando.ws.send(JSON.stringify({ v: 1, tipo: 'desvio', destino: 'filtro', valor: 1 }));
    await esperar(400);
    const desvioAplicado = await pagina.evaluate(() => Number(window.MandoMovil.desvios.filtro));
    comprobar(Math.abs(desvioAplicado - 1) < 0.05, 'el desvío llega al motor real (filtro = ' + desvioAplicado.toFixed(2) + ')');

    rele.kill('SIGKILL');
    await esperar(2600);
    await esperarHasta(() => pagina.evaluate(() => { const n = window.__notasMando; return Math.abs(Number(window.MandoMovil.desvios.filtro)) < 0.02 && n.length > 0 && n[n.length - 1].on === false; }), 8000, 100);
    const trasCaida = await pagina.evaluate(() => Number(window.MandoMovil.desvios.filtro));
    comprobar(Math.abs(trasCaida) < 0.02, 'caída: al morir el relé el filtro vuelve a neutro (filtro = ' + trasCaida.toFixed(3) + ')');
    const ultimaNota = await pagina.evaluate(() => window.__notasMando[window.__notasMando.length - 1] || null);
    comprobar(!!ultimaNota && ultimaNota.on === false && !!notaViva && ultimaNota.midi === notaViva.midi,
      'piano: al morir el relé se suelta la nota del mando (nada queda colgado)');

    if (erroresPagina.length) {
      console.error('  ! errores de página:');
      for (const e of erroresPagina) console.error('     · ' + e);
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
  if (fallos) { console.error('MANDO CONTRA RAVERO REAL: ' + fallos + ' fallo(s).'); process.exit(1); }
  console.log('MANDO CONTRA RAVERO REAL: la última milla de la Fase 2 se sostiene contra el motor de verdad.');
  process.exit(0);
})();
