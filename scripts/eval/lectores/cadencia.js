/**
 * LECTOR "cadencia" — ¿la frase LLEGA a algún sitio, o la progresión solo rota? (2026-09-23)
 * ================================================================================================
 * La crítica del 09-08 lo dejó dicho: "sin cierre en 22 de 48 géneros", y ninguna vara lo vigilaba.
 * La única que miraba cadencias (sellos-de-clip-headless.js) juzga la NOTA final del solista, no el
 * ACORDE: una melodía puede posarse en la raíz de un acorde que no es la tónica y no hay llegada.
 *
 * Mira, en cada frase de 8 compases, la raíz ARMÓNICA del compás 8 (llegada) y la del 7 (aproximación):
 *   - raíz del acorde = la que cree el bajo (`raices.bass`, su __chordRootPerBar) y, sin bajo,
 *     la de la banda (`armonia.raizAcorde`);
 *   - tónica = primera clase de la escala madre del compás (`armonia.clases[0]`).
 *
 *   SIN-CADENCIA   cierran en I menos de 1/4 de las frases, o más de la mitad acaban sin rumbo
 *                  (ni I ni V). Una frase que acaba en V es SEMICADENCIA (el verso abierto), no
 *                  fallo; V en el 8 y I en el 9 es CIERRE (la vuelta ii-V del jazz).
 *   FINAL-ABIERTO  el último compás no está en la tónica según el bajo.
 *
 * NO acusa el PEDAL: si la raíz no se mueve nunca en toda la canción (techno, drone, maqam), no hay
 * progresión que cerrar — eso es idioma, y se informa como tal.
 */
'use strict';

const LARGO_DE_FRASE = 8;
// Una canción sana cierra al menos una frase de cada cuatro y no deja más de la mitad sin rumbo
// (ni I ni V al final). Provisional: calibrado con rock/funk (periodo sano) contra house (vaga).
const CIERRE_MINIMO = 0.25;
const CON_RUMBO_MINIMO = 0.5;
// Intervalos desde la tónica que preparan una llegada: V, IV, bII (frigio), bVII (mixolidio/eolio).
const APROXIMACIONES = new Set([7, 5, 1, 10]);

const clase = (valor) => ((Math.round(valor) % 12) + 12) % 12;

function raizDelCompas(fila) {
  const raices = fila.raices || {};
  if (Number.isFinite(raices.bass)) return raices.bass;
  if (fila.armonia && Number.isFinite(fila.armonia.raizAcorde)) return fila.armonia.raizAcorde;
  return null;
}

function medir(grabacion) {
  const filas = grabacion.porCompas || [];
  const tonicaDe = (fila) => (fila && fila.armonia && Array.isArray(fila.armonia.clases) ? fila.armonia.clases[0] : null);
  const gradoDe = (fila) => {
    const raiz = fila ? raizDelCompas(fila) : null;
    const tonica = tonicaDe(fila);
    return raiz === null || tonica === null || tonica === undefined ? null : clase(raiz - tonica);
  };
  let frases = 0;
  let cierres = 0;
  let semicadencias = 0;
  let preparadas = 0;
  const raicesVistas = new Set();
  for (const fila of filas) { const raiz = raizDelCompas(fila); if (raiz !== null) raicesVistas.add(clase(raiz)); }
  for (let inicio = 0; inicio + LARGO_DE_FRASE <= filas.length; inicio += LARGO_DE_FRASE) {
    const final = gradoDe(filas[inicio + LARGO_DE_FRASE - 1]);
    if (final === null) continue;
    frases += 1;
    const siguiente = gradoDe(filas[inicio + LARGO_DE_FRASE]);
    // Cierre = la frase acaba en I, o acaba en V y el I cae en el 1 de la siguiente (la vuelta del
    // jazz: ii-V en el compás 8, tónica en el 9 — la llegada se solapa con el comienzo).
    if (final === 0 || (final === 7 && siguiente === 0)) {
      cierres += 1;
      const previo = gradoDe(filas[inicio + LARGO_DE_FRASE - (final === 0 ? 2 : 1)]);
      if (previo !== null && (final === 7 || APROXIMACIONES.has(previo))) preparadas += 1;
    } else if (final === 7) {
      semicadencias += 1;   // el verso que queda abierto: pide lo que viene, no es rumbo perdido
    }
  }
  // EL ÚLTIMO COMPÁS: si la canción acaba y el bajo no está en la tónica, el final queda colgado.
  // EL DE LA CANCIÓN, NO EL DE LA GRABACIÓN (2026-09-29). El arnés graba 96 compases y una canción
  // dura ~64: la última fila caía en mitad de la SIGUIENTE canción, y FINAL-ABIERTO salía en 19
  // canciones del catálogo (blues 3 de 3) juzgando un compás cualquiera. La canción acaba justo
  // antes de volver a `intro` después de haberla dejado; si no vuelve, vale la última fila.
  // …Y SI LA CANCIÓN NO ACABA DENTRO DE LA GRABACIÓN, NO HAY FINAL QUE JUZGAR (2026-10-06). Con el largo de
  // canción en minutos (fddbadb0) un thrash a 170 dura 136 compases: en una grabación de 96 «la última fila»
  // volvía a ser un compás de mitad de canción, y FINAL-ABIERTO salió en 4 de 8 canciones de metal (todas
  // las rápidas; con el largo en compases, 0). Sin vuelta a `intro`, el final no se ha grabado: no se acusa.
  let indiceFinal = -1;
  let salioDeLaIntro = false;
  for (let indice = 0; indice < filas.length; indice += 1) {
    const fase = String((filas[indice] && filas[indice].fase) || '');
    if (fase && fase !== 'intro') salioDeLaIntro = true;
    else if (fase === 'intro' && salioDeLaIntro) { indiceFinal = indice - 1; break; }
  }
  // Grabaciones sin fases (las sintéticas de la autoprueba): la última fila, como antes.
  if (indiceFinal < 0 && !filas.some((fila) => fila && fila.fase)) indiceFinal = filas.length - 1;
  const ultima = indiceFinal >= 0 ? filas[indiceFinal] : null;
  // EL FINAL EN PREGUNTA ES UN GESTO (2026-11-03, gesto-de-final.js): la canción que eligió acabar en su V o su IV
  // queda abierta a propósito; eso lo juzga el lector `final` contra el gesto, no esta vara.
  const finalAbierto = ultima ? gradoDe(ultima) !== 0 && !/^pregunta/.test(String(ultima.gestoDeFinal || '')) : false;
  return { frases, cierres, semicadencias, preparadas, finalAbierto, pedal: raicesVistas.size <= 1 };
}

