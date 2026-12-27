#!/usr/bin/env node
/**
 * GUARDIÁN DE POOLS SIN PISTA — rotaciones de timbre escritas para una voz que el género no tiene.
 * ================================================================================================
 * De dónde sale (2026-09-17, siguiendo a los bancos que no sonaban nunca): la guitarra clásica de
 * jazz está en el pool de `chords`… y el blueprint de jazz NO TIENE pista `chords`. La rotación no
 * puede ejecutarse jamás. Midiendo el resto con el arnés salieron 67 casos: jazz pad/chords, rock
 * pad/chords, minimal pad/chords/arp, salsa, latin, bossanova, soul, classical…
 *
 * Es el patrón "intención declarada sin lector" que ya tiene otros guardianes en el repo, aplicado a
 * accomp-reroll: alguien eligió con cariño tres timbres para el colchón de un género que no tiene
 * colchón. No hace daño —es inerte— pero engaña a quien lea la tabla y esconde el hueco real: si ese
 * género DEBERÍA tener esa voz, lo que falta es la pista, no el pool.
 *
 * Estático y determinista: carga el blueprint de cada género en un sandbox (la misma técnica que
 * scripts/validate/instrumentos.js) y compara las claves de cada pool con las pistas declaradas.
 * Con BASELINE, porque la deuda se limpia decidiendo género a género (¿sobra el pool o falta la
 * pista?), y con CONTROL NEGATIVO: se inventa un pool imposible y falla si no lo caza.
 *
 * Uso: node scripts/audit/check-pool-sin-pista.js [--detalle] [--update]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(RAIZ, 'scripts/audit/pool-sin-pista-baseline.json');
const ACTUALIZAR = process.argv.includes('--update');
const DETALLE = process.argv.includes('--detalle');
const leer = (relativa) => fs.readFileSync(path.join(RAIZ, relativa), 'utf8');

// Pistas que NO vienen del blueprint melódico: las crea foundation-track-blueprints (percusión y
// bajo) o son alias del motor. Un pool para ellas no es un pool huérfano.
const PISTAS_DE_BASE = /^(kick|snare|hihat|clap|perc|drums|tom|ride|crash|bass)$/;

function cargarMotor() {
  const sandbox = {
    console: { log() {}, warn() {}, error() {} }, DEBUG_LOGGING: false, state: {},
    document: { getElementById: () => null, addEventListener() {}, querySelector: () => null },
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const relativa of ['src/autodj/composer-track-blueprints.js']) {
    vm.runInContext(leer(relativa), sandbox, { filename: relativa });
  }
  return sandbox;
}

/** Pools de acompañamiento por género, leídos de la tabla (género → { pista: [bancos] }). */
function poolsDeAcompanamiento() {
  const fuente = leer('src/autocomposer/accomp-reroll.js');
  const pools = {};
  for (const fila of fuente.matchAll(/^\s{4}([a-z0-9_]+):\s*\{([^}]*)\},?\s*(?:\/\/.*)?$/gm)) {
    const pistas = [...fila[2].matchAll(/(\w+):\s*\[/g)].map((m) => m[1]);
    if (pistas.length) pools[fila[1]] = pistas;
  }
  return pools;
}

function pistasDelGenero(motor, genero) {
  try {
    const blueprints = motor.getAutoDjComposerTrackBlueprints(genero);
    if (!Array.isArray(blueprints)) return null;
    return new Set(blueprints.map((b) => String(b && b.id || '').toLowerCase()).filter(Boolean));
  } catch (e) { return null; }
}

function comprobar(pools, motor) {
  const hallazgos = [];
  for (const [genero, pistasDelPool] of Object.entries(pools)) {
    const declaradas = pistasDelGenero(motor, genero);
    if (!declaradas || !declaradas.size) continue;   // género sin blueprint propio: no se juzga
    for (const pista of pistasDelPool) {
      if (PISTAS_DE_BASE.test(pista) || declaradas.has(pista)) continue;
      hallazgos.push(`POOL-SIN-PISTA ${genero}.${pista}`);
    }
  }
  return hallazgos.sort();
}

const motor = cargarMotor();
const pools = poolsDeAcompanamiento();
const hallazgos = comprobar(pools, motor);

// CONTROL NEGATIVO: un pool imposible tiene que salir. Sin esto, un verde no significa nada.
const control = comprobar({ rock: ['pista_que_no_existe_xyz'] }, motor);
if (!control.length) {
  console.error('✗ CONTROL NEGATIVO: el guardián no caza un pool inventado. No informo.');
  process.exit(2);
}

const baseline = fs.existsSync(RUTA_BASELINE) ? JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')) : [];
const conocidos = new Set(baseline);
const nuevos = hallazgos.filter((h) => !conocidos.has(h));
const resueltos = baseline.filter((h) => !hallazgos.includes(h));

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify(hallazgos, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${hallazgos.length} pools sin pista.`);
  process.exit(0);
}

console.log(`POOLS SIN PISTA · ${hallazgos.length} (baseline ${baseline.length}) · control negativo OK`);
if (DETALLE) for (const h of hallazgos) console.log(`   ${h}`);
if (resueltos.length) console.log(`  ✓ ${resueltos.length} ya resueltos: node scripts/audit/check-pool-sin-pista.js --update`);
if (nuevos.length) {
  console.log(`\n✗ ${nuevos.length} pool(s) NUEVO(S) para una pista que el género no tiene:`);
  for (const h of nuevos) console.log(`    ${h}`);
  console.log('\n  O sobra el pool, o falta la pista en el blueprint. Si es consciente: --update');
  process.exit(1);
}
console.log('  ✓ Sin pools nuevos apuntando al vacío.');
