#!/usr/bin/env node
/**
 * REFERENCIAS PENDIENTES — qué dice el oído del usuario que el motor todavía no hace.
 * ======================================================================================
 * `referencias-sonido.html` deja las marcas del usuario (★ es el sonido, ✓ vale, ✗ aquí no) en
 * docs/referencias-sonido/referencias-por-genero.json. Un fichero que hay que acordarse de leer
 * se deja de leer: esto lo convierte en una LISTA DE TAREAS contra las tablas reales del motor.
 *
 * Para cada marca mira por dónde puede llegar ese sonido a esa pista de ese género —el mapa
 * (getGenreTrackInstrument), el sorteo de acompañamiento (GENRE_ACCOMP_PALETTE), la paleta de
 * solista (GENRE_LEAD_PALETTE) y las caras (RecetasYPaletas.RECIPE_FAMILIES)— y dice:
 *
 *   ALTA   ✗ que sigue pudiendo sonar ahí (y por qué vía, con archivo:línea para quitarlo)
 *          ★ que no puede sonar ahí (no está en ninguna vía)
 *   MEDIA  ★ que solo llega por sorteo o por una cara, no como sonido principal
 *          ✓ que no puede sonar ahí: candidato a entrar en el sorteo
 *          kits: ✗ a un kit que el género usa, ★ a uno que no usa
 *   INFO   notas sin marca, retoques (dirección de timbre), y marcas cuyo "sonaba hoy" ya no es
 *          lo que da el mapa (la tabla cambió después de marcar: relee la marca antes de actuar)
 *   HECHO  lo que ya coincide (✗ fuera, ★ principal)
 *
 * No toca nada: dice qué y dónde. Decidir sigue siendo del oído (y de quien escribe las tablas).
 *
 * Uso: node scripts/audit/referencias-pendientes.js [--json] [--genero=techno] [--referencias=<ruta>]
 *      (npm run referencias:pendientes). El servidor de desarrollo lo sirve a la mesa en
 *      /__dev/referencias-pendientes.json.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { construirCatalogo } = require('./catalogo-audicion');

const RAIZ = path.resolve(__dirname, '..', '..');
const leer = (relativa) => fs.readFileSync(path.join(RAIZ, relativa), 'utf8');
// --referencias=<ruta> lee otro fichero (pruebas con marcas de mentira sin tocar las del usuario).
const RUTA_REFERENCIAS = (process.argv.find((argumento) => argumento.startsWith('--referencias=')) || '').split('=')[1]
  || 'docs/referencias-sonido/referencias-por-genero.json';
const COMO_JSON = process.argv.includes('--json');
const GENERO_PEDIDO = (process.argv.find((argumento) => argumento.startsWith('--genero=')) || '').split('=')[1] || null;

// Las mismas tablas que carga check:instrumentos (scripts/validate/instrumentos.js), que ya
// demostró que corren en un sandbox sin navegador.
const ARCHIVOS_DEL_MOTOR = [
  'src/config/instruments-real.js', 'src/instruments/sampler-banks.js', 'src/config/instrument-sampler-banks.js',
  'src/autodj/composer-track-blueprints.js', 'src/autocomposer/genre-track-instrument-map.js', 'src/autocomposer/accomp-reroll.js',
  'src/core/normalizers.js', 'src/core/auto-composer-config.js', 'src/config/auto-composer-advanced.js',
  'src/autocomposer/hard-family-variants-data.js', 'src/autocomposer/recetas-y-paletas-data.js',
  'src/autocomposer/reroll-song-variation.js', 'src/config/fichas-de-instrumento.js',
];

function cargarMotor() {
  const sandbox = {
    console: { log() {}, warn() {}, error() {} }, DEBUG_LOGGING: false, state: {},
    document: { getElementById: () => null, addEventListener() {}, querySelector: () => null },
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const relativa of ARCHIVOS_DEL_MOTOR) vm.runInContext(leer(relativa), sandbox, { filename: relativa });
  return sandbox;
}

// ── Dónde tocar: archivo:línea de la fila de un género dentro de una tabla ──────
const cacheDeLineas = new Map();
function lineasDe(relativa) {
  if (!cacheDeLineas.has(relativa)) cacheDeLineas.set(relativa, leer(relativa).split('\n'));
  return cacheDeLineas.get(relativa);
}
/** Primera línea que casa `patronFila` después de la que casa `patronTabla`. */
function lineaEnTabla(relativa, patronTabla, patronFila) {
  const lineas = lineasDe(relativa);
  const inicio = lineas.findIndex((linea) => patronTabla.test(linea));
  if (inicio < 0) return relativa;
  for (let indice = inicio; indice < lineas.length; indice += 1) if (patronFila.test(lineas[indice])) return `${relativa}:${indice + 1}`;
  return `${relativa}:${inicio + 1}`;
}
const escapar = (texto) => String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const filaDeGenero = (genero) => new RegExp(`^\\s+['"]?${escapar(genero)}['"]?\\s*:\\s*\\{`);

