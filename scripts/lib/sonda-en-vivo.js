/**
 * SONDA EN VIVO — el andamiaje compartido para mirar el motor MIENTRAS SUENA. (2026-09-21)
 * ================================================================================================
 * Hermano de `arnes-cancion.js`, que graba lo que el motor DECIDE. Este mira lo que el motor HACE
 * en directo: rendimiento, fuentes vivas, fases, rutas, lo que solo existe con el reloj corriendo.
 *
 * NACE DE UNA MEDICIÓN (2026-09-21): **110 sondas levantan su propio servidor HTTP y su propio
 * Chrome — 20.453 líneas**, y de esas líneas la inmensa mayoría son el MISMO arranque copiado.
 * El racimo que lo destapó: seis sondas con la cabecera "¿EL DIRECTO SE DEGRADA CON LOS MINUTOS?",
 * idéntica hasta el "Uso:" (que en las seis nombra a la primera, porque nadie lo actualizó al
 * copiar). No eran duplicadas: cada una espía algo distinto y difieren en 11-122 líneas. Lo
 * duplicado era el ANDAMIAJE. Por eso la respuesta no es podar sino extraer: una sonda pasa a ser
 * su espía y nada más, igual que un lector del censo es su pregunta y nada más.
 *
 * Dos puertas, a propósito:
 *  · `sondaEnVivo({...})` — DECLARATIVA, para sondas nuevas: impone la forma (espía, muestreo,
 *    informe) y evita que cada una invente la suya.
 *  · `abrirMotorEnVivo({...})` — IMPERATIVA, para PORTAR las que ya existen sin tocar su lógica.
 *
 * Escribir una sonda nueva con esto son 20-40 líneas:
 *
 *   const { sondaEnVivo } = require('../lib/sonda-en-vivo');
 *   sondaEnVivo({
 *     genero: 'dark', segundos: 900,
 *     trasArrancar: (pagina) => pagina.evaluate(() => { window.__miEspia = []; ... }),
 *     cada: { segundos: 10, medir: () => ({ heapMB: ..., fuentes: window.__fuentesVivas }) },
 *     alTerminar: (pagina, muestras) => { ... },
 *   });
 *
 * TRAMPAS que ya costaron sesiones enteras y que este andamiaje resuelve de una vez:
 *
 *  · **El género hay que FIJARLO**, no solo pedirlo: sin `autoComposerGenreManualLock` el AutoDJ
 *    cambia de género a mitad de medición y la sonda mide otra cosa sin avisar. Y el bloqueo debe
 *    guardar `state.autoComposerGenre` (lo que el setter resolvió), no lo que se pidió — los
 *    géneros VIRTUALES resuelven a otro nombre.
 *  · **No-cache obligatorio**: sirviendo con caché, `src/*.js` se queda rancio tras cada commit y
 *    la sonda mide el código de ayer. Esto lo sirvió `dev-server.py` y lo sufrió todo el mundo.
 *  · **`protocolTimeout: 0`**: una sonda de 15 minutos muere a los 3 con el timeout por defecto.
 *  · Tres segundos y medio de espera antes de arrancar: la app necesita cargar sus ~120 scripts.
 */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ_DEL_PROYECTO = path.resolve(__dirname, '..', '..');
const RUTA_DE_CHROME = process.env.CHROME_PATH || process.env.CHROME_BIN || '/usr/bin/google-chrome';

const TIPOS_MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.ogg': 'audio/ogg',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
};

/** Servidor local que sirve el repo SIN caché y en un puerto libre (varias sondas a la vez). `raizServida`
 *  permite servir otra carpeta: `web-deploy/` es lo que recibe el oyente (bancos comprimidos, otro peso). */
