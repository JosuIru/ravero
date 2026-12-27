#!/usr/bin/env node
/**
 * GUARDIÁN: DOS TABLAS DECIDIENDO DÓNDE TOCA LA MISMA VOZ
 * ============================================================================
 * Hay dos sitios que fijan el registro del lead y dicen cosas distintas:
 *
 *   · PHRASE_REGISTER_HINTS (autocomposer/phrase-plan.js) — dónde ESCRIBE el generador
 *   · REGISTRO_POR_GENERO_Y_ATRIL (autodj/refresh-managed-clip-midi.js) — dónde debe ACABAR
 *
 * El 2026-08-31 se midió en vivo que se contradecían en TRECE géneros. El peor, classical:
 * el hint manda escribir en 43-76 y el atril pliega a 69-88 — solapan siete semitonos. Según
 * se aplicara o no el pliegue, el lead salía en un sitio o en otro (58-72 en una pasada,
 * 67-77 en otra, con ventana 69-88). Dos fuentes de verdad para la misma decisión.
 *
 * Ya está curado: el plan PREFIERE el atril cuando existe (ATRIL_MANDA_EN_EL_PLAN). Este
 * guardián vigila que la deuda no crezca — y sobre todo que nadie "arregle" el hint de un
 * género sin mirar su atril, o al revés, reabriendo la contradicción.
 *
 * NO es un error que difieran un poco: el hint es de ESCRITURA y el atril de destino, y el
 * plan ya sabe cuál gana. Se canta solo cuando la discrepancia es GRANDE (el solape entre
 * ambas ventanas es menor que una octava), que es cuando el resultado depende de qué capa
 * llegó la última.
 *
 * Uso: node scripts/audit/check-registro-contradictorio.js [--update-baseline] [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'registro-contradictorio-baseline.json');
const ACTUALIZAR = process.argv.includes('--update-baseline');
const VERBOSE = process.argv.includes('--verbose');

// Por debajo de esto las dos ventanas apenas comparten terreno y el resultado depende de
// qué capa escribió la última: una octava de solape es el mínimo para que la voz suene
// igual venga por donde venga.
const SOLAPE_MINIMO = 12;

const fuenteHints = fs.readFileSync(path.join(RAIZ, 'src/autocomposer/phrase-plan.js'), 'utf8');
const bloqueHints = (fuenteHints.match(/PHRASE_REGISTER_HINTS\s*=\s*\{[\s\S]*?\n {2}\};/) || [''])[0];
const hints = {};
for (const m of bloqueHints.matchAll(/([a-z0-9_-]+):\s*\{[^}]*register:\s*\[(\d+),\s*(\d+)\]/g)) {
  hints[m[1]] = [Number(m[2]), Number(m[3])];
}

// La tabla salió a su propio archivo el 2026-09-21.
const fuenteClips = fs.readFileSync(path.join(RAIZ, 'src/autodj/registro-y-atril-data.js'), 'utf8');
const inicioAtril = fuenteClips.indexOf('const REGISTRO_POR_GENERO_Y_ATRIL = {');
const bloqueAtril = inicioAtril >= 0 ? fuenteClips.slice(inicioAtril, fuenteClips.indexOf('\n  };', inicioAtril)) : '';
const atril = {};
for (const m of bloqueAtril.matchAll(/^\s+([a-z0-9_]+):\s*\{([^}]*)\}/gm)) {
  const lead = /lead:\s*\[\s*(\d+)\s*,\s*(\d+)\s*\]/.exec(m[2]);
  if (lead) atril[m[1]] = [Number(lead[1]), Number(lead[2])];
}

// Abortar antes que aprobar sin mirar: es el error que ya cometieron otros tres guardianes
// de este repo (ver check-material-servido y check-atril-vs-banco).
if (Object.keys(hints).length < 10 || Object.keys(atril).length < 5) {
  console.error(`  ✗ Extracción incompleta (hints: ${Object.keys(hints).length}, atriles con lead: ${Object.keys(atril).length}).`);
  console.error('    Se aborta en vez de dar el visto bueno sobre lo que no se ha leído.');
  process.exit(1);
}

const hallazgos = [];
const detalle = [];
for (const genero of Object.keys(atril)) {
  const h = hints[genero];
  if (!h) continue;                       // sin hint no hay contradicción posible
  const a = atril[genero];
  const solape = Math.min(h[1], a[1]) - Math.max(h[0], a[0]);
  if (solape >= SOLAPE_MINIMO) continue;
  hallazgos.push(`${genero}: hint ${h[0]}-${h[1]} vs atril ${a[0]}-${a[1]} (solape ${solape} st)`);
  detalle.push({ genero, hint: h, atril: a, solape });
}

hallazgos.sort();
detalle.sort((x, y) => x.solape - y.solape);

if (VERBOSE) {
  console.log(`\n  REGISTROS CONTRADICTORIOS PARA EL LEAD (${detalle.length}), peor solape primero:`);
  for (const d of detalle) {
    console.log(`    ${d.genero.padEnd(14)} escribe en ${String(d.hint[0]).padStart(2)}-${d.hint[1]}   acaba en ${String(d.atril[0]).padStart(2)}-${d.atril[1]}   solape ${d.solape} st`);
  }
  console.log('');
}

let baseline = [];
if (fs.existsSync(RUTA_BASELINE)) {
  try { baseline = JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')).conocidos || []; } catch (e) { baseline = []; }
}

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Generos donde PHRASE_REGISTER_HINTS (donde ESCRIBE el generador) y el atril '
      + '(donde debe ACABAR la voz) apenas se solapan (menos de ' + SOLAPE_MINIMO + ' semitonos). '
      + 'El plan ya prefiere el atril, asi que no rompe nada; pero la discrepancia significa que '
      + 'el hint de ese genero esta describiendo otra cosa. Deuda conocida: no debe crecer.',
    conocidos: hallazgos,
  }, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${hallazgos.length} géneros con registro contradictorio.`);
  process.exit(0);
}

const conocidos = new Set(baseline);
const nuevos = hallazgos.filter((h) => !conocidos.has(h));

if (nuevos.length) {
  console.log(`\n  ✗ ${nuevos.length} género(s) donde las dos tablas de registro se contradicen:`);
  for (const h of nuevos) console.log(`      ${h}`);
  console.log('\n  Una de las dos está describiendo otra cosa. El plan de frase PREFIERE el');
  console.log('  atril (ATRIL_MANDA_EN_EL_PLAN), así que manda ese — pero si el hint dice algo');
  console.log('  muy distinto, o el hint está mal o el atril lo está. Míralos juntos.\n');
  process.exit(1);
}

console.log(`  ✓ Sin contradicciones nuevas de registro (${hallazgos.length} conocidas, ${Object.keys(atril).length} géneros con lead en el atril).`);
