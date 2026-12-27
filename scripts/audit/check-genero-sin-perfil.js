#!/usr/bin/env node
/**
 * GUARDIÁN — géneros sin perfil propio, que acaban componiendo con el de `mixed`.
 * ============================================================================
 * `AUTO_COMPOSER_GENRE_PROFILES` gobierna el carácter de la composición: cuánto se
 * desvía el motor (chaosMin/chaosMax), cuánto muta, cuántos fills mete, qué modos de
 * acorde y qué arpegios entran, la densidad y el reverb. Un género que no tiene entrada
 * ahí no falla ni avisa: el getter lo manda a `AUTO_COMPOSER_GENRE_PROFILES.mixed`
 * (`autocomposer-getters.js`), que es un perfil de ELECTRÓNICA HÍBRIDA con el chaosMax
 * más alto del catálogo después de hardtechno: 0,78.
 *
 * Medido el 2026-09-21: jazz, funk, hardrock, flamenco y raggamuffin corren así. El
 * flamenco, cuyo compás es de los más estrictos que existen, compone hoy con el doble de
 * desvío que arabic (0,38) y casi el triple que reggae (0,24). Lo detectó la auditoría del
 * AutoDJ del 08-12 y seguía igual seis semanas después, porque nada lo vigilaba.
 *
 * Es la misma familia de fallo que ya tiene catalogada `check:perfilgen` —"sistema bien
 * hecho, mal poblado"—, pero en la tabla de al lado: allí era el generador de melodía
 * pentatónica cayendo al perfil de blues; aquí es el perfil de composición entero cayendo
 * al de electrónica.
 *
 * NO FALLA POR LOS QUE YA ESTÁN: el baseline de abajo es deuda conocida, y arreglarla
 * cambia el sonido de cinco géneros troncales (16-19 campos cada uno), así que es una
 * decisión de OÍDO, no de guardián. Lo que este guardián impide es que la lista CREZCA:
 * un género nuevo sin perfil se caza aquí y no dentro de seis semanas.
 *
 * Los tres géneros VIRTUALES del baseline (sueno, orbita, palimpsesto-hard) son otro caso:
 * reescriben el género al tronco en runtime, así que probablemente nunca consulten su
 * propio perfil. Están anotados aparte porque confirmarlo pide medir en vivo.
 *
 * Uso: node scripts/audit/check-genero-sin-perfil.js   (npm run check:generosinperfil)
 */
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');

const REPO = path.resolve(__dirname, '..', '..');

// Deuda conocida al crear el guardián (2026-09-21). Quitar de aquí al darles perfil.
const BASELINE = new Set(['jazz', 'funk', 'hardrock', 'flamenco', 'raggamuffin']);
// Virtuales: resuelven por el género tronco, así que el perfil propio puede no consultarse.
const VIRTUALES = new Set(['sueno', 'orbita', 'palimpsesto-hard', 'taller', 'asia', 'dub']);   // taller 🏭 (11-05): virtual sobre industrial

function cargarTablas() {
  const mudo = { log() {}, warn() {}, error() {}, info() {}, debug() {}, trace() {} };
  const nodo = {
    style: {}, dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, appendChild() {}, addEventListener() {},
    querySelector: () => null, querySelectorAll: () => [],
  };
  const entorno = {
    console: mudo, Math, Date, JSON, performance: { now: () => 0 },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: () => 0,
    navigator: { userAgent: 'node' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    state: {}, AudioContext: function AudioContextStub() {},
  };
  entorno.window = entorno;
  entorno.globalThis = entorno;
  entorno.self = entorno;
  entorno.document = {
    createElement: () => ({ ...nodo }), createElementNS: () => ({ ...nodo }),
    getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, body: { ...nodo }, head: { ...nodo },
  };
  // Lo piden los samplers n-gram al cargarse; aquí solo interesan las tablas.
  entorno.scheduleModelLoad = () => {};
  entorno.scheduleModelLoad.flushNow = () => {};
  vm.createContext(entorno);

  const manifest = JSON.parse(fs.readFileSync(path.join(REPO, 'scripts/script-manifest.json'), 'utf8'));
  const lista = (Array.isArray(manifest) ? manifest : manifest.scripts || [])
    .filter((x) => typeof x === 'string' && x.endsWith('.js'));

  // Solo las TABLAS (y el config del que dependen): cargar el motor entero aquí arrancaría
  // timers y no hace ninguna falta para preguntar qué dice una tabla.
  for (const rel of lista) {
    if (!/^src\/(config\/|core\/auto-composer-config)/.test(rel)) continue;
    const archivo = path.join(REPO, rel);
    if (!fs.existsSync(archivo)) continue;
    try {
      vm.runInContext(fs.readFileSync(archivo, 'utf8'), entorno, { filename: rel });
    } catch (error) {
      // Un módulo que no carga sin DOM no invalida la pregunta; si faltara la tabla
      // entera, el guardián lo dice abajo en vez de dar un falso verde.
    }
  }
  return entorno;
}

const entorno = cargarTablas();
const perfiles = entorno.AUTO_COMPOSER_GENRE_PROFILES;
const generos = entorno.AUTO_COMPOSER_ALL_GENRES;

if (!perfiles || !generos || !generos.length) {
  console.error('✗ GUARDIÁN DE PERFIL DE GÉNERO: no se han podido cargar las tablas.');
  console.error('  Sin AUTO_COMPOSER_GENRE_PROFILES / AUTO_COMPOSER_ALL_GENRES no hay nada que comprobar:');
  console.error('  es un fallo del guardián, no un verde. Revisa scripts/script-manifest.json.');
  process.exit(1);
}

const sinPerfil = generos.filter((genero) => !perfiles[genero]);
const nuevos = sinPerfil.filter((genero) => !BASELINE.has(genero) && !VIRTUALES.has(genero));
const chaosDeMixed = perfiles.mixed && perfiles.mixed.chaosMax;

if (nuevos.length) {
  console.error('✗ GUARDIÁN DE PERFIL DE GÉNERO: géneros nuevos sin perfil propio.');
  for (const genero of nuevos) console.error(`    ${genero}`);
  console.error('');
  console.error(`  Sin entrada en AUTO_COMPOSER_GENRE_PROFILES, el getter cae al perfil de \`mixed\``);
  console.error(`  (electrónica híbrida, chaosMax ${chaosDeMixed}): el género compone con un carácter`);
  console.error('  que no es el suyo, sin error y sin aviso.');
  console.error('  Arreglo: darle su entrada en GENRE_OVERRIDES (src/config/auto-composer-profiles.js)');
  console.error('  con el `_base` de su familia. Si es deliberado, añádelo al BASELINE de este archivo.');
  process.exit(1);
}

const pendientes = sinPerfil.filter((genero) => BASELINE.has(genero));
const virtualesVistos = sinPerfil.filter((genero) => VIRTUALES.has(genero));
const resueltos = [...BASELINE].filter((genero) => perfiles[genero]);

console.log(`✓ Sin géneros nuevos sin perfil (${generos.length} géneros, ${Object.keys(perfiles).length} con perfil).`);
if (pendientes.length) {
  console.log(`  Deuda conocida (componen con el perfil de mixed, chaosMax ${chaosDeMixed}): ${pendientes.join(', ')}`);
}
if (virtualesVistos.length) {
  console.log(`  Virtuales (resuelven por el tronco, sin confirmar en vivo): ${virtualesVistos.join(', ')}`);
}
if (resueltos.length) {
  console.log(`  ✔ Ya tienen perfil y salen del baseline: ${resueltos.join(', ')} — quítalos de BASELINE.`);
}
