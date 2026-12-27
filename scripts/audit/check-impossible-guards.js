#!/usr/bin/env node
/**
 * GUARDIÁN DE GUARDS IMPOSIBLES — "la función sale siempre, y nadie se entera".
 * ============================================================================
 * Patrón que este repo ha producido varias veces y que ningún otro guardián ve:
 *
 *     if (!state.loQueSea) return;      // ...y nadie asigna nunca state.loQueSea
 *
 * El módulo carga, la función se llama desde sitios vivos, ESLint no se queja y el
 * informe de excelencia cuenta sus tablas como cobertura. Simplemente no hace nada.
 * Es peor que el código muerto declarado: parece vivo y hasta puntúa.
 *
 * Cazados en la auditoría electrónica (2026-07-29):
 *  · `state.masterFilter` — scheduleFilterSweep salía siempre. El barrido de filtro,
 *    el gesto más reconocible del club, no existía pese a estar implementado.
 *  · `state.multibandEnabled` — apply-multiband salía siempre → AUTO_COMPOSER_MULTIBAND_PROFILES
 *    (40 géneros × 12 parámetros) no se aplicaba nunca. Y de paso el botón que debía
 *    encenderlo se buscaba como `mbBtn` cuando en el DOM es `mbEnableBtn`.
 *
 * Uso:  node scripts/audit/check-impossible-guards.js   (npm run check:guards)
 * Sale con código 1 si aparece un guard imposible NUEVO (no en el baseline de abajo).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');

// Guards imposibles YA CONOCIDOS. No se arreglan aquí (son decisiones de producto:
// activar el multibanda cambia el sonido de 40 géneros y hay que hacerlo escuchando),
// pero el guardián impide que aparezcan MÁS.
const BASELINE = new Set([
  'multibandEnabled',   // ver cabecera; pendiente de decidir si se enciende
  'drumSynthProcessor', // ruta de worklet del crash; tiene fallback por triggerHat justo antes
  // schedule-filter-sweep.js: su cometido (barrer el filtro en la transición ENTRE
  // géneros) lo podría cumplir ya `window.musicSweepFilterNode`, que sí existe. NO se ha
  // cableado a propósito: quedarían DOS módulos escribiendo el mismo AudioParam
  // (section-filter-sweep lo mueve por fase macro) y en este repo los parámetros con
  // varios escritores han sido siempre una fuente de peleas. Hay que decidir un dueño
  // único antes de revivirlo.
  'masterFilter',
]);

function recorrer(dir, salida = []) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const completa = path.join(dir, entrada.name);
    if (entrada.isDirectory()) recorrer(completa, salida);
    else if (entrada.name.endsWith('.js')) salida.push(completa);
  }
  return salida;
}

// Quita comentarios y cadenas: sin esto, un comentario que MENCIONA el patrón se
// detecta como código (pasó al escribir la cabecera de section-filter-sweep.js).
function sinComentarios(codigo) {
  return codigo
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
    .replace(/`(?:\\.|[^`\\])*`/g, '``')
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""');
}

const archivos = [...recorrer(path.join(RAIZ, 'src')), path.join(RAIZ, 'app.js')];
const fuentes = archivos.map((f) => ({
  ruta: path.relative(RAIZ, f),
  codigo: sinComentarios(fs.readFileSync(f, 'utf8')),
}));
const todo = fuentes.map((x) => x.codigo).join('\n');

// Todo lo que en algún punto del repo se ASIGNA o se DECLARA. Deliberadamente amplio
// (incluye claves de objeto literal): preferimos callar un caso real a inventarnos uno.
const asignadas = new Set();
for (const re of [
  /\b(?:state|window)\.([A-Za-z_]\w*)\s*=[^=]/g,
  /\b([A-Za-z_]\w*)\s*:\s*/g,
  /\b(?:let|var|const)\s+([A-Za-z_]\w*)/g,
]) {
  for (const m of todo.matchAll(re)) asignadas.add(m[1]);
}

const hallazgos = new Map();
for (const { ruta, codigo } of fuentes) {
  for (const m of codigo.matchAll(/if\s*\(\s*!\s*(?:window\.state|window|state)\.([A-Za-z_]\w*)\s*\)\s*return/g)) {
    const propiedad = m[1];
    if (asignadas.has(propiedad)) continue;
    const linea = codigo.slice(0, m.index).split('\n').length;
    if (!hallazgos.has(propiedad)) hallazgos.set(propiedad, []);
    hallazgos.get(propiedad).push(`${ruta}:${linea}`);
  }
}

const nuevos = [...hallazgos.entries()].filter(([prop]) => !BASELINE.has(prop));

if (!hallazgos.size) {
  console.log('✓ Sin guards imposibles.');
  process.exit(0);
}
for (const [prop, sitios] of hallazgos) {
  const etiqueta = BASELINE.has(prop) ? 'conocido' : 'NUEVO';
  console.log(`  [${etiqueta}] !${prop} — ${sitios.join(', ')}`);
}
if (nuevos.length) {
  console.error(`\n✗ ${nuevos.length} guard(s) imposible(s) NUEVO(s): la función sale siempre.`);
  console.error('  O se asigna esa propiedad en algún sitio, o el guard sobra, o el módulo es código muerto.');
  process.exit(1);
}
console.log(`\n✓ Sin guards imposibles nuevos (${BASELINE.size} conocidos en baseline).`);
