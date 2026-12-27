/**
 * LECTOR "ritmo-del-bajo" — ¿el RITMO del bajo es el mismo de una canción a otra, y dentro de la canción? (2026-12-07)
 * ================================================================================================
 * El usuario, tras un rato largo de reggae: «se hace repetitivo, monótono; siempre tiene la misma base, el bajo o lo
 * que sea». `bajo-entre-canciones` dio 0 % compartido en seis canciones: compara ritmo Y alturas, así que el mismo
 * riff sobre otra rueda de acordes cuenta como figura distinta. Pero lo que el oído acaba reconociendo es el ritmo
 * (medido el 11-10 en el banco de frases: 0-1 % de notas en común y 22-66 % de ritmo). Aquí solo cuenta DÓNDE ataca
 * el bajo en cada célula de dos compases, sin alturas.
 *
 * Por canción (`leer`, informativo): cuántos ritmos distintos tiene y qué parte de la canción se lleva el más usado
 * (monotonía DENTRO de la canción). Entre canciones (`agregar`): por género y por género:cara, qué parte de las
 * células de cada canción lleva un ritmo que también suena en otra canción del grupo, y el ritmo más repartido.
 * Marca RITMO-DE-BAJO-REPETIDO por encima del 50 %. Hacen falta más canciones que caras para ver el ciclo: con 6
 * canciones de reggae sale una por cara.
 *   npm run censo -- --lectores=ritmo-del-bajo --genres=reggae --canciones=18
 * Síntomas: «siempre la misma base», «el bajo es monótono», «se hace repetitivo al rato», ritmo de bajo repetido.
 */
'use strict';

const { pistaDelBajo, filasDeLaPrimeraCancion } = require('./bajo-entre-canciones');

const UMBRAL = 0.5;

function medir(grabacion) {
  const filas = filasDeLaPrimeraCancion(grabacion);
  const pista = pistaDelBajo(filas);
  const ritmosPorCelula = [];
  if (!pista) return { pista: null, ritmosPorCelula };
  for (let inicio = 0; inicio + 1 < filas.length; inicio += 2) {
    const pareja = [filas[inicio], filas[inicio + 1]];
    if (pareja.some((fila) => /intro|outro/.test(String(fila.fase || '')))) continue;
    const ataques = new Set();
    pareja.forEach((fila, mitad) => {
      for (const [paso] of (fila.notas || {})[pista] || []) ataques.add(mitad * 16 + Math.round(paso));
    });
    // Una célula sin bajo no es un ritmo: el silencio compartido no hace que dos canciones se parezcan.
    if (ataques.size) ritmosPorCelula.push([...ataques].sort((uno, otro) => uno - otro).join(' '));
  }
  return { pista, ritmosPorCelula };
}

function recuento(ritmos) {
  const veces = {};
  for (const ritmo of ritmos) veces[ritmo] = (veces[ritmo] || 0) + 1;
  return Object.entries(veces).sort((uno, otro) => otro[1] - uno[1]);
}

function compartidos(listaDeCanciones) {
  // Por canción, qué parte de sus células lleva un ritmo que toca también otra canción del grupo.
  let celulas = 0;
  let enOtra = 0;
  listaDeCanciones.forEach((ritmos, indice) => {
    const deLasOtras = new Set(listaDeCanciones.filter((unused, otro) => otro !== indice).flat());
    celulas += ritmos.length;
    enOtra += ritmos.filter((ritmo) => deLasOtras.has(ritmo)).length;
  });
  const enCuantasCanciones = {};
  for (const ritmos of listaDeCanciones) for (const ritmo of new Set(ritmos)) enCuantasCanciones[ritmo] = (enCuantasCanciones[ritmo] || 0) + 1;
  const [masRepartido, canciones] = Object.entries(enCuantasCanciones).sort((uno, otro) => otro[1] - uno[1])[0] || ['', 0];
  return { celulas, parte: celulas ? Math.round(100 * enOtra / celulas) / 100 : 0, masRepartido, enCanciones: canciones };
}

