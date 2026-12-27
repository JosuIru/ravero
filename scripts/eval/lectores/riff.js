/**
 * LECTOR "riff" — ¿la figura VUELVE? (2026-09-22)
 * ================================================================================================
 * El usuario, sobre el funk: "suena raro". El lector `desarrollo` ya decía que el bajo daba 76
 * ritmos distintos en 96 compases con 62 de ellos irrepetibles, pero ese número solo cuenta
 * variedad — y la variedad NO distingue dos cosas opuestas:
 *
 *     un riff de ocho compases repetido doce veces   → pocos ritmos distintos, MUCHA periodicidad
 *     una figura que muta cada compás                 → pocos ritmos distintos también, si el
 *                                                       vocabulario es corto, pero CERO periodicidad
 *
 * Lo que el oído llama "riff" no es tener pocos ritmos: es que el de este compás sea el mismo
 * que el de hace 2, 4, 8 o 16. Eso es lo que se mide aquí, y separa limpiamente el catálogo:
 *
 *     jazz 41-60 % · flamenco 66-84 % · salsa 55-70 % · house 42-79 % · rock 19-43 %
 *     funk 0-6 %   · disco 0-14 %     · reggae 2-4 %  · soul 7-13 %
 *
 * Los cuatro de abajo son la MISMA familia (funk/disco/soul/reggae comparten generador), y su
 * bajo no repite un solo compás en toda la canción. Por eso existe este lector y no basta con
 * `desarrollo`: aquel los daba por "variados".
 *
 * Hallazgo (clase · pista):
 *   SIN-RIFF — ninguna distancia de frase repite en más del 15 % de los compases
 *
 * OJO con lo que este lector NO dice: mucha periodicidad no es mejor. Flamenco al 84 % es un
 * ostinato congelado (un patrón en 80 de 96 compases) y eso es el defecto CONTRARIO, el que mide
 * `desarrollo` con BUCLE. Los dos lectores son las dos orillas: aquí se cae quien no repite
 * nunca, allí quien no hace otra cosa.
 */
'use strict';

// Las distancias en las que una frase vuelve. 3 y 6 quedan fuera a propósito: existen (el vals,
// la bulería), pero medirlas dispara los falsos positivos en música de cuatro.
const { generadorDominantePorPista, GENERADOR_QUE_CANTA } = require('../../lib/generador-de-pista');
const DISTANCIAS_DE_FRASE = [1, 2, 4, 8, 16];
const PERIODICIDAD_MINIMA = 0.15;
// Mismos filtros que `desarrollo`, y por el mismo motivo: un colchón tenido tiene siempre el
// "mismo ritmo" y no hay figura que pueda volver, así que no es sujeto de esta pregunta.
const NOTAS_POR_COMPAS_MINIMAS = 2;
const COMPASES_MINIMOS = 32;

function ritmoDeLaCelda(celda) {
  const pasos = String(celda || '').split(',').filter(Boolean)
    .map((trozo) => Number(trozo.split(':')[0]))
    .filter((paso) => Number.isFinite(paso))
    .sort((a, b) => a - b);
  return pasos.length ? pasos.join(',') : null;
}

function medir(grabacion) {
  const porPista = {};
  grabacion.porCompas.forEach((fila, compas) => {
    for (const [pista, celda] of Object.entries(fila.celdas || {})) {
      const ritmo = ritmoDeLaCelda(celda);
      if (!ritmo) continue;
      const ficha = porPista[pista] || (porPista[pista] = { ritmos: [], compases: 0, notas: 0 });
      ficha.ritmos[compas] = ritmo;
      ficha.compases += 1;
      ficha.notas += String(celda).split(',').filter(Boolean).length;
    }
  });
  const medidas = {};
  for (const [pista, ficha] of Object.entries(porPista)) {
    const porDistancia = {};
    for (const distancia of DISTANCIAS_DE_FRASE) {
      let comparables = 0;
      let iguales = 0;
      for (let compas = distancia; compas < ficha.ritmos.length; compas += 1) {
        const ahora = ficha.ritmos[compas];
        const antes = ficha.ritmos[compas - distancia];
        if (!ahora || !antes) continue;   // un compás callado no compara
        comparables += 1;
        if (ahora === antes) iguales += 1;
      }
      porDistancia[distancia] = comparables ? iguales / comparables : 0;
    }
    const mejorDistancia = DISTANCIAS_DE_FRASE
      .reduce((mejor, distancia) => (porDistancia[distancia] > porDistancia[mejor] ? distancia : mejor), DISTANCIAS_DE_FRASE[0]);
    medidas[pista] = {
      compases: ficha.compases,
      notasPorCompas: ficha.notas / ficha.compases,
      porDistancia,
      mejorDistancia,
      periodicidad: porDistancia[mejorDistancia],
    };
  }
  return medidas;
}

