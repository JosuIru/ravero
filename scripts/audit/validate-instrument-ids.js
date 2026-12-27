#!/usr/bin/env node
/**
 * GUARDIÁN DE IDS DE INSTRUMENTO (norte arquitectónico, paso 1 — lote 0).
 * ============================================================================
 * "Prohibir ids crudos en recetas": cada id de instrumento PRODUCIDO por las
 * tablas de composición (mapa género→track, recetas lead/bassBank, paletas)
 * debe resolver contra las tablas de verdad (bancos reales, aliases, presets
 * synth) — el mismo orden que window.resolveInstrumentId en runtime. Un id que
 * no resuelve = fallback silencioso a 'lead' en vivo ("suena genérico y nadie
 * sabe por qué"). Ver docs/historico/planes-cumplidos/RESOLVER-INSTRUMENTOS.md.
 *
 * Con BASELINE (mismo patrón que check:duplicates): lo legacy conocido no
 * bloquea; añadir un id crudo NUEVO sí. --update-baseline lo reescribe.
 *
 * Uso: node scripts/audit/validate-instrument-ids.js [--update-baseline] [--list]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const BASELINE_PATH = path.join(__dirname, 'instrument-ids-baseline.json');

const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// ---------- 1. Cargar las TABLAS DE VERDAD evaluando los config con stub ----------
function cargarTablas() {
  const win = {};
  const sandbox = { window: win, console: { log() {}, warn() {}, error() {} } };
  sandbox.globalThis = sandbox;
  const archivos = [
    'src/config/instruments-real.js',   // INSTRUMENT_REAL_SAMPLER_BANKS + REAL_INSTRUMENT_PRESET_ALIASES
    'src/config/music-configs.js',      // REAL_INSTRUMENT_PLAY_PRESETS
    'src/core/normalizers.js',          // normalizeRealSamplerBankKey
    'src/config/misc-configs.js',       // TRACK_INSTRUMENT_PRESET_OVERRIDES
  ];
  for (const rel of archivos) {
    try {
      vm.runInNewContext(leer(rel), sandbox, { filename: rel, timeout: 5000 });
    } catch (err) {
      console.warn(`  (aviso: ${rel} no evaluable con stub: ${err.message} — se sigue con lo cargado)`);
    }
  }
  // VALID_INSTRUMENT_PRESETS vive en app.js (4.2k líneas): extracción textual
  // del array balanceando corchetes.
  const app = leer('app.js');
  const marca = app.indexOf('VALID_INSTRUMENT_PRESETS');
  let presetsValidos = [];
  if (marca !== -1) {
    const abre = app.indexOf('[', marca);
    let profundidad = 0; let i = abre;
    for (; i < app.length; i += 1) {
      if (app[i] === '[') profundidad += 1;
      else if (app[i] === ']') { profundidad -= 1; if (profundidad === 0) { i += 1; break; } }
    }
    try { presetsValidos = JSON.parse(app.slice(abre, i).replace(/'/g, '"').replace(/,\s*\]/, ']')); } catch (_e) { /* abajo se avisa */ }
  }
  if (!presetsValidos.length) console.warn('  (aviso: VALID_INSTRUMENT_PRESETS no extraíble de app.js)');
  return { win, presetsValidos };
}

// ---------- 2. Resolución (mismo orden que window.resolveInstrumentId) ----------
function creaResolutor({ win, presetsValidos }) {
  const bancos = win.INSTRUMENT_REAL_SAMPLER_BANKS || {};
  const aliases = win.REAL_INSTRUMENT_PRESET_ALIASES || {};
  const playPresets = win.REAL_INSTRUMENT_PLAY_PRESETS || {};
  const overrides = win.TRACK_INSTRUMENT_PRESET_OVERRIDES || {};
  const normaliza = typeof win.normalizeRealSamplerBankKey === 'function' ? win.normalizeRealSamplerBankKey : (x) => x;
  return function resuelve(idCrudoRaw) {
    const idCrudo = String(idCrudoRaw || '').trim().toLowerCase();
    if (!idCrudo) return 'vacio';
    if (Object.prototype.hasOwnProperty.call(bancos, idCrudo)) return 'real-bank';
    const claveAlias = idCrudo.replace(/[\s_-]/g, '');
    const viaAlias = aliases[claveAlias] || (Object.prototype.hasOwnProperty.call(playPresets, claveAlias) ? claveAlias : '');
    if (viaAlias && (Object.prototype.hasOwnProperty.call(bancos, viaAlias)
        || Object.prototype.hasOwnProperty.call(playPresets, viaAlias))) return 'real-bank';
    const viaNormalizador = normaliza(idCrudo);
    if (viaNormalizador !== idCrudo && Object.prototype.hasOwnProperty.call(bancos, viaNormalizador)) return 'real-bank';
    if (presetsValidos.includes(idCrudo)) return 'synth-preset';
    const presetOverride = overrides[idCrudo] || '';
    if (presetOverride && presetsValidos.includes(presetOverride)) return 'synth-preset';
    if (/(bass|sub|808|theremin|sawblade|sierra|supersaw|guitar|nylon|acoustic|electric|gtr|string|violin|cello|viola|pad|brass|trumpet|trombone|sax|winds|flute|piano|keys|rhodes|wurlitzer)/.test(idCrudo)) return 'heuristica';
    return 'unknown';
  };
}

