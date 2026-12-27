#!/usr/bin/env node
/**
 * GUARDIÁN: CARAS SIN INTENCIÓN Y PROGRESIONES DECORATIVAS
 * ============================================================================
 * Dos clases de error cazadas A MANO el 2026-09-03 (fusión y luego 12 familias más):
 *
 *   1) FAMILIA HETEROGÉNEA SIN INTENCIÓN. Una familia cuyas caras van de la balada al
 *      baile (bpm dispares, emociones distintas) y ninguna declara `intencion` → todas
 *      corren con la intención por defecto del género: la balada de pop era "festiva",
 *      el dub "festivo", el doom "visceral". La intención manda rubato, densidad y
 *      aspereza en el director artístico; una cara íntima no es una festiva.
 *
 *   2) PROGRESIÓN DECORATIVA. `progression` en una cara solo actúa en los géneros que
 *      pasan por macro-harmony-plan. En los de BANDA la armonía la pone band-composer
 *      (CHORD_PROGRESSIONS) y en los MAQAM el motor maqam: ahí el campo es letra muerta
 *      y quien lo edite creerá que cambia el sonido (salsa/metal, cazado ese día).
 *
 *   3) PROGRESIÓN INEXISTENTE. Una clave que no está en el <select #harmonyProgression>
 *      es inerte (regla del motor: sin option = inerte). Falla SIEMPRE, sin baseline.
 *
 * Las dos primeras tienen baseline (la deuda vieja está vista); el guardián falla solo
 * con ofensores NUEVOS. --update-baseline la congela.
 *
 * Uso: node scripts/audit/check-caras-intencion.js [--verbose] [--update-baseline]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const BASELINE = path.join(__dirname, 'caras-intencion-baseline.json');
const verbose = process.argv.includes('--verbose');

// El catálogo de caras salió a su propio archivo el 2026-09-21; las reglas siguen en el reroll.
const fuente = leer('src/autocomposer/recetas-y-paletas-data.js') + leer('src/autocomposer/reroll-song-variation.js');
const bandComposer = leer('src/autodj/band-composer-data.js') + leer('src/autodj/band-composer.js');
const maqam = leer('src/music/maqam-tuning.js');
const html = leer('index.html');

// Género → familia (la tabla del propio reroll), invertida.
const generosPorFamilia = new Map();
const tablaFam = fuente.match(/const GENRE_RECIPE_FAMILY = \{([\s\S]*?)\n\s*\};/);
if (!tablaFam) { console.error('  No encuentro GENRE_RECIPE_FAMILY. ABORTADO.'); process.exit(2); }
for (const m of tablaFam[1].matchAll(/([a-z]+):\s*'([a-zA-Z]+)'/g)) {
  if (!generosPorFamilia.has(m[2])) generosPorFamilia.set(m[2], []);
  generosPorFamilia.get(m[2]).push(m[1]);
}
const bandGenres = new Set([...(bandComposer.match(/const BAND_GENRES = new Set\(\[([^\]]*)\]/) || ['', ''])[1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]));
const maqamGenres = new Set();
for (const m of maqam.matchAll(/\n {4}([a-z]+):\s*\{[^}]*maqam:\s*'[a-z]+'/g)) maqamGenres.add(m[1]);
const selectProg = (html.match(/id="harmonyProgression"[\s\S]*?<\/select>/) || [''])[0];
const clavesValidas = new Set([...selectProg.matchAll(/value="([a-zA-Z]+)"/g)].map((m) => m[1]));
if (!bandGenres.size || !maqamGenres.size || clavesValidas.size < 20) {
  console.error('  Extracción sospechosa (banda/maqam/select). ABORTADO.'); process.exit(2);
}

const sinIntencion = [];      // "familia:cara"
const decorativas = [];       // "familia:cara=prog"
const inexistentes = [];      // "familia:cara=prog"
let familias = 0; let caras = 0;
for (const m of fuente.matchAll(/\n {4}([a-zA-Z]+):\s*\[([\s\S]*?)\n {4}\],/g)) {
  const fam = m[1];
  const lineas = [...m[2].matchAll(/\{\s*name:\s*'([^']+)'[^\n]*/g)];
  if (!lineas.length) continue;
  familias += 1; caras += lineas.length;
  const generos = generosPorFamilia.get(fam) || [];
  const todosBanda = generos.length > 0 && generos.every((g) => bandGenres.has(g));
  const todosMaqam = generos.length > 0 && generos.every((g) => maqamGenres.has(g));
  const bpms = []; const emociones = new Set();
  const filas = lineas.map((l) => {
    const t = l[0];
    const bpm = t.match(/bpm:\s*\[\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\]/);
    if (bpm) bpms.push(Number(bpm[1]), Number(bpm[2]));
    const emo = t.match(/emocion:\s*'([a-z]+)'/); if (emo) emociones.add(emo[1]);
    const prog = (t.match(/progression:\s*'([a-zA-Z]+)'/) || [])[1] || null;
    return { nombre: l[1], intencion: /intencion:\s*'/.test(t), prog, calma: /calma:\s*true/.test(t) };
  });
  const span = bpms.length ? Math.max(...bpms) - Math.min(...bpms) : 0;
  const heterogenea = filas.length >= 4 && (span >= 0.5 || emociones.size >= 2 || filas.some((f) => f.calma));
  for (const f of filas) {
    if (heterogenea && !f.intencion) sinIntencion.push(`${fam}:${f.nombre}`);
    if (f.prog && (todosBanda || todosMaqam)) decorativas.push(`${fam}:${f.nombre}=${f.prog}`);
    if (f.prog && !clavesValidas.has(f.prog)) inexistentes.push(`${fam}:${f.nombre}=${f.prog}`);
  }
}
if (familias < 20) { console.error(`  Solo ${familias} familias leídas: extracción sospechosa. ABORTADO.`); process.exit(2); }

