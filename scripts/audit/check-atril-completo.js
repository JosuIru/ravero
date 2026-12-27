#!/usr/bin/env node
/**
 * GUARDIÁN: VOCES SIN VENTANA DE REGISTRO (el atril incompleto)
 * ============================================================================
 * `REGISTRO_POR_GENERO_Y_ATRIL` reparte las voces en altura para que no se amontonen.
 * NO tiene fila genérica: la voz de un género sin entrada propia se queda SIN ventana y
 * toca por donde quiera — encima del bajo, encima del lead, o exactamente sobre otra voz.
 *
 * El mismo fallo se cazó CUATRO veces en un solo día (2026-08-31), siempre de oído y
 * siempre por separado, sin darse cuenta de que era la misma causa:
 *   · "el pad en edm machaca todo"            → edm no tenía fila; su pad se comía el lead
 *   · "algo como el pad que aplana todo"      → el `instrument` de dubstep tocaba en D2-G2,
 *                                               dentro del territorio del sub y del reese
 *   · "goa lo escucho un poco desordenado"    → cinco voces y solo cuatro con sitio
 *   · y synthwave tenía `arp` e `instrument` en el registro IDÉNTICO (62-72 los dos)
 *
 * Se compara el blueprint de cada género (las voces que de verdad crea) contra el atril.
 * La percusión y los graves quedan fuera: su altura no la decide esta tabla.
 *
 * Con BASELINE porque la deuda es grande (58 géneros el día que se escribió) y cada fila
 * es una decisión MUSICAL que hay que tomar oyendo, no a bulto. Lo que vigila es que no
 * CREZCA: una voz nueva en un blueprint sin su sitio en el atril se caza aquí.
 *
 * Uso: node scripts/audit/check-atril-completo.js [--update-baseline] [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'atril-completo-baseline.json');
const ACTUALIZAR = process.argv.includes('--update-baseline');
const VERBOSE = process.argv.includes('--verbose');

// Su altura no la decide el atril: la percusión tiene sus propios motores y los graves
// su gobierno aparte (bass-line-generator y el registro del banco de bajo).
const FUERA_DEL_ATRIL = new Set([
  'kick', 'snare', 'hihat', 'clap', 'tom', 'ride', 'crash', 'perc', 'percussion',
  'drums', 'theremin', 'sawblade',
  // LOS GRAVES NO LOS GOBIERNA ESTA TABLA (2026-08-31). `bass`, `bass_synth`, `bass_mid` y
  // `808` los captura `isBassTrack` en refresh-managed-clip-midi —/(bass|sub|808)/— y su
  // registro lo decide bass-line-generator, que tiene su propia ventana (24-47) y hasta
  // techos por instrumento (la tuba, 43). Comprobado: CERO entradas de bass_synth o
  // bass_mid en el atril de los 68 géneros. No es deuda, es que no es su sitio; pedirlas
  // aquí sería mandar a rellenar filas que nadie leería.
  'bass', 'bass_synth', 'bass_mid', '808',
]);

const sandbox = { window: {}, console: { log() {}, warn() {}, error() {} }, DEBUG_LOGGING: false };
sandbox.self = sandbox.window;
sandbox.globalThis = sandbox.window;
vm.createContext(sandbox);
for (const relativa of ['src/autodj/composer-track-blueprints.js',
  'src/autocomposer/genre-track-instrument-map.js']) {
  try { vm.runInContext(fs.readFileSync(path.join(RAIZ, relativa), 'utf8'), sandbox); } catch (e) { /* parcial vale */ }
}
const blueprintDe = sandbox.window.getAutoDjComposerTrackBlueprints;

// El atril se extrae del literal: el archivo es enorme y no se puede evaluar entero.
// La tabla salió a su propio archivo el 2026-09-21 (era el 8 % del enrutador). Este guardián
// la leía por RUTA FIJA y se quedó CIEGO en el acto: 'géneros: 71, atriles: 0'. Aborta en vez
// de aprobar sin mirar — bien hecho —, pero conviene recordarlo: mover una tabla puede dejar
// sin ojos a quien la vigilaba.
const fuenteClips = fs.readFileSync(path.join(RAIZ, 'src/autodj/registro-y-atril-data.js'), 'utf8');
const inicioAtril = fuenteClips.indexOf('const REGISTRO_POR_GENERO_Y_ATRIL = {');
const bloqueAtril = inicioAtril >= 0 ? fuenteClips.slice(inicioAtril, fuenteClips.indexOf('\n  };', inicioAtril)) : '';
const atril = {};
// INDENTACIÓN VARIABLE (2026-08-31): el patrón exigía exactamente cuatro espacios y la
// fila de `rock` tenía OCHO — el guardián no la veía, la daba por ausente, y un barrido con
// el mismo defecto llevó a crear una clave duplicada. Un guardián que no ve una fila la
// cuenta como deuda inexistente y manda a rellenar lo que ya está.
for (const m of bloqueAtril.matchAll(/^\s+([a-z0-9_]+):\s*\{([^}]*)\}/gm)) {
  atril[m[1]] = new Map([...m[2].matchAll(/([a-z0-9_]+):\s*\[\s*(\d+)\s*,\s*(\d+)\s*\]/g)]
    .map((v) => [v[1], [Number(v[2]), Number(v[3])]]));
}

