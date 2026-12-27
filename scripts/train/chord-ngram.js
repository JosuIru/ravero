#!/usr/bin/env node
/**
 * Entrenador n-gram de progresiones armonicas.
 * Lee assets/training/chord-corpus.json, construye bigramas por genero
 * y emite assets/models/chord-ngram-v1.json.
 *
 * Uso:  node scripts/train/chord-ngram.js
 *       node scripts/train/chord-ngram.js --corpus <path> --out <path>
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
    console.error(`[train] --order debe ser 2 o 3 (recibido: ${args.order})`);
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

function buildGenreModel(sequences, order) {
  const starts = Object.create(null);
  const transitions = Object.create(null);
  const transitions3 = Object.create(null);
  const vocab = new Set();
  let chordCount = 0;

  for (const sequence of sequences) {
    if (!Array.isArray(sequence) || sequence.length === 0) continue;
    const first = sequence[0];
    starts[first] = (starts[first] || 0) + 1;
    vocab.add(first);
    chordCount += sequence.length;

    for (let index = 0; index < sequence.length - 1; index += 1) {
      const current = sequence[index];
      const next = sequence[index + 1];
      vocab.add(current); vocab.add(next);
      if (!transitions[current]) transitions[current] = Object.create(null);
      transitions[current][next] = (transitions[current][next] || 0) + 1;
    }
    // Wrap-around cíclico: las progresiones se repiten, así que el último acorde
    // tiende a volver al primero. Solo aplica con >=2 acordes (con 1 sería una
    // auto-transición espuria X->X).
    if (sequence.length >= 2) {
      const last = sequence[sequence.length - 1];
      const wrap = sequence[0];
      if (!transitions[last]) transitions[last] = Object.create(null);
      transitions[last][wrap] = (transitions[last][wrap] || 0) + 0.5;
    }

    if (order >= 3) {
      for (let index = 0; index < sequence.length - 2; index += 1) {
        const contextKey = `${sequence[index]}|${sequence[index + 1]}`;
        const next = sequence[index + 2];
        if (!transitions3[contextKey]) transitions3[contextKey] = Object.create(null);
        transitions3[contextKey][next] = (transitions3[contextKey][next] || 0) + 1;
      }
    }
  }

  const startsProbability = normalize(starts);
  const transitionsProbability = Object.create(null);
  for (const fromChord of Object.keys(transitions)) {
    transitionsProbability[fromChord] = normalize(transitions[fromChord]);
  }

  const result = {
    starts: startsProbability,
    transitions: transitionsProbability,
    vocab: Array.from(vocab).sort(),
    songs: sequences.length,
    chords: chordCount
    // NOTA: no emitimos `templates` (copia íntegra de las secuencias de entrenamiento).
    // El runtime samplea de starts/transitions/transitions3 y nunca lee templates;
    // emitirlas inflaba el modelo un 90.8% (2.32 MB de 2.68 MB) sin uso alguno.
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
  const corpusPath = args.corpus || path.join(repoRoot, 'assets/training/chord-corpus.json');
  const outPath = args.out || path.join(repoRoot, 'assets/models/chord-ngram-v1.json');

  if (!fs.existsSync(corpusPath)) {
    console.error(`[train] Corpus no encontrado: ${corpusPath}`);
    process.exit(1);
  }

  const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
  const genresInput = corpus.genres || {};
  const genreKeys = Object.keys(genresInput);

  const byGenre = Object.create(null);
  const globalVocab = new Set();
  let totalSongs = 0;
  let totalChords = 0;

  for (const genreKey of genreKeys) {
    const sequences = Array.isArray(genresInput[genreKey]) ? genresInput[genreKey] : [];
    const model = buildGenreModel(sequences, args.order);
    byGenre[genreKey] = model;
    totalSongs += model.songs;
    totalChords += model.chords;
    model.vocab.forEach((token) => globalVocab.add(token));
  }

  const output = {
    version: 1,
    order: args.order,
    createdAt: new Date().toISOString(),
    stats: {
      genres: genreKeys.length,
      totalSongs,
      totalChords,
      vocab: Array.from(globalVocab).sort()
    },
    byGenre
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  // Minificado (sin indentar): el modelo lo lee la app, no humanos. Reduce mucho el peso en movil.
  fs.writeFileSync(outPath, JSON.stringify(output));

  console.log(`[train] Corpus: ${corpusPath}`);
  console.log(`[train] Modelo: ${outPath}`);
  console.log(`[train] Order: ${args.order}, generos: ${genreKeys.length}, canciones: ${totalSongs}, acordes: ${totalChords}, vocab: ${globalVocab.size}`);
}

main();
