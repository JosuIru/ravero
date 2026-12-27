/**
 * LECTOR "fraseo" — ¿la frase respira como música de ahora o como un secuenciador de 1985? (2026-09-22)
 * ================================================================================================
 * Sucesor de eval:fraseo (scripts/eval/fraseo.js, 09-08: "los fraseos suenan arcaicos") con su misma
 * fórmula de RIGIDEZ 0-100 —cinco piezas de 20 puntos—, pero por PISTA y sobre la grabación del arnés:
 *   rejilla (% de ataques en tiempo fuerte) · anticipos (notas en los dos últimos pasos que llegan a la
 *   barra) · velocity sin forma (ruido sin acento) · duraciones iguales · compases clonados del anterior.
 *
 *   RIGIDO  rigidez SIN la pieza de velocity ≥ 45 en una pista con ≥ 64 notas: más rígida que la más
 *           rígida de las 180 guitarras de acompañamiento de GuitarSet (PLAN-DIEZ F1.4, 2026-10-18; p50 21,
 *           p95 33, máx 44; `franjas-desde-corpus.js --guitarset`). La velocity no entra en la alarma porque
 *           el corpus no la trae y nada la calibra; se sigue enseñando en el detalle. Hasta el 10-18 el umbral
 *           era «60 de 100 con velocity», provisional y a ojo.
 * Los colchones (pad, drone) no se juzgan: tocar en el 1 con duraciones iguales ES su oficio.
 */
'use strict';

const RIGIDEZ_ALARMA = 45;   // sobre rigidezSinVelocity (0-80)
const NOTAS_MINIMAS = 64;
// UN COLCHÓN NO ES RÍGIDO (primera pasada por el catálogo, 2026-09-22): 17 de los 23 RIGIDO eran
// cuerdas tenidas y bajos de un golpe por compás (ambient, classical, dnb, dubstep): con una nota
// larga en el 1, "100 % en tiempo fuerte" es su oficio. Se juzga solo donde hay FIGURA, con el
// mismo mínimo que usa `desarrollo`.
const NOTAS_POR_COMPAS_MINIMAS = 2;
const PASOS = 16;
const { generadorDominantePorPista, GENERADOR_DE_REJILLA } = require('../../lib/generador-de-pista');
const ES_COLCHON = /pad|drone|texture|perc|drum/i;

// La fórmula de scripts/eval/fraseo.js (medirNotas), sobre notas { paso absoluto, altura, duración, velocity }.
function rigidezDe(notas) {
  const total = notas.length;
  const posicion = (nota) => ((nota.paso % PASOS) + PASOS) % PASOS;
  const media = (valores) => valores.reduce((suma, valor) => suma + valor, 0) / (valores.length || 1);
  const enTiempo = notas.filter((nota) => posicion(nota) % 4 === 0).length / total;
  const ataquesPorCompas = new Map();
  for (const nota of notas) { const compas = Math.floor(nota.paso / PASOS); ataquesPorCompas.set(compas, (ataquesPorCompas.get(compas) || 0) + 1); }
  const anticipos = notas.filter((nota) => {
    const compas = Math.floor(nota.paso / PASOS);
    return posicion(nota) >= PASOS - 2 && (ataquesPorCompas.get(compas) || 0) < 10 && nota.paso + nota.duracion >= (compas + 1) * PASOS;
  }).length / total;
  const fuertes = notas.filter((nota) => posicion(nota) % 4 === 0);
  const debiles = notas.filter((nota) => posicion(nota) % 4 !== 0);
  const velocidadDebil = media(debiles.map((nota) => nota.velocity));
  const acento = (velocidadDebil > 0 && fuertes.length >= total * 0.1 && fuertes.length <= total * 0.9) ? media(fuertes.map((nota) => nota.velocity)) / velocidadDebil : 1;
  const porPosicion = new Map();
  for (const nota of notas) (porPosicion.get(posicion(nota)) || porPosicion.set(posicion(nota), []).get(posicion(nota))).push(nota.velocity);
  const jitter = Math.sqrt(media(notas.map((nota) => (nota.velocity - media(porPosicion.get(posicion(nota)))) ** 2)));
  const duraciones = notas.map((nota) => nota.duracion);
  const duracionMedia = media(duraciones);
  const variacionDuracion = duracionMedia ? Math.sqrt(media(duraciones.map((duracion) => (duracion - duracionMedia) ** 2))) / duracionMedia : 0;
  const huellaPorCompas = new Map();
  for (const nota of notas) { const compas = Math.floor(nota.paso / PASOS); (huellaPorCompas.get(compas) || huellaPorCompas.set(compas, []).get(compas)).push(`${posicion(nota)}:${nota.altura}`); }
  const compases = [...huellaPorCompas.keys()].sort((a, b) => a - b);
  let identicos = 0; let comparables = 0;
  for (let indice = 1; indice < compases.length; indice += 1) {
    if (compases[indice] !== compases[indice - 1] + 1) continue;
    comparables += 1;
    if (huellaPorCompas.get(compases[indice]).sort().join('|') === huellaPorCompas.get(compases[indice - 1]).sort().join('|')) identicos += 1;
  }
  const clonados = comparables ? identicos / comparables : 0;
  const acotar = (valor) => Math.max(0, Math.min(1, valor));
  const piezas = [
    20 * acotar((enTiempo - 0.5) / 0.5),
    20 * acotar(1 - anticipos / 0.12),
    20 * acotar((jitter / 12) * 0.5 + Math.max(0, 1.15 - acento) / 0.15 * 0.5),
    20 * acotar(1 - variacionDuracion / 0.6),
    20 * acotar(clonados),
  ].map(Math.round);
  return { notas: total, rigidez: piezas.reduce((suma, pieza) => suma + pieza, 0), piezas, enTiempo, anticipos, acento, jitter, variacionDuracion, clonados };
}