if (process.argv.includes('--update-baseline')) {
  fs.writeFileSync(BASELINE, JSON.stringify({ sinIntencion, decorativas }, null, 1) + '\n');
  console.log(`  Baseline escrito: ${sinIntencion.length} sin intención · ${decorativas.length} decorativas.`);
  process.exit(0);
}
const base = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : { sinIntencion: [], decorativas: [] };
const nuevasSin = sinIntencion.filter((x) => !base.sinIntencion.includes(x));
const nuevasDec = decorativas.filter((x) => !base.decorativas.includes(x));
if (verbose) {
  console.log(`\n  ${caras} caras en ${familias} familias · banda: ${[...bandGenres].join(' ')} · maqam: ${[...maqamGenres].join(' ')}`);
  console.log(`  sin intención (heterogéneas): ${sinIntencion.length} (baseline ${base.sinIntencion.length}) · decorativas: ${decorativas.length} (baseline ${base.decorativas.length})\n`);
}
let fallo = false;
if (inexistentes.length) {
  fallo = true;
  console.log(`\n  ✗ ${inexistentes.length} cara(s) con progresión que NO existe en #harmonyProgression (inerte):`);
  for (const h of inexistentes) console.log(`      ${h}`);
}
if (nuevasSin.length) {
  fallo = true;
  console.log(`\n  ✗ ${nuevasSin.length} cara(s) NUEVA(s) sin intención en familia heterogénea:`);
  for (const h of nuevasSin) console.log(`      ${h}`);
  console.log('  Declara intencion: intima | hipnotica | festiva | epica | visceral | neutra.');
}
if (nuevasDec.length) {
  fallo = true;
  console.log(`\n  ✗ ${nuevasDec.length} cara(s) NUEVA(s) con progresión DECORATIVA (género de banda o maqam: no se lee):`);
  for (const h of nuevasDec) console.log(`      ${h}`);
  console.log('  En banda la armonía la pone band-composer.CHORD_PROGRESSIONS; en maqam, el motor maqam. Quita el campo o edita la tabla real.');
}
if (fallo) { console.log('\n  Si es a sabiendas: node scripts/audit/check-caras-intencion.js --update-baseline\n'); process.exit(1); }
console.log(`  ✓ Caras: sin intenciones nuevas que falten ni progresiones decorativas nuevas (${caras} caras; deuda vieja ${base.sinIntencion.length}+${base.decorativas.length} en baseline).`);
