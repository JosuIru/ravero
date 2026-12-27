#!/usr/bin/env node
/**
 * GUARDIÁN: TABLA POR GÉNERO SIN CONSUMIDOR — la enfermedad crónica del repo.
 * ============================================================================
 * El patrón que más veces ha pagado esta base (F0 del plan 2026-08-12, y antes
 * [[sistemas-bien-hechos-mal-poblados]] / [[declarado-que-no-existe-descarte-silencioso]]):
 * alguien cura una tabla `X_PROFILES = { rock: …, techno: … }` con mimo por género…
 * y nadie la lee jamás. Se calcula y se tira; el informe la contaba como cobertura.
 *
 * Qué detecta: constantes MAYÚSCULAS con pinta de tabla por género
 * (`const NOMBRE = {` con sufijo _PROFILES/_TYPES/_TABLE/_TEMPOS/_BANKS/_GENRES/
 * _BIAS/_MAP/_WEIGHTS) cuyo nombre NO aparece como LECTURA en ningún sitio:
 * se descuentan su declaración, el export `window.NOMBRE = NOMBRE` y los comentarios.
 * Una lectura en el MISMO archivo también cuenta (GENRE_SATURATION_TYPES se consume
 * en su propio builder y está viva).
 *
 * Baseline: las huérfanas conocidas viven abajo; el guardián solo FALLA con las
 * NUEVAS. Al curar o borrar una conocida, sácala del baseline.
 * Uso: node scripts/validate/tablas-sin-consumidor.js   (parte de npm run check:guards)
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const DIR_SRC = path.join(RAIZ, 'src');

// Huérfanas CONOCIDAS (auditadas en el triaje F0 2026-08-13). Si curas o borras una,
// quítala de aquí para que el guardián vigile que no resucite huérfana.
const BASELINE = new Set([
  // (vacío: la única huérfana de la primera pasada, RHYTHM_TRANSITION_WEIGHTS, se
  //  triajó y BORRÓ el mismo día. Mantener en cero.)
]);

function* recorrerJs(dir) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) yield* recorrerJs(ruta);
    else if (entrada.name.endsWith('.js')) yield ruta;
  }
}

function sinComentarios(codigo) {
  // Basta para contar identificadores: fuera // y /* */ (no hace falta un parser).
  return codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

// +TEMPLATES y +PATTERNS (2026-08-14): GROOVE_TEMPLATES tenía la curva de dinámica de
// cada género escrita y su único llamador vivía en la ruta de BANDA — toda la electrónica
// sonaba a metrónomo con la tabla delante. El sufijo no estaba vigilado.
const RE_TABLA = /^[A-Z][A-Z0-9_]*_(PROFILES|TYPES|TABLE|TEMPLATES|TEMPOS|BANKS|GENRES|BIAS|MAP|WEIGHTS|PALETTE|RECIPES|PATTERNS)$/;

// 1) declaraciones candidatas
const declaraciones = new Map();   // nombre → { archivo, linea }
const archivos = [...recorrerJs(DIR_SRC)];
const codigoPorArchivo = new Map();
for (const ruta of archivos) {
  const codigo = fs.readFileSync(ruta, 'utf8');
  codigoPorArchivo.set(ruta, sinComentarios(codigo));
  const lineas = codigo.split('\n');
  for (let i = 0; i < lineas.length; i += 1) {
    const m = lineas[i].match(/^\s*(?:const|let|var)\s+([A-Z][A-Z0-9_]*)\s*=\s*\{/);
    if (m && RE_TABLA.test(m[1]) && !declaraciones.has(m[1])) {
      declaraciones.set(m[1], { archivo: path.relative(RAIZ, ruta), linea: i + 1 });
    }
  }
}

// 2) lecturas: apariciones del nombre que NO son la declaración ni el export
const huerfanas = [];
for (const [nombre, donde] of declaraciones) {
  let lecturas = 0;
  const reNombre = new RegExp(`\\b${nombre}\\b`, 'g');
  const reExport = new RegExp(`window\\.${nombre}\\s*=\\s*${nombre}\\b`);
  const reDecl = new RegExp(`(?:const|let|var)\\s+${nombre}\\s*=`);
  for (const ruta of archivos) {
    const codigo = codigoPorArchivo.get(ruta);
    if (!reNombre.test(codigo)) continue;
    for (const linea of codigo.split('\n')) {
      if (!linea.includes(nombre)) continue;
      if (reDecl.test(linea)) continue;
      if (reExport.test(linea)) continue;
      // `window.NOMBRE = otraCosa` (re-export con alias) tampoco es lectura
      if (new RegExp(`window\\.${nombre}\\s*=`).test(linea) && !new RegExp(`=[^=]*\\b${nombre}\\b.*\\b${nombre}\\b`).test(linea)) {
        // window.X = Y donde Y ≠ X: es publicar OTRO valor bajo este nombre → cuenta
        // como definición alternativa, no como lectura de ESTA tabla.
        continue;
      }
      lecturas += 1;
      if (lecturas >= 1) break;
    }
    if (lecturas >= 1) break;
  }
  if (lecturas === 0) huerfanas.push({ nombre, ...donde });
}

const nuevas = huerfanas.filter((h) => !BASELINE.has(h.nombre));
const conocidas = huerfanas.filter((h) => BASELINE.has(h.nombre));
if (conocidas.length) {
  console.log(`  (tablas huérfanas CONOCIDAS en baseline: ${conocidas.map((h) => h.nombre).join(', ')})`);
}
if (nuevas.length) {
  console.error('✗ TABLA POR GÉNERO SIN CONSUMIDOR (nueva — cúrala con un lector o bórrala; no la dejes declarada y muda):');
  for (const h of nuevas) console.error(`    ${h.nombre}  (${h.archivo}:${h.linea})`);
  process.exit(1);
}
console.log(`✓ Sin tablas por género huérfanas nuevas (${declaraciones.size} tablas vigiladas).`);
