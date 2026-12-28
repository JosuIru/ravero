/**
 * MÁSCARA DE BATERÍA POR FASE MACRO — el arreglo de club que estaba declarado y no sonaba.
 *
 * Los perfiles de fase (get-macro-phase-profile) declaran el viaje por escrito: "break →
 * STRIP (el kick FUERA)", "breakdown filtrado", "intro DJ". Pero el rewrite macro trata
 * kick/snare/hihat/clap como `coreTracks` intocables: el strip solo ralea capas melódicas.
 * Medido en el informe integral (2026-08-04): jungle toca 24-28 golpes con kick 6 y
 * snare 6 EN TODAS las fases — la intro, el peak y el break son el mismo compás. Siete
 * géneros con `arco-muerto` ALTA por esto: un drop que no rompe no es un drop.
 *
 * Esto NO es el molde 4/4 que pisó el idioma del bajo: aquí no hay dinámica previa que
 * pisar (la batería es idéntica en todas las fases, medido) y el arreglo por fases ES el
 * idioma del club — la intro DJ vive de kick+hats, el breakdown se queda sin kick y el
 * drop lo devuelve. Gate estricto: SOLO familia electrónica bajo AutoDJ; el one-drop, el
 * aksak y el pow-wow ni se enteran.
 *
 *   intro : sin clap ni snare, hats a la mitad (pasos pares) — kick+hats, la intro DJ.
 *           CRECE (2026-09-18): al 4.º compás entra el charles entero y al 8.º la caja, que es
 *           como un DJ suma elementos.
 *   build : todo dentro (los fills de SECTION_FILLS ya empujan el lead-in)
 *   peak  : todo dentro
 *   break : SIN KICK ni clap; snare fuera; hats siguen — el breakdown filtrado clásico.
 *           La re-entrada la puntúa el fill garantizado del lead-in de fase.
 *   final : todo dentro · outro: como groove (el gesto de cierre ya existe aparte)
 *
 * Determinista (fase + paso, sin azar).
 */
