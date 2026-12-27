#!/usr/bin/env node
/**
 * Tests unitarios para el subsistema simbolico.
 *
 * Valida invariantes que los samplers deben cumplir, independientes de la
 * implementacion concreta de cada modulo. Se centra en la logica pura:
 *   - weighted-pick
 *   - signature enforcement
 *   - token parsing (joint format "degree:duration")
 *   - scale-degree → MIDI resolution
 *   - shape del modelo entrenado
 *
 * Cero dependencias runtime (ni browser ni window). Corre en Node en ~1s.
 * Exit 0 si todos los tests pasan, 1 si alguno falla.
 *
 * Uso:  node scripts/validate/sampler-unit-tests.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, message) {
  if (condition) { passed += 1; return; }
  failed += 1;
  failures.push(message);
}

function test(name, fn) {
  const startCount = failed;
  try {
    fn();
    if (failed === startCount) console.log(`  ✓ ${name}`);
    else console.log(`  ✗ ${name}`);
  } catch (error) {
    failed += 1;
    failures.push(`${name}: threw ${error.message}`);
    console.log(`  ✗ ${name} (exception: ${error.message})`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

// =====================================================================
// Implementaciones de referencia (espejadas de los samplers reales pero
// sin dependencias de window). Los tests las ejercen para validar la
// semantica esperada.
// =====================================================================

function weightedPick(probabilityMap, rng = Math.random) {
  const entries = Object.entries(probabilityMap || {});
  if (entries.length === 0) return null;
  const total = entries.reduce((sum, [, probability]) => sum + probability, 0);
  if (total <= 0) return entries[0][0];
  let roll = rng() * total;
  for (const [token, probability] of entries) {
    roll -= probability;
    if (roll <= 0) return token;
  }
  return entries[entries.length - 1][0];
}

function parseJointToken(token) {
  const string = String(token || '');
  const colonIndex = string.indexOf(':');
  if (colonIndex === -1) return { degree: string, duration: 2 };
  const duration = Number(string.slice(colonIndex + 1));
  return {
    degree: string.slice(0, colonIndex),
    duration: Number.isFinite(duration) && duration > 0 ? duration : 2
  };
}

const ROMAN_SEMITONES = {
  'I': 0, 'i': 0, 'bII': 1, 'II': 2, 'ii': 2, 'bIII': 3, 'III': 3, 'iii': 4,
  'IV': 5, 'iv': 5, '#IV': 6, 'bV': 6, 'V': 7, 'v': 7,
  'bVI': 8, 'VI': 8, 'vi': 9, 'bVII': 10, 'VII': 10, 'vii': 11
};
const SCALE_DEGREE_SEMITONES = {
  '1': 0, '2': 2, '3': 4, '4': 5, '5': 7, '6': 9, '7': 11,
  'b2': 1, 'b3': 3, 'b5': 6, 'b6': 8, 'b7': 10, 'b9': 13, '#4': 6, '#5': 8, '#9': 15
};

function scaleDegreeToMidi(degree, chordSymbol, keyRootMidi) {
  const keyMidi = Number.isFinite(keyRootMidi) ? keyRootMidi : 60;
  const chordOffset = Number.isFinite(ROMAN_SEMITONES[normalizeRomanSymbol(chordSymbol)]) ? ROMAN_SEMITONES[normalizeRomanSymbol(chordSymbol)] : 0;
  const degreeOffset = Number.isFinite(SCALE_DEGREE_SEMITONES[degree]) ? SCALE_DEGREE_SEMITONES[degree] : 0;
  return Math.max(0, Math.min(127, keyMidi + chordOffset + degreeOffset));
}

function normalizeRomanSymbol(chordSymbol) {
  const cleaned = String(chordSymbol || 'I')
    .replace(/_.*/, '')
    .replace(/x+$/i, '')
    .replace(/[°ø+]/g, '')
    .trim();
  if (ROMAN_SEMITONES[cleaned] != null) return cleaned;
  const accidental = cleaned.match(/^([b#])(.+)$/);
  if (accidental) {
    const normalized = accidental[1] + accidental[2].toUpperCase();
    if (ROMAN_SEMITONES[normalized] != null) return normalized;
  }
  const upper = cleaned.toUpperCase();
  if (ROMAN_SEMITONES[upper] != null) return upper;
  const lower = cleaned.toLowerCase();
  if (ROMAN_SEMITONES[lower] != null) return lower;
  return cleaned;
}

function applySignatureEnforcement(pattern, signature) {
  if (!signature) return pattern;
  const result = pattern.slice();
  if (Array.isArray(signature.required)) {
    for (const step of signature.required) if (step >= 0 && step < result.length) result[step] = 1;
  }
  if (Array.isArray(signature.forbidden)) {
    for (const step of signature.forbidden) if (step >= 0 && step < result.length) result[step] = 0;
  }
  return result;
}

// Simple deterministic RNG para tests reproducibles.
function makeRNG(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

// =====================================================================
// TESTS
// =====================================================================

function runWeightedPickTests() {
  section('[weightedPick]');

  test('empty map returns null', () => {
    assert(weightedPick({}) === null, 'empty → null');
    assert(weightedPick(null) === null, 'null → null');
    assert(weightedPick(undefined) === null, 'undefined → null');
  });

  test('single entry always picks it', () => {
    assert(weightedPick({ a: 1 }) === 'a', 'single → that entry');
    assert(weightedPick({ b: 0.001 }) === 'b', 'tiny prob still picks');
  });

  test('distribution approximates probabilities', () => {
    const map = { a: 0.7, b: 0.2, c: 0.1 };
    const rng = makeRNG(42);
    const counts = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 10000; i += 1) counts[weightedPick(map, rng)] += 1;
    const pA = counts.a / 10000;
    assert(pA > 0.65 && pA < 0.75, `a observed ${pA.toFixed(3)} should be ~0.70`);
    assert(counts.b > 1500 && counts.b < 2500, `b observed ${counts.b} should be ~2000`);
  });

  test('zero total falls back to first entry', () => {
    assert(weightedPick({ a: 0, b: 0 }) === 'a', 'all zero → first');
  });
}

function runTokenParseTests() {
  section('[parseJointToken]');

  test('parses simple joint token', () => {
    const result = parseJointToken('3:2');
    assert(result.degree === '3', `degree "3", got "${result.degree}"`);
    assert(result.duration === 2, `duration 2, got ${result.duration}`);
  });

  test('parses flat/sharp degrees', () => {
    assert(parseJointToken('b3:4').degree === 'b3', 'b3 degree preserved');
    assert(parseJointToken('b3:4').duration === 4, 'duration=4');
    assert(parseJointToken('#4:1').degree === '#4', '#4 degree preserved');
  });

  test('legacy token sin duration → default 2', () => {
    const result = parseJointToken('5');
    assert(result.degree === '5', 'degree');
    assert(result.duration === 2, 'default duration');
  });

  test('invalid duration → default 2', () => {
    assert(parseJointToken('1:abc').duration === 2, 'NaN duration → 2');
    assert(parseJointToken('1:0').duration === 2, 'zero duration → 2');
    assert(parseJointToken('1:-5').duration === 2, 'negative duration → 2');
  });

  test('empty/null safe', () => {
    assert(parseJointToken('').degree === '', 'empty degree');
    assert(parseJointToken(null).degree === '', 'null handled');
  });
}

function runMidiResolutionTests() {
  section('[scaleDegreeToMidi]');

  test('I chord degree 1 in C major = C4', () => {
    assert(scaleDegreeToMidi('1', 'I', 60) === 60, 'C4 = 60');
  });

  test('V chord in C major = G', () => {
    assert(scaleDegreeToMidi('1', 'V', 60) === 67, 'G root = 67');
    assert(scaleDegreeToMidi('5', 'V', 60) === 74, 'G+5 = D5 = 74');
  });

  test('vi chord in C major = A minor', () => {
    assert(scaleDegreeToMidi('1', 'vi', 60) === 69, 'A = 69');
    assert(scaleDegreeToMidi('b3', 'vi', 60) === 72, 'A+b3 = C5 = 72');
  });

  test('bVII chord = flat 7 of key', () => {
    assert(scaleDegreeToMidi('1', 'bVII', 60) === 70, 'bVII root = Bb = 70');
  });
  test('lowercase accidental roman symbols normalize', () => {
    assert(scaleDegreeToMidi('1', 'bvii', 60) === 70, 'bvii root = Bb = 70');
    assert(scaleDegreeToMidi('1', '#iv', 60) === 66, '#iv root = F# = 66');
    assert(scaleDegreeToMidi('1', 'bvi_dim', 60) === 68, 'bvi_dim root = Ab = 68');
  });

  test('MIDI clamped to [0, 127]', () => {
    assert(scaleDegreeToMidi('1', 'I', -100) === 0, 'negative clamped to 0');
    assert(scaleDegreeToMidi('7', 'vii', 127) === 127, 'high clamped to 127');
  });

  test('unknown degree/chord → 0 offset', () => {
    assert(scaleDegreeToMidi('unknown', 'I', 60) === 60, 'unknown degree → no offset');
    assert(scaleDegreeToMidi('1', 'bloopXII', 60) === 60, 'unknown chord → no offset');
  });
}

function runSignatureTests() {
  section('[applySignatureEnforcement]');

  test('required steps forced to 1', () => {
    const pattern = new Array(16).fill(0);
    const signature = { required: [0, 4, 8, 12] };
    const result = applySignatureEnforcement(pattern, signature);
    assert(result[0] === 1 && result[4] === 1 && result[8] === 1 && result[12] === 1, 'downbeats forced');
    assert(result[1] === 0 && result[5] === 0, 'non-required stays 0');
  });

  test('forbidden steps forced to 0', () => {
    const pattern = new Array(16).fill(1);
    const signature = { forbidden: [0, 8] };
    const result = applySignatureEnforcement(pattern, signature);
    assert(result[0] === 0 && result[8] === 0, 'forbidden cleared');
    assert(result[4] === 1 && result[12] === 1, 'others preserved');
  });

  test('required + forbidden coexist', () => {
    const pattern = new Array(16).fill(0);
    const signature = { required: [4, 12], forbidden: [0, 8] };
    const result = applySignatureEnforcement(pattern, signature);
    assert(result[0] === 0 && result[4] === 1 && result[8] === 0 && result[12] === 1, 'both applied');
  });

  test('out-of-bounds steps ignored', () => {
    const pattern = new Array(16).fill(0);
    const signature = { required: [-1, 4, 100] };
    const result = applySignatureEnforcement(pattern, signature);
    assert(result[4] === 1, 'valid step applied');
    assert(result.length === 16, 'length unchanged');
  });

  test('signature null → pattern unchanged', () => {
    const pattern = [1, 0, 1, 0];
    const result = applySignatureEnforcement(pattern, null);
    assert(result.length === 4, 'length preserved');
    assert(JSON.stringify(result) === JSON.stringify(pattern), 'identical output');
  });
}

function runModelShapeTests() {
  section('[model shape]');

  const chordPath = path.join(REPO_ROOT, 'assets/models/chord-ngram-v1.json');
  const drumsPath = path.join(REPO_ROOT, 'assets/models/drums-positional-v1.json');
  const melodyPath = path.join(REPO_ROOT, 'assets/models/melody-ngram-v1.json');

  if (!fs.existsSync(chordPath)) {
    console.log('  ⊘ chord model not found (skip; run scripts/train/chord-ngram.js)');
  } else {
    const chord = JSON.parse(fs.readFileSync(chordPath, 'utf8'));
    test('chord model: has stats+byGenre+version', () => {
      assert(typeof chord.version === 'number', 'version');
      assert(typeof chord.stats === 'object', 'stats');
      assert(typeof chord.byGenre === 'object', 'byGenre');
    });
    test('chord model: every genre has starts+transitions', () => {
      for (const g of Object.keys(chord.byGenre)) {
        const model = chord.byGenre[g];
        assert(typeof model.starts === 'object', `${g}.starts`);
        assert(typeof model.transitions === 'object', `${g}.transitions`);
      }
    });
  }

  if (!fs.existsSync(drumsPath)) {
    console.log('  ⊘ drums model not found');
  } else {
    const drums = JSON.parse(fs.readFileSync(drumsPath, 'utf8'));
    test('drums model: stepsPerBar=16 y tracks array', () => {
      assert(drums.stepsPerBar === 16, 'stepsPerBar 16');
      assert(Array.isArray(drums.tracks), 'tracks array');
    });
    test('drums model: cada (genero,track) tiene hitProbability de 16 steps', () => {
      for (const g of Object.keys(drums.byGenre)) {
        for (const track of drums.tracks) {
          const tm = drums.byGenre[g][track];
          if (!tm) continue;
          assert(Array.isArray(tm.hitProbability) && tm.hitProbability.length === 16,
            `${g}/${track}: hitProbability length=${tm.hitProbability?.length}`);
          for (const p of tm.hitProbability) {
            assert(typeof p === 'number' && p >= 0 && p <= 1, `${g}/${track}: prob out of [0,1]: ${p}`);
          }
        }
      }
    });
  }

  if (!fs.existsSync(melodyPath)) {
    console.log('  ⊘ melody model not found');
  } else {
    const melody = JSON.parse(fs.readFileSync(melodyPath, 'utf8'));
    test('melody model: vocab no vacio y cada contexto tiene starts+transitions', () => {
      assert(Array.isArray(melody.stats.vocab) && melody.stats.vocab.length > 0, 'vocab');
      for (const g of Object.keys(melody.byGenre)) {
        const genreModel = melody.byGenre[g];
        assert(typeof genreModel.byChord === 'object', `${g}.byChord`);
        for (const chord of Object.keys(genreModel.byChord)) {
          const cm = genreModel.byChord[chord];
          assert(typeof cm.starts === 'object', `${g}/${chord}.starts`);
          assert(typeof cm.transitions === 'object', `${g}/${chord}.transitions`);
        }
      }
    });
    test('melody model: formato ritmico detectado (joint tokens)', () => {
      const isRhythmic = melody.stats.vocab.some((t) => String(t).includes(':'));
      assert(isRhythmic, 'vocab contiene tokens "degree:duration"');
    });
  }
}

function runEdgeCaseTests() {
  section('[edge cases]');

  test('weightedPick con probabilidades extremas no crashea', () => {
    assert(weightedPick({ a: 1e-20 }) === 'a', 'tiny prob');
    assert(weightedPick({ a: 1e20, b: 1e20 }) !== null, 'huge probs');
  });

  test('parseJointToken con caracteres extraños', () => {
    assert(parseJointToken('b3:2:extra').duration === 2, 'ignora 2do colon como texto');
    assert(parseJointToken(':4').degree === '', 'degree vacio');
  });

  test('scaleDegreeToMidi con keyRoot no finito', () => {
    assert(scaleDegreeToMidi('1', 'I', NaN) === 60, 'NaN → 60 default');
    assert(scaleDegreeToMidi('1', 'I', undefined) === 60, 'undefined → 60');
  });
}

// =====================================================================
function main() {
  console.log('=== sampler-unit-tests ===');
  runWeightedPickTests();
  runTokenParseTests();
  runMidiResolutionTests();
  runSignatureTests();
  runModelShapeTests();
  runEdgeCaseTests();

  console.log(`\n=== RESUMEN ===`);
  console.log(`  Pasaron: ${passed}`);
  console.log(`  Fallos:  ${failed}`);
  if (failed > 0) {
    console.log(`\n✗ FAIL`);
    failures.forEach((f) => console.log(`  · ${f}`));
    process.exit(1);
  }
  console.log(`\n✓ PASS`);
  process.exit(0);
}

main();
