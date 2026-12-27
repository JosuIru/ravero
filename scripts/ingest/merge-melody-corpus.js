#!/usr/bin/env node
/**
 * Fusiona frases melódicas ingestadas (Nottingham folk) en melody-corpus.json.
 *
 * - Backup de melody-corpus.json → melody-corpus.backup.json (una sola vez, reversible).
 * - Para cada género objetivo y acorde, AÑADE frases folk a las existentes
 *   (las hechas a mano se conservan), con un tope por (género, acorde) para que
 *   enriquezcan la variedad sin dominar por completo el tamaño del corpus.
 * - Deduplica por fingerprint contra lo que ya está en el corpus y dentro de la
 *   propia fuente, así que RE-EJECUTAR EL MERGE NO DUPLICA (idempotente). Antes
 *   un segundo merge inflaba el corpus con frases repetidas.
 * - El muestreo es reproducible con --seed (PRNG determinista), igual que el eval.
 *
 * Uso:  node scripts/ingest/merge-melody-corpus.js [--cap 200] [--seed 42] [--source <path>]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const CORPUS_PATH = path.join(REPO_ROOT, 'assets/training/melody-corpus.json');
const BACKUP_PATH = path.join(REPO_ROOT, 'assets/training/melody-corpus.backup.json');
const SOURCE_PATH = path.join(REPO_ROOT, 'assets/training/ingested/nottingham-melody.json');

function parseArgs(argv) {
  const args = { cap: 200, seed: 42, source: SOURCE_PATH };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--cap') args.cap = parseInt(argv[++i], 10) || 200;
    else if (argv[i] === '--seed') args.seed = parseInt(argv[++i], 10) || 42;
    else if (argv[i] === '--source') args.source = argv[++i];
  }
  return args;
}

// PRNG determinista (mulberry32) para que el muestreo del cap sea reproducible
// entre corridas con el mismo --seed (mismo corpus de entrada → mismo resultado).
function makeRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state |= 0; state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleSample(array, count, random) {
  if (array.length <= count) return array.slice();
  const copy = array.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

// Una frase es un array de tokens ("3:2", "b7:4"...); ningún token contiene "|".
function phraseFingerprint(phrase) {
  return Array.isArray(phrase) ? phrase.join('|') : String(phrase);
}

function main() {
  const args = parseArgs(process.argv);
  const random = makeRandom(args.seed);
  const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));
  const source = JSON.parse(fs.readFileSync(args.source, 'utf8'));

  if (!fs.existsSync(BACKUP_PATH)) {
    fs.writeFileSync(BACKUP_PATH, JSON.stringify(corpus));
    console.log(`[merge-melody] Backup: ${BACKUP_PATH}`);
  }

  corpus.genres = corpus.genres || {};
  const report = {};
  for (const genre of Object.keys(source.genres)) {
    const sourceChords = source.genres[genre];
    const targetGenre = corpus.genres[genre] || (corpus.genres[genre] = {});
    let added = 0;
    let skippedDuplicates = 0;
    for (const chord of Object.keys(sourceChords)) {
      const existingPhrases = targetGenre[chord] || (targetGenre[chord] = []);
      // Fingerprints ya presentes (corpus actual) + dedup dentro de la fuente.
      const seenFingerprints = new Set(existingPhrases.map(phraseFingerprint));
      const uniqueCandidates = [];
      for (const phrase of sourceChords[chord]) {
        const fingerprint = phraseFingerprint(phrase);
        if (seenFingerprints.has(fingerprint)) { skippedDuplicates += 1; continue; }
        seenFingerprints.add(fingerprint);
        uniqueCandidates.push(phrase);
      }
      // El cap se aplica sobre las frases REALMENTE nuevas (tras dedup).
      const selected = shuffleSample(uniqueCandidates, args.cap, random);
      for (const phrase of selected) existingPhrases.push(phrase);
      added += selected.length;
    }
    report[genre] = `+${added} frases (${skippedDuplicates} dup omitidas)`;
  }

  corpus._meta = corpus._meta || {};
  corpus._meta.enrichedWith = corpus._meta.enrichedWith || [];
  const sourceLabel = (source._meta && source._meta.source) ? source._meta.source : args.source;
  if (!corpus._meta.enrichedWith.includes(sourceLabel)) corpus._meta.enrichedWith.push(sourceLabel);

  fs.writeFileSync(CORPUS_PATH, JSON.stringify(corpus));
  console.log(`[merge-melody] Añadido por género (tope ${args.cap}/acorde, seed ${args.seed}):`, report);
  console.log(`[merge-melody] Corpus actualizado: ${CORPUS_PATH}`);
}

main();
