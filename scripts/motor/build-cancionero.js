#!/usr/bin/env node
/**
 * EL CANCIONERO DEL ENTRENO — canciones del motor como NOTAS, para tocarlas a cualquier tempo (2026-09-30).
 *
 * El instrumento «Música que sigue tu paso» del Laboratorio de Bolsillo (../app-kamara,
 * instruments/step-music) mide la cadencia de quien anda o corre y toca a ese tempo. Las capas de
 * audio de los juegos (build-juego.js) no le sirven: están renderizadas a UN tempo y no pueden seguir
 * a nadie. Aquí el motor entrega lo que compuso, no cómo suena: las notas de cada pista, que el
 * Laboratorio toca al tempo del corredor. Ravero compone, el Laboratorio toca.
 *
 *   node scripts/motor/build-cancionero.js --destino=../app-kamara/instruments/step-music/songbook
 *   node scripts/motor/build-cancionero.js --destino=… --canciones=house:deep:7,drumandbass::5
 *   node scripts/motor/build-cancionero.js --destino=… --sin-muestras      (solo las notas, 30 s)
 *   --desde=8 --compases=32: el tramo que se exporta. Como en los juegos, se salta la entrada: un
 *   bucle que va a sonar media hora necesita material estable, no la forma de UNA escucha.
 *
 * En `--destino` (una carpeta) escribe:
 *   cancionero.json   las canciones (formato 2, abajo).
 *   muestras/         con qué suenan (2026-10-01). Las pistas cuyo instrumento es un banco REAL de
 *                     Ravero (guitarras, bajos eléctricos, órgano, metales, cuerdas, pianos
 *                     eléctricos, vibráfono) se llevan unas pocas notas de ese banco —los mismos
 *                     archivos que usa Ravero, recortados y en mono—; el Laboratorio las transporta
 *                     a la nota que pida. La batería sale de renderizar cada pieza SOLA con el motor
 *                     y quedarse con un golpe limpio: así suena al kit y a la cadena de su género, sea
 *                     de muestras o sintetizada. Los sintes de Ravero (sub, reese, pads, supersaw…)
 *                     no llevan muestras: el Laboratorio los imita con su sinte.
 *   muestras.ts       el índice para Metro (require estático de cada archivo). GENERADO.
 *   CREDITOS.md       de dónde sale cada banco y su licencia (varias piden atribución).
 *
 * El archivo (formato 2), una entrada por canción:
 *   { id, genero, cara, semilla, huella, tempo, rangoTempo: { min, max }, escala, raiz, compases,
 *     raicesPorCompas: [clase de nota 0-11, …],
 *     swing, desfasePorPaso: [16 fracciones de semicorchea], velocidadPorPaso: [16 factores],
 *     pistas: [{ id, capa, instrumento, banco, notas: [[paso, midi, duracion, velocidad], …] }] }
 * `paso` y `duracion` van en semicorcheas (16 por compás) desde el inicio del tramo; `capa` es
 * bateria | bajo | armonia | melodia (scripts/lib/capa-de-pista.js, la misma tabla que los juegos).
 * En la batería la pista ES la voz (kick, snare, clap, hihat) y `midi` es su nota General MIDI.
 * `desfasePorPaso` y `velocidadPorPaso` son el GROOVE del género tal como lo toca Ravero
 * (arrangement/get-step-timing.js): su plantilla aprendida más el swing. Sin ellos todo sonaba
 * cuadrado: el funk y el hip hop van muy swingueados. `banco` es la clave del banco real (o null).
 * Lo que decide el oyente —qué capas entran con cuánta energía— NO va aquí: es del Laboratorio.
 *
 * Cada canción se compone en SU proceso (el motor es global: una canción por proceso). Necesita
 * ffmpeg para las muestras y un Node con audio (≥ 22.12, scripts/lib/node-con-audio.js) para la
 * batería: unos 5 min para las doce canciones.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { capaDePista } = require('../lib/capa-de-pista.js');
const { buscarNodeConAudio } = require('../lib/node-con-audio.js');

const repo = path.resolve(__dirname, '..', '..');
const FORMATO_DE_CANCIONERO = 2;
const PASOS_POR_COMPAS = 16;

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}

// genero:cara:semilla, como en build-juego. Los tempos cubren de pasear a esprintar: a 170 pasos por
// minuto el drum and bass va a paso por negra y el hip hop o el reggae a paso por corchea.
const CANCIONES_POR_DEFECTO = [
  'reggae::7', 'hiphop::7', 'funk::7', 'synthwave::7', 'rock::7', 'disco::7', 'house::7',
  'dubstep::7', 'trance::7', 'techno::7', 'psytrance::7', 'drumandbass::7',
].join(',');
const DESDE = Number(valorDeArgumento('desde', '8'));
const COMPASES_DEL_TRAMO = Number(valorDeArgumento('compases', '32'));
// Se compone hasta donde acaba el tramo. Con 32 fijos y el tramo del 8 al 40, los ocho últimos
// compases salían de la parrilla sembrada, no de la canción (trance: de 41 notas por compás a 79).
const COMPASES_COMPUESTOS = Number(valorDeArgumento('compuestos', String(DESDE + COMPASES_DEL_TRAMO)));
const DESTINO = valorDeArgumento('destino', '');
const CON_MUESTRAS = !process.argv.includes('--sin-muestras');

// ─── Modo trabajador: compone UNA canción con el motor cargado en este proceso ──────────────────

/**
 * Compone y vuelca lo que el cancionero necesita y el CLI no da: la plantilla de groove del género
 * y qué banco real toca cada pista (la misma resolución de alias que usa el motor).
 */
