#!/usr/bin/env node
/**
 * GUARDIÁN DE LLAMADAS A FUNCIONES QUE NO EXISTEN.
 * ============================================================================
 * ESLint tiene `no-undef` DESACTIVADO en este proyecto, y con razón: todo son globales
 * compartidas entre ficheros sin módulos, así que activarlo daría miles de falsos
 * positivos. Pero eso deja pasar el caso peor de todos — llamar a una función que no está
 * definida en NINGUNA PARTE.
 *
 * Pasó de verdad (r296): `acordeDiatonicoDesde` se usaba en 19 sitios y su definición se
 * perdió en una migración. El resultado no fue un error visible: el scheduler capturaba el
 * ReferenceError para no quedarse en silencio, y las pistas afectadas —skank de ska y
 * reggae, stab de house, pad y arp de trance— simplemente se quedaban SIN CLIP, calladas.
 * Un fallo que se manifiesta como "esta pista no suena" en vez de como una excepción es de
 * los más caros de encontrar: estuvo vivo desde r258 hasta que apareció en una consola.
 *
 * Qué hace: recoge todo lo DEFINIDO en el proyecto (funciones, const/let/var, clases,
 * window.X, métodos de objeto) y todo lo LLAMADO, y avisa de lo que se llama sin existir.
 * Con baseline, como los demás guardianes: no exige limpiar el legado, impide que crezca.
 *
 * Uso: node scripts/audit/check-undefined-calls.js [--update-baseline]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const BASELINE = path.join(repo, 'scripts', 'audit', 'undefined-calls-baseline.json');
const CARPETAS = ['src'];
const TAMBIEN = ['app.js'];

// Globales del navegador y del lenguaje que nunca se definen en el repo.
const CONOCIDAS = new Set([
  'require', 'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'decodeURIComponent', 'encodeURIComponent',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame',
  'fetch', 'alert', 'confirm', 'prompt', 'structuredClone', 'queueMicrotask', 'btoa', 'atob',
  'Number', 'String', 'Boolean', 'Array', 'Object', 'Math', 'JSON', 'Date', 'RegExp', 'Error', 'Promise',
  'Map', 'Set', 'WeakMap', 'WeakSet', 'Symbol', 'Proxy', 'Reflect', 'BigInt', 'Function',
  'Float32Array', 'Int8Array', 'Uint8Array', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float64Array',
  'AudioContext', 'OfflineAudioContext', 'webkitAudioContext', 'AudioBuffer', 'AudioWorkletNode',
  'Worker', 'Blob', 'URL', 'File', 'FileReader', 'Image', 'Audio', 'MediaRecorder', 'ResizeObserver',
  'IntersectionObserver', 'MutationObserver', 'CustomEvent', 'Event', 'EventTarget', 'AbortController',
  'TextEncoder', 'TextDecoder', 'DOMParser', 'XMLHttpRequest', 'IDBKeyRange', 'indexedDB',
  'super', 'this', 'if', 'for', 'while', 'switch', 'catch', 'return', 'typeof', 'new', 'delete',
  'void', 'in', 'of', 'do', 'else', 'try', 'finally', 'throw', 'case', 'default', 'function',
  'ArrayBuffer', 'DataView', 'SharedArrayBuffer', 'URLSearchParams', 'getComputedStyle',
  'BroadcastChannel', 'Notification', 'Response', 'Request', 'Headers', 'FormData', 'WebSocket',
  'AbortSignal', 'MediaStream', 'OffscreenCanvas', 'Path2D', 'IntersectionObserverEntry',
  'MediaMetadata', 'requestIdleCallback', 'cancelIdleCallback', 'MediaSession', 'Range',
  // Palabras clave que el regex puede confundir con llamadas, y funciones CSS en cadenas
  // que sobreviven a la limpieza dentro de plantillas concatenadas.
  'async', 'await', 'var', 'let', 'const', 'yield', 'rgba', 'rgb', 'hsl', 'hsla', 'url',
  'translate', 'scale', 'rotate', 'calc', 'linear', 'radial', 'cubic', 'matrix', 'blur',
]);

function ficherosJs() {
  const salida = [];
  for (const carpeta of CARPETAS) {
    const pila = [path.join(repo, carpeta)];
    while (pila.length) {
      const actual = pila.pop();
      if (!fs.existsSync(actual)) continue;
      for (const entrada of fs.readdirSync(actual, { withFileTypes: true })) {
        const ruta = path.join(actual, entrada.name);
        if (entrada.isDirectory()) pila.push(ruta);
        else if (entrada.name.endsWith('.js')) salida.push(ruta);
      }
    }
  }
  for (const extra of TAMBIEN) {
    const ruta = path.join(repo, extra);
    if (fs.existsSync(ruta)) salida.push(ruta);
  }
  return salida;
}

const definidas = new Set();
const llamadas = new Map();   // nombre → [ficheros]

const ficheros = ficherosJs();
/**
 * Quita comentarios y cadenas antes de analizar. Sin esto el ruido es inmanejable: los
 * comentarios de este repo son densos y en español, y "genérico (" se lee como una llamada
 * a `nero(`. La primera versión daba 3964 falsos positivos por eso.
 */