(function () {
  'use strict';

  const MASCARA_POR_FASE = {
    intro: { clap: false, snare: false, hihatCadaDos: true },
    break: { kick: false, clap: false, snare: false },
  };

  // EL BREAKDOWN DE TRANCE SE QUEDA SIN CHARLES (2026-10-29, el usuario: «mira lo del break de trance»). Sonaba
  // `.XXX.XXX.XXX.XXX` entero los 6-14 compases del break. Medido en Above & Beyond «Sun & Moon» (referencias/trance,
  // el único fragmento con el breakdown dentro): sin bombo, el charles sigue DOS compases y desaparece hasta que
  // vuelve el pulso (`BBBBBBBhh....BBB`) — el respiro de la melodía antes del drop. Aquí lo mismo: dos compases y
  // fuera, y vuelve con el bombo de la segunda mitad (vuelveElPulso).
  function tranceCallaElCharles(pista, fase, vuelveElPulso) {
    const st = window.state || {};
    if (fase !== 'break' || vuelveElPulso || !/^hihat|^hat/.test(pista)) return false;
    if (String(st.autoComposerGenre || '').toLowerCase() !== 'trance') return false;
    return Number(st.autoComposerMacroPhaseBarAbs) - Number(st.autoComposerMacroPhaseSinceBar) >= 2;
  }

  // EL BREAK DE PSYTRANCE Y GOA EMPIEZA CON UN HUECO (2026-10-29, elegido por el usuario tras medir las referencias). En
  // psy el charles SÍ se queda en el breakdown (un tema de full-on israelí: 86 % de 29 compases, la psy que
  // grabó el usuario 68-76 %) —por eso no se le aplicó lo de trance—, pero el breakdown ABRE vacío: 7 compases sin
  // batería en la grabación A del usuario, 4 en el de full-on (energía 8-16 kHz y 40-100 Hz por compás). Aquí,
  // cuatro compases de break sin charles ni percusión; luego vuelve todo como estaba. Se cuentan desde el primer compás
  // en que la máscara ve el break ASENTADO (compasesDelBloqueDeBreak), así que 4 son 4 de silencio que suenan. Goa entró el mismo día, a petición del usuario (las psy grabadas por él están en referencias/goa): su
  // hueco de apertura se suma al que ya tenía antes del drop (PiezaDelDrop) y a su bombo que espera al drop.
  const COMPASES_DEL_HUECO_DE_PSY = 4;
  // El break de goa son DOS secciones de break seguidas, y cada una reinicia el contador de fase: con él, el hueco
  // se repetía en la segunda y se juntaba con el de antes del drop (5 compases vacíos más; el charles quedaba en 5
  // de 16 compases contra el 68-76 % de las grabaciones). El hueco cuenta desde que EMPIEZA el bloque de break.
  const bloqueDeBreak = { desde: -1, compasVisto: null, faseVista: null };
  function compasesDelBloqueDeBreak(compas, fase) {
    if (compas !== bloqueDeBreak.compasVisto) {
      if (fase === 'break' && (bloqueDeBreak.faseVista !== 'break' || compas < bloqueDeBreak.desde)) bloqueDeBreak.desde = compas;
      bloqueDeBreak.faseVista = fase;
      bloqueDeBreak.compasVisto = compas;
    }
    return compas - bloqueDeBreak.desde;
  }
  function psyAbreElBreakConHueco(pista, fase) {
    const st = window.state || {};
    if (fase !== 'break' || !/^(psytrance|goa)$/.test(String(st.autoComposerGenre || '').toLowerCase())) return false;
    if (!PISTA_DE_BATERIA.test(pista) && !RE_DECORATIVA.test(pista)) return false;
    return compasesDelBloqueDeBreak(Number(st.autoComposerMacroPhaseBarAbs), fase) < COMPASES_DEL_HUECO_DE_PSY;
  }

  function esGeneroElectronicoParaMascara() {
    const st = window.state || {};
    if (!st.autoComposerEnabled) return false;
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    // Por FAMILIA, no por el set de FX: ELECTRONIC_FX_GENRES es la lista de firma
    // electrónica (theremin/sawblade/vocal chops) y deja fuera a jungle y asiandub, que
    // SÍ son familia electronic y viven del breakdown (medido: jungle plano con la
    // máscara "activa" porque el set de FX no lo contenía).
    if (typeof window.getGenreFamily === 'function') return window.getGenreFamily(genero) === 'electronic';
    if (typeof window.isElectronicGenre === 'function') return window.isElectronicGenre(genero);
    return false;
  }

  /**
   * ¿Debe sonar este golpe de percusión en la fase actual? true = suena (por defecto).
   * @param {string} trackId - kick|snare|hihat|clap (otros: siempre true)
   * @param {number} step - paso 0-15 dentro del compás
   */
  // ── LA RESPIRACIÓN ENERGÉTICA (no-club) ──────────────────────────────────────────
  // Para banda, urban, latin y world el arreglo por NOMBRE de fase (intro/break de club)
  // no es su idioma — pero su percusión también salía PLANA: afrobeats con el break MÁS
  // lleno que el groove (21 vs 18) y celtic/gypsyswing clavados (18-18-18) con la energía
  // de fase declarada variando debajo. Aquí la percusión DECORATIVA respira con esa
  // energía, que cada género ya declara en su perfil de fases:
  //   energy < 0.45 → clap/perc/shaker/cowbell/tamb fuera, hats a la mitad
  //   energy < 0.30 → también los hats fuera
  // El ESQUELETO (kick/snare/tapan…) no se toca NUNCA — mismo principio que la poda
  // térmica del móvil: en el aksak o el compás flamenco la percusión ES la métrica, y un
  // molde que la tocara pisaría el idioma (la lección del bajo). Quitar decoración en la
  // fase floja no cambia quién es el género: cambia cuánto brilla.
  const RE_DECORATIVA = /^(clap|perc|shaker|cowbell|tamb|conga|bongo|guiro|cabasa|finger)/;
  // El esqueleto de la batería (lo que RE_DECORATIVA no cubre): la usa AMBIENT_SIN_BATERIA.
  const PISTA_DE_BATERIA = /^(kick|snare|hihat|hat|openhat|tom|ride|crash|cymbal|rim)/;
  function energiaDeFaseActual() {
    try {
      if (typeof window.getAutoComposerMacroPhaseProfile !== 'function') return null;
      const st = window.state || {};
      const fase = String(st.autoComposerMacroPhase || '').toLowerCase();
      const perfil = window.getAutoComposerMacroPhaseProfile(st.autoComposerSongForm);
      if (!Array.isArray(perfil)) return null;
      const tramo = perfil.find((t) => String(t.key || '').toLowerCase() === fase);
      return tramo ? Number(tramo.energy) : null;
    } catch (_e) { return null; }
  }

  // HISTÉRESIS DE FASE (2026-08-04, oído en radio: "dark produce cortes"). La rejilla de
  // fases macro tiene rachas de UN compás (medido en dark: 8,9,16,3,10,1,7,9,1) — y un
  // "break" de un solo compás con la máscara es el kick desapareciendo cuatro tiempos y
  // volviendo: un corte seco, no un breakdown. Una fase de 1 compás es ruido de la rejilla
  // (fase-macro-rejilla-gruesa); la máscara solo actúa cuando la fase lleva ≥2 compases
  // asentada. La entrada al break real se retrasa un compás — imperceptible frente al
  // parpadeo que evita.
  //
  // SIN ESTADO PROPIO (2026-08-05): la primera versión medía el asentamiento con
  // playbackStepCounter (reloj de REPRODUCCIÓN) contra una fase que avanza con el de
  // COMPOSICIÓN — en radio van separados por el colchón de render-ahead y salía basura
  // (máscara a medias, medido). Y su maquinita interna la contaminaba el GRABADOR de
  // drumBars al consultar el gate. Ahora lee el sello que publica apply-macro-structure
  // (fase + compás de composición del cambio: el MISMO reloj que decide la fase).
  // Las caras del palimpsesto que se declaran duras (raspado, sobrescritura) aunque suenen en el modo de siempre.
  function caraDuraDelPalimpsesto() {
    if (String((window.state || {}).autoComposerGenre || '').toLowerCase() !== 'palimpsesto') return false;
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    // …y la que pide su break desnudo sin ser dura (`breakDesnudo`, 11-25: enmienda, SIN-RESPIRO con el break a 16,5
    // frente a 25 del final: la corrección al frente necesita un hueco antes de volver).
    return Boolean(receta && (receta.duro === true || receta.breakDesnudo === true));
  }

  // EL BREAK DESNUDO DEL PALIMPSESTO HARD (2026-11-19, «que sea realmente hard»): medido, su break llevaba la batería
  // entera (bombo 4,3 por compás) y el drop de la sobrescritura no caía sobre nada. Como en los duros: fuera bombo, caja
  // y palmada; queda el charles, la tensión del raspado, y el bombo vuelve de golpe en la sección siguiente.
  // …Y EL DE LAS CARAS DURAS DEL PALIMPSESTO DE SIEMPRE (2026-11-24, juez SIN-RESPIRO en raspado: valle 72 %, el break a
  // 19 frente a 25 del final con la batería entera). Raspado y sobrescritura se declaran `duro` también fuera del modo
  // duro: «bombo a negras saturado», el raspado violento. Su break se desnuda igual.
  // …Y EL DE CUALQUIER CARA QUE LO PIDA (2026-11-26, juez SIN-RESPIRO en chillout lounge: valle 72 %, el break con la
  // batería entera a 27 frente a 37 del final). `breakDesnudo: true` vale en cualquier género, no solo en el palimpsesto.
  function caraConBreakDesnudo() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return Boolean(receta && receta.breakDesnudo === true);
  }
  function breakDesnudoDelPalimpsesto(trackId) {
    return (window.PalimpsestoCorpus?.modoDuro?.() === true || caraDuraDelPalimpsesto() || caraConBreakDesnudo()) && faseAsentada() === 'break'
      && /^(kick|snare|clap|rim|tom)/.test(String(trackId || '').toLowerCase());
  }

  function faseAsentada() {
    const st = window.state || {};
    const fase = String(st.autoComposerMacroPhase || '').toLowerCase();
    if (!fase) return null;
    const desde = Number(st.autoComposerMacroPhaseSinceBar);
    const ahora = Number(st.autoComposerMacroPhaseBarAbs);
    // Sin sello (motor viejo o fase de arranque): mejor máscara SIN histéresis que una
    // histéresis con relojes cruzados — el parpadeo de fase de 1 compás es raro; los
    // relojes cruzados eran constantes en radio.
    if (!Number.isFinite(desde) || !Number.isFinite(ahora)) return fase;
    // SIN HISTÉRESIS DESDE EL 2026-10-29: la línea de secciones (forma-por-secciones, 09-11) cuadra las fases a frases
    // y ya no hay rachas de un compás (medido: 0 en 16 canciones de dark, techno, house, trance, psy, goa, dnb y hard
    // techno). La espera de un compás solo retrasaba la entrada al break: el bombo sonaba en su primer compás.
    return (ahora - desde) >= 0 ? fase : null;
  }

  // EL BOMBO VUELVE A MITAD DEL BREAK (2026-09-23, el usuario: "el break es como que para, vacía todo
  // demasiado"). Medido con el arnés: en house, deephouse, synthwave y jungle el break dejaba el bombo en
  // 0,5-0,8 golpes por compás y sin caja ni palmas durante TODO el break — en jungle eso es quitar el
  // break entero, que es su instrumento. Ahora la primera mitad sigue abriendo sin bombo (el respiro del
  // breakdown) y en la segunda vuelve, como el DJ que lo reintroduce antes del drop; en los géneros de
  // break (jungle, dnb, breakbeat) vuelve también la caja.
  const GENEROS_DE_BREAK = /^(jungle|drumandbass|dnb|breakbeat)$/;
  // Compases que dura la fase `fase` en la canción actual (8 si el perfil no lo dice).
  function largoDeLaFase(fase) {
    const st = window.state || {};
    let largo = 8;
    try {
      const perfil = typeof window.getAutoComposerMacroPhaseProfile === 'function'
        ? window.getAutoComposerMacroPhaseProfile(st.autoComposerSongForm) : null;
      const reloj = typeof window.getAutoComposerCycleClock === 'function' ? window.getAutoComposerCycleClock() : null;
      const tramo = Array.isArray(perfil) ? perfil.find((t) => String(t.key || '').toLowerCase() === fase) : null;
      if (tramo && reloj && Number.isFinite(reloj.totalBars)) {
        largo = Math.max(2, Math.round((Number(tramo.end) - Number(tramo.start)) * reloj.totalBars));
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'DrumPhaseMask.largoDeLaFase'); }
    return largo;
  }
  function segundaMitadDelBreak() {
    const st = window.state || {};
    const desde = Number(st.autoComposerMacroPhaseSinceBar);
    const ahora = Number(st.autoComposerMacroPhaseBarAbs);
    if (!Number.isFinite(desde) || !Number.isFinite(ahora)) return false;
    return (ahora - desde) >= Math.floor(largoDeLaFase('break') / 2);
  }

  // LA BATERÍA DEL TECHNO CAMBIA POR SECCIÓN (2026-12-21; el usuario el 12-18: «techno parece que sigue teniendo siempre
  // la misma forma»). Medido con el lector forma-de-la-cancion: el plan sí varía (9 siluetas en 32 canciones), pero la
  // batería daba los MISMOS golpes por compás en groove, subida, pico y salida —la máscara solo tocaba intro y break— y
  // el oído sigue la forma por la batería. En una pista de techno el DJ suma y resta piezas por frases:
  //   groove: la primera mitad, bombo y charles a corcheas (sin las semicorcheas sueltas) y sin caja ni palmada; en la
  //           segunda entran la palmada y el charles entero.
  //   subida y pico: todo.
  //   salida: la segunda mitad suelta la palmada y la caja; el último cuarto, el charles vuelve a corcheas.
  // El bombo no se toca nunca, ni el charles del contratiempo (2-6-10-14, la firma del género).
  function bateriaDeTechnoPorSeccion(pista, step, fase) {
    const st = window.state || {};
    if (String(st.autoComposerGenre || '').toLowerCase() !== 'techno') return null;
    if (fase !== 'groove' && fase !== 'outro') return null;
    const compasEnLaFase = Number(st.autoComposerMacroPhaseBarAbs) - Number(st.autoComposerMacroPhaseSinceBar);
    if (!Number.isFinite(compasEnLaFase) || compasEnLaFase < 0) return null;
    const largo = largoDeLaFase(fase);
    const esCajaOPalmada = /^(snare|clap|rim)/.test(pista);
    const esCharlesSuelto = /^hihat|^hat/.test(pista) && (Math.round(Number(step) || 0) % 2) === 1;
    if (fase === 'groove') {
      const primeraMitad = compasEnLaFase < Math.floor(largo / 2);
      return primeraMitad && (esCajaOPalmada || esCharlesSuelto) ? false : null;
    }
    if (esCajaOPalmada && compasEnLaFase >= Math.floor(largo / 2)) return false;
    if (esCharlesSuelto && compasEnLaFase >= Math.floor((largo * 3) / 4)) return false;
    return null;
  }

  // JUGAR CON EL TIEMPO (2026-09-23, el usuario sobre fusión: "no juega con los tiempos… más bien la
  // dispara con todo"). Dos gestos, los de sus referentes (big beat de rave y big beat psicodélico), y ninguno más:
  //   · el BREAK EN MEDIO TIEMPO: bombo solo en el 1 y una sola caja (3 o 4) — el pulso se ensancha, la
  //     canción respira sin pararse;
  //   · la PARADA SECA: la segunda mitad del último compás antes del pico (y del final), sin batería — el drop cae
  //     sobre el silencio y por eso golpea.
  // Solo fusion.
  function juegoDeTiempos(pista, step, fase) {
    const st = window.state || {};
    // + ÓRBITA (2026-10-01): el break a medio tiempo es la deriva —el pulso se ensancha sin
    // pararse— y la parada seca antes del pico hace que el pico caiga sobre el vacío.
    const enOrbitaEpica = window.ORBITA_EPICA !== false
      && typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode();
    if (String(st.autoComposerGenre || '').toLowerCase() !== 'fusion' && !enOrbitaEpica) return null;
    const paso = Math.round(Number(step) || 0);
    const pasos = Number(window.STEPS) || 16;
    const compasDeOrbita = Math.floor(Math.max(0, Number(st.playbackStepCounter) || 0) / pasos);
    if (enOrbitaEpica && (window.OrbitaVacio?.enApagon?.(compasDeOrbita) || window.OrbitaVacio?.enSentencia?.(compasDeOrbita))) return false;
    if (paso >= pasos / 2 && typeof window.getAutoComposerPhaseAtBar === 'function') {
      const compas = Math.floor(Math.max(0, Number(st.playbackStepCounter) || 0) / pasos);
      const siguiente = window.getAutoComposerPhaseAtBar(compas + 1);
      const actual = window.getAutoComposerPhaseAtBar(compas);
      if (siguiente && actual && /^(peak|drop|final)$/.test(siguiente.key) && !/^(peak|drop|final)$/.test(actual.key)) return false;
    }
    if (fase === 'break') {
      if (pista === 'kick') return paso === 0;
      // Una caja por compás: en el 3 si el patrón la tiene ahí, si no en el 4 (el backbeat de fusión va en
      // 2 y 4 y una puerta no crea golpes: quedarse con el del 4 ya se oye a medio tiempo).
      if (pista === 'snare' || pista === 'clap') return paso === pasos / 2 || paso === (pasos * 3) / 4;
    }
    return null;
  }

  // LA ANGUSTIA DE DARK (2026-09-29, el usuario: "que provoque incertidumbre, miedo, terror, oscuridad,
  // angustia"). La música que angustia (Trevor, J. Acoust. Soc. Am. 2023) no es la ruidosa, es la que
  // ROMPE LA PREDICCIÓN: patrones cojos y notas que desaparecen sin aviso para que el oído no se
  // adapte al ritmo. Dos gestos, deterministas por canción y compás:
  //   · EL GOLPE QUE FALTA: en el cuerpo (groove/build/peak/final), ~1 compás de cada 6 pierde bombo y
  //     caja en su segunda mitad. Nunca dos seguidos ni en los dos primeros compases de la fase: sin
  //     pulso asentado no hay predicción que romper.
  //   · EL SILENCIO ANTES DEL GOLPE: el último tiempo antes del pico y del final, toda la batería calla
  //     y el drop cae sobre el silencio.
  // Knob: window.ANGUSTIA_DARK_PROB (def 0,17).
  function azarDelCompas(compas, sal) {
    const patrones = window.StrudelPatterns;
    if (!patrones || typeof patrones.mulberry32 !== 'function' || typeof patrones.hashSeed !== 'function') return 1;
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    return patrones.mulberry32(patrones.hashSeed('dark-angustia', compas * 131 + cancion, sal))();
  }

  function angustiaDeDark(pista, step, fase) {
    const st = window.state || {};
    if (String(st.autoComposerGenre || '').toLowerCase() !== 'dark') return null;
    const pasos = Number(window.STEPS) || 16;
    const paso = Math.round(Number(step) || 0);
    const compas = Math.floor(Math.max(0, Number(st.playbackStepCounter) || 0) / pasos);
    if (window.MiedoDeDark?.capaSuena?.(pista, compas * pasos) === false) return false;   // el vacío: calla toda la batería y el bajo del kit (miedo-de-dark.js, 12-12)
    if (!/^(kick|snare|clap|hihat|hat|perc|tom)/.test(pista)) return null;
    if (paso >= (pasos * 3) / 4 && typeof window.getAutoComposerPhaseAtBar === 'function') {
      const siguiente = window.getAutoComposerPhaseAtBar(compas + 1);
      const actual = window.getAutoComposerPhaseAtBar(compas);
      if (siguiente && actual && /^(peak|final)$/.test(siguiente.key) && siguiente.key !== actual.key) return false;
    }
    if (!/^(groove|build|peak|final)$/.test(String(fase || ''))) return null;
    if (!/^(kick|snare|clap)/.test(pista) || paso < pasos / 2) return null;
    const desdeFase = Number(st.autoComposerMacroPhaseBarAbs) - Number(st.autoComposerMacroPhaseSinceBar);
    if (Number.isFinite(desdeFase) && desdeFase < 2) return null;
    const probabilidad = Number.isFinite(Number(window.ANGUSTIA_DARK_PROB)) ? Number(window.ANGUSTIA_DARK_PROB) : 0.17;
    const faltaAqui = azarDelCompas(compas, 'falta') < probabilidad;
    const faltabaAntes = azarDelCompas(compas - 1, 'falta') < probabilidad;
    return faltaAqui && !faltabaAntes ? false : null;
  }

  // "Charles a la mitad" es quitar lo que no es pulso. En 4/4 son los pasos impares; en el aksak balcánico
  // (dos ciclos de 7/8 o 9/8 por compás, REJILLA_AKSAK de balkan-idiom) los pulsos 2+2+3 no son los pares
  // —quitar los impares se llevaba el cojo del 7/8—, así que se queda con los pulsos del ciclo.
  function esRellenoDelPulso(step) {
    const rejillaAksak = typeof window.balkanMeter === 'function' && typeof window.balkanMeter.rejilla === 'function'
      ? window.balkanMeter.rejilla() : null;
    const paso = Math.round(Number(step) || 0);
    return rejillaAksak ? !rejillaAksak.pulsos.includes(((paso % 16) + 16) % 16) : (paso % 2) === 1;
  }

  // LA BANDA DE CROSSOVER ENTRA Y CIERRA JUNTA (guitarra-del-riff.js, 10-29): la batería espera a que la guitarra
  // acabe su frase sola y en el golpe final solo da el uno.
  function laFormaDeLaBandaCalla(pasoAbsoluto) {
    const pasoDeLaCancion = Number.isFinite(pasoAbsoluto) ? pasoAbsoluto : Number((window.state || {}).playbackStepCounter);
    return Boolean(window.RiffDeBajoDeCancion?.forma?.bandaCalla(pasoDeLaCancion));
  }
  // Lo que la variante de batería que IMPONE la cara viva deja mudo: ¿todo (bombo, caja y charles)?, ¿qué piezas?
  // (memo por género y variante)
  const memoDeCaraSinBateria = { clave: '', valor: false, piezasMudas: new Set() };
  function loQueCallaLaCara(st) {
    const receta = st.autoComposerSongRecipe;
    const nombre = receta && receta.drumVariant;
    if (!nombre) return null;
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    const clave = genero + '|' + nombre;
    if (memoDeCaraSinBateria.clave !== clave) {
      const variante = ((window.GENRE_PATTERN_VARIATIONS || {})[genero] || {})[nombre];
      const muda = (pieza) => Boolean(variante) && Array.isArray(variante[pieza]) && !variante[pieza].some(Boolean);
      memoDeCaraSinBateria.clave = clave;
      memoDeCaraSinBateria.valor = muda('kick') && muda('snare') && muda('hihat');
      memoDeCaraSinBateria.piezasMudas = new Set(['kick', 'snare', 'hihat', 'clap'].filter(muda));
    }
    return memoDeCaraSinBateria;
  }
  function laCaraNoLlevaBateria(st) {
    const callado = loQueCallaLaCara(st);
    return Boolean(callado && callado.valor);
  }
  // LA PIEZA QUE LA CARA CALLA, CALLADA EN LAS SECCIONES BAJAS (11-10, misma caza). La variante de una cara es solo la
  // semilla de la rejilla: después escriben el groove aprendido, las mutaciones y los rellenos, y la pieza que la cara
  // dejó muda a propósito volvía. Medido en la caché del arnés: afro-house (sin caja) con caja en el 2 y el 4 en 40 de
  // 40 compases de groove; world/seda (`suave`, «sin acentos fuertes») con cinco cajas por compás en toda la canción.
  // En las secciones altas no se toca: ahí la canción cambia de groove a propósito (variantePorSeccion).
  const SECCION_ALTA = /(build|peak|drop|chorus|final)/;
  function laCaraCallaEstaPieza(st, pista) {
    const callado = loQueCallaLaCara(st);
    if (!callado || !callado.piezasMudas.has(pista)) return false;
    return !SECCION_ALTA.test(String(faseAsentada() || st.autoComposerMacroPhase || '').toLowerCase());
  }
  function drumPhaseGate(trackId, step, pasoAbsoluto) {
    const st = window.state || {};
    // LA BATERÍA QUE SOLEA NO PASA POR LAS MÁSCARAS (2026-11-18, dirigir-la-banda.js): el oyente le ha dado la palabra a la
    // caja de ritmos y sus ocho compases los escribe el solo. Medido en house: la máscara de intro (sin caja ni palmada en
    // los primeros compases) dejaba mudo el motivo del primer compás del solo.
    if (window.DirigirLaBanda?.soleaLaMaquina?.() === true && PISTA_DE_BATERIA.test(String(trackId || '').toLowerCase())) return true;
    if (laFormaDeLaBandaCalla(pasoAbsoluto)) return false;
    // La segunda parte de la canción que se parte en dos trae su batería escrita golpe a golpe (cancion-partida.js).
    if (window.CancionPartida?.mandaEnLaBateria(pasoAbsoluto) && /^(kick|snare|clap|hihat|hat|perc|tom)/.test(String(trackId || '').toLowerCase())) return true;
    if (window.QuienAbre?.bateriaCalla?.(trackId, pasoAbsoluto) === true) return false;   // la cara que abre sin batería (quien-abre.js)
    const decisionDelTiempo = juegoDeTiempos(String(trackId || '').toLowerCase(), step, faseAsentada());
    if (decisionDelTiempo !== null) return decisionDelTiempo;
    const decisionDeAngustia = angustiaDeDark(String(trackId || '').toLowerCase(), step, faseAsentada());
    if (decisionDeAngustia !== null) return decisionDeAngustia;
    // El break del hard techno lo decide su baraja (duros-que-respiran.js): qué batería suena según el tipo que tocó.
    const decisionDelBreak = window.BarajaDeBreaks?.pasoDelBreak?.(trackId, step) ?? window.BarajaDeBreaks?.pasoDelBreakDeClub?.(trackId, step, pasoAbsoluto);
    if (decisionDelBreak !== null && decisionDelBreak !== undefined) return decisionDelBreak;
    if (breakDesnudoDelPalimpsesto(trackId)) return false;
    // EL HUECO DE GOA (pieza-del-drop): sus dos primeros compases, sin batería; en los dos últimos vuelve el charles.
    if (window.PiezaDelDrop?.factorDelHueco && window.PiezaDelDrop.factorDelHueco(trackId) < 0.5) return false;
    if (!st.autoComposerEnabled) return true;
    const pista = String(trackId || '').toLowerCase();
    // AMBIENT SIN BATERÍA (2026-10-20, identidad de ambient, elegido por el usuario). plan-de-cancion ya lo
    // contaba entre los géneros sin batería, pero sonaba en 89-94 de 96 compases: su patrón es un latido
    // (bombo en el 1) y encima la batería aprendida, Strudel y los rellenos le ponían bombos en el 9 y
    // cajas y charles sueltos. En ambient el pulso no lo marca nadie: lo que respira son las capas.
    // Knob: window.AMBIENT_SIN_BATERIA = false.
    // SOLO LA BATERÍA (2026-10-26, «el ambient está roto, solo funcionan los sonidos de fondo»): por aquí pasan TODAS
    // las pistas y sin el filtro callaban pad, teclas, arpegio, cuerdas y bajo; solo quedaban las texturas.
    // LA CARA QUE DECLARA «SIN BATERÍA» NO LA LLEVA (11-10, el defecto de Asia mirado en los demás géneros). Una cara cuya
    // `drumVariant` deja mudos bombo, caja y charles (canto-llano de medieval: «el canto llano no lleva ninguna») partía
    // de la rejilla vacía, y las manos del género la iban llenando: medido en la caché del arnés, caja en 96 de 96
    // compases (hasta 9 golpes), bombo en 74 y charles a corcheas en el pico. Lo que escriban rellenos, mutaciones y el
    // groove de las secciones altas no pasa de aquí.
    if (laCaraNoLlevaBateria(st) && (PISTA_DE_BATERIA.test(pista) || RE_DECORATIVA.test(pista))) return false;
    if (laCaraCallaEstaPieza(st, pista)) return false;
    // ASIA 🏯 (11-09): la rejilla de world calla en sus caras. Sus parches los toca AsiaIdioma con acentos y forma;
    // medido, aquí se colaban la variante sorteada, la palmada de la base, el charles euclídeo, rellenos y mutaciones.
    if (window.AsiaIdioma?.percusionPropia?.() === true && (PISTA_DE_BATERIA.test(pista) || RE_DECORATIVA.test(pista))) return false;
    if (window.AMBIENT_SIN_BATERIA !== false && String(st.autoComposerGenre || '').toLowerCase() === 'ambient' && (PISTA_DE_BATERIA.test(pista) || RE_DECORATIVA.test(pista))) return false;
    // MANOUCHE: EL CHARLES VA A CORCHEAS (2026-09-29, «no suena a manouche»). Con escobillas el
    // charles marca el swing en corcheas; en peak y final llegaba a semicorcheas rectas (11-13
    // golpes por compás, censo) que no swinguean —get-step-timing solo retrasa las corcheas
    // débiles— y sonaban a rock. Las añada quien las añada, aquí no pasan.
    if (/^hihat|^hat/.test(pista) && String(st.autoComposerGenre || '').toLowerCase() === 'gypsyswing' && (Math.round(Number(step) || 0) % 2) === 1) {
      return false;
    }
    if (esGeneroElectronicoParaMascara()) {
      const fase = faseAsentada();
      if (!fase) return true;
      if (bateriaDeTechnoPorSeccion(pista, step, fase) === false) return false;
      const mascara = MASCARA_POR_FASE[fase];
      if (!mascara) return true;
      // LA INTRO CRECE TAMBIÉN EN LA PERCUSIÓN (2026-09-18, dictamen de oído: "las intros de
      // electrónicos a veces son muy vacías, lentas y sin nada de cuerpo").
      //
      // La máscara de intro —sin clap, sin caja, hats a la mitad— es la intro DJ y está bien
      // como ARRANQUE; el problema era que duraba TODA la intro sin sumar nada. Medido con el
      // lector `cuerpo`: 9-12 golpes por compás en la intro contra 14-27 en el groove, y la
      // intro de techno son 17 compases seguidos así (~30 s). Un DJ no mantiene el mismo
      // esqueleto medio minuto: va metiendo elementos cada cuatro u ocho compases, y ESO es lo
      // que hace que una intro larga no se sienta muerta.
      //
      // Mismo espíritu que INTRO_CRECE, que ya hace crecer los FADERES dentro de la intro
      // (run-bar): aquí crece el ESQUELETO. Por compases transcurridos y no por proporción,
      // para que valga igual con una intro de 8 que con una de 17.
      //   compases 0-3 : como antes (el arranque desnudo, la identidad de club)
      //   compás  4+   : el charles entero — la subdivisión es lo que da movimiento
      //   compás  8+   : entra la caja; el clap sigue reservado al cuerpo
      const compasesDeIntro = (fase === 'intro')
        ? (Number(st.autoComposerMacroPhaseBarAbs) - Number(st.autoComposerMacroPhaseSinceBar))
        : NaN;
      const introAsentada = Number.isFinite(compasesDeIntro) && compasesDeIntro >= 0;
      // GOA NO (2026-10-20): en el psy que grabó el usuario el grave se queda 8 dB abajo los 52 s del
      // break, sin bombo; lo que vuelve en su segunda mitad es la subida (filtro y riser), y el bombo
      // espera al drop. Con el bombo de vuelta el hueco antes del drop no existía. Knob: GOA_BREAK_QUE_SUBE.
      const goaEsperaAlDrop = String(st.autoComposerGenre || '').toLowerCase() === 'goa' && window.GOA_BREAK_QUE_SUBE !== false;
      const vuelveElPulso = fase === 'break' && !goaEsperaAlDrop && segundaMitadDelBreak();
      const esDeBreak = GENEROS_DE_BREAK.test(String(st.autoComposerGenre || '').toLowerCase());
      if (pista === 'kick' && mascara.kick === false && !vuelveElPulso) return false;
      if (pista === 'clap' && mascara.clap === false) return false;
      if (pista === 'snare' && mascara.snare === false && !(vuelveElPulso && esDeBreak)) {
        if (!(introAsentada && compasesDeIntro >= 8)) return false;
      }
      if (tranceCallaElCharles(pista, fase, vuelveElPulso) || psyAbreElBreakConHueco(pista, fase)) return false;
      if (/^hihat|^hat/.test(pista) && mascara.hihatCadaDos && (Math.round(Number(step) || 0) % 2) === 1) {
        if (!(introAsentada && compasesDeIntro >= 4)) return false;
      }
      return true;
    }
    // Étnicos del arco: la percusión respira por SECCIÓN (percusion-de-seccion-etnica.js, 2026-09-17).
    if (window.PercusionDeSeccionEtnica && !window.PercusionDeSeccionEtnica.permite(pista, step)) return false;
    // Resto de familias: respiración por ENERGÍA declarada, solo decoración.
    if (!RE_DECORATIVA.test(pista) && !/^hihat|^hat/.test(pista)) return true;
    // HATS A LA MITAD EN INTRO/BREAK también fuera del club (2026-08-05, arco-muerto de
    // gypsyswing con género fijo: kit de escobillas plano ×1.33 en 8 secciones — sus
    // energías declaradas nunca bajan del umbral y la respiración no actuaba). Un batería
    // de brushes también ralea el hi-hat en la intro y el respiro; el ESQUELETO
    // (kick/snare/compás) sigue intocable, misma histéresis de fase asentada.
    if (/^hihat|^hat/.test(pista)) {
      const faseNoClub = faseAsentada();
      if ((faseNoClub === 'intro' || faseNoClub === 'break') && esRellenoDelPulso(step)) return false;
    }
    if (charlesDeIdiomaDeLaCara(pista)) return true;
    const energia = energiaDeFaseActual();
    if (!Number.isFinite(energia)) return true;
    // El club arranca con el pulso (2026-10-20): con la energía de intro de house (0,42) y de psy/goa (0,34) esta
    // rama callaba el charles o lo dejaba a la mitad; en club la intro es bombo + charles plenos.
    if (/^hihat|^hat/.test(pista) && typeof window.clubArrancaConElPulso === 'function'
        && window.clubArrancaConElPulso('hihat', 'intro') && faseAsentada() === 'intro') return true;
    if (energia < 0.30 && /^hihat|^hat/.test(pista)) return false;
    if (energia < 0.45) {
      if (RE_DECORATIVA.test(pista)) return false;
      if (/^hihat|^hat/.test(pista) && esRellenoDelPulso(step)) return false;
    }
    return true;
  }

  // EL CHARLES QUE ES EL IDIOMA (2026-11-21, carta de rnb:slow-jam «charles en semicorcheas rápidas, estilo 90s», ≥12
  // golpes, y daba 8): el slow jam es una balada de energía baja (0,44 en el verso) con el charles corriendo encima, y la
  // respiración por energía de drumPhaseGate lo dejaba a la mitad. La cara que lo declara (`charlesDeIdioma: true`) lo
  // conserva; drumPhaseGate lo pregunta después de la regla de intro y break, que sigue raleando.
  function charlesDeIdiomaDeLaCara(pista) {
    return /^hihat|^hat/.test(pista) && ((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {}).charlesDeIdioma === true;
  }

  window.drumPhaseGate = drumPhaseGate;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[DrumPhaseMask] cargado');
})();
