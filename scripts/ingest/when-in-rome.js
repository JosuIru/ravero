#!/usr/bin/env node
/**
 * Ingesta When-in-Rome (Mark Gotham et al.) → progresiones para chord-corpus.
 *
 * Fuente: meta-corpus de análisis armónico FUNCIONAL en formato RomanText
 *   (archivos analysis.txt / *.rntxt). CC BY-SA 4.0 lo propio del repositorio (comprobado el 2026-12-26):
 *   lo que salga de aquí arrastra esa licencia; cada análisis de fuera lleva la de su origen.
 *   Repo: https://github.com/MarkGotham/When-in-Rome
 *   Clonar/descargar a data-raw/when-in-rome/ (el extractor lo recorre recursivo).
 *
 * Por qué: ambient y dark están casi vacíos (semilla teórica, ~16 progresiones).
 *   Esto los enriquece con armonía clásica REAL. Enrutado por MODO de la tónica:
 *   piezas en mayor → ambient (luminoso), en menor → dark.
 *
 * Flujo:
 *   1. Recorre data-raw/when-in-rome buscando analysis.txt / *.rntxt
 *      (omite *_DT.txt: análisis alternativo del mismo tema → evita casi-duplicados).
 *   2. Parsea RomanText: segmenta por área de tonalidad (cada `Key:` reinicia una
 *      secuencia, porque los grados romanos son relativos a la tónica local).
 *   3. Normaliza cada numeral al vocab simple del corpus (quita inversiones,
 *      séptimas y calidad; DESCARTA tonicizaciones V/x y sextas aumentadas It/Fr/Ger).
 *   4. Trocea cada segmento en progresiones de `--chunk` acordes y emite, por modo,
 *      assets/training/ingested/wir-chords-{major,minor}.json (formato merge-into-corpus).
 *
 * Merge:  node scripts/ingest/merge-into-corpus.js --source assets/training/ingested/wir-chords-major.json
 *         node scripts/ingest/merge-into-corpus.js --source assets/training/ingested/wir-chords-minor.json
 *         npm run train:chord
 *
 * Uso:  node scripts/ingest/when-in-rome.js [--dir data-raw/when-in-rome]
 *         [--major-genre ambient] [--minor-genre dark]
 *         [--chunk 8] [--min-length 3] [--cap 4000] [--seed 42]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_DIR = 'data-raw/when-in-rome';
const OUT_DIR = path.join(REPO_ROOT, 'assets/training/ingested');
const SOURCE_LABEL = 'When-in-Rome meta-corpus (Mark Gotham et al.), CC BY 4.0';

// Vocab válido de salida (subconjunto del que ya usa chord-corpus). Garantiza
// compatibilidad; el merge luego normaliza variantes (p.ej. bvi → bVI).
const VALID_TOKEN = /^(b|#)?(I|II|III|IV|V|VI|VII|i|ii|iii|iv|v|vi|vii)$/;

function parseArgs(argv) {
  const args = {
    dir: null, majorGenre: 'ambient', minorGenre: 'dark',
    chunk: 8, minLength: 3, cap: 4000, seed: 42,
  };
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--dir') args.dir = argv[++i];
    else if (key === '--major-genre') args.majorGenre = argv[++i];
    else if (key === '--minor-genre') args.minorGenre = argv[++i];
    else if (key === '--chunk') args.chunk = parseInt(argv[++i], 10) || 8;
    else if (key === '--min-length') args.minLength = parseInt(argv[++i], 10) || 3;
    else if (key === '--cap') args.cap = parseInt(argv[++i], 10) || 4000;
    else if (key === '--seed') args.seed = parseInt(argv[++i], 10) || 42;
  }
  return args;
}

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

// Recorre recursivamente buscando análisis RomanText (omite los _DT alternativos).
function findAnalysisFiles(rootDir) {
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      const isPrimaryTxt = entry.name === 'analysis.txt';
      const isRntxt = entry.name.toLowerCase().endsWith('.rntxt');
      if (isPrimaryTxt || isRntxt) found.push(full);
    }
  };
  walk(rootDir);
  return found;
}

// Normaliza un numeral RomanText al vocab del corpus, o null si hay que descartarlo.
function normalizeRoman(rawToken) {
  let token = rawToken.replace(/\[.*?\]/g, ''); // additions [add9], [no3]
  if (!token) return null;

  // Tonicización / dominante secundaria: '/' seguido de un numeral (no de un
  // dígito). Distingue V7/IV (secundario → descartar) de ii6/5 (figura → conservar).
  if (/\/(b|#|-)?[ivIV]/.test(token)) return null;

  // Casos especiales con prefijo.
  if (/^Cad/.test(token)) return 'I';      // cadencial 6/4 ≈ tónica en root
  if (/^N/.test(token)) return 'bII';       // napolitano
  if (/^(It|Fr|Ger)/.test(token)) return null; // sextas aumentadas (cromáticas)

  token = token.replace(/\//g, '');  // figuras tipo 6/5, 4/3 (secundarios ya filtrados)
  token = token.replace(/[0-9]/g, ''); // figuras de inversión / séptimas
  token = token.replace(/[oø+()]/g, ''); // calidad dim/half-dim/aug y paréntesis

  const match = token.match(/^(#|b|-)?([IiVv]+)$/);
  if (!match) return null;
  const accidental = match[1] === '-' ? 'b' : (match[1] || '');
  const candidate = accidental + match[2];
  return VALID_TOKEN.test(candidate) ? candidate : null;
}

// Parsea un archivo RomanText → segmentos { mode, chords[] } (uno por área de tonalidad).
function parseRomanText(content) {
  const segments = [];
  let mode = 'major';
  let chords = [];
  const flush = () => { if (chords.length) segments.push({ mode, chords }); chords = []; };

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!/^m\d/.test(line)) continue;       // solo líneas de compás (m0, m1, ...)
    if (line.includes('=')) continue;        // repetición de compases (m5-6 = m3-4)
    if (/^m\d+var/.test(line)) continue;      // lectura alternativa (m11var1)

    const tokens = line.split(/\s+/).slice(1); // descarta la etiqueta de compás
    for (const token of tokens) {
      if (/^b\d/.test(token)) continue;        // marcador de beat (b3, b1.33)
      if (/^[|:]+$/.test(token)) continue;      // barras ||, :||, |
      if (token.endsWith(':')) {                // declaración de tonalidad
        const keyName = token.slice(0, -1);
        const newMode = /^[A-G]/.test(keyName) ? 'major' : 'minor'; // mayúscula = mayor
        flush();
        mode = newMode;
        continue;
      }
      const normalized = normalizeRoman(token);
      if (!normalized) continue;
      if (chords[chords.length - 1] !== normalized) chords.push(normalized); // colapsa repeticiones
    }
  }
  flush();
  return segments;
}

function main() {
  const args = parseArgs(process.argv);
  const rootDir = path.resolve(REPO_ROOT, args.dir || DEFAULT_DIR);
  if (!fs.existsSync(rootDir)) {
    console.error(`[wir] No existe ${rootDir}. Clona el repo:`);
    console.error('      git clone --depth 1 https://github.com/MarkGotham/When-in-Rome data-raw/when-in-rome');
    process.exit(1);
  }

  const files = findAnalysisFiles(rootDir);
  console.log(`[wir] Archivos de análisis: ${files.length}`);

  const progressionsByMode = { major: [], minor: [] };
  let filesUsed = 0;
  for (const file of files) {
    let content;
    try { content = fs.readFileSync(file, 'utf8'); } catch (e) { continue; }
    const segments = parseRomanText(content);
    let usedHere = false;
    for (const segment of segments) {
      for (let i = 0; i < segment.chords.length; i += args.chunk) {
        const chunk = segment.chords.slice(i, i + args.chunk);
        if (chunk.length >= args.minLength) { progressionsByMode[segment.mode].push(chunk); usedHere = true; }
      }
    }
    if (usedHere) filesUsed += 1;
  }

  const random = makeRandom(args.seed);
  const writeOut = (mode, genre) => {
    const all = progressionsByMode[mode];
    const sampled = shuffleSample(all, args.cap, random);
    const outPath = path.join(OUT_DIR, `wir-chords-${mode}.json`);
    const output = {
      genre,
      _meta: { source: SOURCE_LABEL, sourceDir: path.relative(REPO_ROOT, rootDir), mode, createdAt: new Date().toISOString() },
      progressions: sampled,
    };
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(output));
    console.log(`[wir] ${mode} → ${genre}: ${all.length} progresiones (${sampled.length} tras cap ${args.cap}) → ${path.relative(REPO_ROOT, outPath)}`);
  };

  writeOut('major', args.majorGenre);
  writeOut('minor', args.minorGenre);
  console.log(`[wir] Archivos usados: ${filesUsed}/${files.length}`);
}

main();
