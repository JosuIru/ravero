#!/usr/bin/env node
/**
 * PREVIAS DE LAS APPS — 20 s de cada emisora para oírla en apps.html antes de abrirla.
 * ============================================================================
 * Abrir una emisora carga la mesa entera (cientos de scripts y los bancos del género); en
 * el móvil son decenas de segundos antes de oír nada. Una previa de 20 s responde a "¿esto
 * es lo que quiero?" sin pagar esa carga.
 *
 * Se renderiza con el MOTOR EN NODE (scripts/motor/node/componer-node.js --como-la-app), sin
 * Chrome ni interfaz: ~30 s por previa. Ojo, la paridad con la app no es total todavía (Node
 * da algo más de subgrave; ver la memoria motor-node-paridad): es un AVANCE del estilo, no
 * la canción exacta que sonará al abrir. Por eso el botón dice "Escuchar un trozo".
 *
 * Necesita Node ≥ 22.12 (node-web-audio-api) y ffmpeg. Sale a assets/previas/<clave>.ogg y
 * assets/previas/index.json, que es lo que lee apps.html (si falta una previa, su botón no
 * aparece: el directorio nunca enseña un botón que dé 404).
 *
 * ⚠️ Consume CPU: corre con prioridad baja, pero mejor no lanzarlo mientras se escucha en
 * directo.
 *
 * Uso:
 *   node scripts/build/render-previas-apps.js              # todas
 *   node scripts/build/render-previas-apps.js lofi house   # solo esas claves
 *   NODE22=/ruta/a/node22 node scripts/build/render-previas-apps.js
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { buscarNodeConAudio } = require('../lib/node-con-audio.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const DESTINO = path.join(RAIZ, 'assets', 'previas');
const SEGUNDOS = 20;
// Los primeros compases son la INTRO: en jazz, flamenco o dormir casi no suena nada todavía
// (medido: −35 dB de media en jazz frente a −15 en lo-fi). Se renderiza más y el trozo se
// toma ya dentro de la canción.
const SEGUNDOS_RENDERIZADOS = 36;
const INICIO_DEL_TROZO = 16;
// Sonoridad común de las previas (LUFS): saltar de una a otra no debe ser un golpe de 20 dB.
// Solo toca el volumen del trozo, no la mezcla. Dormir va más baja a propósito.
const SONORIDAD_DE_PREVIA = -16;
// La canción fija hace la previa reproducible: volver a correr el script da el mismo trozo
// mientras el motor no cambie.
const CANCION_DE_LA_PREVIA = 3;

// Clave de la tarjeta en apps.html → género del motor. Si se añade una emisora allí, se
// añade aquí.
const PREVIAS = [
  { clave: 'radio', genero: 'deephouse' },   // distinto de «fiesta» (house): dos tarjetas, dos trozos
  { clave: 'dormir', genero: 'sueno', sonoridad: -22 },
  { clave: 'concentracion', genero: 'lofi' },
  { clave: 'entrenar', genero: 'techno' },
  { clave: 'fiesta', genero: 'house' },
  { clave: 'cafe-jazz', genero: 'jazz' },
  { clave: 'chillout', genero: 'chillout' },
  { clave: 'flamenco', genero: 'flamenco' },
  { clave: 'celta', genero: 'celtic' },
  { clave: 'banda-sonora', genero: 'cinematic' },
];

function renderizarPrevia(node22, previa, carpetaTemporal) {
  const wavTemporal = path.join(carpetaTemporal, previa.clave + '.wav');
  // La línea de tiempo trae tempo, escala y cara: el entrenamiento auditivo (oido.html) corrige con
  // ellos ("¿rápido o lento?", "¿mayor o menor?").
  const rutaLinea = path.join(carpetaTemporal, previa.clave + '.json');
  execFileSync('nice', ['-n', '19', node22, '--no-warnings', path.join(RAIZ, 'scripts/motor/node/componer-node.js'),
    '--genero=' + previa.genero, '--como-la-app', '--segundos=' + SEGUNDOS_RENDERIZADOS, '--cancion=' + CANCION_DE_LA_PREVIA,
    '--wav=' + wavTemporal, '--linea-de-tiempo=' + rutaLinea], { cwd: RAIZ, stdio: ['ignore', 'ignore', 'ignore'] });
  const linea = JSON.parse(fs.readFileSync(rutaLinea, 'utf8'));
  fs.writeFileSync(path.join(DESTINO, previa.clave + '.json'), JSON.stringify({ bpm: Math.round(Number(linea.bpm) || 0), escala: linea.escala, cara: linea.cara }) + '\n');
  const oggFinal = path.join(DESTINO, previa.clave + '.ogg');
  // Entrada y salida suaves: el trozo empieza y acaba en mitad de un compás.
  const sonoridad = previa.sonoridad || SONORIDAD_DE_PREVIA;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(INICIO_DEL_TROZO), '-t', String(SEGUNDOS), '-i', wavTemporal,
    '-af', `loudnorm=I=${sonoridad}:TP=-1.5:LRA=11,afade=t=in:d=0.6,afade=t=out:st=${SEGUNDOS - 1.5}:d=1.5`,
    '-ar', '44100',
    '-c:a', 'libvorbis', '-q:a', '3', oggFinal]);
  // Copia en MP3 para las apps de educación: se descodifica con Web Audio en cualquier aparato
  // (el Safari del iPhone no garantiza OGG).
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', oggFinal, '-c:a', 'libmp3lame', '-q:a', '4', oggFinal.replace(/\.ogg$/, '.mp3')]);
  fs.unlinkSync(wavTemporal);
  return oggFinal;
}

function main() {
  const pedidas = process.argv.slice(2);
  const aRenderizar = pedidas.length ? PREVIAS.filter((previa) => pedidas.includes(previa.clave)) : PREVIAS;
  if (!aRenderizar.length) { console.error('Ninguna clave conocida. Claves: ' + PREVIAS.map((previa) => previa.clave).join(', ')); process.exit(1); }
  const node22 = buscarNodeConAudio();
  fs.mkdirSync(DESTINO, { recursive: true });
  const carpetaTemporal = fs.mkdtempSync(path.join(os.tmpdir(), 'previas-'));
  for (const previa of aRenderizar) {
    const inicio = Date.now();
    try {
      const archivo = renderizarPrevia(node22, previa, carpetaTemporal);
      console.log(`✓ ${previa.clave} (${previa.genero}) ${Math.round((Date.now() - inicio) / 1000)} s · ${Math.round(fs.statSync(archivo).size / 1024)} KB`);
    } catch (error) {
      console.error(`✗ ${previa.clave}: ${error.message}`);
    }
  }
  // El índice lista lo que HAY en disco, no lo que se pidió: así un fallo no deja un botón roto.
  const presentes = PREVIAS.filter((previa) => fs.existsSync(path.join(DESTINO, previa.clave + '.ogg')))
    .map((previa) => {
      const rutaFicha = path.join(DESTINO, previa.clave + '.json');
      const ficha = fs.existsSync(rutaFicha) ? JSON.parse(fs.readFileSync(rutaFicha, 'utf8')) : {};
      const archivoMp3 = fs.existsSync(path.join(DESTINO, previa.clave + '.mp3')) ? { archivoMp3: previa.clave + '.mp3' } : {};
      return { clave: previa.clave, genero: previa.genero, archivo: previa.clave + '.ogg', ...archivoMp3, ...ficha };
    });
  fs.writeFileSync(path.join(DESTINO, 'index.json'), JSON.stringify({
    generado: new Date().toISOString(), segundos: SEGUNDOS, desde: INICIO_DEL_TROZO, cancion: CANCION_DE_LA_PREVIA, motor: 'node --como-la-app', previas: presentes,
  }, null, 2) + '\n');
  fs.rmSync(carpetaTemporal, { recursive: true, force: true });
  console.log(`índice: ${presentes.length} previas en assets/previas/index.json`);
}

main();
