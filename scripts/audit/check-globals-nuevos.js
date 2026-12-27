#!/usr/bin/env node
/**
 * GUARDIÁN DE GLOBALS NUEVOS (reducción de superficie window.*)
 * ============================================================================
 * Hay ~4.000 símbolos colgados de window entre src/ y app.js. Cada uno es un
 * punto donde un pisotón es un no-op silencioso. El plan (plan-mejoras) es
 * REDUCIR esa superficie agrupando en namespaces (un objeto por módulo), pero
 * eso solo funciona si mientras tanto la superficie no sigue CRECIENDO sola.
 *
 * Este guardián congela el censo: baseline con todos los nombres `window.X =`
 * actuales.
 *   - Global NUEVO no baselineado → exit 1. La salida buena es colgarlo de un
 *     namespace existente (window.MiModulo.funcion = …) o crear UN namespace
 *     para el módulo, no N funciones sueltas.
 *   - Global ELIMINADO → aviso + sugerencia de --update (premiar el progreso).
 *   - `--update` reescribe el baseline. Añadir un global nuevo debe ser un
 *     acto consciente que se justifica en el commit, no un efecto secundario.
 *
 * Detección por regex (`window.X =` y `window['X'] =`): igual de lista que el
 * guardián de colisiones — suficiente para el 99% del código de la casa.
 *
 * Uso:  node scripts/audit/check-globals-nuevos.js [--update]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const BASELINE_PATH = path.join(__dirname, 'globals-baseline.json');
const PATRON_PUNTO = /window\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=[^=]/g;
const PATRON_CORCHETE = /window\[['"]([A-Za-z_$][A-Za-z0-9_$]*)['"]\]\s*=[^=]/g;

function listarArchivos() {
  const resultado = ['app.js'];
  const recorrer = (dir) => {
    for (const entrada of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
      const rel = path.posix.join(dir, entrada.name);
      if (entrada.isDirectory()) recorrer(rel);
      else if (entrada.name.endsWith('.js')) resultado.push(rel);
    }
  };
  recorrer('src');
  return resultado.sort();
}

// nombre → lista de archivos que lo asignan (para el mensaje de error)
const censo = new Map();
for (const rel of listarArchivos()) {
  const contenido = fs.readFileSync(path.join(RAIZ, rel), 'utf8');
  for (const patron of [PATRON_PUNTO, PATRON_CORCHETE]) {
    patron.lastIndex = 0;
    let m;
    while ((m = patron.exec(contenido)) !== null) {
      if (!censo.has(m[1])) censo.set(m[1], []);
      if (!censo.get(m[1]).includes(rel)) censo.get(m[1]).push(rel);
    }
  }
}
const nombresActuales = [...censo.keys()].sort();

if (process.argv.includes('--update')) {
  // TRINQUETE (2026-10-16, PLAN-DIEZ F9.2): el censo «congelado» subió de 3.922 a 4.401 en 45 días
  // con 417 --update. Bajar o quedarse igual es gratis; SUBIR el total exige --forzar y decirlo en el
  // commit. Un global más es un acto consciente, no un reflejo para que el guardián calle.
  const previos = fs.existsSync(BASELINE_PATH) ? JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8')).length : 0;
  if (nombresActuales.length > previos && !process.argv.includes('--forzar')) {
    console.error(`✗ El censo SUBIRÍA de ${previos} a ${nombresActuales.length} globals. Agrupa en un namespace que ya exista o, si de verdad hace falta uno más: --update --forzar (y el motivo en el commit).`);
    process.exit(1);
  }
  fs.writeFileSync(BASELINE_PATH, JSON.stringify(nombresActuales, null, 2) + '\n');
  console.log(`Baseline de globals actualizado: ${nombresActuales.length} nombres (${nombresActuales.length - previos >= 0 ? '+' : ''}${nombresActuales.length - previos}).`);
  process.exit(0);
}

if (!fs.existsSync(BASELINE_PATH)) {
  console.error('No hay baseline de globals. Créalo con: node scripts/audit/check-globals-nuevos.js --update');
  process.exit(1);
}

const baseline = new Set(JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8')));
const nuevos = nombresActuales.filter((n) => !baseline.has(n));
const eliminados = [...baseline].filter((n) => !censo.has(n));

if (eliminados.length) {
  console.log(`✂ ${eliminados.length} global(s) eliminados del censo — consolida con --update:`);
  for (const nombre of eliminados.slice(0, 10)) console.log(`    ${nombre}`);
  if (eliminados.length > 10) console.log(`    … y ${eliminados.length - 10} más`);
}

if (nuevos.length) {
  console.error('\n✗ GUARDIÁN DE GLOBALS: nombres nuevos colgados de window.');
  for (const nombre of nuevos) console.error(`    ${nombre}  (${censo.get(nombre).join(', ')})`);
  console.error('\n  Cada global suelto es superficie de pisotón silencioso. Antes de añadirlo:');
  console.error('  1) ¿cabe en un namespace existente del módulo? (window.MiModulo.x = …)');
  console.error('  2) ¿es de verdad necesario que sea global, o puede ser local del IIFE?');
  console.error('  Si sí es necesario y consciente: node scripts/audit/check-globals-nuevos.js --update');
  process.exit(1);
}

console.log(`✓ Sin globals nuevos (censo: ${nombresActuales.length} nombres).`);
