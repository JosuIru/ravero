#!/usr/bin/env node
/**
 * INVENTARIO DEL MOTOR → docs/INVENTARIO-MOTOR.md (generado; no editar a mano).
 * ============================================================================
 * Complementa a docs/ARQUITECTURA-MUSICAL.md (narrativo, a mano): aquí está TODO lo
 * enumerable, sacado del código y de las fichas, para que no envejezca:
 *   1. Módulos de src/ por carpeta: líneas, propósito (primera línea de su cabecera) y
 *      globals `window.X` que define — el "quién vive dónde" que sirve también al agente.
 *   2. Generadores (toda traza `generator: '…'`): archivo:línea e intención más cercana.
 *   3. Guardianes y evaluadores (npm run check:* / eval:* / audita): script y propósito.
 *   4. Ficha por género: familia, tempo, escalas, caras (recetas), mapa de instrumentos,
 *      kit, plan de capas, paleta de lead, identidad esperada y —de reportes/audita— quién
 *      escribió cada pista en la última ficha.
 *
 * Las tablas de config se cargan en un contexto vm con un `window` tolerante (Proxy):
 * los archivos son IIFEs que solo definen; lo que falle se anota y se sigue.
 *
 * Uso: node scripts/docs/generar-inventario-motor.js   (npm run docs:inventario)
 *      node scripts/docs/generar-inventario-motor.js --salida=/tmp/x.md   (lo usa el deploy)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
// --salida: el deploy genera su copia FUERA del árbol (2026-11-03) para no ensuciar el
// archivo versionado que otra sesión podría llevarse en su commit por rutas.
const argumentoSalida = process.argv.slice(2).find((argumento) => argumento.startsWith('--salida='));
const SALIDA = argumentoSalida
  ? path.resolve(argumentoSalida.slice('--salida='.length))
  : path.join(RAIZ, 'docs', 'INVENTARIO-MOTOR.md');
const rel = (p) => path.relative(RAIZ, p).replace(/\\/g, '/');

// ── utilidades ─────────────────────────────────────────────────────────────────
function listarJs(dir) {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile() && p.endsWith('.js')) out.push(p);
    }
  })(dir);
  return out.sort();
}
function lineas(p) { return fs.readFileSync(p, 'utf8').split('\n'); }
function limpiarComentario(l) {
  return l.replace(/^\s*(\/\*\*|\/\*|\*\/|\*|\/\/)\s?/, '').replace(/\*\/\s*$/, '').trim();
}
// Primera línea "con sustancia" de la cabecera: salta separadores, AUTO-MIGRATED, use strict.
function propositoDeArchivo(ls) {
  const cab = ls.slice(0, 25);
  for (const l of cab) {
    if (!/^\s*(\/\*\*|\/\*|\*|\/\/)/.test(l)) { if (/^\s*['"]use strict['"]/.test(l) || /^\s*$/.test(l) || /^#!/.test(l)) continue; else break; }
    const t = limpiarComentario(l);
    if (!t || /^[=\-─═╔╚║╠]+$/.test(t) || /^AUTO-MIGRATED/.test(t) || /^eslint/.test(t)) continue;
    if (/^[╔║╠╚]/.test(t)) continue;
    return t.replace(/^[╔║╠╚═\s]+/, '').slice(0, 160);
  }
  return '';
}
function globalsDefinidos(src) {
  const set = new Set();
  const re = /\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g;
  let m;
  while ((m = re.exec(src))) set.add(m[1]);
  return [...set];
}

// ── 1. módulos ─────────────────────────────────────────────────────────────────
const archivosSrc = listarJs(path.join(RAIZ, 'src'));
const modulos = archivosSrc.map((p) => {
  const src = fs.readFileSync(p, 'utf8');
  const ls = src.split('\n');
  return { ruta: rel(p), carpeta: rel(path.dirname(p)), lineas: ls.length, proposito: propositoDeArchivo(ls), globals: globalsDefinidos(src) };
});
const porCarpeta = new Map();
for (const m of modulos) { if (!porCarpeta.has(m.carpeta)) porCarpeta.set(m.carpeta, []); porCarpeta.get(m.carpeta).push(m); }

// ── 2. generadores ─────────────────────────────────────────────────────────────
const generadores = new Map(); // nombre → [{ruta, linea, intencion}]
for (const p of archivosSrc) {
  const ls = lineas(p);
  ls.forEach((l, i) => {
    const m = l.match(/generator:\s*(['"`])([^'"`]+)\1/) || l.match(/generator:\s*`([^`]+)`/);
    if (!m) return;
    const nombre = (m[2] || m[1]).replace(/\$\{.*$/, '…');
    // Intención: la línea de comentario en MAYÚSCULAS más cercana por encima (hasta 60 líneas).
    let intencion = '';
    for (let j = i - 1; j >= Math.max(0, i - 60); j -= 1) {
      const t = limpiarComentario(ls[j]);
      if (/^\s*\/\//.test(ls[j]) && /[A-ZÁÉÍÓÚÑ]{4,}/.test(t)) { intencion = t.slice(0, 150); break; }
    }
    if (!generadores.has(nombre)) generadores.set(nombre, []);
    generadores.get(nombre).push({ ruta: rel(p), linea: i + 1, intencion });
  });
}
// Generadores del compositor simbólico y otros que se nombran por variable: los que
// aparecen en las fichas y no tienen traza literal.
const fichas = new Map();
const dirFichas = path.join(RAIZ, 'reportes', 'audita');
if (fs.existsSync(dirFichas)) {
  for (const f of fs.readdirSync(dirFichas)) {
    if (!f.endsWith('.json') || f.includes('.')) { if (!f.endsWith('.json')) continue; }
    const g = f.slice(0, -5);
    if (g.includes('.')) continue; // variantes de A/B (house.KNOB_false)
    try { fichas.set(g, JSON.parse(fs.readFileSync(path.join(dirFichas, f), 'utf8'))); } catch (_e) { /* ficha corrupta: se omite */ }
  }
}
const generadoresEnFichas = new Map(); // nombre base → Set(géneros)
for (const [g, d] of fichas) {
  for (const x of d.porGenerador || []) {
    const base = String(x.generador || '').replace(/^PeriodoDelSolista\((.*)\)$/, '$1').replace(/^ColchonRitmico:[^(]+\((.*)\)$/, '$1').replace(/[:+#].*$/, '');
    if (!base) continue;
    if (!generadoresEnFichas.has(base)) generadoresEnFichas.set(base, new Set());
    generadoresEnFichas.get(base).add(g);
  }
}

// ── 3. guardianes y evaluadores ────────────────────────────────────────────────
const pkg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
const cadenaCheck = new Set((pkg.scripts.check || '').split('&&').map((s) => s.trim().replace(/^npm run (-s )?/, '')));
function propositoDeScript(cmd) {
  const m = String(cmd).match(/(scripts\/[^\s"']+\.js)/);
  if (!m) return { ruta: '', proposito: '' };
  const p = path.join(RAIZ, m[1]);
  if (!fs.existsSync(p)) return { ruta: m[1], proposito: '(no existe)' };
  return { ruta: m[1], proposito: propositoDeArchivo(lineas(p)) };
}
const scriptsCalidad = Object.entries(pkg.scripts)
  .filter(([k]) => /^(check|eval|audita|smoke|lint)/.test(k))
  .map(([k, v]) => ({ nombre: k, enCadena: cadenaCheck.has(k), ...propositoDeScript(v) }));

// ── 4. tablas de configuración en vm ───────────────────────────────────────────
const erroresVm = [];
function cargarEnVm(archivos, inyecciones = {}) {
  const win = new Proxy({}, {
    get(t, k) { if (k in t) return t[k]; if (typeof k === 'symbol') return undefined; return function () { return undefined; }; },
    set(t, k, v) { t[k] = v; return true; },
    has() { return true; },
  });
  const noop = () => {};
  const ctx = {
    window: win, document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, createElement: () => ({ style: {}, addEventListener: noop, appendChild: noop }) , body: { appendChild: noop } },
    console: { log: noop, warn: noop, error: noop, info: noop }, setTimeout: noop, setInterval: noop, clearTimeout: noop, clearInterval: noop,
    navigator: { userAgent: '', hardwareConcurrency: 4 }, location: { search: '', href: '' }, performance: { now: () => 0 },
    Math, Number, String, Array, Object, JSON, Set, Map, WeakMap, Date, RegExp, Promise, parseFloat, parseInt, isFinite, isNaN, Infinity, NaN, undefined,
  };
  ctx.globalThis = ctx; ctx.self = win;
  vm.createContext(ctx);
  for (const a of archivos) {
    const p = path.join(RAIZ, a);
    if (!fs.existsSync(p)) { erroresVm.push(`${a}: no existe`); continue; }
    let src = fs.readFileSync(p, 'utf8');
    if (inyecciones[a]) {
      // Exponer constantes privadas de la IIFE: se inyecta antes del último `})();`.
      const idx = src.lastIndexOf('})();');
      if (idx > 0) src = src.slice(0, idx) + '\n' + inyecciones[a] + '\n' + src.slice(idx);
    }
    try { vm.runInContext(src, ctx, { filename: a }); } catch (e) { erroresVm.push(`${a}: ${String(e.message).slice(0, 120)}`); }
  }
  return win;
}
const W = cargarEnVm([
  'src/config/genre-taxonomy.js',
  'src/core/auto-composer-config.js',
  'src/config/auto-composer.js',
  'src/config/auto-composer-profiles.js',
  'src/config/auto-composer-advanced.js',
  'src/config/auto-composer-extras.js',
  'src/config/genre-expected-features.js',
  'src/config/genre-display-groups.js',
  'src/autocomposer/genre-track-instrument-map.js',
  'src/autodj/section-layer-plan.js',
  'src/autodj/genre-drum-presets.js',
  'src/autocomposer/emotion-engine.js',
  'src/autocomposer/hard-family-variants-data.js',
  'src/autocomposer/reroll-song-variation.js',
  'src/audio/orbita-mode.js',
  'src/audio/ingravidez-sleep-mode.js',
], {
  'src/autocomposer/reroll-song-variation.js': 'window.__RECIPE_FAMILIES = RECIPE_FAMILIES; window.__GENRE_RECIPE_FAMILY = GENRE_RECIPE_FAMILY; window.__GENRE_LEAD_PALETTE = GENRE_LEAD_PALETTE;',
  'src/autocomposer/emotion-engine.js': 'try { window.__GENRE_EMOTION_BIAS = GENRE_EMOTION_BIAS; } catch (e) {}',
});
const obj = (k) => (W[k] && typeof W[k] === 'object') ? W[k] : null;
const tempos = obj('AUTO_COMPOSER_GENRE_TEMPOS') || {};
const mapaInstrumentos = obj('GENRE_TRACK_INSTRUMENTS') || {};
const planCapas = obj('GENRE_SECTION_LAYER_PLANS') || {};
const paletaLead = obj('__GENRE_LEAD_PALETTE') || obj('GENRE_LEAD_PALETTE') || {};
const kits = obj('AUTO_COMPOSER_GENRE_DRUM_PRESETS') || {};
const esperado = obj('GENRE_EXPECTED_FEATURES') || {};
const familiasReceta = obj('__RECIPE_FAMILIES') || {};
const generoAFamiliaReceta = obj('__GENRE_RECIPE_FAMILY') || {};
const emocionPorGenero = obj('__GENRE_EMOTION_BIAS') || {};
const nombresVisibles = obj('GENRE_DISPLAY_NAMES') || obj('AUTO_COMPOSER_GENRE_LABELS') || {};
// Escalas preferidas: buscar la tabla que tenga `preferredScales` por género.
let escalasPorGenero = {};
for (const k of Object.keys(W)) {
  const v = W[k];
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const filas = Object.values(v).filter((f) => f && typeof f === 'object' && Array.isArray(f.preferredScales));
    if (filas.length > Object.keys(escalasPorGenero).length && filas.length > 20) escalasPorGenero = v;
  }
}
const todosLosGeneros = Array.isArray(obj('AUTO_COMPOSER_ALL_GENRES')) ? obj('AUTO_COMPOSER_ALL_GENRES').slice() : Object.keys(tempos);
const generos = [...new Set([...todosLosGeneros, ...Object.keys(tempos), ...fichas.keys()])].filter((g) => typeof g === 'string' && !/^__/.test(g)).sort();
const familiaDe = (g) => (typeof W.getGenreFamily === 'function' ? W.getGenreFamily(g) : '?');

// ── 5. quién interactúa con cada género ─────────────────────────────────────────
// Heurística honesta: un módulo "interactúa" con un género si lo nombra como palabra
// (regex, tabla o lista de pertenencia). No distingue "lo incluye" de "lo excluye" —
// para eso está el archivo:línea — pero responde en segundos a "¿quién toca house?".
// Se excluyen las carpetas de config/ui/tests (son tablas o pantallas, no actores).
const CARPETAS_ACTOR = /^src\/(autocomposer|autodj|audio|music|core|arrangement|effects|instruments|subsystems|export)\//;
const generoAModulos = new Map();
const cacheSrc = new Map();
for (const m of modulos) {
  if (!CARPETAS_ACTOR.test(m.ruta)) continue;
  const src = fs.readFileSync(path.join(RAIZ, m.ruta), 'utf8');
  cacheSrc.set(m.ruta, src);
}
for (const g of generos) {
  const re = new RegExp(`(^|[^A-Za-z0-9_])${g.replace(/[-]/g, '\\-')}([^A-Za-z0-9_]|$)`);
  const lista = [];
  for (const [ruta, src] of cacheSrc) {
    if (!re.test(src)) continue;
    // número de líneas que lo nombran = cuánto pesa el género en ese módulo
    const n = src.split('\n').filter((l) => re.test(l)).length;
    lista.push({ ruta, n });
  }
  generoAModulos.set(g, lista.sort((a, b) => b.n - a.n));
}
const longitudCancion = (() => { for (const k of Object.keys(W)) { const v = W[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { const filas = Object.values(v).filter((f) => f && typeof f === 'object' && f.songLengthBars != null); if (filas.length > 20) return v; } } return {}; })();

// ── salida ─────────────────────────────────────────────────────────────────────
const out = [];
const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
out.push('# Inventario del motor (GENERADO — no editar a mano)');
out.push('');
out.push(`Generado el ${new Date().toISOString().slice(0, 10)} por \`scripts/docs/generar-inventario-motor.js\` (\`npm run docs:inventario\`).`);
out.push('La lectura narrativa (quién manda sobre quién) está en `docs/ARQUITECTURA-MUSICAL.md`; este archivo es el');
out.push('censo completo: módulos, generadores, guardianes y la ficha de cada género. Sirve para localizar en');
out.push('segundos dónde vive una decisión antes de tocarla.');
out.push('');
out.push('Índice: [1. Módulos](#1-módulos-de-src-por-carpeta) · [2. Generadores](#2-generadores-trazas-de-composición) · [3. Guardianes y evaluadores](#3-guardianes-y-evaluadores) · [4. Ficha por género](#4-ficha-por-género) (con *quién interactúa* en cada una)');
out.push('');
if (erroresVm.length) { out.push('> Avisos de carga de tablas (el resto del inventario es válido):'); for (const e of erroresVm) out.push(`> - ${esc(e)}`); out.push(''); }

// 1
out.push('## 1. Módulos de src/ por carpeta');
out.push('');
out.push(`${modulos.length} archivos, ${modulos.reduce((a, m) => a + m.lineas, 0).toLocaleString('es')} líneas. Propósito = primera línea con sustancia de la cabecera del archivo; globals = \`window.X =\` que define.`);
out.push('');
for (const [carpeta, ms] of [...porCarpeta.entries()].sort()) {
  out.push(`### ${carpeta} (${ms.length} archivos)`);
  out.push('');
  out.push('| Archivo | Líneas | Propósito | Globals que define |');
  out.push('|---|---:|---|---|');
  for (const m of ms) out.push(`| \`${path.basename(m.ruta)}\` | ${m.lineas} | ${esc(m.proposito)} | ${m.globals.length ? '`' + m.globals.slice(0, 12).join('` `') + '`' + (m.globals.length > 12 ? ` (+${m.globals.length - 12})` : '') : ''} |`);
  out.push('');
}

// 2
out.push('## 2. Generadores (trazas de composición)');
out.push('');
out.push('Cada fila es un nombre que aparece en `__compositionTrace.generator` y por tanto en las fichas de `npm run audita`. "Intención" es el comentario en mayúsculas más cercano por encima de la traza. "Géneros (fichas)" = en qué géneros lo ha visto escribir la última ficha guardada.');
out.push('');
out.push('| Generador | Dónde (archivo:línea) | Intención | Géneros (fichas) |');
out.push('|---|---|---|---|');
const nombresGen = new Set([...generadores.keys(), ...generadoresEnFichas.keys()]);
for (const n of [...nombresGen].sort((a, b) => a.localeCompare(b))) {
  const sitios = generadores.get(n) || [];
  const donde = sitios.map((s) => `\`${s.ruta}:${s.linea}\``).join('<br>') || (n.endsWith('Generator') || /Sampler$/.test(n) ? '`src/core/symbolic-composer.js` (motor simbólico)' : '');
  const intencion = (sitios.find((s) => s.intencion) || {}).intencion || '';
  const gs = generadoresEnFichas.get(n);
  out.push(`| **${esc(n)}** | ${donde} | ${esc(intencion)} | ${gs ? [...gs].sort().join(', ') : ''} |`);
}
out.push('');

// 3
out.push('## 3. Guardianes y evaluadores');
out.push('');
out.push(`${scriptsCalidad.filter((s) => s.enCadena).length} corren en la cadena \`npm run check\` (pre-commit); el resto bajo demanda. Propósito = cabecera del script.`);
out.push('');
out.push('| Script | En `check` | Archivo | Propósito |');
out.push('|---|:-:|---|---|');
for (const s of scriptsCalidad.sort((a, b) => (b.enCadena - a.enCadena) || a.nombre.localeCompare(b.nombre))) out.push(`| \`${s.nombre}\` | ${s.enCadena ? '✓' : ''} | ${s.ruta ? '`' + s.ruta + '`' : ''} | ${esc(s.proposito)} |`);
out.push('');

// 4
out.push('## 4. Ficha por género');
out.push('');
out.push(`${generos.length} géneros. Fuentes: taxonomía (familia), \`AUTO_COMPOSER_GENRE_TEMPOS\`, escalas preferidas del perfil de melodía, recetas (\`RECIPE_FAMILIES\` vía \`GENRE_RECIPE_FAMILY\`), \`GENRE_TRACK_INSTRUMENTS\`, kit (\`AUTO_COMPOSER_GENRE_DRUM_PRESETS\`), plan de capas (\`GENRE_SECTION_LAYER_PLANS\`), paleta de lead, paleta de emoción, identidad esperada (\`GENRE_EXPECTED_FEATURES\`) y la última ficha de \`reportes/audita/<género>.json\` (quién escribió cada pista). Los géneros virtuales (sueno, orbita, palimpsesto-hard) heredan del tronco: sus filas propias solo se aplican donde la tabla se consulta vía \`claveGeneroVirtual\`.`);
out.push('');
for (const g of generos) {
  const t = tempos[g];
  const fam = familiaDe(g);
  const famReceta = generoAFamiliaReceta[g] || (familiasReceta[g] ? g : null);
  const recetas = famReceta && Array.isArray(familiasReceta[famReceta]) ? familiasReceta[famReceta] : [];
  const mapa = mapaInstrumentos[g];
  const plan = planCapas[g];
  const kit = kits[g];
  const esp = esperado[g];
  const escalas = escalasPorGenero[g] && escalasPorGenero[g].preferredScales;
  const ficha = fichas.get(g);
  out.push(`### ${g}${nombresVisibles[g] ? ` — ${esc(nombresVisibles[g])}` : ''}`);
  out.push('');
  const cab = [];
  cab.push(`**Familia:** ${fam}`);
  if (t) cab.push(`**Tempo:** ${t.min}–${t.max} BPM`);
  if (escalas) cab.push(`**Escalas:** ${escalas.join(', ')}`);
  if (emocionPorGenero[g]) cab.push(`**Paleta de emoción:** ${emocionPorGenero[g].join(', ')}`);
  if (esp && esp.identity) cab.push(`**Identidad esperada:** ${esc(esp.identity)}${esp.signatureGenerators && esp.signatureGenerators.length ? ` · firma: ${esp.signatureGenerators.join(', ')}` : ''}`);
  out.push(cab.join(' · '));
  out.push('');
  if (recetas.length) {
    out.push(`**Caras** (familia de recetas \`${famReceta}\`, ${recetas.length}):`);
    out.push('');
    out.push('| Cara | Intención | Emoción | Progresión | Escala | BPM (fracción) | Energía | Lead / bajo por cara |');
    out.push('|---|---|---|---|---|---|---|---|');
    for (const r of recetas) {
      if (!r || typeof r !== 'object') continue;
      const extras = [r.leadPool ? `lead: ${r.leadPool.join('/')}` : '', r.bassBank ? `bajo: ${r.bassBank}` : '', r.bassIdiom ? `idioma: ${r.bassIdiom}` : ''].filter(Boolean).join(' · ');
      out.push(`| ${esc(r.name)} | ${esc(r.intencion || '')} | ${esc(r.emocion || '')} | ${esc(r.progression || '')} | ${esc(r.scale || '')} | ${Array.isArray(r.bpm) ? r.bpm.join('–') : ''} | ${r.energy != null ? r.energy : ''} | ${esc(extras)} |`);
    }
    out.push('');
  }
  if (mapa && typeof mapa === 'object') {
    out.push(`**Instrumento por pista (mapa):** ${Object.entries(mapa).map(([k, v]) => `${k}=${v == null ? '∅' : v}`).join(' · ')}`);
    out.push('');
  }
  if (kit && typeof kit === 'object') { out.push(`**Kit:** ${Object.entries(kit).map(([k, v]) => `${k}=${v}`).join(' · ')}`); out.push(''); }
  if (paletaLead[g]) { out.push(`**Paleta de lead:** ${paletaLead[g].join(', ')}`); out.push(''); }
  if (plan && typeof plan === 'object') {
    out.push(`**Plan de capas por sección:** ${Object.entries(plan).map(([sec, fila]) => `${sec}: off=[${(fila.off || []).join(',')}]${fila.spotlight ? ` foco=${fila.spotlight}` : ''}`).join(' · ')}`);
    out.push('');
  }
  if (longitudCancion[g] && longitudCancion[g].songLengthBars) { out.push(`**Forma:** ${longitudCancion[g].songLengthBars} compases por canción · frase ${longitudCancion[g].bars || '?'} · forma ${esc(longitudCancion[g].songForm || '')}`); out.push(''); }
  const actores = generoAModulos.get(g) || [];
  if (actores.length) {
    const porCarpetaActor = new Map();
    for (const a of actores) { const c = a.ruta.split('/').slice(0, 2).join('/'); if (!porCarpetaActor.has(c)) porCarpetaActor.set(c, []); porCarpetaActor.get(c).push(a); }
    out.push(`**Quién interactúa** (${actores.length} módulos lo nombran; entre paréntesis, líneas que lo citan — el archivo:línea exacto sale con \`grep -nw ${g} src/\`):`);
    out.push('');
    for (const [c, as] of [...porCarpetaActor.entries()].sort()) out.push(`- \`${c}\`: ${as.map((a) => `${path.basename(a.ruta, '.js')} (${a.n})`).join(', ')}`);
    out.push('');
  }
  if (ficha) {
    out.push(`**Última ficha** (cara ${esc(ficha.cara)}, ${esc(ficha.escala)}, ${ficha.pctFuera}% fuera de escala, ${ficha.vocesPorCompas} voces/compás):`);
    out.push('');
    out.push('| Pista | Generador | Notas | Fuera |');
    out.push('|---|---|---:|---:|');
    for (const x of (ficha.porGenerador || []).slice().sort((a, b) => String(a.pista).localeCompare(String(b.pista)) || (b.notas - a.notas))) out.push(`| ${esc(x.pista)} | ${esc(x.generador)} | ${x.notas} | ${x.fuera} |`);
    out.push('');
  }
}

fs.writeFileSync(SALIDA, out.join('\n') + '\n');
console.log(`inventario: ${rel(SALIDA)} — ${modulos.length} módulos, ${nombresGen.size} generadores, ${scriptsCalidad.length} scripts de calidad, ${generos.length} géneros, ${fichas.size} fichas${erroresVm.length ? `, ${erroresVm.length} avisos de carga` : ''}`);
