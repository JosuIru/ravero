/**
 * FRASES DE PERÍODO — una melodía nueva por canción, compuesta como pregunta y respuesta. (2026-12-27)
 * ================================================================================================
 * Usuario: «cuando llevas un rato oyendo siempre al final las melodías las reconoces; es como que siempre son las mismas
 * canciones». Medido con pickPhrase en 60 canciones seguidas: synthwave tenía 12 frases (una salía en 8 canciones), deep
 * house 26, y en reggaetón un mismo ritmo salía en 18. El banco escrito a mano es corto; el generador de frases del idioma
 * (eleccion-de-frase.js) encadena figuras una a una, y a una frase de cuatro compases le falta entonces la idea que vuelve.
 *
 * Aquí la frase se compone como se compone un tema: una CABEZA de medio compás que se recuerda, algo que la sigue, la
 * cabeza otra vez y dos finales distintos: la pregunta se queda abierta y la respuesta llega a casa.
 *   · el ritmo sale de células de medio compás del género (con su síncopa: en reggaetón, el tresillo del dembow);
 *   · las alturas y los pasos salen del banco del género: su modo, su registro y sus notas de apoyo. Las notas largas y
 *     los finales caen en apoyo, que es lo que evita que choquen con el acorde;
 *   · y pasa por un oído: que cante, que no salte, que no se quede en dos notas.
 * Determinista por (género, canción, a|b): el enlace de una canción la reproduce igual.
 *
 * PILOTO en synthwave, reggaetón y deep house, pendiente del oído del usuario.
 * Namespace: window.FrasesDePeriodo = { componer }. Lo llama eleccion-de-frase.js.
 */
