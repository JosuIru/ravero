/**
 * LECTOR "tema-del-break" — ¿la melodía que presenta el break vuelve en el pico? (2026-11-03)
 * ================================================================================================
 * En el trance el break PRESENTA la melodía y el pico la devuelve entera; `tema-citado` mide contra el tema escrito
 * de la partitura y no ve ese retorno. Aquí el tema son los 8 primeros compases con notas del solista en el break,
 * cortados en celdas de contorno de tres intervalos en semitonos (sobreviven a la transposición). Mide qué parte de las
 * celdas del pico está entre las del tema. CONTROL: el groove, que suena ANTES del break y no puede citarlo.
 *   npm run censo -- --lectores=tema-del-break --genres=trance --canciones=3 --bars=200
 *   TEMA-DEL-BREAK  informativo: pico N % · control (groove) M %
 */
'use strict';

const PISTAS_SOLISTAS = ['lead', 'melody', 'guitar_lead'];
const COMPASES_DEL_TEMA = 8;

function celdas(alturas) {
  const intervalos = alturas.slice(1).map((altura, indice) => altura - alturas[indice]);
  const lista = [];
  for (let indice = 0; indice + 3 <= intervalos.length; indice += 1) {
    const celda = intervalos.slice(indice, indice + 3);
    if (celda.some((intervalo) => intervalo !== 0)) lista.push(celda.join(','));
  }
  return lista;
}

function alturasDe(filas, pista) {
  return filas.flatMap((fila) => ((fila.notas || {})[pista] || []).slice().sort((a, b) => a[0] - b[0]).map((nota) => nota[1]))
    .filter(Number.isFinite);
}

function leer(grabacion) {
  const filas = grabacion.porCompas || [];
  const pista = PISTAS_SOLISTAS.find((nombre) => filas.some((fila) => ((fila.notas || {})[nombre] || []).length));
  if (!pista) return [];
  const deFase = (fase) => filas.filter((fila) => String(fila.fase || '').toLowerCase() === fase);
  const delBreak = deFase('break').filter((fila) => ((fila.notas || {})[pista] || []).length).slice(0, COMPASES_DEL_TEMA);
  if (delBreak.length < COMPASES_DEL_TEMA) return [];
  const tema = new Set(celdas(alturasDe(delBreak, pista)));
  const proporcion = (lista) => (lista.length ? lista.filter((celda) => tema.has(celda)).length / lista.length : 0);
  const delPico = celdas(alturasDe(deFase('peak'), pista));
  const delGroove = celdas(alturasDe(deFase('groove'), pista));
  if (!delPico.length) return [];
  const porciento = (valor) => `${Math.round(100 * valor)} %`;
  return [{ clase: 'TEMA-DEL-BREAK', pista,
    detalle: `pico ${porciento(proporcion(delPico))} · control (groove) ${porciento(proporcion(delGroove))} (${tema.size} celdas del tema, ${delPico.length} del pico)` }];
}

module.exports = { nombre: 'tema-del-break', pregunta: '¿la melodía que presenta el break vuelve en el pico?', leer };

module.exports.autoprueba = function autoprueba() {
  const { grabacionSintetica } = require('./resumen-por-pista');
  const melodia = [60, 62, 64, 67, 65, 64];
  const g = grabacionSintetica({ compases: 30, pistasDelCompas: () => ({}) });
  g.porCompas.forEach((fila, compas) => {
    fila.fase = compas < 10 ? 'groove' : (compas < 20 ? 'break' : 'peak');
    const notas = fila.fase === 'groove' ? [60, 59, 63, 58, 66, 61] : melodia.map((altura) => altura + (fila.fase === 'peak' ? 5 : 0));
    fila.notas = { lead: notas.map((altura, indice) => [indice * 2, altura, 2]) };
  });
  const lectura = leer(g)[0].detalle;
  return { ok: /pico 100 %/.test(lectura) && /control \(groove\) 0 %/.test(lectura), detalle: lectura };
};
