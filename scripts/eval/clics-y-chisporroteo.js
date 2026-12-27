#!/usr/bin/env node
/**
 * ¿DE DÓNDE SALE EL CHISPORROTEO? — clics y recorte medidos en la forma de onda.
 * ==============================================================================
 * Origen (oído 2026-08-17, flamenco): "a veces toca de forma que no suena bien del todo
 * y hay algo que chisporrotea". Las sondas que había miran NOTAS (registro, solape,
 * duración) o NIVEL medio (rms, LUFS); ninguna mira la única huella física de un clic:
 * un SALTO brusco entre dos muestras consecutivas.
 *
 * Un altavoz no puede seguir un escalón instantáneo, así que lo reproduce como un "tic".
 * Muchos tics seguidos —uno por nota, por ejemplo— se oyen como chisporroteo. Las causas
 * típicas: una envolvente que cierra en cero desde un nivel alto, dos voces idénticas que
 * suman en fase en el transitorio, o una señal que se pasa de 1,0 y se recorta.
 *
 * UMBRAL ABSOLUTO NO VALE (corregido 2026-08-18, tras un falso positivo propio). La primera
 * versión marcaba como clic todo salto mayor de 0,25 entre muestras, calibrado con una
 * senoide de 1 kHz. Pero el salto máximo de una senoide es A·2π·f/fs: a 48 kHz, un charles
 * de 8 kHz con amplitud 0,5 salta 0,52 por muestra SIN que haya ningún clic. Con esa regla
 * la sonda acusaba de chisporroteo a cualquier pista brillante y fuerte —midió el charles
 * de bossanova (pico 0,56) a 2,55 "clics/s" y el de jazz (pico 0,19) a 0,55, que es
 * exactamente la proporción de sus amplitudes— y habría llevado a apagar un charles sano.
 *   Ahora el clic se define como lo que de verdad es: un salto ATÍPICO frente a la propia
 * textura de la señal en ese momento. Se compara cada diferencia con la mediana de las
 * diferencias de su entorno (mediana, no media: un clic no arrastra a su propio umbral) y
 * se marca cuando la supera muchas veces. Así una senoide aguda —cuyas diferencias son
 * todas grandes y PARECIDAS— no acusa nada, y un escalón aislado sí.
 *
 * MÉTODO. Se renderiza con `exportarCancionOffline` (la ruta que monta el motor entero) y
 * se intercepta `startRendering` para quedarse con el buffer CRUDO. Sobre él:
 *   · pico y muestras recortadas (|x| >= 0,999)
 *   · pendiente entre muestras consecutivas; se cuentan los saltos por encima del umbral
 *   · se listan los instantes de los peores saltos, para poder ir a mirar el compás
 *
 * GRUPO DE CONTROL. Medir un solo género no dice nada: toda música tiene transitorios, y
 * un pizzicato legítimo también salta. Por eso se mide SIEMPRE contra otros géneros y,
 * dentro del género, la pista sospechosa aislada frente a la mezcla entera. Lo que acusa
 * no es el valor absoluto, es la diferencia.
 *
 * Uso:
 *   node scripts/eval/clics-y-chisporroteo.js
 *   node scripts/eval/clics-y-chisporroteo.js --generos flamenco,bossanova --pista lead
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || process.env.CHROME_BIN || '/usr/bin/google-chrome';
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };

const args = process.argv.slice(2);
const leerArg = (nombre, def) => {
  const i = args.indexOf('--' + nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const GENEROS = leerArg('generos', 'flamenco,bossanova,jazz').split(',').map((g) => g.trim()).filter(Boolean);
const PISTA = leerArg('pista', 'lead');
const SEGUNDOS = Number(leerArg('segundos', '16')) || 16;
// El render offline y el directo NO son el mismo camino (el offline remonta el grafo sobre
// un OfflineAudioContext). Un artefacto que solo aparece en directo —programación en
// tiempo real, voces que se pisan, nodos que se reciclan— no sale en el render. Por eso
// hay dos modos y el que manda para un "lo oigo" es --directo.
const DIRECTO = args.includes('--directo');
// --flags NOMBRE=false,OTRO=true — apaga capas para atribuir los clics a una de ellas.
const BANDERAS = Object.fromEntries(leerArg('flags', '').split(',').filter(Boolean).map((p) => p.split('=')));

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

async function medirEnLaPagina({ generos, pista, segundos, banderas }) {
  if (typeof window.exportarCancionOffline !== 'function') {
    return { error: 'exportarCancionOffline no está expuesta en window' };
  }

  // A/B TAMBIÉN EN OFFLINE (2026-09-15). `--flags` solo se aplicaba en modo --directo, pero
  // la ayuda y la cabecera lo anuncian sin condiciones: una atribución offline con --flags
  // devolvía el MISMO número y se leía como "esa capa no es" — un descarte falso (me pasó
  // con KICK_RUMBLE_ENABLED en techno). Mismo resuelto que el directo: 'false'/'true' a
  // booleano y JSON a tabla, para poder inyectar valores extremos y no solo interruptores.
  for (const [nombre, valor] of Object.entries(banderas || {})) {
    let resuelto = valor;
    if (valor === 'false') resuelto = false;
    else if (valor === 'true') resuelto = true;
    else if (typeof valor === 'string' && /^[[{]/.test(valor.trim())) {
      try { resuelto = JSON.parse(valor); } catch (e) { /* se deja como cadena */ }
    }
    window[nombre] = resuelto;
  }

  // El informe de exportarCancionOffline solo trae rms/pico ya medidos; para la pendiente
  // hace falta la forma de onda. Se intercepta el render y se guarda el buffer crudo.
  const original = OfflineAudioContext.prototype.startRendering;
  let ultimoBuffer = null;
  OfflineAudioContext.prototype.startRendering = function interceptado(...resto) {
    return original.apply(this, resto).then((buffer) => { ultimoBuffer = buffer; return buffer; });
  };



  // Detector adaptativo: un clic es una diferencia atípica frente a las de su entorno.
  // VENTANA de 2048 muestras (~43 ms a 48 kHz): lo bastante corta para seguir el ataque de
  // un golpe y lo bastante larga para que la mediana sea estable.
  function contarClics(diferencias, tasa) {
    const VENTANA = 2048;
    const FACTOR = 12;      // cuántas veces la mediana local hay que superar para ser clic
    const SUELO = 0.02;     // por debajo de esto es silencio: ahí cualquier cosa es "atípica"
    const marcados = [];
    for (let inicio = 0; inicio < diferencias.length; inicio += VENTANA) {
      const fin = Math.min(diferencias.length, inicio + VENTANA);
      const trozo = Array.prototype.slice.call(diferencias, inicio, fin).sort((a, b) => a - b);
      if (!trozo.length) continue;
      const mediana = trozo[Math.floor(trozo.length / 2)];
      const umbral = Math.max(SUELO, mediana * FACTOR);
      for (let i = inicio; i < fin; i += 1) {
        if (diferencias[i] > umbral) marcados.push({ segundo: +(i / tasa).toFixed(3), salto: +diferencias[i].toFixed(3) });
      }
    }
    // Un clic ocupa varias muestras: se agrupan en eventos audibles.
    const eventos = [];
    for (const m of marcados) {
      const ultimo = eventos[eventos.length - 1];
      if (ultimo && m.segundo - ultimo.segundo < 0.01) { ultimo.salto = Math.max(ultimo.salto, m.salto); continue; }
      eventos.push({ ...m });
    }
    return eventos;
  }
  function analizar(buffer) {
    if (!buffer) return null;
    const tasa = buffer.sampleRate;
    const datos = buffer.getChannelData(0);
    let pico = 0; let recortadas = 0; let sumaCuadrados = 0;
    let suavizado = 0; let sumaAgudos = 0;
    const ALFA = 0.85;
    const diferencias = new Float32Array(Math.max(0, datos.length - 1));
    let anterior = datos[0] || 0;
    for (let i = 1; i < datos.length; i += 1) {
      const valor = datos[i];
      const absoluto = Math.abs(valor);
      if (absoluto > pico) pico = absoluto;
      if (absoluto >= 0.999) recortadas += 1;
      sumaCuadrados += valor * valor;
      suavizado = ALFA * suavizado + (1 - ALFA) * valor;
      const agudo = valor - suavizado;
      sumaAgudos += agudo * agudo;
      diferencias[i - 1] = Math.abs(valor - anterior);
      anterior = valor;
    }
    const eventos = contarClics(diferencias, tasa);
    // SUELO DE RUIDO (mismo criterio que el modo directo): percentil 10 de las ventanas de
    // 50 ms, en dB bajo el pico. Es lo que delata un siseo CONTINUO, que no deja de sonar
    // entre notas y por tanto levanta el "silencio" de la pieza.
    const MUESTRAS_VENTANA = Math.round(tasa * 0.05);
    const ventanas = [];
    for (let inicio = 0; inicio + MUESTRAS_VENTANA <= datos.length; inicio += MUESTRAS_VENTANA) {
      let acumulado = 0;
      for (let i = inicio; i < inicio + MUESTRAS_VENTANA; i += 1) acumulado += datos[i] * datos[i];
      ventanas.push(Math.sqrt(acumulado / MUESTRAS_VENTANA));
    }
    ventanas.sort((a, b) => a - b);
    const suelo = ventanas[Math.floor(ventanas.length * 0.10)] || 0;
    const sueloEnDbBajoPico = (pico > 0 && suelo > 0) ? 20 * Math.log10(suelo / pico) : null;
    const duracion = buffer.length / tasa;
    return {
      pico: +pico.toFixed(4),
      rms: +Math.sqrt(sumaCuadrados / Math.max(1, datos.length)).toFixed(5),
      recortadas,
      peorSalto: eventos.length ? +Math.max(...eventos.map((e) => e.salto)).toFixed(3) : 0,
      eventos: eventos.length,
      eventosPorSegundo: +(eventos.length / Math.max(1, duracion)).toFixed(2),
      proporcionAgudos: +(sumaAgudos / Math.max(1e-12, sumaCuadrados)).toFixed(4),
      sueloDb: sueloEnDbBajoPico === null ? null : +sueloEnDbBajoPico.toFixed(1),
      peoresInstantes: eventos.slice().sort((a, b) => b.salto - a.salto).slice(0, 5),
    };
  }

  const resultados = [];
  for (const genero of generos) {
    const comunes = { segundos, genero, stems: false, download: false, restaurarDirecto: false };
    try {
      ultimoBuffer = null;
      const mezcla = await window.exportarCancionOffline({ ...comunes });
      if (mezcla && mezcla.error) { resultados.push({ genero, error: mezcla.error }); continue; }
      const analisisMezcla = analizar(ultimoBuffer);

      // BISECAR POR PISTA. Saber que la mezcla chisporrotea no dice de quién; aislar cada
      // pista en la misma pasada sí, y el que suba solo es el culpable.
      const porPista = {};
      for (const unaPista of String(pista).split(',').map((p) => p.trim()).filter(Boolean)) {
        ultimoBuffer = null;
        const solo = await window.exportarCancionOffline({ ...comunes, soloPista: unaPista });
        porPista[unaPista] = (solo && solo.error) ? null : analizar(ultimoBuffer);
      }

      resultados.push({ genero, mezcla: analisisMezcla, porPista });
    } catch (e) {
      resultados.push({ genero, error: String((e && e.message) || e) });
    }
  }

  OfflineAudioContext.prototype.startRendering = original;
  return { resultados };
}

