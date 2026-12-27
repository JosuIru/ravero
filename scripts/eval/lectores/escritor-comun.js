/**
 * LECTOR "escritor-comun" — ¿qué pista toca la MISMA figura en géneros distintos? (2026-12-11)
 * ================================================================================================
 * Las quejas «siempre la misma melodía» y «el arp acid suena igual en todas las mezclas» acabaron siendo casi siempre
 * lo mismo: un escritor compartido por muchos géneros (generarArpTrance para todas las almas de club,
 * PentatonicMelodyGenerator para ~16 bandas, el arpegio de reserva cuando la receta no es la suya…). Se arreglaban de
 * una en una cuando el oído las cazaba. Este lector las busca todas a la vez.
 *
 * Compartir generador NO es el defecto: BassLineGen escribe el bajo de 46 géneros con una rama por idioma. El defecto
 * es que salga la misma FIGURA. Por eso aquí se compara lo que suena: cada pista con alturas se trocea en células de
 * dos compases (sin intro ni outro) y cada célula se reduce a «dónde ataca y qué forma dibuja» (intervalos respecto a
 * su primera nota: la misma figura en otro tono cuenta igual). Las células de acorde sostenido (ataques en ≤ 2 sitios)
 * y las de menos de 3 notas no cuentan: un colchón en el 1 es igual en todos los géneros y no dice nada.
 *
 * `agregar`: por pista y género, qué parte de sus células suena también en OTRO género (que no sea su hermano de idioma,
 * ver HERMANOS; en mezclas, ni de su base ni de su alma), con quién y qué generador la firma. Marca ESCRITOR-COMUN por encima del 25 % (entre géneros distintos la misma figura exacta es rara si cada uno
 * tiene su escritor). Hace falta pedir varios géneros a la vez, y los candidatos salen de `mapa-de-escritores`.
 * Y DENTRO de cada género (`agregarEntreCanciones`): qué pista repite su figura entre canciones; con ≥ 3 canciones marca
 * FIGURA-REPETIDA por encima del 40 %.
 *   npm run censo -- --lectores=escritor-comun --genres=rock,punk,metal,grunge,blues --canciones=2
 *   npm run censo -- --lectores=escritor-comun --genres=techno,house --mezcla=trance:35,goa:35   # almas sobre una base
 * Síntomas: «siempre la misma melodía en géneros distintos», «al mezclar suena igual», «el arp es el mismo»,
 * escritor por defecto, melodía genérica, figura compartida entre géneros, «todas las canciones del género tocan la misma
 * melodía», figura repetida entre canciones.
 */
'use strict';

const { filasDeLaPrimeraCancion } = require('./bajo-entre-canciones');

const UMBRAL = 0.25;
// IDIOMA COMPARTIDO A PROPÓSITO (decidido el 2026-12-12 tras la primera medida de 65 géneros): géneros hermanos que
// tocan la misma figura porque es SU idioma común (el oom-pah balcánico, el skank de la familia reggae, el contrabajo
// sinfónico, el 808 urbano). Lo que comparten entre ellos no cuenta para la marca; se sigue enseñando en `conQuien`.
const HERMANOS = [
  ['dnb', 'drumandbass'],
  ['balkan', 'balkanbeats'],
  ['reggae', 'asiandub', 'raggamuffin', 'jungle'],
  ['classical', 'orchestral', 'cinematic'],
  ['hiphop', 'drill', 'trap'],
  ['rock', 'funkrock'],
];
const grupoDe = (genero) => HERMANOS.findIndex((grupo) => grupo.includes(genero));
// En las mezclas (`base+alma`, censo --mezcla) dos casos con la misma base comparten la base y dos con la misma alma
// comparten el alma: eso es lo esperado. El escritor común se ve cuando base Y alma son distintas y la figura coincide.
function sonHermanos(uno, otro) {
  const [baseUno, almaUno] = uno.split('+');
  const [baseOtro, almaOtro] = otro.split('+');
  const mismoGrupo = (a, b) => a === b || (grupoDe(a) >= 0 && grupoDe(a) === grupoDe(b));
  if (almaUno !== undefined && almaOtro !== undefined) return mismoGrupo(baseUno, baseOtro) || mismoGrupo(almaUno, almaOtro);
  return mismoGrupo(uno, otro);
}
const NOTAS_MINIMAS = 3;
const SILENCIOS_FIRMADOS = /^(SectionLayerPlan|SectionGate|ElectronicSceneGate|IntentionalRest|BassIntentionalRest|PreservedMidi)\b/;

