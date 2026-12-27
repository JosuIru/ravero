#!/usr/bin/env node
/**
 * CENSO DE PROCEDENCIA — qué banco tiene documentada su licencia y cuál no.
 *
 * El caso (2026-09-04): `PROVENANCE.md` documenta ~18 bancos con apunte individual
 * de los ~97 que sirve la app (19%), y su propia cabecera dice que hay que completarlo
 * "antes de anunciar una build como íntegramente comercial-compatible". Rellenar esa
 * tabla a mano es inviable y, peor, invita a inventar: escribir "CC0" junto a un banco
 * porque su vecino lo es. El fallo de esta clase ya costó 482 MB no redistribuibles
 * publicados durante meses (ver la nota de riesgo 1 de PROVENANCE.md).
 *
 * Este censo NO decide licencias: recoge la EVIDENCIA que ya existe en el repo y dice
 * de qué banco no hay ninguna. Tres fuentes, por orden de fuerza:
 *
 *   1. FICHERO DE LICENCIA embebido en la carpeta del banco (o en su fuente `raw/`).
 *      Es la prueba dura: el texto de licencia viaja con el material.
 *   2. APUNTE EN PROVENANCE.md — ya auditado a mano por una persona.
 *   3. CAMPO `license` DEL MANIFEST del banco (y su `source`, el script que lo construyó).
 *      Viaja con el material y lo escribió quien horneó el banco, con la fuente delante.
 *      Es MÁS fuerte que un comentario y más débil que el texto legal original: no es el
 *      documento de licencia, es alguien afirmándola. Por eso tiene nivel propio y NO
 *      entra en la cobertura verificable — es la cola de auditoría, no el sello.
 *   4. COMENTARIO en src/config/instruments-real.js, donde casi cada banco declara su
 *      biblioteca de origen ("Karoryfer, CC0 verificado — SPDX en el repo"). Es una
 *      pista fuerte, pero es memoria de quien lo escribió: vale para PRIORIZAR la
 *      verificación, no como prueba.
 *
 * Salida: recuento por nivel de evidencia y, con --tabla, las filas en markdown listas
 * para pegar en PROVENANCE.md — sólo de los bancos con evidencia dura, y una lista
 * aparte de los que hay que ir a verificar a mano.
 *
 * Uso:  node scripts/audit/procedencia-de-bancos.js [--tabla] [--sin-evidencia]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const FICHERO_BANCOS = path.join(RAIZ, 'src/config/instruments-real.js');
const FICHERO_PROVENANCE = path.join(RAIZ, 'PROVENANCE.md');
const DIR_MULTISAMPLES = path.join(RAIZ, 'assets/multisamples');

const quiereTabla = process.argv.includes('--tabla');
const quiereSinEvidencia = process.argv.includes('--sin-evidencia');

// Bibliotecas fuente conocidas y su licencia, tal como las verifica PROVENANCE.md.
// Sirven para RECONOCER una cita en un comentario, no para afirmar nada nuevo.
const BIBLIOTECAS = [
  { patron: /VCSL|Versilian Community/i, nombre: 'VCSL (Versilian Community Sample Library)', licencia: 'CC0 1.0' },
  { patron: /VSCO|Ivy Audio/i, nombre: 'VSCO-2 CE / Ivy Audio', licencia: 'CC0 1.0' },
  { patron: /U ?Iowa|Iowa MIS/i, nombre: 'U Iowa MIS', licencia: 'Dominio público (informal)' },
  { patron: /Virtuosity Drums|Swirly Drums/i, nombre: 'Virtuosity / Swirly Drums', licencia: 'CC0 1.0' },
  { patron: /FreePats|FSBS/i, nombre: 'FreePats', licencia: 'CC0 1.0' },
  { patron: /Karoryfer/i, nombre: 'Karoryfer Samples', licencia: 'CC0 1.0' },
  { patron: /Freesound/i, nombre: 'Freesound (ítem concreto)', licencia: 'CC0 1.0 (por ítem)' },
  { patron: /Philharmonia/i, nombre: 'Philharmonia Orchestra', licencia: 'ver PROVENANCE (pendiente)' },
  { patron: /FluidR3/i, nombre: 'FluidR3 GM', licencia: 'MIT' },
  { patron: /MuseScore General/i, nombre: 'MuseScore General', licencia: 'MIT' },
  { patron: /Project16|Rickenbacker/i, nombre: 'Project16 Rickenbacker', licencia: 'CC BY-NC-SA modificada — NO REDISTRIBUIBLE' },
  { patron: /Signature Sounds/i, nombre: 'Signature Sounds', licencia: 'CC0 1.0' },
  { patron: /NASA/i, nombre: 'NASA', licencia: 'Dominio público' },
];

// Una licencia puede estar CITADA sin que su biblioteca figure arriba: el ukelele dice
// "thgrund CC0" y el oud "ArabTurk.sf2, dominio publico", y ambos salían como "sin
// evidencia" sólo porque el censo reconocía nombres de biblioteca, no licencias. Mide lo
// que el texto AFIRMA; sigue sin ser prueba, pero es una pista igual de fuerte.
const LICENCIAS_CITADAS = [
  { patron: /\bCC0\b|Creative Commons Zero/i, licencia: 'CC0 1.0' },
  { patron: /dominio p[úu]blico|public domain|\bPD\b/i, licencia: 'Dominio público' },
  { patron: /\bCC[ -]?BY[ -]?SA\b/i, licencia: 'CC BY-SA' },
  { patron: /\bCC[ -]?BY\b/i, licencia: 'CC BY' },
  { patron: /\bMIT\b/i, licencia: 'MIT' },
  { patron: /\bISC\b/i, licencia: 'ISC' },
];

function licenciaCitadaEn(texto) {
  if (!texto) return null;
  const encaje = LICENCIAS_CITADAS.find((l) => l.patron.test(texto));
  return encaje ? { nombre: 'declarada en el texto (biblioteca sin identificar)', licencia: encaje.licencia } : null;
}

// Lee la tabla de bancos ejecutando el fichero en un sandbox (es un IIFE que publica en window).
function bancosDeclarados() {
  const sandbox = { window: {}, console: { log() {}, warn() {}, error() {} } };
  sandbox.self = sandbox.window;
  sandbox.globalThis = sandbox.window;
  vm.createContext(sandbox);
  try {
    vm.runInContext(fs.readFileSync(FICHERO_BANCOS, 'utf8'), sandbox);
  } catch (e) { /* basta con lo que haya quedado publicado */ }
  const banco = sandbox.window.SamplerBanks && sandbox.window.SamplerBanks.INSTRUMENT_REAL_SAMPLER_BANKS;
  return banco || sandbox.window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
}

