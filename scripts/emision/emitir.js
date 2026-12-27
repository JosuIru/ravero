#!/usr/bin/env node
/**
 * EMISIÓN 24/7 — Ravero en directo a YouTube, con `!genero` en el chat (2026-11-04).
 * ================================================================================================
 * Por qué en directo y no renderizando por adelantado: medido el 11-04, el render de Node va MÁS
 * LENTO que el tiempo real (60 s de house tardaron 276 s, el de Chrome 361 s, con la máquina cargada),
 * mientras que la app en directo suena a tiempo real por construcción. Así que la emisión es la app
 * sonando en un Chrome sin pantalla, con una toma del máster (toma-de-la-pagina.js) que manda el
 * PCM a ffmpeg, y ffmpeg pinta la onda y los rótulos y lo empuja por RTMP.
 *
 *   La parrilla: la lista de estilos del AutoDJ (GenrePlaylist), barajada y en bucle, que cambia de
 *   estilo en la frontera de canción con su precarga y su empalme, como si la tocara el usuario.
 *   El voto: `!genero <estilo>` en el chat (votos.js). El más votado se cuela como la canción
 *   SIGUIENTE (GenrePlaylist.ponerSiguiente) y cada canción nueva abre una ronda.
 *   El vigía: sin audio de la página durante 30 s se reinicia Chrome; si ffmpeg cae, se relanza.
 *
 * Uso:
 *   # prueba local, a un archivo y con el chat de mentira
 *   node scripts/emision/emitir.js --salida=/tmp/prueba.flv --minutos=10 --assets=../mesa-mezclas/assets
 *   curl -d '!genero celta' 'http://127.0.0.1:8130/__emision/chat?autor=yo'   # votar
 *   curl -X POST http://127.0.0.1:8130/__emision/saltar                       # ⏭ (probar el voto sin esperar)
 *   curl http://127.0.0.1:8130/__emision/estado                               # qué suena, votos, salud
 *
 *   # a YouTube: clave de emisión del estudio y, para el chat, una clave de API y el id del directo
 *   YT_STREAM_KEY=xxxx YT_API_KEY=yyyy node scripts/emision/emitir.js --video=<id del directo>
 *
 * Opciones: --generos=house,celtic,… (parrilla; por defecto todos los del catálogo) · --raiz=<carpeta
 * servida, p. ej. web-deploy> · --assets=<carpeta de bancos si la raíz no los tiene> · --puerto=8130 ·
 * --chat-cada=45 (segundos mínimos entre lecturas del chat: cuota) · --carpeta=<rótulos> ·
 * --titulo="…" · --minutos=N (para pruebas) · --calidad=720|1080 · --registro=noche.jsonl (una línea por
 * minuto: ritmo de ese minuto, heap, carga de la máquina, reinicios)
 * Necesita: Chrome (CHROME_PATH), ffmpeg y el `node_modules` del repo (puppeteer-core, ws).
 */
'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');
const ws = require('ws');
const { leerOrden, crearReconocedor, crearRonda } = require('./votos');
const { leerChatDeYoutube } = require('./chat-youtube');
const pagina$ = require('./toma-de-la-pagina');

const RAIZ_DEL_PROYECTO = path.resolve(__dirname, '..', '..');
const RUTA_DE_CHROME = process.env.CHROME_PATH || process.env.CHROME_BIN || '/usr/bin/google-chrome';
const SEGUNDOS_SIN_AUDIO_PARA_REINICIAR = 30;

