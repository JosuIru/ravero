#!/usr/bin/env node
/**
 * BANCO DE TIMBRE — un instrumento, una frase fija, varias variantes, dos jurados: en segundos (2026-11-11).
 * ============================================================================
 * «¿Por qué este instrumento suena sintético, chillón, apagado o a máquina, y qué knob lo acerca a uno real?» y
 * «¿este commit ha cambiado el sonido de algún instrumento?».
 * ¿Suena este instrumento como uno de verdad, y qué cambio lo acerca? Hasta hoy eso costaba una canción renderizada
 * por variante (1-4 min, otra música en cada una), filtros movidos a mano y una medida nueva cada vez. Aquí:
 *   1. UNA carga de la app para todo el lote (lo caro es arrancar; tocar es barato).
 *   2. Una FRASE DE PRUEBA fija por instrumento (notas largas, una escala ligada, picados, fuerte y suave) tocada por
 *      el camino real de la nota (triggerInstrumentOneShotAt, la cadena del género), renderizada OFFLINE con el gancho
 *      `tocar` de exportarCancionOffline. Mismas notas y azar de audio sembrado: entre dos variantes solo cambia lo que
 *      se prueba, y entre dos commits solo lo que cambió el código.
 *   3. Se mide el bus de instrumentos (antes del máster, sin memoria) con scripts/timbre/analizar.py contra los
 *      jurados de assets/training/timbre-referencias.json (Medley y producción), los detectores entrenados y, en el
 *      violín, la vara del fiddle (scripts/oido/fiddle.py). Se guarda también el máster, para oír.
 *   4. HUELLAS (scripts/timbre/huellas.json): el perfil de cada caso con el código de hoy. `--comprobar` re-renderiza
 *      los casos guardados y avisa del que se haya movido más de 1 dB en alguna banda o en nivel — el arreglo nuevo
 *      que deshace otro (como el valle y la colina del violín, que empujaban al chillido) salta aquí.
 * Regla (11-10): lo que pida un jurado solo es una pista; se aplica lo que confirmen dos, o el oído.
 *
 * Uso:
 *   npm run timbre -- --casos=violin:celtic:lead
 *   npm run timbre -- --casos=violin:celtic:lead --variantes='{"sin-valle":{"FIDDLE_NARIZ_DB":0},"puente-3":{"FIDDLE_PUENTE_DB":3}}'
 *   npm run timbre -- --casos=violin:celtic:lead,flute:celtic:lead --variantes=@scripts/timbre/variantes-violin.json
 *   npm run timbre -- --casos=violin:celtic:lead --rejilla='{"FIDDLE_PUENTE_DB":[0,1,3],"FIDDLE_NARIZ_DB":[0,1.2]}'   # todas las combinaciones, con ranking
 *   npm run timbre -- --casos=violin:celtic:lead --guardar-huella      # fija la huella de ese caso con el código actual
 *   npm run check:timbre                                                 # todos los casos con huella: ¿se movió alguno?
 *   npm run timbre -- --casos=violin:celtic:lead --rejilla='{…}' --par   # y el par EN CANCIÓN de la que prefieran los jurados
 *   npm run timbre:veredicto -- --informe=… --caso=… --gana=X --pierde=base   # apunta qué eligió el oído (calibra a los jurados)
 *   npm run timbre -- --casos=guitar-classical:bossanova:guitar_rhythm --fuerza=0.3   # la frase entera a una fuerza: curva de dinámica
 *   npm run timbre -- --casos=violin:celtic:lead --voz-seca          # y los detectores sobre la voz antes del canal y la reverb
 * La variante `base` (sin knobs) va siempre la primera. Salida: reportes/timbre/<etiqueta>/ (WAV + informe.json).
 * OJO: la frase no es la canción. Para el veredicto final, el par en canción con scripts/oido/renderizar.js --solo.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const puppeteer = require('puppeteer-core');
const { esperarTurno, registrar, commitActual } = require('../oido/comun');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const PY = path.join(process.env.HOME, '.local/share/mesa-ia/.venv/bin/python');
const HUELLAS = path.join(__dirname, 'huellas.json');
const UMBRAL_DE_HUELLA_DB = 1.0;
const SEMILLA_DE_AUDIO = 7;
// --fase=intro|groove|build|peak|break|outro: la fase de canción en la que suena la frase (por defecto el cuerpo).
const FASE_PEDIDA = process.argv.find((argumento) => argumento.startsWith('--fase='));
const FASE = FASE_PEDIDA ? FASE_PEDIDA.slice(7) : 'groove';

const valorDeArgumento = (nombre, porDefecto) => {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const COMPROBAR = process.argv.includes('--comprobar');
const GUARDAR_HUELLA = process.argv.includes('--guardar-huella');
const huellas = fs.existsSync(HUELLAS) ? JSON.parse(fs.readFileSync(HUELLAS, 'utf8')) : {};

// --voz-seca (11-13): además del bus, la VOZ SECA (cada voz antes del canal, la reverb y el bus; export offline
// `tomaDeVoz`), y los detectores la juzgan aparte: si la voz seca pasa por real y el bus no, lo estropea el camino.
const VOZ_SECA = process.argv.includes('--voz-seca');

function leerCasos() {
  const texto = COMPROBAR ? Object.keys(huellas).join(',') : valorDeArgumento('casos', '');
  return texto.split(',').map((s) => s.trim()).filter(Boolean).map((caso) => {
    const [instrumento, genero = 'mixed', pista = 'lead', referencia = ''] = caso.split(':');
    return { caso: `${instrumento}:${genero}:${pista}`, instrumento, genero, pista, referencia, vozSeca: VOZ_SECA };
  });
}

function leerVariantes() {
  if (COMPROBAR) return { base: {} };
  // Al guardar la huella se toca la base dos veces más: su ruido propio fija el umbral del check de ese caso.
  if (GUARDAR_HUELLA) return { base: {}, 'ruido-1': {}, 'ruido-2': {} };
  let texto = valorDeArgumento('variantes', '{}');
  if (texto.startsWith('@')) texto = fs.readFileSync(path.resolve(RAIZ, texto.slice(1)), 'utf8');
  const variantes = Object.assign({ base: {} }, JSON.parse(texto));
  // --rejilla='{"FIDDLE_PUENTE_DB":[0,1,3],"FIDDLE_NARIZ_DB":[0,1.2]}': todas las combinaciones, con nombre legible.
  const rejilla = JSON.parse(valorDeArgumento('rejilla', '{}'));
  let combinaciones = [{}];
  for (const [knob, valores] of Object.entries(rejilla)) {
    combinaciones = combinaciones.flatMap((combinacion) => valores.map((valor) => ({ ...combinacion, [knob]: valor })));
  }
  for (const combinacion of combinaciones) {
    if (!Object.keys(combinacion).length) continue;
    variantes[Object.entries(combinacion).map(([knob, valor]) => `${knob}=${valor}`).join(',')] = combinacion;
  }
  return variantes;
}

// LA FRASE DE PRUEBA, en semitonos sobre la nota base del instrumento: [semitonos, duración, hueco tras ella, fuerza].
// Notas largas (el sostenido, el vibrato, el arco), una escala LIGADA (los relevos), PICADOS fuertes y suaves (el ataque
// y la dinámica) y dos notas medias. ~12 s. No se cambia a la ligera: las huellas dependen de ella.
const FRASE = [
  [0, 1.6, 0.3, 0.75], [7, 1.6, 0.3, 0.75], [12, 1.6, 0.4, 0.85],
  [0, 0.22, 0, 0.7], [4, 0.22, 0, 0.7], [7, 0.22, 0, 0.7], [9, 0.22, 0, 0.7], [12, 0.22, 0, 0.7], [9, 0.22, 0, 0.7], [7, 0.22, 0, 0.7], [4, 0.22, 0.3, 0.7],
  [2, 0.3, 0.15, 0.55], [5, 0.3, 0.15, 0.95], [9, 0.3, 0.15, 0.55], [14, 0.3, 0.15, 0.95], [9, 0.3, 0.15, 0.55], [5, 0.3, 0.4, 0.95],
  [7, 0.8, 0.1, 0.9], [12, 0.8, 0.6, 0.6],
];
// --fuerza=X (2026-12-19, piloto del suelo de la nota): la MISMA frase con todas las notas a fuerza X, para leer la curva de
// dinámica de un banco (nivel a 0,3 / 0,5 / 0,8) sin la mezcla de fuertes y suaves de la frase. No guarda ni compara huellas:
// las huellas son de la frase fija.
const FUERZA_FIJA = Number(valorDeArgumento('fuerza', ''));
if (Number.isFinite(FUERZA_FIJA) && FUERZA_FIJA > 0 && (GUARDAR_HUELLA || COMPROBAR)) {
  console.error('--fuerza no se combina con --guardar-huella ni --comprobar: las huellas son de la frase fija.');
  process.exit(2);
}
const FRASE_TOCADA = (Number.isFinite(FUERZA_FIJA) && FUERZA_FIJA > 0)
  ? FRASE.map(([semitonos, duracion, hueco]) => [semitonos, duracion, hueco, FUERZA_FIJA])
  : FRASE;
const SEGUNDOS_DE_FRASE = FRASE.reduce((suma, [, duracion, hueco]) => suma + duracion + hueco, 0.1) + 1.5;

const TIPOS = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.flac': 'audio/flac' };
function arrancarServidor() {
  return new Promise((resolver) => {
    const servidor = http.createServer((peticion, respuesta) => {
      let relativo = decodeURIComponent(peticion.url.split('?')[0]);
      if (relativo === '/') relativo = '/index.html';
      const fichero = path.join(RAIZ, relativo);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) { respuesta.writeHead(404); respuesta.end(); return; }
      respuesta.writeHead(200, { 'Content-Type': TIPOS[path.extname(fichero)] || 'application/octet-stream' });
      fs.createReadStream(fichero).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolver(servidor));
  });
}

/** Dentro de la página: toca la frase con esos knobs y devuelve los WAV (bus de instrumentos y máster) en base64. */
async function tocarEnLaPagina(pagina, caso, knobs) {
  return pagina.evaluate(async ({ caso, knobs, frase, segundos, semilla, fase }) => {
    const previos = {};
    for (const [clave, valor] of Object.entries(knobs)) { previos[clave] = window[clave]; window[clave] = valor; }
    try {
      const perfil = (window.REAL_BANK_PLAYBACK_PROFILE || {})[caso.instrumento] || {};
      // Sin perfil (los sintes): registro de bajo para las pistas de bajo, de 48-84 para el resto.
      const esPistaDeBajo = /bass/.test(String(caso.pista || ''));
      const minimo = Number.isFinite(perfil.midiMin) ? perfil.midiMin : (esPistaDeBajo ? 28 : 48);
      const maximo = Number.isFinite(perfil.midiMax) ? perfil.midiMax : (esPistaDeBajo ? 60 : 84);
      // La base: cinco semitonos sobre el fondo del instrumento (su registro cómodo), sin que la frase (+16) se salga.
      // Las pistas de acordes (tríada), cerca del Mi3 (52), donde se acompaña: con «fondo + 5» el piano tocaba sus
      // tríadas en MIDI 26. La rítmica de guitarra y el bajo se quedan abajo, que es donde tocan.
      const pistaDeAcordes = /^(chords|pad|keys|strings)$/.test(String(caso.pista || ''));
      const base = pistaDeAcordes
        ? Math.max(minimo + 5, Math.min(maximo - 16, 52))
        : Math.max(minimo, Math.min(maximo - 16, minimo + 5));
      // Las pistas de ACOMPAÑAMIENTO tocan la frase en acordes, como en canción: quinta y octava la rítmica de guitarra
      // (power chord), tríada los acordes, el colchón y los teclados. Una rítmica de notas sueltas no se parece a ninguna real.
      const pista = String(caso.pista || '');
      const acorde = /rhythm/.test(pista) ? [0, 7, 12] : (/^(chords|pad|keys|strings)$/.test(pista) ? [0, 4, 7] : [0]);
      const notas = [];
      let instante = 0.1;
      let bancoSinCargar = false;
      for (const [semitonos, duracion, hueco, fuerza] of frase) { notas.push({ midi: base + semitonos, instante, duracion, fuerza }); instante += duracion + hueco; }
      // QUÉ SONÓ DE VERDAD: banco y ruta de cada nota (TrazaNota). Medir un violín que sonó por el sinte de reserva, o
      // por otro banco que el género sustituye, sería medir otro instrumento.
      const sonaron = {};
      const traza = window.TrazaNota;
      const oyente = (entrada) => { if (entrada && entrada.pista === caso.pista) { const clave = `${entrada.ruta}:${entrada.fuente || '?'}`; sonaron[clave] = (sonaron[clave] || 0) + 1; } };
      const trazaPrevia = traza ? { activa: traza.activa, soloOyentes: traza.soloOyentes } : null;
      if (traza) { traza.activa = true; traza.soloOyentes = true; traza.oyentes.add(oyente); }
      // EL MEZCLADOR, COMO RECIÉN CARGADO (11-12): los gobernadores de volumen y filtro van retocando state.channels con
      // cada export y lo retocado se queda; la rítmica de rock bajaba de −14,8 a −15,4 dB en tres renders y su nivel
      // dependía de qué instrumentos habían sonado antes en el lote. Se guarda la primera vez y se repone antes de cada render.
      const estadoDelMezclador = window.state || {};
      if (!window.__canalesDelBancoDeTimbre && estadoDelMezclador.channels) window.__canalesDelBancoDeTimbre = JSON.parse(JSON.stringify(estadoDelMezclador.channels));
      for (const [pistaGuardada, valores] of Object.entries(window.__canalesDelBancoDeTimbre || {})) {
        if (estadoDelMezclador.channels && estadoDelMezclador.channels[pistaGuardada]) Object.assign(estadoDelMezclador.channels[pistaGuardada], JSON.parse(JSON.stringify(valores)));
      }
      // También ANTES del export: fijar el género sortea cosas de la canción (el tono de ampli de la guitarra, el
      // guitarrista) con Math.random; sin esto la rítmica de rock variaba 0,7 dB entre sesiones.
      if (typeof window.__sembrarAzarDeTimbre === 'function') window.__sembrarAzarDeTimbre(semilla);
      const informe = await window.exportarCancionOffline({
        // El export precarga los bancos con el contexto bueno (`bancos`): el del caso, no los del género.
        genero: caso.genero, segundos, stems: true, download: false, conservarBuffers: true, componer: false, restaurarDirecto: false, bancos: [caso.instrumento],
        tomaDeVoz: !!caso.vozSeca,
        tocar: async () => {
          // Solo los BANCOS DE MUESTRAS se esperan en caché: los sintes de club (acid, reese, supersaw, sub…) no cargan nada.
          const esBancoDeMuestras = !!((window.INSTRUMENT_REAL_SAMPLER_BANKS || {})[caso.instrumento] || (window.REAL_BANK_PLAYBACK_PROFILE || {})[caso.instrumento]);
          if (esBancoDeMuestras && typeof window.isBankCached === 'function' && !window.isBankCached(caso.instrumento)) { bancoSinCargar = true; return; }
          // El azar de audio se siembra AQUÍ, justo antes de las notas: montar el grafo offline gasta tiradas (ruidos,
          // capas) en cantidad variable, y sembrado antes, dos variantes iguales salían con otro vibrato (medido: 67 % y 25 %).
          if (window.AzarDeAudio && typeof window.AzarDeAudio.sembrar === 'function') window.AzarDeAudio.sembrar(semilla);
          if (typeof window.__sembrarAzarDeTimbre === 'function') window.__sembrarAzarDeTimbre(semilla);
          // EL TONO DE AMPLI, del género y sembrado (11-12): se sortea por canción y por cara, y el primer export caía en
          // otra cara (drive 69 frente a 55 de los siguientes, 4,5 dB de ruido en la rítmica de rock). Aquí, con el azar
          // ya sembrado, el tono que el motor elegiría para el género; después se vuelve a sembrar.
          if (/guitar/.test(caso.instrumento) && typeof window.pickGuitarToneForGenre === 'function' && typeof window.applyGuitarAmpTone === 'function') {
            window.applyGuitarAmpTone(window.pickGuitarToneForGenre(caso.genero));
            if (typeof window.__sembrarAzarDeTimbre === 'function') window.__sembrarAzarDeTimbre(semilla);
          }
          // El cursor de tomas alternas (round robin) vive entre notas Y entre renders: sin reiniciarlo, la guitarra
          // sonaba con otras tomas en cada variante y dos renders iguales diferían ~1 dB de error.
          // eslint-disable-next-line no-undef
          if (typeof instrumentSampleZoneCursor !== 'undefined' && instrumentSampleZoneCursor.clear) instrumentSampleZoneCursor.clear();
          const estado = window.state || {};
          // El caso pide UN banco: si la canción sorteada cambia de bajo, la corrección de nivel del otro caía sobre este (jazz, −6,5 dB).
          if (window.BajistaDeLaCancion) window.BajistaDeLaCancion.dbDeLaVoz = () => 0;
          estado.autoComposerGenreManualLock = true; estado.autoComposerLockedGenre = caso.genero;
          // LA FASE, FIJA (11-11): la articulación de la cuerda orquestal depende de ella (intro/break → pizzicato y
          // sordina, build → trémolo). Tras el primer export la página se quedaba en «intro» y la segunda variante del
          // violín de classical sonaba 42 de 57 notas en pizzicato: el ranking comparaba arco contra pizzicato.
          estado.autoComposerMacroPhase = fase;
          // Y la SECCIÓN DE BANDA a juego (la pedalera de la solista de rock cambia de voz por sección): sin fijarla, la
          // solista limpia de rock se movía 2,2 dB entre sesiones según dónde dejase el arranque la sección.
          // EL NÚMERO DE CANCIÓN, fijo: decide el guitarrista de la canción (guitarrista-de-la-cancion.js) y se arrastraba
          // entre páginas del mismo navegador (el primer caso, canción 1; el segundo, canción 2): el orden cambiaba el sonido.
          estado.autoComposerSongCounter = 1;
          estado.autoComposerBandSection = ({ intro: 'intro', groove: 'verse', build: 'prechorus', peak: 'chorus', break: 'bridge', outro: 'outro' })[fase] || 'verse';
          for (const nota of notas) {
            for (const intervalo of acorde) {
              window.triggerInstrumentOneShotAt(nota.midi + intervalo, nota.instante, nota.duracion, nota.fuerza, { stable: true, instrumentId: caso.instrumento, trackId: caso.pista });
            }
          }
        },
      });
      if (traza) { traza.oyentes.delete(oyente); traza.activa = trazaPrevia.activa; traza.soloOyentes = trazaPrevia.soloOyentes; }
      if (!informe || informe.error) return { error: (informe && informe.error) || 'sin informe' };
      // Si el banco no llegó, la frase habría sonado con el sinte de reserva: medir eso sería medir otro instrumento.
      if (bancoSinCargar) return { error: `el banco ${caso.instrumento} no está en caché (¿nombre de banco correcto?)` };
      const aBase64 = (buffer) => {
        const canales = Math.min(2, buffer.numberOfChannels); const largo = buffer.length;
        const datos = new DataView(new ArrayBuffer(44 + largo * canales * 2));
        const texto = (posicion, cadena) => { for (let i = 0; i < cadena.length; i += 1) datos.setUint8(posicion + i, cadena.charCodeAt(i)); };
        texto(0, 'RIFF'); datos.setUint32(4, 36 + largo * canales * 2, true); texto(8, 'WAVE'); texto(12, 'fmt ');
        datos.setUint32(16, 16, true); datos.setUint16(20, 1, true); datos.setUint16(22, canales, true); datos.setUint32(24, buffer.sampleRate, true);
        datos.setUint32(28, buffer.sampleRate * canales * 2, true); datos.setUint16(32, canales * 2, true); datos.setUint16(34, 16, true);
        texto(36, 'data'); datos.setUint32(40, largo * canales * 2, true);
        const fuentes = Array.from({ length: canales }, (_, canal) => buffer.getChannelData(canal));
        let posicion = 44;
        for (let i = 0; i < largo; i += 1) for (let canal = 0; canal < canales; canal += 1) {
          datos.setInt16(posicion, Math.max(-1, Math.min(1, fuentes[canal][i])) * 32767, true); posicion += 2;
        }
        const bytes = new Uint8Array(datos.buffer); let binario = '';
        for (let i = 0; i < bytes.length; i += 32768) binario += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
        return btoa(binario);
      };
      const porClave = Object.fromEntries((informe.archivos || []).map((archivo) => [archivo.clave, archivo]));
      if (!porClave.music || !porClave.music.buffer) return { error: 'el export no devolvió el bus de instrumentos' };
      // El contexto que decide el sonido de una guitarra (y que puede cambiar de un render a otro): quién toca y con qué ampli.
      const estadoFinal = window.state || {};
      const tono = estadoFinal.autoComposerAmpTone || {};
      const guitarrista = window.GuitarristaDeLaCancion && typeof window.GuitarristaDeLaCancion.modelo === 'function' ? window.GuitarristaDeLaCancion.modelo() : null;
      const contexto = /guitar/.test(caso.instrumento)
        ? `canción ${estadoFinal.autoComposerSongCounter} · guitarrista ${guitarrista ? guitarrista.nombre : '—'} · drive ${Math.round(Number(tono.voiceDrive ?? tono.drive) || 0)}`
        : '';
      // ajusteDb: el ANTI-RECORTE del export (offline-song-export, archivoDelStem) baja el stem que pasa de 0 dBFS. Hay que
      // deshacerlo al medir: sin eso, todo lo que pica fuerte salía con el mismo nivel toque como toque (12-19: piano,
      // cp80 y fm-piano «sin dinámica» de f 0,5 a 0,8 en el bus, +1,8-3,2 dB en la voz seca y el máster).
      return { ajusteMusicDb: Number(porClave.music.ajusteDb) || 0, music: aBase64(porClave.music.buffer), master: porClave.master && porClave.master.buffer ? aBase64(porClave.master.buffer) : null,
        voz: porClave.voz && porClave.voz.buffer ? aBase64(porClave.voz.buffer) : null, base, notas: notas.length, sonaron, contexto };
    } finally {
      for (const [clave, valor] of Object.entries(previos)) window[clave] = valor;
    }
  }, { caso, knobs, frase: FRASE_TOCADA, segundos: SEGUNDOS_DE_FRASE, semilla: SEMILLA_DE_AUDIO, fase: FASE });
}

