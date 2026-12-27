/**
 * EL RIFF QUE TROPIEZA — el loop que se descuadra y vuelve a caer (2026-10-13).
 * ============================================================================
 * Tanda 2b de docs/PLAN-CLUB-VIVO-2026-10-13.md. El usuario: los electrónicos «casi excesivamente correctos…
 * pueden acabar aburriendo». Medido: en el groove y el build de house, trance y edm el riff repite 3-4 ritmos
 * durante 24-32 compases y los gestos del plan (redoble, bombo fuera, tartamudeo) viven todos en el pico.
 *
 * Lo que hace un productor con un loop que ya se ha asentado: lo corre una corchea contra el bombo durante
 * una frase. Las mismas notas, el mismo orden, pero cayendo entre los golpes: el oído nota que algo se ha
 * movido sin saber qué, y cuando el loop vuelve a su sitio la pista parece arrancar otra vez.
 *
 * El plan de canción decide DÓNDE (eventos `tropiezo`, cuatro compases en mitad de la sección larga; ver
 * plan-de-cancion.js). Aquí, en el punto único de salida de los clips, las notas del riff en esos compases
 * se ROTAN una corchea dentro de su compás: la que caía en el último octavo pasa al principio, así el compás
 * conserva sus notas y su densidad. Cada nota se marca al moverla para que refrescar el clip no la mueva dos
 * veces (el punto único re-refresca el mismo clip).
 *
 * Qué pista es el riff: el lead en trance y edm; en house, cuyo lead calla en el groove, el stab. LOS ACORDES NO
 * (probado y quitado): se escriben en la siembra con la forma PROVISIONAL (intro 0-11 en vez de 0-7) y no se
 * regeneran, así que tropezaban cuatro compases después que el stab — dos tropiezos descuadrados, no uno.
 * VARIANTES (las elige el plan, una por canción): `corchea` (una corchea tarde), `tiempo` (un tiempo tarde: el
 * uno del riff cae en el dos, el loop «al revés») y `mitad` (calla la primera mitad de cada compás y reentra).
 * Knob: window.RIFF_QUE_TROPIEZA = false (también apaga la planificación). Diagnóstico: RiffQueTropieza.stats().
 */
