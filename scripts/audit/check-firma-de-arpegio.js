#!/usr/bin/env node
/**
 * GUARDIÁN: CARAS SIN FIRMA DE ARPEGIO
 * ============================================================================
 * `ARP_POR_RECETA` (refresh-managed-clip-midi) da a cada CARA su arpegio propio: paso,
 * registro, huecos, contorno. La cara que no está en la tabla cae a un arpegio genérico —
 * y entonces media familia suena igual, que es exactamente la queja "las bases se repiten,
 * no cambian entre canciones".
 *
 * Ya pasó dos veces: se curó para synthwave (07-18) y para goa/psytrance (08-26), pero sin
 * terminar el barrido. Censo del 2026-08-30: **27 caras sin firma**, con `edm` y `techno`
 * sin NI UNA (los dos géneros enteros con el mismo arpegio) y trance con 7 de 9.
 *
 * Este guardián cruza las familias que llegan a ese arp contra las claves de la tabla, para
 * que una cara nueva no vuelva a nacer sin voz propia.
 *
 * Uso: node scripts/audit/check-firma-de-arpegio.js [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');

// Familias cuyas caras llegan a ARP_POR_RECETA (ver el comentario de la tabla).
const FAMILIAS = ['tranceFamily', 'goaFamily', 'psytranceFamily', 'synthwaveFamily', 'edmFamily', 'technoFamily'];

// RECIPE_FAMILIES salió a recetas-y-paletas-data.js el 2026-09-21 y este guardián siguió leyendo
// solo el reroll: tres semanas en verde con "0 caras revisadas" (lo cazó check:guardianes). Se
// leen los dos, como en check-mano-de-banda y check-caras-duplicadas.
const recetas = fs.readFileSync(path.join(RAIZ, 'src/autocomposer/recetas-y-paletas-data.js'), 'utf8')
  + fs.readFileSync(path.join(RAIZ, 'src/autocomposer/reroll-song-variation.js'), 'utf8');
// La tabla viajó con el arp de trance cuando la electrónica salió del monolito (2026-09-14).
// Se busca en los dos sitios para que el guardián no dependa de en qué archivo vive hoy.
const CANDIDATOS = ['src/autodj/electronica-que-pulsa.js', 'src/autodj/refresh-managed-clip-midi.js'];
const clips = CANDIDATOS
  .map((rel) => path.join(RAIZ, rel))
  .filter((ruta) => fs.existsSync(ruta))
  .map((ruta) => fs.readFileSync(ruta, 'utf8'))
  .join('\n');

const bloque = clips.match(/const ARP_POR_RECETA = \{([\s\S]*?)\n {4}\};/);
if (!bloque) {
  console.error('  No se encontró ARP_POR_RECETA. Guardián ABORTADO — no apruebo sin comparar.');
  process.exit(2);
}
const claves = new Set([...bloque[1].matchAll(/^\s*'?([a-zA-Z0-9-]+)'?\s*:\s*\{/gm)].map((m) => m[1]));
if (claves.size < 20) {
  console.error(`  Solo ${claves.size} claves leídas de ARP_POR_RECETA: extracción sospechosa. ABORTADO.`);
  process.exit(2);
}

const sinFirma = [];
let totalCaras = 0;
for (const familia of FAMILIAS) {
  const fam = recetas.match(new RegExp(`\\n    ${familia}:\\s*\\[([\\s\\S]*?)\\n    \\],`));
  if (!fam) continue;
  for (const m of fam[1].matchAll(/\{\s*name:\s*'([^']+)'/g)) {
    totalCaras += 1;
    if (!claves.has(m[1])) sinFirma.push(`${familia.replace('Family', '')}·${m[1]}`);
  }
}

// Cero caras no es "todo bien": es que la vara no encontró qué mirar. Aprobar así es mentir.
if (totalCaras === 0) {
  console.error('  0 caras encontradas en las familias electrónicas: extracción rota. Guardián ABORTADO.');
  process.exit(2);
}

if (process.argv.includes('--verbose')) {
  console.log(`\n  ${totalCaras} caras revisadas · ${claves.size} firmas en la tabla\n`);
}

if (sinFirma.length) {
  console.log(`\n  ✗ ${sinFirma.length} cara(s) SIN firma de arpegio:`);
  for (const c of sinFirma) console.log(`      ${c}`);
  console.log('\n  Esas caras caerán al arpegio GENÉRICO y sonarán igual que sus hermanas.');
  console.log('  Añádeles su entrada en ARP_POR_RECETA (refresh-managed-clip-midi.js):');
  console.log("    nombre: { paso, registro: [min, max], lift, huecos, updownFijo, durPaso }\n");
  process.exit(1);
}

console.log(`  ✓ Las ${totalCaras} caras tienen firma de arpegio propia.`);
