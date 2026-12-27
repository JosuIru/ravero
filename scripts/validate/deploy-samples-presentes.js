#!/usr/bin/env node
/**
 * DEPLOY · ¿ESTÁN TODOS LOS SAMPLES QUE EL CÓDIGO PIDE?
 * ============================================================================
 * POR QUÉ EXISTE (2026-09-16). web-deploy/ es lo único que escucha el usuario, y sus assets se
 * copian de assets/ con rsync --delete, se recomprimen y se PODAN (podar-wav-redundantes). Ese
 * día otra sesión estaba cambiando bancos de samples por licencias mientras se sincronizaba: un
 * sample borrado que un manifest sigue nombrando no da error en ningún build — el instrumento
 * simplemente no suena, y el usuario lo descubre escuchando.
 *
 * QUÉ HACE, sin navegador y en segundos: lee el JS y el HTML PUBLICADOS (web-deploy/*.js, *.html),
 * saca cada ruta literal `assets/…`, abre los manifests que nombran y comprueba que cada archivo
 * exista en web-deploy/. Las rutas con plantilla (`assets/…${x}`) no se pueden resolver y se cuentan
 * aparte, para que se sepa cuánto queda sin verificar.
 *
 * Uso: node scripts/validate/deploy-samples-presentes.js [--dir=web-deploy]
 * Sale con código 1 si falta algo. Va al final de `npm run deploy:preparar`.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const argumentoDir = process.argv.find((argumento) => argumento.startsWith('--dir='));
const DIRECTORIO = path.resolve(RAIZ, argumentoDir ? argumentoDir.slice(6) : 'web-deploy');
const RUTA_LITERAL = /assets\/[A-Za-z0-9_\-./ %()áéíóúñÁÉÍÓÚÑ]+?\.(?:json|wav|flac|mp3|ogg|m4a|png|jpg|svg|webp)/g;
const RUTA_CON_PLANTILLA = /assets\/[A-Za-z0-9_\-./]*\$\{/g;

if (!fs.existsSync(DIRECTORIO)) {
  console.error(`No existe ${DIRECTORIO}`);
  process.exit(1);
}

const publicados = fs.readdirSync(DIRECTORIO).filter((nombre) => /\.(js|html)$/.test(nombre));
const rutasPedidas = new Map();   // ruta → quién la pide
let conPlantilla = 0;
for (const nombre of publicados) {
  const texto = fs.readFileSync(path.join(DIRECTORIO, nombre), 'utf8');
  for (const ruta of texto.match(RUTA_LITERAL) || []) if (!rutasPedidas.has(ruta)) rutasPedidas.set(ruta, nombre);
  conPlantilla += (texto.match(RUTA_CON_PLANTILLA) || []).length;
}

const faltan = [];
let manifests = 0;
let archivosDeManifest = 0;
const existe = (ruta) => fs.existsSync(path.join(DIRECTORIO, decodeURIComponent(ruta)));
for (const [ruta, quien] of rutasPedidas) {
  if (!existe(ruta)) { faltan.push({ ruta, quien }); continue; }
  if (!/manifest.*\.json$|\.json$/.test(ruta)) continue;
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(path.join(DIRECTORIO, decodeURIComponent(ruta)), 'utf8')); } catch (error) { continue; }
  if (!manifest || !Array.isArray(manifest.files)) continue;
  manifests += 1;
  for (const entrada of manifest.files) {
    const archivo = typeof entrada === 'string' ? entrada : entrada && entrada.file;
    if (!archivo || !/^assets\//.test(archivo)) continue;
    archivosDeManifest += 1;
    if (!existe(archivo)) faltan.push({ ruta: archivo, quien: ruta });
  }
}

console.log(`DEPLOY · samples presentes — ${rutasPedidas.size} rutas literales, ${manifests} manifests (${archivosDeManifest} archivos)`);
if (conPlantilla) console.log(`  (${conPlantilla} rutas con plantilla \${…} no verificables estáticamente)`);
if (!faltan.length) {
  console.log('  ✓ no falta nada');
  process.exit(0);
}
const porQuien = new Map();
for (const { ruta, quien } of faltan) {
  if (!porQuien.has(quien)) porQuien.set(quien, []);
  porQuien.get(quien).push(ruta);
}
console.log(`  ✗ FALTAN ${faltan.length} archivos (el instrumento que los pida sonará mudo o incompleto):`);
for (const [quien, rutas] of porQuien) {
  console.log(`    ${quien}: ${rutas.length}`);
  for (const ruta of rutas.slice(0, 3)) console.log(`      - ${ruta}`);
  if (rutas.length > 3) console.log(`      … y ${rutas.length - 3} más`);
}
process.exit(1);