async function trabajador(peticionEnTexto, rutaDeSalida) {
  const [genero, cara, semilla] = peticionEnTexto.split(':');
  const { cargarMotor } = require('./node/motor-node.js');
  const motor = await cargarMotor({});
  await motor.preparar(genero);
  const peticion = { genero, semilla: Number.isFinite(Number(semilla)) && semilla !== '' ? Number(semilla) : 7, compases: COMPASES_COMPUESTOS, completa: true };
  if (cara) peticion.cara = cara;
  const cancion = motor.componer(peticion);
  const ventana = motor.ventana;
  const bancosReales = ventana.INSTRUMENT_REAL_SAMPLER_BANKS || {};
  const aliasDeBanco = ventana.REAL_INSTRUMENT_PRESET_ALIASES || {};
  const bancoDePista = {};
  for (const clip of cancion.pistas) {
    if (clip.id in bancoDePista) continue;
    const clave = clip.instrumento && (bancosReales[clip.instrumento] ? clip.instrumento : aliasDeBanco[clip.instrumento]);
    const banco = clave ? bancosReales[clave] : null;
    bancoDePista[clip.id] = banco && banco.manifestUrl ? banco.manifestUrl : null;
  }
  const plantillaDeGroove = typeof ventana.getGrooveTemplate === 'function' ? ventana.getGrooveTemplate(cancion.genero) : null;
  fs.writeFileSync(rutaDeSalida, JSON.stringify({
    version: cancion.version, genero: cancion.genero, cara: cancion.cara, huella: cancion.huella,
    tempo: cancion.tempo, rangoTempo: cancion.rangoTempo, escala: cancion.escala, raiz: cancion.raiz,
    swingPorCompas: (cancion.fadersPorCompas || []).map((foto) => (foto && foto.__ajustes ? Number(foto.__ajustes.swing) : null)),
    plantillaDeGroove, bancoDePista, errores: cancion.errores || [],
    pistas: cancion.pistas.map((clip) => ({ id: clip.id, inicioCompas: clip.inicioCompas, instrumento: clip.instrumento, notas: clip.notas })),
  }));
}

// ─── Las notas ──────────────────────────────────────────────────────────────────────────────────

// La cara entra en el id solo si se pidió: dos caras del mismo género con la misma semilla se
// pisaban (JSON, carpeta de batería), y las canciones sin cara conservan el id que ya conoce la app.
function idDeCancion(genero, peticion) {
  return [genero, peticion.cara, peticion.semilla].filter((parte) => parte !== '' && parte != null).join('-');
}

