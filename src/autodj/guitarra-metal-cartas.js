/**
 * LA BARAJA DE LA GUITARRA METAL — qué carta toca en cada tramo y qué figura en cada compás.
 * ============================================================================
 * Partido de guitarra-metal-de-los-duros.js el 2026-11-17 (pasaba del tope de tamaño): aquel decide CUÁNDO y DÓNDE suena la
 * guitarra (canciones, ventana, pista) y escribe el clip; este, QUÉ toca. Cuelga del mismo namespace
 * (window.GuitarraMetalDeLosDuros.cartaDelTramo / compasDeLaCarta), así que no añade ningún global.
 *
 * (2026-11-17, el usuario: «mezclo con industrial o con hard techno y en los builds siempre
 * son iguales los guitarreos metaleros; ¿se puede añadir dinamismo y variedad?»). Todo tramo era lo mismo: un acorde
 * tenido y la rueda chug → galope → chug → stomp, a un solo nivel, en todas las subidas de todas las canciones. Ahora
 * cada tramo saca una CARTA de una baraja que se baraja por canción (dos tramos seguidos no repiten):
 *   · SUBIDAS: crece (blancas → corcheas → semicorcheas), tenidos (acordes largos que se hinchan), paradas (golpe y
 *     silencio), trémolo (una nota que sube raíz → quinta → octava), espera (calla y entra en el pico) y de-siempre.
 *     Todas menos la de siempre SUBEN de fuerza a lo largo del tramo y rematan con un redoble.
 *   · PICOS: de-siempre, galope, síncopa (3-3-2), medio-tiempo, contratiempo y octavas (riff de una nota). La rueda
 *     gira un puesto en cada frase de ocho y la frase respira en su último tiempo.
 * Las alturas siguen siendo raíz, quinta, octava y la b2 del remate: nada que choque con la escala de la otra mitad.
 */
