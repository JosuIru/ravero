#!/usr/bin/env node
/**
 * GUARDIÁN DE VARIABLES QUE SE LEEN Y NO EXISTEN.
 * ============================================================================
 * Hermano de `check-undefined-calls.js`, que vigila `foo()` sin definición. Este cubre el
 * otro lado del mismo agujero: una variable que se LEE (`censoMagro`, sin paréntesis) y
 * cuya declaración no está en ninguna parte.
 *
 * Pasó de verdad (2026-08-17, "el modo radio no inicia la música"): una edición cambió
 * `const censoMagro = adelgazarGrafoRadio();` por la llamada suelta creyendo que el censo
 * ya no se usaba, pero seguía leyéndose en 3 sitios. En 'use strict' eso es ReferenceError
 * dentro de prepararChunkRadio → la radio se quedaba sonando la sintonía de arranque y el
 * primer trozo real no llegaba NUNCA. El síntoma para el usuario no fue una excepción:
 * fue "la música no empieza". `check:undefined` no lo vio porque solo mira llamadas, y
 * `no-undef` de ESLint está apagado en el proyecto (todo son globales compartidas entre
 * ~1.070 scripts sin módulos: activarlo a secas da 2.180 avisos).
 *
 * Cómo evita el ruido: corre no-undef SOLO para recoger nombres y luego descuenta
 * (a) todo lo que el proyecto define en alguna parte —el mismo inventario por regex que
 * usa el guardián de llamadas— y (b) las globales del navegador y del lenguaje. De 2.180
 * brutos quedan ~5 candidatos, que es una lista que una persona puede revisar.
 *
 * OJO al mantenerlo: los patrones de "lo que cuenta como definición" están duplicados a
 * propósito con check-undefined-calls.js (scripts de auditoría independientes, para no
 * arriesgar el baseline del que ya funciona). Si añades un patrón nuevo, añádelo en los dos.
 *
 * Uso:
 *   node scripts/audit/check-undefined-reads.js                     # falla si hay nuevas
 *   node scripts/audit/check-undefined-reads.js --update-baseline    # acepta las actuales
 *   node scripts/audit/check-undefined-reads.js --todas              # lista también el baseline
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const repo = path.resolve(__dirname, '..', '..');
const BASELINE = path.join(__dirname, 'undefined-reads-baseline.json');

// Globales del navegador y del lenguaje: nunca se declaran en el repo.
const CONOCIDAS = new Set([
  'window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'console', 'performance',
  'crypto', 'location', 'history', 'screen', 'self', 'globalThis', 'indexedDB', 'caches',
  'require', 'module', 'exports', 'process', '__dirname', '__filename',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame',
  'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'queueMicrotask',
  'fetch', 'alert', 'confirm', 'prompt', 'structuredClone', 'btoa', 'atob', 'getComputedStyle',
  'matchMedia', 'AbortController', 'AbortSignal', 'Notification', 'BroadcastChannel',
  'Number', 'String', 'Boolean', 'Array', 'Object', 'Math', 'JSON', 'Date', 'RegExp', 'Error',
  'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'Promise', 'Map', 'Set', 'WeakMap',
  'WeakSet', 'Symbol', 'Proxy', 'Reflect', 'BigInt', 'Function', 'Intl', 'escape', 'unescape',
  'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'decodeURIComponent', 'encodeURIComponent',
  'decodeURI', 'encodeURI', 'NaN', 'Infinity', 'undefined', 'eval',
  'ArrayBuffer', 'SharedArrayBuffer', 'DataView', 'Float32Array', 'Float64Array', 'Int8Array',
  'Int16Array', 'Int32Array', 'Uint8Array', 'Uint8ClampedArray', 'Uint16Array', 'Uint32Array',
  'AudioContext', 'webkitAudioContext', 'OfflineAudioContext', 'BaseAudioContext', 'AudioBuffer',
  'AudioBufferSourceNode', 'AudioWorkletNode', 'AudioParam', 'AnalyserNode', 'GainNode',
  'BiquadFilterNode', 'OscillatorNode', 'PeriodicWave', 'WaveShaperNode', 'ConvolverNode',
  'DynamicsCompressorNode', 'StereoPannerNode', 'PannerNode', 'DelayNode', 'ChannelSplitterNode',
  'ChannelMergerNode', 'ConstantSourceNode', 'IIRFilterNode', 'MediaStreamAudioSourceNode',
  'Blob', 'File', 'FileReader', 'FormData', 'URL', 'URLSearchParams', 'Image', 'Audio', 'Worker',
  'MediaRecorder', 'MediaStream', 'MediaMetadata', 'MediaSession', 'XMLHttpRequest', 'WebSocket',
  'Response', 'Request', 'Headers', 'ResizeObserver', 'IntersectionObserver', 'MutationObserver',
  'PerformanceObserver', 'CustomEvent', 'Event', 'EventTarget', 'KeyboardEvent', 'MouseEvent',
  'PointerEvent', 'TouchEvent', 'DragEvent', 'WheelEvent', 'InputEvent', 'FocusEvent',
  'TextEncoder', 'TextDecoder', 'DOMParser', 'XMLSerializer', 'Range', 'Node', 'Element',
  'HTMLElement', 'HTMLCanvasElement', 'HTMLInputElement', 'HTMLAudioElement', 'SVGElement',
  'OffscreenCanvas', 'Path2D', 'ImageData', 'DOMRect', 'IDBKeyRange', 'IDBRequest',
  'ServiceWorkerRegistration', 'Storage', 'CSS', 'FontFace', 'Option', 'XPathResult',
]);

// Mismos patrones de "definición" que check-undefined-calls.js (ver nota de la cabecera).
function soloCodigo(texto) {
  return texto
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
    .replace(/`(?:[^`\\]|\\.)*`/g, '``')
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''")
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""');
}

function ficherosJs() {
  const salida = [];
  const pila = [path.join(repo, 'src')];
  while (pila.length) {
    const actual = pila.pop();
    if (!fs.existsSync(actual)) continue;
    for (const entrada of fs.readdirSync(actual, { withFileTypes: true })) {
      const ruta = path.join(actual, entrada.name);
      if (entrada.isDirectory()) pila.push(ruta);
      else if (entrada.name.endsWith('.js')) salida.push(ruta);
    }
  }
  const app = path.join(repo, 'app.js');
  if (fs.existsSync(app)) salida.push(app);
  return salida;
}

// Inventario de lo que es global DE VERDAD. Un regex plano no sirve aquí, y el motivo es
// justo el bug que este guardián persigue: `const { censoMagro } = prep` dentro de OTRA
// función haría creer que censoMagro existe en todas partes, y el fallo pasaría el
// control. Solo cuentan dos cosas:
//   · las declaraciones en el nivel superior REAL del fichero (Program.body) — casi todo
//     src/ va envuelto en IIFE, así que ahí dentro nada es global (esa es la razón por la
//     que hubo que exportar a mano las operaciones del piano roll);
//   · las asignaciones `window.X = …`, a cualquier profundidad, que es como este proyecto
//     publica sus globales.
function nombresDeclaradosEnNivelSuperior(ast) {
  const nombres = [];
  const desdePatron = (patron) => {
    if (!patron) return;
    if (patron.type === 'Identifier') nombres.push(patron.name);
    else if (patron.type === 'ObjectPattern') patron.properties.forEach((p) => desdePatron(p.value || p.argument));
    else if (patron.type === 'ArrayPattern') patron.elements.forEach((e) => desdePatron(e));
    else if (patron.type === 'AssignmentPattern') desdePatron(patron.left);
    else if (patron.type === 'RestElement') desdePatron(patron.argument);
  };
  for (const nodo of ast.body || []) {
    if (nodo.type === 'VariableDeclaration') nodo.declarations.forEach((d) => desdePatron(d.id));
    else if ((nodo.type === 'FunctionDeclaration' || nodo.type === 'ClassDeclaration') && nodo.id) {
      nombres.push(nodo.id.name);
    }
  }
  return nombres;
}

function inventarioDeDefiniciones() {
  const definidas = new Set();
  const espree = require('espree');
  for (const fichero of ficherosJs()) {
    const fuente = fs.readFileSync(fichero, 'utf8');
    try {
      const ast = espree.parse(fuente, { ecmaVersion: 2022, sourceType: 'script', loc: false });
      for (const nombre of nombresDeclaradosEnNivelSuperior(ast)) definidas.add(nombre);
    } catch (error) {
      // Un fichero que no parsea ya lo denuncia `node --check` / ESLint en la cadena.
      console.error(`  (aviso) no se pudo parsear ${path.relative(repo, fichero)}: ${error.message}`);
    }
    // Publicación de globales, a cualquier profundidad (las cadenas y comentarios ya se
    // limpiaron). No solo `window.`: navigation-subsystem publica PanelDock con
    // `globalThis.PanelDock = …`, y darlo por inexistente era un falso positivo.
    // …y `global.X = …`, que es el alias que usan los ficheros de src/config.
    for (const m of soloCodigo(fuente).matchAll(/\b(?:window|globalThis|self|global)\.([A-Za-z_$][\w$]*)\s*=/g)) {
      definidas.add(m[1]);
    }
  }
  return definidas;
}

// no-undef nos da el análisis de ÁMBITO real (una variable declarada dentro de su IIFE no
// cuenta como global): eso es justo lo que un regex no puede hacer.
function nombresSegunEslint() {
  let bruto = '';
  try {
    bruto = execFileSync('npx', [
      'eslint', '--no-eslintrc', '--env', 'browser,es2022',
      '--parser-options=ecmaVersion:2022', '--rule', '{"no-undef":"error"}',
      '--format', 'json', 'app.js', 'src/**/*.js',
    ], { cwd: repo, maxBuffer: 200 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  } catch (error) {
    // ESLint sale con código 1 cuando encuentra errores: el JSON viene igual por stdout.
    bruto = (error.stdout || '').toString();
  }
  if (!bruto.trim()) {
    console.error('✗ No se pudo ejecutar ESLint (¿node_modules instalado?). Guardián omitido.');
    process.exit(0);
  }
  const porNombre = new Map();
  for (const fichero of JSON.parse(bruto)) {
    for (const aviso of fichero.messages || []) {
      const nombre = (String(aviso.message).match(/^'(.+)' is not defined/) || [])[1];
      if (!nombre) continue;
      const relativo = path.relative(repo, fichero.filePath);
      if (!porNombre.has(nombre)) porNombre.set(nombre, new Set());
      porNombre.get(nombre).add(`${relativo}:${aviso.line}`);
    }
  }
  return porNombre;
}

