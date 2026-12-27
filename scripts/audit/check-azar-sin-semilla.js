#!/usr/bin/env node
/**
 * check:azar — los `Math.random()` de la COMPOSICIÓN solo pueden bajar (PLAN-DIEZ F5.2, 2026-10-16)
 * ================================================================================================
 * La canción del enlace ?n= debe sonar igual cada vez; cada Math.random en src/autocomposer o src/autodj
 * la rompe un poco (630 el 10-16: HouseStab, orchestral-melody, el tumbao…). La humanización por nota
 * puede ser libre; la decisión de QUÉ nota o QUÉ figura, no. Este guardián congela el recuento por archivo
 * (baseline) con trinquete: bajar es gratis y se consolida con --update; subir falla (o --update --forzar).
 * El sustituto es window.Semillas.azar(género, canción, compás).
 *   node scripts/audit/check-azar-sin-semilla.js [--update [--forzar]] [--peores]
 * Síntomas: «la misma semilla suena distinto», «el enlace no reproduce la canción», determinismo.
 */
'use strict';
const fs = require('fs'); const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..'); const BASELINE = path.join(__dirname, 'azar-sin-semilla-baseline.json');
const actual = {};
for (const carpeta of ['src/autocomposer', 'src/autodj']) {
  for (const archivo of fs.readdirSync(path.join(RAIZ, carpeta)).filter((a) => a.endsWith('.js'))) {
    const n = (fs.readFileSync(path.join(RAIZ, carpeta, archivo), 'utf8').match(/Math\.random\(\)/g) || []).length;
    if (n) actual[`${carpeta}/${archivo}`] = n;
  }
}
const total = Object.values(actual).reduce((a, b) => a + b, 0);
const previo = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : null;
const totalPrevio = previo ? Object.values(previo).reduce((a, b) => a + b, 0) : null;
if (process.argv.includes('--peores')) for (const [a, n] of Object.entries(actual).sort((x, y) => y[1] - x[1]).slice(0, 15)) console.log(String(n).padStart(4), a);
if (process.argv.includes('--update')) {
  if (totalPrevio !== null && total > totalPrevio && !process.argv.includes('--forzar')) { console.error(`✗ Subiría de ${totalPrevio} a ${total} Math.random en composición. Usa window.Semillas.azar o --update --forzar con motivo.`); process.exit(1); }
  fs.writeFileSync(BASELINE, JSON.stringify(actual, null, 1) + '\n'); console.log(`Baseline de azar sin semilla: ${total} (${totalPrevio === null ? 'nuevo' : (total - totalPrevio >= 0 ? '+' : '') + (total - totalPrevio)}).`); process.exit(0);
}
if (!previo) { console.error('Sin baseline: --update'); process.exit(1); }
const suben = Object.entries(actual).filter(([a, n]) => n > (previo[a] || 0));
if (suben.length) { console.error('✗ AZAR SIN SEMILLA: más Math.random en composición que en el baseline:\n  ' + suben.map(([a, n]) => `${a}: ${previo[a] || 0} → ${n}`).join('\n  ') + '\n  Siembra con window.Semillas.azar(género, canción, compás); si no hay más remedio: --update --forzar.'); process.exit(1); }
console.log(`✓ Azar sin semilla en composición: ${total}${total < totalPrevio ? ` (bajan ${totalPrevio - total}; consolida con --update)` : ''}.`);