// El comentario que precede a la entrada de un banco en el fichero de configuración.
function comentarioDelBanco(fuente, clave) {
  const marca = new RegExp(`["']?${clave.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}["']?\\s*:\\s*\\{`);
  const encaje = marca.exec(fuente);
  if (!encaje) return '';
  const anterior = fuente.slice(0, encaje.index);
  const lineas = anterior.split('\n').reverse();
  const bloque = [];
  for (const linea of lineas) {
    if (/^\s*\/\//.test(linea)) bloque.push(linea.replace(/^\s*\/\/\s?/, ''));
    else if (bloque.length) break;
    else if (linea.trim() === '') continue;
    else break;
  }
  return bloque.reverse().join(' ');
}

// ¿Hay un texto de licencia viajando con el material?
function ficheroDeLicencia(clave, manifestUrl) {
  const candidatos = [];
  const carpetas = new Set();
  // Carpetas que cita el manifest (donde viven de verdad los samples).
  const rutaManifest = manifestUrl ? path.join(RAIZ, manifestUrl) : null;
  if (rutaManifest && fs.existsSync(rutaManifest)) {
    try {
      const datos = JSON.parse(fs.readFileSync(rutaManifest, 'utf8'));
      for (const entrada of (datos.files || []).slice(0, 40)) {
        const f = entrada && entrada.file;
        if (typeof f === 'string') carpetas.add(path.dirname(path.join(RAIZ, f)));
      }
    } catch (e) { /* manifest ilegible: se queda sin evidencia dura */ }
  }
  carpetas.add(path.join(DIR_MULTISAMPLES, 'ready-lite', clave));
  // El material HORNEADO vive en ready-lite/, pero la licencia del pack original se queda
  // en la carpeta `raw/` de la que se construyó, y el manifest a veces la cita en `source`
  // ("build-pipe-organ.py desde raw/vsco-organ"). Hoy (2026-09-07) este hilo no asciende a
  // ningún banco —ninguna carpeta `raw/` citada por un `source` tiene fichero de licencia—
  // pero es la ruta correcta en cuanto se deposite una: es donde vive el texto original.
  // OJO: no vale para karoryfer-basses, cuyo `source` cita el repo de GitHub y no la
  // carpeta; ese sí tiene licencia local y está auditado a mano en PROVENANCE.md.
  if (manifestUrl) {
    try {
      const datos = JSON.parse(fs.readFileSync(path.join(RAIZ, manifestUrl), 'utf8'));
      const origen = typeof datos.source === 'string' ? datos.source : '';
      for (const encaje of origen.matchAll(/raw\/([A-Za-z0-9_-]+)/g)) {
        carpetas.add(path.join(DIR_MULTISAMPLES, 'raw', encaje[1]));
      }
    } catch (e) { /* sin manifest legible no hay hilo que seguir */ }
  }
  for (const carpeta of carpetas) {
    let actual = carpeta;
    // Subir hasta 3 niveles: la licencia suele estar en la raíz del pack.
    for (let nivel = 0; nivel < 3 && actual.startsWith(RAIZ); nivel += 1) {
      if (fs.existsSync(actual)) {
        for (const nombre of fs.readdirSync(actual)) {
          if (/^(licen|copying|cc0)/i.test(nombre)) candidatos.push(path.relative(RAIZ, path.join(actual, nombre)));
        }
      }
      actual = path.dirname(actual);
    }
  }
  return [...new Set(candidatos)];
}

// Lo que el propio manifest del banco declara sobre su licencia y su origen. Este dato
// existía desde el principio (41 de 87 manifests lo traen) y el censo no lo miraba: por eso
// piano-acoustic ("U Iowa MIS, dominio público"), organ ("CC0 1.0, VSCO-2 CE") y harp
// ("CC0 1.0 — VCSL") aparecían como bancos SIN NINGUNA EVIDENCIA.
function declaracionDelManifest(manifestUrl) {
  if (!manifestUrl) return null;
  const ruta = path.join(RAIZ, manifestUrl);
  if (!fs.existsSync(ruta)) return null;
  try {
    const datos = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    const licencia = typeof datos.license === 'string' ? datos.license.trim() : '';
    if (!licencia) return null;
    return {
      licencia,
      origen: typeof datos.source === 'string' ? datos.source.trim() : '',
      manifest: manifestUrl,
    };
  } catch (e) { return null; }
}

const fuenteConfig = fs.readFileSync(FICHERO_BANCOS, 'utf8');
// OJO, falso positivo que ya mordió (2026-09-04): buscar la clave en TODO el texto de
// PROVENANCE.md cuenta como "documentado" cualquier banco que el documento sólo MENCIONE
// — incluida la propia lista de "bancos sin evidencia". El censo se auto-aprobaba: 28% →
// 44% sin auditar nada. Sólo valen las FILAS DE TABLA, que es donde vive un apunte real.
const provenanceFilas = fs.readFileSync(FICHERO_PROVENANCE, 'utf8')
  .split('\n')
  .filter((linea) => /^\s*\|/.test(linea));
function documentadoEnProvenance(clave) {
  // SÓLO entre acentos graves. Aceptar además la "palabra suelta" parecía generoso y era
  // un colador (2026-09-07): al escribir la fila de `folk-harp` —"VCSL — Folk Harp"— el
  // banco `harp` (arpa de concierto, otro instrumento) pasó a contar como documentado, y
  // `organ` (Hammond) hizo lo mismo con el "Keys/Organ" de la fila de `pipe-organ`. Dos
  // huérfanos desaparecieron del censo sin que nadie los auditara. La clave de un banco se
  // escribe en este documento entre acentos graves; exigirlo es lo que separa "esta fila
  // habla DE este banco" de "esta fila MENCIONA esa palabra".
  const patron = new RegExp(`\`${clave}\``, 'i');
  return provenanceFilas.some((fila) => patron.test(fila));
}
const bancos = bancosDeclarados();
const claves = Object.keys(bancos).filter((k) => bancos[k] && typeof bancos[k] === 'object' && bancos[k].manifestUrl);

const filas = [];
for (const clave of claves) {
  const spec = bancos[clave];
  const comentario = comentarioDelBanco(fuenteConfig, clave);
  const licencias = ficheroDeLicencia(clave, spec.manifestUrl);
  const enProvenance = documentadoEnProvenance(clave);
  const declaracion = declaracionDelManifest(spec.manifestUrl);
  let biblioteca = BIBLIOTECAS.find((b) => b.patron.test(comentario) || b.patron.test(spec.label || ''));
  // Bancos de ARTICULACIÓN (violin-spic, cello-trem, french-horn-swell…): son recortes del
  // banco PADRE y heredan su fuente. Sin esto salen como "sin evidencia" once instrumentos
  // que en realidad vienen documentados con su instrumento base.
  let heredadaDe = null;
  if (!biblioteca) {
    const padre = claves.find((otra) => otra !== clave && clave.startsWith(`${otra}-`));
    if (padre) {
      const comentarioPadre = comentarioDelBanco(fuenteConfig, padre);
      const bibPadre = BIBLIOTECAS.find((b) => b.patron.test(comentarioPadre) || b.patron.test(bancos[padre].label || ''));
      if (bibPadre) { biblioteca = bibPadre; heredadaDe = padre; }
    }
  }
  // Último recurso antes de darlo por huérfano: ¿el texto cita una licencia sin nombrar
  // una biblioteca de la lista? (el ukelele y el oud vivían aquí).
  if (!biblioteca) biblioteca = licenciaCitadaEn(`${comentario} ${spec.label || ''}`);

  let nivel;
  // Una fila en PROVENANCE.md que dice "INDETERMINADA" es trabajo hecho (se buscó y no se
  // pudo probar), pero NO es cobertura: contarla como AUDITADA convertiría "no sabemos"
  // en "verificado" (oud/ney, 2026-09-07: sf2 compilado de obras huérfanas).
  const indeterminada = /INDETERMINADA/i.test((declaracion && declaracion.licencia) || '');
  if (indeterminada) nivel = 'NINGUNA';
  else if (licencias.length) nivel = 'DURA';      // texto de licencia con el material
  else if (enProvenance) nivel = 'AUDITADA';      // ya revisada a mano
  else if (declaracion) nivel = 'MANIFEST';       // el manifest declara licencia (y a menudo el build)
  else if (biblioteca) nivel = 'PISTA';           // el comentario declara origen
  else nivel = 'NINGUNA';

  filas.push({ clave, label: spec.label || '', biblioteca, licencias, enProvenance, declaracion, nivel, heredadaDe });
}

const porNivel = (n) => filas.filter((f) => f.nivel === n);

console.log('\n  PROCEDENCIA DE BANCOS — qué evidencia respalda cada licencia\n');
console.log(`  ${filas.length} bancos con manifest declarado en instruments-real.js\n`);
console.log(`    DURA      ${String(porNivel('DURA').length).padStart(3)}  texto de licencia embebido con el material`);
console.log(`    AUDITADA  ${String(porNivel('AUDITADA').length).padStart(3)}  con apunte individual en PROVENANCE.md`);
console.log(`    MANIFEST  ${String(porNivel('MANIFEST').length).padStart(3)}  el manifest del banco declara licencia (cola de auditoría)`);
console.log(`    PISTA     ${String(porNivel('PISTA').length).padStart(3)}  el comentario declara origen, sin verificar`);
console.log(`    NINGUNA   ${String(porNivel('NINGUNA').length).padStart(3)}  sin evidencia de ningún tipo`);

const cubiertos = porNivel('DURA').length + porNivel('AUDITADA').length;
console.log(`\n  Cobertura verificable: ${cubiertos}/${filas.length} (${Math.round(100 * cubiertos / filas.length)}%).`);
// El nivel MANIFEST NO suma a la cobertura verificable a propósito: es una afirmación de
// quien horneó el banco, no el documento de licencia. Pero sí es trabajo hecho, y contarlo
// aparte evita el otro error — dar por huérfano un banco cuya procedencia ya está escrita.
const conRastro = cubiertos + porNivel('MANIFEST').length;
console.log(`  Con rastro documental (incluye MANIFEST): ${conRastro}/${filas.length} (${Math.round(100 * conRastro / filas.length)}%) — pasar a AUDITADA es leer y pegar.`);

const paraAuditar = porNivel('MANIFEST');
if (paraAuditar.length) {
  console.log(`\n  DECLARADO EN EL MANIFEST (${paraAuditar.length}) — el trabajo barato: confirmar contra la fuente y subir a la tabla:`);
  for (const f of paraAuditar) {
    console.log(`      ${f.clave.padEnd(26)} ${f.declaracion.licencia}`);
    if (f.declaracion.origen) console.log(`      ${''.padEnd(26)} ↳ ${f.declaracion.origen}`);
  }
}

if (quiereSinEvidencia || porNivel('NINGUNA').length) {
  const sin = porNivel('NINGUNA');
  if (sin.length) {
    console.log(`\n  SIN NINGUNA EVIDENCIA (${sin.length}) — verificar a mano antes de una build comercial:`);
    for (const f of sin) console.log(`      ${f.clave.padEnd(26)} ${f.label}${/INDETERMINADA/i.test((f.declaracion && f.declaracion.licencia) || '') ? '   [INDETERMINADA: fuente conocida, licencia no demostrable]' : ''}`);
  }
}

if (quiereTabla) {
  console.log('\n\n  --- Filas para PROVENANCE.md (sólo evidencia DURA, la que se puede citar) ---\n');
  for (const f of porNivel('DURA')) {
    const bib = f.biblioteca ? f.biblioteca.nombre : '(ver fichero de licencia)';
    const lic = f.biblioteca ? f.biblioteca.licencia : '(ver fichero)';
    console.log(`| \`${f.clave}\` | ${bib} | ${lic} (\`${f.licencias[0]}\`) |`);
  }
  console.log('\n  --- Declarado en el manifest (verificar la afirmación, luego pegar) ---\n');
  for (const f of porNivel('MANIFEST')) {
    const via = f.declaracion.origen ? ` — construido por ${f.declaracion.origen}` : '';
    console.log(`| \`${f.clave}\` | ${f.declaracion.licencia} | manifest \`${f.declaracion.manifest}\`${via} |`);
  }

  console.log('\n  --- Pistas a verificar (NO pegar sin comprobar la fuente) ---\n');
  for (const f of porNivel('PISTA')) {
    const via = f.heredadaDe ? `  [heredada de ${f.heredadaDe}]` : '';
    console.log(`  ${f.clave.padEnd(26)} → dice ser ${f.biblioteca.nombre} (${f.biblioteca.licencia})${via}`);
  }
}
console.log('');
