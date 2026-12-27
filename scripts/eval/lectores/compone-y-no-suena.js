/**
 * LECTOR "compone y no suena" — sucesor de scripts/eval/censo-compone-y-no-suena.js con sus
 * mismos umbrales: pista con ≥8 compases escritos y ≥50 % de ellos a cero, o racha muda ≥16.
 * Los compases callados A PROPÓSITO (sello de un gobernador o política del colchón, `silencioBuscado` del arnés) no
 * cuentan (2026-11-18: el pad de club en groove/build daba MUDA 22-59 % en cada noche del juez y era la política).
 */
'use strict';
const { resumenPorPista, grabacionSintetica } = require('./resumen-por-pista');

module.exports = {
  nombre: 'compone-y-no-suena',
  pregunta: '¿suena lo que se escribe?',
  leer(grabacion) {
    const hallazgos = [];
    for (const [pista, ficha] of Object.entries(resumenPorPista(grabacion))) {
      if (ficha.conNotas < 8) continue;
      const porciento = Math.round(100 * ficha.mudos / ficha.conNotas);
      const fases = Object.entries(ficha.fasesMudas).map(([fase, n]) => `${fase}:${n}`).join(' ');
      if (ficha.mudos === ficha.conNotas) {
        hallazgos.push({ clase: 'NUNCA-SUENA', pista, detalle: `escribe ${ficha.conNotas} compases y su canal está a cero en todos` });
      } else if (porciento >= 50 || ficha.rachaMax >= 16) {
        hallazgos.push({ clase: 'MUDA', pista, detalle: `${porciento}% mudo (${ficha.mudos}/${ficha.conNotas}, racha ${ficha.rachaMax}; ${fases})` });
      }
    }
    return hallazgos;
  },
};

// Control de la propia vara: siembra el defecto y un caso limpio; tiene que separarlos.
module.exports.autoprueba = function autoprueba() {
  const hallazgos = module.exports.leer(grabacionSintetica({ pistasDelCompas: (compas) => ({
    lead: { volumen: 0 }, pad: {}, chords: compas % 2 ? { volumen: 0, silencioBuscado: true } : {},
    keys: compas < 24 ? { volumen: 0, silencioBuscado: true } : { volumen: 0 } }) }));
  const clases = Object.fromEntries(hallazgos.map((hallazgo) => [hallazgo.pista, hallazgo.clase]));
  const ok = clases.lead === 'NUNCA-SUENA' && !clases.pad && !clases.chords && clases.keys === 'MUDA';
  return { ok, detalle: `fader a 0 → ${clases.lead || 'limpia'} · sonando → ${clases.pad || 'limpia'} · callada a propósito → ${clases.chords || 'limpia'} · mitad buscada y mitad muda → ${clases.keys || 'limpia'}` };
};