function componer(peticion, carpetaTemporal) {
  const rutaJson = path.join(carpetaTemporal, `${idDeCancion(peticion.genero, peticion)}.json`);
  const resultado = spawnSync(process.execPath, ['--no-warnings', __filename,
    `--una=${peticion.genero}:${peticion.cara}:${peticion.semilla}`, `--salida=${rutaJson}`, `--compuestos=${COMPASES_COMPUESTOS}`],
  { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (resultado.status !== 0 || !fs.existsSync(rutaJson)) {
    console.error(`✗ componer ${peticion.genero}\n${(resultado.stderr || resultado.stdout || '').slice(-2000)}`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(rutaJson, 'utf8'));
}

// La raíz de cada compás es la nota que más tiempo ocupa en el bajo; sin bajo en ese compás sigue la
// del anterior. El que toque encima (el cuerpo, en el entreno) afina con ella.
function raicesPorCompasDe(pistas) {
  const duracionPorClaseYCompas = Array.from({ length: COMPASES_DEL_TRAMO }, () => new Map());
  for (const pista of pistas) {
    if (pista.capa !== 'bajo') continue;
    for (const [paso, midi, duracion] of pista.notas) {
      const duracionPorClase = duracionPorClaseYCompas[Math.floor(paso / PASOS_POR_COMPAS)];
      duracionPorClase.set(midi % 12, (duracionPorClase.get(midi % 12) || 0) + duracion);
    }
  }
  let raizAnterior = 0;
  return duracionPorClaseYCompas.map((duracionPorClase) => {
    const claseMasLarga = [...duracionPorClase.entries()].sort((entradaA, entradaB) => entradaB[1] - entradaA[1])[0];
    raizAnterior = claseMasLarga ? claseMasLarga[0] : raizAnterior;
    return raizAnterior;
  });
}

function mediana(valores) {
  const ordenados = valores.filter(Number.isFinite).sort((valorA, valorB) => valorA - valorB);
  return ordenados.length ? ordenados[Math.floor(ordenados.length / 2)] : 0;
}

/**
 * El groove como lo toca Ravero (get-step-timing.js): cada semicorchea se retrasa la plantilla del
 * género por el swing ×2, más el swing propio —de semicorchea en casi todo; de corchea en tresillo
 * en jazz y blues—. Aquí en fracciones de semicorchea, para que valgan a cualquier tempo.
 */
function grooveDe(compuesta) {
  const swing = mediana(compuesta.swingPorCompas.slice(DESDE, DESDE + COMPASES_DEL_TRAMO));
  const plantilla = compuesta.plantillaDeGroove || {};
  const esSwingDeCorchea = ['jazz', 'blues', 'gypsyswing'].includes(compuesta.genero);
  const desfasePorPaso = Array.from({ length: PASOS_POR_COMPAS }, (_valor, paso) => {
    const dePlantilla = (Number((plantilla.timing || [])[paso]) || 0) * swing * 2;
    const deSwing = esSwingDeCorchea ? (paso % 4 === 2 ? swing * 0.66 : 0) : (paso % 2 === 1 ? swing * 0.3 : 0);
    return Math.round((dePlantilla + deSwing) * 1000) / 1000;
  });
  const velocidadPorPaso = Array.from({ length: PASOS_POR_COMPAS }, (_valor, paso) => {
    const factor = Number((plantilla.velocity || [])[paso]);
    return Number.isFinite(factor) ? Math.round(factor * 100) / 100 : 1;
  });
  return { swing: Math.round(swing * 1000) / 1000, desfasePorPaso, velocidadPorPaso };
}

/** `assets/multisamples/guitar-kar-green-manifest.json` → `guitar-kar-green`. */
function claveDeBanco(rutaDeManifiesto) {
  return rutaDeManifiesto ? path.basename(rutaDeManifiesto).replace(/-manifest\.json$/, '') : null;
}

function cancionDelCancionero(compuesta, peticion) {
  const pasoInicial = DESDE * PASOS_POR_COMPAS;
  const pasoFinal = (DESDE + COMPASES_DEL_TRAMO) * PASOS_POR_COMPAS;
  const pistaPorId = new Map();
  for (const clip of compuesta.pistas) {
    for (const nota of clip.notas || []) {
      const pasoAbsoluto = (Number(clip.inicioCompas) || 0) * PASOS_POR_COMPAS + (Number(nota.inicio) || 0);
      if (pasoAbsoluto < pasoInicial || pasoAbsoluto >= pasoFinal) continue;
      if (!pistaPorId.has(clip.id)) {
        pistaPorId.set(clip.id, {
          id: clip.id, capa: capaDePista(clip.id), instrumento: clip.instrumento || null,
          banco: claveDeBanco(compuesta.bancoDePista[clip.id]), notas: [],
        });
      }
      // Una nota que cruza el final del tramo se corta ahí: si no, seguiría sonando sobre la vuelta.
      const duracion = Math.max(1, Math.min(Math.round(Number(nota.duracion) || 1), pasoFinal - pasoAbsoluto));
      pistaPorId.get(clip.id).notas.push([pasoAbsoluto - pasoInicial, nota.midi, duracion, Math.round(Number(nota.velocidad) || 80)]);
    }
  }
  const pistas = [...pistaPorId.values()];
  for (const pista of pistas) pista.notas.sort((notaA, notaB) => notaA[0] - notaB[0] || notaA[1] - notaB[1]);
  const tempo = Math.round(compuesta.tempo);
  return {
    id: idDeCancion(compuesta.genero, peticion),
    genero: compuesta.genero,
    cara: compuesta.cara,
    semilla: Number(peticion.semilla),
    huella: compuesta.huella.hash,
    tempo,
    rangoTempo: compuesta.rangoTempo || { min: tempo, max: tempo },
    escala: compuesta.escala,
    raiz: compuesta.raiz,
    compases: COMPASES_DEL_TRAMO,
    raicesPorCompas: raicesPorCompasDe(pistas),
    ...grooveDe(compuesta),
    pistas,
  };
}

// ─── Las muestras ───────────────────────────────────────────────────────────────────────────────

function ejecutar(programa, argumentos, descripcion) {
  const resultado = spawnSync(programa, argumentos, { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (resultado.status !== 0) throw new Error(`${descripcion}: ${(resultado.stderr || resultado.stdout || '').slice(-1500)}`);
  return resultado.stdout;
}

/** Una nota de banco se recorta a esto: lo que dura una nota de canción, no la cola entera del sample. */
function segundosDeNotaDeBanco(claveBanco) {
  if (/bass/.test(claveBanco)) return 1.4;
  if (/organ|strings|trumpet|sax|horn|epiano|wurli|violin|cello|accordion/.test(claveBanco)) return 2.2;
  return 1.8;
}
/** Entre dos notas de muestra no hay más de esto: transportar más lejos se oye (ardillas o barro). */
const SEMITONOS_ENTRE_MUESTRAS = 5;
const MARGEN_DE_SEMITONOS = 4;
const VELOCIDAD_DE_REFERENCIA = 90;
const FRECUENCIA_DE_NOTAS = 32000;

/**
 * Qué archivos del banco llevarse: por cada nota raíz del manifiesto, la toma de velocidad media, y
 * de esas solo las que caen cerca de lo que tocan las canciones, espaciadas para no llevarse de más.
 */
function muestrasDeBanco(manifiesto, notaMinima, notaMaxima) {
  const tomaPorRaiz = new Map();
  for (const toma of manifiesto.files || []) {
    const raiz = Number(toma.midi);
    if (!Number.isFinite(raiz) || raiz < notaMinima - MARGEN_DE_SEMITONOS || raiz > notaMaxima + MARGEN_DE_SEMITONOS) continue;
    const cubreLaReferencia = (Number(toma.velLow) || 0) <= VELOCIDAD_DE_REFERENCIA && VELOCIDAD_DE_REFERENCIA <= (Number(toma.velHigh) || 127);
    const anterior = tomaPorRaiz.get(raiz);
    if (!anterior || (cubreLaReferencia && !anterior.cubreLaReferencia)) tomaPorRaiz.set(raiz, { ...toma, raiz, cubreLaReferencia });
  }
  const raices = [...tomaPorRaiz.keys()].sort((raizA, raizB) => raizA - raizB);
  const elegidas = [];
  raices.forEach((raiz, indice) => {
    const ultima = elegidas[elegidas.length - 1];
    if (!ultima || raiz - ultima.raiz >= SEMITONOS_ENTRE_MUESTRAS || indice === raices.length - 1) elegidas.push(tomaPorRaiz.get(raiz));
  });
  return elegidas;
}

/** Escribe un WAV mono de 16 bits. */
function escribirWavMono(rutaWav, mono, frecuencia) {
  const datos = Buffer.alloc(44 + mono.length * 2);
  datos.write('RIFF', 0); datos.writeUInt32LE(36 + mono.length * 2, 4); datos.write('WAVEfmt ', 8);
  datos.writeUInt32LE(16, 16); datos.writeUInt16LE(1, 20); datos.writeUInt16LE(1, 22);
  datos.writeUInt32LE(frecuencia, 24); datos.writeUInt32LE(frecuencia * 2, 28); datos.writeUInt16LE(2, 32);
  datos.writeUInt16LE(16, 34); datos.write('data', 36); datos.writeUInt32LE(mono.length * 2, 40);
  for (let indice = 0; indice < mono.length; indice++) {
    datos.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mono[indice])) * 32767), 44 + indice * 2);
  }
  fs.writeFileSync(rutaWav, datos);
}

/**
 * Deja el pico de un grupo de muestras en PICO_DE_MUESTRA con UN solo factor. Se usa archivo a
 * archivo: el material trae saltos de 12 dB entre notas vecinas (la guitarra limpia: 0,43 en el mi
 * grave y 0,11 cinco notas más arriba) y Ravero los corrige con su propia tabla, que aquí no viaja.
 */
const PICO_DE_MUESTRA = 0.8;
function normalizarPico(rutasWav) {
  const leidas = rutasWav.map((rutaWav) => ({ rutaWav, ...wavMono(rutaWav) }));
  let pico = 0;
  for (const { mono } of leidas) for (const valor of mono) pico = Math.max(pico, Math.abs(valor));
  if (pico <= 0) return;
  const factor = PICO_DE_MUESTRA / pico;
  for (const { rutaWav, mono, frecuencia } of leidas) {
    for (let indice = 0; indice < mono.length; indice++) mono[indice] *= factor;
    escribirWavMono(rutaWav, mono, frecuencia);
  }
}

function wavMono(rutaWav) {
  const datos = fs.readFileSync(rutaWav);
  let posicion = 12; let formato = null; let muestras = null;
  while (posicion + 8 <= datos.length) {
    const nombre = datos.toString('ascii', posicion, posicion + 4);
    const tamano = datos.readUInt32LE(posicion + 4);
    if (nombre === 'fmt ') formato = { canales: datos.readUInt16LE(posicion + 10), frecuencia: datos.readUInt32LE(posicion + 12), bits: datos.readUInt16LE(posicion + 22) };
    if (nombre === 'data') { muestras = datos.subarray(posicion + 8, posicion + 8 + tamano); break; }
    posicion += 8 + tamano + (tamano % 2);
  }
  if (!formato || !muestras || formato.bits !== 16) throw new Error(`${rutaWav}: se esperaba PCM de 16 bits`);
  const tramas = Math.floor(muestras.length / (2 * formato.canales));
  const mono = new Float32Array(tramas);
  for (let trama = 0; trama < tramas; trama++) {
    let suma = 0;
    for (let canal = 0; canal < formato.canales; canal++) suma += muestras.readInt16LE((trama * formato.canales + canal) * 2);
    mono[trama] = suma / formato.canales / 32768;
  }
  return { mono, frecuencia: formato.frecuencia };
}

/** Cuánto puede durar el golpe de cada pieza: lo justo para su cuerpo y su cola. */
const SEGUNDOS_DE_GOLPE = { kick: 0.45, snare: 0.35, clap: 0.35, hihat: 0.22 };
const VOZ_DEL_LABORATORIO = { kick: 'kick', snare: 'snare', clap: 'clap', hihat: 'hat' };

/**
 * El golpe más limpio de una pieza renderizada sola: de los ataques que tienen hueco detrás (nada
 * pisándoles la cola), el más fuerte. Devuelve dónde empieza y cuánto dura, o null si la pieza calla.
 */
function mejorGolpe(mono, frecuencia, segundosMaximos) {
  const ventana = Math.max(1, Math.round(frecuencia * 0.002));
  const energias = [];
  for (let inicio = 0; inicio + ventana <= mono.length; inicio += ventana) {
    let suma = 0;
    for (let indice = inicio; indice < inicio + ventana; indice++) suma += mono[indice] * mono[indice];
    energias.push(Math.sqrt(suma / ventana));
  }
  const maximo = Math.max(0, ...energias);
  // Por debajo de esto la pieza no sonaba en el tramo renderizado (solo ruido de la cadena).
  if (maximo < 0.01) return null;
  const umbral = maximo * 0.15;
  const ataques = [];
  for (let indice = 1; indice < energias.length; indice++) if (energias[indice] > umbral && energias[indice - 1] <= umbral) ataques.push(indice);
  // Primero los golpes con la cola entera (nada detrás en casi toda su duración): un bombo de funk
  // cortado a 0,1 s por el siguiente golpe se queda sin cuerpo. Solo si no hay ninguno, el que haya.
  const candidatos = ataques.map((ataque, orden) => {
    const siguiente = ataques[orden + 1] ?? energias.length;
    const hueco = ((siguiente - ataque) * ventana) / frecuencia;
    let pico = 0;
    for (let indice = ataque; indice < Math.min(siguiente, ataque + 40); indice++) pico = Math.max(pico, energias[indice]);
    return { pico, hueco, inicio: (ataque * ventana) / frecuencia - 0.003, duracion: Math.min(hueco - 0.005, segundosMaximos) };
  }).filter((candidato) => candidato.hueco >= 0.1);
  const conColaEntera = candidatos.filter((candidato) => candidato.hueco >= segundosMaximos * 0.8);
  const entreLosQue = conColaEntera.length ? conColaEntera : candidatos;
  return entreLosQue.reduce((mejor, candidato) => (!mejor || candidato.pico > mejor.pico ? candidato : mejor), null);
}

function generarMuestras(canciones, compuestas, carpetaDestino, carpetaTemporal) {
  const carpetaDeMuestras = path.join(carpetaDestino, 'muestras');
  fs.rmSync(carpetaDeMuestras, { recursive: true, force: true });
  fs.mkdirSync(carpetaDeMuestras, { recursive: true });

  // 1. Notas de los bancos reales, compartidas entre canciones.
  const rangoPorBanco = new Map();
  canciones.forEach((cancion, indice) => {
    for (const pista of cancion.pistas) {
      if (!pista.banco) continue;
      const rutaManifiesto = compuestas[indice].bancoDePista[pista.id];
      const rango = rangoPorBanco.get(pista.banco) || { rutaManifiesto, minima: Infinity, maxima: -Infinity };
      for (const [, midi] of pista.notas) { rango.minima = Math.min(rango.minima, midi); rango.maxima = Math.max(rango.maxima, midi); }
      rangoPorBanco.set(pista.banco, rango);
    }
  });
  const indiceDeBancos = {};
  const creditos = [];
  for (const [claveBanco, rango] of rangoPorBanco) {
    const manifiesto = JSON.parse(fs.readFileSync(path.join(repo, rango.rutaManifiesto), 'utf8'));
    const tomas = muestrasDeBanco(manifiesto, rango.minima, rango.maxima);
    if (!tomas.length) continue;
    fs.mkdirSync(path.join(carpetaDeMuestras, claveBanco), { recursive: true });
    const segundos = segundosDeNotaDeBanco(claveBanco);
    indiceDeBancos[claveBanco] = [];
    for (const toma of tomas) {
      const destino = path.join(carpetaDeMuestras, claveBanco, `${toma.raiz}.wav`);
      // Fuera el silencio del principio: varias tomas traen 20-70 ms antes del ataque y la nota
      // entraría tarde contra la batería.
      const filtros = [
        'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.001',
        'afade=t=in:d=0.002', `atrim=end=${segundos}`, `afade=t=out:st=${(segundos - 0.12).toFixed(2)}:d=0.12`,
      ].join(',');
      ejecutar('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(repo, toma.file), '-af', filtros,
        '-ac', '1', '-ar', String(FRECUENCIA_DE_NOTAS), '-c:a', 'pcm_s16le', destino], `recortar ${toma.file}`);
      normalizarPico([destino]);
      indiceDeBancos[claveBanco].push({ midi: toma.raiz, archivo: `./muestras/${claveBanco}/${toma.raiz}.wav` });
    }
    creditos.push({ clave: claveBanco, nombre: manifiesto.name || claveBanco, licencia: manifiesto.license || '(ver el banco en Ravero)' });
    console.log(`  banco ${claveBanco.padEnd(24)} ${tomas.length} notas (${rango.minima}-${rango.maxima}) · ${manifiesto.license || ''}`.slice(0, 150));
  }

  // 2. La batería de cada canción: cada pieza renderizada sola, y su golpe más limpio.
  const nodeConAudio = buscarNodeConAudio();
  const indiceDeBaterias = {};
  canciones.forEach((cancion) => {
    const piezas = cancion.pistas.filter((pista) => pista.capa === 'bateria' && SEGUNDOS_DE_GOLPE[pista.id]);
    if (!piezas.length) return;
    indiceDeBaterias[cancion.id] = {};
    fs.mkdirSync(path.join(carpetaDeMuestras, 'bateria', cancion.id), { recursive: true });
    for (const pieza of piezas) {
      const rutaRender = path.join(carpetaTemporal, `${cancion.id}-${pieza.id}.wav`);
      // Dieciséis compases: el kit y la cadena son los del género y la cara, no los de la canción,
      // pero con cuatro se quedaba en la entrada y alguna pieza aún no sonaba (el bombo del funk).
      ejecutar(nodeConAudio, ['--no-warnings', 'scripts/motor/node/componer-node.js', `--genero=${cancion.genero}`, ...(cancion.cara ? [`--cara=${cancion.cara}`] : []),
        `--semilla=${cancion.semilla}`, '--compases=16', `--solo=${pieza.id}`, `--wav=${rutaRender}`], `renderizar ${cancion.id}/${pieza.id}`);
      const { mono, frecuencia } = wavMono(rutaRender);
      const golpe = mejorGolpe(mono, frecuencia, SEGUNDOS_DE_GOLPE[pieza.id]);
      if (!golpe) { console.log(`  ${cancion.id}/${pieza.id}: la pieza sola sale muda, se queda el sinte`); continue; }
      const nombre = `${VOZ_DEL_LABORATORIO[pieza.id]}.wav`;
      ejecutar('ffmpeg', ['-y', '-loglevel', 'error', '-i', rutaRender,
        '-af', `atrim=start=${Math.max(0, golpe.inicio).toFixed(4)}:end=${(Math.max(0, golpe.inicio) + golpe.duracion).toFixed(4)},asetpts=N/SR/TB,afade=t=out:st=${Math.max(0, golpe.duracion - 0.02).toFixed(4)}:d=0.02`,
        '-ac', '1', '-c:a', 'pcm_s16le', path.join(carpetaDeMuestras, 'bateria', cancion.id, nombre)], `recortar ${cancion.id}/${pieza.id}`);
      indiceDeBaterias[cancion.id][VOZ_DEL_LABORATORIO[pieza.id]] = `./muestras/bateria/${cancion.id}/${nombre}`;
    }
    // Cada pieza se iguala por su cuenta. Igualar el kit entero para conservar el balance de Ravero
    // no funcionaba: el nivel de una pieza sola depende de su fader y del sidechain de ese tramo, y
    // el bombo de rock salía 20 dB bajo el del sinte. El balance entre piezas lo pone el Laboratorio.
    for (const archivo of Object.values(indiceDeBaterias[cancion.id])) normalizarPico([path.join(carpetaDestino, archivo)]);
    console.log(`  batería ${cancion.id.padEnd(16)} ${Object.keys(indiceDeBaterias[cancion.id]).join(', ')}`);
  });

  escribirIndice(carpetaDestino, indiceDeBancos, indiceDeBaterias, creditos);
}

