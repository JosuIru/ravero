/**
 * LECTOR "roce" — ¿dos voces que SUENAN chocan a un semitono y se QUEDAN ahí? (2026-09-22)
 * ================================================================================================
 * "No tiene que desafinar ni provocar disonancias feas por error; bonitas y cuidadas, sí." La
 * disonancia que se oye como error no es la nota de paso que roza y se va: es el ROCE TENIDO, dos
 * voces a una 2ª menor (o una 9ª menor, que es la misma mordida una octava más abierta) sonando
 * juntas un buen rato. Eso es lo que este lector separa.
 *
 * Porta el criterio de eval:roce (roce-armonico.js): distancia REAL entre alturas, no clase de
 * altura — la misma clase a dos octavas apenas muerde —, pero sobre el arnés y SOLO entre voces
 * que suenan (notas, fader abierto, turno del gobernador): eval:roce contaba también las calladas.
 *
 *   ROCE-TENIDO  una pareja de pistas con choque de semitono/9ª menor sostenido ≥ 4 pasos en
 *                ≥ 8 compases y en ≥ 15 % de los compases en que suenan juntas. UMBRAL PROVISIONAL
 *                (2026-09-22): dos frases de ocho con la mordida dentro; recalibrar con el oído.
 * El roce corto (< 4 pasos: apoyatura, nota de paso) no cuenta: es la disonancia "bonita y cuidada".
 * La afinación contra la escala y el acorde la mide `afinacion`; esto es VERTICAL, entre voces.
 */
'use strict';

const PASOS_TENIDOS = 4;
const COMPASES_MINIMOS = 8;
const PROPORCION_MINIMA = 0.15;
const PASOS_POR_COMPAS = 16;

// LA VOZ QUE YA ESQUIVA NO ROZA (2026-12-16). El remedio del motor para el acompañamiento que choca con la melodía es
// que esa voz entre MUY floja (PAD_ESQUIVA_MELODIA, 08-09: «el acorde conserva sus notas y el roce deja de oírse»).
// Este lector no miraba la intensidad y lo seguía acusando: en trance «anthem» marcaba lead+pad en el 26 % de los
// compases con el colchón a 18-21 de 127 contra el solista a 94-112. Una nota a ese nivel bajo otra cuatro veces más
// fuerte es el esquive hecho, no un roce que arreglar. Sin intensidad anotada (grabaciones viejas) cuenta como antes.
const INTENSIDAD_DE_ESQUIVE = 30;
const yaEsquiva = (intensidadA, intensidadB) => Number.isFinite(intensidadA) && Number.isFinite(intensidadB)
  && Math.min(intensidadA, intensidadB) <= INTENSIDAD_DE_ESQUIVE && Math.max(intensidadA, intensidadB) >= 3 * Math.min(intensidadA, intensidadB);
const suena = (datos) => datos && datos.notas > 0 && datos.volumen > 0.01 && !datos.muted && datos.permiso !== false;
const muerde = (alturaA, alturaB) => [1, 13].includes(Math.abs(alturaA - alturaB));

function medir(grabacion) {
  const parejas = new Map();   // "a+b" → { juntas, conRoce, ejemplo }
  grabacion.porCompas.forEach((fila, compas) => {
    const vivas = Object.keys(fila.notas || {}).filter((pista) => suena((fila.pistas || {})[pista])).sort();
    for (let primera = 0; primera < vivas.length; primera += 1) {
      for (let segunda = primera + 1; segunda < vivas.length; segunda += 1) {
        const clave = `${vivas[primera]}+${vivas[segunda]}`;
        const ficha = parejas.get(clave) || parejas.set(clave, { juntas: 0, conRoce: 0, ejemplo: null }).get(clave);
        ficha.juntas += 1;
        let peorSolape = 0;
        let alturas = null;
        for (const [pasoA, alturaA, duracionA, intensidadA] of fila.notas[vivas[primera]]) {
          for (const [pasoB, alturaB, duracionB, intensidadB] of fila.notas[vivas[segunda]]) {
            if (!muerde(alturaA, alturaB) || yaEsquiva(intensidadA, intensidadB)) continue;
            const solape = Math.min(pasoA + duracionA, pasoB + duracionB, PASOS_POR_COMPAS) - Math.max(pasoA, pasoB);
            if (solape > peorSolape) { peorSolape = solape; alturas = [alturaA, alturaB]; }
          }
        }
        if (peorSolape >= PASOS_TENIDOS) {
          ficha.conRoce += 1;
          if (!ficha.ejemplo) ficha.ejemplo = { compas, alturas, pasos: peorSolape };
        }
      }
    }
  });
  return parejas;
}

