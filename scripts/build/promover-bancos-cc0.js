#!/usr/bin/env node
/**
 * PROMOVER LOS BANCOS CC0 AL NOMBRE QUE USA EL MOTOR (2026-09-16).
 *
 * Los bancos nuevos se construyen con sufijo `-cc0` para poder compararlos con los que
 * sustituyen antes de tocar nada. Esto es el último paso: copia cada manifest `-cc0` al
 * nombre canónico (`violin-lead-manifest.json`…) conservando la licencia y dejando
 * escrito a QUIÉN sustituye y por qué.
 *
 * No se renombra la CARPETA de samples a propósito: que la ruta diga `violin-lead-cc0`
 * es la mejor documentación de procedencia que puede tener un archivo servido por HTTP.
 *
 * Uso:  node scripts/build/promover-bancos-cc0.js [--dry-run]
 */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const DIR = path.join(RAIZ, 'assets', 'multisamples');
const SIMULACION = process.argv.includes('--dry-run');

const MOTIVO = 'Philharmonia Orchestra: su licencia permite USAR los samples pero prohíbe '
  + 'venderlos o distribuirlos "as is" como samples, y Ravero los sirve crudos por HTTP. '
  + 'Retirado el 2026-09-16, mismo criterio que retiró el Rickenbacker el 2026-09-04.';

const PROMOCIONES = [
  ['violin-lead-cc0', 'violin-lead'],
  // violin-pizz SALE de esta lista (2026-09-16): su banco bueno es el de U Iowa (43 notas,
  // 3 capas) y dejarlo aquí hacía que un rebuild del de VSCO-2 (13 notas) lo pisara. Pasó.
  ['violin-trem-cc0', 'violin-trem'],
  ['violin-spic-cc0', 'violin-spic'],
  ['violin-sord-cc0', 'violin-sord'],
  ['violin-trill-cc0', 'violin-trill'],
  ['viola-cc0', 'viola'],
  ['cello-cc0', 'cello'],
  ['cello-spic-cc0', 'cello-spic'],
  ['double-bass-cc0', 'double-bass'],
  ['french-horn-cc0', 'french-horn'],
  ['french-horn-swell-cc0', 'french-horn-swell'],
  ['tuba-cc0', 'tuba'],
  ['trumpet-stab-cc0', 'trumpet-stab'],
  ['sax-alto-cc0', 'sax'],
  ['sax-tenor-cc0', 'sax-tenor'],
  ['sax-stac-cc0', 'sax-stac'],
  // 2026-09-16, segunda vuelta: U Iowa MIS es MÁS densa que VSCO-2 en cuerda y trompa
  // (escalas cromáticas a pp/mf/ff y, en la cuerda, grabada cuerda por cuerda) y sus
  // condiciones son las más limpias que existen: "used for any projects, without
  // restrictions". Ver docs/LICENCIAS-SUSTITUTOS-2026-09-16.md.
  ['horn-iowa', 'french-horn'],
  ['cello-iowa', 'cello'],
  ['viola-iowa', 'viola'],
  ['double-bass-iowa', 'double-bass'],
];

let promovidos = 0;
for (const [origen, destino] of PROMOCIONES) {
  const rutaOrigen = path.join(DIR, `${origen}-manifest.json`);
  const rutaDestino = path.join(DIR, `${destino}-manifest.json`);
  if (!fs.existsSync(rutaOrigen)) { console.error(`  ⚠ falta ${origen}-manifest.json`); continue; }
  const manifest = JSON.parse(fs.readFileSync(rutaOrigen, 'utf8'));
  const anterior = fs.existsSync(rutaDestino) ? JSON.parse(fs.readFileSync(rutaDestino, 'utf8')) : null;
  manifest.__sustituye = anterior ? `${anterior.name} — ${MOTIVO}` : MOTIVO;
  console.log(`  ${destino} ← ${origen} (${manifest.files.length} archivos)`
    + (anterior ? `, antes: ${anterior.files.length}` : ''));
  if (!SIMULACION) {
    fs.writeFileSync(rutaDestino, `${JSON.stringify(manifest, null, 1)}\n`);
    fs.unlinkSync(rutaOrigen);
  }
  promovidos += 1;
}
console.log(`${SIMULACION ? '(simulación) ' : ''}${promovidos} banco(s) promovidos.`);