/**
 * La atribución corta de cada banco: quién lo grabó y con qué licencia. Es lo que se ve en la
 * pantalla (con el texto entero de cada licencia ocupaba media pantalla); el detalle, en CREDITOS.md.
 */
const FUENTES_CORTAS = [
  [/Greg Sullivan/, 'Greg Sullivan, sullivang.net (CC BY 3.0)'],
  [/FluidR3/, 'FluidR3 GM, Frank Wen (MIT)'],
  [/Karoryfer/, 'Karoryfer Samples (CC0)'],
  [/VSCO-2/, 'VSCO-2 CE (CC0)'],
  [/U Iowa/, 'University of Iowa MIS (dominio público)'],
  [/FreePats/, 'FreePats (CC0)'],
  [/VCSL|Versilian/, 'VCSL (CC0)'],
];
function fuenteCorta(credito) {
  const texto = `${credito.nombre} ${credito.licencia}`;
  const fuente = FUENTES_CORTAS.find(([patron]) => patron.test(texto));
  return fuente ? fuente[1] : `${credito.nombre} (${credito.licencia})`;
}

/** El índice para Metro: cada archivo con su `require` estático (Metro no empaqueta rutas calculadas). */
function escribirIndice(carpetaDestino, indiceDeBancos, indiceDeBaterias, creditos) {
  const lineas = [
    '// GENERADO por scripts/motor/build-cancionero.js (Ravero). No se edita a mano: se regenera.',
    '',
    '/** Notas de cada banco real de Ravero: la nota MIDI que suena y su archivo. */',
    'export const bankSamples: Record<string, { midi: number; asset: number }[]> = {',
  ];
  for (const [claveBanco, notas] of Object.entries(indiceDeBancos)) {
    lineas.push(`  '${claveBanco}': [`);
    for (const nota of notas) lineas.push(`    { midi: ${nota.midi}, asset: require('${nota.archivo}') },`);
    lineas.push('  ],');
  }
  lineas.push('};', '', '/** El golpe de cada pieza de la batería de cada canción, como la toca Ravero. */',
    'export const drumSamples: Record<string, Partial<Record<\'kick\' | \'snare\' | \'clap\' | \'hat\', number>>> = {');
  for (const [idCancion, piezas] of Object.entries(indiceDeBaterias)) {
    lineas.push(`  '${idCancion}': {`);
    for (const [voz, archivo] of Object.entries(piezas)) lineas.push(`    ${voz}: require('${archivo}'),`);
    lineas.push('  },');
  }
  lineas.push('};', '', '/** De dónde salen las muestras, en corto (varias licencias piden atribución visible). */', 'export const sampleCredits: string[] = [');
  for (const fuente of [...new Set(creditos.map(fuenteCorta))]) lineas.push(`  ${JSON.stringify(fuente)},`);
  lineas.push('];', '');
  fs.writeFileSync(path.join(carpetaDestino, 'muestras.ts'), lineas.join('\n'));

  const creditosMd = ['# Créditos de las muestras', '', 'Generado por `scripts/motor/build-cancionero.js` de Ravero. Cada banco conserva la licencia de su origen;',
    'las CC BY piden atribución y las MIT conservar el aviso de copyright.', ''];
  for (const credito of creditos) creditosMd.push(`- **${credito.clave}**: ${credito.nombre}. Licencia: ${credito.licencia}`);
  creditosMd.push('- **Batería**: renders de Ravero; sus kits son propios o CC0 (Unruly Drums, Virtuosity Drums, VCSL, FreePats).', '');
  fs.writeFileSync(path.join(carpetaDestino, 'CREDITOS.md'), creditosMd.join('\n'));
}