/**
 * Mismo análisis, pero pinchando el bus máster mientras el motor toca DE VERDAD.
 * Se usa un ScriptProcessor porque entrega bloques CONTIGUOS: un AnalyserNode solo deja
 * mirar la ventana actual y se perdería justo lo que se busca —muestras sueltas— entre
 * dos lecturas.
 */
async function medirDirectoEnLaPagina({ generos, segundos, banderas }) {
  // Mismo detector adaptativo que el modo offline (ver cabecera): un clic es un salto
  // atípico frente a los de su entorno, no un salto mayor que una constante.
  function contarClics(diferencias, tasa) {
    const VENTANA = 2048;
    const FACTOR = 12;
    const SUELO = 0.02;
    const marcados = [];
    for (let inicio = 0; inicio < diferencias.length; inicio += VENTANA) {
      const fin = Math.min(diferencias.length, inicio + VENTANA);
      const trozo = Array.prototype.slice.call(diferencias, inicio, fin).sort((a, b) => a - b);
      if (!trozo.length) continue;
      const mediana = trozo[Math.floor(trozo.length / 2)];
      const umbral = Math.max(SUELO, mediana * FACTOR);
      for (let i = inicio; i < fin; i += 1) {
        if (diferencias[i] > umbral) marcados.push({ segundo: +(i / tasa).toFixed(3), salto: +diferencias[i].toFixed(3) });
      }
    }
    const eventos = [];
    for (const m of marcados) {
      const ultimo = eventos[eventos.length - 1];
      if (ultimo && m.segundo - ultimo.segundo < 0.01) { ultimo.salto = Math.max(ultimo.salto, m.salto); continue; }
      eventos.push({ ...m });
    }
    return eventos;
  }
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

  // El AudioContext NO existe hasta que el motor arranca: pedirlo antes da null y la sonda
  // concluiría "no hay audio" cuando lo que falta es haber pulsado play.
  if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(true);
  try { if (window.audioCtx && window.audioCtx.state === 'suspended') await window.audioCtx.resume(); } catch (e) { /* noop */ }
  const esperaCtx = Date.now();
  while (!window.audioCtx && Date.now() - esperaCtx < 10000) await dormir(200);
  const ctx = window.audioCtx;
  if (!ctx) return { error: 'no hay audioCtx ni tras arrancar el motor' };
  // DÓNDE SE PINCHA IMPORTA. `masterBus` está ANTES de la cadena de masterización
  // (masterBus → highpass → drive → fuzz → … → limitador), así que ahí los picos por
  // encima de 1 son normales: el limitador existe justo para eso, y medirlos ahí acusaría
  // a todos los géneros de un recorte que nunca llega al altavoz. Lo que se oye es el
  // último nodo antes del destino.
  const grifoDestino = window.directMonitorGain || window.outputBus || window.masterBus;
  if (!grifoDestino) return { error: 'no encuentro la salida donde pinchar' };
  const dondePinche = window.directMonitorGain ? 'directMonitorGain (salida real)'
    : (window.outputBus ? 'outputBus' : 'masterBus (PRE-limitador: los picos >1 son normales)');
  const esperaArranque = Date.now();
  while (!(window.state && window.state.playing) && Date.now() - esperaArranque < 15000) await dormir(200);
  if (!(window.state && window.state.playing)) return { error: 'el motor no llegó a sonar' };

  // A/B: apagar un knob antes de medir permite atribuir los clics a una capa concreta en
  // vez de deducirla. Sin esto la sonda diría "hay clics" y no de quién.
  for (const [nombre, valor] of Object.entries(banderas || {})) {
    // Se acepta JSON para poder inyectar TABLAS, no solo interruptores: comprobar si una
    // ruta se ejecuta pide poder meterle un valor extremo, no encenderla y apagarla.
    let resuelto = valor;
    if (valor === 'false') resuelto = false;
    else if (valor === 'true') resuelto = true;
    else if (typeof valor === 'string' && /^[[{]/.test(valor.trim())) {
      try { resuelto = JSON.parse(valor); } catch (e) { /* se deja como cadena */ }
    }
    window[nombre] = resuelto;
  }

  const resultados = [];
  for (const genero of generos) {
    if (typeof window.setAutoComposerGenre === 'function') window.setAutoComposerGenre(genero);
    else if (window.state) window.state.autoComposerGenre = genero;
    await dormir(6000);   // que el género se asiente y cargue su banco antes de medir

    const bloques = [];
    const grifo = ctx.createScriptProcessor(4096, 2, 2);
    let capturando = true;
    grifo.onaudioprocess = (evento) => {
      if (!capturando) return;
      bloques.push(new Float32Array(evento.inputBuffer.getChannelData(0)));
    };
    // Se pincha en paralelo (el máster sigue yendo a su destino); el grifo necesita un
    // destino propio a ganancia cero para que el navegador lo procese sin sonar dos veces.
    const mudo = ctx.createGain();
    mudo.gain.value = 0;
    grifoDestino.connect(grifo);
    grifo.connect(mudo);
    mudo.connect(ctx.destination);

    await dormir(segundos * 1000);
    capturando = false;
    try { grifoDestino.disconnect(grifo); } catch (e) { /* noop */ }
    try { grifo.disconnect(); mudo.disconnect(); } catch (e) { /* noop */ }

    let pico = 0; let recortadas = 0; let sumaCuadrados = 0; let muestras = 0;
    // ENERGÍA AGUDA. Un chisporroteo que NO es impulsivo (ningún salto atípico) es
    // espectral: arena en la zona alta. Se aísla con un paso-alto de un polo —la
    // diferencia entre la muestra y su versión suavizada— y se compara su energía con la
    // total. No es un análisis fino, pero para comparar géneros entre sí basta y sobra.
    let suavizado = 0; let sumaAgudos = 0;
    const ALFA = 0.85;
    const totalMuestras = bloques.reduce((acumulado, bloque) => acumulado + bloque.length, 0);
    const diferencias = new Float32Array(Math.max(0, totalMuestras - 1));
    let anterior = 0; let indiceGlobal = 0;
    for (const bloque of bloques) {
      for (let i = 0; i < bloque.length; i += 1) {
        const valor = bloque[i];
        suavizado = ALFA * suavizado + (1 - ALFA) * valor;
        const agudo = valor - suavizado;
        sumaAgudos += agudo * agudo;
        const absoluto = Math.abs(valor);
        if (absoluto > pico) pico = absoluto;
        if (absoluto >= 0.999) recortadas += 1;
        sumaCuadrados += valor * valor; muestras += 1;
        if (indiceGlobal > 0) diferencias[indiceGlobal - 1] = Math.abs(valor - anterior);
        anterior = valor; indiceGlobal += 1;
      }
    }
    const eventos = contarClics(diferencias, ctx.sampleRate);
    const peorSalto = eventos.length ? Math.max(...eventos.map((e) => e.salto)) : 0;

    // SUELO DE RUIDO — la firma de un siseo CONTINUO, que es otra cosa que un clic.
    // Si algo sisea todo el rato, los instantes más callados de la música no bajan a cero.
    // Se trocea en ventanas de 50 ms, se mide cada una y se mira el percentil 10: el
    // "silencio" real de la pieza. Se da en dB respecto al pico, porque lo que delata un
    // siseo no es su nivel absoluto —eso es el volumen— sino cuánto se separa el suelo de
    // la música que tiene encima. Y se mide TAMBIÉN su proporción de agudos: un suelo con
    // el mismo color que la música es cola de reverb; uno mucho más agudo es siseo.
    const MUESTRAS_VENTANA = Math.round(ctx.sampleRate * 0.05);
    const ventanas = [];
    {
      let acumulado = 0; let agudosVentana = 0; let cuenta = 0; let suave = 0;
      let indice = 0;
      for (const bloque of bloques) {
        for (let i = 0; i < bloque.length; i += 1) {
          const valor = bloque[i];
          suave = ALFA * suave + (1 - ALFA) * valor;
          const agudo = valor - suave;
          acumulado += valor * valor; agudosVentana += agudo * agudo; cuenta += 1; indice += 1;
          if (cuenta >= MUESTRAS_VENTANA) {
            ventanas.push({ rms: Math.sqrt(acumulado / cuenta), agudos: agudosVentana / Math.max(1e-12, acumulado) });
            acumulado = 0; agudosVentana = 0; cuenta = 0;
          }
        }
      }
    }
    ventanas.sort((a, b) => a.rms - b.rms);
    const ventanaSuelo = ventanas[Math.floor(ventanas.length * 0.10)] || { rms: 0, agudos: 0 };
    const suelo = ventanaSuelo.rms;
    const sueloEnDbBajoPico = (pico > 0 && suelo > 0) ? 20 * Math.log10(suelo / pico) : -Infinity;
    const duracion = muestras / ctx.sampleRate;
    resultados.push({
      genero, dondePinche,
      directo: {
        pico: +pico.toFixed(4),
        rms: +Math.sqrt(sumaCuadrados / Math.max(1, muestras)).toFixed(5),
        recortadas,
        peorSalto: +peorSalto.toFixed(3),
        eventos: eventos.length,
        eventosPorSegundo: +(eventos.length / Math.max(1, duracion)).toFixed(2),
        segundosCapturados: +duracion.toFixed(1),
        proporcionAgudos: +(sumaAgudos / Math.max(1e-12, sumaCuadrados)).toFixed(4),
        sueloDb: Number.isFinite(sueloEnDbBajoPico) ? +sueloEnDbBajoPico.toFixed(1) : null,
        agudosDelSuelo: +ventanaSuelo.agudos.toFixed(4),
        peoresInstantes: eventos.sort((a, b) => b.salto - a.salto).slice(0, 5),
      },
    });
  }
  if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(false);
  return { resultados };
}

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const pagina = await navegador.newPage();
    pagina.on('pageerror', (e) => console.error('  [página]', e.message));
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 4000));

    const salida = DIRECTO
      ? await pagina.evaluate(medirDirectoEnLaPagina, { generos: GENEROS, segundos: SEGUNDOS, banderas: BANDERAS })
      : await pagina.evaluate(medirEnLaPagina, { generos: GENEROS, pista: PISTA, segundos: SEGUNDOS, banderas: BANDERAS });
    await navegador.close();
    servidor.close();

    if (salida.error) { console.error('  ✗ ' + salida.error); process.exit(1); }

    console.log(DIRECTO
      ? `CLICS Y CHISPORROTEO — máster EN DIRECTO (${SEGUNDOS}s por género)\n`
      : `CLICS Y CHISPORROTEO — saltos entre muestras (${SEGUNDOS}s por género, pista aislada: "${PISTA}")\n`);
    console.log('género        qué            pico   recortadas   clics/s   peor salto   agudos   suelo(dB)  agudos suelo');
    for (const r of salida.resultados) {
      if (r.error) { console.log(`${r.genero.padEnd(13)} ERROR: ${r.error}`); continue; }
      const filas = DIRECTO
        ? [['directo', r.directo]]
        : [['mezcla', r.mezcla], ...Object.entries(r.porPista || {}).map(([t, a]) => [`solo ${t}`, a])];
      for (const [que, a] of filas) {
        if (!a) continue;
        console.log(`${r.genero.padEnd(13)} ${que.padEnd(13)} ${String(a.pico).padStart(6)} `
          + `${String(a.recortadas).padStart(11)} ${String(a.eventosPorSegundo).padStart(9)} `
          + `${String(a.peorSalto).padStart(12)} ${String(a.proporcionAgudos ?? '-').padStart(8)}`
          + ` ${String(a.sueloDb ?? '-').padStart(10)} ${String(a.agudosDelSuelo ?? '-').padStart(12)}`);
      }
    }
    console.log('\n──────── LECTURA ────────');
    console.log('Un "clic" es un salto entre muestras consecutivas mayor de 0,25: ningún sonido');
    console.log('musical sube tan deprisa, así que delata un escalón (envolvente que corta en seco,');
    console.log('voces que suman en fase, o recorte). Lo que acusa NO es el número absoluto sino la');
    console.log('diferencia entre géneros y entre la pista aislada y la mezcla.');

    const informe = path.join(RAIZ, 'reportes', 'clics-y-chisporroteo.json');
    fs.mkdirSync(path.dirname(informe), { recursive: true });
    fs.writeFileSync(informe, JSON.stringify(salida.resultados, null, 2));
    console.log(`\nInforme: ${path.relative(RAIZ, informe)}`);
  } catch (e) {
    try { if (navegador) await navegador.close(); } catch (_) { /* noop */ }
    servidor.close();
    console.error('  ✗ ' + ((e && e.message) || e));
    process.exit(1);
  }
})();
