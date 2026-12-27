#!/usr/bin/env node
/**
 * SECCIONES ALINEADAS — guardián del reloj unificado y del suelo por pista (2026-08-22).
 * ======================================================================================
 * Cuatro cambios encadenados del mismo día tocan el arreglo de TODOS los géneros: respetar
 * los ceros del plan, suelo por pista (clap/snare a 0,12), suelo del kick en los breaks y
 * los dos relojes alineados por nombre de sección. Cada uno se midió en 2-5 géneros. Esto
 * los pasa por los 67, en seco (sin navegador), buscando lo que antes tapaba el suelo y
 * ahora suena tal como está escrito:
 *
 *   - HUECO DE PULSO: una sección que no sea break/intro/outro con kick efectivo < 0,4.
 *     Antes el suelo lo subía a 0,66 sin que nadie lo viera; ahora se aplica el valor.
 *   - SIN BREAK QUE ROMPA: un plan cuyo break/breakdown/bridge tenga el kick por encima
 *     de 0,6 — con el reloj alineado la fase break caerá ahí y NO romperá nada.
 *   - FASE SIN SECCIÓN: fases macro (intro/groove/build/peak/break/outro) para las que el
 *     plan no tiene ninguna sección con nombre equivalente. No es error (cae al reparto
 *     proporcional), pero conviene saberlo: ahí la dramaturgia no manda.
 *
 * Lee las tablas ejecutándolas en un sandbox (no parseando con regex: esa trampa ya costó
 * 7 géneros invisibles en otro guardián). Sale ≠0 solo con HUECO DE PULSO, que es el único
 * que puede sonar roto; el resto informa.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

// Sandbox con lo mínimo que piden los archivos de configuración.
const sandbox = { window: {}, console: { log() {}, warn() {}, error() {} }, state: {}, DEBUG_LOGGING: false };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const archivo of ['src/core/auto-composer-config.js', 'src/config/arrangement-sections.js',
  'src/autocomposer/get-genre-arrangement-plan.js']) {
  try { vm.runInContext(leer(archivo), sandbox, { filename: archivo }); }
  catch (e) { console.error(`✗ no se pudo cargar ${archivo}: ${e.message}`); process.exit(1); }
}
// La decisión de nivel, la REAL (no una copia): se extrae del módulo de audio.
const fuenteNivel = leer('src/arrangement/schedule-note.js');
const ini = fuenteNivel.indexOf('const SUELO_POR_PISTA');
const fin = fuenteNivel.indexOf('window.nivelDeSeccionParaPista = nivelDeSeccionParaPista;');
if (ini < 0 || fin < 0) { console.error('✗ no encuentro nivelDeSeccionParaPista en schedule-note.js'); process.exit(1); }
vm.runInContext(fuenteNivel.slice(ini, fin) + '\nwindow.nivelDeSeccionParaPista = nivelDeSeccionParaPista;', sandbox);

const generos = (sandbox.AUTO_COMPOSER_ALL_GENRES || []).filter((g) => g !== 'auto' && g !== 'mixed');
const obtenerPlan = sandbox.getAutoComposerGenreArrangementPlan;
const nivel = sandbox.nivelDeSeccionParaPista;
if (typeof obtenerPlan !== 'function' || typeof nivel !== 'function') {
  console.error('✗ faltan getAutoComposerGenreArrangementPlan o nivelDeSeccionParaPista'); process.exit(1);
}

const PATRONES = {
  intro: /^intro/i, groove: /^(verse|groove|main|theme)/i, build: /^(build|pre)/i,
  peak: /^(drop|chorus|peak|solo)/i, break: /^(break|down|bridge)/i, outro: /^(outro|end)/i,
};
const ES_BREAK = /break|down|bridge/i;
const ES_BORDE = /intro|outro|end/i;

const huecos = [];
const sinBreak = [];
const fasesSinSeccion = [];
let planesVistos = 0;
const planesPorClave = new Map();

for (const genero of generos) {
  const res = obtenerPlan(genero);
  if (!res || !res.plan) continue;
  planesVistos += 1;
  const { plan, key } = res;
  if (!planesPorClave.has(key)) planesPorClave.set(key, []);
  planesPorClave.get(key).push(genero);
  for (const sec of plan.sections) {
    const nombre = String(sec.name || '');
    const kick = nivel('kick', (sec.gain || {}).kick ?? 1, nombre);
    if (!ES_BREAK.test(nombre) && !ES_BORDE.test(nombre) && kick < 0.4) {
      huecos.push(`${genero} (${key}) · ${nombre}: kick efectivo ${kick.toFixed(2)}`);
    }
  }
  const breaks = plan.sections.filter((s) => ES_BREAK.test(String(s.name || '')));
  if (breaks.length && breaks.every((s) => nivel('kick', (s.gain || {}).kick ?? 1, s.name) > 0.6)) {
    sinBreak.push(`${genero} (${key}): ${breaks.map((s) => `${s.name}=${nivel('kick', (s.gain || {}).kick ?? 1, s.name).toFixed(2)}`).join(', ')}`);
  }
  const faltan = Object.entries(PATRONES)
    .filter(([, patron]) => !plan.sections.some((s) => patron.test(String(s.name || ''))))
    .map(([fase]) => fase);
  if (faltan.length) fasesSinSeccion.push(`${key}: sin ${faltan.join('/')}`);
}

console.log(`SECCIONES ALINEADAS — ${planesVistos}/${generos.length} géneros con plan · ${planesPorClave.size} planes distintos\n`);
if (huecos.length) {
  console.log(`✗ HUECO DE PULSO en ${huecos.length} sección(es) — antes lo tapaba el suelo, ahora se oye:`);
  for (const h of huecos) console.log(`    ${h}`);
} else {
  console.log('✓ Sin huecos de pulso: ningún verso/build/drop baja el kick de 0,4.');
}
if (sinBreak.length) {
  console.log(`\n· ${sinBreak.length} plan(es) cuyo break no rompe por percusión (kick > 0,6):`);
  for (const s of sinBreak) console.log(`    ${s}`);
}
const unicas = [...new Set(fasesSinSeccion)];
if (unicas.length) {
  console.log(`\n· ${unicas.length} plan(es) con fases macro sin sección equivalente (caen al reparto proporcional):`);
  for (const f of unicas) console.log(`    ${f}`);
}
process.exit(huecos.length ? 1 : 0);
