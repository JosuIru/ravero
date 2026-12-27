#!/usr/bin/env node
/**
 * Entrenador n-gram melodico.
 * Lee assets/training/melody-corpus.json y construye, por (genero, acorde),
 * distribucion de grados iniciales + bigramas de grados.
 *
 * Uso:  node scripts/train/melody-ngram.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const args = { corpus: null, out: null, order: 3 };
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--corpus') { args.corpus = argv[++i]; continue; }
    if (key === '--out') { args.out = argv[++i]; continue; }
    if (key === '--order') {
      // Si el valor no es entero conserva el default; la validación de rango (2..3)
      // de abajo rechaza valores explícitos como 0 o 5 con un error claro.
      const parsedOrder = parseInt(argv[++i], 10);
      if (Number.isFinite(parsedOrder)) args.order = parsedOrder;
      continue;
    }
  }
  if (args.order < 2 || args.order > 3) {
    console.error(`[train-melody] --order debe ser 2 o 3 (recibido: ${args.order})`);
    process.exit(1);
  }
  return args;
}

function normalize(counts) {
  const total = Object.values(counts).reduce((acc, value) => acc + value, 0);
  if (total <= 0) return {};
  const result = {};
  for (const key of Object.keys(counts)) {
    // Redondeo a 4 decimales: precision sobrada para sampleo y reduce ~70% el
    // peso del modelo (clave para carga en movil). Las probabilidades que
    // redondean a 0 se podan (el sampler ya clampea con 1e-9 e itera solo sobre
    // las entradas presentes).
    const roundedProbability = Math.round((counts[key] / total) * 1e4) / 1e4;
    if (roundedProbability > 0) result[key] = roundedProbability;
  }
  return result;
}

function buildChordModel(phrases, order) {
  const starts = Object.create(null);
  const transitions = Object.create(null);
  const transitions3 = Object.create(null);
  const vocab = new Set();
  let phraseCount = 0;
  let tokenCount = 0;

  for (const phrase of phrases) {
    if (!Array.isArray(phrase) || phrase.length === 0) continue;
    phraseCount += 1;
    tokenCount += phrase.length;

    const firstDegree = phrase[0];
    starts[firstDegree] = (starts[firstDegree] || 0) + 1;
    vocab.add(firstDegree);

    for (let index = 0; index < phrase.length - 1; index += 1) {
      const current = phrase[index];
      const next = phrase[index + 1];
      vocab.add(current); vocab.add(next);
      if (!transitions[current]) transitions[current] = Object.create(null);
      transitions[current][next] = (transitions[current][next] || 0) + 1;
    }

    if (order >= 3) {
      for (let index = 0; index < phrase.length - 2; index += 1) {
        const contextKey = `${phrase[index]}|${phrase[index + 1]}`;
        const next = phrase[index + 2];
        if (!transitions3[contextKey]) transitions3[contextKey] = Object.create(null);
        transitions3[contextKey][next] = (transitions3[contextKey][next] || 0) + 1;
      }
    }
  }

  const transitionsProbability = Object.create(null);
  for (const fromDegree of Object.keys(transitions)) {
    transitionsProbability[fromDegree] = normalize(transitions[fromDegree]);
  }

  const result = {
    starts: normalize(starts),
    transitions: transitionsProbability,
    vocab: Array.from(vocab).sort(),
    phrases: phraseCount,
    tokens: tokenCount
  };

  if (order >= 3) {
    const transitions3Probability = Object.create(null);
    for (const contextKey of Object.keys(transitions3)) {
      transitions3Probability[contextKey] = normalize(transitions3[contextKey]);
    }
    result.transitions3 = transitions3Probability;
  }

  return result;
}

function main() {
  const repoRoot = path.resolve(__dirname, '..', '..');
  const args = parseArgs(process.argv);
  const corpusPath = args.corpus || path.join(repoRoot, 'assets/training/melody-corpus.json');
  const outPath = args.out || path.join(repoRoot, 'assets/models/melody-ngram-v1.json');

  if (!fs.existsSync(corpusPath)) {
    console.error(`[train-melody] Corpus no encontrado: ${corpusPath}`);
    process.exit(1);
  }

  const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
  const genresInput = corpus.genres || {};
  const byGenre = Object.create(null);
  const globalVocab = new Set();
  let totalPhrases = 0;
  let totalTokens = 0;
  let totalChords = 0;

  for (const genreKey of Object.keys(genresInput)) {
    const chordMap = genresInput[genreKey] || {};
    const genreModel = { byChord: Object.create(null), chords: 0, phrases: 0 };
    for (const chordSymbol of Object.keys(chordMap)) {
      const phrases = Array.isArray(chordMap[chordSymbol]) ? chordMap[chordSymbol] : [];
      const model = buildChordModel(phrases, args.order);
      genreModel.byChord[chordSymbol] = model;
      genreModel.chords += 1;
      genreModel.phrases += model.phrases;
      totalPhrases += model.phrases;
      totalTokens += model.tokens;
      totalChords += 1;
      model.vocab.forEach((token) => globalVocab.add(token));
    }
    byGenre[genreKey] = genreModel;
  }

  const output = {
    version: 1,
    order: args.order,
    createdAt: new Date().toISOString(),
    stats: {
      genres: Object.keys(byGenre).length,
      chordContexts: totalChords,
      totalPhrases,
      totalTokens,
      vocab: Array.from(globalVocab).sort()
    },
    byGenre
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  // Minificado (sin indentar): el modelo lo lee la app, no humanos. Reduce mucho el peso en movil.
  fs.writeFileSync(outPath, JSON.stringify(output));

  console.log(`[train-melody] Corpus: ${corpusPath}`);
  console.log(`[train-melody] Modelo: ${outPath}`);
  console.log(`[train-melody] Order: ${args.order}, generos: ${Object.keys(byGenre).length}, contextos (genero,acorde): ${totalChords}, frases: ${totalPhrases}, tokens: ${totalTokens}, vocab: ${globalVocab.size}`);
}

main();