function figuraDeLaPareja(pareja, pista) {
  const notas = [];
  pareja.forEach((fila, mitad) => {
    for (const [paso, altura] of (fila.notas || {})[pista] || []) notas.push([mitad * 16 + Math.round(paso), Math.round(altura)]);
  });
  if (notas.length < NOTAS_MINIMAS) return '';
  notas.sort((una, otra) => una[0] - otra[0] || una[1] - otra[1]);
  if (new Set(notas.map(([paso]) => paso)).size <= 2) return '';
  const primeraAltura = notas[0][1];
  // Una célula de una sola altura y pocos golpes (tónica en el 1 y el 3, negras en la raíz) coincide entre CUALQUIER
  // par de géneros sin que nadie los iguale: la primera medida (12-12) acusó así al bajo árabe, que dobla los Dum del
  // maqsum. Con más golpes una sola nota SÍ es una figura (el 3-3-2 del arpegio urbano): esa cuenta.
  if (notas.length <= 4 && notas.every(([, altura]) => altura === primeraAltura)) return '';
  return notas.map(([paso, altura]) => `${paso}:${altura - primeraAltura}`).join(' ');
}

function escritorPrincipal(cuentas) {
  const conNotas = Object.entries(cuentas || {}).filter(([nombre]) => !SILENCIOS_FIRMADOS.test(nombre));
  if (!conNotas.length) return '?';
  return conNotas.sort((uno, otro) => otro[1] - uno[1])[0][0].replace(/:[^:()]*$/, '');
}

function medir(grabacion) {
  const filas = filasDeLaPrimeraCancion(grabacion);
  const pistas = new Set();
  for (const fila of filas) for (const pista of Object.keys(fila.notas || {})) pistas.add(pista);
  const figurasPorPista = {};
  for (let inicio = 0; inicio + 1 < filas.length; inicio += 2) {
    const pareja = [filas[inicio], filas[inicio + 1]];
    if (pareja.some((fila) => /intro|outro/.test(String(fila.fase || '')))) continue;
    for (const pista of pistas) {
      const figura = figuraDeLaPareja(pareja, pista);
      if (figura) (figurasPorPista[pista] = figurasPorPista[pista] || []).push(figura);
    }
  }
  const escritorPorPista = {};
  for (const pista of Object.keys(figurasPorPista)) escritorPorPista[pista] = escritorPrincipal((grabacion.generadoresPorPista || {})[pista]);
  return { figurasPorPista, escritorPorPista };
}

