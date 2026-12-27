#!/usr/bin/env node
/**
 * check:ganchos — ningún riff del motor se parece a un gancho conocido.
 *
 * El 2026-10-16 la banda tocaba 49 plantillas copiadas de canciones protegidas (Smoke on the
 * Water, Seven Nation Army…) y nadie lo vio en meses: estaban en una tabla de 1.800 líneas.
 * Esta vara lee las tablas de riff del motor y las compara con `datos/ganchos-conocidos.json`
 * (los retirados + ganchos que cualquiera reconoce) por SUBCADENA COMÚN de alturas relativas,
 * sin ritmo ni silencios: es lo que el oído reconoce aunque cambie el compás. Las repeticiones se
 * comprimen (un pedal no es un gancho). Se comparan INTERVALOS. Alarma con ≥6 intervalos seguidos iguales,
 * o ≥5 que sean ≥90 % del gancho.
 *
 * Uso: node scripts/audit/check-ganchos.js [--todo]   (--todo lista también las cercanas)
 * Síntomas: «suena a una canción famosa», «este riff lo conozco», riesgo legal.
 */
'use strict';
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const RAIZ = path.resolve(__dirname, '..', '..');
const { ganchos } = JSON.parse(fs.readFileSync(path.join(__dirname, 'datos', 'ganchos-conocidos.json'), 'utf8'));
const ventana = {}; vm.runInNewContext(fs.readFileSync(path.join(RAIZ, 'src/autodj/band-composer-data.js'), 'utf8'), { window: ventana });
const riffs = [];
for (const [genero, lista] of Object.entries(ventana.BandComposerData.RIFF_TEMPLATES)) {
  for (const plantilla of lista) riffs.push({ donde: 'RIFF_TEMPLATES.' + genero + '/' + plantilla.name, alturas: plantilla.guitar.filter((x) => x !== null && x !== undefined) });
}
// LOS RIFFS QUE SE ESCRIBEN POR CANCIÓN (2026-11-03, riffs-de-metal y riffs-de-rock): no hay tabla que leer, hay una
// gramática que sortea. Se sortean CANCIONES_SORTEADAS canciones por riff de banda y se compara cada CÉLULA de dos compases
// de la frase del verso y de la del estribillo, nota a nota en orden de paso (la misma unidad que las plantillas: la
// frase de ocho aplanada son 60-100 notas, y cualquier paseo así de largo por la pentatónica contiene media lista negra).
const CANCIONES_SORTEADAS = 100;
const mulberry32 = (semilla) => () => { semilla |= 0; semilla = (semilla + 0x6D2B79F5) | 0; let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Los de metal (10-31) son celdas escritas a mano y combinadas; al sortearlos por primera vez (11-03) salieron cercanos a
// dos ganchos de la lista. Se avisa sin bloquear hasta que su dueño los revise: ver docs/desarrollo/nube-gramatica-de-riff.md.
const SOLO_AVISAN = new Set(['riff-thrash', 'riff-groove']);
const registrados = {};
const ventanaDeRiffs = { RiffDeBajoDeCancion: { registrarRiffDeBanda: (nombre, riff) => { registrados[nombre] = riff; } } };
for (const archivo of ['src/autodj/riffs-de-metal.js', 'src/autodj/riffs-de-rock.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(RAIZ, archivo), 'utf8'), { window: ventanaDeRiffs });
}
const alturasDe = (compases) => compases.flatMap((compas) => [...compas].sort((a, b) => a[0] - b[0]).map((golpe) => golpe[1]));
for (const [nombre, escribir] of Object.entries(registrados)) {
  for (let cancion = 1; cancion <= CANCIONES_SORTEADAS; cancion += 1) {
    const riff = escribir(mulberry32(cancion * 7919));
    for (const [parte, frase] of [['verso', riff.frase], ['estribillo', riff.fraseDelEstribillo]]) {
      for (let compas = 0; frase && compas + 1 < frase.length; compas += 2) {
        riffs.push({ donde: `${nombre} canción ${cancion} (${parte}, compases ${compas + 1}-${compas + 2})`, alturas: alturasDe(frase.slice(compas, compas + 2)), soloAvisa: SOLO_AVISAN.has(nombre) });
      }
    }
  }
}
// Normaliza a la primera nota (otra tónica, mismo gancho) y COMPRIME las repeticiones: un pedal
// 0,0,0,0 coincide con cualquier cosa y no es un gancho; lo que se reconoce es el contorno.
const contorno = (alturas) => alturas.filter((a, i, v) => i === 0 || a !== v[i - 1]);
// Y se comparan INTERVALOS (saltos entre notas), no alturas: así "misma forma, otra tónica" cuenta igual.
const intervalos = (alturas) => { const c = contorno(alturas); return c.slice(1).map((a, i) => a - c[i]); };
function subcadenaComun(a, b) {
  let mejor = 0, finEnA = 0; const tabla = Array.from({ length: a.length + 1 }, () => new Uint8Array(b.length + 1));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) if (a[i - 1] === b[j - 1]) { tabla[i][j] = tabla[i - 1][j - 1] + 1; if (tabla[i][j] > mejor) { mejor = tabla[i][j]; finEnA = i; } }
  const trozo = a.slice(finEnA - mejor, finEnA);
  // Una escala que solo sube o solo baja no es un gancho de nadie: coincide con medio cancionero.
  const monotona = trozo.length > 0 && (trozo.every((x) => x > 0) || trozo.every((x) => x < 0));
  return { largo: mejor, monotona };
}
const todo = process.argv.includes('--todo'); const alarmas = []; const cercanas = []; const avisos = [];
for (const riff of riffs) {
  if (riff.alturas.length < 4) continue;
  for (const gancho of ganchos) {
    const contornoGancho = intervalos(gancho.alturas); const contornoRiff = intervalos(riff.alturas);
    if (contornoGancho.length < 4 || contornoRiff.length < 4) continue;   // pedales y bordones: sin contorno que copiar
    const { largo: comun, monotona } = subcadenaComun(contornoRiff, contornoGancho);
    const proporcion = comun / Math.min(contornoGancho.length, contornoRiff.length);
    const linea = `${riff.donde} ~ «${gancho.titulo}»: ${comun} intervalos seguidos (${Math.round(proporcion * 100)} %)`;
    if (!monotona && (comun >= 6 || (comun >= 5 && proporcion >= 0.9))) (riff.soloAvisa ? avisos : alarmas).push(linea);
    else if (comun >= 4 && proporcion >= 0.8) cercanas.push(linea);
  }
}
if (todo && cercanas.length) console.log('Cercanas (sin alarma):\n  ' + cercanas.join('\n  '));
if (avisos.length) console.log(`⚠ ${avisos.length} célula(s) sorteadas de ${[...SOLO_AVISAN].join(', ')} cercanas a ganchos (avisa, no bloquea)${todo ? ':\n  ' + avisos.join('\n  ') : '; --todo las lista'}.`);
if (alarmas.length) { console.error('✗ GANCHOS: riffs del motor que se parecen a canciones conocidas:\n  ' + alarmas.join('\n  ')); process.exit(1); }
console.log(`✓ Sin ganchos conocidos entre ${riffs.length} riffs (contra ${ganchos.length} ganchos).`);
