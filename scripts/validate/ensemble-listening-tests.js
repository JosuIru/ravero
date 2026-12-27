#!/usr/bin/env node
/**
 * TESTS DE LA ESCUCHA DE CONJUNTO (src/autodj/ensemble-listening.js)
 * ============================================================================
 * El comping ahora RETIRA notas del acompañamiento cuando el solista está denso, no solo
 * les baja la velocity. Es lo que separa "acompañante que escucha" de "pista de fondo",
 * pero es también la clase de regla que degenera sin querer: un umbral mal puesto vacía el
 * acompañamiento y el género pasa a sonar POBRE — un fallo que los evals de máster no ven
 * (las demás capas rellenan el espectro) y que a oído se confunde con un bug de siembra.
 *
 * Por eso las tres garantías musicales se fijan aquí, sobre datos sintéticos y sin audio:
 *   1. Con el solista denso se aclara de verdad (se quita algo).
 *   2. Los downbeats NUNCA se tocan: son el armazón del compás.
 *   3. El acompañamiento nunca baja de 2 notas por compás ni se toca si el lead no está denso.
 *
 * Uso: node scripts/validate/ensemble-listening-tests.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');

const clipsDeLead = { lead: [{ startBar: 0, midiClipId: 'LEAD-0' }] };
const clipsMidi = {};

const sandbox = {
  console,
  STEPS: 16,
  getClipsForTrack: (trackId) => clipsDeLead[trackId] || [],
  getMidiClip: (id) => clipsMidi[id] || null,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(RAIZ, 'src', 'autodj', 'ensemble-listening.js'), 'utf8'),
  sandbox,
  { filename: 'ensemble-listening.js' },
);

if (!sandbox.EnsembleListening || typeof sandbox.EnsembleListening.aplicarEscucha !== 'function') {
  console.error('✗ EnsembleListening no exporta aplicarEscucha');
  process.exit(1);
}

let pasaron = 0;
let fallos = 0;

function comprobar(descripcion, condicion, detalle = '') {
  if (condicion) { pasaron += 1; console.log(`  ✓ ${descripcion}`); }
  else { fallos += 1; console.log(`  ✗ ${descripcion}${detalle ? ` — ${detalle}` : ''}`); }
}

/** Pasa un acompañamiento por la escucha y devuelve los steps que sobreviven. */
function escuchar(stepsDelLead, stepsDelAcompanamiento) {
  clipsMidi['LEAD-0'] = { notes: stepsDelLead.map((s) => ({ startStep: s, velocity: 100 })) };
  clipsMidi['ACOMP-0'] = { notes: stepsDelAcompanamiento.map((s) => ({ startStep: s, velocity: 80 })) };
  sandbox.EnsembleListening.aplicarEscucha({ trackId: 'keys', startBar: 0, midiClipId: 'ACOMP-0' });
  return clipsMidi['ACOMP-0'].notes.map((n) => n.startStep);
}

const TODAS_LAS_CORCHEAS = Array.from({ length: 16 }, (_, i) => i);

console.log('\n[aclarado con el solista denso]');
const conLeadDenso = escuchar(TODAS_LAS_CORCHEAS, TODAS_LAS_CORCHEAS);
comprobar('se retiran notas cuando el lead está denso', conLeadDenso.length < 16,
  `quedaron ${conLeadDenso.length}/16`);
comprobar('los downbeats sobreviven (armazón del compás)',
  [0, 4, 8, 12].every((s) => conLeadDenso.includes(s)),
  `quedaron [${conLeadDenso}]`);
comprobar('no se vacía el acompañamiento', conLeadDenso.length >= 2);

console.log('\n[prudencia: cuándo NO se toca nada]');
comprobar('lead poco denso (3 onsets) → acompañamiento intacto',
  escuchar([0, 4, 8], TODAS_LAS_CORCHEAS).length === 16);
comprobar('sin choque de ataques → acompañamiento intacto',
  escuchar([1, 3, 5, 7, 9, 11], [0, 4, 8, 12]).length === 4);
comprobar('acompañamiento de 3 notas → nunca baja de 2',
  escuchar(TODAS_LAS_CORCHEAS, [1, 2, 3]).length >= 2);

console.log('\n[el knob apaga la función]');
sandbox.ENSEMBLE_THIN = false;
comprobar('ENSEMBLE_THIN=false deja el clip intacto',
  escuchar(TODAS_LAS_CORCHEAS, TODAS_LAS_CORCHEAS).length === 16);
sandbox.ENSEMBLE_THIN = undefined;

console.log(`\n=== RESUMEN ===\n  Pasaron: ${pasaron}\n  Fallos:  ${fallos}`);
if (fallos) { console.log('\n✗ FAIL'); process.exit(1); }
console.log('\n✓ PASS');
