#!/usr/bin/env node
/**
 * GUARDIÁN DEL TAMAÑO DE ARCHIVO (anti re-monolitización)
 * ============================================================================
 * El desmontaje de app.js (15k → ~4,2k líneas) demostró que el monolito no se
 * cura una vez: se REPRODUCE. refresh-managed-clip-midi.js nació modular y ya
 * va por 13,7k líneas (creció un 65% entre 2026-06 y 2026-08 sin que nadie lo
 * frenara, porque nada lo frenaba). Este guardián es el freno estructural.
 *
 * CALIBRADO EL 2026-09-14, porque no estaba frenando nada. El margen era el 10% del
 * baseline a secas, o sea PROPORCIONAL: a un archivo de 96 líneas le daba 120 líneas de
 * holgura (bien) y a refresh-managed-clip-midi.js, con 15.259 de baseline, le daba 1.526
 * líneas POR PASADA. El guardián premiaba al gordo — cuanto más grande, más podía crecer
 * antes de saltar. Resultado medido ese día: ese archivo pasó de 3.127 líneas el 5 de
 * julio a 15.604 el 14 de septiembre — 176 líneas/día sostenidas durante 71 días, ×5 en
 * dos meses, sin que el guardián dijera nada ni una vez, y con el baseline subido a mano
 * con --update 18 veces en 60 días.
 *
 * Cómo funciona (mismo idioma que check-global-collisions):
 *   - Baseline con las líneas actuales de app.js y cada src/**\/*.js.
 *   - Un archivo puede crecer hasta baseline + MARGEN. El margen es el 10% del
 *     baseline, PERO acotado entre 120 y 200 líneas (ver MARGEN_MAXIMO). Y a partir de
 *     4.000 líneas el margen baja a 50: un archivo ya grande crece a paso corto.
 *     Pasarse → exit 1: toca partir el archivo, no subir el baseline a ciegas.
 *   - Un archivo NUEVO puede nacer hasta TOPE_NUEVO líneas (800): nacer ya
 *     monolito es exactamente lo que queremos impedir.
 *   - Si un archivo ADELGAZA por debajo de su baseline, se avisa y se sugiere
 *     --update (premia el progreso, ratchet hacia abajo — nunca bloquea).
 *   - `--update` reescribe el baseline con las líneas actuales. Úsalo SOLO
 *     tras decidir conscientemente que el crecimiento es legítimo (y dilo en
 *     el mensaje de commit), o tras adelgazar un archivo.
 *
 * Uso:  node scripts/audit/check-tamano-archivos.js [--update]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const BASELINE_PATH = path.join(__dirname, 'tamano-archivos-baseline.json');
const MARGEN_RELATIVO = 0.10;   // 10% de holgura sobre el baseline
const MARGEN_MINIMO = 120;      // para archivos pequeños, holgura absoluta
// TECHO DEL MARGEN (2026-09-14): sin él, el margen crece con el archivo y un monolito
// tiene barra libre. 200 líneas es un bloque de trabajo normal: cabe una función nueva
// con sus comentarios, no cabe media funcionalidad.
const MARGEN_MAXIMO = 200;
const TOPE_NUEVO = 800;         // un archivo nuevo no puede nacer monolito
// A partir de aquí un archivo YA es monolito: `--update` se niega a subirle el baseline
// sin `--forzar`, para que engordarlo sea un acto consciente y quede dicho en el commit.
// Bajarlo (adelgazar) nunca necesita permiso.
const TECHO_DURO = 2000;

// SEGUNDO APRIETE (2026-09-21), porque el techo de 200 seguía financiando el crecimiento. Medido
// ese día: el troceo del 09-14 quitó 5.973 líneas de refresh-managed-clip-midi, y en el MISMO
// periodo los otros cinco grandes sumaron +8.669 — trigger-one-shot dobló (2.733 → 5.631 en dos
// meses). El monolito no se estaba curando: se estaba mudando, y siempre dentro de margen, porque
// 200 líneas por pasada a un archivo que se toca tres veces por semana son 600. A partir de aquí,
// un archivo ya grande crece a paso corto: si necesita más, es que el bloque va en otro sitio.
const UMBRAL_DE_ARCHIVO_GRANDE = 4000;
const MARGEN_DE_ARCHIVO_GRANDE = 50;

function margenDe(base) {
  if (base >= UMBRAL_DE_ARCHIVO_GRANDE) return MARGEN_DE_ARCHIVO_GRANDE;
  return Math.round(Math.min(Math.max(base * MARGEN_RELATIVO, MARGEN_MINIMO), MARGEN_MAXIMO));
}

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

function contarLineas(rel) {
  const contenido = fs.readFileSync(path.join(RAIZ, rel), 'utf8');
  return contenido.split('\n').length;
}

const actuales = {};
for (const rel of listarArchivos()) actuales[rel] = contarLineas(rel);

if (process.argv.includes('--update')) {
  const previo = fs.existsSync(BASELINE_PATH) ? JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8')) : {};
  const forzar = process.argv.includes('--forzar');
  // EL CANDADO DEL MONOLITO: subir el baseline de un archivo que ya pasa de TECHO_DURO
  // es exactamente el gesto con el que este guardián se volvió decorativo (18 veces en
  // 60 días). Ahora hay que pedirlo por su nombre.
  const engordes = Object.entries(actuales)
    .filter(([rel, lineas]) => previo[rel] !== undefined && lineas > previo[rel] && lineas > TECHO_DURO)
    .map(([rel, lineas]) => `${rel}: ${previo[rel]} → ${lineas} (+${lineas - previo[rel]})`);
  if (engordes.length && !forzar) {
    console.error('\n✗ --update se niega: subirías el baseline de un archivo que YA es monolito.');
    for (const linea of engordes) console.error(`    ${linea}`);
    console.error(`\n  Por encima de ${TECHO_DURO} líneas el camino es PARTIR el archivo, no ensancharle el traje.`);
    console.error('  Si de verdad toca (consolidar un estado ya commiteado, por ejemplo):');
    console.error('    node scripts/audit/check-tamano-archivos.js --update --forzar');
    console.error('  …y cuéntalo en el mensaje del commit, que la próxima sesión lo va a leer.');
    process.exit(1);
  }
  fs.writeFileSync(BASELINE_PATH, JSON.stringify(actuales, null, 2) + '\n');
  console.log(`Baseline de tamaños actualizado: ${Object.keys(actuales).length} archivos.`);
  if (engordes.length) {
    console.log(`  ⚠ ${engordes.length} monolito(s) engordados a la fuerza:`);
    for (const linea of engordes) console.log(`      ${linea}`);
  }
  process.exit(0);
}

if (!fs.existsSync(BASELINE_PATH)) {
  console.error('No hay baseline de tamaños. Créalo con: node scripts/audit/check-tamano-archivos.js --update');
  process.exit(1);
}

const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
const excesos = [];
const adelgazados = [];

for (const [rel, lineas] of Object.entries(actuales)) {
  const base = baseline[rel];
  if (base === undefined) {
    if (lineas > TOPE_NUEVO) {
      excesos.push(`${rel}: archivo NUEVO con ${lineas} líneas (tope para nacer: ${TOPE_NUEVO}). Pártelo antes de commitear.`);
    }
    continue;
  }
  const tope = base + margenDe(base);
  if (lineas > tope) {
    excesos.push(`${rel}: ${lineas} líneas (baseline ${base}, tope ${tope}). Crecimiento de monolito — parte el archivo o justifica el --update en el commit.`);
  } else if (lineas < base) {
    adelgazados.push(`${rel}: ${base} → ${lineas}`);
  }
}

if (adelgazados.length) {
  console.log(`✂ ${adelgazados.length} archivo(s) han adelgazado — baja el baseline con --update para consolidar el progreso:`);
  for (const linea of adelgazados.slice(0, 10)) console.log(`    ${linea}`);
  if (adelgazados.length > 10) console.log(`    … y ${adelgazados.length - 10} más`);
}

if (excesos.length) {
  console.error('\n✗ GUARDIÁN DE TAMAÑO: crecimiento por encima del margen.');
  for (const linea of excesos) console.error(`    ${linea}`);
  console.error('\n  El monolito se reproduce si nadie lo frena (AUDITORIA-MONOLITO-app-js.md).');
  console.error('  Si el crecimiento es legítimo y consciente: node scripts/audit/check-tamano-archivos.js --update');
  process.exit(1);
}

const monolitos = Object.entries(actuales)
  .filter(([, lineas]) => lineas > TECHO_DURO)
  .sort((a, b) => b[1] - a[1]);
if (monolitos.length) {
  const total = monolitos.reduce((suma, [, lineas]) => suma + lineas, 0);
  console.log(`⚠ ${monolitos.length} archivo(s) por encima de ${TECHO_DURO} líneas (${total} en total) — deuda, no alarma:`);
  for (const [rel, lineas] of monolitos.slice(0, 5)) console.log(`    ${String(lineas).padStart(6)}  ${rel}`);
  if (monolitos.length > 5) console.log(`    … y ${monolitos.length - 5} más`);
}
console.log(`✓ Tamaños dentro de margen (${Object.keys(actuales).length} archivos).`);
