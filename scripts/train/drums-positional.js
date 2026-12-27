#!/usr/bin/env node
/**
 * Entrenador posicional de patrones de bateria.
 * Lee assets/training/drums-corpus.json y produce, por cada (genero, track, posicion):
 *   - hitProbability: probabilidad de hit (0..1) en esa posicion
 *   - neighborInfluence: probabilidad condicionada al hit previo (bigram posicional simple)
 *
 * Salida: assets/models/drums-positional-v1.json
 *
 * Uso:  node scripts/train/drums-positional.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const STEPS_PER_BAR = 16;
const TRACKS = ['kick', 'snare', 'hihat'];

function parseArgs(argv) {
  const args = { corpus: null, out: null };
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--corpus') { args.corpus = argv[++i]; continue; }
    if (key === '--out') { args.out = argv[++i]; continue; }
  }
  return args;
}

function buildTrackModel(patterns) {
  const stepCount = STEPS_PER_BAR;
  const hitCounts = new Array(stepCount).fill(0);
  const totalPatterns = patterns.length;
  const prevHitContext = new Array(stepCount).fill(null).map(() => ({ total0: 0, total1: 0, hitsWhen0: 0, hitsWhen1: 0 }));

  for (const pattern of patterns) {
    if (!Array.isArray(pattern) || pattern.length !== stepCount) continue;
    for (let step = 0; step < stepCount; step += 1) {
      if (pattern[step]) hitCounts[step] += 1;
      if (step > 0) {
        const prevHit = pattern[step - 1] ? 1 : 0;
        if (prevHit) {
          prevHitContext[step].total1 += 1;
          if (pattern[step]) prevHitContext[step].hitsWhen1 += 1;
        } else {
          prevHitContext[step].total0 += 1;
          if (pattern[step]) prevHitContext[step].hitsWhen0 += 1;
        }
      }
    }
  }

  // Redondeo a 4 decimales: precision sobrada para sampleo, reduce el peso del JSON.
  const roundProbability = (value) => (value === null ? null : Math.round(value * 1e4) / 1e4);
  const hitProbability = hitCounts.map((count) => roundProbability(totalPatterns > 0 ? count / totalPatterns : 0));
  const neighborInfluence = prevHitContext.map((context) => ({
    whenPrevHit: roundProbability(context.total1 > 0 ? context.hitsWhen1 / context.total1 : null),
    whenPrevRest: roundProbability(context.total0 > 0 ? context.hitsWhen0 / context.total0 : null)
  }));

  return {
    patterns: totalPatterns,
    hitProbability,
    neighborInfluence
  };
}

function main() {
  const repoRoot = path.resolve(__dirname, '..', '..');
  const args = parseArgs(process.argv);
  const corpusPath = args.corpus || path.join(repoRoot, 'assets/training/drums-corpus.json');
  const outPath = args.out || path.join(repoRoot, 'assets/models/drums-positional-v1.json');

  if (!fs.existsSync(corpusPath)) {
    console.error(`[train-drums] Corpus no encontrado: ${corpusPath}`);
    process.exit(1);
  }

  const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
  const genresInput = corpus.genres || {};
  const byGenre = Object.create(null);
  let totalPatterns = 0;

  for (const genreKey of Object.keys(genresInput)) {
    const genreData = genresInput[genreKey] || {};
    const genreModel = Object.create(null);
    for (const track of TRACKS) {
      const trackPatterns = Array.isArray(genreData[track]) ? genreData[track] : [];
      genreModel[track] = buildTrackModel(trackPatterns);
      totalPatterns += trackPatterns.length;
    }
    byGenre[genreKey] = genreModel;
  }

  const output = {
    version: 1,
    createdAt: new Date().toISOString(),
    stepsPerBar: STEPS_PER_BAR,
    tracks: TRACKS,
    stats: {
      genres: Object.keys(byGenre).length,
      totalPatterns
    },
    byGenre
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  // Minificado (sin indentar): el modelo lo lee la app, no humanos. Reduce mucho el peso en movil.
  fs.writeFileSync(outPath, JSON.stringify(output));

  console.log(`[train-drums] Corpus: ${corpusPath}`);
  console.log(`[train-drums] Modelo: ${outPath}`);
  console.log(`[train-drums] Generos: ${Object.keys(byGenre).length}, patrones totales: ${totalPatterns}`);
}

main();
