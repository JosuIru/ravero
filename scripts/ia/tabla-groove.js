#!/usr/bin/env node
/**
 * IA · TABLA DE GROOVE POR GÉNERO — lo que un batería real toca en cada paso (docs/PLAN-IA-2026-11-09.md, F4).
 * ============================================================================
 * Lee assets/training/ingested/groove-drums.json (Groove MIDI Dataset, Magenta, CC BY 4.0: compases 4/4 de
 * baterías de verdad, cuantizados a 16 pasos) y escribe src/autodj/tabla-groove-por-genero.js con, por género,
 * la probabilidad de bombo y de caja en cada paso y cuántos compases distintos hay. La usa
 * variacion-de-bateria-aprendida.js para elegir DÓNDE añade o quita un golpe cada compás: en los pasos donde
 * los baterías reales pegan, no al azar. GENERADO: no se edita a mano; se corre esto.
 * Uso: node scripts/ia/tabla-groove.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');
const groove = JSON.parse(fs.readFileSync(path.join(RAIZ, 'assets/training/ingested/groove-drums.json'), 'utf8'));
const tabla = {};
for (const [genero, pistas] of Object.entries(groove.genres || {})) {
  const bombo = pistas.kick || [], caja = pistas.snare || [];
  const compases = Math.min(bombo.length, caja.length);
  if (!compases) continue;
  const media = (filas) => Array.from({ length: 16 }, (_, paso) => Number((filas.reduce((suma, fila) => suma + (fila[paso] ? 1 : 0), 0) / filas.length).toFixed(2)));
  const distintos = new Set(bombo.slice(0, compases).map((fila, indice) => fila.join('') + '|' + caja[indice].join(''))).size;
  tabla[genero] = { bombo: media(bombo), caja: media(caja), compasesDistintos: Number((distintos / compases).toFixed(2)), compases };
}
const salida = `/**
 * TABLA DE GROOVE POR GÉNERO — GENERADA por scripts/ia/tabla-groove.js (${new Date().toISOString().slice(0, 10)}), no se edita a mano.
 * ============================================================================
 * Por género de Groove MIDI (${groove._meta && groove._meta.source}): probabilidad de BOMBO y de CAJA en cada uno de los 16 pasos
 * del compás, medida en compases de baterías reales, y la fracción de compases que no repiten el anterior
 * (compasesDistintos: 0,55 en pop, 0,9 en rock, 1,0 en blues; Ravero daba 0,07-0,31 antes de la variación aprendida).
 * La lee variacion-de-bateria-aprendida.js, que comparte su namespace: window.VariacionDeBateriaAprendida.tablaGroove (congelada).
 */
(function () {
  'use strict';
  const TABLA = ${JSON.stringify(tabla, null, 2).replace(/\n/g, '\n  ')};
  window.VariacionDeBateriaAprendida = Object.assign(window.VariacionDeBateriaAprendida || {}, { tablaGroove: typeof window.congelarTablaConfig === 'function' ? window.congelarTablaConfig(TABLA) : Object.freeze(TABLA) });
})();
`;
fs.writeFileSync(path.join(RAIZ, 'src/autodj/tabla-groove-por-genero.js'), salida);
console.log(`tabla-groove-por-genero.js: ${Object.keys(tabla).length} géneros (${Object.entries(tabla).map(([g, t]) => `${g} ${t.compases}`).join(', ')})`);
