#!/usr/bin/env node
/**
 * RELOJ DEL MOTOR — ¿las notas salen a tiempo, o hay ráfagas, parones y tirones de tempo?
 *
 *   npm run eval:reloj                                   # techno→house→reggae→drumandbass, 40 s cada uno
 *   npm run eval:reloj -- --generos=pop,flamenco --cada=60 --volumen=1.5
 *   npm run eval:reloj -- --cpu=4                        # CPU 4× más lenta (un móvil justo)
 *   npm run eval:reloj -- --movil --cpu=4                # además, con el perfil móvil del motor
 *   npm run eval:reloj -- --perfil                       # + en qué funciones se va el tiempo del compositor
 *   npm run eval:reloj -- --perfil=empalme               #   … solo en los compases con cambio de género
 *   npm run eval:reloj -- --perfil=todo                  #   … o todo el hilo principal, compositor o no
 *   npm run eval:reloj -- --perfil=peor                  #   … o solo el bloqueo más largo del hilo, entero
 *   npm run eval:reloj -- --sin-fondo                    # A/B: regenerar clips dentro del tick, como antes
 *   npm run eval:reloj -- --estres=24                    # 24 procesos ocupando CPU en paralelo (otros programas)
 *   npm run eval:reloj -- --knobs='{"SIEMBRA_POR_PISTA_EN_VIVO":0}'   # A/B de cualquier knob window.X
 *
 * Toca en Chrome sin ventana y cambia de género POR EL SELECTOR (#autoComposerGenre), como el
 * usuario: el cambio entra encolado y se aplica dentro de runAutoComposerBar, que corre DENTRO del
 * tick del planificador (run-sequencer-step.js, paso 15). Ese es el sospechoso que mide esta vara.
 *
 * QUÉ REGISTRA, paso a paso (envolviendo window.runSequencerStep y window.runAutoComposerBar,
 * que el planificador y el paso llaman por nombre global):
 *  · rejilla  = state.nextNoteTime cuando se programa el paso: dónde DEBÍA caer.
 *  · disparo  = el tiempo con el que se programa de verdad. Si el hilo se bloqueó, scheduler.js
 *               lo reancla a currentTime+3 ms: disparo > rejilla = nota TARDE.
 *  · margen   = disparo − currentTime: cuánto adelanto le quedaba al audio. Cerca de 0 = al límite.
 *  · compositor: lo que tarda cada runAutoComposerBar, y si en él se empalmó un género.
 *  · tareas largas del hilo principal (PerformanceObserver 'longtask').
 *  · picos a la salida de masterOutputGain (lo que va a la tarjeta), con un worklet que ve TODAS
 *    las muestras: un analyser muestreado cada 200 ms se come los picos.
 *
 * QUÉ SALE:
 *  · TARDE: pasos reanclados (sonaron después de su sitio) y cuánto.
 *  · RÁFAGAS: pasos seguidos que caen casi juntos (varios pasos atrasados apilados en el mismo
 *    «ahora»): se oyen como un flam o un redoble que nadie tocó.
 *  · PARONES: la rejilla salta hacia delante (resync / catch-up cut): hueco y pérdida de fase.
 *  · TEMPO: el BPM que suena (de la rejilla) contra state.bpm.
 *  · y si cada problema cayó con el compositor, un empalme de género o una tarea larga.
 *
 * NO MIDE: el audio del worklet por dentro (underruns del hilo de audio). Para eso, eval:parones
 * (silencios del máster) y eval:clicks.
 */