function argumento(nombre, porDefecto) {
  const encontrado = process.argv.find((texto) => texto.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}
const raizServida = path.resolve(argumento('raiz', RAIZ_DEL_PROYECTO));
const carpetaDeBancos = argumento('assets', '') ? path.resolve(argumento('assets', '')) : null;
const puertoDeControl = Number(argumento('puerto', '8130')) || 8130;
const generosPedidos = argumento('generos', '').split(',').map((texto) => texto.trim()).filter(Boolean);
const salidaDePrueba = argumento('salida', '');
const claveDeEmision = process.env.YT_STREAM_KEY || '';
const destino = salidaDePrueba || (claveDeEmision ? `rtmp://a.rtmp.youtube.com/live2/${claveDeEmision}` : '');
const minutosDePrueba = Number(argumento('minutos', '0')) || 0;
const rutaDelRegistro = argumento('registro', '') ? path.resolve(argumento('registro', '')) : null;
const carpetaDeRotulos = path.resolve(argumento('carpeta', path.join(os.tmpdir(), 'ravero-emision')));
const titulo = argumento('titulo', 'RAVERO · radio generativa 24/7');
const calidad = argumento('calidad', '720') === '1080' ? { ancho: 1920, alto: 1080, kbps: 4500, escala: 1.5 } : { ancho: 1280, alto: 720, kbps: 2500, escala: 1 };

function anotar(texto) { console.log(`${new Date().toISOString().slice(11, 19)} ${texto}`); }
function esperar(milisegundos) { return new Promise((resolver) => setTimeout(resolver, milisegundos)); }

if (!destino) {
  console.error('✗ Falta el destino: --salida=archivo.flv para probar, o YT_STREAM_KEY=… para emitir a YouTube.');
  process.exit(2);
}

// ── Rótulos: ffmpeg los relee en cada fotograma (drawtext reload=1). Se escriben con rename, que es
//    atómico: sin él, ffmpeg puede leer el archivo a medio escribir y pintar media línea.
fs.mkdirSync(carpetaDeRotulos, { recursive: true });
const rutaDe = { titulo: path.join(carpetaDeRotulos, 'titulo.txt'), ahora: path.join(carpetaDeRotulos, 'ahora.txt'), detalle: path.join(carpetaDeRotulos, 'detalle.txt'), votos: path.join(carpetaDeRotulos, 'votos.txt') };
function escribirRotulo(ruta, texto) {
  const temporal = `${ruta}.tmp`;
  fs.writeFileSync(temporal, texto);
  fs.renameSync(temporal, ruta);
}
escribirRotulo(rutaDe.titulo, titulo);
escribirRotulo(rutaDe.ahora, 'Arrancando…');
escribirRotulo(rutaDe.votos, '');
escribirRotulo(rutaDe.detalle, '');

// ── Estado de la emisión
const emision = {
  catalogo: [], parrilla: [], nombreDe: new Map(), reconocer: () => null,
  ronda: crearRonda(), liderColado: null, suena: null, entradaAnterior: null,
  bytesDeAudio: 0, ultimoAudio: Date.now(), frecuencia: null, arranque: Date.now(),
  reiniciosDeChrome: 0, reiniciosDeFfmpeg: 0, pagina: null, navegador: null, ffmpeg: null, cerrando: false,
};

// ── Servidor: la app (sin caché) + el control + el WebSocket de la toma, todo en 127.0.0.1
const TIPOS_MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };

function rutaDelArchivo(rutaRelativa) {
  const enLaRaiz = path.join(raizServida, rutaRelativa);
  if (enLaRaiz.startsWith(raizServida) && fs.existsSync(enLaRaiz) && fs.statSync(enLaRaiz).isFile()) return enLaRaiz;
  // Un worktree no trae los bancos (no se versionan): se buscan en la carpeta de bancos del árbol principal.
  if (carpetaDeBancos && rutaRelativa.startsWith('assets/')) {
    const enLosBancos = path.join(carpetaDeBancos, rutaRelativa.slice('assets/'.length));
    if (enLosBancos.startsWith(carpetaDeBancos) && fs.existsSync(enLosBancos) && fs.statSync(enLosBancos).isFile()) return enLosBancos;
  }
  return null;
}

