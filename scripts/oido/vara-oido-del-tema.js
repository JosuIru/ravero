#!/usr/bin/env node
/**
 * VARA: ¿ACIERTA EL OÍDO DEL TEMA? (2026-10-08, «tocar encima»)
 * ============================================================================
 * src/audio/oido-del-tema.js saca tempo y tonalidad en el navegador, sin modelo. Antes de enchufarlo a
 * la banda hay que saber cuánto acierta. Verdad: los renders del motor (reportes/oido/wav/*), cuyo json
 * guarda el BPM y —desde el 08-10— la tónica y la escala que sonaron al acabar. Solo renders LIMPIOS
 * (sin knobs, sin pista sola, sin cambios de instrumento).
 *
 *   tempo  · acierto 1: a ±4 % del BPM · acierto 2: también vale el doble, la mitad, ×3 o ×⅓ (el
 *            error de octava es el típico; para tocar encima el doble o la mitad aún encajan).
 *   tono   · tónica exacta, y «o relativa» (Do mayor ↔ La menor: mismas notas). Solo los renders que
 *            tienen tónica en su json (los nuevos).
 * Además cuenta el COSTE: milisegundos por segundo de audio (en el navegador tiene que caber).
 *
 * La verdad de tónica es la que SONÓ: autoComposerPhraseRoot + autoComposerKeyShift (los renders desde el 09-10 guardan
 * el desplazamiento; los de antes, sin él, cuentan como 0).
 *
 * Uso: node scripts/oido/vara-oido-del-tema.js [--max=N] [--detalle] [--peso-graves=N] (pesoGraves de tonalidadDe)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const OidoDelTema = require('../../src/audio/oido-del-tema.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const CARPETA_WAV = path.join(RAIZ, 'reportes', 'oido', 'wav');
const FRECUENCIA = 22050;
const MAXIMO = Number((process.argv.find((argumento) => argumento.startsWith('--max=')) || '').slice(6)) || Infinity;
const DETALLE = process.argv.includes('--detalle');
const PESO_GRAVES = Number((process.argv.find((argumento) => argumento.startsWith('--peso-graves=')) || '').slice(14));
const ESCALA_DE_MODO_CLARO = /^(major|ionian|mixolydian|lydian|minor|aeolian|dorian|phrygian|harmonicMinor|melodicMinor|naturalMinor)$/i;
const ESCALAS_MENORES = /minor|aeolian|dorian|phrygian|harmonic|melodic|arabic|hijaz|blues|locrian/i;

function rendersLimpios() {
  const lista = [];
  for (const carpeta of fs.readdirSync(CARPETA_WAV)) {
    const ruta = path.join(CARPETA_WAV, carpeta);
    if (!fs.statSync(ruta).isDirectory()) continue;
    for (const archivo of fs.readdirSync(ruta)) {
      if (!archivo.endsWith('.json')) continue;
      const wav = path.join(ruta, archivo.replace(/\.json$/, '.wav'));
      if (!fs.existsSync(wav)) continue;
      let informe;
      try { informe = JSON.parse(fs.readFileSync(path.join(ruta, archivo), 'utf8')); } catch (error) { continue; }
      const knobs = Object.keys(informe.overrides || {}).filter((clave) => clave !== '__forceSongRecipe');
      if (!(informe.bpm > 0) || knobs.length || informe.pistaSola || (informe.cambios && Object.keys(informe.cambios).length)) continue;
      lista.push({ wav, informe, nombre: `${carpeta}/${archivo.replace(/\.json$/, '')}` });
    }
  }
  return lista;
}

function decodificar(wav) {
  const proceso = spawnSync('ffmpeg', ['-v', 'error', '-i', wav, '-ac', '1', '-ar', String(FRECUENCIA), '-f', 'f32le', '-'],
    { maxBuffer: 1 << 30 });
  if (proceso.status !== 0) return null;
  return new Float32Array(proceso.stdout.buffer, proceso.stdout.byteOffset, proceso.stdout.byteLength / 4);
}

const cerca = (medido, verdad) => Math.abs(medido - verdad) / verdad <= 0.04;

const renders = rendersLimpios().slice(0, MAXIMO);
let acierto1 = 0; let acierto2 = 0; let conTonica = 0; let tonicaExacta = 0; let tonicaORelativa = 0; let tonalidadEntera = 0;
let modoJuzgable = 0; let modoBien = 0;
let milisegundos = 0; let segundosDeAudio = 0;
const fallosDeTempo = {};
for (const { wav, informe, nombre } of renders) {
  const muestras = decodificar(wav);
  if (!muestras) continue;
  const inicio = process.hrtime.bigint();
  const tempo = OidoDelTema.tempoDe(muestras, FRECUENCIA);
  const tono = OidoDelTema.tonalidadDe(muestras, FRECUENCIA, Number.isFinite(PESO_GRAVES) ? { pesoGraves: PESO_GRAVES } : undefined);
  milisegundos += Number(process.hrtime.bigint() - inicio) / 1e6;
  segundosDeAudio += muestras.length / FRECUENCIA;
  const verdad = Number(informe.bpm);
  const medido = tempo ? tempo.bpm : 0;
  const bien1 = cerca(medido, verdad);
  const bien2 = bien1 || [2, 0.5, 3, 1 / 3].some((factor) => cerca(medido, verdad * factor));
  acierto1 += bien1; acierto2 += bien2;
  if (!bien2) fallosDeTempo[informe.generoPedido] = (fallosDeTempo[informe.generoPedido] || 0) + 1;
  let textoTono = '';
  if (Number.isInteger(informe.tonicaAlAcabar) && tono) {
    conTonica += 1;
    const tonicaQueSono = (((informe.tonicaAlAcabar + (Number(informe.desplazamientoAlAcabar) || 0)) % 12) + 12) % 12;
    const menorDeVerdad = ESCALAS_MENORES.test(String(informe.escalaAlAcabar || ''));
    const relativa = menorDeVerdad ? (tonicaQueSono + 3) % 12 : (tonicaQueSono + 9) % 12;
    const exacta = tono.tonica === tonicaQueSono;
    tonicaExacta += exacta;
    tonicaORelativa += exacta || tono.tonica === relativa;
    // Tónica Y modo (09-10): con la tónica bien y el modo mal, imponerTono acaba en la relativa equivocada (Fa → Re menor).
    tonalidadEntera += exacta && tono.menor === menorDeVerdad;
    // EL MODO, SOLO DONDE LA ESCALA LO DICE CLARO (11-10): blues, árabe/hijaz y las pentatónicas suenan con acorde MAYOR
    // sobre la tónica aunque se cuenten «menores» (medido: en sus «fallos» el acorde detectado sobre la tónica era
    // mayor, 0,5-1,6 frente a 0). Con la tónica bien y escala clara, el perfil acierta el modo 44/55; decidirlo por
    // el acorde de la tónica daba 40/55. No es un fallo del detector: dice lo que suena.
    if (exacta && ESCALA_DE_MODO_CLARO.test(String(informe.escalaAlAcabar || ''))) { modoJuzgable += 1; modoBien += tono.menor === menorDeVerdad; }
    textoTono = ` · tono ${tono.nombre} (verdad ${OidoDelTema.NOMBRES[tonicaQueSono]} ${informe.escalaAlAcabar})`;
  }
  if (DETALLE) console.log(`  ${bien1 ? '✓' : bien2 ? '½' : '✗'} ${nombre.padEnd(48)} ${verdad} → ${medido} BPM${textoTono}`);
}

const total = renders.length;
const porciento = (parte, todo) => (todo ? `${Math.round((100 * parte) / todo)} %` : '—');
console.log(`\n  OÍDO DEL TEMA · ${total} renders del motor`);
console.log(`  tempo: a ±4 % ${porciento(acierto1, total)} · contando doble/mitad/×3 ${porciento(acierto2, total)}`);
console.log(`  tónica: ${conTonica ? `exacta ${porciento(tonicaExacta, conTonica)} · o su relativa ${porciento(tonicaORelativa, conTonica)} · tónica y modo ${porciento(tonalidadEntera, conTonica)} (de ${conTonica} con verdad)` : 'ningún render con tónica en su json todavía (llegan con el corpus nocturno)'}`);
if (modoJuzgable) console.log(`  modo (con la tónica bien y escala de modo claro): ${porciento(modoBien, modoJuzgable)} (de ${modoJuzgable})`);
console.log(`  coste: ${(milisegundos / Math.max(1, segundosDeAudio)).toFixed(1)} ms por segundo de audio`);
if (Object.keys(fallosDeTempo).length) console.log(`  tempo fallado (ni doble ni mitad) por género: ${Object.entries(fallosDeTempo).sort((a, b) => b[1] - a[1]).map(([genero, cuenta]) => `${genero} ${cuenta}`).join(' · ')}`);
console.log();
