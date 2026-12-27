/**
 * LECTOR "ritmo-de-la-base" — ¿qué pista de la base lleva el MISMO ritmo en todas las canciones del género? (2026-12-07)
 * ================================================================================================
 * Hermano de `ritmo-del-bajo` para el resto de la banda. El usuario, tras un rato largo de reggae: «siempre tiene la
 * misma base, el bajo o lo que sea». Medido el bajo, solo dub y steppers lo repetían: quedaba «lo que sea». Aquí cada
 * pista con notas (guitarra rítmica, órgano, teclas, colchón, metales…) y la BATERÍA (bombo, caja y charles juntos,
 * la rejilla que suena) se reduce a dónde ataca en cada célula de dos compases, sin alturas.
 *
 * Por canción (`leer`, informativo): los ritmos de cada pista. Entre canciones (`agregar`): por género y pista,
 * cuántos ritmos distintos tiene una canción, qué parte se lleva el más usado (monotonía DENTRO de la canción) y qué
 * parte de sus células lleva un ritmo que suena también en otra canción (monotonía ENTRE canciones). Marca
 * RITMO-DE-BASE-REPETIDO por encima del 50 %. OJO al leerlo: un contratiempo de reggae o un cuatro al suelo SON el
 * idioma; la marca dice «esto no cambia nunca», no «esto está mal».
 *   npm run censo -- --lectores=ritmo-de-la-base --genres=reggae,ska --canciones=12
 * Síntomas: «siempre la misma base», «todas las canciones llevan la misma batería», «la guitarra hace siempre lo
 * mismo», «se hace monótono al rato», acompañamiento repetido.
 */
'use strict';

const { filasDeLaPrimeraCancion } = require('./bajo-entre-canciones');
const { compartidos } = require('./ritmo-del-bajo');

const UMBRAL = 0.5;
const PISTA_DE_BATERIA = '(batería)';

function ritmoDeLaPareja(pareja, pista) {
  if (pista === PISTA_DE_BATERIA) {
    const golpes = pareja.map((fila) => Object.entries(fila.rejillaBateria || {}).sort(([una], [otra]) => una.localeCompare(otra))
      .map(([tambor, rejilla]) => `${tambor}=${rejilla}`).join(' '));
    return golpes.some(Boolean) ? golpes.join(' | ') : '';
  }
  const ataques = new Set();
  pareja.forEach((fila, mitad) => {
    for (const [paso] of (fila.notas || {})[pista] || []) ataques.add(mitad * 16 + Math.round(paso));
  });
  return [...ataques].sort((uno, otro) => uno - otro).join(' ');
}

function medir(grabacion) {
  const filas = filasDeLaPrimeraCancion(grabacion);
  const pistas = new Set([PISTA_DE_BATERIA]);
  for (const fila of filas) for (const pista of Object.keys(fila.notas || {})) pistas.add(pista);
  const ritmosPorPista = {};
  for (let inicio = 0; inicio + 1 < filas.length; inicio += 2) {
    const pareja = [filas[inicio], filas[inicio + 1]];
    if (pareja.some((fila) => /intro|outro/.test(String(fila.fase || '')))) continue;
    for (const pista of pistas) {
      const ritmo = ritmoDeLaPareja(pareja, pista);
      // Una célula en la que la pista calla no es un ritmo: el silencio compartido no iguala dos canciones.
      if (ritmo) (ritmosPorPista[pista] = ritmosPorPista[pista] || []).push(ritmo);
    }
  }
  return ritmosPorPista;
}

function resumenDeUnaCancion(ritmos) {
  const veces = {};
  for (const ritmo of ritmos) veces[ritmo] = (veces[ritmo] || 0) + 1;
  const masUsado = Math.max(...Object.values(veces));
  return { distintos: Object.keys(veces).length, parteDelMasUsado: Math.round(100 * masUsado / ritmos.length) };
}

function agregarPorPista(cancionesDelGenero) {
  // cancionesDelGenero: una entrada por canción, { pista: [ritmo por célula] }.
  const pistas = [...new Set(cancionesDelGenero.flatMap((ritmosPorPista) => Object.keys(ritmosPorPista)))];
  const media = (valores) => Math.round(valores.reduce((suma, valor) => suma + valor, 0) / valores.length);
  return pistas.map((pista) => {
    const listas = cancionesDelGenero.map((ritmosPorPista) => ritmosPorPista[pista]).filter((ritmos) => ritmos && ritmos.length >= 4);
    if (listas.length < 2) return null;
    const resumenes = listas.map(resumenDeUnaCancion);
    const entreCanciones = compartidos(listas);
    return { pista, canciones: listas.length, ritmosDistintosPorCancion: media(resumenes.map((uno) => uno.distintos)),
      elMasUsadoOcupaPct: media(resumenes.map((uno) => uno.parteDelMasUsado)), compartidoPct: Math.round(100 * entreCanciones.parte),
      elMasRepartidoEnCanciones: entreCanciones.enCanciones, marca: entreCanciones.parte > UMBRAL ? 'RITMO-DE-BASE-REPETIDO' : '' };
  }).filter(Boolean).sort((una, otra) => otra.compartidoPct - una.compartidoPct);
}

module.exports = {
  nombre: 'ritmo-de-la-base',
  pregunta: '¿qué pista de la base (batería incluida) lleva el mismo ritmo en todas las canciones del género?',
  medir,
  agregarPorPista,
  leer(grabacion) {
    const ritmosPorPista = medir(grabacion);
    return [{ clase: 'RITMOS-DE-LA-BASE', pista: '(todas)', informativo: true, ritmosPorPista,
      detalle: `${Object.keys(ritmosPorPista).length} pistas con ritmo fuera de intro y outro` }];
  },
  agregar(informe) {
    const porGenero = {};
    for (const entrada of informe) {
      const hallazgo = (entrada.hallazgos || []).find((uno) => uno.clase === 'RITMOS-DE-LA-BASE');
      if (hallazgo) (porGenero[entrada.genero] = porGenero[entrada.genero] || []).push(hallazgo.ritmosPorPista || {});
    }
    return Object.entries(porGenero).flatMap(([genero, canciones]) => agregarPorPista(canciones).map((fila) => ({ genero, ...fila })));
  },
  autoprueba() {
    // Defecto sembrado: tres canciones con el mismo contratiempo en la guitarra (con otras notas) y la misma batería.
    // Limpio: cada canción con su figura y su batería.
    const cancion = (figuraDeGuitarra, bombo) => ({
      porCompas: Array.from({ length: 16 }, () => ({
        fase: 'groove', rejillaBateria: { kick: bombo, snare: '....X.......X...' },
        notas: { guitar_rhythm: figuraDeGuitarra.map(([paso, altura]) => [paso, altura, 1, 90]) },
      })),
    });
    const iguales = agregarPorPista([60, 62, 65].map((altura) => medir(cancion([[4, altura], [12, altura + 3]], 'X.......X.......'))));
    const distintas = agregarPorPista([0, 1, 2].map((corrimiento) => medir(cancion([[2 + corrimiento, 60], [9 + corrimiento * 2, 64]],
      ['X.......X.......', 'X..X..X.........', 'X.....X...X.....'][corrimiento]))));
    const ok = iguales.length === 2 && iguales.every((fila) => fila.marca) && distintas.length === 2 && distintas.every((fila) => !fila.marca);
    return { ok, detalle: `misma base → ${iguales.map((fila) => `${fila.pista} ${fila.compartidoPct} %`).join(', ')} · bases distintas → ${distintas.map((fila) => `${fila.pista} ${fila.compartidoPct} %`).join(', ')}` };
  },
};
