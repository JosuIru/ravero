/**
 * LOS RIFFS DE METAL SON DE LA CANCIÓN (2026-10-31, el usuario: «a metal le falta mucho para tener la contundencia de
 * las referencias: ritmo, fraseo, sonido, riffs, batería y percusión… para crossover-rage hemos aplicado bastantes
 * cosas que igual te sirven»). Las ocho referencias de referencias/metal.
 *
 * Antes, la rítmica de metal era una MANO de un compás (ritmica-desde-patron: downpicking, galope…) sobre un power
 * chord que solo se movía si el riff de banda se movía, y el bajo iba por su lado. En las referencias no: el riff ES la
 * canción, es una frase que se repite y gira, y guitarra, bajo y bombo lo tocan juntos. Eso es la contundencia.
 *
 * Aquí cada canción escribe su riff una vez con el vocabulario de su cara y lo toca la banda entera, por frases de
 * ocho como el crossover (riff-de-bajo-de-cancion.js → compasDeBanda): el bajo (bass-line-generator), la rítmica en
 * power chords (guitarra-del-riff.js) y el bombo, que dobla los golpes fuertes en las caras de groove
 * (baterista-de-la-banda.js). La cara lo pide con `riffDeBajo` en recetas-y-paletas-data.
 *   · riff-thrash — pedal en semicorcheas con púa abajo y las notas del riff acentuadas encima, galope y cromatismo.
 *   · riff-groove — medio tiempo sincopado con huecos, la máquina que machaca staccato y el roce de b2 y b5.
 * [paso, intervalo, duración, desvío de velocity]. Vocabulario propio, no transcripción.
 *
 * VERSO Y ESTRIBILLO NO SON EL MISMO RIFF (10-31 noche, el usuario: «el bajo es lo que más suena y se repite
 * constantemente»). Verso y estribillo tocaban la misma frase, solo más fuerte, y el bajo doblaba a la guitarra nota a
 * nota. Medido contra las ocho referencias: las dos raíces más usadas ocupan 0,85-0,90 de los compases (mediana de las
 * refs 0,63). Ahora el estribillo abre en notas largas y hacia arriba, frente al machaque del verso, y cada canción
 * trae su bajista, que además cierra cada frase de cuatro con su paso de vuelta.
 */
