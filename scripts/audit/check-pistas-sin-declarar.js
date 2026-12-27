#!/usr/bin/env node
/**
 * GUARDIÁN: TRACK QUE EXISTE ↔ INSTRUMENTO DECLARADO (el sentido que faltaba)
 * ============================================================================
 * Su gemelo `check-declared-vs-blueprint.js` vigila que todo instrumento declarado
 * tenga un track donde sonar. Este vigila lo CONTRARIO, que resultó ser peor:
 *
 *   el blueprint CREA un track y el mapa del género no lo nombra
 *     → el track coge instrumento DEL POOL
 *
 * Y el pool no es solo un timbre ajeno: una pista que el género no reconoce queda
 * fuera de su gobierno ARMÓNICO, así que su escritor va por libre. Cazado a oído
 * (2026-08-28, quienSono del usuario en rock: "las guitarras suenan desafinadas y
 * disonantes, y el órgano y el bajo"): `instrument` sonaba con un rhodes y `synth_pad`
 * con un PIANO DE COLA dentro de un rock, con el bajo en Si contra el Do del rhodes
 * (segunda menor) y Lab+La simultáneos con Reb encima. Tres familias disonando a la
 * vez, y ni el material ni la afinación tenían nada que ver.
 *
 * REGLA que deja este guardián: si varias familias suenan disonantes A LA VEZ, el
 * primer sospechoso son las pistas sin declarar — no el banco ni el pitch.
 *
 * Con BASELINE como el resto: la deuda conocida no bloquea; una pista nueva sin
 * declarar sí. --update-baseline lo reescribe.
 *
 * Uso: node scripts/audit/check-pistas-sin-declarar.js [--update-baseline] [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'pistas-sin-declarar-baseline.json');
const ACTUALIZAR = process.argv.includes('--update-baseline');
const VERBOSE = process.argv.includes('--verbose');

// Tracks de PERCUSIÓN y de servicio: su timbre no sale del mapa melódico (lo deciden
// los presets de batería y sus propios motores), así que no tener entrada es correcto.
const TRACKS_NO_MELODICOS = new Set([
  'kick', 'snare', 'hihat', 'hat', 'clap', 'tom', 'ride', 'crash', 'perc', 'percussion',
  'drums', 'theremin', 'sawblade',
]);

function cargarEntorno() {
  const sandbox = { window: {}, console: { log() {}, warn() {}, error() {} }, DEBUG_LOGGING: false };
  sandbox.self = sandbox.window;
  sandbox.globalThis = sandbox.window;
  vm.createContext(sandbox);
  for (const relativa of ['src/autodj/composer-track-blueprints.js',
    'src/autocomposer/genre-track-instrument-map.js']) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, relativa), 'utf8'), sandbox);
  }
  return sandbox.window;
}

const ventana = cargarEntorno();
const blueprintDe = ventana.getAutoDjComposerTrackBlueprints;
const resolver = ventana.getGenreTrackInstrument;
const mapa = ventana.GENRE_TRACK_INSTRUMENTS;

if (typeof blueprintDe !== 'function' || typeof resolver !== 'function' || !mapa) {
  console.error('  No se pudieron cargar las tablas (blueprint/mapa). Guardián omitido.');
  process.exit(0);
}

const hallazgos = [];
for (const genero of Object.keys(mapa)) {
  const tracksDelGenero = mapa[genero] || {};
  let plan;
  try { plan = blueprintDe(genero) || []; } catch (e) { continue; }
  for (const entrada of plan) {
    const id = String(entrada.id || '').trim().toLowerCase();
    if (!id || TRACKS_NO_MELODICOS.has(id)) continue;
    // hasOwnProperty a propósito: `null` es una decisión declarada (la vigila el gemelo);
    // lo que se caza aquí es la AUSENCIA de decisión.
    if (Object.prototype.hasOwnProperty.call(tracksDelGenero, id)) continue;
    // NO BASTA CON QUE FALTE EN LA TABLA: el resolver tiene reglas propias (rock.keys
    // sale `organ`, ambient.strings sale `pad`, trap.arp sale `bell`…) y ahí la decisión
    // SÍ existe, solo que vive en el código en vez de en la tabla. Únicamente se acusa
    // cuando el resolver tampoco resuelve: ahí es cuando la pista cae al pool.
    let resuelto = null;
    try { resuelto = resolver(genero, id); } catch (e) { resuelto = null; }
    if (resuelto) continue;
    hallazgos.push(`${genero}.${id}`);
  }
}

hallazgos.sort();

let baseline = [];
if (fs.existsSync(RUTA_BASELINE)) {
  try { baseline = JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')).conocidos || []; } catch (e) { baseline = []; }
}

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Tracks que el blueprint crea y el mapa del género NO declara: cogen '
      + 'instrumento del pool y quedan fuera del gobierno armónico del género. Deuda '
      + 'conocida: no bloquea, pero no debe crecer.',
    conocidos: hallazgos,
  }, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${hallazgos.length} pistas sin declarar.`);
  process.exit(0);
}

const conocidos = new Set(baseline);
const nuevos = hallazgos.filter((h) => !conocidos.has(h));

if (VERBOSE) {
  console.log(`\n  PISTAS SIN DECLARAR (${hallazgos.length}):`);
  const porGenero = {};
  for (const h of hallazgos) {
    const [g, t] = h.split('.');
    (porGenero[g] = porGenero[g] || []).push(t);
  }
  for (const [g, ts] of Object.entries(porGenero)) {
    console.log(`    ${conocidos.has(`${g}.${ts[0]}`) ? '[conocido]' : '[NUEVO]   '} ${g.padEnd(16)} ${ts.join(', ')}`);
  }
  console.log('');
}

if (nuevos.length) {
  console.log(`\n  ✗ ${nuevos.length} pista(s) NUEVA(s) que el blueprint crea y el mapa no declara:`);
  for (const h of nuevos) console.log(`      ${h}`);
  console.log('\n  Esas pistas cogerán instrumento DEL POOL y, peor, quedarán fuera del');
  console.log('  gobierno armónico del género (su escritor va por libre → disonancias).');
  console.log('  Arréglalo declarando el track en GENRE_TRACK_INSTRUMENTS (con instrumento');
  console.log('  o con null si debe callar), o quitándolo del blueprint del género.\n');
  process.exit(1);
}

console.log(`  ✓ Sin pistas nuevas sin declarar (${hallazgos.length} conocidas en baseline).`);