module.exports = {
  nombre: 'riff',
  pregunta: '¿vuelve la figura, o cada compás es distinto del anterior?',
  DISTANCIAS_DE_FRASE,
  medir,
  leer(grabacion) {
    const hallazgos = [];
    const medidas = medir(grabacion);
    // UN SOLISTA NO RIFFEA (2026-10-01): de 59 SIN-RIFF del catálogo, más de la mitad acusaban a
    // falsetas, tunes celtas, pentatónicas y melodías de jazz. El riff se le pide a quien acompaña.
    const generadorDe = generadorDominantePorPista(grabacion);
    for (const [pista, medida] of Object.entries(medidas)) {
      if (GENERADOR_QUE_CANTA.test(generadorDe[pista] || '')) continue;
      if (medida.compases < COMPASES_MINIMOS) continue;
      if (medida.notasPorCompas < NOTAS_POR_COMPAS_MINIMAS) continue;
      if (medida.periodicidad >= PERIODICIDAD_MINIMA) continue;
      hallazgos.push({
        clase: 'SIN-RIFF', pista,
        detalle: `en ${medida.compases} compases no repite: lo más parecido es el compás de hace `
          + `${medida.mejorDistancia} y solo coincide el ${Math.round(medida.periodicidad * 100)} % de las veces`
          + ` (${DISTANCIAS_DE_FRASE.map((d) => `${d}:${Math.round(medida.porDistancia[d] * 100)}%`).join(' ')})`,
      });
    }
    return hallazgos;
  },
};

// CONTROL DE LA PROPIA VARA (`node scripts/eval/lectores/riff.js`). Sin esto, un 7 % no se
// distingue de "la medida no funciona": se construyen dos grabaciones sintéticas —una con un
// riff de cuatro compases repetido y otra con una figura distinta cada compás— y la vara tiene
// que separarlas. Si algún día deja de separarlas, la vara está rota y sus veredictos no valen.
module.exports.autoprueba = function autoprueba() {
  const grabacionDe = (celdaDelCompas) => ({
    porCompas: Array.from({ length: 96 }, (unused, compas) => ({ celdas: { bass: celdaDelCompas(compas) } })),
  });
  const conRiff = grabacionDe((compas) => ['0:36,4:36,8:43', '0:36,6:41', '0:36,4:36,8:43', '0:36,10:38,14:36'][compas % 4]);
  const sinRiff = grabacionDe((compas) => `0:36,${1 + (compas * 5) % 14}:38,${2 + (compas * 7) % 13}:41`);
  const periodicidadDe = (grabacion) => medir(grabacion).bass.periodicidad;
  const conRiffMedido = periodicidadDe(conRiff);
  const sinRiffMedido = periodicidadDe(sinRiff);
  return {
    ok: conRiffMedido >= 0.9 && sinRiffMedido <= PERIODICIDAD_MINIMA,
    detalle: `con riff ${(conRiffMedido * 100).toFixed(0)} % · sin riff ${(sinRiffMedido * 100).toFixed(0)} % · umbral ${(PERIODICIDAD_MINIMA * 100).toFixed(0)} %`,
  };
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`control: ${resultado.detalle}`);
  console.log(resultado.ok ? '✓ la vara separa las dos' : '✗ LA VARA NO SEPARA: no te fíes de sus números');
  process.exit(resultado.ok ? 0 : 1);
}