// Las cuatro piezas que un corpus sin velocity puede calibrar (rejilla, anticipos, duraciones, clonados).
function rigidezSinVelocity(medida) {
  return medida.rigidez - medida.piezas[2];
}

function medir(grabacion) {
  const notasPorPista = {};
  grabacion.porCompas.forEach((fila, compas) => {
    for (const [pista, notas] of Object.entries(fila.notas || {})) {
      if (ES_COLCHON.test(pista)) continue;
      const lista = notasPorPista[pista] || (notasPorPista[pista] = []);
      for (const [paso, altura, duracion, velocity] of notas) lista.push({ paso: compas * PASOS + paso, altura, duracion, velocity });
    }
  });
  const medidas = {};
  for (const [pista, notas] of Object.entries(notasPorPista)) {
    const compasesConNotas = new Set(notas.map((nota) => Math.floor(nota.paso / PASOS))).size;
    if (notas.length && notas.length / compasesConNotas >= NOTAS_POR_COMPAS_MINIMAS) medidas[pista] = rigidezDe(notas);
  }
  return medidas;
}

module.exports = {
  nombre: 'fraseo',
  rigidezDe, rigidezSinVelocity,   // las usa franjas-desde-corpus para medir el corpus con la MISMA fórmula
  pregunta: '¿la frase respira (anticipos, acento, duraciones) o es rejilla de secuenciador?',
  medir,
  leer(grabacion) {
    // EL OFICIO NO ES RIGIDEZ (2026-10-01): el colchón de cuerda tenido y el chug a corcheas de
    // punk y metal tocan en rejilla porque ESO es lo que hacen; se reconocen por su generador.
    const generadorDe = generadorDominantePorPista(grabacion);
    return Object.entries(medir(grabacion))
      .filter(([pista]) => !GENERADOR_DE_REJILLA.test(generadorDe[pista] || ''))
      .filter(([, medida]) => medida.notas >= NOTAS_MINIMAS && rigidezSinVelocity(medida) >= RIGIDEZ_ALARMA)
      .map(([pista, medida]) => ({
        clase: 'RIGIDO', pista,
        detalle: `rigidez ${rigidezSinVelocity(medida)} sin velocity (${medida.rigidez} con ella) [rejilla ${medida.piezas.join(' · ')}]: ${Math.round(medida.enTiempo * 100)} % en tiempo fuerte, `
          + `${Math.round(medida.anticipos * 100)} % anticipos, acento ${medida.acento.toFixed(2)}, duraciones cv ${medida.variacionDuracion.toFixed(2)}, ${Math.round(medida.clonados * 100)} % compases clonados`,
      }));
  },
  autoprueba() {
    const grabacionCon = (notasDelCompas) => ({ porCompas: Array.from({ length: 32 }, (unused, compas) => ({ notas: { lead: notasDelCompas(compas) } })) });
    const secuenciador = grabacionCon(() => [0, 4, 8, 12].map((paso) => [paso, 60, 2, 100]));
    const vivo = grabacionCon((compas) => [[0, 60 + (compas % 5), 3, 104], [3, 62, 1, 70], [6, 64 + (compas % 3), 4, 88], [10, 67, 2, 66], [14, 65, 3, 80]]);
    const clasesSecuenciador = module.exports.leer(secuenciador).map((hallazgo) => hallazgo.clase);
    const clasesVivo = module.exports.leer(vivo).map((hallazgo) => hallazgo.clase);
    const ok = clasesSecuenciador.includes('RIGIDO') && !clasesVivo.length;
    return { ok, detalle: `negras iguales clonadas → ${clasesSecuenciador.join('+') || 'limpia'} (${medir(secuenciador).lead.rigidez}) · frase con anticipos y acento → ${clasesVivo.join('+') || 'limpia'} (${medir(vivo).lead.rigidez})` };
  },
};
