/**
 * LECTOR "dramaturgia" — ¿se OYE la forma o solo está escrita? (2026-09-17)
 * Parte la canción en bloques de sección (o de fase si no hay sección) y mide, en cada frontera,
 * cuánto cambia lo que suena: quién entra y sale (Jaccard sobre pistas audibles, batería incluida)
 * y cuánto cambia la densidad (notas melódicas, pesadas por el volumen de su pista respecto a su
 * máximo en la canción, + golpes por compás). Tres defectos:
 *   PLANA       — las fronteras apenas cambian nada (la forma existe en el plan y no en el sonido)
 *   SIN-RESPIRO — ninguna frase del cuerpo baja del 60 % de la densidad de la más llena (no hay valle;
 *                 los bloques de 16+ compases se miden en frases de 8)
 *   SIN-FORMA   — menos de 3 bloques en toda la canción
 * `medir()` se exporta para el ranking (scripts/eval/ranking-dramaturgia.js).
 */
'use strict';

const UMBRAL_PLANA = 0.2;
const UMBRAL_RESPIRO = 0.6;
const COMPASES_DE_FRASE = 8;

function pistasQueSuenan(fila) {
  const suenan = Object.entries(fila.pistas || {})
    .filter(([, datos]) => datos.notas > 0 && datos.volumen > 0.05 && !datos.muted)
    .map(([pista]) => pista);
  return suenan.concat(Object.keys(fila.bateria || {}));
}

// Con `volumenMaximoPorPista` (el más alto de cada pista en la canción), cada nota pesa lo que
// suena su pista RESPECTO A SÍ MISMA: el break del flamenco deja el rasgueo al 12 % y el de
// ambient baja todo a la mitad — contando notas a secas, los dos «no respiraban» (10-16) y
// sí respiran. La batería no trae volumen por compás: cuenta entera. Sin el mapa (o con el
// índice que pasa `.map`), la cuenta de antes.
function densidadDelCompas(fila, volumenMaximoPorPista) {
  const ponderar = volumenMaximoPorPista && typeof volumenMaximoPorPista === 'object';
  let total = 0;
  for (const [pista, datos] of Object.entries(fila.pistas || {})) {
    if (!(datos.volumen > 0.05) || datos.muted) continue;
    const peso = ponderar && volumenMaximoPorPista[pista] > 0 ? Math.min(1, datos.volumen / volumenMaximoPorPista[pista]) : 1;
    total += (datos.notas + (datos.sombras || 0)) * peso;   // las sombras del grito de dark suenan: llenan el pico (arnés v37)
  }
  for (const golpes of Object.values(fila.bateria || {})) total += golpes;
  return total;
}

function volumenMaximoDeCadaPista(grabacion) {
  const maximos = {};
  for (const fila of grabacion.porCompas) {
    for (const [pista, datos] of Object.entries(fila.pistas || {})) {
      if (datos.notas > 0 && !datos.muted && datos.volumen > (maximos[pista] || 0)) maximos[pista] = datos.volumen;
    }
  }
  return maximos;
}

