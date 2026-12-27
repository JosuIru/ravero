#!/usr/bin/env node
/**
 * CATÁLOGO DE AUDICIÓN — qué sonidos del motor se pueden oír y elegir como referencia, con su licencia.
 * ======================================================================================
 * Alimenta `referencias-sonido.html`, la mesa donde el usuario oye instrumentos, kits y samples
 * sueltos por género y marca cuáles son la referencia de cómo debe sonar ("para desarrollo": no
 * cambia la app, deja escrito el oído en `docs/referencias-sonido/referencias-por-genero.json`).
 *
 * Por qué un catálogo y no que la página lo descubra sola: la licencia no vive en el motor. Está
 * en el campo `license` de cada manifest, en el `SOURCE.txt` de cada kit, en los `LICENSE-*.txt`
 * de las atmósferas y, para lo que no trae fichero, en PROVENANCE.md. Reunirlo en el navegador
 * serían cien peticiones y una lista de directorios que un servidor estático no da.
 *
 * Criterio (petición del usuario, 09-24: "samples e instrumentos que estemos usando y su licencia
 * lo permita"):
 *   · USANDO = lo carga el motor: bancos de INSTRUMENT_REAL_SAMPLER_BANKS, kits que cita
 *     real-drum-samples.js, one-shots y bucles que cita atmosphere-layer.js. Un fichero suelto en
 *     assets/ que nadie pide NO entra (lección del Rickenbacker: 482 MB muertos y bloqueados).
 *   · LICENCIA = la hay y no es no-comercial, ni indeterminada, ni prohíbe redistribuir. Lo que no
 *     pasa sale en `excluidos` con el motivo: callarlo escondería por qué falta un sonido.
 *   · `evidencia`: 'fichero' (texto de licencia junto al material), 'manifest' (lo afirma quien
 *     horneó el banco) o 'declarada' (PROVENANCE lo apunta sin ID de origen). No decide nada:
 *     avisa de qué referencias descansan sobre una licencia que aún no está trazada.
 *
 * Uso: node scripts/audit/catalogo-audicion.js [--resumen]    (npm run catalogo:audicion)
 *      Sin argumentos escribe el JSON por stdout; lo sirve scripts/dev-server.py en
 *      /__dev/catalogo-audicion.json, así que nunca hay un catálogo rancio en disco.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const leer = (relativa) => fs.readFileSync(path.join(RAIZ, relativa), 'utf8');
const existe = (relativa) => fs.existsSync(path.join(RAIZ, relativa));

// Lo que una licencia NO puede decir para que el sonido entre. "NO ofrecer los samples sueltos"
// (freewavesamples) no está aquí a propósito: es una condición de publicación que la app ya cumple.
const LICENCIA_QUE_EXCLUYE = /\bNC\b|-NC|no comercial|non-?commercial|not allowed|indetermin/i;

function familiaDeLicencia(texto) {
  if (/CC0|dominio p[uú]blico|public domain/i.test(texto)) return 'libre';
  if (/CC BY(?!-NC)/i.test(texto)) return 'atribucion';
  if (/\bMIT\b/.test(texto)) return 'aviso';
  if (/propia del proyecto|mesa-mezclas|\bISC\b/i.test(texto)) return 'propia';
  return 'condiciones';
}

function motivoDeExclusion(texto) {
  if (!texto) return 'sin licencia declarada';
  if (LICENCIA_QUE_EXCLUYE.test(texto)) return 'la licencia no permite redistribuirlo';
  return null;
}

// ── Bancos multisample ────────────────────────────────────────────────────────
function bancosReales() {
  const sandbox = { console: { log() {}, warn() {}, error() {} }, state: {} };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(leer('src/config/instruments-real.js'), sandbox, { filename: 'instruments-real.js' });
  const bancos = sandbox.INSTRUMENT_REAL_SAMPLER_BANKS || {};
  const aceptados = [];
  const excluidos = [];
  for (const [id, configuracion] of Object.entries(bancos)) {
    const rutaManifest = configuracion.manifestUrl;
    let licencia = '';
    let nombre = configuracion.label || id;
    if (rutaManifest && existe(rutaManifest)) {
      try {
        const manifest = JSON.parse(leer(rutaManifest));
        licencia = String(manifest.license || '').trim();
        nombre = configuracion.label || manifest.name || id;
      } catch (_error) { /* manifest ilegible: cae como "sin licencia" */ }
    }
    const motivo = rutaManifest && !existe(rutaManifest) ? 'el manifest no está en disco' : motivoDeExclusion(licencia);
    if (motivo) { excluidos.push({ tipo: 'banco', id, nombre, licencia, motivo }); continue; }
    aceptados.push({
      id, nombre, licencia, familiaLicencia: familiaDeLicencia(licencia), evidencia: 'manifest',
      ...(configuracion.plucked ? { pulsado: true } : {}),
    });
  }
  return { aceptados, excluidos };
}

