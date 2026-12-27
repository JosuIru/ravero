/**
 * PLAN ARMÓNICO — los acordes de la canción entera, escritos como una historia. (2026-12-27)
 * ================================================================================================
 * Usuario: «¿habría alguna forma de crear un generador de progresiones… para que sean más dinámicas y más variadas?».
 * Medido antes de escribir esto (raíz de cada compás, grabación del arnés): lofi compartía progresión entre canciones en
 * el 60 % de las parejas, reggaetón en el 33 %; synthwave outrun y night-drive llevaban LOS MISMOS acordes, y el
 * estribillo de retro-anthem daba la misma vuelta de cuatro catorce veces. La causa: cada sección sacaba lo suyo de una
 * bolsa de cinco progresiones del género, sin mirar a las demás, y a todas se les imponía el mismo V-I en los compases 7-8.
 *
 * Aquí se escriben las secciones JUNTAS, con las células del idioma de cada cara (no al azar libre):
 *   · estrofa: célula A y su vuelta A' (el mismo camino con otra salida);
 *   · subida: anda hacia la dominante, un acorde por compás aunque la estrofa fuera a dos;
 *   · estribillo: otra célula, que arranca en otro acorde que la estrofa;
 *   · respiro: dos acordes largos que no resuelven;
 *   · segunda estrofa: la misma, con un giro en la segunda mitad;
 *   · último estribillo: ocho compases como siempre —para que se reconozca— y ocho rearmonizados bajo el mismo tema.
 * Se escriben OPCIONES_POR_CANDIDATA planes y se puntúan: cuánto cuelga el tema de la canción fuera del acorde, cuánto
 * contrastan estrofa y estribillo, si el final de cada vuelta empuja a la siguiente y si se parece a las canciones
 * recientes (la memoria de partitura-unica.js). Se sortea entre las mejores: la primera siempre sería otro molde.
 *
 * LAS CARAS QUE NO PASAN POR AQUÍ: las que son un vamp o traen su progresión propia (`esVamp`, `progresionPropia`). Ahí la
 * quietud es el idioma y su carta la pide; siguen exactamente igual.
 *
 * PILOTO en cuatro géneros (lofi, synthwave, reggaetón, deep house), pendiente del oído del usuario.
 * Determinista por (género, cara, canción, candidata): el enlace de una canción da siempre los mismos acordes.
 *
 * Namespace: window.PlanArmonico = { mandaEn, componer, armoniaDelPlan, gradosDelCompas }.
 *   Lo compone partitura-unica.js; lo leen phrase-plan.js (por armoniaPara) y progresion-por-seccion.js (por gradosDelCompas).
 */
