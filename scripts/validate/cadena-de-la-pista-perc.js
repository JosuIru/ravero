/**
 * CADENA DE LA PISTA `perc` — los cinco eslabones tienen que estar los cinco.
 *
 * La pista `perc` es un caso raro: se llama como una batería pero toca un BANCO DE
 * SAMPLES por MIDI, no un patrón de percusión. Por eso necesita una cadena completa, y
 * si falta UN eslabón la capa queda MUDA sin decir nada:
 *
 *   1. el blueprint del género CREA la pista `perc`
 *   2. el mapa género→instrumento le DECLARA un banco
 *   3. la siembra la fuerza en `extraTracks` (su roleScore en el seeder es 0)
 *   4. `ensureAutoDjManagedClipAudibility` la saca de la rama drum (si no, clip de
 *      patrón SIN midiClip y el escritor no corre nunca)
 *   5. hay un ESCRITOR que la rellena para ese género
 *
 * Ya se pagó dos veces: la capa Metal Perc de industrial estuvo muda por los eslabones
 * 3 y 4, y los timbales de orchestral no existían por el 1 y el 2 (el banco `timpani`
 * estaba en la paleta del género desde siempre, pero sin pista nadie lo tocaba).
 *
 *   node scripts/validate/cadena-de-la-pista-perc.js
 */
const fs = require('fs');
const path = require('path');

const RAIZ_PROYECTO = path.resolve(__dirname, '..', '..');
const leer = (relativa) => fs.readFileSync(path.join(RAIZ_PROYECTO, relativa), 'utf8');

