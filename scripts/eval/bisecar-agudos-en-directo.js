#!/usr/bin/env node
/**
 * ¿QUÉ PISTA METE EL SISEO? — bisección por pista sobre el motor VIVO.
 * =====================================================================
 * Origen (2026-08-18): bossanova tiene la energía aguda 2,3× la de jazz y el suelo de ruido
 * 6,5 dB más alto, medido en directo y reproducible. El oído lo describe como "de fondo
 * continuo, no en los golpes".
 *
 * POR QUÉ ESTA SONDA EXISTE. La bisección se intentó primero con el render OFFLINE
 * (`exportarCancionOffline` con `soloPista`) y sus conclusiones NO valían: señaló al charles
 * como responsable del 59 % de los agudos, y al bajarle la ganancia 26 dB en el motor vivo la
 * medida no se movió. La prueba de que el offline no representa el directo es que la pista
 * aislada medía pico 0,6016 IDÉNTICO antes y después de cambiar el código que la genera.
 * Lección: para explicar algo que se oye en directo, hay que medir en directo.
 *
 * MÉTODO — DEJAR UNA FUERA (leave-one-out), no aislar. Se mide el máster con todo sonando y
 * después una vez por pista, silenciando SOLO esa. La pista culpable es aquella cuyo silencio
 * hace caer la energía aguda. Se prefiere a aislar porque no depende de que el "solo" esté
 * bien implementado —que es justo lo que falló antes— y porque mide la contribución de cada
 * pista EN su mezcla real, no sola.
 *   El mute se aplica con `setChannelMute`, que es el que corta el audio de verdad:
 * `state.channels[pista].muted = true` NO lo corta (ya documentado en este repositorio).
 *
 * CONTRA LA VARIANZA. Entre canciones distintas estas medidas se mueven mucho, así que TODO
 * se mide en la MISMA sesión y sobre el mismo género, y la línea base se repite al final: si
 * la base ha derivado más que las diferencias, el resultado no concluye y se dice.
 *
 * Uso: node scripts/eval/bisecar-agudos-en-directo.js [--genero bossanova] [--segundos 14]
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || process.env.CHROME_BIN || '/usr/bin/google-chrome';
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };

const args = process.argv.slice(2);
const leerArg = (nombre, def) => {
  const i = args.indexOf('--' + nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const GENERO = leerArg('genero', 'bossanova');
const SEGUNDOS = Number(leerArg('segundos', '14')) || 14;
// 'ninguna' vacía la lista a propósito: pasar "" no vale porque una cadena vacía cae al
// valor por defecto y la sonda acaba midiendo catorce pistas que no le habías pedido.
const PISTAS_ARG = leerArg('pistas', 'hihat,kick,snare,clap,perc,bass,keys,instrument,guitar_lead,guitar_rhythm,arp,pad,strings,chords');
const PISTAS = (PISTAS_ARG === 'ninguna') ? [] : PISTAS_ARG.split(',').map((p) => p.trim()).filter(Boolean);
// --knobs NOMBRE=valorApagado,... — mide capas que NO son pistas del mezclador (la
// percusión auxiliar latina, por ejemplo, va directa a drumsBus y no tiene canal que
// silenciar), y también sirve para verificar un arreglo con el MISMO rigor pareado.
const KNOBS = leerArg('knobs', '').split(',').filter(Boolean).map((par) => {
  const [nombre, valor] = par.split('=');
  return { nombre, valor: valor === undefined ? 'false' : valor };
});

function arrancarServidor() {
  return new Promise((resolve) => {
    const servidor = http.createServer((peticion, respuesta) => {
      let rel = decodeURIComponent(peticion.url.split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const fichero = path.join(RAIZ, rel);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) {
        respuesta.writeHead(404); respuesta.end('not found'); return;
      }
      respuesta.writeHead(200, { 'Content-Type': MIME[path.extname(fichero)] || 'application/octet-stream' });
      fs.createReadStream(fichero).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolve(servidor));
  });
}

async function medirEnLaPagina({ genero, segundos, pistas, knobs }) {
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
  if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(true);
  try { if (window.audioCtx && window.audioCtx.state === 'suspended') await window.audioCtx.resume(); } catch (e) { /* noop */ }
  const esperaCtx = Date.now();
  while (!window.audioCtx && Date.now() - esperaCtx < 12000) await dormir(200);
  const ctx = window.audioCtx;
  if (!ctx) return { error: 'no hay audioCtx' };
  if (typeof window.setChannelMute !== 'function') return { error: 'setChannelMute no está expuesta: el mute real no se puede aplicar' };
  const salida = window.directMonitorGain || window.outputBus;
  if (!salida) return { error: 'no encuentro la salida real donde pinchar' };

  const esperaPlay = Date.now();
  while (!(window.state && window.state.playing) && Date.now() - esperaPlay < 20000) await dormir(200);
  if (!(window.state && window.state.playing)) return { error: 'el motor no llegó a sonar' };

  if (typeof window.setAutoComposerGenre === 'function') window.setAutoComposerGenre(genero);
  await dormir(8000);   // que el género se asiente y su banco/kit estén cargados

  // Captura de N segundos del máster y análisis de energía aguda + suelo de ruido.
  async function medirVentana() {
    const bloques = [];
    const grifo = ctx.createScriptProcessor(4096, 2, 2);
    let capturando = true;
    grifo.onaudioprocess = (evento) => {
      if (capturando) bloques.push(new Float32Array(evento.inputBuffer.getChannelData(0)));
    };
    const mudo = ctx.createGain();
    mudo.gain.value = 0;
    salida.connect(grifo); grifo.connect(mudo); mudo.connect(ctx.destination);
    await dormir(segundos * 1000);
    capturando = false;
    try { salida.disconnect(grifo); } catch (e) { /* noop */ }
    try { grifo.disconnect(); mudo.disconnect(); } catch (e) { /* noop */ }

    const ALFA = 0.85;
    let suave = 0; let sumaAgudos = 0; let sumaCuadrados = 0; let muestras = 0; let pico = 0;
    const MUESTRAS_VENTANA = Math.round(ctx.sampleRate * 0.05);
    const ventanas = []; let acumulado = 0; let cuenta = 0;
    for (const bloque of bloques) {
      for (let i = 0; i < bloque.length; i += 1) {
        const valor = bloque[i];
        suave = ALFA * suave + (1 - ALFA) * valor;
        const agudo = valor - suave;
        sumaAgudos += agudo * agudo;
        sumaCuadrados += valor * valor;
        if (Math.abs(valor) > pico) pico = Math.abs(valor);
        muestras += 1;
        acumulado += valor * valor; cuenta += 1;
        if (cuenta >= MUESTRAS_VENTANA) { ventanas.push(Math.sqrt(acumulado / cuenta)); acumulado = 0; cuenta = 0; }
      }
    }
    ventanas.sort((a, b) => a - b);
    const suelo = ventanas[Math.floor(ventanas.length * 0.10)] || 0;
    // VENTANA MUDA = MEDIDA INVÁLIDA, no un 100 % de mejora. Si el motor se para a mitad de
    // recorrido (una canción que acaba, un mute que no se restauró), el cociente contra una
    // ventana en silencio da porcentajes absurdos —se llegó a imprimir −550.484.058 %— que
    // podrían leerse como un efecto enorme. Se marca y se descarta al informar.
    const muda = Math.sqrt(sumaCuadrados / Math.max(1, muestras)) < 0.005;
    return {
      muda,
      // Energía aguda ABSOLUTA además de la proporción: al silenciar una pista la energía
      // total también baja, y una proporción puede subir aunque el siseo caiga. La absoluta
      // es la que dice cuánto siseo se ha ido.
      agudosAbsolutos: sumaAgudos / Math.max(1, muestras),
      proporcionAgudos: sumaCuadrados > 0 ? sumaAgudos / sumaCuadrados : 0,
      rms: Math.sqrt(sumaCuadrados / Math.max(1, muestras)),
      pico,
      suelo,
    };
  }

  // PARES ADYACENTES, no una base única. Primer intento (fallido): una base al principio y
  // una medida por pista después. La base derivó un 382 % entre el principio y el final —la
  // canción crece de la intro al arreglo completo— y esa evolución se comía cualquier
  // diferencia entre pistas. Aquí cada pista se mide contra su PROPIA referencia inmediata:
  // ventana con la pista muda, ventana siguiente con la pista sonando. Entre dos ventanas
  // contiguas la música apenas ha cambiado, así que la diferencia SÍ es de la pista.
  const resultados = [];
  for (const pista of pistas) {
    try { window.setChannelMute(pista, true); } catch (e) { /* la pista puede no existir */ }
    await dormir(2500);
    const conPistaMuda = await medirVentana();
    try { window.setChannelMute(pista, false); } catch (e) { /* noop */ }
    await dormir(2500);
    const conPistaSonando = await medirVentana();
    // Cuánto de los agudos de la mezcla aporta esta pista, en su sitio y en su momento.
    const aporta = (conPistaSonando.agudosAbsolutos - conPistaMuda.agudosAbsolutos)
      / Math.max(1e-12, conPistaSonando.agudosAbsolutos);
    resultados.push({
      pista,
      invalida: conPistaMuda.muda || conPistaSonando.muda,
      agudosSinElla: conPistaMuda.agudosAbsolutos,
      agudosConElla: conPistaSonando.agudosAbsolutos,
      aportacionDeAgudos: aporta,
      rmsSinElla: conPistaMuda.rms,
      rmsConElla: conPistaSonando.rms,
    });
  }

  if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(false);
  for (const { nombre, valor } of knobs || []) {
    const previo = window[nombre];
    let apagado = valor;
    if (valor === 'false') apagado = false;
    else if (valor === 'true') apagado = true;
    else if (/^[[{]/.test(String(valor).trim())) { try { apagado = JSON.parse(valor); } catch (e) { /* cadena */ } }
    window[nombre] = apagado;
    await dormir(2500);
    const conCapaApagada = await medirVentana();
    window[nombre] = previo;
    await dormir(2500);
    const conCapaEncendida = await medirVentana();
    const aporta = (conCapaEncendida.agudosAbsolutos - conCapaApagada.agudosAbsolutos)
      / Math.max(1e-12, conCapaEncendida.agudosAbsolutos);
    resultados.push({
      pista: `knob ${nombre}`,
      invalida: conCapaApagada.muda || conCapaEncendida.muda,
      agudosSinElla: conCapaApagada.agudosAbsolutos,
      agudosConElla: conCapaEncendida.agudosAbsolutos,
      aportacionDeAgudos: aporta,
      rmsSinElla: conCapaApagada.rms,
      rmsConElla: conCapaEncendida.rms,
    });
  }

  return { genero, resultados };
}

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new',
      // La evaluación entera dura varios minutos (una ventana por pista): con el
      // protocolTimeout por defecto (180 s) Puppeteer aborta a media medición y la sonda
      // parece fallar cuando en realidad solo le faltaba tiempo.
      protocolTimeout: 1_800_000,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const pagina = await navegador.newPage();
    pagina.on('pageerror', (e) => console.error('  [página]', e.message));
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 4000));

    const salida = await pagina.evaluate(medirEnLaPagina, { genero: GENERO, segundos: SEGUNDOS, pistas: PISTAS, knobs: KNOBS });
    await navegador.close();
    servidor.close();
    if (salida.error) { console.error('  ✗ ' + salida.error); process.exit(1); }

    const todas = salida.resultados.slice();
    const invalidas = todas.filter((f) => f.invalida);
    const filas = todas.filter((f) => !f.invalida).sort((a, b) => b.aportacionDeAgudos - a.aportacionDeAgudos);
    console.log(`DE QUIÉN ES EL SISEO — cada pista contra su propia referencia inmediata (${salida.genero}, ${SEGUNDOS}s por ventana)\n`);
    console.log('qué              aporta de los agudos    agudos con ella   sin ella     rms con/sin');
    for (const f of filas) {
      console.log(`${String(f.pista).padEnd(16)} ${(100 * f.aportacionDeAgudos).toFixed(0).padStart(15)} % `
        + `${f.agudosConElla.toExponential(2).padStart(18)} ${f.agudosSinElla.toExponential(2).padStart(11)}`
        + `   ${f.rmsConElla.toFixed(4)}/${f.rmsSinElla.toFixed(4)}`);
    }
    if (invalidas.length) {
      console.log(`\n⚠ ${invalidas.length} medida(s) DESCARTADA(S) porque alguna ventana salió muda `
        + `(el motor dejó de sonar): ${invalidas.map((f) => f.pista).join(', ')}`);
    }
    console.log('\n──────── LECTURA ────────');
    console.log('"Aporta" = qué fracción de los agudos de la mezcla desaparece al silenciar esa pista,');
    console.log('medido contra la ventana contigua para que la evolución de la canción no contamine.');
    console.log('Un valor NEGATIVO significa que al silenciarla los agudos SUBIERON: eso es ruido de');
    console.log('medida, no una pista que "quita" siseo — y marca el suelo de resolución de la sonda.');

    const informe = path.join(RAIZ, 'reportes', 'bisecar-agudos-en-directo.json');
    fs.mkdirSync(path.dirname(informe), { recursive: true });
    fs.writeFileSync(informe, JSON.stringify(salida, null, 2));
    console.log(`\nInforme: ${path.relative(RAIZ, informe)}`);
  } catch (e) {
    try { if (navegador) await navegador.close(); } catch (_) { /* noop */ }
    servidor.close();
    console.error('  ✗ ' + ((e && e.message) || e));
    process.exit(1);
  }
})();
