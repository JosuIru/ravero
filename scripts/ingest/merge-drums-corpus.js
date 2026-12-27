#!/usr/bin/env node
/**
 * Fusiona patrones ingestados (Groove MIDI) en drums-corpus.json.
 *
 * - Hace backup de drums-corpus.json → drums-corpus.backup.json (reversible).
 * - Para cada género de la fuente, AÑADE sus patrones kick/snare/hihat a los
 *   existentes (los hechos a mano se conservan; los electrónicos no se tocan).
 * - Crea géneros nuevos (funk, jazz, latin, hiphop, blues) si no existían.
 *
 * Uso:  node scripts/ingest/merge-drums-corpus.js
 *       node scripts/ingest/merge-drums-corpus.js --source <path>
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const CORPUS_PATH = path.join(REPO_ROOT, 'assets/training/drums-corpus.json');
const BACKUP_PATH = path.join(REPO_ROOT, 'assets/training/drums-corpus.backup.json');
const TRACKS = ['kick', 'snare', 'hihat'];

function parseArgs(argv) {
  const args = { source: path.join(REPO_ROOT, 'assets/training/ingested/groove-drums.json') };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--source') args.source = argv[++i];
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv);
  const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));
  const source = JSON.parse(fs.readFileSync(args.source, 'utf8'));

  // Backup una sola vez (no sobreescribir un backup previo válido).
  if (!fs.existsSync(BACKUP_PATH)) {
    fs.writeFileSync(BACKUP_PATH, JSON.stringify(corpus));
    console.log(`[merge-drums] Backup creado: ${BACKUP_PATH}`);
  }

  corpus.genres = corpus.genres || {};
  const report = {};
  for (const genre of Object.keys(source.genres)) {
    const src = source.genres[genre];
    const dst = corpus.genres[genre] || (corpus.genres[genre] = { kick: [], snare: [], hihat: [] });
    const before = (dst.kick || []).length;
    for (const track of TRACKS) {
      dst[track] = (dst[track] || []).concat(src[track] || []);
    }
    report[genre] = `${before} → ${dst.kick.length}`;
  }

  corpus._meta = corpus._meta || {};
  corpus._meta.enrichedWith = corpus._meta.enrichedWith || [];
  corpus._meta.enrichedWith.push(source._meta && source._meta.source ? source._meta.source : args.source);

  fs.writeFileSync(CORPUS_PATH, JSON.stringify(corpus));
  console.log(`[merge-drums] Patrones kick por género (antes → después):`);
  console.log(report);
  console.log(`[merge-drums] Corpus actualizado: ${CORPUS_PATH}`);
}

main();
