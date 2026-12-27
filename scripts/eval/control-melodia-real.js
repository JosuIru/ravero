#!/usr/bin/env node
/**
 * CONTROL — el juez de melodía contra melodías REALES (2026-11-21).
 * ============================================================================
 * ¿El lector `melodia` (SALTARINA, FRASE-SIN-REPOSO, SALTOS-SIN-COMPENSAR) suspende a la música de verdad?
 * Es el control negativo del juez: si una melodía real sale con defecto, el defecto es del listón, no de
 * Ravero. Pasa el lector, tal cual, sobre las melodías de 909 canciones de pop (POP909, scripts/lib/corpus-pop909.js),
 * el soprano de los corales de Bach (las dos, melodía cantada) y sobre las
 * melodías de baile de thesession y Nottingham (reels, jigs, hornpipes, polkas, marchas, valses), con el
 * listón que el lector aplicaría a cada una (`listonDe`: cantada o baile instrumental).
 *
 * Falla (sale con 1) si con su listón más del 15 % de las piezas reales de un grupo sale acusada de algo.
 * El 21-11, antes de calibrar, los reels reales salían SALTARINA en el 39 % y SIN-REPOSO en el 59 %, y el pop real
 * SALTOS-SIN-COMPENSAR en el 28 %.
 *
 * Uso: node scripts/eval/control-melodia-real.js            (tabla por familia y el veredicto)
 *      node scripts/eval/control-melodia-real.js --sin-perfil  (todo con el listón de melodía cantada)
 */
'use strict';
const path = require('path');
const repo = path.resolve(__dirname, '..', '..');
const lector = require(path.join(repo, 'scripts/eval/lectores/melodia.js'));
const pop909 = require(path.join(repo, 'scripts/lib/corpus-pop909.js'));
const SIN_PERFIL = process.argv.includes('--sin-perfil');
const TOPE_DE_FALSOS = 0.15;
const PIEZAS_POR_TIPO = 300;

const reales = require(path.join(repo, 'scripts/lib/corpus-melodias-reales.js'));
// con --sin-perfil se juzga como un género cualquiera (listón de melodía cantada)
const grabacionDe = (notas, genero, cara) => (SIN_PERFIL ? reales.grabacionDe(notas, 'pop', 'radio') : reales.grabacionDe(notas, genero, cara));

const resultadosPorFamilia = {};
function juzgar(grupo, familia, notas, genero, cara) {
  const grabacion = grabacionDe(notas, genero, cara);
  const medida = lector.medir(grabacion);
  if (!medida || medida.insuficiente || medida.noCanta) return;
  const clases = lector.leer(grabacion).filter((hallazgo) => !hallazgo.informativo && hallazgo.clase !== 'MELODIA-PLANA').map((hallazgo) => hallazgo.clase);
  const datos = resultadosPorFamilia[familia] || (resultadosPorFamilia[familia] = { grupo, piezas: 0, acusadas: 0, clases: {} });
  datos.piezas += 1;
  if (clases.length) datos.acusadas += 1;
  for (const clase of clases) datos.clases[clase] = (datos.clases[clase] || 0) + 1;
}

// thesession y Nottingham (hasta PIEZAS_POR_TIPO por tipo de baile) y el soprano de los corales de Bach: scripts/lib/corpus-melodias-reales.js
for (const pieza of reales.bailes({ piezasPorTipo: PIEZAS_POR_TIPO })) juzgar('baile', pieza.familia, pieza.notas, 'celtic', pieza.cara);
for (const pieza of reales.corales()) juzgar('cantada', pieza.familia, pieza.notas, 'classical', pieza.cara);

// POP909: la melodía cantada (pista MELODY), con la escala que el corpus le pone (ver su cabecera)
if (!pop909.disponible()) console.log('(sin POP909: git clone --depth 1 https://github.com/music-x-lab/POP909-Dataset data-raw/pop909/repo)');
for (const indice of pop909.indices()) {
  let grabacion;
  try { grabacion = pop909.grabacion(indice); } catch (error) { continue; }
  if (!grabacion) continue;
  if (SIN_PERFIL) { grabacion.genero = 'pop'; grabacion.cara = 'radio'; }
  const medida = lector.medir(grabacion);
  if (!medida || medida.insuficiente || medida.noCanta) continue;
  const clases = lector.leer(grabacion).filter((hallazgo) => !hallazgo.informativo && hallazgo.clase !== 'MELODIA-PLANA' && hallazgo.clase !== 'CUMBRE-PLANA').map((hallazgo) => hallazgo.clase);
  const datos = resultadosPorFamilia['pop909:melodia'] || (resultadosPorFamilia['pop909:melodia'] = { grupo: 'cantada', piezas: 0, acusadas: 0, clases: {} });
  datos.piezas += 1;
  if (clases.length) datos.acusadas += 1;
  for (const clase of clases) datos.clases[clase] = (datos.clases[clase] || 0) + 1;
}

const porcentaje = (parte, total) => `${Math.round(100 * parte / Math.max(1, total))} %`.padStart(5);
console.log(`listón: ${SIN_PERFIL ? 'el de melodía cantada para todo (--sin-perfil)' : 'el de cada perfil (listonDe)'}\n`);
console.log('familia                  piezas  acusadas  SALTARINA  SIN-REPOSO  SIN-COMPENSAR');
const porGrupo = {};
for (const [familia, datos] of Object.entries(resultadosPorFamilia).sort()) {
  const grupo = porGrupo[datos.grupo] || (porGrupo[datos.grupo] = { piezas: 0, acusadas: 0 });
  grupo.piezas += datos.piezas; grupo.acusadas += datos.acusadas;
  console.log(`${familia.padEnd(24)} ${String(datos.piezas).padStart(6)}    ${porcentaje(datos.acusadas, datos.piezas)}     ${porcentaje(datos.clases.SALTARINA || 0, datos.piezas)}      ${porcentaje(datos.clases['FRASE-SIN-REPOSO'] || 0, datos.piezas)}        ${porcentaje(datos.clases['SALTOS-SIN-COMPENSAR'] || 0, datos.piezas)}`);
}
let falla = false;
console.log('');
for (const [nombre, grupo] of Object.entries(porGrupo)) {
  const proporcion = grupo.acusadas / grupo.piezas;
  if (proporcion > TOPE_DE_FALSOS) falla = true;
  console.log(`${proporcion > TOPE_DE_FALSOS ? '✗' : '✓'} ${nombre}: ${porcentaje(grupo.acusadas, grupo.piezas).trim()} de ${grupo.piezas} melodías reales acusadas (tope ${Math.round(100 * TOPE_DE_FALSOS)} %)`);
}
process.exit(falla ? 1 : 0);
