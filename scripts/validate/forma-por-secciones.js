#!/usr/bin/env node
/**
 * FORMA POR SECCIONES — guardián de la forma que suena (2026-09-11).
 * ======================================================================================
 * Recorre compás a compás UNA canción de cada género (y la siguiente, por las formas que
 * alternan) con las funciones REALES del motor cargadas en un sandbox — reloj macro, perfil de
 * fases, plan de arreglo y contexto de sección — y comprueba lo que el oído nota como "no es una
 * canción":
 *
 *   - ENTRADA A MITAD: un cambio de fase que no cae en el primer compás de una sección.
 *   - SIN FIN DELANTE: un cambio de fase sin isSectionEnd en el compás anterior (el drop o el
 *     break llegan sin redoble ni cadencia: los 18 lectores de fin de sección no se enteran).
 *   - FUERA DE FRASE: una sección que no empieza en múltiplo de 4.
 *   - PLAN QUE NO CUADRA: el plan no mide lo que el ciclo de la canción.
 *   - BANDA DE UN VERSO: un género de banda con menos de dos versos o dos estribillos.
 *   - PLAN DE CLUB PRESTADO: un género sin Drop propio sonando con Intro/Build/Drop/Break.
 *
 * CONTROL NEGATIVO en la misma tanda: con window.FORMA_POR_SECCIONES=false (el reloj por
 * porcentaje de antes) el guardián TIENE que encontrar fallos; si no los encuentra, la vara no
 * muerde y el verde no significa nada → sale ≠0.
 *
 * Uso: node scripts/validate/forma-por-secciones.js [--detalle] [géneros…]   (npm run check:forma)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const argumentos = process.argv.slice(2);
const detalle = argumentos.includes('--detalle');
const generosPedidos = argumentos.filter((a) => !a.startsWith('--'));

function crearMotor(formaPorSecciones) {
  const sandbox = {
    console: { log() {}, warn() {}, error() {} }, DEBUG_LOGGING: false,
    document: { getElementById: () => null, addEventListener() {} },
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)), lerp: (a, b, t) => a + (b - a) * t,
    state: {}, STEPS: 16, autoComposerArrangementPlanCache: new Map(),
  };
  sandbox.window = sandbox;
  if (!formaPorSecciones) sandbox.FORMA_POR_SECCIONES = false;
  vm.createContext(sandbox);
  const cargar = (rel) => vm.runInContext(leer(rel), sandbox, { filename: rel });
  cargar('src/core/normalizers.js');
  cargar('src/core/auto-composer-config.js');
  const plantilla = leer('app.js').match(/const AUTO_DJ_MACRO_PHASE_TEMPLATE = \[[\s\S]*?\];/);
  if (!plantilla) throw new Error('no encuentro AUTO_DJ_MACRO_PHASE_TEMPLATE en app.js');
  vm.runInContext(plantilla[0].replace('const ', 'var '), sandbox);
  for (const rel of ['src/config/arrangement-sections.js', 'src/arrangement/forma-por-secciones.js',
    'src/arrangement/get-scaled-plan.js', 'src/autocomposer/resolve-long-form-bars.js',
    'src/autocomposer/get-genre-arrangement-plan.js', 'src/arrangement/get-plan-for-step.js',
    'src/autocomposer/get-macro-phase-profile.js', 'src/autocomposer/apply-genre-phrase-profile.js',
    'src/autocomposer/apply-macro-structure.js', 'src/arrangement/get-context-for-step.js']) cargar(rel);
  const bandas = sandbox.AUTO_COMPOSER_REAL_BAND_GENRES;
  sandbox.isBandGenre = (g) => bandas.has(g);
  const perfilesEdm = new Set([...leer('src/autodj/edm-engine.js').matchAll(/^\s{4}([a-z]+): \{/gm)].map((m) => m[1]));
  sandbox.EdmEngine = { isEdmGenre: (g) => perfilesEdm.has(g) };
  return sandbox;
}

function recorrerCancion(motor, genero, numeroDeCancion) {
  const st = motor.state = {
    autoComposerEnabled: true, autoComposerGenre: genero, autoComposerSongForm: 'auto', autoComposerSongLengthBars: 'auto',
    autoComposerSongCounter: numeroDeCancion, arrangementEnabled: true, autoComposerSongStartStep: 0, bpm: 120,
    autoComposerBars: 4, autoComposerLivePhraseBars: 8,
  };
  motor.applyAutoComposerGenrePhraseProfile(genero);
  if (st.autoComposerSongForm === 'auto' && typeof motor.aplicarFormaAutomaticaDeCancion === 'function') motor.aplicarFormaAutomaticaDeCancion(genero, st);
  const filas = [];
  for (let compas = 0; compas < 400; compas += 1) {
    st.autoComposerTransportAbsoluteStep = compas * 16; st.playbackStepCounter = compas * 16;
    motor.applyAutoComposerMacroStructure({ soloArco: true });
    if (compas >= st.autoComposerEffectiveCycleBars) break;
    const contexto = motor.getArrangementContextForStep(compas * 16);
    filas.push({ compas, fase: st.autoComposerMacroPhase, seccion: contexto.section.name, dentro: contexto.barInSection, fin: contexto.isSectionEnd });
  }
  return { filas, ciclo: st.autoComposerEffectiveCycleBars, plan: motor.getArrangementPlanForStep(), forma: st.autoComposerSongForm };
}

function fallosDe(motor, genero, numeroDeCancion) {
  const { filas, ciclo, plan, forma } = recorrerCancion(motor, genero, numeroDeCancion);
  const fallos = [];
  filas.forEach((fila, i) => {
    if (i === 0 || filas[i - 1].fase === fila.fase) return;
    if (fila.dentro !== 0) fallos.push(`entrada a mitad: ${fila.fase} en el compás ${fila.compas} (${fila.seccion} +${fila.dentro})`);
    if (!filas[i - 1].fin) fallos.push(`sin fin delante: ${filas[i - 1].fase}→${fila.fase} en el ${fila.compas}`);
  });
  filas.forEach((fila) => { if (fila.dentro === 0 && fila.compas % 4 !== 0) fallos.push(`fuera de frase: ${fila.seccion} empieza en el ${fila.compas}`); });
  if (plan.totalBars !== ciclo) fallos.push(`plan de ${plan.totalBars} compases en un ciclo de ${ciclo}`);
  const nombres = plan.sections.map((s) => s.name);
  if (motor.AUTO_COMPOSER_REAL_BAND_GENRES.has(genero) && !['jazz', 'blues'].includes(genero)) {
    const versos = nombres.filter((n) => /verse|groove/i.test(n)).length;
    const estribillos = nombres.filter((n) => /chorus|hook/i.test(n)).length;
    if (versos < 2 || estribillos < 2) fallos.push(`banda de ${versos} verso(s) y ${estribillos} estribillo(s)`);
  }
  if (nombres.join() === 'Intro,Build,Drop,Break') fallos.push('plan de club prestado (Intro/Build/Drop/Break)');
  return { fallos, ciclo, forma, plan: plan.sections.map((s) => s.name + s.bars).join(' ') };
}

const motor = crearMotor(true);
const generos = (generosPedidos.length ? generosPedidos : [...motor.AUTO_COMPOSER_ALL_GENRES]).filter((g) => g !== 'auto');
let conFallos = 0;
for (const genero of generos) {
  for (const numero of [0, 1]) {
    const r = fallosDe(motor, genero, numero);
    if (detalle || r.fallos.length) console.log(`${r.fallos.length ? '✗' : '✓'} ${genero}#${numero} ${r.forma} ${r.ciclo}c · ${r.plan}`);
    r.fallos.slice(0, 4).forEach((f) => console.log(`    ${f}`));
    if (r.fallos.length) conFallos += 1;
  }
}

// Control negativo: el reloj por porcentaje de antes TIENE que suspender.
const control = crearMotor(false);
let controlConFallos = 0;
for (const genero of generos) if (fallosDe(control, genero, 0).fallos.length) controlConFallos += 1;

console.log(`\nFORMA POR SECCIONES · ${generos.length} géneros × 2 canciones · canciones con fallos: ${conFallos}`);
console.log(`control negativo (FORMA_POR_SECCIONES=false): ${controlConFallos}/${generos.length} géneros con fallos`);
if (controlConFallos === 0) { console.error('✗ el control negativo no encuentra nada: la vara no muerde'); process.exit(1); }
process.exit(conFallos ? 1 : 0);
