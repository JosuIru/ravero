/**
 * LECTOR "acento-303" — ¿el acento de la 303 es una fila del patrón o el tiempo fuerte de siempre? (2026-10-28)
 * ================================================================================================
 * En la TB-303 el acento se programa paso a paso (~30 % de las notas, muchos a contratiempo) y su carga abre
 * el filtro (src/audio/acento-303.js). Hasta el 10-28 `generarLinea303` acentuaba cada nota que caía en negra:
 * el 100 % de los acentos en tiempo fuerte, el fraseo de un metrónomo. Esto cuenta, en las pistas que escribe
 * AcidLine303, qué parte de las notas va acentuada y cuántos acentos caen fuera de la negra. Acento = velocity ≥ 1,25 × el
 * cuartil bajo de la pista en ese compás (la mediana cae sobre un acento si la mitad lo son): las pasadas de sección reescalan la velocity entera, pero el acento (100 contra 64)
 * sigue destacando.
 *   ACENTO_EN_LA_REJILLA  todos los acentos en negra (lo de antes) con ≥ 32 notas.
 *   SIN_ACENTO            ninguna nota destaca (la fila de acentos se perdió por el camino).
 *   ACENTO_303            el resumen, para leerlo.
 *   npm run censo -- --lectores=acento-303 --genres=acid,goa,psytrance --canciones=3
 */
'use strict';
const { generadorDominantePorPista } = require('../../lib/generador-de-pista');

const PASOS = 16;
const SOBRE_EL_CUARTIL_BAJO = 1.25;
const NOTAS_MINIMAS = 32;

module.exports = {
  nombre: 'acento-303',
  pregunta: '¿la 303 acentúa como un patrón (también a contratiempo) o solo en la negra?',
  leer(grabacion) {
    const generadorDe = generadorDominantePorPista(grabacion);
    const notasPorPista = {};
    for (const fila of grabacion.porCompas) {
      for (const [pista, notas] of Object.entries(fila.notas || {})) {
        if (!/AcidLine303/.test(generadorDe[pista] || '')) continue;
        const ordenadas = notas.map((nota) => nota[3]).sort((a, b) => a - b);
        const cuartilBajo = ordenadas[Math.floor(ordenadas.length / 4)] || 0;
        (notasPorPista[pista] || (notasPorPista[pista] = [])).push(...notas.map((nota) => [...nota, nota[3] >= cuartilBajo * SOBRE_EL_CUARTIL_BAJO]));
      }
    }
    return Object.entries(notasPorPista).filter(([, notas]) => notas.length >= NOTAS_MINIMAS).map(([pista, notas]) => {
      const acentos = notas.filter((nota) => nota[4]);
      const aContratiempo = acentos.filter(([paso]) => ((paso % PASOS) + PASOS) % PASOS % 4 !== 0).length;
      const enLaRejilla = acentos.length > 0 && aContratiempo === 0;
      return {
        clase: !acentos.length ? 'SIN_ACENTO' : (enLaRejilla ? 'ACENTO_EN_LA_REJILLA' : 'ACENTO_303'), pista,
        detalle: `${notas.length} notas · ${Math.round(acentos.length / notas.length * 100)} % acentuadas · ${acentos.length ? Math.round(aContratiempo / acentos.length * 100) : 0} % de los acentos a contratiempo`,
      };
    });
  },
};
module.exports.autoprueba = function autoprueba() {
  const grabacionCon = (notasDelCompas) => ({ porCompas: Array.from({ length: 8 }, () => ({ notas: { arp: notasDelCompas() }, generadores: { arp: 'AcidLine303' } })) });
  const metronomo = grabacionCon(() => [0, 2, 4, 7, 8, 11, 12, 14].map((paso) => [paso, 40, 1, paso % 4 === 0 ? 100 : 64]));
  const patron = grabacionCon(() => [0, 2, 4, 7, 8, 11, 12, 14].map((paso) => [paso, 40, 1, [0, 7, 14].includes(paso) ? 100 : 64]));
  const leerUna = (grabacion) => module.exports.leer(grabacion)[0] || { clase: '(nada)', detalle: '' };
  const deMetronomo = leerUna(metronomo); const dePatron = leerUna(patron);
  return { ok: deMetronomo.clase === 'ACENTO_EN_LA_REJILLA' && dePatron.clase === 'ACENTO_303', detalle: `negras → ${deMetronomo.clase} · patrón → ${dePatron.clase} (${dePatron.detalle})` };
};
