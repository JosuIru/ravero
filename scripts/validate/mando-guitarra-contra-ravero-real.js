#!/usr/bin/env node
/**
 * LA GUITARRA DEL MANDO, CONTRA EL RAVERO REAL (2026-11-15).
 * =========================================================
 * El usuario: «mirar a ver si la palanca de la guitarra va bien y si se pueden mejorar efectos de la guitarra para
 * poder hacer riffs». Chrome headless con el Ravero de verdad → relé real → un mando falso; se mide la salida.
 *   1. LA PALANCA: tirar sube 2 semitonos, hundir baja 5, soltar vuelve; la nota nueva nace doblada.
 *   2. EL RIFF: la nota sola es una voz (la raíz grave); la quinta, tres.
 *   3. LA PEDALERA: limpia, 🔥 distorsión y 🤘 metal suenan sin saltos de volumen ni saturar.
 *   4. EL WAH CON EL MÓVIL: 0 lo cierra, 1 lo abre; mientras llega, no se abre solo.
 *   5. EL CHUG con la canción: ocho golpes de riff a corchea, ocho notas.
 *   6. EL ROCE: la púa en cada cuerda, el chirrido solo al cambiar de acorde con cuerdas sonando y el raspado grabado.
 *   9. QUIÉN TOCA QUÉ: lo que toca un móvil lo saben los demás (`tocan`, mando-quien-toca.js).
 *   8. LOS RUIDOS DE VERDAD y PARAR LA VIBRACIÓN: púa y dedos grabados; soltar el acorde o la mano encima callan las cuerdas.
 *  10. MÁS REAL (17-11): 🎵 estirar sube un tono y se suma a la palanca; 〽️ el trémolo late al tempo; 🏛 los muelles
 *      dejan cola tras apagar; 🌀 el acople canta en la octava, aguanta la cuerda, sigue al estirón y se calla al apagar.
 *  11. EL SOLO (17-11): la nota exacta del móvil; el ligado suena ya, sin púa; levantar el dedo calla solo su cuerda.
 *   7. EN LAS CANCIONES: en rock (forzado) los dedos chirrían y la púa raspa; en un género sin guitarra, nada.
 * OJO al medir el tono: el analizador del máster promedia con la lectura anterior (smoothingTimeConstant 0,8) y se queda
 * con la nota vieja; aquí cada medida usa un analizador nuevo sin promedio.
 *
 * Uso:  node scripts/validate/mando-guitarra-contra-ravero-real.js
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
      ws.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'mando', nombre: 'sonda-guitarra' }));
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
    comprobar(capacidades.includes('percusion') && capacidades.includes('guitarra'), 'Ravero dice que tiene guitarra (capacidades)');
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
      window.__sondaDeLaGuitarra = sonda;
    });

    // OJO (17-11): con la máquina cargada, el audio del navegador sin pantalla va más lento que el reloj (0,6 s por
    // segundo): para medir lo que queda TRAS algo, se espera en tiempo de AUDIO, no de pared.
    const horaDelAudio = () => pagina.evaluate(() => window.audioCtx.currentTime);
    const esperarAudio = async (segundos) => { const desde = await horaDelAudio(); await esperarHasta(async () => (await horaDelAudio()) - desde >= segundos, segundos * 8000, 20); };
    const pico = () => pagina.evaluate(() => { const valor = window.__sondaDeLaGuitarra.pico; window.__sondaDeLaGuitarra.pico = 0; return valor; });
    /** Los picos del espectro del máster ahora mismo, con un analizador nuevo y sin promedio. */
    const fundamental = (desde, hasta) => pagina.evaluate((d, h) => new Promise((resolver) => {
      const ctx = window.audioCtx;
      const an = ctx.createAnalyser(); an.fftSize = 16384; an.smoothingTimeConstant = 0;
      window.masterBus.connect(an);
      setTimeout(() => {
        const bins = new Float32Array(an.frequencyBinCount); an.getFloatFrequencyData(bins);
        const ancho = ctx.sampleRate / an.fftSize; let mejor = -1;
        for (let k = Math.floor(d / ancho); k <= Math.ceil(h / ancho); k += 1) if (mejor < 0 || bins[k] > bins[mejor]) mejor = k;
        window.masterBus.disconnect(an);
        resolver(mejor * ancho);
      }, 250);
    }), desde, hasta);
    await pagina.evaluate(() => {
      const t = window.MandoTecladoSonido; const original = t.tocar; window.__nacidas = 0;
      t.tocar = function (...a) { const r = original.apply(this, a); if (r) window.__nacidas += 1; return r; };
    });
    const nacidas = () => pagina.evaluate(() => window.__nacidas);
    const voces = () => pagina.evaluate(() => window.MandoTecladoSonido.__voces());
    const estado = () => pagina.evaluate(() => window.MandoMovil.guitarra.estado()[0] || null);
    let reloj = 2000;
    let gesto = 0;
    const MI_MENOR = [4, 7, 11];
    const pulso = (cuerda, extra = {}) => mando.mandar(Object.assign({ tipo: 'guitarra', cuerda, gesto, velocidad: 0.9, nivel: 0.8, sonido: 'electrica', acorde: MI_MENOR, t: reloj, retraso: 30 }, extra));
    const rasguear = (extra = {}) => { reloj += 1500; gesto += 1; for (let cuerda = 0; cuerda < 6; cuerda += 1) pulso(cuerda, extra); };
    const riff = (extra = {}) => { reloj += 1500; gesto += 1; for (const cuerda of (extra.quintas ? [0, 1, 2, 3, 4, 5] : [0, 1, 2])) pulso(cuerda, Object.assign({ sola: !extra.quintas }, extra)); };
    const callar = async () => { await pagina.evaluate(() => window.MandoMovil.guitarra.callar()); await esperar(300); };

    pulso(5);
    comprobar(await esperarHasta(() => pagina.evaluate(() => isBankCached('guitar-electric-clean')), 30000, 300), 'el banco de la eléctrica llega');
    await esperar(4500);   // que se apague la nota de reserva que sonó mientras cargaba (esa no obedece a la palanca)

    console.log('LA PALANCA (la primera cuerda en Mi menor: Mi4, 330 Hz):');
    const conPalanca = async (antes, despues) => {
      await callar();
      mando.mandar({ tipo: 'guitarra', palanca: antes }); await esperar(100);
      reloj += 1500; gesto += 1; pulso(5); await esperar(300);
      if (despues !== null) { mando.mandar({ tipo: 'guitarra', palanca: despues }); await esperar(200); }
      return fundamental(200, 450);
    };
    const quieta = await conPalanca(0, null);
    const tirada = await conPalanca(0, 1);
    const hundida = await conPalanca(0, -1);
    const naceDoblada = await conPalanca(1, null);
    const vuelve = await conPalanca(1, 0);
    const semitonos = (hz) => 12 * Math.log2(hz / quieta);
    comprobar(Math.abs(quieta - 329.6) < 8, 'sin palanca, Mi4 (' + quieta.toFixed(0) + ' Hz)');
    comprobar(Math.abs(semitonos(tirada) - 2) < 0.4, 'tirada a tope sube 2 semitonos (' + semitonos(tirada).toFixed(2) + ')');
    comprobar(Math.abs(semitonos(hundida) + 5) < 0.4, 'hundida a tope baja 5 semitonos (' + semitonos(hundida).toFixed(2) + ')');
    comprobar(Math.abs(semitonos(naceDoblada) - 2) < 0.4, 'con la palanca ya tirada, la nota nace doblada (' + semitonos(naceDoblada).toFixed(2) + ')');
    comprobar(Math.abs(semitonos(vuelve)) < 0.4, 'al soltarla, vuelve a su nota (' + semitonos(vuelve).toFixed(2) + ')');
    mando.mandar({ tipo: 'guitarra', palanca: 0 });
    await sinFallos('sin excepciones con la palanca');

    console.log('EL RIFF:');
    await callar();
    const antesDeLaSola = await nacidas();
    riff(); await esperar(400);
    comprobar((await nacidas()) - antesDeLaSola === 1, 'la nota sola es UNA voz (' + ((await nacidas()) - antesDeLaSola) + ')');
    comprobar(await fundamental(60, 120).then((hz) => Math.abs(hz - 82.4) < 6), 'y es la raíz grave: Mi2');
    await callar();
    const antesDeLaQuinta = await nacidas();
    riff({ quintas: true }); await esperar(400);
    comprobar((await nacidas()) - antesDeLaQuinta === 3, 'la quinta del rock son tres voces (raíz, quinta y octava)');
    await sinFallos('sin excepciones en el riff');

    console.log('LA PEDALERA:');
    // El pico de UN rasgueo limpio varía mucho (0,8-1,4: según cómo coincidan las seis cuerdas): la media de tres.
    const nivelCon = async (pedales) => {
      let suma = 0;
      for (let vez = 0; vez < 3; vez += 1) { await callar(); await esperar(450); await pico(); rasguear({ pedales }); await esperar(900); suma += await pico(); }
      return suma / 3;
    };
    const limpia = await nivelCon([]);
    const crunch = await nivelCon(['distorsion']);
    const metal = await nivelCon(['metal']);
    const metalConPalma = await nivelCon(['metal']);
    console.log('  (picos: limpia ' + limpia.toFixed(2) + ' · distorsión ' + crunch.toFixed(2) + ' · metal ' + metal.toFixed(2) + ')');
    comprobar(limpia > 0.05 && crunch > 0.05 && metal > 0.05, 'las tres suenan');
    comprobar(crunch / limpia > 0.45 && crunch / limpia < 1.6 && metal / limpia > 0.45 && metal / limpia < 1.6, 'pisar un pedal no pega un salto de volumen (entre ×0,45 y ×1,6 de la limpia)');
    comprobar(Math.max(limpia, crunch, metal, metalConPalma) < 1.5, 'ninguna se dispara');
    comprobar(JSON.stringify((await estado()).pedales) === JSON.stringify(['metal']), 'Ravero tiene puesto el metal');
    await sinFallos('sin excepciones en la pedalera');

    console.log('EL WAH CON EL MÓVIL:');
    rasguear({ pedales: ['wah'] }); await esperar(200);
    mando.mandar({ tipo: 'guitarra', wah: 0 }); await esperar(400);   // el filtro llega con su constante de tiempo
    const cerrado = (await estado()).wah;
    mando.mandar({ tipo: 'guitarra', wah: 1 }); await esperar(400);
    const abierto = (await estado()).wah;
    comprobar(Math.abs(cerrado - 350) < 40 && Math.abs(abierto - 2800) < 200, 'wah 0 lo cierra y 1 lo abre (' + cerrado + ' → ' + abierto + ' Hz)');
    rasguear({ pedales: ['wah'] }); await esperar(300);
    comprobar(Math.abs((await estado()).wah - 2800) < 250, 'con el wah en la mano, rasguear no lo abre ni lo cierra solo');
    await esperar(1700);
    rasguear({ pedales: ['wah'] }); await esperar(80);
    comprobar((await estado()).wah < 2700, 'soltado el móvil, el wah automático vuelve a moverse con cada rasgueo');
    await sinFallos('sin excepciones en el wah');

    console.log('EL ROCE DE LAS CUERDAS:');
    const roce = () => pagina.evaluate(() => window.RoceDeGuitarra.estado());
    await callar(); await esperar(300);
    const antesDelRoce = await roce();
    rasguear(); await esperar(300);
    comprobar((await roce()).puas - antesDelRoce.puas === 6, 'cada cuerda lleva su púa (6 de 6)');
    const antesDelMismo = (await roce()).chirridos;
    rasguear(); await esperar(300);
    comprobar((await roce()).chirridos === antesDelMismo, 'el mismo acorde otra vez: los dedos no se mueven, no chirría');
    rasguear({ acorde: [9, 0, 4] }); await esperar(300);
    comprobar((await roce()).chirridos === antesDelMismo + 1, 'otro acorde con las cuerdas sonando: chirrían los dedos');
    await callar(); await esperar(200);
    rasguear({ acorde: [7, 11, 2] }); await esperar(300);
    comprobar((await roce()).chirridos === antesDelMismo + 1, 'con todo callado no hay chirrido (no hay dedos que resbalen)');
    mando.mandar({ tipo: 'guitarra', raspado: 0.8, largo: true });
    comprobar(await esperarHasta(() => pagina.evaluate(() => isBankCached('raspado-de-cuerda')), 30000, 300), 'el raspado pide su banco y llega');
    await esperar(1200); await callar(); await esperar(400); await pico();
    const antesDelRaspado = await roce();
    mando.mandar({ tipo: 'guitarra', raspado: 0.9, largo: true, pedales: ['metal'] }); await esperar(700);
    const despuesDelRaspado = await roce();
    const picoDelRaspado = await pico();
    comprobar(despuesDelRaspado.raspadosGrabados === antesDelRaspado.raspadosGrabados + 1, 'el raspado suena con la grabación');
    comprobar(picoDelRaspado > 0.05 && picoDelRaspado < 1.5, 'y se oye sin dispararse (pico ' + picoDelRaspado.toFixed(2) + ')');
    await sinFallos('sin excepciones en el roce');

    console.log('LOS RUIDOS DE VERDAD (dedos, púa y mano grabados):');
    comprobar(await esperarHasta(() => pagina.evaluate(() => isBankCached('ruidos-de-guitarra')), 30000, 300), 'el banco de los ruidos llega (se pide con el primer toque de guitarra)');
    await callar(); await esperar(300);
    const antesDeLoGrabado = await roce();
    rasguear({ acorde: [4, 7, 11] }); await esperar(250);
    rasguear({ acorde: [2, 6, 9] }); await esperar(300);
    const trasLoGrabado = await roce();
    const puasNuevas = trasLoGrabado.puas - antesDeLoGrabado.puas;   // en Re mayor las dos graves callan: 6 + 4
    comprobar(puasNuevas >= 10 && trasLoGrabado.puasGrabadas - antesDeLoGrabado.puasGrabadas === puasNuevas, 'todas las púas suenan grabadas (' + puasNuevas + ')');
    comprobar(trasLoGrabado.chirridosGrabados - antesDeLoGrabado.chirridosGrabados === 1, 'el roce de los dedos al cambiar de acorde suena grabado');
    await sinFallos('sin excepciones en los ruidos grabados');

    console.log('PARAR LA VIBRACIÓN:');
    const sonando = () => pagina.evaluate(() => window.MandoMovil.guitarra.sonando());
    await callar(); await esperar(800); await pico(); await esperar(300);
    console.log('  (fondo sin tocar nada: ' + (await pico()).toFixed(3) + ' · ' + JSON.stringify(await pagina.evaluate(() => ({ playing: window.state && window.state.playing, voces: window.MandoTecladoSonido.__voces() }))) + ')');
    rasguear(); await esperar(400);
    comprobar((await sonando()) === 6, 'tras rasguear suenan las seis cuerdas');
    const delRasgueo = await pico();
    mando.mandar({ tipo: 'guitarra', apagar: true });
    await esperar(150);
    comprobar((await sonando()) === 0 && (await voces()) === 0, 'soltar el acorde las calla: ninguna voz de cuerda sigue viva');
    // OJO: la sonda lee los últimos 170 ms (fftSize 8192): antes de medir, que la ventana ya no vea el rasgueo.
    await esperarAudio(0.25); await pico(); await esperarAudio(0.25);
    const trasSoltar = await pico();
    comprobar(trasSoltar < delRasgueo * 0.1, 'y de verdad dejan de sonar (de ' + delRasgueo.toFixed(2) + ' a ' + trasSoltar.toFixed(3) + ')');
    rasguear(); await esperar(400);
    const manosAntes = (await roce()).manosGrabadas;
    mando.mandar({ tipo: 'guitarra', apagar: true, mano: true });
    await esperar(150);
    comprobar((await sonando()) === 0 && (await roce()).manosGrabadas === manosAntes + 1, 'la mano encima las calla con su golpe sordo grabado');
    await sinFallos('sin excepciones al apagar');

    console.log('MÁS REAL — 🎵 ESTIRAR LA CUERDA:');
    const conEstiron = async (estiron, palancaPuesta = 0) => {
      await callar();
      mando.mandar({ tipo: 'guitarra', palanca: palancaPuesta }); mando.mandar({ tipo: 'guitarra', estirar: 0 }); await esperar(100);
      reloj += 1500; gesto += 1; pulso(5); await esperar(300);
      mando.mandar({ tipo: 'guitarra', estirar: estiron }); await esperar(250);
      return fundamental(200, 600);
    };
    const sinEstirar = await conEstiron(0);
    const estiradaMedia = await conEstiron(0.5);
    const estirada = await conEstiron(1);
    const estiradaYTirada = await conEstiron(1, 1);
    const subida = (hz) => 12 * Math.log2(hz / sinEstirar);
    comprobar(Math.abs(subida(estiradaMedia) - 1) < 0.4, 'estirar a medias sube un semitono (' + subida(estiradaMedia).toFixed(2) + ')');
    comprobar(Math.abs(subida(estirada) - 2) < 0.4, 'estirar a tope sube un tono (' + subida(estirada).toFixed(2) + ')');
    comprobar(Math.abs(subida(estiradaYTirada) - 4) < 0.4, 'el estirón se suma a la palanca tirada (' + subida(estiradaYTirada).toFixed(2) + ')');
    mando.mandar({ tipo: 'guitarra', estirar: 0 }); mando.mandar({ tipo: 'guitarra', palanca: 0 }); await esperar(250);
    comprobar(Math.abs(12 * Math.log2((await fundamental(200, 600)) / sinEstirar)) < 0.4, 'al soltar el dedo, la nota vuelve a su sitio');
    await sinFallos('sin excepciones al estirar');

    console.log('MÁS REAL — 〽️ TRÉMOLO:');
    /** El volumen del máster en bloques de 1024 muestras (≈21 ms) durante `segundos`. */
    const envolvente = (segundos) => pagina.evaluate((cuanto) => new Promise((resolver) => {
      const ctx = window.audioCtx;
      const procesador = ctx.createScriptProcessor(1024, 1, 1);
      const bloques = [];
      procesador.onaudioprocess = (evento) => {
        const datos = evento.inputBuffer.getChannelData(0);
        let suma = 0;
        for (const valor of datos) suma += valor * valor;
        bloques.push(Math.sqrt(suma / datos.length));
      };
      const sumidero = ctx.createGain(); sumidero.gain.value = 0;
      window.masterBus.connect(procesador); procesador.connect(sumidero).connect(ctx.destination);
      setTimeout(() => { window.masterBus.disconnect(procesador); procesador.disconnect(); resolver({ bloques, segundosPorBloque: 1024 / ctx.sampleRate }); }, cuanto * 1000);
    }), segundos);
    /** Cuánto se aparta el volumen (en log) de una caída lisa, y a qué ritmo cruza esa caída. */
    const latido = ({ bloques, segundosPorBloque }) => {
      const logaritmos = bloques.slice(4).map((valor) => Math.log(valor + 1e-6));
      const cuantos = logaritmos.length;
      const mediaX = (cuantos - 1) / 2;
      const mediaY = logaritmos.reduce((a, b) => a + b, 0) / cuantos;
      let arriba = 0; let abajo = 0;
      logaritmos.forEach((y, x) => { arriba += (x - mediaX) * (y - mediaY); abajo += (x - mediaX) ** 2; });
      const pendiente = arriba / abajo;
      const restos = logaritmos.map((y, x) => y - (mediaY + pendiente * (x - mediaX)));
      const desviacion = Math.sqrt(restos.reduce((a, b) => a + b * b, 0) / cuantos);
      let cruces = 0;
      for (let indice = 1; indice < cuantos; indice += 1) if (Math.sign(restos[indice]) !== Math.sign(restos[indice - 1])) cruces += 1;
      return { desviacion, hz: cruces / 2 / (cuantos * segundosPorBloque) };
    };
    const nota = async (pedales) => { await callar(); await esperar(300); reloj += 1500; gesto += 1; pulso(5, { pedales }); await esperar(80); return latido(await envolvente(1.6)); };
    const sinTremolo = await nota([]);
    const conTremolo = await nota(['tremolo']);
    const tremoloEsperado = await pagina.evaluate(() => 1 / (2 * window.stepDuration()));
    console.log('  (desviación del volumen: sin ' + sinTremolo.desviacion.toFixed(3) + ' · con ' + conTremolo.desviacion.toFixed(3) + '; latido ' + conTremolo.hz.toFixed(2) + ' Hz, a tempo ' + tremoloEsperado.toFixed(2) + ' Hz)');
    comprobar(conTremolo.desviacion > 0.15 && conTremolo.desviacion > sinTremolo.desviacion * 2.5, 'con trémolo el volumen late (y sin él, no)');
    comprobar(Math.abs(conTremolo.hz / tremoloEsperado - 1) < 0.3, 'y late en corcheas al tempo');
    await sinFallos('sin excepciones en el trémolo');

    console.log('MÁS REAL — 🏛 MUELLES:');
    const colaTrasApagar = async (pedales) => {
      await callar(); await esperar(500);
      rasguear({ pedales }); await esperar(400);
      mando.mandar({ tipo: 'guitarra', apagar: true });
      await esperarAudio(0.25); await pico(); await esperarAudio(0.25);
      return pico();
    };
    const colaSeca = await colaTrasApagar([]);
    const colaDeMuelles = await colaTrasApagar(['muelles']);
    console.log('  (tras apagar: seca ' + colaSeca.toFixed(3) + ' · muelles ' + colaDeMuelles.toFixed(3) + ')');
    comprobar(colaDeMuelles > 0.01 && colaDeMuelles > colaSeca * 3, 'con los muelles, la cuerda apagada deja su cola de reverb');
    await callar(); await esperar(400); await pico();
    rasguear({ pedales: ['muelles', 'metal'] }); await esperar(900);
    comprobar((await pico()) < 1.5, 'los muelles con el metal no se disparan');
    await sinFallos('sin excepciones en los muelles');

    console.log('MÁS REAL — 🌀 ACOPLE:');
    await callar(); await esperar(300);
    reloj += 1500; gesto += 1; pulso(5, { pedales: ['acople'] });
    await esperar(400);
    const pronto = await pagina.evaluate(() => window.MandoMovil.guitarra.acopleSonando());
    await esperar(2400);
    const cantaEn = await fundamental(500, 900);
    comprobar(pronto && Math.abs(cantaEn - 659.3) < 12, 'al cabo de un rato la cuerda canta en su octava (' + cantaEn.toFixed(0) + ' Hz)');
    mando.mandar({ tipo: 'guitarra', estirar: 1 }); await esperar(300);
    const cantaEstirada = await fundamental(500, 900);
    comprobar(Math.abs(12 * Math.log2(cantaEstirada / cantaEn) - 2) < 0.5, 'y el acople sigue al estirón (' + cantaEstirada.toFixed(0) + ' Hz)');
    mando.mandar({ tipo: 'guitarra', estirar: 0 });
    await esperar(2000);   // ya pasados los cuatro segundos de una cuerda suelta
    comprobar((await sonando()) === 1 && await pagina.evaluate(() => window.MandoMovil.guitarra.acopleSonando()), 'con acople la cuerda aguanta más de cuatro segundos');
    mando.mandar({ tipo: 'guitarra', apagar: true, mano: true });
    await esperarAudio(0.25); await pico(); await esperarAudio(0.25);
    comprobar(!(await pagina.evaluate(() => window.MandoMovil.guitarra.acopleSonando())) && (await pico()) < 0.02, 'la mano encima calla también el acople');
    await callar(); await esperar(300);
    reloj += 1500; gesto += 1; pulso(5, { pedales: ['acople'], apagada: true }); await esperar(300);
    comprobar(!(await pagina.evaluate(() => window.MandoMovil.guitarra.acopleSonando())), 'con la palma no hay acople (la nota se corta enseguida)');
    await sinFallos('sin excepciones en el acople');

    console.log('EL SOLO NOTA A NOTA:');
    await callar(); await esperar(300);
    reloj += 1500; gesto += 1; pulso(5, { midi: 69, acorde: null }); await esperarAudio(0.35);
    const la4 = await fundamental(300, 600);
    comprobar(Math.abs(la4 - 440) < 8, 'el solo toca la nota que pide el móvil: La4 (' + la4.toFixed(0) + ' Hz)');
    const puasAntesDelLigado = (await roce()).puas;
    const ligadosAntes = await pagina.evaluate(() => window.MandoMovil.guitarra.ligados());
    pulso(5, { midi: 72, acorde: null, ligado: true, velocidad: 0.5 }); await esperarAudio(0.2);
    const do5 = await fundamental(300, 700);
    comprobar(Math.abs(do5 - 523.3) < 10, 'el ligado (hammer-on) cambia la nota enseguida: Do5 (' + do5.toFixed(0) + ' Hz)');
    comprobar((await roce()).puas === puasAntesDelLigado && (await pagina.evaluate(() => window.MandoMovil.guitarra.ligados())) === ligadosAntes + 1, 'y sin el tic de la púa');
    comprobar((await sonando()) === 1, 'en la cuerda sigue sonando una sola nota');
    reloj += 1500; gesto += 1; pulso(0, { midi: 45, acorde: null }); await esperarAudio(0.35);
    comprobar((await sonando()) === 2, 'dos cuerdas sonando');
    mando.mandar({ tipo: 'guitarra', apagar: true, cuerda: 5 }); await esperarAudio(0.3);
    comprobar((await sonando()) === 1, 'levantar el dedo de la primera la calla a ella sola');
    const queda = await fundamental(80, 300);
    // La2 o su octava (12-07): el medidor da el parcial más fuerte entre 80 y 300 Hz, y en esta cuerda grave el segundo
    // armónico (220) puede ganar a la fundamental (110) según el timbre del día. Es la misma nota sonando.
    comprobar(Math.abs(queda - 110) < 5 || Math.abs(queda - 220) < 8, 'y la otra sigue sonando (' + queda.toFixed(0) + ' Hz)');
    await sinFallos('sin excepciones en el solo');

    console.log('QUIÉN TOCA QUÉ (lo ven los demás móviles):');
    const otro = await abrirMando();
    await esperar(600);
    rasguear();
    // Este móvil ya tocaba la guitarra antes de que el otro entrara: le llega con el reenvío (cada 6 s como mucho).
    comprobar(await esperarHasta(() => { const ultimo = otro.ultimo('tocan'); return Boolean(ultimo && ultimo.tocan.some((uno) => uno.instrumento === '🎸 guitarra')); }, 8000), 'el móvil que entra tarde sabe que alguien toca la 🎸 guitarra');
    otro.mandar({ tipo: 'percusion', instrumento: 'pandero', golpe: 'centro', velocidad: 0.9 });
    comprobar(await esperarHasta(() => { const ultimo = mando.ultimo('tocan'); return Boolean(ultimo && ultimo.tocan.some((uno) => uno.instrumento === '🪘 pandero')); }, 4000), 'y este, que el otro toca el 🪘 pandero');
    comprobar(await pagina.evaluate(() => window.MandoMovil.quienToca.lista().length === 2), 'Ravero lleva a los dos');
    otro.cerrar();
    await sinFallos('sin excepciones en quién toca qué');

    console.log('EL CHUG CON LA CANCIÓN:');
    await pagina.evaluate(async () => { window.setAutoComposerGenre('techno', { apply: true }); window.setAutoComposerEnabled(true); await new Promise((r) => setTimeout(r, 3000)); });
    comprobar(await pagina.evaluate(() => window.state.playing === true), 'la canción suena');
    await callar();
    const corcheaMs = await pagina.evaluate(() => window.stepDuration() * 2000);
    const antesDelChug = await nacidas();
    reloj += 1500;
    for (let golpe = 0; golpe < 8; golpe += 1) {
      gesto += 1;
      for (const cuerda of [0, 1, 2]) pulso(cuerda, { sola: true, apagada: true, pedales: ['metal'], t: reloj + golpe * corcheaMs });
      await esperar(corcheaMs);
    }
    await esperar(500);
    comprobar((await nacidas()) - antesDelChug === 8, 'ocho golpes de riff a corchea, ocho notas (' + ((await nacidas()) - antesDelChug) + ', ' + Math.round(corcheaMs) + ' ms cada una)');
    await sinFallos('sin excepciones con la canción');

    console.log('EN LAS CANCIONES:');
    await pagina.evaluate(() => window.MandoMovil.guitarra.callar());
    const enCancion = async (genero, segundos) => {
      await pagina.evaluate(async (g) => {
        window.RoceDeGuitarra.forzar('todo');   // cada ocasión suena: el navegador sin pantalla va lento y da pocos compases
        window.setAutoComposerGenre(g, { apply: true });
        window.setAutoComposerEnabled(true);
      }, genero);
      const antes = await pagina.evaluate(() => window.RoceDeGuitarra.estado());
      await esperar(segundos * 1000);
      const despues = await pagina.evaluate(() => window.RoceDeGuitarra.estado());
      return { chirridos: despues.chirridosEnCanciones - antes.chirridosEnCanciones, raspados: despues.raspadosEnCanciones - antes.raspadosEnCanciones, motivo: despues.ultimoMotivo, guitarras: await pagina.evaluate(() => (window.__sampleTriggerLog || []).filter((n) => /^guitar-/.test(String(n.bank))).length) };
    };
    const rock = await enCancion('rock', 90);
    console.log('  (rock, 90 s: ' + JSON.stringify(rock) + ')');
    comprobar(rock.guitarras > 0, 'en rock suenan guitarras grabadas');
    comprobar(rock.chirridos > 0, 'y los dedos chirrían en algunos cambios de acorde (' + rock.chirridos + ')');
    comprobar(rock.raspados > 0, 'y la púa raspa antes de alguna sección fuerte (' + rock.raspados + ')');
    const sinGuitarra = await enCancion('trance', 25);
    console.log('  (trance, 25 s: ' + JSON.stringify(sinGuitarra) + ')');
    comprobar(sinGuitarra.chirridos === 0 && sinGuitarra.raspados === 0, 'en un género sin guitarra no suena ningún roce');
    await pagina.evaluate(() => window.RoceDeGuitarra.forzar(false));
    await sinFallos('sin excepciones con el roce en las canciones');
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
  if (fallos) { console.error('LA GUITARRA CONTRA RAVERO REAL: ' + fallos + ' fallo(s).'); process.exit(1); }
  console.log('LA GUITARRA CONTRA RAVERO REAL: la palanca dobla, el riff y la pedalera suenan, el wah se coge con el móvil.');
  process.exit(0);
})();
