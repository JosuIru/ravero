/**
 * FORMA POR SECCIONES — la forma que suena es la del género, en frases (2026-09-11).
 *
 * EL PROBLEMA (simulación pura compás a compás, fase macro × sección de arreglo, 66 géneros):
 * había TRES líneas de tiempo por canción — la plantilla de fases por PORCENTAJE (intro/groove/
 * build/peak/break/final/outro), el plan de arreglo del género (escalado a compases impares) y
 * las plantillas de banda — y se casaban por nombre con un avance `compás % largo`. Lo que sonaba:
 *   · bandas a 96: Intro12 · Verso20 · Estribillo16 · Estribillo24 · Puente8 · Estribillo12 ·
 *     Outro4 → UN solo verso y 52/96 compases de estribillo; el 2º verso no sonaba nunca;
 *   · house/techno/trance/lofi/ambient/árabe… con el plan GENÉRICO (Intro/Build/Drop/Break) y el
 *     outro sonando como "Break"; dnb/dubstep/breakbeat con verso y estribillo de rap;
 *   · fills, cadencias y releases (18 lectores de isSectionEnd/barsLeftInSection) fuera de la
 *     frase de 4, y casi ningún drop o break con su fin de sección delante (dnb 7/7, techno 5/5).
 *
 * LA REGLA NUEVA: UNA línea de secciones por canción, cuadrada a frases, de la que salen las fases.
 *   · Géneros con ARCO PROPIO afinado a oído (house, techno, psy, hard, dnb/edm, árabe — el perfil
 *     de fases no es la plantilla base): se conserva su silueta de energía y se convierte en
 *     secciones con nombre y ganancias del plan del propio género.
 *   · El resto (bandas, urbano, world, synthwave, lofi, ambient…): la forma sale del PLAN del
 *     género (verso-estribillo-verso-estribillo-puente-estribillo), ajustada a la duración de la
 *     canción en frases (8 compases de cuerpo, 12 en blues, 16 en jazz) y las fases se derivan de
 *     los nombres. La energía de cada fase sigue siendo la del perfil (género + forma + receta).
 *   · El plan de arreglo, la fase macro y el contexto de sección leen ESTA línea: barInSection
 *     cuenta desde la entrada de la sección, así que el fin de sección cae justo antes del cambio.
 * Knob: FORMA_POR_SECCIONES en window a false devuelve el reloj por porcentaje de antes.
 */
