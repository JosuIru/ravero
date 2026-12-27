#!/usr/bin/env node
/**
 * MANIFEST DE cello-phil — el cello que SÍ tiene brillo.
 * ============================================================================
 * El banco `cello` en uso son 8 muestras a 22.050 Hz de sample rate, o sea con un techo
 * físico de 11 kHz: por encima de ahí no hay nada que ningún EQ pueda recuperar. Y encima
 * cada muestra cubre hasta UNA OCTAVA (midiLow 36 → midiHigh 47), así que la mayoría de
 * las notas suenan estiradas.
 *
 * `ready-lite/cello-phil` ya estaba en el repo sin integrar: 147 ficheros a 44.100 Hz,
 * UNA MUESTRA POR NOTA (midi 36-84) y con tres capas de velocidad (pp/mf/ff). Es mejor en
 * las tres cosas a la vez — ancho de banda, densidad de muestreo y dinámica.
 *
 * Medido antes de esto (eval:render): celtic llegaba a 9.100 Hz y classical a 7.519,
 * frente a 20.522 del techno. El usuario lo oía como "turbio, sin cristalinidad, como
 * altavoces viejos rotos".
 *
 * Reparto de capas por velocidad, igual que el banco de violín:
 *   pp → 1-55 · mf → 56-95 · ff → 96-127
 *
 * Uso: node scripts/build-cello-phil-manifest.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..');
const CARPETA = path.join(repo, 'assets', 'multisamples', 'ready-lite', 'cello-phil');
// Se escribe SOBRE cello-manifest.json a propósito: no es un banco nuevo, es completar
// una integración que quedó a medias. El perfil de registro de sampler-banks.js ya dice
// "Philharmonia arco 3 capas" con midiMin 36 / midiMax 84 —justo el rango de cello-phil—
// pero el manifest seguía sirviendo el banco viejo de 8 muestras a 22 kHz. Mismo patrón
// que el violín, cuyo manifest ya apunta a ready-lite/violin-split.
const SALIDA = path.join(repo, 'assets', 'multisamples', 'cello-manifest.json');

const RANGOS_VELOCIDAD = {
  pp: { velLow: 1, velHigh: 55 },
  mf: { velLow: 56, velHigh: 95 },
  ff: { velLow: 96, velHigh: 127 },
};

if (!fs.existsSync(CARPETA)) {
  console.error(`✗ No existe ${path.relative(repo, CARPETA)}`);
  process.exit(1);
}

// cello_36_ff.flac → { midi: 36, capa: 'ff' }
const entradas = [];
const notasVistas = new Set();
for (const nombre of fs.readdirSync(CARPETA).sort()) {
  const m = nombre.match(/^cello_(\d+)_(pp|mf|ff)\.(flac|wav|ogg|mp3)$/i);
  if (!m) continue;
  const midi = Number(m[1]);
  const capa = m[2].toLowerCase();
  const rango = RANGOS_VELOCIDAD[capa];
  if (!rango) continue;
  notasVistas.add(midi);
  entradas.push({
    file: `assets/multisamples/ready-lite/cello-phil/${nombre}`,
    midi,
    midiHigh: midi,          // una muestra por nota: sin zona, sin estiramiento
    velLow: rango.velLow,
    velHigh: rango.velHigh,
  });
}

if (!entradas.length) {
  console.error('✗ Ningún fichero encajó con el patrón cello_<midi>_<capa>.<ext>');
  process.exit(1);
}

entradas.sort((a, b) => a.midi - b.midi || a.velLow - b.velLow);
const notas = [...notasVistas].sort((a, b) => a - b);

// Huecos: notas sin muestra dentro del rango cubierto. El reproductor las estira desde
// la vecina, así que conviene saber cuántas hay.
const huecos = [];
for (let n = notas[0]; n <= notas[notas.length - 1]; n += 1) if (!notasVistas.has(n)) huecos.push(n);

const manifest = {
  name: 'Cello (Philharmonia arco, 3 capas)',
  rootMidi: 48,
  source: 'assets/multisamples/ready-lite/cello-phil — 44.1 kHz, una muestra por nota, capas pp/mf/ff. '
    + 'Sustituye al banco `cello` (8 muestras a 22.05 kHz, techo físico 11 kHz y zonas de hasta una octava), '
    + 'que se medía como "turbio/sin cristalinidad" en celta y clásica (eval:render 2026-07-27).',
  files: entradas,
};

fs.writeFileSync(SALIDA, `${JSON.stringify(manifest, null, 1)}\n`);
console.log(`✓ ${path.relative(repo, SALIDA)}`);
console.log(`  ${entradas.length} entradas · ${notas.length} notas (midi ${notas[0]}-${notas[notas.length - 1]}) · capas pp/mf/ff`);
if (huecos.length) console.log(`  ${huecos.length} nota(s) sin muestra propia (se estiran desde la vecina): ${huecos.slice(0, 12).join(', ')}${huecos.length > 12 ? '…' : ''}`);
