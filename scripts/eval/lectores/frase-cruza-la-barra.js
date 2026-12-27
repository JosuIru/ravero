/**
 * LECTOR "frase-cruza-la-barra" — ¿la melodía enlaza un compás con el siguiente, o cada compás se cierra sobre sí mismo? (2026-12-01)
 * ================================================================================================
 * El usuario: «compone de maravilla, pero ir al siguiente escalón». El lector `melodia` mira por dónde va la línea (paso,
 * salto, cumbre, reposo) y ahí Ravero ya está dentro de lo real; nadie miraba DÓNDE CAEN las notas dentro del compás.
 * Medido contra la melodía de 874 canciones de pop reales (POP909, `npm run melodia:real`):
 *
 *   · la voz real ataca en el 4.º tiempo en el 78 % de sus compases (p10 51 %): el final del compás es la anacrusa que
 *     empuja al siguiente, y la frase se oye de dos o cuatro compases;
 *   · casi nunca repite el dibujo de ataques del compás anterior (1 %, p90 14 %).
 *
 * Ravero (géneros de canción, antes del 12-01): 4.º tiempo 14-47 % y mismo dibujo 34-38 % en soul, rnb, rock y gospel. La
 * causa era el tema de la partitura: un arquetipo rítmico de UN compás (motivo en la primera mitad, nota larga hasta la
 * barra) dicho en seis de los ocho compases del período. Arreglado en PartituraDeCancion (`conAnacrusas`) y aprobado por
 * el oído («la frase-cruza suena mejor»); este lector es la red para que no vuelva.
 *
 *   FRASE-ENCERRADA   en un género de canción, menos del 40 % de los compases de la voz atacan en el 4.º tiempo
 *                     (el p10 de lo real es 51 %; el margen es para no acusar a la cola de lo real).
 *   DIBUJO-REPETIDO   en un género de canción, más del 30 % de los compases seguidos repiten los mismos ataques
 *                     (p90 de lo real: 14 %).
 *   FRASE-POR-COMPAS  informativo: las dos cifras, en cualquier género.
 *
 * Solo acusa en los géneros de canción (la lista de abajo): el club, el metal, el baile celta y lo lento tienen otro
 * idioma —el riff que se repite ES el género— y sin corpus propio no se les pone el listón del pop a ciegas.
 *   npm run censo -- --lectores=frase-cruza-la-barra --genres=soul,pop,rock
 * Síntomas: «la melodía suena cuadrada», «cada compás igual», «frases de un compás», «no enlaza», «melodía entrecortada», «el solista para en cada compás».
 */
'use strict';

const melodia = require('./melodia');

const PASOS_POR_COMPAS = 16;
const INICIO_DEL_CUARTO_TIEMPO = 12;
const COMPASES_MINIMOS = 24;
const CUARTO_TIEMPO_MINIMO = 0.4;
const DIBUJO_REPETIDO_MAXIMO = 0.3;
// Los géneros donde la voz principal es una melodía CANTADA y la partitura ya enlaza los compases (los mismos que
// GENEROS_DE_FRASE_QUE_CRUZA_LA_BARRA en src/autocomposer/partitura-de-cancion.js; si allí entra uno, aquí también).
// Blues se midió y quedó fuera (allí está el porqué): aquí sale solo como informativo.
const GENEROS_DE_CANCION = /^(soul|pop|rnb|rock|gospel|country|disco|funkrock|hiphop|acustico|grunge|funk)$/;

