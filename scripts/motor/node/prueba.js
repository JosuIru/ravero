#!/usr/bin/env node
/**
 * PRUEBA DEL PAQUETE `ravero-motor` (`npm test`), 2026-09-18.
 *
 * Lo que un usuario externo puede correr sin Chrome, sin bancos y sin el repo: componer tres
 * géneros con semilla fija y comparar la HUELLA (hash de los clips y sus notas) contra
 * `huellas-esperadas.json`. Si cambia, o el motor compone distinto —y entonces toca subir la
 * versión MENOR, que es el contrato de "misma semilla, misma canción"— o algo del entorno falta.
 * Regenerar a conciencia: `node scripts/motor/node/prueba.js --update`.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { componerPiezas } = require('./taller.js');

const CASOS = [
  { genero: 'house', semilla: 20260709, compases: 16 },
  { genero: 'celtic', semilla: 7, compases: 12 },
  { genero: 'hardtechno', semilla: 3, compases: 12 },
];
const RUTA_ESPERADAS = path.join(__dirname, 'huellas-esperadas.json');
const ACTUALIZAR = process.argv.includes('--update');

(async () => {
  // Un proceso por caso (taller): en el mismo proceso la segunda canción heredaría el plan de la primera.
  const piezas = await componerPiezas(CASOS, { paralelo: CASOS.length });
  const obtenidas = {};
  piezas.forEach(({ cancion }, indice) => {
    const caso = CASOS[indice];
    obtenidas[`${caso.genero}/${caso.semilla}/${caso.compases}`] = {
      huella: cancion.huella.hash, clips: cancion.huella.clips, notas: cancion.huella.notas,
      tempo: cancion.tempo, cara: cancion.cara, version: cancion.version,
    };
  });
  if (ACTUALIZAR) {
    fs.writeFileSync(RUTA_ESPERADAS, JSON.stringify(obtenidas, null, 1) + '\n');
    console.log(`Huellas esperadas actualizadas (${Object.keys(obtenidas).length} casos).`);
    process.exit(0);
  }
  if (!fs.existsSync(RUTA_ESPERADAS)) {
    console.error('No hay huellas esperadas. Créalas con: node scripts/motor/node/prueba.js --update');
    process.exit(2);
  }
  const esperadas = JSON.parse(fs.readFileSync(RUTA_ESPERADAS, 'utf8'));
  const fallos = [];
  for (const [clave, obtenida] of Object.entries(obtenidas)) {
    const esperada = esperadas[clave];
    if (!esperada) { fallos.push(`${clave}: caso nuevo, sin referencia`); continue; }
    if (esperada.huella !== obtenida.huella || esperada.notas !== obtenida.notas) {
      fallos.push(`${clave}: esperado ${esperada.huella} (${esperada.notas} notas), obtenido ${obtenida.huella} (${obtenida.notas})`);
    }
  }
  if (fallos.length) {
    console.error(`✗ El motor compone distinto en ${fallos.length}/${CASOS.length} casos:`);
    for (const fallo of fallos) console.error(`    ${fallo}`);
    console.error('  Si el cambio es intencionado: sube la MENOR en src/motor/motor.js y regenera con --update.');
    process.exit(1);
  }
  console.log(`✓ El motor compone lo mismo en ${CASOS.length}/${CASOS.length} casos (versión ${Object.values(obtenidas)[0].version}).`);
  process.exit(0);
})().catch((error) => { console.error('✗', error && error.stack ? error.stack.split('\n').slice(0, 3).join(' | ') : error); process.exit(1); });
