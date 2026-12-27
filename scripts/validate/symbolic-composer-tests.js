#!/usr/bin/env node
/**
 * Tests de integracion del orquestador SymbolicComposer.
 *
 * Carga el modulo via vm con un mock-window + mock-samplers, luego valida
 * la API publica: beginSyncCycle, generateMelodyForClip, generateDrumsForGenre,
 * enrichChordPool, clearMemory, getStats.
 *
 * Invariantes principales:
 *   - duplicate-prevention: solo el primer lead por ciclo recibe melody
 *   - flag SYMBOLIC_SAMPLERS_ENABLED=false desactiva todo
 *   - generateDrumsForGenre retorna canonical cuando sampler no esta listo
 *   - enrichChordPool es idempotente
 *   - memoryKeys se rellena tras generar melody
 *
 * Uso:  node scripts/validate/symbolic-composer-tests.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const ORCHESTRATOR_PATH = path.join(REPO_ROOT, 'src/core/symbolic-composer.js');

let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, message) {
  if (condition) { passed += 1; return; }
  failed += 1;
  failures.push(message);
}

function test(name, fn) {
  const before = failed;
  try {
    fn();
    if (failed === before) console.log(`  ✓ ${name}`);
    else console.log(`  ✗ ${name}`);
  } catch (error) {
    failed += 1;
    failures.push(`${name}: ${error.message}`);
    console.log(`  ✗ ${name} (exception: ${error.message})`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

// =====================================================================
// Construir sandbox con mocks de window + samplers
// =====================================================================

function buildSandbox(overrides = {}) {
  const mockState = {
    autoComposerBandChordSymbol: 'I',
    autoComposerBandSection: 'verse',
    autoComposerScale: 'major',
    autoComposerGenre: 'pop',
    autoComposerPhraseRoot: 48,
    autoComposerMacroPhase: 'loop'
  };

  const mockMelodySampler = {
    isReady: () => true,
    generateRhythmicPhrase: (genre, chord) => ({
      tokens: ['1:2', '3:2', '5:2', '3:2', '1:2', '2:2', '3:2', '5:2'],
      degrees: ['1', '3', '5', '3', '1', '2', '3', '5'],
      durations: [2, 2, 2, 2, 2, 2, 2, 2],
      totalDuration: 16
    }),
    generatePhrase: () => ['1', '3', '5', '3'],
    toMidi: (degree, chord, keyRoot) => {
      const DEG = { '1':0,'2':2,'3':4,'4':5,'5':7 };
      const ROMAN = { 'I':0, 'V':7, 'vi':9 };
      return (keyRoot || 60) + (ROMAN[chord] || 0) + (DEG[degree] || 0);
    }
  };

  const mockDrumsSampler = {
    isReady: () => true,
    pickDrummerBasePattern: (genre, canonical) => {
      if (!canonical) return null;
      return {
        kick: canonical.kick,
        snare: canonical.snare,
        hihat: canonical.hihat,
        _learned: true
      };
    }
  };

  const mockChordSampler = {
    isReady: () => true,
    injectLearnedProgressions: () => ['learned_pop_1', 'learned_rock_1']
  };

  const mockWindow = {
    SYMBOLIC_SAMPLERS_ENABLED: true,
    LEARNED_MELODY_CHANCE: 1.0,           // siempre trigger para tests deterministas
    LEARNED_MELODY_LOG: false,
    LEARNED_DRUMS_LOG: false,
    LEARNED_MELODY_SECTION_AWARE: true,
    LEARNED_MELODY_CROSS_BAR: true,
    state: mockState,
    MelodyNgramSampler: mockMelodySampler,
    DrumsPositionalSampler: mockDrumsSampler,
    ChordNgramSampler: mockChordSampler,
    AUTO_COMPOSER_LEARNED_HARMONY: { pop: { temperature: 0.85 } },
    AUTO_COMPOSER_SECTION_MELODY_PROFILES: {
      verse: { centerPitch: 60, temperature: 1.0, pitchRangeMax: 76 },
      chorus: { centerPitch: 72, temperature: 1.1, pitchRangeMax: 84, resetOnTransition: true }
    },
    AUTO_COMPOSER_SCALE_MAP: {
      major: [0, 2, 4, 5, 7, 9, 11],
      minor: [0, 2, 3, 5, 7, 8, 10]
    },
    ...overrides.window
  };

  return {
    window: mockWindow,
    console: { log: () => {}, warn: () => {} },
    createMidiNote: (pitch, startStep, durationSteps, velocity) => ({ pitch, startStep, durationSteps, velocity })
  };
}

function loadOrchestrator(sandbox) {
  const code = fs.readFileSync(ORCHESTRATOR_PATH, 'utf8');
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'symbolic-composer.js' });
  return sandbox.window.SymbolicComposer;
}

// =====================================================================
// TESTS
// =====================================================================

function runApiShapeTests() {
  section('[API shape]');
  const sandbox = buildSandbox();
  const composer = loadOrchestrator(sandbox);

  test('orquestador expone métodos públicos', () => {
    assert(typeof composer === 'object', 'SymbolicComposer es objeto');
    assert(typeof composer.generateMelodyForClip === 'function', 'generateMelodyForClip');
    assert(typeof composer.generateDrumsForGenre === 'function', 'generateDrumsForGenre');
    assert(typeof composer.enrichChordPool === 'function', 'enrichChordPool');
    assert(typeof composer.beginSyncCycle === 'function', 'beginSyncCycle');
    assert(typeof composer.clearMemory === 'function', 'clearMemory');
    assert(typeof composer.getStats === 'function', 'getStats');
  });

  test('getStats retorna estructura esperada', () => {
    const stats = composer.getStats();
    assert(typeof stats === 'object', 'stats es objeto');
    assert(typeof stats.enabled === 'boolean', 'enabled booleano');
    assert(typeof stats.stats === 'object', 'stats.stats objeto');
    assert(typeof stats.stats.melodiesGenerated === 'number', 'melodiesGenerated contador');
    assert(typeof stats.stats.drumsGenerated === 'number', 'drumsGenerated contador');
    assert(typeof stats.stats.melodiesSkippedDuplicate === 'number', 'melodiesSkippedDuplicate contador');
    assert(typeof stats.memoryKeys === 'number', 'memoryKeys contador');
    assert(typeof stats.chordPoolEnriched === 'boolean', 'chordPoolEnriched booleano');
  });

  test('enabled sigue la composición de flags', () => {
    assert(composer.enabled === true, 'enabled=true por defecto con flag ON');
  });
}

function runFlagTests() {
  section('[flag gating]');

  test('SYMBOLIC_SAMPLERS_ENABLED=false desactiva todo', () => {
    const sandbox = buildSandbox({ window: { SYMBOLIC_SAMPLERS_ENABLED: false } });
    const composer = loadOrchestrator(sandbox);
    assert(composer.enabled === false, 'enabled=false cuando flag global off');
    const melodyResult = composer.generateMelodyForClip({ trackId: 'guitar_lead' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    assert(melodyResult === null, 'melody retorna null con flag off');
    const drumsResult = composer.generateDrumsForGenre('rock', { kick: [1], snare: [0] });
    assert(drumsResult.kick[0] === 1 && drumsResult._learned === undefined,
      'drums retorna canonical sin learned flag');
  });

  test('LEARNED_MELODY_CHANCE=0 → no genera', () => {
    const sandbox = buildSandbox({ window: { LEARNED_MELODY_CHANCE: 0 } });
    const composer = loadOrchestrator(sandbox);
    const result = composer.generateMelodyForClip({ trackId: 'guitar_lead' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    assert(result === null, 'chance=0 nunca genera');
  });
}

function runDuplicatePreventionTests() {
  section('[duplicate prevention — fix "dos compositores"]');

  test('solo el PRIMER lead del ciclo recibe melody', () => {
    const sandbox = buildSandbox();
    const composer = loadOrchestrator(sandbox);
    composer.beginSyncCycle('sync-1');

    const firstLead = composer.generateMelodyForClip({ trackId: 'guitar_lead' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    assert(firstLead !== null, 'primer lead recibe melody');
    assert(Array.isArray(firstLead.notes) && firstLead.notes.length > 0, 'notes con contenido');

    const secondLead = composer.generateMelodyForClip({ trackId: 'melody' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    assert(secondLead === null, 'segundo lead del mismo ciclo retorna null (duplicate skipped)');

    const thirdLead = composer.generateMelodyForClip({ trackId: 'solo' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    assert(thirdLead === null, 'tercer lead también bloqueado');
  });

  test('nuevo ciclo reabre oportunidad', () => {
    const sandbox = buildSandbox();
    const composer = loadOrchestrator(sandbox);

    composer.beginSyncCycle('sync-A');
    const a = composer.generateMelodyForClip({ trackId: 'guitar_lead' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    assert(a !== null, 'ciclo A: primer lead OK');

    composer.beginSyncCycle('sync-B');
    const b = composer.generateMelodyForClip({ trackId: 'guitar_lead' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    assert(b !== null, 'ciclo B: primer lead de nuevo OK');
  });

  test('stats.melodiesSkippedDuplicate cuenta los saltos', () => {
    const sandbox = buildSandbox();
    const composer = loadOrchestrator(sandbox);
    composer.beginSyncCycle('sync-count');
    composer.generateMelodyForClip({ trackId: 'guitar_lead' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    composer.generateMelodyForClip({ trackId: 'melody' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    composer.generateMelodyForClip({ trackId: 'lead' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    const stats = composer.getStats();
    assert(stats.stats.melodiesGenerated === 1, `melodiesGenerated esperado=1, got=${stats.stats.melodiesGenerated}`);
    assert(stats.stats.melodiesSkippedDuplicate === 2, `skippedDuplicate esperado=2, got=${stats.stats.melodiesSkippedDuplicate}`);
  });
}

function runMelodyGenerationTests() {
  section('[melody generation]');

  test('genera notas con shape esperado', () => {
    const sandbox = buildSandbox();
    const composer = loadOrchestrator(sandbox);
    composer.beginSyncCycle('melody-shape');
    const result = composer.generateMelodyForClip({ trackId: 'guitar_lead' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    assert(result !== null, 'generó resultado');
    assert(Array.isArray(result.notes), 'notes es array');
    for (const note of result.notes) {
      assert(typeof note.pitch === 'number', 'cada nota tiene pitch número');
      assert(note.pitch >= 36 && note.pitch <= 84, `pitch en rango [36,84], got ${note.pitch}`);
      assert(typeof note.durationSteps === 'number' && note.durationSteps >= 1, 'duration >= 1');
    }
    assert(result.meta && typeof result.meta.chordSymbol === 'string', 'meta con chordSymbol');
  });

  test('cross-bar memory se rellena', () => {
    const sandbox = buildSandbox();
    const composer = loadOrchestrator(sandbox);
    composer.beginSyncCycle('mem-1');
    assert(composer.getStats().memoryKeys === 0, 'memoria vacía al inicio');
    composer.generateMelodyForClip({ trackId: 'guitar_lead' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    assert(composer.getStats().memoryKeys >= 1, 'memoria tiene al menos 1 key tras generar');
  });

  test('clearMemory resetea', () => {
    const sandbox = buildSandbox();
    const composer = loadOrchestrator(sandbox);
    composer.beginSyncCycle('clear-1');
    composer.generateMelodyForClip({ trackId: 'guitar_lead' }, {
      keyRootMidi: 60, chordRootMidi: 60, genre: 'pop', section: 'verse'
    });
    assert(composer.getStats().memoryKeys > 0, 'memoria con datos');
    composer.clearMemory();
    assert(composer.getStats().memoryKeys === 0, 'memoria vacía tras clearMemory');
  });
}

function runDrumsTests() {
  section('[drums generation]');

  test('generateDrumsForGenre con flag on retorna learned', () => {
    const sandbox = buildSandbox();
    const composer = loadOrchestrator(sandbox);
    const canonical = { kick: [1, 0, 0, 0], snare: [0, 0, 1, 0], hihat: [1, 0, 1, 0] };
    const result = composer.generateDrumsForGenre('rock', canonical);
    assert(result._learned === true, 'marcado como learned');
  });

  test('sin sampler listo, retorna canonical', () => {
    const sandbox = buildSandbox({
      window: {
        DrumsPositionalSampler: { isReady: () => false, pickDrummerBasePattern: () => null }
      }
    });
    const composer = loadOrchestrator(sandbox);
    const canonical = { kick: [1, 0], snare: [0, 1], hihat: [1, 1] };
    const result = composer.generateDrumsForGenre('rock', canonical);
    assert(result === canonical, 'devuelve canonical tal cual');
  });
}

function runEnrichTests() {
  section('[chord pool enrichment]');

  test('enrichChordPool es idempotente', () => {
    const sandbox = buildSandbox();
    const composer = loadOrchestrator(sandbox);
    const first = composer.enrichChordPool();
    assert(Array.isArray(first), 'retorna array');
    assert(first.length > 0, 'primera llamada inyecta progresiones');
    assert(composer.getStats().chordPoolEnriched === true, 'flag enriched activo');
    const second = composer.enrichChordPool();
    assert(Array.isArray(second) && second.length === 0, 'segunda llamada no re-inyecta (idempotente)');
  });
}

// =====================================================================
function main() {
  console.log('=== symbolic-composer-tests ===');

  if (!fs.existsSync(ORCHESTRATOR_PATH)) {
    console.error(`✗ FAIL: orquestador no encontrado en ${ORCHESTRATOR_PATH}`);
    process.exit(1);
  }

  runApiShapeTests();
  runFlagTests();
  runDuplicatePreventionTests();
  runMelodyGenerationTests();
  runDrumsTests();
  runEnrichTests();

  console.log('\n=== RESUMEN ===');
  console.log(`  Pasaron: ${passed}`);
  console.log(`  Fallos:  ${failed}`);
  if (failed > 0) {
    console.log('\n✗ FAIL');
    failures.forEach((f) => console.log(`  · ${f}`));
    process.exit(1);
  }
  console.log('\n✓ PASS');
  process.exit(0);
}

main();
