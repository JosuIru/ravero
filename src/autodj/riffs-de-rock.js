/**
 * LA GRAMÁTICA DEL RIFF DE ROCK (2026-11-03, PLAN-DIEZ 4.4). En F0 salieron las plantillas con nombre de canción
 * (band-composer-data, RIFF_TEMPLATES) y rock, hardrock, punk, grunge y funkrock se quedaron con figuras de un compás
 * sueltas: la rítmica, el bajo y el bombo tocaban cada uno la suya y ninguna era de la canción. Metal ya tenía «riff de
 * la canción» (riffs-de-metal.js). Esto lleva la idea a los cinco, pero en vez de celdas escritas a mano la canción
 * ESCRIBE la suya con una gramática:
 *   · célula de dos compases — el primero afirma; el segundo repite su primera mitad y contesta en la segunda;
 *   · respuesta — en la segunda mitad de la frase de ocho, el segundo compás contesta de otra manera y acaba en casa;
 *   · variación al cuarto — el compás que cierra cada frase de cuatro gira (cambio de acorde, vuelta, anticipación).
 *   Verso: [A1 A2 A1 V(A2) · A1 B2 A1 V(B2)]. El estribillo ABRE la misma célula: los golpes fuertes, más largos.
 * El ritmo y las notas se sortean por canción con el vocabulario de cada idioma, y la repetición sale de la forma: así
 * dos canciones no comparten célula y dentro de una el riff se reconoce. Lo tocan la rítmica en power chords
 * (guitarra-del-riff.js), el bajo (riff-de-bajo-de-cancion.js) y el bombo, que dobla sus golpes fuertes
 * (baterista-de-la-banda.js). La cara lo pide con `riffDeBajo` en recetas-y-paletas-data.
 *
 * Figura: [paso, intervalo, duración, desvío de velocity, gesto?]. El gesto es solo de la guitarra (el bajo no lo ve):
 *   sola — una cuerda, sin la quinta del power chord (bordón al aire, nota de un lick);
 *   doble — doble cuerda: la otra nota a ese intervalo en vez de la quinta;
 *   bend — estirar la cuerda (cents) hacia la nota de arriba;
 *   muteada — la cuerda apagada con la mano izquierda, el «chuck» percusivo del funk.
 * Vocabulario propio, no transcripción: `npm run check:ganchos` sortea cien canciones por idioma contra la lista negra.
 * Cuelga de RiffDeBajoDeCancion (sin global nuevo).
 */
