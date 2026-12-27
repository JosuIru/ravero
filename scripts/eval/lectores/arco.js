/**
 * LECTOR "arco" — ¿lo que suena sube cuando la energía sube? ¿hay clímax? (2026-09-22)
 * ================================================================================================
 * Sucesor de la dimensión ARCO de eval:dramaturgia (scoreArc) y de eval:arco (arco-de-capas.js),
 * sin su Chrome propio: el arnés graba ya la energía que el motor decide en cada compás.
 *
 *   CLIMAX-PLANO    la energía del cuerpo de la canción se mueve menos de 0,06 (umbral de scoreArc):
 *                   no hay pico que llegar ni valle del que salir.
 *   ARCO-INVERTIDO  la densidad de lo que SUENA (notas audibles + golpes) va en contra de la energía,
 *                   correlación ≤ −0,3. Es el hallazgo que abrió eval:arco el 08-22 (hardtechno −0,38,
 *                   house −0,37, acid −0,30): el club se desarrolla SUMANDO capas, y menos material
 *                   cuando la energía sube es la lógica de otra música.
 *
 * El cierre (último 12 % de la canción, entre 3 y 8 compases) no cuenta: el morendo hundía el
 * mínimo y diluía el clímax medido (lección de scoreArc, 07-25).
 */
'use strict';
const { densidadDelCompas } = require('./dramaturgia');

const RANGO_MINIMO = 0.06;
const CORRELACION_INVERTIDA = -0.3;

function pearson(pares) {
  if (pares.length < 8) return null;
  const media = (valores) => valores.reduce((suma, valor) => suma + valor, 0) / valores.length;
  const mediaX = media(pares.map((par) => par[0]));
  const mediaY = media(pares.map((par) => par[1]));
  let covarianza = 0; let varianzaX = 0; let varianzaY = 0;
  for (const [x, y] of pares) { covarianza += (x - mediaX) * (y - mediaY); varianzaX += (x - mediaX) ** 2; varianzaY += (y - mediaY) ** 2; }
  return varianzaX && varianzaY ? covarianza / Math.sqrt(varianzaX * varianzaY) : null;
}

function medir(grabacion) {
  const filas = grabacion.porCompas;
  const cierre = Math.max(3, Math.min(8, Math.round(filas.length * 0.12)));
  const cuerpo = filas.slice(0, Math.max(8, filas.length - cierre)).filter((fila) => Number.isFinite(fila.energia));
  if (cuerpo.length < 8) return null;
  const energias = cuerpo.map((fila) => fila.energia);
  const maxima = Math.max(...energias);
  const minima = Math.min(...energias);
  const compasDelPico = cuerpo[energias.indexOf(maxima)];
  return {
    rango: maxima - minima, maxima, minima,
    picoEnCompas: filas.indexOf(compasDelPico),
    picoEn: compasDelPico.seccion || compasDelPico.fase,
    correlacion: pearson(cuerpo.map((fila) => [densidadDelCompas(fila), fila.energia])),
  };
}

module.exports = {
  nombre: 'arco',
  pregunta: '¿lo que suena sube con la energía, y hay clímax?',
  medir,
  leer(grabacion) {
    const medida = medir(grabacion);
    if (!medida) return [];
    const hallazgos = [];
    const resumen = `energía ${medida.minima.toFixed(2)}–${medida.maxima.toFixed(2)}, pico en el compás ${medida.picoEnCompas} (${medida.picoEn})`;
    if (medida.rango < RANGO_MINIMO) hallazgos.push({ clase: 'CLIMAX-PLANO', pista: '(canción)', detalle: resumen });
    if (medida.correlacion !== null && medida.correlacion <= CORRELACION_INVERTIDA) {
      hallazgos.push({ clase: 'ARCO-INVERTIDO', pista: '(canción)', detalle: `densidad contra energía r=${medida.correlacion.toFixed(2)}; ${resumen}` });
    }
    return hallazgos;
  },
  autoprueba() {
    const { grabacionSintetica } = require('./resumen-por-pista');
    const conEnergia = (energiaDelCompas, notasDelCompas) => {
      const grabacion = grabacionSintetica({ pistasDelCompas: (compas) => ({ lead: { notas: notasDelCompas(compas) } }) });
      grabacion.porCompas.forEach((fila, compas) => { fila.energia = energiaDelCompas(compas); });
      return module.exports.leer(grabacion).map((hallazgo) => hallazgo.clase);
    };
    const sube = (compas) => 0.3 + 0.5 * Math.sin(Math.PI * compas / 47);
    const sano = conEnergia(sube, (compas) => Math.round(2 + 10 * sube(compas)));
    const invertido = conEnergia(sube, (compas) => Math.round(14 - 10 * sube(compas)));
    const plano = conEnergia(() => 0.5, () => 6);
    const ok = !sano.length && invertido.includes('ARCO-INVERTIDO') && plano.includes('CLIMAX-PLANO');
    return { ok, detalle: `sube con la energía → ${sano.join('+') || 'limpia'} · al revés → ${invertido.join('+') || 'limpia'} · energía fija → ${plano.join('+') || 'limpia'}` };
  },
};