const ESLABONES = [
  {
    nombre: 'blueprint crea la pista',
    archivo: 'src/autodj/composer-track-blueprints.js',
    // Un género "con perc" es el que aparece en un bloque que empuja/declara id: "perc".
    generosQueLoTienen(texto) {
      const generos = new Set();
      // Bloques `if (/(a|b|c)/.test(genre)) { … id: "perc" … }` hasta el siguiente `if (/`.
      const bloques = texto.split(/if \(\/\(?/).slice(1);
      for (const bloque of bloques) {
        const cabecera = bloque.split(/\)?\/\.test\(genre\)/)[0];
        if (!/id: "perc"/.test(bloque.split(/\n\s*if \(\//)[0])) continue;
        for (const g of cabecera.split('|')) {
          // Los \b de límite de palabra (/\bfusion\b/) no son parte del nombre.
          const limpio = g.replace(/\\b/g, '').replace(/[^a-z0-9-]/g, '');
          if (limpio) generos.add(limpio);
        }
      }
      return generos;
    },
  },
  {
    nombre: 'mapa declara el banco',
    archivo: 'src/autocomposer/genre-track-instrument-map.js',
    generosQueLoTienen(texto) {
      const generos = new Set();
      // Entradas `genero: { … perc: "banco" … }` (una por línea o en bloque indentado).
      const re = /^\s{4}'?([a-z-]+)'?:\s*\{([\s\S]*?)^\s{4}\},?$/gm;
      let m;
      while ((m = re.exec(texto)) !== null) {
        // Las entradas de UNA línea cierran su `}` en la propia línea y este regex de
        // bloque no lo ve: seguiría tragando hasta el `}` de otro género y le colgaría
        // su `perc` al equivocado (palimpsesto heredaba el metal-perc de hardtechno).
        // Esas las cubre el regex de línea de abajo.
        const primeraLinea = m[0].split('\n', 1)[0];
        if (/\}/.test(primeraLinea)) continue;
        if (/\bperc:\s*"[a-z-]+"/.test(m[2])) generos.add(m[1]);
      }
      // Y las declaradas en una sola línea.
      const reLinea = /^\s+'?([a-z-]+)'?:\s*\{[^\n]*\bperc:\s*"[a-z-]+"/gm;
      while ((m = reLinea.exec(texto)) !== null) generos.add(m[1]);
      return generos;
    },
  },
  {
    nombre: 'la siembra fuerza perc',
    archivo: 'src/autodj/ensure-arrangement-seed.js',
    generosQueLoTienen: (texto) => generosDelRegexJuntoA(texto, 'extraTracks.push("perc")'),
  },
  {
    nombre: 'sale de la rama drum',
    archivo: 'src/autodj/ensure-managed-clip-audibility.js',
    generosQueLoTienen: (texto) => generosDelRegexJuntoA(texto, 'percComoMelodica'),
  },
  {
    nombre: 'tiene escritor',
    archivo: 'src/autodj/refresh-managed-clip-midi.js',
    generosQueLoTienen(texto) {
      const generos = new Set();
      const re = /if \(\/\(?([a-z|-]+)\)?\/\.test\(_arpGenre\) && trackLower === 'perc'\)/g;
      let m;
      while ((m = re.exec(texto)) !== null) {
        for (const g of m[1].split('|')) if (g) generos.add(g);
      }
      return generos;
    },
  },
];

// Busca el regex de géneros más cercano a un ancla de texto. Mira a los dos lados
// porque en un sitio el regex va ANTES del ancla (la guarda de la siembra) y en otro
// DESPUÉS (la asignación de percComoMelodica).
function generosDelRegexJuntoA(texto, ancla) {
  const generos = new Set();
  const posicion = texto.indexOf(ancla);
  if (posicion < 0) return generos;
  const antes = texto.slice(Math.max(0, posicion - 1200), posicion);
  const despues = texto.slice(posicion, posicion + 1200);
  const previas = [...antes.matchAll(/\/\(([a-z|-]+)\)\//g)];
  const siguiente = despues.match(/\/\(([a-z|-]+)\)\//);
  const elegida = siguiente || previas[previas.length - 1];
  if (elegida) for (const g of elegida[1].split('|')) if (g) generos.add(g);
  return generos;
}

const porEslabon = ESLABONES.map((eslabon) => ({
  nombre: eslabon.nombre,
  generos: eslabon.generosQueLoTienen(leer(eslabon.archivo)),
}));

const todosLosGeneros = new Set();
for (const { generos } of porEslabon) for (const g of generos) todosLosGeneros.add(g);

// Hay DOS clases de pista `perc` y solo una necesita la cadena entera:
//   · perc DE BANCO (el mapa le declara un instrumento): toca samples por MIDI y necesita
//     los cinco eslabones. Es la de industrial (metal-perc) y orchestral (timpani).
//   · perc DE PATRÓN (el mapa no le declara nada): va por la rama de batería de siempre,
//     con su patrón, y está perfecta así. Exigirle la cadena melódica sería un falso positivo.
const declaraBanco = porEslabon[1].generos;

console.log('\nCADENA DE LA PISTA `perc` — solo las de BANCO necesitan los cinco eslabones\n');
const incompletos = [];
let deBanco = 0;
for (const genero of [...todosLosGeneros].sort()) {
  const marcas = porEslabon.map(({ generos }) => (generos.has(genero) ? '✓' : '·'));
  if (!declaraBanco.has(genero)) {
    console.log(`  ${genero.padEnd(14)} ${marcas.join('  ')}   (perc de patrón — no necesita cadena)`);
    continue;
  }
  deBanco += 1;
  const faltan = porEslabon.filter((_, i) => marcas[i] === '·').map((e) => e.nombre);
  console.log(`  ${genero.padEnd(14)} ${marcas.join('  ')}   ${faltan.length ? `FALTA: ${faltan.join(', ')}` : 'completa'}`);
  if (faltan.length) incompletos.push({ genero, faltan });
}
console.log('\n  ' + porEslabon.map((e, i) => `${i + 1}=${e.nombre}`).join(' · '));

if (incompletos.length) {
  console.log(`\n  ✗ ${incompletos.length} género(s) con perc de banco y la cadena rota — su capa queda MUDA sin avisar.`);
  process.exitCode = 1;
} else {
  console.log(`\n  ✓ Los ${deBanco} géneros con perc de banco tienen los cinco eslabones.`);
}
