#!/usr/bin/env node
/**
 * GUARDIÁN DE VARIANTES DE BATERÍA POR CANCIÓN.
 * ============================================================================
 * `GENRE_PATTERN_VARIATIONS` es el pool del que sale el esqueleto rítmico de cada
 * canción (song-drum-variant.js). Dos cosas se rompen en silencio aquí:
 *
 *  1) UNA VARIANTE CON MENOS DE 16 PASOS. El aplicador recorre `for (i = 0; i < 16; i++)`
 *     y escribe `merged[track][i] === 1`; los índices que faltan dan `undefined`, que no
 *     es 1, así que esos pasos se APAGAN sin error. Una variante de 15 pasos no falla:
 *     simplemente pierde el último golpe del compás, que suele ser justo la anticipación
 *     que le daba la gracia.
 *
 *  3) UNA CARA QUE PIDE UNA VARIANTE QUE SU GÉNERO NO TIENE (2026-09-25). Las caras declaran
 *     `drumVariant` y el reroll la impone solo si existe en la tabla de SU género; si no, no
 *     dice nada y suena la sorteada. Así estuvieron diez caras de fusión tres semanas: el
 *     bloque de sus bases duras se pegó dentro de `breakbeat`. Se evalúa el archivo ENTERO
 *     (no solo el literal) porque fusión toma tres breaks de breakbeat por referencia.
 *
 *  2) UN POOL DEMASIADO CORTO. Esto no es un fallo de código sino de material, y fue el
 *     origen de la queja "parece que siempre acaban haciendo la misma canción" (07-27):
 *     los 32 géneros tenían exactamente 2 variantes, así que el pool era 3 (base + A + B)
 *     y se agotaba en tres canciones. La rotación funcionaba perfectamente; lo que no
 *     había era material que rotar. Se avisa, sin fallar, para que se vea al añadir.
 *
 * Uso: node scripts/audit/check-drum-variants.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const FICHERO = path.join(repo, 'src', 'config', 'pattern-configs.js');
const PASOS_POR_COMPAS = 16;
const POOL_RECOMENDADO = 5;   // base + 4 variantes: con 8 canciones ya no se nota el ciclo

function extraerTabla() {
  const texto = fs.readFileSync(FICHERO, 'utf8');
  const inicioDeclaracion = texto.indexOf('const GENRE_PATTERN_VARIATIONS');
  if (inicioDeclaracion < 0) return null;
  const inicioLlave = texto.indexOf('{', inicioDeclaracion);
  let nivel = 0;
  let fin = inicioLlave;
  for (let i = inicioLlave; i < texto.length; i += 1) {
    if (texto[i] === '{') nivel += 1;
    else if (texto[i] === '}') { nivel -= 1; if (nivel === 0) { fin = i + 1; break; } }
  }
  // Literal puro de datos (arrays de 0/1): no hay llamadas ni referencias que evaluar.
  // eslint-disable-next-line no-eval
  return eval('(' + texto.slice(inicioLlave, fin) + ')');
}

let tabla;
try {
  tabla = extraerTabla();
} catch (e) {
  console.error(`✗ No se pudo leer GENRE_PATTERN_VARIATIONS: ${e.message}`);
  process.exit(1);
}
if (!tabla) {
  console.error('✗ No se encontró GENRE_PATTERN_VARIATIONS en src/config/pattern-configs.js');
  process.exit(1);
}

// Los ESQUELETOS PRESTADOS entre géneros se añaden al cargar, fuera del literal: sin ellos, una hermana de un esqueleto
// prestado (las del amen de cine-breaks, 2026-12-27) salía como huérfana siendo correcta.
const prestados = new Map();
const textoDeLaConfiguracion = fs.readFileSync(FICHERO, 'utf8');
const bloqueDePrestamos = (textoDeLaConfiguracion.match(/const ESQUELETOS_PRESTADOS = \[[\s\S]*?\n\];/) || [''])[0];
for (const [, genero, listaDeVariantes] of bloqueDePrestamos.matchAll(/\{ a: '([^']+)', de: '[^']+', variantes: \[([^\]]*)\]/g)) {
  const nombres = [...listaDeVariantes.matchAll(/'([^']+)'/g)].map(([, nombre]) => nombre);
  prestados.set(genero, new Set([...(prestados.get(genero) || []), ...nombres]));
}

const errores = [];
const poolsCortos = [];

for (const [genero, variantes] of Object.entries(tabla)) {
  const nombres = Object.keys(variantes);
  for (const [nombreVariante, patron] of Object.entries(variantes)) {
    for (const [pista, pasos] of Object.entries(patron)) {
      if (pista === 'soloPorCara') continue;   // marca, no pista: la variante solo la impone su cara
      // `hermanaDe` (2026-10-30): marca de familia —la variante es una de las que toca la cara de esa otra—; tiene que existir.
      if (pista === 'hermanaDe') { if (!variantes[pasos] && !prestados.get(genero)?.has(pasos)) errores.push(`${genero}.${nombreVariante}: hermanaDe '${pasos}' no está en la tabla de ${genero}`); continue; }
      const donde = `${genero}.${nombreVariante}.${pista}`;
      if (!Array.isArray(pasos)) { errores.push(`${donde}: no es un array`); continue; }
      if (pasos.length !== PASOS_POR_COMPAS) {
        errores.push(`${donde}: ${pasos.length} pasos (deben ser ${PASOS_POR_COMPAS}) — los que falten se apagan en silencio`);
      }
      const valoresInvalidos = pasos.filter((v) => v !== 0 && v !== 1);
      if (valoresInvalidos.length) {
        errores.push(`${donde}: valores que no son 0/1 → ${valoresInvalidos.slice(0, 4).join(', ')}`);
      }
    }
  }
  const pool = nombres.length + 1;   // +1 por 'base'
  if (pool < POOL_RECOMENDADO) poolsCortos.push({ genero, pool });
}

// 3) Cada `drumVariant` de una cara existe en la tabla de su género (la de secuenciador o la de banda).
function cargarGlobales(rutas) {
  const vm = require('vm');
  const contexto = { console: { log() {}, warn() {}, error() {} } };
  contexto.window = contexto;
  vm.createContext(contexto);
  for (const ruta of rutas) vm.runInContext(fs.readFileSync(path.join(repo, ruta), 'utf8'), contexto);
  return contexto;
}
const VARIANTES_ESPECIALES = new Set(['sin-bateria']);   // no son esqueletos: las lee band-composer aparte
try {
  const globales = cargarGlobales(['src/config/pattern-configs.js', 'src/autodj/band-composer-data.js', 'src/autodj/variantes-de-bateria-de-banda.js', 'src/autocomposer/recetas-y-paletas-data.js']);
  const { RECIPE_FAMILIES, GENRE_RECIPE_FAMILY } = globales.RecetasYPaletas || {};
  const deBanda = (globales.BandComposerData && globales.BandComposerData.BAND_DRUM_VARIANTS) || globales.BAND_DRUM_VARIANTS || {};
  const deSecuenciador = globales.GENRE_PATTERN_VARIATIONS || {};
  for (const [genero, familia] of Object.entries(GENRE_RECIPE_FAMILY || {})) {
    for (const cara of (RECIPE_FAMILIES || {})[familia] || []) {
      for (const campo of ['drumVariant', 'drumVariantAlta']) {
        // Una lista (2026-10-30) son los grooves de la cara, uno por canción: cada uno tiene que existir.
        for (const variante of [].concat((cara && cara[campo]) || [])) {
          if (!variante || VARIANTES_ESPECIALES.has(variante)) continue;
          const existe = (deSecuenciador[genero] || {})[variante] || (deBanda[genero] || {})[variante];
          if (!existe) errores.push(`${genero} · cara ${cara.name}: ${campo} '${variante}' no está en la tabla de ${genero} — sonará la variante sorteada`);
        }
      }
    }
  }
} catch (e) {
  errores.push(`no se pudo cruzar caras con variantes: ${e.message}`);
}

if (errores.length) {
  console.error(`\n✗ ${errores.length} variante(s) de batería mal formada(s) o inexistente(s):\n`);
  for (const error of errores.slice(0, 20)) console.error(`  ${error}`);
  console.error('');
  process.exit(1);
}

const totalGeneros = Object.keys(tabla).length;
console.log(`✓ Variantes de batería válidas (${totalGeneros} géneros, ${PASOS_POR_COMPAS} pasos, solo 0/1).`);
if (poolsCortos.length) {
  console.log(`  ℹ ${poolsCortos.length}/${totalGeneros} géneros con pool < ${POOL_RECOMENDADO}: su base se repite cada ${poolsCortos[0].pool} canciones.`);
  console.log(`    ${poolsCortos.slice(0, 12).map((p) => `${p.genero}(${p.pool})`).join(' · ')}${poolsCortos.length > 12 ? ' …' : ''}`);
  console.log('    Verificable a oído con: npm run eval:variety (veredicto BASE-REPETIDA).');
}
