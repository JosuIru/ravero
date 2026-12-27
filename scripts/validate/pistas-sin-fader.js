#!/usr/bin/env node
/**
 * GUARDIÁN: NINGUNA PISTA DE BANDA CONDENADA AL FADER 0.
 *
 * Origen (oído del usuario, 2026-07-30): "en muchas ocasiones hay pistas hundidas que apenas
 * se oyen, es bastante recurrente en muchos géneros; creo que hay algún bug con los volúmenes".
 *
 * Lo era, y medido con eval:balance salió con nombre y apellidos: en pop la pista `chords`
 * tenía 351 notas compuestas y el fader a CERO; en jazz la guitarra de comping, 250 notas y
 * cero; en metal las teclas, 231 y cero. Ocho casos confirmados de ocho predichos.
 *
 * La cadena es esta:
 *   1. El blueprint del género CREA la pista (composer-track-blueprints.js).
 *   2. El compositor le ESCRIBE notas.
 *   3. SONG_STRUCTURES (band-composer.js) no nombra su rol en NINGUNA sección.
 *   4. SectionOrchestration.resolveTrackVolumes devuelve 0 para los roles ausentes —
 *      `isPresent ? energyScale : 0` — y el sello __seccionGobiernaVolumen impide que la
 *      siembra la resucite.
 *   5. Y aun así SUENA: trigger-one-shot multiplica por `Math.max(0.05, trackVolume)`, así
 *      que con el fader a 0 la pista sale a −26 dB en vez de callarse. No es un mute: es un
 *      fantasma que enturbia la mezcla sin llegar a oírse como instrumento.
 *
 * El paso 5 es lo que convierte un bug de gobierno en la queja literal del usuario: no "no
 * suena", sino "apenas se oye".
 *
 * Este guardián cierra el 3: si un blueprint crea una pista gobernada por la orquestación,
 * alguna sección tiene que nombrar su rol. Ya pasó dos veces (rock en julio, y estos doce
 * géneros) — sin guardián vuelve a pasar con el próximo blueprint que crezca.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');

// Mismo mapa rol→pista que SectionOrchestration (section-orchestration.js). Se replica aquí
// a propósito: si alguien lo cambia allí y no aquí, el guardián se queja y eso es correcto.
const ROL_A_PISTA = {
  drums: 'drums',
  bass: 'bass',
  'guitar-rhythm': 'guitar_rhythm',
  'guitar-rhythm2': 'guitar_rhythm2',
  'guitar-lead': 'guitar_lead',
  keys: 'keys',
  horns: 'brass',
  strings: 'strings',
  pad: 'synth_pad',
  chords: 'chords',
};

// BAND_GENRES de band-composer.js: los únicos que pasan por SectionOrchestration.
const GENEROS_DE_BANDA = ['rock', 'punk', 'reggae', 'ska', 'metal', 'funkrock', 'grunge',
  'blues', 'jazz', 'pop', 'hardrock', 'salsa', 'latin', 'bossanova', 'soul', 'funk'];

function cargarEstructuras() {
  const fuente = fs.readFileSync(path.join(RAIZ, 'src/autodj/band-composer-data.js'), 'utf8');
  const bloque = fuente.match(/const SONG_STRUCTURES\s*=\s*\{[\s\S]*?\n {2}\};/);
  if (!bloque) throw new Error('no se encontró SONG_STRUCTURES en band-composer-data.js');
  const caja = {};
  caja.window = caja;
  vm.createContext(caja);
  vm.runInContext(`${bloque[0].replace(/^const /, 'var ')}\nthis.__S = SONG_STRUCTURES;`, caja);
  return caja.__S;
}

function cargarBlueprints() {
  const caja = { console: { log() {}, warn() {}, error() {} } };
  caja.window = caja;
  vm.createContext(caja);
  vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src/autodj/composer-track-blueprints.js'), 'utf8'),
    caja, { filename: 'composer-track-blueprints.js' });
  const fn = caja.getAutoDjComposerTrackBlueprints;
  if (typeof fn !== 'function') throw new Error('getAutoDjComposerTrackBlueprints no se exportó');
  return fn;
}

const estructuras = cargarEstructuras();
const blueprintsDe = cargarBlueprints();
const pistasGobernadas = new Set(Object.values(ROL_A_PISTA));

const huerfanas = [];
for (const genero of GENEROS_DE_BANDA) {
  const estructura = estructuras[genero];
  if (!Array.isArray(estructura)) continue;   // sin estructura propia → hereda la de rock
  const rolesNombrados = new Set();
  for (const seccion of estructura) {
    for (const rol of (seccion.instruments || [])) rolesNombrados.add(rol);
  }
  const pistasConFader = new Set([...rolesNombrados].map((r) => ROL_A_PISTA[r]).filter(Boolean));
  let pistas = [];
  try { pistas = (blueprintsDe(genero) || []).map((t) => String(t && t.id || '')); } catch (e) { pistas = []; }
  for (const pista of pistas) {
    if (pistasGobernadas.has(pista) && !pistasConFader.has(pista)) {
      huerfanas.push({ genero, pista });
    }
  }
}

console.log('PISTAS DE BANDA SIN FADER (creadas por el blueprint, sin rol en ninguna sección)\n');
if (huerfanas.length) {
  for (const h of huerfanas) console.error(`  ✗ ${h.genero.padEnd(12)} ${h.pista}`);
  console.error(`\n✗ ${huerfanas.length} pista(s) condenada(s) al fader 0: se les componen notas y salen a −26 dB.`);
  console.error('  Arreglo: nombrar su rol en las secciones de CUERPO de SONG_STRUCTURES (band-composer.js),');
  console.error('  como se hizo con rock — o quitarlas del blueprint si de verdad no debían existir.');
  process.exit(1);
}
console.log(`  ✓ ninguna: los ${GENEROS_DE_BANDA.length} géneros de banda nombran todas las pistas que crean.`);
