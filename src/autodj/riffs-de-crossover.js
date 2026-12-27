/**
 * LOS RIFFS DE LA BANDA DE TRES (2026-10-31, el usuario: «no me parece que varíe mucho de una canción a otra… los riffs se
 * pueden mejorar y variar mucho más»). Medido: 7 de 9 canciones arrancaban con el mismo compás, porque el riff salía de
 * cuatro celdas escritas a mano. Ahora cada canción escribe el suyo con tres decisiones:
 *   · el VOCABULARIO: qué notas usa (cromático, octavas, tritono, frigio, blues…);
 *   · el RITMO: dónde cae la púa, con golpes, muteos y huecos;
 *   · la FORMA de la frase de ocho compases: hipnótica, de pregunta y respuesta o que se abre al final.
 * Vocabulario propio, no transcripción. Figura: [paso, intervalo, duración, desvío de velocity].
 * Cuelga de RiffDeBajoDeCancion (sin global nuevo).
 */
(function () {
  'use strict';

  const VOCABULARIOS = [
    [0, 3, 5, 6, 7, 5, 3],          // blues con la quinta bemol
    [0, 12, 0, 10, 12, 7],          // octavas que botan
    [0, 1, 0, 6, 7, 6],             // frigio y tritono
    [0, 0, 3, 4, 5, 6, 7],          // subida cromática
    [12, 10, 7, 6, 5, 3, 0],        // caída desde la octava
    [0, 7, 0, 5, 0, 3],             // pedal: siempre vuelve a la raíz
    [0, 2, 3, 5, 7, 10],            // pentatónica con la novena: la línea funk
    [0, 6, 0, 6, 5, 3],             // tritono machacón
    [0, 3, 0, 5, 6, 5, 3, 0],       // la vuelta a la raíz por la blue note
    [0, -2, 0, 3, 5, -2],           // pedal con la séptima por debajo
    [0, 7, 6, 5, 3, 1],             // caída cromática desde la quinta
  ];
  // x = golpe, o = golpe débil, - = semicorchea muteada, . = silencio, = = la nota anterior sigue sonando.
  const RITMOS = [
    'x-o-x--ox-o-x-o-', 'x--x--x-x--x--x-', 'x=-ox=-ox=-ox-o-', 'x.ox.ox.x.ox.oxo',
    'x-x.x-x.x-x.xoxo', 'x==-o-x-.-x-o-x-', 'x...x.o.x...x.ox', 'x-oxx-o-.ox-x-o-',
    'xxx.xxx.xxx.x.x.', 'x=o=x=o=x=ooxoxo', 'x..xo.x.x..xo.x.', 'x-.-x-.ox-.-xoxo',
    'x-.xx-.xx-.xx-x-', 'x.x.-x.xx.x.-x.x', 'x=.xx=.x.xx.x=ox',
  ];
  const FORMAS = ['AAABAAAC', 'ABABACAD', 'AABBAACC', 'ABABABAC', 'ABCDABCE', 'AAABCCCD', 'ABACABAD'];
  const DESVIO = { x: 4, o: -10, '-': -24 };
  const COLAS_LARGAS = [
    [[0, 0, 6, 0], [6, 1, 2, -8], [8, 3, 6, -2], [14, 5, 2, -6]],
    [[0, 7, 8, 0], [8, 6, 4, -4], [12, 5, 2, -6], [14, 3, 2, -8]],
    [[0, 0, 8, 0], [8, 3, 4, -4], [12, 5, 4, -2]],
    [[0, 6, 6, 0], [6, 5, 2, -8], [8, 3, 6, -4], [14, 1, 2, -8]],
    [[0, 5, 4, 0], [4, 6, 4, -2], [8, 7, 8, 2]],
    [[0, 10, 4, 0], [4, 7, 4, -4], [8, 5, 4, -4], [12, 3, 2, -6], [14, 1, 2, -8]],
  ];
  const CIERRES = [
    [[[0, 0, 6, 8], [6, 0, 2, -4], [8, 3, 4, 2], [12, 5, 2, -2], [14, 6, 2, 0]], [[0, 7, 6, 8], [6, 6, 2, -4], [8, 5, 4, 2], [12, 3, 2, -2], [14, 0, 2, 0]]],
    [[[0, 0, 4, 8], [4, 0, 2, -6], [6, 3, 2, 0], [8, 0, 4, 6], [12, 6, 4, 2]], [[0, 5, 4, 6], [4, 3, 2, -6], [6, 1, 2, 0], [8, 0, 8, 8]]],
    [[[0, 0, 8, 8], [8, 6, 4, 4], [12, 5, 4, 0]], [[0, 3, 8, 6], [8, 1, 4, 2], [12, 0, 4, 4]]],
    [[[0, 0, 2, 8], [2, 0, 2, 0], [4, 0, 2, 4], [6, 3, 2, 0], [8, 0, 2, 8], [10, 0, 2, 0], [12, 5, 2, 4], [14, 6, 2, 2]], [[0, 7, 4, 8], [4, 6, 4, 2], [8, 5, 4, 4], [12, 0, 4, 6]]],
  ];

  // EL BAJISTA NO ES UN ECO (2026-10-31, el usuario: «el fraseo del bajo siempre es el mismo»). Doblar la guitarra compás
  // a compás lo hacía todo una sola línea. Cada canción trae su bajista: el que dobla, el que se queda en la raíz y deja
  // volar la guitarra, el que salta de octava y el que contesta. Todos cierran la frase de cuatro con su paso de vuelta.
  const BAJISTAS = ['dobla', 'raiz', 'octavas', 'contesta'];
  const VUELTAS_DEL_BAJO = [[[12, 7, 1, -4], [13, 5, 1, -8], [14, 3, 1, -6], [15, 1, 1, -8]], [[12, 0, 1, 0], [13, 0, 1, -12], [14, 10, 1, -4], [15, 11, 1, -4]], [[12, 3, 2, -2], [14, 2, 1, -8], [15, 1, 1, -6]]];
  const CONTESTA = [0, 7, 5, 3, 10, 7];
  // EL BAJO DE ESTADIO (2026-11-21, carta de hardrock:himno-estadio «bajo en corcheas», 6-8 ataques; doblando el riff daba
  // 5): corcheas de raíz debajo del riff, sin seguir su ritmo, y la misma vuelta al cerrar la frase de cuatro. Solo lo
  // toca la cara que lo pide (receta.bajistaDelRiff: 'corcheas'); no entra en el sorteo.
  const CORCHEAS_DE_RAIZ = [0, 2, 4, 6, 8, 10, 12, 14].map((paso) => [paso, 0, 2, paso % 4 === 0 ? 0 : -8]);
  function fraseoDelBajista(figura, bajista, compasEnLaFrase, vuelta) {
    if (bajista === 'corcheas') return compasEnLaFrase % 4 === 3 ? [...CORCHEAS_DE_RAIZ.filter(([paso]) => paso < 12), ...vuelta] : CORCHEAS_DE_RAIZ;
    const reescrita = figura.map(([paso, intervalo, dur, desvio], indice) => {
      if (bajista === 'raiz') return [paso, 0, dur, desvio];
      if (bajista === 'octavas') return [paso, indice % 2 ? 12 : 0, dur, desvio];
      if (bajista === 'contesta') return [paso, paso < 8 ? 0 : CONTESTA[indice % CONTESTA.length], dur, desvio];
      return [paso, intervalo, dur, desvio];
    });
    return compasEnLaFrase % 4 === 3 ? [...reescrita.filter(([paso]) => paso < 12), ...vuelta] : reescrita;
  }

  const cualquiera = (lista, aleatorio) => lista[Math.floor(aleatorio() * lista.length)];

  function figuraDe(ritmo, vocabulario, arranque) {
    const figura = [];
    let lugar = arranque;
    for (let paso = 0; paso < ritmo.length; paso += 1) {
      const signo = ritmo[paso];
      if (signo === '=' || signo === '.') continue;
      let dur = 1;
      while (ritmo[paso + dur] === '=') dur += 1;
      // El muteo no cambia de nota: la mano sigue sobre la cuerda.
      if (signo === 'x' || (signo === 'o' && paso % 4 !== 0)) lugar += 1;
      const intervalo = paso === 0 ? 0 : vocabulario[lugar % vocabulario.length];
      figura.push([paso, intervalo, dur, DESVIO[signo]]);
    }
    return figura;
  }

  // EL RIFF SE DESARROLLA (2026-11-01, el usuario: «muy limitados, repetitivos, un poco pobres»). Medido: el segundo verso y
  // el segundo estribillo eran copias del primero y no se estrenaba nada desde el compás 43 de 96. Cada pasada transforma
  // el mismo motivo, como hace una banda al volver a un riff: sigue siendo su canción, pero ya no el mismo compás.
  const conPedal = (intervalo) => ((intervalo % 12) + 12) % 12 === 0;
  // Sube el dibujo y deja el pedal donde está.
  const transponer = (figura, semitonos) => figura.map(([paso, intervalo, dur, desvio]) => [paso, conPedal(intervalo) ? intervalo : intervalo + semitonos, dur, desvio]);
  // El dibujo al revés, contra la octava.
  const invertir = (figura) => figura.map(([paso, intervalo, dur, desvio]) => [paso, conPedal(intervalo) ? intervalo : 12 - intervalo, dur, desvio]);
  // Lo mismo, con el acento en otro sitio; el uno sigue siendo de la raíz.
  function desplazar(figura, pasos) {
    const movida = figura.map(([paso, intervalo, dur, desvio]) => {
      const nuevo = (paso + pasos) % 16;
      return [nuevo, intervalo, Math.min(dur, 16 - nuevo), desvio];
    }).sort((golpeA, golpeB) => golpeA[0] - golpeB[0]);
    return movida[0][0] === 0 ? movida : [[0, 0, Math.min(movida[0][0], 2), 4], ...movida];
  }
  // Pregunta de una figura, respuesta de otra.
  const mitades = (pregunta, respuesta) => [...pregunta.filter(([paso]) => paso < 8), ...respuesta.filter(([paso]) => paso >= 8)];
  // Los golpes fuertes fuera del ancla saltan de octava: el riff se abre.
  const abrirOctava = (figura) => figura.map(([paso, intervalo, dur, desvio]) => [paso, desvio > 0 && paso % 8 !== 0 ? intervalo + 12 : intervalo, dur, desvio]);
  // Los huecos se llenan de púa muteada: más nervio sin cambiar las notas.
  function rellenar(figura) {
    const conPua = [];
    figura.forEach((golpe, indice) => {
      conPua.push(golpe);
      const fin = golpe[0] + golpe[2];
      const siguiente = figura[indice + 1] ? figura[indice + 1][0] : 16;
      for (let paso = fin; paso < siguiente; paso += 2) conPua.push([paso, 0, 1, -24]);
    });
    return conPua;
  }

  // CADA CANCIÓN MUTA SU RITMO Y SUS NOTAS (2026-11-16, el usuario: «las melodías de fusión más rage son siempre muy iguales:
  // ¿podemos añadir más variación sin perder identidad?»). Medido sobre 40 canciones: una pareja de cada doce compartía el
  // ritmo exacto del riff (66 de 780) y otra tanto el del estribillo (64): con quince ritmos escritos a mano, en una tarde
  // de radio el mismo golpe de púa volvía. Ahora el ritmo y el vocabulario elegidos son la SEMILLA: la canción cambia uno a
  // tres golpes del ritmo (sin tocar el uno, que es de la raíz) y una o dos notas del vocabulario por su vecina en la escala
  // del género. Sigue siendo un riff de crossover —mismos signos, mismas notas posibles—, pero el de esta canción.
  const SIGNOS_VECINOS = { x: ['o', '.', '-', 'x'], o: ['x', '.', '-'], '-': ['x', 'o', '.'], '.': ['x', 'o', '-'], '=': ['.', 'x', '-'] };
  const NOTAS_DEL_IDIOMA = [-2, 0, 1, 2, 3, 5, 6, 7, 10, 12];
  function mutarRitmo(ritmo, aleatorio) {
    const signos = [...ritmo];
    const cambios = 1 + Math.floor(aleatorio() * 3);
    for (let cambio = 0; cambio < cambios; cambio += 1) {
      const paso = 1 + Math.floor(aleatorio() * (signos.length - 1));
      signos[paso] = cualquiera(SIGNOS_VECINOS[signos[paso]] || ['x'], aleatorio);
    }
    // Una ligadura sin nota delante no suena: queda en silencio.
    for (let paso = 1; paso < signos.length; paso += 1) if (signos[paso] === '=' && /[.-]/.test(signos[paso - 1])) signos[paso] = '.';
    return signos.join('');
  }
  function mutarVocabulario(vocabulario, aleatorio) {
    const notas = vocabulario.slice();
    const cambios = 1 + (aleatorio() < 0.5 ? 1 : 0);
    for (let cambio = 0; cambio < cambios; cambio += 1) {
      const lugar = 1 + Math.floor(aleatorio() * (notas.length - 1));
      const enElIdioma = NOTAS_DEL_IDIOMA.indexOf(notas[lugar]);
      const vecina = enElIdioma < 0 ? cualquiera(NOTAS_DEL_IDIOMA, aleatorio)
        : NOTAS_DEL_IDIOMA[Math.max(0, Math.min(NOTAS_DEL_IDIOMA.length - 1, enElIdioma + (aleatorio() < 0.5 ? -1 : 1)))];
      notas[lugar] = vecina;
    }
    return notas;
  }

  function escribir(aleatorio) {
    const vocabulario = mutarVocabulario(cualquiera(VOCABULARIOS, aleatorio), aleatorio);
    const ritmo = mutarRitmo(cualquiera(RITMOS, aleatorio), aleatorio);
    const forma = cualquiera(FORMAS, aleatorio);
    const otroRitmo = mutarRitmo(cualquiera(RITMOS, aleatorio), aleatorio);
    const cola = cualquiera(COLAS_LARGAS, aleatorio);
    // A es el riff; B le cambia las notas; C le cambia el ritmo; D abre en notas largas; E es la vuelta final.
    const compases = {
      A: figuraDe(ritmo, vocabulario, 0),
      B: figuraDe(ritmo, vocabulario, 2 + Math.floor(aleatorio() * 3)),
      C: figuraDe(otroRitmo, vocabulario, 0),
      D: cola,
      E: figuraDe(otroRitmo, cualquiera(VOCABULARIOS, aleatorio), 1),
    };
    // Un riff por sección: el estribillo cambia de ritmo y de notas, pero nace del mismo vocabulario que el verso.
    const ritmoDelEstribillo = mutarRitmo(cualquiera(RITMOS.filter((candidato) => candidato !== ritmo), aleatorio), aleatorio);
    const estribillo = figuraDe(ritmoDelEstribillo, vocabulario, 1);
    const respuesta = figuraDe(ritmoDelEstribillo, vocabulario, 3);
    const salto = cualquiera([5, 7, -2, 3], aleatorio);
    const otraCola = cualquiera(COLAS_LARGAS.filter((candidata) => candidata !== cola), aleatorio);
    const segundaPasada = { A: compases.A, B: transponer(compases.B, salto), C: rellenar(compases.C), D: otraCola, E: mitades(compases.E, compases.A) };
    const terceraPasada = {
      A: desplazar(compases.A, cualquiera([2, 3, 6], aleatorio)), B: invertir(compases.B),
      C: mitades(compases.C, transponer(compases.A, salto)), D: abrirOctava(cola), E: rellenar(compases.E),
    };
    const frase = [...forma].map((letra) => compases[letra]);
    const estribilloQueCambia = mitades(estribillo, transponer(respuesta, salto));
    const fraseDelEstribillo = [estribillo, estribillo, respuesta, estribillo, estribillo, estribillo, respuesta, compases.E];
    const estribilloAbierto = abrirOctava(estribillo);
    const respuestaAbierta = abrirOctava(respuesta);
    return {
      figuras: [compases.A, compases.B],
      frase,
      fraseDelEstribillo,
      pasadasDelVerso: [frase, [...forma].map((letra) => segundaPasada[letra]), [...forma].map((letra) => terceraPasada[letra])],
      pasadasDelEstribillo: [
        fraseDelEstribillo,
        [estribillo, respuesta, estribillo, estribilloQueCambia, estribillo, respuesta, estribilloQueCambia, otraCola],
        [estribilloAbierto, respuestaAbierta, estribilloAbierto, estribilloQueCambia, rellenar(estribillo), respuestaAbierta, estribilloQueCambia, compases.E],
      ],
      // La segunda mitad del último estribillo junta las dos ideas, medio compás de cada una (variacion-de-la-figura.js).
      frasesDelFinal: window.RiffDeBajoDeCancion.frasesDelFinal(estribillo, respuesta, compases.E, compases.A),
      cierre: cualquiera(CIERRES, aleatorio),
      bajista: cualquiera(BAJISTAS, aleatorio),
      vueltaDelBajo: cualquiera(VUELTAS_DEL_BAJO, aleatorio),
      // Cada cuántos compases frena la banda: la parada en sitio fijo era la misma cadencia en todas las canciones.
      paradaCada: cualquiera([8, 8, 16, 12, 0], aleatorio),
    };
  }

  if (window.RiffDeBajoDeCancion) Object.assign(window.RiffDeBajoDeCancion, { escribirRiffDeBanda: escribir, fraseoDelBajista });
})();
