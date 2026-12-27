/**
 * LECTOR "arranque" — ¿quién suena en cada uno de los primeros compases, y con qué fader? (2026-10-22)
 * ================================================================================================
 * Del oído del usuario: «cuando empieza el motor a andar siempre suena super mal». La carga de bancos
 * se mide con sonda:primer-play; esto es lo OTRO: la partitura de la intro. Por compás (0-19): fase,
 * sección, y cada pista con notas (n) y fader (f). Una pista escrita con fader 0 es una ausencia que el
 * oyente no puede explicar; un compás con una sola voz es un arranque a pelo.
 *   npm run censo -- --lectores=arranque --genres=rock
 */
'use strict';
const COMPASES = Number(process.env.ARRANQUE_COMPASES || 20);
module.exports = {
  nombre: 'arranque',
  pregunta: '¿quién suena en los primeros compases y con qué fader?',
  leer(grabacion) {
    const filas = grabacion.porCompas.slice(0, COMPASES);
    const lineas = filas.map((fila, compas) => {
      const pistas = Object.entries(fila.pistas || {})
        .filter(([, d]) => d.notas > 0)
        .map(([pista, d]) => `${pista}${d.volumen > 0.01 && !d.muted ? '' : '(FADER 0)'}:${d.notas}`);
      const bateria = fila.bateria && Object.keys(fila.bateria).length ? ` · bat ${Object.entries(fila.bateria).map(([k, v]) => `${k}${typeof v === 'number' ? v : ''}`).join(',')}` : '';
      return `  c${String(compas).padStart(2)} ${fila.fase}/${fila.seccion || '-'}: ${pistas.join(' ') || '(nada)'}${bateria}`;
    });
    const aPelo = filas.filter((fila) => Object.values(fila.pistas || {}).filter((d) => d.notas > 0 && d.volumen > 0.01 && !d.muted).length <= 1).length;
    return [{ clase: 'ARRANQUE', pista: '(canción)', detalle: `${aPelo} de ${filas.length} compases con ≤1 voz melódica\n${lineas.join('\n')}` }];
  },
};
module.exports.autoprueba = function autoprueba() {
  const { grabacionSintetica } = require('./resumen-por-pista');
  const sola = module.exports.leer(grabacionSintetica({ pistasDelCompas: () => ({ bass: {} }) }));
  const llena = module.exports.leer(grabacionSintetica({ pistasDelCompas: () => ({ bass: {}, lead: {}, pad: {} }) }));
  const ok = /^20 de 20/.test(sola[0].detalle) && /^0 de 20/.test(llena[0].detalle);
  return { ok, detalle: `sola → ${sola[0].detalle.split('\n')[0]} · llena → ${llena[0].detalle.split('\n')[0]}` };
};
