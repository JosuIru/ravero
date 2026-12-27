/**
 * LECTOR "barro-grave" — ¿hay intervalos CERRADOS tenidos por debajo de do3? (2026-10-01)
 * ================================================================================================
 * NACE DE UN DICTAMEN DE OÍDO: "hay algo que produce mucha densidad, no sé si es el bajo; pasa a
 * veces y en distintos géneros". En el `quienSono()` de lofi el pad tocaba la tríada cerrada
 * 38-41-44 (re2-fa2-lab2) con el bajo en 37-43: nadie desafina y ninguna pista sobra, pero por
 * debajo de do3 una tercera ya no se oye como intervalo sino como batido — el "límite grave de
 * intervalos" de cualquier manual de arreglo. Se oye como masa, y se le echa la culpa al bajo.
 *
 * `roce` mide el semitono a cualquier altura y `cuerpo` cuenta voces; ninguno mira DÓNDE cae el
 * intervalo. Aquí: dos alturas distintas, las dos bajo MIDI 48, a menos de una quinta justa
 * (1-6 semitonos), sonando juntas ≥ 4 pasos. La quinta y la octava en grave son limpias y no
 * cuentan. Vale entre pistas de acompañamiento y dentro de una (el acorde del pad consigo mismo).
 * EL BAJO NO ENTRA EN LAS PAREJAS: sus notas de paso contra cualquier colchón en 43-47 dan 65-85 %
 * en géneros que suenan limpios (medido en lofi ya arreglado) — un aviso que sale siempre no avisa.
 *
 * LA CAUSA QUE LO HIZO NACER era otra y está arreglada: el pliegue de registro bajaba una octava
 * de más el acorde que se pasaba del techo por un semitono (knob PLIEGUE_MENOR_DESBORDE). Lo que
 * este lector sigue marcando son colchones cuya VENTANA DE DISEÑO llega a 40-45: decisión de oído.
 *
 *   BARRO-GRAVE  una pareja con intervalo cerrado tenido bajo do3 en ≥ 8 compases y ≥ 15 % de los
 *                compases en que suena. UMBRAL PROVISIONAL: recalibrar con el oído.
 */
'use strict';

const TECHO_DEL_GRAVE = 48;        // do3: por debajo, terceras y segundas embarran
const INTERVALO_MAXIMO = 6;        // hasta el tritono; la quinta justa (7) ya es limpia
const PASOS_TENIDOS = 4;
const COMPASES_MINIMOS = 8;
const PROPORCION_MINIMA = 0.15;
const PASOS_POR_COMPAS = 16;

const ES_BAJO = /bass|sub|808|reese/;
const suena = (datos) => datos && datos.notas > 0 && datos.volumen > 0.01 && !datos.muted && datos.permiso !== false;

function medir(grabacion) {
  const parejas = new Map();   // "a+b" → { juntas, conBarro, ejemplo }
  grabacion.porCompas.forEach((fila, compas) => {
    const vivas = Object.keys(fila.notas || {}).filter((pista) => !ES_BAJO.test(pista) && suena((fila.pistas || {})[pista])).sort();
    for (let primera = 0; primera < vivas.length; primera += 1) {
      for (let segunda = primera; segunda < vivas.length; segunda += 1) {
        const clave = `${vivas[primera]}+${vivas[segunda]}`;
        const ficha = parejas.get(clave) || parejas.set(clave, { juntas: 0, conBarro: 0, ejemplo: null }).get(clave);
        ficha.juntas += 1;
        let peorSolape = 0;
        let alturas = null;
        for (const [pasoA, alturaA, duracionA] of fila.notas[vivas[primera]]) {
          if (alturaA >= TECHO_DEL_GRAVE) continue;
          for (const [pasoB, alturaB, duracionB] of fila.notas[vivas[segunda]]) {
            if (alturaB >= TECHO_DEL_GRAVE) continue;
            const intervalo = Math.abs(alturaA - alturaB);
            if (intervalo < 1 || intervalo > INTERVALO_MAXIMO) continue;
            const solape = Math.min(pasoA + duracionA, pasoB + duracionB, PASOS_POR_COMPAS) - Math.max(pasoA, pasoB);
            if (solape > peorSolape) { peorSolape = solape; alturas = [alturaA, alturaB]; }
          }
        }
        if (peorSolape >= PASOS_TENIDOS) {
          ficha.conBarro += 1;
          if (!ficha.ejemplo) ficha.ejemplo = { compas, alturas, pasos: peorSolape };
        }
      }
    }
  });
  return parejas;
}

module.exports = {
  nombre: 'barro-grave',
  pregunta: '¿hay intervalos cerrados tenidos por debajo de do3 (acorde en el registro del bajo)?',
  medir,
  leer(grabacion) {
    return [...medir(grabacion)]
      .filter(([, ficha]) => ficha.conBarro >= COMPASES_MINIMOS && ficha.conBarro / ficha.juntas >= PROPORCION_MINIMA)
      .map(([pareja, ficha]) => ({
        clase: 'BARRO-GRAVE', pista: pareja,
        detalle: `intervalo cerrado bajo do3 en ${ficha.conBarro} de ${ficha.juntas} compases (${Math.round(100 * ficha.conBarro / ficha.juntas)} %); `
          + `p. ej. compás ${ficha.ejemplo.compas}: ${ficha.ejemplo.alturas.join(' con ')} durante ${ficha.ejemplo.pasos} pasos`,
      }));
  },
  autoprueba() {
    const { grabacionSintetica } = require('./resumen-por-pista');
    const conNotas = (notasDelCompas) => {
      const grabacion = grabacionSintetica({ pistasDelCompas: () => ({ pad: {}, bass: {} }) });
      grabacion.porCompas.forEach((fila, compas) => { fila.notas = notasDelCompas(compas); });
      return module.exports.leer(grabacion).map((hallazgo) => hallazgo.pista);
    };
    // La tríada re2-fa2-lab2 del caso real; la misma una octava arriba; y quinta + octava en grave.
    const embarrado = conNotas(() => ({ pad: [[0, 38, 16, 80], [0, 41, 16, 80], [0, 44, 16, 80]], bass: [[0, 26, 4, 90]] }));
    const arriba = conNotas(() => ({ pad: [[0, 50, 16, 80], [0, 53, 16, 80], [0, 56, 16, 80]], bass: [[0, 38, 4, 90]] }));
    const abierto = conNotas(() => ({ pad: [[0, 36, 16, 80], [0, 43, 16, 80]], bass: [[0, 24, 16, 90]] }));
    const ok = embarrado.includes('pad+pad') && !arriba.length && !abierto.length;
    return { ok, detalle: `tríada cerrada en re2 → ${embarrado.join(' ') || 'limpia'} · la misma en re3 → ${arriba.join(' ') || 'limpia'} · quinta y octava en grave → ${abierto.join(' ') || 'limpia'}` };
  },
};
