#!/usr/bin/env node
/**
 * Merge de progresiones ingestadas al chord-corpus principal.
 * Normaliza tokens raros, dedupe, reparte por genero.
 *
 * Uso:  node scripts/ingest/merge-into-corpus.js
 *       node scripts/ingest/merge-into-corpus.js --source <path> --target <genre>
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_SOURCE = path.join(REPO_ROOT, 'assets/training/ingested/choco-billboard.json');
const CORPUS_PATH = path.join(REPO_ROOT, 'assets/training/chord-corpus.json');

// Normalizaciones para tokens ingresados que no esten en el vocab de harmony-engine.
// Objetivo: reducir tokens raros a equivalentes musicales preservando la mayoria.
const TOKEN_NORMALIZATIONS = {
  '#IV': '#IV',        // Mantener: tritono sub legítimo
  '#iv': 'iv',         // #iv aislado → iv (aproximacion)
  '#iv_dim': 'iv',     // raro, colapsar
  '#III': 'III',
  '#iii': 'iii',
  '#VI': 'VI',
  '#vi': 'vi',
  '#VII': 'VII',
  '#vii': 'vii',
  // _dim → base
  'i_dim': 'i',
  'ii_dim': 'ii',
  'iii_dim': 'iii',
  'iv_dim': 'iv',
  'v_dim': 'v',
  'vi_dim': 'vi',
  'vii_dim': 'vii',
  'bii_dim': 'bii',
  'biii_dim': 'bIII',
  'bvi_dim': 'bVI',
  'bvii_dim': 'bVII',
  // lowercase flats raros → uppercase equivalentes (nuestra convencion)
  'bii': 'bII',
  'bvi': 'bVI',
  'bvii': 'bVII',
  'bv': 'bV',
  'biii': 'bIII'
};

function parseArgs(argv) {
  const args = { source: DEFAULT_SOURCE, target: null, split: null };
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--source') { args.source = argv[++i]; continue; }
    if (key === '--target') { args.target = argv[++i]; continue; }
    if (key === '--split') { args.split = (argv[++i] || '').split(','); continue; }
  }
  return args;
}

function normalizeToken(token) {
  if (TOKEN_NORMALIZATIONS[token]) return TOKEN_NORMALIZATIONS[token];
  return token;
}

function normalizeProgression(progression) {
  return progression.map(normalizeToken);
}

function progressionFingerprint(progression) {
  return progression.join('-');
}

function main() {
  const args = parseArgs(process.argv);
  if (!fs.existsSync(args.source)) {
    console.error(`[merge] Source no encontrado: ${args.source}`);
    process.exit(1);
  }
  const ingested = JSON.parse(fs.readFileSync(args.source, 'utf8'));
  const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));

  // Generos destino: --target X fuerza uno; --split a,b,c reparte; por defecto usa ingested.genre.
  let targetGenres = null;
  if (args.target) targetGenres = [args.target];
  else if (args.split && args.split.length > 0) targetGenres = args.split;
  else targetGenres = [ingested.genre || 'pop'];

  // Preparar sets de fingerprints existentes por genero para dedupe.
  const existingFingerprintsByGenre = Object.create(null);
  for (const genre of targetGenres) {
    if (!corpus.genres[genre]) {
      console.warn(`[merge] Genero destino no existe en corpus: ${genre} (creando)`);
      corpus.genres[genre] = [];
    }
    existingFingerprintsByGenre[genre] = new Set(corpus.genres[genre].map(progressionFingerprint));
  }

  // Normalizar + dedupar progresiones ingestadas.
  const normalizedProgressions = ingested.progressions.map(normalizeProgression);
  const ingestedFingerprintsSeen = new Set();
  const uniqueIngestedProgressions = [];
  for (const progression of normalizedProgressions) {
    const fingerprint = progressionFingerprint(progression);
    if (ingestedFingerprintsSeen.has(fingerprint)) continue;
    ingestedFingerprintsSeen.add(fingerprint);
    uniqueIngestedProgressions.push(progression);
  }

  // Estadisticas de tokens post-normalizacion.
  const tokenCounts = Object.create(null);
  for (const progression of uniqueIngestedProgressions) {
    for (const token of progression) tokenCounts[token] = (tokenCounts[token] || 0) + 1;
  }

  // Repartir entre los generos destino (round-robin).
  const perGenreAdded = Object.create(null);
  for (const genre of targetGenres) perGenreAdded[genre] = 0;

  let totalAdded = 0;
  let duplicatesSkipped = 0;

  uniqueIngestedProgressions.forEach((progression, index) => {
    const fingerprint = progressionFingerprint(progression);
    const targetGenre = targetGenres[index % targetGenres.length];
    if (existingFingerprintsByGenre[targetGenre].has(fingerprint)) {
      duplicatesSkipped += 1;
      return;
    }
    corpus.genres[targetGenre].push(progression);
    existingFingerprintsByGenre[targetGenre].add(fingerprint);
    perGenreAdded[targetGenre] += 1;
    totalAdded += 1;
  });

  // Minificado: el corpus crece rapido (24k+ progresiones) y JSON pretty-printed
  // inflaba a 240k+ lineas, saturando git diffs. Los scripts leen/escriben igual.
  fs.writeFileSync(CORPUS_PATH, JSON.stringify(corpus) + '\n');

  console.log(`\n=== Merge completado ===`);
  console.log(`Source: ${args.source}`);
  console.log(`Progresiones ingresadas: ${ingested.progressions.length}`);
  console.log(`Despues normalizar+dedup: ${uniqueIngestedProgressions.length}`);
  console.log(`Duplicados con corpus existente: ${duplicatesSkipped}`);
  console.log(`Total añadidas: ${totalAdded}`);
  console.log(`\nPor genero:`);
  for (const genre of targetGenres) {
    console.log(`  ${genre.padEnd(12)} +${perGenreAdded[genre]}  (total: ${corpus.genres[genre].length})`);
  }
  console.log(`\nTop tokens post-normalizacion:`);
  const topTokens = Object.entries(tokenCounts).sort((a, b) => b[1] - a[1]).slice(0, 15);
  for (const [token, count] of topTokens) console.log(`  ${token.padEnd(10)} ${count}`);
}

main();