function soloCodigo(texto) {
  return texto
    .replace(/\/\*[\s\S]*?\*\//g, ' ')       // bloque
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')     // línea (sin comerse las URL http://)
    .replace(/`(?:[^`\\]|\\.)*`/g, '``')      // plantilla
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''")   // comillas simples
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""');  // comillas dobles
}

for (const fichero of ficheros) {
  const texto = soloCodigo(fs.readFileSync(fichero, 'utf8'));
  // ── definiciones ──
  for (const m of texto.matchAll(/\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)/g)) definidas.add(m[1]);   // también function* (generadoras)
  for (const m of texto.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g)) definidas.add(m[1]);
  for (const m of texto.matchAll(/\bclass\s+([A-Za-z_$][\w$]*)/g)) definidas.add(m[1]);
  for (const m of texto.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=/g)) definidas.add(m[1]);
  // Métodos de objeto y propiedades-función: `nombre(...) {` y `nombre: function`/`nombre: (`
  for (const m of texto.matchAll(/^\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/gm)) definidas.add(m[1]);
  for (const m of texto.matchAll(/\b([A-Za-z_$][\w$]*)\s*:\s*(?:async\s*)?(?:function|\()/g)) definidas.add(m[1]);
  // Parámetros y destructuring: cualquier identificador entre paréntesis de declaración.
  for (const m of texto.matchAll(/\bfunction\s*\*?\s*[\w$]*\s*\(([^)]*)\)/g)) {
    for (const p of m[1].split(',')) {
      const limpio = p.trim().replace(/[={].*$/, '').replace(/\.\.\./, '').trim();
      if (/^[A-Za-z_$][\w$]*$/.test(limpio)) definidas.add(limpio);
    }
  }
  for (const m of texto.matchAll(/\(([^)]*)\)\s*=>/g)) {
    for (const p of m[1].split(',')) {
      const limpio = p.trim().replace(/[={].*$/, '').replace(/\.\.\./, '').trim();
      if (/^[A-Za-z_$][\w$]*$/.test(limpio)) definidas.add(limpio);
    }
  }
  // Variable de bucle: `for (const X of …)`. Sin esto, `for (const mutar of [f1, f2])`
  // hacía que `mutar(...)` pareciera una función inexistente.
  for (const m of texto.matchAll(/\bfor\s*\(\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s+(?:of|in)\b/g)) definidas.add(m[1]);
  // Getters y setters: `get X() {` / `set X(v) {` — se usan como propiedad, no como llamada.
  for (const m of texto.matchAll(/\b(?:get|set)\s+([A-Za-z_$][\w$]*)\s*\(/g)) definidas.add(m[1]);
  for (const m of texto.matchAll(/(?:const|let|var)\s*\{([^}]*)\}\s*=/g)) {
    for (const p of m[1].split(',')) {
      // Quitar el valor por defecto: `const { onTimeout = null } = opts` define onTimeout.
      const limpio = p.trim().split(':').pop().split('=')[0].trim();
      if (/^[A-Za-z_$][\w$]*$/.test(limpio)) definidas.add(limpio);
    }
  }
  // ── llamadas: `nombre(` que NO vaya precedido de punto (eso sería un método) ──
  for (const m of texto.matchAll(/(^|[^.\w$])([A-Za-z_$][\w$]*)\s*\(/g)) {
    const nombre = m[2];
    if (CONOCIDAS.has(nombre)) continue;
    if (!llamadas.has(nombre)) llamadas.set(nombre, new Set());
    llamadas.get(nombre).add(path.relative(repo, fichero));
  }
}

const huerfanas = [];
for (const [nombre, donde] of llamadas) {
  if (definidas.has(nombre)) continue;
  huerfanas.push({ nombre, ficheros: [...donde].sort(), usos: donde.size });
}
huerfanas.sort((a, b) => b.usos - a.usos || a.nombre.localeCompare(b.nombre));

const actualizar = process.argv.includes('--update-baseline');
let baseline = [];
try { baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8')); } catch (e) { baseline = []; }
const conocidas = new Set(baseline);
const nuevas = huerfanas.filter((h) => !conocidas.has(h.nombre));

if (actualizar) {
  fs.writeFileSync(BASELINE, JSON.stringify(huerfanas.map((h) => h.nombre).sort(), null, 2) + '\n');
  console.log(`✓ Baseline actualizado: ${huerfanas.length} nombres conocidos.`);
  process.exit(0);
}

if (nuevas.length) {
  console.error(`\n✗ ${nuevas.length} llamada(s) a funciones que NO EXISTEN en ninguna parte:\n`);
  for (const h of nuevas.slice(0, 20)) {
    console.error(`  ${h.nombre}  — usada en ${h.ficheros.slice(0, 3).join(', ')}${h.ficheros.length > 3 ? ` (+${h.ficheros.length - 3})` : ''}`);
  }
  console.error('\n  Esto lanza ReferenceError en tiempo de ejecución. El scheduler lo captura');
  console.error('  ("paso falló, se omite y continúa") y la pista se queda MUDA sin error visible.');
  console.error('  Si es intencional, añádelo al baseline: node scripts/audit/check-undefined-calls.js --update-baseline\n');
  process.exit(1);
}
console.log(`✓ Sin llamadas a funciones inexistentes (${huerfanas.length} conocidas en baseline).`);
