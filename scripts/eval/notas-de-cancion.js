#!/usr/bin/env node
/**
 * LAS NOTAS DE CANCIÓN — ¿qué canciones te han llegado, y qué tienen en común? (2026-10-15)
 * ================================================================================================
 * El ✓/✗ de escucha.html juzga CAMBIOS; lo que se busca de verdad es que cada canción llegue y emocione,
 * y eso solo lo puede decir el oído, canción a canción. Dos sitios donde darla, UN almacén
 * (reports/monitor/nota-*.json, con la identidad de la canción: género, cara, nº y semilla de sesión):
 *   · los pulgares 👍😐👎 de Ravero (src/ui/veredictos.js) → 5 · 3 · 1, con el servidor de desarrollo detrás;
 *   · la fila «¿Te llega? 1-5» del monitor (monitor.html, o sus teclas 1-5), con más grano.
 * Esto las junta:
 *
 *   · la media y el reparto por género y por cara (con cuántas canciones: dos notas no son una tendencia);
 *   · las mejores y las peores, con el enlace para volver a oírlas y compararlas;
 *   · si una canción se puntuó varias veces, cuenta la última (pulsar otra nota la corrige).
 *
 *   npm run notas                 # todo
 *   npm run notas -- --genero=trance
 *   npm run notas -- --json       # para otras varas
 */
'use strict';

const fs = require('fs');
const path = require('path');

const CARPETA = path.join(__dirname, '..', '..', 'reports', 'monitor');
const argumentos = process.argv.slice(2);
const generoPedido = (argumentos.find((a) => a.startsWith('--genero=')) || '').split('=')[1] || null;
const comoJson = argumentos.includes('--json');

function leerNotas() {
  if (!fs.existsSync(CARPETA)) return [];
  const porCancion = new Map();
  for (const nombre of fs.readdirSync(CARPETA).filter((n) => /^nota-.*\.json$/.test(n)).sort()) {
    let valoracion;
    try { valoracion = JSON.parse(fs.readFileSync(path.join(CARPETA, nombre), 'utf8')); } catch (error) { continue; }
    const cancion = valoracion && valoracion.cancion;
    if (!cancion || !cancion.genero || !Number.isFinite(Number(valoracion.nota))) continue;
    const clave = `${cancion.genero}|${cancion.cara}|${cancion.cancion}|${cancion.semilla}`;
    porCancion.set(clave, { nota: Number(valoracion.nota), fecha: valoracion.fecha, comentario: valoracion.comentario || '', cancion });   // en orden: gana la última
  }
  return [...porCancion.values()].filter((v) => !generoPedido || v.cancion.genero === generoPedido);
}

function enlaceDe(cancion) {
  const parametros = new URLSearchParams({ g: cancion.genero });
  if (cancion.cara) parametros.set('cara', cancion.cara);
  if (cancion.semilla !== null && cancion.semilla !== undefined) parametros.set('s', String(cancion.semilla));
  if (cancion.cancion) parametros.set('n', String(cancion.cancion));
  return `index.html?${parametros}`;
}

function agrupar(notas, claveDe) {
  const grupos = new Map();
  for (const valoracion of notas) {
    const clave = claveDe(valoracion.cancion);
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(valoracion.nota);
  }
  return [...grupos].map(([clave, lista]) => ({
    clave, canciones: lista.length,
    media: Math.round((lista.reduce((a, b) => a + b, 0) / lista.length) * 10) / 10,
    reparto: [1, 2, 3, 4, 5].map((n) => lista.filter((x) => x === n).length).join('·'),
  })).sort((a, b) => b.media - a.media || b.canciones - a.canciones);
}

const notas = leerNotas();
const resumen = {
  canciones: notas.length,
  porGenero: agrupar(notas, (c) => c.genero),
  porCara: agrupar(notas, (c) => `${c.genero}:${c.cara || '—'}`),
  mejores: notas.filter((v) => v.nota >= 4).sort((a, b) => b.nota - a.nota).slice(0, 10),
  peores: notas.filter((v) => v.nota <= 2).sort((a, b) => a.nota - b.nota).slice(0, 10),
};

if (comoJson) {
  process.stdout.write(JSON.stringify(resumen, null, 2) + '\n');
} else if (!notas.length) {
  console.log('Aún no hay notas de canción. En monitor.html, «¿Te llega? 1-5» (o las teclas 1-5) mientras suena una canción.');
} else {
  const linea = (fila) => `  ${fila.clave.padEnd(28)} ${String(fila.media).padStart(4)}  (${fila.canciones} canc.; 1·2·3·4·5 = ${fila.reparto})`;
  console.log(`${notas.length} canciones puntuadas${generoPedido ? ` de ${generoPedido}` : ''}.\n\nPor género:`);
  resumen.porGenero.forEach((fila) => console.log(linea(fila)));
  console.log('\nPor cara:');
  resumen.porCara.forEach((fila) => console.log(linea(fila)));
  const cancion = (v) => `  ${v.nota}  ${v.cancion.genero}:${v.cancion.cara || '—'} nº${v.cancion.cancion} · ${v.cancion.bpm || '?'} bpm · ${v.cancion.tonica || ''} ${v.cancion.escala || ''} · ${enlaceDe(v.cancion)}${v.comentario ? ` · «${v.comentario}»` : ''}`;
  if (resumen.mejores.length) { console.log('\nTe han llegado (4-5):'); resumen.mejores.forEach((v) => console.log(cancion(v))); }
  if (resumen.peores.length) { console.log('\nNo te han llegado (1-2):'); resumen.peores.forEach((v) => console.log(cancion(v))); }
}
