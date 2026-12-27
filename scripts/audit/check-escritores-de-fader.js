#!/usr/bin/env node
/**
 * GUARDIÁN: ¿QUIÉN PISA EL FADER DEL USUARIO?
 * ============================================================================
 * El sistema tiene un contrato: cuando el usuario mueve un fader, `isChannelVolumeUserHeld`
 * lo protege durante 240 s y NINGÚN gobernador automático debe escribir encima. Pero el
 * contrato solo lo cumple quien lo consulta, y basta un escritor nuevo que lo ignore para
 * reproducir el síntoma entero.
 *
 * Cazado a oído (2026-08-30): "se oye muy poco, me obliga a subirlo a mano, y entonces se
 * sube de golpe y molesta un montón". Eran CINCO escritores saltándose el contrato — la
 * siembra de mezcla (que además escribía `channel.volume` a pelo, sin pasar por
 * setChannelVolume, saltándose también el limitador de pendiente) y las dinámicas de
 * sección de flamenco, balcánica, árabe y órbita. Medido: el fader puesto en 0,90 volvía a
 * 0,64 en 50 segundos.
 *
 * Este guardián lista todo archivo que escriba volumen de canal y no consulte el contrato.
 * Con baseline, porque hay escritores que DEBEN escribir: la UI, la automatización y el
 * mixer son el usuario mismo.
 *
 * Uso: node scripts/audit/check-escritores-de-fader.js [--update-baseline] [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'escritores-de-fader-baseline.json');
const ACTUALIZAR = process.argv.includes('--update-baseline');
const VERBOSE = process.argv.includes('--verbose');

function listarJs(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) listarJs(p, acc);
    else if (e.name.endsWith('.js')) acc.push(p);
  }
  return acc;
}

const hallazgos = [];
const detalle = [];
for (const fichero of listarJs(path.join(RAIZ, 'src'))) {
  const texto = fs.readFileSync(fichero, 'utf8');
  const relativo = path.relative(RAIZ, fichero);
  const directas = (texto.match(/channels?\s*(?:\?\.)?\[[^\]]+\]\s*\.volume\s*=(?!=)/g) || []).length
    + (texto.match(/\bchannel\.volume\s*=(?!=)/g) || []).length;
  const llamadas = (texto.match(/\bsetChannelVolume\s*\(/g) || []).length;
  if (!directas && !llamadas) continue;
  // ¿Consulta el contrato DE VERDAD? (2026-08-30) La primera versión miraba
  // `texto.includes('isChannelVolumeUserHeld')` y daba por bueno cualquier archivo que
  // MENCIONARA el nombre — incluido un comentario. El control negativo lo destapó:
  // reinyecté el bug en la siembra dejando su comentario y el guardián dio verde. Ahora se
  // exige una LLAMADA real (con paréntesis) fuera de comentarios.
  const sinComentarios = texto
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
  if (/isChannelVolumeUserHeld\s*\(/.test(sinComentarios)
      || /userTouched\s*[:)]/.test(sinComentarios)) continue;
  hallazgos.push(relativo);
  detalle.push({ relativo, directas, llamadas });
}

hallazgos.sort();

if (VERBOSE) {
  console.log(`\n  ESCRITORES DE VOLUMEN QUE NO CONSULTAN EL CONTRATO (${detalle.length}):`);
  for (const d of detalle) console.log(`    ${d.relativo.padEnd(50)} directas=${d.directas} llamadas=${d.llamadas}`);
  console.log('');
}

let baseline = [];
if (fs.existsSync(RUTA_BASELINE)) {
  try { baseline = JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')).conocidos || []; } catch (e) { baseline = []; }
}

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Archivos que escriben volumen de canal sin consultar isChannelVolumeUserHeld. '
      + 'Los conocidos son legitimos: la UI, la automatizacion y el mixer SON el usuario, y '
      + 'sync-genre-instruments silencia un track manual al cambiar de genero. Un archivo '
      + 'NUEVO en esta lista pisara el fader del usuario cada vez que lo mueva.',
    conocidos: hallazgos,
  }, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${hallazgos.length} escritores sin contrato.`);
  process.exit(0);
}

const conocidos = new Set(baseline);
const nuevos = hallazgos.filter((h) => !conocidos.has(h));

if (nuevos.length) {
  console.log(`\n  ✗ ${nuevos.length} escritor(es) NUEVO(s) de volumen que ignoran el fader del usuario:`);
  for (const h of nuevos) console.log(`      ${h}`);
  console.log('\n  El usuario subirá ese fader y este código se lo bajará al compás siguiente.');
  console.log('  Añade el guard antes de escribir:');
  console.log('    if (typeof window.isChannelVolumeUserHeld === "function"');
  console.log('        && window.isChannelVolumeUserHeld(trackId)) return;   // o continue\n');
  process.exit(1);
}

console.log(`  ✓ Ningún escritor nuevo pisa el fader del usuario (${hallazgos.length} conocidos).`);