function medir(grabacion, { ponderarPorVolumen = true } = {}) {
  const volumenMaximoPorPista = ponderarPorVolumen ? volumenMaximoDeCadaPista(grabacion) : null;
  const bloques = [];
  grabacion.porCompas.forEach((fila, compas) => {
    const etiqueta = fila.seccion || fila.fase;
    let bloque = bloques[bloques.length - 1];
    if (!bloque || bloque.etiqueta !== etiqueta) bloques.push(bloque = { etiqueta, desde: compas, filas: [] });
    bloque.filas.push(fila);
  });
  for (const bloque of bloques) {
    const recuento = {};
    for (const fila of bloque.filas) for (const pista of pistasQueSuenan(fila)) recuento[pista] = (recuento[pista] || 0) + 1;
    // Una pista "está" en el bloque si suena en al menos la mitad de sus compases.
    bloque.pistas = new Set(Object.keys(recuento).filter((pista) => recuento[pista] >= bloque.filas.length / 2));
    bloque.densidad = bloque.filas.reduce((suma, fila) => suma + densidadDelCompas(fila, volumenMaximoPorPista), 0) / bloque.filas.length;
  }
  const densidadMaxima = Math.max(1e-9, ...bloques.map((bloque) => bloque.densidad));
  const fronteras = [];
  for (let indice = 1; indice < bloques.length; indice += 1) {
    const anterior = bloques[indice - 1];
    const actual = bloques[indice];
    const union = new Set([...anterior.pistas, ...actual.pistas]);
    const comunes = [...anterior.pistas].filter((pista) => actual.pistas.has(pista)).length;
    const cambioDePistas = union.size ? 1 - comunes / union.size : 0;
    const cambioDeDensidad = Math.abs(actual.densidad - anterior.densidad) / densidadMaxima;
    fronteras.push({
      compas: actual.desde, de: anterior.etiqueta, a: actual.etiqueta,
      entran: [...actual.pistas].filter((pista) => !anterior.pistas.has(pista)),
      salen: [...anterior.pistas].filter((pista) => !actual.pistas.has(pista)),
      contraste: Math.max(cambioDePistas, cambioDeDensidad),
    });
  }
  const contrasteMedio = fronteras.length ? fronteras.reduce((suma, frontera) => suma + frontera.contraste, 0) / fronteras.length : 0;
  // El valle se mide por FRASES: un bloque de 16 compases o más se parte en frases de 8, porque
  // el oído sigue frases y no etiquetas — un solo de jazz de 64 compases son ocho frases, y el
  // turno del contrabajo (8 compases casi solo) quedaba promediado con las siete llenas (10-16).
  // Medido en 36 canciones: en el resto de géneros mueve el valle de 0 a 4 puntos.
  const frases = [];
  bloques.forEach((bloque, indice) => {
    const trozos = bloque.filas.length >= 2 * COMPASES_DE_FRASE ? Math.floor(bloque.filas.length / COMPASES_DE_FRASE) : 1;
    for (let trozo = 0; trozo < trozos; trozo += 1) {
      const filas = trozos === 1 ? bloque.filas
        : bloque.filas.slice(trozo * COMPASES_DE_FRASE, trozo === trozos - 1 ? undefined : (trozo + 1) * COMPASES_DE_FRASE);
      const densidad = filas.reduce((suma, fila) => suma + densidadDelCompas(fila, volumenMaximoPorPista), 0) / filas.length;
      // Frases del cuerpo: sin el primer bloque ni el último, que son intro/outro y siempre "respiran".
      frases.push({ densidad, enElCuerpo: bloques.length <= 2 || (indice > 0 && indice < bloques.length - 1) });
    }
  });
  const densidadMaximaDeFrase = Math.max(1e-9, ...frases.map((frase) => frase.densidad));
  const valle = Math.min(...frases.filter((frase) => frase.enElCuerpo).map((frase) => frase.densidad)) / densidadMaximaDeFrase;
  return {
    bloques: bloques.map((bloque) => ({ etiqueta: bloque.etiqueta, desde: bloque.desde, largo: bloque.filas.length, pistas: bloque.pistas.size, densidad: Math.round(bloque.densidad * 10) / 10 })),
    fronteras, contrasteMedio, valle,
  };
}

module.exports = {
  nombre: 'dramaturgia',
  pregunta: '¿cambia lo que SUENA en las fronteras de sección?',
  medir,
  densidadDelCompas,
  leer(grabacion) {
    const medida = medir(grabacion);
    const hallazgos = [];
    const detalle = `${medida.bloques.length} bloques, contraste medio ${medida.contrasteMedio.toFixed(2)}, valle ${Math.round(medida.valle * 100)} %`;
    if (medida.bloques.length < 3) hallazgos.push({ clase: 'SIN-FORMA', pista: '(canción)', detalle });
    else {
      if (medida.contrasteMedio < UMBRAL_PLANA) hallazgos.push({ clase: 'PLANA', pista: '(canción)', detalle });
      // LA CANCIÓN SIN BREAK POR CARTA (2026-12-16, juez de la noche). Desde el 12-14 todos los géneros sacan carta de
      // break (rupturas-de-la-forma.js) y dos de cada ocho canciones salen sin él: «sin», o «parada» —medio compás de
      // silencio seco antes del clímax, que solo suena en directo y esta grabación no ve—. Medido en los juicios del 12-15
      // y 12-16: con esas dos cartas, SIN-RESPIRO en 19 de 43 caras; con corto, medio o largo, en 6 de 168. Es la
      // variedad que se pidió, no una canción que se olvidó de respirar: con esas cartas no se acusa.
      const sinBreakPorCarta = /^(sin|parada)$/.test(String(grabacion.cartaDeRuptura || ''));
      if (medida.valle > UMBRAL_RESPIRO && !sinBreakPorCarta) hallazgos.push({ clase: 'SIN-RESPIRO', pista: '(canción)', detalle });
    }
    return hallazgos;
  },
};

// Control de la propia vara: siembra el defecto y un caso limpio; tiene que separarlos.
const { grabacionSintetica } = require('./resumen-por-pista');
module.exports.autoprueba = function autoprueba() {
  const seccionDelCompas = (compas) => ['intro', 'verse', 'chorus', 'outro'][Math.floor(compas / 12)];
  const plana = module.exports.leer(grabacionSintetica({ seccionDelCompas, pistasDelCompas: () => ({ bass: {}, pad: {}, lead: {} }) }));
  const conForma = module.exports.leer(grabacionSintetica({
    seccionDelCompas,
    pistasDelCompas: (compas) => (compas >= 24 && compas < 36 ? { bass: { notas: 12 }, pad: {}, lead: { notas: 12 }, keys: {} } : { bass: {} }),
  }));
  const clasesPlana = plana.map((hallazgo) => hallazgo.clase);
  const ok = clasesPlana.includes('PLANA') && !conForma.some((hallazgo) => hallazgo.clase === 'PLANA');
  return { ok, detalle: `todo igual → ${clasesPlana.join('+') || 'limpia'} · con estribillo → ${conForma.map((hallazgo) => hallazgo.clase).join('+') || 'limpia'}` };
};
