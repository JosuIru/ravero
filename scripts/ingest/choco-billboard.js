#!/usr/bin/env node
/**
 * Ingesta ChoCo/Billboard → formato roman-numeral del chord-corpus.
 *
 * Fuente: https://github.com/smashub/choco (corpus Billboard, 890 canciones pop/rock de 1958-1991).
 * Licencia: los JAMS son anotaciones derivadas del corpus McGill Billboard.
 *   El corpus academico original es publico (expert-human annotated).
 *
 * Flujo:
 *   1. Descarga meta_extra.csv (key + artist por song_id).
 *   2. Descarga hasta LIMIT archivos JAMS (billboard_N.jams).
 *   3. Parsea cada JAMS: extrae chord annotations y key_mode.
 *   4. Convierte cada acorde absoluto (C:maj, G:min) a numero romano relativo al key.
 *   5. Colapsa repeticiones consecutivas y extrae ventanas de 8 acordes.
 *   6. Emite assets/training/ingested/choco-billboard.json.
 *
 * Uso:  node scripts/ingest/choco-billboard.js [--limit 100] [--genre pop]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

// Mapeo semitono → simbolo romano. Case = calidad (mayus=major, minus=minor).
// En modo MAYOR, la mapping es la que esperamos:
//   0:I, 2:ii, 4:iii, 5:IV, 7:V, 9:vi, 11:vii°
// Chords fuera de esta escala → prefijo b para diferenciar (bIII vs iii, etc).
const MAJOR_MODE_MAP = {
  0: { maj: 'I',   min: 'i',   dim: 'i_dim' },
  1: { maj: 'bII', min: 'bii', dim: 'bii_dim' },
  2: { maj: 'II',  min: 'ii',  dim: 'ii_dim' },
  3: { maj: 'bIII',min: 'iii', dim: 'iii_dim' },
  4: { maj: 'III', min: 'iii', dim: 'iii_dim' },
  5: { maj: 'IV',  min: 'iv',  dim: 'iv_dim' },
  6: { maj: '#IV', min: '#iv', dim: '#iv_dim' },
  7: { maj: 'V',   min: 'v',   dim: 'v_dim' },
  8: { maj: 'bVI', min: 'bvi', dim: 'bvi_dim' },
  9: { maj: 'VI',  min: 'vi',  dim: 'vi_dim' },
  10:{ maj: 'bVII',min: 'bvii',dim: 'bvii_dim' },
  11:{ maj: 'VII', min: 'vii', dim: 'vii_dim' }
};

// Para modo menor, III/VI/VII son las versiones diatonicas (flat desde major).
const MINOR_MODE_MAP = {
  0: { maj: 'I',   min: 'i',   dim: 'i_dim' },
  1: { maj: 'bII', min: 'bii', dim: 'bii_dim' },
  2: { maj: 'II',  min: 'ii',  dim: 'ii_dim' },
  3: { maj: 'III', min: 'iii', dim: 'iii_dim' },  // III en menor = diatonico
  4: { maj: '#III',min: '#iii',dim: '#iii_dim' },
  5: { maj: 'IV',  min: 'iv',  dim: 'iv_dim' },
  6: { maj: 'bV',  min: 'bv',  dim: 'bv_dim' },
  7: { maj: 'V',   min: 'v',   dim: 'v_dim' },
  8: { maj: 'VI',  min: 'vi',  dim: 'vi_dim' },   // VI en menor = diatonico
  9: { maj: '#VI', min: '#vi', dim: '#vi_dim' },
  10:{ maj: 'VII', min: 'vii', dim: 'vii_dim' },  // VII en menor = diatonico
  11:{ maj: '#VII',min: '#vii',dim: '#vii_dim' }
};

const ROOT_PITCH = {
  'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4,
  'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11
};

function parseArgs(argv) {
  const args = { limit: 100, genre: 'pop', partition: 'billboard', meta: null };
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--limit') { args.limit = parseInt(argv[++i], 10) || 100; continue; }
    if (key === '--genre') { args.genre = argv[++i] || 'pop'; continue; }
    if (key === '--partition') { args.partition = argv[++i] || 'billboard'; continue; }
    if (key === '--meta') { args.meta = argv[++i]; continue; }
  }
  return args;
}

function buildUrls(partition, metaOverride) {
  const base = `https://raw.githubusercontent.com/smashub/choco/main/partitions/${partition}/choco`;
  return {
    metaUrl: `${base}/${metaOverride || 'meta.csv'}`,
    jamsUrl: (id) => `${base}/jams/${partition}_${id}.jams`,
    outPath: path.join(REPO_ROOT, `assets/training/ingested/choco-${partition}.json`)
  };
}

function fetchText(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (response) => {
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`HTTP ${response.statusCode} fetching ${url}`));
        return;
      }
      let data = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { data += chunk; });
      response.on('end', () => resolve(data));
      response.on('error', reject);
    }).on('error', reject);
  });
}

function parseCSV(text) {
  const lines = text.trim().split('\n');
  const header = lines[0].split(',');
  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const columns = parseCSVLine(lines[i]);
    const row = Object.create(null);
    for (let j = 0; j < header.length; j += 1) row[header[j]] = columns[j];
    rows.push(row);
  }
  return rows;
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let insideQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') { insideQuotes = !insideQuotes; continue; }
    if (ch === ',' && !insideQuotes) { result.push(current); current = ''; continue; }
    current += ch;
  }
  result.push(current);
  return result;
}

// Parse chord string tipo "C:maj", "G:min", "B:dim", "C:maj7", "N", "X"
function parseChord(chordString) {
  if (!chordString || chordString === 'N' || chordString === 'X') return null;
  const colonIndex = chordString.indexOf(':');
  const rootPart = colonIndex === -1 ? chordString : chordString.slice(0, colonIndex);
  const qualityPart = colonIndex === -1 ? '' : chordString.slice(colonIndex + 1);

  const rootPitch = ROOT_PITCH[rootPart];
  if (rootPitch === undefined) return null;

  // Extraer calidad base (maj, min, dim, aug). Ignorar extensiones (7, 9, 11, 13, sus, etc).
  let quality = 'maj';
  const lowQuality = qualityPart.toLowerCase();
  if (lowQuality.startsWith('min')) quality = 'min';
  else if (lowQuality.startsWith('dim') || lowQuality.startsWith('hdim')) quality = 'dim';
  else if (lowQuality.startsWith('aug')) quality = 'maj'; // aproximacion
  else if (lowQuality.startsWith('sus')) quality = 'maj'; // aproximacion
  else if (lowQuality === '' || lowQuality.startsWith('maj') || /^\d/.test(lowQuality)) quality = 'maj';

  return { rootPitch, quality };
}

// Parse music21 leadsheet: "E-" (E flat), "Gm7" (G min), "F°" (F dim), "C/G" (inversion).
function parseChordM21(chordString) {
  if (!chordString || chordString === 'N' || chordString === 'X') return null;
  // Descartar inversiones: usar solo parte antes de "/".
  const primary = chordString.split('/')[0];
  // Root: [A-G] seguido opcionalmente de - (flat) o # (sharp).
  const match = /^([A-G])(-|#)?/.exec(primary);
  if (!match) return null;
  const rootLetter = match[1];
  const accidental = match[2] === '-' ? 'b' : (match[2] === '#' ? '#' : '');
  const rootName = rootLetter + accidental;
  const rootPitch = ROOT_PITCH[rootName];
  if (rootPitch === undefined) return null;

  // Resto del string define calidad.
  const quality = primary.slice(match[0].length).toLowerCase();
  let resolved = 'maj';
  if (quality.startsWith('m') && !quality.startsWith('maj')) resolved = 'min';
  else if (quality.startsWith('°') || quality.startsWith('o') || quality.startsWith('dim') || quality.startsWith('h')) resolved = 'dim';
  else if (quality.startsWith('aug') || quality.startsWith('+')) resolved = 'maj';
  else if (quality === '' || quality.startsWith('maj') || /^\d/.test(quality) || quality.startsWith('sus') || quality.startsWith('add')) resolved = 'maj';
  return { rootPitch, quality: resolved };
}

// Parse key m21 format: "E- major", "F# minor", "C major".
function parseKeyM21(keyString) {
  if (!keyString) return null;
  const match = /^([A-G])(-|#|b)?\s+(major|minor)/i.exec(keyString.trim());
  if (!match) return null;
  const rootLetter = match[1];
  const accidental = match[2] === '-' ? 'b' : (match[2] === '#' ? '#' : (match[2] === 'b' ? 'b' : ''));
  const rootName = rootLetter + accidental;
  const rootPitch = ROOT_PITCH[rootName];
  if (rootPitch === undefined) return null;
  return { rootPitch, mode: match[3].toLowerCase() };
}

// Parse roman chord string tipo "F:I64", "F:V7", "F:bVII" del namespace chord_roman.
// Extrae solo el roman numeral de la parte tras ':', descarta extensiones (6, 64, 7, 42...).
// Descarta secondary dominants (V/ii, etc) quedandose con la parte principal.
// Retorna directamente el simbolo roman (I, ii, bVII, etc), sin necesidad de key.
function parseChordRoman(chordString) {
  if (!chordString || chordString === 'N' || chordString === 'X') return null;
  const colonIndex = chordString.indexOf(':');
  if (colonIndex === -1) return null;
  const romanPart = chordString.slice(colonIndex + 1);
  // Descartar secondary dominants: usar solo la parte antes de "/".
  const primaryPart = romanPart.split('/')[0];
  // Match opcional flat/sharp + roman numerals (case-sensitive conservado para quality).
  const match = /^(b|#)?([ivxIVX]+)/.exec(primaryPart);
  if (!match) return null;
  return (match[1] || '') + match[2];
}

// Parse key_mode string tipo "C:major", "D:minor", o solo "C" (default major).
function parseKeyMode(keyString) {
  if (!keyString) return null;
  const colonIndex = keyString.indexOf(':');
  const rootPart = colonIndex === -1 ? keyString : keyString.slice(0, colonIndex);
  const modePart = colonIndex === -1 ? 'major' : keyString.slice(colonIndex + 1).toLowerCase();

  const rootPitch = ROOT_PITCH[rootPart];
  if (rootPitch === undefined) return null;
  return { rootPitch, mode: modePart.startsWith('min') ? 'minor' : 'major' };
}

function chordToRoman(chord, key) {
  const offset = ((chord.rootPitch - key.rootPitch) % 12 + 12) % 12;
  const map = key.mode === 'minor' ? MINOR_MODE_MAP : MAJOR_MODE_MAP;
  return map[offset][chord.quality];
}

function extractProgressionsFromChords(chordSequence, windowSize = 8, stepSize = 8) {
  // Colapsar repeticiones consecutivas.
  const collapsed = [];
  for (const chord of chordSequence) {
    if (collapsed.length === 0 || collapsed[collapsed.length - 1] !== chord) {
      collapsed.push(chord);
    }
  }
  const progressions = [];
  for (let start = 0; start + windowSize <= collapsed.length; start += stepSize) {
    progressions.push(collapsed.slice(start, start + windowSize));
  }
  return progressions;
}

async function ingestOneJams(id, songMeta, jamsUrl) {
  try {
    const jamsText = await fetchText(jamsUrl(id));
    const jams = JSON.parse(jamsText);
    const annotations = Array.isArray(jams.annotations) ? jams.annotations : [];

    // Detectar namespace disponible.
    const chordAnnotation = annotations.find((a) => a && a.namespace === 'chord');
    const chordRomanAnnotation = annotations.find((a) => a && a.namespace === 'chord_roman');
    const chordM21Annotation = annotations.find((a) => a && a.namespace === 'chord_m21_leadsheet');

    const chordSequence = [];

    if (chordRomanAnnotation && Array.isArray(chordRomanAnnotation.data)) {
      for (const entry of chordRomanAnnotation.data) {
        const roman = parseChordRoman(entry && entry.value);
        if (!roman) continue;
        chordSequence.push(roman);
      }
    } else if (chordM21Annotation && Array.isArray(chordM21Annotation.data)) {
      // music21 leadsheet: valores absolutos con notacion m21 (E- = E flat).
      const keyAnnotation = annotations.find((a) => a && (a.namespace === 'key_mode' || a.namespace === 'key'));
      let key = null;
      if (keyAnnotation && keyAnnotation.data && keyAnnotation.data.length > 0) {
        const firstKey = keyAnnotation.data[0];
        if (firstKey && typeof firstKey.value === 'string') {
          key = parseKeyM21(firstKey.value) || parseKeyMode(firstKey.value);
        }
      }
      if (!key) return null;
      for (const entry of chordM21Annotation.data) {
        const chord = parseChordM21(entry && entry.value);
        if (!chord) continue;
        chordSequence.push(chordToRoman(chord, key));
      }
    } else if (chordAnnotation && Array.isArray(chordAnnotation.data)) {
      // Formato chord: valores absolutos (C:maj), necesita key para convertir.
      const keyAnnotation = annotations.find((a) => a && (a.namespace === 'key_mode' || a.namespace === 'key'));
      let key = null;
      if (keyAnnotation && keyAnnotation.data && keyAnnotation.data.length > 0) {
        const firstKey = keyAnnotation.data[0];
        if (firstKey && typeof firstKey.value === 'string') key = parseKeyMode(firstKey.value);
      }
      if (!key && songMeta && songMeta.key) key = parseKeyMode(songMeta.key);
      if (!key) return null;
      for (const entry of chordAnnotation.data) {
        const chord = parseChord(entry && entry.value);
        if (!chord) continue;
        chordSequence.push(chordToRoman(chord, key));
      }
    } else {
      return null;
    }

    if (chordSequence.length < 8) return null;
    return extractProgressionsFromChords(chordSequence, 8, 8);
  } catch (error) {
    return null;
  }
}

async function main() {
  const args = parseArgs(process.argv);
  const { metaUrl, jamsUrl, outPath } = buildUrls(args.partition, args.meta);
  console.log(`[ingest] Partition: ${args.partition}`);
  console.log(`[ingest] Descargando ${args.meta || 'meta.csv'}...`);
  const metaText = await fetchText(metaUrl);
  const metaRows = parseCSV(metaText);
  console.log(`[ingest] ${metaRows.length} canciones en meta.`);

  const limit = Math.min(args.limit, metaRows.length);
  console.log(`[ingest] Descargando ${limit} JAMS...`);

  const songsById = Object.create(null);
  for (const row of metaRows) songsById[row.id] = row;

  const allProgressions = [];
  let processed = 0;
  let skipped = 0;
  let startTime = Date.now();

  // Procesar en paralelo en tandas de 10 para no saturar.
  const batchSize = 10;
  for (let start = 0; start < limit; start += batchSize) {
    const end = Math.min(start + batchSize, limit);
    const batch = [];
    for (let id = start; id < end; id += 1) {
      const meta = songsById[`${args.partition}_${id}`] || songsById[String(id)];
      batch.push(ingestOneJams(id, meta, jamsUrl));
    }
    const results = await Promise.all(batch);
    for (const progressions of results) {
      if (!progressions) { skipped += 1; continue; }
      allProgressions.push(...progressions);
      processed += 1;
    }
    if ((start + batchSize) % 50 === 0 || end === limit) {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(`  ${end}/${limit} — ok=${processed} skipped=${skipped} progresiones=${allProgressions.length} (${elapsed}s)`);
    }
  }

  // Deduplicar por fingerprint.
  const uniqueFingerprints = new Set();
  const uniqueProgressions = [];
  for (const progression of allProgressions) {
    const fingerprint = progression.join('-');
    if (uniqueFingerprints.has(fingerprint)) continue;
    uniqueFingerprints.add(fingerprint);
    uniqueProgressions.push(progression);
  }

  const output = {
    source: `ChoCo/${args.partition}`,
    url: 'https://github.com/smashub/choco',
    extractedAt: new Date().toISOString(),
    genre: args.genre,
    partition: args.partition,
    songsFetched: limit,
    songsProcessed: processed,
    rawProgressions: allProgressions.length,
    uniqueProgressions: uniqueProgressions.length,
    progressions: uniqueProgressions
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
  console.log(`\n[ingest] Output: ${outPath}`);
  console.log(`[ingest] ${uniqueProgressions.length} progresiones unicas extraidas de ${processed} canciones.`);
}

main().catch((error) => {
  console.error('[ingest] Error:', error.message);
  process.exit(1);
});
