/**
 * BARRIDO DE FILTRO POR SECCIÓN — el filtro que cierra en el breakdown y abre en el drop.
 * ============================================================================
 * Es el gesto más reconocible de la música electrónica de club, y el motor NO lo tenía.
 * Tenía dos intentos, los dos muertos (auditoría 07-29):
 *   · scheduleFilterSweep (src/audio/schedule-filter-sweep.js) sale siempre por
 *     `if (!state.masterFilter) return` — ese nodo no lo crea nadie — y además su único
 *     llamador es la transición ENTRE géneros, no la dramaturgia de la canción.
 *   · applySectionFx buscaba un control #masterFilterFreq que no existe en el DOM, y no
 *     se llamaba desde ningún sitio.
 * Un efecto que nadie automatiza suena igual que no tenerlo — y aquí ni siquiera había
 * efecto que automatizar.
 *
 * QUÉ HACE. Sobre `window.musicSweepFilterNode` (lowpass insertado en el bus de MÚSICA,
 * ver create-audio-graph.js), siguiendo la fase macro de la canción:
 *   · fase break/breakdown → CIERRA: la música se va detrás de una manta y solo queda el
 *     pulso. La batería NO pasa por este filtro, así que el kick sigue seco y presente:
 *     eso es un breakdown. Filtrar el máster en cambio apaga el kick, y eso es un fundido.
 *   · dos compases antes de peak/drop → ABRE, aterrizando justo en el cambio de fase.
 *     Mismo truco de anticipación que el riser (run-bar.js, EDM_BUILDUP): el gesto tiene
 *     que CONDUCIR al drop, no sonar encima de él.
 *   · resto → abierto de par en par (Nyquist = transparente de verdad; ver abiertoHz).
 *
 * Solo electrónicos (isElectronicGenre), igual que el riser: un barrido de filtro en un
 * cuarteto de cuerda no es expresividad, es una avería.
 *
 * Knobs: window.SECTION_FILTER_SWEEP = false · SECTION_FILTER_SWEEP_DEPTH (0..1, escala
 * cuánto cierra). Diagnóstico: window.__sweepDiag().
 */
