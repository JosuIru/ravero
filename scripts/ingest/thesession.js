#!/usr/bin/env node
/**
 * Ingesta The Session (thesession.org) → melody-corpus.
 *
 * Fuente: data-raw/thesession/tunes.json (~54k tonadas folk). OJO (2026-10-16): NO todo es
 * dominio público —The Session incluye composiciones modernas con autor vivo— y el volcado tiene
 * su licencia propia (leída el 2026-12-26: libre también para uso comercial, PROHÍBE usarlo o procesarlo
 * con modelos de lenguaje; no pasar data-raw/thesession/ a un asistente de IA). Aquí solo se extraen fragmentos
 * de un acorde (grado:duración), nunca una tonada entera.
 *   Cada tune: { mode: "Gmajor", meter: "4/4", abc: "<cuerpo ABC>" }. Solo ~10%
 *   trae símbolos de acorde; se usa ese subconjunto 4/4 (acordes alineados a la
 *   melodía → frases "grado:duración" por acorde-romano).
 *
 * Mucha más variedad melódica folk que Nottingham (≈5×). Se reparte a géneros
 * diatónicos/modales: pop/rock/reggae/ska + metal/punk (folk modal encaja).
 *
 * Uso:  node scripts/ingest/thesession.js [--cap-per-chord 1500]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { keyToTonicPc, parseAbcBody, eventsToPhrases } = require('./lib/abc-melody.js');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(REPO_ROOT, 'data-raw/thesession/tunes.json');
const OUT_PATH = path.join(REPO_ROOT, 'assets/training/ingested/thesession-melody.json');
const TARGET_GENRES = ['pop', 'rock', 'reggae', 'ska', 'metal', 'punk', 'blues'];

function parseArgs(argv) {
  const args = { capPerChord: 1500 };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--cap-per-chord') args.capPerChord = parseInt(argv[++i], 10) || 1500;
  }
  return args;
}

function sample(arr, n) {
  if (arr.length <= n) return arr;
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy.slice(0, n);
}

function main() {
  if (!fs.existsSync(SRC)) { console.error(`[thesession] No existe ${SRC}`); process.exit(1); }
  const tunes = JSON.parse(fs.readFileSync(SRC, 'utf8'));

  const byChord = Object.create(null);
  let used = 0, total = 0;
  for (const t of tunes) {
    total += 1;
    if (t.meter !== '4/4') continue;
    if (!/"[A-G]/.test(String(t.abc))) continue; // solo con acordes
    const tonicPc = keyToTonicPc(t.mode);
    if (tonicPc === null) continue;
    // The Session: longitud por defecto 1/8 → 2 pasos de 16avo por unidad.
    const events = parseAbcBody(t.abc, tonicPc, 2);
    const phrases = eventsToPhrases(events);
    if (phrases.length) used += 1;
    for (const { chord, phrase } of phrases) (byChord[chord] || (byChord[chord] = [])).push(phrase);
  }

  const args = parseArgs(process.argv);
  const genres = Object.create(null);
  const summary = {};
  for (const g of TARGET_GENRES) {
    genres[g] = {};
    for (const chord of Object.keys(byChord)) genres[g][chord] = sample(byChord[chord], args.capPerChord);
  }
  for (const chord of Object.keys(byChord)) summary[chord] = byChord[chord].length;

  const output = {
    _meta: {
      source: 'The Session (thesession.org), fragmentos por acorde de tonadas folk (no todas de dominio público)',
      description: 'Frases "grado:duración" por acorde de tonadas folk 4/4 con acordes.',
      tokenFormat: 'degree:duration', stepsPerBar: 16,
      tunesUsed: used, tunesTotal: total, targetGenres: TARGET_GENRES, createdAt: new Date().toISOString(),
    },
    genres,
  };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output));
  console.log(`[thesession] Tonadas 4/4 con acordes usadas: ${used} / ${total}`);
  console.log(`[thesession] Frases por acorde:`, summary);
  console.log(`[thesession] Salida: ${OUT_PATH}`);
}

main();