// ─── Principal ──────────────────────────────────────────────────────────────────────────────────

function principal() {
  if (!DESTINO) {
    console.error('Uso: node scripts/motor/build-cancionero.js --destino=<carpeta> [--canciones=genero:cara:semilla,…] [--desde=8] [--compases=32] [--sin-muestras]');
    process.exit(2);
  }
  const peticiones = valorDeArgumento('canciones', CANCIONES_POR_DEFECTO).split(',').map((texto) => {
    const [genero, cara, semilla] = texto.split(':');
    return { genero, cara: cara || '', semilla: semilla || '7' };
  });
  const esCompasValido = (valor, minimo) => Number.isInteger(valor) && valor >= minimo;
  if (!esCompasValido(DESDE, 0) || !esCompasValido(COMPASES_DEL_TRAMO, 1) || !esCompasValido(COMPASES_COMPUESTOS, 1)) {
    console.error('✗ --desde, --compases y --compuestos tienen que ser compases enteros (desde ≥ 0, los otros ≥ 1)');
    process.exit(2);
  }
  if (DESDE + COMPASES_DEL_TRAMO > COMPASES_COMPUESTOS) {
    console.error(`✗ el tramo acaba en el compás ${DESDE + COMPASES_DEL_TRAMO} y solo se componen ${COMPASES_COMPUESTOS}: sube --compuestos o acorta el tramo`);
    process.exit(2);
  }
  const idsPedidos = peticiones.map((peticion) => idDeCancion(peticion.genero, peticion));
  const idRepetido = idsPedidos.find((id, indice) => idsPedidos.indexOf(id) !== indice);
  if (idRepetido) {
    console.error(`✗ la canción ${idRepetido} está pedida dos veces`);
    process.exit(2);
  }
  const carpetaTemporal = fs.mkdtempSync(path.join(os.tmpdir(), 'ravero-cancionero-'));
  const compuestas = [];
  const canciones = peticiones.map((peticion) => {
    const compuesta = componer(peticion, carpetaTemporal);
    compuestas.push(compuesta);
    if (compuesta.errores.length) console.warn(`  ⚠ ${peticion.genero}: el motor avisó de ${compuesta.errores.length} errores al componer`);
    const entrada = cancionDelCancionero(compuesta, peticion);
    const cuentaDeNotas = entrada.pistas.reduce((suma, pista) => suma + pista.notas.length, 0);
    console.log(`  ${entrada.genero.padEnd(12)} cara ${String(entrada.cara).padEnd(16)} ${String(entrada.tempo).padStart(3)} BPM · swing ${entrada.swing} · ${entrada.pistas.length} pistas · ${cuentaDeNotas} notas · huella ${entrada.huella}`);
    return entrada;
  });
  const carpetaDestino = path.resolve(DESTINO);
  fs.mkdirSync(carpetaDestino, { recursive: true });
  if (CON_MUESTRAS) generarMuestras(canciones, compuestas, carpetaDestino, carpetaTemporal);
  fs.rmSync(carpetaTemporal, { recursive: true, force: true });

  const cancionero = {
    formato: FORMATO_DE_CANCIONERO,
    generadoPor: `Ravero ${compuestas[0] ? compuestas[0].version : ''} · scripts/motor/build-cancionero.js`,
    pasosPorCompas: PASOS_POR_COMPAS,
    canciones: [],
  };
  // Una canción por línea: el archivo se versiona en el otro repo y así el diff dice qué canción cambió.
  const rutaCancionero = path.join(carpetaDestino, 'cancionero.json');
  const lineasDeCanciones = canciones.map((entrada) => `    ${JSON.stringify(entrada)}`).join(',\n');
  const cabecera = JSON.stringify(cancionero).replace(/"canciones":\[\]\}$/, '');
  fs.writeFileSync(rutaCancionero, `${cabecera}"canciones":[\n${lineasDeCanciones}\n]}\n`);
  console.log(`✓ ${canciones.length} canciones en ${rutaCancionero} (${(fs.statSync(rutaCancionero).size / 1024).toFixed(0)} KB)`);
}

const peticionDeTrabajador = valorDeArgumento('una', '');
if (peticionDeTrabajador) {
  trabajador(peticionDeTrabajador, valorDeArgumento('salida', ''))
    .then(() => process.exit(0))
    .catch((fallo) => { console.error(fallo && fallo.stack || fallo); process.exit(1); });
} else {
  principal();
}
