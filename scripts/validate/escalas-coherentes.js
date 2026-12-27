#!/usr/bin/env node
/**
 * GUARDIÁN: las DOS tablas de escalas dicen lo mismo.
 *
 * En el motor conviven dos resolutores de "clave de escala → intervalos":
 *   · `AUTO_COMPOSER_SCALE_MAP` (src/core/auto-composer-config.js) — lo usan
 *     get-scale-intervals, riff-to-notes, symbolic-composer…
 *   · `buildAutoComposerScaleSteps` (src/autocomposer/scale-cadence.js) — lo usan otros 13
 *     consumidores: counterline, tema del lead, rol del bajo, hooks, fraseo de vientos,
 *     adornos de tensión…
 *
 * Si una conoce una clave y la otra no, la segunda cae a su fallback (menor natural) y el
 * resultado es que unas voces tocan una escala y otras OTRA sobre el mismo compás: el choque
 * de 3ª/6ª que el catálogo de patologías llama `voz-en-otro-modo`. Encontrado el 2026-07-30:
 * `celtic`, `medieval`, `balkan` y `balkanbeats` estaban en el mapa desde el 28-06 y
 * `buildAutoComposerScaleSteps` no las conocía — y ese mismo día se empezaron a pedir
 * `medieval` y `balkanbeats` desde macro-harmony-plan, agravándolo.
 *
 * Se comprueba que TODA clave del mapa la resuelva también la función, y con los MISMOS
 * intervalos. No al revés: la función acepta alias (aeolian, phrygian-dominant…) que el mapa
 * no necesita, y eso es correcto.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');

let fallos = 0;
function esperar(nombre, condicion, detalle) {
  if (condicion) console.log('  ✓ ' + nombre);
  else { console.error('  ✗ ' + nombre + (detalle ? '\n      ' + detalle : '')); fallos += 1; }
}

// Sandbox mínimo: los dos ficheros son IIFE que cuelgan de window.
const sandbox = { console: { log: () => {}, warn: () => {} } };
sandbox.window = sandbox;
sandbox.state = {};
vm.createContext(sandbox);
for (const rel of ['src/core/auto-composer-config.js', 'src/autocomposer/scale-cadence.js']) {
  try {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, rel), 'utf8'), sandbox, { filename: rel });
  } catch (e) {
    console.error(`  ✗ no se pudo cargar ${rel}: ${e.message}`);
    process.exit(1);
  }
}

const mapa = sandbox.AUTO_COMPOSER_SCALE_MAP || sandbox.window.AUTO_COMPOSER_SCALE_MAP;
const construir = sandbox.buildAutoComposerScaleSteps || sandbox.window.buildAutoComposerScaleSteps;

esperar('AUTO_COMPOSER_SCALE_MAP cargado', mapa && typeof mapa === 'object');
esperar('buildAutoComposerScaleSteps cargado', typeof construir === 'function');
if (fallos) process.exit(1);

const claves = Object.keys(mapa);
const desconocidas = [];
const divergentes = [];
for (const clave of claves) {
  const delMapa = mapa[clave];
  if (!Array.isArray(delMapa) || !delMapa.length) continue;
  let deLaFuncion;
  try { deLaFuncion = construir(clave, null); } catch (_e) { deLaFuncion = null; }
  if (!Array.isArray(deLaFuncion) || !deLaFuncion.length) { desconocidas.push(clave); continue; }
  const a = delMapa.join(',');
  const b = deLaFuncion.join(',');
  // El fallback de la función es el menor natural: si la clave NO es menor y devuelve
  // exactamente eso, es que no la conoce (cayó al final), no que coincidan.
  const menorNatural = '0,2,3,5,7,8,10';
  const esMenorDeVerdad = /^(minor|aeolian|naturalminor)$/.test(clave);
  if (b === menorNatural && a !== menorNatural && !esMenorDeVerdad) { desconocidas.push(clave); continue; }
  if (a !== b) divergentes.push(`${clave}: mapa [${a}] vs función [${b}]`);
}

console.log(`ESCALAS — ${claves.length} claves en AUTO_COMPOSER_SCALE_MAP\n`);
esperar('toda clave del mapa la resuelve también buildAutoComposerScaleSteps',
  desconocidas.length === 0,
  desconocidas.length
    ? `sin resolver (caen al menor natural): ${desconocidas.join(', ')}\n      `
      + 'Esas voces tocarían menor mientras las del mapa tocan su escala real → voz-en-otro-modo.'
    : '');
esperar('las dos tablas dan los MISMOS intervalos',
  divergentes.length === 0, divergentes.join('\n      '));

if (fallos) {
  console.error(`\n✗ Escalas incoherentes: ${fallos} fallo(s).`);
  process.exit(1);
}
console.log(`\n✓ Las dos tablas de escalas coinciden en las ${claves.length} claves.`);
