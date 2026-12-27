#!/usr/bin/env node
/**
 * AUDITORÍA CONTRA REFERENTES REALES — ¿el motor está en los parámetros del género?
 * ============================================================================
 * Las auditorías internas comparan el motor consigo mismo: miden cobertura de tablas,
 * coherencia entre módulos, ausencia de patologías. Todas pueden salir en verde con un
 * género que no se parece a lo que dice ser.
 *
 * Esto compara contra el MUNDO: los valores canónicos de cada género, los de los discos.
 * No es opinión — el tempo, el compás y el modo de un estilo son datos objetivos y
 * verificables contra cualquier tema de referencia (los que se citan aquí son estándares
 * del repertorio, elegidos por ser inequívocos).
 *
 * LÍMITE HONESTO: esto audita PARÁMETROS, no sonido. Que el tempo y el modo sean correctos
 * no garantiza que suene bien; que estén mal garantiza que NO puede sonar bien. Sirve para
 * lo segundo. El oído sigue siendo la última palabra y ninguna herramienta lo sustituye.
 *
 * Uso: node scripts/audit/auditoria-referentes.js [--todos]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');

// ── Referentes canónicos ────────────────────────────────────────────────────────────────
// bpm: [min, max] del estilo tal y como se toca y se cuenta en su propia tradición.
// nota: cuando la convención de conteo es ambigua (half-time, compases de 2) se dice cuál
// se está usando, porque comparar sin eso da falsos positivos.
const REFERENTES = {
  // ── Electrónica de club ──
  house:       { bpm: [118, 130], ref: 'Frankie Knuckles, "Your Love" · Daft Punk, "One More Time" (123)' },
  deephouse:   { bpm: [115, 125], ref: 'Larry Heard, "Can You Feel It" (120)' },
  techhouse:   { bpm: [122, 128], ref: 'Green Velvet / Hot Since 82 (125)' },
  techno:      { bpm: [125, 150], ref: 'Jeff Mills · Underground Resistance (135-145)' },
  hardtechno:  { bpm: [145, 175], ref: 'Schranz / Chris Liebing (150-170)' },
  minimal:     { bpm: [120, 130], ref: 'Richie Hawtin, "Plastikman" (125)' },
  acid:        { bpm: [120, 140], ref: 'Phuture, "Acid Tracks" (120) · acid techno (135)' },
  trance:      { bpm: [130, 145], ref: 'Robert Miles "Children" (135) · Tiësto (138)' },
  psytrance:   { bpm: [138, 148], ref: 'Infected Mushroom (145)' },
  goa:         { bpm: [135, 150], ref: 'Astral Projection (145)' },
  edm:         { bpm: [124, 132], ref: 'big room: Avicii, Swedish House Mafia (128)' },
  synthwave:   { bpm: [80, 120],  ref: 'Kavinsky, "Nightcall" (86) · Carpenter Brut' },
  // Palimpsesto es un género PROPIO del proyecto (no existe fuera): el referente es su
  // propia definición — corpus con memoria, contemplativo, el ataque como material. El
  // rango se fija aquí para que la deriva de tempo no pase desapercibida como en dark.
  // 92 → 124 (2026-08-12): NO es deriva, es una decisión artística tomada en el commit
  // "palimpsesto más duro — la erosión con cuerpo, que raspar un pergamino es un acto
  // violento", que subió AUTO_COMPOSER_GENRE_TEMPOS a 70-124. El referente se quedó en 92 y
  // este check llevaba desde entonces en rojo por un cambio DELIBERADO: un aviso permanente
  // que nadie puede atender es ruido, y acaba tapando la deriva de verdad que vigila.
  // Se actualiza a la definición vigente; si algún día el tempo se va sin querer, vuelve a
  // saltar. (En un género con referente EXTERNO —dnb a 174— no se tocaría el canónico: allí
  // el que está mal es el motor.)
  palimpsesto: { bpm: [70, 124],  ref: 'género propio: definido en palimpsesto-corpus.js (rango ampliado 2026-08-12)' },
  // ── Bass y duros ──
  drumandbass: { bpm: [168, 180], ref: 'Goldie · Pendulum (174 es el estándar)' },
  jungle:      { bpm: [160, 180], ref: 'Congo Natty · amen break a 165-175' },
  breakbeat:   { bpm: [128, 145], ref: 'The Prodigy, "Firestarter" (140)' },
  dubstep:     { bpm: [138, 142], ref: 'Skream, Benga — 140 es LA cifra del género' },
  gabber:      { bpm: [160, 200], ref: 'Rotterdam Terror Corps (180+)' },
  hardcore:    { bpm: [155, 200], ref: 'happy hardcore 170 · gabber 180+' },
  industrial:  { bpm: [110, 150], ref: 'Nine Inch Nails · Ministry (120-140)' },
  // ── Urbano ──
  hiphop:      { bpm: [80, 100],  ref: 'boom bap: DJ Premier, Nas (90)' },
  trap:        { bpm: [130, 150], ref: 'contado en 4/4 rápido; el pulso PERCIBIDO es la mitad (70)' },
  drill:       { bpm: [138, 150], ref: 'UK drill: Headie One (140)' },
  reggaeton:   { bpm: [88, 100],  ref: 'dembow: Daddy Yankee (94)' },
  afrobeats:   { bpm: [100, 118], ref: 'Burna Boy, Wizkid (105-115)' },
  raggamuffin: { bpm: [85, 105],  ref: 'dancehall digital: Shabba Ranks (95)' },
  // ── Bandas ──
  rock:        { bpm: [95, 140],  ref: 'AC/DC (120) · Led Zeppelin (100-130)' },
  hardrock:    { bpm: [110, 145], ref: 'Deep Purple, "Highway Star" (135)' },
  punk:        { bpm: [150, 200], ref: 'Ramones (170-180) · hardcore punk (200+)' },
  metal:       { bpm: [120, 200], ref: 'Metallica (120-200 según tema)' },
  grunge:      { bpm: [90, 130],  ref: 'Nirvana, "Smells Like Teen Spirit" (117)' },
  funkrock:    { bpm: [95, 125],  ref: 'RHCP (100-120)' },
  pop:         { bpm: [95, 130],  ref: 'el grueso del pop comercial vive en 100-128' },
  ska:         { bpm: [130, 190], ref: 'ska jamaicano (130-150) · 2 Tone: The Specials (150-180)' },
  reggae:      { bpm: [60, 90],   ref: 'one drop: Bob Marley (75-85)' },
  // ── Raíces y groove ──
  jazz:        { bpm: [100, 260], ref: 'balada (60-90) · medium swing (120-180) · bebop (240+)' },
  blues:       { bpm: [60, 130],  ref: 'slow blues (60-80) · shuffle (120)' },
  funk:        { bpm: [95, 125],  ref: 'James Brown (100-120)' },
  soul:        { bpm: [80, 115],  ref: 'Motown (100-120) · soul lento (70-90)' },
  bossanova:   { bpm: [120, 145], ref: '"Garota de Ipanema" ~130 contando la negra' },
  // AMBIGUO — la clave ocupa DOS compases y la salsa se cuenta indistintamente en 4 rápido
  // (180-200) o en 2 (90-100). Con 16 pasos por compás no se puede decidir cuál usa el motor
  // sin medirlo a oído, así que no se juzga.
  salsa:       { convencionPropia: 'clave a dos compases; se cuenta en 4 rápido o en 2' },
  latin:       { bpm: [95, 130],  ref: 'cumbia/latin pop (100-120)' },
  // ── Del mundo ──
  // CONVENCIÓN PROPIA — no comparable con el BPM de un disco. El motor cuenta UN PASO POR
  // TIEMPO del compás de 12 (acentos en los pasos 0/5/9), no negras: a 64-104 el compás de
  // 12 dura 1.7-2.8 s, que es una bulería RÁPIDA. Comparado a lo bruto salía "un 40% lento"
  // y es justo al revés. Se excluye para no dar un falso positivo.
  flamenco:    { convencionPropia: 'un paso = un tiempo del compás de 12, no negras' },
  celtic:      { bpm: [110, 130], ref: 'jig 116-126 · reel 108-120 (por compás de 6/8 o 4/4)' },
  balkan:      { bpm: [110, 160], ref: 'horo búlgaro y brass roma (120-150)' },
  balkanbeats: { bpm: [120, 145], ref: 'Balkan Beat Box (125-140)' },
  gypsyswing:  { bpm: [100, 240], ref: 'Django: "Nuages" (balada, ~100) hasta "Minor Swing" (~200) y bebop (240)' },
  arabic:      { bpm: [90, 140],  ref: 'maqsum/baladi (100-130)' },
  indian:      { bpm: [70, 140],  ref: 'depende del tala; teental medio 90-120' },
  asiandub:    { bpm: [140, 175], ref: 'Asian Dub Foundation, base jungle (160-172)' },
  // ── Atmósferas y orquesta ──
  ambient:     { bpm: [50, 90],   ref: 'Brian Eno — el pulso es casi irrelevante' },
  newage:      { bpm: [55, 90],   ref: 'Enya (60-80)' },
  chillout:    { bpm: [70, 110],  ref: 'Café del Mar (85-105)' },
  lofi:        { bpm: [70, 90],   ref: 'lofi hip hop: Nujabes (80-88)' },
  cinematic:   { bpm: [60, 120],  ref: 'Zimmer/Williams — muy variable' },
  classical:   { bpm: [60, 160],  ref: 'adagio 60 · allegro 120-160' },
  orchestral:  { bpm: [60, 160],  ref: 'igual que classical: el tempo lo pone la obra' },
};

// ── Modo y compás canónicos ──────────────────────────────────────────────────────────────
// modos: los que un músico del estilo usaría. No es "los únicos posibles" — es que si un
// género NO tiene ninguno de estos entre sus escalas preferidas, está tocando en un color
// que no es el suyo, y eso se oye antes que cualquier otra cosa.
const MODOS = {
  flamenco:   { debe: ['phrygian'], ref: 'cadencia andaluza: el frigio ES el flamenco' },
  arabic:     { debe: ['arabic', 'phrygian', 'harmonicMinor'], ref: 'maqam hijaz = 2ª bemol + 2ª aumentada' },
  balkan:     { debe: ['phrygian', 'harmonicMinor', 'hungarian', 'arabic'], ref: 'hicaz otomano: la 2ª aumentada' },
  balkanbeats:{ debe: ['phrygian', 'harmonicMinor', 'hungarian'], ref: 'igual que balkan sobre base electrónica' },
  gypsyswing: { debe: ['harmonicMinor', 'hungarian', 'melodicMinor'], ref: 'menor armónica y gitana húngara' },
  celtic:     { debe: ['mixolydian', 'dorian', 'major', 'aeolian'], ref: 'modal diatónico: mixolidio y dórico' },
  blues:      { debe: ['blues', 'minorPentatonic'], ref: 'escala de blues con la 5ª bemol' },
  jazz:       { debe: ['dorian', 'mixolydian', 'melodicMinor', 'major'], ref: 'modal + dominantes' },
  metal:      { debe: ['phrygian', 'minor', 'locrian', 'harmonicMinor'], ref: 'frigio y menor: el color oscuro' },
  indian:     { debe: ['arabic', 'phrygian', 'harmonicMinor'], ref: 'raga sobre motor de maqam' },
  reggae:     { debe: ['major', 'minor', 'mixolydian'], ref: 'diatónico simple' },
  bossanova:  { debe: ['major', 'lydian', 'dorian'], ref: 'mayor con extensiones' },
  acid:       { debe: ['phrygian', 'minor', 'minorPentatonic'], ref: 'la 303 vive del b2' },
  psytrance:  { debe: ['phrygian', 'harmonicMinor', 'minor'], ref: 'frigio oscuro' },
  goa:        { debe: ['phrygian', 'harmonicMinor', 'minor'], ref: 'frigio oscuro' },
};

// Compases que NO son 4/4. Si un género de métrica irregular lo toca en 4/4, deja de ser
// ese género — es lo primero que delata a un generador.
const COMPASES = {
  balkan:   { metro: 'aksak 7/8 y 9/8', detector: 'balkanMeter', ref: 'kopanica 11/8, racenica 7/8, gankino 9/8' },
  flamenco: { metro: 'compás de 12', detector: 'flamencoEsDoce', ref: 'soleá/bulería: 12 tiempos con acentos 12-3-6-8-10' },
  celtic:   { metro: '6/8 (jig)', detector: 'celtaIs68', ref: 'jig 6/8 · reel 4/4' },
};

function rangosDelMotor() {
  const texto = fs.readFileSync(path.join(repo, 'src', 'config', 'auto-composer.js'), 'utf8');
  const salida = {};
  for (const m of texto.matchAll(/^\s{2}([a-z0-9]+):\s*\{\s*min:\s*(\d+),\s*max:\s*(\d+)\s*\}/gm)) {
    salida[m[1]] = [Number(m[2]), Number(m[3])];
  }
  return salida;
}

// Fracción del rango DEL MOTOR que cae dentro del canónico: ¿está tocando tempos ajenos al
// género? Se mide así y no al revés a propósito. Un motor con un rango más ESTRECHO que el
// estilo no está mal —classical no hace adagios de 60 y es una decisión legítima—, pero uno
// que se sale sí: ahí toca a una velocidad que ese género no tiene. Medir "cuánto del estilo
// cubre" marcaba en rojo elecciones deliberadas, que es un falso positivo caro: manda a
// tocar lo que no está roto.
function solape(motor, referente) {
  const desde = Math.max(motor[0], referente[0]);
  const hasta = Math.min(motor[1], referente[1]);
  const comun = Math.max(0, hasta - desde);
  const anchoMotor = motor[1] - motor[0];
  return anchoMotor > 0 ? comun / anchoMotor : (comun > 0 ? 1 : 0);
}

function escalasDelMotor() {
  // DOS ficheros, no uno: los perfiles base están en auto-composer-profiles.js y una parte
  // de los géneros (metal, arabic, reggae, acid, blues, hardcore, reggaeton…) tiene los
  // suyos en auto-composer-genre-extensions.js. Leyendo solo el primero salían cinco
  // géneros "sin escalas" que en realidad las tienen bien puestas — un falso positivo que
  // habría mandado a arreglar lo que no estaba roto.
  const salida = {};
  for (const fichero of ['auto-composer-profiles.js', 'auto-composer-genre-extensions.js']) {
    let texto = '';
    try { texto = fs.readFileSync(path.join(repo, 'src', 'config', fichero), 'utf8'); } catch (e) { continue; }
    for (const m of texto.matchAll(/^\s{2,6}([a-z0-9]+):\s*\{[^}]*preferredScales:\s*\[([^\]]+)\]/gm)) {
      const escalas = m[2].replace(/["' ]/g, '').split(',').filter(Boolean);
      salida[m[1]] = [...new Set((salida[m[1]] || []).concat(escalas))];
    }
  }
  // La escala fijada por RECETA manda sobre el pool (ver reroll-song-variation): cuenta igual.
  const reroll = fs.readFileSync(path.join(repo, 'src', 'autocomposer', 'reroll-song-variation.js'), 'utf8');
  for (const m of reroll.matchAll(/([a-z]+)Family:\s*\[([\s\S]*?)\n\s{4}\],/g)) {
    const escalas = [...m[2].matchAll(/scale:\s*'([^']+)'/g)].map((x) => x[1]);
    if (!escalas.length) continue;
    const genero = m[1].toLowerCase();
    salida[genero] = [...new Set((salida[genero] || []).concat(escalas))];
  }
  return salida;
}

function detectoresDeCompas() {
  const encontrados = {};
  for (const [genero, dato] of Object.entries(COMPASES)) {
    const ficheros = fs.readdirSync(path.join(repo, 'src', 'autocomposer'));
    encontrados[genero] = ficheros.some((f) => {
      try {
        return fs.readFileSync(path.join(repo, 'src', 'autocomposer', f), 'utf8').includes(`function ${dato.detector}`);
      } catch (e) { return false; }
    });
  }
  return encontrados;
}

const motor = rangosDelMotor();
const filas = [];
for (const [genero, referente] of Object.entries(REFERENTES)) {
  if (referente.convencionPropia) { filas.push({ genero, convencionPropia: true, referente }); continue; }
  const rango = motor[genero];
  if (!rango) { filas.push({ genero, sinDato: true, referente }); continue; }
  const cubre = solape(rango, referente.bpm);
  // Desviación del CENTRO: dice hacia dónde está descolocado, no solo cuánto.
  const centroMotor = (rango[0] + rango[1]) / 2;
  const centroRef = (referente.bpm[0] + referente.bpm[1]) / 2;
  filas.push({
    genero, rango, referente, cubre,
    desvio: Math.round(100 * (centroMotor - centroRef) / centroRef),
  });
}

const problemas = filas.filter((f) => !f.sinDato && !f.convencionPropia && (f.cubre < 0.75 || Math.abs(f.desvio) >= 30));
problemas.sort((a, b) => a.cubre - b.cubre);
const correctos = filas.filter((f) => !f.sinDato && !f.convencionPropia && !problemas.includes(f));

console.log('\n  AUDITORÍA CONTRA REFERENTES REALES — TEMPO\n');
console.log('  Compara el rango del motor con el canónico del estilo. El tempo es un dato');
console.log('  objetivo: se verifica contra cualquier tema de referencia.\n');
if (problemas.length) {
  console.log('  ✗ DESVIADOS\n');
  console.log('  género         motor      canónico    dentro  desvío   referencia');
  for (const f of problemas) {
    const flecha = f.desvio < 0 ? 'LENTO' : 'RÁPIDO';
    console.log(`  ${f.genero.padEnd(13)}${(f.rango[0] + '-' + f.rango[1]).padEnd(11)}${(f.referente.bpm[0] + '-' + f.referente.bpm[1]).padEnd(12)}${String(Math.round(f.cubre * 100) + '%').padStart(5)}   ${(f.desvio > 0 ? '+' : '') + f.desvio + '% ' + flecha}`);
    console.log(`  ${''.padEnd(13)}${f.referente.ref}`);
  }
}
console.log(`\n  ✓ EN RANGO: ${correctos.length} géneros`);
if (process.argv.includes('--todos')) {
  for (const f of correctos) {
    console.log(`  ${f.genero.padEnd(13)}${(f.rango[0] + '-' + f.rango[1]).padEnd(11)}${(f.referente.bpm[0] + '-' + f.referente.bpm[1]).padEnd(12)}${String(Math.round(f.cubre * 100) + '%').padStart(5)}`);
  }
}
const propias = filas.filter((f) => f.convencionPropia);
if (propias.length) {
  console.log('\n  ~ CONVENCIÓN PROPIA (no comparable con el BPM de un disco)\n');
  for (const f of propias) console.log(`  ${f.genero.padEnd(13)}${f.referente.convencionPropia}`);
}
const sinReferente = Object.keys(motor).filter((g) => !REFERENTES[g]);
if (sinReferente.length) console.log(`\n  sin referente definido (${sinReferente.length}): ${sinReferente.join(', ')}`);
console.log(`\n  ${filas.length} géneros auditados · ${problemas.length} desviados · ${correctos.length} correctos`);
// ── MODO ────────────────────────────────────────────────────────────────────────────────
const escalas = escalasDelMotor();
const modosMal = [];
const modosBien = [];
for (const [genero, esperado] of Object.entries(MODOS)) {
  const tiene = escalas[genero];
  if (!tiene) { modosMal.push({ genero, esperado, tiene: null }); continue; }
  const acierta = esperado.debe.some((m) => tiene.includes(m));
  (acierta ? modosBien : modosMal).push({ genero, esperado, tiene });
}
console.log('\n\n  MODO Y ESCALA\n');
if (modosMal.length) {
  for (const m of modosMal) {
    console.log(`  ✗ ${m.genero.padEnd(13)}usa [${(m.tiene || ['— sin escalas —']).join(', ')}]`);
    console.log(`  ${''.padEnd(15)}esperado alguno de [${m.esperado.debe.join(', ')}] — ${m.esperado.ref}`);
  }
} 
console.log(`  ✓ ${modosBien.length} de ${modosBien.length + modosMal.length} géneros en su modo`);

// ── COMPÁS ──────────────────────────────────────────────────────────────────────────────
const compases = detectoresDeCompas();
console.log('\n  COMPÁS (géneros de métrica NO 4/4)\n');
for (const [genero, dato] of Object.entries(COMPASES)) {
  const ok = compases[genero];
  console.log(`  ${ok ? '✓' : '✗'} ${genero.padEnd(13)}${dato.metro.padEnd(20)}${ok ? 'implementado' : 'SIN implementar — sonaría en 4/4'}`);
  console.log(`  ${''.padEnd(15)}${dato.ref}`);
}

console.log('\n  LÍMITE: esto audita PARÁMETROS, no sonido. Que el tempo sea correcto no garantiza');
console.log('  que suene bien; que esté mal garantiza que no puede sonar bien.\n');