// ── Kits de batería ───────────────────────────────────────────────────────────
function generosDeSet(fuente, nombreDelSet) {
  const bloque = fuente.match(new RegExp(`const ${nombreDelSet} = new Set\\(\\[([\\s\\S]*?)\\]\\)`));
  return bloque ? [...bloque[1].replace(/\/\/[^\n]*/g, '').matchAll(/"([a-z0-9]+)"/g)].map((m) => m[1]) : [];
}

function kitsDeBateria() {
  const fuente = leer('src/audio/real-drum-samples.js');
  const provenance = leer('PROVENANCE.md');
  // Los kits sin SOURCE.txt (acústico, rock, escobillas) están en UNA fila de PROVENANCE.
  const filaDeKits = provenance.split('\n').find((linea) => linea.includes('`drumkit*`')) || '';
  const licenciaDeFila = (filaDeKits.split('|')[3] || '').trim();

  const kits = [
    { id: 'drumkit', nombre: 'Batería acústica (Virtuosity)', generos: ['(resto de géneros de banda)'] },
    { id: 'drumkit-rock', nombre: 'Batería rock (Unruly)', generos: generosDeSet(fuente, 'ROCK_KIT_GENRES') },
    { id: 'drumkit-brush', nombre: 'Batería con escobillas (Swirly)', generos: generosDeSet(fuente, 'BRUSH_KIT_GENRES') },
    { id: 'drumkit-industrial', nombre: 'Percusión metálica industrial', generos: generosDeSet(fuente, 'INDUSTRIAL_KIT_GENRES') },
    { id: 'drumkit-club', nombre: 'Kit de club (sintetizado por el proyecto)', generos: generosDeSet(fuente, 'CLUB_KIT_GENRES') },
  ];
  for (const modal of fuente.matchAll(/^\s{4}([a-z]+): \{ dir: "assets\/multisamples\/ready-lite\/(drumkit-[a-z]+)", generos: \[([^\]]*)\]/gm)) {
    kits.push({ id: modal[2], nombre: `Kit ${modal[1]} (percusión modal del proyecto)`, generos: [...modal[3].matchAll(/"([a-z0-9]+)"/g)].map((m) => m[1]) });
  }

  const aceptados = [];
  const excluidos = [];
  for (const kit of kits) {
    const carpeta = `assets/multisamples/ready-lite/${kit.id}`;
    if (!existe(carpeta)) { excluidos.push({ tipo: 'kit', id: kit.id, nombre: kit.nombre, motivo: 'la carpeta no está en disco' }); continue; }
    let licencia = licenciaDeFila;
    let evidencia = 'declarada';
    if (existe(`${carpeta}/SOURCE.txt`)) {
      const origen = leer(`${carpeta}/SOURCE.txt`);
      licencia = (origen.split('\n').find((linea) => /licen|CC0|ISC/i.test(linea)) || '').trim();
      evidencia = 'fichero';
    }
    const motivo = motivoDeExclusion(licencia);
    if (motivo) { excluidos.push({ tipo: 'kit', id: kit.id, nombre: kit.nombre, licencia, motivo }); continue; }
    // Una muestra por pieza (la capa media si hay capas de velocidad): se oye el kit, no el round-robin.
    const archivos = fs.readdirSync(path.join(RAIZ, carpeta)).filter((archivo) => /\.(wav|flac|mp3|ogg)$/i.test(archivo)).sort();
    const piezas = {};
    for (const archivo of archivos) {
      const pieza = archivo.replace(/\.(wav|flac|mp3|ogg)$/i, '').replace(/(-v\d+)?(-\d+)?$/, '');
      (piezas[pieza] = piezas[pieza] || []).push(`${carpeta}/${archivo}`);
    }
    const muestraPorPieza = {};
    for (const [pieza, lista] of Object.entries(piezas)) {
      muestraPorPieza[pieza] = lista.find((ruta) => /-v2-1\./.test(ruta)) || lista[Math.floor(lista.length / 2)];
    }
    aceptados.push({ ...kit, licencia, familiaLicencia: familiaDeLicencia(licencia), evidencia, piezas: muestraPorPieza });
  }
  return { aceptados, excluidos };
}

