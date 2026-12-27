#!/usr/bin/env node
/**
 * OÍDO · SONDA — ¿lo que acabo de cambiar SUENA? En un minuto, sin renderizar audio.
 * ============================================================================
 * POR QUÉ EXISTE (2026-09-16, el usuario: "esto de las mediciones son un rollo y nos limita el
 * avanzar"). Ese día se perdieron DOS tandas de 20 minutos midiendo cosas que no sonaban:
 *   · el golpe FM del proceso de techno lo tapaba la tabla de timbre por cara (el sorteo decía
 *     fm-golpe-oscuro y el canal tocaba dark-chord);
 *   · el pan por nota se midió en tramos donde el plan de capas tenía la pista APAGADA.
 * Un A/B de audio contesta "¿suena mejor?". Antes hay que contestar "¿suena?", y eso no necesita
 * sintetizar nada: basta con escuchar los DISPAROS.
 *
 * QUÉ HACE: carga la app una vez, arranca el transporte real (sin él los generadores no escriben),
 * fija el género y la cara, SALTA a la sección pedida y reproduce unos segundos en directo con
 * `triggerInstrumentOneShotAt` interceptado. Por cada pista cuenta disparos, qué timbre sonó y la
 * dispersión del paneo. Si hay varias ramas de knobs, las pasa una detrás de otra EN LA MISMA
 * página (recomponiendo los clips entre ramas), así que una comparación son segundos.
 *
 * Lo que NO hace: juzgar si suena mejor. Para eso, la tanda de audio o el oído del usuario.
 *
 * Uso:
 *   npm run oido:sonda -- --genero=techno --cara=peaktime --seccion=peak \
 *     --ramas='{"antes":{"PAN_POR_NOTA":false},"ahora":{}}' \
 *     --mirar='window.ProcesoDeTechno.estadisticas'
 * Opciones: --tiempos (desfase de cada pista contra la rejilla, por vía) · --segundos (8 por rama) · --cancion=N · --mirar='<js>' (se evalúa al acabar cada rama)
 *           --origen (archivo:línea de cada disparo) · --espiar-fader=pista · --json (para tanda.js)
 *           --repetir (ignora el registro y mide otra vez)
 *           --niveles (nivel REAL por canal y del máster, en dB, con analizadores). Límites medidos:
 *             el máster se lee ANTES del limitador (su pico puede pasar de 0 dB); el bombo sale por su
 *             canal y el resto de la batería puede no verse; alguna pista melódica con ruta propia
 *             (p. ej. el pad en algunos bancos) puede no aparecer. Un canal ausente NO es un canal mudo:
 *             para eso, los disparos de arriba.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const { esperarTurno, registrar, buscarEnRegistro } = require('./comun');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const valorDeArgumento = (nombre, porDefecto) => {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const GENERO = valorDeArgumento('genero', 'techno');
const CARA = valorDeArgumento('cara', '');
const SECCION = valorDeArgumento('seccion', 'peak');
// --tiempos: cuánto se aparta cada pista de la rejilla y por qué vía (humanizador, rejilla de groove, agógica).
const CON_TIEMPOS = process.argv.includes('--tiempos');
const SEGUNDOS = Math.max(3, Number(valorDeArgumento('segundos', '8')) || 8);
// Canción fija por defecto: con el contador libre, cada rama podía tocar otra canción de la cara.
const NUMERO_DE_CANCION = valorDeArgumento('cancion', '3');
const CODIGO_MIRAR = valorDeArgumento('mirar', '');
// --preludio='<js>' o --preludio-archivo=ruta: código que se ejecuta ANTES del play (2026-09-18).
// `--mirar` corre al FINAL y los knobs solo ponen VALORES, así que no había forma de instalar un
// espía —envolver un array en Proxy, apuntar quién escribe un patrón— antes de que el motor
// empiece a escribir. Cazar al que PISA una decisión necesita estar puesto desde el principio:
// sin esto, dos hipótesis sobre quién reescribía la batería de reggae se probaron a ciegas y las
// dos fallaron. El archivo es lo cómodo para espías largos, que no caben decentemente en un CLI.
const RUTA_PRELUDIO = valorDeArgumento('preludio-archivo', '');
const CODIGO_PRELUDIO = RUTA_PRELUDIO
  ? fs.readFileSync(path.resolve(RAIZ, RUTA_PRELUDIO), 'utf8')
  : valorDeArgumento('preludio', '');
const SEMILLA = Number(valorDeArgumento('semilla', '7')) || 7;
const CON_ORIGEN = process.argv.includes('--origen');
// --espiar-fader=pista: anota QUIÉN baja el volumen de esa pista a casi cero (archivo:línea). Así se
// cazan las "tres autoridades" que dejan una capa muda sin que ningún guardián lo cuente.
const PISTA_ESPIADA = valorDeArgumento('espiar-fader', '');
const CON_NIVELES = process.argv.includes('--niveles');   // nivel REAL por canal (dB) medido con analizadores   // imprime por qué ruta de código sonó cada pista
let RAMAS;
try { RAMAS = JSON.parse(valorDeArgumento('ramas', '{"actual":{}}')); } catch (error) {
  console.error('--ramas no es JSON válido'); process.exit(1);
}

const TIPOS_MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.ogg': 'audio/ogg' };

function arrancarServidor() {
  return new Promise((resolver) => {
    const servidor = http.createServer((peticion, respuesta) => {
      let rutaRelativa = decodeURIComponent(peticion.url.split('?')[0]);
      if (rutaRelativa === '/') rutaRelativa = '/index.html';
      const fichero = path.join(RAIZ, rutaRelativa);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) {
        respuesta.writeHead(404); respuesta.end(); return;
      }
      respuesta.writeHead(200, { 'Content-Type': TIPOS_MIME[path.extname(fichero)] || 'application/octet-stream' });
      fs.createReadStream(fichero).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolver(servidor));
  });
}

async function medirConNavegador() {
  const servidor = await arrancarServidor();
  const navegador = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    // VENTANA DE ESCRITORIO (2026-09-24, paridad con el motor de Node): sin esto Chrome abre a 800×600
    // y applyMobileCleanGainStaging (innerWidth ≤ 980) aplicaba la mezcla de MÓVIL — máster 0,72,
    // menos compresión y fuzz, buses recortados —: todo render y toda sonda medían la mezcla del
    // teléfono, no la del ordenador donde escucha el usuario.
    defaultViewport: { width: 1440, height: 900 },
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  try {
    // UNA PÁGINA POR RAMA, EN PARALELO (2026-09-16). Con todas las ramas en la misma página, la
    // segunda y siguientes caían fuera de la sección (el transporte seguía corriendo y ni stop+play lo
    // devolvía limpio al compás 0): un control negativo salió "distinto" por no haber medido nada.
    // La primera rama de una página siempre cayó bien, así que cada rama ES la primera de su página.
    // Knobs puestos ANTES de cargar (como renderizar.js): ningún módulo arranca con el valor viejo.
    async function medirRama(nombreDeRama, knobs) {
      // Contexto AISLADO por rama: las páginas de un mismo contexto comparten localStorage, donde vive el
      // contador de canciones — cada rama abría la canción siguiente y dos ramas iguales sonaban distinto.
      const contexto = typeof navegador.createBrowserContext === 'function'
        ? await navegador.createBrowserContext() : await navegador.createIncognitoBrowserContext();
      const pagina = await contexto.newPage();
      // Misma semilla en todas las ramas (mismo PRNG que renderizar.js): sin ella cada página sorteaba su
      // canción —otro pad, otro timbre— y dos ramas IDÉNTICAS salían a distancia 10 (control negativo roto).
      await pagina.evaluateOnNewDocument((knobsDeRama, semilla) => {
        let estadoPrng = (Number(semilla) >>> 0) || 1;
        Math.random = function () {
          estadoPrng = (estadoPrng + 0x6D2B79F5) >>> 0;
          let mezcla = estadoPrng;
          mezcla = Math.imul(mezcla ^ (mezcla >>> 15), mezcla | 1);
          mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
          return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
        };
        for (const [clave, valor] of Object.entries(knobsDeRama || {})) window[clave] = valor;
      }, knobs, SEMILLA);
      pagina.on('pageerror', (error) => console.error('  [página]', error.message));
      // TIMBRE PEDIDO ≠ TIMBRE QUE SUENA (2026-09-16). La sonda anota el instrumentId que se pide, pero
      // resolveInstrumentId puede darlo por desconocido y caer a 'lead': así sonó el proceso de techno con
      // una sierra durante horas sin que la sonda lo viera. Se escucha la consola y se informa.
      const avisosDeTimbre = new Set();
      pagina.on('console', (mensaje) => {
        const texto = mensaje.text();
        if (/desconocido|fallback/i.test(texto) && /instrument/i.test(texto)) avisosDeTimbre.add(texto.replace(/^\[[^\]]+\]\s*/, ''));
        // Expulsiones de la caché de bancos (presupuesto en megas): si un banco sale MIENTRAS su pista suena,
        // el instrumento cae al sinte — la sonda lo enseña al lado de los disparos para cruzarlo.
        if (/Expulsado por memoria/.test(texto)) avisosDeTimbre.add('(info) ' + texto.replace(/^\[[^\]]+\]\s*/, ''));
      });
      await pagina.goto(`http://127.0.0.1:${servidor.address().port}/index.html`, { waitUntil: 'networkidle2', timeout: 90000 });
      await new Promise((resolver) => setTimeout(resolver, 2500));

      // Intercepta los disparos de esta página.
      await pagina.evaluate(() => {
        window.__sondaDisparos = [];
        const original = window.triggerInstrumentOneShotAt;
        if (typeof original !== 'function') { window.__sondaSinGancho = true; return; }
        window.triggerInstrumentOneShotAt = function (midi, tiempo, duracion, velocidad, opciones) {
          try {
            window.__sondaDisparos.push({ pista: String((opciones && opciones.trackId) || '?'),
              timbre: String((opciones && opciones.instrumentId) || '?'),
              pan: Number(opciones && opciones.trackPan) || 0, fase: String(window.state.autoComposerMacroPhase || ''),
              // DESFASE CONTRA LA REJILLA (2026-09-23, "suena desordenado, como ralentizado"): cuánto se
              // movió la nota respecto a su paso y por qué vía; lo calcula ya track-step-trigger.
              desfaseMs: Number(opciones && opciones.desfaseRejillaMs),
              componentesMs: (opciones && opciones.componentesTiempoMs) || null,
              // ORIGEN del disparo (archivo:línea del llamador): dice POR QUÉ RUTA sonó una nota.
              origen: String((new Error().stack || '').split('\n')[2] || '').replace(/^.*\/(src\/[^)]+?):(\d+):\d+\)?$/, '$1:$2').trim() });
          } catch (error) { /* la sonda nunca rompe el directo */ }
          return original.apply(this, arguments);
        };
      });
      // EL GÉNERO SE FIJA ANTES DEL PLAY y con el mismo setter que el export (2026-09-16: fijándolo
      // después, el AutoDJ arrancaba con su propio sorteo y una pasada salió en orquestal con la
      // cara "adagio" — y la sonda informó igual, de otro género).
      await pagina.evaluate((genero, codigoPreludio) => {
        const estado = window.state;
        estado.autoComposerGenreManualLock = true; estado.autoComposerLockedGenre = genero;
        try { window.setAutoComposerGenre?.(genero, { apply: 'immediate' }); } catch (error) { /* se comprueba abajo */ }
        // El PRELUDIO entra con el género ya fijado y el transporte aún parado: es la única
        // ventana en la que un espía ve la PRIMERA escritura de cada cosa.
        if (codigoPreludio) {
          try { (0, eval)(codigoPreludio); } catch (error) { window.__errorPreludio = String(error && error.message || error); }
        }
        document.getElementById('playBtn')?.click();
      }, GENERO, CODIGO_PRELUDIO);
      await new Promise((resolver) => setTimeout(resolver, 800));
      await pagina.evaluate(() => { if (!window.state.autoComposerEnabled) document.getElementById('autoDjHeaderBtn')?.click(); });

      const informe = await pagina.evaluate(async (genero, cara, seccion, segundos, numeroDeCancion, knobsDeRama, codigoMirar, pistaEspiada, conNiveles) => {
          const dormir = (milisegundos) => new Promise((resolver) => setTimeout(resolver, milisegundos));
          const estado = window.state;
          // Deshacer los knobs de la rama anterior antes de poner los de esta.
          for (const clave of (window.__sondaKnobsPuestos || [])) delete window[clave];
          for (const [clave, valor] of Object.entries(knobsDeRama || {})) window[clave] = valor;
          window.__sondaKnobsPuestos = Object.keys(knobsDeRama || {});
          estado.autoComposerGenreManualLock = true; estado.autoComposerLockedGenre = genero;
          // GÉNEROS VIRTUALES (sueño/órbita/palimpsesto-hard): el setter los reescribe al género
          // padre y enciende un flag, así que state.autoComposerGenre NUNCA dice 'sueno'. Sin esto
          // la espera agotaba sus 40 intentos y la rama se descartaba como "sonó ingravidez".
          const generoEfectivo = () => {
            const base = String(estado.autoComposerGenre || '').toLowerCase();
            if (base === 'ingravidez' && estado.autoComposerSuenoMode) return 'sueno';
            if (base === 'ingravidez' && estado.autoComposerOrbitaMode) return 'orbita';
            if (base === 'palimpsesto' && estado.autoComposerPalimpsestoDuro) return 'palimpsesto-hard';
            return base;
          };
          for (let intento = 0; intento < 40 && generoEfectivo() !== genero; intento += 1) {
            if (intento % 8 === 0) { try { window.setAutoComposerGenre?.(genero, { apply: 'immediate' }); } catch (error) { /* reintenta */ } }
            await dormir(250);
          }
          if (numeroDeCancion !== '') estado.autoComposerSongCounter = Number(numeroDeCancion) || 0;
          // La cara se fija DESPUÉS de que el género cuaje y se comprueba: en la primera versión la
          // primera rama salió con una cara de otro género (el cambio de género aún no había llegado).
          if (cara) { if (typeof window.forceSongRecipe === 'function') window.forceSongRecipe(cara); else window.__forceSongRecipe = cara; }
          for (let intento = 0; intento < 6; intento += 1) {
            try { window.rerollAutoComposerSongVariation?.(genero); } catch (error) { /* seguir */ }
            await dormir(500);
            if (!cara || String((estado.autoComposerSongRecipe || {}).name || '') === cara) break;
          }
          if (pistaEspiada && estado.channels && estado.channels[pistaEspiada] && !estado.channels[pistaEspiada].__espiado) {
            const canal = estado.channels[pistaEspiada];
            let volumen = canal.volume;
            window.__espiaFader = [];
            Object.defineProperty(canal, 'volume', { configurable: true, enumerable: true,
              get() { return volumen; },
              set(valor) {
                if (Number(valor) <= 0.05 && Number(volumen) > 0.05) {
                  window.__espiaFader.push(String(new Error().stack || '').split('\n').slice(2, 5)
                    .map((linea) => linea.replace(/^.*\/(src\/[^)]+?):(\d+):\d+\)?$/, '$1:$2').trim()).join(' < '));
                }
                volumen = valor;
              } });
            canal.__espiado = true;
          }
          // SALTAR a la sección con el mismo mando que usa el directo ("dame el drop"): adelanta la
          // canción hasta que la sección empiece en la próxima frontera de frase.
          // ESPERAR A QUE EL PLAN SE ASIENTE (2026-09-25). Recién arrancada, la canción lleva la forma
          // genérica (intro·groove·build·peak) y la cara pone la suya un momento después: en rock garage
          // pasaba a groove·break·final·outro y el salto, calculado sobre el plan viejo, caía en el break.
          const firmaDelPlan = () => ((window.PlanDeCancion?.actual?.() || {}).segmentos || []).map((s) => `${s.key}${s.desde}-${s.hasta}`).join('|');
          let firmaAnterior = firmaDelPlan();
          for (let lecturasIguales = 0, intento = 0; lecturasIguales < 6 && intento < 60; intento += 1) {
            await dormir(250);
            const firmaAhora = firmaDelPlan();
            lecturasIguales = (firmaAhora && firmaAhora === firmaAnterior) ? lecturasIguales + 1 : 0;
            firmaAnterior = firmaAhora;
          }
          const plan = window.PlanDeCancion?.actual?.();
          const segmentosDelPlan = plan && Array.isArray(plan.segmentos) ? plan.segmentos : [];
          // CADA FORMA NOMBRA SUS SECCIONES (2026-09-25, rock daba «NO sonó la sección pedida» con
          // cualquier --seccion). La cara garage de rock va groove·break·final·outro: su clímax se llama
          // `final`, no `peak`. La sonda buscaba el nombre exacto, no saltaba y esperaba en vano. Si la
          // forma no tiene la sección pedida, se toma su equivalente y el informe lo dice.
          const EQUIVALENTES = {
            peak: ['drop', 'final', 'chorus'], drop: ['peak', 'final', 'chorus'], final: ['peak', 'drop', 'chorus'],
            chorus: ['peak', 'final', 'drop'], groove: ['verse'], verse: ['groove'],
          };
          const clavesDelPlan = segmentosDelPlan.map((s) => s.key);
          const seccionPedida = seccion;
          if (clavesDelPlan.length && !clavesDelPlan.includes(seccion)) {
            const equivalente = (EQUIVALENTES[seccion] || []).find((clave) => clavesDelPlan.includes(clave));
            if (equivalente) seccion = equivalente;
          }
          const segmento = segmentosDelPlan.find((s) => s.key === seccion) || null;
          if (segmento && typeof window.PlanDeCancion.barActual === 'function') {
            const objetivo = Math.ceil((window.PlanDeCancion.barActual() + 2) / 4) * 4 + 4;
            let delta = segmento.desde - objetivo;
            // Si la sección ya pasó en esta vuelta de canción, se salta a la de la vuelta SIGUIENTE (con
            // ramas seguidas en la misma página, la segunda rama caía en el break de largo).
            // El largo es el del PLAN (su último compás), no el ciclo del compositor: en rock garage el
            // plan dura 56 compases y el ciclo dice 96, y la vuelta siguiente caía 40 compases tarde.
            const finDelPlan = Math.max(0, ...segmentosDelPlan.map((s) => Number(s.hasta) || 0));
            const inicioDelPlan = segmentosDelPlan.length ? Number(segmentosDelPlan[0].desde) || 1 : 1;
            const largoDeCancion = (finDelPlan ? finDelPlan - inicioDelPlan + 1 : 0) || Number(estado.autoComposerEffectiveCycleBars) || 0;
            if (delta <= 0 && largoDeCancion > 0) delta += largoDeCancion * Math.ceil((1 - delta) / largoDeCancion);
            if (delta > 0) estado.autoComposerDesplazamientoDeCancion = (Number(estado.autoComposerDesplazamientoDeCancion) || 0) + delta;
          }
          for (let espera = 0; espera < 160 && String(estado.autoComposerMacroPhase || '') !== seccion; espera += 1) await dormir(250);
          // CUATRO COMPASES DE ASENTADO tras el salto. Dos razones, las dos medidas el 2026-09-16:
          //  · el barrido rellena como mucho unos pocos clips por compás (AUTODJ_MAX_FILL_PER_SWEEP);
          //  · la respiración sube un fader como mucho 9 dB por compás (RESPIRACION_SALTO_MAX_DB): una capa
          //    apagada en el intro necesita 3-4 compases para llegar a su nivel del peak. Con 2 compases la
          //    sonda acusó al proceso de estar MUDO en el clímax, y era solo la rampa del salto.
          // El salto se hace para caer 4 compases ANTES de la sección, así la ventana cae dentro de ella.
          await dormir(4 * 4 * (60 / Math.max(40, Number(estado.bpm) || 120)) * 1000);
          // Recomponer lo gestionado con los knobs de ESTA rama.
          for (const clip of (window.arrangementState?.clips || []).filter((c) => c && c.__autoDjManaged)) {
            try { window.refreshAutoDjManagedClipMidi(clip); } catch (error) { /* tolerar */ }
          }
          await dormir(1500);
          window.__sondaDisparos.length = 0;
          const granosAntes = window.Granular?.estado?.().granos || 0;
          // NIVELES REALES (2026-09-16, --niveles): un AnalyserNode a la salida de cada canal (tras fader,
          // sidechain, insert, filtro y paneo) y otro en el máster. Mide lo que SUENA, no lo que dicen los
          // parámetros: el fader es una de cinco autoridades, y la sonda de disparos no ve ninguna.
          const medidores = [];
          if (conNiveles && window.audioCtx) {
            const contextoDeAudio = window.audioCtx;
            for (const [pista, canal] of Object.entries(window.channels || {})) {
              if (!canal || !canal.pdcDelay) continue;
              const analizador = contextoDeAudio.createAnalyser(); analizador.fftSize = 2048;
              try { canal.pdcDelay.connect(analizador); medidores.push({ pista, analizador, suma: 0, lecturas: 0, pico: 0 }); } catch (error) { /* canal sin salida */ }
            }
  // Las voces MELÓDICAS no pasan por window.channels: cada pista tiene su canal propio creado por
            // trigger-one-shot (getCanalMelodicoDePista), cuyo último nodo es el filtro. Sin esto, la primera
            // versión solo medía el bombo.
            const melodicos = typeof window.canalesMelodicosActivos === 'function' ? window.canalesMelodicosActivos() : {};
            for (const [pista, canal] of Object.entries(melodicos)) {
              if (!canal || !canal.filter || medidores.some((medidor) => medidor.pista === pista)) continue;
              const analizador = contextoDeAudio.createAnalyser(); analizador.fftSize = 2048;
              try { canal.filter.connect(analizador); medidores.push({ pista, analizador, suma: 0, lecturas: 0, pico: 0 }); } catch (error) { /* sin salida */ }
            }
            if (window.masterBus) {
              const analizador = contextoDeAudio.createAnalyser(); analizador.fftSize = 2048;
              try { window.masterBus.connect(analizador); medidores.push({ pista: '__máster', analizador, suma: 0, lecturas: 0, pico: 0 }); } catch (error) { /* sin máster */ }
            }
          }
          const muestras = new Float32Array(2048);
          const finDeVentana = Date.now() + segundos * 1000;
          while (Date.now() < finDeVentana) {
            await dormir(medidores.length ? 120 : Math.max(50, finDeVentana - Date.now()));
            for (const medidor of medidores) {
              medidor.analizador.getFloatTimeDomainData(muestras);
              let energia = 0; let pico = 0;
              for (const valor of muestras) { energia += valor * valor; pico = Math.max(pico, Math.abs(valor)); }
              medidor.suma += energia / muestras.length; medidor.lecturas += 1; medidor.pico = Math.max(medidor.pico, pico);
            }
          }
          const niveles = {};
          for (const medidor of medidores) {
            try { medidor.analizador.disconnect(); } catch (error) { /* ya suelto */ }
            const rms = Math.sqrt(medidor.suma / Math.max(1, medidor.lecturas));
            if (rms > 1e-5 || medidor.pista === '__máster') {
              niveles[medidor.pista] = { rmsDb: Math.round(200 * Math.log10(Math.max(1e-6, rms))) / 10, picoDb: Math.round(200 * Math.log10(Math.max(1e-6, medidor.pico))) / 10 };
            }
          }
          const todosLosDisparos = window.__sondaDisparos.slice();
          // Solo cuenta lo que sonó DENTRO de la sección pedida: si la ventana se pasa de largo, lo de
          // la sección siguiente no puede colarse en el informe.
          const disparos = todosLosDisparos.filter((disparo) => disparo.fase === seccion);
          const fuera = todosLosDisparos.length - disparos.length;
          const porPista = {};
          for (const disparo of disparos) {
            const fila = porPista[disparo.pista] || (porPista[disparo.pista] = { disparos: 0, timbres: {}, panMin: 1, panMax: -1, origenes: {}, desfases: [], porVia: { humanizador: 0, rejilla: 0, agogica: 0 } });
            if (Number.isFinite(disparo.desfaseMs)) {
              fila.desfases.push(disparo.desfaseMs);
              for (const via of Object.keys(fila.porVia)) fila.porVia[via] += Math.abs(Number(disparo.componentesMs && disparo.componentesMs[via]) || 0);
            }
            fila.disparos += 1;
            fila.origenes[disparo.origen] = (fila.origenes[disparo.origen] || 0) + 1;
            fila.timbres[disparo.timbre] = (fila.timbres[disparo.timbre] || 0) + 1;
            fila.panMin = Math.min(fila.panMin, disparo.pan); fila.panMax = Math.max(fila.panMax, disparo.pan);
          }
          let mirado = null;
          if (codigoMirar) {
            try { mirado = JSON.parse(JSON.stringify((0, eval)(codigoMirar) ?? null)); } catch (error) { mirado = { error: String(error.message || error) }; }
          }
          const carasDelGenero = typeof window.recetasDelGenero === 'function' ? window.recetasDelGenero(genero) : null;
          const caraQueSono = (estado.autoComposerSongRecipe || {}).name || '?';
          return {
            generoQueSono: generoEfectivo(),
            caraAjena: Array.isArray(carasDelGenero) && carasDelGenero.length > 0 && !carasDelGenero.includes(caraQueSono),
            cara: caraQueSono,
            fases: [...new Set(todosLosDisparos.map((disparo) => disparo.fase))], fuera,
            seccionOida: seccion, seccionPedida, seccionesDelPlan: clavesDelPlan,
            sinGancho: !!window.__sondaSinGancho,
            granos: (window.Granular?.estado?.().granos || 0) - granosAntes,
            porPista, mirado, niveles, espiaFader: window.__espiaFader ? [...new Set(window.__espiaFader)].slice(0, 6) : null,
          };
        }, GENERO, CARA, SECCION, SEGUNDOS, NUMERO_DE_CANCION, knobs, CODIGO_MIRAR, PISTA_ESPIADA, CON_NIVELES);
        informe.avisosDeTimbre = [...avisosDeTimbre];
        await contexto.close();
        return [nombreDeRama, informe];
    }
    const PARALELO = Math.max(1, Math.min(4, Number(valorDeArgumento('paralelo', '3')) || 3));
    const pendientes = Object.entries(RAMAS);
    const resultados = new Map();
    await Promise.all(Array.from({ length: Math.min(PARALELO, pendientes.length) }, async () => {
      while (pendientes.length) {
        const [nombreDeRama, knobs] = pendientes.shift();
        const [nombre, informe] = await medirRama(nombreDeRama, knobs);
        resultados.set(nombre, informe);
      }
    }));
    return Object.keys(RAMAS).map((nombre) => [nombre, resultados.get(nombre)]);
  } finally {
    await navegador.close();
    servidor.close();
  }
}