(function () {
  'use strict';

  const cualquiera = (aleatorio, lista) => lista[Math.floor(aleatorio() * lista.length)];
  function conPeso(aleatorio, opciones) {
    const total = opciones.reduce((suma, [, peso]) => suma + peso, 0);
    let tirada = aleatorio() * total;
    for (const [valor, peso] of opciones) { tirada -= peso; if (tirada <= 0) return valor; }
    return opciones[opciones.length - 1][0];
  }
  // El desvío de velocity separa lo que manda (el golpe que el bombo dobla, ≥ −6) de lo que rellena.
  const FUERTE = 0;
  const DEBIL = -10;
  const AL_AIRE = -16;
  const MUTEADA = -34;

  // Escribe un compás del idioma: dónde cae la púa (probabilidad por lugar de la semicorchea) y qué nota en cada golpe.
  // `desde` permite reescribir solo la segunda mitad (la contestación de la célula) conservando la primera.
  function escribirCompas(idioma, aleatorio, desde = 0, base = []) {
    const nuevos = [];
    for (let paso = desde; paso < 16; paso += 1) {
      const lugar = ['tiempo', 'e', 'y', 'a'][paso % 4];
      if (paso === 0 || paso === desde || aleatorio() < idioma.ataque[lugar]) nuevos.push(paso);
    }
    // La mitad heredada se copia tal cual, gesto incluido: es la que hace reconocible la célula.
    const compas = base.filter((golpe) => golpe[0] < desde).map((golpe) => golpe.slice());
    nuevos.forEach((paso, indice) => {
      const siguiente = indice + 1 < nuevos.length ? nuevos[indice + 1] : 16;
      const fuerte = paso % 4 === 0 || paso === 14;
      const intervalo = paso === 0 ? 0 : conPeso(aleatorio, fuerte ? idioma.fuertes : idioma.debiles);
      compas.push(idioma.decorar([paso, intervalo, Math.max(1, Math.min(idioma.durMaxima, siguiente - paso)), fuerte ? FUERTE : DEBIL], aleatorio));
    });
    return compas;
  }
  // El cierre de la respuesta vuelve a casa: el último golpe fuerte, a la raíz (o a la octava si el riff vive arriba).
  function aCasa(compas) {
    const ultimoFuerte = [...compas].reverse().find((golpe) => golpe[3] >= -6 && golpe[0] >= 8);
    return compas.map((golpe) => (golpe === ultimoFuerte ? [golpe[0], golpe[1] === 12 ? 12 : 0, golpe[2], golpe[3]] : golpe));
  }
  // El estribillo abre la célula: quedan los golpes fuertes y cada uno suena hasta el siguiente; el segundo sube.
  function abrir(compas, subida) {
    const fuertes = compas.filter((golpe) => golpe[3] >= -6 && !(golpe[4] && golpe[4].muteada));
    const golpes = fuertes.length ? fuertes : compas.slice(0, 1);
    return golpes.map((golpe, indice) => {
      const siguiente = indice + 1 < golpes.length ? golpes[indice + 1][0] : 16;
      const intervalo = indice === golpes.length - 1 && golpe[0] >= 8 ? subida : golpe[1];
      return [golpe[0], intervalo, Math.max(2, siguiente - golpe[0]), FUERTE + 2];
    });
  }

  // Bordón y doble cuerda del rock: la raíz débil suena al aire, sin quinta, debajo de las notas que mandan; la nota
  // fuerte de la pentatónica lleva su compañera a la cuarta o a la tercera menor, como se toca con dos dedos.
  const DOBLE_DE = { 3: 4, 5: 5, 7: 3, 10: 5 };
  const IDIOMAS = {
    rock: {
      ataque: { tiempo: 0.85, e: 0.08, y: 0.55, a: 0.22 },
      fuertes: [[0, 5], [7, 2], [5, 2], [10, 2], [3, 1.5], [12, 0.8]],
      debiles: [[0, 6], [3, 1.4], [5, 1.4], [7, 1.2], [10, 1.2]],
      durMaxima: 4,
      decorar(golpe, aleatorio) {
        if (golpe[3] < -6 && golpe[1] === 0) return [golpe[0], 0, Math.min(golpe[2], 2), AL_AIRE, { sola: true }];
        if (golpe[3] >= -6 && DOBLE_DE[golpe[1]] && aleatorio() < 0.5) return [...golpe.slice(0, 4), { doble: DOBLE_DE[golpe[1]] }];
        return golpe;
      },
      // La anticipación: el acorde del compás siguiente entra en la última semicorchea y se liga por encima de la barra.
      variar(compas, aleatorio) {
        const sinFinal = compas.filter((golpe) => golpe[0] < 12);
        return [...sinFinal, [12, conPeso(aleatorio, [[10, 2], [7, 2], [5, 1]]), 2, DEBIL], [15, conPeso(aleatorio, [[5, 2], [7, 1], [3, 1]]), 1, FUERTE]];
      },
      subidas: [7, 10, 5],
      bajistas: ['dobla', 'raiz'],
    },
    // Corcheas de power chord sin parar y el acorde que cambia en el cuarto tiempo: es lo que hace correr al punk.
    punk: {
      ataque: { tiempo: 1, e: 0, y: 1, a: 0 },
      fuertes: [[0, 1]],
      debiles: [[0, 1]],
      durMaxima: 2,
      decorar: (golpe) => golpe,
      variar(compas, aleatorio) {
        // La cuarta frase empuja: el último tiempo a semicorcheas, subiendo hacia el uno siguiente.
        const destino = conPeso(aleatorio, [[7, 3], [5, 2], [10, 1], [3, 1]]);
        return [...compas.filter((golpe) => golpe[0] < 12), [12, destino, 1, FUERTE], [13, destino, 1, DEBIL], [14, destino, 1, FUERTE], [15, destino, 1, DEBIL]];
      },
      subidas: [5, 7, 3],
      bajistas: ['dobla', 'raiz'],
    },
    // El riff de blues: la pentatónica con la quinta bemol, la tercera que se estira hacia la mayor y una respuesta de
    // notas sueltas que vuelve a casa. Es la otra mitad del hardrock: el riff pregunta, el lick contesta.
    hardrock: {
      ataque: { tiempo: 0.8, e: 0.12, y: 0.6, a: 0.3 },
      fuertes: [[0, 5], [7, 2.2], [5, 2], [10, 1.8], [3, 1.4]],
      debiles: [[0, 2], [3, 2], [5, 1.6], [6, 1.2], [7, 1.4], [10, 1.6], [12, 0.8]],
      durMaxima: 4,
      decorar(golpe, aleatorio) {
        if (golpe[3] < -6 && (golpe[1] === 3 || golpe[1] === 5) && aleatorio() < 0.5) return [...golpe.slice(0, 4), { sola: true, bend: golpe[1] === 3 ? 100 : 200 }];
        if (golpe[3] < -6 && golpe[1] !== 0) return [...golpe.slice(0, 4), { sola: true }];
        return golpe;
      },
      // La vuelta de blues: la segunda mitad baja por la escala en notas sueltas hasta la raíz.
      variar(compas, aleatorio) {
        const bajada = cualquiera(aleatorio, [[10, 7, 5, 7, 3, 0], [12, 10, 7, 10, 5, 0], [7, 5, 6, 3, 5, 0]]);
        return [...compas.filter((golpe) => golpe[0] < 8), ...[8, 10, 11, 12, 14, 15].map((paso, indice) => [paso, bajada[indice], paso === 15 ? 1 : 2, indice === 5 ? FUERTE : DEBIL, { sola: true }])];
      },
      subidas: [10, 7, 5],
      bajistas: ['dobla', 'contesta'],
    },
    // Medio tiempo pesado: pocas púas, notas que se dejan sonar y el roce de la segunda menor, el tritono y la sexta menor.
    grunge: {
      ataque: { tiempo: 0.75, e: 0.05, y: 0.35, a: 0.12 },
      fuertes: [[0, 4], [1, 1.4], [6, 1.2], [8, 1.2], [10, 1.4], [5, 1.4], [3, 1.2]],
      debiles: [[0, 3], [1, 1], [3, 1.2], [5, 1], [6, 0.8]],
      durMaxima: 6,
      decorar: (golpe) => golpe,
      // El arrastre cromático hacia el uno: dos semitonos por encima de la raíz que caen sobre ella.
      variar(compas) {
        return [...compas.filter((golpe) => golpe[0] < 10), [10, 2, 2, DEBIL], [12, 1, 2, FUERTE], [14, 1, 2, DEBIL]];
      },
      subidas: [8, 6, 10],
      bajistas: ['dobla', 'raiz'],
    },
    // La célula sincopada de semicorcheas: notas sueltas cortas, la octava que pica y las muteadas que llevan el pulso.
    funkrock: {
      ataque: { tiempo: 0.7, e: 0.45, y: 0.5, a: 0.55 },
      fuertes: [[0, 4], [12, 2], [10, 2], [7, 1.5], [3, 1.2]],
      debiles: [[0, 2], [12, 1.4], [10, 1.4], [3, 1.2], [5, 1], [2, 0.8]],
      durMaxima: 2,
      decorar(golpe, aleatorio) {
        if (golpe[3] < -6 && aleatorio() < 0.45) return [golpe[0], golpe[1], 1, MUTEADA, { sola: true, muteada: true }];
        return [golpe[0], golpe[1], Math.min(golpe[2], 2), golpe[3], { sola: true }];
      },
      // El cuarto compás para en seco y remata con la octava: el hueco es medio groove.
      variar(compas, aleatorio) {
        return [...compas.filter((golpe) => golpe[0] < 10), [14, 12, 1, FUERTE, { sola: true }], [15, conPeso(aleatorio, [[10, 2], [7, 1]]), 1, DEBIL, { sola: true }]];
      },
      subidas: [10, 12, 7],
      bajistas: ['dobla', 'contesta'],
    },
  };
  // El paso con que el bajo vuelve al principio de la frase (riffs-de-crossover, fraseoDelBajista), por idioma.
  const VUELTAS_DEL_BAJO = {
    rock: [[[12, 7, 2, -4], [14, 5, 1, -8], [15, 3, 1, -8]], [[12, 10, 2, -4], [14, 11, 2, -6]]],
    punk: [[[12, 7, 2, 0], [14, 7, 2, -6]], [[12, 5, 2, 0], [14, 7, 2, -6]]],
    hardrock: [[[12, 3, 1, -6], [13, 4, 1, -8], [14, 7, 2, -4]], [[12, 10, 2, -4], [14, 7, 1, -6], [15, 6, 1, -8]]],
    grunge: [[[12, 2, 2, -4], [14, 1, 2, -4]], [[12, 8, 2, -4], [14, 6, 2, -6]]],
    funkrock: [[[12, 12, 1, -4], [13, 10, 1, -8], [14, 7, 1, -6], [15, 5, 1, -8]], [[12, 0, 1, 0], [14, 12, 1, -4], [15, 10, 1, -8]]],
  };

  // El punk escribe sus compases por ACORDE, no por nota: tres tiempos en un grado y el cuarto en otro. La mano es de la
  // canción: corcheas enteras, el hueco antes del uno, el empujón a semicorcheas del cuarto tiempo o la anticipación
  // que adelanta el acorde siguiente.
  const MANOS_DE_PUNK = [
    [0, 2, 4, 6, 8, 10, 12, 14],
    [0, 2, 4, 6, 8, 10, 12],
    [0, 2, 4, 6, 8, 10, 12, 13, 14, 15],
    [0, 2, 4, 6, 8, 10, 11, 14],
    [0, 3, 4, 6, 8, 11, 12, 14],
  ];
  function compasDePunk(aleatorio, grado, mano) {
    const cambio = conPeso(aleatorio, [[5, 3], [7, 3], [3, 2], [10, 2], [8, 1]]);
    const dondeCambia = conPeso(aleatorio, [[12, 4], [10, 1], [14, 1]]);
    return mano.map((paso, indice) => {
      const siguiente = indice + 1 < mano.length ? mano[indice + 1] : 16;
      return [paso, paso >= dondeCambia ? cambio : grado, Math.max(1, Math.min(2, siguiente - paso)), paso % 8 === 0 ? FUERTE : DEBIL + 2];
    });
  }

  // UN MOTIVO DE DOS O TRES NOTAS REPETIDO NO ES UN RIFF NUESTRO. Medido con check:ganchos sobre cien canciones por idioma:
  // casi todo lo que se parecía a un gancho conocido era eso, la misma figurita de la pentatónica dos veces seguidas
  // (raíz-tercera-raíz, raíz-tercera-cuarta). Es el contorno más gastado del género, así que la gramática no lo escribe:
  // si una célula de dos compases lo lleva, se vuelve a sortear (con el mismo azar: la canción sigue siendo la misma).
  const LARGO_DEL_MOTIVO_GASTADO = 4;
  function llevaMotivoGastado(compases) {
    const alturas = compases.flatMap((compas) => [...compas].sort((a, b) => a[0] - b[0]).map((golpe) => golpe[1]))
      .filter((altura, indice, todas) => indice === 0 || altura !== todas[indice - 1]);
    const saltos = alturas.slice(1).map((altura, indice) => altura - alturas[indice]);
    // Cuatro saltos que repiten la figura: el vaivén 0-3-0-3-0 o la de tres notas que vuelve a empezar, 0-3-5-0-3.
    for (const periodo of [2, 3]) {
      const largo = LARGO_DEL_MOTIVO_GASTADO;
      let seguidos = 0;
      for (let indice = periodo; indice < saltos.length; indice += 1) {
        seguidos = saltos[indice] === saltos[indice - periodo] ? seguidos + 1 : 0;
        if (seguidos + periodo >= largo) return true;
      }
    }
    // La nota pivote que no es la raíz, alternada con otras (7-x-7-y-7): el arpegio de cuerda saltada más reconocible
    // que hay. El pivote en la raíz es el bordón del rock y se queda.
    for (let inicio = 0; inicio + 4 < alturas.length; inicio += 1) {
      const pivote = alturas[inicio];
      if (pivote !== 0 && [2, 4].every((salto) => alturas[inicio + salto] === pivote)) return true;
    }
    return false;
  }
  const INTENTOS = 40;
  function celulasGastadas(riff) {
    return [riff.frase, riff.fraseDelEstribillo].reduce((suma, frase) => suma + [0, 2, 4, 6].filter((compas) => llevaMotivoGastado(frase.slice(compas, compas + 2))).length, 0);
  }

  function riffDelIdioma(nombre) {
    const escribir = escritorDelIdioma(nombre);
    return function (aleatorio) {
      let mejor = null; let gastadasDelMejor = Infinity;
      for (let intento = 0; intento < INTENTOS && gastadasDelMejor > 0; intento += 1) {
        const riff = escribir(aleatorio);
        const gastadas = celulasGastadas(riff);
        if (gastadas < gastadasDelMejor) { mejor = riff; gastadasDelMejor = gastadas; }
      }
      return mejor;
    };
  }

  function escritorDelIdioma(nombre) {
    const idioma = IDIOMAS[nombre];
    return function (aleatorio) {
      let a1; let a2; let b2;
      if (nombre === 'punk') {
        const mano = cualquiera(aleatorio, MANOS_DE_PUNK);
        a1 = compasDePunk(aleatorio, 0, mano);
        a2 = compasDePunk(aleatorio, conPeso(aleatorio, [[5, 2], [7, 2], [3, 1], [10, 1], [8, 1]]), mano);
        b2 = compasDePunk(aleatorio, conPeso(aleatorio, [[0, 2], [3, 1], [5, 1]]), mano).map((golpe) => (golpe[0] >= 12 ? [golpe[0], 7, golpe[2], golpe[3]] : golpe));
      } else {
        a1 = escribirCompas(idioma, aleatorio);
        a2 = escribirCompas(idioma, aleatorio, 8, a1);
        b2 = aCasa(escribirCompas(idioma, aleatorio, 8, a1));
      }
      const v1 = idioma.variar(a2, aleatorio);
      const v2 = idioma.variar(b2, aleatorio);
      const subida = cualquiera(aleatorio, idioma.subidas);
      // EL ESTRIBILLO QUE NO ABRE (2026-12-05, juez de caras: punk hardcore con 4 ataques de guitarra por compás donde su
      // carta pide las 8 corcheas). Abrir el estribillo en acordes largos es del punk melódico; el hardcore no afloja:
      // sigue a corcheas, todas fuertes, y la segunda mitad del compás de respuesta sube. `estribilloACorcheas` en la receta.
      const sinAbrir = nombre === 'punk' && ((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {}).estribilloACorcheas === true;
      const aCorcheas = (compas, grado) => compas.map((golpe) => [golpe[0], grado !== null && golpe[0] >= 8 ? grado : golpe[1], golpe[2], FUERTE + 2]);
      const c1 = sinAbrir ? aCorcheas(a1, null) : abrir(a1, 0);
      const c2 = sinAbrir ? aCorcheas(a2, subida) : abrir(a2, subida);
      const frase = [a1, a2, a1, v1, a1, b2, a1, v2];
      const fraseDelEstribillo = [c1, c2, c1, v1, c1, c2, c1, v2].map((compas, indice) => (indice % 4 === 3 ? abrir(compas, subida) : compas));
      return {
        figuras: [a1, a2], frase, fraseDelEstribillo,
        // La cara puede pedir su bajista (receta.bajistaDelRiff; himno-estadio: corcheas de raíz, 11-21). El sorteo se hace
        // igual, para que el azar de la canción no se corra y el resto del riff salga el mismo.
        bajista: ((sorteado) => String(((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {}).bajistaDelRiff || '') || sorteado)(cualquiera(aleatorio, idioma.bajistas)),
        vueltaDelBajo: cualquiera(aleatorio, VUELTAS_DEL_BAJO[nombre]),
        // La segunda pasada del verso cambia quién contesta: el riff es el mismo y la canción avanza.
        pasadasDelVerso: [frase, [a1, b2, a1, v2, a1, a2, a1, v1]],
        pasadasDelEstribillo: [fraseDelEstribillo],
      };
    };
  }

  const IDIOMA_DE_LA_CARA = { 'riff-rock': 'rock', 'riff-punk': 'punk', 'riff-hardrock': 'hardrock', 'riff-grunge': 'grunge', 'riff-funkrock': 'funkrock' };
  if (window.RiffDeBajoDeCancion && typeof window.RiffDeBajoDeCancion.registrarRiffDeBanda === 'function') {
    for (const [cara, idioma] of Object.entries(IDIOMA_DE_LA_CARA)) window.RiffDeBajoDeCancion.registrarRiffDeBanda(cara, riffDelIdioma(idioma), 3);
  }
})();
