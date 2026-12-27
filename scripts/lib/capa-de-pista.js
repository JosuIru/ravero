/**
 * A QUÉ CAPA VA CADA PISTA (batería, bajo, armonía, melodía), por su nombre.
 *
 * Lo comparten los dos sitios que entregan una canción del motor fuera de la app: las capas de audio
 * de los juegos (scripts/motor/build-juego.js) y el cancionero que toca el Laboratorio de Bolsillo
 * (scripts/motor/build-cancionero.js). Una sola tabla: si los dos repartieran distinto, la misma
 * pista sería «melodía» en un juego y «armonía» en el entreno.
 *
 * Lo que no encaja en ninguna es armonía (pads, acordes, teclados, texturas): el colchón sobre el
 * que entra lo demás.
 */
'use strict';

const CAPAS = [
  { nombre: 'bateria', patron: /kick|snare|hihat|hat|clap|tom|perc|ride|crash|cymbal|shaker|drum|conga|bongo/i },
  { nombre: 'bajo', patron: /bass|sub|reese/i },
  { nombre: 'melodia', patron: /lead|arp|melod|solo|theremin/i },
];
const CAPA_POR_DEFECTO = 'armonia';

function capaDePista(idDePista) {
  return (CAPAS.find(({ patron }) => patron.test(idDePista)) || { nombre: CAPA_POR_DEFECTO }).nombre;
}

module.exports = { CAPAS, CAPA_POR_DEFECTO, capaDePista };
