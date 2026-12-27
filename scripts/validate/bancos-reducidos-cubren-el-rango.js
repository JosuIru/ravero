#!/usr/bin/env node
/**
 * ¿El banco REDUCIDO (modo lite) sigue cubriendo el mástil, o deja huecos?
 *
 * Un banco que no cabe entero se recorta con buildRealSamplerLiteFileList. Si el recorte
 * sacrifica NOTAS, las que faltan se sirven estirando una vecina — y eso se oye como
 * desafinación. Este validador mide el hueco máximo entre notas conservadas y falla si
 * supera el umbral audible.
 *
 * Nació de "no carga bien las guitarras" (2026-07-28): guitar-spanish quedaba en 4 zonas
 * de 9 para 32 semitonos, casi una octava de estiramiento en móvil.
 *
 *   node scripts/validate/bancos-reducidos-cubren-el-rango.js
 *   HUECO_MAX=4 node scripts/validate/bancos-reducidos-cubren-el-rango.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
// Un hueco de N semitonos significa que la nota del medio se sirve estirada N/2. Medio
// tono (±0.5) es el límite de lo que un oído normal deja pasar en una nota sostenida.
const HUECO_MAXIMO_SEMITONOS = Number(process.env.HUECO_MAX) || 3;

// ---- cargar la función real, sin duplicar su lógica ------------------------------------
const contexto = {
  window: {},
  console,
  // Dependencias que el módulo espera como globales. Los manifests que auditamos traen
  // `midi` explícito, así que estos sólo cubren la rama de nombre de archivo.
  isReleaseSampleFilename: (nombre) => /(_rel|\.rel\.|release)/i.test(String(nombre)),
  extractMidiNotesFromFilename: () => [],
  parseMidiFromSampleFilename: () => NaN,
};
contexto.globalThis = contexto;
vm.createContext(contexto);
vm.runInContext(
  fs.readFileSync(path.join(RAIZ, 'src/instruments/build-sampler-lite-file-list.js'), 'utf8'),
  contexto,
);
const construirListaReducida = contexto.window.buildRealSamplerLiteFileList;
if (typeof construirListaReducida !== 'function') {
  console.error('✗ no se pudo cargar buildRealSamplerLiteFileList');
  process.exit(1);
}

// ---- el tope que aplicaría sampler-bank-loading ----------------------------------------
// Espejo de TOPE_POR_BANCO + el genérico. Si allí cambian los números y aquí no, este
// validador deja de medir lo que se carga de verdad — por eso el aviso de descuadre.
const RUTA_CARGADOR = path.join(RAIZ, 'src/instruments/sampler-bank-loading.js');
const fuenteCargador = fs.readFileSync(RUTA_CARGADOR, 'utf8');
const bloqueTopes = fuenteCargador.match(/const TOPE_POR_BANCO = \{([\s\S]*?)\};/);
const TOPE_POR_BANCO = {};
if (bloqueTopes) {
  for (const linea of bloqueTopes[1].split('\n')) {
    // Con y SIN comillas: escribir la clave sin ellas hizo que este espejo no viera el
    // tope del arpa y el informe siguiera acusándola de recortada. Fallo silencioso.
    const m = linea.match(/["']?([a-zA-Z0-9_-]+)["']?\s*:\s*\[\s*(\d+)\s*,\s*(\d+)\s*\]/);
    if (m) TOPE_POR_BANCO[m[1]] = [Number(m[2]), Number(m[3])];
  }
}

function topeDelBanco(clave, manifest, enMovil) {
  const explicito = TOPE_POR_BANCO[clave];
  if (explicito) return enMovil ? explicito[0] : explicito[1];
  const vl = manifest.velocityLayers;
  const multicapa = vl === true || Number(vl) > 1;
  if (multicapa) return enMovil ? 24 : (clave === 'cello' ? 150 : 72);
  if (clave === 'trumpet') return enMovil ? 42 : 108;
  if (clave === 'piano-acoustic') return enMovil ? 30 : 90;
  if (clave === 'violin') return enMovil ? 16 : 32;
  if (clave === 'bass-electric' || clave === 'upright-bass') return enMovil ? 20 : 40;
  return enMovil ? 14 : 20;
}

// ---- medir ------------------------------------------------------------------------------
const notasDe = (archivos) => [...new Set(archivos
  .map((f) => Number(f && f.midi))
  .filter((n) => Number.isFinite(n)))].sort((a, b) => a - b);

function huecoMaximo(notas) {
  let peor = 0;
  for (let i = 1; i < notas.length; i += 1) peor = Math.max(peor, notas[i] - notas[i - 1]);
  return peor;
}

const directorio = path.join(RAIZ, 'assets/multisamples');
const manifests = fs.readdirSync(directorio).filter((n) => n.endsWith('-manifest.json')).sort();
const fallos = [];
const filas = [];

for (const nombre of manifests) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(path.join(directorio, nombre), 'utf8')); }
  catch (_e) { continue; }
  const archivos = Array.isArray(manifest.files) ? manifest.files : [];
  if (archivos.length < 4) continue;
  const clave = nombre.replace(/-manifest\.json$/, '');
  const notasEnDisco = notasDe(archivos);
  if (notasEnDisco.length < 3) continue;   // banco de una zona: nada que cubrir

  for (const enMovil of [true, false]) {
    const tope = topeDelBanco(clave, manifest, enMovil);
    if (archivos.length <= tope) continue;  // carga entero: no hay recorte que medir
    const reducido = construirListaReducida(archivos, tope);
    const notasTrasRecorte = notasDe(reducido);
    const hueco = huecoMaximo(notasTrasRecorte);
    const huecoOriginal = huecoMaximo(notasEnDisco);
    // Sólo culpamos al RECORTE de lo que empeora respecto al disco: un banco que ya nace
    // con zonas separadas 8 semitonos no es culpa del reductor.
    const empeora = hueco - huecoOriginal;
    const fila = {
      clave, donde: enMovil ? 'móvil' : 'escritorio', tope,
      notas: `${notasTrasRecorte.length}/${notasEnDisco.length}`,
      hueco, huecoOriginal, empeora,
    };
    filas.push(fila);
    if (empeora > HUECO_MAXIMO_SEMITONOS) fallos.push(fila);
  }
}

const orden = (a, b) => b.empeora - a.empeora;
console.log(`Bancos que se recortan: ${filas.length} casos (umbral: +${HUECO_MAXIMO_SEMITONOS} st sobre el disco)\n`);
for (const f of filas.sort(orden).slice(0, 18)) {
  const marca = f.empeora > HUECO_MAXIMO_SEMITONOS ? '✗' : '·';
  console.log(`${marca} ${f.clave.padEnd(24)} ${f.donde.padEnd(11)} tope ${String(f.tope).padStart(3)} · `
    + `notas ${f.notas.padStart(7)} · hueco ${String(f.hueco).padStart(2)} st `
    + `(disco ${f.huecoOriginal}, +${f.empeora})`);
}

// --- segundo informe: ESTIRAMIENTO ABSOLUTO -------------------------------------------
// El bloque de arriba sólo culpa al RECORTE (cuánto empeora respecto al disco). Pero un
// banco puede estar cargado entero y aun así sonar desafinado si tiene pocas muestras para
// su rango: lo que se oye es el estiramiento ABSOLUTO, no el que añade el reductor.
// Salió de "en clásica/orquesta/cine desafinan": los peores del catálogo resultaron ser
// todos instrumentos de orquesta, y varios cargan ya al completo.
const estiramientos = [];
for (const nombre of manifests) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(path.join(directorio, nombre), 'utf8')); }
  catch (_e) { continue; }
  const archivos = Array.isArray(manifest.files) ? manifest.files : [];
  const clave = nombre.replace(/-manifest\.json$/, '');
  const notas = notasDe(archivos);
  if (notas.length < 3) continue;
  const tope = topeDelBanco(clave, manifest, true);            // móvil, el caso peor
  const notasTrasRecorte = archivos.length > tope
    ? notasDe(construirListaReducida(archivos, tope)) : notas;
  const rango = notas[notas.length - 1] - notas[0];
  const estiramiento = rango / Math.max(1, notasTrasRecorte.length - 1) / 2;
  estiramientos.push({ clave, notas: notasTrasRecorte.length, deDisco: notas.length, rango, estiramiento });
}
estiramientos.sort((a, b) => b.estiramiento - a.estiramiento);
const ESTIRAMIENTO_AUDIBLE = 1.5;   // ±1,5 st: por encima, una escala suena desafinada
const pobres = estiramientos.filter((e) => e.estiramiento > ESTIRAMIENTO_AUDIBLE);
if (pobres.length) {
  console.log(`\nBancos con estiramiento audible en móvil (>±${ESTIRAMIENTO_AUDIBLE} st) — ${pobres.length}:`);
  for (const e of pobres.slice(0, 12)) {
    const enDisco = e.notas < e.deDisco ? ` (de ${e.deDisco} en disco → sube su tope)` : ' (pobre en disco: hace falta material)';
    console.log(`  ±${e.estiramiento.toFixed(2)} st  ${e.clave.padEnd(22)} ${e.notas} notas / ${e.rango} st${enDisco}`);
  }
}

if (fallos.length) {
  console.log(`\n✗ ${fallos.length} caso(s) donde el recorte abre huecos audibles.`);
  console.log('  Añade el banco a TOPE_POR_BANCO en src/instruments/sampler-bank-loading.js');
  console.log('  con un tope que respete su densidad, o revisa el reductor por cobertura.');
  process.exit(1);
}
console.log('\n✓ Ningún recorte abre huecos por encima del umbral.');
