#!/usr/bin/env node
/**
 * GUARDIÁN: una pista que no es de bajo no puede sortear un timbre que el motor toma por bajo.
 * =============================================================================================
 * isBassLikeTrack(pista, instrumento) decide por NOMBRE (/bass|sub|808|reese/): si el pool de
 * acompañamiento de un género da `reese` al pad, refresh-managed-clip-midi trata esa pista como
 * bajo y le escribe una línea de BassLineGen — un segundo bajo en el registro del pad, que no
 * suena a colchón y choca a semitono con los acordes. Pasó en dark (09-09) y quedaron dos
 * hermanos (jungle e industrial, 09-11) que solo una ficha de audita por género destapó.
 *
 * Carga las DOS fuentes reales en un vm (sin navegador): GENRE_ACCOMP_PALETTE de accomp-reroll.js
 * e isBassLikeTrack de normalizers.js, y cruza cada preset de cada pista no-bajo.
 * Uso: node scripts/validate/pad-que-es-bajo.js   (exit 1 si hay alguno)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');

function cargarEnVentana(rutasRelativas) {
  const ventana = { state: {} };
  ventana.window = ventana;
  const contexto = vm.createContext(Object.assign(ventana, { console, Math, Object, Array, String, Number, Set, Map }));
  for (const ruta of rutasRelativas) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, ruta), 'utf8'), contexto, { filename: ruta });
  }
  return ventana;
}

const ventana = cargarEnVentana(['src/core/normalizers.js', 'src/autocomposer/accomp-reroll.js']);
const paleta = ventana.GENRE_ACCOMP_PALETTE;
const esBajo = ventana.isBassLikeTrack;
if (!paleta || typeof esBajo !== 'function') {
  console.error('✗ No se pudo cargar GENRE_ACCOMP_PALETTE o isBassLikeTrack: el guardián no mide nada.');
  process.exit(2);
}

const hallazgos = [];
let pistasRevisadas = 0;
for (const [genero, pistas] of Object.entries(paleta)) {
  for (const [pista, presets] of Object.entries(pistas || {})) {
    if (esBajo(pista, '')) continue;   // bass_synth, bass_mid…: ahí un preset de bajo es lo correcto
    pistasRevisadas += 1;
    for (const preset of Array.isArray(presets) ? presets : []) {
      if (esBajo(pista, preset)) hallazgos.push(`${genero}.${pista} sortea '${preset}'`);
    }
  }
}

// SEGUNDA PUERTA: EL LEAD CLAVADO DE CADA CARA (2026-09-17). El pool no era la única fuente de
// timbre: cada cara de reroll-song-variation.js puede PINEAR su `lead:`, y esas no pasan por
// GENRE_ACCOMP_PALETTE. Por ahí entraron goa/night y psytrance/darkpsy con `reese` — un lead con
// timbre de bajo tocando la canción entera (medido: 96 compases en goa), justo lo que las paletas
// de esos dos géneros excluyen por escrito desde el feedback del 07-20. Se lee del texto: el
// archivo es un monolito que no se puede evaluar entero, y aquí solo hacen falta las filas.
const fuenteCaras = fs.readFileSync(path.join(RAIZ, 'src/autocomposer/reroll-song-variation.js'), 'utf8');
let carasRevisadas = 0;
for (const fila of fuenteCaras.matchAll(/\{\s*name:\s*'([a-z0-9-]+)'[^}]*?\blead:\s*'([a-z0-9-]+)'/g)) {
  const [, cara, preset] = fila;
  carasRevisadas += 1;
  if (esBajo('lead', preset)) hallazgos.push(`la cara '${cara}' clava lead: '${preset}'`);
}

if (hallazgos.length) {
  console.error('✗ PISTAS QUE NO SON DE BAJO CON TIMBRE DE BAJO (el motor les escribiría una línea de bajo):');
  for (const hallazgo of hallazgos) console.error('    ' + hallazgo);
  console.error('  Quita el preset del pool (accomp-reroll.js) o el `lead:` de la cara');
  console.error('  (reroll-song-variation.js), o usa uno que no case con /bass|sub|808|reese/.');
  process.exit(1);
}
console.log(`✓ Ninguna pista no-bajo sortea timbre de bajo (${pistasRevisadas} pistas de `
  + `${Object.keys(paleta).length} géneros y ${carasRevisadas} caras con lead clavado).`);
