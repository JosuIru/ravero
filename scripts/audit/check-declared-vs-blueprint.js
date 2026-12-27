#!/usr/bin/env node
/**
 * GUARDIÁN: INSTRUMENTO DECLARADO ↔ TRACK QUE EXISTE
 * ============================================================================
 * `GENRE_TRACK_INSTRUMENTS` dice qué instrumento toca cada track de cada género.
 * `getAutoDjComposerTrackBlueprints` decide qué tracks se CREAN de verdad. Si el mapa
 * declara un instrumento para un track que el blueprint no crea, ese instrumento **no
 * suena nunca** — y nada avisa, porque las dos tablas son correctas por separado.
 *
 * Este bug apareció TRES veces el mismo día (2026-07-29), siempre igual de invisible:
 *   · `instrument` → el banjo de country, la caja de música de ambient, la celesta de
 *     newage y el piano de lofi. Ningún blueprint crea un track llamado `instrument`.
 *   · `brass` en balkan/balkanbeats → una FANFARRIA BALCÁNICA SIN METALES. La trompeta
 *     estaba declarada desde hacía tiempo y no sonó jamás. Parte de "balcánica nunca ha
 *     sonado bien" venía de aquí.
 *   · `brass` en classical/orchestral → una ORQUESTA SIN METALES. El bloque se escribió
 *     porque "faltaba el viento" y se añadió solo la madera.
 *
 * El síntoma que produce es siempre el mismo y despista mucho: el género suena "pobre",
 * "genérico" o "no suena a lo que es", y como el instrumento SÍ está escrito en la tabla,
 * al revisarla todo parece correcto.
 *
 * Con BASELINE, como el resto de guardianes: la deuda conocida no bloquea, pero declarar
 * un instrumento nuevo en un track inexistente sí. --update-baseline lo reescribe.
 *
 * Uso: node scripts/audit/check-declared-vs-blueprint.js [--update-baseline] [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'declared-vs-blueprint-baseline.json');
const ACTUALIZAR = process.argv.includes('--update-baseline');
const VERBOSE = process.argv.includes('--verbose');

// Tracks que el motor crea siempre, aunque no aparezcan en el blueprint melódico.
// `instrument` (2026-08-05): es el track legacy SIEMPRE presente del secuenciador — y la
// voz principal de la familia techno entera (medido en el maratón: hardtechno.instrument
// sonando con industrial-stab ×47; el motor de tema lo observa como lead desde E6).
// Acusar sus declaraciones era el punto ciego del guardián, no deuda del mapa.
const TRACKS_UNIVERSALES = ['bass', 'drums', 'instrument'];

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
  console.error('  No se pudieron cargar las tablas (blueprint/resolver/mapa). Guardián omitido.');
  process.exit(0);
}

const hallazgos = [];
for (const [genero, tracksDelGenero] of Object.entries(mapa)) {
  let plan;
  try { plan = blueprintDe(genero) || []; } catch (e) { continue; }
  const tracksReales = [...plan.map((t) => String(t.id).toLowerCase()), ...TRACKS_UNIVERSALES];

  // Qué instrumentos acaban sonando de verdad, pasando cada track por el resolver real
  // (que aplica sus reglas: `lead` sirve a los tracks de solista, `pad` a los de colchón…).
  const instrumentosQueSuenan = new Set();
  for (const track of tracksReales) {
    try {
      const instrumento = resolver(genero, track);
      if (instrumento) instrumentosQueSuenan.add(String(instrumento).toLowerCase());
    } catch (e) { /* un track que el resolver no entiende no aporta nada */ }
  }

  for (const [track, instrumento] of Object.entries(tracksDelGenero)) {
    if (!instrumento) continue;   // los null se comprueban aparte, justo debajo
    if (instrumentosQueSuenan.has(String(instrumento).toLowerCase())) continue;
    hallazgos.push(`${genero}.${track}=${instrumento}`);
  }

  // EL CASO INVERSO: el blueprint CREA un track que el mapa declara `null`. Parece una
  // supresión deliberada y no lo es — `null` significa "el caller usa su fallback", no
  // "silencio". El track existe, nadie le asigna instrumento y acaba sonando con el banco
  // HEREDADO del género anterior: una voz sin gobierno, con el timbre de otro género.
  // Encontrado en flamenco (2026-07-29): el blueprint creaba un tercer track de guitarra
  // llamado "Falseta" mientras el mapa decía `strings: null` con el motivo escrito ("sin
  // 3ª guitarra que emborrone"). Sonaban TRES guitarras y el usuario lo oyó como "las
  // guitarras no hablan bien entre ellas".
  for (const entrada of plan) {
    const id = String(entrada.id || '').toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(tracksDelGenero, id)) continue;
    if (tracksDelGenero[id] !== null) continue;
    hallazgos.push(`${genero}.${id}=null-pero-el-blueprint-lo-crea`);
  }
}

hallazgos.sort();

let baseline = [];
if (fs.existsSync(RUTA_BASELINE)) {
  try { baseline = JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')).conocidos || []; } catch (e) { baseline = []; }
}

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Instrumentos declarados en GENRE_TRACK_INSTRUMENTS que ningún track del '
      + 'blueprint acaba usando. Deuda conocida: no bloquea, pero no debe crecer.',
    conocidos: hallazgos,
  }, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${hallazgos.length} declaraciones sin track.`);
  process.exit(0);
}

const conocidos = new Set(baseline);
const nuevos = hallazgos.filter((h) => !conocidos.has(h));

if (VERBOSE) {
  console.log(`\n  DECLARADOS QUE NO SUENAN (${hallazgos.length}):`);
  for (const h of hallazgos) console.log(`    ${conocidos.has(h) ? '[conocido] ' : '[NUEVO]    '}${h}`);
  console.log('');
}

if (nuevos.length) {
  console.error(`\n  ✗ ${nuevos.length} instrumento(s) declarado(s) para un track que NO EXISTE:`);
  for (const nuevo of nuevos) console.error(`      ${nuevo}`);
  console.error('\n  Ese instrumento no sonará: el mapa lo declara pero el blueprint no crea el track.');
  console.error('  Arréglalo añadiendo el track en composer-track-blueprints.js (y a');
  console.error('  KNOWN_BLUEPRINT_TRACKS en ensure-composer-tracks.js si es un id nuevo),');
  console.error('  o quita la declaración del mapa si el instrumento no debe sonar ahí.\n');
  process.exit(1);
}

console.log(`✓ Sin instrumentos declarados para tracks inexistentes (${hallazgos.length} conocidos en baseline).`);