module.exports = {
  nombre: 'roce',
  pregunta: '¿dos voces que suenan chocan a un semitono y se quedan ahí?',
  medir,
  leer(grabacion) {
    // EN DARK EL ROCE ES LA ARMONÍA (2026-12-13): acordes y colchón llevan una nota a un semitono pegada, escrita a
    // propósito (src/autodj/acordes-de-dark.js). El barrido lo marcó como hallazgo nuevo (chords+pad, chords+strings).
    if (/^dark$/.test(String(grabacion.generoMotor || grabacion.genero || '').toLowerCase())) return [];
    return [...medir(grabacion)]
      .filter(([, ficha]) => ficha.conRoce >= COMPASES_MINIMOS && ficha.conRoce / ficha.juntas >= PROPORCION_MINIMA)
      .map(([pareja, ficha]) => ({
        clase: 'ROCE-TENIDO', pista: pareja,
        detalle: `semitono tenido en ${ficha.conRoce} de ${ficha.juntas} compases juntas (${Math.round(100 * ficha.conRoce / ficha.juntas)} %); `
          + `p. ej. compás ${ficha.ejemplo.compas}: ${ficha.ejemplo.alturas.join(' contra ')} durante ${ficha.ejemplo.pasos} pasos`,
      }));
  },
  autoprueba() {
    const { grabacionSintetica } = require('./resumen-por-pista');
    const conNotas = (notasDelCompas) => {
      const grabacion = grabacionSintetica({ pistasDelCompas: () => ({ pad: {}, lead: {} }) });
      grabacion.porCompas.forEach((fila, compas) => { fila.notas = notasDelCompas(compas); });
      return module.exports.leer(grabacion).map((hallazgo) => hallazgo.clase);
    };
    // Pad en Do tenido; el lead se queda en Do# (feo) o roza Do# de paso y resuelve a Re (cuidado).
    const feo = conNotas(() => ({ pad: [[0, 60, 16, 80]], lead: [[0, 61, 8, 90], [8, 64, 8, 90]] }));
    const cuidado = conNotas(() => ({ pad: [[0, 60, 16, 80]], lead: [[0, 61, 1, 70], [1, 62, 7, 90], [8, 64, 8, 90]] }));
    const lejos = conNotas(() => ({ pad: [[0, 48, 16, 80]], lead: [[0, 73, 16, 90]] }));   // misma clase a dos octavas
    const esquivado = conNotas(() => ({ pad: [[0, 60, 16, 20]], lead: [[0, 61, 8, 100], [8, 64, 8, 100]] }));   // el colchón entra muy flojo
    const flojosLosDos = conNotas(() => ({ pad: [[0, 60, 16, 28]], lead: [[0, 61, 8, 40], [8, 64, 8, 40]] }));   // flojo contra flojo sigue rozando
    const ok = feo.includes('ROCE-TENIDO') && !cuidado.length && !lejos.length && !esquivado.length && flojosLosDos.includes('ROCE-TENIDO');
    return { ok, detalle: `semitono tenido → ${feo.join('+') || 'limpia'} · con el colchón esquivando → ${esquivado.join('+') || 'limpia'} · flojo contra flojo → ${flojosLosDos.join('+') || 'limpia'} · apoyatura que resuelve → ${cuidado.join('+') || 'limpia'} · misma clase a dos octavas → ${lejos.join('+') || 'limpia'}` };
  },
};
