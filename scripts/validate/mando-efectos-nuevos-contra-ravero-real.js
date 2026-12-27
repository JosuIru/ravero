#!/usr/bin/env node
/**
 * LOS EFECTOS NUEVOS DEL MANDO, CONTRA EL RAVERO REAL (2026-11-16).
 * ================================================================
 * Como mando-taller-contra-ravero-real.js: Chrome headless con el Ravero de verdad → relé real → un mando falso.
 *   0. El worklet de repetir, aparte en Node: ⏪ al revés devuelve una rampa hacia atrás; ❄️ congelar suena, no se
 *      pasa de 1 y al soltar se apaga en su cola.
 *   1. 🔥 Saturación: la distorsión aplasta los picos y la cinta redondea los agudos, sin que salte el volumen.
 *   2. 🎯 A una parte: con «solo batería» el aislador a cero la hace desaparecer (la resta cancela de verdad); con
 *      «solo música» la batería queda entera y el máster no se toca; de vuelta a «todo», como al principio.
 *   3. ⏪ y ❄️ en el motor: se aceptan con su acuse, suenan mientras se mantienen y al soltar vuelve la canción.
 *
 * Uso:  node scripts/validate/mando-efectos-nuevos-contra-ravero-real.js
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
      ws.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'mando', nombre: 'sonda-efectos' }));
      resolve(cliente);
    });
  });
}



(async () => {
  console.log('EL WORKLET, APARTE:');
  {
    const fuente = fs.readFileSync(path.join(repo, 'src', 'mando', 'mando-repetir.js'), 'utf8');
    const plantilla = fuente.match(/FUENTE_DEL_WORKLET = `([\s\S]*?)`;/)[1];
    const codigo = plantilla.replace(/\$\{(\w+)\}/g, (_m, nombre) => String({ SEGUNDOS_GRABADOS: 4, COLA_CONGELAR_S: 1.2 }[nombre]));
    const sampleRate = 8000;
    const reloj = { t: 0 };
    let Clase = null;
    class AudioWorkletProcessor { constructor() { this.port = {}; } }
    // currentTime es un global del ámbito del worklet: aquí, un getter sobre el reloj de la prueba.
    new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', 'reloj',
      'with (reloj) {' + codigo + '}')(AudioWorkletProcessor, (_n, c) => { Clase = c; }, sampleRate, new Proxy(reloj, { has: (_o, k) => k === 'currentTime', get: (o, k) => (k === 'currentTime' ? o.t : undefined) }));
    const correr = (modo, segundos, empiezaEn, sueltaEn, total) => {
      const nodo = new Clase();
      const salida = [];
      const bloque = 128;
      nodo.port.onmessage({ data: { tipo: 'empieza', t: empiezaEn, segundos, modo } });
      nodo.port.onmessage({ data: { tipo: 'suelta', t: sueltaEn } });
      for (let muestra = 0; muestra < total * sampleRate; muestra += bloque) {
        reloj.t = muestra / sampleRate;
        const entrada = [new Float32Array(bloque), new Float32Array(bloque)];
        for (let i = 0; i < bloque; i += 1) { entrada[0][i] = ((muestra + i) % sampleRate) / sampleRate; entrada[1][i] = entrada[0][i]; }
        const salidas = [[new Float32Array(bloque), new Float32Array(bloque)], [new Float32Array(bloque), new Float32Array(bloque)]];
        nodo.process([entrada], salidas);
        for (let i = 0; i < bloque; i += 1) salida.push(salidas[0][0][i]);
      }
      return salida;
    };
    // Al revés: la entrada es una rampa de 1 s; congelado en 1,5 s, la salida debe BAJAR muestra a muestra.
    const reves = correr('reves', 0.5, 1.5, 2.5, 2.6);
    const trozo = reves.slice(Math.round(1.6 * sampleRate), Math.round(1.9 * sampleRate));
    const bajadas = trozo.slice(1).filter((v, i) => v < trozo[i]).length;
    comprobar(bajadas > trozo.length * 0.9, 'al revés: la rampa sale hacia atrás (' + bajadas + '/' + (trozo.length - 1) + ' muestras bajan)');
    comprobar(Math.max(...reves.slice(Math.round(2.55 * sampleRate))) === 0, 'al revés: al soltar, el worklet calla (vuelve la canción)');
    // Congelar: suena mientras se mantiene, sin pasar de 1, y al soltar se apaga en ~1,2 s.
    const congelar = correr('congelar', 0.25, 1.5, 3, 4.6);
    const mantenido = congelar.slice(Math.round(1.7 * sampleRate), Math.round(2.9 * sampleRate));
    const rms = (xs) => Math.sqrt(xs.reduce((s, v) => s + v * v, 0) / Math.max(1, xs.length));
    comprobar(rms(mantenido) > 0.2 && Math.max(...mantenido.map(Math.abs)) <= 1.01, 'congelar: la nube suena mientras se mantiene (RMS ' + rms(mantenido).toFixed(2) + ', sin pasar de 1)');
    comprobar(rms(congelar.slice(Math.round(3.1 * sampleRate), Math.round(3.4 * sampleRate))) > 0.02, 'congelar: al soltar, la nube sigue un poco (cola)');
    comprobar(Math.max(...congelar.slice(Math.round(4.3 * sampleRate)).map(Math.abs)) === 0, 'congelar: y se apaga del todo');
  }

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
    const sinFallos = async (mensaje) => {
      const todos = await pagina.evaluate(() => (window.RedDeFallos ? window.RedDeFallos.fallos().map((f) => String(f.contexto || '') + ': ' + String((f.error && f.error.message) || f.mensaje || f.error || '')) : []));
      const nuevos = todos.concat(erroresPagina);
      comprobar(nuevos.length === 0, mensaje + (nuevos.length ? ' — ' + nuevos.slice(0, 3).join(' | ') : ''));
    };

    mando.mandar({ tipo: 'disparo', efecto: 'zap', t: 1000 });
    comprobar(await esperarHasta(() => pagina.evaluate(() => Boolean(window.audioCtx) && window.audioCtx.state === 'running'), 4000), 'el audio despierta');
    const capacidades = await pagina.evaluate(() => Object.keys(window.MandoMovil.extensiones));
    comprobar(capacidades.includes('parte'), 'Ravero dice que sabe de partes (capacidad «parte»)');
    await pagina.evaluate(async () => {
      window.setAutoComposerGenre(window.__generoDeLaPrueba || 'house', { apply: true });
      window.setAutoComposerEnabled(true);
      await new Promise((r) => setTimeout(r, 4000));
    });
    comprobar(await pagina.evaluate(() => window.state.playing === true), 'la canción suena (house)');

    // Dos sondas: masterBus (las partes vuelven aquí) y tras el aislador del máster (el color vuelve antes de él).
    await pagina.evaluate(() => {
      const ctx = window.audioCtx;
      const sonda = (nodo) => {
        const analizador = ctx.createAnalyser();
        analizador.fftSize = 2048;
        analizador.smoothingTimeConstant = 0;
        nodo.connect(analizador);
        const datos = new Float32Array(analizador.fftSize);
        const espectro = new Float32Array(analizador.frequencyBinCount);
        const cuenta = { suma: 0, n: 0, pico: 0, agudos: 0, bloques: 0 };
        setInterval(() => {
          analizador.getFloatTimeDomainData(datos);
          for (const valor of datos) { cuenta.suma += valor * valor; cuenta.n += 1; cuenta.pico = Math.max(cuenta.pico, Math.abs(valor)); }
          analizador.getFloatFrequencyData(espectro);
          const desde = Math.round((6000 / (ctx.sampleRate / 2)) * espectro.length);
          let agudos = 0;
          for (let i = desde; i < espectro.length; i += 1) agudos += Math.pow(10, espectro[i] / 10);
          cuenta.agudos += agudos;
          cuenta.bloques += 1;
        }, 40);
        return cuenta;
      };
      window.__sondas = { master: sonda(window.masterBus), salida: sonda(window.masterSubLimpioTrim), bateria: sonda(window.drumsBusPresenceNode) };
    });
    const medir = async (ms, cual) => {
      await pagina.evaluate((c) => Object.assign(window.__sondas[c], { suma: 0, n: 0, pico: 0, agudos: 0, bloques: 0 }), cual);
      await esperar(ms);
      return pagina.evaluate((c) => { const s = window.__sondas[c]; return { rmsDb: 10 * Math.log10(s.suma / Math.max(1, s.n) + 1e-12), crestaDb: 20 * Math.log10(s.pico / Math.sqrt(s.suma / Math.max(1, s.n) + 1e-12)), agudosDb: 10 * Math.log10(s.agudos / Math.max(1, s.bloques) + 1e-20) }; }, cual);
    };
    const desvio = (destino, valor) => mando.mandar({ tipo: 'desvio', destino, valor });

    console.log('🔥 SATURACIÓN:');
    // La canción cambia de sección mientras se mide: se mide la salida RESPECTO a masterBus (la entrada del máster) en
    // el mismo instante, y además seco y efecto se ALTERNAN y se promedia la diferencia.
    const antesYDespues = async () => {
      await pagina.evaluate(() => { for (const c of ['master', 'salida']) Object.assign(window.__sondas[c], { suma: 0, n: 0, pico: 0, agudos: 0, bloques: 0 }); });
      await esperar(1200);
      return pagina.evaluate(() => {
        const s = window.__sondas;
        const rms = (c) => Math.sqrt(s[c].suma / Math.max(1, s[c].n) + 1e-12);
        const db = (x) => 20 * Math.log10(x);
        return {
          rmsDb: db(rms('salida')) - db(rms('master')),
          crestaDb: db(s.salida.pico / rms('salida')) - db(s.master.pico / rms('master')),
          agudosDb: 10 * Math.log10((s.salida.agudos + 1e-20) / (s.master.agudos + 1e-20)),
        };
      });
    };
    const comparar = async (valor) => {
      const diferencias = { rmsDb: 0, crestaDb: 0, agudosDb: 0 };
      const veces = 4;
      for (let vez = 0; vez < veces; vez += 1) {
        desvio('saturacion', 0);
        await esperar(250);
        const sinEfecto = await antesYDespues();
        desvio('saturacion', valor);
        await esperar(250);
        const conEfecto = await antesYDespues();
        for (const clave of Object.keys(diferencias)) diferencias[clave] += (conEfecto[clave] - sinEfecto[clave]) / veces;
      }
      desvio('saturacion', 0);
      return diferencias;
    };
    const distorsion = await comparar(1);
    const cinta = await comparar(-1);
    console.log('    distorsión − seco ' + JSON.stringify(distorsion) + '\n    cinta − seco ' + JSON.stringify(cinta));
    comprobar(Math.abs(distorsion.rmsDb) < 4, 'distorsión: el volumen no salta (' + distorsion.rmsDb.toFixed(1) + ' dB)');
    comprobar(distorsion.crestaDb < -1.5, 'distorsión: aplasta los picos (cresta ' + distorsion.crestaDb.toFixed(1) + ' dB)');
    comprobar(Math.abs(cinta.rmsDb) < 4, 'cinta: el volumen no salta (' + cinta.rmsDb.toFixed(1) + ' dB)');
    comprobar(cinta.agudosDb < -2, 'cinta: redondea los agudos (' + cinta.agudosDb.toFixed(1) + ' dB por encima de 6 kHz)');
    await sinFallos('saturación: sin excepciones');

    console.log('🎯 A UNA PARTE (música callada; se mide el máster RESPECTO a la batería, que cambia con la sección):');
    // Bajo y Melodía del propio mando a cero: el motor no los vuelve a subir (un fader sí: lo reescribe cada poco).
    desvio('bajo', -1);
    desvio('melodia', -1);
    await esperar(800);
    const relacion = async () => {
      await pagina.evaluate(() => { for (const c of ['master', 'bateria']) Object.assign(window.__sondas[c], { suma: 0, n: 0, pico: 0, agudos: 0, bloques: 0 }); });
      await esperar(2500);
      return pagina.evaluate(() => {
        const db = (c) => 10 * Math.log10(window.__sondas[c].suma / Math.max(1, window.__sondas[c].n) + 1e-12);
        const agudos = (c) => 10 * Math.log10(window.__sondas[c].agudos / Math.max(1, window.__sondas[c].bloques) + 1e-20);
        return { nivel: db('master') - db('bateria'), agudos: agudos('master') - agudos('bateria') };
      });
    };
    const deReferencia = await relacion();
    mando.mandar({ tipo: 'parte', parte: 'bateria' });
    comprobar(await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'acuse' && m.accion === 'parte' && m.parte === 'bateria'), 2000), 'Ravero acepta «solo batería»');
    for (const banda of ['graves', 'medios', 'agudos']) desvio(banda, -1);
    await esperar(500);
    const quitada = await relacion();
    comprobar(quitada.nivel < deReferencia.nivel - 15, 'solo batería + aislador a cero: la batería desaparece del máster (' + deReferencia.nivel.toFixed(1) + ' → ' + quitada.nivel.toFixed(1) + ' dB): la resta cancela');
    comprobar(await pagina.evaluate(() => window.MandoDesvio.aplicadoEnCanal('graves')['aislador:graves'] === 0), 'solo batería: el aislador del máster no se mueve');
    mando.mandar({ tipo: 'parte', parte: 'musica' });
    await esperar(500);
    const intacta = await relacion();
    comprobar(Math.abs(intacta.nivel - deReferencia.nivel) < 3, 'solo música: la batería suena entera (' + (intacta.nivel - deReferencia.nivel).toFixed(1) + ' dB)');
    comprobar(await pagina.evaluate(() => window.MandoDesvio.aplicadoEnCanal('graves')['aislador:graves'] === 0), 'solo música: el aislador del máster no se mueve');
    for (const banda of ['graves', 'medios', 'agudos']) desvio(banda, 0);
    mando.mandar({ tipo: 'parte', parte: 'bateria' });
    desvio('filtro', -1);
    await esperar(500);
    const filtrada = await relacion();
    comprobar(filtrada.agudos < deReferencia.agudos - 15, 'solo batería + filtro cerrado: se van los agudos de la batería (' + (filtrada.agudos - deReferencia.agudos).toFixed(1) + ' dB)');
    desvio('filtro', 0);
    mando.mandar({ tipo: 'parte', parte: 'todo' });
    await esperar(4000);
    const deVuelta = await relacion();
    comprobar(Math.abs(deVuelta.nivel - deReferencia.nivel) < 3, 'de vuelta a «todo», la batería como al principio (' + (deVuelta.nivel - deReferencia.nivel).toFixed(1) + ' dB)');
    comprobar(await pagina.evaluate(() => window.MandoDesvio.parte.actual() === 'todo'), 'y la parte vuelve a «todo»');
    desvio('bajo', 0);
    desvio('melodia', 0);
    await sinFallos('partes: sin excepciones');

    console.log('⏪ AL REVÉS y ❄️ CONGELAR:');
    mando.mandar({ tipo: 'repetir', accion: 'prepara' });
    comprobar(await esperarHasta(() => pagina.evaluate(() => window.MandoMovil.repetir.estado().montado), 4000), 'la grabadora de repetir se monta');
    for (const modo of ['reves', 'congelar']) {
      mando.recibidos.length = 0;
      mando.mandar({ tipo: 'repetir', accion: 'empieza', modo });
      comprobar(await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'acuse' && m.accion === modo && m.aceptada), 3000), modo + ': Ravero lo acepta (acuse «' + modo + '»)');
      await esperar(300);
      const estado = await pagina.evaluate(() => window.MandoMovil.repetir.estado());
      comprobar(estado.repitiendo && estado.modo === modo, modo + ': en marcha con su modo');
      const sonando = await medir(1500, 'master');
      comprobar(sonando.rmsDb > -50, modo + ': mientras se mantiene, suena (' + sonando.rmsDb.toFixed(1) + ' dB)');
      mando.mandar({ tipo: 'repetir', accion: 'suelta' });
      await esperar(500);
      comprobar(!(await pagina.evaluate(() => window.MandoMovil.repetir.estado().repitiendo)), modo + ': al soltar, vuelve la canción');
      await esperar(1500);
    }
    mando.mandar({ tipo: 'repetir', accion: 'empieza' });
    comprobar(await esperarHasta(() => mando.recibidos.some((m) => m.tipo === 'acuse' && m.accion === 'repetir' && m.aceptada), 3000), 'repetir de siempre (sin modo): sigue igual');
    mando.mandar({ tipo: 'repetir', accion: 'suelta' });
    await esperar(500);
    await sinFallos('al revés y congelar: sin excepciones');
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
  if (fallos) { console.error('LOS EFECTOS NUEVOS CONTRA RAVERO REAL: ' + fallos + ' fallo(s).'); process.exit(1); }
  console.log('LOS EFECTOS NUEVOS CONTRA RAVERO REAL: saturación, partes, al revés y congelar funcionan con el motor de verdad.');
  process.exit(0);
})();