// ── Samples sueltos de ambiente ───────────────────────────────────────────────
function samplesDeAmbiente() {
  const fuente = leer('src/audio/atmosphere-layer.js');
  const sueltos = [];
  const bloqueOneShots = (fuente.match(/const ONESHOT_FILES = \{([\s\S]*?)\n {2}\};/) || [])[1] || '';
  for (const m of bloqueOneShots.matchAll(/'([a-z0-9-]+)':\s*'([^']+)'/g)) sueltos.push({ id: m[1], ruta: m[2], clase: 'golpe' });
  const bloqueBucles = (fuente.match(/const LOOP_FILES = \{([\s\S]*?)\n {2}\};/) || [])[1] || '';
  for (const m of bloqueBucles.matchAll(/([a-z0-9]+):\s*\{ url: '([^']+)'/g)) sueltos.push({ id: m[1], ruta: m[2], clase: 'bucle' });

  const bloqueGeneros = (fuente.match(/const GENRE_ATMOSPHERE = \{([\s\S]*?)\n {2}\};/) || [])[1] || '';
  const generosDe = {};
  for (const fila of bloqueGeneros.matchAll(/^\s+([a-z0-9]+):\s*\{([^\n]*)\}/gm)) {
    for (const nombre of fila[2].matchAll(/'([a-z0-9-]+)'/g)) (generosDe[nombre[1]] = generosDe[nombre[1]] || new Set()).add(fila[1]);
  }

  const ficherosDeLicencia = fs.readdirSync(path.join(RAIZ, 'assets/atmosphere')).filter((archivo) => /^LICENSE/.test(archivo));
  const textosDeLicencia = ficherosDeLicencia.map((archivo) => ({ archivo, texto: leer(`assets/atmosphere/${archivo}`) }));
  const provenance = leer('PROVENANCE.md');
  const declaracionFreesound = /Resto de one-shots[^\n]*\n[^\n]*CC0 de Freesound/.test(provenance);

  const aceptados = [];
  const excluidos = [];
  for (const suelto of sueltos) {
    if (!existe(suelto.ruta)) { excluidos.push({ tipo: 'suelto', id: suelto.id, motivo: 'el fichero no está en disco' }); continue; }
    const archivo = path.basename(suelto.ruta);
    const conFichero = textosDeLicencia.find(({ texto }) => texto.includes(archivo));
    let licencia = '';
    let evidencia = 'fichero';
    if (conFichero) {
      licencia = `${conFichero.texto.split('\n')[0].trim()} (${conFichero.archivo})`;
    } else if (declaracionFreesound && !/^nasa-|^whale-/.test(archivo)) {
      licencia = 'CC0 1.0 declarado (Freesound) — sin ID de origen en PROVENANCE.md';
      evidencia = 'declarada';
    }
    const motivo = motivoDeExclusion(licencia);
    if (motivo) { excluidos.push({ tipo: 'suelto', id: suelto.id, licencia, motivo }); continue; }
    aceptados.push({
      ...suelto, licencia, familiaLicencia: familiaDeLicencia(licencia), evidencia,
      generos: [...(generosDe[suelto.id] || [])].sort(),
    });
  }
  return { aceptados, excluidos };
}

function construirCatalogo() {
  const bancos = bancosReales();
  const kits = kitsDeBateria();
  const sueltos = samplesDeAmbiente();
  return {
    generado: new Date().toISOString(),
    bancos: bancos.aceptados,
    kits: kits.aceptados,
    sueltos: sueltos.aceptados,
    excluidos: [...bancos.excluidos, ...kits.excluidos, ...sueltos.excluidos],
  };
}

if (require.main === module) {
  const catalogo = construirCatalogo();
  if (process.argv.includes('--resumen')) {
    const porEvidencia = (lista) => lista.reduce((cuenta, elemento) => { cuenta[elemento.evidencia] = (cuenta[elemento.evidencia] || 0) + 1; return cuenta; }, {});
    console.log(`\n  CATÁLOGO DE AUDICIÓN\n`);
    console.log(`  bancos   ${String(catalogo.bancos.length).padStart(3)}  ${JSON.stringify(porEvidencia(catalogo.bancos))}`);
    console.log(`  kits     ${String(catalogo.kits.length).padStart(3)}  ${JSON.stringify(porEvidencia(catalogo.kits))}`);
    console.log(`  sueltos  ${String(catalogo.sueltos.length).padStart(3)}  ${JSON.stringify(porEvidencia(catalogo.sueltos))}`);
    console.log(`  fuera    ${String(catalogo.excluidos.length).padStart(3)}`);
    for (const excluido of catalogo.excluidos) console.log(`     · ${excluido.tipo} ${excluido.id}: ${excluido.motivo}${excluido.licencia ? ` («${excluido.licencia.slice(0, 60)}»)` : ''}`);
    console.log('');
  } else {
    process.stdout.write(JSON.stringify(catalogo));
  }
}

module.exports = { construirCatalogo };
