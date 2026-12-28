/**
 * IDIOMAS ARMÓNICOS — las células de acordes de cada género y el ciclo propio de cada cara. (2026-12-27)
 * ================================================================================================
 * Son los datos de plan-armonico.js, que los combina en la canción entera. Un género entra en el plan por estar aquí.
 * Las cifras de por qué entró cada uno: `docs/ESTADO-2026-11-03.md` y la cabecera de plan-armonico.js.
 *
 * CARGA ANTES que plan-armonico.js. Namespace: window.IdiomasArmonicos = { IDIOMAS, CICLO_DE_LA_CARA }.
 */
(function () {
  'use strict';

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
    // ── LOS QUE LLEGARON DESPUÉS (2026-12-27, el usuario: «sigue con los géneros que aún se parecen») ──────────────────
    // House: vueltas de canción y de gospel en mayor; en menor, el vaivén i-iv con una salida.
    house: {
      lento: 0.35, color: true,
      mayor: [[0, 3, 4, 3], [0, 5, 3, 4], [3, 4, 0, 5], [1, 4, 0, 0], [1, 4, 2, 5], [3, 2, 1, 0], [0, 2, 3, 4], [5, 3, 0, 4], [0, 3, 1, 4], [3, 4, 5, 0], [0, 4, 3, 3], [3, 0, 1, 4]],
      menor: [[0, 3, 0, 6], [0, 5, 6, 0], [0, 6, 5, 6], [0, 3, 6, 2], [5, 6, 0, 0], [0, 2, 3, 0], [3, 0, 5, 6], [0, 5, 3, 6], [0, 4, 5, 3], [0, 0, 3, 6], [3, 6, 0, 0], [0, 2, 5, 6]],
      dorico: [[0, 3, 0, 3], [0, 1, 0, 3], [0, 6, 3, 0], [0, 2, 3, 1], [1, 2, 0, 0], [0, 3, 6, 0], [0, 0, 3, 6], [3, 0, 6, 0], [0, 1, 2, 3], [6, 3, 0, 0]],
    },
    disco: {
      lento: 0.25, color: true,
      mayor: [[0, 5, 1, 4], [0, 3, 4, 5], [3, 4, 2, 5], [1, 4, 0, 5], [0, 2, 3, 4], [3, 2, 1, 4], [0, 5, 3, 4], [5, 1, 4, 0], [3, 4, 0, 0], [0, 3, 2, 5], [1, 2, 3, 4], [0, 4, 3, 1]],
      menor: [[0, 3, 6, 2], [0, 6, 5, 4], [0, 5, 3, 4], [0, 5, 2, 6], [5, 6, 0, 0], [0, 3, 5, 6], [3, 6, 2, 5], [5, 3, 0, 6], [0, 2, 5, 6], [5, 4, 3, 6], [0, 6, 3, 4]],
    },
    chillout: {
      lento: 0.55, color: true,
      mayor: [[0, 3, 0, 4], [0, 5, 3, 0], [3, 0, 1, 4], [0, 2, 3, 0], [3, 2, 1, 0], [0, 3, 5, 3], [1, 0, 3, 0], [5, 3, 0, 0], [0, 4, 3, 3], [3, 4, 2, 5]],
      menor: [[0, 5, 0, 6], [0, 3, 5, 0], [0, 6, 5, 5], [5, 6, 0, 0], [0, 2, 5, 3], [3, 0, 5, 6], [0, 5, 3, 0], [0, 3, 6, 2], [5, 2, 6, 0], [0, 0, 5, 3], [0, 4, 5, 6]],
      dorico: [[0, 3, 0, 3], [0, 1, 0, 3], [0, 6, 3, 0], [0, 2, 3, 0], [1, 0, 3, 0], [0, 3, 6, 0], [6, 3, 0, 0], [0, 0, 3, 1]],
    },
    afrobeats: {
      lento: 0.15, color: true,
      mayor: [[0, 3, 4, 3], [0, 4, 5, 3], [0, 3, 0, 4], [5, 3, 0, 4], [3, 4, 0, 5], [0, 5, 3, 4], [3, 0, 4, 0], [1, 4, 0, 3], [0, 0, 3, 4], [5, 4, 3, 4], [3, 4, 5, 5]],
      menor: [[0, 5, 6, 0], [0, 3, 0, 6], [5, 6, 0, 0], [0, 6, 5, 6], [0, 3, 5, 6], [3, 6, 0, 0], [5, 3, 0, 6], [0, 5, 3, 6], [0, 2, 5, 6]],
      dorico: [[0, 3, 0, 3], [0, 1, 0, 3], [0, 6, 3, 0], [1, 2, 0, 0], [0, 3, 6, 0], [0, 2, 3, 0], [3, 0, 1, 0]],
    },
    // Gypsy swing: la menor con su V mayor y los paseos por el iv; los standards mayores, por ii-V.
    gypsyswing: {
      lento: 0.4, color: true,
      armonica: [[0, 3, 4, 0], [0, 0, 3, 4], [0, 3, 0, 4], [3, 0, 4, 0], [0, 5, 4, 0], [0, 4, 0, 3], [3, 4, 0, 0], [5, 4, 0, 0], [4, 0, 3, 4], [0, 4, 4, 0], [3, 5, 4, 0], [0, 0, 5, 4]],
      menor: [[0, 3, 6, 2], [0, 3, 4, 0], [5, 2, 4, 0], [0, 6, 5, 4], [3, 0, 4, 0], [0, 5, 3, 4], [0, 2, 3, 4], [3, 6, 2, 5], [5, 4, 0, 0]],
      mayor: [[0, 5, 1, 4], [1, 4, 0, 0], [0, 0, 1, 4], [0, 3, 0, 4], [2, 5, 1, 4], [3, 0, 1, 4], [0, 2, 1, 4], [5, 1, 4, 0]],
    },
    orchestral: {
      lento: 0.45, color: false,
      mayor: [[0, 3, 4, 0], [0, 4, 5, 3], [0, 5, 1, 4], [0, 2, 3, 4], [3, 0, 4, 0], [5, 3, 0, 4], [0, 3, 1, 4], [1, 4, 0, 5], [3, 4, 5, 3], [0, 4, 3, 0]],
      menor: [[0, 5, 2, 6], [0, 3, 6, 2], [0, 5, 3, 4], [0, 6, 5, 4], [3, 0, 5, 6], [5, 2, 6, 0], [0, 2, 3, 4], [5, 6, 0, 2], [0, 2, 6, 3], [3, 5, 0, 6]],
      armonica: [[0, 5, 3, 4], [0, 3, 0, 4], [5, 3, 4, 0], [0, 4, 5, 3], [3, 4, 0, 5], [0, 3, 5, 4], [5, 4, 0, 0], [3, 0, 4, 0]],
      dorico: [[0, 3, 0, 6], [0, 6, 3, 0], [0, 2, 3, 1], [1, 2, 0, 3], [0, 3, 6, 0], [6, 3, 0, 0], [0, 1, 3, 0]],
    },
    // ── LA ÚLTIMA TANDA (2026-12-27, el usuario: «continúa con todos los géneros hasta que tengas todos terminados») ──
    // Medieval: la danza y la canción giran entre la final y su vecina de abajo; el paseo largo pasa por el tercero.
    medieval: {
      lento: 0.4, color: false,
      dorico: [[0, 6, 0, 0], [0, 0, 6, 0], [0, 6, 2, 6], [0, 2, 6, 0], [0, 3, 6, 0], [2, 6, 0, 0], [0, 6, 3, 0], [0, 2, 3, 6], [6, 0, 6, 0], [0, 3, 2, 6], [2, 3, 6, 0], [0, 4, 6, 0]],
      menor: [[0, 6, 0, 0], [0, 6, 2, 6], [0, 2, 6, 0], [2, 6, 0, 0], [0, 6, 5, 6], [0, 5, 6, 0], [6, 0, 6, 0], [0, 3, 6, 0], [0, 2, 5, 6]],
      mayor: [[0, 3, 0, 4], [0, 4, 0, 0], [0, 1, 0, 4], [0, 3, 4, 0], [0, 0, 4, 0], [3, 0, 4, 0], [0, 1, 4, 0], [0, 5, 4, 0]],
    },
    // Dark: el semitono de arriba en frigio y la dominante con sensible en la menor armónica; lo demás, poco.
    dark: {
      lento: 0.4, color: false,
      frigio: [[0, 1, 0, 6], [0, 1, 5, 1], [0, 5, 1, 0], [0, 3, 1, 0], [0, 0, 1, 1], [5, 1, 0, 0], [0, 6, 1, 0], [0, 2, 1, 0], [0, 1, 3, 1], [6, 1, 0, 0]],
      armonica: [[0, 5, 0, 4], [0, 4, 0, 5], [0, 5, 3, 4], [5, 4, 0, 0], [0, 3, 5, 4], [0, 0, 5, 4], [0, 4, 5, 4], [3, 4, 0, 0], [5, 0, 4, 0], [0, 3, 0, 4]],
      menor: [[0, 5, 0, 5], [0, 0, 5, 6], [0, 5, 3, 0], [0, 6, 5, 0], [0, 2, 0, 5], [5, 6, 0, 0], [0, 3, 5, 0], [0, 0, 3, 5], [0, 5, 6, 0]],
    },
    // Acústico: la canción de autor. Tríadas abiertas, vueltas con aire y la copla que cae por la andaluza.
    acustico: {
      lento: 0.35, color: false,
      mayor: [[0, 4, 5, 3], [0, 3, 0, 4], [0, 5, 3, 4], [0, 2, 3, 0], [3, 0, 4, 5], [5, 3, 0, 4], [0, 3, 5, 4], [0, 1, 3, 0], [3, 4, 0, 0], [0, 4, 1, 3], [1, 3, 0, 4], [0, 3, 1, 4]],
      menor: [[0, 6, 5, 4], [0, 5, 2, 6], [0, 3, 0, 4], [0, 2, 6, 3], [0, 6, 3, 0], [5, 6, 0, 0], [0, 5, 3, 4], [3, 0, 6, 0], [0, 3, 6, 2], [5, 2, 6, 0], [0, 2, 5, 6], [2, 6, 0, 3]],
      dorico: [[0, 3, 0, 6], [0, 6, 3, 0], [0, 2, 3, 0], [0, 6, 2, 3], [2, 3, 0, 0], [0, 3, 6, 0], [6, 3, 0, 0], [0, 2, 6, 3], [0, 1, 3, 0]],
      armonica: [[0, 3, 4, 0], [0, 5, 3, 4], [0, 3, 0, 4], [5, 4, 0, 0], [0, 4, 0, 3], [3, 0, 4, 0], [0, 3, 5, 4]],
    },
    // Gabber y hardcore: el himno de fiesta en menor (el piano de happy, en mayor), cuatro acordes distintos y directos.
    gabber: {
      lento: 0.3, color: false,
      menor: [[0, 5, 2, 6], [0, 6, 5, 3], [0, 3, 5, 6], [5, 6, 0, 2], [0, 2, 6, 5], [0, 2, 5, 6], [5, 2, 6, 0], [0, 5, 3, 6], [0, 6, 3, 5], [3, 5, 0, 6]],
      frigio: [[0, 1, 6, 5], [0, 5, 6, 1], [0, 3, 1, 6], [0, 2, 1, 6], [5, 6, 1, 0], [0, 6, 5, 1], [0, 1, 3, 2]],
      armonica: [[0, 5, 3, 4], [0, 3, 5, 4], [5, 3, 0, 4], [0, 4, 5, 3], [3, 5, 4, 0]],
    },
    hardcore: {
      lento: 0.2, color: false,
      mayor: [[0, 4, 5, 3], [5, 3, 0, 4], [3, 4, 5, 0], [0, 5, 3, 4], [3, 0, 4, 5], [0, 3, 5, 4], [5, 4, 3, 4], [3, 4, 2, 5], [0, 2, 3, 4], [3, 5, 0, 4]],
      menor: [[0, 5, 2, 6], [0, 5, 6, 0], [0, 3, 5, 6], [5, 6, 0, 2], [0, 6, 5, 3], [5, 2, 6, 0], [0, 2, 5, 6], [0, 6, 3, 5], [3, 5, 6, 0], [0, 5, 3, 6], [0, 2, 6, 3]],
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
    // `quieta`: su carta pide un vamp o un ciclo que aquí se perdería; sigue como estaba. `salidas`: las únicas que admite.
    'house:classic': { quieta: true },
    'house:deep': { lento: 0.7, raices: 4 },
    'house:soulful': { raices: 4 },
    'house:soulful-house': { raices: 4 },
    'chillout:triphop': { lento: 0.35, raices: 4 },
    'chillout:nocturno-chill': { lento: 1 },
    'chillout:balearic': { donde: 'verse', modo: 'mayor', celulas: [[0, 3, 0, 3], [0, 3, 0, 4], [3, 0, 3, 0], [0, 3, 1, 3], [0, 0, 3, 3]], salidas: [[0, 3], [3, 0], [0, 4], [3, 4]], lento: 0.5, raices: 3 },
    'chillout:lounge': { donde: 'verse', modo: 'mayor', celulas: [[1, 4, 0, 5], [1, 4, 0, 0], [2, 5, 1, 4], [0, 5, 1, 4], [3, 2, 1, 4]], salidas: [[1, 4], [4, 0]], lento: 0.2 },
    'afrobeats:highlife': { quieta: true },
    'afrobeats:afropop': { raices: 4 },
    'afrobeats:azonto': { raices: 4 },
    'afrobeats:amapiano': { donde: 'verse', modo: 'mayor', celulas: [[1, 4, 0, 5], [1, 4, 0, 0], [3, 2, 1, 4], [3, 4, 2, 5], [0, 5, 1, 4]], lento: 0.5 },
    // La gitana húngara solo da tríadas limpias en i, V y VI: su cadencia ya es la suya.
    'gypsyswing:csardas': { quieta: true },
    'orchestral:tutti-epico': { donde: 'todo', modo: 'menor', celulas: [[0, 5, 2, 6], [5, 2, 6, 0], [2, 6, 0, 5], [0, 2, 5, 6], [5, 6, 0, 2]], salidas: [[2, 6], [5, 6], [6, 0], [6, 5]], lento: 0.4, raices: 4 },
    'medieval:canto-llano': { quieta: true },
    'medieval:organum': { quieta: true },
    'medieval:ars-nova': { quieta: true },
    // Su terror vive en un tritono o un semitono fijos: sus fichas piden pocas alturas, no una vuelta de acordes.
    'dark:tenso': { quieta: true },
    'dark:ritual': { quieta: true },
    'dark:vacio': { quieta: true },
    'dark:industrial': { raices: 3 },
    'dark:marcha': { salidas: [[5, 4], [3, 4], [0, 4]] },
    'dark:espectral': { salidas: [[5, 4], [3, 4], [0, 4]] },
    'gabber:martillo': { quieta: true },
    'gabber:doom': { quieta: true },
    'gabber:rotterdam': { quieta: true },
    'gabber:early-rave': { quieta: true },
    'hardcore:doom': { quieta: true },
    'orchestral:adagio': { lento: 1 },
    'orchestral:nocturno-orq': { lento: 0.7 },
    'orchestral:marcha-heroica': { donde: 'verse', modo: 'mayor', celulas: [[0, 3, 4, 0], [0, 4, 0, 3], [0, 0, 4, 0], [3, 0, 4, 0], [0, 3, 0, 4], [0, 4, 3, 4]], salidas: [[4, 0], [3, 4], [0, 4]], lento: 0.2, raices: 4 },
  };

  window.IdiomasArmonicos = { IDIOMAS, CICLO_DE_LA_CARA };
})();