(async () => {
  const inicio = Date.now();
  // REGISTRO (comun.js): la misma pregunta sobre el mismo código ya contestada no se vuelve a medir.
  const argumentosDeLaPregunta = process.argv.slice(2);
  const previa = process.argv.includes('--repetir') ? null : buscarEnRegistro('sonda', argumentosDeLaPregunta);
  let informes;
  if (previa && Array.isArray(previa.resultado && previa.resultado.informes)) {
    informes = previa.resultado.informes;
    if (!process.argv.includes('--json')) {
      console.log(`(del registro: misma pregunta sobre este mismo código, ${previa.fecha.slice(0, 16).replace('T', ' ')} · commit ${previa.commit} — --repetir para medir otra vez)`);
    }
  } else {
    await esperarTurno(`sonda ${GENERO}/${SECCION} × ${Object.keys(RAMAS).length} ramas`);
    informes = await medirConNavegador();
    registrar('sonda', argumentosDeLaPregunta, { informes });
  }
  {
    if (process.argv.includes('--json')) {
      console.log(JSON.stringify(Object.fromEntries(informes)));
      return;
    }
    console.log(`\nSONDA · ${GENERO}${CARA ? ` · cara ${CARA}` : ''} · sección ${SECCION} · ${SEGUNDOS}s por rama\n`);
    for (const [nombreDeRama, informe] of informes) {
      console.log(`■ ${nombreDeRama}  (cara ${informe.cara} · fases oídas: ${informe.fases.join(',') || 'ninguna'} · granos ${informe.granos})`);
      if (informe.generoQueSono.toLowerCase() !== GENERO.toLowerCase() || informe.caraAjena || (CARA && informe.cara !== CARA)) {
        console.log(`  ✗ RAMA INVÁLIDA: sonó ${informe.generoQueSono} / cara ${informe.cara}, no ${GENERO}${CARA ? ` / ${CARA}` : ''}. No se informa nada de ella.\n`);
        continue;
      }
      for (const aviso of informe.avisosDeTimbre || []) {
        console.log(/^\(info\)/.test(aviso) ? `  · ${aviso.slice(7)}` : `  ✗ TIMBRE QUE NO SUENA COMO SE PIDE: ${aviso}`);
      }
      if (informe.sinGancho) console.log('  ⚠ triggerInstrumentOneShotAt no es global: la sonda no ve disparos');
      const seccionOida = informe.seccionOida || SECCION;
      if (seccionOida !== SECCION) console.log(`  · esta forma no tiene «${SECCION}»: se oye su equivalente «${seccionOida}» (secciones: ${(informe.seccionesDelPlan || []).join('·')})`);
      const noExiste = (informe.seccionesDelPlan || []).length && !informe.seccionesDelPlan.includes(seccionOida);
      if (noExiste) console.log(`  ✗ esta forma NO TIENE «${SECCION}» ni equivalente (secciones: ${informe.seccionesDelPlan.join('·')}): pide una de esas`);
      else if (informe.fases.length && !informe.fases.includes(seccionOida)) console.log(`  ✗ NO sonó la sección pedida (${seccionOida}; la forma tiene ${(informe.seccionesDelPlan || []).join('·') || '?'}): no hay nada que informar de esta rama`);
      else if (informe.fuera) console.log(`  (${informe.fuera} disparos fuera de ${seccionOida} descartados)`);
      const pistas = Object.entries(informe.porPista).sort((a, b) => b[1].disparos - a[1].disparos);
      if (!pistas.length) console.log('  ⚠ CERO disparos melódicos');
      for (const [pista, fila] of pistas) {
        const timbres = Object.entries(fila.timbres).map(([timbre, cuenta]) => `${timbre}×${cuenta}`).join(' ');
        console.log(`  ${pista.padEnd(14)} ${String(fila.disparos).padStart(4)} disparos · pan ${fila.panMin.toFixed(2)}…${fila.panMax.toFixed(2)} · ${timbres}`);
        if (CON_TIEMPOS && fila.desfases && fila.desfases.length) {
          const absolutos = fila.desfases.map(Math.abs).sort((a, b) => a - b);
          const percentil = (q) => absolutos[Math.min(absolutos.length - 1, Math.floor(q * absolutos.length))];
          const media = fila.desfases.reduce((a, b) => a + b, 0) / fila.desfases.length;
          const vias = Object.entries(fila.porVia).map(([via, suma]) => `${via} ${(suma / fila.desfases.length).toFixed(1)}`).join(' · ');
          console.log(`      desfase contra la rejilla: mediana ${percentil(0.5)} ms · p90 ${percentil(0.9)} ms · máx ${absolutos[absolutos.length - 1]} ms · media con signo ${media.toFixed(1)} ms  (|ms| medio por vía: ${vias})`);
        }
        if (CON_ORIGEN) {
          for (const [origen, cuenta] of Object.entries(fila.origenes).sort((a, b) => b[1] - a[1])) console.log(`      ${String(cuenta).padStart(4)} ← ${origen}`);
        }
      }
      if (informe.niveles && Object.keys(informe.niveles).length) {
        const master = informe.niveles['__máster'];
        const filas = Object.entries(informe.niveles).filter(([pista]) => pista !== '__máster').sort((a, b) => b[1].rmsDb - a[1].rmsDb);
        console.log(`  niveles reales${master ? ` (máster pre-limitador ${master.rmsDb} dB rms, pico ${master.picoDb})` : ''}:`);
        for (const [pista, nivel] of filas) {
          const relativo = master ? ` · ${(nivel.rmsDb - master.rmsDb).toFixed(1)} dB respecto al máster` : '';
          console.log(`      ${pista.padEnd(14)} ${String(nivel.rmsDb).padStart(6)} dB${relativo}`);
        }
      }
      if (informe.espiaFader) {
        console.log(`  fader de ${PISTA_ESPIADA} a cero: ${informe.espiaFader.length ? '' : 'nadie lo bajó'}`);
        for (const origen of informe.espiaFader) console.log(`      ← ${origen}`);
      }
      if (informe.mirado !== null) console.log(`  mirar → ${JSON.stringify(informe.mirado)}`);
      console.log('');
    }
    console.log(`(${Math.round((Date.now() - inicio) / 1000)} s en total)`);
  }
})();
