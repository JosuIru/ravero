#!/usr/bin/env node
/**
 * Amplía la cobertura del corpus de BAJO a todos los géneros con semilla teórica
 * idiomática (igual idea que canonical-genre-chords.js para acordes).
 *
 * Problema: bass-corpus.json solo aprende de la voz de bajo de Bach → cubre solo
 * ambient/dark/blues/lofi. Los otros ~31 géneros no tienen bajo aprendido y caen
 * a un fallback genérico, así que no suenan a lo suyo. No hay dataset CC limpio
 * de basslines por género, así que aquí sembramos frases canónicas diseñadas a
 * mano, idiomáticas por género.
 *
 * Formato (idéntico al que produce jsb-bass.js y consume el entrenador):
 *   genres[<genero>][<acordeRomano>] = [ ["1:4","5:4","6:4","5:4"], ... ]
 *   token = grado(relativo a la TÓNICA):duración_en_pasos  ·  16 pasos/compás
 * Cada frase suma 16 pasos (un compás). El sampler cae a I/i si falta el acorde.
 *
 * Idempotente: deduplica por fingerprint, re-ejecutar no duplica.
 * Salida: actualiza assets/training/bass-corpus.json (reentrenar: npm run train:bass).
 *
 * Uso:  node scripts/ingest/canonical-genre-bass.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const CORPUS_PATH = path.join(REPO_ROOT, 'assets/training/bass-corpus.json');

// Grados que el sampler sabe renderizar (DEGREE_SEMI en bass-ngram-sampler.js).
const ALLOWED_DEGREES = new Set([
  '1', '2', '3', '4', '5', '6', '7',
  'b2', 'b3', 'b5', 'b6', 'b7', 'b9', '#4', '#5', '#1',
]);

const STEPS_PER_BAR = 16;

// Roman → grado de la tónica (token de raíz del acorde) para pedales de raíz.
const ROMAN_TO_ROOT_DEGREE = {
  I: '1', i: '1',
  bII: 'b2', II: '2', ii: '2',
  bIII: 'b3', III: '3', iii: '3',
  IV: '4', iv: '4', '#IV': '#4', '#iv': '#4',
  V: '5', v: '5',
  bVI: 'b6', VI: '6', vi: '6',
  bVII: 'b7', VII: '7', vii: '7',
};

// Cada idioma define: las frases ricas de la TÓNICA (firma del género), bajo qué
// símbolos de acorde tónico colgarlas, los acordes comunes que también poblamos
// (con pedal de raíz para seguir la progresión) y el "esqueleto" rítmico de ese
// pedal (suma 16). La identidad del género vive sobre todo en el RITMO + colores.
const IDIOMS = {
  fourOnFloor: { // house, deephouse, techhouse, trance, goa, techno
    tonicChords: ['i', 'I'],
    phrases: [
      ['1:2', '1:2', '1:2', '1:2', '1:2', '1:2', '1:2', '1:2'], // 8ths motoras
      ['1:4', '5:4', '1:4', '5:4'],                              // raíz-quinta
      ['1:2', '1:2', '5:2', '1:2', '1:2', '1:2', 'b7:2', '1:2'],
      ['1:4', '1:2', '5:2', '1:4', '1:2', '5:2'],
      ['1:8', '5:4', 'b7:4'],
    ],
    extraChords: ['iv', 'v', 'bVI', 'bVII', 'IV', 'V', 'vi'],
    skeleton: [2, 2, 2, 2, 2, 2, 2, 2],
  },
  hardElectronic: { // hardtechno, hardcore, industrial, acid, psytrance
    tonicChords: ['i'],
    phrases: [
      ['1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1'], // rumble 16th
      ['1:2', '1:2', '1:2', '1:2', 'b2:2', '1:2', '1:2', '1:2'], // color frigio
      ['1:4', 'b2:4', '1:4', 'b2:4'],
      ['1:8', '1:4', 'b6:4'],
      ['1:2', '1:2', 'b7:2', '1:2', '1:2', '1:2', 'b6:2', '1:2'],
    ],
    extraChords: ['iv', 'v', 'bVI', 'bVII', 'bII'],
    skeleton: [1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 2],
  },
  rockFamily: { // rock, hardrock, pop
    tonicChords: ['I', 'i'],
    phrases: [
      ['1:4', '1:4', '5:4', '5:4'],
      ['1:2', '1:2', '1:2', '1:2', '5:2', '5:2', '5:2', '5:2'],
      ['1:4', '5:2', '6:2', '5:4', '4:4'],
      ['1:8', '5:4', '4:4'],
      ['1:4', '1:4', '6:4', '5:4'],
    ],
    extraChords: ['IV', 'V', 'vi', 'ii', 'bVII'],
    skeleton: [2, 2, 2, 2, 2, 2, 2, 2],
  },
  metalPunk: { // metal, punk, drill
    tonicChords: ['i'],
    phrases: [
      ['1:1', '1:1', '1:2', '1:1', '1:1', '1:2', '1:1', '1:1', '1:2', '1:1', '1:1', '1:2'], // gallop
      ['1:2', '1:2', '1:2', '1:2', '1:2', '1:2', 'b7:2', '1:2'],
      ['1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1', '1:1'], // chug
      ['1:4', '1:4', 'b6:4', 'b7:4'],
      ['1:2', '1:2', 'b3:2', '1:2', '1:2', '1:2', 'b2:2', '1:2'],
    ],
    extraChords: ['iv', 'v', 'bVI', 'bVII', 'bII'],
    skeleton: [1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 2],
  },
  bassMusic: { // dubstep, drumandbass, trap
    tonicChords: ['i', 'I'],
    phrases: [
      ['1:8', '1:4', 'b7:4'],
      ['1:12', 'b7:4'],
      ['1:16'],
      ['1:8', 'b3:4', '4:4'],
      ['1:2', '1:2', '1:4', '5:2', '1:2', '1:4'], // rolling dnb
    ],
    extraChords: ['iv', 'v', 'bVI', 'bVII'],
    skeleton: [8, 8],
  },
  hiphop: { // hiphop, reggaeton-no (reggaeton va a funk)
    tonicChords: ['i', 'I'],
    phrases: [
      ['1:8', '1:4', '5:4'],
      ['1:12', 'b7:4'],
      ['1:4', '1:4', 'b3:4', '4:4'],
      ['1:8', '5:4', '1:4'],
      ['1:16'],
    ],
    extraChords: ['iv', 'v', 'bVI', 'bVII', 'IV', 'V'],
    skeleton: [8, 8],
  },
  funk: { // funk, afrobeats, reggaeton
    tonicChords: ['i', 'I'],
    phrases: [
      ['1:1', '1:1', '1:2', 'b7:2', '1:2', '5:2', '1:2', '1:2', '1:2'],
      ['1:4', '5:2', '1:2', 'b7:2', '1:2', '4:2', '1:2'],
      ['1:3', '1:1', '5:2', '1:2', 'b7:2', '1:2', '1:2', '1:2'],
      ['1:2', '1:1', 'b7:1', '1:2', '5:2', '1:2', 'b3:2', '1:4'],
      ['1:2', '5:2', 'b7:2', '5:2', '1:2', '5:2', 'b7:2', '5:2'],
      ['1:2', 'b3:2', '4:2', '5:2', 'b7:2', '5:2', '4:2', 'b3:2'], // run pentatónico
      ['1:1', '1:1', '5:2', '1:2', 'b7:2', '4:2', '1:6'],
      ['1:4', 'b7:2', '1:2', '5:2', '1:2', '4:2', '1:2'],
    ],
    extraChords: ['iv', 'v', 'bVII', 'IV', 'V', 'ii', 'vi'],
    skeleton: [3, 1, 2, 2, 3, 1, 4],
  },
  // FUSION — el bajo de una banda electro-funk experimental (2026-08-30). No tenía corpus
  // NI backoff, así que `samplePhrase` devolvía null en todas sus canciones y el bajo
  // quedaba solo en manos del generador procedural: la misma línea, cara tras cara, que es
  // lo que el usuario oía ("mismas melodías en todos los géneros… muy genéricas y a lo
  // suyo"). Su idioma está entre el funk y la máquina: la nota repetida que empuja, el
  // salto de octava, la b7 como reposo y —esto es lo que lo separa del funk clásico— el
  // hueco: en un tema de big beat el bajo calla medio compás para que entre el break.
  fusionBanda: {
    tonicChords: ['i', 'I'],
    phrases: [
      ['1:2', '1:1', 'b7:1', '1:2', '5:2', '1:4', '1:4'],                 // empuje y reposo
      ['1:1', '1:1', '1:2', '5:2', 'b7:2', '5:2', '1:2', '1:4'],           // el pulso del club con respuesta
      ['1:4', '1:4', 'b3:2', '1:2', 'b7:4'],                              // dos anclas y la caída
      ['1:2', '5:2', '1:2', '5:2', '1:2', 'b7:2', '5:2', '1:2'],          // vaivén raíz-quinta (french electro; la octava la pone el generador)
      ['1:1', 'b3:1', '4:1', '5:1', 'b7:2', '5:2', '4:2', '1:6'],         // run que sube y se posa
      ['1:2', '1:6', '5:2', '1:6'],                                       // el HUECO del big beat
      ['1:1', '1:1', '4:2', '1:2', '1:1', '1:1', 'b7:2', '1:2', '1:4'],    // sincopada de banda
      ['1:8', 'b7:4', '5:4'],                                             // sostenida: deja hablar arriba
    ],
    extraChords: ['iv', 'v', 'bVII', 'IV', 'V', 'ii', 'vi'],
    skeleton: [3, 1, 2, 2, 3, 1, 4],
  },
  reggaeSka: { // reggae, ska
    tonicChords: ['I', 'i'],
    phrases: [
      ['1:8', '5:4', '1:4'],          // one-drop-ish
      ['1:4', '1:4', '5:4', '1:4'],
      ['1:8', 'b3:4', '4:4'],
      ['1:2', '5:2', '1:2', '5:2', '1:2', '5:2', '1:2', '5:2'], // ska bouncy
      ['1:4', '5:4', '6:4', '5:4'],
    ],
    extraChords: ['IV', 'V', 'vi', 'ii', 'iv', 'v'],
    skeleton: [4, 4, 4, 4],
  },
  synthArp: { // synthwave, chillout
    tonicChords: ['i', 'I'],
    phrases: [
      ['1:2', '5:2', '1:2', '5:2', '1:2', '5:2', '1:2', '5:2'], // raíz-quinta 8ths
      ['1:4', '5:4', '6:4', '5:4'],
      ['1:8', '5:4', '6:4'],
      ['1:4', '5:4', 'b7:4', '5:4'],
      ['1:8', '5:8'],
      ['1:2', '5:2', 'b7:2', '5:2', '1:2', '5:2', 'b7:2', '5:2'], // arp raíz-5-b7
      ['1:4', '5:2', '1:2', '5:4', 'b7:4'],
      ['1:2', '5:2', '1:2', 'b7:2', '5:2', '1:2', '5:2', '1:2'],
    ],
    extraChords: ['iv', 'v', 'bVI', 'bVII', 'IV', 'V', 'vi'],
    skeleton: [2, 2, 2, 2, 2, 2, 2, 2],
  },
  jazz: { // jazz (walking) — complementa el backoff a lofi
    tonicChords: ['I', 'i'],
    phrases: [
      ['1:4', '3:4', '5:4', '6:4'],
      ['1:4', '2:4', 'b3:4', '3:4'], // approach cromático
      ['1:4', '5:4', '6:4', 'b7:4'],
      ['1:4', '7:4', '6:4', '5:4'],  // descendente
      ['1:4', '3:4', '5:4', '#5:4'], // approach a 6
    ],
    extraChords: ['ii', 'V', 'vi', 'IV', 'iii', 'VI', 'iv', 'v'],
    skeleton: [4, 4, 4, 4],
  },
  arabic: { // arabic (Hijaz/frigio dominante: b2 característica)
    tonicChords: ['i', 'I'],
    phrases: [
      ['1:8', 'b2:2', '1:2', 'b2:2', '1:2'],
      ['1:16'],                       // drone
      ['1:4', 'b2:4', '1:4', 'b7:4'],
      ['1:8', 'b2:4', '1:4'],
      ['1:2', '1:2', 'b2:2', '1:2', '1:2', '1:2', 'b7:2', '1:2'],
      ['1:4', 'b2:2', '1:2', 'b7:4', '1:4'],
      ['1:6', 'b2:2', '1:4', 'b7:4'],
      ['1:2', '1:2', 'b2:4', '1:2', '1:2', 'b7:4'],
    ],
    extraChords: ['bII', 'iv', 'v', 'bVI', 'bVII'],
    skeleton: [8, 8],
  },
  celtic: { // folk atlántico: BORDÓN de gaita — pedal tónica-quinta sostenido
    tonicChords: ['i', 'I'],
    phrases: [
      ['1:16'],                                                   // drone puro (bordón continuo)
      ['1:8', '5:8'],                                             // tónica → quinta (los dos bordones de la gaita)
      ['1:4', '5:4', '1:4', '5:4'],                              // alternancia tónica-quinta
      ['1:8', '1:4', '5:4'],
      ['1:2', '5:2', '1:2', '5:2', '1:2', '5:2', '1:2', '5:2'],  // pulso de bordón
      ['1:4', '1:4', '5:4', '1:4'],
    ],
    extraChords: ['bVII', 'IV', 'v', 'bVI', 'vi'],
    skeleton: [4, 4, 4, 4],
  },
  pop: { // pop, mixed (genérico mayor)
    tonicChords: ['I', 'i'],
    phrases: [
      ['1:4', '1:4', '5:4', '5:4'],
      ['1:4', '5:4', '6:4', '4:4'],
      ['1:8', '5:4', '4:4'],
      ['1:2', '1:2', '5:2', '5:2', '6:2', '6:2', '4:2', '4:2'],
      ['1:4', '6:4', '4:4', '5:4'],
      ['1:4', '5:4', '6:2', '5:2', '4:4'],
      ['1:8', '6:4', '5:4'],
      ['1:4', '5:4', '4:4', '5:4'],
    ],
    extraChords: ['IV', 'V', 'vi', 'ii'],
    skeleton: [4, 4, 4, 4],
  },
};

// Asignación género → idioma. Los 4 con datos reales (ambient/dark/blues/lofi)
// también reciben semilla canónica (complementa, no pisa; dedup evita choques).
const GENRE_TO_IDIOM = {
  house: 'fourOnFloor', deephouse: 'fourOnFloor', techhouse: 'fourOnFloor',
  trance: 'fourOnFloor', goa: 'fourOnFloor', techno: 'fourOnFloor',
  hardtechno: 'hardElectronic', hardcore: 'hardElectronic', industrial: 'hardElectronic',
  acid: 'hardElectronic', psytrance: 'hardElectronic',
  rock: 'rockFamily', hardrock: 'rockFamily', pop: 'pop', mixed: 'pop',
  metal: 'metalPunk', punk: 'metalPunk', drill: 'metalPunk',
  dubstep: 'bassMusic', drumandbass: 'bassMusic', trap: 'bassMusic',
  hiphop: 'hiphop',
  funk: 'funk', afrobeats: 'funk', reggaeton: 'funk',
  reggae: 'reggaeSka', ska: 'reggaeSka',
  synthwave: 'synthArp', chillout: 'synthArp',
  fusion: 'fusionBanda',
  // jazz se EXCLUYE a propósito: ya usa el walking de Bach (backoff a lofi en el
  // sampler), más rico y verificado (ver memoria jazz-authenticity). Su 'jazz'
  // canónico (idioma IDIOMS.jazz) queda disponible por si en el futuro se quiere
  // enrutar, pero no se siembra para no perder variedad.
  arabic: 'arabic',
  celtic: 'celtic',
};

function phraseStepSum(phrase) {
  return phrase.reduce((sum, token) => sum + (Number(token.split(':')[1]) || 0), 0);
}

function tokenDegreeValid(token) {
  const [degree, durationStr] = token.split(':');
  const duration = Number(durationStr);
  return ALLOWED_DEGREES.has(degree) && Number.isInteger(duration) && duration > 0;
}

// Pedal de raíz del acorde con el ritmo del género (para acordes no tónicos).
function buildRootPedalPhrase(rootDegree, skeleton) {
  return skeleton.map((duration) => `${rootDegree}:${duration}`);
}

// Variantes del bajo: SOLO rítmicas (dividir notas largas del mismo grado) → más
// variedad de ritmo sin retrógrado (en el bajo la raíz debe caer en el tiempo 1, así
// que reordenar sería poco idiomático). Preservan la suma de 16 y el grado.
function splitBassNote(phrase, idx) {
  const parts = String(phrase[idx]).split(':');
  const deg = parts[0];
  const dur = Number(parts[1]);
  if (!Number.isInteger(dur) || dur < 2) return null;
  const a = Math.floor(dur / 2);
  return [...phrase.slice(0, idx), `${deg}:${a}`, `${deg}:${dur - a}`, ...phrase.slice(idx + 1)];
}
function bassPhraseVariants(phrase) {
  const out = [phrase.slice()];
  const seen = new Set([phrase.join('-')]);
  const add = (v) => { if (v) { const fp = v.join('-'); if (!seen.has(fp)) { seen.add(fp); out.push(v); } } };
  let longestIdx = 0, longestDur = 0;
  phrase.forEach((t, i) => { const d = Number(String(t).split(':')[1]) || 0; if (d > longestDur) { longestDur = d; longestIdx = i; } });
  add(splitBassNote(phrase, longestIdx)); // dividir la nota más larga
  add(splitBassNote(phrase, 0));          // dividir la primera (otro ritmo)
  return out;
}

function main() {
  const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));
  if (!corpus.genres || typeof corpus.genres !== 'object') {
    throw new Error('Formato inesperado: falta corpus.genres');
  }

  const report = {};
  let totalAdded = 0;
  let totalSkipped = 0;

  for (const [genre, idiomKey] of Object.entries(GENRE_TO_IDIOM)) {
    const idiom = IDIOMS[idiomKey];
    if (!idiom) { console.error(`[canonical-bass] Idioma desconocido para ${genre}: ${idiomKey}`); continue; }
    if (!corpus.genres[genre] || typeof corpus.genres[genre] !== 'object') corpus.genres[genre] = {};
    const genreBucket = corpus.genres[genre];

    let addedForGenre = 0;

    // 1) Frases ricas de la tónica bajo cada símbolo de acorde tónico.
    for (const tonicChord of idiom.tonicChords) {
      if (!Array.isArray(genreBucket[tonicChord])) genreBucket[tonicChord] = [];
      const fingerprints = new Set(genreBucket[tonicChord].map((phrase) => phrase.join('-')));
      for (const seedPhrase of idiom.phrases) {
        for (const phrase of bassPhraseVariants(seedPhrase)) {
          const invalid = phrase.find((token) => !tokenDegreeValid(token));
          if (invalid) { console.error(`[canonical-bass] Token inválido en ${genre}/${tonicChord}: ${invalid} — omitido`); totalSkipped += 1; continue; }
          const sum = phraseStepSum(phrase);
          if (sum !== STEPS_PER_BAR) console.warn(`[canonical-bass] Aviso ${genre}/${tonicChord}: frase suma ${sum}≠16 (el sampler la normaliza)`);
          const fingerprint = phrase.join('-');
          if (fingerprints.has(fingerprint)) continue;
          fingerprints.add(fingerprint);
          genreBucket[tonicChord].push(phrase.slice());
          addedForGenre += 1; totalAdded += 1;
        }
      }
    }

    // 2) Pedal de raíz (ritmo del género) en los acordes comunes → sigue la progresión.
    for (const chord of idiom.extraChords) {
      const rootDegree = ROMAN_TO_ROOT_DEGREE[chord];
      if (!rootDegree || !ALLOWED_DEGREES.has(rootDegree)) continue;
      if (!Array.isArray(genreBucket[chord])) genreBucket[chord] = [];
      const fingerprints = new Set(genreBucket[chord].map((phrase) => phrase.join('-')));
      const phrase = buildRootPedalPhrase(rootDegree, idiom.skeleton);
      const fingerprint = phrase.join('-');
      if (!fingerprints.has(fingerprint)) {
        fingerprints.add(fingerprint);
        genreBucket[chord].push(phrase);
        addedForGenre += 1; totalAdded += 1;
      }
    }

    report[genre] = `${Object.keys(genreBucket).length} acordes (+${addedForGenre} frases)`;
  }

  // Actualizar _meta: registrar la siembra canónica y ampliar targetGenres.
  if (corpus._meta) {
    const existingTargets = new Set(corpus._meta.targetGenres || []);
    for (const genre of Object.keys(GENRE_TO_IDIOM)) existingTargets.add(genre);
    corpus._meta.targetGenres = Array.from(existingTargets).sort();
    corpus._meta.canonicalBassSeed = {
      description: 'Basslines canónicas idiomáticas por género (semilla teórica) añadidas por canonical-genre-bass.js',
      genres: Object.keys(GENRE_TO_IDIOM).length,
    };
  }

  fs.writeFileSync(CORPUS_PATH, JSON.stringify(corpus));
  console.log('[canonical-bass] Frases de bajo por género (acordes poblados / añadidas):');
  for (const genre of Object.keys(report)) console.log(`  ${genre.padEnd(13)} ${report[genre]}`);
  console.log(`[canonical-bass] Total frases añadidas: ${totalAdded}, omitidas (inválidas): ${totalSkipped}.`);
  console.log(`[canonical-bass] Corpus: ${CORPUS_PATH} — reentrena con: npm run train:bass`);
}

main();
