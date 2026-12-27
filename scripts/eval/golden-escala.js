#!/usr/bin/env node
/**
 * GOLDEN DEL RESOLVEDOR DE ESCALA Y DE LA ARMONÍA VIVA
 * ============================================================================
 * Tercer golden, y cierra el par de la regresión del 2026-09-04: si golden-bajo vigila
 * las notas que TOCA el bajo, este vigila la ESCALA sobre la que todo el motor decide.
 * El otro knob incumplido de aquella noche vive justo aquí (ARMONIA_ESCALA_MADRE: "daba
 * tríadas correctas pero APLANABA", y quedó encendido).
 *
 * Este módulo es la fuente ÚNICA de "¿en qué escala estamos?" y nació de una auditoría en
 * la que OCHO sitios la resolvían por su cuenta y todos fallaban igual: flamenco, maqam,
 * balcánica, celta y gypsyswing perdían su modo —el b2 frigio, la 2ª aumentada— sin que
 * ningún banco tuviera nada malo. Un resolvedor con esa historia merece red.
 *
 * Se carga el mapa de escalas REAL (auto-composer-config.js), no un mock: así el golden
 * vigila también la tabla. Si alguien cambia los grados de "arabic", sale en el diff.
 *
 * Cubre las tres cosas que se rompieron:
 *   · nombres que deben resolver (camelCase, alias, espacios) y los que NO existen,
 *     que deben caer al respaldo CONSERVADOR (minor), nunca a cromática ni a mayor;
 *   · los grados de cada modo, uno a uno;
 *   · la armonía viva sobre pentatónicas y blues, que es lo que tocó el knob.
 *
 * Uso:  node scripts/eval/golden-escala.js [--update]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const FUENTE = path.join(RAIZ, 'src/music/escala-canonica.js');
const CONFIG = path.join(RAIZ, 'src/core/auto-composer-config.js');
const GOLDEN = path.join(__dirname, 'golden', 'escala.golden.json');

/** Saca el AUTO_COMPOSER_SCALE_MAP real del config ejecutándolo en un sandbox aparte. */
function mapaDeEscalasReal() {
  const caja = { window: {}, console: { log() {}, warn() {}, error() {} }, document: undefined };
  vm.createContext(caja);
  try { vm.runInContext(fs.readFileSync(CONFIG, 'utf8'), caja, { filename: 'auto-composer-config.js' }); }
  catch (e) { /* el config hace más cosas; solo interesa la tabla que deje en window */ }
  return caja.window.AUTO_COMPOSER_SCALE_MAP || null;
}

function construirSandbox(mapa, estado, knobs) {
  const sandbox = {
    window: Object.assign({ AUTO_COMPOSER_SCALE_MAP: mapa, state: estado }, knobs || {}),
    console: { log() {}, warn() {}, error() {} },
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(FUENTE, 'utf8'), sandbox, { filename: 'escala-canonica.js' });
  return sandbox.window;
}

// Nombres tal y como llegan de verdad: del mapa, en camelCase, con alias, con ruido, y
// los que NO existen — que son los que provocaron el fallo original.
const NOMBRES = [
  'major', 'minor', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian',
  'harmonicMinor', 'harmonicminor', 'melodicMinor', 'naturalminor', 'ionian',
  'arabic', 'phrygianDominant', 'hungarian', 'blues', 'minorPentatonic',
  'pentatonicMinor', 'pentatonic', 'majorPentatonic', 'chromatic',
  ' Dorian ', 'harmonic-minor', 'HARMONICMINOR',
  'noExisteEsteModo', '', null, undefined,
];

// Los disminuidos medidos el 12-24 y los que deben quedarse: clásica resolviendo y las escalas con racimos.
const PROGRESIONES_CON_DISMINUIDO = [
  ['phrygian', 'reggaeton', [0, 3, 5, 4, 0, 3, 4, 0]], ['harmonicMinor', 'psytrance', [0, 1, 0, 1]],
  ['harmonicMinor', 'dubstep', [0, 3, 6, 5]], ['dorian', 'acid', [5, 0, 0, 0]], ['major', 'disco', [0, 6, 2, 4]],
  ['lydian', 'newage', [0, 4, 5, 3]], ['mixolydian', 'ingravidez', [3, 0, 2]], ['minorPentatonic', 'minimal', [0, 1, 1, 0]],
  ['minor', 'house', [0, 5, 2, 6]], ['minor', 'classical', [0, 1, 4, 0]], ['harmonicMinor', 'cinematic', [0, 5, 6, 0]],
  ['arabic', 'asiandub', [0, 6, 0, 1]],
];

