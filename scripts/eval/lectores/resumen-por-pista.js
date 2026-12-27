/**
 * Resumen por pista de una grabación del arnés — la base común de los lectores.
 * Cuenta compases con notas, cuántos de ellos mudos, racha muda, fases mudas, instrumentos,
 * fuentes de resolución, compases sin mapa y permisos del gobernador (totales y SOBRE LOS
 * COMPASES EN QUE LA VOZ ES CANDIDATA, que es lo que de verdad se reparte).
 */
'use strict';

function resumenPorPista(grabacion) {
  const porPista = {};
  for (const fila of grabacion.porCompas) {
    for (const [pista, datos] of Object.entries(fila.pistas)) {
      const ficha = porPista[pista] || (porPista[pista] = {
        conNotas: 0, notas: 0, mudos: 0, racha: 0, rachaMax: 0, fasesMudas: {}, instrumentos: {},
        fuentes: {}, sinMapa: 0, faderMax: 0, permisos: 0, negaciones: 0,
        // CANDIDATA = el compás en que esta voz TIENE algo que tocar y el fader la deja
        // (la misma regla con la que el gobernador arma el reparto en decidirVocesDelCompas).
        // Es el único denominador honesto para "¿le niegan el turno?": negarle el turno a una
        // voz que este compás no toca nada no le quita nada a nadie.
        candidata: 0, candidataConTurno: 0, buscados: 0,
      });
      ficha.faderMax = Math.max(ficha.faderMax, datos.volumen);
      if (datos.permiso === true) ficha.permisos += 1;
      if (datos.permiso === false) ficha.negaciones += 1;
      if (datos.notas > 0 && datos.volumen > 0.01) {
        ficha.candidata += 1;
        if (datos.permiso === true) ficha.candidataConTurno += 1;
      }
      if (!datos.notas) continue;
      ficha.conNotas += 1;
      ficha.notas += datos.notas;
      if (!datos.tieneMapa) ficha.sinMapa += 1;
      ficha.instrumentos[datos.instrumento] = (ficha.instrumentos[datos.instrumento] || 0) + 1;
      if (datos.resuelto) {
        const clave = `${datos.resuelto.source}:${datos.resuelto.kind}:${datos.resuelto.destino}`;
        ficha.fuentes[clave] = (ficha.fuentes[clave] || 0) + 1;
      }
      // Callada a propósito (sello de un gobernador o política del colchón en esa fase): ni muda ni rompe la racha.
      if (datos.silencioBuscado && !datos.muted) { ficha.buscados += 1; continue; }
      if (!(datos.volumen > 0) || datos.muted) {
        ficha.mudos += 1; ficha.racha += 1; ficha.rachaMax = Math.max(ficha.rachaMax, ficha.racha);
        ficha.fasesMudas[fila.fase] = (ficha.fasesMudas[fila.fase] || 0) + 1;
      } else ficha.racha = 0;
    }
  }
  return porPista;
}

// GRABACIÓN SINTÉTICA para las autopruebas de los lectores (2026-09-22). Cada lector siembra con
// esto el defecto que dice cazar y un caso limpio: si no separa los dos, su vara está rota y sus
// veredictos no valen. `pistasDelCompas(compas)` devuelve { pista: {campos a pisar} }.
function grabacionSintetica({ compases = 48, pistasDelCompas, seccionDelCompas = () => 'verse', extra = {} }) {
  const porDefecto = { notas: 4, volumen: 0.8, muted: false, tieneMapa: true, instrumento: 'piano', resuelto: { source: 'map', kind: 'synth', destino: 'piano' }, permiso: true };
  return {
    genero: 'sintetico', generoMotor: 'sintetico', generoConMapa: true, clipsPorPista: {}, generadoresPorPista: {}, manifests: {}, avisosConsola: [],
    ...extra,
    porCompas: Array.from({ length: compases }, (unused, compas) => {
      const pistas = {};
      for (const [pista, campos] of Object.entries(pistasDelCompas(compas))) pistas[pista] = { ...porDefecto, ...campos };
      return { bateria: {}, celdas: {}, fase: 'groove', seccion: seccionDelCompas(compas), pistas };
    }),
  };
}

module.exports = { resumenPorPista, grabacionSintetica };
