#!/usr/bin/env node
/**
 * MANIFEST para bancos de VCSL cuyo nombre de fichero lleva la NOTA.
 * ============================================================================
 * VCSL (github.com/sgossner/VCSL, CC0-1.0) nombra sus muestras con la nota en el propio
 * fichero — `BowedPsaltery_A#3_Main_Pluck_rr1.wav`, `RenOrgan_8foot_Room_C4_rr1.wav` —,
 * así que el manifest se puede derivar sin analizar el audio.
 *
 * Ojo con dos cosas, las dos aprendidas a base de bancos mal integrados:
 *  · La OCTAVA de la convención. Aquí se asume C4 = 60 (do central), que es lo que usa
 *    VCSL. Si el banco acaba sonando una octava arriba o abajo, NO se toca el manifest a
 *    ojo: se mide el f0 real (`npm run audit:samples`) y se corrige el desplazamiento.
 *  · Los HUECOS. Estos bancos no son cromáticos: el salterio salta de dos en dos
 *    semitonos. Cada muestra cubre hasta la siguiente (midiHigh), que es mejor que dejar
 *    que el reproductor estire desde una vecina cualquiera.
 *
 * Uso: node scripts/build-vcsl-manifest.js <carpeta> <nombre> [rootMidi]
 *   node scripts/build-vcsl-manifest.js psaltery "Salterio (VCSL, pulsado)" 72
 */
'use strict';

const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..');
const [carpeta, nombreBanco, rootArg, octavaArg] = process.argv.slice(2);
// DESPLAZAMIENTO DE OCTAVA, medido — no supuesto. VCSL nombra sus ficheros con una
// convención de octava que NO es C4=60: el salterio medido con
// `python3 scripts/audit/sample-pitch.py --bank psaltery` daba +1200 cents EXACTOS en
// las 11 muestras. Sin esto el banco entra desafinado una octava entera y el motor lo
// pitch-shiftea para compensar, que es como suenan los bancos "raros" de este repo.
// SIEMPRE medir antes de fijar este valor.
const DESPLAZAMIENTO = Number(octavaArg) || 0;
if (!carpeta || !nombreBanco) {
  console.error('Uso: node scripts/build-vcsl-manifest.js <carpeta> <nombre> [rootMidi]');
  process.exit(1);
}

const DIR = path.join(repo, 'assets', 'multisamples', 'ready-lite', carpeta);
const SALIDA = path.join(repo, 'assets', 'multisamples', `${carpeta}-manifest.json`);
if (!fs.existsSync(DIR)) { console.error(`✗ No existe ${path.relative(repo, DIR)}`); process.exit(1); }

const SEMITONO = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };

/** "A#3" → 58, con C4 = 60. */
function aMidi(nota) {
  const m = String(nota).match(/^([A-G]#?)(-?\d+)$/);
  if (!m) return null;
  const semi = SEMITONO[m[1]];
  if (semi === undefined) return null;
  return semi + (Number(m[2]) + 1) * 12 + DESPLAZAMIENTO;
}

const encontradas = [];
for (const fichero of fs.readdirSync(DIR)) {
  if (!/\.(wav|flac|ogg|mp3)$/i.test(fichero)) continue;
  // La nota es el trozo que encaja con <letra><#?><octava> entre separadores.
  const m = fichero.match(/[_-]([A-G]#?-?\d+)[_-]/);
  if (!m) { console.warn(`  ? sin nota reconocible: ${fichero}`); continue; }
  const midi = aMidi(m[1]);
  if (midi === null) continue;
  encontradas.push({ fichero, midi, nota: m[1] });
}
if (!encontradas.length) { console.error('✗ Ningún fichero con nota en el nombre'); process.exit(1); }

encontradas.sort((a, b) => a.midi - b.midi);

// Cada muestra cubre hasta un semitono antes de la siguiente.
const files = encontradas.map((e, i) => {
  const siguiente = encontradas[i + 1];
  const midiHigh = siguiente ? siguiente.midi - 1 : e.midi + 2;
  return {
    file: `assets/multisamples/ready-lite/${carpeta}/${e.fichero}`,
    midi: e.midi,
    midiLow: e.midi,
    midiHigh: Math.max(e.midi, midiHigh),
  };
});

const manifest = {
  name: nombreBanco,
  rootMidi: Number(rootArg) || encontradas[Math.floor(encontradas.length / 2)].midi,
  source: `VCSL (github.com/sgossner/VCSL) — CC0-1.0, dominio público. ready-lite/${carpeta}, 44.1 kHz/24 bits.`
    + (DESPLAZAMIENTO ? ` Octava corregida ${DESPLAZAMIENTO > 0 ? '+' : ''}${DESPLAZAMIENTO} semitonos: medido con scripts/audit/sample-pitch.py (el nombre del fichero no coincide con el f0 real).` : ''),
  files,
};
fs.writeFileSync(SALIDA, `${JSON.stringify(manifest, null, 1)}\n`);

const notas = encontradas.map((e) => e.nota).join(' ');
console.log(`✓ ${path.relative(repo, SALIDA)}`);
console.log(`  ${files.length} muestras · midi ${encontradas[0].midi}-${encontradas[encontradas.length - 1].midi} · root ${manifest.rootMidi}`);
console.log(`  notas: ${notas}`);
const salto = encontradas.length > 1
  ? Math.max(...encontradas.slice(1).map((e, i) => e.midi - encontradas[i].midi)) : 0;
console.log(`  salto máximo entre muestras: ${salto} semitono(s)${salto > 4 ? '  ← estiramiento notable' : ''}`);