(function () {
  'use strict';

  // ABIERTO = Nyquist del contexto, no 20 kHz: ahí el lowpass es inerte en toda la banda
  // audible. Con el corte en 20 kHz y el contexto a 44.1 kHz, el warping del biquad se
  // comía el aire de 14-18 kHz de forma permanente (el nodo está siempre insertado).
  // Ver la nota larga en create-audio-graph.js.
  function abiertoHz() {
    const ctx = window.audioCtx;
    return ctx && ctx.sampleRate ? ctx.sampleRate / 2 : 22050;
  }

  // CUÁNTO CIERRA cada familia, en Hz. No es un gusto: es cuánto "desaparece" la música en
  // el breakdown de ese estilo. Cuanto más bajo, más dramático el regreso.
  //  · trance/goa/psy/edm — el breakdown ES la sección principal del tema: cierre profundo.
  //  · house y derivados — breakdown cálido, los acordes siguen reconocibles.
  //  · techno/minimal — el filtro es un instrumento más, pero el groove nunca se va del todo.
  //  · bass (dnb/dubstep/breakbeat/jungle) — cierre corto y agresivo, es un respiro no un viaje.
  //  · gabber/hardcore/dark — apenas cierran: ahí no hay breakdown, hay PAUSA. Cerrar el
  //    filtro en un gabber suena a que se ha estropeado el equipo.
  const CIERRE_HZ = {
    trance: 420, goa: 420, psytrance: 450, edm: 460,
    house: 900, deephouse: 950, techhouse: 850,
    techno: 700, minimal: 720, hardtechno: 780, industrial: 800, acid: 700, synthwave: 760,
    drumandbass: 820, dubstep: 800, breakbeat: 840, jungle: 860,
    // fusion entra por esElectronico() como club pero era la única electrónica sin fila.
    // Con instrumentos reales encima (metales, clavinet) un cierre profundo suena a
    // avería, no a viaje: cierre corto tipo breakbeat/techhouse, sus vecinas de rotación.
    fusion: 880,
    gabber: 1400, hardcore: 1350, dark: 1100,
  };
  const CIERRE_POR_DEFECTO = 800;

  const viajes = [];
  const estado = { ultimoBar: -1, programadoHasta: -1, cerrado: false, ultimaFase: null, techoSueno: false, ultimoHz: null, ultimoFiltro: null };

  function activo() {
    return window.SECTION_FILTER_SWEEP !== false;
  }
  function esElectronico(genero) {
    if (String(genero || '').toLowerCase() === 'fusion') return true; // esClubFusion: el sweep pertenece a su idioma
    return typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(genero);
  }
  function faseEn(bar) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return null;
    const f = window.getAutoComposerPhaseAtBar(bar);
    return f && f.key ? String(f.key) : null;
  }
  // EL BREAK DE GOA SUBE (2026-10-20): en el psy grabado por el usuario el break conserva los
  // agudos (−25 dB, como el drop) y los SUBE en su segunda mitad hasta −16; lo que se va es el
  // grave. Con 420 Hz el break de goa caía 13 dB de agudos y sonaba a manta. Solo se quita el aire al
  // entrar y apertura larga desde la mitad hasta el hueco (pieza-del-drop): esa es la subida.
  const CIERRE_GOA_QUE_SUBE_HZ = 4500;   // 1800 dejaba los agudos 10 dB abajo (render A, 10-20)
  const COMPASES_DEL_HUECO_GOA = 4;
  function esBreakDeGoaQueSube(genero) {
    return genero === 'goa' && window.GOA_BREAK_QUE_SUBE !== false;
  }
  function primerCompasTrasLaFase(bar, fase) {
    for (let compas = bar + 1; compas < bar + 96; compas += 1) {
      if (faseEn(compas) !== fase) return compas;
    }
    return bar + 96;
  }
  // EL FILTRO QUE VIAJA EN HOUSE (2026-10-20, crítica de los electrónicos: «falta el filtro que viaja
  // 16-32 compases como forma»). Medido con el arnés: el break de house se cerraba al entrar y se
  // quedaba cerrado hasta los dos últimos compases (en house #2, 16 compases tapados y reapertura en
  // uno), y el segundo build iba al pico sin que el filtro se moviera. En el house el filtro ES la
  // forma: el loop sale de detrás de la manta poco a poco, y esa subida larga es la que hace que el
  // drop llegue. Dos gestos:
  //   · BREAK: cierra al entrar, como siempre, y desde la mitad abre despacio hasta el final del break.
  //     Es la misma mitad en la que vuelve el bombo (drum-phase-mask): el DJ reintroduce el pulso y
  //     abre el filtro a la vez.
  //   · BUILD QUE VA AL PICO (sin break delante): baja a una manta ligera (el loop se sigue oyendo
  //     entero) y abre a lo largo del build hasta el pico.
  // Knob: window.HOUSE_FILTRO_QUE_VIAJA = false.
  const GENEROS_DEL_FILTRO_QUE_VIAJA = /^(house|deephouse|techhouse)$/;
  // …Y EN TRANCE Y EDM (2026-10-24, motor de club C2): su break se cerraba al entrar y se quedaba tapado hasta dos
  // compases antes del drop; el breakdown de trance es justo el filtro que sale de detrás de la manta a lo largo de la
  // segunda mitad. Mismos dos gestos que el house, con una manta del build algo más cerrada (su drop es más grande).
  // Knob: window.TRANCE_FILTRO_QUE_VIAJA = false.
  const MANTA_DEL_BUILD_HZ = { house: 1800, deephouse: 1900, techhouse: 1700, trance: 1500, edm: 1600 };
  function filtroQueViaja(genero) {
    if (window.TRANCE_FILTRO_QUE_VIAJA !== false && /^(trance|edm)$/.test(genero)) return true;
    return window.HOUSE_FILTRO_QUE_VIAJA !== false && GENEROS_DEL_FILTRO_QUE_VIAJA.test(genero);
  }
  function frecuenciaDeCierre(genero) {
    const base = esBreakDeGoaQueSube(genero) ? CIERRE_GOA_QUE_SUBE_HZ
      : (CIERRE_HZ[genero] != null ? CIERRE_HZ[genero] : CIERRE_POR_DEFECTO);
    const profundidad = Number(window.SECTION_FILTER_SWEEP_DEPTH);
    if (!Number.isFinite(profundidad)) return base;
    // 1 = como está en la tabla; 0 = no cierra nada. Interpolación en el eje de Hz, que es
    // donde vive la sensación (no en el de "porcentaje de cierre").
    const t = Math.max(0, Math.min(1, profundidad));
    return base + (abiertoHz() - base) * (1 - t);
  }

  // ¿EL CONTEXTO ES UN RENDER OFFLINE? `startRendering` es la marca que ya usa el export
  // (offline-song-export.js) para distinguir un OfflineAudioContext de uno vivo.
  function esRenderOffline() {
    const ctx = window.audioCtx;
    return !!(ctx && typeof ctx.startRendering === 'function');
  }

  // DE QUÉ RELOJ CUELGA EL BARRIDO. En DIRECTO el reloj del contexto es el bueno. En el
  // render OFFLINE no: el export compone la pieza ENTERA antes de startRendering(), así que
  // durante el bucle de composición ctx.currentTime vale 0 en TODAS las llamadas (medido con
  // sonda el 2026-09-20: una ventana de 11 compases que cruzaba el breakdown registró UN solo
  // valor de currentTime, 0). Programar ahí colapsa todas las rampas en t≈0 y, como cada
  // rampa abre con cancelScheduledValues, cada compás borraba la del anterior: solo
  // sobrevivía la ÚLTIMA fase, aplicada a TODA la pieza. Doble consecuencia: el A/B de timbre
  // medía un filtro plano (Δ1 Hz con DEPTH=0, idéntico dígito a dígito) y el WAV que exporta
  // el usuario salía SIN barrido. El tiempo musical del compás es el MISMO que el export usa
  // para las notas (compás × segundosPorCompas), y ahí sí se puede programar.
  function baseDeTiempo(bar, segundosPorCompas) {
    const ctx = window.audioCtx;
    if (!ctx) return 0;
    if (!esRenderOffline()) return ctx.currentTime;
    // LA RADIO NO ES EL EXPORT (2026-10-01). Cada trozo de radio es un contexto offline NUEVO
    // cuyo reloj empieza en 0, así que "compás × segundos" solo acierta en el primer trozo: del
    // segundo en adelante la rampa caía más allá del final del buffer (espía: t=28,8 · 65,1 ·
    // 69,2 s en trozos de 16 s) y no ocurría nunca. Sueño sonaba en radio SIN su techo de 7 kHz
    // y la electrónica sin barrido. En radio manda el instante del paso dentro del trozo.
    const tiempoDelPasoEnElTrozo = tiempoDelPasoDeRadio();
    if (tiempoDelPasoEnElTrozo != null) return tiempoDelPasoEnElTrozo;
    return Math.max(0, Number(bar) || 0) * Math.max(0.01, Number(segundosPorCompas) || 0);
  }
  function tiempoDelPasoDeRadio() {
    if (window.__RADIO_RENDER_OFFLINE !== true) return null;
    const tiempoDelPaso = Number((window.__radioEstadoDebug || {}).tiempoDelPasoEnRender);
    return Number.isFinite(tiempoDelPaso) ? Math.max(0, tiempoDelPaso) : null;
  }
  // El filtro se reconstruye con cada trozo y nace abierto: si el anterior lo dejó cerrado (o
  // con el techo de sueño), el trozo nuevo empieza donde acabó aquel, no en Nyquist.
  function heredarElFiltroDelTrozoAnterior(filtro) {
    if (estado.ultimoFiltro === filtro) return;
    estado.ultimoFiltro = filtro;
    if (tiempoDelPasoDeRadio() == null || !Number.isFinite(estado.ultimoHz)) return;
    try { filtro.frequency.setValueAtTime(Math.max(40, estado.ultimoHz), 0); } catch (e) { window.RedDeFallos?.avisar(e, 'heredar el filtro de sección entre trozos de radio'); }
  }

  // Rampa exponencial: la frecuencia se percibe en logaritmo, así que una rampa lineal
  // suena como si todo el recorrido pasara al final. Nunca a 0 (exponentialRamp lo prohíbe).
  function rampa(param, hz, desde, segundos) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('filtro', 'section-sweep', Math.round(Number(hz) || 0)); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    const destino = Math.max(40, Math.min(abiertoHz(), hz));
    // DE DÓNDE ARRANCA. En directo `param.value` es la frecuencia REAL de este instante. En
    // offline no sirve para nada: el contexto todavía no ha renderizado, así que devuelve
    // siempre el valor inicial (Nyquist) pase lo que pase — y una reapertura tras un cierre
    // saltaba de 700 Hz a 22 kHz de golpe en vez de barrer, que es justo el gesto que se
    // quiere oír. Se lleva la cuenta a mano, que en offline es exacta porque la línea de
    // tiempo la fija esta misma función.
    const origen = esRenderOffline()
      ? (Number.isFinite(estado.ultimoHz) ? estado.ultimoHz : abiertoHz())
      : (param.value || abiertoHz());
    param.cancelScheduledValues(desde);
    param.setValueAtTime(Math.max(40, origen), desde);
    param.exponentialRampToValueAtTime(destino, desde + Math.max(0.05, segundos));
    estado.ultimoHz = destino;
    // CUÁNTO VIAJA (2026-11-03, lector `contratiempo-de-club`): cada rampa con su compás, su fase y su largo en compases.
    // El plan pide que el filtro recorra 16-32 compases dentro de la sección, y eso solo se ve contándolo.
    if (estado.segundosPorCompas > 0) {
      viajes.push({ bar: estado.barDelGesto, fase: estado.faseDelGesto, hz: Math.round(destino), compases: Math.round((segundos / estado.segundosPorCompas) * 10) / 10 });
      if (viajes.length > 400) viajes.shift();
    }
  }

  // Los dos gestos del filtro que viaja (ver filtroQueViaja). Devuelve true si este compás es suyo y
  // el resto del barrido no debe tocar el filtro.
  function viajeDelFiltroDeHouse({ filtro, genero, fase, esBreak, bar, ahora, segundosPorCompas }) {
    // El break: cerrado desde la entrada (paso 2), y desde la mitad abre despacio hasta su final.
    if (esBreak && estado.cerrado && Number.isFinite(estado.inicioDelBreak)) {
      const finDelBreak = primerCompasTrasLaFase(bar, fase);
      const mitad = estado.inicioDelBreak + Math.floor((finDelBreak - estado.inicioDelBreak) / 2);
      if (bar >= mitad && finDelBreak - bar >= 2) {
        rampa(filtro.frequency, abiertoHz(), ahora, (finDelBreak - bar) * segundosPorCompas);
        estado.cerrado = false;
        estado.programadoHasta = finDelBreak;
        estado.inicioDelBreak = null;
      }
      return true;
    }
    // El build que va al pico sin break delante: al entrar baja en un compás a una manta ligera y al
    // siguiente empieza la subida, que dura hasta el pico.
    if (fase !== 'build' || estado.cerrado) return false;
    const finDelBuild = primerCompasTrasLaFase(bar, fase);
    const vaAlPico = /^(peak|drop|final)$/.test(String(faseEn(finDelBuild) || ''));
    if (fase !== estado.ultimaFase && vaAlPico && !/^(break|breakdown)$/.test(String(estado.ultimaFase || ''))
        && finDelBuild - bar >= 4) {
      rampa(filtro.frequency, MANTA_DEL_BUILD_HZ[genero] || 1800, ahora, segundosPorCompas);
      estado.subidaDelBuild = { desde: bar + 1, hasta: finDelBuild };
      return true;
    }
    const subida = estado.subidaDelBuild;
    if (subida && bar === subida.desde) {
      rampa(filtro.frequency, abiertoHz(), ahora, (subida.hasta - bar) * segundosPorCompas);
      estado.subidaDelBuild = null;
    }
    return false;
  }

  // EL FILTRO VIAJA TAMBIÉN DENTRO DE LA SECCIÓN (2026-11-03, PLAN-DIEZ F5.3: «filtro que viaja 16-32 compases»; lector
  // `contratiempo-de-club`: fuera del break el filtro no se movía nunca —0 compases de viaje en 13 de 15 canciones de
  // house, deep, tech house, techno y minimal—, y en minimal ni siquiera había break). Fuera del break y del build la
  // música sonaba con el filtro abierto de par en par, y el cambio solo llegaba de golpe en la frontera de sección. En el
  // club el filtro es FORMA dentro de la sección también: el loop se mete poco a poco detrás de una manta y vuelve a
  // salir, en arcos de 16 a 32 compases, mientras el bombo sigue seco (la batería no pasa por este filtro).
  //   · intro: arranca con la manta y abre a lo largo de la intro (el loop que va apareciendo);
  //   · groove y pico: cierra despacio la primera mitad del arco y abre la segunda, para llegar abierto al final;
  //     una sección más larga que dos arcos encadena otro.
  // La manta es suave (2-2,6 kHz: el acorde se reconoce entero, se va el aire), más cerrada en techno que en house.
  // Mismo dueño y mismo reloj que el resto del barrido; el break y el build siguen con sus gestos, y si llegan a mitad de
  // un arco lo cortan (cada rampa empieza con cancelScheduledValues).
  // + dark (2026-12-14, revisión de dark: es techno oscuro de nave desde el 12-12 y el filtro no se movía nunca —0 rampas en
  // seis canciones—). Su manta, la más cerrada: el loop se hunde en la nave y vuelve a salir.
  const MANTA_DEL_VIAJE_HZ = { house: 2600, deephouse: 2200, techhouse: 2400, techno: 1800, minimal: 2000, dark: 1500 };
  const ARCO_MINIMO = 16;
  const ARCO_MAXIMO = 32;
  const INTRO_MINIMA = 8;
  // EL FILTRO DE DJ DEL HOUSE DE DISCO (2026-11-23, «¿y electrónicos club?… dales a todo»). En el house filtrado el
  // loop de disco no se queda detrás de una manta que solo quita el aire: se hunde hasta que casi solo queda el bajo
  // (unos cientos de hercios) y sale de ahí a lo largo de la intro y de cada arco. Mismo gesto y mismo reloj; solo
  // cambia lo hondo, y solo en sus caras.
  const MANTA_DE_DJ_POR_CARA_HZ = { 'house:disco-house': 520, 'house:jackin': 700 };
  function mantaDeLaCara(genero) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return receta && receta.name ? MANTA_DE_DJ_POR_CARA_HZ[genero + ':' + String(receta.name).toLowerCase()] : undefined;
  }
  function mantaDelViaje(genero) {
    const base = mantaDeLaCara(genero) ?? MANTA_DEL_VIAJE_HZ[genero];
    const profundidad = Number(window.SECTION_FILTER_SWEEP_DEPTH);
    if (!Number.isFinite(profundidad)) return base;
    return base + (abiertoHz() - base) * (1 - Math.max(0, Math.min(1, profundidad)));
  }
  function viajeDentroDeLaSeccion({ filtro, genero, fase, bar, ahora, segundosPorCompas }) {
    if (MANTA_DEL_VIAJE_HZ[genero] == null || estado.cerrado || !/^(intro|groove|peak|drop)$/.test(fase)) {
      estado.viajeDeSeccion = null;
      return false;
    }
    const viaje = estado.viajeDeSeccion;
    if (viaje && viaje.fase === fase && bar < viaje.fin) {
      if (bar !== viaje.mitad) return false;
      rampa(filtro.frequency, abiertoHz(), ahora, (viaje.fin - bar) * segundosPorCompas);
      return true;
    }
    // Un arco nuevo: al entrar en la sección, o al acabar el anterior si queda sitio para otro entero.
    const finDeLaSeccion = primerCompasTrasLaFase(bar, fase);
    // El pico llega ABIERTO: es la recompensa del build, y cerrar desde su primer compás le quitaría el golpe. Ocho
    // compases de pico a pecho descubierto y, si queda sitio para un arco entero, empieza el viaje.
    if (/^(peak|drop)$/.test(fase) && fase !== estado.ultimaFase && finDeLaSeccion - bar >= 8 + ARCO_MINIMO) {
      estado.viajeDeSeccion = { fase, fin: bar + 8, mitad: null };
      return false;
    }
    const largo = Math.min(ARCO_MAXIMO, finDeLaSeccion - bar);
    const esIntro = fase === 'intro';
    if (largo < (esIntro ? INTRO_MINIMA : ARCO_MINIMO)) {
      estado.viajeDeSeccion = { fase, fin: finDeLaSeccion, mitad: null };
      return false;
    }
    if (esIntro) {
      rampa(filtro.frequency, mantaDelViaje(genero), ahora, segundosPorCompas * 0.5);
      estado.viajeDeSeccion = { fase, fin: bar + largo, mitad: bar + 1 };
    } else {
      const mitad = bar + Math.floor(largo / 2);
      rampa(filtro.frequency, mantaDelViaje(genero), ahora, (mitad - bar) * segundosPorCompas);
      estado.viajeDeSeccion = { fase, fin: bar + largo, mitad };
    }
    return true;
  }

  function ensureSectionFilterSweep(currentBar) {
    if (!activo()) return;
    const filtro = window.musicSweepFilterNode;
    const ctx = window.audioCtx;
    if (!filtro || !filtro.frequency || !ctx) return;
    heredarElFiltroDelTrozoAnterior(filtro);
    const state = window.state || {};
    const genero = String(state.autoComposerGenre || '').toLowerCase();

    // El compás y su duración se resuelven ANTES de las ramas de modo sueño y de género no
    // electrónico porque TODAS programan en el mismo reloj (ver baseDeTiempo): en el render
    // offline el compás es la única línea de tiempo que existe.
    const bar = Math.round(Number(currentBar) || 0);
    const segundosPorCompas = (60 / Math.max(20, Number(state.bpm) || 120)) * 4;
    const ahora = baseDeTiempo(bar, segundosPorCompas);

    // MODO SUEÑO: techo de agudos permanente. El objetivo del género es DORMIR, así que
    // todo lo punzante es un fallo funcional, no una cuestión de gusto. Ya había cuidado
    // de esto en varias piezas (cap de brillo a 950 Hz en el one-shot melódico, lowpass
    // 2600 en la reverb de convolución, bancos con campanas/glass/kalimba vetados), pero
    // NO había techo global: cualquier voz que no pase por esas rutas —el bajo sintético
    // tiene la suya propia, por ejemplo— llegaba con todo su filo.
    // Este nodo ya está insertado en el bus de música y en reposo es inerte, así que dar
    // el techo aquí no añade ni un nodo ni una rama nueva al grafo.
    // ⚠ 7 kHz, NO 3.8 (corregido el mismo día, aviso del usuario: "sueño tenía que tener
    // campanas distantes, ¿no?"). La CAPA DE ATMÓSFERA sale por este mismo musicBus
    // (atmosphere-layer:902 y :1754), y el ambiente de sueño —distantbells con trato
    // preferente al 0.42 del master, musicalsaw, otherworlds, las ráfagas— vive de
    // armónicos agudos. Un techo a 3.8 kHz apagaba justo lo que da carácter al género.
    // Por encima de 7 kHz solo hay aire y siseo: ahí es donde está el filo que molesta
    // para dormir, y quitarlo no toca el campanario.
    // Este techo es una RED DE SEGURIDAD para las voces que se escapan de los caps
    // específicos; el trabajo fino ya lo hacen ellos (950 Hz en el one-shot melódico,
    // 2600 en la reverb de convolución). Si alguna vez se quiere bajar más, primero hay
    // que sacar la atmósfera de este bus.
    if (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode()) {
      const objetivo = Math.min(7000, abiertoHz());
      if (Math.abs((filtro.frequency.value || 0) - objetivo) > 50) {
        rampa(filtro.frequency, objetivo, ahora, 1.5);   // entrada lenta: dormir no admite escalones
      }
      estado.cerrado = false;
      estado.techoSueno = true;      // marca de "filtro intervenido": ver la reapertura de abajo
      estado.programadoHasta = -1;
      return;
    }

    // Género no electrónico: dejar el filtro abierto y no volver a tocarlo. Importa hacerlo
    // explícito — si se cambia de techno a jazz en pleno breakdown, el filtro se quedaría
    // cerrado para siempre y el jazz sonaría tapado sin que nada lo explique.
    if (!esElectronico(genero)) {
      // `techoSueno` va en el OR y no es un detalle: al salir de sueño el filtro está a
      // 3.8 kHz pero `cerrado` es false (no lo cerró un breakdown), así que sin esta marca
      // la reapertura no se disparaba y el género siguiente —un jazz, un celta— sonaba
      // tapado PARA SIEMPRE sin que nada lo explicara. Cazado simulando la transición
      // sueño→jazz antes de que llegara a sonar.
      if (estado.cerrado || estado.techoSueno) {
        rampa(filtro.frequency, abiertoHz(), ahora, 0.25);
        estado.cerrado = false;
        estado.techoSueno = false;
        estado.programadoHasta = -1;
      }
      return;
    }

    if (estado.techoSueno) {                       // veníamos de sueño y ahora hay electrónico
      rampa(filtro.frequency, abiertoHz(), ahora, 0.35);
      estado.techoSueno = false;
      estado.cerrado = false;
    }
    if (bar === estado.ultimoBar) return;          // un solo gesto por compás
    estado.ultimoBar = bar;

    const fase = faseEn(bar);
    if (!fase) return;
    Object.assign(estado, { barDelGesto: bar, faseDelGesto: fase, segundosPorCompas });   // para la cuenta de viajes

    const esBreak = /^(break|breakdown|bridge)$/.test(fase);
    const faseEnDos = faseEn(bar + 2);
    const vieneDrop = faseEnDos && /^(peak|drop|final)$/.test(faseEnDos) && faseEnDos !== fase;

    // 1) APERTURA ANTICIPADA: mandan los dos compases previos al drop. Va antes que el
    //    cierre para que un break pegado al drop abra en vez de volver a cerrar.
    if (vieneDrop && estado.cerrado) {
      rampa(filtro.frequency, abiertoHz(), ahora, segundosPorCompas * 2);
      estado.cerrado = false;
      estado.programadoHasta = bar + 2;
      estado.ultimaFase = fase;
      return;
    }

    // 2) CIERRE al entrar en el breakdown. Solo al ENTRAR (cambio de fase): si se
    //    reprogramara cada compás, el cancelScheduledValues cortaría su propia rampa y el
    //    barrido sonaría a escalones en vez de a caída continua.
    if (esBreak && !estado.cerrado && fase !== estado.ultimaFase) {
      // CIERRE RÁPIDO (0.6 compases), y no es un detalle: el breakdown más corto que usa el
      // motor dura 2 compases, y la apertura hacia el drop arranca 2 compases antes — o sea
      // que puede empezar en el compás siguiente al cierre. Con una rampa de cierre lenta
      // (1.5 compases, como estaba) la de apertura la cortaba a mitad: el filtro bajaba a
      // medias y volvía a subir. Eso no es un breakdown, es un aleteo. Cerrando rápido, la
      // sección suena efectivamente cerrada y queda sitio para que el barrido de vuelta
      // ocupe todo el camino al drop. (Cazado simulando la máquina de estados sobre una
      // forma de canción real; a oído habría parecido "el filtro no hace nada".)
      rampa(filtro.frequency, frecuenciaDeCierre(genero), ahora, segundosPorCompas * 0.6);
      estado.cerrado = true;
      // +1, no +2: la rampa de cierre acaba dentro de este mismo compás, así que en el
      // siguiente ya se puede reabrir. Con +2, un break que desemboca en outro (sin drop)
      // se quedaba un compás de más con la música tapada — y eso sí se oye.
      estado.programadoHasta = bar + 1;
      estado.ultimaFase = fase;
      if (esBreakDeGoaQueSube(genero) || filtroQueViaja(genero)) estado.inicioDelBreak = bar;
      return;
    }

    // 2a) HOUSE: el filtro que viaja (break que abre desde la mitad, build que sube al pico); y en el club, el viaje de
    //     16-32 compases dentro de intro, groove y pico.
    if ((filtroQueViaja(genero) && viajeDelFiltroDeHouse({ filtro, genero, fase, esBreak, bar, ahora, segundosPorCompas }))
        || viajeDentroDeLaSeccion({ filtro, genero, fase, bar, ahora, segundosPorCompas })) {
      estado.ultimaFase = fase;
      return;
    }

    // 2b) GOA: a mitad del break el filtro empieza a abrirse y llega abierto al hueco.
    if (esBreak && estado.cerrado && esBreakDeGoaQueSube(genero) && Number.isFinite(estado.inicioDelBreak)) {
      const inicioDelHueco = primerCompasTrasLaFase(bar, fase) - COMPASES_DEL_HUECO_GOA;
      const mitad = Math.round((estado.inicioDelBreak + inicioDelHueco) / 2);
      if (bar === mitad && inicioDelHueco - bar >= 2) {
        rampa(filtro.frequency, abiertoHz(), ahora, (inicioDelHueco - bar) * segundosPorCompas);
        estado.cerrado = false;
        estado.programadoHasta = inicioDelHueco;
        estado.inicioDelBreak = null;
      }
    }

    // 3) SALIDA del breakdown sin drop delante (outro, vuelta al groove): reabrir sin prisa.
    if (!esBreak && estado.cerrado && bar > estado.programadoHasta) {
      rampa(filtro.frequency, abiertoHz(), ahora, segundosPorCompas);
      estado.cerrado = false;
    }
    estado.ultimaFase = fase;
  }

  function resetSectionFilterSweep() {
    const filtro = window.musicSweepFilterNode;
    if (filtro && filtro.frequency && window.audioCtx) {
      try {
        filtro.frequency.cancelScheduledValues(window.audioCtx.currentTime);
        filtro.frequency.setValueAtTime(abiertoHz(), window.audioCtx.currentTime);
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
    }
    estado.ultimoBar = -1; estado.programadoHasta = -1; estado.cerrado = false; estado.ultimaFase = null; estado.ultimoHz = null;
    estado.subidaDelBuild = null; estado.inicioDelBreak = null; estado.viajeDeSeccion = null;
  }

  // EL FILTRO QUE VIAJA TIENE UN SOLO DUEÑO (2026-10-24, el usuario: «los tres filtros, unifiquémoslos»). En los
  // electrónicos el corte de una pista lo movían a la vez este barrido (la FORMA: cierra en el break, abre hacia el drop,
  // viaja en house), dos senos lentos anónimos (el de 8 compases por voz, EDM_FILTER_MOVEMENT en trigger-one-shot, y el de
  // 20-50 s por canal, deltaCutoffContinuo) y la ola del filtro de los canales del mixer (continuous-automation). Los tres
  // de relleno subían y bajaban sin saber dónde estaba la canción y le quitaban intención al gesto de la forma. Donde este
  // barrido actúa es el dueño: los senos de relleno se apartan. Se quedan los gestos con intención —la firma de filtro
  // por canción (el gancho), el LFO al tempo de cada familia (el «guau guau») y el desvío del mando (el usuario)—.
  // Knob: window.FILTRO_UN_DUENO = false.
  function esElDuenoDelFiltro(genero) {
    return activo() && window.FILTRO_UN_DUENO !== false && esElectronico(String(genero || '').toLowerCase());
  }
  window.SectionFilterSweep = { esElDuenoDelFiltro, viajes: () => viajes.slice() };

  window.ensureSectionFilterSweep = ensureSectionFilterSweep;
  window.resetSectionFilterSweep = resetSectionFilterSweep;
  window.__sweepDiag = function () {
    const filtro = window.musicSweepFilterNode;
    return {
      hayNodo: !!filtro,
      hz: filtro && filtro.frequency ? Math.round(filtro.frequency.value) : null,
      genero: String((window.state || {}).autoComposerGenre || ''),
      electronico: esElectronico(String((window.state || {}).autoComposerGenre || '')),
      ...estado,
    };
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[SectionFilterSweep] cargado');
})();