const definidas = inventarioDeDefiniciones();
const porNombre = nombresSegunEslint();

const huerfanas = [];
for (const [nombre, donde] of porNombre) {
  if (definidas.has(nombre) || CONOCIDAS.has(nombre)) continue;
  huerfanas.push({ nombre, sitios: [...donde].sort() });
}
huerfanas.sort((a, b) => b.sitios.length - a.sitios.length || a.nombre.localeCompare(b.nombre));

const actualizar = process.argv.includes('--update-baseline');
// El baseline es un OBJETO nombre → por qué se acepta, no una lista muda: un nombre a
// secas no dice si está ahí porque es una global externa legítima o porque alguien calló
// al guardián con prisa. La razón es lo que permite revisarlo dentro de seis meses.
let baseline = {};
try { baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8')); } catch { baseline = {}; }
const conocidas = new Set(Array.isArray(baseline) ? baseline : Object.keys(baseline));
const nuevas = huerfanas.filter((h) => !conocidas.has(h.nombre));

if (actualizar) {
  const siguiente = {};
  for (const h of huerfanas.slice().sort((a, b) => a.nombre.localeCompare(b.nombre))) {
    siguiente[h.nombre] = baseline[h.nombre] || 'PENDIENTE: explica por qué se acepta';
  }
  fs.writeFileSync(BASELINE, `${JSON.stringify(siguiente, null, 2)}\n`);
  const sinRazon = Object.values(siguiente).filter((r) => String(r).startsWith('PENDIENTE')).length;
  console.log(`✓ Baseline actualizado: ${huerfanas.length} nombre(s) conocido(s).`
    + (sinRazon ? ` ${sinRazon} sin razón escrita — rellénala en ${path.relative(repo, BASELINE)}.` : ''));
  process.exit(0);
}

if (process.argv.includes('--todas')) {
  console.log(`\nLecturas sin definición (${huerfanas.length}), baseline incluido:\n`);
  for (const h of huerfanas) {
    console.log(`  ${conocidas.has(h.nombre) ? '·' : '✗'} ${h.nombre}  — ${h.sitios.slice(0, 3).join(', ')}`
      + (h.sitios.length > 3 ? ` (+${h.sitios.length - 3})` : ''));
  }
  console.log('');
}

if (nuevas.length) {
  console.error(`\n✗ ${nuevas.length} variable(s) que se LEEN y no existen en ninguna parte:\n`);
  for (const h of nuevas.slice(0, 20)) {
    console.error(`  ${h.nombre}  — ${h.sitios.slice(0, 3).join(', ')}`
      + (h.sitios.length > 3 ? ` (+${h.sitios.length - 3})` : ''));
  }
  console.error('\n  En \'use strict\' esto lanza ReferenceError al ejecutarse. Si cae dentro de un');
  console.error('  try/catch o del scheduler, no verás la excepción: verás que "algo no suena"');
  console.error('  o que "no arranca" (fue el caso de la radio, 2026-08-17).');
  console.error('  Si es intencional (global externa, carga por CDN…), añádela al baseline:');
  console.error('    node scripts/audit/check-undefined-reads.js --update-baseline\n');
  process.exit(1);
}
console.log(`✓ Sin lecturas de variables inexistentes (${huerfanas.length} conocidas en baseline).`);
