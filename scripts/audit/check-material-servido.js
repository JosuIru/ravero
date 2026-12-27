#!/usr/bin/env node
/**
 * GUARDIÁN: ¿EL BANCO SIRVE LO QUE TIENE?
 * ============================================================================
 * Un banco puede estar perfecto en disco y sonar mal igualmente, porque entre el
 * material y el altavoz hay un PRESUPUESTO DE CARGA (buildRealSamplerLiteFileList):
 * el tope genérico de los multicapa se reparte entre las capas de velocity, así que
 * un banco de 3 capas sirve ~24 notas por muchas que tenga.
 *
 * Cazado midiendo (2026-08-28): las guitarras Karoryfer servían 24 de 36 notas en
 * escritorio y OCHO en móvil; el violín solista 24 de 49; el contrabajo 24 de 44; la
 * trompa 25 de 44; y el piano tenía su tope propio ESCRITO pero inalcanzable (la rama
 * multicapa lo capturaba antes — el propio archivo lo llamaba "letra muerta") sirviendo
 * 24 notas para 87 semitonos: 3,6 semitonos de estiramiento medio.
 *
 * El síntoma es siempre el mismo y despista: "suena estirado", "postizo", "de plástico"
 * — y como el banco ES bueno, revisar el material no encuentra nada.
 *
 * Este guardián mide, por banco vivo (cruzando bankKey → manifestUrl del spec, NUNCA por
 * nombre de archivo: eso da falsos huérfanos), cuántas notas sirve de verdad el tope
 * frente a las que tiene, y el estiramiento resultante.
 *
 * Uso: node scripts/audit/check-material-servido.js [--update-baseline] [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'material-servido-baseline.json');
const ACTUALIZAR = process.argv.includes('--update-baseline');
const VERBOSE = process.argv.includes('--verbose');

// Umbral de alarma en semitonos de ESTIRAMIENTO REAL (la mitad del hueco más grande
// entre muestras servidas: el sampler toma la más cercana). Por encima de ±1,5 st el
// oído lo empieza a leer como "estirado"/"desafinado" — un tono entero de pitch-shift.
const ST_POR_NOTA_ALARMA = 1.5;

const fuenteSpecs = fs.readFileSync(path.join(RAIZ, 'src/config/instruments-real.js'), 'utf8');
const fuenteCarga = fs.readFileSync(path.join(RAIZ, 'src/instruments/sampler-bank-loading.js'), 'utf8');
// Rango real de uso por banco (REAL_BANK_PLAYBACK_PROFILE), para no contar huecos que
// están fuera del registro del instrumento.
const fuentePerfiles = fs.readFileSync(path.join(RAIZ, 'src/instruments/sampler-banks.js'), 'utf8');
const perfilesDeReproduccion = {};
for (const m of fuentePerfiles.matchAll(/"?([a-zA-Z0-9\-_]+)"?\s*:\s*\{\s*midiMin:\s*(\d+)\s*,\s*midiMax:\s*(\d+)/g)) {
  perfilesDeReproduccion[m[1]] = { midiMin: Number(m[2]), midiMax: Number(m[3]) };
}

// Topes explícitos por banco: [móvil, escritorio]. Ganan a cualquier regla genérica.
const topesExplicitos = {};
for (const m of fuenteCarga.matchAll(/"([a-z0-9\-]+)"\s*:\s*\[\s*(\d+)\s*,\s*(\d+)\s*\]/g)) {
  topesExplicitos[m[1]] = Number(m[3]);
}
const TOPE_MULTICAPA_ESCRITORIO = 72;   // el genérico (ver el ternario de quickCap)

const hallazgos = [];
const detalle = [];
// LA CLAVE PUEDE IR SIN COMILLAS (2026-08-30). El patrón exigía `"banco":` y en
// instruments-real.js 41 de los 80 bancos se declaran SIN comillas (`trumpet: {`,
// `cello: {`, `flute: {`…): este guardián llevaba desde siempre evaluando solo la mitad
// del catálogo y dando el visto bueno sobre los que veía. Lo destapó buscar por qué
// sonaban mal los metales: `trumpet` no aparecía en el cruce.
for (const m of fuenteSpecs.matchAll(/(?:^|\n)\s*"?([a-zA-Z0-9\-_]+)"?\s*:\s*\{[^{}]*?manifestUrl:\s*"([^"]+)"/gs)) {
  const [, banco, url] = m;
  const ruta = path.join(RAIZ, url);
  if (!fs.existsSync(ruta)) continue;
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch (e) { continue; }
  const archivos = manifest.files || [];
  if (!archivos.length) continue;

  // SOLO EL RANGO QUE DE VERDAD SUENA (2026-08-30). El hueco máximo se medía sobre TODO el
  // manifest, incluidas zonas fuera del registro del instrumento: la trompeta tiene 11
  // semitonos de hueco entre 41 y 52 (el grave extremo) y su perfil de reproducción empieza
  // en 52, así que ese hueco no se toca jamás — pero inflaba el estiramiento a 5,5 st y
  // habría hecho perseguir un problema inexistente. Se acota a [midiMin, midiMax] del perfil
  // cuando existe.
  let limiteBajo = -Infinity;
  let limiteAlto = Infinity;
  const perfilDeBanco = perfilesDeReproduccion[banco];
  if (perfilDeBanco && Number.isFinite(perfilDeBanco.midiMin) && Number.isFinite(perfilDeBanco.midiMax)) {
    limiteBajo = perfilDeBanco.midiMin;
    limiteAlto = perfilDeBanco.midiMax;
  }
  // Se acotan zonas Y archivos al mismo rango: acotar solo las zonas distorsiona el ratio
  // de capas por nota (18 archivos / 14 zonas = 1,29 capas ficticias) y el guardián acusa
  // en falso. Error introducido y corregido el mismo día — el xilófono salió "13/14".
  const archivosEnRango = archivos.filter((e) => e && typeof e === 'object' && e.midi != null
    && e.midi >= limiteBajo - 2 && e.midi <= limiteAlto + 2);
  const notas = new Set(archivosEnRango.map((e) => e.midi));
  if (notas.size < 2) continue;
  const listaNotas = [...notas].sort((a, b) => a - b);
  const rango = listaNotas[listaNotas.length - 1] - listaNotas[0];
  const archivosPorNota = archivosEnRango.length / notas.size;

  const tope = topesExplicitos[banco] || TOPE_MULTICAPA_ESCRITORIO;
  const notasServidas = Math.max(1, Math.min(notas.size, Math.floor(tope / archivosPorNota)));
  // EL PROMEDIO MIENTE (2026-08-28): rango÷notas daba 1,90 st/nota a los bajos Karoryfer
  // y por eso les bajé la nota — pero sus 21 muestras están repartidas con hueco MÁXIMO
  // de 2 semitonos (±1 de estiramiento: mejor que el rhodes densificado). Un banco con
  // las muestras apretadas en el grave y ninguna en el agudo tiene buen promedio y suena
  // fatal arriba. Lo que duele al oído es el HUECO MÁS GRANDE, no la media.
  // El reparto se simula tomando notas equiespaciadas de la lista (que es como reduce
  // buildRealSamplerLiteFileList: conserva cobertura, no las primeras N).
  const paso = notas.size / notasServidas;
  const servidas = [];
  for (let i = 0; i < notasServidas; i += 1) servidas.push(listaNotas[Math.min(listaNotas.length - 1, Math.round(i * paso))]);
  let huecoMax = 0;
  for (let i = 1; i < servidas.length; i += 1) huecoMax = Math.max(huecoMax, servidas[i] - servidas[i - 1]);
  // El estiramiento real es la MITAD del hueco (el sampler toma la muestra más cercana).
  const stPorNota = servidas.length > 1 ? huecoMax / 2 : rango;

  detalle.push({ banco, notas: notas.size, servidas: notasServidas, rango, stPorNota, tope });
  // Solo es hallazgo si SIRVE MENOS de lo que tiene Y el estiramiento resultante duele.
  if (notasServidas < notas.size && stPorNota > ST_POR_NOTA_ALARMA) {
    hallazgos.push(`${banco}: sirve ${notasServidas}/${notas.size} notas (${stPorNota.toFixed(2)} st/nota)`);
  }
}

hallazgos.sort();
detalle.sort((a, b) => b.stPorNota - a.stPorNota);

if (VERBOSE) {
  console.log('\n  MATERIAL SERVIDO (peor estiramiento primero):');
  console.log(`    ${'banco'.padEnd(24)}${'sirve/tiene'.padStart(12)}${'rango'.padStart(7)}${'st/nota'.padStart(9)}`);
  for (const d of detalle.slice(0, 18)) {
    console.log(`    ${d.banco.padEnd(24)}${`${d.servidas}/${d.notas}`.padStart(12)}${String(d.rango).padStart(7)}${d.stPorNota.toFixed(2).padStart(9)}`);
  }
  console.log('');
}

let baseline = [];
if (fs.existsSync(RUTA_BASELINE)) {
  try { baseline = JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')).conocidos || []; } catch (e) { baseline = []; }
}

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Bancos que sirven MENOS notas de las que tienen en disco y cuyo '
      + 'estiramiento resultante supera los ' + ST_POR_NOTA_ALARMA + ' semitonos por nota. '
      + 'Deuda conocida (normalmente por peso): no bloquea, pero no debe crecer.',
    conocidos: hallazgos,
  }, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${hallazgos.length} bancos servidos a medias.`);
  process.exit(0);
}

const conocidos = new Set(baseline);
const nuevos = hallazgos.filter((h) => !conocidos.has(h));

if (nuevos.length) {
  console.log(`\n  ✗ ${nuevos.length} banco(s) NUEVO(s) servido(s) a medias:`);
  for (const h of nuevos) console.log(`      ${h}`);
  console.log('\n  Ese banco sonará ESTIRADO aunque el material esté perfecto: el tope de');
  console.log('  carga sirve menos notas de las que tiene. Arréglalo con un tope propio en');
  console.log('  TOPE_POR_BANCO (sampler-bank-loading.js) si el peso lo permite — el cello');
  console.log('  (26,8 MB) y el piano (46,3) son el precedente de "cabe".\n');
  process.exit(1);
}

// DECIR CUÁNTO SE HA MIRADO (2026-08-30). Este guardián llevaba desde siempre evaluando 39
// de los 80 bancos —el patrón exigía la clave entrecomillada— y aprobando sobre lo que veía;
// ahí se escondía la trompeta sirviendo 24 de 37 zonas. Un ✓ sin recuento no distingue
// "todo bien" de "no he mirado nada": el número es parte del veredicto.
console.log(`  ✓ Ningún banco nuevo servido a medias (${detalle.length} bancos evaluados, ${hallazgos.length} conocidos en baseline).`);