(function () {
  'use strict';

  // Las figuras, en pasos de semicorchea: [paso, duración, velocity, qué suena]. Qué suena: true = power chord entero
  // (raíz, quinta, octava) · false = la raíz sola, apagada · un número = una nota sola a ese intervalo de la raíz.
  const FIGURAS = {
    chug: [[0, 2, 112, true], [1, 1, 78, false], [2, 1, 84, false], [3, 1, 78, false], [4, 1, 88, false], [5, 1, 78, false],
      [6, 2, 108, true], [8, 1, 86, false], [9, 1, 78, false], [10, 1, 84, false], [11, 1, 78, false], [12, 2, 110, true], [14, 1, 86, false], [15, 1, 80, false]],
    galope: [[0, 2, 112, true], [2, 1, 84, false], [3, 1, 80, false], [4, 2, 96, false], [6, 1, 84, false], [7, 1, 80, false],
      [8, 2, 110, true], [10, 1, 84, false], [11, 1, 80, false], [12, 2, 96, false], [14, 1, 84, false], [15, 1, 80, false]],
    stomp: [[0, 6, 118, true], [8, 2, 104, true], [11, 1, 84, false], [12, 1, 88, false], [14, 2, 100, true]],
    // 3-3-2: el acento se sale del pulso del bombo a negras y vuelve en el cuarto tiempo.
    sincopa: [[0, 2, 114, true], [2, 1, 78, false], [3, 2, 108, true], [5, 1, 78, false], [6, 2, 110, true], [8, 2, 112, true],
      [10, 1, 78, false], [11, 2, 108, true], [13, 1, 78, false], [14, 2, 110, true]],
    // El bombo en el pulso y el acorde en el «y»: la guitarra contesta a la máquina en vez de doblarla.
    contratiempo: [[0, 1, 84, false], [2, 2, 108, true], [4, 1, 84, false], [6, 2, 108, true], [8, 1, 84, false], [10, 2, 108, true], [12, 1, 84, false], [14, 2, 112, true]],
    // Riff de una nota que salta a la octava y a la quinta (sin acordes: deja sitio al bajo).
    octavas: [[0, 1, 110, 0], [1, 1, 80, 0], [2, 1, 102, 12], [3, 1, 80, 0], [4, 1, 104, 0], [5, 1, 80, 0], [6, 1, 102, 7], [7, 1, 80, 0],
      [8, 1, 110, 0], [9, 1, 80, 0], [10, 1, 102, 12], [11, 1, 80, 0], [12, 1, 104, 7], [13, 1, 84, 0], [14, 1, 104, 12], [15, 1, 84, 7]],
    tenido: [[0, 15, 104, true]],
    blancas: [[0, 7, 106, true], [8, 7, 102, true]],
    corcheas: [[0, 2, 108, true], [2, 2, 80, false], [4, 2, 86, false], [6, 2, 80, false], [8, 2, 106, true], [10, 2, 80, false], [12, 2, 86, false], [14, 2, 82, false]],
    parada: [[0, 2, 116, true], [6, 2, 104, true]],
    // El remate de la subida: semicorcheas que crecen y dos acordes en el cuarto tiempo.
    redoble: Array.from({ length: 12 }, (_, paso) => [paso, 1, 78 + paso * 3, false]).concat([[12, 2, 118, true], [14, 2, 122, true]]),
  };
  const tremoloEn = (intervalo) => Array.from({ length: 16 }, (_, paso) => [paso, 1, paso % 4 === 0 ? 104 : 84, intervalo]);

  // PICOS: la rueda de cuatro compases de cada carta.
  const CARTAS_DE_PICO = {
    'de-siempre': ['chug', 'galope', 'chug', 'stomp'],
    galope: ['galope', 'galope', 'chug', 'galope'],
    'síncopa': ['sincopa', 'chug', 'sincopa', 'stomp'],
    'medio-tiempo': ['stomp', 'blancas', 'stomp', 'corcheas'],
    contratiempo: ['contratiempo', 'contratiempo', 'galope', 'contratiempo'],
    octavas: ['octavas', 'chug', 'octavas', 'galope'],
  };
  // SUBIDAS: qué figura toca según por dónde va la subida (0 = entra, 1 = último compás).
  const CARTAS_DE_SUBIDA = {
    'de-siempre': null,   // el acorde de entrada y la rueda del pico, como hasta ahora
    crece: (avance) => (avance < 0.34 ? FIGURAS.blancas : (avance < 0.67 ? FIGURAS.corcheas : FIGURAS.chug)),
    tenidos: (avance, compasDelTramo, largo) => (compasDelTramo === largo - 2 ? FIGURAS.corcheas : FIGURAS.tenido),
    paradas: (avance, compasDelTramo) => (compasDelTramo % 4 === 3 ? FIGURAS.corcheas : FIGURAS.parada),
    'trémolo': (avance) => tremoloEn(avance < 0.34 ? 0 : (avance < 0.67 ? 7 : 12)),
    espera: () => [],
  };
  const FUERZA_AL_ENTRAR_LA_SUBIDA = 0.72;   // la subida empieza a esta parte de su fuerza y llega entera al final

  function barajar(nombres, semilla) {
    const baraja = nombres.slice();
    // Un generador con estado (mulberry32): con un hash suelto por posición la baraja salía cargada (medido en 600
    // canciones: una carta 149 veces en un puesto y otra 47).
    let estadoDelAzar = (window.GuitarraMetalDeLosDuros.hashEntero(semilla, 97) ^ 0x9E3779B9) >>> 0;
    const azar = () => {
      estadoDelAzar = (estadoDelAzar + 0x6D2B79F5) >>> 0;
      let mezcla = Math.imul(estadoDelAzar ^ (estadoDelAzar >>> 15), estadoDelAzar | 1);
      mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
      return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
    };
    for (let indice = baraja.length - 1; indice > 0; indice -= 1) {
      const otro = Math.floor(azar() * (indice + 1));
      [baraja[indice], baraja[otro]] = [baraja[otro], baraja[indice]];
    }
    return baraja;
  }
  /** La carta de un tramo: se baraja por canción y se reparte en orden entre los tramos de su clase. */
  function cartaDelTramo(tramo, ventanaDeLaCancion, cancion) {
    const esSubida = tramo.clave === 'build';
    const cartas = esSubida ? CARTAS_DE_SUBIDA : CARTAS_DE_PICO;
    const tramos = ventanaDeLaCancion.tramos || [ventanaDeLaCancion];
    const deSuClase = tramos.filter((otro) => (otro.clave === 'build') === esSubida);
    const puesto = Math.max(0, deSuClase.findIndex((otro) => otro.desde === tramo.desde));
    const baraja = barajar(Object.keys(cartas), cancion * 13 + (esSubida ? 1 : 2));
    return baraja[puesto % baraja.length];
  }

  /** Lo que toca la guitarra en un compás de su tramo: { figura, fuerza, entrada, respira }. */
  function compasDeLaCarta(carta, tramo, compasDelTramo, cancion) {
    const largo = tramo.hasta - tramo.desde + 1;
    if (tramo.clave === 'build' && CARTAS_DE_SUBIDA[carta]) {
      const avance = largo > 1 ? compasDelTramo / (largo - 1) : 1;
      const esElUltimo = compasDelTramo === largo - 1;
      return {
        figura: esElUltimo && carta !== 'espera' ? FIGURAS.redoble : CARTAS_DE_SUBIDA[carta](avance, compasDelTramo, largo),
        fuerza: FUERZA_AL_ENTRAR_LA_SUBIDA + (1 - FUERZA_AL_ENTRAR_LA_SUBIDA) * avance, entrada: false, respira: false,
      };
    }
    // La rueda gira un puesto en cada frase de ocho: la segunda frase no repite a la primera.
    const rueda = CARTAS_DE_PICO[carta] || CARTAS_DE_PICO['de-siempre'];
    const frase = Math.floor(compasDelTramo / 8);
    const laDeSiempre = carta === 'de-siempre';
    return {
      figura: FIGURAS[rueda[(compasDelTramo + (laDeSiempre ? cancion : frase)) % rueda.length]],
      fuerza: 1, entrada: compasDelTramo === 0, respira: !laDeSiempre && compasDelTramo % 8 === 7 && compasDelTramo !== largo - 1,
    };
  }

  Object.assign(window.GuitarraMetalDeLosDuros, { cartaDelTramo, compasDeLaCarta });
})();
