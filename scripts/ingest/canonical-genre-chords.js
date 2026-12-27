#!/usr/bin/env node
/**
 * Amplia la VARIEDAD armonica de los generos con pocos datos (electronica, ska,
 * metal, punk, reggae...). No hay dataset CC limpio para ellos, asi que sus
 * progresiones son semilla teorica disenada a mano. Tenian solo ~12-18
 * progresiones cada uno (vs miles en pop/rock/lofi de datos reales), lo que da
 * armonia repetitiva. Aqui anadimos progresiones canonicas ADICIONALES y
 * distintas por genero, en grados romanos.
 *
 * Idempotente: deduplica por fingerprint, asi que re-ejecutar no duplica.
 * Salida: actualiza assets/training/chord-corpus.json (reentrenar despues).
 *
 * Uso:  node scripts/ingest/canonical-genre-chords.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const CORPUS_PATH = path.join(REPO_ROOT, 'assets/training/chord-corpus.json');

// Progresiones canonicas adicionales por genero (8 acordes, grados romanos).
// Disenadas para aportar movimientos idiomaticos del genero que faltaban.
const CANONICAL_PROGRESSIONS_BY_GENRE = {
  house: [
    ['ii', 'V', 'I', 'vi', 'ii', 'V', 'I', 'I'],         // deep house jazzy
    ['i', 'VI', 'III', 'VII', 'i', 'VI', 'III', 'VII'],   // epic vamp menor
    ['i', 'iv', 'VI', 'III', 'i', 'iv', 'v', 'i'],
    ['I', 'IV', 'vi', 'V', 'I', 'IV', 'ii', 'V'],
    ['vi', 'ii', 'V', 'I', 'vi', 'ii', 'V', 'I'],         // jazzy turnaround
    ['i', 'bVII', 'VI', 'bVII', 'i', 'bVII', 'iv', 'i'],
    ['i', 'v', 'VI', 'iv', 'i', 'v', 'VI', 'iv']
  ],
  techno: [
    ['i', 'bVI', 'i', 'bVII', 'i', 'bVI', 'i', 'bVII'],   // hipnotico
    ['i', 'iv', 'i', 'v', 'i', 'iv', 'i', 'v'],
    ['i', 'VII', 'i', 'VI', 'i', 'VII', 'i', 'v'],
    ['i', 'bVI', 'bVII', 'v', 'i', 'bVI', 'bVII', 'iv'],
    ['i', 'bII', 'i', 'iv', 'i', 'bII', 'i', 'i']         // phrygian dark
  ],
  ska: [
    ['I', 'IV', 'V', 'vi', 'I', 'IV', 'V', 'I'],
    ['I', 'vi', 'ii', 'V', 'I', 'vi', 'ii', 'V'],
    ['ii', 'V', 'I', 'I', 'ii', 'V', 'I', 'I'],
    ['I', 'III', 'IV', 'V', 'I', 'III', 'IV', 'V'],       // ska brillante
    ['vi', 'ii', 'V', 'I', 'IV', 'V', 'I', 'I']
  ],
  punk: [
    ['I', 'IV', 'I', 'IV', 'V', 'IV', 'I', 'I'],
    ['I', 'V', 'vi', 'IV', 'I', 'V', 'vi', 'IV'],
    ['I', 'bVII', 'bVI', 'bVII', 'I', 'bVII', 'IV', 'I'],
    ['vi', 'IV', 'V', 'I', 'vi', 'IV', 'V', 'I'],
    ['I', 'III', 'IV', 'I', 'I', 'III', 'IV', 'V']
  ],
  metal: [
    ['i', 'bVI', 'bVII', 'bVI', 'i', 'bVI', 'V', 'i'],
    ['i', 'iv', 'bVI', 'V', 'i', 'iv', 'bVI', 'V'],       // menor armonica
    ['i', 'bII', 'bVI', 'V', 'i', 'bII', 'bVI', 'i'],     // phrygian dominante
    ['i', 'bVII', 'bIII', 'bVI', 'i', 'bVII', 'iv', 'i'],
    ['i', 'bII', 'i', 'bVII', 'i', 'bVI', 'V', 'i']
  ],
  reggae: [
    ['I', 'IV', 'I', 'IV', 'I', 'IV', 'V', 'I'],          // skank I-IV
    ['i', 'iv', 'i', 'v', 'i', 'iv', 'VII', 'i'],         // roots menor
    ['I', 'vi', 'IV', 'V', 'I', 'vi', 'IV', 'V'],
    ['ii', 'V', 'I', 'vi', 'ii', 'V', 'I', 'I'],          // lovers jazzy
    ['i', 'VII', 'VI', 'VII', 'i', 'VII', 'iv', 'i']
  ],
  hardrock: [
    ['I', 'bVII', 'IV', 'I', 'I', 'bVII', 'IV', 'V'],     // mixolidio
    ['I', 'IV', 'bVII', 'IV', 'I', 'IV', 'V', 'I'],
    ['i', 'bVI', 'bIII', 'bVII', 'i', 'bVI', 'bVII', 'i'],
    ['I', 'V', 'bVII', 'IV', 'I', 'V', 'IV', 'I']
  ],
  trance: [
    ['i', 'VI', 'VII', 'i', 'i', 'VI', 'VII', 'III'],
    ['vi', 'IV', 'I', 'V', 'IV', 'I', 'V', 'vi'],
    ['i', 'VII', 'VI', 'V', 'i', 'VII', 'VI', 'III'],
    ['VI', 'VII', 'i', 'III', 'VI', 'VII', 'i', 'i']
  ],
  goa: [
    ['i', 'bII', 'i', 'bVII', 'i', 'bII', 'i', 'i'],      // phrygian psy
    ['i', 'bVI', 'bVII', 'i', 'i', 'bVI', 'bVII', 'V'],
    ['i', 'iv', 'bII', 'i', 'i', 'iv', 'bII', 'i'],
    ['i', 'VII', 'VI', 'III', 'i', 'VII', 'iv', 'i']
  ],
  industrial: [
    ['i', 'bII', 'i', 'bII', 'i', 'iv', 'bII', 'i'],
    ['i', 'bVI', 'V', 'i', 'i', 'bVI', 'V', 'i'],
    ['i', 'v', 'bVI', 'V', 'i', 'v', 'iv', 'i'],
    ['i', 'bVII', 'bVI', 'v', 'i', 'bVII', 'iv', 'i']
  ],
  dubstep: [
    ['i', 'VI', 'iv', 'VII', 'i', 'VI', 'iv', 'V'],
    ['i', 'bVI', 'v', 'iv', 'i', 'bVI', 'v', 'i'],
    ['i', 'iv', 'i', 'VII', 'i', 'iv', 'VI', 'V'],
    ['i', 'v', 'VI', 'iv', 'i', 'v', 'bVII', 'i']
  ],
  drumandbass: [
    ['i', 'iv', 'bVII', 'bIII', 'i', 'iv', 'bVII', 'i'],
    ['ii', 'V', 'i', 'VI', 'ii', 'V', 'i', 'i'],          // liquid jazzy
    ['i', 'bVI', 'bVII', 'i', 'i', 'bVI', 'iv', 'V'],
    ['vi', 'ii', 'V', 'I', 'vi', 'ii', 'V', 'I']
  ],
  trap: [
    ['i', 'bVI', 'bVII', 'i', 'i', 'bVI', 'bVII', 'V'],
    ['i', 'iv', 'bVI', 'bVII', 'i', 'iv', 'bVI', 'V'],
    ['i', 'VII', 'VI', 'VII', 'i', 'VII', 'VI', 'v'],
    ['i', 'v', 'bVI', 'iv', 'i', 'v', 'bVI', 'bVII']
  ],
  dark: [
    ['i', 'bII', 'iv', 'i', 'i', 'bII', 'bVI', 'V'],
    ['i', 'v', 'bVI', 'iv', 'i', 'v', 'iv', 'i'],
    ['i', 'iv', 'bII', 'V', 'i', 'iv', 'bII', 'i'],
    ['i', 'bVI', 'iv', 'V', 'i', 'bVI', 'iv', 'i']
  ],
  ambient: [
    ['I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'],
    ['vi', 'IV', 'I', 'V', 'vi', 'IV', 'ii', 'V'],
    ['I', 'iii', 'IV', 'I', 'vi', 'IV', 'I', 'V'],
    ['i', 'bVII', 'iv', 'bVI', 'i', 'bVII', 'iv', 'i']
  ],
  mixed: [
    ['I', 'V', 'vi', 'IV', 'ii', 'V', 'I', 'I'],
    ['i', 'iv', 'v', 'i', 'bVI', 'bVII', 'i', 'i'],
    ['I', 'vi', 'ii', 'V', 'I', 'vi', 'IV', 'V'],
    ['vi', 'IV', 'I', 'V', 'I', 'IV', 'V', 'vi']
  ],
  // === Generos sin armonia propia (caian a 'mixed'): semilla teorica idiomatica (anadido 2026-05) ===
  arabic: [
    ['i', 'bII', 'i', 'bII', 'i', 'iv', 'V', 'i'],          // hijaz: i-bII firma
    ['i', 'bII', 'III', 'iv', 'i', 'bII', 'V', 'i'],         // frigio dominante
    ['i', 'bVI', 'V', 'i', 'i', 'bII', 'V', 'i'],            // cadencia andaluza/hijaz
    ['i', 'bII', 'bVII', 'bVI', 'i', 'bII', 'V', 'i'],       // descenso frigio
    ['i', 'iv', 'bII', 'i', 'V', 'bVI', 'V', 'i'],           // maqam vibe
    ['i', 'bII', 'i', 'V', 'i', 'bII', 'i', 'i']             // drone i-bII
  ],
  jazz: [
    ['ii', 'V', 'I', 'vi', 'ii', 'V', 'I', 'I'],             // ii-V-I + turnaround
    ['I', 'vi', 'ii', 'V', 'I', 'vi', 'ii', 'V'],            // turnaround I-vi-ii-V
    ['iii', 'VI', 'ii', 'V', 'I', 'vi', 'ii', 'V'],          // iii-VI-ii-V
    ['I', 'IV', 'iii', 'VI', 'ii', 'V', 'I', 'I'],           // por quintas
    ['ii', 'V', 'I', 'IV', 'iii', 'VI', 'ii', 'V'],          // ciclo de quintas
    ['I', 'VI', 'ii', 'V', 'iii', 'VI', 'ii', 'V']           // rhythm changes A
  ],
  funk: [
    ['I', 'IV', 'I', 'IV', 'I', 'IV', 'I', 'IV'],            // vamp I-IV estatico
    ['i', 'iv', 'i', 'iv', 'i', 'iv', 'i', 'iv'],            // vamp menor dorian
    ['i', 'i', 'i', 'iv', 'i', 'i', 'iv', 'i'],              // un acorde sostenido
    ['I', 'I', 'IV', 'I', 'I', 'I', 'IV', 'V'],              // dominante estatico
    ['ii', 'V', 'ii', 'V', 'ii', 'V', 'ii', 'V']             // vamp ii-V groove
  ],
  blues: [
    ['I', 'I', 'IV', 'I', 'V', 'IV', 'I', 'I'],              // 12-bar en 8
    ['I', 'IV', 'I', 'I', 'IV', 'IV', 'I', 'V'],             // shuffle dominante
    ['I', 'IV', 'I', 'V', 'IV', 'I', 'V', 'I'],              // quick change
    ['i', 'iv', 'i', 'i', 'iv', 'iv', 'i', 'V'],             // blues menor
    ['i', 'iv', 'i', 'V', 'iv', 'i', 'V', 'i']               // minor 12-bar
  ],
  afrobeats: [
    ['I', 'IV', 'I', 'IV', 'I', 'IV', 'I', 'IV'],            // vamp mayor brillante
    ['I', 'V', 'IV', 'I', 'I', 'V', 'IV', 'I'],              // loop alegre
    ['ii', 'V', 'I', 'I', 'ii', 'V', 'I', 'I'],              // ii-V loop
    ['I', 'IV', 'V', 'IV', 'I', 'IV', 'V', 'IV'],            // major groove
    ['I', 'vi', 'IV', 'V', 'I', 'vi', 'IV', 'V']             // bright cycle
  ],
  reggaeton: [
    ['i', 'bVI', 'bVII', 'i', 'i', 'bVI', 'bVII', 'i'],      // loop menor pegadizo
    ['i', 'VI', 'III', 'VII', 'i', 'VI', 'III', 'VII'],      // dembow 4-acordes
    ['i', 'bVII', 'bVI', 'bVII', 'i', 'bVII', 'bVI', 'bVII'],// vamp repetitivo
    ['i', 'iv', 'bVI', 'V', 'i', 'iv', 'bVI', 'V'],          // tension menor
    ['vi', 'IV', 'I', 'V', 'vi', 'IV', 'I', 'V']             // pop latino
  ],
  synthwave: [
    ['vi', 'IV', 'I', 'V', 'vi', 'IV', 'I', 'V'],            // 80s nostalgico
    ['i', 'bVI', 'bIII', 'bVII', 'i', 'bVI', 'bIII', 'bVII'],// epico menor
    ['I', 'V', 'vi', 'IV', 'I', 'V', 'vi', 'IV'],            // axis driving
    ['i', 'bVII', 'bVI', 'bVII', 'i', 'bVII', 'bVI', 'V'],   // neon menor
    ['vi', 'V', 'IV', 'V', 'vi', 'V', 'IV', 'V']             // retro pulse
  ],
  hiphop: [
    ['i', 'iv', 'i', 'iv', 'i', 'iv', 'i', 'iv'],            // loop menor oscuro
    ['ii', 'V', 'i', 'i', 'ii', 'V', 'i', 'i'],              // ii-V-i jazzy
    ['i', 'bVI', 'bVII', 'i', 'i', 'bVI', 'bVII', 'i'],      // boom-bap vamp
    ['i', 'bVI', 'iv', 'V', 'i', 'bVI', 'iv', 'V'],          // soul-sample
    ['i', 'iv', 'bVII', 'bIII', 'i', 'iv', 'bVII', 'i']      // jazzy loop
  ],
  drill: [
    ['i', 'bII', 'i', 'bII', 'i', 'bII', 'i', 'bII'],        // siniestro i-bII
    ['i', 'v', 'i', 'v', 'i', 'v', 'i', 'v'],                // minimo menor
    ['i', 'bVI', 'i', 'bVI', 'i', 'bVI', 'i', 'V'],          // oscuro repetitivo
    ['i', 'bII', 'bVI', 'i', 'i', 'bII', 'V', 'i'],          // tension frigia
    ['i', 'i', 'bVI', 'V', 'i', 'i', 'bVI', 'V']             // drone tenso
  ],
  lofi: [
    ['ii', 'V', 'I', 'I', 'ii', 'V', 'I', 'I'],              // ii-V-I suave
    ['vi', 'ii', 'V', 'I', 'vi', 'ii', 'V', 'I'],            // vi-ii-V-I jazzy
    ['I', 'vi', 'ii', 'V', 'I', 'vi', 'ii', 'V'],            // turnaround relajado
    ['ii', 'V', 'iii', 'vi', 'ii', 'V', 'I', 'I'],           // color jazzy
    ['I', 'IV', 'iii', 'vi', 'ii', 'V', 'I', 'I']            // mellow descenso
  ],
  chillout: [
    ['I', 'V', 'vi', 'IV', 'I', 'V', 'vi', 'IV'],            // mayor flotante
    ['IV', 'I', 'V', 'vi', 'IV', 'I', 'V', 'I'],             // abierto
    ['I', 'IV', 'I', 'V', 'I', 'IV', 'I', 'V'],              // open major
    ['I', 'iii', 'IV', 'V', 'I', 'iii', 'IV', 'V'],          // brillo suave
    ['vi', 'IV', 'I', 'V', 'I', 'IV', 'I', 'V']              // sereno
  ],
  deephouse: [
    ['i', 'iv', 'i', 'iv', 'i', 'iv', 'i', 'iv'],            // vamp menor calido
    ['ii', 'V', 'i', 'i', 'ii', 'V', 'i', 'i'],              // jazzy ii-V
    ['i', 'iv', 'bVII', 'bIII', 'i', 'iv', 'bVII', 'i'],     // color menor
    ['ii', 'V', 'I', 'vi', 'ii', 'V', 'I', 'I'],             // jazzy mayor
    ['i', 'bVI', 'iv', 'v', 'i', 'bVI', 'iv', 'v']           // warm vamp
  ],
  techhouse: [
    ['i', 'bVII', 'i', 'bVII', 'i', 'bVII', 'i', 'bVII'],    // minimal hipnotico
    ['i', 'v', 'i', 'v', 'i', 'v', 'i', 'v'],                // poco movimiento
    ['i', 'i', 'bVII', 'i', 'i', 'i', 'bVII', 'i'],          // drone groove
    ['i', 'iv', 'i', 'iv', 'i', 'i', 'bVII', 'i'],           // loop minimal
    ['i', 'bVI', 'i', 'bVII', 'i', 'bVI', 'i', 'bVII']       // rolling minor
  ],
  acid: [
    ['i', 'bVI', 'i', 'bVII', 'i', 'bVI', 'i', 'bVII'],      // 303 hipnotico
    ['i', 'bVII', 'bVI', 'bVII', 'i', 'bVII', 'bVI', 'bVII'],// repetitivo menor
    ['i', 'i', 'bVI', 'i', 'i', 'i', 'bVII', 'i'],           // drone 303
    ['i', 'v', 'bVI', 'bVII', 'i', 'v', 'bVI', 'bVII'],      // squelch loop
    ['i', 'iv', 'i', 'bVII', 'i', 'iv', 'i', 'bVII']         // acid vamp
  ],
  psytrance: [
    ['i', 'bII', 'i', 'bII', 'i', 'bII', 'i', 'bII'],        // frigio psicodelico
    ['i', 'bVI', 'bVII', 'i', 'i', 'bVI', 'bVII', 'i'],      // rolling oscuro
    ['i', 'bII', 'bVII', 'i', 'i', 'bII', 'bVII', 'i'],      // phrygian roll
    ['i', 'iv', 'bII', 'i', 'i', 'iv', 'bII', 'i'],          // hijaz psy
    ['i', 'bVI', 'bVII', 'bVI', 'i', 'bVI', 'bVII', 'V']     // dark driving
  ],
  hardcore: [
    ['i', 'bVI', 'V', 'i', 'i', 'bVI', 'V', 'i'],            // agresivo tenso
    ['i', 'iv', 'V', 'i', 'i', 'iv', 'V', 'i'],              // menor duro
    ['i', 'bVI', 'bVII', 'V', 'i', 'bVI', 'bVII', 'V'],      // anthem rave menor
    ['i', 'bII', 'bVI', 'V', 'i', 'bII', 'bVI', 'V'],        // tension frigia
    ['i', 'v', 'bVI', 'V', 'i', 'v', 'iv', 'V']              // driving minor
  ],
  hardtechno: [
    ['i', 'bII', 'i', 'bII', 'i', 'bII', 'i', 'bII'],        // industrial frigio
    ['i', 'bVI', 'V', 'i', 'i', 'bVI', 'V', 'i'],            // oscuro tenso
    ['i', 'i', 'bII', 'i', 'i', 'i', 'bII', 'i'],            // drone minimo
    ['i', 'bVII', 'i', 'bVII', 'i', 'bVI', 'V', 'i'],        // rolling industrial
    ['i', 'iv', 'bII', 'i', 'i', 'iv', 'V', 'i']             // hard minor
  ]
};

// Lote 2026-05-29: más VARIEDAD armónica para los géneros finos PERO ricos en
// movimiento (jazz/blues/funk/arabic/synthwave/afrobeats/reggaeton/hiphop/chillout).
// La electrónica four-on-floor (deephouse/techhouse/acid/psytrance/hardcore/
// hardtechno) NO se amplía: su armonía estática (1-2 acordes) es idiomática.
// main() deduplica contra el corpus, así que solapes con las progresiones base
// se ignoran solos.
const CANONICAL_PROGRESSIONS_EXTRA = {
  jazz: [
    ['I', 'vi', 'ii', 'V', 'iii', 'vi', 'ii', 'V'],   // rhythm changes
    ['i', 'iv', 'VII', 'III', 'VI', 'ii_dim', 'V', 'i'], // ii-V menor
    ['I', 'IV', 'iii', 'vi', 'ii', 'V', 'I', 'VI'],
    ['ii', 'V', 'iii', 'VI', 'ii', 'V', 'I', 'I'],
    ['vi', 'ii', 'V', 'I', 'vi', 'ii', 'V', 'I'],
  ],
  blues: [
    ['I', 'IV', 'I', 'I', 'IV', 'IV', 'I', 'I'],
    ['I', 'bVII', 'IV', 'I', 'I', 'bVII', 'IV', 'V'],
    ['i', 'iv', 'i', 'i', 'iv', 'iv', 'i', 'v'],       // blues menor
    ['I', 'IV', 'V', 'IV', 'I', 'IV', 'V', 'I'],
    ['I', 'I', 'IV', 'IV', 'I', 'V', 'IV', 'I'],
  ],
  funk: [
    ['i', 'i', 'i', 'i', 'iv', 'iv', 'i', 'i'],        // vamp de un acorde
    ['i', 'bVII', 'i', 'bVII', 'i', 'bVII', 'iv', 'i'],
    ['ii', 'V', 'ii', 'V', 'ii', 'V', 'ii', 'V'],
    ['i', 'iv', 'i', 'iv', 'i', 'iv', 'v', 'i'],
    ['I', 'IV', 'I', 'IV', 'ii', 'V', 'I', 'I'],
  ],
  arabic: [
    ['i', 'bII', 'i', 'bII', 'i', 'bII', 'VII', 'i'],
    ['i', 'bII', 'III', 'bII', 'i', 'bII', 'i', 'i'],
    ['i', 'VII', 'VI', 'bII', 'i', 'VII', 'VI', 'V'],
    ['i', 'bII', 'bVII', 'i', 'i', 'bII', 'bVII', 'i'],
    ['i', 'iv', 'bII', 'i', 'i', 'iv', 'bII', 'V'],
  ],
  synthwave: [
    ['i', 'VI', 'III', 'VII', 'i', 'VI', 'III', 'VII'],
    ['i', 'VII', 'VI', 'VII', 'i', 'VII', 'VI', 'V'],
    ['vi', 'IV', 'I', 'V', 'vi', 'IV', 'I', 'V'],
    ['i', 'iv', 'VI', 'V', 'i', 'iv', 'VI', 'V'],
    ['i', 'bVI', 'bVII', 'i', 'i', 'bVI', 'bVII', 'i'],
  ],
  afrobeats: [
    ['I', 'V', 'vi', 'IV', 'I', 'V', 'vi', 'IV'],
    ['ii', 'V', 'I', 'vi', 'ii', 'V', 'I', 'I'],
    ['I', 'IV', 'vi', 'V', 'I', 'IV', 'ii', 'V'],
    ['vi', 'V', 'IV', 'V', 'vi', 'V', 'IV', 'V'],
    ['I', 'iii', 'IV', 'V', 'I', 'iii', 'IV', 'V'],
  ],
  reggaeton: [
    ['i', 'VI', 'III', 'VII', 'i', 'VI', 'III', 'VII'],
    ['i', 'VII', 'VI', 'V', 'i', 'VII', 'VI', 'V'],
    ['i', 'iv', 'VI', 'V', 'i', 'iv', 'VI', 'V'],
    ['VI', 'VII', 'i', 'i', 'VI', 'VII', 'i', 'i'],
    ['i', 'bVI', 'bVII', 'V', 'i', 'bVI', 'bVII', 'V'],
  ],
  hiphop: [
    ['ii', 'V', 'I', 'I', 'ii', 'V', 'I', 'vi'],
    ['i', 'iv', 'i', 'iv', 'i', 'iv', 'VII', 'III'],
    ['vi', 'ii', 'V', 'I', 'vi', 'ii', 'V', 'I'],
    ['i', 'VI', 'iv', 'V', 'i', 'VI', 'iv', 'V'],
    ['I', 'vi', 'IV', 'V', 'I', 'vi', 'ii', 'V'],
  ],
  chillout: [
    ['I', 'IV', 'vi', 'V', 'I', 'IV', 'ii', 'V'],
    ['vi', 'IV', 'I', 'V', 'vi', 'IV', 'I', 'V'],
    ['I', 'iii', 'IV', 'ii', 'I', 'iii', 'IV', 'V'],
    ['ii', 'V', 'I', 'vi', 'IV', 'V', 'I', 'I'],
    ['i', 'III', 'VII', 'iv', 'i', 'III', 'VII', 'iv'],
  ],
};
for (const genre of Object.keys(CANONICAL_PROGRESSIONS_EXTRA)) {
  if (!Array.isArray(CANONICAL_PROGRESSIONS_BY_GENRE[genre])) CANONICAL_PROGRESSIONS_BY_GENRE[genre] = [];
  CANONICAL_PROGRESSIONS_BY_GENRE[genre].push(...CANONICAL_PROGRESSIONS_EXTRA[genre]);
}

// Lote 2026-06-01: tercera tanda para los géneros con MOVIMIENTO armónico pero
// aún finos (<12 progresiones tras los lotes previos): jazz, arabic, funk,
// reggaeton, synthwave, hiphop, afrobeats y sobre todo drill (solo 5). Aporta
// movimientos idiomáticos que faltaban, evitando duplicar los ya presentes (el
// dedup de main() ignora solapes). NO se tocan los four-on-floor estáticos
// (acid/hardtechno/psytrance/deephouse/techhouse/hardcore): su armonía de 1-2
// acordes es idiomática, no un déficit (ver nota del lote anterior).
const CANONICAL_PROGRESSIONS_EXTRA2 = {
  jazz: [
    ['I', 'VI', 'ii', 'V', 'I', 'VI', 'ii', 'V'],          // rhythm changes turnaround
    ['iii', 'VI', 'ii', 'V', 'I', 'VI', 'ii', 'V'],         // bird changes vibe
    ['I', 'bIII', 'ii', 'V', 'I', 'bIII', 'ii', 'V'],       // backdoor color
    ['ii_dim', 'V', 'i', 'iv', 'VII', 'III', 'VI', 'V'],    // menor ciclo
    ['I', 'IV', 'vii', 'iii', 'vi', 'ii', 'V', 'I'],        // por quintas diatónico
  ],
  arabic: [
    ['i', 'bII', 'i', 'VII', 'i', 'bII', 'V', 'i'],         // hijaz con sensible
    ['i', 'III', 'bII', 'i', 'i', 'III', 'V', 'i'],         // color mayor sobre frigio
    ['iv', 'i', 'bII', 'i', 'iv', 'V', 'bII', 'i'],         // subdominante maqam
    ['i', 'bVI', 'bII', 'V', 'i', 'bVI', 'bII', 'i'],       // andaluza + hijaz
    ['i', 'bII', 'iv', 'bII', 'i', 'bII', 'VII', 'i'],      // oscilación bII-iv
  ],
  funk: [
    ['i', 'iv', 'i', 'iv', 'bVII', 'iv', 'i', 'i'],         // dorian groove
    ['I', 'bVII', 'IV', 'I', 'I', 'bVII', 'IV', 'I'],       // mixolidio vamp
    ['ii', 'V', 'I', 'I', 'ii', 'V', 'I', 'IV'],            // jazz-funk
    ['i', 'i', 'iv', 'iv', 'i', 'i', 'v', 'iv'],            // stax sostenido
    ['I', 'IV', 'ii', 'V', 'I', 'IV', 'ii', 'V'],           // bright funk cycle
  ],
  reggaeton: [
    ['i', 'iv', 'v', 'i', 'i', 'iv', 'v', 'i'],             // menor natural
    ['i', 'VI', 'iv', 'V', 'i', 'VI', 'iv', 'V'],           // tensión latina
    ['i', 'bVII', 'VI', 'V', 'i', 'bVII', 'VI', 'V'],       // descenso menor
    ['VI', 'VII', 'i', 'III', 'VI', 'VII', 'i', 'III'],     // epic 4-acordes
    ['i', 'iv', 'bVII', 'III', 'i', 'iv', 'bVII', 'III'],   // dembow color
  ],
  synthwave: [
    ['i', 'v', 'VI', 'IV', 'i', 'v', 'VI', 'IV'],           // neon menor
    ['I', 'iii', 'vi', 'IV', 'I', 'iii', 'vi', 'IV'],       // 80s mayor brillante
    ['vi', 'IV', 'V', 'I', 'vi', 'IV', 'V', 'I'],           // axis retro
    ['i', 'bIII', 'bVII', 'iv', 'i', 'bIII', 'bVII', 'iv'], // outrun épico
    ['i', 'VI', 'VII', 'i', 'i', 'VI', 'VII', 'V'],         // driving pulse
  ],
  hiphop: [
    ['i', 'bVII', 'bVI', 'bVII', 'i', 'bVII', 'bVI', 'V'],  // boom-bap descenso
    ['vi', 'IV', 'I', 'V', 'vi', 'IV', 'ii', 'V'],          // soul mayor
    ['i', 'iv', 'VII', 'III', 'i', 'iv', 'VII', 'III'],     // jazzy menor
    ['ii', 'V', 'iii', 'vi', 'ii', 'V', 'i', 'i'],          // neo-soul
    ['i', 'VI', 'III', 'VII', 'i', 'VI', 'iv', 'V'],        // trap-soul
  ],
  afrobeats: [
    ['I', 'iii', 'vi', 'IV', 'I', 'iii', 'vi', 'IV'],       // highlife brillante
    ['vi', 'ii', 'V', 'I', 'vi', 'ii', 'V', 'I'],           // ciclo alegre
    ['I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'],          // axis extendido
    ['ii', 'V', 'iii', 'vi', 'IV', 'V', 'I', 'I'],          // groove jazzy
    ['I', 'IV', 'V', 'vi', 'I', 'IV', 'V', 'vi'],           // loop pegadizo
  ],
  drill: [
    ['i', 'bVI', 'bVII', 'i', 'i', 'bVI', 'bVII', 'V'],     // anthem oscuro
    ['i', 'iv', 'i', 'bII', 'i', 'iv', 'V', 'i'],           // tensión frigia
    ['i', 'VI', 'iv', 'V', 'i', 'VI', 'iv', 'V'],           // soul-sample siniestro
    ['i', 'bVII', 'bVI', 'V', 'i', 'bVII', 'bVI', 'V'],     // descenso tenso
    ['i', 'v', 'bVI', 'iv', 'i', 'v', 'bVI', 'iv'],         // minor rolling
    ['i', 'III', 'iv', 'i', 'i', 'III', 'V', 'i'],          // color relativo mayor
  ],
};
for (const genre of Object.keys(CANONICAL_PROGRESSIONS_EXTRA2)) {
  if (!Array.isArray(CANONICAL_PROGRESSIONS_BY_GENRE[genre])) CANONICAL_PROGRESSIONS_BY_GENRE[genre] = [];
  CANONICAL_PROGRESSIONS_BY_GENRE[genre].push(...CANONICAL_PROGRESSIONS_EXTRA2[genre]);
}

function main() {
  const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));
  const allowedDegrees = new Set(corpus._meta.vocabulary);

  const report = {};
  let totalAdded = 0;
  for (const genre of Object.keys(CANONICAL_PROGRESSIONS_BY_GENRE)) {
    if (!Array.isArray(corpus.genres[genre])) corpus.genres[genre] = [];
    const existingFingerprints = new Set(corpus.genres[genre].map((progression) => progression.join('-')));

    let addedForGenre = 0;
    for (const progression of CANONICAL_PROGRESSIONS_BY_GENRE[genre]) {
      const invalidDegree = progression.find((degree) => !allowedDegrees.has(degree));
      if (invalidDegree) {
        console.error(`[canonical] Grado fuera de vocabulario en ${genre}: ${invalidDegree} — omitido`);
        continue;
      }
      const fingerprint = progression.join('-');
      if (existingFingerprints.has(fingerprint)) continue;
      existingFingerprints.add(fingerprint);
      corpus.genres[genre].push(progression.slice());
      addedForGenre += 1;
      totalAdded += 1;
    }
    report[genre] = `${corpus.genres[genre].length} (+${addedForGenre})`;
  }

  fs.writeFileSync(CORPUS_PATH, JSON.stringify(corpus));
  console.log('[canonical] Progresiones por genero (total tras anadir):');
  for (const genre of Object.keys(report)) console.log(`  ${genre.padEnd(13)} ${report[genre]}`);
  console.log(`[canonical] Total anadidas: ${totalAdded}. Corpus: ${CORPUS_PATH}`);
}

main();
