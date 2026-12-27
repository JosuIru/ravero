#!/usr/bin/env node
/**
 * GUARDIÁN: las DOS rutas de selección de zona de sample deben coincidir
 * ============================================================================
 * Hay dos selectores de muestra vivos, y trigger-one-shot.js elige uno u otro según si el
 * banco pedido está cacheado aparte o es el banco GLOBAL cargado (trigger-one-shot.js, la
 * bifurcación `activeRealBank !== loadedBank`):
 *
 *   - src/instruments/pick-sample-from-bank.js    → pickNearestSampleZoneFromBank  (banco cacheado)
 *   - src/instruments/pick-nearest-sample-zone.js → pickNearestInstrumentSampleZone (banco global)
 *
 * El 07-21 se corrigió SOLO la primera para elegir por menor PITCH-SHIFT respecto al root de
 * la muestra (lo que de verdad se oye) en vez de por menor span + centro de zona. La segunda
 * se quedó atrás, así que la MISMA nota del MISMO banco podía sonar estirada o no según por
 * qué ruta entrara. Medido entonces: 14 de 67 bancos divergían — el cello en el 58.7% de sus
 * notas y hasta +7 semitonos de estiramiento de más (sonido "gomoso / como otra cosa").
 *
 * Este script cruza AMBAS implementaciones REALES (no una copia) contra todos los manifests
 * y falla si vuelven a separarse. Uso: npm run check:zonepick
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const DIR_MANIFESTS = path.join(RAIZ, 'assets', 'multisamples');

// ── Sandbox con lo mínimo que los dos módulos tocan del ámbito global ────────────────────
const sandbox = {
  instrumentSampleMap: [],
  getCachedBankSampleMap: (bankKey) => sandbox.__bancosCacheados[bankKey] || [],
  __bancosCacheados: {},
  console,
};
sandbox.window = sandbox;
// El round-robin de nota repetida guarda estado entre llamadas: apagado, aquí comparamos el
// CRITERIO de selección, no la rotación de variantes.
sandbox.SAMPLE_ROUND_ROBIN = false;
// La histéresis de capa de velocidad es el OTRO estado que persiste entre llamadas, y aquí
// hacía falso positivo: el bucle alterna las dos rutas sobre un ancla compartida, así que
// cada llamada desplazaba el ancla que vería la siguiente y salían "divergencias" que en
// producción no existen (cada disparo real recorre UNA ruta). Apagada, comparamos el
// criterio de zona puro — igual que con el round-robin de arriba.
sandbox.LAYER_HYSTERESIS = false;
vm.createContext(sandbox);

for (const modulo of ['pick-nearest-sample-zone.js', 'pick-sample-from-bank.js']) {
  const ruta = path.join(RAIZ, 'src', 'instruments', modulo);
  vm.runInContext(fs.readFileSync(ruta, 'utf8'), sandbox, { filename: ruta });
}

const elegirGlobal = sandbox.pickNearestInstrumentSampleZone;
const elegirCacheado = sandbox.pickNearestSampleZoneFromBank;
if (typeof elegirGlobal !== 'function' || typeof elegirCacheado !== 'function') {
  console.error('✗ No se pudieron cargar los dos selectores de zona (¿cambió el export?)');
  process.exit(1);
}

// ── Zonas tal como las construye sampler-bank-loading.js para un manifest con midi explícito ─
function zonasDelManifest(manifest) {
  return (manifest.files || []).map((fileEntry) => {
    const midi = Number.isFinite(fileEntry?.midi) ? fileEntry.midi : null;
    if (midi === null) return null;
    return {
      midi,
      midiMin: midi,
      midiMax: Number.isFinite(fileEntry?.midiHigh) ? fileEntry.midiHigh : midi,
      velLow: Number.isFinite(fileEntry?.velLow) ? fileEntry.velLow : 0,
      velHigh: Number.isFinite(fileEntry?.velHigh) ? fileEntry.velHigh : 127,
    };
  }).filter(Boolean);
}

const VELOCITIES_DE_PRUEBA = [40, 80, 120];
const divergencias = [];
let bancosRevisados = 0;

for (const archivo of fs.readdirSync(DIR_MANIFESTS).filter((f) => f.endsWith('-manifest.json'))) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(path.join(DIR_MANIFESTS, archivo), 'utf8')); } catch { continue; }
  const zonas = zonasDelManifest(manifest);
  if (zonas.length < 2) continue;
  bancosRevisados += 1;

  const banco = archivo.replace('-manifest.json', '');
  sandbox.instrumentSampleMap = zonas;
  sandbox.__bancosCacheados = { [banco]: zonas };

  const notaMin = Math.min(...zonas.map((z) => z.midiMin));
  const notaMax = Math.max(...zonas.map((z) => z.midiMax));
  let notasDivergentes = 0;
  let peorEstiramientoExtra = 0;
  let peorNota = null;

  for (let midi = notaMin; midi <= notaMax; midi += 1) {
    for (const velocity of VELOCITIES_DE_PRUEBA) {
      const zonaGlobal = elegirGlobal(midi, velocity);
      const zonaCacheada = elegirCacheado(midi, banco, velocity);
      if (zonaGlobal === zonaCacheada) continue;
      notasDivergentes += 1;
      const extra = Math.abs(midi - zonaGlobal.midi) - Math.abs(midi - zonaCacheada.midi);
      if (extra > peorEstiramientoExtra) { peorEstiramientoExtra = extra; peorNota = midi; }
    }
  }
  if (notasDivergentes > 0) {
    divergencias.push({ banco, notasDivergentes, peorEstiramientoExtra, peorNota });
  }
}

divergencias.sort((a, b) => b.peorEstiramientoExtra - a.peorEstiramientoExtra);

console.log(`Bancos revisados: ${bancosRevisados}`);
if (!divergencias.length) {
  console.log('✓ Las dos rutas de selección de zona coinciden en todos los bancos.');
  process.exit(0);
}

console.log('\n✗ Rutas de selección de zona DIVERGENTES (la misma nota suena estirada o no según la ruta):\n');
console.log('  banco'.padEnd(30), 'notas', 'st_extra', 'peor_nota');
for (const fila of divergencias) {
  console.log(
    `  ${fila.banco}`.padEnd(30),
    String(fila.notasDivergentes).padStart(5),
    String(fila.peorEstiramientoExtra).padStart(8),
    String(fila.peorNota).padStart(9),
  );
}
console.log('\n  Unifica el criterio (menor |midi - root|) en ambos: src/instruments/pick-*.js');
process.exit(1);
