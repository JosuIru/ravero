#!/usr/bin/env node
/**
 * GOLDEN FILES DEL COMPOSITOR SIMBÓLICO (red para refactors)
 * ============================================================================
 * El hueco que tapa: no hay tests de COMPORTAMIENTO — la validación es a oído y
 * con evals estadísticas, así que un refactor no tiene red que diga "sigue
 * produciendo las mismas notas". Esto la pone donde es barata: en el terreno
 * SIMBÓLICO (notas escritas), que es determinista si se siembra el RNG. Nada de
 * navegador ni timing (la lección de eval:quality no-determinista): sandbox vm
 * como el de scripts/validate/symbolic-composer-tests.js, con Math.random
 * sustituido por un PRNG sembrado (mulberry32).
 *
 * Qué guarda: para una matriz género × sección × acorde, la salida completa de
 * generateMelodyForClip y generateDrumsForGenre del SymbolicComposer.
 *   - Salida distinta al golden → exit 1 con el diff de casos. Si el cambio es
 *     INTENCIONADO (mejoraste el compositor), regenera con --update y que el
 *     commit lleve golden + código juntos: el diff del golden ES el changelog
 *     musical del refactor.
 *   - Sin cambio → ✓. Refactor estructural con golden intacto = no tocaste la
 *     música, solo el código. Esa es la red.
 *
 * Uso:  node scripts/eval/golden-compositor.js [--update]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const ORCHESTRATOR_PATH = path.join(REPO_ROOT, 'src/core/symbolic-composer.js');
const GOLDEN_PATH = path.join(__dirname, 'golden', 'compositor.golden.json');
const SEMILLA = 20260901;

// PRNG sembrado (mulberry32): mismo arranque → misma secuencia, sin depender
// de nada del entorno.
function crearPrng(semilla) {
  let estado = semilla >>> 0;
  return function () {
    estado = (estado + 0x6D2B79F5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sandbox mínimo determinista (mismo idioma que symbolic-composer-tests.js). Los
// samplers son deterministas a propósito: el golden vigila la TRANSFORMACIÓN del
// orquestador (registro, perfiles de sección, cross-bar, dedupe), no los modelos.
function construirSandbox(estadoBase) {
  const mockMelodySampler = {
    isReady: () => true,
    generateRhythmicPhrase: () => ({
      tokens: ['1:2', '3:2', '5:2', '3:2', '1:2', '2:2', '3:2', '5:2'],
      degrees: ['1', '3', '5', '3', '1', '2', '3', '5'],
      durations: [2, 2, 2, 2, 2, 2, 2, 2],
      totalDuration: 16
    }),
    generatePhrase: () => ['1', '3', '5', '3'],
    toMidi: (degree, chord, keyRoot) => {
      const DEG = { '1': 0, '2': 2, '3': 4, '4': 5, '5': 7 };
      const ROMAN = { I: 0, IV: 5, V: 7, vi: 9 };
      return (keyRoot || 60) + (ROMAN[chord] || 0) + (DEG[degree] || 0);
    }
  };
  const mockDrumsSampler = {
    isReady: () => true,
    pickDrummerBasePattern: (genre, canonical) => (canonical ? {
      kick: canonical.kick, snare: canonical.snare, hihat: canonical.hihat, _learned: true
    } : null)
  };
  const sandbox = {
    window: {
      SYMBOLIC_SAMPLERS_ENABLED: true,
      LEARNED_MELODY_CHANCE: 1.0,
      LEARNED_MELODY_LOG: false,
      LEARNED_DRUMS_LOG: false,
      LEARNED_MELODY_SECTION_AWARE: true,
      LEARNED_MELODY_CROSS_BAR: true,
      state: Object.assign({}, estadoBase),
      MelodyNgramSampler: mockMelodySampler,
      DrumsPositionalSampler: mockDrumsSampler,
      ChordNgramSampler: { isReady: () => true, injectLearnedProgressions: () => [] },
      AUTO_COMPOSER_LEARNED_HARMONY: { pop: { temperature: 0.85 }, rock: { temperature: 0.9 } },
      AUTO_COMPOSER_SECTION_MELODY_PROFILES: {
        verse: { centerPitch: 60, temperature: 1.0, pitchRangeMax: 76 },
        chorus: { centerPitch: 72, temperature: 1.1, pitchRangeMax: 84, resetOnTransition: true }
      },
      AUTO_COMPOSER_SCALE_MAP: {
        major: [0, 2, 4, 5, 7, 9, 11],
        minor: [0, 2, 3, 5, 7, 8, 10]
      }
    },
    console: { log: () => {}, warn: () => {} },
    createMidiNote: (pitch, startStep, durationSteps, velocity) => ({ pitch, startStep, durationSteps, velocity }),
    Math: Object.create(Math)
  };
  sandbox.Math.random = crearPrng(SEMILLA);
  return sandbox;
}

function cargarOrquestador(sandbox) {
  const codigo = fs.readFileSync(ORCHESTRATOR_PATH, 'utf8');
  vm.createContext(sandbox);
  vm.runInContext(codigo, sandbox, { filename: 'symbolic-composer.js' });
  return sandbox.window.SymbolicComposer;
}

// Matriz de casos: suficiente para cubrir sección×acorde×escala sin que el
// golden sea un pajar. Añadir casos aquí es barato — regenerar con --update.
const CASOS = [];
for (const genero of ['pop', 'rock']) {
  for (const seccion of ['verse', 'chorus']) {
    for (const acorde of ['I', 'V', 'vi']) {
      for (const escala of ['major', 'minor']) {
        CASOS.push({ genero, seccion, acorde, escala });
      }
    }
  }
}

function generar() {
  const salida = {};
  for (const caso of CASOS) {
    const clave = `${caso.genero}/${caso.seccion}/${caso.acorde}/${caso.escala}`;
    const sandbox = construirSandbox({
      autoComposerBandChordSymbol: caso.acorde,
      autoComposerBandSection: caso.seccion,
      autoComposerScale: caso.escala,
      autoComposerGenre: caso.genero,
      autoComposerPhraseRoot: 48,
      autoComposerMacroPhase: 'loop'
    });
    const composer = cargarOrquestador(sandbox);
    composer.beginSyncCycle();
    const melodia = composer.generateMelodyForClip({ trackId: 'guitar_lead' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: caso.genero,
      section: caso.seccion, scale: caso.escala
    });
    const bateria = composer.generateDrumsForGenre(caso.genero, {
      kick: [1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], hihat: [1, 1, 1, 1, 1, 1, 1, 1]
    });
    salida[clave] = { melodia, bateria };
  }
  return salida;
}

const actual = generar();

if (process.argv.includes('--update')) {
  fs.mkdirSync(path.dirname(GOLDEN_PATH), { recursive: true });
  fs.writeFileSync(GOLDEN_PATH, JSON.stringify(actual, null, 2) + '\n');
  console.log(`Golden regenerado: ${Object.keys(actual).length} casos → ${path.relative(REPO_ROOT, GOLDEN_PATH)}`);
  console.log('Commitea el golden JUNTO al cambio de código que lo justifica.');
  process.exit(0);
}

if (!fs.existsSync(GOLDEN_PATH)) {
  console.error('No hay golden. Créalo con: node scripts/eval/golden-compositor.js --update');
  process.exit(1);
}

const golden = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf8'));
const divergentes = [];
const claves = new Set([...Object.keys(golden), ...Object.keys(actual)]);
for (const clave of claves) {
  if (JSON.stringify(golden[clave]) !== JSON.stringify(actual[clave])) divergentes.push(clave);
}

if (divergentes.length) {
  console.error(`✗ GOLDEN DEL COMPOSITOR: ${divergentes.length}/${claves.size} casos divergen del golden.`);
  for (const clave of divergentes.slice(0, 8)) {
    console.error(`\n  ${clave}`);
    console.error(`    golden: ${JSON.stringify(golden[clave])?.slice(0, 220)}`);
    console.error(`    actual: ${JSON.stringify(actual[clave])?.slice(0, 220)}`);
  }
  if (divergentes.length > 8) console.error(`\n  … y ${divergentes.length - 8} casos más`);
  console.error('\n  Refactor puro no debería mover esto. Si el cambio musical es INTENCIONADO:');
  console.error('  node scripts/eval/golden-compositor.js --update  (y commitear golden + código juntos)');
  process.exit(1);
}

console.log(`✓ Golden del compositor intacto (${claves.size} casos, semilla ${SEMILLA}).`);
