#!/usr/bin/env node
/**
 * ESTIRAMIENTO DE BANCOS — "¿por qué este instrumento suena sintético?"
 * ============================================================================
 * Un sampler reproduce cada nota estirando la muestra más cercana. Cuanto más lejos queda
 * esa muestra, más se desplazan los FORMANTES: el timbre "cambia de color" según la nota y
 * el oído lo identifica como artificial. No es falta de calidad del material — es falta de
 * COBERTURA, y por eso no se arregla regrabando: se arregla añadiendo notas intermedias.
 *
 * Nacido de un oído concreto: "las guitarras de flamenco a veces suenan sintéticas, igual
 * que trompetas, saxofón, violines".
 *
 * OJO al historial de esta herramienta, porque la primera respuesta que dio fue FALSA: dijo
 * que la guitarra española estaba bien ("45 muestras, ~2 semitonos") contando ARCHIVOS. Eran
 * 45 archivos pero solo 9 notas —el resto eran dinámicas de la misma nota— y encima cada
 * archivo era una grabación multi-nota de 130 s que el manifest declaraba como una sola
 * zona. El banco estaba roto de verdad y el usuario tenía razón; la medida lo tapó.
 * De ahí las dos reglas de abajo: contar NOTAS (no archivos) y REPORTAR lo que no se sabe leer.
 *
 * Qué mide, por banco de assets/multisamples/ready-lite:
 *   · st/muestra — semitonos que cubre cada muestra de media. ≥5 = el timbre viaja.
 *   · hueco máx  — el mayor salto entre dos muestras consecutivas. Es el PEOR CASO real:
 *                  un hueco de 12 significa una octava entera tocada desde una sola muestra.
 *
 * Un hueco máximo muy por encima de la media delata un AGUJERO (un registro sin cubrir),
 * que suena peor que un banco uniformemente escaso: dentro del agujero el instrumento
 * cambia de carácter y fuera suena bien, y eso el oído lo nota como "a veces suena raro".
 *
 * Uso:  node scripts/audit/estiramiento-bancos.js   (npm run audit:estiramiento)
 *       --todos   lista todos los bancos, no solo los 22 peores
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const DIR = path.join(RAIZ, 'assets', 'multisamples');
const TODOS = process.argv.includes('--todos');

const NOTAS = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };

// PARSEO DE NOMBRES — dos errores ya cometidos aquí, ambos del mismo tipo: el medidor
// creyendo entender un nombre que no entendía.
//
//   1) El sufijo `_01`, `_02`… NO es nota MIDI, es el número de VARIACIÓN (round-robin).
//      Leerlo como midi convertía `kalimba/1_01.wav` en "nota 1" y el banco salía con un
//      rango absurdo de 52 semitonos y un agujero inventado.
//   2) El parser solo entendía UNA convención de las cinco que hay en el repo, así que
//      medía 33 bancos de 93 y **descartaba los otros 60 en silencio** — entre ellos
//      violín, viola, trompeta y guitarra flamenca, justo los que el usuario reportaba
//      como sintéticos. Un punto ciego del 65% en el sitio exacto de la queja.
//
// De ahí la regla de esta herramienta: lo que no sepa leer se REPORTA, nunca se calla.
//
// Convenciones reales del repo, en orden de prioridad (la primera que case gana):
//   Violin.arco.mf.sulA.A4B4.mono.wav → Philharmonia: la muestra cubre un RANGO de notas;
//                                       la raíz es la primera (A4).
//   A3vH.wav · As2_v3.wav · gtr-A1-33.wav · Accordion_A4.wav → NOTA delimitada
//                                       (# o "s" para sostenido, "b" para bemol).
//   trumpet_52_ff.flac · folkharp_48.wav · tuba-24.mp3 → midi crudo delimitado, solo en
//                                       rango de instrumento (24-108) y sin cero a la
//                                       izquierda: así `_01` no puede colarse como nota.
const RANGO_INSTRUMENTO_MIN = 24;
const RANGO_INSTRUMENTO_MAX = 108;

function midiDeNota(letra, alteracion, octava) {
  let midi = NOTAS[letra.toUpperCase()] + (Number(octava) + 1) * 12;
  const alt = (alteracion || '').toLowerCase();
  if (alt === '#' || alt === 's') midi += 1;
  else if (alt === 'b') midi -= 1;
  return midi;
}

function midiDeArchivo(nombre) {
  const base = nombre.replace(/\.(wav|flac|ogg|mp3|m4a)$/i, '');

  // 1) Philharmonia: un segmento entre puntos que son DOS notas seguidas (rango cubierto).
  const porRango = base.match(/(?:^|\.)([A-G])(#|s|b)?(-?\d)([A-G])(#|s|b)?(-?\d)(?:\.|$)/);
  if (porRango) return midiDeNota(porRango[1], porRango[2], porRango[3]);

  // 2) Nota delimitada en cualquier posición: `A3`, `gtr-A1-33`, `Accordion_A4`, `As2_v3`.
  //    Se exige delimitador (o inicio) antes para no leer la "e" de "trumpet" como nota.
  const porNota = base.match(/(?:^|[._\- ])([A-G])(#|s|b)?(-?\d)(?=$|[._\- v])/);
  if (porNota) return midiDeNota(porNota[1], porNota[2], porNota[3]);

  // 3) midi crudo delimitado. El cero a la izquierda delata una variación, no una nota.
  for (const trozo of base.split(/[._\- ]+/)) {
    if (!/^\d{2,3}$/.test(trozo) || trozo[0] === '0') continue;
    const midi = Number(trozo);
    if (midi >= RANGO_INSTRUMENTO_MIN && midi <= RANGO_INSTRUMENTO_MAX) return midi;
  }
  return null;
}

const ES_AUDIO = /\.(wav|flac|ogg|mp3|m4a)$/i;

// Se cuentan NOTAS DISTINTAS, no archivos. `violin_56.wav`, `violin_56_ff.wav` y
// `violin_56_ff_t.wav` son la misma nota en tres dinámicas/articulaciones: enriquecen el
// realismo, pero NO acortan la distancia a la nota vecina, que es lo que estira el timbre.
// Contar archivos daba 98 "muestras" en un banco con ~30 notas y lo hacía parecer sano.
function medirBanco(directorio) {
  const notasDistintas = new Set();
  const ilegibles = [];
  let archivosDeAudio = 0;
  for (const archivo of fs.readdirSync(directorio)) {
    if (!ES_AUDIO.test(archivo)) continue;
    archivosDeAudio += 1;
    const midi = midiDeArchivo(archivo);
    if (midi !== null && midi > 0 && midi < 128) notasDistintas.add(midi);
    else ilegibles.push(archivo);
  }
  if (notasDistintas.size < 2) {
    return { ilegible: true, n: notasDistintas.size, muestras: archivosDeAudio, ejemplo: ilegibles[0] || null };
  }
  const midis = [...notasDistintas];
  midis.sort((a, b) => a - b);
  const rango = midis[midis.length - 1] - midis[0];
  let huecoMaximo = 0;
  for (let i = 1; i < midis.length; i += 1) huecoMaximo = Math.max(huecoMaximo, midis[i] - midis[i - 1]);
  return {
    n: midis.length,
    rango,
    medio: Number((rango / (midis.length - 1)).toFixed(1)),
    huecoMaximo,
    capas: archivosDeAudio,
  };
}

const raizBancos = path.join(DIR, 'ready-lite');
if (!fs.existsSync(raizBancos)) {
  console.error(`  No existe ${path.relative(RAIZ, raizBancos)} — nada que medir.`);
  process.exit(0);
}

// LA FUENTE DE VERDAD ES EL MANIFEST, NO LA CARPETA. Un directorio de muestras no suena;
// suena lo que un manifest declara. Medir carpetas hacía dos cosas mal a la vez: contaba
// bancos HUÉRFANOS (`violin/`, `cello/`, `guitar-spanish/` quedaron sin usar al trocearlos,
// y seguían saliendo en el informe como "muy estirados") y no veía el midi que el manifest
// asigna a cada archivo cuando el nombre no lo dice.
function medirDesdeManifest(rutaManifest) {
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(rutaManifest, 'utf8'));
  } catch { return null; }
  const zonas = Array.isArray(manifest.files) ? manifest.files : [];
  if (!zonas.length) return null;
  const notasDistintas = new Set();
  const carpetas = new Set();
  for (const zona of zonas) {
    // La CARPETA se registra SIEMPRE (2026-08-13): antes, un manifest de una sola
    // nota o sin `midi` numérico se descartaba entero y sus carpetas no entraban en
    // carpetasUsadas → finger-cymbals, bass-electric-real y bass-electric-cc0 salían
    // como "huérfanas" SONANDO — la lista de borrado invitaba a enmudecerlas.
    if (zona && typeof zona.file === 'string') {
      // La carpeta que cuenta es la de PRIMER NIVEL bajo ready-lite (2026-08-13):
      // bass-electric guarda sus wavs en subdirectorios ("bass-electric-real/Fingered
      // and Picked/Samples/…") y el basename(dirname()) devolvía "Samples" — la
      // carpeta real seguía saliendo como huérfana.
      const trasReadyLite = zona.file.match(/ready-lite\/([^/]+)\//);
      carpetas.add(trasReadyLite ? trasReadyLite[1] : path.basename(path.dirname(zona.file)));
    }
    if (!zona || typeof zona.midi !== 'number') continue;
    notasDistintas.add(zona.midi);
  }
  if (notasDistintas.size < 2) return { soloCarpetas: true, carpetas: [...carpetas] };
  const midis = [...notasDistintas].sort((a, b) => a - b);
  const rango = midis[midis.length - 1] - midis[0];
  let huecoMaximo = 0;
  for (let i = 1; i < midis.length; i += 1) huecoMaximo = Math.max(huecoMaximo, midis[i] - midis[i - 1]);
  return {
    n: midis.length,
    rango,
    medio: Number((rango / (midis.length - 1)).toFixed(1)),
    huecoMaximo,
    capas: zonas.length,
    carpetas: [...carpetas],
  };
}

const filas = [];
const noLegibles = [];
const carpetasUsadas = new Set();
for (const archivo of fs.readdirSync(DIR)) {
  if (!/-manifest\.json$/.test(archivo)) continue;
  const banco = archivo.replace('-manifest.json', '');
  const medida = medirDesdeManifest(path.join(DIR, archivo));
  if (!medida) continue;
  for (const carpeta of medida.carpetas) carpetasUsadas.add(carpeta);
  if (medida.soloCarpetas) continue;   // no medible (1 nota), pero sus carpetas SÍ suenan
  filas.push({ banco, ...medida });
}

// Los bancos en disco que nadie referencia: material muerto que ocupa sitio y —lo
// importante— ensucia cualquier medida que se haga sobre carpetas.
//
// NO basta con mirar los manifests: la batería real, las texturas industriales y el
// didgeridoo se cargan con la ruta CABLEADA en código (src/audio/real-drum-samples.js y
// compañía). La primera versión de esta comprobación los daba por huérfanos — es decir,
// invitaba a borrar la batería. Por eso se rastrea también el código fuente.
function carpetasCitadasEnCodigo() {
  const citadas = new Set();
  const raizSrc = path.join(RAIZ, 'src');
  const pendientes = [raizSrc];
  while (pendientes.length) {
    const actual = pendientes.pop();
    for (const entrada of fs.readdirSync(actual, { withFileTypes: true })) {
      const completa = path.join(actual, entrada.name);
      if (entrada.isDirectory()) { pendientes.push(completa); continue; }
      if (!entrada.name.endsWith('.js')) continue;
      const texto = fs.readFileSync(completa, 'utf8');
      for (const cita of texto.matchAll(/ready-lite\/([A-Za-z0-9_-]+)/g)) citadas.add(cita[1]);
    }
  }
  return citadas;
}

const citadasEnCodigo = fs.existsSync(path.join(RAIZ, 'src')) ? carpetasCitadasEnCodigo() : new Set();
const huerfanos = [];
for (const carpeta of fs.readdirSync(raizBancos)) {
  const directorio = path.join(raizBancos, carpeta);
  if (!fs.statSync(directorio).isDirectory()) continue;
  if (!carpetasUsadas.has(carpeta) && !citadasEnCodigo.has(carpeta)) huerfanos.push(carpeta);
}

filas.sort((a, b) => b.medio - a.medio);

console.log(`\n  ESTIRAMIENTO DE BANCOS — ${filas.length} bancos medidos`
  + (noLegibles.length ? ` · ${noLegibles.length} SIN MEDIR` : '') + '\n');
console.log('  banco                muestras  rango(st)  st/muestra  hueco máx');
for (const f of filas.slice(0, TODOS ? filas.length : 22)) {
  const alerta = f.medio >= 5 ? '  ⚠ MUY estirado' : (f.medio >= 3.5 ? '  ⚠ justo' : '');
  const agujero = f.huecoMaximo >= f.medio * 2.5 && f.huecoMaximo >= 8 ? '  ← AGUJERO' : '';
  console.log(
    '  ' + f.banco.padEnd(20) + String(f.n).padStart(8) + String(f.rango).padStart(11)
    + String(f.medio).padStart(12) + String(f.huecoMaximo).padStart(11) + alerta + agujero,
  );
}
const estirados = filas.filter((f) => f.medio >= 5).length;
const agujeros = filas.filter((f) => f.huecoMaximo >= f.medio * 2.5 && f.huecoMaximo >= 8).length;
console.log(`\n  ${estirados} muy estirados (≥5 st/muestra) · ${agujeros} con agujero de registro`);

// Lo que no se sabe leer se DICE. Un banco descartado en silencio es un banco que parece
// sano en el informe: exactamente cómo este medidor se dejó fuera violín y trompeta.
if (noLegibles.length) {
  console.log(`\n  ⚠ SIN MEDIR — ${noLegibles.length} bancos cuyos nombres no se saben leer:`);
  for (const b of noLegibles) {
    console.log(`    ${b.banco.padEnd(22)} ${String(b.muestras).padStart(4)} muestras`
      + (b.ejemplo ? `   ej: ${b.ejemplo}` : ''));
  }
  console.log('    (no significa que estén bien ni mal — significa que NO se han medido)');
}

if (huerfanos.length) {
  console.log(`\n  CARPETAS HUÉRFANAS — ${huerfanos.length} bancos en disco que ningún manifest usa:`);
  console.log('    ' + huerfanos.join(', '));
  console.log('    (fuentes originales tras trocear, o material abandonado: no suenan)');
}
if (!TODOS && filas.length > 22) console.log('  (--todos para la lista completa)');
console.log('');
