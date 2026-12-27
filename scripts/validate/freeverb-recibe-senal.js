#!/usr/bin/env node
/**
 * GUARDIÁN: EL FREEVERB TIENE QUE RECIBIR SEÑAL, NO SOLO ESTAR ENCHUFADO A LA SALIDA.
 *
 * Origen (auditoría 2026-08-03): el Freeverb llevaba quién sabe cuánto tiempo procesando
 * SILENCIO. `freeverbInstance.connect(masterBus)` conecta únicamente `this.output`, y nadie
 * alimentaba nunca `this.input`: los 8 comb y los 4 allpass corrían en vacío y sumaban
 * silencio al máster. Mientras tanto 57 de los 65 géneros declaran un perfil de freeverb
 * afinado a mano (roomSize/damping/wet), el AutoDJ lo encendía solo y la UI decía
 * "Freeverb On". Los 8 géneros que lo declaran `false` sonaban exactamente igual que los 57.
 *
 * Un test de "¿existe el nodo?" o "¿dice ON el botón?" habría pasado en verde todo ese
 * tiempo. Por eso este guardián MIDE SEÑAL: monta la cadena real en un OfflineAudioContext
 * dentro del navegador, mete un impulso por donde entra el send y comprueba que por la
 * salida sale energía y COLA (que es lo que hace a una reverb ser una reverb).
 *
 * Comprueba tres cosas, y las tres fallaron alguna vez:
 *   1. Con la entrada conectada, sale señal y sale cola.
 *   2. Con la entrada SIN conectar (la topología del bug), NO sale nada. Es el control
 *      negativo: sin él, el test podría estar midiendo cualquier otra cosa.
 *   3. Con dry = 0 (que es como se monta, por ser un RETORNO de send) sigue saliendo cola.
 *      Si alguien "arregla" el dry, el retorno duplicaría la señal seca del máster.
 *
 * Uso: node scripts/validate/freeverb-recibe-senal.js
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml' };

function arrancarServidor() {
  return new Promise((resolve) => {
    const servidor = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const fichero = path.join(RAIZ, rel);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) {
        res.writeHead(404); res.end('not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fichero)] || 'application/octet-stream' });
      fs.createReadStream(fichero).pipe(res);
    });
    servidor.listen(0, '127.0.0.1', () => resolve(servidor));
  });
}

// Se ejecuta DENTRO del navegador: usa la clase FreeverbReverb real de la app.
async function medirEnLaPagina() {
  const Freeverb = window.FreeverbReverb;
  if (typeof Freeverb !== 'function') return { error: 'FreeverbReverb no está expuesta en window' };

  async function renderizar({ conectarEntrada, dry }) {
    const SR = 44100;
    const ctx = new OfflineAudioContext(2, SR * 2, SR);   // 2 s: entra el impulso y se oye la cola
    const reverb = new Freeverb(ctx, { roomSize: 0.84, damping: 0.2, wet: 0.5, dry, predelay: 0.01 });

    // Sustituto del send: un impulso corto, como el que le llegaría de fxReverbInput.
    const buffer = ctx.createBuffer(2, SR * 2, SR);
    for (let canal = 0; canal < 2; canal += 1) {
      const datos = buffer.getChannelData(canal);
      for (let i = 0; i < 2205; i += 1) datos[i] = Math.sin((2 * Math.PI * 440 * i) / SR) * 0.8;
    }
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;

    // La topología real: send -> reverb.input, reverb.output -> retorno -> destino.
    if (conectarEntrada) fuente.connect(reverb.input);
    const retorno = ctx.createGain();
    retorno.gain.value = 0.5;
    reverb.connect(retorno);
    retorno.connect(ctx.destination);
    fuente.start();

    const renderizado = await ctx.startRendering();
    const izquierdo = renderizado.getChannelData(0);
    let energiaTotal = 0;
    let pico = 0;
    for (let i = 0; i < izquierdo.length; i += 1) {
      energiaTotal += izquierdo[i] * izquierdo[i];
      pico = Math.max(pico, Math.abs(izquierdo[i]));
    }
    // COLA = energía entre 0,4 s y 0,9 s. El impulso dura 50 ms y el dry va a 0, así que
    // todo lo que suene ahí es reverberación. (La ventana era 1,5-2 s, calibrada cuando el
    // lazo del comb estaba descontrolado y la "cola" no se acababa nunca; con el
    // feedback ya acotado la reverb decae como debe y ahí no queda casi nada.)
    let energiaDeCola = 0;
    const desde = Math.floor(SR * 0.4);
    const hasta = Math.floor(SR * 0.9);
    for (let i = desde; i < hasta; i += 1) energiaDeCola += izquierdo[i] * izquierdo[i];
    return { rms: Math.sqrt(energiaTotal / izquierdo.length), pico, rmsCola: Math.sqrt(energiaDeCola / (hasta - desde)) };
  }

  // ESTABILIDAD: un impulso corto y 6 s de cola. Si la energía del último segundo supera la
  // del primero, el lazo de realimentación no decae y la reverb se está disparando sola.
  async function estabilidad(roomSize) {
    const SR = 44100;
    const ctx = new OfflineAudioContext(1, SR * 6, SR);
    const buffer = ctx.createBuffer(1, SR * 6, SR);
    const datos = buffer.getChannelData(0);
    for (let i = 0; i < 220; i += 1) datos[i] = Math.sin((2 * Math.PI * 440 * i) / SR) * 0.5;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    const reverb = new Freeverb(ctx, { roomSize, damping: 0.2, wet: 1, dry: 0, predelay: 0.01 });
    fuente.connect(reverb.input);
    reverb.connect(ctx.destination);
    fuente.start();
    const salida = (await ctx.startRendering()).getChannelData(0);
    const rms = (desde, hasta) => {
      let e = 0;
      for (let i = desde; i < hasta; i += 1) e += salida[i] * salida[i];
      return Math.sqrt(e / (hasta - desde));
    };
    let pico = 0;
    for (let i = 0; i < salida.length; i += 1) pico = Math.max(pico, Math.abs(salida[i]));
    return { primerSegundo: rms(0, SR), ultimoSegundo: rms(SR * 5, SR * 6), pico };
  }

  const porRoomSize = {};
  // Se prueban los roomSize que DECLARAN los géneros, incluidos los extremos.
  for (const roomSize of [0.42, 0.78, 0.84, 0.92, 0.985, 0.99]) {
    porRoomSize[roomSize] = await estabilidad(roomSize);
  }

  return {
    conectado: await renderizar({ conectarEntrada: true, dry: 0 }),
    sinConectar: await renderizar({ conectarEntrada: false, dry: 0 }),
    conDrySeco: await renderizar({ conectarEntrada: true, dry: 0.7 }),
    porRoomSize,
  };
}

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new',
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });
    const pagina = await navegador.newPage();
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 45000 });
    await new Promise((r) => setTimeout(r, 3500));

    const medida = await pagina.evaluate(medirEnLaPagina);
    await navegador.close();
    servidor.close();

    console.log('FREEVERB — ¿le llega señal a la entrada?\n');
    if (medida.error) {
      console.error(`  ✗ ${medida.error}`);
      process.exit(1);
    }

    const { conectado, sinConectar, conDrySeco } = medida;
    console.log(`  entrada conectada:     rms ${conectado.rms.toFixed(6)} · pico ${conectado.pico.toFixed(4)} · cola ${conectado.rmsCola.toFixed(6)}`);
    console.log(`  entrada SIN conectar:  rms ${sinConectar.rms.toFixed(6)} · pico ${sinConectar.pico.toFixed(4)} · cola ${sinConectar.rmsCola.toFixed(6)}   (control negativo: el bug)`);
    console.log(`  con dry 0.7:           rms ${conDrySeco.rms.toFixed(6)} · cola ${conDrySeco.rmsCola.toFixed(6)}\n`);

    console.log('  estabilidad del lazo por roomSize (impulso de 5 ms, 6 s de cola):');
    for (const [roomSize, m] of Object.entries(medida.porRoomSize)) {
      const crece = m.ultimoSegundo > m.primerSegundo;
      console.log(`     roomSize ${roomSize.padEnd(6)} rms 0-1s ${m.primerSegundo.toExponential(2)} → 5-6s ${m.ultimoSegundo.toExponential(2)}  pico ${m.pico.toExponential(2)}  ${crece ? '✗ CRECE' : '✓ decae'}`);
    }
    console.log('');

    const fallos = [];
    if (!(conectado.rms > 1e-5)) fallos.push('con la entrada conectada NO sale señal: el efecto está procesando silencio');
    if (!(conectado.rmsCola > 1e-6)) fallos.push('sale señal pero NO hay cola: no está reverberando');
    if (sinConectar.rms > 1e-9) fallos.push('sin conectar la entrada SÍ sale señal: la medida no prueba nada (revisar el test)');
    if (!(conDrySeco.rmsCola > 1e-6)) fallos.push('con dry>0 se pierde la cola');
    for (const [roomSize, m] of Object.entries(medida.porRoomSize)) {
      // El fallo catastrófico: el lazo del comb no decae y la reverb se dispara sola. Con
      // los perfiles reales llegó a medir +156 dB sobre la señal seca. Se vigila en todo el
      // rango que declaran los géneros, no solo en el valor por defecto.
      if (m.ultimoSegundo > m.primerSegundo) {
        fallos.push(`roomSize ${roomSize}: la cola CRECE en vez de decaer — realimentación descontrolada`);
      }
      if (!(m.pico < 2)) fallos.push(`roomSize ${roomSize}: pico ${m.pico.toExponential(2)} desbocado`);
    }

    if (fallos.length) {
      for (const f of fallos) console.error(`  ✗ ${f}`);
      console.error('\n✗ El Freeverb no está recibiendo señal por su entrada.');
      console.error('  Se monta como RETORNO: fxReverbInput → freeverb.input, y freeverb.output → masterBus.');
      console.error('  Ver conectarFreeverbAlGrafo() en src/subsystems/legacy-systems-subsystem.js.');
      process.exit(1);
    }

    console.log('  ✓ la señal entra, reverbera y sale; sin entrada no sale nada (control negativo OK).');
    process.exit(0);
  } catch (error) {
    if (navegador) await navegador.close().catch(() => {});
    servidor.close();
    console.error('[freeverb] error de ejecución:', error.message);
    process.exit(2);
  }
})();