const http = require('http');
const { spawn } = require('child_process');
const os = require('os');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const argumentos = Object.fromEntries(process.argv.slice(2).map((argumento) => {
  const sinGuiones = argumento.replace(/^--/, '');
  const corte = sinGuiones.indexOf('=');
  return corte < 0 ? [sinGuiones, true] : [sinGuiones.slice(0, corte), sinGuiones.slice(corte + 1)];
}));
const GENEROS = String(argumentos.generos || 'techno,house,reggae,drumandbass').split(',').map((genero) => genero.trim()).filter(Boolean);
const SEGUNDOS_POR_GENERO = Number(argumentos.cada || 40);
const VOLUMEN_DE_USUARIO = argumentos.volumen === undefined ? null : Number(argumentos.volumen);
const LENTITUD_DE_CPU = Number(argumentos.cpu || 1);
const PERFIL_MOVIL = argumentos.movil === true;
const CON_PERFILADOR = Boolean(argumentos.perfil);
const SIN_MANTENIMIENTO_DE_FONDO = argumentos['sin-fondo'] === true;
// --estres=N: N procesos girando en vacío mientras suena. No es lo mismo que --cpu (que frena
// solo a la página): reproduce OTROS programas compitiendo por los núcleos con el hilo principal.
const PROCESOS_DE_ESTRES = argumentos.estres === true ? os.cpus().length * 2 : Number(argumentos.estres || 0);
const KNOBS = argumentos.knobs ? JSON.parse(String(argumentos.knobs)) : {};
if (SIN_MANTENIMIENTO_DE_FONDO) KNOBS.MANTENIMIENTO_DE_FONDO = false;
const ARCHIVO_DE_SALIDA = argumentos.salida
  ? path.resolve(String(argumentos.salida))
  : path.join(RAIZ, 'reports', `reloj-${new Date().toISOString().slice(0, 10)}.json`);

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

