#!/usr/bin/env node
/**
 * Ingest de CHORDONOMICON (~680k canciones con acordes+género). LICENCIA SIN ACLARAR (2026-12-26): Apache-2.0 en
 * su GitHub, MIT y CC BY-NC 4.0 en la ficha según la fecha, y los autores lo han retirado «temporalmente». No
 * volver a ingerirlo para una versión de pago sin resolverlo (PROVENANCE.md, «Corpus de los modelos»).
 * https://huggingface.co/datasets/ailsntua/Chordonomicon  (chordonomicon_v2.csv)
 *
 * Rellena los géneros que NO tenían dataset CC de acordes (funk/reggae/soul/punk/
 * metal/hiphop/disco) con PROGRESIONES REALES, en el mismo formato de grados romanos
 * del corpus. Los acordes vienen ABSOLUTOS y sin tonalidad → estimamos la tónica por
 * canción (perfiles Krumhansl-Schmuckler) y convertimos cada acorde a grado romano
 * (intervalo desde la tónica + case por calidad: mayúsc=mayor, minúsc=menor, _dim).
 *
 * Idempotente vía merge (dedup por fingerprint). Actualiza assets/training/chord-corpus.json.
 * Uso:  node scripts/ingest/chordonomicon.js [--cap 2500] [--csv <path>]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..', '..');
const CSV = process.argv.includes('--csv')
  ? process.argv[process.argv.indexOf('--csv') + 1]
  : path.join(REPO, 'data-raw/chordonomicon/chordonomicon_v2.csv');
const CORPUS_PATH = path.join(REPO, 'assets/training/chord-corpus.json');
const CAP = process.argv.includes('--cap') ? parseInt(process.argv[process.argv.indexOf('--cap') + 1], 10) : 2500;

// main_genre (o genres free-text) -> género del corpus. Solo los que nos interesan.
function mapGenre(mainGenre, genresText) {
  const m = String(mainGenre || '').toLowerCase().trim();
  const g = String(genresText || '').toLowerCase();
  // Específicos primero (una canción "salsa, latin" debe ir a salsa, no a latin).
  if (g.includes('bossa')) return 'bossanova';
  if (g.includes('salsa')) return 'salsa';
  if (g.includes('afrobeat')) return 'afrobeats';
  if (g.includes('funk')) return 'funk';
  if (g.includes('disco')) return 'funk';        // disco ≈ funk armónicamente (vamps 7ª)
  // Electrónica por SUBGÉNERO (texto libre) — los géneros electrónicos del corpus
  // vivían con ~20 semillas teóricas; cualquier dato real los enriquece. Específicos
  // antes que genéricos (deep house ≠ house; psytrance antes que trance).
  if (g.includes('psytrance') || g.includes('psychedelic trance') || g.includes('goa')) return 'psytrance';
  if (g.includes('trance')) return 'trance';
  if (g.includes('deep house')) return 'deephouse';
  if (g.includes('tech house')) return 'techhouse';
  if (g.includes('techno')) return 'techno';
  if (g.includes('dubstep')) return 'dubstep';
  if (g.includes('drum and bass') || g.includes('drum & bass') || g.includes('dnb') || g.includes('jungle')) return 'drumandbass';
  if (g.includes('ambient')) return 'ambient';
  if (g.includes('trip hop') || g.includes('trip-hop') || g.includes('downtempo') || g.includes('chillout') || g.includes('chill out') || g.includes('chillwave')) return 'chillout';
  if (g.includes('synthwave') || g.includes('synthpop') || g.includes('synth-pop')) return 'synthwave';
  // Genérico dance/EDM → house (perfil 'edm' no existe; el backoff runtime edm→house ya apunta ahí).
  if (g.includes('house') || g.includes('edm') || g.includes('eurodance') || g.includes('big room') || m === 'electronic') return 'house';
  if (g.includes('ska')) return 'ska';           // antes que reggae (ska punk → ska, no reggae)
  if (m === 'reggae' || g.includes('reggae') || g.includes('dub')) return 'reggae';
  if (m === 'soul' || g.includes('soul') || g.includes('r&b') || g.includes('motown') || g.includes('gospel')) return 'soul';
  if (m === 'punk' || g.includes('punk')) return 'punk';
  if (m === 'metal' || g.includes('metal')) return 'metal';
  if (m === 'rap' || g.includes('hip hop') || g.includes('hip-hop') || g.includes('rap')) return 'hiphop';
  if (g.includes('blues')) return 'blues';
  if (g.includes('latin')) return 'latin';       // genérico, después de salsa/bossa
  return null; // el resto no nos interesa (pop/rock ya cubiertos; country no es género de la app)
}

const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const KRUMHANSL_MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KRUMHANSL_MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
// intervalo (0-11) desde la tónica -> base del grado romano (sin case)
const DEGREE = ['I', 'bII', 'II', 'bIII', 'III', 'IV', '#IV', 'V', 'bVI', 'VI', 'bVII', 'VII'];

// Parsea un acorde absoluto ("D","Emin","E7","Bbmaj7","F#dim") -> {pc, quality}
function parseChord(tok) {
  const m = /^([A-G])([#b]?)(.*)$/.exec(tok);
  if (!m) return null;
  let pc = NOTE_PC[m[1]];
  if (m[2] === '#') pc = (pc + 1) % 12;
  else if (m[2] === 'b') pc = (pc + 11) % 12;
  const rest = m[3].toLowerCase();
  let quality = 'maj';
  if (rest.includes('dim') || rest.includes('hdim') || rest.includes('°')) quality = 'dim';
  else if (rest.startsWith('min') || rest.startsWith('m') && !rest.startsWith('maj')) quality = 'min';
  else if (rest.startsWith('aug') || rest.startsWith('+')) quality = 'maj'; // aug ≈ tratamos como mayor
  return { pc, quality };
}

function toRoman(chordPc, tonicPc, quality) {
  const iv = ((chordPc - tonicPc) % 12 + 12) % 12;
  let base = DEGREE[iv];
  if (quality === 'min') return base.replace(/^([#b]?)([IVX]+)/, (s, acc, n) => acc + n.toLowerCase());
  if (quality === 'dim') return base.replace(/^([#b]?)([IVX]+)/, (s, acc, n) => acc + n.toLowerCase()) + '_dim';
  return base; // mayor = mayúsculas
}

// Estima (tonicPc, mode) por correlación con perfiles Krumhansl sobre histograma de raíces.
function estimateKey(chordPcs) {
  const hist = new Array(12).fill(0);
  for (const pc of chordPcs) hist[pc] += 1;
  let best = { score: -Infinity, tonic: 0 };
  for (let t = 0; t < 12; t += 1) {
    let sMaj = 0, sMin = 0;
    for (let i = 0; i < 12; i += 1) {
      sMaj += hist[(t + i) % 12] * KRUMHANSL_MAJ[i];
      sMin += hist[(t + i) % 12] * KRUMHANSL_MIN[i];
    }
    if (sMaj > best.score) best = { score: sMaj, tonic: t, mode: 'maj' };
    if (sMin > best.score) best = { score: sMin, tonic: t, mode: 'min' };
  }
  return best;
}

function fingerprint(prog) { return prog.join('>'); }

function main() {
  if (!fs.existsSync(CSV)) { console.error('No existe CSV:', CSV); process.exit(1); }
  const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));
  const targets = [
    'funk', 'reggae', 'soul', 'punk', 'metal', 'hiphop', 'blues', 'latin', 'salsa', 'bossanova', 'afrobeats',
    // Electrónica + ska (antes vivían con ~20 semillas teóricas; ska iba mezclado en reggae)
    'psytrance', 'trance', 'deephouse', 'techhouse', 'techno', 'dubstep', 'drumandbass',
    'ambient', 'chillout', 'synthwave', 'house', 'ska',
  ];
  const seen = {}, added = {}, before = {};
  for (const t of targets) {
    corpus.genres[t] = corpus.genres[t] || [];
    seen[t] = new Set(corpus.genres[t].map(fingerprint));
    added[t] = 0; before[t] = corpus.genres[t].length;
  }

  const raw = fs.readFileSync(CSV, 'utf8');
  // CSV simple por líneas: el campo chords puede tener comas? No (espacios). Pero genres sí.
  // Usamos parser de comillas básico.
  const lines = raw.split('\n');
  const header = lines[0].split(',');
  const idxChords = header.indexOf('chords');
  const idxGenres = header.indexOf('genres');
  const idxMain = header.indexOf('main_genre');

  function splitCsvLine(line) {
    const out = []; let cur = ''; let q = false;
    for (let i = 0; i < line.length; i += 1) {
      const c = line[i];
      if (c === '"') q = !q;
      else if (c === ',' && !q) { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out;
  }

  let processed = 0;
  for (let li = 1; li < lines.length; li += 1) {
    if (!lines[li]) continue;
    const cols = splitCsvLine(lines[li]);
    const genre = mapGenre(cols[idxMain], cols[idxGenres]);
    if (!genre || !targets.includes(genre)) continue;
    if (corpus.genres[genre].length >= CAP) continue; // tope sobre TOTAL → re-ejecutable sin duplicar
    const chordsRaw = cols[idxChords];
    if (!chordsRaw) continue;
    processed += 1;

    // Partir por secciones (<verse_1> ...). Cada sección = una progresión candidata.
    const sections = chordsRaw.split(/<[^>]+>/).map((s) => s.trim()).filter(Boolean);
    // Tónica estimada con TODOS los acordes de la canción (más estable).
    const allParsed = chordsRaw.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).map(parseChord).filter(Boolean);
    if (allParsed.length < 4) continue;
    const key = estimateKey(allParsed.map((c) => c.pc));

    for (const sec of sections) {
      if (corpus.genres[genre].length >= CAP) break;
      const toks = sec.split(/\s+/).map(parseChord).filter(Boolean);
      if (toks.length < 2) continue;
      // colapsar repeticiones consecutivas; cap a 16
      const roman = [];
      let prev = null;
      for (const c of toks) {
        const r = toRoman(c.pc, key.tonic, c.quality);
        if (r !== prev) roman.push(r);
        prev = r;
        if (roman.length >= 16) break;
      }
      if (roman.length < 2) continue;
      const fp = fingerprint(roman);
      if (seen[genre].has(fp)) continue;
      seen[genre].add(fp);
      corpus.genres[genre].push(roman);
      added[genre] += 1;
    }
  }

  fs.writeFileSync(CORPUS_PATH, JSON.stringify(corpus));
  console.log(`[chordonomicon] canciones objetivo procesadas: ${processed}`);
  for (const t of targets) console.log(`  ${t.padEnd(10)} ${before[t]} -> ${corpus.genres[t].length}  (+${added[t]})`);
}
main();
