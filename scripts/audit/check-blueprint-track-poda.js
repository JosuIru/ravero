#!/usr/bin/env node
/**
 * GUARDIÁN: todo track de blueprint tiene que estar en la lista de PODA inter-género.
 *
 * `ensure-composer-tracks.js` borra, al cambiar de género, los tracks del blueprint
 * ANTERIOR que el género nuevo no declara — pero solo los que figuran en su lista
 * KNOWN_BLUEPRINT_TRACKS. Un track que se añade a `composer-track-blueprints.js` y no
 * a esa lista SOBREVIVE al cambio: el sync del género nuevo le asigna otro instrumento
 * y suena ENCIMA de la banda entrante. La misma lista alimenta la red de reproducción
 * (SUPPRESS_FOREIGN_TRACKS en schedule-note), así que el escape es doble.
 *
 * Ha pasado CINCO veces con el mismo final (ney, winds, flute, texture, bass_mid) y el
 * aviso escrito a mano —"si se añade un track nuevo al blueprint, añadirlo AQUÍ
 * también"— no lo evitó. Esto sí.
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..', '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const idsDe = (txt) => new Set([...txt.matchAll(/id:\s*"([a-z_0-9]+)"/g)].map((m) => m[1]));

// Dispositivos del NÚCLEO: existen fuera de los blueprints y no son capas de género.
// Podarlos dejaría mudo el canal melódico base de medio catálogo.
const DEL_NUCLEO = new Set(['instrument', 'theremin', 'sawblade']);

const idsBlueprint = idsDe(leer('src/autodj/composer-track-blueprints.js'));
const idsFoundation = idsDe(leer('src/autodj/foundation-track-blueprints.js'));

const ensure = leer('src/autodj/ensure-composer-tracks.js');
const inicio = ensure.indexOf('KNOWN_BLUEPRINT_TRACKS = new Set([');
if (inicio < 0) {
  console.error('✗ no encuentro KNOWN_BLUEPRINT_TRACKS en ensure-composer-tracks.js');
  process.exit(1);
}
const bloque = ensure.slice(inicio, ensure.indexOf('])', inicio));
const enLaLista = new Set([...bloque.matchAll(/"([a-z_0-9]+)"/g)].map((m) => m[1]));

const faltan = [...idsBlueprint]
  .filter((id) => !enLaLista.has(id) && !idsFoundation.has(id) && !DEL_NUCLEO.has(id))
  .sort();

if (faltan.length) {
  console.error(`✗ ${faltan.length} track(s) de blueprint SIN entrada en KNOWN_BLUEPRINT_TRACKS:`);
  faltan.forEach((id) => console.error(`    ${id}  → sobrevive al cambio de género y suena encima del siguiente`));
  console.error('  Añádelos en src/autodj/ensure-composer-tracks.js (o a DEL_NUCLEO aquí si es un dispositivo).');
  process.exit(1);
}
console.log(`✓ Los ${idsBlueprint.size} tracks de blueprint se podan al cambiar de género (${enLaLista.size} en la lista).`);
