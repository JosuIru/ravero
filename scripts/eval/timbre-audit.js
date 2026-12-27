#!/usr/bin/env node
/**
 * AUDITORÍA DE TIMBRE / SOUND DESIGN — la dimensión que ninguna otra herramienta mide.
 * ============================================================================
 * Punto de partida (2026-07-27): el informe de excelencia da a techno un 89 y a trance
 * un 86 —están entre los MEJORES del motor— y son justo los que el usuario oye
 * "rudimentarios" frente a un tema real. La métrica no miente: mide COBERTURA DE TABLAS
 * MUSICALES (¿tiene escalas propias? ¿progresiones? ¿adornos?) y en eso el techno está
 * bien servido. Lo que no mide es el TIMBRE, y en electrónica el sound design ES la
 * composición: un bombo de techno son cuatro capas y una cadena de proceso, no un preset.
 *
 * Esto mide tres cosas distintas, y la tercera es la que de verdad duele:
 *
 *  1) VARIEDAD — cuántos timbres distintos puede sortear el género. Si siempre elige el
 *     mismo, da igual cuántos haya en el motor.
 *  2) RIQUEZA — cuántos parámetros de la cadena de sound design tiene definidos
 *     (glide, spread, lfo, fold, crush, ring, disperse...). Un género que solo declara
 *     "supersaw" suena a preset de fábrica; uno que declara la cadena entera suena
 *     diseñado.
 *  3) DISTINTIVIDAD — cuánto se diferencia su huella de timbre de la del género MÁS
 *     PARECIDO. Esta es la clave: si techno y house comparten vector de timbre, sonarán
 *     igual por muy distintas que sean sus notas, y el oyente lo describe como "todos
 *     nuestros electrónicos suenan parecido".
 *
 * Es DETERMINISTA: lee configuración, no audio. Cero varianza, así que sirve para A/B
 * — al revés que eval:balance, donde tres pasadas del mismo género dieron 6-8 dB de
 * diferencia y no se podía atribuir un cambio a nada.
 *
 * Uso: node scripts/eval/timbre-audit.js [--familia=electronic] [--json=ruta.json]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const argVal = (nombre, porDefecto) => {
  const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hit ? hit.slice(nombre.length + 3) : porDefecto;
};

// Parámetros de la cadena de síntesis que definen el CARÁCTER de un sonido. El peso
// refleja cuánto cambia el timbre percibido, no cuánto cambia el número.
const EJES_TIMBRE = {
  dirt: 3, fold: 3, crush: 3, ring: 3.5, disperse: 2,
  lfoRate: 1.5, lfoDepth: 2, spread: 1.5, glide: 2, reverb: 1,
};

function extraerObjeto(texto, nombre) {
  const inicioDecl = texto.indexOf(nombre);
  if (inicioDecl < 0) return null;
  const inicio = texto.indexOf('{', inicioDecl);
  let nivel = 0;
  for (let i = inicio; i < texto.length; i += 1) {
    if (texto[i] === '{') nivel += 1;
    else if (texto[i] === '}') { nivel -= 1; if (nivel === 0) return texto.slice(inicio, i + 1); }
  }
  return null;
}

/** Divide el cuerpo de una tabla en { clave: textoDelBloque } de primer nivel. */
function bloquesDePrimerNivel(cuerpo) {
  const salida = {};
  const re = /(?:^|\n)\s{2,6}["']?([a-z][a-z0-9_]*)["']?\s*:\s*\{/gi;
  let m;
  while ((m = re.exec(cuerpo))) {
    const desde = m.index + m[0].length;
    let nivel = 1;
    let i = desde;
    for (; i < cuerpo.length && nivel > 0; i += 1) {
      if (cuerpo[i] === '{') nivel += 1;
      else if (cuerpo[i] === '}') nivel -= 1;
    }
    salida[m[1]] = cuerpo.slice(desde, i - 1);
  }
  return salida;
}

const num = (texto, clave) => {
  const m = texto.match(new RegExp(`\\b${clave}\\s*:\\s*(-?[\\d.]+)`));
  return m ? Number(m[1]) : null;
};
const lista = (texto, clave) => {
  const m = texto.match(new RegExp(`\\b${clave}\\s*:\\s*\\[([^\\]]*)\\]`));
  if (!m) return [];
  return m[1].split(',').map((x) => x.trim().replace(/["']/g, '')).filter(Boolean);
};

// ── recogida ──────────────────────────────────────────────────────────────────
// DOS ficheros, no uno. auto-composer-genre-extensions.js carga DESPUÉS y es donde viven
// los perfiles de varios étnicos (balkan, arabic, balkanbeats, gypsyswing, asiandub).
// Leyendo solo el primero, el informe se dejaba CINCO géneros fuera sin avisar — y eran
// justo los que se estaban auditando (07-27).
const perfiles = fs.readFileSync(path.join(repo, 'src', 'config', 'auto-composer-profiles.js'), 'utf8')
  + '\n' + (fs.existsSync(path.join(repo, 'src', 'config', 'auto-composer-genre-extensions.js'))
    ? fs.readFileSync(path.join(repo, 'src', 'config', 'auto-composer-genre-extensions.js'), 'utf8') : '');
const cuerpoGenero = (extraerObjeto(perfiles, 'const GENRE_OVERRIDES') || '')
  // OJO: hay que anclar en el Object.assign, no en el nombre a secas — el nombre aparece
  // ANTES en auto-composer-profiles.js y extraerObjeto se quedaba con ese.
  + (extraerObjeto(perfiles, 'Object.assign(AUTO_COMPOSER_GENRE_PROFILES') || '');
const cuerpoTono = extraerObjeto(perfiles, 'const TONE_OVERRIDES');
if (!cuerpoGenero) { console.error('✗ No se encontró GENRE_OVERRIDES'); process.exit(1); }

const bloquesGenero = bloquesDePrimerNivel(cuerpoGenero);
const bloquesTono = cuerpoTono ? bloquesDePrimerNivel(cuerpoTono) : {};

// Las tablas BASE de familia (trance_family, techno_family...) viven en otro objeto y
// son de las que heredan los géneros vía `_base`. Sin resolverlas, un género que hereda
// la cadena entera de su familia sale con 0 parámetros y el informe MIENTE — el mismo
// error que ya dio un falso "27 géneros sin perfil de máster" en esta campaña.
const cuerpoBases = extraerObjeto(perfiles, 'const BASE_PROFILES') || cuerpoGenero;
const bloquesBase = bloquesDePrimerNivel(cuerpoBases);

// Claves que aparecen anidadas y NO son géneros (instrumentFx, freeverb, channelVols...).
const NO_SON_GENEROS = new Set(['instrumentfx', 'freeverb', 'channelvols', 'patterns', 'fx', 'eq', 'comp']);

const generos = {};
for (const [genero, bloqueDirecto] of Object.entries(bloquesGenero)) {
  if (NO_SON_GENEROS.has(genero.toLowerCase())) continue;
  if (/_family$/.test(genero)) continue;   // las bases no son géneros jugables
  // Resolver la herencia: lo que el género no declara lo pone su familia.
  const nombreBase = (bloqueDirecto.match(/_base\s*:\s*["']([a-z_]+)["']/i) || [])[1];
  const bloqueBase = nombreBase ? (bloquesBase[nombreBase] || bloquesGenero[nombreBase] || '') : '';
  const bloque = bloqueDirecto + '\n' + bloqueBase;
  const fx = bloque.match(/instrumentFx\s*:\s*\{([^}]*)\}/);
  const textoFx = fx ? fx[1] : '';
  const ejes = {};
  for (const eje of Object.keys(EJES_TIMBRE)) {
    const v = num(textoFx, eje);
    if (v !== null) ejes[eje] = v;
  }
  let tono = bloquesTono[genero] || '';
  const baseTono = (tono.match(/_base\s*:\s*["']([a-z_]+)["']/i) || [])[1];
  if (baseTono && bloquesTono[baseTono]) tono += '\n' + bloquesTono[baseTono];
  generos[genero] = {
    genero,
    presets: lista(bloque, 'presets'),
    octavas: lista(bloque, 'octaves'),
    ejes,
    parametrosDefinidos: Object.keys(ejes).length,
    drive: num(tono, 'drive'),
    fuzz: num(tono, 'fuzz'),
    heredaDe: nombreBase || null,
  };
}

// ── distintividad: distancia al género más parecido ───────────────────────────
function vectorDe(g) {
  return Object.keys(EJES_TIMBRE).map((eje) => (Number(g.ejes[eje]) || 0) * EJES_TIMBRE[eje]);
}
function distancia(a, b) {
  const va = vectorDe(a);
  const vb = vectorDe(b);
  let suma = 0;
  for (let i = 0; i < va.length; i += 1) suma += (va[i] - vb[i]) ** 2;
  return Math.sqrt(suma);
}

const listaGeneros = Object.values(generos);
for (const g of listaGeneros) {
  let mejor = null;
  let mejorDist = Infinity;
  for (const otro of listaGeneros) {
    if (otro.genero === g.genero) continue;
    const d = distancia(g, otro);
    if (d < mejorDist) { mejorDist = d; mejor = otro.genero; }
  }
  g.gemelo = mejor;
  g.distanciaAlGemelo = mejorDist;
}

// ── informe ───────────────────────────────────────────────────────────────────
const familia = argVal('familia', null);
let filas = listaGeneros;
if (familia) {
  const taxo = fs.readFileSync(path.join(repo, 'src', 'config', 'genre-taxonomy.js'), 'utf8');
  const deFamilia = new Set([...taxo.matchAll(/([a-z][a-z0-9]+)\s*:\s*["']([a-z]+)["']/g)]
    .filter((m) => m[2] === familia).map((m) => m[1]));
  filas = filas.filter((g) => deFamilia.has(g.genero));
}

filas.sort((a, b) => a.distanciaAlGemelo - b.distanciaAlGemelo);

console.log('\n  AUDITORÍA DE TIMBRE — variedad, riqueza de cadena y distintividad\n');
console.log('  género          presets  params  drive  gemelo tímbrico       distancia');
for (const g of filas) {
  const aviso = g.distanciaAlGemelo < 0.5 ? '  ← GEMELOS' : (g.distanciaAlGemelo < 1.5 ? '  ← muy parecidos' : '');
  console.log('  ' + g.genero.padEnd(16)
    + String(g.presets.length).padStart(4)
    + String(g.parametrosDefinidos).padStart(8) + `/${Object.keys(EJES_TIMBRE).length}`
    + String(g.drive ?? '-').padStart(7) + '  '
    + String(g.gemelo || '-').padEnd(20)
    + g.distanciaAlGemelo.toFixed(2).padStart(6) + aviso);
}

const sinPresets = filas.filter((g) => g.presets.length === 0);
const pobres = filas.filter((g) => g.parametrosDefinidos <= 2);
const gemelos = filas.filter((g) => g.distanciaAlGemelo < 0.5);
const mediaParams = (filas.reduce((s, g) => s + g.parametrosDefinidos, 0) / filas.length).toFixed(1);
const mediaPresets = (filas.reduce((s, g) => s + g.presets.length, 0) / filas.length).toFixed(1);

console.log(`\n  ${filas.length} géneros · ${mediaPresets} presets de media · ${mediaParams}/${Object.keys(EJES_TIMBRE).length} parámetros de cadena definidos`);
if (sinPresets.length) console.log(`  ${sinPresets.length} SIN pool de presets propio (heredan): ${sinPresets.map((g) => g.genero).join(', ')}`);
if (pobres.length) console.log(`  ${pobres.length} con cadena de sound design POBRE (≤2 parámetros): ${pobres.map((g) => g.genero).join(', ')}`);
if (gemelos.length) console.log(`  ${gemelos.length} GEMELOS TÍMBRICOS (distancia <0.5 — sonarán parecido pese a tener notas distintas):`);
for (const g of gemelos) console.log(`      ${g.genero} ≈ ${g.gemelo}`);

const rutaJson = argVal('json', null);
if (rutaJson) {
  fs.mkdirSync(path.dirname(path.resolve(repo, rutaJson)), { recursive: true });
  fs.writeFileSync(path.resolve(repo, rutaJson), JSON.stringify({ generos: filas }, null, 2));
  console.log(`\n  JSON en ${rutaJson}`);
}
console.log('\n  OJO: esto mide el DISEÑO declarado, no cómo suena. Un género puede tener la');
console.log('  cadena entera definida y sonar mal si los valores están mal elegidos.\n');
