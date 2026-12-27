#!/usr/bin/env node
/**
 * GUARDIÁN DE CAMPOS DE `state` QUE SE LEEN Y NADIE ESCRIBE.
 * ============================================================================
 * Hermano de check-undefined-reads.js (variables sueltas que no existen). Este cubre el
 * agujero que los otros no ven: `state.audioContext`, `state.harmonyBarsPerChord`,
 * `state.masterFilter`… son lecturas de un campo del estado global que NINGÚN archivo
 * asigna jamás. No lanzan excepción (un campo ausente es `undefined`), así que el efecto
 * es silencioso: el riser que nunca sonaba (`if (!state.audioContext) return`), la
 * orquestación cuyo fundido era un salto (`state.audioContext?.currentTime || 0`), el
 * avance armónico que dividía por NaN. Cuatro casos reales el 2026-09-02, ninguno
 * detectado por ESLint ni por los otros guardianes.
 *
 * Qué cuenta como ESCRITURA (sobre `state`, `window.state` o los alias habituales
 * st/stateRef/estado/S): asignación directa (`state.x =`, `+=`, `??=`, `||=`, `++`),
 * mutación por método (`state.x.push/set/add/splice/delete/clear`), clave del literal de
 * app-state.js, `state['x'] =`, `Object.assign(state, {x})` y `Object.defineProperty`.
 * Qué cuenta como LECTURA: `state.x` / `window.state.x` en código (comentarios y strings
 * fuera), en archivos donde `state` es el global (se saltan los archivos que declaran su
 * propio `const state = {` local: capas de audio, samplers de n-gramas…).
 *
 * Como los demás: baseline con lo conocido y explicado; el guardián solo grita por lo NUEVO.
 *
 * Uso:
 *   node scripts/audit/check-state-huerfano.js                     # falla si hay nuevas
 *   node scripts/audit/check-state-huerfano.js --update-baseline    # acepta las actuales
 *   node scripts/audit/check-state-huerfano.js --todas              # lista también el baseline
 */
'use strict';

const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const BASELINE = path.join(__dirname, 'state-huerfano-baseline.json');
const ALIAS = '(?:state|window\\.state|st|stateRef|estado|S|_state|appState)';

function listar(dir, salida = []) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) listar(ruta, salida);
    else if (/\.js$/.test(entrada.name)) salida.push(ruta);
  }
  return salida;
}