function levantarServidor(raizServida = RAIZ_DEL_PROYECTO) {
  return new Promise((resolve) => {
    const servidor = http.createServer((peticion, respuesta) => {
      const rutaRelativa = decodeURIComponent(peticion.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const rutaAbsoluta = path.join(raizServida, rutaRelativa);
      const esSegura = rutaAbsoluta.startsWith(raizServida);
      if (!esSegura || !fs.existsSync(rutaAbsoluta) || fs.statSync(rutaAbsoluta).isDirectory()) {
        respuesta.writeHead(404); respuesta.end(); return;
      }
      respuesta.writeHead(200, {
        'Content-Type': TIPOS_MIME[path.extname(rutaAbsoluta)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(rutaAbsoluta).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolve(servidor));
  });
}

/**
 * Arranca la reproducción con el género FIJADO. Se ejecuta dentro de la página.
 * Devuelve el género realmente resuelto, que en los virtuales no es el que se pidió.
 */
function arrancarConGeneroFijado(generoPedido) {
  document.getElementById('playBtn')?.click();
  window.setAutoComposerEnabled?.(true);
  if (typeof window.setAutoComposerGenre === 'function') {
    window.setAutoComposerGenre(generoPedido, { apply: true });
  }
  const estado = window.state;
  estado.autoComposerGenreManualLock = true;
  // El setter ya resolvió los géneros virtuales: se bloquea lo RESUELTO, no lo pedido.
  estado.autoComposerLockedGenre = estado.autoComposerGenre;
  return estado.autoComposerGenre;
}

/**
 * Espía de fuentes vivas y de activaciones de la protección de estrés. Opcional (`contarFuentes`),
 * porque parchea el AudioContext y no toda sonda quiere ese peso. Deja en la página
 * `window.__fuentesVivas` y `window.__estresActivaciones`.
 */
function instalarContadorDeFuentes() {
  const contexto = window.audioCtx;
  if (!contexto) return;
  window.__fuentesVivas = 0;
  for (const nombreDeFabrica of ['createOscillator', 'createBufferSource']) {
    const fabricaOriginal = contexto[nombreDeFabrica].bind(contexto);
    contexto[nombreDeFabrica] = function () {
      const nodo = fabricaOriginal();
      window.__fuentesVivas += 1;
      let yaDescontado = false;
      const descontar = () => { if (!yaDescontado) { yaDescontado = true; window.__fuentesVivas -= 1; } };
      nodo.addEventListener?.('ended', descontar);
      const pararOriginal = nodo.stop && nodo.stop.bind(nodo);
      if (pararOriginal) {
        nodo.stop = function (cuando) {
          try { return pararOriginal(cuando); }
          // Margen de 4 s tras el stop programado: 'ended' no siempre llega, y sin este colchón
          // el contador se queda alto y finge una fuga que no existe.
          finally { setTimeout(descontar, Math.max(0, ((cuando || 0) - contexto.currentTime) * 1000) + 4000); }
        };
      }
      return nodo;
    };
  }
  window.__estresActivaciones = 0;
  const proteccionOriginal = window.activateAudioStressProtection;
  if (typeof proteccionOriginal === 'function') {
    window.activateAudioStressProtection = function () {
      window.__estresActivaciones += 1;
      return proteccionOriginal.apply(this, arguments);
    };
  }
}

/**
 * PUERTA IMPERATIVA: abre el motor sonando y te devuelve la página. Para PORTAR una sonda que ya
 * existe sin tocar su lógica — sus bucles, sus evaluates y su informe se quedan como están, y las
 * ~60 líneas de andamiaje (servidor, MIME, Chrome, goto, arranque, cierre) se van.
 *
 *   const { pagina, cerrar } = await abrirMotorEnVivo({ genero: 'dark', contarFuentes: true });
 *   try { …lo que ya hacía la sonda… } finally { await cerrar(); }
 *
 * Para una sonda NUEVA es preferible `sondaEnVivo`, que además impone la forma (espía, muestreo,
 * informe) y evita que cada una invente la suya.
 */
async function abrirMotorEnVivo(opciones = {}) {
  const servidor = await levantarServidor(opciones.raiz ? path.resolve(opciones.raiz) : RAIZ_DEL_PROYECTO);
  const puerto = servidor.address().port;
  const navegador = await puppeteer.launch({
    executablePath: RUTA_DE_CHROME,
    headless: 'new',
    protocolTimeout: 0,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
  });
  const cerrar = async () => {
    try { await navegador.close(); } finally { servidor.close(); }
  };
  try {
    const pagina = await navegador.newPage();
    if (opciones.antesDeCargar) await opciones.antesDeCargar(pagina);
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html${opciones.consulta ? `?${opciones.consulta}` : ''}`, { waitUntil: 'networkidle2', timeout: 60000 });
    await esperar(opciones.esperaDeCarga || 3500);
    const generoResuelto = opciones.genero
      ? await pagina.evaluate(arrancarConGeneroFijado, opciones.genero)
      : null;
    if (opciones.contarFuentes) await pagina.evaluate(instalarContadorDeFuentes);
    return { pagina, navegador, servidor, puerto, generoResuelto, cerrar };
  } catch (fallo) {
    await cerrar();
    throw fallo;
  }
}

/**
 * @param {object} opciones
 * @param {string} opciones.genero          género a fijar (por defecto 'dark')
 * @param {number} opciones.segundos        cuánto mirar
 * @param {boolean} [opciones.contarFuentes] instala el contador de fuentes vivas y de estrés
 * @param {function} [opciones.antesDeCargar] (pagina) => …  parches con evaluateOnNewDocument
 * @param {function} [opciones.trasArrancar]  (pagina, genero) => …  instalar el espía
 * @param {object} [opciones.cada]          { segundos, medir }  medir corre DENTRO de la página
 * @param {function} [opciones.alTerminar]  (pagina, muestras, genero) => …  el informe
 * @param {boolean} [opciones.silencioso]   no imprimir la cabecera de arranque
 */
async function sondaEnVivo(opciones) {
  const genero = opciones.genero || 'dark';
  const segundos = Math.max(5, Number(opciones.segundos) || 60);
  const servidor = await levantarServidor();
  const puerto = servidor.address().port;
  let navegador = null;

  try {
    navegador = await puppeteer.launch({
      executablePath: RUTA_DE_CHROME,
      headless: 'new',
      protocolTimeout: 0, // una sonda larga muere a los 3 min con el timeout por defecto
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const pagina = await navegador.newPage();
    if (opciones.antesDeCargar) await opciones.antesDeCargar(pagina);

    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 60000 });
    await esperar(3500); // la app carga ~120 scripts antes de responder a nada

    const generoResuelto = await pagina.evaluate(arrancarConGeneroFijado, genero);
    if (opciones.contarFuentes) await pagina.evaluate(instalarContadorDeFuentes);
    if (opciones.trasArrancar) await opciones.trasArrancar(pagina, generoResuelto);
    if (!opciones.silencioso) {
      const resuelto = generoResuelto && generoResuelto !== genero ? ` (resuelto: ${generoResuelto})` : '';
      console.log(`· ${genero}${resuelto} · ${segundos} s en directo…`);
    }

    const muestras = [];
    const instanteDeArranque = Date.now();
    if (opciones.cada && typeof opciones.cada.medir === 'function') {
      const periodo = Math.max(1, Number(opciones.cada.segundos) || 10) * 1000;
      while (Date.now() - instanteDeArranque < segundos * 1000) {
        await esperar(periodo);
        const muestra = await pagina.evaluate(opciones.cada.medir);
        muestra.t = Math.round((Date.now() - instanteDeArranque) / 1000);
        muestras.push(muestra);
      }
    } else {
      await esperar(segundos * 1000);
    }

    if (opciones.alTerminar) await opciones.alTerminar(pagina, muestras, generoResuelto);
    return muestras;
  } finally {
    if (navegador) await navegador.close();
    servidor.close();
  }
}

/**
 * Las medidas de rendimiento que piden todas las sondas de longevidad. Corre DENTRO de la página,
 * así que no puede cerrar sobre nada de aquí fuera.
 */
function medidasDeRendimiento() {
  return {
    lagEma: (typeof performanceMonitorSchedulerLagEma !== 'undefined') ? Number(performanceMonitorSchedulerLagEma) : null,
    estres: (typeof audioStressProtectionActive !== 'undefined') ? Boolean(audioStressProtectionActive) : null,
    estresAcum: window.__estresActivaciones ?? null,
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    fuentes: window.__fuentesVivas ?? null,
    audioT: window.audioCtx ? window.audioCtx.currentTime : null,
    midiClips: window.state?.midiClips ? Object.keys(window.state.midiClips).length : null,
  };
}

/**
 * Imprime la tabla de longevidad. La columna que manda es `avanceAudio`: cuánto avanza el reloj de
 * audio por segundo de reloj de pared (1,0 perfecto; por debajo, el audio se queda atrás y eso son
 * los parones). Se calcula aquí porque `medir` corre en la página y no recuerda la muestra previa.
 */
function imprimirRendimiento(muestras, titulo) {
  let audioTAnterior = null;
  let instanteAnterior = null;
  for (const muestra of muestras) {
    muestra.avanceAudio = (audioTAnterior != null && muestra.audioT != null && instanteAnterior != null)
      ? Number(((muestra.audioT - audioTAnterior) / (muestra.t - instanteAnterior)).toFixed(3))
      : null;
    audioTAnterior = muestra.audioT;
    instanteAnterior = muestra.t;
  }
  console.log(`\n== ${titulo}`);
  console.log('    t  lagEma  estrés(acum)  heapMB  fuentes  midiClips  avanceAudio');
  for (const muestra of muestras) {
    const f = (valor) => (valor == null ? '—' : valor);
    const lag = muestra.lagEma?.toFixed ? muestra.lagEma.toFixed(1) : muestra.lagEma;
    console.log(`  ${String(muestra.t).padStart(4)}  ${String(f(lag)).padStart(6)}` +
      `  ${String(`${f(muestra.estres)}(${f(muestra.estresAcum)})`).padStart(11)}` +
      `  ${String(f(muestra.heapMB)).padStart(6)}  ${String(f(muestra.fuentes)).padStart(7)}` +
      `  ${String(f(muestra.midiClips)).padStart(9)}  ${String(f(muestra.avanceAudio)).padStart(11)}`);
  }
}

function esperar(milisegundos) {
  return new Promise((resolver) => setTimeout(resolver, milisegundos));
}

/** Lee los argumentos que comparten todas las sondas: `<genero> <segundos>` o `--genero= --segundos=`. */
function argumentosDeSonda(argumentos = process.argv.slice(2)) {
  const sueltos = argumentos.filter((argumento) => !argumento.startsWith('--'));
  const conNombre = new Map(argumentos
    .filter((argumento) => argumento.startsWith('--'))
    .map((argumento) => argumento.replace(/^--/, '').split('=')));
  return {
    genero: conNombre.get('genero') || conNombre.get('generos') || sueltos[0] || 'dark',
    segundos: Number(conNombre.get('segundos')) ||
      (conNombre.has('minutos') ? Number(conNombre.get('minutos')) * 60 : 0) ||
      Number(sueltos[1]) || 0,
  };
}

module.exports = {
  sondaEnVivo, abrirMotorEnVivo, argumentosDeSonda, medidasDeRendimiento, imprimirRendimiento,
  levantarServidor, RAIZ_DEL_PROYECTO, RUTA_DE_CHROME,
};