module.exports = {
  nombre: 'cadencia',
  pregunta: '¿la frase de 8 llega a la tónica, y llega preparada?',
  medir,
  leer(grabacion) {
    const medida = medir(grabacion);
    if (!medida.frases) return [];
    const cierre = medida.cierres / medida.frases;
    const conRumbo = (medida.cierres + medida.semicadencias) / medida.frases;
    const detalle = `${medida.cierres}/${medida.frases} frases cierran en I (${Math.round(100 * cierre)} %) · `
      + `${medida.semicadencias} quedan abiertas en V · ${medida.frases - medida.cierres - medida.semicadencias} sin rumbo`
      + `${medida.pedal ? ' · PEDAL: la raíz no se mueve' : ''}`;
    const hallazgos = [{ clase: 'SIN-CADENCIA', pista: '(canción)', detalle,
      informativo: medida.pedal || (cierre >= CIERRE_MINIMO && conRumbo >= CON_RUMBO_MINIMO) }];
    if (medida.finalAbierto && !medida.pedal) {
      hallazgos.push({ clase: 'FINAL-ABIERTO', pista: 'bass', detalle: 'el último compás no está en la tónica según el bajo: la canción acaba colgada' });
    }
    return hallazgos;
  },
  autoprueba() {
    const { grabacionSintetica } = require('./resumen-por-pista');
    // Do mayor: la frase va I…V→I (cierra) o se queda en ii (rota sin llegar).
    const conRaices = (raizDe) => {
      const grabacion = grabacionSintetica({ pistasDelCompas: () => ({ bass: {} }) });
      grabacion.porCompas.forEach((fila, compas) => {
        fila.raices = { bass: raizDe(compas % LARGO_DE_FRASE) };
        fila.armonia = { clases: [0, 2, 4, 5, 7, 9, 11], raizAcorde: 0 };
      });
      return module.exports.leer(grabacion);
    };
    const cierra = conRaices((posicion) => [0, 5, 9, 2, 0, 5, 7, 0][posicion]);
    const rota = conRaices((posicion) => [0, 5, 9, 2, 0, 5, 9, 2][posicion]);
    const pedal = conRaices(() => 0);
    const ok = cierra[0].informativo && !rota[0].informativo && pedal[0].informativo;
    return { ok, detalle: `V→I → ${cierra[0].informativo ? 'limpia' : 'acusa'} · acaba en ii → ${rota[0].informativo ? 'limpia' : 'SIN-CADENCIA'} · pedal → ${pedal[0].informativo ? 'informativo' : 'acusa'}` };
  },
};