/** generos: { genero: [ { figurasPorPista, escritorPorPista } por canción ] } → filas por pista y género. */
function agregarEntreGeneros(generos) {
  const filas = [];
  const pistas = new Set(Object.values(generos).flatMap((canciones) => canciones.flatMap((una) => Object.keys(una.figurasPorPista))));
  for (const pista of pistas) {
    const figurasDe = {};
    const escritoresDe = {};
    for (const [genero, canciones] of Object.entries(generos)) {
      const lista = canciones.flatMap((una) => una.figurasPorPista[pista] || []);
      if (lista.length < 4) continue;
      figurasDe[genero] = lista;
      escritoresDe[genero] = [...new Set(canciones.map((una) => una.escritorPorPista[pista]).filter(Boolean))].join('+');
    }
    const conjuntoDe = Object.fromEntries(Object.entries(figurasDe).map(([genero, lista]) => [genero, new Set(lista)]));
    for (const [genero, lista] of Object.entries(figurasDe)) {
      const vecinos = {};
      let compartidas = 0;
      for (const figura of lista) {
        let alguna = false;
        for (const [otro, conjunto] of Object.entries(conjuntoDe)) {
          if (otro === genero || !conjunto.has(figura)) continue;
          vecinos[otro] = (vecinos[otro] || 0) + 1;
          if (!sonHermanos(genero, otro)) alguna = true;
        }
        if (alguna) compartidas += 1;
      }
      const parte = compartidas / lista.length;
      const conQuien = Object.entries(vecinos).sort((uno, otro) => otro[1] - uno[1]).slice(0, 4)
        .map(([otro, veces]) => `${otro} ${Math.round(100 * veces / lista.length)} %`).join(' · ');
      filas.push({ pista, genero, escritor: escritoresDe[genero], celulas: lista.length, compartidoPct: Math.round(100 * parte),
        conQuien, marca: parte > UMBRAL ? 'ESCRITOR-COMUN' : '' });
    }
  }
  return filas.sort((una, otra) => otra.compartidoPct - una.compartidoPct);
}

// DENTRO del género (añadido 12-12): la misma figura en dos canciones de un género es otra forma de la queja «siempre la
// misma melodía». El bajo y el ritmo de la base ya tienen lector (bajo-entre-canciones, ritmo-de-la-base); esto mira
// todas las pistas con alturas. Con menos de 3 canciones no se marca: dos caras pueden coincidir por idioma.
const UMBRAL_ENTRE_CANCIONES = 0.4;
const CANCIONES_MINIMAS = 3;

/** generos: igual que agregarEntreGeneros → filas por pista y género: qué parte de las células de cada canción suena en otra. */
function agregarEntreCanciones(generos) {
  const filas = [];
  for (const [genero, canciones] of Object.entries(generos)) {
    const pistas = new Set(canciones.flatMap((una) => Object.keys(una.figurasPorPista)));
    for (const pista of pistas) {
      let celulas = 0;
      let repetidas = 0;
      canciones.forEach((una, indice) => {
        const deLasOtras = new Set(canciones.filter((unused, otra) => otra !== indice).flatMap((otra) => otra.figurasPorPista[pista] || []));
        for (const figura of una.figurasPorPista[pista] || []) { celulas += 1; if (deLasOtras.has(figura)) repetidas += 1; }
      });
      if (celulas < 8) continue;
      const parte = repetidas / celulas;
      const escritor = [...new Set(canciones.map((una) => una.escritorPorPista[pista]).filter(Boolean))].join('+');
      filas.push({ pista, genero, escritor, canciones: canciones.length, celulas, repetidoPct: Math.round(100 * parte),
        marca: canciones.length >= CANCIONES_MINIMAS && parte > UMBRAL_ENTRE_CANCIONES ? 'FIGURA-REPETIDA' : '' });
    }
  }
  return filas.sort((una, otra) => otra.repetidoPct - una.repetidoPct);
}

