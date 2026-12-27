#!/usr/bin/env node
/**
 * EL MANDO DENTRO DE LA RADIO, CONTRA EL RAVERO REAL (2026-11-15).
 * ===============================================================
 * El usuario: «¿hay cosas que aún no funcionan bien en el mando para radio móvil?». La radio es el mismo motor
 * (index.html?renderprobe=1) que renderiza por delante y reproduce después; el mando que va encima toca por su
 * reproductor (MandoMovil.dondeSuena). Chrome headless con la radio de verdad → relé real → un mando falso:
 *   1. LO QUE SUENA: el renderizado va por delante (se mide), y aun así el estado que recibe el móvil —compás,
 *      sección, acorde, escala— es el del compás que SUENA (RadioEstado.lineaDeTiempo), no el del que se renderiza;
 *      el acorde que tocan los instrumentos del móvil (voz.acorde) también.
 *   2. LOS INSTRUMENTOS suenan por la radio: teclado (también «Por defecto», que antes callaba), guitarra, pandero,
 *      taller, txalaparta, omnichord, bajo, theremín, alboka, txistu, trikitixa y violín (precargado, como al abrirlo).
 *   3. Tocar en la radio no devuelve un «sin audio» falso.
 *
 * Uso:  node scripts/validate/mando-radio-contra-ravero-real.js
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
      ws.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'mando', nombre: 'sonda-radio' }));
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
    await pagina.goto('http://127.0.0.1:' + puertoWeb + '/index.html?renderprobe=1&mando=ws://127.0.0.1:' + PUERTO_RELE, { waitUntil: 'networkidle2', timeout: 90000 });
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

    comprobar(await pagina.evaluate(() => typeof window.__iniciarRadio === 'function'), 'la radio está');
    // Lo que el móvil precarga al abrir sus instrumentos (como el violín, el bajo y la guitarra al abrirse).
    for (const sonido of ['piano', 'violin', 'electrica', 'bajo']) mando.mandar({ tipo: 'teclado-sonido', sonido });
    await pagina.evaluate(() => { window.__iniciarRadio('rock'); });
    comprobar(await esperarHasta(() => pagina.evaluate(() => Boolean(window.RadioEstado.activo && window.RadioEstado.playbackCtx && window.RadioEstado.fuentes.length)), 90000, 500), 'la radio suena');
    await esperar(15000);   // que el renderizado tome ventaja, como en un móvil al rato de escuchar
    await pagina.evaluate(() => {
      const ctx = window.RadioEstado.playbackCtx;
      window.__entradaMando = { pico: 0 };
      const an = ctx.createAnalyser(); an.fftSize = 2048; window.MandoMovil.dondeSuena().salida.connect(an);
      const datos = new Float32Array(an.fftSize);
      setInterval(() => { an.getFloatTimeDomainData(datos); for (const v of datos) window.__entradaMando.pico = Math.max(window.__entradaMando.pico, Math.abs(v)); }, 20);
    });
    const entrada = () => pagina.evaluate(() => { const v = window.__entradaMando.pico; window.__entradaMando.pico = 0; return v; });

    console.log('LO QUE SUENA, NO LO QUE SE RENDERIZA:');
    let compasesDeVentaja = 0;
    let estadoBien = 0;
    let acordeBien = 0;
    const muestras = 5;
    for (let vez = 0; vez < muestras; vez += 1) {
      const fila = await pagina.evaluate(() => {
        const suena = window.MandoMovil.loQueSuena();
        const motor = window.MandoMovil.fotoMusical();
        return { colchon: window.RadioEstado.siguienteInicio - window.RadioEstado.playbackCtx.currentTime, suena: suena && { compas: suena.compas, seccion: suena.seccion, acorde: suena.acorde }, motor: { compas: motor.compas }, acordeDeLosInstrumentos: window.MandoMovil.voz.acorde(), escalaDeLosInstrumentos: window.MandoInstrumento.escalaViva() };
      });
      await esperar(600);   // que llegue un estado nuevo al móvil
      const alMovil = mando.ultimo('estado');
      if (fila.suena) {
        compasesDeVentaja = Math.max(compasesDeVentaja, fila.motor.compas - fila.suena.compas);
        if (alMovil && Math.abs(alMovil.compas - fila.suena.compas) <= 1) estadoBien += 1;
        if (JSON.stringify(fila.acordeDeLosInstrumentos) === JSON.stringify(fila.suena.acorde)) acordeBien += 1;
      }
      console.log('  colchón ' + fila.colchon.toFixed(1) + ' s · suena compás ' + (fila.suena && fila.suena.compas) + ' (' + (fila.suena && fila.suena.seccion) + ') · se renderiza el ' + fila.motor.compas + ' · al móvil compás ' + (alMovil && alMovil.compas) + ', acorde ' + JSON.stringify(alMovil && alMovil.acorde));
      await esperar(2500);
    }
    comprobar(compasesDeVentaja >= 4, 'el renderizado va por delante (' + compasesDeVentaja + ' compases): sin la línea de tiempo el móvil iría desfasado');
    comprobar(estadoBien === muestras, 'el compás que recibe el móvil es el que suena (' + estadoBien + '/' + muestras + ')');
    comprobar(acordeBien === muestras, 'el acorde de los instrumentos del móvil es el del compás que suena (' + acordeBien + '/' + muestras + ')');
    comprobar(await pagina.evaluate(() => Boolean(window.MandoInstrumento.escalaViva())), 'y hay escala de lo que suena');
    await sinFallos('sin excepciones en la línea de tiempo');

    console.log('LOS INSTRUMENTOS DEL MANDO, POR LA RADIO:');
    mando.mandar({ tipo: 'txistu', accion: 'preparar' });
    mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: 'preparar', velocidad: 0 });
    await esperar(6000);
    const acusesAntes = mando.recibidos.filter((m) => m.tipo === 'acuse' && m.motivo === 'sin-audio').length;
    let reloj = 5000;
    const mudos = [];
    const prueba = async (nombre, mandar, espera = 900) => {
      await entrada(); mandar(); await esperar(espera);
      const valor = await entrada();
      if (!(valor > 0.01)) mudos.push(nombre);
      comprobar(valor > 0.01, nombre + ' suena por la radio (pico ' + valor.toFixed(3) + ')');
    };
    await prueba('el teclado (piano)', () => { mando.mandar({ tipo: 'nota', tecla: 12, on: true, velocidad: 0.9, sonido: 'piano', t: reloj += 900, retraso: 30 }); setTimeout(() => mando.mandar({ tipo: 'nota', tecla: 12, on: false, velocidad: 0 }), 500); });
    await prueba('el teclado «Por defecto»', () => { mando.mandar({ tipo: 'nota', tecla: 14, on: true, velocidad: 0.9, sonido: 'defecto', t: reloj += 900, retraso: 30 }); setTimeout(() => mando.mandar({ tipo: 'nota', tecla: 14, on: false, velocidad: 0 }), 500); });
    await prueba('el teclado sin sonido', () => { mando.mandar({ tipo: 'nota', tecla: 16, on: true, velocidad: 0.9 }); setTimeout(() => mando.mandar({ tipo: 'nota', tecla: 16, on: false, velocidad: 0 }), 500); });
    await prueba('la guitarra', () => { reloj += 900; for (let c = 0; c < 6; c += 1) mando.mandar({ tipo: 'guitarra', cuerda: c, gesto: reloj, velocidad: 0.9, nivel: 0.8, sonido: 'electrica', t: reloj, retraso: 30 }); });
    await prueba('el raspado', () => mando.mandar({ tipo: 'guitarra', raspado: 0.9, largo: true }));
    await prueba('el pandero', () => mando.mandar({ tipo: 'percusion', instrumento: 'pandero', golpe: 'centro', velocidad: 0.9, t: reloj += 900, retraso: 30 }));
    await prueba('el taller', () => mando.mandar({ tipo: 'percusion', instrumento: 'taller', golpe: 'yunque', velocidad: 0.9, t: reloj += 900, retraso: 30 }));
    await prueba('la txalaparta', () => mando.mandar({ tipo: 'golpe', tabla: 0, velocidad: 0.9, t: reloj += 900, retraso: 30 }));
    await prueba('el omnichord', () => mando.mandar({ tipo: 'cuerda', cuerda: 5, nivel: 0.8, velocidad: 0.8, sonido: 'omnichord' }));
    await prueba('el bajo', () => { mando.mandar({ tipo: 'bajo', cual: 0, on: true, nivel: 0.9, velocidad: 0.9, sonido: 'bajo', t: reloj += 900, retraso: 30 }); setTimeout(() => mando.mandar({ tipo: 'bajo', cual: 0, on: false }), 500); });
    await prueba('el theremín', () => { mando.mandar({ tipo: 'continuo', instrumento: 'teremin', on: true, nota: 69, nivel: 0.8 }); setTimeout(() => mando.mandar({ tipo: 'continuo', on: false }), 600); });
    await prueba('la alboka', () => { mando.mandar({ tipo: 'alboka', on: true, nota: 69, nivel: 0.8 }); setTimeout(() => mando.mandar({ tipo: 'alboka', on: false }), 600); });
    await prueba('el txistu', () => { mando.mandar({ tipo: 'txistu', on: true, nota: 72, nivel: 0.8 }); setTimeout(() => mando.mandar({ tipo: 'txistu', on: false }), 600); });
    await prueba('la trikitixa', () => { mando.mandar({ tipo: 'trikitixa', notas: [60, 64, 67], fuelle: 0.8 }); setTimeout(() => mando.mandar({ tipo: 'trikitixa', notas: [], fuelle: 0 }), 600); });
    await prueba('el violín', async () => { mando.mandar({ tipo: 'violin', grado: 5, sonido: 'violin', nivel: 0.8 }); for (let vez = 0; vez < 8; vez += 1) setTimeout(() => mando.mandar({ tipo: 'violin', arco: 0.8 }), vez * 150); setTimeout(() => mando.mandar({ tipo: 'violin', arco: 0 }), 1300); }, 1400);
    await esperar(2000);
    const acusesDespues = mando.recibidos.filter((m) => m.tipo === 'acuse' && m.motivo === 'sin-audio').length;
    comprobar(acusesDespues === acusesAntes, 'tocar en la radio no devuelve un «sin audio» falso');
    // EL VOLUMEN DEL MANDO, CON LA RADIO (12-07): la radio suena por su reproductor, con su volumen; los botones del mando
    // movían el máster del directo, que aquí no se oye. Tres pulsaciones abajo tienen que bajar la ganancia de la radio.
    const volumenDeLaRadio = () => pagina.evaluate(() => ({
      ganancia: Number(window.RadioEstado.masterGain.gain.value),
      deslizador: Number((document.getElementById('radioVolumenDeslizador') || {}).value),
      directo: Number(document.getElementById('headerMasterVol').value),
    }));
    const antesDeBajar = await volumenDeLaRadio();
    for (let pulsacion = 0; pulsacion < 3; pulsacion += 1) { mando.mandar({ tipo: 'volumen', paso: -1 }); await esperar(250); }
    await esperar(600);
    const trasBajar = await volumenDeLaRadio();
    comprobar(trasBajar.ganancia < antesDeBajar.ganancia * 0.85 && trasBajar.deslizador < antesDeBajar.deslizador,
      'el volumen del mando baja la radio (ganancia ' + antesDeBajar.ganancia.toFixed(2) + ' → ' + trasBajar.ganancia.toFixed(2) + ', deslizador ' + antesDeBajar.deslizador + ' → ' + trasBajar.deslizador + ')');
    comprobar(trasBajar.directo === antesDeBajar.directo, 'y no toca el volumen del directo (' + trasBajar.directo + ')');
    const estadoConVolumen = mando.recibidos.filter((mensaje) => mensaje.tipo === 'estado' && typeof mensaje.volumen === 'number').pop();
    comprobar(Boolean(estadoConVolumen) && estadoConVolumen.volumen < 90, 'el móvil ve el volumen nuevo (' + (estadoConVolumen ? estadoConVolumen.volumen : '—') + ' %)');
    for (let pulsacion = 0; pulsacion < 3; pulsacion += 1) { mando.mandar({ tipo: 'volumen', paso: 1 }); await esperar(250); }
    await esperar(600);
    const trasSubir = await volumenDeLaRadio();
    comprobar(Math.abs(trasSubir.ganancia - antesDeBajar.ganancia) < 0.03, 'y al subir vuelve a donde estaba (' + trasSubir.ganancia.toFixed(2) + ')');
    // EL BOMBEO, CON LA RADIO (12-24): el dial y el de la caja de ritmos no hacían nada aquí.
    const fondoDelBombeo = (clave, ms) => pagina.evaluate((cual, cuanto) => new Promise((listo) => {
      let minimo = Infinity;
      const vigia = setInterval(() => { minimo = Math.min(minimo, Number(window.MandoMovil.efectosEnLaRadio.estado()[cual])); }, 4);
      setTimeout(() => { clearInterval(vigia); listo(minimo); }, cuanto);
    }), clave, ms);
    mando.mandar({ tipo: 'desvio', destino: 'bombeo', valor: 1 });
    await esperar(400);
    const fondoDelDial = await fondoDelBombeo('bombeoDb', 2000);
    comprobar(fondoDelDial < -9 && fondoDelDial > -13, 'el dial de Bombeo hunde la radio en cada pulso (' + fondoDelDial.toFixed(1) + ' dB)');
    mando.mandar({ tipo: 'desvio', destino: 'bombeo', valor: 0 });
    await esperar(800);
    comprobar((await fondoDelBombeo('bombeoDb', 1000)) > -0.1, 'y al soltarlo vuelve a su sitio');
    // EL TONO, EL PICADO Y EL COLOR, CON LA RADIO (12-24): los diales que ahí no hacían nada.
    mando.mandar({ tipo: 'desvio', destino: 'picado', valor: 1 });
    mando.mandar({ tipo: 'desvio', destino: 'graves', valor: -1 });
    mando.mandar({ tipo: 'desvio', destino: 'lofi', valor: 1 });
    await esperar(800);
    const fondoDelPicado = await fondoDelBombeo('picado', 1000);
    const conDiales = await pagina.evaluate(() => window.MandoMovil.efectosEnLaRadio.estado());
    comprobar(fondoDelPicado < -0.95, 'el picado calla la radio en la rejilla (' + fondoDelPicado.toFixed(2) + ')');
    comprobar(conDiales.graves < -38, 'graves abajo del todo: la banda, fuera (' + conDiales.graves.toFixed(1) + ' dB)');
    comprobar(Boolean(conDiales.color && conDiales.color.tomado && conDiales.color.triturador && conDiales.color.seco > 0.95), 'el lo-fi se queda solo, sin el seco debajo (' + JSON.stringify(conDiales.color) + ')');
    for (const destino of ['picado', 'graves', 'lofi']) mando.mandar({ tipo: 'desvio', destino, valor: 0 });
    await esperar(800);
    const sueltos = await pagina.evaluate(() => window.MandoMovil.efectosEnLaRadio.estado());
    comprobar(Math.abs(sueltos.picado) < 0.01 && Math.abs(sueltos.graves) < 0.1 && sueltos.color.seco < 0.01, 'y al soltarlos la radio vuelve entera');
    mando.mandar({ tipo: 'caja-de-ritmos', maquina: '707', compases: [{ kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] }], nivel: 0.8, bombeo: 1 });
    await esperar(1000);
    const fondoDeLaCaja = await fondoDelBombeo('golpeDeLaCaja', 2000);
    comprobar(fondoDeLaCaja < 0.6 && fondoDeLaCaja > 0.3, 'el bombo de la caja de ritmos hunde la radio (' + fondoDeLaCaja.toFixed(2) + ')');
    await sinFallos('sin excepciones tocando en la radio');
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
  if (fallos) { console.error('EL MANDO EN LA RADIO CONTRA RAVERO REAL: ' + fallos + ' fallo(s).'); process.exit(1); }
  console.log('EL MANDO EN LA RADIO CONTRA RAVERO REAL: el móvil sigue lo que suena y todos sus instrumentos se oyen por la radio.');
  process.exit(0);
})();
