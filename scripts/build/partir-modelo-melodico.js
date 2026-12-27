#!/usr/bin/env node
/**
 * Parte assets/models/melody-ngram-v1.json (6,5 MB) en un archivo por género + un índice.
 *
 * POR QUÉ (2026-10-26, «las intros se ralentizan y se atascan al cargar»): medido con el perfilador, el
 * `response.json()` del modelo entero era UNA tarea de 300 ms (CPU ×1) a 900 ms (×2-×4) en el hilo
 * principal, y caía en plena intro: el transporte va por setInterval con 0,3 s de margen, así que el
 * parse se comía el margen y la rejilla saltaba. Partido por género, el trozo más grande (celtic) pesa
 * 0,85 MB (~40 ms) y el sampler los carga de uno en uno dejando respirar al planificador entre medias.
 *
 * El monolito sigue siendo la fuente (lo escriben scripts/train/melody-ngram.js y los ingest) y el
 * sampler lo usa de reserva si falta el índice. Este script es idempotente: `--check` falla si los trozos
 * no reproducen el monolito (lo corre check:modelos y deploy:preparar lo regenera antes de copiar).
 *
 *   node scripts/build/partir-modelo-melodico.js          # (re)escribe assets/models/melody-ngram-v1/
 *   node scripts/build/partir-modelo-melodico.js --check  # ¿están al día?
 */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_MONOLITO = path.join(RAIZ, 'assets/models/melody-ngram-v1.json');
const CARPETA_TROZOS = path.join(RAIZ, 'assets/models/melody-ngram-v1');
const SOLO_COMPROBAR = process.argv.includes('--check');

function nombreDeArchivo(genero) {
  return `${encodeURIComponent(genero)}.json`;
}

function trozosEsperados(modelo) {
  const { byGenre, ...cabecera } = modelo;
  const generos = Object.keys(byGenre || {});
  const archivos = new Map();
  archivos.set('indice.json', JSON.stringify({ ...cabecera, generos }));
  for (const genero of generos) archivos.set(nombreDeArchivo(genero), JSON.stringify(byGenre[genero]));
  return archivos;
}

const modelo = JSON.parse(fs.readFileSync(RUTA_MONOLITO, 'utf8'));
const esperados = trozosEsperados(modelo);

if (SOLO_COMPROBAR) {
  const desfasados = [];
  for (const [archivo, contenido] of esperados) {
    const ruta = path.join(CARPETA_TROZOS, archivo);
    if (!fs.existsSync(ruta) || fs.readFileSync(ruta, 'utf8') !== contenido) desfasados.push(archivo);
  }
  const sobrantes = fs.existsSync(CARPETA_TROZOS)
    ? fs.readdirSync(CARPETA_TROZOS).filter((archivo) => !esperados.has(archivo)) : [];
  if (desfasados.length || sobrantes.length) {
    console.error(`✗ modelo melódico partido DESFASADO del monolito: ${[...desfasados, ...sobrantes.map((archivo) => `${archivo} (sobra)`)].slice(0, 8).join(', ')}`);
    console.error('  Regenera: node scripts/build/partir-modelo-melodico.js');
    process.exit(1);
  }
  console.log(`✓ modelo melódico partido al día (${esperados.size - 1} géneros)`);
  process.exit(0);
}

fs.mkdirSync(CARPETA_TROZOS, { recursive: true });
for (const archivo of fs.readdirSync(CARPETA_TROZOS)) {
  if (!esperados.has(archivo)) fs.unlinkSync(path.join(CARPETA_TROZOS, archivo));
}
let mayor = { archivo: '', bytes: 0 };
for (const [archivo, contenido] of esperados) {
  fs.writeFileSync(path.join(CARPETA_TROZOS, archivo), contenido);
  if (contenido.length > mayor.bytes) mayor = { archivo, bytes: contenido.length };
}
// Prueba de ida y vuelta: los trozos reconstruyen el monolito exacto.
const reconstruido = JSON.parse(fs.readFileSync(path.join(CARPETA_TROZOS, 'indice.json'), 'utf8'));
const { generos, ...cabecera } = reconstruido;
const byGenre = {};
for (const genero of generos) byGenre[genero] = JSON.parse(fs.readFileSync(path.join(CARPETA_TROZOS, nombreDeArchivo(genero)), 'utf8'));
if (JSON.stringify({ ...cabecera, byGenre }) !== JSON.stringify(modelo)) {
  console.error('✗ los trozos no reconstruyen el monolito');
  process.exit(1);
}
console.log(`✓ ${generos.length} géneros en ${path.relative(RAIZ, CARPETA_TROZOS)}/ (mayor: ${mayor.archivo}, ${(mayor.bytes / 1e6).toFixed(2)} MB)`);
