#!/usr/bin/env node
/**
 * DETERMINISMO DEL ENLACE — ¿el mismo enlace ?g=&n=&s= compone las mismas notas en dos páginas frescas? (2026-10-19)
 * ================================================================================================
 * PLAN-DIEZ F5.2 («determinismo ?n=»). El arnés siembra a su manera (Motor.sembrar) y no pasa por
 * SemillaDeSesion, así que no ve lo que oye quien abre un enlace: esta vara abre el enlace DE VERDAD dos
 * veces, cada una en una página recién cargada, lo deja sonar y compara compás a compás la celda de cada
 * pista (paso:altura de sus notas, la misma huella que el arnés). CONTROL NEGATIVO en la misma tanda: una
 * tercera página con OTRA semilla de sesión; si sale igual que las dos primeras, la vara no distingue nada.
 *
 * En directo, el reloj es el de verdad: dos páginas pueden llegar a compases distintos o componer un clip
 * con un compás de desfase. Por eso se compara solo lo que las dos tienen (mismas pista y compás) y se da
 * el porcentaje, no un sí/no.
 *
 * Uso:
 *   node scripts/eval/determinismo-del-enlace.js                       # funk,trance,jazz,celtic · 60 s
 *   node scripts/eval/determinismo-del-enlace.js --genres=house --segundos=90 --n=3 --s=7
 *   node scripts/eval/determinismo-del-enlace.js --knob=AZAR_SEMBRADO=false   # sin los dados por compás
 * LA BATERÍA TAMBIÉN (2026-10-29): las celdas de clip excluyen la percusión, que no va en clips sino en la rejilla
 * viva (state.patterns) y cambia cada compás. Un vigilante en la página anota cada 100 ms la rejilla del compás que
 * suena (vale la última vista: la que sonó hasta el final del compás) y entra en la comparación como `bateria:pista`.
 * Síntomas: «el enlace no suena igual», «la misma semilla suena distinto», «la batería no se repite», determinismo de la sesión.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const puppeteer = require(path.join(RAIZ, 'node_modules', 'puppeteer-core'));
const argumento = (nombre, porDefecto) => {
  const encontrado = process.argv.find((arg) => arg.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const generos = String(argumento('genres', 'funk,trance,jazz,celtic')).split(',').filter(Boolean);
const segundos = Number(argumento('segundos', 60));
const numeroDeCancion = Number(argumento('n', 3));
const semillaDeSesion = String(argumento('s', '7'));
const knobs = process.argv.filter((arg) => arg.startsWith('--knob=')).map((arg) => arg.slice(7));
const PERCUSION = /^(kick|snare|hihat|clap|perc|tom|crash|ride|shaker|cowbell|conga|bongo|drum)/;

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
function arrancarServidor() {
  return new Promise((resolve) => {
    const servidor = http.createServer((peticion, respuesta) => {
      let relativa = decodeURIComponent(peticion.url.split('?')[0]);
      if (relativa === '/') relativa = '/index.html';
      const archivo = path.join(RAIZ, relativa);
      if (!archivo.startsWith(RAIZ) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) { respuesta.writeHead(404); respuesta.end(); return; }
      respuesta.writeHead(200, { 'Content-Type': MIME[path.extname(archivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(archivo).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolve(servidor));
  });
}

// En la página: la celda de cada (pista, compás de la canción) de los clips que están en el arreglo.
function leerCeldas(percusionFuente) {
  const percusion = new RegExp(percusionFuente);
  const PASOS = 16;
  const arreglo = ((window._arrangementState && window._arrangementState.arrangementState) || window.arrangementState || {}).clips || [];
  const enElArreglo = new Set(arreglo.map((clip) => clip && clip.midiClipId).filter(Boolean));
  const celdas = {};
  for (const clip of Object.values(window.midiClips || {})) {
    if (enElArreglo.size && !enElArreglo.has(clip.id)) continue;
    const traza = clip.__compositionTrace || {};
    const inicio = Number(traza.startBar);
    const pista = String(traza.trackId || clip.trackId || '');
    if (!Number.isFinite(inicio) || !pista || percusion.test(pista)) continue;
    const porCompas = {};
    for (const nota of clip.notes || []) {
      const compas = inicio + Math.floor(Number(nota.startStep) / PASOS);
      (porCompas[compas] = porCompas[compas] || []).push(`${Number(nota.startStep) % PASOS}:${Number(nota.midi ?? nota.pitch ?? nota.note)}`);
    }
    for (const [compas, notas] of Object.entries(porCompas)) celdas[`${pista}@${compas}`] = notas.sort().join(',');
  }
  return celdas;
}

async function oirElEnlace(navegador, puerto, genero, semilla) {
  const pagina = await navegador.newPage();
  const errores = [];
  pagina.on('pageerror', (error) => errores.push(error.message.slice(0, 120)));
  const consultaDeKnobs = knobs.map((knob) => `&knob=${encodeURIComponent(knob)}`).join('');
  await pagina.goto(`http://127.0.0.1:${puerto}/index.html?g=${genero}&n=${numeroDeCancion}&s=${semilla}${consultaDeKnobs}`, { waitUntil: 'networkidle2', timeout: 90000 });
  await pagina.waitForFunction(() => window.state && typeof window.setAutoComposerEnabled === 'function' && document.readyState === 'complete', { timeout: 90000 });
  await new Promise((resolve) => setTimeout(resolve, 4000));   // el enlace aplica género y nº al acabar de cargar
  await pagina.evaluate(() => window.setAutoComposerEnabled(true));
  await pagina.evaluate(() => {
    window.__bateriaPorCompas = {};
    setInterval(() => {
      const compas = Number(window.state && window.state.autoComposerBarEnCancion);
      if (!Number.isFinite(compas)) return;
      for (const pista of ['kick', 'snare', 'hihat', 'clap']) {
        const rejilla = window.state.patterns && window.state.patterns[pista];
        if (Array.isArray(rejilla)) window.__bateriaPorCompas[`bateria:${pista}@${compas}`] = rejilla.slice(0, 16).map((golpe) => (Number(golpe) > 0 || golpe === true ? 'X' : '.')).join('');
      }
    }, 100);
  });
  const acumuladas = {};
  for (let segundo = 0; segundo < segundos; segundo += 5) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    // Un clip ya compuesto puede rehacerse (refresh): vale la PRIMERA versión que se oyó de cada celda.
    const celdas = await pagina.evaluate(leerCeldas, PERCUSION.source);
    for (const [clave, celda] of Object.entries(celdas)) if (!(clave in acumuladas)) acumuladas[clave] = celda;
  }
  // La batería: solo los compases ya cerrados (el que suena aún puede cambiar).
  const { bateria, compasActual } = await pagina.evaluate(() => ({ bateria: window.__bateriaPorCompas || {}, compasActual: Number(window.state.autoComposerBarEnCancion) }));
  for (const [clave, rejilla] of Object.entries(bateria)) if (Number(clave.split('@')[1]) < compasActual) acumuladas[clave] = rejilla;
  const estado = await pagina.evaluate(() => ({ genero: window.state.autoComposerGenre, cancion: window.state.autoComposerSongCounter,
    semilla: window.SemillaDeSesion && window.SemillaDeSesion.semilla(), compas: window.state.autoComposerBarEnCancion }));
  await pagina.close();
  return { celdas: acumuladas, estado, errores };
}

function comparar(primera, segunda) {
  const comunes = Object.keys(primera).filter((clave) => clave in segunda);
  const iguales = comunes.filter((clave) => primera[clave] === segunda[clave]);
  const porPista = {};
  for (const clave of comunes) {
    const pista = clave.split('@')[0];
    // (la batería se agrupa en una sola fila por pista: bateria:kick, bateria:hihat…)
    porPista[pista] = porPista[pista] || { comunes: 0, iguales: 0 };
    porPista[pista].comunes += 1;
    if (primera[clave] === segunda[clave]) porPista[pista].iguales += 1;
  }
  return { comunes: comunes.length, iguales: iguales.length, porPista };
}
const porcentaje = (parte, todo) => (todo ? Math.round((100 * parte) / todo) : 0);

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  const navegador = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 0,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  console.log(`DETERMINISMO DEL ENLACE · n=${numeroDeCancion} s=${semillaDeSesion} · ${segundos} s por página${knobs.length ? ' · knobs ' + knobs.join(' ') : ''}`);
  try {
    for (const genero of generos) {
      const primera = await oirElEnlace(navegador, puerto, genero, semillaDeSesion);
      const segunda = await oirElEnlace(navegador, puerto, genero, semillaDeSesion);
      const control = await oirElEnlace(navegador, puerto, genero, `${semillaDeSesion}9`);
      const repetida = comparar(primera.celdas, segunda.celdas);
      const contraControl = comparar(primera.celdas, control.celdas);
      const peores = Object.entries(repetida.porPista).filter(([, cuenta]) => cuenta.iguales < cuenta.comunes)
        .map(([pista, cuenta]) => `${pista} ${cuenta.iguales}/${cuenta.comunes}`).join(' · ');
      console.log(`  ${genero.padEnd(10)} mismo enlace ${String(porcentaje(repetida.iguales, repetida.comunes)).padStart(3)} % de ${repetida.comunes} celdas`
        + ` · otra semilla (control) ${String(porcentaje(contraControl.iguales, contraControl.comunes)).padStart(3)} %`
        + `${peores ? ' · difieren: ' + peores : ''}`
        + `${primera.errores.length + segunda.errores.length ? ' · errores ' + (primera.errores.length + segunda.errores.length) : ''}`);
      if (primera.estado.genero !== genero) console.log(`    OJO: la página sonaba ${primera.estado.genero}, no ${genero}`);
    }
  } finally {
    await navegador.close();
    servidor.close();
  }
  console.log('  Lectura: el mismo enlace debe acercarse al 100 % y el control quedarse muy por debajo; si los dos');
  console.log('  salen altos, la vara no distingue (o la semilla de sesión no llega a las notas).');
})();
