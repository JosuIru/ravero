#!/usr/bin/env node
/**
 * GUARDIÁN: CARAS DUPLICADAS DENTRO DE UNA FAMILIA
 * ============================================================================
 * Una familia de recetas con dos caras del mismo nombre tiene un problema doble: el sorteo
 * pondera esa cara el doble (sale más de lo que debe) y las tablas por cara —que se indexan
 * por `name`— no pueden distinguirlas, así que la segunda hereda la firma de la primera.
 *
 * Cazado 2026-08-30 y era MÍO: al ampliar doce familias añadí caras que YA existían —
 * `thrash` y `doom` en metal, `oi` en punk, `slow-blues` en blues, `perreo`/`romantico` en
 * reggaetón, `amapiano`/`highlife`/`afroswing` en afrobeats, `motown` en soul,
 * `samba-jazz` en bossa. Doce duplicados. La comprobación que hice entonces miraba
 * colisiones ENTRE familias y no vio ninguna DENTRO.
 *
 * Uso: node scripts/audit/check-caras-duplicadas.js [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');
// RECIPE_FAMILIES salió a su propio archivo el 2026-09-21; las reglas siguen en el reroll,
// así que esta vara necesita los dos.
const fuente = fs.readFileSync(path.join(RAIZ, 'src/autocomposer/recetas-y-paletas-data.js'), 'utf8')
  + fs.readFileSync(path.join(RAIZ, 'src/autocomposer/reroll-song-variation.js'), 'utf8');

const hallazgos = [];
let familias = 0;
let caras = 0;
for (const m of fuente.matchAll(/\n {4}([a-zA-Z]+):\s*\[([\s\S]*?)\n {4}\],/g)) {
  const nombres = [...m[2].matchAll(/\{\s*name:\s*'([^']+)'/g)].map((x) => x[1]);
  if (!nombres.length) continue;
  familias += 1;
  caras += nombres.length;
  const vistos = new Set();
  const repes = new Set();
  for (const n of nombres) { if (vistos.has(n)) repes.add(n); vistos.add(n); }
  for (const r of repes) hallazgos.push(`${m[1]}: '${r}'`);
}

if (familias < 20) {
  console.error(`  Solo ${familias} familias leídas: extracción sospechosa. ABORTADO.`);
  process.exit(2);
}

if (process.argv.includes('--verbose')) console.log(`\n  ${caras} caras en ${familias} familias\n`);

if (hallazgos.length) {
  console.log(`\n  ✗ ${hallazgos.length} cara(s) DUPLICADA(s) dentro de su familia:`);
  for (const h of hallazgos) console.log(`      ${h}`);
  console.log('\n  Esa cara saldrá el DOBLE en el sorteo y las tablas por cara (que se');
  console.log('  indexan por name) no podrán distinguirlas: la segunda hereda la firma');
  console.log('  de la primera. Renómbrala o quítala.\n');
  process.exit(1);
}

console.log(`  ✓ Ninguna cara duplicada (${caras} caras en ${familias} familias).`);
