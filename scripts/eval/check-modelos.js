#!/usr/bin/env node
/**
 * VARA DE LOS MODELOS DEL MOTOR: ¿cada modelo n-gram de assets/models sale EXACTAMENTE de su corpus
 * de assets/training?
 *
 * Por qué existe (2026-09-29): los modelos estaban en .gitignore como «regenerables», así que un clon
 * o un worktree no los tenía y el motor componía OTRA canción para la misma semilla, sin avisar. Ahora
 * van en git; esta vara vigila que no se desvíen de su corpus (quien toque un corpus y no reentrene, o
 * reentrene con otro corpus a mano, lo ve aquí). Reentrena en una carpeta temporal y compara el JSON
 * sin la fecha de creación.
 *
 * groove-templates-v1.json no se reentrena: sale de un dataset externo (Groove MIDI, data-raw/groove,
 * scripts/ingest/groove-humanize.js). Solo se comprueba que existe y se lee.
 *
 * Uso: node scripts/eval/check-modelos.js        (sale con 1 si alguno difiere; ~10 s)
 *      node scripts/eval/check-modelos.js --update   (reentrena y reescribe los modelos del repo)
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const repo = path.resolve(__dirname, '..', '..');
const ACTUALIZAR = process.argv.includes('--update');

// El modelo del bajo se entrena con el MISMO entrenador que la melodía, sobre el corpus del bajo.
const MODELOS = [
  { modelo: 'chord-ngram-v1.json', entrenador: 'scripts/train/chord-ngram.js', corpus: 'assets/training/chord-corpus.json' },
  { modelo: 'drums-positional-v1.json', entrenador: 'scripts/train/drums-positional.js', corpus: 'assets/training/drums-corpus.json' },
  { modelo: 'melody-ngram-v1.json', entrenador: 'scripts/train/melody-ngram.js', corpus: 'assets/training/melody-corpus.json' },
  { modelo: 'bass-ngram-v1.json', entrenador: 'scripts/train/melody-ngram.js', corpus: 'assets/training/bass-corpus.json' },
];
const MODELOS_DE_DATASET_EXTERNO = ['groove-templates-v1.json'];

function sinFecha(texto) {
  const modelo = JSON.parse(texto);
  delete modelo.createdAt;
  return JSON.stringify(modelo);
}

const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'ravero-modelos-'));
const fallos = [];
for (const { modelo, entrenador, corpus } of MODELOS) {
  const rutaDelRepo = path.join(repo, 'assets', 'models', modelo);
  const rutaNueva = ACTUALIZAR ? rutaDelRepo : path.join(temporal, modelo);
  const entrenamiento = spawnSync(process.execPath, [entrenador, '--corpus', corpus, '--out', rutaNueva], { cwd: repo, encoding: 'utf8' });
  if (entrenamiento.status !== 0) {
    fallos.push(`${modelo}: el entrenamiento falló (${(entrenamiento.stderr || '').trim().split('\n').pop()})`);
    continue;
  }
  if (ACTUALIZAR) {
    console.log(`  ${modelo} reentrenado desde ${corpus}`);
    continue;
  }
  if (!fs.existsSync(rutaDelRepo)) {
    fallos.push(`${modelo}: no está en assets/models`);
    continue;
  }
  const igual = sinFecha(fs.readFileSync(rutaDelRepo, 'utf8')) === sinFecha(fs.readFileSync(rutaNueva, 'utf8'));
  console.log(`  ${igual ? '✓' : '✗'} ${modelo} ${igual ? 'sale de' : 'NO sale de'} ${corpus}`);
  if (!igual) fallos.push(`${modelo} no coincide con ${corpus}`);
}
for (const modelo of MODELOS_DE_DATASET_EXTERNO) {
  try {
    JSON.parse(fs.readFileSync(path.join(repo, 'assets', 'models', modelo), 'utf8'));
    console.log(`  · ${modelo} presente (dataset externo: no se reentrena)`);
  } catch (error) {
    fallos.push(`${modelo}: ${error.message}`);
  }
}
fs.rmSync(temporal, { recursive: true, force: true });

// EL MELÓDICO TAMBIÉN VA PARTIDO POR GÉNERO (2026-10-26): el navegador carga los trozos, no el monolito. Si se
// reentrena, se reparte; si no, se vigila que los trozos sigan reproduciéndolo byte a byte.
const particion = spawnSync(process.execPath, [path.join(repo, 'scripts/build/partir-modelo-melodico.js'), ...(ACTUALIZAR ? [] : ['--check'])], { encoding: 'utf8' });
process.stdout.write(`  ${(particion.stdout || '').trim()}\n`);
if (particion.status !== 0) fallos.push(`melody-ngram-v1 partido: ${(particion.stderr || '').trim().split('\n')[0]}`);

if (fallos.length) {
  console.log(`✗ MODELOS: ${fallos.join(' · ')}`);
  console.log('  Si el corpus cambió a propósito: node scripts/eval/check-modelos.js --update (y sube la versión MENOR del motor: mueve notas).');
  process.exit(1);
}
if (!ACTUALIZAR) console.log('✓ Cada modelo sale de su corpus.');
