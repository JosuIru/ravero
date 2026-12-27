#!/usr/bin/env node
/**
 * GUARDIÁN: ¿LLEGA AL ALTAVOZ? — configuración de bancos que apunta a nada o que un tope recorta sin avisar (2026-11-14)
 * ============================================================================
 * La clase de bug «el diseño está bien pero no llega al altavoz». En una semana salieron
 * cinco casos, todos encontrados de uno en uno y A OÍDO:
 *   · el violín sin sus dinámicas desde octubre (cupo genérico de capas: una toma por nota);
 *   · taller sirviendo 20 de 63 notas, percusion-asia 20/36, metal-perc 20/29, dizi 20/25,
 *     gayageum 20/23, la flauta recta una toma por nota, bongo y conga sin tomas alternas;
 *   · el clarinete dos meses en crudo: su corrección de timbre se busca por la CARPETA de la
 *     muestra y desde el 09-09 la carpeta es `clarinet-loop/` — la clave no casaba nunca.
 * check:material solo mide estiramiento de tono y reimplementaba el cupo leyendo el fuente,
 * así que no vio ninguno.
 *
 * Este guardián NO reimplementa nada. Carga en un `vm`, con un `window` falso:
 *   · el reductor lite real (build-sampler-lite-file-list.js y sus tres ayudantes);
 *   · el TROZO REAL del cargador que decide el cupo (sampler-bank-loading.js, desde
 *     `const esMovilRealParaCarga` hasta el `buildRealSamplerLiteFileList` que lo aplica),
 *     recortado por marcas de texto: si alguien mueve esas marcas el guardián FALLA, no
 *     se queda midiendo una copia vieja;
 *   · instruments-real.js (bankKey → manifestUrl: NUNCA por nombre de archivo, la clave no
 *     es el manifest: guitar-electric → guitar-kar-emily, banjo → banjo-ganjo);
 *   · sampler-banks.js (REAL_BANK_PLAYBACK_PROFILE, el clamp que el cargador aplica antes);
 *   · timbre-correction.js, con su `correccionParaUrl` real expuesto para la ocasión.
 *
 * Tres comprobaciones:
 *  1. CUPO. Banco a banco, en escritorio y en móvil (__NGM_REAL_MOBILE), lo que tiene el
 *     manifest frente a lo que se serviría. Cada archivo que no llega se clasifica:
 *       nota    → su nota MIDI no llega con ninguna muestra (suena estirada desde la vecina);
 *       capa    → la nota llega, pero no esa capa de velocity (otra dinámica la sustituye);
 *       toma    → la nota y la capa llegan, falta una toma alterna (round-robin);
 *       release → cola de soltar que el reductor tira.
 *     Las muestras fuera del clamp de REAL_BANK_PLAYBACK_PROFILE no cuentan: no pueden sonar.
 *     POLÍTICA: en ESCRITORIO toda pérdida es hallazgo (máxima calidad en PC capaz). En
 *     MÓVIL se aceptan tomas y releases (lujo que cuesta RAM y decodificación); capas y
 *     notas no — una nota perdida es afinación, una capa perdida es dinámica.
 *  2. CORRECCIONES DE TIMBRE MUERTAS. Claves de CORRECCION_POR_BANCO que ninguna carpeta de
 *     un banco vivo alcanza (ni directa ni por CORRECCION_DE_CARPETA_DE_BUCLE), y alias de
 *     carpeta cuya carpeta no existe o cuyo destino no está en la tabla.
 *  3. LETRA MUERTA en tablas indexadas por clave de banco: TOPE_POR_BANCO,
 *     REAL_BANK_PLAYBACK_PROFILE, BANCOS_PULSADOS (`plucked`), REAL_INSTRUMENT_PRESET_ALIASES
 *     (destinos), normalizeRealSamplerBankKey (destinos) y las ramas `bankKey === "x"` del
 *     ternario del cupo que nunca se alcanzan porque TOPE_POR_BANCO o la rama multicapa
 *     capturan antes al banco (el propio cargador ya contaba casos así como "letra muerta").
 *
 * LÍNEA BASE (llega-al-altavoz-baseline.json): cada cosa que ya está así, con su MOTIVO. El
 * guardián falla solo con lo NUEVO, o si un banco del cupo PIERDE MÁS que lo apuntado. Un
 * banco con tope propio que pierde algo se apunta como decisión; uno que cae en el cupo
 * genérico se apunta como «SIN DECIDIR» — ese es justo el bug de esta semana.
 *
 * Las muestras: si el árbol no tiene assets/multisamples (un worktree), los manifests se
 * leen en solo lectura del árbol principal (--assets=<ruta> para otra).
 *
 *   node scripts/audit/check-llega-al-altavoz.js
 *   node scripts/audit/check-llega-al-altavoz.js --verbose        # tabla banco a banco
 *   node scripts/audit/check-llega-al-altavoz.js --update-baseline # conserva los motivos ya escritos
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'llega-al-altavoz-baseline.json');
const ACTUALIZAR = process.argv.includes('--update-baseline');
const VERBOSE = process.argv.includes('--verbose');
// El árbol principal (donde viven las muestras completas) es el primero que lista git; en un clon suelto, este mismo.
const ARBOL_PRINCIPAL = (() => {
  try {
    const listado = require('child_process').execFileSync('git', ['worktree', 'list', '--porcelain'], { cwd: RAIZ, encoding: 'utf8' });
    const primero = listado.split('\n').find((linea) => linea.startsWith('worktree '));
    return primero ? primero.slice('worktree '.length) : RAIZ;
  } catch (error) { return RAIZ; }
})();

function argumento(nombre) {
  const encontrado = process.argv.find((arg) => arg.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : null;
}

function fallarDeRaiz(mensaje) {
  console.error(`  ✗ check-llega-al-altavoz no puede medir: ${mensaje}`);
  process.exit(2);
}

// ── de dónde se leen los manifests ──────────────────────────────────────────────────────
// Las URLs del spec son relativas a la raíz del sitio ("assets/multisamples/x.json").
const raicesDeAssets = [argumento('assets'), RAIZ, ARBOL_PRINCIPAL].filter(Boolean);
function rutaDeAsset(urlRelativa) {
  for (const raiz of raicesDeAssets) {
    const candidata = path.join(raiz, urlRelativa);
    if (fs.existsSync(candidata)) return candidata;
  }
  return null;
}

// ── el mundo falso donde corre el código real ───────────────────────────────────────────
// Se mide el banco de la BASE; el género invitado, que entra con una toma por zona (PoliticasDeBanco), es otro caso.
const SIN_INVITADO = { tomasDelInvitado: { entraConUnaToma: () => false, sinTomasRepetidas: (archivos) => archivos } };
const consolaMuda = { log() {}, warn() {}, info() {}, debug() {}, error() {} };
const ventana = { PoliticasDeBanco: SIN_INVITADO };
const contexto = { window: ventana, console: consolaMuda, IS_MOBILE_DEVICE: false };
ventana.window = ventana;
contexto.globalThis = contexto;
vm.createContext(contexto);

function leerFuente(relativa) {
  const ruta = path.join(RAIZ, relativa);
  if (!fs.existsSync(ruta)) fallarDeRaiz(`falta ${relativa}`);
  return fs.readFileSync(ruta, 'utf8');
}
function correrEnContexto(relativa, fuente = leerFuente(relativa)) {
  vm.runInContext(fuente, contexto, { filename: relativa });
}
// Los módulos publican en window.*; el código de dentro los llama a pelo (como en el navegador,
// donde window ES el global). Se copian al global del contexto tras cada carga.
function publicarGlobales() {
  for (const [clave, valor] of Object.entries(ventana)) {
    if (clave !== 'window' && !(clave in contexto)) contexto[clave] = valor;
  }
}

correrEnContexto('src/core/track-predicates.js'); publicarGlobales();
correrEnContexto('src/instruments/extract-midi-notes-from-filename.js'); publicarGlobales();
correrEnContexto('src/instruments/parse-midi-from-filename.js'); publicarGlobales();
correrEnContexto('src/instruments/build-sampler-lite-file-list.js'); publicarGlobales();
correrEnContexto('src/config/instruments-real.js'); publicarGlobales();
correrEnContexto('src/instruments/sampler-banks.js'); publicarGlobales();
correrEnContexto('src/core/normalizers.js'); publicarGlobales();
for (const imprescindible of ['buildRealSamplerLiteFileList', 'isReleaseSampleFilename', 'INSTRUMENT_REAL_SAMPLER_BANKS',
  'REAL_BANK_PLAYBACK_PROFILE', 'normalizeRealSamplerBankKey']) {
  if (!ventana[imprescindible]) fallarDeRaiz(`no se cargó window.${imprescindible}`);
}

// La corrección de timbre no exporta su búsqueda por URL: se expone para el guardián añadiendo
// UNA línea antes del cierre del IIFE (el archivo en disco no se toca).
const fuenteCorreccion = leerFuente('src/instruments/timbre-correction.js');
const cierreDelModulo = fuenteCorreccion.lastIndexOf('})();');
if (cierreDelModulo < 0 || !/function correccionParaUrl\(/.test(fuenteCorreccion)
    || !/const CORRECCION_DE_CARPETA_DE_BUCLE = \{/.test(fuenteCorreccion)) {
  fallarDeRaiz('timbre-correction.js ya no tiene correccionParaUrl / CORRECCION_DE_CARPETA_DE_BUCLE: revisar este guardián');
}
correrEnContexto('src/instruments/timbre-correction.js', `${fuenteCorreccion.slice(0, cierreDelModulo)}
  window.__guardianLlegaAlAltavoz = { correccionParaUrl, bancoDesdeUrl, CORRECCION_POR_BANCO, CORRECCION_DE_CARPETA_DE_BUCLE };
${fuenteCorreccion.slice(cierreDelModulo)}`);
const timbre = ventana.__guardianLlegaAlAltavoz;

// El trozo real del cargador que decide el cupo, de `const esMovilRealParaCarga` al cierre del
// `if (files.length > quickCap) { … buildRealSamplerLiteFileList … }`.
const fuenteCargador = leerFuente('src/instruments/sampler-bank-loading.js');
const MARCA_INICIO = 'const esMovilRealParaCarga =';
const MARCA_REDUCTOR = 'files = buildRealSamplerLiteFileList(files, quickCap);';
const inicioDelTrozo = fuenteCargador.indexOf(MARCA_INICIO);
const reductorDelTrozo = fuenteCargador.indexOf(MARCA_REDUCTOR, inicioDelTrozo);
const finDelTrozo = reductorDelTrozo < 0 ? -1 : fuenteCargador.indexOf('\n  }\n', reductorDelTrozo);
if (inicioDelTrozo < 0 || reductorDelTrozo < 0 || finDelTrozo < 0
    || fuenteCargador.indexOf(MARCA_INICIO, inicioDelTrozo + 1) >= 0) {
  fallarDeRaiz(`no encuentro en sampler-bank-loading.js el trozo del cupo entre «${MARCA_INICIO}» y «${MARCA_REDUCTOR}»`);
}
const trozoDelCupo = fuenteCargador.slice(inicioDelTrozo, finDelTrozo + 4);
// La tabla de topes vive fuera de la función desde el 2026-11-18 (eran 235 líneas de datos dentro de ella): se trae aparte.
const tablaDeTopes = fuenteCargador.match(/const TOPE_POR_BANCO = \{[\s\S]*?\n {2}\};/);
if (!tablaDeTopes) fallarDeRaiz('no encuentro en sampler-bank-loading.js la tabla TOPE_POR_BANCO');
const decidirCargaReal = vm.runInContext(`(function decidirCargaReal(bankKey, spec, files, manifestDeclaraVelocityLayers) {
${tablaDeTopes[0]}
${trozoDelCupo}
  return { files, quickCap, modeLabel, TOPE_POR_BANCO };
})`, contexto, { filename: 'sampler-bank-loading.js#cupo' });

function cargaServida(claveDeBanco, spec, archivos, declaraCapas, enMovil) {
  ventana.__NGM_REAL_MOBILE = enMovil === true;
  try {
    return decidirCargaReal(claveDeBanco, spec, archivos.slice(), declaraCapas);
  } finally {
    delete ventana.__NGM_REAL_MOBILE;
  }
}

// ── bancos vivos ────────────────────────────────────────────────────────────────────────
const bancosReales = ventana.INSTRUMENT_REAL_SAMPLER_BANKS;
const urlDeEntrada = (entrada) => ((entrada && typeof entrada === 'object') ? String(entrada.file || entrada.url || '') : String(entrada || ''));
const bancosVivos = [];
const avisos = [];
for (const claveDeBanco of Object.keys(bancosReales).sort()) {
  const spec = bancosReales[claveDeBanco];
  let archivos = Array.isArray(spec.files) ? spec.files.slice() : [];
  let declaraCapas = false;
  if (!archivos.length) {
    if (!spec.manifestUrl) continue;
    const rutaDelManifest = rutaDeAsset(spec.manifestUrl);
    if (!rutaDelManifest) { avisos.push(`${claveDeBanco}: no encuentro ${spec.manifestUrl}`); continue; }
    let manifest;
    try { manifest = JSON.parse(fs.readFileSync(rutaDelManifest, 'utf8')); } catch (error) {
      avisos.push(`${claveDeBanco}: manifest ilegible (${error.message})`); continue;
    }
    archivos = Array.isArray(manifest.files) ? manifest.files : [];
    declaraCapas = manifest.velocityLayers === true || Number(manifest.velocityLayers) > 1;
  }
  if (!archivos.length) continue;
  bancosVivos.push({ claveDeBanco, spec, archivos, declaraCapas });
}
// Sin ningún manifest (un clon sin muestras) no hay nada que medir: se dice en voz alta y no se
// bloquea la cadena de check. Con ALGUNOS sí pero pocos, algo raro pasa y se para.
if (!bancosVivos.length) {
  console.log(`  ⚠ check-llega-al-altavoz NO HA MEDIDO NADA: no encuentro los manifests (busqué en ${raicesDeAssets.join(', ')}; --assets=<ruta>).`);
  process.exit(0);
}
if (bancosVivos.length < 40) fallarDeRaiz(`solo ${bancosVivos.length} bancos con manifest legible: ¿faltan los assets?`);

// ── 1. CUPO ─────────────────────────────────────────────────────────────────────────────
// Una «toma» no se reconoce por el nombre (_rr2): es cualquier archivo de la misma nota y la misma
// capa que otro. Así cuentan igual las tomas con sufijo y las de bongo/conga (1_01, 1_02…).
const midiDeEntrada = (entrada) => {
  if (entrada && typeof entrada === 'object' && Number.isFinite(Number(entrada.midi))) return Number(entrada.midi);
  const nombre = urlDeEntrada(entrada).split('/').pop() || '';
  const parseado = ventana.parseMidiFromSampleFilename(nombre);
  return Number.isFinite(parseado) ? parseado : -1;
};
// La capa se identifica por el rango de velocity ORIGINAL (el reductor reescribe velLow/velHigh
// de lo que conserva, así que lo servido se casa con el manifest por URL, nunca por velocity).
const capaDeEntrada = (entrada) => (entrada && typeof entrada === 'object'
  ? `${Number.isFinite(Number(entrada.velLow)) ? Number(entrada.velLow) : 0}-${Number.isFinite(Number(entrada.velHigh)) ? Number(entrada.velHigh) : 127}`
  : '0-127');

let topePorBanco = null;
function medirPerdidas(banco, enMovil) {
  const { claveDeBanco, spec, archivos, declaraCapas } = banco;
  const resultado = cargaServida(claveDeBanco, spec, archivos, declaraCapas, enMovil);
  topePorBanco = topePorBanco || resultado.TOPE_POR_BANCO;
  const servidas = new Set(resultado.files.map(urlDeEntrada));
  const clamp = ventana.REAL_BANK_PLAYBACK_PROFILE[claveDeBanco];
  const sueloDelClamp = clamp && Number.isFinite(Number(clamp.midiMin)) ? Number(clamp.midiMin) : -Infinity;
  const techoDelClamp = clamp && Number.isFinite(Number(clamp.midiMax)) ? Number(clamp.midiMax) : Infinity;
  const notasServidas = new Set();
  const capasServidas = new Set();
  for (const entrada of archivos) {
    if (!servidas.has(urlDeEntrada(entrada))) continue;
    if (ventana.isReleaseSampleFilename(urlDeEntrada(entrada).split('/').pop() || '')) continue;
    notasServidas.add(midiDeEntrada(entrada));
    capasServidas.add(`${midiDeEntrada(entrada)}|${capaDeEntrada(entrada)}`);
  }
  const perdidas = { notas: new Set(), capas: new Set(), tomas: 0, releases: 0 };
  const notasEnDisco = new Set();
  for (const entrada of archivos) {
    const url = urlDeEntrada(entrada);
    const midi = midiDeEntrada(entrada);
    if (midi >= 0 && (midi < sueloDelClamp || midi > techoDelClamp)) continue;   // mudas por el clamp: no cuentan
    const esRelease = ventana.isReleaseSampleFilename(url.split('/').pop() || '');
    if (!esRelease) notasEnDisco.add(midi);
    if (servidas.has(url)) continue;
    if (esRelease) perdidas.releases += 1;
    else if (!notasServidas.has(midi)) perdidas.notas.add(midi);
    else if (!capasServidas.has(`${midi}|${capaDeEntrada(entrada)}`)) perdidas.capas.add(`${midi}|${capaDeEntrada(entrada)}`);
    else perdidas.tomas += 1;
  }
  return {
    notas: perdidas.notas.size, capas: perdidas.capas.size, tomas: perdidas.tomas, releases: perdidas.releases,
    notasEnDisco: notasEnDisco.size, archivos: archivos.length, servidos: resultado.files.length, cupo: resultado.quickCap,
  };
}

const hallazgosDeCupo = {};   // "escritorio:banco" → { notas, capas, tomas, releases }
const detalleDeCupo = [];
for (const banco of bancosVivos) {
  for (const [dispositivo, enMovil] of [['escritorio', false], ['movil', true]]) {
    const medida = medirPerdidas(banco, enMovil);
    detalleDeCupo.push({ banco: banco.claveDeBanco, dispositivo, ...medida });
    // Política de la cabecera: en móvil, tomas y releases se aceptan.
    const cuenta = enMovil
      ? { notas: medida.notas, capas: medida.capas }
      : { notas: medida.notas, capas: medida.capas, tomas: medida.tomas, releases: medida.releases };
    if (Object.values(cuenta).some((valor) => valor > 0)) {
      hallazgosDeCupo[`${dispositivo}:${banco.claveDeBanco}`] = { ...cuenta, notasEnDisco: medida.notasEnDisco, cupo: medida.cupo, archivos: medida.archivos };
    }
  }
}

// ── 2. CORRECCIONES DE TIMBRE MUERTAS ───────────────────────────────────────────────────
const carpetasVivas = new Map();   // carpeta → una URL de muestra suya
for (const banco of bancosVivos) {
  for (const entrada of banco.archivos) {
    const carpeta = timbre.bancoDesdeUrl(urlDeEntrada(entrada));
    if (carpeta && !carpetasVivas.has(carpeta)) carpetasVivas.set(carpeta, urlDeEntrada(entrada));
  }
}
const correccionesAlcanzadas = new Set();
for (const url of carpetasVivas.values()) {
  const correccion = timbre.correccionParaUrl(url);
  if (!correccion) continue;
  for (const [clave, receta] of Object.entries(timbre.CORRECCION_POR_BANCO)) if (receta === correccion) correccionesAlcanzadas.add(clave);
}
const hallazgosDeTabla = {};   // "tabla:clave" → texto
for (const clave of Object.keys(timbre.CORRECCION_POR_BANCO)) {
  if (!correccionesAlcanzadas.has(clave)) {
    hallazgosDeTabla[`CORRECCION_POR_BANCO:${clave}`] = `ninguna carpeta ready-lite/<x>/ de un banco vivo se llama "${clave}" ni tiene alias hacia ella: la receta no se aplica`;
  }
}
for (const [carpeta, destino] of Object.entries(timbre.CORRECCION_DE_CARPETA_DE_BUCLE)) {
  if (!carpetasVivas.has(carpeta)) hallazgosDeTabla[`CORRECCION_DE_CARPETA_DE_BUCLE:${carpeta}`] = `la carpeta "${carpeta}" no la usa ningún banco vivo`;
  if (!timbre.CORRECCION_POR_BANCO[destino]) hallazgosDeTabla[`CORRECCION_DE_CARPETA_DE_BUCLE:${carpeta}→${destino}`] = `el destino "${destino}" no está en CORRECCION_POR_BANCO`;
}

// ── 3. LETRA MUERTA EN TABLAS POR CLAVE DE BANCO ────────────────────────────────────────
const clavesVivas = new Set(bancosVivos.map((banco) => banco.claveDeBanco));
const clavesDeSpec = new Set(Object.keys(bancosReales));
const noResuelve = (clave) => !clavesDeSpec.has(clave);
for (const clave of Object.keys(topePorBanco || {})) {
  if (noResuelve(clave)) hallazgosDeTabla[`TOPE_POR_BANCO:${clave}`] = `"${clave}" no es clave de INSTRUMENT_REAL_SAMPLER_BANKS: el tope no se aplica a nada`;
}
const bancosSinteticos = ventana.SamplerBanks?.INSTRUMENT_SAMPLER_BANKS || {};
for (const clave of Object.keys(ventana.REAL_BANK_PLAYBACK_PROFILE)) {
  if (noResuelve(clave)) {
    const nota = bancosSinteticos[clave] ? ' (sí es banco SINTÉTICO, pero el perfil solo lo lee la ruta de muestras reales)' : '';
    hallazgosDeTabla[`REAL_BANK_PLAYBACK_PROFILE:${clave}`] = `"${clave}" no es banco real: su clamp/gainMul no se aplica${nota}`;
  }
}
const fuenteInstrumentos = leerFuente('src/config/instruments-real.js');
const bloquePulsados = fuenteInstrumentos.match(/const BANCOS_PULSADOS = \[([\s\S]*?)\];/);
if (!bloquePulsados) fallarDeRaiz('no encuentro BANCOS_PULSADOS en instruments-real.js');
const sinComentarios = bloquePulsados[1].replace(/\/\/[^\n]*/g, '');
for (const coincidencia of sinComentarios.matchAll(/'([^']+)'/g)) {
  if (noResuelve(coincidencia[1])) hallazgosDeTabla[`BANCOS_PULSADOS:${coincidencia[1]}`] = `"${coincidencia[1]}" no es banco real: el flag plucked no se pone a nadie (sus notas largas irían en bucle)`;
}
for (const [alias, destino] of Object.entries(ventana.REAL_INSTRUMENT_PRESET_ALIASES || {})) {
  if (noResuelve(destino)) hallazgosDeTabla[`REAL_INSTRUMENT_PRESET_ALIASES:${alias}`] = `el alias "${alias}" apunta a "${destino}", que no es banco real`;
}
const fuenteNormalizadores = leerFuente('src/core/normalizers.js');
for (const coincidencia of fuenteNormalizadores.matchAll(/key === "([^"]+)"/g)) {
  const destino = ventana.normalizeRealSamplerBankKey(coincidencia[1]);
  if (noResuelve(destino)) hallazgosDeTabla[`normalizeRealSamplerBankKey:${coincidencia[1]}`] = `"${coincidencia[1]}" se normaliza a "${destino}", que no es banco real`;
}
// Otras tablas sueltas indexadas por clave de banco (dentro de funciones o IIFEs, no exportadas):
// se leen sus claves de primer nivel del fuente. Una clave cuenta como viva si es banco real o si
// normalizeRealSamplerBankKey la lleva a uno (no se sabe si quien la lee normaliza antes: ante la
// duda, viva — este guardián prefiere callar a dar un falso «letra muerta»).
function clavesDePrimerNivel(fuente, nombreDeTabla) {
  const inicio = fuente.indexOf(`const ${nombreDeTabla} = {`);
  if (inicio < 0) return null;
  const texto = fuente.slice(fuente.indexOf('{', inicio));
  const claves = [];
  let profundidad = 0;
  let esperandoClave = false;
  for (let indice = 0; indice < texto.length; indice += 1) {
    const caracter = texto[indice];
    if (caracter === '/' && texto[indice + 1] === '/') { indice = texto.indexOf('\n', indice); if (indice < 0) break; continue; }
    if (caracter === '/' && texto[indice + 1] === '*') { indice = texto.indexOf('*/', indice) + 1; continue; }
    if (caracter === '"' || caracter === "'" || caracter === '`') {
      const cierre = texto.indexOf(caracter, indice + 1);
      if (profundidad === 1 && esperandoClave && /^\s*:/.test(texto.slice(cierre + 1, cierre + 4))) claves.push(texto.slice(indice + 1, cierre));
      esperandoClave = false;
      indice = cierre;
      continue;
    }
    if ('{[('.includes(caracter)) { profundidad += 1; esperandoClave = profundidad === 1; continue; }
    if ('}])'.includes(caracter)) { profundidad -= 1; if (profundidad === 0) break; continue; }
    if (profundidad === 1 && caracter === ',') { esperandoClave = true; continue; }
    if (profundidad === 1 && esperandoClave && /[A-Za-z_$]/.test(caracter)) {
      const identificador = texto.slice(indice).match(/^[A-Za-z_$][\w$]*(?=\s*:)/);
      if (identificador) { claves.push(identificador[0]); indice += identificador[0].length - 1; }
      esperandoClave = false;
    }
  }
  return claves;
}
const TABLAS_SUELTAS_POR_BANCO = [
  ['src/audio/resonancia-simpatica.js', 'PERFILES', 'su resonancia simpática no se aplica'],
  ['src/instruments/nivel-del-banco.js', 'BANK_LOUDNESS_TRIM_BY_BANK', 'su ajuste de nivel no se aplica'],
  ['src/core/instrument-tuning.js', 'AUTO_COMPOSER_INSTRUMENT_BANK_TUNING', 'su afinado de mezcla no se aplica'],
];
for (const [archivo, nombreDeTabla, consecuencia] of TABLAS_SUELTAS_POR_BANCO) {
  const claves = clavesDePrimerNivel(leerFuente(archivo), nombreDeTabla);
  if (!claves || !claves.length) fallarDeRaiz(`no encuentro la tabla ${nombreDeTabla} en ${archivo}`);
  for (const clave of claves) {
    if (noResuelve(clave) && noResuelve(ventana.normalizeRealSamplerBankKey(clave))) {
      hallazgosDeTabla[`${nombreDeTabla}:${clave}`] = `"${clave}" no es banco real (${archivo}): ${consecuencia}`;
    }
  }
}
// Ramas `bankKey === "x"` del cupo que nunca se alcanzan: el tope propio va primero y la rama
// multicapa segunda, así que una rama por nombre que llegue después de cualquiera de las dos es
// texto que no decide nada (el cargador ya lo contaba del piano, la trompeta, el violín y el bajo).
const indiceDelTernario = trozoDelCupo.indexOf('const quickCap');
const ternarioDelCupo = trozoDelCupo.slice(indiceDelTernario, trozoDelCupo.indexOf(';\n', indiceDelTernario));
const declaraCapasPorBanco = new Map(bancosVivos.map((banco) => [banco.claveDeBanco, banco.declaraCapas || banco.spec.velocityLayers === true]));
for (const coincidencia of trozoDelCupo.matchAll(/bankKey === "([^"]+)"/g)) {
  const clave = coincidencia[1];
  const enElTernario = ternarioDelCupo.includes(coincidencia[0]);
  let motivo = null;
  if (noResuelve(clave)) motivo = 'no es banco real';
  else if (topePorBanco[clave]) motivo = 'TOPE_POR_BANCO lo captura antes';
  else if (enElTernario && declaraCapasPorBanco.get(clave)) motivo = 'su manifest declara capas: la rama multicapa lo captura antes';
  if (motivo) hallazgosDeTabla[`rama del cupo:${clave}`] = `la rama \`bankKey === "${clave}"\` no decide nada (${motivo})`;
}
for (const clave of clavesDeSpec) {
  if (!clavesVivas.has(clave) && bancosReales[clave].manifestUrl) avisos.push(`${clave}: el spec tiene manifestUrl pero no se pudo leer (no se mide)`);
}