module.exports = {
  nombre: 'escritor-comun',
  agregarEntreCanciones,
  sonHermanos,
  pregunta: '¿qué pista toca la misma figura en géneros distintos, y qué escritor la firma?',
  medir,
  agregarEntreGeneros,
  leer(grabacion) {
    const medida = medir(grabacion);
    return [{ clase: 'FIGURAS-POR-PISTA', pista: '(todas)', informativo: true, ...medida,
      detalle: `${Object.keys(medida.figurasPorPista).length} pistas con figura fuera de intro y outro` }];
  },
  agregar(informe) {
    const generos = {};
    for (const entrada of informe) {
      const hallazgo = (entrada.hallazgos || []).find((uno) => uno.clase === 'FIGURAS-POR-PISTA');
      if (hallazgo) (generos[entrada.genero] = generos[entrada.genero] || []).push(hallazgo);
    }
    // Un solo género no tiene con quién compararse: entonces solo cuenta lo que repite entre sus canciones.
    const entreGeneros = Object.keys(generos).length > 1 ? agregarEntreGeneros(generos) : [];
    return [...entreGeneros, ...agregarEntreCanciones(generos).filter((fila) => fila.marca)];
  },
  autoprueba() {
    // Defecto sembrado: dos géneros cuyo lead toca el mismo arpegio (en otro tono); el tercero, su propia frase.
    // Limpio: los tres con figuras distintas. Y un colchón idéntico en los tres, que NO debe contar.
    const cancion = (figura, transporte) => ({
      generadoresPorPista: { lead: { [figura.escritor]: 8 }, pad: { TrancePad: 8 } },
      porCompas: Array.from({ length: 16 }, () => ({
        fase: 'groove',
        notas: { lead: figura.notas.map(([paso, altura]) => [paso, altura + transporte, 1, 90]), pad: [[0, 48, 16, 60], [0, 52, 16, 60], [0, 55, 16, 60]] },
      })),
    });
    const arpegio = { escritor: 'TranceArp', notas: [[0, 60], [2, 64], [4, 67], [6, 72], [8, 67], [10, 64]] };
    const frase = (desplazamiento) => ({ escritor: `Frase${desplazamiento}`, notas: [[1 + desplazamiento, 62], [5, 65 - desplazamiento], [7 + desplazamiento, 60], [12, 69]] });
    const sucio = agregarEntreGeneros({ trance: [medir(cancion(arpegio, 0))], goa: [medir(cancion(arpegio, 5))], rock: [medir(cancion(frase(0), 0))] });
    const limpio = agregarEntreGeneros({ trance: [medir(cancion(frase(0), 0))], goa: [medir(cancion(frase(1), 0))], rock: [medir(cancion(frase(2), 0))] });
    const marcados = sucio.filter((fila) => fila.marca).map((fila) => `${fila.pista}:${fila.genero}`).sort().join(',');
    // Hermanos de idioma (balkan/balkanbeats) con la misma figura: no marcan. Mezclas: misma alma sobre otra base, no;
    // otra alma sobre otra base con la misma figura, sí.
    const hermanos = agregarEntreGeneros({ balkan: [medir(cancion(arpegio, 0))], balkanbeats: [medir(cancion(arpegio, 2))] });
    const mezclas = agregarEntreGeneros({ 'rock+acid': [medir(cancion(arpegio, 0))], 'funk+acid': [medir(cancion(arpegio, 3))], 'funk+trance': [medir(cancion(frase(1), 0))] });
    const mezclasComun = agregarEntreGeneros({ 'rock+acid': [medir(cancion(arpegio, 0))], 'funk+trance': [medir(cancion(arpegio, 3))] });
    // Entre canciones: tres canciones de trance con el mismo arpegio (transpuesto) marcan; tres frases distintas, no.
    const repetido = agregarEntreCanciones({ trance: [0, 3, 7].map((transporte) => medir(cancion(arpegio, transporte))) });
    const variado = agregarEntreCanciones({ trance: [0, 1, 2].map((desplazamiento) => medir(cancion(frase(desplazamiento), 0))) });
    const ok = marcados === 'lead:goa,lead:trance'
      && repetido.some((fila) => fila.pista === 'lead' && fila.marca) && variado.every((fila) => !fila.marca) && limpio.every((fila) => !fila.marca) && !sucio.some((fila) => fila.pista === 'pad')
      && hermanos.every((fila) => !fila.marca) && mezclas.every((fila) => !fila.marca) && mezclasComun.every((fila) => fila.marca);
    return { ok, detalle: `arpegio compartido → ${marcados || 'nada'} · figuras propias → ${limpio.filter((fila) => fila.marca).length} marcas · colchón ignorado: ${!sucio.some((fila) => fila.pista === 'pad')}` };
  },
};