function servirElProyecto() {
  return new Promise((listo) => {
    const servidor = http.createServer((peticion, respuesta) => {
      const relativa = decodeURIComponent(peticion.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const absoluta = path.join(RAIZ, relativa);
      if (!absoluta.startsWith(RAIZ) || !fs.existsSync(absoluta) || fs.statSync(absoluta).isDirectory()) {
        respuesta.writeHead(404);
        respuesta.end();
        return;
      }
      respuesta.writeHead(200, { 'Content-Type': TIPOS[path.extname(absoluta)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(absoluta).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => listo(servidor));
  });
}

/** Lo que corre dentro de la página: envuelve, mide y guarda en window.__reloj. */
function instrumentarLaPagina(volumenDeUsuario) {
  const registro = { pasos: [], compositor: [], tareasLargas: [], picos: [], disparos: {}, relojes: [], errores: [] };
  window.__reloj = registro;
  const estado = window.state;
  const contexto = window.audioCtx;
  const compasActual = () => Math.floor((Number(estado.playbackStepCounter) || 0) / 16);
  const enTransicion = () => Boolean(window.Transitions?.isGenreTransitioning?.());

  const pasoOriginal = window.runSequencerStep;
  window.runSequencerStep = function pasoMedido(paso, disparo) {
    registro.pasos.push([
      +(performance.now() / 1000).toFixed(4),
      Number(estado.nextNoteTime),
      Number(disparo),
      Number(contexto.currentTime),
      Number(estado.bpm),
      compasActual(),
      String(estado.autoComposerGenre || '?'),
      enTransicion() ? 1 : 0,
    ]);
    return pasoOriginal.apply(this, arguments);
  };

  // RELOJ DE AUDIO CONTRA RELOJ DE PARED, cada segundo. Si el hilo de audio no consigue CPU, el
  // reloj de audio se atrasa: en una tarjeta real eso son huecos (el dispositivo rellena con
  // silencio: playoutStats.fallbackFrames*), en la falsa del Chrome sin ventana, música más lenta.
  setInterval(() => {
    const huecos = contexto.playoutStats || null;
    registro.relojes.push([performance.now() / 1000, contexto.currentTime,
      huecos ? Number(huecos.fallbackFramesEvents) || 0 : null, huecos ? Number(huecos.fallbackFramesDuration) || 0 : null]);
  }, 1000);

  // Disparos melódicos por género y pista (el mismo enganche que oido/sonda.js): para ver que un
  // cambio en el mantenimiento no deja pistas mudas.
  const disparoOriginal = window.triggerInstrumentOneShotAt;
  if (typeof disparoOriginal === 'function') {
    window.triggerInstrumentOneShotAt = function disparoContado(midi, tiempo, duracion, velocidad, opciones) {
      const genero = String(estado.autoComposerGenre || '?');
      const pista = String((opciones && opciones.trackId) || '?');
      const porPista = registro.disparos[genero] || (registro.disparos[genero] = {});
      porPista[pista] = (porPista[pista] || 0) + 1;
      return disparoOriginal.apply(this, arguments);
    };
  }

  const compositorOriginal = window.runAutoComposerBar;
  window.runAutoComposerBar = function compositorMedido() {
    const generoAntes = String(estado.autoComposerGenre || '?');
    const inicio = performance.now();
    // Con un género encolado, el compás pasa por otro marco con nombre propio: así el perfilador
    // puede aislar los compases de EMPALME (--perfil=empalme).
    const hayEmpalme = Boolean(estado.autoComposerPendingGenre) && estado.autoComposerPendingGenre !== generoAntes;
    try {
      return hayEmpalme
        ? (function compositorConEmpalme(llamada, argumentosDeLaLlamada) { return compositorOriginal.apply(llamada, argumentosDeLaLlamada); })(this, arguments)
        : compositorOriginal.apply(this, arguments);
    } finally {
      const fin = performance.now();
      registro.compositor.push([+(inicio / 1000).toFixed(4), +(fin - inicio).toFixed(2), compasActual(), generoAntes, String(estado.autoComposerGenre || '?')]);
    }
  };

  try {
    new PerformanceObserver((lista) => {
      for (const tarea of lista.getEntries()) registro.tareasLargas.push([+(tarea.startTime / 1000).toFixed(4), +tarea.duration.toFixed(1)]);
    }).observe({ entryTypes: ['longtask'] });
  } catch (error) {
    registro.errores.push(`longtask: ${error.message}`);
  }

  if (Number.isFinite(volumenDeUsuario)) {
    const deslizador = document.getElementById('headerMasterVol');
    if (deslizador) {
      deslizador.value = String(volumenDeUsuario);
      deslizador.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  // Medidor de picos: ve cada muestra de la salida y manda el resumen cada ~100 ms.
  const fuenteDelMedidor = `
    class MedidorDePicos extends AudioWorkletProcessor {
      constructor() { super(); this.pico = 0; this.recortadas = 0; this.bloques = 0; }
      process(entradas) {
        const entrada = entradas[0];
        for (let canal = 0; canal < entrada.length; canal += 1) {
          const muestras = entrada[canal];
          for (let i = 0; i < muestras.length; i += 1) {
            const absoluto = Math.abs(muestras[i]);
            if (absoluto > this.pico) this.pico = absoluto;
            if (absoluto > 0.999) this.recortadas += 1;
          }
        }
        this.bloques += 1;
        if (this.bloques >= 37) {
          this.port.postMessage([currentTime, this.pico, this.recortadas]);
          this.pico = 0; this.recortadas = 0; this.bloques = 0;
        }
        return true;
      }
    }
    registerProcessor('medidor-de-picos-del-reloj', MedidorDePicos);`;
  const direccion = URL.createObjectURL(new Blob([fuenteDelMedidor], { type: 'text/javascript' }));
  return contexto.audioWorklet.addModule(direccion).then(() => {
    const medidor = new AudioWorkletNode(contexto, 'medidor-de-picos-del-reloj', { numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
    medidor.port.onmessage = (mensaje) => {
      const [tiempoDeAudio, pico, recortadas] = mensaje.data;
      registro.picos.push([+(performance.now() / 1000).toFixed(3), +tiempoDeAudio.toFixed(3), +pico.toFixed(4), recortadas,
        +Number(window.masterOutputGain?.gain?.value ?? NaN).toFixed(3), String(estado.autoComposerGenre || '?'), enTransicion() ? 1 : 0]);
    };
    window.masterOutputGain.connect(medidor);
  }).catch((error) => registro.errores.push(`medidor: ${error.message}`));
}

/**
 * Reparte el tiempo pasado DENTRO del compositor (bajo compositorMedido) entre las funciones de
 * la pila, con el perfilador de muestras de Chrome. Tiempo INCLUSIVO: una función cuenta todo lo
 * que tarda ella y lo que llama, una vez por muestra aunque sea recursiva.
 */
/** El tramo más largo de muestras seguidas sin reposo: el bloqueo del hilo, entero. [desde, hasta) */
function tramoSinReposoMasLargo(perfil) {
  const nodoPorId = new Map(perfil.nodes.map((nodo) => [nodo.id, nodo]));
  let mejor = [0, 0];
  let mejorMs = 0;
  let desde = -1;
  let acumulado = 0;
  for (let i = 0; i <= perfil.samples.length; i += 1) {
    const nombre = i < perfil.samples.length ? nodoPorId.get(perfil.samples[i]).callFrame.functionName : '(idle)';
    if (nombre === '(idle)') {
      if (desde >= 0 && acumulado > mejorMs) { mejorMs = acumulado; mejor = [desde, i]; }
      desde = -1;
      acumulado = 0;
      continue;
    }
    if (desde < 0) desde = i;
    acumulado += (perfil.timeDeltas[i + 1] ?? 0) / 1000;
  }
  return { tramo: mejor, ms: mejorMs };
}

function repartirElCompositor(perfil, marcoRaiz, tramo = null) {
  const nodoPorId = new Map(perfil.nodes.map((nodo) => [nodo.id, nodo]));
  const padrePorId = new Map();
  for (const nodo of perfil.nodes) for (const hijo of nodo.children || []) padrePorId.set(hijo, nodo.id);
  const inclusivoPorFuncion = new Map();
  const propioPorFuncion = new Map();
  let totalDentro = 0;
  const nombreDe = (marco) => `${marco.functionName || '(anónima)'} ${path.relative(RAIZ, decodeURIComponent((marco.url || '').replace(/^https?:\/\/[^/]+\//, ''))) || '?'}:${marco.lineNumber + 1}`;
  const [primera, ultima] = tramo || [0, perfil.samples.length];
  for (let i = primera; i < ultima; i += 1) {
    const milisegundos = (perfil.timeDeltas[i + 1] ?? perfil.timeDeltas[i] ?? 0) / 1000;
    const pila = [];
    for (let id = perfil.samples[i]; id !== undefined; id = padrePorId.get(id)) pila.push(nodoPorId.get(id).callFrame);
    // Sin marco raíz (--perfil=todo): todo lo que corre en el hilo, menos el reposo.
    const indiceDelCompositor = marcoRaiz ? pila.findIndex((marco) => marco.functionName === marcoRaiz) : pila.length - 1;
    if (indiceDelCompositor < 0) continue;
    if (!marcoRaiz && /^\((idle|program|garbage collector)\)$/.test(pila[0].functionName)) continue;
    totalDentro += milisegundos;
    const vistas = new Set();
    for (const marco of pila.slice(0, indiceDelCompositor)) {
      const nombre = nombreDe(marco);
      if (vistas.has(nombre)) continue;
      vistas.add(nombre);
      inclusivoPorFuncion.set(nombre, (inclusivoPorFuncion.get(nombre) || 0) + milisegundos);
    }
    if (indiceDelCompositor > 0) {
      const propio = nombreDe(pila[0]);
      propioPorFuncion.set(propio, (propioPorFuncion.get(propio) || 0) + milisegundos);
    }
  }
  // Lo que no es JS (el navegador: estilo, maquetación, pintado, recolector) sale como marco nativo.
  if (tramo) {
    for (let i = primera; i < ultima; i += 1) {
      const nombre = nodoPorId.get(perfil.samples[i]).callFrame.functionName;
      if (!/^\(.*\)$/.test(nombre)) continue;
      const milisegundos = (perfil.timeDeltas[i + 1] ?? 0) / 1000;
      propioPorFuncion.set(nombre, (propioPorFuncion.get(nombre) || 0) + milisegundos);
    }
  }
  const ordenar = (mapa) => [...mapa.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([nombre, ms]) => ({ nombre, ms: +ms.toFixed(1) }));
  return { totalDentro: +totalDentro.toFixed(1), inclusivo: ordenar(inclusivoPorFuncion), propio: ordenar(propioPorFuncion) };
}

function cuantil(valores, fraccion) {
  if (!valores.length) return NaN;
  const ordenados = [...valores].sort((a, b) => a - b);
  return ordenados[Math.min(ordenados.length - 1, Math.floor(fraccion * ordenados.length))];
}

function analizar(registro) {
  const pasos = registro.pasos.map(([reloj, rejilla, disparo, ahora, bpm, compas, genero, transicion]) => ({ reloj, rejilla, disparo, ahora, bpm, compas, genero, transicion }));
  const compositor = registro.compositor.map(([reloj, ms, compas, generoAntes, generoDespues]) => ({ reloj, ms, compas, empalme: generoAntes !== generoDespues, generoAntes, generoDespues }));
  const tareasLargas = registro.tareasLargas.map(([reloj, ms]) => ({ reloj, ms }));
  const eventos = [];

  // ¿Qué pasaba en el hilo justo antes? Un bloqueo retrasa los pasos del tick SIGUIENTE, así que
  // cuenta lo que TERMINÓ en el medio segundo anterior (o sigue en marcha: el paso del empalme).
  const terminoJustoAntes = (inicio, ms, reloj) => inicio <= reloj && reloj - (inicio + ms / 1000) < 0.5;
  const causaCercana = (reloj) => {
    const compositorCercano = compositor.filter((c) => c.ms > 20 && terminoJustoAntes(c.reloj, c.ms, reloj)).sort((a, b) => b.ms - a.ms)[0];
    if (compositorCercano) return `compositor ${compositorCercano.ms.toFixed(0)} ms${compositorCercano.empalme ? ` (empalme ${compositorCercano.generoAntes}→${compositorCercano.generoDespues})` : ''}`;
    const tarea = tareasLargas.filter((t) => terminoJustoAntes(t.reloj, t.ms, reloj)).sort((a, b) => b.ms - a.ms)[0];
    return tarea ? `tarea larga ${tarea.ms.toFixed(0)} ms` : '—';
  };

  for (let i = 0; i < pasos.length; i += 1) {
    const paso = pasos[i];
    paso.tarde = Math.max(0, paso.disparo - paso.rejilla);
    paso.margen = paso.disparo - paso.ahora;
    if (paso.tarde > 0.001) eventos.push({ tipo: 'tarde', reloj: paso.reloj, ms: paso.tarde * 1000, compas: paso.compas, genero: paso.genero, causa: causaCercana(paso.reloj) });
    if (i === 0) continue;
    const anterior = pasos[i - 1];
    const duracionEsperada = 60 / anterior.bpm / 4;
    paso.intervalo = paso.rejilla - anterior.rejilla;
    paso.salto = paso.intervalo - duracionEsperada;
    paso.separacion = paso.disparo - anterior.disparo;
    // Los cambios de BPM mueven la rejilla un poco (el stepDur se lee al empezar el tick): tolerancia 8 ms.
    if (paso.salto > 0.008) eventos.push({ tipo: 'parón', reloj: paso.reloj, ms: paso.salto * 1000, compas: paso.compas, genero: paso.genero, causa: causaCercana(paso.reloj) });
    if (paso.separacion < duracionEsperada * 0.5) eventos.push({ tipo: 'ráfaga', reloj: paso.reloj, ms: (duracionEsperada - paso.separacion) * 1000, compas: paso.compas, genero: paso.genero, causa: causaCercana(paso.reloj) });
  }

  const porGenero = {};
  for (const paso of pasos) {
    const tramo = porGenero[paso.genero] || (porGenero[paso.genero] = { pasos: 0, tarde: [], margenes: [], parones: 0, msParados: 0, rafagas: 0, bpmPedido: [], bpmSonado: [] });
    tramo.pasos += 1;
    if (paso.tarde > 0.001) tramo.tarde.push(paso.tarde * 1000);
    tramo.margenes.push(paso.margen * 1000);
    if (paso.salto > 0.008) { tramo.parones += 1; tramo.msParados += paso.salto * 1000; }
    if (Number.isFinite(paso.separacion) && paso.separacion < (60 / paso.bpm / 4) * 0.5) tramo.rafagas += 1;
    tramo.bpmPedido.push(paso.bpm);
    // El tempo que suena sale de la rejilla; sin los parones, que no son tempo sino huecos.
    if (Number.isFinite(paso.salto) && Math.abs(paso.salto) < 0.008) tramo.bpmSonado.push(60 / 4 / paso.intervalo);
  }

  const picos = registro.picos.map(([reloj, tiempoDeAudio, pico, recortadas, puerta, genero, transicion]) => ({ reloj, tiempoDeAudio, pico, recortadas, puerta, genero, transicion }));
  return { pasos, compositor, tareasLargas, eventos, porGenero, picos, disparos: registro.disparos, relojes: registro.relojes };
}

function informar(analisis, ajustes) {
  const { pasos, compositor, tareasLargas, eventos, porGenero, picos } = analisis;
  const redondeo = (valor, decimales = 0) => (Number.isFinite(valor) ? valor.toFixed(decimales) : '—');
  console.log(`\nRELOJ DEL MOTOR · ${ajustes.generos.join(' → ')} · ${ajustes.segundosPorGenero} s cada uno · CPU ×${ajustes.lentitudDeCpu}${ajustes.perfilMovil ? ' · perfil móvil' : ''}${ajustes.procesosDeEstres ? ` · estrés ${ajustes.procesosDeEstres} procesos` : ''}${Object.keys(ajustes.knobs).length ? ` · knobs ${JSON.stringify(ajustes.knobs)}` : ''}${Number.isFinite(ajustes.volumenDeUsuario) ? ` · volumen ${ajustes.volumenDeUsuario}` : ''}`);
  console.log(`  ${pasos.length} pasos · ${compositor.length} compases compuestos · ${tareasLargas.length} tareas largas\n`);

  console.log('  género          pasos  tarde(n/máx ms)  margen p5/mín ms  parones(n/ms)  ráfagas  bpm pedido→sonado');
  for (const [genero, tramo] of Object.entries(porGenero)) {
    const bpmPedido = tramo.bpmPedido.reduce((a, b) => a + b, 0) / tramo.bpmPedido.length;
    const bpmSonado = tramo.bpmSonado.length ? tramo.bpmSonado.reduce((a, b) => a + b, 0) / tramo.bpmSonado.length : NaN;
    console.log(`  ${genero.padEnd(15)} ${String(tramo.pasos).padStart(5)}  ${`${tramo.tarde.length}/${redondeo(Math.max(0, ...tramo.tarde))}`.padStart(15)}  ${`${redondeo(cuantil(tramo.margenes, 0.05))}/${redondeo(Math.min(...tramo.margenes))}`.padStart(16)}  ${`${tramo.parones}/${redondeo(tramo.msParados)}`.padStart(13)}  ${String(tramo.rafagas).padStart(7)}  ${redondeo(bpmPedido, 1)}→${redondeo(bpmSonado, 1)}`);
  }

  const duraciones = compositor.map((c) => c.ms);
  const empalmes = compositor.filter((c) => c.empalme);
  console.log(`\n  COMPOSITOR (runAutoComposerBar, dentro del tick): p50 ${redondeo(cuantil(duraciones, 0.5), 1)} ms · p95 ${redondeo(cuantil(duraciones, 0.95), 1)} ms · máx ${redondeo(Math.max(0, ...duraciones), 1)} ms`);
  for (const empalme of empalmes) console.log(`    empalme ${empalme.generoAntes}→${empalme.generoDespues} en el compás ${empalme.compas}: ${empalme.ms.toFixed(1)} ms`);
  const lentos = compositor.filter((c) => c.ms > 50).length;
  console.log(`    compases de más de 50 ms: ${lentos} de ${compositor.length}`);

  const tareas = tareasLargas.map((t) => t.ms);
  console.log(`\n  TAREAS LARGAS del hilo principal: ${tareas.length} · máx ${redondeo(Math.max(0, ...tareas))} ms · suma ${redondeo(tareas.reduce((a, b) => a + b, 0))} ms`);

  const picoMaximo = Math.max(0, ...picos.map((p) => p.pico));
  const recortadas = picos.reduce((suma, p) => suma + p.recortadas, 0);
  const picosEnTransicion = Math.max(0, ...picos.filter((p) => p.transicion).map((p) => p.pico));
  const puertaMaxima = Math.max(0, ...picos.map((p) => p.puerta).filter(Number.isFinite));
  console.log(`\n  SALIDA (masterOutputGain → tarjeta): pico ${redondeo(picoMaximo, 3)} · muestras >0,999: ${recortadas} · pico en transición ${redondeo(picosEnTransicion, 3)} · puerta máx ${redondeo(puertaMaxima, 2)}`);

  const relojes = analisis.relojes || [];
  if (relojes.length > 2) {
    const [paredInicio, audioInicio] = relojes[0];
    const [paredFin, audioFin, eventosDeHueco, duracionDeHuecos] = relojes[relojes.length - 1];
    let peorSegundo = Infinity;
    for (let i = 1; i < relojes.length; i += 1) {
      const ritmo = (relojes[i][1] - relojes[i - 1][1]) / (relojes[i][0] - relojes[i - 1][0]);
      if (ritmo < peorSegundo) peorSegundo = ritmo;
    }
    const ritmoMedio = (audioFin - audioInicio) / (paredFin - paredInicio);
    console.log(`\n  RELOJ DE AUDIO / PARED: ${(ritmoMedio * 100).toFixed(1)} % de media · peor segundo ${(peorSegundo * 100).toFixed(1)} %${eventosDeHueco === null ? ' · playoutStats no disponible' : ` · huecos de reproducción: ${eventosDeHueco} (${(duracionDeHuecos * 1000).toFixed(0)} ms)`}`);
  }

  const disparos = analisis.disparos || {};
  if (Object.keys(disparos).length) {
    console.log('\n  DISPAROS MELÓDICOS por pista:');
    for (const [genero, porPista] of Object.entries(disparos)) {
      console.log(`    ${genero.padEnd(13)} ${Object.entries(porPista).sort((a, b) => b[1] - a[1]).map(([pista, cuantos]) => `${pista} ${cuantos}`).join(' · ')}`);
    }
  }

  const peores = [...eventos].sort((a, b) => b.ms - a.ms).slice(0, 12);
  if (peores.length) {
    console.log('\n  LOS PEORES MOMENTOS:');
    for (const evento of peores) console.log(`    ${evento.tipo.padEnd(7)} ${evento.ms.toFixed(0).padStart(5)} ms · compás ${String(evento.compas).padStart(4)} · ${evento.genero.padEnd(13)} · antes: ${evento.causa}`);
  }

  const totalTarde = eventos.filter((e) => e.tipo === 'tarde').length;
  const totalParones = eventos.filter((e) => e.tipo === 'parón').length;
  const totalRafagas = eventos.filter((e) => e.tipo === 'ráfaga').length;
  const conCompositor = eventos.filter((e) => e.causa.startsWith('compositor')).length;
  console.log(`\n  VEREDICTO: ${totalTarde} pasos tarde, ${totalParones} parones, ${totalRafagas} ráfagas${eventos.length ? ` — ${conCompositor} de ${eventos.length} justo después del compositor` : ''}${recortadas ? ` · ${recortadas} muestras recortadas en la salida` : ''}.`);
}

const procesosDeEstres = [];
process.on('exit', () => { for (const proceso of procesosDeEstres) proceso.kill(); });

(async () => {
  const servidor = await servirElProyecto();
  const puerto = servidor.address().port;
  const navegador = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: 'new',
    protocolTimeout: 0,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  try {
    const pagina = await navegador.newPage();
    if (PERFIL_MOVIL) {
      await pagina.emulate({
        userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Mobile Safari/537.36',
        viewport: { width: 412, height: 915, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true },
      });
    }
    if (LENTITUD_DE_CPU > 1) {
      const sesion = await pagina.target().createCDPSession();
      await sesion.send('Emulation.setCPUThrottlingRate', { rate: LENTITUD_DE_CPU });
    }
    if (Object.keys(KNOBS).length) await pagina.evaluateOnNewDocument((knobs) => { Object.assign(window, knobs); }, KNOBS);
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 120000 });
    await new Promise((listo) => setTimeout(listo, 3500));
    await pagina.evaluate((primerGenero) => {
      document.getElementById('playBtn')?.click();
      window.setAutoComposerEnabled?.(true);
      window.setAutoComposerGenre(primerGenero, { apply: true });
    }, GENEROS[0]);
    await new Promise((listo) => setTimeout(listo, 1500));
    await pagina.evaluate(instrumentarLaPagina, VOLUMEN_DE_USUARIO);
    for (let indice = 0; indice < PROCESOS_DE_ESTRES; indice += 1) {
      procesosDeEstres.push(spawn(process.execPath, ['-e', 'for(;;){}'], { stdio: 'ignore' }));
    }
    let sesionDelPerfilador = null;
    if (CON_PERFILADOR) {
      sesionDelPerfilador = await pagina.target().createCDPSession();
      await sesionDelPerfilador.send('Profiler.enable');
      await sesionDelPerfilador.send('Profiler.setSamplingInterval', { interval: 500 });
      await sesionDelPerfilador.send('Profiler.start');
    }

    for (let indice = 0; indice < GENEROS.length; indice += 1) {
      if (indice > 0) {
        await pagina.evaluate((genero) => {
          const selector = document.getElementById('autoComposerGenre');
          if (selector && [...selector.options].some((opcion) => opcion.value === genero)) {
            selector.value = genero;
            selector.dispatchEvent(new Event('change', { bubbles: true }));
          } else {
            window.setAutoComposerGenre(genero, { mode: 'manual' });
          }
        }, GENEROS[indice]);
      }
      process.stdout.write(`  ${GENEROS[indice]}… `);
      await new Promise((listo) => setTimeout(listo, SEGUNDOS_POR_GENERO * 1000));
    }
    process.stdout.write('\n');

    const registro = await pagina.evaluate(() => window.__reloj);
    let reparto = null;
    if (sesionDelPerfilador) {
      const { profile: perfil } = await sesionDelPerfilador.send('Profiler.stop');
      if (argumentos.perfil === 'peor') {
        const { tramo, ms } = tramoSinReposoMasLargo(perfil);
        reparto = { ...repartirElCompositor(perfil, null, tramo), tramoMs: +ms.toFixed(1) };
      } else {
        const marcoRaiz = { empalme: 'compositorConEmpalme', todo: null }[argumentos.perfil];
        reparto = repartirElCompositor(perfil, marcoRaiz === undefined ? 'compositorMedido' : marcoRaiz);
      }
    }
    for (const error of registro.errores) console.warn(`  aviso: ${error}`);
    const analisis = analizar(registro);
    const ajustes = { generos: GENEROS, segundosPorGenero: SEGUNDOS_POR_GENERO, lentitudDeCpu: LENTITUD_DE_CPU, perfilMovil: PERFIL_MOVIL, volumenDeUsuario: VOLUMEN_DE_USUARIO, knobs: KNOBS, procesosDeEstres: PROCESOS_DE_ESTRES };
    informar(analisis, ajustes);
    if (reparto) {
      console.log(reparto.tramoMs
        ? `  EL BLOQUEO MÁS LARGO del hilo (${reparto.tramoMs} ms sin reposo), tiempo inclusivo:`
        : `  DENTRO DEL COMPOSITOR (perfilador, ${reparto.totalDentro} ms en total), tiempo inclusivo:`);
      for (const { nombre, ms } of reparto.inclusivo) console.log(`    ${String(ms).padStart(8)} ms  ${nombre}`);
      console.log('  … y dónde se quema (tiempo propio):');
      for (const { nombre, ms } of reparto.propio.slice(0, 15)) console.log(`    ${String(ms).padStart(8)} ms  ${nombre}`);
      console.log('');
    }
    fs.mkdirSync(path.dirname(ARCHIVO_DE_SALIDA), { recursive: true });
    fs.writeFileSync(ARCHIVO_DE_SALIDA, JSON.stringify({ ajustes, reparto, disparos: analisis.disparos, eventos: analisis.eventos, compositor: analisis.compositor, tareasLargas: analisis.tareasLargas, picos: analisis.picos }, null, 1));
    console.log(`  datos: ${path.relative(process.cwd(), ARCHIVO_DE_SALIDA)}\n`);
  } finally {
    for (const proceso of procesosDeEstres) proceso.kill();
    await navegador.close();
    servidor.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
