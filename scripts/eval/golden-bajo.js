#!/usr/bin/env node
/**
 * GOLDEN DEL GENERADOR DE BAJO (red para refactors)
 * ============================================================================
 * Hermano de golden-compositor.js, y nace de un caso real: el 2026-09-04 dos knobs
 * (BAJO_CONDUCCION_DIATONICA y ARMONIA_ESCALA_MADRE) se dejaron ENCENDIDOS por defecto
 * contra el veredicto escrito a su lado, y la primera señal de que la música se había
 * "aplanado" llegó del OÍDO del usuario, días después. Un golden de estas notas habría
 * puesto el cambio en el diff del commit, que es donde se ve gratis.
 *
 * `generateBassLineForClip` es un buen sitio para una red así: entra un acorde y sale
 * una lista de notas MIDI. Determinista si se siembra el RNG — nada de audio, ni de
 * navegador, ni de timing (la lección de eval:quality no-determinista).
 *
 * QUÉ VIGILA, y esto es lo importante: NO dice si el bajo suena bien — eso solo lo dice
 * el oído. Dice si CAMBIÓ. Golden intacto tras un refactor = no tocaste la música, solo
 * el código. Golden distinto sin querer = regresión, y el diff señala dónde.
 *
 * Si el cambio es INTENCIONADO: --update, y que el commit lleve golden + código juntos.
 * El diff del golden ES el changelog musical del cambio.
 *
 * Uso:  node scripts/eval/golden-bajo.js [--update]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const FUENTE_MODO = path.join(RAIZ, 'src/autodj/bass-origen-y-modo.js');   // el sello de origen y el ajuste al modo (2026-09-07): la página lo carga antes del generador
const FUENTE = path.join(RAIZ, 'src/autodj/bass-line-generator.js');
const GOLDEN = path.join(__dirname, 'golden', 'bajo.golden.json');
const SEMILLA = 20260904;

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

const ESCALAS = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
};

function construirSandbox(caso) {
  const intervalos = ESCALAS[caso.escala] || ESCALAS.minor;
  const sandbox = {
    window: {
      state: {
        autoComposerGenre: caso.genero,
        autoComposerScale: caso.escala,
        autoComposerPhraseRoot: caso.tonica,
        autoComposerMacroPhase: caso.seccion,
        autoComposerEnergy: 0.6,
        playing: true,
        patterns: {},
      },
      // La escala viva y los grados: el bajo los consulta para decidir si una nota de
      // paso sale de la escala o es cromática. Deterministas a propósito — lo que se
      // vigila es la DECISIÓN del generador, no de dónde saca la escala.
      getAutoComposerScaleIntervals: () => intervalos.slice(),
      getLiveScaleDegrees: () => intervalos.map((i) => (caso.tonica + i) % 12),
      getAutoComposerEnergy01: () => 0.6,
      getGenreTrackInstrument: () => 'bass',
      raizPedalDelCompas: (opciones) => opciones.raizOriginal,
      balkanMeter: null,
    },
    console: { log: () => {}, warn: () => {}, error: () => {} },
    createMidiNote: (pitch, startStep, durationSteps, velocity) => ({ pitch, startStep, durationSteps, velocity }),
    Math: Object.create(Math),
  };
  sandbox.Math.random = crearPrng(SEMILLA);
  return sandbox;
}

function cargarGenerador(sandbox) {
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(FUENTE_MODO, 'utf8'), sandbox, { filename: 'bass-origen-y-modo.js' });
  vm.runInContext(fs.readFileSync(FUENTE, 'utf8'), sandbox, { filename: 'bass-line-generator.js' });
  return sandbox.window.generateBassLineForClip;
}

// Matriz de casos: las familias con idioma propio (walking, tumbao, offbeat, electrónica,
// rock) sobre progresiones cortas. Ampliar es barato: añadir aquí y --update.
const CASOS = [];
for (const genero of ['rock', 'funk', 'reggae', 'salsa', 'jazz', 'house', 'trance', 'metal']) {
  for (const escala of ['minor', 'major', 'dorian']) {
    for (const progresion of [[36, 36, 41, 43], [36, 43, 41, 36]]) {
      CASOS.push({ genero, escala, progresion, tonica: 36, seccion: 'loop' });
    }
  }
}

function generar() {
  const salida = {};
  for (const caso of CASOS) {
    const clave = `${caso.genero}/${caso.escala}/${caso.progresion.join('-')}`;
    let notas;
    try {
      const generar = cargarGenerador(construirSandbox(caso));
      if (typeof generar !== 'function') { salida[clave] = 'SIN GENERADOR'; continue; }
      notas = generar({
        chordRoot: caso.progresion[0],
        chordRootPerBar: caso.progresion,
        bars: 4,
        barOffset: 0,
        stepsPerBar: 16,
        genre: caso.genero,
        energy: 0.6,
        velocityBase: 104,
        kickPattern: [true, false, false, false, false, false, true, false,
          false, false, true, false, false, false, false, false],
      });
    } catch (error) {
      salida[clave] = 'ERROR: ' + error.message;
      continue;
    }
    // Familias sin bajo propio devuelven null a propósito: eso también se congela.
    salida[clave] = Array.isArray(notas)
      ? notas.map((n) => `${n.pitch}@${n.startStep}+${n.durationSteps}v${n.velocity}`)
      : String(notas);
  }
  return salida;
}

function main() {
  const actual = generar();
  const actualizar = process.argv.includes('--update');

  if (actualizar || !fs.existsSync(GOLDEN)) {
    fs.mkdirSync(path.dirname(GOLDEN), { recursive: true });
    fs.writeFileSync(GOLDEN, JSON.stringify(actual, null, 2) + '\n');
    const conNotas = Object.values(actual).filter((v) => Array.isArray(v)).length;
    console.log(`Golden del bajo escrito: ${Object.keys(actual).length} casos (${conNotas} con notas).`);
    return;
  }

  const golden = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
  const diferencias = [];
  for (const clave of new Set([...Object.keys(golden), ...Object.keys(actual)])) {
    const antes = JSON.stringify(golden[clave]);
    const ahora = JSON.stringify(actual[clave]);
    if (antes !== ahora) diferencias.push({ clave, antes, ahora });
  }

  if (!diferencias.length) {
    console.log(`✓ Golden del bajo intacto (${Object.keys(golden).length} casos, semilla ${SEMILLA}).`);
    return;
  }
  console.error(`\n✗ EL BAJO TOCA OTRAS NOTAS que el golden (${diferencias.length} de ${Object.keys(golden).length} casos):\n`);
  for (const d of diferencias.slice(0, 6)) {
    console.error('  ' + d.clave);
    console.error('    antes: ' + String(d.antes).slice(0, 150));
    console.error('    ahora: ' + String(d.ahora).slice(0, 150));
  }
  if (diferencias.length > 6) console.error(`  … y ${diferencias.length - 6} casos más.`);
  console.error('\n  Si el cambio es INTENCIONADO: node scripts/eval/golden-bajo.js --update');
  console.error('  y que el commit lleve golden + código juntos — el diff es el changelog musical.\n');
  process.exit(1);
}

main();
