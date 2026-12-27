#!/usr/bin/env node
/**
 * GUARDIÁN: LO QUE UN GÉNERO DECLARA TIENE QUE EXISTIR.
 *
 * Cubre dos huecos que compartían la misma forma —una tabla nombra algo que no está en la
 * tabla de destino, y el consumidor calla— y que nadie vigilaba.
 *
 * ── 1. POOLS DE ESTILO QUE NO EXISTEN ───────────────────────────────────────────────
 * El AutoDJ rota de estilo en cada frontera de frase: saca una clave de
 * AUTO_COMPOSER_STYLE_POOLS[genero] y se la pasa a applyStylePreset, que aplica BPM, swing,
 * sidechain, patrones, canales y máster de golpe. Pero abre con:
 *
 *     const style = STYLE_PRESETS[styleKey];
 *     if (!style) return;                       // ← no-op SILENCIOSO
 *
 * La tabla se pobló bajo un modelo mental equivocado: su propio comentario la describe como
 * "géneros compatibles para transiciones", así que está llena de NOMBRES DE GÉNERO (house,
 * techno, lofi, metal, world…) donde se esperan CLAVES DE PRESET. Medido en la auditoría del
 * 2026-08-12: 39 de 66 géneros con entradas inválidas y 7 con el pool 100% inválido — esos
 * siete NO CAMBIAN DE ESTILO JAMÁS en toda una sesión.
 *
 * Y es peor que un no-op: autodj-decision-engine resetea el cooldown y suma la acción del
 * compás igual, así que el AutoDJ se cree que ha cambiado de estilo. Eso alimenta
 * directamente el "al cabo de un rato suena monótono" que reportó el usuario.
 *
 * ── 2. PERFILES DECLARADOS A MEDIAS ─────────────────────────────────────────────────
 * auto-composer-config.js:572 define validateProfiles(), escrita justo para esto. Nunca se
 * llamó: en todo el repo aparece tres veces —su definición, su export y un comentario que
 * dice "validateProfiles() se llama después de que auto-composer-profiles.js cargue"—. La
 * llamada no se añadió nunca. Es un vigilante construido y jamás enchufado; aquí se enchufa.
 *
 * El caso que lo justifica: `flamenco` no tiene entrada en AUTO_COMPOSER_GENRE_PROFILES y
 * hereda la de `mixed`, un perfil de electrónica híbrida — con chaosMax 0.78 y mutateBase
 * 0.32, el DOBLE que arabic, y un pool de acordes con maj7 y arpegiador a 1/16 para un palo
 * flamenco. Un fallback que traiciona al género es peor que un hueco visible.
 *
 * BASELINE: la deuda conocida se congela en el .json de al lado. Esto NO bloquea por lo que
 * ya había; bloquea cuando alguien AÑADE una entrada inválida nueva. Para aceptar un cambio
 * deliberado, regenera el baseline con:  node scripts/validate/estilos-y-perfiles-declarados.js --actualizar-baseline
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'estilos-y-perfiles-declarados-baseline.json');
const actualizarBaseline = process.argv.includes('--actualizar-baseline');

// Se carga el runtime en el ORDEN REAL de index.html: las tablas se EXTIENDEN con
// Object.assign desde auto-composer-genre-extensions.js, así que leer solo las definiciones
// base da un recuento falso (y al revés, leer solo las extensiones pierde la mitad).
function ordenDeCargaReal() {
  const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  const rutas = [];
  const patron = /<script\s+src="([^"]+)"/g;
  let coincidencia;
  while ((coincidencia = patron.exec(html)) !== null) {
    const ruta = coincidencia[1].split('?')[0];
    if (ruta.startsWith('src/') && ruta.endsWith('.js')) rutas.push(ruta);
  }
  return rutas;
}

// Las tablas se construyen a lo largo de MUCHOS archivos que se referencian entre sí (las
// extensiones hacen Object.assign sobre tablas definidas antes), así que no vale con cargar
// un puñado: hay que recorrer src/ en el orden real y tolerar los que fallen por falta de
// DOM/AudioContext. Al final se comprueba que las tablas que de verdad importan existan.
const TABLAS_IMPRESCINDIBLES = ['STYLE_PRESETS', 'AUTO_COMPOSER_STYLE_POOLS', 'AUTO_COMPOSER_ALL_GENRES'];

function cargarRuntimeMinimo() {
  const caja = {
    console: { log() {}, warn() {}, error() {}, debug() {}, info() {} },
    Math, JSON, Date, Object, Array, String, Number, Boolean, RegExp, Set, Map, isNaN, parseFloat, parseInt,
    setTimeout() {}, clearTimeout() {}, setInterval() {}, clearInterval() {},
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, appendChild() {} }) },
    navigator: { userAgent: '' },
    location: { href: '', search: '' },
  };
  caja.window = caja;
  caja.self = caja;
  caja.globalThis = caja;
  vm.createContext(caja);

  for (const relativa of ordenDeCargaReal()) {
    const absoluta = path.join(RAIZ, relativa);
    if (!fs.existsSync(absoluta)) continue;
    try {
      vm.runInContext(fs.readFileSync(absoluta, 'utf8'), caja, { filename: relativa });
    } catch (error) {
      // Muchos módulos de audio/UI revientan sin DOM ni AudioContext reales. Da igual: las
      // tablas de configuración ya están puestas cuando eso pasa. Se comprueba abajo.
      void error;
    }
  }

  const ausentes = TABLAS_IMPRESCINDIBLES.filter((nombre) => !caja[nombre]);
  if (ausentes.length) {
    console.error(`✗ tras cargar el runtime faltan tablas que este guardián necesita: ${ausentes.join(', ')}`);
    console.error('  ¿se han movido o renombrado? Sin ellas el guardián no puede opinar.');
    process.exit(1);
  }
  return caja;
}

const runtime = cargarRuntimeMinimo();

const poolsDeEstilo = runtime.AUTO_COMPOSER_STYLE_POOLS || {};
const presetsDeEstilo = runtime.STYLE_PRESETS || {};
const clavesValidas = new Set(Object.keys(presetsDeEstilo));

if (!clavesValidas.size) {
  console.error('✗ STYLE_PRESETS salió vacío: el guardián no puede opinar sin la tabla de destino.');
  process.exit(1);
}

// ── 1. Pools de estilo ──────────────────────────────────────────────────────────────
const poolsRotos = [];   // el género NUNCA rota de estilo
const poolsParciales = []; // rota menos veces de las que el diseño supone

for (const [genero, pool] of Object.entries(poolsDeEstilo)) {
  const lista = Array.isArray(pool) ? pool.map(String) : [];
  if (!lista.length) continue;
  const invalidos = lista.filter((clave) => !clavesValidas.has(clave));
  if (!invalidos.length) continue;
  const registro = { genero, invalidos, total: lista.length };
  if (invalidos.length === lista.length) poolsRotos.push(registro);
  else poolsParciales.push(registro);
}

// ── 2. Kits de batería que nombran un preset inexistente ────────────────────────────
// genre-drum-presets.js aplica el kit del género así:
//     if (!TRACKS_SET.has(trackName)) continue;                     // descarte DELIBERADO
//     if (DRUM_PRESETS[trackName]?.includes(presetName)) { … }      // ← si no existe, NADA
// La primera línea es un fix documentado (ignora fx/percussion/factory) y no se vigila aquí.
// La segunda es el problema: cuando el preset no existe no se aplica NINGUNO, así que la
// pista SE QUEDA CON LA DEL GÉNERO ANTERIOR. Medido el 2026-08-12: 19 casos, y orchestral
// tiene kick, snare y bass inválidos a la vez — un pasaje orquestal que entre después de
// gabber suena con el bombo de gabber. Es la forma "el género arrastra el timbre anterior".
const catalogoDeKits = runtime.DRUM_PRESETS || {};
const pistasDelSecuenciador = new Set(Object.keys(catalogoDeKits));
const kitsPorGenero = runtime.AUTO_COMPOSER_GENRE_DRUM_PRESETS || {};

const presetsDeBateriaInvalidos = [];
for (const [genero, kit] of Object.entries(kitsPorGenero)) {
  for (const [pista, preset] of Object.entries(kit || {})) {
    if (!pistasDelSecuenciador.has(pista)) continue; // descarte deliberado, no es deuda
    if (!(catalogoDeKits[pista] || []).includes(preset)) {
      presetsDeBateriaInvalidos.push({ genero, pista, preset });
    }
  }
}

// ── 3. Perfiles por género (la lógica de validateProfiles, por fin ejecutada) ────────
const TABLAS_DE_PERFIL = [
  ['genreProfile', 'AUTO_COMPOSER_GENRE_PROFILES'],
  ['toneProfile', 'AUTO_COMPOSER_TONE_PROFILES'],
  ['melodyProfile', 'AUTO_COMPOSER_MELODY_PROFILES'],
  ['phraseProfile', 'AUTO_COMPOSER_GENRE_PHRASE_PROFILE'],
];

const perfilesFaltantes = {};
for (const genero of (runtime.AUTO_COMPOSER_ALL_GENRES || [])) {
  const faltan = TABLAS_DE_PERFIL
    .filter(([, nombreTabla]) => !((runtime[nombreTabla] || {})[genero]))
    .map(([etiqueta]) => etiqueta);
  if (faltan.length) perfilesFaltantes[genero] = faltan;
}

// ── Baseline ────────────────────────────────────────────────────────────────────────
const estadoActual = {
  poolsRotos: poolsRotos.map((r) => r.genero).sort(),
  poolsParciales: Object.fromEntries(poolsParciales.map((r) => [r.genero, r.invalidos.slice().sort()])),
  kitsInvalidos: presetsDeBateriaInvalidos.map((r) => `${r.genero}.${r.pista}=${r.preset}`).sort(),
  perfilesFaltantes,
};

if (actualizarBaseline) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify(estadoActual, null, 2)}\n`);
  console.log(`✓ baseline actualizado en ${path.relative(RAIZ, RUTA_BASELINE)}`);
  process.exit(0);
}

const baseline = fs.existsSync(RUTA_BASELINE)
  ? JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8'))
  : { poolsRotos: [], poolsParciales: {}, perfilesFaltantes: {} };

console.log('ESTILOS Y PERFILES DECLARADOS — ¿existe lo que cada género nombra?\n');
console.log(`  Presets de estilo disponibles: ${clavesValidas.size} · géneros con pool: ${Object.keys(poolsDeEstilo).length}`);
console.log(`  Pools que NUNCA rotan: ${poolsRotos.length} · pools a medias: ${poolsParciales.length} · géneros con algún perfil ausente: ${Object.keys(perfilesFaltantes).length}`);
console.log(`  Kits con un preset que no existe: ${presetsDeBateriaInvalidos.length} (esa pista arrastra la del género anterior)\n`);

if (presetsDeBateriaInvalidos.length) {
  const kitsPorGeneroParaMostrar = new Map();
  for (const registro of presetsDeBateriaInvalidos) {
    if (!kitsPorGeneroParaMostrar.has(registro.genero)) kitsPorGeneroParaMostrar.set(registro.genero, []);
    kitsPorGeneroParaMostrar.get(registro.genero).push(`${registro.pista}="${registro.preset}"`);
  }
  console.log('  Kits que nombran un preset inexistente:');
  for (const [genero, entradas] of kitsPorGeneroParaMostrar) {
    console.log(`    · ${genero.padEnd(14)} ${entradas.join(', ')}`);
  }
  console.log('');
}

if (poolsRotos.length) {
  console.log('  Nunca cambian de estilo (todas sus claves son inválidas):');
  for (const registro of poolsRotos) {
    console.log(`    · ${registro.genero.padEnd(14)} [${registro.invalidos.join(', ')}]`);
  }
  console.log('');
}

// Solo se bloquea por lo NUEVO: la deuda congelada en el baseline no rompe el build.
const baselineRotos = new Set(baseline.poolsRotos || []);
const nuevosRotos = poolsRotos.filter((r) => !baselineRotos.has(r.genero));

const nuevosParciales = poolsParciales.filter((registro) => {
  const conocidos = new Set((baseline.poolsParciales || {})[registro.genero] || []);
  return registro.invalidos.some((clave) => !conocidos.has(clave));
});

const kitsConocidos = new Set(baseline.kitsInvalidos || []);
const nuevosKits = presetsDeBateriaInvalidos.filter((r) => !kitsConocidos.has(`${r.genero}.${r.pista}=${r.preset}`));

const nuevosPerfiles = Object.entries(perfilesFaltantes).filter(([genero, faltan]) => {
  const conocidos = new Set((baseline.perfilesFaltantes || {})[genero] || []);
  return faltan.some((etiqueta) => !conocidos.has(etiqueta));
});

const problemas = [];
for (const registro of nuevosRotos) {
  problemas.push(`${registro.genero}: pool de estilo 100% inválido [${registro.invalidos.join(', ')}] → no rota nunca`);
}
for (const registro of nuevosParciales) {
  problemas.push(`${registro.genero}: claves de estilo inexistentes [${registro.invalidos.join(', ')}] → esas tiradas son no-op`);
}
for (const registro of nuevosKits) {
  problemas.push(`${registro.genero}: kit con ${registro.pista}="${registro.preset}", que no existe → esa pista se queda con la del género ANTERIOR`);
}
for (const [genero, faltan] of nuevosPerfiles) {
  problemas.push(`${genero}: sin ${faltan.join(', ')} → hereda el fallback genérico`);
}

if (problemas.length) {
  console.error('  ✗ NOVEDADES respecto al baseline:\n');
  for (const problema of problemas) console.error(`    ✗ ${problema}`);
  console.error('\n  Los valores de AUTO_COMPOSER_STYLE_POOLS son claves de STYLE_PRESETS, no nombres de género.');
  console.error(`  Claves válidas: ${[...clavesValidas].join(', ')}`);
  console.error('\n  Si el cambio es deliberado: node scripts/validate/estilos-y-perfiles-declarados.js --actualizar-baseline');
  process.exit(1);
}

console.log('  ✓ sin novedades respecto al baseline: nadie ha añadido estilos ni perfiles que no existan.');
if (poolsRotos.length || Object.keys(perfilesFaltantes).length) {
  console.log('    (la deuda listada arriba sigue congelada en el baseline — está vista, no resuelta)');
}
