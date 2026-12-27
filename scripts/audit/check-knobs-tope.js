#!/usr/bin/env node
/**
 * check:knobstope — el número de knobs no puede SUBIR (PLAN-DIEZ F9.2, 2026-10-16)
 * ================================================================================================
 * La poda no ganaba a la creación: 887 → 1.035 → 909 (tras inlinear 196 el 10-07) → 996 el 10-16, unos
 * diez knobs nuevos al día. Cada uno dobla el espacio de configuraciones que nadie prueba en combinación,
 * y los apagados sin dueño se pudren. Este guardián congela el TOTAL (censo-de-knobs.js --json): bajar
 * es gratis y se consolida con --update; subir falla, y --update solo lo acepta con --forzar y el motivo
 * en el commit. Un knob nuevo nace con un knob viejo inlineado (npm run knobs:inlinear) o no nace.
 *
 *   node scripts/audit/check-knobs-tope.js            # falla si hay más knobs que en el baseline
 *   node scripts/audit/check-knobs-tope.js --update   # baja el tope (o --forzar para subirlo)
 * Síntomas: «cuántos knobs hay», «el knob nuevo me da rojo», «explosión combinatoria».
 */
'use strict';
const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const RAIZ = path.resolve(__dirname, '..', '..');
const BASELINE = path.join(__dirname, 'knobs-tope-baseline.json');
const censo = JSON.parse(execSync('node scripts/audit/censo-de-knobs.js --json', { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
const total = censo.length; const maduros = censo.filter((k) => k.veredicto === 'MADURO').length;
const previo = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : null;

if (process.argv.includes('--update')) {
  if (previo && total > previo.total && !process.argv.includes('--forzar')) {
    console.error(`✗ Subiría el tope de knobs de ${previo.total} a ${total}. Inlinea uno maduro (npm run knobs:inlinear) o, si de verdad hace falta: --update --forzar y el motivo en el commit.`);
    process.exit(1);
  }
  fs.writeFileSync(BASELINE, JSON.stringify({ total, maduros, fecha: new Date().toISOString().slice(0, 10) }, null, 2) + '\n');
  console.log(`Tope de knobs: ${total} (${previo ? (total - previo.total >= 0 ? '+' : '') + (total - previo.total) : 'nuevo'}), maduros ${maduros}.`);
  process.exit(0);
}
if (!previo) { console.error('Sin baseline: node scripts/audit/check-knobs-tope.js --update'); process.exit(1); }
if (total > previo.total) {
  const nombres = new Set(censo.map((k) => k.nombre));
  console.error(`✗ KNOBS: ${total} frente a un tope de ${previo.total} (${previo.fecha}). Hay ${maduros} maduros esperando a que los inlinees: npm run knobs:inlinear.`);
  console.error(`  Si el knob nuevo es imprescindible: node scripts/audit/check-knobs-tope.js --update --forzar (y dilo en el commit). Nombres: ${[...nombres].length} distintos.`);
  process.exit(1);
}
if (total < previo.total) console.log(`✓ Knobs: ${total} (tope ${previo.total}) — bajan ${previo.total - total}; consolida con --update.`);
else console.log(`✓ Knobs: ${total}, en el tope.`);
