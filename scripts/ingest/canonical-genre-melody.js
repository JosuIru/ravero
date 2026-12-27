#!/usr/bin/env node
/**
 * Amplía la cobertura del corpus de MELODÍA a todos los géneros con semilla
 * teórica idiomática (misma idea que canonical-genre-bass.js / canonical-genre-chords.js).
 *
 * Problema: melody-corpus.json solo tiene melodía aprendida de datasets para 13
 * géneros (pop/rock/metal/punk/reggae/ska/blues/house/trance/trap/lofi/ambient/dark).
 * Los otros ~22 caían a MELODY_GENRE_BACKOFF (melody-ngram-sampler.js) → tomaban
 * prestada la melodía de un género cercano (p.ej. todo lo house→pop, techno→dark),
 * sin identidad melódica propia. No hay dataset CC de leads idiomáticos por género,
 * así que aquí sembramos frases canónicas diseñadas a mano.
 *
 * Enfoque MODAL/ESCALAR: en electrónica/funk/pop la melodía se mueve por la escala
 * mientras los acordes cambian debajo. Por eso las mismas frases (en grados de la
 * TÓNICA de la escala) se siembran bajo TODOS los acordes comunes del género —
 * correcto para música escalar. Jazz se EXCLUYE a propósito: tiene JazzMelodyGenerator
 * dedicado + backoff a lofi (melodía de chord-tones, que esta siembra escalar no da).
 *
 * Formato (idéntico al que produce melody-ngram.js y consume el sampler):
 *   genres[<genero>][<acordeRomano>] = [ ["1:2","3:2","5:4",...], ... ]
 *   token = grado(relativo a la TÓNICA de la escala):duración_en_pasos · 16 pasos/compás
 * Cada frase suma 16 pasos (un compás). El sampler la normaliza si no.
 *
 * Idempotente: deduplica por fingerprint, re-ejecutar no duplica.
 * Salida: actualiza assets/training/melody-corpus.json (reentrenar: npm run train:melody).
 *
 * Uso:  node scripts/ingest/canonical-genre-melody.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const CORPUS_PATH = path.join(REPO_ROOT, 'assets/training/melody-corpus.json');

// Grados que el sampler de melodía sabe renderizar (SCALE_DEGREE_SEMITONES en
// src/config/melody-ngram-sampler.js). Cualquier otro se omite con aviso.
const ALLOWED_DEGREES = new Set([
  '1', '2', '3', '4', '5', '6', '7',
  'b2', 'b3', 'b5', 'b6', 'b7', 'b9', '#4', '#5', '#9',
]);

const STEPS_PER_BAR = 16;

// Cada idioma define las frases melódicas (contorno por la escala, en grados de la
// tónica) y los acordes bajo los que se siembran. La identidad melódica del género
// vive en el contorno + colores de escala (b2 frigio, b3/b7 menor/dórico, #4 lidio…).
const IDIOMS = {
  // house, deephouse, techhouse, techno: stabs/riffs sintéticos, escala menor con
  // color dórico (6 natural) y séptima menor; notas sostenidas que loopean.
  housetechno: {
    chords: ['i', 'I', 'iv', 'v', 'bVI', 'bVII', 'IV', 'V', 'vi', 'bIII'],
    phrases: [
      ['1:4', 'b3:4', '5:4', 'b3:4'],
      ['5:4', 'b7:2', '5:2', '4:4', 'b3:4'],
      ['1:2', '1:2', 'b3:2', '5:2', '4:2', 'b3:2', '1:2', 'b7:2'],
      ['5:8', '4:4', 'b3:4'],
      ['1:4', '5:4', 'b7:4', '5:4'],
      ['b3:2', '4:2', '5:2', 'b7:2', '5:2', '4:2', 'b3:2', '1:2'],
    ],
  },
  // trance, goa, psytrance: leads agudos con saltos de quinta/octava, frases largas
  // y sostenidas, mayor brillante con sensible (7).
  tranceLead: {
    chords: ['i', 'I', 'iv', 'v', 'bVI', 'bVII', 'IV', 'V', 'vi', 'ii'],
    phrases: [
      ['5:4', '1:4', '5:4', '6:4'],
      ['1:2', '5:2', '1:4', '7:2', '5:2', '6:4'],
      ['5:8', '6:4', '5:4'],
      ['1:4', '3:4', '5:4', '6:4'],
      ['6:2', '5:2', '3:2', '5:2', '6:2', '5:2', '3:2', '1:2'],
      ['1:8', '5:4', '6:4'],
    ],
  },
  // acid, hardtechno, hardcore, industrial, gabber: líneas frigias/menor con b2
  // característica, repetitivas y mecánicas, registro grave-medio.
  acidHard: {
    chords: ['i', 'iv', 'v', 'bII', 'bVI', 'bVII'],
    phrases: [
      ['1:2', 'b2:2', '1:2', 'b3:2', '1:2', 'b2:2', '1:2', 'b7:2'],
      ['1:4', 'b3:4', 'b2:4', '1:4'],
      ['1:2', '1:2', 'b3:2', '4:2', 'b5:2', '4:2', 'b3:2', '1:2'],
      ['b3:4', '1:4', 'b2:4', '1:4'],
      ['1:1', 'b2:1', 'b3:2', '1:1', 'b2:1', 'b3:2', '4:2', 'b3:2', '1:4'],
      ['1:8', 'b6:4', 'b5:4'],
    ],
  },
  // dubstep, drumandbass: leads sincopados, saltos amplios, menor con b5 (blue) y b7.
  bassMusicLead: {
    chords: ['i', 'I', 'iv', 'v', 'bVI', 'bVII'],
    phrases: [
      ['1:4', 'b3:2', '4:2', 'b5:4', '4:4'],
      ['5:2', '1:2', 'b7:2', '5:2', '4:4', 'b3:2', '1:2'],
      ['1:8', 'b3:4', '5:4'],
      ['b7:4', '5:4', '4:4', 'b3:4'],
      ['1:2', 'b3:2', '5:2', 'b7:2', '5:2', 'b3:2', '4:2', '1:2'],
    ],
  },
  // hiphop, drill, reggaeton: melodías oscuras menores, repetitivas, registro medio,
  // síncopa ligera. drill tiende a b6/b2 más siniestros.
  urbanMinor: {
    chords: ['i', 'iv', 'v', 'bVI', 'bVII', 'bIII', 'v'],
    phrases: [
      ['1:4', 'b3:4', '1:4', 'b7:4'],
      ['5:2', '4:2', 'b3:2', '1:2', 'b3:4', '1:4'],
      ['1:2', 'b3:2', '4:2', 'b3:2', '1:2', 'b7:2', '1:4'],
      ['b6:4', '5:4', 'b3:4', '1:4'],
      ['1:8', 'b3:4', '4:4'],
    ],
  },
  // funk, afrobeats: pentatónica con b3/b7 (blue notes), síncopa marcada, runs.
  funkPenta: {
    chords: ['i', 'I', 'iv', 'v', 'bVII', 'IV', 'V', 'ii', 'vi'],
    phrases: [
      ['1:2', 'b3:2', '4:2', '5:2', 'b7:2', '5:2', '4:2', 'b3:2'],
      ['1:1', 'b3:1', '4:2', '5:2', '4:1', 'b3:1', '1:2', 'b7:2', '1:4'],
      ['5:2', '4:2', 'b3:2', '1:2', 'b7:2', '1:2', 'b3:2', '4:2'],
      ['1:3', 'b3:1', '4:2', 'b3:1', '1:1', 'b7:2', '1:6'],
      ['4:2', '5:2', 'b7:2', '5:2', '4:2', 'b3:2', '1:4'],
    ],
  },
  // FUSION — BANDA ELECTRÓNICA EXPERIMENTAL (2026-08-30, corregido el mismo día).
  // El primer intento sembró electro-funk y se quedaba corto: el usuario lo dijo claro —
  // "el corpus ha de ser de banda electrónica experimental con instrumentos y aprovechando
  // lo mejor de cada género". Y es literal: fusion tiene VEINTISÉIS caras de mezcla
  // (director-musical.js: bigbeat, psicobeat, electrofrances, sintenocturno, digitalduro, ebm, indusjungle,
  // hardtek, rave, cine, dublento, trip, art, darkpop, fundamental, indietronica, ragga, latina y las
  // étnicas flamenca/árabe/celta/balcán), así que sembrarlo con UNA sola familia melódica
  // era repetir el error que se venía a arreglar, solo que con mejor material.
  //
  // El corpus va por FAMILIAS DE CARA. No es un revoltijo: cada familia trae el gesto que
  // la define, y lo que las une —y hace que esto sea un género y no un cajón de sastre— es
  // que todas son frases de BANDA (cortas, con hueco, pensadas para tocarse) y todas viven
  // en el mismo terreno modal menor/dórico, que es el que comparten el big beat, el french
  // electro y el maqam. Así el n-gram puede encadenarlas sin que suene a cambio de emisora.
  fusionElectroFunk: {
    chords: ['i', 'I', 'iv', 'v', 'bVII', 'IV', 'V', 'ii', 'vi'],
    phrases: [
      // ── MÁQUINA (bigbeat, psicobeat, digitalduro, hardtek, ebm, indusjungle): riff corto, grave,
      //    repetitivo y con hueco. La melodía es un elemento rítmico más.
      ['1:2', '1:1', 'b3:1', '1:2', 'b7:2', '1:8'],
      ['1:1', '1:1', 'b3:2', '1:1', '1:1', '4:2', '1:8'],
      ['5:2', '5:1', '4:1', 'b3:2', '1:2', '1:4', 'b7:4'],
      ['1:1', 'b3:1', '4:1', 'b3:1', '1:2', '1:2', 'b7:1', '1:1', '1:6'],
      // ── FRENCH ELECTRO (electrofrances, sintenocturno, rave): sierra con salto de octava, hook simple
      //    y descarado, arpegio menor que sube.
      ['1:2', '5:2', 'b7:2', '5:2', '1:4', 'b3:4'],
      ['1:1', 'b3:1', '5:1', 'b7:1', '5:1', 'b3:1', '1:2', '5:4', 'b3:4'],
      ['5:4', '4:2', 'b3:2', '1:4', 'b7:4'],
      ['b3:2', '5:2', 'b7:2', '5:2', 'b3:2', '1:2', 'b7:4'],
      // ── GROOVE (funk, latina, ragga, indietronica): dórico con síncopa, la 6ª como color, notas
      //    repetidas que hacen de percusión (el clavinet).
      ['1:1', '1:1', 'b3:2', '4:1', 'b3:1', '1:2', 'b7:1', '5:1', '4:2', 'b3:4'],
      ['1:2', '2:2', 'b3:2', '6:2', '5:2', '4:2', 'b3:2', '1:2'],
      ['1:1', '1:1', '1:2', 'b3:1', '1:1', '1:2', '4:1', 'b3:1', '1:2', '1:1', '1:1', 'b3:2'],
      ['5:1', 'b7:1', '2:2', 'b7:1', '5:1', '4:2', 'b3:4', '1:4'],
      // ── CINE / ART (cine, dublento, trip, darkpop, clasica, fundamental): notas largas, modal
      //    y melancólico. Es la cara que respira, y sin ella el género no tiene contraste.
      ['1:4', 'b3:4', '4:4', 'b3:4'],
      ['5:8', '4:4', 'b3:4'],
      ['1:4', '2:2', 'b3:6', '1:4'],
      ['b7:4', '5:4', 'b3:4', '1:4'],
      // ── ÉTNICA (flamenca, árabe, balcán, celta): el giro modal que ninguna de las otras
      //    caras tiene — la b2 andaluza y el adorno que rodea la nota.
      ['1:2', 'b2:1', '1:1', 'b3:2', '1:2', 'b2:2', '1:6'],
      ['4:2', 'b3:1', '2:1', '1:2', 'b2:2', '1:4', 'b7:4'],
      ['1:1', '2:1', 'b3:2', '4:2', 'b3:1', '2:1', '1:4', 'b7:4'],
      ['b3:2', '4:2', '5:4', '4:2', 'b3:2', '2:2', '1:2'],
    ],
  },
  // synthwave, chillout: arpegios mayores nostálgicos, maj7 (7 natural), frases
  // sostenidas, registro medio-agudo.
  synthArp: {
    chords: ['i', 'I', 'iv', 'v', 'bVI', 'bVII', 'IV', 'V', 'vi'],
    phrases: [
      ['1:4', '3:4', '5:4', '7:4'],
      ['5:2', '6:2', '5:2', '3:2', '1:4', '3:4'],
      ['1:8', '5:4', '6:4'],
      ['3:4', '5:4', '6:4', '5:4'],
      ['1:2', '3:2', '5:2', '6:2', '7:2', '6:2', '5:2', '3:2'],
    ],
  },
  // arabic: Hijaz/frigio dominante — b2 + 3 mayor (intervalo aumentado b2→3) + b6.
  arabicHijaz: {
    chords: ['i', 'I', 'bII', 'iv', 'v', 'bVI', 'bVII'],
    phrases: [
      ['1:2', 'b2:2', '3:2', 'b2:2', '1:2', 'b2:2', '1:4'],
      ['1:4', 'b2:2', '1:2', 'b7:4', '1:4'],
      ['3:2', 'b2:2', '1:2', 'b7:2', 'b6:2', 'b7:2', '1:2', 'b2:2'],
      ['1:8', 'b2:4', '1:4'],
      ['5:2', 'b6:2', '5:2', '3:2', 'b2:2', '1:2', 'b2:2', '1:2'],
      ['1:4', '3:4', 'b2:4', '1:4'],
    ],
  },
  // hardrock: riffs pentatónicos mayores/menores con b7, registro medio.
  rockRiff: {
    chords: ['I', 'i', 'IV', 'V', 'vi', 'bVII', 'iv', 'v'],
    phrases: [
      ['1:4', 'b3:2', '4:2', '5:4', '4:4'],
      ['1:2', '1:2', 'b3:2', '4:2', '5:2', '4:2', 'b3:2', '1:2'],
      ['5:4', '4:4', 'b3:4', '1:4'],
      ['1:4', '4:4', '5:4', 'b7:4'],
      ['1:2', 'b3:2', '4:2', 'b5:2', '4:2', 'b3:2', '1:2', 'b7:2'],
    ],
  },
  // celtic (folk atlántico: celta/gallego/vasco): tunes diatónicas MODALES — dórico
  // (la 6 NATURAL sobre tónica menor es la firma del reel/jig) y mixolidio (3 mayor +
  // b7, el color gaitero). Corrientes de corcheas (notas dur 2), saltos de 4ª/5ª
  // arpegiados, ornamentación (cuts dur 1) y reposo final en la tónica (la nota larga).
  // El 6/8 del jig no se modela aquí (16 pasos/compás = 4/4); lo aproxima el swing del
  // tone profile. Frases mezcladas dórico+mixolidio → variedad de canción a canción.
  celticTune: {
    chords: ['i', 'I', 'bVII', 'IV', 'v', 'bIII', 'vi', 'bVI'],
    phrases: [
      ['1:2', '2:2', 'b3:2', '4:2', '5:2', '6:2', '5:2', '4:2'],   // subida escalar dórica (6 natural)
      ['1:2', 'b3:2', '5:2', 'b3:2', '6:2', '5:2', 'b3:2', '1:2'], // arpegio dórico con 6
      ['1:2', '2:2', '3:2', '5:2', '6:2', '5:2', '3:2', '2:2'],    // mixolidio (3 mayor) gaitero
      ['1:2', '3:2', '5:2', '6:2', 'b7:2', '6:2', '5:2', '3:2'],   // mixolidio con b7
      ['1:4', '5:2', '6:2', '5:4', 'b3:2', '1:2'],                 // salto de 5ª + nota larga
      ['1:4', '3:2', '5:2', '6:4', '5:2', '3:2'],                  // contorno amplio mixolidio
      ['5:2', '4:2', 'b3:2', '2:2', '1:8'],                        // cadencia: descenso a tónica larga
    ],
  },
  // pop genérico (mixed): mayor diatónico, contornos amables, grados de tríada.
  popMajor: {
    chords: ['I', 'i', 'IV', 'V', 'vi', 'ii', 'iii'],
    phrases: [
      ['1:4', '3:4', '5:4', '3:4'],
      ['5:2', '6:2', '5:2', '3:2', '2:2', '1:4', '2:2'],
      ['1:8', '5:4', '6:4'],
      ['3:4', '2:4', '1:4', '5:4'],
      ['1:2', '2:2', '3:2', '5:2', '6:2', '5:2', '3:2', '1:2'],
    ],
  },
};

// Asignación género → idioma. Solo los 22 géneros sin melodía propia + 'mixed'.
// Los 13 con datos reales NO se tocan (no se sobreescribe melodía aprendida).
const GENRE_TO_IDIOM = {
  house: 'housetechno', deephouse: 'housetechno', techhouse: 'housetechno', techno: 'housetechno',
  trance: 'tranceLead', goa: 'tranceLead', psytrance: 'tranceLead',
  acid: 'acidHard', hardtechno: 'acidHard', hardcore: 'acidHard', industrial: 'acidHard',
  dubstep: 'bassMusicLead', drumandbass: 'bassMusicLead',
  hiphop: 'urbanMinor', drill: 'urbanMinor', reggaeton: 'urbanMinor',
  funk: 'funkPenta', afrobeats: 'funkPenta',
  fusion: 'fusionElectroFunk',
  synthwave: 'synthArp', chillout: 'synthArp',
  arabic: 'arabicHijaz',
  celtic: 'celticTune',
  hardrock: 'rockRiff',
  mixed: 'popMajor',
  // jazz EXCLUIDO a propósito (JazzMelodyGenerator + backoff a lofi).
  // 'trance' y 'house' YA tienen datos reales; se incluyen aquí porque su cobertura
  // real es fina (trance 42 frases, house 42) y la semilla complementa sin pisar
  // (dedup evita choques exactos). techno NO tiene datos reales → siembra pura.
};

function phraseStepSum(phrase) {
  return phrase.reduce((sum, token) => sum + (Number(token.split(':')[1]) || 0), 0);
}

function tokenValid(token) {
  const [degree, durationStr] = token.split(':');
  const duration = Number(durationStr);
  return ALLOWED_DEGREES.has(degree) && Number.isInteger(duration) && duration > 0;
}

// VARIANTES procedurales para multiplicar la diversidad sin autoría manual. Todas
// preservan la suma de pasos (16) y los grados de escala (siguen siendo idiomáticas):
//   - retrógrado: la misma frase al revés (contorno espejo, musical en contexto modal).
//   - división rítmica: parte una nota larga en dos del MISMO grado → nuevo ritmo.
// El dedup por fingerprint del bucle elimina las que colisionen con las existentes.
function retrograde(phrase) { return phrase.slice().reverse(); }
function splitNote(phrase, idx) {
  const parts = String(phrase[idx]).split(':');
  const deg = parts[0];
  const dur = Number(parts[1]);
  if (!Number.isInteger(dur) || dur < 2) return null;
  const a = Math.floor(dur / 2);
  const b = dur - a;
  return [...phrase.slice(0, idx), `${deg}:${a}`, `${deg}:${b}`, ...phrase.slice(idx + 1)];
}
function expandPhraseVariants(phrase) {
  const out = [phrase.slice()];
  const seen = new Set([phrase.join('-')]);
  const tryAdd = (v) => { if (v) { const fp = v.join('-'); if (!seen.has(fp)) { seen.add(fp); out.push(v); } } };
  tryAdd(retrograde(phrase));
  tryAdd(splitNote(phrase, 0));
  // dividir la nota MÁS LARGA (otro ritmo distinto al de dividir la primera)
  let longestIdx = 0, longestDur = 0;
  phrase.forEach((t, i) => { const d = Number(String(t).split(':')[1]) || 0; if (d > longestDur) { longestDur = d; longestIdx = i; } });
  if (longestIdx !== 0) tryAdd(splitNote(phrase, longestIdx));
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
    if (!idiom) { console.error(`[canonical-melody] Idioma desconocido para ${genre}: ${idiomKey}`); continue; }
    if (!corpus.genres[genre] || typeof corpus.genres[genre] !== 'object') corpus.genres[genre] = {};
    const genreBucket = corpus.genres[genre];

    let addedForGenre = 0;

    // Sembrar las frases de escala bajo TODOS los acordes comunes del idioma
    // (música modal/escalar: la melodía recorre la escala sobre cada acorde).
    for (const chord of idiom.chords) {
      if (!Array.isArray(genreBucket[chord])) genreBucket[chord] = [];
      const fingerprints = new Set(genreBucket[chord].map((phrase) => phrase.join('-')));
      for (const seedPhrase of idiom.phrases) {
        // Sembrar la frase semilla + sus variantes procedurales (retrógrado, divisiones)
        for (const phrase of expandPhraseVariants(seedPhrase)) {
          const invalid = phrase.find((token) => !tokenValid(token));
          if (invalid) { console.error(`[canonical-melody] Token inválido en ${genre}/${chord}: ${invalid} — omitido`); totalSkipped += 1; continue; }
          const sum = phraseStepSum(phrase);
          if (sum !== STEPS_PER_BAR) console.warn(`[canonical-melody] Aviso ${genre}/${chord}: frase suma ${sum}≠16 (el sampler la normaliza)`);
          const fingerprint = phrase.join('-');
          if (fingerprints.has(fingerprint)) continue;
          fingerprints.add(fingerprint);
          genreBucket[chord].push(phrase.slice());
          addedForGenre += 1; totalAdded += 1;
        }
      }
    }

    report[genre] = `${Object.keys(genreBucket).length} acordes (+${addedForGenre} frases)`;
  }

  // Actualizar _meta: registrar la siembra canónica y ampliar targetGenres.
  if (corpus._meta) {
    const existingTargets = new Set(corpus._meta.targetGenres || []);
    for (const genre of Object.keys(GENRE_TO_IDIOM)) existingTargets.add(genre);
    corpus._meta.targetGenres = Array.from(existingTargets).sort();
    corpus._meta.canonicalMelodySeed = {
      description: 'Leads melódicos canónicos idiomáticos por género (semilla teórica escalar) añadidos por canonical-genre-melody.js',
      genres: Object.keys(GENRE_TO_IDIOM).length,
    };
  }

  fs.writeFileSync(CORPUS_PATH, JSON.stringify(corpus));
  console.log('[canonical-melody] Frases de melodía por género (acordes poblados / añadidas):');
  for (const genre of Object.keys(report)) console.log(`  ${genre.padEnd(13)} ${report[genre]}`);
  console.log(`[canonical-melody] Total frases añadidas: ${totalAdded}, omitidas (inválidas): ${totalSkipped}.`);
  console.log(`[canonical-melody] Corpus: ${CORPUS_PATH} — reentrena con: npm run train:melody`);
}

main();