function dondeEsta(via, genero) {
  if (via === 'mapa') return lineaEnTabla('src/autocomposer/genre-track-instrument-map.js', /GENRE_TRACK_INSTRUMENTS\s*=\s*\{/, filaDeGenero(genero));
  if (via === 'sorteo') return lineaEnTabla('src/autocomposer/accomp-reroll.js', /GENRE_ACCOMP_PALETTE\s*=\s*\{/, filaDeGenero(genero));
  if (via === 'paleta') return lineaEnTabla('src/autocomposer/recetas-y-paletas-data.js', /GENRE_LEAD_PALETTE\s*=\s*\{/, new RegExp(`^\\s+${escapar(genero)}\\s*:`));
  if (via.startsWith('cara ')) return lineaEnTabla('src/autocomposer/recetas-y-paletas-data.js', /RECIPE_FAMILIES\s*=\s*\{/, new RegExp(`name:\\s*'${escapar(via.slice(5))}'`));
  return '';
}

/** Dónde AÑADIR un sonido que hoy no llega: la fila del género en el sorteo (o en la paleta de solista). */
function dondeAnadir(genero, pista) {
  const via = /^(lead|instrument|melody)$/.test(pista) ? 'paleta' : 'sorteo';
  return [{ via: 'añadir en ' + via, donde: dondeEsta(via, genero) }];
}

// Qué conjunto de real-drum-samples.js decide qué géneros usan cada kit.
const CONJUNTO_DE_KIT = {
  'drumkit-rock': 'ROCK_KIT_GENRES', 'drumkit-brush': 'BRUSH_KIT_GENRES',
  'drumkit-industrial': 'INDUSTRIAL_KIT_GENRES', 'drumkit-club': 'CLUB_KIT_GENRES',
};
function dondeKit(kitId) {
  const archivo = 'src/audio/real-drum-samples.js';
  const conjunto = CONJUNTO_DE_KIT[kitId];
  if (conjunto) return lineaEnTabla(archivo, new RegExp(`const ${conjunto} = new Set`), new RegExp(`const ${conjunto} = new Set`));
  if (kitId === 'drumkit') return archivo + ' (kit por defecto: el resto de géneros de banda)';
  return lineaEnTabla(archivo, /KITS_MODALES|GENERO_A_KIT_MODAL|drumkit-flamenco/, new RegExp(`ready-lite/${escapar(kitId)}"`));
}

// ── Por qué vías puede sonar un sonido en una pista de un género ─────────────────
function viasDe(motor, genero, pista) {
  const vias = new Map();   // sonidoId → [vía]
  const anadir = (sonidoId, via) => {
    if (!sonidoId || sonidoId === 'none' || typeof sonidoId !== 'string') return;
    if (!vias.has(sonidoId)) vias.set(sonidoId, []);
    vias.get(sonidoId).push(via);
  };
  let principal = null;
  try { principal = motor.getGenreTrackInstrument(genero, pista); } catch (_error) { /* pista sin mapa */ }
  anadir(principal, 'mapa');
  for (const sonidoId of ((motor.GENRE_ACCOMP_PALETTE || {})[genero] || {})[pista] || []) anadir(sonidoId, 'sorteo');
  const recetas = motor.RecetasYPaletas || {};
  const esVozDeArriba = /^(lead|instrument|melody)$/.test(pista);
  if (esVozDeArriba) for (const sonidoId of (recetas.GENRE_LEAD_PALETTE || {})[genero] || []) anadir(sonidoId, 'paleta');
  const caras = ((recetas.RECIPE_FAMILIES || {})[(recetas.GENRE_RECIPE_FAMILY || {})[genero]] || []);
  for (const cara of caras) {
    if (!cara || !cara.name) continue;
    if (cara.bancos && cara.bancos[pista]) anadir(cara.bancos[pista], 'cara ' + cara.name);
    if (esVozDeArriba && cara.lead) anadir(cara.lead, 'cara ' + cara.name);
    if (/^bass/.test(pista) && cara.bassBank) anadir(cara.bassBank, 'cara ' + cara.name);
  }
  return { principal, vias };
}

const SIMBOLO = { este: '★', si: '✓', no: '✗' };

function construirInforme() {
  const referencias = JSON.parse(fs.readFileSync(path.resolve(RAIZ, RUTA_REFERENCIAS), 'utf8'));
  const motor = cargarMotor();
  const catalogo = construirCatalogo();
  const tareas = [];
  const anadirTarea = (tarea) => tareas.push(tarea);

  for (const [genero, delGenero] of Object.entries(referencias.generos || {})) {
    if (GENERO_PEDIDO && genero !== GENERO_PEDIDO) continue;
    if (delGenero.nota) anadirTarea({ prioridad: 'INFO', genero, que: `nota del género: «${delGenero.nota}»` });

    for (const [pista, deLaPista] of Object.entries(delGenero.pistas || {})) {
      const { principal, vias } = viasDe(motor, genero, pista);
      if (deLaPista.sonabaHoy && principal && deLaPista.sonabaHoy !== principal) {
        anadirTarea({ prioridad: 'INFO', genero, pista, que: `al marcar sonaba «${deLaPista.sonabaHoy}» y hoy el mapa da «${principal}»: la tabla cambió, relee estas marcas` });
      }
      for (const [sonidoId, registro] of Object.entries(deLaPista.marcas || {})) {
        const viasDelSonido = vias.get(sonidoId) || [];
        const donde = viasDelSonido.map((via) => ({ via, donde: dondeEsta(via, genero) }));
        const base = {
          genero, pista, sonido: sonidoId, marca: registro.marca || null, nota: registro.nota || '',
          retoque: registro.retoque || null, contexto: registro.contexto || null, origen: registro.origen || [], vias: donde,
        };
        const conRetoque = registro.retoque ? ` (con retoque: ${Object.entries(registro.retoque).map(([clave, valor]) => `${clave} ${valor}`).join(', ')})` : '';
        if (!registro.marca) {
          if (registro.nota) anadirTarea({ ...base, prioridad: 'INFO', que: `nota sin marca sobre «${sonidoId}»: «${registro.nota}»` });
          continue;
        }
        if (registro.marca === 'no') {
          if (viasDelSonido.length) anadirTarea({ ...base, prioridad: 'ALTA', que: `✗ «${sonidoId}» sigue pudiendo sonar aquí — quitarlo de: ${viasDelSonido.join(', ')}` });
          else anadirTarea({ ...base, prioridad: 'HECHO', que: `✗ «${sonidoId}» ya no puede sonar aquí` });
        } else if (registro.marca === 'este') {
          if (!viasDelSonido.length) anadirTarea({ ...base, vias: [{ via: 'poner de principal', donde: dondeEsta('mapa', genero) }, ...dondeAnadir(genero, pista)], prioridad: 'ALTA', que: `★ «${sonidoId}» es EL sonido y no puede sonar aquí — añadirlo (mapa o sorteo)${conRetoque}` });
          else if (!viasDelSonido.includes('mapa')) anadirTarea({ ...base, prioridad: 'MEDIA', que: `★ «${sonidoId}» solo llega por ${viasDelSonido.join(', ')}; el principal es «${principal}»${conRetoque}` });
          else anadirTarea({ ...base, prioridad: registro.retoque ? 'INFO' : 'HECHO', que: `★ «${sonidoId}» ya es el principal${conRetoque ? ' — falta llevar el retoque al timbre' + conRetoque : ''}` });
        } else if (registro.marca === 'si') {
          if (!viasDelSonido.length) anadirTarea({ ...base, vias: dondeAnadir(genero, pista), prioridad: 'MEDIA', que: `✓ «${sonidoId}» vale aquí y no puede sonar — candidato al sorteo${conRetoque}` });
          else anadirTarea({ ...base, prioridad: 'HECHO', que: `✓ «${sonidoId}» ya puede sonar (${viasDelSonido.join(', ')})` });
        }
        if (registro.nota && registro.marca) anadirTarea({ ...base, prioridad: 'INFO', que: `${SIMBOLO[registro.marca]} «${sonidoId}», nota: «${registro.nota}»` });
      }
    }

    for (const [kitId, registro] of Object.entries(delGenero.kits || {})) {
      if (!registro.marca) continue;
      const kit = catalogo.kits.find((candidato) => candidato.id === kitId);
      const loUsa = Boolean(kit && kit.generos.includes(genero));
      const base = { genero, pista: 'batería', sonido: kitId, marca: registro.marca, nota: registro.nota || '', contexto: registro.contexto || null, vias: [{ via: 'kit', donde: dondeKit(kitId) }] };
      if (registro.marca === 'no' && loUsa) anadirTarea({ ...base, prioridad: 'MEDIA', que: `✗ kit «${kitId}» y el género lo usa — sacarlo de su conjunto` });
      else if (registro.marca === 'este' && !loUsa) anadirTarea({ ...base, prioridad: 'MEDIA', que: `★ kit «${kitId}» es el sonido y el género no lo usa (usa: ${catalogo.kits.filter((candidato) => candidato.generos.includes(genero)).map((candidato) => candidato.id).join(', ') || 'batería sintética'})` });
      else if (registro.marca === 'si' && !loUsa) anadirTarea({ ...base, prioridad: 'INFO', que: `✓ kit «${kitId}» valdría y el género no lo usa: candidato` });
      else anadirTarea({ ...base, prioridad: 'HECHO', que: `${SIMBOLO[registro.marca]} kit «${kitId}»: ya coincide` });
    }

    for (const [sueltoId, registro] of Object.entries(delGenero.sueltos || {})) {
      if (!registro.marca) continue;
      const suelto = catalogo.sueltos.find((candidato) => candidato.id === sueltoId);
      const loUsa = Boolean(suelto && suelto.generos.includes(genero));
      const base = { genero, pista: 'ambiente', sonido: sueltoId, marca: registro.marca, nota: registro.nota || '', contexto: registro.contexto || null, vias: [{ via: 'ambiente', donde: 'src/audio/atmosphere-layer.js' }] };
      if (registro.marca === 'no' && loUsa) anadirTarea({ ...base, prioridad: 'MEDIA', que: `✗ «${sueltoId}» y el género lo usa — sacarlo de GENRE_ATMOSPHERE.${genero}` });
      else if (registro.marca !== 'no' && !loUsa) anadirTarea({ ...base, prioridad: registro.marca === 'este' ? 'MEDIA' : 'INFO', que: `${SIMBOLO[registro.marca]} «${sueltoId}» y el género no lo usa — candidato a GENRE_ATMOSPHERE.${genero}` });
      else anadirTarea({ ...base, prioridad: 'HECHO', que: `${SIMBOLO[registro.marca]} «${sueltoId}»: ya coincide` });
    }
  }

  const ORDEN = { ALTA: 0, MEDIA: 1, INFO: 2, HECHO: 3 };
  tareas.sort((a, b) => ORDEN[a.prioridad] - ORDEN[b.prioridad] || a.genero.localeCompare(b.genero) || String(a.pista || '').localeCompare(String(b.pista || '')));
  const recuento = { ALTA: 0, MEDIA: 0, INFO: 0, HECHO: 0 };
  for (const tarea of tareas) recuento[tarea.prioridad] += 1;
  return { actualizadoReferencias: referencias.actualizado, recuento, tareas };
}

if (require.main === module) {
  if (!fs.existsSync(path.resolve(RAIZ, RUTA_REFERENCIAS))) {
    console.log(`\n  Aún no hay referencias (${RUTA_REFERENCIAS}). Márcalas en referencias-sonido.html.\n`);
    process.exit(0);
  }
  const informe = construirInforme();
  if (COMO_JSON) {
    process.stdout.write(JSON.stringify(informe));
  } else {
    console.log(`\n  REFERENCIAS PENDIENTES · marcas del ${informe.actualizadoReferencias || '¿?'}`);
    console.log(`  alta ${informe.recuento.ALTA} · media ${informe.recuento.MEDIA} · info ${informe.recuento.INFO} · hecho ${informe.recuento.HECHO}\n`);
    let prioridadActual = null;
    for (const tarea of informe.tareas) {
      if (tarea.prioridad !== prioridadActual) { prioridadActual = tarea.prioridad; console.log(`  ── ${prioridadActual} ──`); }
      console.log(`  ${tarea.genero}${tarea.pista ? ' · ' + tarea.pista : ''}: ${tarea.que}`);
      if (tarea.prioridad !== 'HECHO') for (const { via, donde } of tarea.vias || []) if (donde) console.log(`      ${via.padEnd(18)} ${donde}`);
    }
    console.log('');
  }
}

module.exports = { construirInforme, cargarMotor, viasDe };
