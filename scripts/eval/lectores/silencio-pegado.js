/**
 * LECTOR "silencio pegado" — un 0 que alguien puso para un gesto corto y nadie levantó (2026-09-17).
 * Los dos fallos de dramaturgia de hoy tenían la misma forma: un escritor que pone el fader UNA vez
 * por sección coincide con un gesto de dos compases que devuelve 0, y el 0 se queda la sección
 * entera (rock sin bajo en el último estribillo, flamenco sin cajón en el clímax).
 * Se busca la huella de eso sin saber quién lo hizo: una pista CON NOTAS a fader ~0 durante ≥8
 * compases seguidos dentro de UNA aparición de sección, cuando en OTRA aparición de la misma
 * sección esa pista sí suena. Si calla en todas las apariciones es arreglo (o la cubre otro
 * lector: compone-y-no-suena); si calla solo en una, es un silencio pegado.
 */
'use strict';

const RACHA_MINIMA = 8;
const FADER_MUDO = 0.011;

function apariciones(grabacion) {
  const lista = [];
  grabacion.porCompas.forEach((fila, compas) => {
    const etiqueta = fila.seccion || fila.fase;
    let actual = lista[lista.length - 1];
    if (!actual || actual.etiqueta !== etiqueta) lista.push(actual = { etiqueta, desde: compas, filas: [] });
    actual.filas.push(fila);
  });
  return lista;
}

function medirPista(aparicion, pista) {
  let rachaMuda = 0;
  let rachaMaxima = 0;
  let desdeRacha = -1;
  let desdeMaxima = -1;
  let compasesSonando = 0;
  aparicion.filas.forEach((fila, indice) => {
    const datos = fila.pistas[pista];
    const conNotas = Boolean(datos && datos.notas);
    const muda = conNotas && (!(datos.volumen > FADER_MUDO) || datos.muted);
    if (conNotas && !muda) compasesSonando += 1;
    if (muda) {
      if (rachaMuda === 0) desdeRacha = aparicion.desde + indice;
      rachaMuda += 1;
      if (rachaMuda > rachaMaxima) { rachaMaxima = rachaMuda; desdeMaxima = desdeRacha; }
    } else if (conNotas) rachaMuda = 0;
  });
  return { rachaMaxima, desdeMaxima, compasesSonando };
}

module.exports = {
  nombre: 'silencio-pegado',
  pregunta: '¿calla una pista en una aparición de sección y suena en otra de la misma sección?',
  leer(grabacion) {
    const hallazgos = [];
    const lista = apariciones(grabacion);
    const pistas = new Set();
    for (const fila of grabacion.porCompas) for (const pista of Object.keys(fila.pistas)) pistas.add(pista);
    for (const pista of pistas) {
      const medidas = lista.map((aparicion) => ({ aparicion, ...medirPista(aparicion, pista) }));
      for (const medida of medidas) {
        if (medida.rachaMaxima < RACHA_MINIMA) continue;
        const hermanaQueSuena = medidas.find((otra) => otra !== medida
          && otra.aparicion.etiqueta === medida.aparicion.etiqueta && otra.compasesSonando >= 4);
        if (!hermanaQueSuena) continue;
        hallazgos.push({
          clase: 'SILENCIO-PEGADO',
          pista,
          detalle: `${medida.rachaMaxima} compases mudos con notas en ${medida.aparicion.etiqueta}@${medida.aparicion.desde}`
            + ` (desde ${medida.desdeMaxima}); en ${hermanaQueSuena.aparicion.etiqueta}@${hermanaQueSuena.aparicion.desde} suena`,
        });
      }
    }
    return hallazgos;
  },
};

// Control de la propia vara: siembra el defecto y un caso limpio; tiene que separarlos.
const { grabacionSintetica } = require('./resumen-por-pista');
module.exports.autoprueba = function autoprueba() {
  // estribillo · verso · estribillo, y el bajo calla SOLO en el segundo estribillo.
  const seccionDelCompas = (compas) => ['chorus', 'verse', 'chorus'][Math.floor(compas / 16)];
  const hallazgos = module.exports.leer(grabacionSintetica({
    seccionDelCompas,
    pistasDelCompas: (compas) => ({ bass: { volumen: compas >= 32 ? 0 : 0.8 }, pad: {} }),
  }));
  const clases = Object.fromEntries(hallazgos.map((hallazgo) => [hallazgo.pista, hallazgo.clase]));
  return { ok: clases.bass === 'SILENCIO-PEGADO' && !clases.pad, detalle: `calla en un estribillo → ${clases.bass || 'limpia'} · constante → ${clases.pad || 'limpia'}` };
};
