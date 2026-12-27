/**
 * LECTOR "bajo-entre-canciones" — ¿el bajo de una canción es suyo, o es el mismo de las otras del género? (2026-11-03)
 * ================================================================================================
 * PLAN-DIEZ F8.4: «variedad de bajo < 30 % compartido entre canciones». Una canción toma su bajo de dos compases en
 * dos compases: esa CÉLULA (ritmo + alturas) es lo que el oído reconoce como «el bajo de esta canción». Aquí cada
 * célula se TRANSPONE a la tónica del compás (paso:intervalo desde la tónica), así dos canciones en tonalidades
 * distintas con la misma figura cuentan como la misma figura.
 *
 * Por canción (`leer`): las células distintas del bajo fuera de intro y outro, informativo. Entre canciones
 * (`agregar`, que el censo llama al final): por género, qué parte de las células de cada canción aparece TAMBIÉN en
 * otra canción del mismo género. Marca BAJO-REPETIDO por encima del 30 %.
 * El bajo es la pista `bass` (o, sin ella, la primera de bajo con notas: bass_synth, sub, 808…).
 * Pariente: `npm run variedad` (MISMO-BAJO) compara solo el RITMO de un compás por parejas (Jaccard ≥ 60 %); esto
 * compara ritmo Y alturas de dos compases, transpuestos, contra todas las demás canciones del género.
 *   npm run censo -- --lectores=bajo-entre-canciones --genres=rock,house --canciones=6
 * Síntomas: «el bajo es siempre el mismo», «todas las canciones tienen el mismo bajo», bajo repetido, variedad de bajo.
 */
'use strict';

const UMBRAL = 0.3;
const ES_BAJO = /^(bass|bass_synth|sub|sub_bass|808|bass_mid|reese)$/;
const clase = (valor) => ((Math.round(valor) % 12) + 12) % 12;

function pistaDelBajo(filas) {
  const notasPorPista = {};
  for (const fila of filas) for (const [pista, notas] of Object.entries(fila.notas || {})) {
    if (ES_BAJO.test(pista)) notasPorPista[pista] = (notasPorPista[pista] || 0) + notas.length;
  }
  if (notasPorPista.bass) return 'bass';
  return Object.entries(notasPorPista).sort((uno, otro) => otro[1] - uno[1]).map(([pista]) => pista)[0] || null;
}

function filasDeLaPrimeraCancion(grabacion) {
  // Solo la primera canción de la grabación: lo que viene tras volver a `intro` es la siguiente.
  const todas = grabacion.porCompas || [];
  let fin = todas.length;
  let salio = false;
  for (let indice = 0; indice < todas.length; indice += 1) {
    if (todas[indice].fase !== 'intro') salio = true;
    else if (salio) { fin = indice; break; }
  }
  return todas.slice(0, fin);
}

function medir(grabacion) {
  const filas = filasDeLaPrimeraCancion(grabacion);
  const pista = pistaDelBajo(filas);
  if (!pista) return { pista: null, celulas: [] };
  const celulas = new Set();
  for (let inicio = 0; inicio + 1 < filas.length; inicio += 2) {
    const par = [filas[inicio], filas[inicio + 1]];
    if (par.some((fila) => /intro|outro/.test(String(fila.fase || '')))) continue;
    const tonica = par[0].armonia && Array.isArray(par[0].armonia.clases) ? par[0].armonia.clases[0] : null;
    if (tonica === null || tonica === undefined) continue;
    const golpes = [];
    par.forEach((fila, mitad) => {
      for (const [paso, altura] of (fila.notas || {})[pista] || []) golpes.push(`${mitad * 16 + Math.round(paso)}:${clase(altura - tonica)}`);
    });
    if (golpes.length) celulas.add(golpes.sort((uno, otro) => parseInt(uno, 10) - parseInt(otro, 10)).join(' '));
  }
  return { pista, celulas: [...celulas] };
}

function compartidas(listaDeCanciones) {
  // Por canción, qué parte de sus células distintas toca también alguna otra canción del género.
  let propias = 0;
  let enOtra = 0;
  listaDeCanciones.forEach((celulas, indice) => {
    const otras = new Set(listaDeCanciones.filter((unused, otro) => otro !== indice).flat());
    propias += celulas.length;
    enOtra += celulas.filter((celula) => otras.has(celula)).length;
  });
  return { propias, enOtra, parte: propias ? enOtra / propias : 0 };
}

module.exports = {
  nombre: 'bajo-entre-canciones',
  pregunta: '¿qué parte de las células de bajo de una canción se repite en otra del mismo género?',
  medir,
  compartidas,
  pistaDelBajo,
  filasDeLaPrimeraCancion,
  leer(grabacion) {
    const medida = medir(grabacion);
    return [{ clase: 'CELULAS-DE-BAJO', pista: medida.pista || '(sin bajo)', informativo: true, celulas: medida.celulas,
      detalle: `${medida.celulas.length} células distintas de 2 compases en ${medida.pista || '(sin bajo)'}` }];
  },
  agregar(informe) {
    const porGenero = {};
    for (const entrada of informe) {
      const hallazgo = (entrada.hallazgos || []).find((h) => h.clase === 'CELULAS-DE-BAJO');
      if (hallazgo) (porGenero[entrada.genero] = porGenero[entrada.genero] || []).push(hallazgo.celulas || []);
    }
    return Object.entries(porGenero).map(([genero, lista]) => {
      const resultado = compartidas(lista);
      return { genero, canciones: lista.length, ...resultado, marca: resultado.parte > UMBRAL ? 'BAJO-REPETIDO' : '' };
    });
  },
  autoprueba() {
    // Defecto sembrado: tres canciones con el MISMO bajo en tonalidades distintas (la transposición tiene que
    // juntarlas). Limpio: tres canciones con figuras distintas.
    const cancion = (tonica, figura) => ({
      porCompas: Array.from({ length: 16 }, (unused, compas) => ({
        fase: 'groove', armonia: { clases: [tonica] },
        notas: { bass: figura(compas).map(([paso, intervalo]) => [paso, 36 + tonica + intervalo, 2, 100]) },
      })),
    });
    const misma = (compas) => [[0, 0], [8, compas % 2 ? 7 : 0]];
    const repetidas = module.exports.compartidas([0, 5, 9].map((tonica) => medir(cancion(tonica, misma)).celulas));
    const distintas = module.exports.compartidas([0, 5, 9].map((tonica, indice) => medir(cancion(tonica,
      (compas) => [[indice * 2, 0], [8 + indice, compas % 2 ? 7 - indice : 3]])).celulas));
    const ok = repetidas.parte > UMBRAL && distintas.parte <= UMBRAL;
    return { ok, detalle: `mismo bajo transpuesto → ${Math.round(100 * repetidas.parte)} % · figuras distintas → ${Math.round(100 * distintas.parte)} %` };
  },
};
