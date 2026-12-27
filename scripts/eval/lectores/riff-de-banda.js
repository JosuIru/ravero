/**
 * LECTOR "riff-de-banda" — ¿el riff es de ESTA canción, se reconoce al volver y lo saben el bajo y la rítmica? (2026-11-03)
 * ================================================================================================
 * PLAN-DIEZ 4.4 (gramática de riff propia para rock, hardrock, punk, grunge y funkrock). Un riff de banda tiene dos
 * orillas, y una vara que mire solo una premia el defecto de la otra:
 *   identidad   dentro de la canción, la célula vuelve: el compás de ahora es el de hace 4 u 8, relativo a su raíz
 *               (el riff se transporta con el acorde y sigue siendo el mismo riff);
 *   variedad    entre canciones del género, la célula NO es la misma: ¿cuántas células de dos compases de esta
 *               canción aparecen también en otra? (eso se mide con la CLI de abajo, sobre el JSON del censo);
 *   unísono     el bajo ataca donde ataca la rítmica: si van por caminos distintos no hay riff de banda.
 * La célula se cuenta en la rítmica (guitar_rhythm) y en el bajo, sin intro ni outro, relativa a la raíz que el clip
 * cree tener (`raices`), y solo en compases con al menos dos notas (un golpe tenido no es figura que pueda volver).
 *
 * Hallazgos: RIFF-SIN-IDENTIDAD — la célula de la rítmica vuelve a 4 u 8 compases en menos del 25 % de los compases.
 * Siempre un `informativo` con los números y las células (la CLI cruza las canciones con ellas).
 *
 * Uso:
 *   npm run censo -- --lectores=riff-de-banda --genres=rock,punk,hardrock,grunge,funkrock --canciones=3 --out=reportes/eval/riff-de-banda.json
 *   node scripts/eval/lectores/riff-de-banda.js reportes/eval/riff-de-banda.json   # variedad entre canciones
 *   node scripts/eval/lectores/riff-de-banda.js                                     # autoprueba de la vara
 * Síntomas: «el riff es el mismo en todas las canciones», «el riff no se reconoce», «bajo y guitarra van por su lado».
 */
'use strict';

const PISTAS = ['guitar_rhythm', 'bass'];
const IDENTIDAD_MINIMA = 0.25;
const NOTAS_MINIMAS = 2;
const FUERA = /intro|outro/i;

// La celda relativa a la raíz: pasos e intervalos en la octava. Dos compases iguales con otro acorde son el mismo riff.
function celdaRelativa(celda, raiz) {
  const golpes = String(celda || '').split(',').filter(Boolean).map((trozo) => trozo.split(':').map(Number))
    .filter(([paso, altura]) => Number.isFinite(paso) && Number.isFinite(altura));
  if (golpes.length < NOTAS_MINIMAS) return null;
  const base = Number.isFinite(raiz) ? raiz : golpes[0][1];
  return [...new Set(golpes.map(([paso, altura]) => `${paso}:${(((altura - base) % 12) + 12) % 12}`))].sort().join(',');
}
const ataques = (celda) => new Set(String(celda || '').split(',').filter(Boolean).map((trozo) => Number(trozo.split(':')[0])));

function medir(grabacion) {
  const filas = grabacion.porCompas.filter((fila) => !FUERA.test(String(fila.seccion || fila.fase || '')));
  const medidas = {};
  for (const pista of PISTAS) {
    const celdas = filas.map((fila) => celdaRelativa((fila.celdas || {})[pista], (fila.raices || {})[pista]));
    let comparables = 0; let vuelven = 0;
    celdas.forEach((celda, compas) => {
      if (!celda || compas < 4) return;
      comparables += 1;
      if (celda === celdas[compas - 4] || (compas >= 8 && celda === celdas[compas - 8])) vuelven += 1;
    });
    const parejas = new Set();
    for (let compas = 0; compas + 1 < celdas.length; compas += 2) if (celdas[compas] && celdas[compas + 1]) parejas.add(celdas[compas] + '|' + celdas[compas + 1]);
    if (comparables) medidas[pista] = { compases: comparables, identidad: vuelven / comparables, distintas: new Set(celdas.filter(Boolean)).size, celulas: [...parejas] };
  }
  let delBajo = 0; let conLaRitmica = 0;
  for (const fila of filas) {
    const ritmica = ataques((fila.celdas || {}).guitar_rhythm);
    if (!ritmica.size) continue;
    for (const paso of ataques((fila.celdas || {}).bass)) { delBajo += 1; if (ritmica.has(paso)) conLaRitmica += 1; }
  }
  if (medidas.bass && delBajo) medidas.bass.unisono = conLaRitmica / delBajo;
  return medidas;
}

module.exports = {
  nombre: 'riff-de-banda',
  pregunta: '¿el riff es de ESTA canción, se reconoce al volver y lo saben el bajo y la rítmica?',
  medir,
  leer(grabacion) {
    const hallazgos = [];
    for (const [pista, medida] of Object.entries(medir(grabacion))) {
      const resumen = `identidad ${Math.round(medida.identidad * 100)} % · ${medida.distintas} celdas en ${medida.compases} compases`
        + (Number.isFinite(medida.unisono) ? ` · unísono con la rítmica ${Math.round(medida.unisono * 100)} %` : '');
      hallazgos.push({ clase: 'RIFF', pista, informativo: true, detalle: resumen, medida });
      if (pista === 'guitar_rhythm' && medida.identidad < IDENTIDAD_MINIMA) hallazgos.push({ clase: 'RIFF-SIN-IDENTIDAD', pista, detalle: resumen });
    }
    return hallazgos;
  },
};

