#!/usr/bin/env node
/**
 * GUARDIÁN: ¿DE QUÉ RELOJ SALE ESE COMPÁS?
 * ============================================================================
 * Derivar el compás actual es una línea trivial —`Math.floor(algo / STEPS)`— y por eso
 * se escribe de memoria, con el contador que uno tenga a mano. Pero en este motor hay
 * VARIOS contadores que se parecen y no son el mismo:
 *
 *   · `playbackStepCounter` — GLOBAL, avanza toda la sesión. Es el bueno para el compás.
 *   · `currentStep` / `step`  — el paso DENTRO del compás (0-15). Dividirlo por STEPS da
 *                               CERO SIEMPRE.
 *   · `autoComposerSongStartStep` — dónde empieza la canción (para el compás DE LA CANCIÓN).
 *
 * Cazado midiendo (2026-08-28): `trigger-bass.js` calculaba
 * `currentBar = Math.floor(state.currentStep / STEPS)` → bar 0 eternamente, así que el
 * bajo sintético pedía siempre el acorde del PRIMER compás mientras la banda avanzaba por
 * la progresión. Síntoma: "el bajo toca siempre la misma nota" (16 disparos, 1 altura, con
 * el clip MIDI conteniendo 12 alturas distintas — el generador estaba sano).
 *
 * El fallo es SILENCIOSO por definición: no hay excepción, sale un número plausible, y el
 * oído lo lee como un defecto de composición.
 *
 * Uso: node scripts/audit/check-relojes-de-compas.js [--update-baseline] [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'relojes-de-compas-baseline.json');
const ACTUALIZAR = process.argv.includes('--update-baseline');
const VERBOSE = process.argv.includes('--verbose');

// Contadores que SÍ viven en el espacio "pasos desde el principio" y pueden dividirse
// por STEPS para dar un compás.
const RELOJES_GLOBALES = /(playbackStepCounter|absoluteStep|SongStartStep|songStartStep|stepCounter|currentStepAbs|barAbs)/;
// Los que NO: el paso dentro del compás. Dividirlos por STEPS da 0 (o basura).
const RELOJES_DE_PASO = /\b(state\.currentStep|st\.currentStep|state\.step|estado\.currentStep)\b/;

function listarJs(dir, acc = []) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entrada.name === 'node_modules' || entrada.name.startsWith('.')) continue;
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) listarJs(completo, acc);
    else if (entrada.name.endsWith('.js')) acc.push(completo);
  }
  return acc;
}

const hallazgos = [];
const detalle = [];
const ficheros = listarJs(path.join(RAIZ, 'src'));
ficheros.push(path.join(RAIZ, 'app.js'));

for (const fichero of ficheros) {
  if (!fs.existsSync(fichero)) continue;
  const texto = fs.readFileSync(fichero, 'utf8');
  const relativo = path.relative(RAIZ, fichero);
  const lineas = texto.split('\n');
  lineas.forEach((linea, i) => {
    // Una división por STEPS (o por 16) dentro de un floor: la firma de "dame el compás".
    if (!/Math\.floor\s*\(/.test(linea)) return;
    if (!/\/\s*(STEPS|stepsPerBar|pasosPorCompas|16)\b/.test(linea)) return;
    if (!RELOJES_DE_PASO.test(linea)) return;
    if (RELOJES_GLOBALES.test(linea)) return;         // mezcla ambos: hay resta de ancla, vale
    if (/\/\/\s*reloj-ok/.test(linea)) return;        // exención explícita y visible
    const firma = `${relativo}:${linea.trim().slice(0, 110)}`;
    hallazgos.push(firma);
    detalle.push({ fichero: relativo, linea: i + 1, texto: linea.trim() });
  });
}

hallazgos.sort();

if (VERBOSE) {
  console.log(`\n  COMPASES DERIVADOS DE UN RELOJ DE PASO (${detalle.length}):`);
  for (const d of detalle) console.log(`    ${d.fichero}:${d.linea}\n      ${d.texto}`);
  console.log('');
}

let baseline = [];
if (fs.existsSync(RUTA_BASELINE)) {
  try { baseline = JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')).conocidos || []; } catch (e) { baseline = []; }
}

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Sitios que derivan un COMPAS dividiendo por STEPS un contador de PASO '
      + '(currentStep/step), que va de 0 a 15: el resultado es 0 siempre. Deuda conocida: '
      + 'no bloquea, pero no debe crecer. Exencion en linea: // reloj-ok',
    conocidos: hallazgos,
  }, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${hallazgos.length} relojes dudosos.`);
  process.exit(0);
}

const conocidos = new Set(baseline);
const nuevos = hallazgos.filter((h) => !conocidos.has(h));

if (nuevos.length) {
  console.log(`\n  ✗ ${nuevos.length} compás/compases derivado(s) de un reloj de PASO:`);
  for (const h of nuevos) console.log(`      ${h}`);
  console.log('\n  `currentStep` es el paso DENTRO del compás (0-15): dividirlo por STEPS da');
  console.log('  CERO SIEMPRE. El contador global es `playbackStepCounter`; para el compás');
  console.log('  DE LA CANCIÓN, réstale `autoComposerSongStartStep`. No lanza excepción: sale');
  console.log('  un número plausible y el oído lo lee como un defecto de composición.\n');
  process.exit(1);
}

console.log(`  ✓ Ningún compás nuevo derivado de un reloj de paso (${hallazgos.length} conocidos).`);
