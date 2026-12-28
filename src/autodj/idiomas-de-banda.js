/**
 * IDIOMAS DE BANDA — las células de acordes de cada género de banda y lo que pide cada cara. (2026-12-27)
 * ================================================================================================
 * Son los datos de progresiones-de-banda.js, que compone con ellos la estrofa y el estribillo de cada canción: una célula de
 * cuatro acordes y su vuelta, que empieza igual y sale por otra puerta. En semitonos desde la tónica.
 * Namespace: window.IdiomasDeBanda = { IDIOMAS, POR_CARA }.
 */
(function () {
  'use strict';

  // `dom7`: la raíz que en esa célula lleva séptima de dominante aunque la escala no se la dé (II7, VI7, bII7, bVII7).
  const conSeptima = (celula, ...dominantes) => Object.assign(celula, { dom7: dominantes });

  const EOLIO = [[0, 8, 10, 0], [0, 10, 8, 10], [0, 3, 10, 5], [0, 8, 3, 10], [0, 5, 8, 10], [8, 10, 0, 0], [0, 3, 5, 0], [3, 10, 0, 0],
    [0, 10, 5, 8], [5, 8, 10, 0], [0, 5, 3, 10], [8, 3, 10, 0], [0, 0, 8, 10], [0, 8, 5, 10]];
  const SALIDAS_EOLIAS = [[8, 10], [5, 10], [10, 0], [3, 10], [5, 8], [8, 7], [3, 5]];
  const MIXOLIDIO = [[0, 10, 5, 0], [0, 5, 10, 5], [0, 10, 0, 5], [5, 0, 10, 0], [0, 10, 5, 5], [0, 0, 10, 5], [0, 5, 0, 10], [10, 5, 0, 0], [5, 10, 0, 0], [0, 7, 10, 5]];

  // Los tres acordes del rock and roll, el country y el cajun.
  const TRES_ACORDES = [[0, 5, 7, 5], [0, 0, 5, 7], [0, 5, 0, 7], [5, 0, 7, 0], [0, 7, 0, 5], [0, 7, 5, 0], [0, 5, 5, 7], [5, 7, 0, 0], [7, 5, 0, 0], [0, 7, 5, 7], [0, 5, 7, 0], [0, 0, 7, 5], [5, 5, 0, 7], [0, 0, 5, 5], [0, 7, 7, 0]];
  const SALIDAS_DE_TRES = [[5, 7], [7, 0], [5, 0], [7, 5], [0, 7]];
  const CANCION_EN_MAYOR = [[0, 7, 9, 5], [0, 9, 5, 7], [9, 5, 0, 7], [0, 5, 9, 7], [5, 0, 7, 9], [0, 4, 5, 7], [0, 5, 2, 7], [5, 7, 9, 0], [0, 2, 5, 7], [0, 4, 9, 5], [9, 7, 5, 7], [5, 9, 0, 7], [0, 7, 2, 5], [2, 5, 0, 7], [0, 9, 2, 5]];
  const SALIDAS_EN_MAYOR = [[5, 7], [2, 7], [7, 0], [5, 0], [9, 7], [4, 5], [7, 5]];
  // La pentatónica menor hecha acordes: i, bIII, IV y bVII.
  const RIFF_EN_MENOR = [[0, 0, 10, 5], [0, 3, 5, 0], [0, 0, 3, 5], [0, 10, 0, 5], [3, 5, 0, 0], [0, 10, 5, 3], [0, 3, 10, 5], [0, 5, 3, 0], [5, 3, 0, 0], [0, 3, 0, 10], [0, 10, 3, 5], [10, 5, 0, 0], [0, 5, 3, 10]];
  const SALIDAS_DE_RIFF = [[3, 5], [10, 5], [5, 0], [3, 0], [10, 0], [5, 3], [3, 10]];
  const MENOR_DE_IGLESIA = [conSeptima([0, 5, 10, 3], 10), conSeptima([0, 5, 0, 7], 7), conSeptima([0, 8, 5, 7], 7), conSeptima([0, 10, 8, 7], 7), conSeptima([0, 3, 5, 7], 7), [0, 5, 8, 10], conSeptima([8, 7, 0, 0], 7),
    conSeptima([5, 0, 7, 0], 7), [0, 3, 8, 5], conSeptima([5, 10, 3, 8], 10), [0, 10, 5, 0]];
  const SALIDAS_DE_IGLESIA = [conSeptima([5, 7], 7), conSeptima([8, 7], 7), [5, 0], conSeptima([7, 0], 7), [8, 10]];

  const IDIOMAS = {
    bossanova: {
      mayor: {
        celulas: [conSeptima([0, 9, 2, 7], 9), [2, 7, 0, 0], conSeptima([0, 2, 1, 0], 2, 1), conSeptima([4, 9, 2, 7], 9), conSeptima([5, 10, 0, 9], 10, 9), [0, 5, 4, 9],
          conSeptima([2, 1, 0, 9], 1), [5, 4, 2, 7], conSeptima([0, 0, 5, 10], 10), conSeptima([0, 2, 5, 7], 2), [5, 7, 4, 9], conSeptima([9, 2, 7, 0], 2), conSeptima([0, 0, 2, 7], 2), [2, 7, 4, 9]],
        salidas: [[2, 7], [7, 0], conSeptima([1, 0], 1), conSeptima([2, 1], 1), conSeptima([5, 10], 10), conSeptima([9, 2], 9)],
      },
      menor: {
        celulas: [conSeptima([0, 5, 10, 3], 10), conSeptima([2, 7, 0, 0], 7), conSeptima([0, 8, 2, 7], 7), conSeptima([5, 10, 3, 8], 10), conSeptima([0, 10, 8, 7], 7), conSeptima([0, 3, 8, 7], 7),
          conSeptima([8, 7, 0, 0], 7), conSeptima([0, 0, 5, 10], 10), conSeptima([5, 0, 2, 7], 7), conSeptima([3, 8, 2, 7], 7)],
        salidas: [conSeptima([2, 7], 7), conSeptima([7, 0], 7), conSeptima([1, 0], 1), conSeptima([8, 7], 7), conSeptima([10, 3], 10)],
      },
    },
    salsa: {
      mayor: {
        celulas: [[0, 5, 7, 5], [0, 5, 7, 0], [0, 7, 5, 7], [0, 0, 5, 7], [0, 5, 0, 7], [5, 0, 7, 0], [0, 7, 0, 5], [5, 7, 0, 0], [7, 5, 0, 0], [0, 5, 5, 7], [2, 7, 0, 0], [0, 9, 2, 7]],
        salidas: [[7, 0], [5, 7], [0, 7], [5, 0], [2, 7]],
      },
      menor: {
        celulas: [[0, 5, 7, 0], [0, 10, 8, 7], [0, 5, 10, 3], [0, 3, 5, 7], [0, 8, 7, 0], [5, 0, 7, 0], [0, 7, 0, 5], [0, 0, 5, 7], [5, 7, 0, 0], [0, 5, 0, 7], [8, 7, 0, 0]],
        salidas: [[7, 0], [5, 7], [8, 7], [0, 7], [10, 7]],
      },
    },
    ska: {
      mayor: {
        celulas: [[0, 5, 7, 5], [0, 9, 5, 7], [0, 0, 5, 7], [0, 9, 2, 7], [5, 0, 7, 0], [0, 4, 5, 7], [0, 7, 9, 5], [0, 2, 5, 7], [5, 7, 0, 9], [0, 5, 0, 7], [0, 7, 5, 0], [9, 5, 0, 7]],
        salidas: [[5, 7], [7, 0], [2, 7], [5, 0], [7, 5]],
      },
      menor: {
        celulas: [[0, 10, 8, 7], [0, 5, 0, 7], [0, 5, 10, 3], [0, 8, 10, 0], [0, 3, 10, 5], [0, 10, 0, 5], [8, 10, 0, 0], [0, 7, 8, 5], [0, 5, 7, 0]],
        salidas: [[8, 7], [10, 0], [5, 7], [8, 10], [5, 10]],
      },
    },
    hardrock: {
      menor: { celulas: EOLIO, salidas: SALIDAS_EOLIAS },
      mixolidio: { celulas: MIXOLIDIO, salidas: [[10, 5], [5, 0], [10, 0], [5, 10], [5, 7]] },
      mayor: {
        celulas: [[0, 7, 9, 5], [0, 5, 9, 7], [5, 7, 0, 9], [0, 4, 5, 7], [9, 5, 0, 7], [0, 9, 5, 7], [0, 5, 0, 7], [2, 5, 0, 7], [5, 0, 7, 9]],
        salidas: [[5, 7], [2, 7], [7, 0], [5, 0], [4, 5]],
      },
    },
    metal: {
      menor: { celulas: EOLIO, salidas: SALIDAS_EOLIAS },
      // El semitono y el tritono sobre la tónica: thrash, doom, groove, black y djent.
      frigio: {
        celulas: [[0, 1, 0, 6], [0, 1, 0, 10], [0, 1, 3, 1], [0, 8, 1, 0], [0, 0, 1, 0], [0, 10, 1, 0], [0, 3, 1, 0], [0, 6, 5, 1], [1, 0, 8, 0], [0, 0, 6, 5], [0, 3, 6, 5], [0, 1, 8, 1],
          [0, 6, 1, 0], [6, 5, 0, 0], [0, 6, 0, 1]],
        salidas: [[1, 0], [6, 1], [8, 1], [6, 5], [3, 1], [10, 1]],
      },
    },
    // ── LOS DEMÁS DE BANDA (2026-12-27, «continúa con todos los géneros»): elegían entre tres y cinco vueltas por sección ──
    rock: {
      mayor: { celulas: CANCION_EN_MAYOR.concat(TRES_ACORDES.slice(0, 7)), salidas: SALIDAS_EN_MAYOR },
      mixolidio: { celulas: MIXOLIDIO.concat([[0, 9, 10, 5], [9, 5, 10, 0], [0, 10, 5, 7], [5, 10, 0, 9]]), salidas: [[10, 5], [5, 0], [10, 0], [5, 10], [5, 7]] },
      dorico: { celulas: RIFF_EN_MENOR, salidas: SALIDAS_DE_RIFF },
      menor: { celulas: EOLIO, salidas: SALIDAS_EOLIAS },
    },
    punk: {
      mayor: { celulas: TRES_ACORDES.concat(CANCION_EN_MAYOR.slice(0, 8)), salidas: SALIDAS_DE_TRES },
      menor: { celulas: EOLIO, salidas: SALIDAS_EOLIAS },
    },
    // Quintas que saltan fuera de la escala: el bIII y el bVI valen en mayor y en menor, porque el acorde no lleva tercera.
    grunge: {
      mayor: {
        celulas: [[0, 5, 3, 8], [0, 3, 5, 3], [0, 8, 3, 5], [0, 3, 10, 5], [5, 0, 3, 0], [0, 5, 8, 3], [0, 10, 3, 5], [0, 3, 8, 5], [0, 8, 5, 3], [0, 0, 3, 5], [3, 5, 0, 0], [0, 3, 1, 3], [8, 5, 0, 3], [0, 5, 3, 5]],
        salidas: [[3, 5], [8, 5], [5, 3], [3, 0], [8, 10], [10, 5]],
      },
    },
    funkrock: {
      mayor: { celulas: [[0, 7, 5, 7], [0, 5, 9, 5], [0, 3, 5, 7], [0, 5, 7, 0], [5, 0, 7, 0], [0, 9, 5, 7], [0, 3, 0, 5], [0, 10, 5, 0], [9, 5, 0, 7], [0, 0, 3, 5], [0, 7, 9, 5]], salidas: SALIDAS_EN_MAYOR },
      menor: { celulas: RIFF_EN_MENOR.concat(EOLIO.slice(0, 5)), salidas: SALIDAS_DE_RIFF },
    },
    funk: {
      menor: {
        celulas: [[0, 0, 5, 0], [0, 10, 0, 5], [0, 5, 0, 10], [0, 0, 10, 5], [0, 5, 0, 0], [0, 0, 0, 5], [0, 3, 5, 0], [0, 10, 5, 0], [0, 0, 5, 5], [5, 0, 0, 0], [0, 0, 3, 5], [5, 5, 0, 0]],
        salidas: [[5, 0], [10, 0], [0, 5], [0, 10], [3, 5]],
      },
    },
    soul: {
      conGramatica: true,
      mayor: {
        celulas: [[0, 9, 5, 7], [0, 5, 9, 7], [4, 5, 7, 0], conSeptima([0, 4, 9, 7], 4), conSeptima([0, 4, 5, 7], 4), conSeptima([0, 9, 2, 7], 9), [5, 7, 0, 0], [0, 5, 0, 7], [5, 4, 2, 7], [0, 2, 5, 7], [0, 0, 5, 7], [5, 0, 2, 7], [2, 5, 0, 0], [0, 7, 5, 0]],
        salidas: [[5, 0], [2, 7], [5, 7], [7, 0], [9, 5], [2, 5]],
      },
      menor: { celulas: MENOR_DE_IGLESIA, salidas: SALIDAS_DE_IGLESIA },
    },
    gospel: {
      conGramatica: true,
      mayor: {
        celulas: [[0, 5, 0, 7], [0, 0, 5, 7], conSeptima([0, 4, 5, 7], 4), [0, 5, 7, 0], [5, 0, 7, 0], conSeptima([0, 9, 5, 7], 9), [0, 7, 5, 0], conSeptima([0, 9, 2, 7], 9), conSeptima([2, 7, 0, 5], 2), [5, 5, 0, 7], [0, 5, 2, 7], [9, 5, 0, 7], conSeptima([0, 4, 9, 5], 4)],
        salidas: [[5, 0], [2, 7], [5, 7], [7, 0], [5, 5]],
      },
      menor: { celulas: MENOR_DE_IGLESIA, salidas: SALIDAS_DE_IGLESIA },
    },
    rnb: {
      conGramatica: true,
      mayor: {
        celulas: [[9, 5, 0, 7], [2, 7, 0, 9], conSeptima([9, 2, 5, 7], 2), [9, 0, 5, 7], conSeptima([0, 9, 2, 7], 9), [5, 7, 9, 9], [2, 7, 0, 0], conSeptima([5, 4, 9, 2], 4), [5, 4, 2, 7], [0, 4, 5, 7], [2, 4, 5, 7], [9, 7, 5, 4], [0, 9, 5, 7]],
        salidas: [[2, 7], [5, 7], [7, 0], conSeptima([4, 9], 4), [5, 4]],
      },
      menor: { celulas: MENOR_DE_IGLESIA.concat([[8, 10, 0, 3], [0, 10, 8, 10], [0, 3, 5, 10]]), salidas: SALIDAS_DE_IGLESIA },
    },
    country: {
      conGramatica: true,
      mayor: { celulas: TRES_ACORDES.concat([[0, 9, 5, 7], [9, 5, 0, 7], [0, 5, 9, 7]]), salidas: SALIDAS_DE_TRES },
      mixolidio: { celulas: MIXOLIDIO, salidas: [[10, 5], [5, 0], [10, 0], [5, 7]] },
      menor: { celulas: EOLIO, salidas: SALIDAS_EOLIAS },
    },
    pop: {
      conGramatica: true,
      mayor: { celulas: CANCION_EN_MAYOR.concat([[5, 7, 4, 9], [9, 4, 5, 0], [0, 9, 4, 5], [5, 0, 9, 7]]), salidas: SALIDAS_EN_MAYOR },
      mixolidio: { celulas: MIXOLIDIO.concat([[0, 10, 9, 5], [5, 0, 10, 5]]), salidas: [[10, 5], [5, 0], [10, 0], [5, 10]] },
      menor: { celulas: EOLIO, salidas: SALIDAS_EOLIAS },
    },
    latin: {
      mayor: {
        celulas: [[0, 5, 7, 0], [0, 7, 5, 7], [0, 9, 5, 7], [0, 0, 5, 7], [2, 7, 0, 0], [0, 5, 0, 7], [5, 7, 0, 0], [0, 9, 2, 7], [5, 0, 7, 0], [0, 7, 0, 5], [0, 4, 5, 7], [0, 7, 7, 0]],
        salidas: [[7, 0], [5, 7], [0, 7], [2, 7]],
      },
      menor: {
        celulas: [[0, 5, 7, 0], [0, 10, 8, 7], [0, 5, 10, 3], [0, 3, 5, 7], [0, 8, 3, 10], [0, 8, 7, 0], [5, 0, 7, 0], [0, 5, 0, 7], [0, 0, 5, 7], [5, 7, 0, 0], [0, 7, 5, 7], [8, 10, 0, 0]],
        salidas: [[7, 0], [5, 7], [8, 7], [10, 7]],
      },
    },
  };

  // Lo que su carta pide a cada cara: el modo que manda aunque la escala diga otra cosa, y cuántos acordes caben.
  const DOS_ACORDES = { celulas: [[0, 7, 0, 7], [0, 7, 7, 0], [0, 5, 0, 5], [0, 10, 0, 10], [0, 0, 7, 7], [0, 0, 5, 5], [7, 0, 7, 0], [5, 0, 5, 0], [0, 5, 5, 0], [7, 7, 0, 0]], salidas: null };
  const SOLO_TRES = (celula) => celula.every((semitono) => semitono === 0 || semitono === 5 || semitono === 7);
  const CON_TRITONO = (celula) => celula.includes(6);   // el doom ES el tritono: su carta lo pide en tres de cada cuatro frases
  const SIN_PRESTAMOS = (celula) => !celula.includes(10);
  const POR_CARA = {
    'salsa:mambo': { tabla: DOS_ACORDES }, 'salsa:songo': { tabla: DOS_ACORDES },
    'salsa:son': { cabe: SOLO_TRES }, 'salsa:guaracha': { cabe: SOLO_TRES }, 'salsa:chachacha': { cabe: SOLO_TRES },
    'salsa:salsa-romantica': { tabla: {
      celulas: [[0, 9, 2, 7], [5, 7, 4, 9], [2, 7, 0, 9], [0, 4, 5, 7], [5, 4, 2, 7], [0, 9, 5, 7], [9, 2, 7, 0], [0, 5, 2, 7]], salidas: [[2, 7], [7, 0], [5, 7], [4, 9]] }, soloEn: 'mayor' },
    'hardrock:shuffle-duro': { quieta: true },
    'metal:thrash': { modo: 'frigio' }, 'metal:doom': { modo: 'frigio', cabe: CON_TRITONO }, 'metal:groove': { modo: 'frigio' }, 'metal:black-metal': { modo: 'frigio' }, 'metal:djent': { modo: 'frigio' },
    'metal:power': { modo: 'menor' }, 'metal:prog-metal': { modo: 'menor' }, 'metal:melodic-death': { modo: 'menor' }, 'metal:metalcore': { modo: 'menor' },
    // El blues de doce es la forma; el stoner, un pedal: siguen con sus tablas.
    'rock:blues-rock': { quieta: true }, 'rock:stoner': { quieta: true }, 'rock:garage': { cabe: SOLO_TRES }, 'rock:arena': { cabe: SIN_PRESTAMOS },
    'rock:classic-rock': { modo: 'mixolidio' }, 'rock:hard-rock': { modo: 'dorico' },
    // Power pop: la dulzura son los préstamos, el bVII y el III mayor.
    'rock:powerpop': { tabla: { celulas: [[0, 10, 5, 0], [0, 4, 9, 5], [0, 7, 10, 5], [0, 5, 10, 7], [5, 10, 0, 7], [0, 7, 5, 10], [0, 4, 5, 7], [0, 9, 10, 5], [5, 4, 9, 7], [0, 10, 9, 5], [9, 4, 5, 7]], salidas: [[10, 5], [5, 7], [10, 7], [4, 5]] } },
    'punk:oi': { cabe: SOLO_TRES }, 'punk:buzzsaw': { cabe: SOLO_TRES }, 'punk:melodic': { modo: 'mayor' }, 'punk:skate-punk': { modo: 'mayor' },
    'grunge:garaje': { tabla: { celulas: TRES_ACORDES, salidas: SALIDAS_DE_TRES } }, 'grunge:melancolico': { tabla: { celulas: EOLIO, salidas: SALIDAS_EOLIAS } },
    'grunge:himno-sucio': { tabla: { celulas: MIXOLIDIO.concat([[10, 0, 5, 0], [5, 0, 10, 5]]), salidas: [[10, 0], [5, 0], [10, 5], [5, 10]] }, cabe: (celula) => !celula.includes(7) },
    'funkrock:fuzz-funk': { tabla: { celulas: RIFF_EN_MENOR, salidas: SALIDAS_DE_RIFF } },
    'funkrock:slow-burn': { tabla: { celulas: [[0, 0, 5, 5], [5, 5, 0, 0], [0, 0, 10, 10], [0, 0, 8, 8], [0, 0, 3, 3], [8, 8, 10, 10], [0, 0, 7, 7]], salidas: [[5, 5], [10, 10], [0, 0], [7, 7]] } },
    // Los de dominantes y dos o tres acordes: su color no son los cambios.
    'soul:memphis': { cabe: SOLO_TRES }, 'soul:southern': { cabe: SOLO_TRES }, 'soul:deep-soul': { cabe: (celula) => celula.length === 2 || celula.join().includes('0,5') || celula.join() === '0,9,5,7' },
    'country:honky-tonk': { cabe: SOLO_TRES }, 'country:cajun': { cabe: SOLO_TRES }, 'country:outlaw': { modo: 'mixolidio' },
    'country:western-swing': { tabla: { celulas: [conSeptima([0, 9, 2, 7], 9, 2), conSeptima([0, 0, 2, 7], 2), [0, 5, 0, 7], conSeptima([0, 9, 2, 5], 9), conSeptima([5, 0, 2, 7], 2), conSeptima([0, 4, 9, 2], 4, 9), conSeptima([2, 7, 0, 0], 2), [5, 5, 0, 0]], salidas: [conSeptima([2, 7], 2), [7, 0], [5, 7]] } },
    'pop:nocturno': { tabla: { celulas: EOLIO.filter((celula) => new Set(celula).size <= 4), salidas: null } }, 'pop:balada': { modo: 'mayor', cabe: (celula) => celula.length === 2 || new Set(celula).size === 4 },
    // La cumbia son dos acordes; el vallenato y el son, tres. El bolero es de séptimas y dominantes: el idioma de la bossa.
    'latin:cumbia': { tabla: { celulas: [[0, 7, 0, 7], [0, 0, 7, 7], [0, 7, 7, 0], [7, 0, 7, 0], [7, 7, 0, 0], [0, 0, 0, 7], [0, 7, 0, 0], [7, 0, 0, 7]], salidas: null } },
    'latin:vallenato': { cabe: SOLO_TRES }, 'latin:son-cubano': { cabe: SOLO_TRES }, 'latin:bolero': { idioma: 'bossanova' },
    'funk:classic-funk': { quieta: true },
  };

  window.IdiomasDeBanda = { IDIOMAS, POR_CARA };
})();
