#!/usr/bin/env node
/**
 * GUARDIÁN: el motor de tema no confunde el reloj de ESCRITURA con el de REPRODUCCIÓN.
 *
 * Origen (2026-07-30): cuatro géneros con lead reconocido y material de sobra salían
 * "SIN-MOTIVO" en eval:dramaturgia (blues, hiphop, asiandub, nativeamerican). Medido sobre
 * los snapshots reales, su material era ELEGIBLE — blues tenía 5 ventanas dignas de 12. La
 * causa era una carrera entre dos relojes:
 *
 *   · `observeSongThemeLeadClip` corre cuando se ESCRIBE el clip, y los clips se escriben por
 *     adelantado. Tenía un gate sobre `state.autoComposerMacroPhase` —la fase del transporte
 *     en ese instante— que además CERRABA la captura de la canción entera.
 *   · El bucle interior de esa misma función ya filtraba por la fase del COMPÁS DESTINO
 *     (`faseDeCompas`), que es el reloj correcto, con el razonamiento escrito al lado.
 *
 * Así que cualquier refresco del lead que cayera mientras el transporte estaba en peak
 * cerraba la captura, aunque el clip fuera material de groove. Que le tocara a unos géneros
 * y no a otros era solo cuestión de con qué frecuencia se reescribe su lead: un bug
 * intermitente por diseño.
 *
 * Esta clase de fallo —dos relojes en el mismo motor, uno de pared/escritura y otro musical—
 * es recurrente en este repo. El contrato que se vigila aquí:
 *
 *   1) la función de CAPTURA no cierra la captura (eso es cosa del tick por compás, que sí
 *      mira la fase que se está oyendo);
 *   2) la captura decide por compás DESTINO (`faseDeCompas`), no por la fase del transporte;
 *   3) el cierre "llegué al peak sin tema" sigue existiendo en algún sitio: si desaparece,
 *      una canción podría capturar un tema pobre a última hora.
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const fuente = fs.readFileSync(path.join(RAIZ, 'src/autocomposer/song-theme.js'), 'utf8');

let fallos = 0;
function esperar(nombre, condicion, detalle) {
  if (condicion) console.log('  ✓ ' + nombre);
  else { console.error('  ✗ ' + nombre + (detalle ? ' — ' + detalle : '')); fallos += 1; }
}

// Cuerpo de observeSongThemeLeadClip, sin comentarios (que mencionan el bug a propósito).
function cuerpoDe(nombreFuncion) {
  const inicio = fuente.indexOf('function ' + nombreFuncion);
  if (inicio === -1) return '';
  // Hasta la siguiente declaración de función al mismo nivel de indentación.
  const resto = fuente.slice(inicio + 10);
  const fin = resto.search(/\n {2}(?:function|window\.)/);
  const cuerpo = fin === -1 ? resto : resto.slice(0, fin);
  return cuerpo
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const captura = cuerpoDe('observeSongThemeLeadClip');
esperar('existe la función de captura del tema', captura.length > 0, 'observeSongThemeLeadClip no encontrada');

esperar('la CAPTURA no cierra la captura de la canción (ese cierre es del tick por compás)',
  !/capturaCerrada\s*=\s*true/.test(captura),
  'volvió el cierre por fase de ESCRITURA: cualquier refresco durante el peak deja la canción sin tema');

esperar('la captura decide por el compás DESTINO (faseDeCompas), no por la fase del transporte',
  /faseDeCompas\s*\(/.test(captura),
  'sin faseDeCompas el material se juzga por cuándo se escribe, no por cuándo suena');

esperar('la captura NO consulta state.autoComposerMacroPhase (ese es el reloj de escritura)',
  !/autoComposerMacroPhase/.test(captura),
  'ese dato es la fase del transporte al escribir: no dice dónde sonará el material');

// El cierre legítimo sigue vivo en otra parte del módulo.
const fueraDeCaptura = fuente.replace(captura, '');
esperar('el cierre "llegué al peak sin tema" sigue existiendo en el tick por compás',
  /capturaCerrada\s*=\s*true/.test(fueraDeCaptura),
  'sin él, una canción podría capturar un tema pobre a última hora');

// Y el reset por canción, o el cierre duraría toda la sesión.
esperar('capturaCerrada se resetea por canción (resetSongTheme)',
  /function resetSongTheme[\s\S]{0,600}capturaCerrada\s*=\s*false/.test(fuente),
  'sin reset, la primera canción que llegue al peak dejaría a TODA la sesión sin tema');

if (fallos) {
  console.error(`\n✗ Motor de tema: ${fallos} fallo(s).`);
  process.exit(1);
}
console.log('\n✓ El motor de tema separa el reloj de escritura del de reproducción.');