module.exports = {
  nombre: 'ritmo-del-bajo',
  pregunta: '¿el RITMO del bajo (sin alturas) se repite entre canciones del género, y cuánto dentro de cada una?',
  medir,
  compartidos,
  leer(grabacion) {
    const medida = medir(grabacion);
    const porUso = recuento(medida.ritmosPorCelula);
    const total = medida.ritmosPorCelula.length;
    const parteDelMasUsado = total ? Math.round(100 * porUso[0][1] / total) : 0;
    return [{ clase: 'RITMOS-DE-BAJO', pista: medida.pista || '(sin bajo)', informativo: true, ritmosPorCelula: medida.ritmosPorCelula,
      distintos: porUso.length, parteDelMasUsado,
      detalle: `${porUso.length} ritmos distintos en ${total} células de 2 compases; el más usado ocupa el ${parteDelMasUsado} %` }];
  },
  agregar(informe) {
    const porGrupo = {};
    for (const entrada of informe) {
      const hallazgo = (entrada.hallazgos || []).find((uno) => uno.clase === 'RITMOS-DE-BAJO');
      if (!hallazgo) continue;
      for (const grupo of [entrada.genero, `${entrada.genero}:${entrada.cara || '?'}`]) {
        const acumulado = porGrupo[grupo] || (porGrupo[grupo] = { ritmos: [], distintos: [], partes: [] });
        acumulado.ritmos.push(hallazgo.ritmosPorCelula || []);
        acumulado.distintos.push(hallazgo.distintos);
        acumulado.partes.push(hallazgo.parteDelMasUsado);
      }
    }
    const media = (valores) => (valores.length ? Math.round(valores.reduce((suma, valor) => suma + valor, 0) / valores.length) : 0);
    return Object.entries(porGrupo).map(([grupo, acumulado]) => {
      const entreCanciones = acumulado.ritmos.length > 1 ? compartidos(acumulado.ritmos) : { celulas: acumulado.ritmos.flat().length, parte: null, masRepartido: '', enCanciones: 1 };
      return { grupo, canciones: acumulado.ritmos.length, ritmosDistintosPorCancion: media(acumulado.distintos),
        elMasUsadoOcupaPct: media(acumulado.partes), ...entreCanciones,
        marca: entreCanciones.parte !== null && entreCanciones.parte > UMBRAL ? 'RITMO-DE-BAJO-REPETIDO' : '' };
    });
  },
  autoprueba() {
    // Defecto sembrado: tres canciones con el MISMO ritmo y alturas distintas (lo que `bajo-entre-canciones` no ve).
    // Limpio: tres canciones con ritmos distintos.
    const cancion = (figura) => ({
      porCompas: Array.from({ length: 16 }, (unused, compas) => ({
        fase: 'groove', armonia: { clases: [0] },
        notas: { bass: figura(compas).map(([paso, altura]) => [paso, altura, 2, 100]) },
      })),
    });
    const mismoRitmo = [0, 3, 7].map((intervalo) => medir(cancion(() => [[0, 36], [5, 36 + intervalo], [8, 36], [13, 43 - intervalo]])).ritmosPorCelula);
    const otroRitmo = [0, 1, 2].map((corrimiento) => medir(cancion((compas) => [[corrimiento, 36], [6 + corrimiento * 3, 43], [(compas % 2) + 10 + corrimiento, 36]])).ritmosPorCelula);
    const repetidos = compartidos(mismoRitmo);
    const distintos = compartidos(otroRitmo);
    const ok = repetidos.parte > UMBRAL && distintos.parte <= UMBRAL;
    return { ok, detalle: `mismo ritmo con otras notas → ${Math.round(100 * repetidos.parte)} % · ritmos distintos → ${Math.round(100 * distintos.parte)} %` };
  },
};
