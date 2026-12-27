#!/usr/bin/env node
/**
 * ANATOMÍA DE CANCIONES — el material de las apps de educación (anatomia.html, oido.html, clase.html).
 * ============================================================================
 * Para cada canción, con el MOTOR EN NODE (sin Chrome ni interfaz):
 *   mezcla.mp3                la canción entera, tal cual la mezcla el motor.
 *   bateria/bajo/acompanamiento/melodia.mp3
 *                             la MISMA canción renderizada con solo ese grupo de pistas (el export
 *                             silencia el resto con el mute real: `soloPista` con comas).
 *   cancion.json              lo que el motor sabe de ella: género, cara, tempo, escala, instrumento
 *                             de cada pista, fase y sección de cada compás (--linea-de-tiempo) y,
 *                             medido sobre el audio de cada grupo, en qué compases SUENA. Eso es lo
 *                             que permite a las apps corregir solas ("¿en qué compás entra el bajo?").
 *
 * REPRODUCIBILIDAD: desde el 2026-09-25 el azar de lo que suena va por PISTA (azar-de-audio.js) y
 * componer-node lo siembra, así que cada grupo suena exactamente igual que dentro de la mezcla
 * (antes la batería cambiaba de muestra en cada render: correlación 0,77).
 * CONTROLES: (1) cada pista de la canción cae en algún grupo; (2) la UNIÓN de todos los grupos,
 * renderizada, debe ser idéntica a la mezcla (si no, algo suena distinto al aislar). Sumar los
 * grupos NO vale como control: cada uno pasa solo por el compresor y el limitador del máster (+4 dB).
 * Por eso la app suena con la mezcla cuando están todos y con los grupos cuando se quita alguno.
 *
 * Coste: ~3,5 min por render de 64 s × 6 renders → unos 20 min por canción. ⚠️ No correr mientras se escucha.
 * Necesita Node ≥ 22.12 y ffmpeg. Uso:
 *   node scripts/build/render-anatomia.js                 # todas
 *   node scripts/build/render-anatomia.js rock jazz       # solo esas claves
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { buscarNodeConAudio } = require('../lib/node-con-audio.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const DESTINO = path.join(RAIZ, 'assets', 'educacion');
const FRECUENCIA_DE_ANALISIS = 22050;

// Una canción por familia: electrónica de club, banda, combo de jazz, música del mundo. 64 s dan
// intro, estrofa y (casi siempre) el primer estribillo o clímax.
const CANCIONES = [
  { clave: 'house', nombre: 'House', genero: 'house', cancion: 3, segundos: 64 },
  { clave: 'rock', nombre: 'Rock', genero: 'rock', cancion: 4, segundos: 64 },
  { clave: 'jazz', nombre: 'Jazz', genero: 'jazz', cancion: 4, segundos: 64 },
  { clave: 'flamenco', nombre: 'Flamenco', genero: 'flamenco', cancion: 3, segundos: 64 },
];

// Grupos por PAPEL. Las claves que un género no tiene simplemente no existen y no molestan. Lo
// que no está en ningún grupo se oiría solo en la mezcla: la comprobación de la suma lo delata.
const GRUPOS = [
  { clave: 'bateria', nombre: 'Batería', pistas: ['kick', 'snare', 'hihat', 'clap', 'perc', 'percussion', 'toms', 'ride', 'crash', 'shaker', 'conga', 'cajon', 'palmas'] },
  { clave: 'bajo', nombre: 'Bajo', pistas: ['bass'] },
  { clave: 'acompanamiento', nombre: 'Acompañamiento', pistas: ['instrument', 'keys', 'chords', 'pad', 'synth_pad', 'synth_stab', 'guitar_rhythm', 'organ', 'piano', 'arp', 'strings'] },
  { clave: 'melodia', nombre: 'Melodía', pistas: ['lead', 'guitar_lead', 'brass', 'flute', 'melody', 'sax', 'violin', 'theremin', 'sawblade', 'vocal'] },
];

function renderizar(nodeConAudio, cancion, rutaWav, extras) {
  return execFileSync('nice', ['-n', '19', nodeConAudio, '--no-warnings', path.join(RAIZ, 'scripts/motor/node/componer-node.js'),
    '--genero=' + cancion.genero, '--como-la-app', '--segundos=' + cancion.segundos, '--cancion=' + cancion.cancion,
    '--wav=' + rutaWav, ...extras], { cwd: RAIZ, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString();
}

function leerMono(rutaWav) {
  const crudo = execFileSync('ffmpeg', ['-v', 'error', '-i', rutaWav, '-f', 'f32le', '-ac', '1', '-ar', String(FRECUENCIA_DE_ANALISIS), '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(crudo.buffer, crudo.byteOffset, crudo.byteLength / 4);
}

function rms(muestras, desde, hasta) {
  let suma = 0;
  const final = Math.min(hasta, muestras.length);
  for (let indice = desde; indice < final; indice += 1) suma += muestras[indice] * muestras[indice];
  return final > desde ? Math.sqrt(suma / (final - desde)) : 0;
}

// MP3 y no OGG: es material de clase y tiene que descodificarse con Web Audio en cualquier aparato
// del centro; el Safari del iPhone no garantiza OGG Vorbis. Todos los archivos llevan el mismo
// relleno inicial del codificador, así que siguen alineados entre sí.
function entradaDelGrupo(suena) {
  const sostenido = suena.findIndex((valor, indice) => valor && suena[indice + 1]);
  return sostenido >= 0 ? sostenido : suena.indexOf(true);
}

function aMp3(rutaWav, rutaMp3) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', rutaWav, '-c:a', 'libmp3lame', '-q:a', '4', rutaMp3]);
}

function procesarCancion(nodeConAudio, cancion, carpetaTemporal) {
  const carpeta = path.join(DESTINO, cancion.clave);
  fs.mkdirSync(carpeta, { recursive: true });
  const wavMezcla = path.join(carpetaTemporal, cancion.clave + '-mezcla.wav');
  const rutaLinea = path.join(carpetaTemporal, cancion.clave + '-linea.json');
  renderizar(nodeConAudio, cancion, wavMezcla, ['--linea-de-tiempo=' + rutaLinea]);
  const linea = JSON.parse(fs.readFileSync(rutaLinea, 'utf8'));

  // Compases: el 0 no queda apuntado (el gancho se instala tras escribirlo) y empieza en 0 s.
  const compases = [{ ...linea.compases[0], segundo: 0 }, ...linea.compases]
    .filter((compas, indice, lista) => indice === 0 || compas.segundo > lista[indice - 1].segundo)
    .filter((compas) => compas.segundo < cancion.segundos - 0.5);
  const limitesDeCompas = compases.map((compas, indice) => [
    Math.round(compas.segundo * FRECUENCIA_DE_ANALISIS),
    Math.round(((compases[indice + 1] && compases[indice + 1].segundo) || cancion.segundos) * FRECUENCIA_DE_ANALISIS),
  ]);

  const grupos = [];
  for (const grupo of GRUPOS) {
    const wavGrupo = path.join(carpetaTemporal, `${cancion.clave}-${grupo.clave}.wav`);
    renderizar(nodeConAudio, cancion, wavGrupo, ['--solo=' + grupo.pistas.join(','), '--grupo']);
    const muestras = leerMono(wavGrupo);
    const energiaPorCompas = limitesDeCompas.map(([desde, hasta]) => rms(muestras, desde, hasta));
    const maximo = Math.max(...energiaPorCompas, 1e-9);
    // "Suena" = más de un 12 % de su compás más fuerte: deja fuera colas de reverb y restos.
    const suena = energiaPorCompas.map((energia) => energia >= 0.12 * maximo && energia > 0.002);
    // ENTRA = primer compás en que suena DOS compases seguidos. Muchos grupos dan un golpe suelto en
    // el compás 1 (el arranque) y luego callan: en flamenco la batería daba "entra en el 1" y no
    // vuelve hasta el 11. Un grupo que solo suena en un compás aislado cuenta en ese compás.
    const primerCompas = entradaDelGrupo(suena);
    grupos.push({
      clave: grupo.clave, nombre: grupo.nombre, archivo: grupo.clave + '.mp3',
      pistas: grupo.pistas.filter((pista) => linea.pistas[pista] || ['kick', 'snare', 'hihat', 'clap', 'bass'].includes(pista)),
      // theremin y supersaw son capas de efecto que casi nunca suenan: no se enseñan como instrumento.
      instrumentos: [...new Set(grupo.pistas.map((pista) => linea.pistas[pista]).filter((instrumento) => instrumento && !['theremin', 'supersaw'].includes(instrumento)))],
      energiaPorCompas: energiaPorCompas.map((energia) => Number((energia / maximo).toFixed(3))),
      suena, entraEnElCompas: primerCompas >= 0 ? primerCompas + 1 : null, silencioso: maximo < 0.002,
    });
    aMp3(wavGrupo, path.join(carpeta, grupo.clave + '.mp3'));
  }

  // Control 1: ninguna pista de la canción fuera de los grupos.
  const pistasEnGrupos = new Set(GRUPOS.flatMap((grupo) => grupo.pistas));
  const pistasSinGrupo = Object.keys(linea.pistas).filter((pista) => !pistasEnGrupos.has(pista));
  // Control 2: la unión de los grupos, idéntica a la mezcla.
  const wavUnion = path.join(carpetaTemporal, cancion.clave + '-union.wav');
  renderizar(nodeConAudio, cancion, wavUnion, ['--solo=' + [...pistasEnGrupos].join(','), '--grupo']);
  // No se exige igualdad byte a byte: queda alguna fuente mínima no determinista (medido en house:
  // dos renders de la MISMA mezcla difieren a −60,8 dB, inaudible). Por debajo de −45 dB, iguales.
  const muestrasMezcla = leerMono(wavMezcla);
  const muestrasUnion = leerMono(wavUnion);
  const longitud = Math.min(muestrasMezcla.length, muestrasUnion.length);
  const diferencia = new Float32Array(longitud);
  for (let indice = 0; indice < longitud; indice += 1) diferencia[indice] = muestrasMezcla[indice] - muestrasUnion[indice];
  const diferenciaUnionMezclaDb = Number((20 * Math.log10(Math.max(1e-9, rms(diferencia, 0, longitud)) / Math.max(1e-9, rms(muestrasMezcla, 0, longitud)))).toFixed(1));
  const unionIgualAMezcla = diferenciaUnionMezclaDb <= -45;
  aMp3(wavMezcla, path.join(carpeta, 'mezcla.mp3'));

  const ficha = {
    clave: cancion.clave, nombre: cancion.nombre, genero: linea.genero, cara: linea.cara, bpm: Math.round(Number(linea.bpm) || 0),
    escala: linea.escala, raizBase: linea.raizBase, segundos: cancion.segundos, pistas: linea.pistas,
    compases: compases.map((compas, indice) => ({ numero: indice + 1, segundo: compas.segundo, fase: compas.fase, seccion: compas.seccion })),
    grupos, pistasSinGrupo, unionIgualAMezcla, diferenciaUnionMezclaDb,
  };
  fs.writeFileSync(path.join(carpeta, 'cancion.json'), JSON.stringify(ficha, null, 1) + '\n');
  return ficha;
}

function main() {
  const pedidas = process.argv.slice(2);
  // ANATOMIA_SEGUNDOS=12: prueba corta del script entero (no para publicar).
  const segundosDePrueba = Number(process.env.ANATOMIA_SEGUNDOS) || 0;
  const canciones = (pedidas.length ? CANCIONES.filter((cancion) => pedidas.includes(cancion.clave)) : CANCIONES)
    .map((cancion) => (segundosDePrueba ? { ...cancion, segundos: segundosDePrueba } : cancion));
  if (!canciones.length) { console.error('Ninguna clave conocida: ' + CANCIONES.map((cancion) => cancion.clave).join(', ')); process.exit(1); }
  const nodeConAudio = buscarNodeConAudio();
  const carpetaTemporal = fs.mkdtempSync(path.join(os.tmpdir(), 'anatomia-'));
  for (const cancion of canciones) {
    const inicio = Date.now();
    try {
      const ficha = procesarCancion(nodeConAudio, cancion, carpetaTemporal);
      const entradas = ficha.grupos.map((grupo) => `${grupo.nombre} ${grupo.silencioso ? 'no suena' : 'c.' + grupo.entraEnElCompas}`).join(' · ');
      console.log(`✓ ${cancion.nombre} (${ficha.cara}, ${ficha.bpm} BPM, ${ficha.escala}) ${Math.round((Date.now() - inicio) / 60000)} min · ${ficha.compases.length} compases · entra: ${entradas} ${ficha.pistasSinGrupo.length ? ' · ⚠ SIN GRUPO: ' + ficha.pistasSinGrupo.join(', ') : ''}${ficha.unionIgualAMezcla ? ` · unión = mezcla ✓ (${ficha.diferenciaUnionMezclaDb} dB)` : ` · ⚠ la unión NO es la mezcla (${ficha.diferenciaUnionMezclaDb} dB)`}`);
    } catch (error) {
      console.error(`✗ ${cancion.clave}: ${error.message}`);
    }
  }
  fs.rmSync(carpetaTemporal, { recursive: true, force: true });
  // Índice con lo que HAY en disco (un fallo no deja una canción rota en las apps).
  const indice = CANCIONES.map((cancion) => path.join(DESTINO, cancion.clave, 'cancion.json'))
    .filter((ruta) => fs.existsSync(ruta))
    .map((ruta) => {
      const ficha = JSON.parse(fs.readFileSync(ruta, 'utf8'));
      return { clave: ficha.clave, nombre: ficha.nombre, genero: ficha.genero, cara: ficha.cara, bpm: ficha.bpm, escala: ficha.escala };
    });
  fs.writeFileSync(path.join(DESTINO, 'index.json'), JSON.stringify({ generado: new Date().toISOString(), motor: 'node --como-la-app', canciones: indice }, null, 2) + '\n');
  console.log(`índice: ${indice.length} canciones en assets/educacion/index.json`);
}

main();
