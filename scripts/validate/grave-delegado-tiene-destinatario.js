#!/usr/bin/env node
/**
 * GUARDIÁN: SI EL GRAVE SE DELEGA, EL DESTINATARIO TIENE QUE EXISTIR.
 *
 * Origen (auditoría 2026-08-03): trance, psytrance, goa y dark sonaban SIN BAJO. Medido con
 * un espía sobre triggerBass sobre los snapshots del día: 400 pasos con clip de bajo activo,
 * los 400 con el MIDI vacío, y CERO disparos en toda la canción. Cuatro géneros de repertorio
 * ravero, mudos en la banda más difícil de disimular.
 *
 * La cadena, y por qué ningún guardián la veía:
 *   1. GENRE_TRACK_INSTRUMENTS[genero] asigna instrumento a `bass_synth` y nada a `bass`.
 *      Eso significa "en esta música el grave lo lleva el sintético".
 *   2. elGraveLoLlevaElSintetico (refresh-managed-clip-midi.js) lee ESE mapa y, en
 *      consecuencia, VACÍA el clip MIDI de la pista `bass` para que no suenen las dos
 *      (dos líneas idénticas sumadas eran +6 dB en la banda con menos margen: el
 *      "al entrar el bass se distorsiona todo" que el usuario oyó en hardtechno).
 *   3. Pero quien CREA las pistas no es ese mapa, es el blueprint
 *      (composer-track-blueprints.js). Y el blueprint de trance/goa/psytrance crea
 *      lead+pad+arp+synth_stab — sin `bass_synth`.
 *   4. Resultado: se vacía el emisor y no hay receptor. El grave no lo toca nadie.
 *
 * Son DOS TABLAS que tienen que estar de acuerdo y vivían sin nadie que las cruzara. Es la
 * misma forma que [pistas-sin-fader]: el blueprint dice una cosa y la tabla de gobierno otra.
 *
 * El arreglo en runtime (elGraveLoLlevaElSintetico exige que la pista receptora exista) evita
 * el silencio, pero deja la contradicción viva en los datos: un género que declara delegar y
 * no crea el destinatario sigue estando mal descrito. Este guardián la saca a la luz.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');

function cargarEnCaja(rutasRelativas, prepararCaja) {
  const caja = { console: { log() {}, warn() {}, error() {}, debug() {}, info() {} } };
  caja.window = caja;
  caja.self = caja;
  if (typeof prepararCaja === 'function') prepararCaja(caja);
  vm.createContext(caja);
  for (const rutaRelativa of rutasRelativas) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, rutaRelativa), 'utf8'), caja, { filename: rutaRelativa });
  }
  return caja;
}

// El mapa de instrumentos por pista y el blueprint que las crea: las dos tablas del conflicto.
const cajaMapa = cargarEnCaja(['src/autocomposer/genre-track-instrument-map.js']);
const cajaBlueprints = cargarEnCaja(['src/autodj/composer-track-blueprints.js']);

const mapaPorGenero = cajaMapa.GENRE_TRACK_INSTRUMENTS || cajaMapa.window.GENRE_TRACK_INSTRUMENTS;
const blueprintsDe = cajaBlueprints.getAutoDjComposerTrackBlueprints;

if (!mapaPorGenero || typeof mapaPorGenero !== 'object') {
  console.error('✗ no se pudo cargar GENRE_TRACK_INSTRUMENTS');
  process.exit(1);
}
if (typeof blueprintsDe !== 'function') {
  console.error('✗ no se pudo cargar getAutoDjComposerTrackBlueprints');
  process.exit(1);
}

// La pista que recibe el grave cuando `bass` queda sin instrumento.
const PISTA_RECEPTORA = 'bass_synth';

const generosQueDelegan = [];
const sinDestinatario = [];

for (const genero of Object.keys(mapaPorGenero)) {
  const porGenero = mapaPorGenero[genero];
  if (!porGenero || typeof porGenero !== 'object') continue;

  const tieneSintetico = typeof porGenero[PISTA_RECEPTORA] === 'string' && porGenero[PISTA_RECEPTORA];
  const tieneBass = typeof porGenero.bass === 'string' && porGenero.bass;
  // La misma condición exacta que elGraveLoLlevaElSintetico. Si allí cambia y aquí no, este
  // guardián se queja — y eso es lo que queremos.
  if (!tieneSintetico || tieneBass) continue;

  generosQueDelegan.push(genero);

  let pistasCreadas = [];
  try {
    pistasCreadas = (blueprintsDe(genero) || []).map((pista) => String(pista && pista.id || '').toLowerCase());
  } catch (error) {
    sinDestinatario.push({ genero, motivo: `el blueprint lanzó: ${error.message}`, pistas: [] });
    continue;
  }
  if (!pistasCreadas.includes(PISTA_RECEPTORA)) {
    sinDestinatario.push({
      genero,
      motivo: `delega el grave a "${porGenero[PISTA_RECEPTORA]}" en ${PISTA_RECEPTORA}, pero el blueprint no crea esa pista`,
      pistas: pistasCreadas,
    });
  }
}

console.log('GRAVE DELEGADO AL SINTÉTICO — ¿existe la pista que lo recibe?\n');
console.log(`  Géneros que delegan el grave: ${generosQueDelegan.length} (${generosQueDelegan.join(', ')})\n`);

if (sinDestinatario.length) {
  for (const caso of sinDestinatario) {
    console.error(`  ✗ ${caso.genero.padEnd(12)} ${caso.motivo}`);
    console.error(`     pistas del blueprint: ${caso.pistas.join(', ') || '(ninguna)'}`);
  }
  console.error(`\n✗ ${sinDestinatario.length} género(s) delegan el grave a una pista que nadie crea → el bajo no lo toca nadie.`);
  console.error('  Arreglo: o añadir bass_synth al blueprint del género (composer-track-blueprints.js),');
  console.error('  o darle instrumento a `bass` en GENRE_TRACK_INSTRUMENTS para que no delegue.');
  process.exit(1);
}

console.log(`  ✓ los ${generosQueDelegan.length} géneros que delegan el grave crean la pista ${PISTA_RECEPTORA} que lo recibe.`);
