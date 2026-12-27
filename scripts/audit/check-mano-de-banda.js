#!/usr/bin/env node
/**
 * GUARDIÁN: CARAS DE BANDA SIN MANO DERECHA
 * ============================================================================
 * `MANO_POR_CARA` (refresh-managed-clip-midi) da a cada cara de banda su patrón de guitarra
 * rítmica: dónde caen los golpes, cuánto duran y dónde están los acentos. La cara que no
 * está cae a la mano de su GÉNERO, y entonces thrash y doom —o arena y garage— suenan igual
 * de guitarra. Es la queja "las guitarras no tienen estilo, suenan todo parecido, los
 * subgéneros no se entienden" (2026-08-30).
 *
 * Uso: node scripts/audit/check-mano-de-banda.js [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');

const FAMILIAS = ['rockFamily', 'hardrockFamily', 'metalFamily', 'punkFamily', 'grungeFamily', 'funkrockFamily', 'bluesFamily'];

// RECIPE_FAMILIES salió a su propio archivo el 2026-09-21; las reglas siguen en el reroll,
// así que esta vara necesita los dos.
const recetas = fs.readFileSync(path.join(RAIZ, 'src/autocomposer/recetas-y-paletas-data.js'), 'utf8')
  + fs.readFileSync(path.join(RAIZ, 'src/autocomposer/reroll-song-variation.js'), 'utf8');
// La tabla viajó con generarRitmicaDesdePatron al trocear el monolito (2026-09-14). Se
// busca en los dos sitios para que el guardián no dependa de en qué archivo vive hoy.
const clips = ['src/autodj/ritmica-desde-patron.js', 'src/autodj/refresh-managed-clip-midi.js']
  .map((rel) => path.join(RAIZ, rel))
  .filter((ruta) => fs.existsSync(ruta))
  .map((ruta) => fs.readFileSync(ruta, 'utf8'))
  .join('\n');

const bloque = clips.match(/const MANO_POR_CARA = \{([\s\S]*?)\n {6}\};/);
if (!bloque) {
  console.error('  No se encontró MANO_POR_CARA. Guardián ABORTADO — no apruebo sin comparar.');
  process.exit(2);
}
const claves = new Set([...bloque[1].matchAll(/^\s*'?([a-zA-Z0-9-]+)'?:\s*\[/gm)].map((m) => m[1]));
// La mano del blues vive aparte (MANO_DE_BLUES_POR_CARA, 2026-11-19: la toca también el boogie) y entra con `...`.
const bloqueDelBlues = clips.match(/const MANO_DE_BLUES_POR_CARA = \{([\s\S]*?)\n {2}\};/);
if (/\.\.\.MANO_DE_BLUES_POR_CARA/.test(bloque[1])) {
  if (!bloqueDelBlues) { console.error('  MANO_POR_CARA incluye MANO_DE_BLUES_POR_CARA y no la encuentro. Guardián ABORTADO.'); process.exit(1); }
  for (const m of bloqueDelBlues[1].matchAll(/^\s*'?([a-zA-Z0-9-]+)'?:\s*\[/gm)) claves.add(m[1]);
}
if (claves.size < 15) {
  console.error(`  Solo ${claves.size} manos leídas: extracción sospechosa. ABORTADO.`);
  process.exit(2);
}

const sinMano = [];
let total = 0;
for (const familia of FAMILIAS) {
  const fam = recetas.match(new RegExp(`\\n {4}${familia}:\\s*\\[([\\s\\S]*?)\\n {4}\\],`));
  if (!fam) continue;
  for (const m of fam[1].matchAll(/\{\s*name:\s*'([^']+)'/g)) {
    total += 1;
    if (!claves.has(m[1])) sinMano.push(`${familia.replace('Family', '')}·${m[1]}`);
  }
}

if (process.argv.includes('--verbose')) console.log(`\n  ${total} caras de banda · ${claves.size} manos escritas\n`);

if (sinMano.length) {
  console.log(`\n  ✗ ${sinMano.length} cara(s) de banda SIN mano derecha propia:`);
  for (const c of sinMano) console.log(`      ${c}`);
  console.log('\n  Esa cara tocará la guitarra igual que sus hermanas de género.');
  console.log('  Dale su entrada en MANO_POR_CARA: { pasos, dur, acentos }.\n');
  process.exit(1);
}

console.log(`  ✓ Las ${total} caras de banda tienen mano derecha propia.`);