(function () {
  'use strict';

  const OPCIONES_POR_CANDIDATA = 60;
  const FINALISTAS = 10;

  // Células de cuatro acordes en grados de la escala viva (0 = tónica), por modo. `lento`: con qué frecuencia la estrofa
  // da dos compases a cada acorde. `color`: la séptima y la novena son notas del acorde (lofi, deep house) o tensión.
  const IDIOMAS = {
    lofi: {
      lento: 0.3, color: true,
      armonica: [[0, 3, 4, 0], [0, 5, 3, 4], [3, 4, 0, 5], [5, 4, 0, 0], [0, 4, 5, 3], [3, 0, 5, 4], [5, 3, 0, 4], [0, 4, 0, 3]],
      mayor: [[1, 4, 0, 5], [0, 5, 1, 4], [3, 2, 1, 0], [3, 4, 2, 5], [5, 1, 4, 0], [0, 2, 3, 4], [2, 5, 1, 4], [3, 2, 5, 1], [0, 3, 2, 5], [1, 2, 3, 0], [5, 3, 0, 2], [0, 3, 1, 4]],
      menor: [[0, 3, 6, 2], [0, 5, 3, 4], [0, 6, 5, 4], [5, 4, 0, 0], [0, 2, 5, 3], [3, 6, 2, 5], [5, 6, 0, 2], [0, 3, 5, 4], [3, 4, 0, 5], [0, 4, 5, 2]],
      dorico: [[0, 3, 0, 1], [0, 1, 2, 3], [0, 6, 3, 0], [0, 2, 3, 1], [0, 3, 6, 0], [1, 2, 0, 0], [0, 4, 3, 1], [2, 1, 0, 3], [0, 1, 0, 6], [6, 3, 0, 0]],
    },
    synthwave: {
      lento: 0.3, color: false,
      menor: [[0, 5, 2, 6], [0, 6, 5, 6], [0, 5, 3, 6], [5, 6, 0, 0], [0, 2, 6, 3], [5, 2, 6, 0], [0, 3, 5, 6], [0, 2, 5, 6], [5, 6, 2, 0], [3, 5, 0, 6], [0, 6, 3, 5], [0, 4, 5, 6], [3, 0, 6, 2]],
      mayor: [[0, 4, 5, 3], [5, 3, 0, 4], [3, 4, 5, 0], [0, 5, 3, 4], [3, 0, 4, 5], [0, 2, 3, 4], [3, 4, 2, 5], [0, 3, 5, 4], [5, 4, 3, 4], [3, 5, 0, 4]],
      armonica: [[0, 5, 3, 4], [0, 3, 5, 4], [5, 4, 0, 0], [0, 4, 5, 3], [3, 4, 0, 5], [5, 3, 0, 4], [0, 0, 3, 4], [3, 0, 5, 4]],
      frigio: [[0, 1, 0, 6], [0, 1, 6, 0], [0, 0, 1, 1], [0, 5, 1, 0], [0, 1, 2, 1], [0, 6, 1, 0], [0, 1, 5, 1], [0, 3, 1, 0], [0, 2, 1, 1]],
    },
    reggaeton: {
      lento: 0.12, color: false,
      menor: [[0, 5, 2, 6], [5, 6, 0, 0], [0, 6, 5, 4], [0, 5, 6, 0], [5, 2, 6, 0], [0, 3, 5, 6], [0, 3, 6, 2], [0, 0, 5, 6], [5, 6, 4, 0], [3, 0, 5, 6], [0, 2, 5, 6], [5, 4, 0, 6]],
      armonica: [[0, 5, 3, 4], [0, 3, 5, 4], [5, 4, 0, 0], [0, 4, 5, 3], [3, 4, 0, 5], [5, 3, 0, 4], [0, 0, 3, 4], [3, 0, 5, 4], [0, 4, 0, 3], [3, 5, 4, 0]],
      frigio: [[0, 1, 0, 6], [0, 5, 1, 0], [0, 0, 1, 1], [0, 6, 5, 1], [0, 3, 1, 0], [0, 1, 6, 0], [5, 1, 0, 0], [0, 5, 6, 1], [0, 2, 1, 0], [3, 2, 1, 0], [0, 6, 1, 0], [5, 6, 1, 0], [1, 0, 5, 6], [0, 2, 6, 1], [0, 5, 6, 0]],
      mayor: [[0, 3, 4, 3], [0, 4, 5, 3], [5, 3, 0, 4], [0, 3, 0, 4], [3, 4, 0, 5], [0, 5, 3, 4], [1, 4, 0, 0], [3, 0, 4, 0], [0, 5, 1, 4], [5, 4, 3, 4]],
    },
    deephouse: {
      lento: 0.45, color: true,
      mayor: [[0, 5, 1, 4], [1, 4, 0, 5], [3, 2, 1, 0], [3, 4, 5, 0], [0, 2, 3, 1], [5, 1, 3, 0], [3, 2, 5, 1], [0, 3, 1, 4], [1, 2, 3, 0], [5, 3, 0, 4]],
      armonica: [[0, 3, 0, 4], [0, 5, 3, 4], [5, 4, 3, 0], [3, 4, 0, 0], [3, 0, 5, 4], [0, 3, 5, 4], [5, 3, 0, 4]],
      menor: [[0, 3, 6, 2], [0, 3, 0, 4], [5, 6, 0, 0], [0, 6, 5, 6], [3, 4, 0, 0], [5, 4, 3, 0], [0, 2, 3, 4], [3, 0, 5, 6], [0, 5, 3, 4], [0, 0, 3, 6]],
      dorico: [[0, 3, 0, 3], [0, 1, 0, 3], [0, 6, 3, 0], [0, 2, 3, 1], [1, 2, 0, 0], [0, 3, 6, 0], [0, 1, 2, 1], [6, 3, 0, 0]],
    },
  };

  // LA CARA QUE TIENE SU CICLO (docs/caras/cartas): su estrofa o su estribillo salen de estas células y no de la bolsa del
  // modo; lo que varía en ella es la vuelta, el giro y las otras secciones. `donde`: en qué sección vive el ciclo.
  // `raices`: cuántos acordes distintos caben en ocho compases, si su carta pone techo.
  const CICLO_DE_LA_CARA = {
    'synthwave:outrun': { donde: 'drop', celulas: [[0, 5, 2, 6], [5, 2, 6, 0]], lento: 0 },
    'synthwave:night-drive': { donde: 'verse', celulas: [[0, 6, 5, 6], [5, 6, 0, 6]], lento: 0.5 },
    'synthwave:retro-anthem': { donde: 'drop', celulas: [[0, 4, 5, 3], [5, 3, 0, 4], [4, 5, 3, 0], [3, 0, 4, 5]], lento: 0 },
    'synthwave:carpenter': { donde: 'verse', modo: 'frigio', celulas: [[0, 1, 0, 1], [0, 1, 6, 1], [0, 1, 5, 1]], lento: 0.35 },
    'lofi:boom-bap-lento': { donde: 'verse', celulas: [[1, 4, 0, 0], [1, 4, 0, 5], [1, 4, 2, 5]], lento: 0.2 },
    'lofi:chillhop-guitarra': { lento: 0.7 },
    'deephouse:soulful': { raices: 4 },
    'deephouse:jazzy-deep': { donde: 'drop', celulas: [[1, 4, 0, 0], [1, 4, 0, 5], [2, 5, 1, 4]], lento: 0 },
    'reggaeton:perreo': { donde: 'drop', celulas: [[0, 5, 2, 6], [5, 2, 6, 0], [0, 5, 0, 6]], lento: 0, raices: 4 },
  };

  // La vuelta A': los dos últimos acordes, cambiados por otra salida. Todas empujan a volver a empezar o llegan a casa.
  const SALIDAS = {
    armonica: [[3, 4], [5, 4], [4, 0], [4, 5], [4, 3], [3, 0]],
    mayor: [[1, 4], [3, 4], [4, 0], [5, 4], [3, 0], [2, 5], [4, 5], [4, 3], [1, 3]],
    menor: [[5, 6], [3, 4], [6, 0], [3, 6], [5, 4], [4, 0], [6, 5], [6, 3], [4, 5]],
    dorico: [[6, 3], [1, 3], [2, 1], [3, 0], [6, 0], [2, 3], [1, 0]],
    frigio: [[1, 0], [6, 1], [2, 1], [5, 1], [6, 5], [6, 0], [5, 6]],
  };
  const SUBIDAS = {
    armonica: [[3, 3, 4, 4], [5, 3, 4, 4], [0, 3, 5, 4], [3, 5, 4, 4], [5, 5, 3, 4]],
    mayor: [[3, 3, 4, 4], [1, 2, 3, 4], [5, 3, 1, 4], [3, 4, 5, 4], [1, 3, 4, 4]],
    menor: [[3, 4, 5, 6], [5, 5, 6, 6], [0, 2, 3, 6], [3, 5, 6, 6], [3, 3, 5, 6]],
    dorico: [[1, 2, 3, 3], [3, 3, 6, 6], [0, 1, 2, 3], [2, 3, 6, 6]],
    frigio: [[0, 0, 1, 1], [5, 6, 1, 1], [0, 2, 1, 1], [0, 1, 2, 1]],
  };
  const RESPIROS = {
    armonica: [[5, 3], [3, 5], [5, 0], [3, 0]],
    mayor: [[5, 3], [3, 1], [3, 5], [5, 2], [1, 3]],
    menor: [[5, 3], [5, 2], [3, 5], [5, 6], [2, 5]],
    dorico: [[0, 3], [2, 3], [6, 3], [1, 0]],
    frigio: [[5, 1], [0, 1], [5, 6], [2, 1]],
  };
  // Lo que pide volver a la tónica, por modo: con uno de estos en el último compás, la vuelta empuja a la siguiente.
  const EMPUJAN = { armonica: [4, 3], mayor: [4, 3, 1], menor: [6, 4, 5, 3], dorico: [3, 6, 1], frigio: [1, 6] };

  const claveDelGenero = (genero) => String(genero || '').toLowerCase();
  const elegir = (lista, azar) => lista[Math.floor(azar() * lista.length) % lista.length];

  function recetaViva() {
    return (typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null) || (window.state || {}).autoComposerSongRecipe || null;
  }

  /** ¿Escribe este módulo la armonía de este género con la cara que suena? */
  function mandaEn(genero) {
    if (!IDIOMAS[claveDelGenero(genero)]) return false;
    const receta = recetaViva();
    return !(receta && (receta.esVamp === true || receta.progresionPropia === true));
  }

  // Los siete semitonos de la escala armónica (la madre, si la viva es pentatónica: es donde se tocan los grados).
  function escalaDeSiete() {
    for (const leer of [window.gradosArmonicosVivos, window.gradosParaJuzgarAfinacion]) {
      const intervalos = typeof leer === 'function' ? leer('plan-armonico') : null;
      if (!Array.isArray(intervalos)) continue;
      const clases = [...new Set(intervalos.map((semitono) => ((Number(semitono) % 12) + 12) % 12))].sort((una, otra) => una - otra);
      if (clases.length === 7) return clases;
    }
    return null;
  }

  function modoDe(escala, idioma) {
    let modo = 'menor';
    if (escala.includes(4) && !escala.includes(3)) modo = 'mayor';
    else if (escala.includes(1)) modo = 'frigio';
    else if (escala.includes(9)) modo = 'dorico';
    // La menor armónica: su séptimo grado es disminuido y la guarda lo cambia por el quinto, así que las vueltas de la menor
    // que pasan por el 7 acababan todas en la misma. Aquí la dominante es el V mayor, y las células van por él.
    else if (escala.includes(11)) modo = 'armonica';
    return idioma[modo] ? modo : 'menor';
  }

  const alPaso = (celula, compasesPorAcorde) => celula.flatMap((grado) => Array(compasesPorAcorde).fill(grado));

  function escribirPeriodo(celula, salida, compasesPorAcorde) {
    const vuelta = celula.slice(0, 2).concat(salida);
    return alPaso(celula, compasesPorAcorde).concat(alPaso(vuelta, compasesPorAcorde));
  }

  // Cuánto de la melodía cuelga fuera del acorde (0 = nada). Cuentan las notas en negra o largas, por lo que duran; el
  // semitono con una nota del acorde, el doble: es lo que se oye como choque (misma vara que el himno del trance).
  function loQueCuelga(periodo, tema, escala, conColor) {
    if (!tema) return 0;
    let cuelga = 0;
    let total = 0;
    tema.forEach((notas, compas) => {
      const grado = periodo[compas % periodo.length];
      const clasesDe = (saltos) => saltos.map((salto) => escala[(grado + salto) % 7]);
      const triada = clasesDe([0, 2, 4]);
      const colores = conColor ? clasesDe([6, 1]) : [];
      for (const nota of (notas || [])) {
        const duracion = Number(nota.dur ?? nota.dura) || 1;
        if (nota.paso % 4 !== 0 && duracion < 4) continue;
        const clase = escala[((Math.round(Number(nota.grado) || 0) % 7) + 7) % 7];
        total += duracion;
        if (triada.includes(clase)) continue;
        if (colores.includes(clase)) { cuelga += duracion * 0.25; continue; }
        cuelga += duracion * (triada.some((del) => Math.abs(del - clase) === 1 || Math.abs(del - clase) === 11) ? 2 : 1);
      }
    });
    return total ? cuelga / total : 0;
  }

  // DONDE LA MELODÍA SE POSA (compases 4 y 8 del tema: el final de la pregunta y el de la respuesta) el acorde lleva esa
  // nota: es la más larga de la frase y la que se queda sonando sola.
  function sostieneLosCierres(periodo, tema) {
    if (!tema || tema.length < 4) return 0;
    const cierres = [3, 7].filter((compas) => compas < tema.length && (tema[compas] || []).length);
    const sostenidos = cierres.filter((compas) => {
      const masLarga = tema[compas].reduce((mejor, nota) => ((Number(nota.dur ?? nota.dura) || 1) >= (Number(mejor.dur ?? mejor.dura) || 1) ? nota : mejor));
      const clase = ((Math.round(Number(masLarga.grado) || 0) % 7) + 7) % 7;
      return [0, 2, 4].some((salto) => (periodo[compas % periodo.length] + salto) % 7 === clase);
    });
    return cierres.length ? sostenidos.length / cierres.length : 0;
  }

  function temaDeLaCancion() {
    try {
      const partitura = window.PartituraDeCancion && typeof window.PartituraDeCancion.actual === 'function' ? window.PartituraDeCancion.actual() : null;
      const compases = partitura && partitura.tema && partitura.tema.compases;
      return Array.isArray(compases) && compases.length ? compases : null;
    } catch (error) { window.RedDeFallos?.avisar(error, 'plan armónico: leer el tema'); return null; }
  }

  // LA REARMONIZACIÓN: los compases de en medio cambian a un acorde que comparte dos notas con el suyo (una tercera arriba
  // o abajo), el que mejor sostenga el tema. Principio y final se quedan: la vuelta se reconoce y sigue cerrando igual.
  function rearmonizar(periodo, tema, escala, conColor, azar) {
    const rearmonizado = periodo.slice();
    const candidatos = periodo.map((_grado, indice) => indice).filter((indice) => indice % 2 === 1 || indice === 4).filter((indice) => indice > 0 && indice < periodo.length - 1);
    for (const indice of candidatos) {
      const opciones = [2, 5].map((salto) => (periodo[indice] + salto) % 7).filter((grado) => grado !== rearmonizado[indice - 1] && grado !== periodo[indice + 1]);
      if (!opciones.length || azar() < 0.25) continue;
      const conEste = (grado) => { const prueba = rearmonizado.slice(); prueba[indice] = grado; return loQueCuelga(prueba, tema, escala, conColor); };
      opciones.sort((uno, otro) => conEste(uno) - conEste(otro));
      rearmonizado[indice] = opciones[0];
    }
    return rearmonizado;
  }

  function escribirPlan({ genero, idioma, modo, ciclo, tema, escala, azar }) {
    const celulasDe = (seccion) => (ciclo && ciclo.donde === seccion && (!ciclo.modo || ciclo.modo === modo) ? ciclo.celulas : idioma[modo]);
    const lento = ciclo && Number.isFinite(ciclo.lento) ? ciclo.lento : idioma.lento;
    // La subida y el respiro duran ocho compases: dos mitades distintas, no la misma vuelta de cuatro dos veces.
    const dosDistintas = (lista) => { const primera = elegir(lista, azar); return [primera, elegir(lista.filter((otra) => otra !== primera), azar)]; };
    const celulaDeLaEstrofa = elegir(celulasDe('verse'), azar);
    // La estrofa pisa la tónica (la pide el juez de la partitura); el estribillo arranca en otro sitio si puede.
    const otras = celulasDe('drop').filter((celula) => celula.join() !== celulaDeLaEstrofa.join());
    const contrastan = otras.filter((celula) => celula[0] !== celulaDeLaEstrofa[0]);
    const celulaDelEstribillo = elegir(contrastan.length && azar() < 0.8 ? contrastan : (otras.length ? otras : celulasDe('drop')), azar);
    const pasoDeLaEstrofa = azar() < lento ? 2 : 1;
    const estrofa = escribirPeriodo(celulaDeLaEstrofa, elegir(SALIDAS[modo], azar), pasoDeLaEstrofa);
    const estribillo = escribirPeriodo(celulaDelEstribillo, elegir(SALIDAS[modo], azar), 1);
    // El giro de la segunda estrofa: la primera mitad se reconoce; la segunda sale por otra puerta.
    const mitad = estrofa.length / 2;
    const segundaEstrofa = estrofa.slice(0, mitad).concat(rearmonizar(estrofa.slice(mitad), null, escala, idioma.color, azar).slice(0, mitad - 2 * pasoDeLaEstrofa),
      alPaso(elegir(SALIDAS[modo], azar), pasoDeLaEstrofa));
    return {
      genero,
      verse: [estrofa, segundaEstrofa],
      build: [dosDistintas(SUBIDAS[modo]).flat()],
      drop: [estribillo, estribillo.concat(rearmonizar(estribillo, tema, escala, idioma.color, azar))],
      break: [alPaso(dosDistintas(RESPIROS[modo]).flat(), 2)],
    };
  }

  const texto = (grados) => grados.join('-');

  function puntuar(plan, { modo, tema, escala, conColor, recientes, ciclo }) {
    const [estrofa] = plan.verse;
    const [estribillo] = plan.drop;
    const distintos = [0, 1, 2, 3].filter((compas) => estrofa[compas] !== estribillo[compas]).length / 4;
    const empuja = (periodo) => (EMPUJAN[modo].includes(periodo[periodo.length - 1]) && periodo[periodo.length - 1] !== periodo[0] ? 1 : 0);
    const repetidos = [estrofa, estribillo].reduce((suma, periodo) => suma + periodo.filter((grado, indice) => periodo.length === 8 && indice > 0 && grado === periodo[indice - 1]).length, 0);
    // Lo que se recuerda es el período de cada sección: compartir la primera mitad ya suena a la misma vuelta.
    const yaSono = recientes.reduce((suma, progresiones) => {
      const cabezas = Object.values(progresiones || {}).map((fila) => String(fila).split('-').slice(0, 4).join('-'));
      return suma + (cabezas.includes(texto(estrofa.slice(0, 4))) ? 1 : 0) + (cabezas.includes(texto(estribillo.slice(0, 4))) ? 1 : 0);
    }, 0);
    const techoDeRaices = (ciclo && ciclo.raices) || 7;
    const sobran = [estrofa, estribillo].reduce((suma, periodo) => suma + Math.max(0, new Set(periodo.slice(0, 8)).size - techoDeRaices), 0);
    // En el estribillo el final lo decide el tema; el empuje a la vuelta siguiente cuenta entero solo en la estrofa.
    return 1.2 * distintos + 0.4 * empuja(estrofa) + (tema ? 0.1 : 0.4) * empuja(estribillo) + 1.4 * sostieneLosCierres(estribillo, tema) - 0.12 * repetidos - 1.5 * yaSono - 1.5 * sobran
      - 1.6 * loQueCuelga(estribillo, tema, escala, conColor) - 0.8 * loQueCuelga(estrofa, tema, escala, conColor)
      + (estrofa.includes(0) ? 0 : -3) + (estribillo.includes(0) ? 0 : -0.8);
  }

  /**
   * El plan de una candidata: { verse: [primera, segunda], build: […], drop: [normal, último], break: […] } en grados, o
   * null si la cara no pasa por aquí. `memoria`: los recuerdos de partitura-unica.js.
   */
  function componer({ genero: generoPedido, cara, cancion, candidata, memoria }) {
    const genero = claveDelGenero(generoPedido);
    const escala = mandaEn(genero) ? escalaDeSiete() : null;
    if (!escala || !window.Semillas) return null;
    const idioma = IDIOMAS[genero];
    const contexto = { genero, idioma, modo: modoDe(escala, idioma), ciclo: CICLO_DE_LA_CARA[`${genero}:${cara}`] || null, tema: temaDeLaCancion(), escala,
      conColor: idioma.color, recientes: (memoria || []).map((recuerdo) => recuerdo.huella && recuerdo.huella.progresiones) };
    const azar = window.Semillas.azar(genero, cara || '', cancion, candidata || 0, 'plan-armonico');
    const opciones = [];
    for (let opcion = 0; opcion < OPCIONES_POR_CANDIDATA; opcion += 1) {
      const plan = escribirPlan({ ...contexto, azar });
      // Ningún acorde disminuido que nadie escribió: la misma guarda que aplica el plan de frases, para que lo que se
      // puntúa aquí sea lo que suena (en lofi el ii-V-i menor lleva el suyo a propósito, y la guarda lo respeta).
      for (const seccion of ['verse', 'build', 'drop', 'break']) {
        plan[seccion] = plan[seccion].map((periodo) => window.EscalaCanonica?.gradosSinDisminuidos(periodo, genero) || periodo);
      }
      opciones.push({ plan, puntos: puntuar(plan, contexto) });
    }
    opciones.sort((una, otra) => otra.puntos - una.puntos);
    return elegir(opciones.slice(0, FINALISTAS), azar).plan;
  }

  /** La primera versión de cada sección como acordes { degree, quality }: lo que guarda la partitura y lee el solista. */
  function armoniaDelPlan(plan, clavesDelPlan) {
    const escala = escalaDeSiete();
    const calidadDe = (grado) => ((((escala[(grado + 2) % 7] - escala[grado % 7]) % 12) + 12) % 12 === 4 ? 'maj' : 'min');
    const armonia = {};
    for (const seccion of clavesDelPlan) {
      const versiones = plan[seccion] || plan.verse;
      armonia[seccion] = versiones[0].map((grado) => ({ degree: grado, quality: calidadDe(grado) }));
    }
    return armonia;
  }

  // ── QUÉ VERSIÓN TOCA EN CADA COMPÁS ──────────────────────────────────────────────────────────────
  // La intro anuncia la estrofa y el final la recuerda: el respiro de dos acordes se queda para el break.
  const SECCION_DE_LA_FASE = { intro: 'verse', groove: 'verse', verse: 'verse', outro: 'verse', build: 'build', break: 'break', peak: 'drop', drop: 'drop', final: 'drop' };
  let tramosDeLaCancion = { clave: '', tramos: [] };

  function tramosDesde(fase) {
    const estado = window.state || {};
    const clave = [estado.autoComposerSongCounter, estado.autoComposerGenre, fase.startBar, fase.totalBars, estado.autoComposerSongForm].join('|');
    if (tramosDeLaCancion.clave === clave) return tramosDeLaCancion.tramos;
    const tramos = [];
    for (let compas = fase.startBar; compas < fase.startBar + fase.totalBars; compas += 1) {
      const { key } = window.getAutoComposerPhaseAtBar(compas) || {};
      const seccion = SECCION_DE_LA_FASE[key] || 'verse';
      const ultimo = tramos[tramos.length - 1];
      if (ultimo && ultimo.key === key) ultimo.hasta = compas;
      else tramos.push({ key, seccion, desde: compas, hasta: compas });
    }
    const vecesQueSale = {};
    for (const tramo of tramos) {
      if (tramo.key === 'intro' || tramo.key === 'outro') { tramo.version = 0; continue; }
      vecesQueSale[tramo.seccion] = (vecesQueSale[tramo.seccion] || 0) + 1;
      tramo.version = tramo.seccion === 'drop' ? 0 : vecesQueSale[tramo.seccion] - 1;
    }
    const estribillos = tramos.filter((tramo) => tramo.seccion === 'drop');
    if (estribillos.length) estribillos[estribillos.length - 1].version = 1;   // el último, rearmonizado (aunque sea el único: su segunda mitad)
    tramosDeLaCancion = { clave, tramos };
    return tramos;
  }

  // Los clips de una canción se escriben en momentos distintos y la fase de un compás futuro no siempre contesta igual
  // mientras el reloj se asienta: la primera pista que pregunta por un compás fija la respuesta para todas (la misma
  // regla que parteBDecididaPorCompas en refresh-managed-clip-midi.js).
  const decididoPorCompas = new Map();

  /**
   * Los grados del compás, girados para que la sección EMPIECE en su primer acorde: quien los lee los recorre con
   * `compás % largo`, y un estribillo que entra en el compás 28 arrancaba a media vuelta. Null si no hay plan.
   */
  function gradosDelCompas({ genero: generoPedido, cancion, compas }) {
    const genero = claveDelGenero(generoPedido);
    if (!IDIOMAS[genero] || typeof window.getAutoComposerPhaseAtBar !== 'function') return null;
    const partitura = window.PartituraUnica && window.PartituraUnica.actual(genero);
    const plan = partitura && partitura.planArmonico;
    if (!plan) return null;
    const clave = `${cancion}|${genero}|${partitura.cara}|${compas}`;
    if (decididoPorCompas.has(clave)) return decididoPorCompas.get(clave);
    const fase = window.getAutoComposerPhaseAtBar(compas);
    if (!fase || !Number.isFinite(fase.startBar) || !Number.isFinite(fase.totalBars)) return null;
    const compasMusical = typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical(compas) : compas;
    const enLaCancion = fase.startBar + ((((compasMusical - fase.startBar) % fase.totalBars) + fase.totalBars) % fase.totalBars);
    const tramo = tramosDesde(fase).find((candidato) => enLaCancion >= candidato.desde && enLaCancion <= candidato.hasta);
    if (!tramo) return null;
    const versiones = plan[tramo.seccion];
    const periodo = versiones[tramo.version % versiones.length];
    const inicio = compas - (enLaCancion - tramo.desde);
    const girado = periodo.map((_grado, indice) => periodo[(((indice - inicio) % periodo.length) + periodo.length) % periodo.length]);
    if (decididoPorCompas.size > 4000) decididoPorCompas.clear();
    decididoPorCompas.set(clave, girado);
    return girado;
  }

  window.PlanArmonico = { mandaEn, componer, armoniaDelPlan, gradosDelCompas };
})();