function soloCodigo(texto) {
  return texto
    // Se conservan los saltos de línea para que archivo:línea siga siendo verdad.
    .replace(/\/\*[\s\S]*?\*\//g, (bloque) => bloque.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1 ')
    .replace(/`(?:[^`\\]|\\.)*`/g, (plantilla) => plantilla.replace(/[^\n]/g, ' '))
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''")
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""');
}

const archivos = ['app.js', ...listar(path.join(repo, 'src')).map((r) => path.relative(repo, r))];
const textos = new Map(archivos.map((r) => [r, fs.readFileSync(path.join(repo, r), 'utf8')]));

// ── 1. Inventario de escrituras ──────────────────────────────────────────────────────
const escritos = new Set();
const CAMPO = '([A-Za-z_$][\\w$]*)';
for (const [, crudo] of textos) {
  const texto = soloCodigo(crudo);
  for (const m of texto.matchAll(new RegExp('\\b' + ALIAS + '\\.' + CAMPO + '\\s*(?:=(?!=)|\\+=|-=|\\*=|/=|\\|\\|=|\\?\\?=|&&=|\\+\\+|--)', 'g'))) escritos.add(m[1]);
  for (const m of texto.matchAll(new RegExp('\\b' + ALIAS + '\\.' + CAMPO + '\\s*\\.\\s*(?:push|set|add|splice|unshift|delete|clear|pop|shift|fill|sort|reverse)\\b', 'g'))) escritos.add(m[1]);
  for (const m of texto.matchAll(new RegExp('\\b' + ALIAS + '\\.' + CAMPO + '\\s*\\[[^\\]]*\\]\\s*=(?!=)', 'g'))) escritos.add(m[1]);
  for (const m of crudo.matchAll(new RegExp('\\b' + ALIAS + '\\[\\s*[\'"]([^\'"]+)[\'"]\\s*\\]\\s*=(?!=)', 'g'))) escritos.add(m[1]);
  for (const m of texto.matchAll(new RegExp('Object\\.assign\\(\\s*' + ALIAS + '\\s*,\\s*\\{([^}]*)\\}', 'g'))) {
    for (const k of m[1].matchAll(/([A-Za-z_$][\w$]*)\s*(?::|,|$)/g)) escritos.add(k[1]);
  }
  for (const m of crudo.matchAll(new RegExp('Object\\.defineProperty\\(\\s*' + ALIAS + '\\s*,\\s*[\'"]([^\'"]+)[\'"]', 'g'))) escritos.add(m[1]);
}
// Claves del literal fundacional (src/core/app-state.js): `const state = { ... };` de primer nivel.
{
  const fuente = textos.get('src/core/app-state.js') || '';
  const inicio = fuente.indexOf('const state = {');
  if (inicio >= 0) {
    let i = inicio + 'const state = {'.length, profundidad = 1;
    while (i < fuente.length && profundidad) { if (fuente[i] === '{') profundidad++; else if (fuente[i] === '}') profundidad--; i++; }
    const literal = fuente.slice(inicio, i);
    // Solo claves de PRIMER nivel: las de sublistas (channels.kick…) no son campos de state.
    let nivel = 0;
    for (const linea of literal.split('\n')) {
      const abre = (linea.match(/\{/g) || []).length, cierra = (linea.match(/\}/g) || []).length;
      const m = nivel === 1 && linea.match(/^\s*([A-Za-z_$][\w$]*)\s*:/);
      if (m) escritos.add(m[1]);
      nivel += abre - cierra;
    }
  }
}

// ── 2. Lecturas en archivos donde `state` es el global ──────────────────────────────
const huerfanas = new Map(); // campo → Set(archivo:línea)
for (const [ruta, crudo] of textos) {
  if (ruta === 'src/core/app-state.js') continue;
  const texto = soloCodigo(crudo);
  // Archivo con su PROPIO `state` local: sus campos no son del global. Se salta entero.
  if (/(?:^|\n)\s*(?:const|let|var)\s+state\s*=\s*(?:\{|Object\.create|new\b)/.test(texto)) continue;
  // ALIAS LOCALES DE state (2026-09-05). Las ESCRITURAS ya se buscaban por cualquier alias
  // (ALIAS), pero las LECTURAS solo por `state.` — y con esa asimetría el guardián no veía
  // un campo leído a través de un alias. Fallo real que se le escapó: dos generadores
  // hacían `const estado = window.state || {}` y leían `estado.autoComposerSongCount`, un
  // campo que nadie escribe (el bueno es autoComposerSongCounter). La semilla salía 0
  // siempre y el arp urbano y la moña de salsa elegían la MISMA cara en todas las canciones.
  // Solo cuentan los alias ATADOS a state en el propio archivo (`const X = window.state`):
  // aceptar cualquier nombre de la lista ALIAS daba 29 falsos positivos de objetos locales
  // que se llaman `estado` o `st` sin tener nada que ver con el estado global.
  // Y un alias solo vale si en TODO el archivo ese nombre no se ata nunca a otra cosa: el
  // ámbito real es la función, no el archivo, y render-ahead-probe.js usa `const estado`
  // para window.state en una función y para RadioEstado en otra. Sin esta condición, ese
  // archivo solo aportaba 20 falsos positivos.
  const aliasLocales = ['(?:window\\.)?state'];
  const atados = new Map();
  for (const a of texto.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([^;\n]+)/g)) {
    const esState = /^\s*(?:window\.)?state\s*(?:\|\|\s*\{\s*\})?\s*$/.test(a[2]);
    const previo = atados.get(a[1]);
    atados.set(a[1], previo === undefined ? esState : (previo && esState));
  }
  for (const [nombre, siempreState] of atados) {
    if (siempreState && nombre !== 'state') aliasLocales.push(nombre);
  }
  const PREFIJO = '(?:' + aliasLocales.join('|') + ')';
  const lineas = texto.split('\n');
  lineas.forEach((linea, idx) => {
    for (const m of linea.matchAll(new RegExp('(?<![\\w$.])' + PREFIJO + '\\.' + CAMPO + '\\b(?!\\s*(?:=(?!=)|\\+=|-=|\\*=|/=|\\|\\|=|\\?\\?=|&&=|\\+\\+|--|\\s*\\(|\\.\\s*(?:push|set|add|splice|unshift|delete|clear|pop|shift|fill|sort|reverse)\\b))', 'g'))) {
      const campo = m[1];
      if (escritos.has(campo)) continue;
      if (!huerfanas.has(campo)) huerfanas.set(campo, new Set());
      huerfanas.get(campo).add(ruta + ':' + (idx + 1));
    }
  });
}

// ── 3. Baseline ──────────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const baseline = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : {};
const actuales = [...huerfanas.keys()].sort();

if (args.includes('--update-baseline')) {
  const nuevo = {};
  for (const campo of actuales) {
    nuevo[campo] = baseline[campo] || ('PENDIENTE DE EXPLICAR — ' + [...huerfanas.get(campo)].slice(0, 3).join(', '));
  }
  fs.writeFileSync(BASELINE, JSON.stringify(nuevo, null, 2) + '\n');
  console.log('✓ Baseline actualizado: ' + actuales.length + ' campos huérfanos aceptados (explica los PENDIENTE).');
  process.exit(0);
}

console.log('\n  CAMPOS DE state LEÍDOS Y NUNCA ESCRITOS\n');
const nuevas = actuales.filter((c) => !(c in baseline));
const resueltas = Object.keys(baseline).filter((c) => !huerfanas.has(c));
if (args.includes('--todas')) {
  for (const campo of actuales) console.log('  · state.' + campo + '  ← ' + [...huerfanas.get(campo)].slice(0, 4).join(', '));
  console.log('');
}
if (resueltas.length) console.log('  ℹ ya no huérfanos (quítalos del baseline): ' + resueltas.join(', ') + '\n');
if (nuevas.length) {
  console.log('  ✗ ' + nuevas.length + ' campo(s) NUEVO(S) que se leen y nadie asigna:');
  for (const campo of nuevas) console.log('    state.' + campo + '  ← ' + [...huerfanas.get(campo)].slice(0, 4).join(', '));
  console.log('\n  Si es un campo real, busca quién debería escribirlo (¿typo? ¿nombre viejo? ¿el contexto\n  real es window.audioCtx?). Si es deuda consciente: --update-baseline y explica la fila.\n');
  process.exit(1);
}
console.log('  ✓ Sin campos huérfanos nuevos de state (' + Object.keys(baseline).length + ' conocidos en baseline).\n');