// Variedad entre canciones: por género y pista, la fracción de células de una canción que suenan también en otra.
function variedadEntreCanciones(informe) {
  const porGenero = {};
  for (const entrada of informe) {
    for (const hallazgo of entrada.hallazgos || []) {
      if (hallazgo.lector !== 'riff-de-banda' || hallazgo.clase !== 'RIFF') continue;
      const clave = `${entrada.genero}|${hallazgo.pista}`;
      (porGenero[clave] || (porGenero[clave] = [])).push({ cancion: entrada.numeroCancion, cara: entrada.cara, ...hallazgo.medida });
    }
  }
  const salida = {};
  for (const [clave, canciones] of Object.entries(porGenero)) {
    let total = 0; let compartidas = 0;
    canciones.forEach((cancion, indice) => {
      const deLasOtras = new Set(canciones.filter((otra, otroIndice) => otroIndice !== indice).flatMap((otra) => otra.celulas));
      total += cancion.celulas.length;
      compartidas += cancion.celulas.filter((celula) => deLasOtras.has(celula)).length;
    });
    const media = (campo) => canciones.reduce((suma, cancion) => suma + (cancion[campo] || 0), 0) / canciones.length;
    salida[clave] = { canciones: canciones.length, compartidas: total ? compartidas / total : 0, identidad: media('identidad'), unisono: media('unisono'), caras: canciones.map((cancion) => cancion.cara) };
  }
  return salida;
}
module.exports.variedadEntreCanciones = variedadEntreCanciones;

// CONTROL DE LA PROPIA VARA: un riff de cuatro compases transportado con el acorde (identidad alta, unísono pleno) y una
// figura que muta cada compás (identidad 0); dos canciones con el MISMO riff (compartidas 1) y dos distintas (0).
module.exports.autoprueba = function autoprueba() {
  const grabacionDe = (celdaDelCompas) => ({
    porCompas: Array.from({ length: 32 }, (sinUso, compas) => {
      const raiz = [40, 45, 43, 40][compas % 4];
      return { seccion: 'Verse', raices: { guitar_rhythm: raiz, bass: raiz }, celdas: { guitar_rhythm: celdaDelCompas(compas, raiz), bass: celdaDelCompas(compas, raiz - 12) } };
    }),
  });
  const conRiff = grabacionDe((compas, raiz) => (compas % 4 === 3 ? `0:${raiz},6:${raiz + 3},10:${raiz + 5}` : `0:${raiz},3:${raiz},8:${raiz + 7}`));
  const sinRiff = grabacionDe((compas, raiz) => `${compas % 16}:${raiz},${(compas * 5) % 16}:${raiz + (compas % 12)}`);
  const otroRiff = grabacionDe((compas, raiz) => `2:${raiz},6:${raiz + 10},12:${raiz}`);
  const medidaCon = medir(conRiff).guitar_rhythm;
  const medidaSin = medir(sinRiff).guitar_rhythm;
  const comoInforme = (grabaciones) => grabaciones.map((grabacion, indice) => ({ genero: 'rock', numeroCancion: indice + 1, hallazgos: module.exports.leer(grabacion).map((h) => ({ lector: 'riff-de-banda', ...h })) }));
  const iguales = variedadEntreCanciones(comoInforme([conRiff, conRiff]))['rock|guitar_rhythm'].compartidas;
  const distintas = variedadEntreCanciones(comoInforme([conRiff, otroRiff]))['rock|guitar_rhythm'].compartidas;
  const ok = medidaCon.identidad > 0.9 && medidaSin.identidad < IDENTIDAD_MINIMA && medir(conRiff).bass.unisono === 1 && iguales === 1 && distintas === 0;
  return { ok, detalle: `identidad con riff ${medidaCon.identidad.toFixed(2)} · sin riff ${medidaSin.identidad.toFixed(2)} · compartidas mismo riff ${iguales} · distinto ${distintas}` };
};

if (require.main === module) {
  const archivo = process.argv[2];
  if (!archivo) {
    const resultado = module.exports.autoprueba();
    console.log(`control: ${resultado.detalle}`);
    console.log(resultado.ok ? '✓ la vara separa los casos' : '✗ LA VARA NO SEPARA: no te fíes de sus números');
    process.exit(resultado.ok ? 0 : 1);
  }
  const informe = JSON.parse(require('fs').readFileSync(archivo, 'utf8'));
  const filas = variedadEntreCanciones(Array.isArray(informe) ? informe : (informe.informe || informe.canciones || []));
  for (const [clave, fila] of Object.entries(filas).sort()) {
    console.log(`${clave.padEnd(26)} ${fila.canciones} canc. · células compartidas ${Math.round(fila.compartidas * 100)} % · identidad ${Math.round(fila.identidad * 100)} %`
      + (fila.unisono ? ` · unísono ${Math.round(fila.unisono * 100)} %` : '') + ` · ${fila.caras.join(', ')}`);
  }
}