(function () {
  'use strict';

  // La cuerda al aire muteada, debajo de las notas del riff: floja y sin quinta (guitarra-del-riff.js), para que las notas
  // del riff salten encima. Medido 10-31 con −14 y power chord entero: ataques en medios 3,5 → 1,0/s (refs 2,4-5,3), un muro.
  const PEDAL = -24;

  const CELDAS_THRASH = [
    // el pedal que galopa y las notas del riff saltando encima
    [[0, 0, 1, 0], [1, 0, 1, PEDAL], [2, 0, 1, PEDAL], [3, 3, 1, -2], [4, 0, 1, PEDAL], [5, 0, 1, PEDAL], [6, 5, 1, -2], [7, 0, 1, PEDAL],
      [8, 0, 1, -4], [9, 0, 1, PEDAL], [10, 6, 1, -2], [11, 0, 1, PEDAL], [12, 0, 1, PEDAL], [13, 0, 1, PEDAL], [14, 3, 1, -2], [15, 1, 1, -4]],
    // machaque y subida cromática en los acentos
    [[0, 0, 1, 0], [1, 0, 1, PEDAL], [2, 0, 1, -12], [3, 0, 1, PEDAL], [4, 1, 2, -2], [6, 0, 1, -12], [7, 0, 1, PEDAL],
      [8, 3, 2, -2], [10, 0, 1, -12], [11, 0, 1, PEDAL], [12, 5, 1, -2], [13, 6, 1, -4], [14, 5, 1, -6], [15, 3, 1, -6]],
    // el galope (corchea y dos semicorcheas) que cambia de nota a mitad
    [[0, 0, 2, 0], [2, 0, 1, -10], [3, 0, 1, -10], [4, 0, 2, -4], [6, 0, 1, -10], [7, 0, 1, -10],
      [8, 3, 2, -2], [10, 3, 1, -10], [11, 3, 1, -10], [12, 5, 2, -2], [14, 6, 1, -8], [15, 5, 1, -8]],
    // la bajada desde la octava y el pedal que vuelve
    [[0, 0, 2, 0], [2, 12, 1, -4], [3, 10, 1, -6], [4, 7, 1, -6], [5, 6, 1, -6], [6, 5, 1, -6], [7, 3, 1, -6],
      [8, 0, 1, 0], [9, 0, 1, PEDAL], [10, 0, 1, -12], [11, 0, 1, PEDAL], [12, 1, 2, -2], [14, 0, 1, -12], [15, 0, 1, PEDAL]],
  ];
  const CELDAS_GROOVE = [
    // golpe doble, hueco y la b2 que contesta
    [[0, 0, 1, 0], [1, 0, 1, -10], [3, 0, 1, -6], [6, 0, 2, -2], [8, 1, 1, 0], [9, 0, 1, -10], [11, 0, 1, -8], [14, 6, 2, -2]],
    // la raíz que se deja sonar y la respuesta que sube al tritono
    [[0, 0, 3, 0], [3, 0, 1, -8], [4, 0, 1, -10], [6, 3, 2, -2], [8, 0, 1, 0], [10, 0, 1, -8], [11, 5, 2, -4], [13, 6, 1, -6], [14, 5, 2, -4]],
    // para y arranca: el machaque, la octava que pica y la caída desde abajo
    [[0, 0, 1, 0], [2, 0, 1, -10], [3, 0, 1, -8], [4, 12, 2, -4], [7, 0, 1, -6], [8, 0, 1, 0], [9, 0, 1, -12], [10, 0, 1, -10], [11, 0, 1, -12], [12, -2, 4, -2]],
    // la máquina: staccato a semicorcheas en grupos de tres, con el bombo
    [[0, 0, 1, 0], [1, 0, 1, -6], [2, 0, 1, -6], [4, 0, 1, 0], [5, 0, 1, -6], [6, 0, 1, -6], [8, 0, 1, 0], [9, 0, 1, -6], [10, 0, 1, -6], [12, 1, 1, 0], [13, 1, 1, -6], [14, 0, 1, -4], [15, 0, 1, -6]],
    // el tambor tribal: medio tiempo con roce de b2 y b3
    [[0, 0, 2, 0], [4, 0, 2, -4], [6, 1, 2, -4], [8, 0, 2, 0], [11, 0, 1, -6], [12, 3, 2, -4], [14, 1, 2, -6]],
  ];

  // El estribillo abre: notas que suenan y suben, con el empujón 3-3-2, frente al pedal del verso.
  const ESTRIBILLOS_THRASH = [
    [[0, 0, 4, 2], [4, 3, 2, -2], [6, 5, 2, -2], [8, 7, 4, 2], [12, 6, 2, -2], [14, 5, 2, -4]],
    [[0, 0, 3, 2], [3, 0, 3, -2], [6, 3, 2, -2], [8, 5, 3, 2], [11, 5, 3, -2], [14, 6, 2, -4]],
    // El que más suena (26 de 48 compases de estribillo): machaca también la última negra (2026-12-17, juez: la carta de
    // thrash pide chug a semicorcheas, 12-16 ataques, y la canción daba mediana 11). Los otros tres siguen abiertos.
    [[0, 12, 2, 2], [2, 0, 1, -12], [3, 0, 1, -12], [4, 10, 2, 0], [6, 0, 1, -12], [7, 0, 1, -12], [8, 7, 2, 0], [10, 0, 1, -12], [11, 0, 1, -12], [12, 6, 1, 0], [13, 0, 1, -12], [14, 5, 1, -2], [15, 0, 1, -12]],
    [[0, 0, 6, 2], [6, 1, 2, -4], [8, 3, 6, 0], [14, 5, 2, -4]],
  ];
  const ESTRIBILLOS_GROOVE = [
    [[0, 0, 4, 2], [6, 3, 3, -2], [10, 5, 2, -2], [12, 6, 4, 0]],
    [[0, 0, 2, 2], [3, 0, 1, -6], [4, 3, 4, 0], [10, 1, 2, -2], [12, 0, 4, 0]],
    [[0, 0, 6, 2], [6, 10, 2, -4], [8, 7, 6, 0], [14, 6, 2, -4]],
    [[0, 7, 3, 2], [3, 6, 3, -2], [6, 5, 2, -2], [8, 3, 3, 0], [11, 1, 3, -2], [14, 0, 2, -2]],
  ];
  // [paso, intervalo, duración, desvío]: la bajada, el cromatismo y el salto con que el bajo vuelve al principio de la frase.
  const VUELTAS_DEL_BAJO = [
    [[12, 7, 1, -4], [13, 6, 1, -8], [14, 5, 1, -6], [15, 3, 1, -8]],
    [[12, 0, 1, 0], [13, 0, 1, -12], [14, 10, 1, -4], [15, 11, 1, -4]],
    [[12, 3, 2, -2], [14, 2, 1, -8], [15, 1, 1, -6]],
  ];
  // En thrash no hay «contesta»: repartiría notas por las semicorcheas del pedal y emborronaría el riff.
  const BAJISTAS_THRASH = ['dobla', 'raiz'];
  const BAJISTAS_GROOVE = ['dobla', 'raiz', 'contesta'];

  // La vuelta torcida: en la segunda mitad del compás, las notas del riff (no el pedal muteado) cambian de grado.
  const ESCALA_DEL_RIFF = [0, 1, 3, 5, 6, 7, 10];
  function torcer(figura, aleatorio) {
    return figura.map((golpe) => (golpe[0] < 8 || golpe[3] <= PEDAL + 2 ? golpe
      : [golpe[0], ESCALA_DEL_RIFF[Math.floor(aleatorio() * ESCALA_DEL_RIFF.length)], golpe[2], golpe[3]]));
  }

  // La frase de ocho: la figura se afirma tres veces, la cuarta contesta; la segunda vuelta se tuerce y cierra con la
  // tercera celda, que es la que lleva a la frase siguiente.
  // `salidaDelEstribillo` (2026-12-26, riff-power): la figura fija con que el estribillo se lanza al verso, si el estilo la tiene.
  function riffDeFrase(celdas, estribillos, bajistas, salidaDelEstribillo = null) {
    return function (aleatorio) {
      const disponibles = celdas.map((sinUso, indice) => indice);
      const [primera, segunda, tercera] = [0, 1, 2].map(() => celdas[disponibles.splice(Math.floor(aleatorio() * disponibles.length), 1)[0]]);
      const torcida = torcer(primera, aleatorio);
      const quedan = estribillos.map((sinUso, indice) => indice);
      const [firme, respuesta, salidaSorteada] = [0, 1, 2].map(() => estribillos[quedan.splice(Math.floor(aleatorio() * quedan.length), 1)[0]]);
      const salida = salidaDelEstribillo || salidaSorteada;
      const cualquiera = (lista) => lista[Math.floor(aleatorio() * lista.length)];
      const frase = [primera, primera, primera, segunda, primera, primera, torcida, tercera];
      const fraseDelEstribillo = [firme, firme, respuesta, firme, firme, firme, respuesta, salida];
      const bajista = cualquiera(bajistas);
      const vueltaDelBajo = cualquiera(VUELTAS_DEL_BAJO);
      const otraTorcida = torcer(primera, aleatorio);
      const segundaTorcida = torcer(segunda, aleatorio);
      return {
        figuras: [primera, segunda], frase, fraseDelEstribillo, bajista, vueltaDelBajo,
        // EL RIFF CRECE POR PASADAS (11-01): la rítmica no estrenaba nada desde el compás 31-38 de 96. El segundo verso
        // reparte lo mismo de otra manera y el tercero invierte quién manda; el estribillo cambia su respuesta. Mismas celdas: sigue siendo su canción.
        pasadasDelVerso: [frase, [primera, primera, segunda, tercera, primera, primera, otraTorcida, tercera], [segunda, segunda, primera, segunda, segunda, segunda, segundaTorcida, tercera]],
        pasadasDelEstribillo: [fraseDelEstribillo, [respuesta, respuesta, firme, respuesta, firme, firme, respuesta, salida]],
        // Con la solista callada, el bajo de groove se suelta si estaba en la raíz. En thrash no: emborronaría el pedal.
        bajistaSinSolista: bajistas.includes('contesta') ? 'contesta' : null,
      };
    };
  }

  // LAS OTRAS CARAS TAMBIÉN TIENEN RIFF (2026-11-04, el usuario: «suena muy apelotonado, va todo demasiado rápido
  // siempre, y el metal muchas veces es más contundente, denso y pesado que rápido»). Doom, power, black, prog, djent y
  // melodic-death no pedían riff: su rítmica era la mano de un compás y su solista un paseo pentatónico sin relación con
  // nada (medido: 11 de 12 frases de PentatonicMelodyGenerator). Con riff, la banda entera toca lo mismo y la solista
  // conversa con él (solista-de-metal.js). Y el peso se escribe con SILENCIO y notas largas, no con más notas:
  //   · riff-doom — notas que se dejan sonar, el tritono y la b2 que rozan, nada por debajo de la corchea.
  //   · riff-power — el galope (corchea y dos semicorcheas) sobre la raíz, abriendo en el estribillo hacia arriba.
  //   · riff-black — el trémolo picado: la misma nota a semicorcheas, que cambia cada medio compás; el muro helado.
  //   · riff-djent — síncopa de 3+3+2 y 5+5+6 sobre el pedal grave, con huecos donde el silencio pesa (djent y prog).
  // melodic-death toca el de thrash: es el metal europeo de los 80-90 con la solista a terceras encima.
  // EL TRITONO EN CADA RIFF (2026-12-25, juez de caras: CARTA armonía de doom, tritono en el 21 % de las frases y su carta
  // lo pide en tres de cada cuatro). Solo lo llevaban una célula y un estribillo de cuatro: ahora todos pasan por él, en
  // sitios distintos (de paso, de llegada o tenido) para que no sea el mismo gesto.
  const CELDAS_DOOM = [
    [[0, 0, 6, 2], [6, 0, 2, -8], [8, 6, 4, 0], [12, 1, 4, -2]],
    [[0, 0, 4, 2], [4, 0, 2, -10], [6, 6, 2, -2], [8, 5, 4, 0], [12, 0, 4, -4]],
    [[0, 0, 8, 2], [8, 0, 2, -10], [10, 6, 2, -4], [12, 1, 4, -2]],
    [[0, 0, 3, 2], [3, 0, 3, -8], [6, 10, 2, -2], [8, 8, 4, 0], [12, 6, 4, -2]],
  ];
  const ESTRIBILLOS_DOOM = [
    [[0, 0, 8, 2], [8, 6, 8, 0]],
    [[0, 0, 6, 2], [6, 6, 2, -4], [8, 5, 8, 0]],
    [[0, 12, 4, 2], [4, 10, 4, 0], [8, 8, 4, 0], [12, 6, 4, 0]],
    [[0, 0, 4, 2], [4, 6, 4, -2], [8, 5, 4, 0], [12, 3, 4, 0]],
  ];
  // El galope: cada tiempo, corchea y dos semicorcheas sobre el intervalo que le toca.
  const galope = (intervalosPorTiempo) => intervalosPorTiempo.flatMap((intervalo, tiempo) => [[tiempo * 4, intervalo, 2, 0], [tiempo * 4 + 2, intervalo, 1, -10], [tiempo * 4 + 3, intervalo, 1, -10]]);
  // Los intervalos van por la b2, la b6 y el tritono (frigio): el guardián de ganchos cazó la primera versión (0-3-5 y
  // 0-5-7-10) como dos canciones conocidas.
  const CELDAS_POWER = [
    // El mordente del final va a la b7 de abajo (2026-12-26, juez: ROZA, 6,2 % de semitonos contra el acorde). Con la b2 —y su
    // quinta, la b6— la célula que más suena mordía la raíz y la quinta en cada compás; el power europeo dobla por la b7.
    [...galope([0, 0, 0]), [12, 0, 2, 0], [14, -2, 1, -6], [15, 0, 1, -6]],
    galope([0, 0, 1, 3]),
    galope([0, 0, -2, 5]),   // era el tritono: dos tiempos enteros mordiendo la quinta y, con la suya, la raíz (ROZA 7,3 % en la canción 3)
    [[0, 0, 4, 2], ...galope([0, 8, 7]).map(([paso, intervalo, dur, desvio]) => [paso + 4, intervalo, dur, desvio])],
  ];
  // Sin la b2 ni la séptima mayor tenidas una negra (2026-12-26, juez: ROZA, 4,4 %): el estribillo de power es heroico, de VI y
  // VII, y esas dos notas largas mordían la raíz del órgano. La b2 se queda de paso en el verso, que es su sitio.
  const ESTRIBILLOS_POWER = [
    [[0, 0, 4, 2], [4, -2, 4, 0], [8, 3, 4, 0], [12, 8, 4, 0]],
    [[0, 0, 6, 2], [6, 6, 2, -2], [8, 8, 4, 0], [12, 7, 4, -2]],
    [[0, 12, 4, 2], [4, 10, 4, 0], [8, 8, 4, 0], [12, 7, 4, 0]],   // baja a la quinta: i-VII-VI-V
    [[0, 0, 8, 2], [8, -2, 4, 0], [12, 3, 4, 0]],
  ];
  // LA CARGA (2026-12-26, juez: su carta pide el galope en ≥40 % de los compases y daba 36 %). El estribillo de power abre en
  // notas largas, y el octavo compás de cada frase vuelve al galope: la banda se lanza a la frase siguiente.
  const CARGA_POWER = galope([0, 0, 3, 5]);
  // El trémolo: la misma nota picada a semicorcheas durante `largo` pasos; la primera de cada tramo manda. Las demás
  // van a −20 (cuerda sola en la guitarra, que apila la quinta a partir de 80) sin llegar al pedal muteado (−24).
  const tremolo = (tramos) => {
    const golpes = [];
    let paso = 0;
    for (const [intervalo, largo] of tramos) {
      for (let indice = 0; indice < largo; indice += 1) golpes.push([paso + indice, intervalo, 1, indice === 0 ? 0 : -20]);
      paso += largo;
    }
    return golpes;
  };
  const CELDAS_BLACK = [
    tremolo([[0, 8], [3, 4], [1, 4]]),
    tremolo([[0, 4], [7, 4], [5, 4], [3, 4]]),
    tremolo([[0, 8], [10, 8]]),
    tremolo([[0, 6], [1, 2], [0, 6], [6, 2]]),
  ];
  const ESTRIBILLOS_BLACK = [
    tremolo([[12, 8], [10, 8]]),
    tremolo([[0, 4], [3, 4], [7, 4], [8, 4]]),
    tremolo([[5, 8], [3, 4], [0, 4]]),
    tremolo([[7, 8], [6, 4], [5, 4]]),
  ];
  const CELDAS_DJENT = [
    // 3+3+2 dos veces: el acento que se desplaza sobre el pedal
    [[0, 0, 1, 0], [1, 0, 1, PEDAL], [2, 0, 1, PEDAL], [3, 0, 1, 0], [4, 0, 1, PEDAL], [5, 0, 1, PEDAL], [6, 0, 2, 0],
      [8, 0, 1, 0], [9, 0, 1, PEDAL], [10, 0, 1, PEDAL], [11, 0, 1, 0], [12, 0, 1, PEDAL], [13, 0, 1, PEDAL], [14, 1, 2, -2]],
    // huecos: golpes sueltos y el silencio entre ellos pesa más que las notas
    [[0, 0, 1, 0], [3, 0, 1, 0], [5, 0, 1, 0], [8, 0, 1, 0], [10, 0, 1, -4], [13, 0, 1, 0], [15, 6, 1, -4]],
    // 5+5+6 con la octava que pica al final
    [[0, 0, 2, 0], [2, 0, 1, PEDAL], [3, 0, 1, PEDAL], [4, 0, 1, PEDAL], [5, 0, 1, 0], [7, 0, 1, PEDAL], [8, 0, 1, PEDAL],
      [10, 0, 2, 0], [12, 12, 1, -2], [13, 0, 1, PEDAL], [14, 0, 1, PEDAL], [15, 13, 1, -4]],
    // el pedal que no para y dos notas que asoman: b2 y tritono
    [[0, 0, 1, 0], [1, 0, 1, PEDAL], [2, 0, 1, PEDAL], [3, 0, 1, PEDAL], [4, 0, 1, PEDAL], [5, 1, 1, -2], [6, 0, 1, PEDAL], [7, 0, 1, PEDAL],
      [8, 0, 1, PEDAL], [9, 0, 1, PEDAL], [10, 6, 1, -2], [11, 0, 1, PEDAL], [12, 0, 1, PEDAL], [13, 0, 1, PEDAL], [14, 0, 1, PEDAL], [15, 0, 1, PEDAL]],
  ];
  const ESTRIBILLOS_DJENT = [
    [[0, 0, 3, 2], [3, 0, 3, -2], [6, 3, 2, -2], [8, 0, 3, 2], [11, 0, 3, -2], [14, 1, 2, -4]],
    [[0, 0, 6, 2], [6, 12, 2, -4], [8, 10, 6, 0], [14, 0, 2, -4]],
    [[0, 0, 4, 2], [6, 1, 2, -2], [8, 0, 4, 2], [12, 6, 4, 0]],
    [[0, 13, 3, 2], [3, 12, 3, -2], [6, 0, 2, -4], [8, 10, 3, 0], [11, 8, 3, -2], [14, 0, 2, -4]],
  ];
  const BAJISTAS_PESADOS = ['dobla', 'raiz'];

  // El quinto argumento es la PARED (riff-de-bajo-de-cancion.js → ligarHastaElSiguiente): las notas del riff ligan hasta
  // el golpe siguiente en rítmica y bajo. Black no la lleva: el trémolo ya es continuo.
  if (window.RiffDeBajoDeCancion && typeof window.RiffDeBajoDeCancion.registrarRiffDeBanda === 'function') {
    window.RiffDeBajoDeCancion.registrarRiffDeBanda('riff-thrash', riffDeFrase(CELDAS_THRASH, ESTRIBILLOS_THRASH, BAJISTAS_THRASH), 3, false, true);
    window.RiffDeBajoDeCancion.registrarRiffDeBanda('riff-groove', riffDeFrase(CELDAS_GROOVE, ESTRIBILLOS_GROOVE, BAJISTAS_GROOVE), 3, true, true);
    window.RiffDeBajoDeCancion.registrarRiffDeBanda('riff-doom', riffDeFrase(CELDAS_DOOM, ESTRIBILLOS_DOOM, BAJISTAS_PESADOS), 3, false, 16);   // 11-12: la pared del doom sin tope: cada nota suena hasta la siguiente
    window.RiffDeBajoDeCancion.registrarRiffDeBanda('riff-power', riffDeFrase(CELDAS_POWER, ESTRIBILLOS_POWER, BAJISTAS_PESADOS, CARGA_POWER), 3, false, true);
    window.RiffDeBajoDeCancion.registrarRiffDeBanda('riff-black', riffDeFrase(CELDAS_BLACK, ESTRIBILLOS_BLACK, BAJISTAS_PESADOS), 3);
    window.RiffDeBajoDeCancion.registrarRiffDeBanda('riff-djent', riffDeFrase(CELDAS_DJENT, ESTRIBILLOS_DJENT, BAJISTAS_PESADOS), 3, true, true);
  }
})();