// --par[=variante]: tras el análisis, el par EN CANCIÓN para el oído (la frase no es la canción): la pista sola, misma
// semilla y misma cara, 40 s desde el 30, base frente a la variante pedida o, sin nombre, la que prefieran los jurados
// (si no coinciden, la del primero, y se avisa). Lo hace scripts/oido/renderizar.js con los knobs como --overrides.
const PAR = (process.argv.find((argumento) => argumento === '--par' || argumento.startsWith('--par=')) || '').replace(/^--par=?/, '') || (process.argv.includes('--par') ? 'auto' : '');

function varianteParaElPar(caso) {
  if (PAR !== 'auto') return caso.variantes.find((v) => v.nombre === PAR) || null;
  const candidatas = caso.variantes.filter((v) => v.nombre !== 'base' && !/^ruido-/.test(v.nombre));
  if (!candidatas.length) return null;
  const preferidas = new Set();
  for (const jurado of new Set(candidatas.flatMap((v) => Object.keys(v.jurados || {})))) {
    const conDato = caso.variantes.filter((v) => v.jurados && v.jurados[jurado]);
    const mejor = 'error' in conDato[0].jurados[jurado]
      ? conDato.reduce((a, b) => (b.jurados[jurado].error < a.jurados[jurado].error ? b : a))
      : conDato.reduce((a, b) => (b.jurados[jurado].logito > a.jurados[jurado].logito ? b : a));
    if (mejor.nombre !== 'base') preferidas.add(mejor.nombre);
  }
  if (preferidas.size > 1) console.log(`  (los jurados no coinciden: ${[...preferidas].join(' / ')}; el par lleva la primera)`);
  return candidatas.find((v) => preferidas.has(v.nombre)) || null;
}