// ── informe ─────────────────────────────────────────────────────────────────────────────
if (VERBOSE) {
  console.log('\n  CUPO — lo que se pierde (notas · capas · tomas · releases), solo bancos con pérdida:');
  console.log(`    ${'banco'.padEnd(26)}${'disp.'.padEnd(11)}${'servidos/archivos'.padStart(18)}${'cupo'.padStart(6)}${'notas'.padStart(7)}${'capas'.padStart(7)}${'tomas'.padStart(7)}${'rel.'.padStart(6)}`);
  for (const fila of detalleDeCupo) {
    if (!fila.notas && !fila.capas && !fila.tomas && !fila.releases) continue;
    console.log(`    ${fila.banco.padEnd(26)}${fila.dispositivo.padEnd(11)}${`${fila.servidos}/${fila.archivos}`.padStart(18)}${String(fila.cupo).padStart(6)}`
      + `${`${fila.notas}/${fila.notasEnDisco}`.padStart(7)}${String(fila.capas).padStart(7)}${String(fila.tomas).padStart(7)}${String(fila.releases).padStart(6)}`);
  }
  console.log('');
}

let baseline = { cupo: {}, tablas: {} };
if (fs.existsSync(RUTA_BASELINE)) {
  try { baseline = { cupo: {}, tablas: {}, ...JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')) }; } catch (error) { fallarDeRaiz(`línea base ilegible: ${error.message}`); }
}

const describirPerdida = (cuenta) => ['notas', 'capas', 'tomas', 'releases']
  .filter((campo) => cuenta[campo] > 0).map((campo) => `${cuenta[campo]} ${campo}`).join(', ');

if (ACTUALIZAR) {
  const cupo = {};
  for (const [clave, cuenta] of Object.entries(hallazgosDeCupo).sort()) {
    const claveDeBanco = clave.split(':')[1];
    const anterior = baseline.cupo[clave];
    const tope = topePorBanco[claveDeBanco];
    const motivoPorDefecto = tope
      ? `tope propio [${tope.join(', ')}] en TOPE_POR_BANCO: recorte escrito a mano`
      : `SIN DECIDIR: sin tope propio en TOPE_POR_BANCO, cupo del ternario de reserva (${cuenta.cupo}) — hallazgo 2026-11-14`;
    const perdidas = Object.fromEntries(Object.entries(cuenta).filter(([campo]) => ['notas', 'capas', 'tomas', 'releases'].includes(campo)));
    cupo[clave] = { ...perdidas, motivo: anterior?.motivo || motivoPorDefecto };
  }
  const tablas = {};
  for (const [clave, texto] of Object.entries(hallazgosDeTabla).sort()) {
    tablas[clave] = { hallazgo: texto, motivo: baseline.tablas[clave]?.motivo || 'SIN DECIDIR — hallazgo 2026-11-14' };
  }
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Línea base de check-llega-al-altavoz: lo que ya NO llega al altavoz y se sabe, con su motivo. '
      + 'cupo = pérdidas por banco y dispositivo (escritorio: todo; móvil: solo notas y capas). '
      + 'tablas = claves de configuración que no resuelven a nada vivo. Falla con lo nuevo o si una pérdida crece.',
    cupo,
    tablas,
  }, null, 2)}\n`);
  console.log(`  Línea base actualizada: ${Object.keys(cupo).length} pérdidas de cupo, ${Object.keys(tablas).length} claves muertas.`);
  process.exit(0);
}

const nuevos = [];
const mejorados = [];
for (const [clave, cuenta] of Object.entries(hallazgosDeCupo).sort()) {
  const conocida = baseline.cupo[clave];
  const [dispositivo, claveDeBanco] = clave.split(':');
  const empeora = !conocida || ['notas', 'capas', 'tomas', 'releases'].some((campo) => (cuenta[campo] || 0) > (conocida[campo] || 0));
  if (empeora) {
    const antes = conocida ? ` (apuntado: ${describirPerdida(conocida) || 'nada'})` : '';
    const tope = topePorBanco[claveDeBanco];
    const origen = tope ? `tope propio [${tope.join(', ')}]` : `SIN tope propio → cupo de reserva ${cuenta.cupo}`;
    nuevos.push(`cupo ${dispositivo} ${claveDeBanco}: pierde ${describirPerdida(cuenta)} — notas ${cuenta.notasEnDisco - cuenta.notas}/${cuenta.notasEnDisco}, ${origen}${antes}`);
  }
}
for (const clave of Object.keys(baseline.cupo)) {
  const cuenta = hallazgosDeCupo[clave];
  const conocida = baseline.cupo[clave];
  if (!cuenta || ['notas', 'capas', 'tomas', 'releases'].some((campo) => (cuenta[campo] || 0) < (conocida[campo] || 0))) mejorados.push(`cupo ${clave}`);
}
for (const [clave, texto] of Object.entries(hallazgosDeTabla).sort()) {
  if (!baseline.tablas[clave]) nuevos.push(`${clave}: ${texto}`);
}
for (const clave of Object.keys(baseline.tablas)) if (!hallazgosDeTabla[clave]) mejorados.push(clave);

for (const aviso of avisos) console.log(`  · aviso: ${aviso}`);
const recuento = `${bancosVivos.length} bancos × escritorio/móvil, ${carpetasVivas.size} carpetas, `
  + `${Object.keys(timbre.CORRECCION_POR_BANCO).length} correcciones, ${Object.keys(topePorBanco).length} topes`;
if (nuevos.length) {
  console.log(`\n  ✗ ${nuevos.length} cosa(s) NUEVA(S) que no llegan al altavoz (${recuento}):`);
  for (const hallazgo of nuevos) console.log(`      ${hallazgo}`);
  console.log('\n  El diseño puede estar perfecto y no sonar: un banco sin tope propio cae en el cupo genérico');
  console.log('  y pierde notas, capas o tomas; una clave de tabla que no casa con ningún banco vivo no hace');
  console.log('  nada. Arréglalo en su tabla (TOPE_POR_BANCO, CORRECCION_DE_CARPETA_DE_BUCLE…) o, si es a');
  console.log('  propósito, apúntalo con su motivo: --update-baseline y edita el campo "motivo".\n');
  process.exit(1);
}
if (mejorados.length) {
  console.log(`  · ${mejorados.length} entrada(s) de la línea base ya no se dan (o pierden menos): ${mejorados.slice(0, 6).join(', ')}${mejorados.length > 6 ? '…' : ''}`);
  console.log('    Quítalas con --update-baseline para que no vuelvan a colarse.');
}
// El recuento es parte del veredicto: un ✓ sin él no distingue «todo bien» de «no he mirado».
console.log(`  ✓ Nada nuevo se queda sin llegar al altavoz (${recuento}; en línea base: `
  + `${Object.keys(baseline.cupo).length} pérdidas de cupo, ${Object.keys(baseline.tablas).length} claves muertas).`);
