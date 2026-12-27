#!/usr/bin/env node
/**
 * GUARDIÁN de "llamadas muertas": detecta referencias PROTEGIDAS a funciones globales que
 * NO están definidas en ningún sitio del repo → no-op silencioso (el `typeof`/`||` evita el
 * crash, así que el bug pasa desapercibido). Justo el caso de `setSidechain`/`setSidechainAmount`.
 *
 * Patrón que vigila (X = identificador global):
 *   - typeof X === 'function'            (y "function", y typeof window.X)
 *   - window.X || (…)                    (fallback a no-op)
 *
 * Reporta X si aparece en ese patrón pero NUNCA se define como:
 *   function X · window.X = · const/let/var X · X = function/arrow · método X() en objeto.
 *
 * Uso: node scripts/audit/check-dead-calls.js   (exit 0 si limpio, 1 si hay llamadas muertas)
 *      --update   regenera el baseline de conocidas (dead-calls-baseline.json).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const BASELINE = path.join(__dirname, 'dead-calls-baseline.json');

// Archivos JS de la app (app.js + src/), sin tests/scripts/assets.
function listJsFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listJsFiles(full, acc);
    else if (entry.name.endsWith('.js')) acc.push(full);
  }
  return acc;
}
const files = [path.join(repo, 'app.js'), ...listJsFiles(path.join(repo, 'src'))];

// 1) Conjunto de nombres DEFINIDOS en cualquier parte.
const defined = new Set();
const defPatterns = [
  /\bfunction\s+([A-Za-z_$][\w$]*)/g,            // function X
  /\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g,      // window.X =
  /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g,   // const/let/var X
  /\b([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?function\b/g, // X = function
  /\b([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>/g, // X = (..) =>
  /(?:^|[,{]\s*)([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/gm, // método X() { en objeto/clase
  /\.([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>)/g, // obj.X = function/arrow
  /(?:^|[,{(]\s*)([A-Za-z_$][\w$]*)\s*:\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>)/gm, // X: function/arrow (prop)
];
// Parámetros de función (incl. callbacks tipo `strategy`, `onConfirm`): están EN SCOPE, así que
// un `typeof param === 'function'` es legítimo, no una llamada muerta. Los tratamos como definidos.
const paramRes = [
  /\bfunction\b[^(]*\(([^)]*)\)/g, // function …(params)
  /\(([^)]*)\)\s*=>/g,             // (params) =>
];
const fileText = new Map();
for (const f of files) {
  const txt = fs.readFileSync(f, 'utf8');
  fileText.set(f, txt);
  for (const re of defPatterns) {
    let m;
    while ((m = re.exec(txt))) defined.add(m[1]);
  }
  for (const re of paramRes) {
    let m;
    while ((m = re.exec(txt))) {
      for (const raw of m[1].split(',')) {
        const id = raw.replace(/=.*$/, '').replace(/\.\.\./, '').trim();
        if (/^[A-Za-z_$][\w$]*$/.test(id)) defined.add(id);
      }
    }
  }
}

// 2) Referencias PROTEGIDAS y su ubicación. SOLO el patrón `typeof X === 'function'`: es el que
// delata una FUNCIÓN de la app que se llama pero no existe (caso setSidechain). El patrón
// `window.X || …` se descarta: casi siempre es feature-detection de APIs del navegador (ruido).
const guardRes = [
  /typeof\s+(?:window\.)?([A-Za-z_$][\w$]*)\s*===?\s*['"]function['"]/g,
];
// Globals del navegador/Node que nunca se "definen" en el repo pero existen → no son bugs.
const HOST_GLOBALS = new Set([
  'structuredClone', 'requestIdleCallback', 'cancelIdleCallback', 'ResizeObserver',
  'IntersectionObserver', 'OffscreenCanvas', 'BroadcastChannel', 'MediaRecorder', 'AudioWorkletNode',
  'gc', 'queueMicrotask', 'reportError', 'WebAssembly', 'BigInt', 'crypto', 'AudioContext', 'OfflineAudioContext',
  'webkitAudioContext', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestMIDIAccess',
  'fetch', 'addEventListener', 'removeEventListener', 'clearTimeout', 'setTimeout', 'matchMedia',
  // Constructores de plataforma que vivían en el baseline como si fueran deuda (2026-08-05):
  'File', 'MediaMetadata', 'MediaStream',
  // Event lo usa el puente del mando (selector de género, 2026-09-27): es un global del navegador, no una función del repo.
  'Event',
]);

const dead = new Map(); // name -> [file:line]
for (const f of files) {
  const txt = fileText.get(f);
  const lines = txt.split('\n');
  for (const re of guardRes) {
    let m;
    while ((m = re.exec(txt))) {
      const name = m[1];
      if (defined.has(name) || HOST_GLOBALS.has(name)) continue;
      const line = txt.slice(0, m.index).split('\n').length;
      const rel = path.relative(repo, f);
      if (!dead.has(name)) dead.set(name, []);
      dead.get(name).push(`${rel}:${line}`);
    }
  }
}

const found = [...dead.keys()].sort();

if (process.argv.includes('--update')) {
  fs.writeFileSync(BASELINE, JSON.stringify(found, null, 2) + '\n');
  console.log(`Baseline actualizado: ${found.length} llamadas muertas conocidas.`);
  process.exit(0);
}

const baseline = fs.existsSync(BASELINE) ? new Set(JSON.parse(fs.readFileSync(BASELINE, 'utf8'))) : new Set();
const nuevas = found.filter((n) => !baseline.has(n));

if (nuevas.length === 0) {
  console.log(`✓ Sin llamadas muertas nuevas (${baseline.size} conocidas en baseline).`);
  process.exit(0);
}

console.error(`✗ ${nuevas.length} llamada(s) muerta(s) NUEVA(s) — función protegida que no se define en ningún sitio (no-op silencioso, posible typo):`);
for (const n of nuevas) {
  console.error(`    ${n}  →  ${dead.get(n).slice(0, 3).join(', ')}${dead.get(n).length > 3 ? ` (+${dead.get(n).length - 3})` : ''}`);
}
console.error('\n  Si es intencional (la define un módulo opcional externo), añádela al baseline con --update.');
process.exit(1);