function leerCuerpo(peticion) {
  return new Promise((resolver) => {
    let cuerpo = '';
    peticion.on('data', (trozo) => { cuerpo += trozo; if (cuerpo.length > 4096) peticion.destroy(); });
    peticion.on('end', () => resolver(cuerpo));
  });
}

const servidor = http.createServer(async (peticion, respuesta) => {
  const url = new URL(peticion.url, 'http://127.0.0.1');
  if (url.pathname === '/__emision/estado') {
    respuesta.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    respuesta.end(JSON.stringify(estadoParaFuera(), null, 1));
    return;
  }
  if (url.pathname === '/__emision/chat' && peticion.method === 'POST') {
    const texto = await leerCuerpo(peticion);
    const resultado = recibirMensaje({ autor: url.searchParams.get('autor') || 'local', texto });
    respuesta.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    respuesta.end(`${resultado}\n`);
    return;
  }
  if (url.pathname === '/__emision/saltar' && peticion.method === 'POST') {
    const hecho = emision.pagina ? await emision.pagina.evaluate(pagina$.saltarCancion).catch(() => false) : false;
    respuesta.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    respuesta.end(hecho ? '⏭ canción siguiente\n' : 'no se pudo saltar\n');
    return;
  }
  const rutaRelativa = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
  const archivo = rutaDelArchivo(rutaRelativa);
  if (!archivo) { respuesta.writeHead(404); respuesta.end(); return; }
  respuesta.writeHead(200, { 'Content-Type': TIPOS_MIME[path.extname(archivo).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(archivo).pipe(respuesta);
});

const ServidorDeSockets = ws.WebSocketServer || ws.Server;
const sockets = new ServidorDeSockets({ server: servidor, path: '/__emision/pcm' });
// VIGÍA DE SILENCIOS (2026-11-05). En la prueba de noche salió un hueco de 8 s justo en un cambio de canción
// (gabber → metal pedida, con el reloj de audio a 0,91) que de día no se reproduce ni con Chrome en un núcleo.
// Sin el vídeo no hay forma de saber qué pasó, así que cada silencio de más de 1,5 s queda apuntado al acabar,
// con lo que sonaba al empezar y al terminar. Un silencio así puede ser musical (dub, flamenco): el contexto
// dice cuál es cuál.
const UMBRAL_DE_SILENCIO = 10 ** (-55 / 20);   // −55 dBFS de pico en el bloque
const SILENCIO_QUE_SE_APUNTA_S = 1.5;
const silencio = { muestras: 0, suenaAlEmpezar: null };
function vigilarSilencio(bloque) {
  // readFloatLE y no un Float32Array encima: el Buffer de ws puede no empezar en múltiplo de 4.
  const cuantas = Math.floor(bloque.length / 4);
  let pico = 0;
  for (let indice = 0; indice < cuantas; indice += 1) { const valor = Math.abs(bloque.readFloatLE(indice * 4)); if (valor > pico) pico = valor; }
  const fotogramas = cuantas / 2;
  if (pico < UMBRAL_DE_SILENCIO) {
    if (silencio.muestras === 0) silencio.suenaAlEmpezar = emision.suena;
    silencio.muestras += fotogramas;
    return;
  }
  const segundos = silencio.muestras / (emision.frecuencia || 48000);
  silencio.muestras = 0;
  if (segundos < SILENCIO_QUE_SE_APUNTA_S) return;
  const antes = silencio.suenaAlEmpezar || {};
  const despues = emision.suena || {};
  const cambio = antes.entrada !== despues.entrada ? ` → ${despues.genero} (${despues.entrada})` : '';
  const donde = silencio.suenaAlEmpezar ? `en ${antes.genero} (${antes.entrada})` : 'al arrancar';
  anotar(`🔇 silencio de ${segundos.toFixed(1)} s ${donde}${cambio}`);
  if (rutaDelRegistro) fs.appendFileSync(rutaDelRegistro, JSON.stringify({ hora: new Date().toISOString(), silencioS: Number(segundos.toFixed(2)), antes, despues }) + '\n');
}

sockets.on('connection', (socket) => {
  socket.on('message', (datos) => {
    const bloque = Buffer.isBuffer(datos) ? datos : Buffer.from(datos);
    vigilarSilencio(bloque);
    emision.bytesDeAudio += bloque.length;
    emision.ultimoAudio = Date.now();
    const entrada = emision.ffmpeg && emision.ffmpeg.stdin;
    // Si ffmpeg no da abasto (la red a YouTube se atasca) se descarta en vez de crecer sin fin en memoria.
    if (entrada && entrada.writable && entrada.writableLength < 16 * 1024 * 1024) entrada.write(bloque);
  });
});

// ── ffmpeg: PCM float32 estéreo por stdin → onda + rótulos → H.264/AAC → RTMP (o archivo de prueba)
function filtroDeVideo() {
  const { ancho, alto, escala } = calidad;
  const tamano = (pixeles) => Math.round(pixeles * escala);
  const texto = (ruta, opciones) => `drawtext=font='DejaVu Sans':textfile='${ruta}':reload=1:${opciones}`;
  return [
    '[0:a]asplit=2[audio][paraOnda]',
    // Onda en mono y draw=full: en estéreo con el trazo por defecto los dos canales se pintaban encima con
    // alfa parcial y salía morada en vez del color pedido (visto en el fotograma de la prueba del 11-04).
    `[paraOnda]aformat=channel_layouts=mono,showwaves=s=${ancho}x${tamano(260)}:mode=cline:rate=30:scale=sqrt:draw=full:colors=0xF2B56B[onda]`,
    `color=c=0x111318:s=${ancho}x${alto}:r=30[fondo]`,
    `[fondo][onda]overlay=0:${alto - tamano(320)}:shortest=1:format=rgb,`
      + `${texto(rutaDe.ahora, `fontcolor=0xF4EFE6:fontsize=${tamano(56)}:x=${tamano(64)}:y=${tamano(64)}`)},`
      + `${texto(rutaDe.detalle, `fontcolor=0xF2B56B:fontsize=${tamano(28)}:x=${tamano(64)}:y=${tamano(140)}`)},`
      + `${texto(rutaDe.votos, `fontcolor=0xC9C2B6:fontsize=${tamano(28)}:line_spacing=${tamano(12)}:x=${tamano(64)}:y=${tamano(210)}`)},`
      + `${texto(rutaDe.titulo, `fontcolor=0x8A8477:fontsize=${tamano(22)}:x=${tamano(64)}:y=h-${tamano(56)}`)},`
      + 'format=yuv420p[video]',
  ].join(';');
}

function lanzarFfmpeg() {
  const esRtmp = destino.startsWith('rtmp');
  const argumentos = [
    '-hide_banner', '-loglevel', 'warning',
    '-f', 'f32le', '-ar', String(emision.frecuencia), '-ac', '2', '-i', 'pipe:0',
    '-filter_complex', filtroDeVideo(), '-map', '[video]', '-map', '[audio]',
    '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', `${calidad.kbps}k`, '-maxrate', `${calidad.kbps}k`, '-bufsize', `${calidad.kbps * 2}k`,
    '-g', '60', '-keyint_min', '60', '-sc_threshold', '0',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    ...(esRtmp ? ['-f', 'flv'] : ['-y']), destino,
  ];
  const proceso = spawn('ffmpeg', argumentos, { stdio: ['pipe', 'ignore', 'pipe'] });
  proceso.stderr.on('data', (datos) => { for (const linea of String(datos).split('\n')) if (linea.trim()) anotar(`ffmpeg: ${linea.trim().replace(claveDeEmision || '\u0000', '***')}`); });
  proceso.stdin.on('error', () => {});
  proceso.on('exit', (codigo) => {
    if (emision.ffmpeg === proceso) emision.ffmpeg = null;
    if (emision.cerrando) return;
    emision.reiniciosDeFfmpeg += 1;
    anotar(`✗ ffmpeg salió (${codigo}); lo relanzo en 5 s`);
    setTimeout(() => { if (!emision.cerrando && !emision.ffmpeg) emision.ffmpeg = lanzarFfmpeg(); }, 5000);
  });
  anotar(`ffmpeg → ${esRtmp ? 'YouTube (RTMP)' : destino} · ${calidad.ancho}×${calidad.alto} · audio ${emision.frecuencia} Hz`);
  return proceso;
}

// ── Chrome con la app sonando
async function abrirLaApp() {
  const navegador = await puppeteer.launch({
    executablePath: RUTA_DE_CHROME, headless: 'new', protocolTimeout: 0,
    // --mute-audio: el reloj de audio sigue corriendo (lo usan las sondas de longevidad), pero no suena por
    // los altavoces de la máquina; la emisión sale por la toma.
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  });
  const pagina = await navegador.newPage();
  pagina.on('pageerror', (fallo) => anotar(`página: ${String(fallo && fallo.message || fallo).slice(0, 200)}`));
  await pagina.evaluateOnNewDocument(pagina$.interceptarElDestino);
  await pagina.goto(`http://127.0.0.1:${puertoDeControl}/index.html`, { waitUntil: 'networkidle2', timeout: 120000 });
  await esperar(3500); // la app carga ~120 scripts antes de responder a nada

  emision.catalogo = await pagina.evaluate(pagina$.leerCatalogo);
  const parrilla = generosPedidos.length ? emision.catalogo.filter((estilo) => generosPedidos.includes(estilo.id)) : emision.catalogo;
  if (!parrilla.length) throw new Error(`la parrilla está vacía (¿--generos con ids que no existen? hay: ${emision.catalogo.map((e) => e.id).join(', ')})`);
  emision.parrilla = parrilla.map((estilo) => estilo.id);
  emision.nombreDe = new Map(emision.catalogo.map((estilo) => [estilo.id, estilo.nombre]));
  // Solo se pueden votar los estilos de la parrilla: si alguien la acota, el chat no la rompe.
  emision.reconocer = crearReconocedor(parrilla);

  const primero = await pagina.evaluate(pagina$.arrancarLaParrilla, parrilla.map((estilo) => estilo.id));
  for (let intento = 0; intento < 40 && !(await pagina.evaluate(() => Boolean(window.audioCtx))); intento += 1) await esperar(250);
  const toma = await pagina.evaluate(pagina$.montarLaToma, `ws://127.0.0.1:${puertoDeControl}/__emision/pcm`);
  emision.frecuencia = emision.frecuencia || toma.frecuencia;
  if (toma.frecuencia !== emision.frecuencia) anotar(`aviso: el AudioContext nuevo va a ${toma.frecuencia} Hz y ffmpeg a ${emision.frecuencia}`);
  anotar(`app sonando · parrilla de ${parrilla.length} estilos · empieza ${primero} · toma con ${toma.conectados} nodo(s) al destino`);
  emision.navegador = navegador;
  emision.pagina = pagina;
  emision.ultimoAudio = Date.now();
}

async function reiniciarChrome(motivo) {
  emision.reiniciosDeChrome += 1;
  anotar(`↻ reinicio Chrome: ${motivo}`);
  const navegadorViejo = emision.navegador;
  emision.pagina = null;
  emision.navegador = null;
  try { if (navegadorViejo) await navegadorViejo.close(); } catch (_e) { /* ya estaba muerto */ }
  try { await abrirLaApp(); } catch (fallo) { anotar(`✗ no arranca la app: ${fallo.message}`); }
}

// ── Votos
function recibirMensaje({ autor, texto }) {
  const pedido = leerOrden(texto);
  if (!pedido) return 'no es un voto (usa !genero <estilo>)';
  const genero = emision.reconocer(pedido);
  if (!genero) return `no conozco «${pedido}» en la parrilla`;
  emision.ronda.votar(autor, genero);
  anotar(`voto: ${autor} → ${genero}`);
  colarAlLider();
  pintarVotos();
  return `voto para ${emision.nombreDe.get(genero) || genero}`;
}

function colarAlLider() {
  const lider = emision.ronda.lider();
  if (!lider || lider === emision.liderColado || !emision.pagina) return;
  emision.liderColado = lider;
  emision.pagina.evaluate(pagina$.ponerSiguiente, lider)
    .then((hecho) => anotar(hecho ? `siguiente: ${lider} (lo pide el chat)` : `✗ la lista no aceptó ${lider}`))
    .catch((fallo) => anotar(`✗ ponerSiguiente: ${fallo.message}`));
}

function sinEmojis(texto) { return String(texto || '').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, '').replace(/\u{FE0F}/gu, '').trim(); }

function pintarVotos() {
  const recuento = Object.entries(emision.ronda.recuento()).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const lineas = ['Elige la siguiente: escribe  !genero <estilo>  en el chat'];
  if (recuento.length) lineas.push(recuento.map(([genero, votos]) => `${sinEmojis(emision.nombreDe.get(genero) || genero)} ${votos}`).join('   ·   '));
  escribirRotulo(rutaDe.votos, lineas.join('\n'));
}

function pintarLoQueSuena(suena) {
  const nombre = emision.nombreDe.get(suena.genero) || suena.genero || '—';
  // Sin emojis: DejaVu no los trae y salen como cajas (el catálogo de la app los lleva: «Atlántica 🍀»).
  escribirRotulo(rutaDe.ahora, sinEmojis(nombre));
  const detalle = [suena.cara, suena.bpm ? `${suena.bpm} BPM` : null, suena.pedida ? 'la pidió el chat' : null].filter(Boolean);
  escribirRotulo(rutaDe.detalle, detalle.join('  ·  '));
}

// ── Vigía: qué suena, canción nueva = ronda nueva, y que la página siga mandando audio
async function vigilar() {
  if (!emision.pagina) return;
  const suena = await emision.pagina.evaluate(pagina$.queSuena).catch(() => null);
  if (suena) {
    if (suena.entrada !== emision.entradaAnterior) {
      if (emision.entradaAnterior !== null) anotar(`♪ canción nueva: ${suena.generoDeLaEntrada || suena.genero}${suena.pedida ? ' (la pidió el chat)' : ''} · ronda de votos nueva`);
      emision.entradaAnterior = suena.entrada;
      emision.ronda = crearRonda();
      emision.liderColado = null;
      pintarVotos();
    }
    emision.suena = suena;
    pintarLoQueSuena(suena);
  }
  const segundosSinAudio = (Date.now() - emision.ultimoAudio) / 1000;
  if (segundosSinAudio > SEGUNDOS_SIN_AUDIO_PARA_REINICIAR) await reiniciarChrome(`${Math.round(segundosSinAudio)} s sin audio de la página`);
}

function estadoParaFuera() {
  const segundos = (Date.now() - emision.arranque) / 1000;
  const segundosDeAudio = emision.frecuencia ? emision.bytesDeAudio / (emision.frecuencia * 2 * 4) : 0;
  return {
    suena: emision.suena, votos: emision.ronda.recuento(), siguientePedida: emision.liderColado,
    // 1,00 = la página entrega audio a tiempo real; por debajo, la emisión se va quedando atrás.
    ritmo: segundos > 0 ? Number((segundosDeAudio / segundos).toFixed(3)) : null,
    minutosEmitidos: Number((segundosDeAudio / 60).toFixed(1)), reiniciosDeChrome: emision.reiniciosDeChrome, reiniciosDeFfmpeg: emision.reiniciosDeFfmpeg,
    parrilla: emision.parrilla,
  };
}

async function cerrar(codigo = 0) {
  if (emision.cerrando) return;
  emision.cerrando = true;
  anotar('cerrando…');
  try { if (emision.navegador) await emision.navegador.close(); } catch (_e) { /* nada */ }
  if (emision.ffmpeg) {
    const proceso = emision.ffmpeg;
    proceso.stdin.end(); // ffmpeg cierra el archivo bien al acabarse la entrada
    await new Promise((resolver) => { proceso.on('exit', resolver); setTimeout(resolver, 10000); });
  }
  servidor.close();
  sockets.close();
  process.exit(codigo);
}
process.on('SIGINT', () => cerrar(0));
process.on('SIGTERM', () => cerrar(0));

(async () => {
  await new Promise((resolver, rechazar) => { servidor.once('error', rechazar); servidor.listen(puertoDeControl, '127.0.0.1', resolver); });
  anotar(`control en http://127.0.0.1:${puertoDeControl}/__emision/estado · sirviendo ${raizServida}${carpetaDeBancos ? ` (+ bancos de ${carpetaDeBancos})` : ''}`);
  await abrirLaApp();
  emision.arranque = Date.now();
  emision.bytesDeAudio = 0;
  emision.ffmpeg = lanzarFfmpeg();

  const video = argumento('video', '');
  if (video && (process.env.YT_API_KEY || process.env.YT_ACCESS_TOKEN)) {
    leerChatDeYoutube({ video, claveApi: process.env.YT_API_KEY, tokenOauth: process.env.YT_ACCESS_TOKEN, intervaloMinimoS: Number(argumento('chat-cada', '45')), alMensaje: recibirMensaje, avisar: anotar });
  } else if (video) {
    anotar('aviso: --video sin YT_API_KEY ni YT_ACCESS_TOKEN: el chat de YouTube no se lee');
  }

  setInterval(() => { vigilar().catch((fallo) => anotar(`vigía: ${fallo.message}`)); }, 5000);
  // Una línea por minuto en el registro y en la consola. El ritmo del MINUTO, no el acumulado: en una
  // noche entera el acumulado se queda en 0,99 aunque a las 4:00 haya habido cinco minutos a 0,7.
  let bytesDelMinutoAnterior = emision.bytesDeAudio;
  let instanteDelMinutoAnterior = Date.now();
  setInterval(() => {
    const estado = estadoParaFuera();
    const ahora = Date.now();
    const segundosDeAudioDelMinuto = (emision.bytesDeAudio - bytesDelMinutoAnterior) / ((emision.frecuencia || 48000) * 2 * 4);
    const ritmoDelMinuto = Number((segundosDeAudioDelMinuto / ((ahora - instanteDelMinutoAnterior) / 1000)).toFixed(3));
    bytesDelMinutoAnterior = emision.bytesDeAudio;
    instanteDelMinutoAnterior = ahora;
    const cargaDeLaMaquina = Number(os.loadavg()[0].toFixed(1));
    anotar(`· ${estado.suena ? estado.suena.genero : '—'} · ritmo ${ritmoDelMinuto} (total ${estado.ritmo}) · ${estado.minutosEmitidos} min · heap ${estado.suena ? estado.suena.heapMB : '?'} MB · carga ${cargaDeLaMaquina}`);
    if (rutaDelRegistro) {
      const linea = { hora: new Date(ahora).toISOString(), ritmoDelMinuto, cargaDeLaMaquina, ...estado, parrilla: undefined };
      fs.appendFileSync(rutaDelRegistro, JSON.stringify(linea) + '\n');
    }
  }, 60000);
  if (minutosDePrueba) setTimeout(() => cerrar(0), minutosDePrueba * 60000);
})().catch((fallo) => { anotar(`✗ ${fallo.stack || fallo.message}`); cerrar(1); });
