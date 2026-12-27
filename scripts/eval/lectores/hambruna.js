/**
 * LECTOR "hambruna de voces" — sucesor de scripts/eval/hambruna-de-voces.js. Separa las dos
 * causas de que una pista no se oiga, que piden arreglos opuestos: el gobernador de densidad le
 * niega el turno (tocar el reparto) o no tiene notas escritas (el escritor o la siembra).
 * Mejora sobre la sonda vieja: el permiso se pregunta en CADA compás con su fase real, no en la
 * fase congelada del momento de la sonda (lo que la obligaba a su aviso de "no es la canción").
 */
'use strict';
const { resumenPorPista, grabacionSintetica } = require('./resumen-por-pista');

module.exports = {
  nombre: 'hambruna',
  pregunta: '¿le niegan el turno o no tiene notas?',
  leer(grabacion) {
    const hallazgos = [];
    for (const [pista, ficha] of Object.entries(resumenPorPista(grabacion))) {
      if (!(ficha.permisos + ficha.negaciones) || ficha.faderMax <= 0.05) continue;
      if (ficha.conNotas === 0) continue; // sin notas lo cuenta el lector de fallos (OCIOSA)
      // EL DENOMINADOR SON LOS COMPASES EN QUE TIENE ALGO QUE TOCAR (2026-09-17). Contando
      // TODOS los compases, una voz que solo escribe en el clímax salía al 7 % aunque ganara
      // el turno en 11 de sus 19 compases útiles: la acusación caía sobre el gobernador y el
      // reparto estaba bien. Medido en los seis SIN-TURNO del censo, cuatro eran este
      // artefacto (bossanova.brass 58 % real, classical.winds 37 %, orchestral.winds 29 %).
      if (ficha.candidata < 8) continue;   // con menos no hay reparto del que hablar
      const porciento = Math.round(100 * ficha.candidataConTurno / ficha.candidata);
      if (porciento <= 15) {
        hallazgos.push({
          clase: 'SIN-TURNO',
          pista,
          detalle: `tiene algo que tocar en ${ficha.candidata} compases y el gobernador solo la deja en ${ficha.candidataConTurno} (${porciento}%)`,
        });
      }
    }
    return hallazgos;
  },
};

// Control de la propia vara: siembra el defecto y un caso limpio; tiene que separarlos.
module.exports.autoprueba = function autoprueba() {
  const hallazgos = module.exports.leer(grabacionSintetica({ pistasDelCompas: () => ({ brass: { permiso: false }, pad: {} }) }));
  const clases = Object.fromEntries(hallazgos.map((hallazgo) => [hallazgo.pista, hallazgo.clase]));
  return { ok: clases.brass === 'SIN-TURNO' && !clases.pad, detalle: `sin permiso → ${clases.brass || 'limpia'} · con permiso → ${clases.pad || 'limpia'}` };
};
