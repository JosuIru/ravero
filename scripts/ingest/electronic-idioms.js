#!/usr/bin/env node
/**
 * Generador de CORPUS idiomático electrónico (melodía + bajo) y merge a los corpus.
 *
 * Problema: los géneros electrónicos solo tenían la semilla canónica (~30-60 frases)
 * → el n-gram hacía backoff a pop/dark/metal y la electrónica sonaba genérica.
 *
 * Aquí se generan procedimentalmente CIENTOS de frases idiomáticas por familia
 * (techno/house/trance/acid/bassmusic/synthwave/edm) — arps, líneas acid de 16avas,
 * four-on-floor, riffs sincopados, hooks de octava — en el formato del corpus
 * (tokens "grado:duración", suma=16 por compás) y se mergean (dedup) a
 * melody-corpus.json y bass-corpus.json. Luego: npm run train:melody / train:bass.
 *
 * Determinista (seed fija) → re-ejecutar da el mismo resultado; el merge dedup hace
 * que no se dupliquen frases. Uso: node scripts/ingest/electronic-idioms.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..', '..');

// PRNG determinista.
let _s = 1337 >>> 0;
function rnd() { _s |= 0; _s = (_s + 0x6D2B79F5) | 0; let t = Math.imul(_s ^ (_s >>> 15), 1 | _s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function pick(a) { return a[Math.floor(rnd() * a.length)]; }

// Escalas por familia (grados como clases de altura relativas a la tónica).
const SCALES = {
  darkminor: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'],   // frigio (techno/industrial/hardcore)
  house: ['1', '2', 'b3', '4', '5', '6', 'b7'],          // dórico (house/deep/tech-house)
  trance: ['1', '2', 'b3', '4', '5', 'b6', 'b7'],         // menor natural (trance/goa/psy)
  acid: ['1', 'b2', 'b3', '4', 'b5', '5', 'b7'],          // frigio + blue (acid)
  penta: ['1', 'b3', '4', '5', 'b7'],                     // pentatónica menor (dnb/dubstep)
  major: ['1', '2', '3', '5', '6'],                       // pentatónica mayor (synthwave luminoso)
  edm: ['1', '2', 'b3', '4', '5', '6', 'b7'],             // anthemic
};

// Patrones rítmicos (duraciones que suman 16).
const RHYTHMS = {
  four: [[4, 4, 4, 4]],
  eighths: [[2, 2, 2, 2, 2, 2, 2, 2]],
  sixteenths: [Array(16).fill(1)],
  stab: [[2, 2, 4, 2, 2, 4], [4, 2, 2, 4, 2, 2], [2, 6, 2, 6]],
  synco: [[2, 2, 4, 2, 4, 2], [3, 1, 4, 3, 1, 4], [2, 4, 2, 4, 4]],
  sparse: [[8, 4, 4], [8, 8], [4, 8, 4], [6, 2, 8]],
  arp: [[4, 4, 4, 4], [2, 2, 2, 2, 2, 2, 2, 2], [4, 2, 2, 4, 2, 2]],
  roll: [[1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 2], [2, 1, 1, 2, 1, 1, 2, 1, 1, 2, 2]],
};

// Contornos: cómo camina por los índices de la escala.
function walkArpUp(len, sc) { const out = []; let i = 0; for (let k = 0; k < len; k++) { out.push(sc[i % sc.length]); i += (rnd() < 0.7 ? 1 : 2); } return out; }
function walkOscillate(len, sc) { const out = []; let i = 0, dir = 1; for (let k = 0; k < len; k++) { out.push(sc[Math.max(0, Math.min(sc.length - 1, i))]); i += dir; if (i >= sc.length - 1 || i <= 0) dir = -dir; } return out; }
function walkHook(len, sc) { const out = []; for (let k = 0; k < len; k++) { out.push(rnd() < 0.55 ? sc[0] : pick(sc)); } return out; } // hipnótico, gira sobre la tónica
function walkRiff(len, sc) { const out = []; let i = 0; for (let k = 0; k < len; k++) { out.push(sc[Math.max(0, Math.min(sc.length - 1, i))]); const r = rnd(); i += r < 0.4 ? 1 : (r < 0.65 ? -1 : (r < 0.85 ? 2 : -2)); if (i < 0) i = 0; if (i >= sc.length) i = sc.length - 1; } return out; }
function walkLeaps(len, sc) { const out = []; for (let k = 0; k < len; k++) { out.push(rnd() < 0.5 ? sc[0] : pick(sc)); } return out; }
const CONTOURS = { arp: walkArpUp, osc: walkOscillate, hook: walkHook, riff: walkRiff, leaps: walkLeaps };

function buildPhrase(scale, rhythmSet, contourFn) {
  const durs = pick(rhythmSet);
  const degs = contourFn(durs.length, scale);
  return degs.map((d, i) => `${d}:${durs[i]}`);
}

// Receta de melodía por familia: qué escala, qué ritmos, qué contornos.
const MELODY_RECIPE = {
  darkminor: { scale: SCALES.darkminor, rhythms: [...RHYTHMS.eighths, ...RHYTHMS.stab, ...RHYTHMS.four], contours: ['hook', 'riff', 'osc'] },
  house:     { scale: SCALES.house,     rhythms: [...RHYTHMS.stab, ...RHYTHMS.eighths, ...RHYTHMS.four], contours: ['osc', 'riff', 'arp'] },
  trance:    { scale: SCALES.trance,    rhythms: [...RHYTHMS.arp, ...RHYTHMS.eighths, ...RHYTHMS.four], contours: ['arp', 'osc', 'riff'] },
  acid:      { scale: SCALES.acid,      rhythms: [...RHYTHMS.sixteenths, ...RHYTHMS.roll, ...RHYTHMS.eighths], contours: ['riff', 'hook', 'osc'] },
  penta:     { scale: SCALES.penta,     rhythms: [...RHYTHMS.synco, ...RHYTHMS.sparse, ...RHYTHMS.eighths], contours: ['leaps', 'riff', 'arp'] },
  major:     { scale: SCALES.major,     rhythms: [...RHYTHMS.arp, ...RHYTHMS.four, ...RHYTHMS.eighths], contours: ['arp', 'osc'] },
  edm:       { scale: SCALES.edm,       rhythms: [...RHYTHMS.arp, ...RHYTHMS.stab, ...RHYTHMS.four], contours: ['arp', 'osc', 'riff'] },
};

// Bajo por familia.
const BASS_RECIPE = {
  fourfloor: { gen: (sc) => { const r = pick([[[ '1', '1', '1', '1', '1', '1', '1', '1'], [2, 2, 2, 2, 2, 2, 2, 2]], [['1', '5', '1', '5'], [4, 4, 4, 4]], [['1', '1', 'b7', '1'], [4, 4, 4, 4]]]); return r[0].map((d, i) => `${d}:${r[1][i]}`); } },
  offbeat:   { gen: (sc) => { const d = ['1', '1', '1', '1', '1', '1', '1', '1']; if (rnd() < 0.5) d[5] = pick(['b7', '5', 'b3']); return d.map((x) => `${x}:2`); } },
  acidline:  { gen: (sc) => { const out = []; for (let k = 0; k < 16; k++) { out.push(`${rnd() < 0.7 ? '1' : pick(['b2', 'b3', '5', 'b7'])}:1`); } return out; } },
  reese:     { gen: (sc) => { const r = pick([[['1', 'b3', '4', '1'], [4, 4, 4, 4]], [['1', '1', 'b7', 'b6'], [4, 4, 4, 4]], [['1', '5'], [8, 8]], [['1'], [16]]]); return r[0].map((d, i) => `${d}:${r[1][i]}`); } },
  subhalf:   { gen: (sc) => { const r = pick([[['1'], [16]], [['1', 'b7'], [8, 8]], [['1', '1'], [8, 8]], [['1', '4'], [12, 4]]]); return r[0].map((d, i) => `${d}:${r[1][i]}`); } },
};

// Mapa género → familias (melodía, bajo).
const GENRES = {
  techno:      ['darkminor', 'fourfloor'],
  hardtechno:  ['darkminor', 'fourfloor'],
  minimal:     ['house', 'fourfloor'],
  industrial:  ['darkminor', 'fourfloor'],
  gabber:      ['darkminor', 'fourfloor'],
  hardcore:    ['darkminor', 'fourfloor'],
  house:       ['house', 'offbeat'],
  deephouse:   ['house', 'offbeat'],
  techhouse:   ['house', 'fourfloor'],
  trance:      ['trance', 'offbeat'],
  goa:         ['trance', 'offbeat'],
  psytrance:   ['trance', 'acidline'],
  acid:        ['acid', 'acidline'],
  drumandbass: ['penta', 'reese'],
  dubstep:     ['penta', 'subhalf'],
  breakbeat:   ['penta', 'reese'],
  synthwave:   ['major', 'offbeat'],
  edm:         ['edm', 'offbeat'],
};

const CHORDS_MINOR = ['i', 'iv', 'v', 'bVI', 'bVII'];
const CHORDS_MAJOR = ['I', 'IV', 'V', 'vi'];
const PER_CHORD = 60;  // frases nuevas por (género, acorde)

function genCorpora() {
  const melodyGenres = {};
  const bassGenres = {};
  for (const [genre, [melFam, bassFam]] of Object.entries(GENRES)) {
    const recipe = MELODY_RECIPE[melFam];
    const bassRec = BASS_RECIPE[bassFam];
    const chords = melFam === 'major' ? CHORDS_MAJOR : CHORDS_MINOR;
    melodyGenres[genre] = {};
    bassGenres[genre] = {};
    for (const chord of chords) {
      const mset = new Set(); const bset = new Set();
      let guard = 0;
      while (mset.size < PER_CHORD && guard < PER_CHORD * 12) {
        const p = buildPhrase(recipe.scale, recipe.rhythms, CONTOURS[pick(recipe.contours)]);
        mset.add(JSON.stringify(p)); guard += 1;
      }
      guard = 0;
      while (bset.size < PER_CHORD && guard < PER_CHORD * 12) {
        bset.add(JSON.stringify(bassRec.gen(recipe.scale))); guard += 1;
      }
      melodyGenres[genre][chord] = [...mset].map((s) => JSON.parse(s));
      bassGenres[genre][chord] = [...bset].map((s) => JSON.parse(s));
    }
  }
  return { melodyGenres, bassGenres };
}

// Merge dedup en un corpus (mismo criterio que merge-melody-corpus.js).
function mergeInto(corpusPath, genres, label) {
  const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
  corpus.genres = corpus.genres || {};
  const report = {};
  for (const genre of Object.keys(genres)) {
    const tg = corpus.genres[genre] || (corpus.genres[genre] = {});
    let added = 0;
    for (const chord of Object.keys(genres[genre])) {
      const existing = tg[chord] || (tg[chord] = []);
      const seen = new Set(existing.map((p) => p.join('|')));
      for (const phrase of genres[genre][chord]) {
        const fp = phrase.join('|');
        if (seen.has(fp)) continue;
        seen.add(fp); existing.push(phrase); added += 1;
      }
    }
    report[genre] = `+${added}`;
  }
  corpus._meta = corpus._meta || {};
  corpus._meta.enrichedWith = corpus._meta.enrichedWith || [];
  if (!corpus._meta.enrichedWith.includes(label)) corpus._meta.enrichedWith.push(label);
  fs.writeFileSync(corpusPath, JSON.stringify(corpus));
  console.log(`[electronic-idioms] ${path.basename(corpusPath)}:`, report);
}

function main() {
  const { melodyGenres, bassGenres } = genCorpora();
  const LABEL = 'electronic-idioms (synthetic)';
  mergeInto(path.join(REPO, 'assets/training/melody-corpus.json'), melodyGenres, LABEL);
  mergeInto(path.join(REPO, 'assets/training/bass-corpus.json'), bassGenres, LABEL);
  console.log('[electronic-idioms] Listo. Ahora: npm run train:melody && npm run train:bass');
}
main();
