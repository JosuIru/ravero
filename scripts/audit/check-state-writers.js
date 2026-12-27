#!/usr/bin/env node
/**
 * GUARDIÁN DE MULTI-ESCRITORES DE ESTADO CRÍTICO (auditoría 2026-07-08)
 * =====================================================================
 * Tres estados calientes del informe de calidad tienen escritores repartidos
 * por el repo SIN árbitro (última escritura gana en silencio) — la causa
 * directa de "ajusto el volumen y se revierte solo" y "toco y no afecta":
 *
 *  1. `channels[x].volume` — existe setter canónico (set-channel-volume.js)
 *     que sincroniza el nodo de audio; escribir la propiedad a pelo lo salta.
 *  2. `state.autoComposerGenre` — el arbitraje real es el trío
 *     locked/pending/manualLock que gobierna run-bar; escribirlo directo se
 *     revierte o desincroniza (clase genre-rotation-race).
 *  3. pre-ganancias de bus (musicBusPreGainNode/drumsBusPreGainNode) — dos
 *     lazos escriben el mismo nodo con time-constants distintos.
 *
 * Como el resto de guardianes: BASELINE de escritores conocidos; un escritor
 * NUEVO fuera de la lista → exit 1. La lista solo puede menguar.
 *   node scripts/audit/check-state-writers.js            # comprobar
 *   node scripts/audit/check-state-writers.js --update   # regenerar baseline
 *   node scripts/audit/check-state-writers.js --list     # listar escritores
 */
'use strict';
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const baselinePath = path.join(__dirname, 'state-writers-baseline.json');

function walk(dir, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (entry.isFile() && entry.name.endsWith('.js')) acc.push(full);
  }
  return acc;
}
function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

// Cada regla: nombre + regex de ESCRITURA + archivos donde es legítima (el
// setter/árbitro canónico). Cualquier otro archivo que escriba es "escritor".
const REGLAS = [
  {
    id: 'channels.volume',
    // .channels[algo].volume = / channel.volume = / canalX.volume = (asignación, no lectura ni comparación)
    re: /\.volume\s*=(?!=)/g,
    // afinar: solo si la línea también huele a canal (channels/channel/Channel)
    filtroLinea: /channel/i,
    canonicos: ['src/core/set-channel-volume.js'],
  },
  {
    id: 'autoComposerGenre',
    re: /(?:state|window\.state)?\.?autoComposerGenre\s*=(?!=)/g,
    filtroLinea: /autoComposerGenre\s*=(?!=)/,
    canonicos: ['src/autocomposer/run-bar.js', 'src/autocomposer/set-auto-composer-genre.js'], // commit (run-bar) + setter canónico
  },
  {
    id: 'busPreGain',
    re: /(?:musicBusPreGainNode|drumsBusPreGainNode)\.gain[^=]*=(?!=)|(?:musicBusPreGainNode|drumsBusPreGainNode)\.gain\.(?:setValueAtTime|setTargetAtTime|linearRampToValueAtTime|exponentialRampToValueAtTime)\s*\(/g,
    filtroLinea: /BusPreGainNode/,
    canonicos: ['src/audio/create-audio-graph.js'], // el init del grafo
  },
  {
    // 4. `state.bpm` (2026-10-06, revisión de compositores): 26 archivos lo asignaban a pelo aunque
    // existe applyBpm (src/core/apply-bpm.js), que además clampa a 60-200 y sincroniza la interfaz.
    // Congelados los que hay; uno nuevo debe pasar por applyBpm.
    id: 'bpm',
    re: /\bstate\.bpm\s*=(?!=)/g,
    filtroLinea: /state\.bpm\s*=(?!=)/,
    canonicos: ['src/core/apply-bpm.js'],
  },
];

const archivos = walk(path.join(repo, 'src'), []).concat([path.join(repo, 'app.js')]);
const escritores = {}; // reglaId -> [archivo, ...]
for (const regla of REGLAS) escritores[regla.id] = new Set();

for (const file of archivos) {
  const rel = path.relative(repo, file);
  const code = stripComments(fs.readFileSync(file, 'utf8'));
  const lineas = code.split('\n');
  for (const regla of REGLAS) {
    if (regla.canonicos.includes(rel)) continue;
    for (const linea of lineas) {
      if (!regla.filtroLinea.test(linea)) continue;
      regla.re.lastIndex = 0;
      if (regla.re.test(linea)) { escritores[regla.id].add(rel); break; }
    }
  }
}

const actual = {};
for (const regla of REGLAS) actual[regla.id] = [...escritores[regla.id]].sort();

const args = process.argv.slice(2);
if (args.includes('--list')) {
  for (const regla of REGLAS) {
    console.log(`\n${regla.id} — ${actual[regla.id].length} escritor(es) fuera del canónico (${regla.canonicos.join(', ')}):`);
    for (const f of actual[regla.id]) console.log(`  ${f}`);
  }
  process.exit(0);
}
if (args.includes('--update')) {
  fs.writeFileSync(baselinePath, JSON.stringify(actual, null, 2) + '\n');
  const total = Object.values(actual).reduce((a, l) => a + l.length, 0);
  console.log(`Baseline de escritores actualizado (${total} en total) → ${path.relative(repo, baselinePath)}`);
  process.exit(0);
}
if (!fs.existsSync(baselinePath)) {
  console.error('No hay baseline. Genera: node scripts/audit/check-state-writers.js --update');
  process.exit(2);
}
const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
let fallo = false;
for (const regla of REGLAS) {
  const base = new Set(baseline[regla.id] || []);
  const nuevos = actual[regla.id].filter((f) => !base.has(f));
  const resueltos = [...base].filter((f) => !actual[regla.id].includes(f));
  if (resueltos.length) {
    console.log(`✓ ${regla.id}: ${resueltos.length} escritor(es) eliminado(s): ${resueltos.join(', ')}`);
    console.log('  Fija el progreso: node scripts/audit/check-state-writers.js --update');
  }
  if (nuevos.length) {
    fallo = true;
    console.error(`✗ ${regla.id}: escritor(es) NUEVO(s) fuera del canónico (${regla.canonicos.join(', ')}):`);
    for (const f of nuevos) console.error(`    ${f}`);
  }
}
if (fallo) {
  console.error('\n  Estado crítico con árbitro: escribe a través del setter/árbitro canónico,');
  console.error('  no la propiedad a pelo (se desincroniza o se revierte en silencio).');
  process.exit(1);
}
const total = Object.values(actual).reduce((a, l) => a + l.length, 0);
console.log(`✓ Sin escritores nuevos de estado crítico (${total} conocidos en baseline).`);
process.exit(0);