// LA CARA DEL PAR (2026-11-12): sin cara fijada la semilla 7 de celtic cae en «planxty», cuyo solista es el ARPA: el par
// del violín sonó «a piano, no parecen violines» y el knob, que solo toca el violín, no cambiaba nada. Una cara cuyo
// lead sea el instrumento del caso; para otro, `--cara-par=nombre`.
const CARA_DEL_PAR = { 'violin:celtic': 'reel', 'violin:classical': 'camara', 'violin:country': 'bluegrass', 'violin:gypsyswing': 'swing-manouche' };

async function renderizarPar(informe, casos, carpeta) {
  for (const caso of informe.casos) {
    const definicion = casos.find((c) => c.caso === caso.caso);
    const variante = varianteParaElPar(caso);
    if (!variante) { console.log(`  par de ${caso.caso}: ninguna variante mejora la base según los jurados; no hay par que oír`); continue; }
    for (const [lado, knobs] of [['base', {}], [variante.nombre, variante.knobs || {}]]) {
      const etiqueta = `timbre-par-${caso.caso.replace(/:/g, '-')}-${lado === 'base' ? 'base' : 'variante'}`;
      const argumentos = ['scripts/oido/renderizar.js', `--generos=${definicion.genero}`, `--solo=${definicion.pista}`, '--semilla=7', '--segundos=40', '--desde=30',
        `--etiqueta=${etiqueta}`, `--overrides=${JSON.stringify(knobs)}`];
      const cara = valorDeArgumento('cara-par', '') || CARA_DEL_PAR[`${definicion.instrumento}:${definicion.genero}`];
      if (cara) argumentos.push(`--cara=${cara}`);
      try { execFileSync('node', argumentos, { cwd: RAIZ, stdio: 'ignore' }); }
      catch (error) { console.log(`  ✗ par ${caso.caso} · ${lado}: el render falló`); continue; }
      // El MÁS RECIENTE: la carpeta guarda los de pares anteriores (con otra cara, otro nombre) y el primero por orden
      // alfabético era el viejo (11-12: se copió el arpa de planxty en vez del violín de reel).
      const carpetaDelRender = path.join(RAIZ, 'reportes/oido/wav', etiqueta);
      const wav = fs.readdirSync(carpetaDelRender).filter((f) => f.endsWith('.wav'))
        .sort((a, b) => fs.statSync(path.join(carpetaDelRender, b)).mtimeMs - fs.statSync(path.join(carpetaDelRender, a)).mtimeMs)[0];
      if (wav) fs.copyFileSync(path.join(RAIZ, 'reportes/oido/wav', etiqueta, wav), path.join(carpeta, `PAR-${caso.caso.replace(/:/g, '-')}--${lado === 'base' ? '1-base' : '2-' + lado.replace(/[^\w.=-]/g, '_')}.wav`));
    }
    console.log(`  🎧 par en canción de ${caso.caso}: base frente a «${variante.nombre}» → ${path.relative(RAIZ, carpeta)}/PAR-*.wav`);
  }
}