(function () {
  'use strict';

  // Tipos de sección por nombre. El orden de las pruebas importa: "Pre-Chorus" es subida, no clímax.
  function tipoDeSeccion(nombre) {
    const n = String(nombre || '').toLowerCase();
    if (/intro/.test(n)) return 'intro';
    if (/outro|^end/.test(n)) return 'outro';
    if (/pre|build|variation/.test(n)) return 'subida';
    if (/break|bridge|dub|down/.test(n)) return 'respiro';
    if (/chorus|drop|hook|peak|solo|final/.test(n)) return 'clima';
    return 'cuerpo';   // verse, groove, theme, loop, main…
  }
  const esLarga = (tipo, nombre) => tipo === 'cuerpo' || tipo === 'clima' || /variation/i.test(String(nombre));

  // Rejilla de frase del cuerpo: el blues respira en coros de 12 y el jazz en coros de su forma (2026-11-03, antes
  // temas de 16): la cabeza AABA de 32 entera, o el coro de 12 si la cara toca el blues de jazz (band-composer,
  // FORMAS_DE_JAZZ). Con 16, cada sección cortaba la cabeza por la mitad y el puente no sonaba nunca.
  // La MISMA receta con la que se indexa la caché de la línea (lineaDeCancion): con la del estado, la línea de una cara
  // de blues de jazz salía con la cabeza a 32 si se componía en el instante en que las dos aún no coincidían.
  const formaArmonicaDeLaCara = () => String(((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || window.state?.autoComposerSongRecipe || {}).formaArmonica || '');
  function unidadDeCuerpo(genero) {
    if (genero === 'blues') return 12;
    if (genero === 'jazz') return formaArmonicaDeLaCara() === 'blues' ? 12 : 32;
    return 8;
  }

  // PLANES QUE NO EXISTÍAN: estos géneros caían al plan de club (Intro/Build/Drop/Break) — el
  // cantautor, la estampida medieval o el alap de un raga sonaban con "Drop". Las ganancias de
  // batería se toman de un plan hermano por nombre de sección (`gananciasDe`).
  const PLANES_EXTRA = {
    soul: { gananciasDe: 'ROCK', secciones: [['Intro', 8], ['Verse', 16], ['Chorus', 16], ['Verse', 16], ['Chorus', 16], ['Bridge', 8], ['Chorus', 16], ['Outro', 8]] },
    gospel: { gananciasDe: 'ROCK', secciones: [['Intro', 8], ['Verse', 16], ['Chorus', 16], ['Verse', 8], ['Chorus', 16], ['Bridge', 8], ['Chorus', 16], ['Outro', 4]] },
    country: { gananciasDe: 'ROCK', secciones: [['Intro', 4], ['Verse', 16], ['Chorus', 8], ['Verse', 16], ['Chorus', 8], ['Bridge', 8], ['Chorus', 16], ['Outro', 4]] },
    rnb: { gananciasDe: 'ROCK', secciones: [['Intro', 8], ['Verse', 16], ['Chorus', 8], ['Verse', 16], ['Chorus', 8], ['Bridge', 8], ['Chorus', 16], ['Outro', 8]] },
    acustico: { gananciasDe: 'ROCK', secciones: [['Intro', 4], ['Verse', 16], ['Chorus', 8], ['Verse', 16], ['Chorus', 8], ['Bridge', 8], ['Chorus', 8], ['Outro', 8]] },
    raggamuffin: { gananciasDe: 'HIPHOP', secciones: [['Intro', 8], ['Verse', 16], ['Hook', 8], ['Verse', 16], ['Hook', 8], ['Bridge', 8], ['Hook', 16], ['Outro', 4]] },
    // Raga: alap (intro larga) → jor (pulso) → gat que acelera → jhala (clímax).
    indian: { gananciasDe: 'ARABIC', secciones: [['Intro', 16], ['Groove', 16], ['Variation', 16], ['Build', 8], ['Chorus', 16], ['Outro', 8]] },
    nativeamerican: { gananciasDe: 'CELTIC', secciones: [['Intro', 8], ['Verse', 16], ['Break', 8], ['Verse', 16], ['Chorus', 16], ['Outro', 8]] },
    // Estampida: puncta que se repiten (A A B B), la última a pleno.
    medieval: { gananciasDe: 'CELTIC', secciones: [['Intro', 8], ['Verse', 16], ['Chorus', 16], ['Verse', 16], ['Chorus', 16], ['Outro', 8]] },
    balkan: { gananciasDe: 'CELTIC', secciones: [['Intro', 8], ['Verse', 16], ['Chorus', 16], ['Break', 8], ['Build', 8], ['Chorus', 16], ['Outro', 4]] },
    balkanbeats: { gananciasDe: 'BREAKBEAT', secciones: [['Intro', 8], ['Build', 8], ['Drop', 16], ['Break', 8], ['Build', 8], ['Drop', 16], ['Outro', 8]] },
    // FUSIÓN NO TENÍA FORMA (2026-09-22, oído: "la dramaturgia y la composición se pueden mejorar
    // bastante, parece que se ralentiza"). Sin plan caía a las fases macro, donde `final` cuenta como
    // clímax: 56 de 96 compases con la fila de PICO del plan de capas y NINGUNO con la de groove — la
    // fila que su plan dedica al verso (cuatro voces sobre kick y bajo, escrita el 09-15) estaba muerta.
    // Medido con la radiografía: fusion era el nº 1 del catálogo en aplanamiento, 58 % de compases al
    // tope de energía contra una mediana de 30 %, y el de más voces a la vez (5,5).
    // La forma es la del big beat que pidió ("en un drop suenan cuatro cosas, no nueve"): cuerpo de
    // groove donde la banda presenta, subida, drop de la máquina, respiro y vuelta. No toca su regla
    // del 61ea68f9 —en el pico no puede sonar menos gente que en el verso—: el pico sigue completo y
    // es el VERSO el que adelgaza, que es donde su propio plan ya lo decía.
    fusion: { gananciasDe: 'BREAKBEAT', secciones: [['Intro', 8], ['Groove', 16], ['Build', 8], ['Drop', 16], ['Break', 8], ['Groove', 8], ['Build', 8], ['Drop', 16], ['Outro', 8]] },
    world: { gananciasDe: 'CELTIC', secciones: [['Intro', 8], ['Verse', 16], ['Chorus', 16], ['Break', 8], ['Chorus', 16], ['Outro', 8]] },
    asiandub: { gananciasDe: 'BREAKBEAT', secciones: [['Intro', 8], ['Groove', 16], ['Drop', 16], ['Break', 8], ['Drop', 16], ['Outro', 8]] },
    newage: { gananciasDe: 'AMBIENT', usar: 'AMBIENT' },
    ingravidez: { gananciasDe: 'AMBIENT', usar: 'AMBIENT' },
    sueno: { gananciasDe: 'AMBIENT', usar: 'AMBIENT' },
    // ÓRBITA (2026-09-29, «se ralentiza, mejorar bombo y percusión»): es el techno/acid de los
    // 90 de ingravidez, no ambient. Con AMBIENT el bombo se quedaba al 66 % en todas las
    // secciones, la palmada callaba 32 compases y no había drop. Y esta entrada NI SE LEÍA: el
    // género del estado es «ingravidez» (ver generoDeLaForma).
    orbita: { gananciasDe: 'TECHNO', usar: 'TECHNO' },
    palimpsesto: { gananciasDe: 'CHILLOUT', usar: 'CHILLOUT' },
    mixed: { gananciasDe: 'CHILLOUT', usar: 'CHILLOUT' },
  };
  // Formas de banda que el USUARIO elige a mano en la UI: mandan sobre el plan del género.
  const PLAN_DE_FORMA_MANUAL = {
    'rock-anthem': 'ROCK', 'metal-breakdown': 'METAL', 'pop-radio': 'POP', 'ska-party': 'SKA',
    'reggae-roots': 'REGGAE', 'reggae-dub': 'REGGAE', 'punk-fast': 'PUNK',
  };

  const planPorClave = (clave) => window['ARRANGEMENT_PLAN_' + clave + '_REAL64'] || null;
  const clonar = (s) => ({ ...s, gain: s && s.gain ? { ...s.gain } : null });

  function gananciaPorNombre(seccionesFuente, nombre) {
    if (!Array.isArray(seccionesFuente)) return null;
    const exacta = seccionesFuente.find((s) => s && s.name === nombre);
    const mismoTipo = exacta || seccionesFuente.find((s) => s && tipoDeSeccion(s.name) === tipoDeSeccion(nombre));
    if (mismoTipo && mismoTipo.gain) return { ...mismoTipo.gain };
    // Sin sección del mismo papel en el plan (el clímax del taqsim, que no tiene "Drop"): la de más
    // bombo para el clímax, la de menos (sin contar intro/outro) para el respiro, la central para el resto.
    const conGanancia = seccionesFuente.filter((s) => s && s.gain && !/^(intro|outro)$/.test(tipoDeSeccion(s.name)));
    if (!conGanancia.length) return null;
    const porBombo = conGanancia.slice().sort((a, b) => (Number(a.gain.kick) || 0) - (Number(b.gain.kick) || 0));
    const tipo = tipoDeSeccion(nombre);
    const elegida = tipo === 'clima' ? porBombo[porBombo.length - 1] : tipo === 'respiro' ? porBombo[0] : porBombo[Math.floor(porBombo.length / 2)];
    return { ...elegida.gain };
  }

  // Órbita es un género VIRTUAL: el estado dice «ingravidez» y enciende autoComposerOrbitaMode.
  // Sin esto, la entrada `orbita` de arriba nunca se usaba y órbita sonaba con la forma de ambient.
  function generoDeLaForma(st) {
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    const esOrbita = typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode();
    return esOrbita ? 'orbita' : genero;
  }

  function seccionesDelGenero(genero, st) {
    const formaManual = st.__songFormElegidaPorUsuario === true ? PLAN_DE_FORMA_MANUAL[st.autoComposerSongForm] : null;
    if (formaManual && planPorClave(formaManual)) return planPorClave(formaManual).sections.map(clonar);
    const extra = PLANES_EXTRA[genero];
    if (extra && extra.usar && planPorClave(extra.usar)) return planPorClave(extra.usar).sections.map(clonar);
    if (extra && extra.secciones) {
      const fuente = (planPorClave(extra.gananciasDe) || {}).sections;
      return extra.secciones.map(([name, bars]) => ({ name, bars, gain: gananciaPorNombre(fuente, name) }));
    }
    const delGenero = typeof window.getAutoComposerGenreArrangementPlan === 'function'
      ? window.getAutoComposerGenreArrangementPlan(genero) : null;
    if (delGenero && delGenero.plan && Array.isArray(delGenero.plan.sections)) return delGenero.plan.sections.map(clonar);
    const porDefecto = (window.ARRANGEMENT_PLAN_DEFAULT || { sections: [] }).sections.map(clonar);
    if (!porDefecto.some((s) => tipoDeSeccion(s.name) === 'outro')) porDefecto.push({ name: 'Outro', bars: 8, gain: gananciaPorNombre(porDefecto, 'Intro') });
    return porDefecto;
  }

  // ¿El perfil de fases es la plantilla base (reparto genérico) o un arco propio del género/forma?
  function esPlantillaBase(perfil) {
    const plantilla = typeof AUTO_DJ_MACRO_PHASE_TEMPLATE !== 'undefined' ? AUTO_DJ_MACRO_PHASE_TEMPLATE : window.AUTO_DJ_MACRO_PHASE_TEMPLATE;
    if (!Array.isArray(plantilla) || plantilla.length !== perfil.length) return false;
    return plantilla.every((fase, i) => fase.key === perfil[i].key && Math.abs(fase.start - perfil[i].start) < 1e-6);
  }

  // ── AJUSTE A FRASES ──────────────────────────────────────────────────────────────────────
  // Lleva las secciones del plan a `compasesObjetivo` sin romper la frase:
  //   1. cuerpo y clímax crecen/menguan de unidad en unidad (8; coros de 12 en blues; 16 en jazz),
  //      intro/subida/respiro/outro de 4 en 4;
  //   2. si al crecer ya no cabe más cuerpo, se REPITE la primera pareja verso+estribillo detrás de
  //      sí misma (V C → V C V C; tune A B A B; la exposición repetida de la sonata) — no se hincha
  //      un estribillo a 40 compases ni se estira la intro;
  //   3. si falta menos de una pareja, se dobla el estribillo final (+8) y lo menor de 8 va de 4 en
  //      4 donde deje múltiplos de 8 (outro e intro de 4 → 8);
  //   4. al menguar mucho (plan de más de 1,4× la canción) se quitan antes las repeticiones del medio
  //      (el loop central de minimal), nunca la primera ni la última aparición de una sección.
  function limitesDe(seccion, genero) {
    const unidad = unidadDeCuerpo(genero);
    const tipo = tipoDeSeccion(seccion.name);
    const larga = esLarga(tipo, seccion.name);
    const paso = larga ? unidad : 4;
    const base = Math.max(paso, Math.round((Number(seccion.bars) || paso) / paso) * paso);
    // En blues cada verso es UN coro de 12 (los coros extra entran como secciones, con su turnaround).
    const maximoLarga = genero === 'blues' && tipo === 'cuerpo' ? unidad : Math.max(16, 2 * unidad, Math.min(base, 32));
    // Un número entero de coros (2026-11-03): con coros de 12, el tope de 32 dejaba una cabeza de 32 —dos coros y
    // ocho compases de un tercero cortado—. Con frases de 8 o coros de 32 ya era múltiplo y no cambia nada.
    const maximoEnCoros = Math.max(unidad, Math.floor(maximoLarga / unidad) * unidad);
    return { tipo, paso, minimo: paso, maximo: larga ? maximoEnCoros : 16, base };
  }

  // En jazz crece antes el TEMA (la cabeza AABA de 32) que los solos; en el resto, el estribillo.
  function ordenParaCrecer(secciones, genero) {
    const prioridad = genero === 'jazz'
      ? { cuerpo: 0, clima: 1, subida: 2, respiro: 3, outro: 4, intro: 5 }
      : { clima: 0, cuerpo: 1, subida: 2, respiro: 3, outro: 4, intro: 5 };
    return secciones.map((sec, i) => i).sort((a, b) => {
      const ta = tipoDeSeccion(secciones[a].name); const tb = tipoDeSeccion(secciones[b].name);
      if (prioridad[ta] !== prioridad[tb]) return prioridad[ta] - prioridad[tb];
      return ta === 'clima' ? b - a : a - b;   // el clímax final crece antes; el primer verso antes que el segundo
    });
  }

  function repetirPrimeraPareja(secciones, genero, delta) {
    // Sin verso (planes de club): la pareja es subida+drop.
    let iCuerpo = secciones.findIndex((sec) => tipoDeSeccion(sec.name) === 'cuerpo');
    let pareja;
    if (iCuerpo >= 0) {
      pareja = [secciones[iCuerpo]];
      if (secciones[iCuerpo + 1] && tipoDeSeccion(secciones[iCuerpo + 1].name) === 'clima') pareja.push(secciones[iCuerpo + 1]);
    } else {
      const iClima = secciones.findIndex((sec) => tipoDeSeccion(sec.name) === 'clima');
      if (iClima < 0) return false;
      iCuerpo = iClima > 0 && tipoDeSeccion(secciones[iClima - 1].name) === 'subida' ? iClima - 1 : iClima;
      pareja = secciones.slice(iCuerpo, iClima + 1);
    }
    const copia = pareja.map((sec) => ({ ...clonar(sec), bars: limitesDe(sec, genero).paso * Math.max(1, Math.round(sec.bars / limitesDe(sec, genero).paso)) }));
    let largo = copia.reduce((t, sec) => t + sec.bars, 0);
    while (largo > delta && copia.some((sec) => sec.bars > limitesDe(sec, genero).minimo)) {
      const mayor = copia.reduce((a, b) => (b.bars > a.bars ? b : a));
      mayor.bars -= limitesDe(mayor, genero).paso; largo = copia.reduce((t, sec) => t + sec.bars, 0);
    }
    if (largo > delta) return false;
    secciones.splice(iCuerpo + pareja.length, 0, ...copia);
    return true;
  }

  function crecerUnPaso(secciones, genero, delta) {
    const unidad = unidadDeCuerpo(genero);
    for (const i of ordenParaCrecer(secciones, genero)) {
      const l = limitesDe(secciones[i], genero);
      if (l.paso === unidad && l.paso <= delta && secciones[i].bars + l.paso <= l.maximo) { secciones[i].bars += l.paso; return true; }
    }
    if (delta >= (genero === 'blues' ? unidad : 2 * unidad) && repetirPrimeraPareja(secciones, genero, delta)) return true;
    // Menos de una pareja: se dobla el estribillo final; sin estribillo, el último cuerpo (el tema que vuelve).
    const tipos = secciones.map((sec) => tipoDeSeccion(sec.name));
    const iFinal = tipos.lastIndexOf('clima') >= 0 ? tipos.lastIndexOf('clima') : tipos.lastIndexOf('cuerpo');
    // Solo con frases de 8: un coro de 12 (blues, blues de jazz) o una cabeza de 32 con ocho de más quedan a medias.
    if (delta >= 8 && unidad === 8 && iFinal >= 0 && secciones[iFinal].bars + 8 <= 24) { secciones[iFinal].bars += 8; return true; }
    const cortas = secciones.map((sec, i) => i).filter((i) => limitesDe(secciones[i], genero).paso === 4);
    const ordenCortas = { outro: 0, intro: 1, subida: 2, respiro: 3 };
    cortas.sort((a, b) => ordenCortas[tipoDeSeccion(secciones[a].name)] - ordenCortas[tipoDeSeccion(secciones[b].name)]);
    // Con una forma armónica, lo que sobra es TAG (el outro que repite la vuelta), no intro: una intro de 12 dejaba todas
    // las cabezas a destiempo de la frase de 8 (bossa a 124 compases: 13 de 16 frases «sin rumbo» en el lector cadencia).
    const tag = unidad !== 8 ? cortas.find((j) => tipoDeSeccion(secciones[j].name) === 'outro' && secciones[j].bars + 4 <= 32) : undefined;
    const i = tag ?? cortas.find((j) => (secciones[j].bars + 4) % 8 === 0 && secciones[j].bars + 4 <= 16)
      ?? cortas.find((j) => secciones[j].bars + 4 <= 16)
      // Con una forma armónica (coros de 12 o de 32), antes una intro o un tag más largos que un coro roto.
      ?? (unidad !== 8 ? cortas.find((j) => secciones[j].bars + 4 <= 32) : undefined)
      ?? ordenParaCrecer(secciones, genero)[0];
    secciones[i].bars += 4;
    return true;
  }

  // Una aparición intermedia de una sección repetida (ni la primera ni la última de su nombre).
  function podarRepeticionIntermedia(secciones) {
    const i = secciones.findIndex((sec, j) => {
      const mismas = secciones.map((otra, k) => (otra.name === sec.name ? k : -1)).filter((k) => k >= 0);
      return mismas.length > 2 && j !== mismas[0] && j !== mismas[mismas.length - 1] && tipoDeSeccion(sec.name) !== 'clima';
    });
    if (i < 0) return false;
    secciones.splice(i, 1);
    return true;
  }

  function menguarUnPaso(secciones, genero, delta) {
    // Mengua lo más largo (intro y outro pesan como 1,5× para no quedarse con media canción de
    // entrada); a igualdad, el cuerpo antes que el clímax y el 2º verso antes que el 1º.
    const efectivo = (i) => secciones[i].bars * (/^(intro|outro)$/.test(tipoDeSeccion(secciones[i].name)) ? 1.5 : 1);
    const peso = (i) => (tipoDeSeccion(secciones[i].name) === 'clima' ? 1 : 0);
    const orden = secciones.map((sec, i) => i).sort((a, b) => (efectivo(b) - efectivo(a)) || (peso(a) - peso(b)) || (peso(a) ? a - b : b - a));
    // Si sobra más de medio coro de jazz, se va un coro de solo antes de recortar la intro a 4 (las cabezas entrarían
    // a destiempo de la frase de 8); lo que falte después lo absorbe el tag.
    const solosDeMas = secciones.map((sec, i) => i).filter((i) => tipoDeSeccion(secciones[i].name) === 'clima' && /solo/i.test(secciones[i].name));
    if (genero === 'jazz' && solosDeMas.length > 1 && -delta >= unidadDeCuerpo(genero) / 2) { secciones.splice(solosDeMas[0], 1); return true; }
    for (const i of orden) {
      const l = limitesDe(secciones[i], genero);
      if (l.paso <= -delta && secciones[i].bars - l.paso >= l.minimo) { secciones[i].bars -= l.paso; return true; }
    }
    if (podarRepeticionIntermedia(secciones)) return true;
    // EL TEMA ABRE Y CIERRA (jazz, 2026-11-03): con coros de 32, una canción de 104 compases se quedaba sin la primera
    // exposición (Intro · Solo · Solo · Theme) porque el solo cuenta como clímax y no se poda. Sobra antes un coro de
    // solo que la cabeza: sin ella, el solo no tiene sobre qué soplar.
    const solosRepetidos = secciones.map((sec, i) => i).filter((i) => tipoDeSeccion(secciones[i].name) === 'clima' && /solo/i.test(secciones[i].name));
    if (genero === 'jazz' && solosRepetidos.length > 1) { secciones.splice(solosRepetidos[0], 1); return true; }
    const nombres = secciones.map((sec) => sec.name);
    const quitar = secciones.findIndex((sec, i) => i > 0 && i < secciones.length - 1 && tipoDeSeccion(sec.name) !== 'clima'
      && nombres.indexOf(sec.name) !== nombres.lastIndexOf(sec.name) && i !== nombres.lastIndexOf(sec.name));
    if (quitar > 0 && secciones.length > 3) { secciones.splice(quitar, 1); return true; }
    return false;
  }

  function ajustarAFrases(seccionesEntrada, compasesObjetivo, genero) {
    const objetivo = Math.max(16, Math.floor(compasesObjetivo / 4) * 4);
    const secciones = seccionesEntrada.map((sec) => { const l = limitesDe(sec, genero); return { ...sec, bars: Math.min(l.maximo, l.base) }; });
    const suma = () => secciones.reduce((total, sec) => total + sec.bars, 0);
    while (suma() > objetivo * 1.4 && podarRepeticionIntermedia(secciones)) { /* poda antes de encoger */ }
    for (let vuelta = 0; vuelta < 400 && suma() !== objetivo; vuelta += 1) {
      const delta = objetivo - suma();
      if (!(delta > 0 ? crecerUnPaso(secciones, genero, delta) : menguarUnPaso(secciones, genero, delta))) break;
    }
    const resto = compasesObjetivo - suma();
    if (resto !== 0 && secciones.length) secciones[secciones.length - 1].bars = Math.max(1, secciones[secciones.length - 1].bars + resto);
    return secciones;
  }

  // ── ALGO DISTINTO ANTES DEL ÚLTIMO ESTRIBILLO (2026-10-16, revisión «de músico») ───────────
  // Medido en el censo de creación: el último tercio no estrenaba nada (COLA-RECICLADA de la guitarra
  // solista en rock 3/3, 38 → 87 sin una figura nueva). Por la forma, no por el solista: la mutación
  // «sin puente» más repetirPrimeraPareja daba V C V C V C (tres versos idénticos, ningún puente), y
  // crecer «el clímax final antes» hinchaba el último estribillo a 24-32 compases (el mismo coro de 8
  // cuatro veces). Lo que hace un arreglista: el «middle eight» o el solo ANTES del último estribillo,
  // y el estribillo final doble, no cuádruple. Solo en las bandas de verso-estribillo; la longitud
  // total no cambia (lo que sobra del estribillo pasa al contraste). Knob: window.CONTRASTE_ANTES_DEL_FINAL = false.
  // + punk (2026-12-25, «¿se pueden mejorar sus composiciones?»): fuera de esta lista, el «estribillo doble» de su partitura
  // más los compases que le devuelve el puente corto dejaban un último estribillo de 44 compases seguidos con la misma
  // rueda (skate-punk 1, casi un tercio de la canción). En punk lo que sobra es un último VERSO tras el puente, no un
  // puente más largo ni un solo (la cara de tres acordes no lleva solo): con el doble de 40 queda verso de 16 y estribillo de 24.
  const BANDA_DE_ESTRIBILLO = /^(rock|metal|hardrock|grunge|funkrock|pop|rnb|soul|gospel|country|funk|acustico|punk)$/;
  const VERSO_FINAL_DE_PUNK = 16;
  const BANDA_QUE_HACE_SOLO = /^(rock|metal|hardrock|grunge|funkrock|country|funk|soul)$/;
  const MAXIMO_ESTRIBILLO_FINAL = 16;

  // El tramo final de punk: lo que pasa de 16 compases de estribillo se vuelve un verso (16 como mucho) delante de él; si
  // aún sobra, se lo queda el estribillo. Devuelve null si no hay nada que mover.
  function versoAntesDelFinalDePunk(secciones, inicioTramo, finTramo, largoTramo, seccionesDelPlan) {
    const compasesDeVerso = Math.min(VERSO_FINAL_DE_PUNK, Math.floor(Math.max(0, largoTramo - MAXIMO_ESTRIBILLO_FINAL) / 8) * 8);
    if (compasesDeVerso <= 0) return null;
    const compasesDeEstribillo = largoTramo - compasesDeVerso;
    const plantillaDeVerso = secciones.find((seccion) => tipoDeSeccion(seccion.name) === 'cuerpo');
    if (!plantillaDeVerso) return null;
    const verso = { name: plantillaDeVerso.name, bars: compasesDeVerso, gain: gananciaPorNombre(seccionesDelPlan, plantillaDeVerso.name) };
    const estribillo = { ...secciones[finTramo], bars: compasesDeEstribillo };
    return [...secciones.slice(0, inicioTramo), verso, estribillo, ...secciones.slice(finTramo + 1)];
  }

  function contrasteAntesDelFinal(seccionesEntrada, genero, seccionesDelPlan) {
    if (window.CONTRASTE_ANTES_DEL_FINAL === false || !BANDA_DE_ESTRIBILLO.test(genero)) return seccionesEntrada;
    const secciones = seccionesEntrada.map((seccion) => ({ ...seccion }));
    const esContraste = (seccion) => tipoDeSeccion(seccion.name) === 'respiro' || /solo/i.test(seccion.name);
    const nueva = (nombre, compases) => ({ name: nombre, bars: compases, gain: gananciaPorNombre(seccionesDelPlan, nombre) });
    const nombreDelContraste = BANDA_QUE_HACE_SOLO.test(genero) ? 'Solo' : 'Bridge';
    // El tramo final de estribillos (los clímax seguidos antes del outro), sin contar un Solo.
    const tipos = secciones.map((seccion) => tipoDeSeccion(seccion.name));
    let finTramo = tipos.lastIndexOf('clima');
    if (finTramo < 1) return seccionesEntrada;
    let inicioTramo = finTramo;
    while (inicioTramo > 0 && tipos[inicioTramo - 1] === 'clima' && !/solo/i.test(secciones[inicioTramo - 1].name)) inicioTramo -= 1;
    const largoTramo = secciones.slice(inicioTramo, finTramo + 1).reduce((total, seccion) => total + seccion.bars, 0);
    const climasPrevios = tipos.slice(0, inicioTramo).filter((tipo) => tipo === 'clima').length;
    if (!climasPrevios) return seccionesEntrada;   // un solo estribillo: no hay «último» que preparar
    // ¿Hay ya contraste entre el estribillo anterior y el tramo final?
    const anterior = tipos.slice(0, inicioTramo).lastIndexOf('clima');
    const hayContraste = secciones.slice(anterior + 1, inicioTramo).some(esContraste);
    if (genero === 'punk') return versoAntesDelFinalDePunk(secciones, inicioTramo, finTramo, largoTramo, seccionesDelPlan) || seccionesEntrada;
    const sobra = Math.max(0, largoTramo - MAXIMO_ESTRIBILLO_FINAL);
    if (sobra > 0) {
      // El tramo se queda en 16: se recorta desde su primera sección y lo que sobra se vuelve contraste.
      let porQuitar = sobra;
      for (let indice = inicioTramo; indice <= finTramo && porQuitar > 0; indice += 1) {
        const quitar = Math.min(porQuitar, secciones[indice].bars - (indice === finTramo ? MAXIMO_ESTRIBILLO_FINAL : 0));
        if (quitar <= 0) continue;
        secciones[indice].bars -= quitar; porQuitar -= quitar;
      }
      // Con puente ya puesto, lo que sobra es el solo (o, donde no hay solo, un puente más largo); sin
      // nada, puente y solo si caben los dos (16 compases), y si no, el contraste propio del género.
      let contrastes;
      if (hayContraste && nombreDelContraste === 'Bridge') {
        const previo = secciones[inicioTramo - 1];
        if (esContraste(previo)) { previo.bars += sobra; contrastes = []; } else contrastes = [nueva('Bridge', sobra)];
      } else if (hayContraste || sobra < 16 || nombreDelContraste === 'Bridge') contrastes = [nueva(nombreDelContraste, sobra)];
      else contrastes = [nueva('Bridge', 8), nueva('Solo', sobra - 8)];
      return [...secciones.slice(0, inicioTramo), ...contrastes, ...secciones.slice(inicioTramo).filter((seccion) => seccion.bars > 0)];
    }
    if (hayContraste) return seccionesEntrada;
    // Sin estribillo que recortar: el verso que va justo antes del último estribillo se vuelve el contraste.
    const previo = secciones[inicioTramo - 1];
    if (tipoDeSeccion(previo.name) !== 'cuerpo' || secciones.slice(0, inicioTramo - 1).every((seccion) => seccion.name !== previo.name)) return seccionesEntrada;
    // Con 16 compases caben los dos, como arriba: el puente baja (el valle) y el solo vuelve a subir.
    const contrastes = nombreDelContraste === 'Solo' && previo.bars >= 16
      ? [nueva('Bridge', 8), nueva('Solo', previo.bars - 8)] : [nueva(nombreDelContraste, previo.bars)];
    return [...secciones.slice(0, inicioTramo - 1), ...contrastes, ...secciones.slice(inicioTramo)];
  }

  // ── DE NOMBRES A FASES ───────────────────────────────────────────────────────────────────
  // intro/outro literal; subida → build; respiro → break; clímax → peak, y el clímax que vuelve
  // tras un respiro o una subida es el 'final'. El cuerpo es groove, salvo el último cuerpo antes
  // del outro cuando llega tras un respiro sin clímax detrás (el tema que vuelve en bossa, el
  // último loop de minimal, el groove final del árabe): ese es el final de la canción.
  function fasesDeSecciones(secciones) {
    const tipos = secciones.map((s) => tipoDeSeccion(s.name));
    const ultimoRespiro = tipos.lastIndexOf('respiro');
    const hayClimaTrasRespiro = ultimoRespiro >= 0 && tipos.slice(ultimoRespiro).includes('clima');
    const ultimoCuerpo = tipos.lastIndexOf('cuerpo');
    let climaVisto = false; let rupturaTrasClima = false;
    return tipos.map((tipo, i) => {
      if (tipo === 'intro' || tipo === 'outro') return tipo;
      if (tipo === 'subida') { if (climaVisto) rupturaTrasClima = true; return 'build'; }
      if (tipo === 'respiro') { if (climaVisto) rupturaTrasClima = true; return 'break'; }
      if (tipo === 'clima') { const fase = climaVisto && rupturaTrasClima ? 'final' : 'peak'; climaVisto = true; return fase; }
      if (i === ultimoCuerpo && ultimoRespiro >= 0 && i > ultimoRespiro && !hayClimaTrasRespiro) return 'final';
      return 'groove';
    });
  }

  // Convierte un ARCO propio (perfil con start/end) en secciones cuadradas a 4 compases, con los
  // nombres y ganancias del plan del género.
  function seccionesDesdeArco(perfil, compases, seccionesDelPlan) {
    const nombrePara = (clave) => {
      const hay = (patron) => seccionesDelPlan.find((s) => patron.test(s.name));
      if (clave === 'intro') return 'Intro';
      if (clave === 'outro') return 'Outro';
      if (clave === 'build') return 'Build';
      if (clave === 'break') return (hay(/^breakdown/i) || {}).name || 'Break';
      if (clave === 'peak' || clave === 'final') return (hay(/^drop/i) || hay(/^chorus/i) || {}).name || 'Drop';
      return (seccionesDelPlan.find((s) => tipoDeSeccion(s.name) === 'cuerpo') || {}).name || 'Groove';
    };
    // Fronteras a múltiplo de 8 cuando dejan al menos 4 compases a la fase anterior; si no, a 4.
    const fronteras = [];
    perfil.forEach((fase) => {
      const exacta = (Number(fase.start) || 0) * compases;
      const previa = fronteras.length ? fronteras[fronteras.length - 1] : -Infinity;
      const aOcho = Math.round(exacta / 8) * 8;
      // Tras un pico, cuadrar a 8 no puede dejarle con menos del 75 % de lo que el arco le daba (el
      // clímax tardío del taqsim): si lo haría, a 4 y hacia arriba.
      const faseAnterior = perfil[fronteras.length - 1];
      if (fronteras.length && /^(peak|final)$/.test(String((faseAnterior || {}).key))) {
        const pedido = exacta - (Number(faseAnterior.start) || 0) * compases;
        if (aOcho - previa < 0.75 * pedido) { fronteras.push(Math.min(compases - 4, Math.ceil(exacta / 4) * 4)); return; }
      }
      fronteras.push(aOcho >= previa + 4 && aOcho <= compases - 4 ? aOcho : Math.round(exacta / 4) * 4);
    });
    fronteras[0] = 0;
    fronteras.push(compases);
    const secciones = [];
    perfil.forEach((fase, i) => {
      const inicio = Math.min(compases, Math.max(fronteras[i], secciones.reduce((t, s) => t + s.bars, 0)));
      const largo = Math.max(0, fronteras[i + 1] - inicio);
      if (largo < 4) return;
      const name = nombrePara(fase.key);
      secciones.push({ name, bars: largo, gain: gananciaPorNombre(seccionesDelPlan, name), __fase: fase.key });
    });
    const falta = compases - secciones.reduce((t, s) => t + s.bars, 0);
    if (secciones.length && falta) secciones[secciones.length - 1].bars += falta;
    return secciones;
  }

  // ── LA LÍNEA DE LA CANCIÓN ───────────────────────────────────────────────────────────────
  // Si una fase no existe en el perfil (un arco sin 'final', el taqsim sin 'break'), hereda la
  // energía de su pariente más cercano. La enésima aparición de una fase toma la enésima entrada
  // del perfil con esa clave (el 2º drop del arco de dos picos), o la última si hay menos.
  const PARIENTES = {
    final: ['final', 'peak', 'build', 'groove'], peak: ['peak', 'final', 'build', 'groove'],
    break: ['break', 'groove', 'intro'], build: ['build', 'groove', 'peak'],
    groove: ['groove', 'build', 'intro'], intro: ['intro', 'groove'], outro: ['outro', 'intro', 'groove'],
  };
  function resolverClave(clave, perfil) {
    return (PARIENTES[clave] || [clave]).find((c) => perfil.some((f) => f.key === c)) || perfil[0].key;
  }

  let cache = { clave: null, linea: null };
  let ultimaLinea = null;

  // TODO HARD TECHNO RESPIRA ANTES DEL ÚLTIMO PICO (2026-10-24, el usuario aprobó «que todo hard techno tenga un break»).
  // Medido con el arnés y en directo: sus dos formas (techno-peak-time y sin-respiro) a menudo no traían break — una
  // canción entera intro → groove → build → pico de 36 compases → outro, y en 3 min de directo ni una ventana sin bombo;
  // la referencia que respira pasa ~40 % sin bombo. Si la línea de secciones no trae respiro, la primera
  // sección del último tramo de clímax pasa a Breakdown, y si esa sección es larga (≥ 24) se parte: Breakdown de 16 y
  // el resto sigue en clímax. Se hace sobre las SECCIONES, no sobre las fases, para que fase y sección cambien a la vez (check:forma).
  // Qué suena en ese break lo decide la baraja de breaks. Knob: HARDTECHNO_BREAK_ANTES_DEL_ULTIMO_PICO.
  function conBreakAntesDelUltimoPico(genero, secciones, clavesDeFase, seccionesDelPlan) {
    if (window.HARDTECHNO_BREAK_ANTES_DEL_ULTIMO_PICO === false || genero !== 'hardtechno'
        || clavesDeFase.includes('break')) return { secciones, clavesDeFase };
    const esClima = (clave) => clave === 'peak' || clave === 'final';
    const ultimo = clavesDeFase.reduce((mejor, clave, indice) => (esClima(clave) ? indice : mejor), -1);
    if (ultimo < 0) return { secciones, clavesDeFase };
    let primero = ultimo;
    while (primero > 0 && esClima(clavesDeFase[primero - 1])) primero -= 1;
    const nuevasSecciones = secciones.slice(); const nuevasClaves = clavesDeFase.slice();
    // Con las ganancias de un Breakdown: heredaba las de la sección de clímax que sustituye y el break sonaba a pico.
    const comoBreak = (seccion, compases) => ({ ...seccion, name: 'Breakdown', bars: compases, __fase: 'break', __breakAnadido: true,
      gain: gananciaPorNombre(seccionesDelPlan, 'Breakdown') || seccion.gain });
    // 16 compases como mucho: una sección más larga se parte (16 de break y el resto sigue siendo clímax).
    if (secciones[primero].bars >= 24) {
      nuevasSecciones.splice(primero, 1, comoBreak(secciones[primero], 16), { ...secciones[primero], bars: secciones[primero].bars - 16 });
      nuevasClaves.splice(primero, 1, 'break', clavesDeFase[primero]);
    } else if (ultimo > primero) {
      nuevasSecciones[primero] = comoBreak(secciones[primero], secciones[primero].bars); nuevasClaves[primero] = 'break';
    } else return { secciones, clavesDeFase };
    return { secciones: nuevasSecciones, clavesDeFase: nuevasClaves };
  }

  function lineaDeCancion(perfil) {
    const st = window.state || {};
    if (window.FORMA_POR_SECCIONES === false || !Array.isArray(perfil) || perfil.length < 2) return null;
    // El ciclo de la canción por el reloj canónico: antes de su primer compás ya sabe cuánto dura (lo
    // publicado llega un compás tarde y los clips se escriben por adelantado; ver cicloEfectivoDeLaCancion).
    const reloj = window.CICLO_DESDE_LA_CANCION !== false && typeof window.getAutoComposerCycleClock === 'function'
      ? window.getAutoComposerCycleClock() : null;
    const compases = Math.round(Number(reloj ? reloj.totalBars : st.autoComposerEffectiveCycleBars));
    if (!Number.isFinite(compases) || compases < 16) return null;
    const genero = generoDeLaForma(st);
    const receta = typeof window.getActiveSongRecipe === 'function' ? (window.getActiveSongRecipe() || {}).subgenre || '' : '';
    const firma = perfil.map((f) => f.key + (Number(f.start) || 0).toFixed(3)).join(',');
    // LA PARTITURA ÚNICA COMPONE LA LISTA (2026-10-12, urbano/atmósferas/mundo/canción): si eligió otra candidata
    // que la de hoy, es su lista la que se ajusta a frases (partitura-desde-las-secciones.js). Su firma entra en la
    // clave: con el MISMO perfil (plantilla) la lista cambia de canción a canción, y mientras la partitura se
    // compone (devuelve null) no puede quedar cacheada la lista de hoy para toda la canción.
    const deLaPartitura = window.PartituraUnica && typeof window.PartituraUnica.seccionesPara === 'function'
      ? window.PartituraUnica.seccionesPara(genero) : null;
    const firmaDeLaPartitura = deLaPartitura ? deLaPartitura.map((seccion) => seccion.name + seccion.bars).join(',') : '';
    const clave = [genero, st.autoComposerSongCounter, st.autoComposerSongForm, compases, st.__songFormElegidaPorUsuario === true, receta, formaArmonicaDeLaCara(), firma, firmaDeLaPartitura].join('|');
    if (cache.clave === clave) return cache.linea;

    const delPlan = deLaPartitura || seccionesDelGenero(genero, st);
    const deArco = !esPlantillaBase(perfil) && !(st.__songFormElegidaPorUsuario === true && PLAN_DE_FORMA_MANUAL[st.autoComposerSongForm]);
    const seccionesDeLaForma = deArco ? seccionesDesdeArco(perfil, compases, delPlan) : contrasteAntesDelFinal(ajustarAFrases(delPlan, compases, genero), genero, delPlan);
    const conRespiro = conBreakAntesDelUltimoPico(genero, seccionesDeLaForma,
      deArco ? seccionesDeLaForma.map((s) => s.__fase) : fasesDeSecciones(seccionesDeLaForma), delPlan);
    const { secciones, clavesDeFase } = window.FormaPorSecciones.rupturas?.(genero, conRespiro.secciones, conRespiro.clavesDeFase, compases) || conRespiro;

    // Tramos de fase: secciones seguidas con la misma fase forman UNA fase (dos estribillos finales).
    const tramos = [];
    let compas = 0;
    secciones.forEach((seccion, i) => {
      const claveFase = seccion.__breakAnadido ? 'break' : resolverClave(clavesDeFase[i], perfil);
      const previo = tramos[tramos.length - 1];
      if (previo && previo.key === claveFase && !(deArco && clavesDeFase[i - 1] !== clavesDeFase[i])) previo.fin += seccion.bars;
      else tramos.push({ key: claveFase, inicio: compas, fin: compas + seccion.bars });
      compas += seccion.bars;
    });
    const vistas = {};
    const divisor = Math.max(1, compases - 1);
    const fases = tramos.map((tramo, i) => {
      const entradas = perfil.filter((f) => f.key === tramo.key);
      const n = vistas[tramo.key] = (vistas[tramo.key] || 0) + 1;
      // El break añadido a una forma que no lo traía (sin-respiro) no tiene fase en el perfil: la de los breaks de los duros.
      const fuente = entradas[Math.min(n, entradas.length) - 1]
        || { key: 'break', energy: 0.22, intensity: 0.26, stability: 0.92, hook: 0.48, tempoRps: 0.9 };
      return { ...fuente, start: tramo.inicio / divisor, end: i === tramos.length - 1 ? 1.01 : tramo.fin / divisor, __bars: [tramo.inicio, tramo.fin] };
    });
    const meta = typeof window.buildArrangementMeta === 'function'
      ? window.buildArrangementMeta(secciones.map(({ __fase, __breakAnadido, ...resto }) => resto)) : null;
    if (!meta || meta.totalBars !== compases) return null;
    meta.__porSecciones = true;
    meta.__fases = fases;
    cache = { clave, linea: { plan: meta, fases, deArco } };
    return cache.linea;
  }

  // Lo llama getAutoComposerMacroPhaseProfile al final: todos los lectores del perfil (fase viva,
  // fase de un compás futuro, chord-moment, song-theme, emotion-director, máscara de batería,
  // plan de canción…) ven las MISMAS fronteras, que ya son fronteras de sección.
  function fasesResueltas(perfil) {
    const linea = lineaDeCancion(perfil);
    ultimaLinea = linea;
    return linea ? linea.fases.map((f) => ({ ...f })) : null;
  }

  // getArrangementPlanForStep se consulta por NOTA: si la canción no ha cambiado (género, forma,
  // ciclo, arranque), se devuelve el plan ya calculado sin rehacer el perfil (medido: 21 → 11 µs).
  let atajo = { clave: null, plan: null };
  function planDeCancion() {
    const st = window.state || {};
    if (window.FORMA_POR_SECCIONES === false || typeof window.getAutoComposerMacroPhaseProfile !== 'function') return null;
    const claveRapida = [st.autoComposerGenre, st.autoComposerSongForm, st.autoComposerEffectiveCycleBars,
      st.__songFormElegidaPorUsuario === true, st.autoComposerSongStartStep, st.autoComposerSongCounter].join('|');
    if (atajo.clave === claveRapida && ultimaLinea && atajo.plan === ultimaLinea.plan) return atajo.plan;
    window.getAutoComposerMacroPhaseProfile(st.autoComposerSongForm);   // rellena la caché con la canción actual
    atajo = { clave: claveRapida, plan: ultimaLinea ? ultimaLinea.plan : null };
    return atajo.plan;
  }

  window.FormaPorSecciones = {
    tipoDeSeccion, unidadDeCuerpo, seccionesDelGenero, ajustarAFrases, fasesDeSecciones, seccionesDesdeArco,
    lineaDeCancion, fasesResueltas, planDeCancion, PLANES_EXTRA, contrasteAntesDelFinal,
  };
})();