function generar() {
  const mapa = mapaDeEscalasReal();
  const salida = { _mapaCargado: !!mapa, _modosEnElMapa: mapa ? Object.keys(mapa).sort() : null };
  if (!mapa) return salida;

  const api = construirSandbox(mapa, {});
  salida.resolucion = {};
  salida.grados = {};
  for (const nombre of NOMBRES) {
    const clave = String(nombre);
    salida.resolucion[clave] = api.resolverClaveDeEscala(nombre);
    const grados = api.gradosDeEscala(nombre, 'golden');
    salida.grados[clave] = Array.isArray(grados) ? grados.join(',') : String(grados);
  }

  // ARMONÍA VIVA: sobre qué grados se apilan los acordes. Es lo que tocaba el knob
  // incumplido, y por eso se congelan las DOS posiciones — para que se vea la diferencia.
  salida.armoniaViva = {};
  for (const escala of ['minorPentatonic', 'pentatonic', 'blues', 'minor', 'major', 'arabic']) {
    for (const madreEncendida of [false, true]) {
      const api2 = construirSandbox(mapa, { autoComposerScale: escala },
        { ARMONIA_ESCALA_MADRE: madreEncendida });
      const grados = api2.gradosArmonicosVivos('golden');
      salida.armoniaViva[`${escala}/madre=${madreEncendida}`] = Array.isArray(grados) ? grados.join(',') : String(grados);
    }
  }
  // GRADOS QUE CAEN EN DISMINUIDO (2026-12-24): la progresión escrita → la que suena, por escala y género.
  salida.sinDisminuidos = {};
  for (const [escala, genero, grados] of PROGRESIONES_CON_DISMINUIDO) {
    const api3 = construirSandbox(mapa, { autoComposerScale: escala });
    salida.sinDisminuidos[`${escala}/${genero}/${grados.join('-')}`] = api3.EscalaCanonica.gradosSinDisminuidos(grados, genero).join('-');
  }
  return salida;
}

function main() {
  const actual = generar();
  if (process.argv.includes('--update') || !fs.existsSync(GOLDEN)) {
    fs.mkdirSync(path.dirname(GOLDEN), { recursive: true });
    fs.writeFileSync(GOLDEN, JSON.stringify(actual, null, 2) + '\n');
    console.log(`Golden de escala escrito: ${NOMBRES.length} nombres · ${Object.keys(actual.armoniaViva || {}).length} casos de armonía viva.`);
    return;
  }
  const golden = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
  const diferencias = [];
  const comparar = (rama) => {
    const antes = golden[rama] || {};
    const ahora = actual[rama] || {};
    for (const clave of new Set([...Object.keys(antes), ...Object.keys(ahora)])) {
      if (JSON.stringify(antes[clave]) !== JSON.stringify(ahora[clave])) {
        diferencias.push({ clave: rama + '.' + clave, antes: antes[clave], ahora: ahora[clave] });
      }
    }
  };
  if (JSON.stringify(golden._modosEnElMapa) !== JSON.stringify(actual._modosEnElMapa)) {
    diferencias.push({ clave: 'el mapa de escalas', antes: (golden._modosEnElMapa || []).length + ' modos', ahora: (actual._modosEnElMapa || []).length + ' modos' });
  }
  comparar('resolucion'); comparar('grados'); comparar('armoniaViva'); comparar('sinDisminuidos');

  if (!diferencias.length) {
    console.log(`✓ Golden de escala intacto (${NOMBRES.length} nombres, ${Object.keys(actual.armoniaViva).length} casos de armonía).`);
    return;
  }
  console.error(`\n✗ LA ESCALA RESUELVE DISTINTO que el golden (${diferencias.length} casos):\n`);
  for (const d of diferencias.slice(0, 10)) {
    console.error(`  ${d.clave}\n    antes: ${d.antes}\n    ahora: ${d.ahora}`);
  }
  if (diferencias.length > 10) console.error(`  … y ${diferencias.length - 10} más.`);
  console.error('\n  Si es INTENCIONADO: node scripts/eval/golden-escala.js --update (golden + código en el mismo commit).\n');
  process.exit(1);
}

main();
