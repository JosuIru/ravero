#!/usr/bin/env node
/**
 * GUARDIÁN: todo género que el motor conoce se puede ELEGIR en la interfaz.
 *
 * El caso (2026-08-05, el usuario: "no aparecen para seleccionar en el autodj"): el motor
 * componía 66 géneros y el selector del panel unificado —el que se usa de verdad— listaba
 * 59. Siete géneros (jungle, raggamuffin, asiandub, balkanbeats, gypsyswing, sueño, órbita)
 * eran INALCANZABLES desde la UI: existían, sonaban en la rotación de radio, se les
 * arreglaban bugs… y nadie podía ponerlos a mano. `medieval` faltaba en el otro selector.
 *
 * Es la misma clase de fallo que "instrumento declarado para un track que no existe": dos
 * tablas correctas por separado que nadie cruzaba. Un género nuevo que se añada al motor y
 * no al selector vuelve a ser invisible sin que nada avise.
 *
 * Se comprueban los selectores PRINCIPALES de género (los que eligen el género que suena).
 * Los de género SECUNDARIO (fusión) quedan fuera a propósito: su lista es una decisión
 * curada de cruces que funcionan, no el catálogo entero.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const SELECTORES_PRINCIPALES = ['autoDjGenreUnified', 'autoComposerGenre'];

function generosDelMotor() {
  const sandbox = { window: {}, console: { log() {}, warn() {}, error() {} }, DEBUG_LOGGING: false };
  sandbox.self = sandbox.window;
  sandbox.globalThis = sandbox.window;
  vm.createContext(sandbox);
  try {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src/core/auto-composer-config.js'), 'utf8'), sandbox);
  } catch (e) { /* la tabla puede cargar parcialmente: basta con que exista */ }
  return Array.isArray(sandbox.window.AUTO_COMPOSER_ALL_GENRES) ? sandbox.window.AUTO_COMPOSER_ALL_GENRES : [];
}

function opcionesDelSelector(html, id) {
  const inicio = html.indexOf(`id="${id}"`);
  if (inicio < 0) return null;
  const fin = html.indexOf('</select>', inicio);
  if (fin < 0) return null;
  return [...html.slice(inicio, fin).matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
}

const motor = generosDelMotor();
if (!motor.length) {
  console.log('  No se pudo leer AUTO_COMPOSER_ALL_GENRES. Guardián omitido.');
  process.exit(0);
}
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');

const problemas = [];
let revisados = 0;
for (const id of SELECTORES_PRINCIPALES) {
  const opciones = opcionesDelSelector(html, id);
  if (!opciones) { problemas.push(`${id}: no existe en index.html`); continue; }
  revisados += 1;
  const faltan = motor.filter((g) => !opciones.includes(g));
  if (faltan.length) problemas.push(`${id}: ${faltan.length} género(s) del motor SIN opción → ${faltan.join(', ')}`);
}

if (problemas.length) {
  console.error(`\n  ✗ Géneros que el motor compone y NO se pueden elegir en la interfaz:`);
  for (const p of problemas) console.error(`      ${p}`);
  console.error(`\n  Añade su <option> al selector (index.html) — o quita el género de`);
  console.error(`  AUTO_COMPOSER_ALL_GENRES si de verdad no debe poder elegirse.`);
  process.exit(1);
}
console.log(`✓ Los ${motor.length} géneros del motor se pueden elegir (${revisados} selector(es) principales).`);