function compararConHuella(caso, variante) {
  const huella = huellas[caso.caso];
  if (!huella || !variante.bandas) return null;
  // Las bandas donde el instrumento no suena no cuentan (2026-11-14): la trompeta saltaba «MOVIDO +2,6 dB» por 30-100 Hz,
  // a −55 dB, 50 dB bajo su pico, y esas bandas cambiaban +2,3/+2,8 entre dos pasadas del mismo código. Es suelo de
  // ruido, no timbre: lo que queda 35 dB bajo la banda más fuerte de la huella está tapado por el propio instrumento.
  const bandaMasFuerte = Math.max(...huella.bandas);
  const desvios = variante.bandas.map((valor, indice) => (huella.bandas[indice] < bandaMasFuerte - 35 ? 0 : valor - huella.bandas[indice]));
  const peor = desvios.reduce((mejor, valor, indice) => (Math.abs(valor) > Math.abs(mejor.valor) ? { valor, indice } : mejor), { valor: 0, indice: -1 });
  const nivel = variante.nivel_db - huella.nivel_db;
  // El umbral de cada caso: 1 dB, o su ruido propio medido al guardar la huella más medio decibelio si es mayor (hay
  // cadenas, como la rítmica de rock, con estado que la herramienta no puede congelar del todo).
  const umbral = Math.max(UMBRAL_DE_HUELLA_DB, (Number(huella.ruido_db) || 0) + 0.5);
  return { movido: Math.abs(peor.valor) > umbral || Math.abs(nivel) > umbral, umbral: Number(umbral.toFixed(2)), peorBanda: peor.indice, peorDb: Number(peor.valor.toFixed(2)), nivelDb: Number(nivel.toFixed(2)), desde: huella.commit };
}

