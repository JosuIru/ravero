#!/usr/bin/env node
/**
 * OÍDO · REGISTRO — ¿esto ya lo medí? ¿qué daba antes de este cambio?
 * ============================================================================
 * Lee reportes/oido/registro.jsonl (lo escriben las herramientas vía comun.js) y lista las
 * mediciones, marcando las hechas sobre el código ACTUAL. Sin navegador, instantáneo.
 *
 * Uso: npm run oido:registro [-- --genero=techno] [--ultimas=15] [--detalle]
 */
'use strict';
const { leerRegistro, huellaDelCodigo } = require('./comun');

const valorDeArgumento = (nombre, porDefecto) => {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const GENERO = valorDeArgumento('genero', '');
const ULTIMAS = Math.max(1, Number(valorDeArgumento('ultimas', '15')) || 15);
const DETALLE = process.argv.includes('--detalle');

const codigoActual = huellaDelCodigo();
const entradas = leerRegistro().filter((entrada) => !GENERO || entrada.argumentos.some((argumento) => argumento === `--genero=${GENERO}` || argumento.startsWith(`--generos=`) && argumento.includes(GENERO)));
if (!entradas.length) { console.log('Registro vacío para esa búsqueda.'); process.exit(0); }
console.log(`REGISTRO DE MEDICIONES (código actual ${codigoActual}; ● = medido sobre este mismo código)\n`);
for (const entrada of entradas.slice(-ULTIMAS)) {
  const marca = entrada.codigo === codigoActual ? '●' : '○';
  const argumentos = entrada.argumentos.filter((argumento) => !/^--(json)$/.test(argumento)).join(' ');
  console.log(`${marca} ${entrada.fecha.slice(0, 16).replace('T', ' ')} · ${entrada.herramienta} · commit ${entrada.commit}\n    ${argumentos}`);
  const informes = entrada.resultado && entrada.resultado.informes;
  if (!Array.isArray(informes)) continue;
  for (const [rama, informe] of informes) {
    if (!informe) continue;
    const pistas = Object.entries(informe.porPista || {}).sort((a, b) => b[1].disparos - a[1].disparos)
      .map(([pista, fila]) => `${pista} ${fila.disparos}${DETALLE ? ` (${Object.keys(fila.timbres).join('/')}, pan ${fila.panMin.toFixed(1)}…${fila.panMax.toFixed(1)})` : ''}`);
    console.log(`      ${rama}: ${pistas.join(' · ') || 'sin disparos'}`);
  }
}