// El censo canónico de géneros.
const fuenteCatalogo = fs.readFileSync(path.join(RAIZ, 'src/core/auto-composer-config.js'), 'utf8');
const bloqueCatalogo = (fuenteCatalogo.match(/const AUTO_COMPOSER_ALL_GENRES = \[[\s\S]*?\n {2}\];/) || [''])[0];
const generos = [...new Set([...bloqueCatalogo.matchAll(/["']([a-z0-9_-]+)["']/g)].map((m) => m[1]))];

// DECIR CUÁNTO SE HA MIRADO, y abortar si la extracción viene corta: un guardián que no
// encuentra su tabla aprueba en silencio, que es peor que no existir (ya ha pasado tres
// veces en este repo — ver check-material-servido y check-atril-vs-banco).
if (typeof blueprintDe !== 'function' || !Object.keys(atril).length || generos.length < 40) {
  console.error(`  ✗ Extracción incompleta (géneros: ${generos.length}, atriles: ${Object.keys(atril).length}).`);
  console.error('    Se aborta en vez de aprobar sin mirar.');
  process.exit(1);
}

const hallazgos = [];
const solapes = [];
for (const genero of generos) {
  let plan;
  try { plan = blueprintDe(genero) || []; } catch (e) { continue; }
  const voces = plan.map((e) => String((e && e.id) || '').toLowerCase())
    .filter((id) => id && !FUERA_DEL_ATRIL.has(id));
  if (!voces.length) continue;
  const fila = atril[genero];
  for (const voz of voces) {
    if (!fila || !fila.has(voz)) hallazgos.push(`${genero}.${voz}`);
  }
  // Dos voces con la MISMA ventana exacta no están repartidas: se pisan enteras.
  if (!fila) continue;
  const puestas = [...fila.entries()].filter(([v]) => voces.includes(v));
  for (let i = 0; i < puestas.length; i += 1) {
    for (let j = i + 1; j < puestas.length; j += 1) {
      const [va, ra] = puestas[i];
      const [vb, rb] = puestas[j];
      if (ra[0] === rb[0] && ra[1] === rb[1]) solapes.push(`${genero}: ${va} y ${vb} comparten registro exacto [${ra[0]}, ${ra[1]}]`);
    }
  }
}

hallazgos.sort();
solapes.sort();

if (VERBOSE) {
  const porGenero = {};
  for (const h of hallazgos) {
    const [g, v] = h.split('.');
    (porGenero[g] = porGenero[g] || []).push(v);
  }
  console.log(`\n  VOCES SIN VENTANA DE REGISTRO (${hallazgos.length} en ${Object.keys(porGenero).length} géneros):`);
  for (const [g, vs] of Object.entries(porGenero)) console.log(`    ${g.padEnd(16)}${vs.join(', ')}`);
  if (solapes.length) {
    console.log('\n  REGISTROS IDÉNTICOS (dos voces en la misma ventana):');
    for (const s of solapes) console.log(`    ${s}`);
  }
  console.log('');
}

let baseline = { voces: [], solapes: [] };
if (fs.existsSync(RUTA_BASELINE)) {
  try { baseline = JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')); } catch (e) { /* baseline vacío */ }
}

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Voces del blueprint SIN fila en REGISTRO_POR_GENERO_Y_ATRIL: tocan sin '
      + 'ventana de registro y se meten donde no deben (encima del bajo, del lead o de otra '
      + 'voz). Deuda conocida y grande: cada fila es una decision MUSICAL que hay que tomar '
      + 'oyendo. No bloquea, pero NO DEBE CRECER.',
    voces: hallazgos,
    solapes,
  }, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${hallazgos.length} voces sin ventana, ${solapes.length} registros idénticos.`);
  process.exit(0);
}

const conocidas = new Set(baseline.voces || []);
const conocidosSolapes = new Set(baseline.solapes || []);
const nuevas = hallazgos.filter((h) => !conocidas.has(h));
const nuevosSolapes = solapes.filter((s) => !conocidosSolapes.has(s));

if (nuevas.length || nuevosSolapes.length) {
  if (nuevas.length) {
    console.log(`\n  ✗ ${nuevas.length} voz/voces NUEVA(s) sin ventana de registro:`);
    for (const h of nuevas) console.log(`      ${h}`);
  }
  if (nuevosSolapes.length) {
    console.log(`\n  ✗ ${nuevosSolapes.length} registro(s) idéntico(s) nuevo(s):`);
    for (const s of nuevosSolapes) console.log(`      ${s}`);
  }
  console.log('\n  Esa voz tocará por donde quiera: encima del bajo, del lead o de otra voz.');
  console.log('  Dale su franja en REGISTRO_POR_GENERO_Y_ATRIL (refresh-managed-clip-midi.js),');
  console.log('  escalonada respecto a sus vecinas — mira el género hermano como referencia.\n');
  process.exit(1);
}

console.log(`  ✓ Ninguna voz nueva sin ventana (${hallazgos.length} conocidas en baseline, ${generos.length} géneros evaluados).`);