(async () => {
  const casos = leerCasos();
  const variantes = leerVariantes();
  if (!casos.length) { console.error('sin casos: --casos=banco:genero:pista[,…] o --comprobar con huellas guardadas'); process.exit(2); }
  const etiqueta = valorDeArgumento('etiqueta', COMPROBAR ? 'comprobar' : `${casos[0].instrumento}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}`).replace(/[^\w.-]/g, '_');
  const carpeta = path.join(RAIZ, 'reportes/timbre', etiqueta);
  fs.rmSync(carpeta, { recursive: true, force: true });
  fs.mkdirSync(carpeta, { recursive: true });
  await esperarTurno(`timbre ${casos.map((c) => c.caso).join(',')}`);
  const reloj = Date.now();
  const servidor = await arrancarServidor();
  const navegador = await puppeteer.launch({ executablePath: CHROME, headless: 'new', defaultViewport: { width: 1440, height: 900 },
    protocolTimeout: 900000, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const manifiesto = { casos: [], salida: path.join(carpeta, 'informe.json') };
  let fallos = 0;
  try {
    // UNA PÁGINA POR CASO (11-12): la mezcla tiene gobernadores que corren por tiempo y estado que se arrastra entre
    // exports; con una sola página, la rítmica de rock sonaba −14,8 dB sola y −23 dB tras la flauta de classical.
    // Cargar cuesta ~8 s por caso; a cambio, cada caso es independiente del resto del lote y de su orden.
    const abrirPagina = async () => {
    const pagina = await navegador.newPage();
    // Math.random SEMBRABLE, como en scripts/oido/renderizar.js: parte del camino de la nota (flauta, metales, guitarra)
    // tira de Math.random y no de AzarDeAudio; sin sembrarlo, el check entre dos sesiones marcaba 5 de 14 como movidos.
    await pagina.evaluateOnNewDocument(() => {
      let estadoDelAzar = 1;
      window.__sembrarAzarDeTimbre = (semilla) => { estadoDelAzar = (Number(semilla) >>> 0) || 1; };
      Math.random = function () {
        estadoDelAzar = (estadoDelAzar + 0x6D2B79F5) >>> 0;
        let mezcla = Math.imul(estadoDelAzar ^ (estadoDelAzar >>> 15), estadoDelAzar | 1);
        mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
        return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
      };
    });
    pagina.on('pageerror', (error) => console.error('  [página]', error.message));
    // LOS FALLOS QUE EL MOTOR SE TRAGA (2026-12-19, guitar-spanish de bossa: «sonó ¿nada en la traza?», −240 dB). Los `catch`
    // de la voz avisan a RedDeFallos, que escribe en la consola de la página y no lanza: sin este oyente una nota que revienta
    // al montarse sale muda sin decir por qué.
    pagina.on('console', (mensaje) => { const texto = mensaje.text(); if (texto.startsWith('[red-de-fallos]')) console.error('  [página]', texto.slice(0, 400)); });
    await pagina.goto(`http://127.0.0.1:${servidor.address().port}/index.html`, { waitUntil: 'networkidle2', timeout: 120000 });
    await new Promise((resolver) => setTimeout(resolver, 3000));
    return pagina;
    };
    for (const caso of casos) {
      const pagina = await abrirPagina();
      const entrada = { ...caso, variantes: [] };
      // CALENTAMIENTO (11-11): el primer render de un género en la página sale distinto de los siguientes (en classical,
      // sin los golpes cortos de arco que el motor sí pone en canción: el género termina de asentarse en el primer
      // export). Se toca una vez y se tira; desde el segundo, renders idénticos (−77 dB entre dos iguales).
      // Tiene que SONAR (el primer intento suele abortar porque el banco aún carga) y repetirse hasta que dos renders
      // SEGUIDOS salgan idénticos: hay estado que tarda más de uno en asentarse (el ampli de la rítmica de rock cambiaba
      // 1,3 dB entre el primer render medido y el segundo, y desde ahí nada). Máximo cinco intentos.
      // UN RENDER MUDO NO ESTÁ ASENTADO (2026-12-19): dos renders mudos son idénticos, así que el calentamiento daba por
      // asentado el silencio y se medía −240 dB («sonó ¿nada en la traza?»): guitar-spanish en guitar_rhythm de bossa, cada
      // vez que no era el primer caso del navegador. Mudo = ninguna nota de la pista pasó por la traza: se espera y se repite.
      const noSonoNada = (render) => !Object.keys((render && render.sonaron) || {}).length;
      let anterior = null;
      for (let intento = 0; intento < 8; intento += 1) {
        const calentamiento = await tocarEnLaPagina(pagina, caso, {});
        if (calentamiento.error) continue;
        await pagina.waitForNetworkIdle({ idleTime: 600, timeout: 20000 }).catch(() => {});
        if (noSonoNada(calentamiento)) { anterior = null; await new Promise((resolver) => setTimeout(resolver, 1500)); continue; }
        if (anterior !== null && calentamiento.music === anterior) break;
        anterior = calentamiento.music;
      }
      // (La red quieta tras cada calentamiento: hay piezas que se descargan la primera vez que suenan —ruidos de cuerda,
      // pantallas, impulsos— y la solista limpia de rock se movía 2,6 dB sobre 6 kHz según si habían llegado.)
      for (const [nombre, knobs] of Object.entries(variantes)) {
        const inicio = Date.now();
        let resultado = await tocarEnLaPagina(pagina, caso, knobs);
        // La primera vez el banco puede no haber terminado de cargar: un reintento (ya en caché, es inmediato).
        if (resultado.error && /caché/.test(resultado.error)) resultado = await tocarEnLaPagina(pagina, caso, knobs);
        for (let reintento = 0; reintento < 3 && !resultado.error && noSonoNada(resultado); reintento += 1) {
          await new Promise((resolver) => setTimeout(resolver, 1500));
          resultado = await tocarEnLaPagina(pagina, caso, knobs);
        }
        // Medir silencio como si fuera el instrumento sería un −240 dB falso: mejor un fallo que lo diga.
        if (!resultado.error && noSonoNada(resultado)) resultado = { error: 'no sonó ninguna nota de la pista (¿el banco no llegó a montarse?)' };
        if (resultado.error) { console.log(`  ✗ ${caso.caso} · ${nombre}: ${resultado.error}`); fallos += 1; continue; }
        const base = `${caso.caso.replace(/:/g, '-')}--${nombre}`;
        const medida = path.join(carpeta, `${base}.bus.wav`);
        fs.writeFileSync(medida, Buffer.from(resultado.music, 'base64'));
        if (resultado.master) fs.writeFileSync(path.join(carpeta, `${base}.wav`), Buffer.from(resultado.master, 'base64'));
        const variante = { nombre, knobs, wav_medida: medida, ajuste_db: resultado.ajusteMusicDb || 0 };
        if (resultado.voz) {
          variante.wav_voz = path.join(carpeta, `${base}.voz.wav`);
          fs.writeFileSync(variante.wav_voz, Buffer.from(resultado.voz, 'base64'));
        }
        entrada.variantes.push(variante);
        const sonaron = Object.entries(resultado.sonaron || {}).map(([clave, cuenta]) => `${clave}×${cuenta}`).join(' ');
        console.log(`  ✓ ${caso.caso} · ${nombre} (${((Date.now() - inicio) / 1000).toFixed(1)} s, ${resultado.notas} notas desde MIDI ${resultado.base}; sonó ${sonaron || '¿nada en la traza?'}${resultado.contexto ? ' · ' + resultado.contexto : ''})`);
      }
      if (entrada.variantes.length) manifiesto.casos.push(entrada);
      await pagina.close().catch(() => {});
    }
  } finally {
    await navegador.close().catch(() => {});
    servidor.close();
  }
  if (!manifiesto.casos.length) process.exit(1);
  fs.writeFileSync(path.join(carpeta, 'manifiesto.json'), JSON.stringify(manifiesto, null, 1));
  try {
    process.stdout.write(execFileSync(PY, [path.join(__dirname, 'analizar.py'), path.join(carpeta, 'manifiesto.json')], { encoding: 'utf8', maxBuffer: 64 << 20 }));
  } catch (error) { process.stdout.write(String(error.stdout || '')); console.error(String(error.stderr || error.message).slice(-1500)); process.exit(1); }
  const informe = JSON.parse(fs.readFileSync(manifiesto.salida, 'utf8'));
  let movidos = 0;
  for (const caso of informe.casos) {
    const definicion = casos.find((c) => c.caso === caso.caso);
    const base = caso.variantes.find((v) => v.nombre === 'base');
    const comparacion = base ? compararConHuella(definicion, base) : null;
    if (comparacion) {
      caso.huella = comparacion;
      if (comparacion.movido) movidos += 1;
      console.log(`  ${comparacion.movido ? '✗ MOVIDO' : '✓ igual'} frente a la huella (${comparacion.desde}, umbral ${comparacion.umbral} dB): peor banda ${comparacion.peorDb >= 0 ? '+' : ''}${comparacion.peorDb} dB, nivel ${comparacion.nivelDb >= 0 ? '+' : ''}${comparacion.nivelDb} dB · ${caso.caso}`);
    }
    if (GUARDAR_HUELLA && base && base.bandas) {
      const repeticiones = caso.variantes.filter((v) => /^ruido-/.test(v.nombre) && v.bandas);
      const ruido = Math.max(0, ...repeticiones.flatMap((v) => [Math.abs(v.nivel_db - base.nivel_db), ...v.bandas.map((valor, indice) => Math.abs(valor - base.bandas[indice]))]));
      huellas[caso.caso] = { bandas: base.bandas, nivel_db: base.nivel_db, movimiento: base.movimiento, ruido_db: Number(ruido.toFixed(2)), commit: commitActual(), fecha: new Date().toISOString().slice(0, 10) };
      console.log(`  huella ${caso.caso}: ruido propio ${ruido.toFixed(2)} dB → umbral ${Math.max(UMBRAL_DE_HUELLA_DB, ruido + 0.5).toFixed(2)} dB`);
    }
  }
  if (GUARDAR_HUELLA) { fs.writeFileSync(HUELLAS, JSON.stringify(huellas, null, 1) + '\n'); console.log(`→ huellas guardadas en ${path.relative(RAIZ, HUELLAS)}`); }
  fs.writeFileSync(manifiesto.salida, JSON.stringify(informe, null, 1));
  if (PAR) await renderizarPar(informe, casos, carpeta);
  registrar('timbre', process.argv.slice(2), { casos: informe.casos.map((c) => ({ caso: c.caso, variantes: c.variantes.map((v) => ({ nombre: v.nombre, jurados: v.jurados })) , huella: c.huella })) });
  console.log(`\n${((Date.now() - reloj) / 1000).toFixed(0)} s · ${path.relative(RAIZ, carpeta)}/ (WAV del máster para oír, .bus.wav lo medido)`);
  process.exit(fallos || (COMPROBAR && movidos) ? 1 : 0);
})();
