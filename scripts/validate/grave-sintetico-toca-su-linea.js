#!/usr/bin/env node
/**
 * GUARDIÁN: EL GRAVE DE SINTE TOCA LA LÍNEA QUE COMPONE SU PISTA (2026-11-19).
 *
 * Origen (auditoría del 11-19): diez géneros —palimpsesto y su modo duro, minimal, jungle, asiandub, raggamuffin,
 * ambient, chillout, newage, ingravidez— tenían un grave de sinte que no tocaba su línea compuesta. Una pista cuyo
 * instrumento es un bajo de síntesis (sub, reese, infernalbass…) solo toca su clip si el género está en
 * GENEROS_CON_BAJO_SINTETICO_EN_SU_LINEA (track-step-trigger.js); si no, cae a triggerBass, que toca la línea del dado y
 * sale por el canal `bass`. En palimpsesto hard, con el sub del motor EDM apagado, no sonaba nada (−39,5 dB en el
 * render con --solo). En jungle, 424 disparos de sub en 40 s. Nadie lo vio en meses: la vara de balance mide la pista,
 * pero el sonido iba por otra.
 *
 * Cruza, sin Chrome: las pistas que crea el blueprint de cada género, el instrumento que les da el mapa
 * (GENRE_TRACK_INSTRUMENTS) y los bancos de las caras (también los de `enModoDuro`), con la lista. Un instrumento es
 * grave de sinte con la misma regla que el disparador: el nombre lleva bass/sub/808/reese, no es un banco de muestras
 * real y no es bass-mid (la capa media va por su preset).
 *
 * Lo que se queda fuera A PROPÓSITO va en FUERA_A_PROPOSITO con su motivo; un género nuevo que aparezca falla.
 *   npm run check:gravesintetico
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');

// Fuera a propósito, con su motivo. Vacía el 11-19: todo lo que apareció en la auditoría entró en la lista.
const FUERA_A_PROPOSITO = {};

function cargarEnCaja(rutasRelativas) {
  const caja = { console: { log() {}, warn() {}, error() {}, debug() {}, info() {} }, state: {} };
  caja.window = caja;
  caja.self = caja;
  vm.createContext(caja);
  for (const rutaRelativa of rutasRelativas) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, rutaRelativa), 'utf8'), caja, { filename: rutaRelativa });
  }
  return caja;
}

// La lista se lee del código, no se copia: si cambia allí, el guardián lo ve.
const fuenteDelDisparador = fs.readFileSync(path.join(RAIZ, 'src/arrangement/track-step-trigger.js'), 'utf8');
const inicioDeLaLista = fuenteDelDisparador.indexOf('GENEROS_CON_BAJO_SINTETICO_EN_SU_LINEA = new Set([');
if (inicioDeLaLista < 0) {
  console.error('✗ no encuentro GENEROS_CON_BAJO_SINTETICO_EN_SU_LINEA en track-step-trigger.js: guardián ABORTADO, no apruebo sin comparar.');
  process.exit(1);
}
const textoDeLaLista = fuenteDelDisparador.slice(inicioDeLaLista, fuenteDelDisparador.indexOf(']);', inicioDeLaLista));
const generosEnLaLista = new Set([...textoDeLaLista.replace(/\/\/.*$/gm, '').matchAll(/"([a-z-]+)"/g)].map((coincidencia) => coincidencia[1]));

// El instrumento se pregunta como lo pregunta el motor (getGenreTrackInstrument), no leyendo la tabla: el `sub` de la
// pista bass de ambient, chillout, newage, ingravidez y asiandub no está escrito en ella, lo pone la función por
// defecto (medido con --control: leyendo solo la tabla, el guardián no veía 5 de los 10 de la auditoría).
const cajaDelMapa = cargarEnCaja(['src/autocomposer/genre-track-instrument-map.js']);
const mapaPorGenero = cajaDelMapa.GENRE_TRACK_INSTRUMENTS;
const instrumentoDe = (genero, pista) => {
  try { return typeof cajaDelMapa.getGenreTrackInstrument === 'function' ? cajaDelMapa.getGenreTrackInstrument(genero, pista) : (mapaPorGenero[genero] || {})[pista]; } catch (error) { return (mapaPorGenero[genero] || {})[pista]; }
};
const blueprintsDe = cargarEnCaja(['src/autodj/composer-track-blueprints.js']).getAutoDjComposerTrackBlueprints;
const bancosReales = cargarEnCaja(['src/config/instruments-real.js']).INSTRUMENT_REAL_SAMPLER_BANKS || {};
const recetas = cargarEnCaja(['src/autocomposer/recetas-y-paletas-data.js']).RecetasYPaletas || {};
const familias = recetas.RECIPE_FAMILIES || {};
const familiaDelGenero = recetas.GENRE_RECIPE_FAMILY || {};
if (!mapaPorGenero || typeof blueprintsDe !== 'function' || !Object.keys(bancosReales).length || !Object.keys(familias).length) {
  console.error('✗ no se pudieron cargar el mapa, los blueprints, los bancos reales o las familias de caras: guardián ABORTADO.');
  process.exit(1);
}

const esGraveDeSinte = (instrumento) => typeof instrumento === 'string' && /(bass|sub|808|reese)/.test(instrumento.toLowerCase())
  && !Object.prototype.hasOwnProperty.call(bancosReales, instrumento) && instrumento !== 'bass-mid';

// Los virtuales suenan con el género vivo de su tronco; el disparador los traduce (generoParaElBajoSintetico) y la
// lista los nombra por su clave virtual. Las caras del modo duro de palimpsesto se miran como 'palimpsesto-hard'.
const generoDeLaListaPara = (genero, receta) => ((genero === 'palimpsesto' && receta && receta.duro === true) ? 'palimpsesto-hard' : genero);

const hallazgos = new Map();   // género de la lista → [motivos]
const anotar = (genero, motivo) => { if (!hallazgos.has(genero)) hallazgos.set(genero, []); hallazgos.get(genero).push(motivo); };

for (const genero of Object.keys(mapaPorGenero)) {
  let pistasCreadas = [];
  try { pistasCreadas = (blueprintsDe(genero) || []).map((pista) => String((pista && pista.id) || '').toLowerCase()); } catch (error) { continue; }
  // `bass` es un canal BASE de la mesa (como kick o snare): existe aunque el blueprint no la cree, y es justo donde
  // ambient, chillout, newage, ingravidez y asiandub tienen su sub (--control: sin esto no se veían).
  if (!pistasCreadas.includes('bass')) pistasCreadas.push('bass');
  for (const pista of pistasCreadas) {
    const instrumento = instrumentoDe(genero, pista);
    if (esGraveDeSinte(instrumento)) anotar(genero, `${pista}: ${instrumento} (mapa)`);
  }
  for (const receta of familias[familiaDelGenero[genero]] || []) {
    const bancos = Object.assign({}, receta.bancos || {}, (receta.enModoDuro && receta.enModoDuro.bancos) || {});
    for (const [pista, instrumento] of Object.entries(bancos)) {
      if (pistasCreadas.includes(pista) && esGraveDeSinte(instrumento)) anotar(generoDeLaListaPara(genero, receta), `${pista}: ${instrumento} (cara ${receta.name})`);
    }
  }
}

// --control: los diez de la auditoría del 11-19, uno a uno fuera de la lista; cada uno tiene que salir. Si alguno no sale,
// el guardián no ve ese género (su grave no está en el mapa ni en las caras que lee) y aprobar no significa nada.
// El control corre SIEMPRE (sin él, «todo en la lista» puede ser «no veo nada»); --control solo enseña el detalle.
const DE_LA_AUDITORIA = ['palimpsesto', 'palimpsesto-hard', 'minimal', 'jungle', 'asiandub', 'raggamuffin', 'ambient', 'chillout', 'newage', 'ingravidez'];
const ciegos = DE_LA_AUDITORIA.filter((genero) => !hallazgos.has(genero));
if (ciegos.length || process.argv.includes('--control')) {
  console.log(`CONTROL: de los ${DE_LA_AUDITORIA.length} géneros de la auditoría, el guardián caza ${DE_LA_AUDITORIA.length - ciegos.length}${ciegos.length ? ` · NO ve: ${ciegos.join(', ')}` : ''}`);
  console.log(`  ve: ${[...hallazgos.keys()].sort().join(', ')}`);
  if (ciegos.length) { console.error('✗ el guardián se ha quedado ciego para géneros que sabemos que tienen grave de sinte: no apruebo.'); process.exit(1); }
  if (process.argv.includes('--control')) process.exit(0);
}

const fuera = [...hallazgos.entries()].filter(([genero]) => !generosEnLaLista.has(genero) && !FUERA_A_PROPOSITO[genero]);
console.log('GRAVE DE SINTE — ¿toca la línea que compone su pista?\n');
console.log(`  Géneros con grave de sinte: ${hallazgos.size} · en la lista: ${[...hallazgos.keys()].filter((genero) => generosEnLaLista.has(genero)).length} · fuera a propósito: ${Object.keys(FUERA_A_PROPOSITO).length}\n`);
if (fuera.length) {
  for (const [genero, motivos] of fuera) console.error(`  ✗ ${genero.padEnd(14)} ${[...new Set(motivos)].slice(0, 4).join(' · ')}`);
  console.error(`\n✗ ${fuera.length} género(s) con grave de sinte fuera de GENEROS_CON_BAJO_SINTETICO_EN_SU_LINEA: su grave cae a triggerBass y`);
  console.error('  toca la línea del dado (o nada, con el sub del motor EDM apagado). Arreglo: añadirlo a la lista en');
  console.error('  track-step-trigger.js y medir el nivel antes/después con `scripts/oido/renderizar.js --solo=<pista>`;');
  console.error('  si se queda fuera a propósito, a FUERA_A_PROPOSITO de este guardián con su motivo.');
  process.exit(1);
}
console.log('  ✓ todos los géneros con grave de sinte tocan la línea que compone su pista.');
