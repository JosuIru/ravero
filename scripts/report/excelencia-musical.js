#!/usr/bin/env node
/**
 * EXCELENCIA MUSICAL — informe por género, generado DESDE EL CÓDIGO.
 * ============================================================================
 * Qué responde, por cada uno de los ~63 géneros: cómo se comportan sus
 * instrumentos, su melodía, sus adornos, su escala, sus arpegios, sus samples,
 * su percusión, su "director de orquesta" (secciones/dramaturgia) y su mezcla;
 * con NOTA (0-100), evidencia auditable (archivo:línea) y — lo importante —
 * QUÉ LE FALTA respecto a los géneros de su misma familia.
 *
 * POR QUÉ GENERADO Y NO ESCRITO A MANO: un documento redactado envejece en una
 * semana (este repo mueve tablas cada sesión). Aquí el informe se REGENERA:
 *
 *     npm run report:excelencia          → reportes/excelencia-musical.html
 *     npm run report:excelencia -- --json → vuelca los datos crudos por stdout
 *     npm run excelencia:guardian        → falla (exit 1) si un género pierde cobertura
 *     npm run excelencia:guardian -- --aceptar-base → bendice la bajada como nueva base
 *
 * CÓMO MIDE (método, para que se pueda discutir y corregir):
 *  1. Escanea src/ y extrae todo literal `const TABLA = {...}` cuyas claves sean
 *     géneros conocidos (≥3). Hoy: ~182 tablas. Eso es "el vocabulario por
 *     género" real del motor: si un género no aparece en una tabla, esa capa
 *     NO le habla — cae al default genérico.
 *  2. Clasifica cada tabla en una DIMENSIÓN musical (armonía, melodía, adornos,
 *     percusión, dirección…) con reglas explícitas y editables (REGLAS_DIMENSION
 *     + OVERRIDES_TABLA, abajo). La clasificación se publica en el HTML: si una
 *     tabla está mal colocada, se corrige en una línea.
 *  3. Puntúa cada género/dimensión contra el TECHO REAL de esa dimensión (el
 *     percentil 90 de cobertura), no contra un ideal inventado: 100 = tan
 *     atendido como los géneros mejor tratados; 40 = muy por detrás.
 *  4. El HUECO accionable = tablas de esa dimensión donde el género NO aparece
 *     pero sí la mayoría de su FAMILIA (src/config/genre-taxonomy.js). Eso es
 *     "lo que falta", con la ruta exacta donde añadirlo.
 *
 * LO QUE ESTO **NO** MIDE (y por eso existe la capa curada): si lo que suena es
 * BONITO. La cobertura de tablas es condición necesaria, no suficiente. El juicio
 * artístico vive en docs/excelencia-musical.notas.json (editable a mano o desde
 * el propio HTML, que exporta el JSON actualizado).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const DIRECTORIO_FUENTE = path.join(RAIZ, 'src');
const RUTA_NOTAS_CURADAS = path.join(RAIZ, 'docs', 'excelencia-musical.notas.json');
const RUTA_SALIDA_HTML = path.join(RAIZ, 'reportes', 'excelencia-musical.html');
const DIRECTORIO_HISTORICO = path.join(RAIZ, 'reportes', 'excelencia-historico');
const RUTA_DEPLOY = path.join(RAIZ, 'web-deploy', 'excelencia-musical.html');
const SOLO_JSON = process.argv.includes('--json');
const A_DEPLOY = process.argv.includes('--deploy');
const SIN_HISTORICO = process.argv.includes('--sin-historico');
const MODO_GUARDIAN = process.argv.includes('--guardian');
const ACEPTAR_BASE = process.argv.includes('--aceptar-base');

// ─────────────────────────────────────────────────────────────────────────────
// 1. GÉNEROS CANÓNICOS Y FAMILIAS
// ─────────────────────────────────────────────────────────────────────────────

function leerArchivo(rutaRelativa) {
  return fs.readFileSync(path.join(RAIZ, rutaRelativa), 'utf8');
}

/** La lista viva de géneros (AUTO_COMPOSER_ALL_GENRES) + los del contrato de identidad. */
function cargarGenerosCanonicos() {
  const codigoConfig = leerArchivo('src/core/auto-composer-config.js');
  const desdeMarca = codigoConfig.slice(codigoConfig.indexOf('AUTO_COMPOSER_ALL_GENRES = ['));
  const bloqueLista = desdeMarca.slice(0, desdeMarca.indexOf('];'));
  const generos = new Set((bloqueLista.match(/"([a-z]+)"/g) || []).map((s) => s.replace(/"/g, '')));
  const contrato = require(path.join(RAIZ, 'src/config/genre-expected-features.js'));
  Object.keys(contrato).forEach((g) => generos.add(g));
  return { generos: [...generos].sort(), contrato };
}

/**
 * Familia para COMPARAR. Se parte de GENRE_FAMILY (src/config/genre-taxonomy.js)
 * pero se refina: allí 'world' es un cajón que mete junto a ambient, celta,
 * orquestal e ingravidez — comparar celta contra ambient no dice nada útil. El
 * hueco accionable ("esto lo tienen tus hermanos y tú no") exige hermanos de
 * verdad, así que aquí se separan étnico / orquestal / atmósfera.
 */
const FAMILIA_REFINADA = {
  arabic: 'etnico', indian: 'etnico', nativeamerican: 'etnico',
  celtic: 'etnico', balkan: 'etnico', balkanbeats: 'etnico', gypsyswing: 'etnico',
  flamenco: 'etnico', world: 'etnico', asiandub: 'etnico', jungle: 'etnico', raggamuffin: 'etnico',
  classical: 'orquestal', orchestral: 'orquestal', cinematic: 'orquestal',
  ambient: 'atmosfera', newage: 'atmosfera', chillout: 'atmosfera', lofi: 'atmosfera',
  ingravidez: 'atmosfera', sueno: 'atmosfera', orbita: 'atmosfera',
  jazz: 'jazz-latin', salsa: 'jazz-latin', latin: 'jazz-latin', bossanova: 'jazz-latin',
  soul: 'jazz-latin', funk: 'jazz-latin', blues: 'jazz-latin',
};

function cargarFamilias() {
  const familias = {};
  try {
    const codigo = leerArchivo('src/config/genre-taxonomy.js');
    const literal = extraerLiteralPorNombre(codigo, 'GENRE_FAMILY');
    if (literal && literal.valor) Object.assign(familias, literal.valor);
  } catch { /* si no existe la taxonomía, se cae a 'sin-familia' */ }
  return { ...familias, ...FAMILIA_REFINADA };
}

/** Géneros VIRTUALES: no tienen motor propio, reescriben otro en el setter. */
const GENEROS_VIRTUALES = new Set(['mixed', 'sueno', 'orbita', 'palimpsesto-hard']);

// ─────────────────────────────────────────────────────────────────────────────
// 2. EXTRACCIÓN DE TABLAS POR GÉNERO
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Recorta el literal `{...}` que sigue a `const NOMBRE =` respetando cadenas y
 * comentarios (las tablas del repo están llenas de comentarios con llaves), y lo
 * evalúa aislado. Si contiene referencias externas no evaluables, se descarta:
 * preferimos NO puntuar a puntuar con datos inventados.
 */
function extraerLiterales(codigo, archivoRelativo) {
  const encontrados = [];
  // camelCase TAMBIÉN (07-30). El patrón exigía MAYÚSCULAS, y por eso el informe no veía
  // `genreProgressions` ni `genreScales` de macro-harmony-plan — que son precisamente las
  // que DECIDEN la progresión y la escala de cada género. Consecuencia medida: dubstep
  // lucía "armonía 56" mientras encabezaba su pool con `pop` porque no tenía entrada ahí.
  // El filtro de después (≥3 claves de género) descarta solo las constantes que no son
  // tablas por género, así que ampliar el patrón no mete ruido: mete lo que faltaba.
  const declaracion = /(?:const|let|var)\s+([A-Za-z_$][\w$]{3,})\s*=\s*\{/g;
  let coincidencia;
  while ((coincidencia = declaracion.exec(codigo)) !== null) {
    const inicioLlave = codigo.indexOf('{', coincidencia.index);
    const finLlave = buscarCierreDeLlave(codigo, inicioLlave);
    if (finLlave < 0) continue;
    const textoLiteral = codigo.slice(inicioLlave, finLlave + 1);
    let valor = null;
    try {
      valor = vm.runInNewContext(`(${textoLiteral})`, { Set, Map, Math, Number, String, Array, Object }, { timeout: 500 });
    } catch { continue; }
    encontrados.push({
      nombre: coincidencia[1],
      archivo: archivoRelativo,
      linea: codigo.slice(0, coincidencia.index).split('\n').length,
      valor,
    });
  }
  return encontrados;
}

/**
 * LISTAS DE PERTENENCIA: `const X_GENRES = new Set([...])` / `= [...]`. Media
 * capa del motor se activa por pertenencia a una lista (agógica, swing, kits,
 * blacklists del theremin…), no por una tabla de config. Sin esto, dimensiones
 * como "adornos" o "espacio" salían casi vacías.
 *
 * Las listas EXCLUYENTES (blacklist/incompatible/forbid) se marcan aparte: estar
 * dentro es lo contrario de estar atendido.
 */
const PATRON_LISTA_EXCLUYENTE = /BLACKLIST|BLOCKLIST|EXCLU|FORBID|INCOMPATIBLE|SKIP|BLOQUE|SIN_|_OFF|NO_[A-Z]/;

function extraerListas(codigo, archivoRelativo, conjuntoGeneros) {
  const encontradas = [];
  const declaracion = /(?:const|let|var)\s+([A-Z][A-Z0-9_]{3,})\s*=\s*(new Set\(\s*)?\[/g;
  let coincidencia;
  while ((coincidencia = declaracion.exec(codigo)) !== null) {
    const inicioCorchete = codigo.indexOf('[', coincidencia.index);
    const finCorchete = codigo.indexOf(']', inicioCorchete);
    if (finCorchete < 0) continue;
    const cuerpo = codigo.slice(inicioCorchete, finCorchete + 1);
    if (cuerpo.length > 4000) continue;
    const cadenas = (cuerpo.match(/["']([a-z][a-z0-9]{2,})["']/g) || []).map((s) => s.replace(/["']/g, ''));
    const generosDeLaLista = [...new Set(cadenas.filter((c) => conjuntoGeneros.has(c)))];
    // ≥3 géneros y que la lista sea MAYORMENTE de géneros (si no, es cualquier
    // array de cadenas que casualmente incluye 'pop').
    if (generosDeLaLista.length < 3 || generosDeLaLista.length < cadenas.length * 0.6) continue;
    encontradas.push({
      nombre: coincidencia[1],
      archivo: archivoRelativo,
      linea: codigo.slice(0, coincidencia.index).split('\n').length,
      generos: generosDeLaLista,
      clavesTotales: generosDeLaLista.length,
      excluyente: PATRON_LISTA_EXCLUYENTE.test(coincidencia[1]),
      esLista: true,
    });
  }
  return encontradas;
}

function extraerLiteralPorNombre(codigo, nombreTabla) {
  const marca = new RegExp(`(?:const|let|var)\\s+${nombreTabla}\\s*=\\s*\\{`).exec(codigo);
  if (!marca) return null;
  const inicioLlave = codigo.indexOf('{', marca.index);
  const finLlave = buscarCierreDeLlave(codigo, inicioLlave);
  if (finLlave < 0) return null;
  try {
    const valor = vm.runInNewContext(`(${codigo.slice(inicioLlave, finLlave + 1)})`, { Set, Math, Number, String, Array, Object }, { timeout: 500 });
    return { valor, linea: codigo.slice(0, marca.index).split('\n').length };
  } catch { return null; }
}

function buscarCierreDeLlave(codigo, inicioLlave) {
  let nivel = 0;
  let cadenaAbierta = null;
  let comentario = null;
  for (let i = inicioLlave; i < codigo.length; i++) {
    const caracter = codigo[i];
    const siguiente = codigo[i + 1];
    if (comentario === 'linea') { if (caracter === '\n') comentario = null; continue; }
    if (comentario === 'bloque') { if (caracter === '*' && siguiente === '/') { comentario = null; i++; } continue; }
    if (cadenaAbierta) {
      if (caracter === '\\') { i++; continue; }
      if (caracter === cadenaAbierta) cadenaAbierta = null;
      continue;
    }
    if (caracter === '/' && siguiente === '/') { comentario = 'linea'; i++; continue; }
    if (caracter === '/' && siguiente === '*') { comentario = 'bloque'; i++; continue; }
    if (caracter === '"' || caracter === "'" || caracter === '`') { cadenaAbierta = caracter; continue; }
    if (caracter === '{') nivel++;
    else if (caracter === '}') { nivel--; if (nivel === 0) return i; }
  }
  return -1;
}

/**
 * Huella FNV-1a del valor que una tabla guarda para un género. El informe estático
 * la calcula sobre src/; el "test en vivo" del HTML la recalcula sobre el motor YA
 * CARGADO (con app.js aplicado) y compara: si difieren, algo pisa a src/ en runtime
 * — exactamente el fallo que tuvo AUTO_COMPOSER_HARMONY_PROFILES durante dos meses.
 * La MISMA función vive en la plantilla; si se cambia una, cambiar las dos.
 */
function huellaDeValor(valor) {
  let texto;
  try { texto = JSON.stringify(valor); } catch { return null; }
  if (texto === undefined) return null;
  let hash = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

function huellasPorGenero(valorTabla, generosDeLaTabla) {
  if (!valorTabla || typeof valorTabla !== 'object' || valorTabla instanceof Set) return null;
  const huellas = {};
  for (const genero of generosDeLaTabla) huellas[genero] = huellaDeValor(valorTabla[genero]);
  return huellas;
}

function recorrerJs(directorio, acumulador = []) {
  for (const entrada of fs.readdirSync(directorio, { withFileTypes: true })) {
    const rutaCompleta = path.join(directorio, entrada.name);
    if (entrada.isDirectory()) recorrerJs(rutaCompleta, acumulador);
    else if (entrada.name.endsWith('.js')) acumulador.push(rutaCompleta);
  }
  return acumulador;
}

/**
 * SEGUNDA FUENTE: tablas que NO son literales sino que se CONSTRUYEN en carga
 * (AUTO_COMPOSER_GENRE_PROFILES = BASE_PROFILES + GENRE_OVERRIDES, por ejemplo).
 * Se ejecutan los scripts de src/ en el MISMO ORDEN de index.html dentro de un
 * sandbox con stubs de navegador y se recoge lo que quede colgado de window.
 * Los archivos que revientan (necesitan DOM/audio real) se saltan y se cuentan:
 * el informe publica ese número para que se sepa lo que el extractor NO vio.
 */
function cargarTablasDeRuntime(generosConocidos) {
  const conjuntoGeneros = new Set(generosConocidos);
  const html = leerArchivo('index.html');
  const rutas = [...html.matchAll(/<script\s+src="(src\/[^"]+\.js)"/g)].map((m) => m[1]);
  const noop = () => {};
  const proxyElemento = new Proxy({}, {
    get: (destino, propiedad) => {
      if (propiedad === 'style' || propiedad === 'dataset' || propiedad === 'classList') return proxyElemento;
      if (propiedad === 'appendChild' || propiedad === 'addEventListener' || propiedad === 'setAttribute') return noop;
      return destino[propiedad];
    },
    set: () => true,
  });
  const ventana = {};
  const sandbox = {
    window: ventana, self: ventana, globalThis: ventana,
    document: {
      addEventListener: noop, querySelector: () => null, querySelectorAll: () => [],
      getElementById: () => null, createElement: () => proxyElemento, body: proxyElemento,
      readyState: 'complete', documentElement: proxyElemento,
    },
    navigator: { userAgent: 'node', platform: 'linux', maxTouchPoints: 0, hardwareConcurrency: 8 },
    location: { href: 'http://localhost/', search: '', hostname: 'localhost' },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    console: { log: noop, warn: noop, error: noop, info: noop, debug: noop, table: noop },
    setTimeout: noop, setInterval: noop, clearTimeout: noop, clearInterval: noop,
    MutationObserver: function MutationObserverStub() { return { observe: noop, disconnect: noop }; },
    ResizeObserver: function ResizeObserverStub() { return { observe: noop, disconnect: noop }; },
    IntersectionObserver: function IntersectionObserverStub() { return { observe: noop, disconnect: noop }; },
    structuredClone: (valor) => JSON.parse(JSON.stringify(valor)),
    CustomEvent: function CustomEventStub() {}, Event: function EventStub() {},
    requestAnimationFrame: noop, cancelAnimationFrame: noop,
    performance: { now: () => 0 }, matchMedia: () => ({ matches: false, addEventListener: noop }),
    fetch: () => Promise.reject(new Error('sin red')),
    AudioContext: function AudioContextStub() { throw new Error('sin audio'); },
    Set, Map, Math, Number, String, Array, Object, JSON, Date, RegExp, Error, Promise, Boolean, Symbol, isNaN, parseFloat, parseInt,
  };
  sandbox.window.window = sandbox.window;
  // Muchos módulos llaman window.setTimeout / window.addEventListener directamente.
  Object.assign(sandbox.window, {
    setTimeout: noop, setInterval: noop, clearTimeout: noop, clearInterval: noop,
    addEventListener: noop, removeEventListener: noop, dispatchEvent: noop,
    requestAnimationFrame: noop, cancelAnimationFrame: noop,
    matchMedia: () => ({ matches: false, addEventListener: noop, addListener: noop }),
    localStorage: sandbox.localStorage, navigator: sandbox.navigator,
    location: sandbox.location, document: sandbox.document,
    performance: sandbox.performance, innerWidth: 1920, innerHeight: 1080, devicePixelRatio: 1,
  });
  vm.createContext(sandbox);
  // CLAVE para que el sandbox se parezca al navegador: allí `window` ES el objeto
  // global, así que `window.TABLA = TABLA` deja también la global DESNUDA `TABLA`,
  // y medio repo la usa así (auto-composer-genre-extensions.js hace
  // `Object.assign(AUTO_COMPOSER_STYLE_POOLS, …)` sin `window.`). Con un `window`
  // que fuera un objeto aparte, ese archivo reventaba y sus extensiones —tempos y
  // style pools reales— quedaban fuera del informe.
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;

  let cargados = 0;
  const fallidos = [];
  for (const rutaRelativa of rutas) {
    const rutaCompleta = path.join(RAIZ, rutaRelativa);
    if (!fs.existsSync(rutaCompleta)) continue;
    try {
      vm.runInContext(fs.readFileSync(rutaCompleta, 'utf8'), sandbox, { filename: rutaRelativa, timeout: 4000 });
      cargados += 1;
    } catch (error) {
      fallidos.push(`${rutaRelativa}: ${String(error.message).slice(0, 80)}`);
    }
  }

  const tablas = [];
  for (const [nombre, valor] of Object.entries(sandbox.window)) {
    if (!valor || typeof valor !== 'object' || Array.isArray(valor)) continue;
    const claves = valor instanceof Set ? [...valor] : (valor instanceof Map ? [...valor.keys()] : Object.keys(valor));
    const generosDeLaTabla = claves.filter((clave) => typeof clave === 'string' && conjuntoGeneros.has(clave.toLowerCase()));
    if (generosDeLaTabla.length < 3) continue;
    tablas.push({
      nombre,
      generos: generosDeLaTabla.map((g) => g.toLowerCase()),
      clavesTotales: claves.length,
      origen: 'runtime',
      huellas: huellasPorGenero(valor, generosDeLaTabla),
    });
  }
  return { tablas, cargados, totalScripts: rutas.length, fallidos };
}

/**
 * Localiza dónde se declara una tabla vista solo en runtime. Devuelve TODAS las
 * declaraciones: en este repo el mismo nombre vive clonado en varios archivos
 * (deuda conocida), y quedarse con la primera daría una ruta engañosa.
 */
function localizarDeclaraciones(nombreTabla) {
  const ubicaciones = [];
  const patron = new RegExp(`(?:(?:const|let|var)\\s+${nombreTabla}\\s*=|window\\.${nombreTabla}\\s*=\\s*\\{)`, 'g');
  for (const rutaArchivo of recorrerJs(DIRECTORIO_FUENTE)) {
    const codigo = fs.readFileSync(rutaArchivo, 'utf8');
    let marca;
    patron.lastIndex = 0;
    while ((marca = patron.exec(codigo)) !== null) {
      ubicaciones.push(`${path.relative(RAIZ, rutaArchivo)}:${codigo.slice(0, marca.index).split('\n').length}`);
      if (ubicaciones.length >= 4) return ubicaciones;
    }
  }
  return ubicaciones;
}

function descubrirTablasPorGenero(generosConocidos) {
  const conjuntoGeneros = new Set(generosConocidos);
  const tablas = [];
  for (const rutaArchivo of recorrerJs(DIRECTORIO_FUENTE)) {
    const archivoRelativo = path.relative(RAIZ, rutaArchivo);
    const codigo = fs.readFileSync(rutaArchivo, 'utf8');
    for (const literal of extraerLiterales(codigo, archivoRelativo)) {
      if (!literal.valor || typeof literal.valor !== 'object') continue;
      const claves = Object.keys(literal.valor);
      const generosDeLaTabla = claves.filter((clave) => conjuntoGeneros.has(String(clave).toLowerCase()));
      // ≥3 géneros = es una tabla "por género" y no un objeto que casualmente
      // tiene una clave llamada 'pop'.
      if (generosDeLaTabla.length < 3) continue;
      tablas.push({
        nombre: literal.nombre,
        archivo: literal.archivo,
        linea: literal.linea,
        generos: generosDeLaTabla.map((g) => g.toLowerCase()),
        clavesTotales: claves.length,
        huellas: huellasPorGenero(literal.valor, generosDeLaTabla),
      });
    }
    for (const lista of extraerListas(codigo, archivoRelativo, conjuntoGeneros)) tablas.push(lista);
  }
  return tablas;
}


// ─────────────────────────────────────────────────────────────────────────────
// 2bis. IDIOMA EN CÓDIGO — la señal que las tablas no ven
//
// Media identidad de un género NO vive en una tabla: vive en ramas de código
// (`if (genre === 'reggae')` con su one-drop, applyGenreBassIdiom, celta-idiom,
// maqam-idiom, el comping por subestilo…). Medir solo tablas daba lecturas
// FALSAS —celta y árabe marcaban 0 en adornos teniendo ornamentación propia, y
// el bajo salía 25/100 el día que se le escribieron diez idiomas—. Aquí se
// cuentan también esas ramas: por cada archivo, qué géneros aparecen
// explícitamente en una comparación o en un regex de género.
// ─────────────────────────────────────────────────────────────────────────────

/** Dimensión de un archivo que contiene idioma por género (por ruta y nombre). */
const DIMENSION_POR_ARCHIVO = [
  { patron: /bass|bajo/i, dimension: 'bajo' },
  { patron: /idiom|ornament|agogic|humaniz|expres/i, dimension: 'adornos' },
  // FALSO CERO CURADO (2026-08-14): genre-signature-fx.js —crackle de vinilo, sirena de
  // soundsystem, airhorn, reverse crash, zap— es ORNAMENTACIÓN pura, pero casaba antes con
  // la regla genérica /fx/ de 'instrumentacion'. Por eso chillout salía con "adornos 0"
  // teniendo su vinilo (y lofi/hiphop/breakbeat igual). Va específico ANTES que el genérico.
  { patron: /signature-fx|firma-fx/i, dimension: 'adornos' },
  { patron: /comping|accomp|arp|strum|skank|picking|fingerpick/i, dimension: 'acompanamiento' },   // fingerpicking ES acompañamiento (acustico salía 0 teniendo generador propio)
  { patron: /drum|perc|groove|hihat|snare|kick|fill/i, dimension: 'percusion' },
  // `corpus` añadido (2026-08-04): palimpsesto-corpus.js ES el motor melódico de su género
  // (motivos, citas, correcciones — verificado en simulación) y no casaba con ningún patrón.
  { patron: /melod|phrase|motif|hook|riff|pentatonic|lead|corpus/i, dimension: 'melodia' },
  { patron: /harmon|chord|cadence|progres/i, dimension: 'armonia' },
  { patron: /scale|maqam|tuning|microton/i, dimension: 'escala' },
  { patron: /section|arc|dramaturg|emotion|structure|macro|transition/i, dimension: 'direccion' },
  { patron: /master|mix|loudness|balance/i, dimension: 'mezcla' },
  { patron: /reverb|atmos|space|drone|convolution/i, dimension: 'espacio' },
  { patron: /tone|timbre|fx|amp|guitar|synth|sampler|instrument/i, dimension: 'instrumentacion' },
  { patron: /recipe|variation|reroll|signature/i, dimension: 'identidad' },
];

function dimensionDeArchivo(rutaRelativa) {
  const base = rutaRelativa.split('/').pop();
  for (const regla of DIMENSION_POR_ARCHIVO) {
    if (regla.patron.test(base)) return regla.dimension;
  }
  return null;
}

// UN MÓDULO DE IDIOMA NO IMPLEMENTA UNA SOLA DIMENSIÓN (2026-08-03).
//
// La clasificación de arriba es por NOMBRE y devuelve la PRIMERA coincidencia, y el
// patrón /idiom/ va antes que /comping|accomp/. Consecuencia: `medieval-idiom.js` cuenta
// como 'adornos' y para nada más — aunque su cabecera declare, y su código implemente,
// ORGANUM PARALELO (acompañamiento), doble final ouvert/clos (dirección), hoquetus
// (acompañamiento) y cadencia de Landini (armonía). Medido: 92 eventos y 745 gestos de
// MedievalIdiom en una canción, actuando sobre `chords`… y el informe titulaba
// "medieval → acompanamiento 0". Lo mismo le pasa a los otros siete `*-idiom.js`.
//
// Es la misma familia de error que ya se corrigió dos veces en este archivo (el "adornos
// 0" de celta y flamenco): la métrica mide dónde está escrito el código, no lo que hace.
// Aquí se mira el CONTENIDO del módulo y se le acreditan todas las dimensiones que
// implementa de verdad. Solo para los `*-idiom.js`, que son módulos dedicados y por
// definición transversales; el resto sigue clasificándose por nombre.
const SENALES_DE_DIMENSION_EN_CODIGO = [
  { dimension: 'acompanamiento', patron: /organum|comping|accomp|strum|rasgue|skank|bordon|bordón|hoquetus|drone|picking|fingerpick/i },
  { dimension: 'adornos', patron: /ornament|mordent|adorno|grace|trino|apoyatur|ligado|roll\b|cut\b|vibrato/i },
  { dimension: 'armonia', patron: /cadenc|cadencia|progres|acorde|triada|tríada|septima|séptima/i },
  { dimension: 'melodia', patron: /melod|frase|phrase|motivo|motif|floreo|picado/i },
  { dimension: 'percusion', patron: /palmas|compas de 12|golpe|redoble|fill/i },
  { dimension: 'escala', patron: /maqam|modo|frigio|dorico|dórico|microton|jins/i },
];
function dimensionesDeModuloDeIdioma(rutaRelativa, codigo) {
  const base = rutaRelativa.split('/').pop();
  const principal = dimensionDeArchivo(rutaRelativa);
  if (!/-idiom\.js$/.test(base)) return principal ? [principal] : [];
  const encontradas = new Set(principal ? [principal] : []);
  for (const senal of SENALES_DE_DIMENSION_EN_CODIGO) {
    if (senal.patron.test(codigo)) encontradas.add(senal.dimension);
  }
  return [...encontradas];
}

/**
 * Géneros nombrados en RAMAS de código de un archivo: `x === 'reggae'`,
 * `/^(salsa|latin)$/`, `case 'trap':`. No cuenta los que solo aparecen en
 * comentarios (se limpian antes) ni las claves de objeto (ya las ven las tablas).
 */
function generosEnRamas(codigo, conjuntoGeneros) {
  const sinComentarios = codigo
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
  const encontrados = new Set();
  const comparacion = /(?:===|!==|==|!=)\s*['"]([a-z][a-z0-9]{2,})['"]|['"]([a-z][a-z0-9]{2,})['"]\s*(?:===|!==|==|!=)|case\s+['"]([a-z][a-z0-9]{2,})['"]/g;
  let m;
  while ((m = comparacion.exec(sinComentarios)) !== null) {
    const valor = m[1] || m[2] || m[3];
    if (conjuntoGeneros.has(valor)) encontrados.add(valor);
  }
  // Regex de pertenencia: /^(salsa|latin|cumbia)$/.test(genero)
  const alternancia = /\/\^?\(([a-z0-9|]{5,})\)\$?\//g;
  while ((m = alternancia.exec(sinComentarios)) !== null) {
    for (const parte of m[1].split('|')) {
      if (conjuntoGeneros.has(parte)) encontrados.add(parte);
    }
  }
  return [...encontrados];
}

function descubrirIdiomaEnCodigo(generosConocidos) {
  const conjunto = new Set(generosConocidos);
  const capas = [];
  for (const rutaArchivo of recorrerJs(DIRECTORIO_FUENTE)) {
    const archivoRelativo = path.relative(RAIZ, rutaArchivo);
    if (!dimensionDeArchivo(archivoRelativo)) continue;
    const codigo = fs.readFileSync(rutaArchivo, 'utf8');
    const dimensiones = dimensionesDeModuloDeIdioma(archivoRelativo, codigo);
    if (!dimensiones.length) continue;
    const generos = generosEnRamas(codigo, conjunto);

    // MÓDULO DEDICADO A UN SOLO GÉNERO (corregido 2026-07-28).
    //
    // El corte de "<3 géneros = caso particular" descartaba precisamente los módulos MÁS
    // idiomáticos: `celta-idiom.js` trata de celta y nombra un género, así que no llegaba
    // al mínimo y desaparecía del informe. Igual maqam, flamenco, balkan, medieval y
    // gypsyswing — los seis que implementan la ornamentación propia de su música.
    //
    // El efecto era el contrario del deseado: premiaba los módulos genéricos (que tocan
    // muchos géneros de refilón) y castigaba la especialización, que es justo lo que da
    // identidad. Y producía el titular "adornos 0" en celtic, flamenco y balkanbeats,
    // que SÍ tienen cuts, rolls y mordentes escritos a mano.
    //
    // Un archivo llamado `<algo>-idiom.js` es por definición una capa por género: cuenta
    // para el género de su nombre aunque no lo mencione ni una vez en una comparación.
    const ALIAS_DE_ARCHIVO = { celta: 'celtic', maqam: 'arabic' };
    const dedicado = archivoRelativo.match(/([a-z0-9]+)-idiom\.js$/);
    if (dedicado) {
      const clave = ALIAS_DE_ARCHIVO[dedicado[1]] || dedicado[1];
      if (conjunto.has(clave) && !generos.includes(clave)) generos.push(clave);
    }

    // <3 géneros = no es una capa "por género", es un caso particular… salvo que sea un
    // módulo dedicado, donde tener UN solo género es exactamente lo que se espera.
    if (generos.length < 3 && !dedicado) continue;
    if (!generos.length) continue;
    for (const dimension of dimensiones) {
      capas.push({
        nombre: `idioma:${archivoRelativo.split('/').pop().replace(/\.js$/, '')}#${dimension}`,
        archivo: archivoRelativo,
        linea: 1,
        generos,
        clavesTotales: generos.length,
        esIdioma: true,
        dimensionForzada: dimension,
      });
    }
  }
  return capas;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. DIMENSIONES MUSICALES (clasificación explícita y editable)
// ─────────────────────────────────────────────────────────────────────────────

const DIMENSIONES = [
  { id: 'armonia',       titulo: 'Armonía y cadencias',        peso: 3, descripcion: 'Progresiones propias, cadencia idiomática, modulación, acordes aprendidos.' },
  { id: 'escala',        titulo: 'Escala, modo y afinación',   peso: 2, descripcion: 'Modo propio, escalas de firma, maqam/microtonalidad.' },
  { id: 'melodia',       titulo: 'Melodía y frase',            peso: 3, descripcion: 'Generador melódico, contornos, motivos, hooks, riffs y frases.' },
  { id: 'adornos',       titulo: 'Adornos y expresividad',     peso: 2, descripcion: 'Agógica, humanización, velocity, articulación, ornamentos.' },
  { id: 'acompanamiento',titulo: 'Acompañamiento y arpegios',  peso: 2, descripcion: 'Comping, arpegiador, rasgueo, skank, montuno, paletas de acompañamiento.' },
  { id: 'bajo',          titulo: 'Bajo',                       peso: 2, descripcion: 'Rol del bajo, walking/tumbao/riddim, modelo aprendido de bajo.' },
  { id: 'instrumentacion', titulo: 'Instrumentación y bancos', peso: 3, descripcion: 'Qué instrumento toca cada pista, bancos reales vs sintetizados, solista invitado.' },
  { id: 'percusion',     titulo: 'Percusión y groove',         peso: 3, descripcion: 'Kit, patrones, fills, pocket/swing, acentos de velocity, percusión auxiliar.' },
  { id: 'ritmo',         titulo: 'Tempo, densidad y energía',  peso: 2, descripcion: 'BPM idiomático, densidad, curva de energía, métrica.' },
  { id: 'direccion',     titulo: 'Dirección de orquesta',      peso: 3, descripcion: 'Secciones, forma de canción, dramaturgia macro, emoción, transiciones, entradas/salidas de capas.' },
  { id: 'timbre',        titulo: 'Timbre y síntesis',          peso: 2, descripcion: 'Perfiles de tono, saturación, FX de guitarra, osciladores, capas de firma.' },
  { id: 'mezcla',        titulo: 'Mezcla y máster',            peso: 2, descripcion: 'EQ/comp/limitador por género, loudness makeup, multibanda, volúmenes por rol.' },
  { id: 'espacio',       titulo: 'Espacio y atmósfera',        peso: 1, descripcion: 'Reverb/convolución, drones, capas ambientales, texturas de fondo.' },
  { id: 'identidad',     titulo: 'Identidad y variedad',       peso: 2, descripcion: 'Contrato de identidad, style pools, recetas de canción, variación entre canciones.' },
];

/** Overrides por nombre exacto (ganan a las reglas). */
const TABLAS_INERTES_DECLARADAS = [];

const OVERRIDES_TABLA = {
  // ── camelCase incorporadas al escaneo el 07-30 ─────────────────────────────
  // Sin clasificar no puntúan, y estas dos son LAS QUE DECIDEN la armonía y la escala de
  // cada género (el pool que devuelven va PRIMERO en apply-harmony). Que no se midieran
  // es la razón de que un dubstep luciera "armonía 56" mientras encabezaba con `pop`.
  genreProgressions: 'armonia',
  genreScales: 'escala',
  // Gestos de producción por género: gate que trocea, delay lanzado, barrido de ruido.
  // Van a ADORNOS a propósito: son la expresividad de la electrónica, igual que el
  // mordente o el portamento lo son de la música acústica. Contarlos ahí es lo que hace
  // que la dimensión deje de medir solo el vocabulario de banda.
  GATE: 'adornos',
  THROW: 'adornos',
  SWEEP: 'adornos',
  CIERRE_HZ: 'espacio',          // cuánto cierra el filtro en el breakdown, por género
  PESO_FAUNA: 'espacio',         // presencia de la capa ambiental (lobos, búhos, ballenas)
  wetByGenre: 'espacio',
  driveByGenre: 'timbre',
  SUCIEDAD_TOLERADA: 'timbre',
  bassPatterns: 'bajo',
  ghostStepsByGenre: 'melodia',
  GENRE_SIGNATURE_SCALE: 'escala',
  HOOK_SCALES: 'escala',
  GENRE_SCALE: 'escala',
  AUTO_COMPOSER_SCALE_MAP: 'escala',
  AUTO_COMPOSER_GENRE_PROFILES: 'escala',        // define intervals/chordModes por género
  GENRE_FIDELITY: 'escala',                      // maqam por género (microtonalidad real)
  // El Set del módulo de ornamentación del maqam: por nombre parece escala, pero lo que
  // gobierna es QUÉ GÉNEROS SE ADORNAN (mordente, apoyatura, portamento).
  GENEROS_MAQAM: 'adornos',
  GENEROS_CELTA: 'adornos',
  MAQAM_DEFINITIONS: 'escala',
  AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING: 'instrumentacion',
  AUTO_COMPOSER_GENRE_TEMPOS: 'ritmo',
  AUTO_COMPOSER_GENRE_PATTERNS: 'ritmo',
  EDM_GENRE_PROFILES: 'ritmo',
  GENRE_RHYTHM: 'melodia',                       // hook-engine: rítmica DEL HOOK, no del kit
  GENRE_TRACK_INSTRUMENTS: 'instrumentacion',
  AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY: 'instrumentacion',
  AUTO_COMPOSER_GENRE_INSTRUMENTS: 'instrumentacion',
  AUTO_COMPOSER_STYLE_POOLS: 'identidad',
  AUTO_COMPOSER_REAL_STYLE_POOLS: 'identidad',
  AUTO_COMPOSER_GENRE_SIGNATURES: 'identidad',
  AUTO_COMPOSER_REAL_BAND_GENRES: 'identidad',
  GENRE_OVERRIDES: 'timbre',
  GENRE_PROFILES: 'identidad',
  GENRE_BIAS: 'percusion',
  AUTO_COMPOSER_MARKOV_PROFILES: 'melodia',
  AUTO_COMPOSER_CLIP_PROFILES: 'melodia',
  AUTO_COMPOSER_SECTION_MELODY_PROFILES: 'melodia',
  AUTO_COMPOSER_SECTION_DRUMS_PROFILES: 'percusion',
  PENTATONIC_PROFILES: 'melodia',
  MELODIC_FAMILY_BY_GENRE: 'melodia',
  ORCHESTRAL_FAMILY_BY_GENRE: 'melodia',
  ORCHESTRAL_FAMILIES: 'melodia',
  GENRE_PHRASE_TYPE: 'melodia',
  PHRASES: 'melodia',
  PHRASE_REGISTER_HINTS: 'melodia',
  MOTIF_VARIATION_HINTS: 'melodia',
  GENRE_MOTIF_DEFAULT_DURATION: 'melodia',
  RIFF_TEMPLATES: 'melodia',
  MELODIC_PHRASE_TEMPLATES: 'melodia',
  GENRE_RHYTHM_MAP: 'melodia',
  AUTO_COMPOSER_THEREMIN_PROFILES: 'timbre',
  THEREMIN_WAVES_BY_GENRE: 'timbre',
  AUTO_COMPOSER_SAWBLADE_PROFILES: 'timbre',
  VOCAL_CHOP_PROFILES: 'timbre',
  AUTO_COMPOSER_VELOCITY_PROFILES: 'adornos',
  VELOCITY_ACCENTS_BY_GENRE: 'adornos',
  HUMANIZATION_PROFILES: 'adornos',
  AUTO_COMPOSER_REAL_BAND_FEEL: 'adornos',
  AUTO_COMPOSER_REAL_DRUM_MICRO: 'adornos',
  GENRE_POCKET_MS: 'adornos',
  STRUMMING_PATTERNS: 'acompanamiento',
  ARPEGGIATOR_GENRE_PROFILES: 'acompanamiento',
  AUTO_COMPOSER_ARP_PROFILES: 'acompanamiento',
  GENRE_ACCOMP_PALETTE: 'acompanamiento',
  // RIFF_GENRE_PRESETS y GUITAR_FX_GENRE_PROFILES quedan FUERA del recuento (2026-08-12):
  // están MUERTAS. Sus getters (getRiffPreset, getGuitarFxProfile) tienen cero llamadas, y
  // la otra vía —configureRiffsForGenre / configureGuitarFxForGenre— escribe en
  // state.riffPreset y state.ampGain/ampModel…, campos sin un solo lector en el repo ni en
  // index.html. Contarlas premiaba a los géneros de banda por un timbre que NO suena, que es
  // justo lo contrario de lo que este informe debe medir. El timbre de guitarra real lo dan
  // GUITAR_TONE_RANGES (que sigue contando) y connectGuitarVoiceAmp.
  // KILLSWITCH_GENRE_PATTERNS sí cuenta: la copia de src/effects/killswitch.js está viva y
  // se consume ahí mismo.
  GUITAR_TONE_RANGES: 'timbre',
  KILLSWITCH_GENRE_PATTERNS: 'timbre',
  CYBER_FX_GENRE_INTENSITY: 'timbre',
  GENRE_SATURATION_TYPES: 'timbre',
  TONE_FLOOR_BY_GENRE: 'mezcla',
  GENRE_VOLUME_FACTORS: 'mezcla',
  GENRE_LOUDNESS_MAKEUP: 'mezcla',
  AUTO_COMPOSER_BAND_MIX_PRESETS: 'mezcla',
  GENRE_WET: 'espacio',
  GENRE_ATMOSPHERE: 'espacio',
  DRONE_GENRE_INTENSITY: 'espacio',
  PSYCHO_GENRE_INTENSITY: 'espacio',
  GAIN_BY_GENRE: 'espacio',
  GENRE_PERC: 'percusion',
  TONAL: 'percusion',            // kick-character.js
  AGGRESSIVE: 'percusion',       // kick-character.js
  GENRE_TARGET_DENSITY: 'ritmo',
  GENRE_ENERGY_PROFILES: 'ritmo',
  GENRE_DEFAULT_INTENT: 'direccion',
  PARTITURAS: 'direccion',
  GENRE_EMOTION_BIAS: 'direccion',
  AUTO_COMPOSER_MACRO_PROFILES: 'direccion',
  AUTO_COMPOSER_SCENE_PROFILES: 'direccion',
  AUTO_COMPOSER_CUE_PROFILES: 'direccion',
  AUTO_COMPOSER_RETURN_PROFILES: 'direccion',
  AUTO_COMPOSER_EVOLVE_PROFILES: 'direccion',
  AUTO_COMPOSER_SONG_PROFILES: 'direccion',
  SONG_STRUCTURES: 'direccion',
  AUTO_COMPOSER_REAL_BAND_SECTION_ROLES: 'direccion',
  GENRE_RECIPE_FAMILY: 'identidad',
  RECIPE_FAMILIES: 'identidad',
  GENRE_LEAD_PALETTE: 'instrumentacion',
  GUEST_SOLOIST_POOLS: 'instrumentacion',
  GUEST_SOLOIST_BY_GENRE: 'instrumentacion',
  AUTO_COMPOSER_VOICE_PROFILES: 'instrumentacion',
  AUTO_COMPOSER_BAND_SYNTH_FALLBACK_PRESETS: 'instrumentacion',
  AUTO_COMPOSER_SECTION_REAL_BANKS: 'instrumentacion',
  GENRE_SIG: 'identidad',
  GENRE_CLASS: 'identidad',
  GENRE_FAMILY: 'identidad',
  GENRE_BLUEPRINT: 'identidad',
  CLASS_DEFAULTS: 'identidad',
  GENRE_WEIGHT_MODIFIERS: 'armonia',
  NON_BAND_MODAL_PROG: 'armonia',
  CADENCE_STYLE_PRESETS: 'armonia',
  BASS_GENRE_BACKOFF: 'bajo',
  CHORD_GENRE_BACKOFF: 'armonia',
  MELODY_GENRE_BACKOFF: 'melodia',
  // ── Listas de pertenencia (activan comportamiento sin ser tabla de config) ──
  SHIMMER_GENRES: 'espacio',
  BED_GENRES: 'espacio',
  AUTOPAN_GENRES: 'espacio',
  ROCK_KIT_GENRES: 'percusion',
  BRUSH_KIT_GENRES: 'percusion',
  INDUSTRIAL_KIT_GENRES: 'percusion',
  SYNTH_DRUM_GENRES: 'percusion',
  PUMP_GENRES: 'percusion',
  ROCK_BACKBEAT_GENRES: 'percusion',
  SWING_GENRES: 'adornos',
  OFFBEAT_DRUM_GENRES: 'percusion',
  CLAVE_DRUM_GENRES: 'percusion',
  ETHEREAL_DRUM_GENRES: 'percusion',
  AGOGIC_GENRES: 'adornos',
  DEFAULT_AGOGIC_GENRES: 'adornos',
  BAND_GENRES: 'melodia',
  STRICT_BAND_GENRES: 'melodia',
  ALLOW_OCTAVE_JUMP_GENRES: 'melodia',
  MELODIC_GENRES: 'melodia',
  JAZZ_HARMONY_GENRES: 'armonia',
  JAZZ_MELODY_GENRES: 'melodia',
  PENTATONIC_MELODY_GENRES: 'melodia',
  POP_MELODY_GENRES: 'melodia',
  ACID_SEQUENCE_GENRES: 'melodia',
  ELECTRONIC_MELODY_GENRES: 'melodia',
  MELODY_NGRAM_LEAD_GENRES: 'melodia',
  COMBO_LEAD_GENRES: 'instrumentacion',
  ACOUSTIC_LEAD_GENRES: 'instrumentacion',
  ETHNIC_ACOUSTIC_GENRES: 'instrumentacion',
  REAL_BAND_GENRES: 'instrumentacion',
  GENEROS_BAJO_BACH: 'bajo',
  DYNAMIC_GENRES: 'mezcla',
  DYNAMIC_LOUDNESS_GENRES: 'mezcla',
  LIGHT_GENRES: 'mezcla',
  ELECTRONIC_WORLD: 'direccion',
  ELECTRONIC: 'direccion',                  // edm-risers: FX de transición de sección
  GENRES: 'timbre',                          // industrial-metal: capa de textura
  TAPE_GENRES: 'timbre',
  ELECTRONIC_FX_GENRES: 'timbre',
  THEREMIN_GUEST_GENRES: 'timbre',
  THEREMIN_SUBTLE_GENRES: 'timbre',
  GENEROS_PESADOS: 'identidad',              // coste de render (relevante en modo Radio)
  AMBIENTES: null,                           // UI del modo simple, no comportamiento musical
  AUTO_COMPOSER_ALL_GENRES: null,
  AUTO_COMPOSER_GENRE_OVERRIDES: 'timbre',
};

/** Tablas que no describen comportamiento musical (UI, alias, plantillas de proyecto). */
const PATRON_NO_MUSICAL = /VISUALIZER|SONIFY|LABEL|ALIAS|PROJECT_TEMPLATES|PRESET_TEMPLATES|STYLE_GUIDES|SONG_PRESETS_LIBRARY|REACTOR/;

/**
 * Reglas por patrón; la primera que casa gana. OJO con los falsos positivos de
 * subcadena: "INSTRUMENTS" contiene "STRUM" y "AUTO_COMPOSER_*" contiene "COMP"
 * — por eso el prefijo AUTO_COMPOSER_ se recorta antes y los patrones peligrosos
 * son palabras completas.
 */
const REGLAS_DIMENSION = [
  { dimension: 'armonia',        patron: /HARMON|PROGRESS|CHORD|CADENCE|MODULATION/ },
  { dimension: 'escala',         patron: /SCALE|MAQAM|MICROTON/ },
  { dimension: 'bajo',           patron: /BASS/ },
  { dimension: 'percusion',      patron: /DRUM|HIHAT|SNARE|KICK|PERC|GROOVE|FILL|CLAVE|DRUMMER/ },
  { dimension: 'melodia',        patron: /MELOD|PHRASE|MOTIF|CONTOUR|HOOK|RIFF|LEAD|ACID_SEQ|PENTATONIC|MARKOV|CLIP_PROFILES/ },
  { dimension: 'adornos',        patron: /HUMANIZ|AGOGIC|VELOCITY|ORNAMENT|FEEL|MICRO|SWING|POCKET/ },
  { dimension: 'acompanamiento', patron: /ACCOMP|ARP|STRUMMING|COMPING|SKANK|RASGUE/ },
  { dimension: 'instrumentacion',patron: /INSTRUMENT|BANK|SOLOIST|VOICE|TUNING/ },
  { dimension: 'direccion',      patron: /SECTION|SONG_FORM|STRUCTURE|MACRO|PHASE|EMOTION|INTENT|TRANSITION|SCENE|CUE|EVOLVE|RETURN|DIRECTOR|PARTITURA|ARRANGEMENT/ },
  { dimension: 'mezcla',         patron: /MASTER|MULTIBAND|LOUDNESS|VOLUME|MIX_|_MIX|COMPRESS|LIMITER|SIDECHAIN|DUCK/ },
  { dimension: 'espacio',        patron: /ATMOS|REVERB|WET|DRONE|RUMBLE|PSYCHO|AMBIENCE|DELAY/ },
  { dimension: 'timbre',         patron: /TONE|SATURATION|_FX|FX_|WAVE|SYNTH|GUITAR|OSC|CHOP|THEREMIN|SAWBLADE|CYBER|KILLSWITCH|DIRT|DRIVE/ },
  { dimension: 'ritmo',          patron: /TEMPO|BPM|ENERGY|DENSITY|RHYTHM|PATTERN|METER|AKSAK|SWING/ },
  { dimension: 'identidad',      patron: /STYLE_POOL|STYLE_PRESET|RECIPE|VARIATION|EXPECTED|BLUEPRINT|SIGNATURE|FAMILY|TAXONOM|CLASS|GENRE_SIG|PROFILES$/ },
];

function clasificarTabla(nombreTabla) {
  // hasOwnProperty y no truthiness: un override a null significa "esta tabla NO
  // es musical" y debe ganar a las reglas, no caerse a ellas.
  if (Object.prototype.hasOwnProperty.call(OVERRIDES_TABLA, nombreTabla)) return OVERRIDES_TABLA[nombreTabla];
  if (PATRON_NO_MUSICAL.test(nombreTabla)) return null;
  const nombreNormalizado = nombreTabla.replace(/^AUTO_COMPOSER_/, '');
  for (const regla of REGLAS_DIMENSION) {
    if (regla.patron.test(nombreNormalizado)) return regla.dimension;
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. PUNTUACIÓN
// ─────────────────────────────────────────────────────────────────────────────


/**
 * EXENCIONES POR DISEÑO — dimensiones que NO aplican a un género.
 *
 * Sin esto la métrica miente en la dirección más dañina: presenta como "hueco que
 * rellenar" decisiones que ya se tomaron a oído y con medición. Cada entrada lleva su
 * motivo porque el que la lea dentro de seis meses no se acordará (yo no me acordaba).
 *
 * La dimensión exenta NO puntúa (ni suma ni resta) y NO genera huecos accionables.
 */
const EXENCIONES = [
  {
    dimensiones: ['espacio'],
    generos: ['arabic', 'indian', 'ingravidez', 'ambient', 'newage', 'cinematic', 'chillout'],
    motivo: 'Espacio PROPIO: el reverb send está desconectado a propósito y medido — sus voces sostenidas '
      + '(ney/drone/oud/pads) acumulan cola y saturaban el bus (musicBus 2.57 y 5.8% de clipping con el send, '
      + '0.92 y 0.1% sin él). Un 0 aquí es la decisión correcta.',
  },
  {
    dimensiones: ['armonia'],
    generos: ['arabic', 'indian', 'nativeamerican'],
    motivo: 'Música MODAL sobre bordón: no hay progresión de acordes que cubrir. Puntuar su armonía con la '
      + 'vara occidental es medir lo que el género no hace.',
  },
  {
    dimensiones: ['percusion'],
    generos: ['ambient', 'newage', 'ingravidez'],
    motivo: 'Sin percusión POR DISEÑO (la dirección artística de ingravidez es cero percusión).',
  },
  {
    dimensiones: ['adornos', 'acompanamiento', 'bajo', 'percusion'],
    generos: ['palimpsesto'],
    motivo: 'Palimpsesto es un motor de CORPUS con formación mínima POR DISEÑO (lead + pad + sub): '
      + 'sin acompañamiento armónico, sin batería y sin ornamentación — "el corpus necesita aire '
      + 'para que se oiga qué motivo vuelve y en qué estado". Sus cuatro leyes (citar, corregir '
      + 'citando, decaer audiblemente, procedencia) se verificaron cumpliéndose en simulación de '
      + '14 canciones (2026-08-04). Sus ceros en estas dimensiones son la decisión artística, no '
      + 'huecos: puntuarlos lo ponía el primero de los "peor atendidos" estando bien atendido.',
  },
  {
    dimensiones: ['armonia', 'melodia', 'escala', 'adornos', 'acompanamiento', 'bajo', 'percusion',
      'direccion', 'instrumentacion', 'timbre', 'mezcla', 'espacio', 'ritmo', 'identidad'],
    generos: ['sueno', 'orbita', 'mixed', 'palimpsesto-hard'],
    motivo: 'Género VIRTUAL: no tiene motor propio, reescribe otro en el setter. Su calidad es la del género '
      + 'que hereda, así que medirlo por separado solo produce ruido.',
  },
];

/**
 * TABLAS QUE NO APLICAN A UNA FAMILIA — la exención a nivel de TABLA, no de dimensión.
 *
 * `timbre` no medía calidad de timbre: medía cuántas tablas de FIRMA ELECTRÓNICA tenía el
 * género. Lo que le "faltaba" a arabic eran theremin (×3), sawblade, cyber-FX, vocal chops
 * y FX electrónicos — cosas que un género acústico tradicional NO debe tener. Con el techo
 * calculado globalmente (p90 de todos), el listón lo ponían los electrónicos y los
 * acústicos sacaban 13 sobre 100 por construcción.
 *
 * Y el 13 era falso: arabic tiene un perfil de tono completo y medido (drive 7, fuzz 0.04,
 * freeverb de sala, loudnessComp 1.25, volúmenes propios para oud/ney). Estaba bien
 * atendido y la métrica decía lo contrario, que es la peor dirección posible del error:
 * habría llevado a "arreglar" lo que ya está bien.
 *
 * Se excluyen para los géneros a los que no aplican, tanto de los presentes como del techo.
 */
const TABLAS_POR_FAMILIA = [
  {
    tablas: ['THEREMIN_WAVES_BY_GENRE', 'THEREMIN_GUEST_GENRES', 'AUTO_COMPOSER_THEREMIN_PROFILES',
      'AUTO_COMPOSER_SAWBLADE_PROFILES', 'CYBER_FX_GENRE_INTENSITY', 'VOCAL_CHOP_PROFILES',
      'ELECTRONIC_FX_GENRES'],
    familias: ['electronic', 'urban', 'atmosfera', 'band'],
    motivo: 'Firma ELECTRÓNICA (theremin, sawblade, cyber-FX, vocal chops). Un género acústico '
      + 'tradicional no los lleva: su ausencia es la decisión correcta, no un hueco.',
  },
];

/** Tablas de la dimensión que SÍ aplican a este género (según su familia). */
function tablasAplicables(tablasDim, genero, familia) {
  return tablasDim.filter((t) => {
    const regla = TABLAS_POR_FAMILIA.find((r) => r.tablas.includes(t.nombre));
    return !regla || regla.familias.includes(familia);
  });
}

function exencionesDe(genero) {
  const fuera = new Map();
  for (const ex of EXENCIONES) {
    if (!ex.generos.includes(genero)) continue;
    for (const dim of ex.dimensiones) fuera.set(dim, ex.motivo);
  }
  return fuera;
}

function percentil(valoresOrdenados, fraccion) {
  if (!valoresOrdenados.length) return 0;
  const indice = Math.min(valoresOrdenados.length - 1, Math.max(0, Math.round((valoresOrdenados.length - 1) * fraccion)));
  return valoresOrdenados[indice];
}

function construirAnalisis() {
  const { generos, contrato } = cargarGenerosCanonicos();
  const familiasPorGenero = cargarFamilias();
  const tablasCrudas = descubrirTablasPorGenero(generos);
  const runtime = cargarTablasDeRuntime(generos);
  for (const capa of descubrirIdiomaEnCodigo(generos)) tablasCrudas.push(capa);
  for (const tabla of runtime.tablas) {
    const ubicaciones = localizarDeclaraciones(tabla.nombre);
    for (const ubicacion of (ubicaciones.length ? ubicaciones : ['(construida en runtime):0'])) {
      const corte = ubicacion.lastIndexOf(':');
      tablasCrudas.push({
        nombre: tabla.nombre,
        archivo: ubicacion.slice(0, corte),
        linea: Number(ubicacion.slice(corte + 1)) || 0,
        generos: tabla.generos,
        clavesTotales: tabla.clavesTotales,
        // La huella del valor YA construido (con los Object.assign de las
        // extensiones aplicados): es la que el navegador debe reproducir.
        huellas: tabla.huellas,
        origen: 'runtime',
      });
    }
  }

  // Deduplicar: el mismo NOMBRE de tabla puede vivir clonado en varios archivos
  // (deuda histórica del repo). Cuentan como una sola capa, pero se listan todas
  // las rutas para que la duplicación quede a la vista.
  // TABLAS EQUIVALENTES: dos nombres, un solo destino real.
  //
  // Un género puede declarar su perfil por DOS rutas: los *_OVERRIDES de
  // auto-composer-profiles.js, o el Object.assign de auto-composer-genre-extensions.js.
  // Ambas terminan en la MISMA tabla que consume el motor, y son ALTERNATIVAS, no
  // complementarias — ningún género necesita las dos.
  //
  // Contándolas por separado, el informe cobraba dos veces: arabic salía con "timbre 15"
  // y un hueco de TONE_OVERRIDES teniendo su perfil en TONE_PROFILE_EXTENSIONS, e igual
  // con MELODY_OVERRIDES teniendo AUTO_COMPOSER_MELODY_PROFILES. Afectaba a 23 géneros
  // cruzando familias (rock, punk y reggae tanto como arabic, celtic y balkan), así que
  // penalizaba a quien hubiera declarado su perfil en el archivo "equivocado".
  //
  // Se normalizan al nombre del DESTINO REAL, que es el que el motor lee de verdad.
  const TABLA_CANONICA = {
    GENRE_OVERRIDES: 'AUTO_COMPOSER_GENRE_PROFILES',
    // Alias expuesto en window del mismo objeto GENRE_OVERRIDES: nadie lo lee por su
    // nombre, y contarlo aparte premiaba dos veces por una única declaración.
    AUTO_COMPOSER_GENRE_OVERRIDES: 'AUTO_COMPOSER_GENRE_PROFILES',
    MELODY_OVERRIDES: 'AUTO_COMPOSER_MELODY_PROFILES',
    TONE_OVERRIDES: 'AUTO_COMPOSER_TONE_PROFILES',
    TONE_PROFILE_EXTENSIONS: 'AUTO_COMPOSER_TONE_PROFILES',
  };

  // TABLAS QUE NO PUNTÚAN PORQUE NADIE LAS LEE.
  //
  // `saturationType` se ESCRIBE en tres sitios (auto-composer-profiles, genre-extensions,
  // auto-composer-config) y no se lee en NINGUNO: el perfil de tono decide CUÁNTA
  // saturación (drive/fuzz, que sí se consumen) pero el TIPO se calcula y se tira.
  //
  // Contarla falseaba justo la dimensión más señalada del informe: el "timbre 36" de
  // indian, nativeamerican y world frente al 9 de arabic venía ENTERO de estar en estas
  // tablas. No suenan distinto — solo tienen más entradas en algo que nadie consulta.
  // Premiar eso lleva a rellenar tablas para subir la nota sin tocar una muestra de audio.
  //
  // El knob es buena idea y está a medio hacer: o se CABLEA (que la curva de distorsión
  // dependa del tipo, con `tube` reproduciendo la curva actual para no mover lo que ya
  // suena bien) o se borra. Hasta entonces, no puntúa. Ver docs/CRITICA-Y-PLAN-2026-07-28.
  // Tablas que EXISTEN y no llegan al audio: contarlas como cobertura infla la nota con
  // capas que no suenan. Cada una verificada siguiendo su cadena de consumo hasta el final
  // (auditoría 2026-07-29); ver los comentarios en sus archivos para el porqué de cada una.
  const TABLAS_SIN_CONSUMO = new Set([
    // 40 géneros × 12 parámetros de compresión multibanda. Su consumidor está roto en TRES
    // puntos (busca `mbBtn` cuando el DOM tiene `mbEnableBtn`; sale por un
    // `state.multibandEnabled` que nadie asigna; y el compresor solo tiene conectada la
    // salida, nadie alimenta su entrada). Además es REDUNDANTE con el multibanda de
    // mastering-chain, que sí está bien cableado.
    // Estas seis mueven controles del DOM que no llevan al audio: el Markov nunca está
    // entrenado bajo AutoDJ (sus tres botones salen por `if (!markovState.trained)`),
    // `macroMorph` no tiene listener, `cueVolume` va al canal de monitor, `songVolumeRange`
    // al reproductor de audio importado, los clips son la grabación manual del teclado y
    // las "escenas" son presets de INTERFAZ, no de sonido.
    'AUTO_COMPOSER_MARKOV_PROFILES',
    'AUTO_COMPOSER_CLIP_PROFILES',
    'AUTO_COMPOSER_MACRO_PROFILES',
    'AUTO_COMPOSER_CUE_PROFILES',
    'AUTO_COMPOSER_SONG_PROFILES',
    'AUTO_COMPOSER_SCENE_PROFILES',
    // La séptima del mismo grupo, encontrada al preguntarse por qué gabber, hardcore,
    // minimal y acid sacaban CERO en adornos. `applyAutoComposerVelocity` escribe en los
    // controles `#velocityCurve` y `#velocitySensitivity`, y el único que los lee es
    // `ProMIDI` (src/midi/init-pro-midi.js): son la curva de respuesta de un TECLADO MIDI
    // externo, no la velocity de la música generada. Puntuarla mandaba a rellenarla para
    // subir la nota de "adornos" sin que sonara nada distinto.
    'AUTO_COMPOSER_VELOCITY_PROFILES',
  ]);

  // TRIAJE F0 (2026-08-13): GENRE_SATURATION_TYPES y su alias SALEN de esta lista —
  // ya tienen consumidor directo (caracterDeSaturacion en master-chain-setters lee la
  // tabla como fallback para los 14 géneros de app.js que se saltaban el post-procesado
  // del builder). Vuelven a puntuar como carácter de máster por género.
  const tablasPorNombre = new Map();
  const MOTIVO_INERTE = {
    AUTO_COMPOSER_MARKOV_PROFILES: 'el Markov nunca está entrenado bajo AutoDJ',
    AUTO_COMPOSER_CLIP_PROFILES: 'clipNotes es la grabación manual del teclado',
    AUTO_COMPOSER_MACRO_PROFILES: 'macroMorph no tiene listener',
    AUTO_COMPOSER_CUE_PROFILES: 'cueVolume va al canal de monitor',
    AUTO_COMPOSER_SONG_PROFILES: 'es el reproductor de audio importado',
    AUTO_COMPOSER_SCENE_PROFILES: 'las escenas son presets de INTERFAZ',

    AUTO_COMPOSER_VELOCITY_PROFILES: 'es la curva de un teclado MIDI externo (ProMIDI), no la música generada',
  };
  for (const tablaOriginal of tablasCrudas) {
    if (TABLAS_SIN_CONSUMO.has(tablaOriginal.nombre)) {
      if (!TABLAS_INERTES_DECLARADAS.some((x) => x.nombre === tablaOriginal.nombre)) {
        TABLAS_INERTES_DECLARADAS.push({
          nombre: tablaOriginal.nombre,
          generos: Array.isArray(tablaOriginal.generos) ? tablaOriginal.generos.length : Object.keys(tablaOriginal.valor || {}).length,
          motivo: MOTIVO_INERTE[tablaOriginal.nombre] || 'sin consumo verificado',
        });
      }
      continue;
    }
    const canonico = TABLA_CANONICA[tablaOriginal.nombre];
    const tabla = canonico ? { ...tablaOriginal, nombre: canonico } : tablaOriginal;
    const dimension = tabla.dimensionForzada || clasificarTabla(tabla.nombre);
    const existente = tablasPorNombre.get(tabla.nombre);
    if (existente) {
      // La misma tabla se ve dos veces (literal + runtime): una sola ubicación.
      const ubicacion = `${tabla.archivo}:${tabla.linea}`;
      if (!existente.ubicaciones.includes(ubicacion)) existente.ubicaciones.push(ubicacion);
      // Cada declaración se guarda APARTE: con nombres duplicados (deuda del repo)
      // fusionar huellas inventaría un valor que no existe en ningún sitio. El test
      // en vivo pregunta "¿lo que hay en memoria coincide con ALGUNA de estas?".
      tabla.generos.forEach((g) => existente.generos.add(g));
      if (tabla.huellas) existente.variantes.push({ ubicacion, huellas: tabla.huellas, origen: tabla.origen || 'src' });
      tabla.generos.forEach((g) => existente.generos.add(g));
      continue;
    }
    tablasPorNombre.set(tabla.nombre, {
      nombre: tabla.nombre,
      dimension,
      ubicaciones: [`${tabla.archivo}:${tabla.linea}`],
      generos: new Set(tabla.generos),
      clavesTotales: tabla.clavesTotales,
      excluyente: Boolean(tabla.excluyente),
      esLista: Boolean(tabla.esLista),
      esIdioma: Boolean(tabla.esIdioma),
      variantes: tabla.huellas ? [{ ubicacion: `${tabla.archivo}:${tabla.linea}`, huellas: tabla.huellas, origen: tabla.origen || 'src' }] : [],
    });
  }

  // ESPACIO POR PERFIL DE GÉNERO (2026-07-27) — arregla el "espacio 0" que salía en
  // flamenco, orchestral, balkan, world, gypsyswing, asiandub, raggamuffin y balkanbeats,
  // TODOS ellos géneros que sí tienen espacio.
  //
  // La causa era del clasificador, no del motor: la dimensión se puntúa por presencia en
  // tablas cuyo NOMBRE case con /ATMOS|REVERB|WET|DRONE|.../, y la reverb principal de
  // cada género no vive en una tabla llamada así — vive ANIDADA dentro de TONE_OVERRIDES
  // como `freeverb: { enabled: true, roomSize, damping, wet }`, y esa tabla, por llamarse
  // TONE_*, se clasifica entera como "timbre". Encima GENRE_WET (que sí es de espacio)
  // está restringida a propósito a 4 géneros, porque los demás ya traen el suyo: justo
  // los que salían con un 0.
  //
  // 38 géneros tienen freeverb propia configurada y el informe ni siquiera abría el
  // fichero. Se inyectan como dos tablas sintéticas para que cuenten como cobertura real.
  // LEE LOS TRES ARCHIVOS Y EQUILIBRANDO LLAVES (corregido 2026-07-28). La versión
  // anterior abría SOLO auto-composer-profiles.js y recorría LÍNEA A LÍNEA, así que se
  // perdía dos cosas: los perfiles que viven en auto-composer-genre-extensions.js o en
  // app.js (rock, blues, pop, grunge…) y los que están escritos en varias líneas (arabic,
  // celtic…). Resultado: rock salía con "espacio 0" teniendo freeverb wet 0.18 y delayMix
  // 0.1, y blues con 0 teniendo 0.26 y 0.2. Es el mismo punto ciego de las tablas
  // equivalentes: mirar un archivo cuando la información vive repartida en tres.
  try {
    const conReverb = new Set();
    const conDelay = new Set();
    const RUTAS_PERFILES = [
      path.join(RAIZ, 'src', 'config', 'auto-composer-profiles.js'),
      path.join(RAIZ, 'src', 'config', 'auto-composer-genre-extensions.js'),
      path.join(RAIZ, 'app.js'),
    ];
    for (const ruta of RUTAS_PERFILES) {
      if (!fs.existsSync(ruta)) continue;
      const texto = fs.readFileSync(ruta, 'utf8');
      const claveDeGenero = /(?:^|[\n,{])[ \t]*["']?([a-z][a-z0-9_]*)["']?\s*:\s*\{/gi;
      let m;
      while ((m = claveDeGenero.exec(texto)) !== null) {
        const genero = m[1].toLowerCase();
        // Cuerpo del objeto equilibrando llaves: así vale igual escrito en una línea o en
        // veinte. El tope evita irse hasta el final del fichero si algo no cierra.
        const inicio = texto.indexOf('{', m.index);
        let profundidad = 0;
        let fin = inicio;
        for (let k = inicio; k < texto.length && k < inicio + 6000; k += 1) {
          if (texto[k] === '{') profundidad += 1;
          else if (texto[k] === '}') { profundidad -= 1; if (profundidad === 0) { fin = k; break; } }
        }
        const cuerpo = texto.slice(inicio, fin);
        if (/freeverb:\s*\{[^}]*enabled:\s*true/.test(cuerpo)) conReverb.add(genero);
        const delay = cuerpo.match(/delayMix:\s*([\d.]+)/);
        if (delay && Number(delay[1]) > 0) conDelay.add(genero);
      }
    }
    const sintetica = (nombre, generosDelEspacio) => {
      if (!generosDelEspacio.size || tablasPorNombre.has(nombre)) return;
      tablasPorNombre.set(nombre, {
        nombre,
        dimension: 'espacio',
        ubicaciones: ['src/config/auto-composer-profiles.js (anidada en TONE_OVERRIDES)'],
        generos: generosDelEspacio,
        clavesTotales: generosDelEspacio.size,
        excluyente: false,
        esLista: false,
        esIdioma: false,
        variantes: [],
      });
    };
    sintetica('GENRE_FREEVERB (perfil)', conReverb);
    sintetica('GENRE_DELAY_MIX (perfil)', conDelay);
  } catch (e) { /* si el perfil no se puede leer, el informe sigue sin esta fuente */ }

  const tablas = [...tablasPorNombre.values()];
  // Las listas EXCLUYENTES no puntúan (estar en una blacklist no es cobertura),
  // pero se conservan para mostrarlas como "vetos" en la ficha del género.
  const tablasMusicales = tablas.filter((t) => t.dimension && !t.excluyente);
  const vetosPorGenero = {};
  for (const tabla of tablas.filter((t) => t.excluyente)) {
    for (const genero of tabla.generos) {
      (vetosPorGenero[genero] = vetosPorGenero[genero] || []).push({ tabla: tabla.nombre, ubicaciones: tabla.ubicaciones });
    }
  }
  const tablasSinClasificar = tablas.filter((t) => !t.dimension);

  // Cobertura bruta: para cada dimensión, en cuántas de sus tablas aparece cada género.
  const coberturaPorGenero = {};
  for (const genero of generos) {
    coberturaPorGenero[genero] = {};
    for (const dimension of DIMENSIONES) {
      const familiaDelGenero = familiasPorGenero[genero] || 'sin-familia';
      const tablasDim = tablasAplicables(
        tablasMusicales.filter((t) => t.dimension === dimension.id), genero, familiaDelGenero);
      const presentes = tablasDim.filter((t) => t.generos.has(genero));
      coberturaPorGenero[genero][dimension.id] = {
        presentes: presentes.map((t) => t.nombre),
        ausentes: tablasDim.filter((t) => !t.generos.has(genero)).map((t) => t.nombre),
        total: tablasDim.length,
      };
    }
  }

  // Techo por dimensión = percentil 90 de cobertura entre géneros. Es el listón
  // REAL (lo que consigue un género bien atendido), no un ideal inventado.
  //
  // El techo se calcula POR CLASE DE APLICABILIDAD, no globalmente: un género acústico no
  // puede aspirar a las tablas de firma electrónica, así que medirlo contra un listón que
  // las incluye lo condena a suspender haga lo que haga. Los géneros con el mismo conjunto
  // de tablas aplicables comparten listón; los demás tienen el suyo.
  const claseDeAplicabilidad = (genero) => {
    const familia = familiasPorGenero[genero] || 'sin-familia';
    return TABLAS_POR_FAMILIA.map((r) => (r.familias.includes(familia) ? '1' : '0')).join('');
  };
  const techoPorDimension = {};
  const techoPorClase = {};
  for (const dimension of DIMENSIONES) {
    const porClase = {};
    for (const g of generos) {
      const clase = claseDeAplicabilidad(g);
      (porClase[clase] = porClase[clase] || []).push(coberturaPorGenero[g][dimension.id].presentes.length);
    }
    for (const [clase, sinOrdenar] of Object.entries(porClase)) {
      const valores = sinOrdenar.slice().sort((a, b) => a - b);
      // p90 = listón realista. Con dimensiones de MUY pocas capas el p90 se queda
      // corto y la nota sale binaria → ahí manda el máximo observado.
      const p90 = percentil(valores, 0.9);
      const maximo = valores[valores.length - 1] || 0;
      techoPorClase[`${dimension.id}|${clase}`] = Math.max(1, p90 < 3 ? maximo : p90);
    }
    // Se conserva el techo global para el HTML y las comparaciones entre familias.
    const todos = generos.map((g) => coberturaPorGenero[g][dimension.id].presentes.length).sort((a, b) => a - b);
    const p90Global = percentil(todos, 0.9);
    techoPorDimension[dimension.id] = Math.max(1, p90Global < 3 ? (todos[todos.length - 1] || 0) : p90Global);
  }
  const techoDe = (genero, dimensionId) =>
    techoPorClase[`${dimensionId}|${claseDeAplicabilidad(genero)}`] || techoPorDimension[dimensionId];

  // Nota por género/dimensión + huecos accionables (lo que tiene su familia y él no).
  const generosPorFamilia = {};
  for (const genero of generos) {
    const familia = familiasPorGenero[genero] || 'sin-familia';
    (generosPorFamilia[familia] = generosPorFamilia[familia] || []).push(genero);
  }

  const analisisGeneros = {};
  for (const genero of generos) {
    const familia = familiasPorGenero[genero] || 'sin-familia';
    const hermanos = (generosPorFamilia[familia] || []).filter((g) => g !== genero);
    const dimensiones = {};
    let sumaPonderada = 0;
    let sumaPesos = 0;

    const exentas = exencionesDe(genero);
    for (const dimension of DIMENSIONES) {
      const cobertura = coberturaPorGenero[genero][dimension.id];
      const techoDelGenero = techoDe(genero, dimension.id);
      const nota = Math.min(100, Math.round((cobertura.presentes.length / techoDelGenero) * 100));
      // Dimensión que NO aplica: se muestra con su motivo, pero ni puntúa ni pide huecos.
      if (exentas.has(dimension.id)) {
        dimensiones[dimension.id] = {
          nota,
          exenta: true,
          motivoExencion: exentas.get(dimension.id),
          presentes: cobertura.presentes,
          totalDimension: cobertura.total,
          techo: techoDelGenero,
          confianzaBaja: cobertura.total < 5,
          huecos: [],
        };
        continue;
      }
      // Hueco = tabla que le falta y que SÍ tiene la mayoría de su familia.
      const huecos = cobertura.ausentes
        .map((nombreTabla) => {
          const tabla = tablasPorNombre.get(nombreTabla);
          const hermanosConLaTabla = hermanos.filter((h) => tabla.generos.has(h)).length;
          const proporcionFamilia = hermanos.length ? hermanosConLaTabla / hermanos.length : 0;
          return { tabla: nombreTabla, ubicaciones: tabla.ubicaciones, proporcionFamilia, hermanosConLaTabla, hermanos: hermanos.length };
        })
        .filter((hueco) => hueco.proporcionFamilia >= 0.6)
        .sort((a, b) => b.proporcionFamilia - a.proporcionFamilia);

      dimensiones[dimension.id] = {
        nota,
        presentes: cobertura.presentes,
        totalDimension: cobertura.total,
        techo: techoDelGenero,
        // Con menos de 5 capas la nota es casi binaria: se avisa en el informe
        // en vez de fingir precisión.
        confianzaBaja: cobertura.total < 5,
        huecos,
      };
      sumaPonderada += nota * dimension.peso;
      sumaPesos += dimension.peso;
    }

    analisisGeneros[genero] = {
      genero,
      familia,
      virtual: GENEROS_VIRTUALES.has(genero),
      // sumaPesos == 0 cuando TODAS las dimensiones del género están exentas por diseño:
      // pasa en sueno y orbita, que son atmosféricos puros (sin percusión, sin bajo, sin
      // armonía funcional...) y salían con "NaN" en el ranking, colándose además entre
      // los 8 mejores porque NaN no ordena. No hay nada que puntuar, y eso NO es un 0:
      // es "no aplica". Se marca como null y el ranking lo aparta.
      notaGlobal: sumaPesos > 0 ? Math.round(sumaPonderada / sumaPesos) : null,
      sinDimensionesAplicables: sumaPesos === 0,
      dimensiones,
      vetos: vetosPorGenero[genero] || [],
      contrato: contrato[genero] || null,
    };
  }

  return {
    generadoEn: new Date().toISOString(),
    extractor: {
      scriptsCargados: runtime.cargados,
      scriptsTotales: runtime.totalScripts,
      scriptsFallidos: runtime.fallidos.length,
      detalleFallidos: runtime.fallidos.slice(0, 40),
    },
    generos,
    versiones: analizarVersiones(),
    saludMusical: cargarSaludMusical(),
    familias: familiasPorGenero,
    generosPorFamilia,
    dimensiones: DIMENSIONES,
    tablas: tablasMusicales.map((t) => ({
      nombre: t.nombre, dimension: t.dimension, ubicaciones: t.ubicaciones,
      generos: [...t.generos].sort(), cobertura: t.generos.size, variantes: t.variantes || [],
    })),
    tablasSinClasificar: tablasSinClasificar.map((t) => ({ nombre: t.nombre, ubicaciones: t.ubicaciones, cobertura: t.generos.size })),
    techoPorDimension,
    analisisGeneros,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4bis. LAS TRES VERSIONES (escritorio / simple / radio-móvil)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * El motor es UNO, pero no todos los géneros llegan igual a las tres carcasas.
 * Esto lo lee del código, no de suposiciones:
 *  - simple  → catálogo curado de ambientes que el modo Ravero expone.
 *  - radio   → géneros medidos como CAROS que arrancan recortados en móvil.
 *  - honesto → géneros que el móvil de gama baja saca de la rotación porque su
 *              identidad es justo lo que ese modo apaga (convolución/atmósfera).
 */
function analizarVersiones() {
  const capturarListaDeCadenas = (rutaRelativa, nombreLista) => {
    try {
      const codigo = leerArchivo(rutaRelativa);
      const marca = new RegExp(`${nombreLista}\\s*=\\s*(new Set\\(\\s*)?\\[`).exec(codigo);
      if (!marca) return [];
      const inicio = codigo.indexOf('[', marca.index);
      const fin = codigo.indexOf(marca[1] ? ']' : '];', inicio);
      const cuerpo = codigo.slice(inicio, fin + 1);
      return [...new Set((cuerpo.match(/["']([a-z][a-z0-9]{2,})["']/g) || []).map((s) => s.replace(/["']/g, '')))];
    } catch { return []; }
  };
  const ambientesSimple = (() => {
    try {
      const codigo = leerArchivo('src/ui/simple-mode.js');
      const bloque = codigo.slice(codigo.indexOf('const AMBIENTES = ['), codigo.indexOf('];', codigo.indexOf('const AMBIENTES = [')));
      return [...new Set((bloque.match(/genero:\s*'([a-z]+)'/g) || []).map((s) => s.replace(/genero:\s*'|'/g, '')))];
    } catch { return []; }
  })();
  return {
    escritorio: { descripcion: 'Motor completo en directo. Todos los géneros, todas las capas.', expuestos: null, fuente: 'index.html + app.js' },
    simple: {
      descripcion: 'Fachada "Ravero" (src/ui/simple-mode.js): mismo motor, catálogo curado de ambientes. El resto de géneros solo por modo avanzado.',
      expuestos: ambientesSimple,
      fuente: 'src/ui/simple-mode.js:43',
    },
    radio: {
      descripcion: 'Render-ahead / móvil (src/export/render-ahead-probe.js). Los géneros medidos como CAROS arrancan en nivel 2 (capas recortadas).',
      pesados: capturarListaDeCadenas('src/export/render-ahead-probe.js', 'GENEROS_PESADOS'),
      fuente: 'src/export/render-ahead-probe.js:1084',
    },
    honesto: {
      descripcion: 'Móvil de gama baja (HONEST_MOBILE_MODE): estos géneros salen de la ROTACIÓN automática porque su identidad es justo lo que el modo lite apaga.',
      fuera: capturarListaDeCadenas('src/config/honest-mode-genre-policy.js', 'HONEST_MODE_GENRE_BLOCKLIST'),
      fuente: 'src/config/honest-mode-genre-policy.js:28',
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. CAPA CURADA (juicio artístico, editable)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * SALUD MUSICAL — la otra mitad del informe.
 *
 * La cobertura de tablas dice cuánto motor tiene un género; NO dice si lo que toca
 * está afinado ni si encaja. Eso lo miden otros dos evals que ya escriben JSON:
 *   npm run eval:patologias -- --json reportes/patologias.json   (headless, sin Chrome)
 *   npm run eval:tuning                                          (Chrome real → reportes/melodic-tuning.json)
 * Aquí solo se leen si están; si faltan, el informe lo dice y explica cómo generarlos
 * en vez de fingir que no hay problemas.
 */
function cargarSaludMusical() {
  const leerConFecha = (rutaRelativa) => {
    const ruta = path.join(RAIZ, rutaRelativa);
    try {
      return { datos: JSON.parse(fs.readFileSync(ruta, 'utf8')), medidoEn: fs.statSync(ruta).mtime.toISOString(), fuente: rutaRelativa };
    } catch { return null; }
  };
  return {
    patologias: leerConFecha('reportes/patologias.json'),
    afinacion: leerConFecha('reportes/melodic-tuning.json'),
  };
}

function cargarNotasCuradas() {
  try { return JSON.parse(fs.readFileSync(RUTA_NOTAS_CURADAS, 'utf8')); }
  catch { return { generos: {}, dimensiones: {}, versiones: {} }; }
}

// ─────────────────────────────────────────────────────────────────────────────
// 5bis. HISTÓRICO — sin serie temporal, un informe solo dice "estamos así"; con
// ella dice "vamos a mejor o a peor", que es lo que se quiere saber al iterar.
// Se guarda una instantánea ligera (solo notas) por ejecución y día.
// ─────────────────────────────────────────────────────────────────────────────

function instantaneaDe(analisis) {
  const notasPorGenero = {};
  for (const [genero, datos] of Object.entries(analisis.analisisGeneros)) {
    notasPorGenero[genero] = {
      global: datos.notaGlobal,
      dimensiones: Object.fromEntries(Object.entries(datos.dimensiones).map(([id, d]) => [id, d.nota])),
    };
  }
  return { generadoEn: analisis.generadoEn, totalCapas: analisis.tablas.length, generos: notasPorGenero };
}

function guardarHistorico(analisis) {
  fs.mkdirSync(DIRECTORIO_HISTORICO, { recursive: true });
  const fecha = analisis.generadoEn.slice(0, 10);
  fs.writeFileSync(path.join(DIRECTORIO_HISTORICO, `${fecha}.json`), JSON.stringify(instantaneaDe(analisis)));
}

/** Instantánea anterior (la más reciente que NO sea la de hoy) para calcular deltas. */
function cargarAnterior(analisis) {
  try {
    const hoy = `${analisis.generadoEn.slice(0, 10)}.json`;
    const ficheros = fs.readdirSync(DIRECTORIO_HISTORICO)
      .filter((f) => f.endsWith('.json') && f !== hoy).sort();
    if (!ficheros.length) return null;
    const elegido = ficheros[ficheros.length - 1];
    const datos = JSON.parse(fs.readFileSync(path.join(DIRECTORIO_HISTORICO, elegido), 'utf8'));
    return { fichero: elegido, ...datos };
  } catch { return null; }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. HTML
// ─────────────────────────────────────────────────────────────────────────────

function escaparHtml(texto) {
  return String(texto).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/**
 * PATOLOGÍAS MEDIDAS (eval:patologias) — la capa de COMPORTAMIENTO.
 * Este informe mide si el motor le HABLA a un género (cobertura de tablas); no puede ver si
 * lo que la tabla dice es CIERTO. Ejemplo real (2026-07-25): rock sacaba 92/100 en `direccion`
 * — la dimensión que incluye SONG_STRUCTURES — mientras esa misma tabla dejaba keys y pad
 * mudos 64 de 128 compases. Cobertura perfecta, resultado inaudible.
 * Por eso los hallazgos del catálogo se muestran JUNTO a la nota: cuando discrepan, la
 * discrepancia es la información. Se lee de reportes/patologias.json si existe (opcional:
 * sin él, el informe sale igual que siempre).
 *   node scripts/eval/pathology-detectors.js --json reportes/patologias.json
 */
const RUTA_PATOLOGIAS = path.join(RAIZ, 'reportes', 'patologias.json');
const RUTA_FICHAS = path.join(RAIZ, 'reportes', 'ficha-de-cancion.json');

function cargarPatologiasMedidas() {
  try {
    const bruto = JSON.parse(fs.readFileSync(RUTA_PATOLOGIAS, 'utf8'));
    const porGenero = {};
    for (const instantanea of bruto.snapshots || []) {
      const genero = String(instantanea.genero || '').toLowerCase();
      if (!genero || !Array.isArray(instantanea.hallazgos) || !instantanea.hallazgos.length) continue;
      if (!porGenero[genero]) porGenero[genero] = [];
      for (const hallazgo of instantanea.hallazgos) {
        porGenero[genero].push({
          patologia: hallazgo.patologia,
          severidad: hallazgo.severidad,
          pista: hallazgo.pista || null,
          detalle: hallazgo.detalle,
        });
      }
    }
    return { generadoEn: bruto.generadoEn || null, porGenero, sesion: bruto.sesion || [] };
  } catch { return null; }
}

// FICHAS DE CANCIÓN (eval:ficha): la capa AUTOMÁTICA del juicio musical — métricas de lo
// compuesto por canción, contra la franja de su género (corpus) o del resto de canciones.
// Franjas, no dianas: un aviso es "óyelo", no "está roto".
function cargarFichas() {
  try {
    const bruto = JSON.parse(fs.readFileSync(RUTA_FICHAS, 'utf8'));
    const porGenero = {};
    for (const c of bruto.canciones || []) (porGenero[c.genero] = porGenero[c.genero] || []).push(c);
    return { generadoEn: bruto.generadoEn, snapshots: bruto.snapshots, metodo: bruto.metodo, porGenero, generos: bruto.generos || {} };
  } catch { return null; }
}
function generarHtml(analisis, notas, anterior) {
  const patologias = cargarPatologiasMedidas();
  const fichas = cargarFichas();
  const datos = JSON.stringify({ analisis, notas, anterior, patologias, fichas }).replace(/</g, '\\u003c');
  const plantilla = fs.readFileSync(path.join(__dirname, 'excelencia-musical.plantilla.html'), 'utf8');
  return plantilla.replace('/*__DATOS__*/', `window.DATOS_EXCELENCIA = ${datos};`);
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────────────────────────────────────

const analisis = construirAnalisis();
const notas = cargarNotasCuradas();

if (SOLO_JSON) {
  process.stdout.write(JSON.stringify(analisis, null, 2));
} else {
  const anterior = cargarAnterior(analisis);
  fs.mkdirSync(path.dirname(RUTA_SALIDA_HTML), { recursive: true });
  fs.writeFileSync(RUTA_SALIDA_HTML, generarHtml(analisis, notas, anterior));
  if (!SIN_HISTORICO) guardarHistorico(analisis);
  if (A_DEPLOY) {
    // web-deploy/ solo existe tras un build; si no está, se avisa en vez de crearlo
    // a medias (un HTML suelto en una carpeta sin bundle confunde más que ayuda).
    if (fs.existsSync(path.dirname(RUTA_DEPLOY))) {
      fs.copyFileSync(RUTA_SALIDA_HTML, RUTA_DEPLOY);
      console.log(`  · copiado a ${path.relative(RAIZ, RUTA_DEPLOY)} (súbelo con el resto del deploy)`);
    } else {
      console.log('  · web-deploy/ no existe todavía: corre antes `node scripts/build-web-bundle.js`');
    }
  }
  if (anterior) {
    const cambios = Object.entries(analisis.analisisGeneros)
      .map(([genero, datos]) => ({ genero, delta: datos.notaGlobal - ((anterior.generos[genero] || {}).global ?? datos.notaGlobal) }))
      .filter((c) => c.delta !== 0).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    if (cambios.length) {
      console.log(`\n  Cambios desde ${anterior.fichero.replace('.json', '')}:`);
      cambios.slice(0, 10).forEach((c) => console.log(`    ${c.delta > 0 ? '+' : ''}${c.delta}  ${c.genero}`));
    }
    // MODO GUARDIÁN (--guardian): salir con error si algún género PIERDE cobertura.
    //
    // El histórico y los deltas llevaban tiempo calculándose, pero nadie fallaba con
    // ellos: el informe avisaba y quien no lo mirase no se enteraba. Con esto se puede
    // enganchar a un hook o a CI y una regresión deja de depender de que alguien mire.
    //
    // Solo mira BAJADAS: subir no es sospechoso, y un umbral simétrico convertiría cada
    // mejora en un aviso que hay que aprobar a mano.
    if (MODO_GUARDIAN && ACEPTAR_BASE) {
      // Bendecir la nueva línea base. Hace falta cuando el cambio es INTENCIONADO: sin
      // esta salida el guardián se queda en rojo para siempre tras un cambio de
      // metodología, y un guardián permanentemente rojo es un guardián que alguien apaga.
      const destino = path.join(DIRECTORIO_HISTORICO, anterior.fichero);
      fs.writeFileSync(destino, JSON.stringify(instantaneaDe(analisis)));
      console.log(`\n  ✓ GUARDIÁN: nueva línea base aceptada sobre ${anterior.fichero}`
        + ` (${cambios.length} cambio(s) bendecidos).`);
    } else if (MODO_GUARDIAN) {
      const TOLERANCIA = Number(process.env.EXCELENCIA_TOLERANCIA || 0);
      const caidas = cambios.filter((c) => c.delta < -TOLERANCIA);
      if (caidas.length) {
        console.error(`\n  ✗ GUARDIÁN: ${caidas.length} género(s) han PERDIDO cobertura:`);
        caidas.forEach((c) => console.error(`      ${c.delta}  ${c.genero}`));
        console.error('\n  Si la bajada es INTENCIONADA (una tabla que se retira a propósito,'
          + ' o un cambio de metodología del propio informe), bendice la nueva línea base'
          + ' con:  npm run excelencia:guardian -- --aceptar-base\n');
        process.exitCode = 1;
      } else {
        console.log('\n  ✓ GUARDIÁN: ningún género ha perdido cobertura.');
      }
    }
  } else if (MODO_GUARDIAN) {
    console.log('\n  · GUARDIÁN: no hay instantánea anterior con la que comparar (primera pasada).');
  }

  // Los géneros sin dimensiones aplicables (atmosféricos puros) quedan FUERA del ranking:
  // con notaGlobal null no se pueden ordenar, y antes —siendo NaN— se colaban entre "los
  // 8 mejor atendidos" sin haber puntuado nada.
  const todos = Object.values(analisis.analisisGeneros);
  const sinNota = todos.filter((g) => g.notaGlobal == null);
  const ranking = todos.filter((g) => g.notaGlobal != null).sort((a, b) => a.notaGlobal - b.notaGlobal);
  console.log(`\n  EXCELENCIA MUSICAL — ${analisis.generos.length} géneros · ${analisis.tablas.length} tablas musicales · ${analisis.tablasSinClasificar.length} sin clasificar\n`);
  if (sinNota.length) {
    console.log(`  Sin nota (todas sus dimensiones exentas por diseño): ${sinNota.map((g) => g.genero).join(', ')}\n`);
  }
  console.log('  Los 12 géneros peor atendidos por el motor:');
  for (const g of ranking.slice(0, 12)) {
    const peores = Object.entries(g.dimensiones).filter(([, d]) => !d.exenta)
      .sort((a, b) => a[1].nota - b[1].nota).slice(0, 3)
      .map(([id, d]) => `${id} ${d.nota}`).join(', ');
    console.log(`    ${String(g.notaGlobal).padStart(3)}  ${g.genero.padEnd(14)} (${g.familia})  → flojo en: ${peores}`);
  }
  console.log('\n  Los 8 mejor atendidos:');
  for (const g of ranking.slice(-8).reverse()) console.log(`    ${String(g.notaGlobal).padStart(3)}  ${g.genero.padEnd(14)} (${g.familia})`);
  // DECLARADO PERO NO SUENA. Estas capas se descuentan de la nota (si no, la inflan con
  // cobertura que nadie oye), pero descontarlas EN SILENCIO es casi peor: alguien puede
  // pasarse una tarde afinando 480 valores de una tabla que no llega al audio — estuvo a
  // punto de pasar con el multibanda. Que salgan por pantalla es el aviso.
  if (typeof TABLAS_INERTES_DECLARADAS !== 'undefined' && TABLAS_INERTES_DECLARADAS.length) {
    console.log('\n  ⚠ DECLARADO PERO NO SUENA (descontado de la nota):');
    for (const t of TABLAS_INERTES_DECLARADAS) {
      console.log(`    ${t.nombre.padEnd(38)} ${String(t.generos).padStart(3)} géneros — ${t.motivo}`);
    }
    console.log('    → verificar con: npm run check:guards');
  }
  console.log(`\n  → ${path.relative(RAIZ, RUTA_SALIDA_HTML)}\n`);
}
