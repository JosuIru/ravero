#!/usr/bin/env node
/**
 * ¿TODO PRESET DE SÍNTESIS ESTÁ REGISTRADO? (2026-09-16)
 * ============================================================================
 * `fm-golpe-oscuro` y `wt-pad-oscuro` se definieron en sus motores (FmOperadores.PRESETS,
 * Wavetable.PRESETS) pero no en VALID_INSTRUMENT_PRESETS (app.js). resolveInstrumentId los dio por
 * desconocidos y cayeron al sinte 'lead': el proceso de techno sonó con una sierra durante horas
 * ("parece house… las puñeteras arpas") y la sonda no lo vio porque anota el id pedido, no el que
 * sonó. Este guardián lee las claves de PRESETS de cada motor y exige que estén en la lista.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const lista = fs.readFileSync(path.join(RAIZ, 'app.js'), 'utf8').match(/const VALID_INSTRUMENT_PRESETS = \[([^\]]*)\]/);
if (!lista) { console.error('✗ no encuentro VALID_INSTRUMENT_PRESETS en app.js'); process.exit(1); }
const registrados = new Set([...lista[1].matchAll(/"([^"]+)"/g)].map((coincidencia) => coincidencia[1]));
const MOTORES = ['src/audio/fm-operadores.js', 'src/audio/wavetable.js', 'src/audio/voz-formante.js', 'src/audio/cuerda-fisica.js'];
const faltan = [];
for (const relativo of MOTORES) {
  const ruta = path.join(RAIZ, relativo);
  if (!fs.existsSync(ruta)) continue;
  const texto = fs.readFileSync(ruta, 'utf8');
  const inicio = texto.indexOf('const PRESETS = {');
  if (inicio < 0) continue;
  const bloque = texto.slice(inicio);
  for (const coincidencia of bloque.matchAll(/^\s{4}["']([a-z0-9-]+)["']\s*:\s*\{/gm)) {
    if (!registrados.has(coincidencia[1])) faltan.push(`${coincidencia[1]}  (${relativo})`);
  }
}
if (faltan.length) {
  console.error(`✗ ${faltan.length} preset(s) de síntesis sin registrar en VALID_INSTRUMENT_PRESETS — sonarían como 'lead':`);
  for (const linea of faltan) console.error(`    ${linea}`);
  process.exit(1);
}
console.log('✓ todos los presets de los motores de síntesis están registrados');