function medir(grabacion) {
  const medidaDeMelodia = melodia.medir(grabacion);
  if (!medidaDeMelodia || medidaDeMelodia.insuficiente || medidaDeMelodia.noCanta) return null;
  const ataquesPorCompas = new Map();
  for (const nota of melodia.lineaDeLaVoz(grabacion, medidaDeMelodia.voz)) {
    const compas = Math.floor(nota.inicio / PASOS_POR_COMPAS);
    if (!ataquesPorCompas.has(compas)) ataquesPorCompas.set(compas, []);
    ataquesPorCompas.get(compas).push(nota.inicio % PASOS_POR_COMPAS);
  }
  const compases = [...ataquesPorCompas.keys()].sort((a, b) => a - b);
  let conCuartoTiempo = 0; let dibujosRepetidos = 0; let paresSeguidos = 0; let ataques = 0; let ataquesEnLaPrimeraMitad = 0;
  compases.forEach((compas, posicion) => {
    const pasos = ataquesPorCompas.get(compas);
    if (pasos.some((paso) => paso >= INICIO_DEL_CUARTO_TIEMPO)) conCuartoTiempo += 1;
    ataques += pasos.length;
    ataquesEnLaPrimeraMitad += pasos.filter((paso) => paso < PASOS_POR_COMPAS / 2).length;
    if (posicion && compases[posicion - 1] === compas - 1) {
      paresSeguidos += 1;
      if (ataquesPorCompas.get(compas - 1).join() === pasos.join()) dibujosRepetidos += 1;
    }
  });
  return {
    voz: medidaDeMelodia.voz,
    compases: compases.length,
    cuartoTiempo: compases.length ? conCuartoTiempo / compases.length : 0,
    dibujoRepetido: paresSeguidos ? dibujosRepetidos / paresSeguidos : 0,
    primeraMitad: ataques ? ataquesEnLaPrimeraMitad / ataques : 0,
  };
}

module.exports = {
  nombre: 'frase-cruza-la-barra',
  pregunta: '¿la melodía enlaza un compás con el siguiente, o cada compás se cierra sobre sí mismo?',
  medir,
  leer(grabacion) {
    const medida = medir(grabacion);
    if (!medida || medida.compases < COMPASES_MINIMOS) return [];
    const porcentaje = (valor) => `${Math.round(100 * valor)} %`;
    const detalle = `${medida.compases} compases · ataca en el 4.º tiempo ${porcentaje(medida.cuartoTiempo)} (real 78, p10 51) · mismo dibujo que el compás anterior ${porcentaje(medida.dibujoRepetido)} (real 1, p90 14) · ataques en la 1.ª mitad ${porcentaje(medida.primeraMitad)} (real 52)`;
    const esDeCancion = GENEROS_DE_CANCION.test(String(grabacion.genero || '').toLowerCase());
    const hallazgos = [];
    if (esDeCancion && medida.cuartoTiempo < CUARTO_TIEMPO_MINIMO) hallazgos.push({ clase: 'FRASE-ENCERRADA', pista: medida.voz, detalle });
    if (esDeCancion && medida.dibujoRepetido > DIBUJO_REPETIDO_MAXIMO) hallazgos.push({ clase: 'DIBUJO-REPETIDO', pista: medida.voz, detalle });
    if (!hallazgos.length) hallazgos.push({ clase: 'FRASE-POR-COMPAS', pista: medida.voz, detalle, informativo: true });
    return hallazgos;
  },
  // Control de la propia vara: el molde de un compás (motivo + nota larga) repetido es el defecto; la frase que enlaza
  // con una anacrusa y cambia de dibujo, no. Y el mismo molde en un género de club no se acusa.
  autoprueba() {
    const cancion = (genero, pasosDelCompas) => ({
      genero,
      porCompas: Array.from({ length: 40 }, (_, compas) => ({
        seccion: 'verse',
        notas: { lead: pasosDelCompas(compas).map((paso, indice, todos) => [paso, 60 + ((compas + indice) % 5), Math.max(1, (todos[indice + 1] ?? PASOS_POR_COMPAS) - paso), 90]) },
      })),
    });
    const molde = () => [0, 3, 4, 8];
    const queEnlaza = (compas) => (compas % 4 === 3 ? [0, 4, 8] : (compas % 2 ? [0, 3, 4, 8, 14] : [2, 4, 6, 8, 12, 14]));
    const clasesDe = (grabacion) => module.exports.leer(grabacion).filter((hallazgo) => !hallazgo.informativo).map((hallazgo) => hallazgo.clase).sort().join('+') || 'limpio';
    const delMolde = clasesDe(cancion('soul', molde));
    const delEnlace = clasesDe(cancion('soul', queEnlaza));
    const delClub = clasesDe(cancion('techno', molde));
    return {
      ok: delMolde === 'DIBUJO-REPETIDO+FRASE-ENCERRADA' && delEnlace === 'limpio' && delClub === 'limpio',
      detalle: `molde de un compás en soul → ${delMolde} · frase que enlaza → ${delEnlace} · el molde en techno → ${delClub}`,
    };
  },
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`${resultado.ok ? '✓' : '✗'} frase-cruza-la-barra: ${resultado.detalle}`);
  process.exit(resultado.ok ? 0 : 1);
}