(function () {
  'use strict';

  // Duraciones en corcheas; cada célula suma cuatro (medio compás). `compases`: cuánto dura el período entero.
  const IDIOMAS = {
    synthwave: {
      compases: 4, parte: 0.8,
      celulas: [[2, 1, 1], [3, 1], [1.5, 1.5, 1], [2, 2], [1, 1, 2], [1, 3], [1, 2, 1], [1.5, 2.5], [1, 1, 1, 1], [2.5, 1.5]],
      // La última entra pronto y se queda. Con una nota suelta más allá del paso 10, VozQueCanta la toma por la respuesta
      // del instrumento y le recorta a la voz su nota de llegada (FRASE-SIN-REPOSO en cinco canciones de 24).
      finales: [[4], [0.5, 3.5], [4]],
    },
    reggaeton: {
      compases: 2, parte: 0.8,
      celulas: [[1.5, 1.5, 1], [1, 1, 2], [1, 1, 1, 1], [1.5, 0.5, 2], [1, 2, 1], [0.5, 1, 0.5, 2], [1.5, 1, 1.5], [0.5, 0.5, 1, 2], [2, 1, 1], [1, 1.5, 1.5], [1, 0.5, 1.5, 1]],
      finales: [[4], [1, 3], [1.5, 2.5], [1, 1, 2]],
    },
    deephouse: {
      compases: 2, parte: 0.7,
      celulas: [[1, 1, 2], [1.5, 1.5, 1], [1, 2, 1], [2, 1, 1], [3, 1], [1, 1, 1, 1], [1.5, 2.5], [2.5, 1.5], [1, 3], [1.5, 0.5, 2]],
      finales: [[4], [2, 2], [1, 3], [1.5, 2.5]],
    },
  };
  // House (12-27): el piano y la diva; corcheas con alguna anticipación, y finales que se quedan.
  IDIOMAS.house = {
    compases: 2, parte: 0.8,
    celulas: [[1, 1, 2], [1.5, 1.5, 1], [2, 1, 1], [0.5, 0.5, 1, 2], [1, 2, 1], [1, 1, 1, 1], [1.5, 0.5, 2], [3, 1], [1, 0.5, 1.5, 1], [0.5, 1, 0.5, 2], [1.5, 1, 1.5], [2, 1.5, 0.5]],
    finales: [[4], [1, 3], [1.5, 2.5], [2, 2], [1, 1, 2]],
  };
  IDIOMAS['reggaeton-balada'] = { ...IDIOMAS.reggaeton, celulas: [[1, 1, 2], [2, 1, 1], [1, 1, 1, 1], [1.5, 1.5, 1], [1, 2, 1], [1.5, 2.5], [2, 2], [1, 3]] };

  const INTENTOS = 60;
  const PASO_MAYOR = 2;            // en sitios del vocabulario del género: por grados, y alguna tercera
  const SALTO_MAYOR = 7;
  const ANCHO = [5, 12];           // de una cuarta a una octava: ni plana ni gritada
  const REPETIDAS_COMO_MUCHO = 0.35;

  const vocabularios = {};
  // Lo que el banco del género usa: sus alturas, y cuáles sostienen o cierran (los apoyos). Las frases a semicorcheas
  // (el arpegio de persecución del synthwave) no enseñan a cantar: fuera.
  function vocabularioDe(clave, frases) {
    if (vocabularios[clave]) return vocabularios[clave];
    const veces = {};
    const apoyos = {};
    const frasesQueLaUsan = (altura) => frases.filter((frase) => frase.notes.some((nota) => nota && nota[0] === altura)).length;
    for (const frase of frases) {
      const notas = frase.notes.filter((nota) => nota && nota[0] !== null);
      if (notas.some((nota) => nota[1] < 1)) continue;
      notas.forEach(([altura, duracion], indice) => {
        veces[altura] = (veces[altura] || 0) + 1;
        if (duracion >= 2 || indice === notas.length - 1) apoyos[altura] = (apoyos[altura] || 0) + 1;
      });
    }
    // El tritono que solo usa UNA frase es su adorno (el cromatismo noir), no el idioma del género; y entre las dos terceras que el
    // banco mezcla manda la más usada: la escala de la sesión la pliega después a la suya.
    const terceraQueSobra = veces[3] && veces[4] ? (frasesQueLaUsan(3) >= frasesQueLaUsan(4) ? 4 : 3) : null;
    const alturas = Object.keys(veces).map(Number).filter((altura) => altura !== terceraQueSobra && (altura !== 6 || frasesQueLaUsan(6) >= 2)).sort((una, otra) => una - otra);
    const firmes = alturas.filter((altura) => (apoyos[altura] || 0) >= 2);
    vocabularios[clave] = { alturas, apoyos: firmes.length >= 3 ? firmes : alturas.filter((altura) => apoyos[altura]) };
    return vocabularios[clave];
  }

  function componer({ clave, frases, cancion, tema }) {
    const idioma = IDIOMAS[clave];
    if (!idioma || !window.Semillas) return null;
    const azar = window.Semillas.azar('frase-de-periodo', clave, cancion, tema);
    if (azar() >= idioma.parte) return null;                    // las escritas a mano siguen saliendo
    const { alturas, apoyos } = vocabularioDe(clave, frases);
    if (alturas.length < 5 || apoyos.length < 3) return null;
    const elegir = (lista) => lista[Math.floor(azar() * lista.length) % lista.length];
    const masCercana = (lista, altura) => lista.reduce((mejor, otra) => (Math.abs(otra - altura) < Math.abs(mejor - altura) ? otra : mejor));

    // Anda desde `desde` por el vocabulario, casi siempre por grados y en un sentido que se da la vuelta de vez en cuando.
    const andar = (duraciones, desde, sentidoInicial) => {
      let sentido = sentidoInicial;
      let altura = desde;
      return duraciones.map((duracion, indice) => {
        if (indice > 0 || desde === null) {
          if (azar() < 0.3) sentido = -sentido;
          const tirada = azar();
          const paso = tirada < 0.14 ? 0 : (tirada < 0.74 ? 1 : PASO_MAYOR);
          let sitio = alturas.indexOf(altura) + sentido * paso;
          if (sitio < 0 || sitio >= alturas.length) { sentido = -sentido; sitio = alturas.indexOf(altura) + sentido * paso; }
          altura = alturas[Math.max(0, Math.min(alturas.length - 1, sitio))];
        }
        if (duracion >= 2) altura = masCercana(apoyos, altura);
        return [altura, duracion];
      });
    };
    // El final: llega a `meta` andando; la última nota es la que se queda.
    const llegar = (duraciones, meta) => duraciones.map((duracion, indice) => {
      const faltan = duraciones.length - 1 - indice;
      const sitioDeLaMeta = alturas.indexOf(meta);
      const lado = sitioDeLaMeta + faltan < alturas.length ? 1 : -1;
      return [alturas[Math.max(0, Math.min(alturas.length - 1, sitioDeLaMeta + lado * faltan))], duracion];
    });
    const ultima = (notas) => notas[notas.length - 1][0];
    const sentidoAlAzar = () => (azar() < 0.5 ? 1 : -1);
    const enCasa = apoyos.includes(0) ? 0 : apoyos[0];
    const abiertas = apoyos.filter((altura) => altura !== enCasa);

    const seguir = (duraciones, notas) => andar([1].concat(duraciones), ultima(notas), sentidoAlAzar()).slice(1);
    for (let intento = 0; intento < INTENTOS; intento += 1) {
      const cabeza = andar(elegir(idioma.celulas), elegir(apoyos), sentidoAlAzar());
      let notas;
      if (idioma.compases === 2) {
        // cabeza · lo que sigue | cabeza · final
        const seguida = seguir(elegir(idioma.celulas), cabeza);
        notas = [cabeza, seguida, cabeza, llegar(elegir(idioma.finales), azar() < 0.65 ? enCasa : elegir(abiertas))].flat();
      } else {
        // cabeza · lo que sigue | cabeza · pregunta abierta | cabeza · lo que sigue | otra cosa · llegada a casa
        const seguida = seguir(elegir(idioma.celulas), cabeza);
        const pregunta = llegar(elegir(idioma.finales), elegir(abiertas));
        const giro = seguir(elegir(idioma.celulas), seguida);
        notas = [cabeza, seguida, cabeza, pregunta, cabeza, seguida, giro, llegar(elegir(idioma.finales), azar() < 0.75 ? enCasa : elegir(abiertas))].flat();
      }
      if (canta(notas)) return { name: `${clave}-periodo-${cancion}${tema}`, notes: notas.map((nota) => nota.slice()), nueva: true };
    }
    return null;
  }

  // El oído: saltos que se cantan, un ancho de voz, pocas notas machacadas y más de cuatro alturas.
  function canta(notas) {
    const alturas = notas.map(([altura]) => altura);
    const ancho = Math.max(...alturas) - Math.min(...alturas);
    if (ancho < ANCHO[0] || ancho > ANCHO[1] || new Set(alturas).size < 4) return false;
    let repetidas = 0;
    let porGrados = 0;
    for (let indice = 1; indice < alturas.length; indice += 1) {
      const salto = Math.abs(alturas[indice] - alturas[indice - 1]);
      if (salto > SALTO_MAYOR) return false;
      if (salto === 0) repetidas += 1;
      if (salto <= 2) porGrados += 1;
    }
    return repetidas <= (alturas.length - 1) * REPETIDAS_COMO_MUCHO && porGrados >= (alturas.length - 1) * 0.5;
  }

  window.FrasesDePeriodo = { componer };
})();
