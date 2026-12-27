#!/usr/bin/env node
// Guardián: un género con rango de tempo en auto-composer.js Y en la extensión = la extensión
// pisa en silencio (carga después). Pasó con hardcore, ska y reggae; el 09-07 se fusionaron.
const fs = require('fs');
const leerClaves = (ruta, inicio) => {
  const texto = fs.readFileSync(ruta, 'utf8');
  const desde = texto.indexOf(inicio);
  if (desde < 0) { console.error(`no encuentro "${inicio}" en ${ruta}`); process.exit(2); }
  const bloque = texto.slice(desde, texto.indexOf('\n  }', desde));
  return new Set([...bloque.matchAll(/^\s*([a-z0-9]+):\s*\{\s*min/gm)].map(m => m[1]));
};
const base = leerClaves('src/config/auto-composer.js', 'AUTO_COMPOSER_GENRE_TEMPOS = {');
const extension = leerClaves('src/config/auto-composer-genre-extensions.js', 'Object.assign(AUTO_COMPOSER_GENRE_TEMPOS, {');
const pisadas = [...extension].filter(clave => base.has(clave));
if (pisadas.length) {
  console.error(`✗ Tempo definido en las DOS tablas (la extensión pisa a la canónica): ${pisadas.join(', ')}`);
  process.exit(1);
}
// GÉNERO SIN FILA (2026-10-27): disco no estaba en ninguna de las dos tablas → rangoTempoDelGenero null, la cara
// no fijaba su tempo y el ciclo derivaba de 124 a 135 en una canción. Todo género del mapa de instrumentos tiene fila.
const mapa = fs.readFileSync('src/autocomposer/genre-track-instrument-map.js', 'utf8');
const desdeMapa = mapa.indexOf('GENRE_TRACK_INSTRUMENTS = {');
const generosDelMapa = new Set([...mapa.slice(desdeMapa).matchAll(/^ {4}([a-z]+): \{/gm)].map(m => m[1]));
const sinFila = [...generosDelMapa].filter(clave => !base.has(clave) && !extension.has(clave));
if (sinFila.length) {
  console.error(`✗ Género(s) del mapa de instrumentos SIN rango de tempo (la cara no puede fijar su tempo): ${sinFila.join(', ')}`);
  process.exit(1);
}
console.log(`✓ Sin rangos de tempo duplicados (${base.size} canónicos, ${extension.size} solo en la extensión) y los ${generosDelMapa.size} géneros del mapa tienen fila.`);