(function () {
  'use strict';

  const DEL_HOUSE = /^synth_stab$/;
  // + hardcore y gabber (2026-11-11): su subida dura 40-72 compases con el riff del stab sin estrenar nada (censo de la
  // canción entera: el stab de hardcore deja de traer figuras nuevas en el compás 47-61 de una subida que acaba en el 96-104).
  // Su riff es el synth_stab, como en house.
  const RIFF_POR_GENERO = { trance: /^lead$/, edm: /^lead$/, house: DEL_HOUSE, deephouse: DEL_HOUSE, techhouse: DEL_HOUSE, hardcore: DEL_HOUSE, gabber: DEL_HOUSE };
  const DESPLAZAMIENTO_POR_VARIANTE = { corchea: 2, tiempo: 4 };   // en semicorcheas
  const contadores = { clips: 0, notasMovidas: 0, notasCalladas: 0 };
  const COMPAS_DEL_TROPIEZO = 8;    // desde la entrada de la sección: el loop ya se ha asentado
  const COMPASES_DEL_TROPIEZO = 4;  // una frase
  const SECCION_MINIMA = 16;

  // DÓNDE, CON EL RELOJ DEL CLIP (medido: preguntando al plan con PlanDeCancion.eventoEn, el stab tropezaba en
  // 16-19 y los acordes en 20-23: eventoEn normaliza el compás según dónde esté el cabezal al ESCRIBIR, y los
  // clips se escriben en momentos distintos). El plan decide SI la canción tropieza, con qué variante y en qué
  // tipo de sección; el compás se cuenta aquí con la fase del propio compás, como PeriodoDelSolista.
  function tropiezoDelCompas(compas) {
    const plan = typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
    const decidido = plan && Array.isArray(plan.eventos) ? plan.eventos.find((evento) => evento.tipo === 'tropiezo') : null;
    const leerFase = window.getAutoComposerPhaseAtBar;
    if (!decidido || typeof leerFase !== 'function') return null;
    const fase = leerFase(compas);
    if (!fase || fase.key !== decidido.fase) return null;
    let desdeLaEntrada = 0;
    while (desdeLaEntrada < 64 && compas - desdeLaEntrada - 1 >= 0 && leerFase(compas - desdeLaEntrada - 1)?.key === fase.key) desdeLaEntrada += 1;
    if (desdeLaEntrada < COMPAS_DEL_TROPIEZO || desdeLaEntrada >= COMPAS_DEL_TROPIEZO + COMPASES_DEL_TROPIEZO) return null;
    let hastaLaSalida = 0;
    while (hastaLaSalida < 64 && leerFase(compas + hastaLaSalida + 1)?.key === fase.key) hastaLaSalida += 1;
    return desdeLaEntrada + hastaLaSalida + 1 >= SECCION_MINIMA ? decidido : null;
  }

  function aplicar(clip) {
    if (window.RIFF_QUE_TROPIEZA === false || !clip || !window.PlanDeCancion) return;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const pistaDelRiff = RIFF_POR_GENERO[genero];
    if (!pistaDelRiff || !pistaDelRiff.test(String(clip.trackId || '').toLowerCase())) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const pasosPorCompas = window.STEPS || 16;
    const compasInicial = Math.round(Number(clip.startBar) || 0);
    let movidas = 0;
    let calladas = 0;
    const quedan = [];
    const tropiezoPorCompas = new Map();
    // EL RIFF QUE ES TODO CONTRATIEMPO TROPIEZA CALLANDO, NO CORRIÉNDOSE (2026-11-17, rotterdam: cuatro compases de groove
    // con el stab en 0, 4, 8 y 12). Corrido una corchea cae ENCIMA de las cuatro negras del bombo —dobla en vez de
    // contestar, lo contrario de la cara— y corrido un tiempo queda igual que estaba. La cara que declara riffDeStab
    // usa siempre la variante que calla medio compás y reentra.
    // …Y CUALQUIER COMPÁS QUE SEA SOLO CONTRATIEMPOS, EN EL GÉNERO QUE SEA (mismo día): hardcore y trance escriben su stab
    // igual, acoplado al bombo. Se mira compás a compás lo que el riff trae de verdad, no la cara.
    const recetaDeLaCara = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const laCaraTropiezaCallando = Boolean(recetaDeLaCara && recetaDeLaCara.riffDeStab === true);
    const soloContratiempos = new Map();
    for (const nota of midiClip.notes) {
      const inicioDeLaNota = Math.round(Number(nota.startStep) || 0);
      const compasDeLaNota = Math.floor(inicioDeLaNota / pasosPorCompas);
      // Las notas ya corridas en un refresco anterior no cuentan: se juzga el riff en su sitio.
      const enContratiempo = nota.__tropiezo ? true : (inicioDeLaNota % pasosPorCompas) % 4 === 2;
      soloContratiempos.set(compasDeLaNota, soloContratiempos.get(compasDeLaNota) !== false && enContratiempo);
    }
    for (const nota of midiClip.notes) {
      const inicio = Math.round(Number(nota.startStep) || 0);
      const compasDelClip = Math.floor(inicio / pasosPorCompas);
      if (!tropiezoPorCompas.has(compasDelClip)) tropiezoPorCompas.set(compasDelClip, tropiezoDelCompas(compasInicial + compasDelClip));
      const evento = nota.__tropiezo ? null : tropiezoPorCompas.get(compasDelClip);
      if (!evento || evento.tipo !== 'tropiezo') { quedan.push(nota); continue; }
      const pasoEnElCompas = inicio % pasosPorCompas;
      const variante = laCaraTropiezaCallando || soloContratiempos.get(compasDelClip) === true ? 'mitad' : evento.variante;
      if (variante === 'mitad') {
        // Se va en la primera mitad y reentra en la segunda (lo que ya estaba allí, tal cual).
        if (pasoEnElCompas < pasosPorCompas / 2) { calladas += 1; continue; }
        quedan.push(nota);
        continue;
      }
      const nuevoPaso = (pasoEnElCompas + (DESPLAZAMIENTO_POR_VARIANTE[variante] || 2)) % pasosPorCompas;
      nota.startStep = compasDelClip * pasosPorCompas + nuevoPaso;
      // La duración no cruza al compás siguiente: allí el riff vuelve a su sitio (o sigue tropezando, rotado).
      nota.durationSteps = Math.max(1, Math.min(Number(nota.durationSteps) || 1, pasosPorCompas - nuevoPaso));
      nota.__tropiezo = true;
      movidas += 1;
      quedan.push(nota);
    }
    if (!movidas && !calladas) return;
    // Un compás no se queda mudo del todo: si la mitad lo vaciaba, no hay tropiezo, hay agujero.
    if (calladas && !quedan.length) return;
    midiClip.notes = quedan;
    contadores.notasCalladas += calladas;
    midiClip.notes.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
    contadores.clips += 1;
    contadores.notasMovidas += movidas;
    clip.__compositionTrace = Object.assign({}, clip.__compositionTrace || {}, { riffQueTropieza: movidas + calladas });
  }

  function stats() { return Object.assign({ activo: window.RIFF_QUE_TROPIEZA !== false }, contadores); }

  window.RiffQueTropieza = { aplicar, stats };
})();