// ---------- 3. Extraer los ids PRODUCIDOS ----------
function extraerProducidos() {
  const producidos = new Map(); // id → [origen...]
  const anota = (id, origen) => {
    const clave = String(id || '').trim().toLowerCase();
    if (!clave || clave === 'none' || clave === 'auto') return;
    if (!producidos.has(clave)) producidos.set(clave, []);
    if (producidos.get(clave).length < 3) producidos.get(clave).push(origen);
  };

  // a) GENRE_TRACK_INSTRUMENTS: eval con stub (archivo de datos + helpers).
  try {
    const win = {};
    const sandbox = { window: win, console: { log() {}, warn() {}, error() {} } };
    vm.runInNewContext(leer('src/autocomposer/genre-track-instrument-map.js'), sandbox, { timeout: 5000 });
    const mapa = win.GENRE_TRACK_INSTRUMENTS || {};
    for (const [genero, pistas] of Object.entries(mapa)) {
      for (const [pista, id] of Object.entries(pistas || {})) {
        if (typeof id === 'string') anota(id, `genre-map ${genero}.${pista}`);
        else if (Array.isArray(id)) id.forEach((x) => anota(x, `genre-map ${genero}.${pista}`));
      }
    }
  } catch (err) {
    console.warn(`  (aviso: genre-track-instrument-map no evaluable: ${err.message})`);
  }

  // b) Recetas: lead:'x' / bassBank:'x' (regex textual — los campos de receta
  //    son literales de string simples).
  const reroll = leer('src/autocomposer/reroll-song-variation.js');
  for (const patron of [/\blead:\s*'([^']+)'/g, /\bbassBank:\s*'([^']+)'/g]) {
    let hit;
    while ((hit = patron.exec(reroll)) !== null) anota(hit[1], 'receta reroll-song-variation');
  }

  // c) GENRE_LEAD_PALETTE: arrays de strings dentro del bloque.
  const marcaPaleta = reroll.indexOf('GENRE_LEAD_PALETTE');
  if (marcaPaleta !== -1) {
    const abre = reroll.indexOf('{', marcaPaleta);
    let profundidad = 0; let i = abre;
    for (; i < reroll.length; i += 1) {
      if (reroll[i] === '{') profundidad += 1;
      else if (reroll[i] === '}') { profundidad -= 1; if (profundidad === 0) { i += 1; break; } }
    }
    // Solo los VALORES (strings dentro de arrays), sin comentarios: las claves
    // del objeto son géneros, no instrumentos, y los comentarios cuelan palabras.
    const bloque = reroll.slice(abre, i)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*/g, '');
    let arr; const patronArray = /\[([^\]]*)\]/g;
    while ((arr = patronArray.exec(bloque)) !== null) {
      let hit; const patronString = /["']([a-z0-9-]{2,})["']/g;
      while ((hit = patronString.exec(arr[1])) !== null) anota(hit[1], 'GENRE_LEAD_PALETTE');
    }
  }
  return producidos;
}

// ---------- 4. Veredicto con baseline ----------
(function main() {
  const tablas = cargarTablas();
  const resuelve = creaResolutor(tablas);
  const producidos = extraerProducidos();

  const crudos = [];
  for (const [id, origenes] of producidos.entries()) {
    if (resuelve(id) === 'unknown') crudos.push({ id, origenes });
  }
  crudos.sort((a, b) => a.id.localeCompare(b.id));

  if (process.argv.includes('--list')) {
    console.log(`ids producidos: ${producidos.size}; crudos (no resuelven): ${crudos.length}`);
    for (const c of crudos) console.log(`  ✗ ${c.id}  ←  ${c.origenes.join(' | ')}`);
    return;
  }

  const baseline = fs.existsSync(BASELINE_PATH)
    ? JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'))
    : null;

  if (process.argv.includes('--update-baseline') || !baseline) {
    fs.writeFileSync(BASELINE_PATH, JSON.stringify({ ids: crudos.map((c) => c.id) }, null, 2) + '\n');
    console.log(`✓ Baseline de ids crudos escrita: ${crudos.length} conocido(s).`);
    if (crudos.length) crudos.forEach((c) => console.log(`    (legacy) ${c.id} ← ${c.origenes[0]}`));
    return;
  }

  const conocidos = new Set(baseline.ids || []);
  const nuevos = crudos.filter((c) => !conocidos.has(c.id));
  if (nuevos.length) {
    console.error(`✗ ${nuevos.length} id(s) de instrumento CRUDO(s) nuevo(s) (no resuelven a banco/alias/preset):`);
    for (const c of nuevos) console.error(`    ${c.id}  ←  ${c.origenes.join(' | ')}`);
    console.error('  Usa una clave de INSTRUMENT_REAL_SAMPLER_BANKS, un alias de REAL_INSTRUMENT_PRESET_ALIASES o un preset de VALID_INSTRUMENT_PRESETS.');
    process.exitCode = 1;
  } else {
    const curados = [...conocidos].filter((id) => !crudos.some((c) => c.id === id));
    console.log(`✓ Sin ids de instrumento crudos nuevos (${conocidos.size} en baseline${curados.length ? `, ${curados.length} ya curable(s) del baseline` : ''}).`);
  }
})();
