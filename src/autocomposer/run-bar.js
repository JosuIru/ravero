/**
 * AUTO-COMPOSER — Run Bar (Fase 1) · app.js:30727
 * Ciclo principal que se dispara en cada bar con AutoDJ activo.
 * Coordina todas las helpers de apply-* y aplica el profiler/maintenance.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 20 tiradas del ciclo (densificar el riff, el bombo de
  // fusión, armar una transición, reharmonizar, el tempo objetivo) salen del dado del compás de la canción:
  // la canción del enlace ?n= decide lo mismo cada vez. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('run-bar') : Math.random());

  // Constantes de pertenencia reutilizadas CADA compás dentro de runAutoComposerBar.
  // Antes se construían como `new Set([...])` en cada llamada (~4/seg) → GC churn inútil.
  // Module-level = una sola asignación al cargar.
  const PROTAGONIST_TRACKS = new Set(["lead", "melody", "arp", "synth_stab"]);
  const COMBO_LEAD_GENRES = new Set(["jazz", "salsa", "latin", "soul", "bossanova"]);

  // Vigilante del swap de crossfade: id persistente entre compases para no apilar
  // dos intervalos si un segundo crossfade llega antes de que el primero resuelva.
  let genreSwapWatchIntervalId = null;

  // Presupuesto del COMPOSITOR (hilo principal). Medido en campo 07-08: un móvil
  // ahogado daba lt≤5 (hilo principal sano) con ax 400-2400 (hilo de AUDIO roto) →
  // el compositor NO es el cuello en móvil real y recortarlo solo costaba variedad
  // ("le falta composición"). Se restringe únicamente en ULTRALITE (tier 3: el
  // dispositivo no puede con nada) o en el móvil de dev local (semántica original).
  function hasConstrainedPerfBudget() {
    // MODO MÓVIL HONESTO (F3): presupuesto compositor corto (baseActionBudget=1 + ciclos
    // expresivos en compases alternos). GOTCHA: en móvil real el shim DISFRAZA el UA como
    // escritorio → IS_MOBILE_DEVICE es FALSE, así que sin este flag el presupuesto corto no
    // aplicaría salvo ULTRALITE. HONEST_MOBILE_MODE (señal del dispositivo real, a prueba
    // del disfraz) lo activa por sí mismo.
    // RADIO RENDER-AHEAD en ESCRITORIO: presupuesto completo (el render offline no
    // tiene fecha límite y sobra CPU). En MÓVIL REAL, NO: el compositor corre en el
    // hilo principal DENTRO del bucle de render y a más velocidad que el reloj — darle
    // presupuesto completo hundió el render bajo tiempo real (12 cortes en 15 trozos,
    // medido 07-17). La medición "el compositor no es el cuello" era del modo directo.
    if (window.__RADIO_RENDER_OFFLINE === true
        && window.__NGM_REAL_MOBILE !== true
        && !(typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE === true)) return false;
    return window.AUDIO_ENGINE_ULTRALITE === true
      || window.HONEST_MOBILE_MODE === true
      || window.__NGM_REAL_MOBILE === true
      || (typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE === true);
  }

  // ¿Lleva esta voz la cita del tema en la intro, en este compás o en los próximos? (2026-09-10)
  // song-theme publica la ventana en __songThemeRepriseBars con el compás del CLIP, que es el
  // reloj de reproducción (el scheduler dispara con absoluteStep = playbackStepCounter), no el
  // musical de currentBar. Abre TRES compases antes: la voz sale de casi silencio (0,02) y el
  // limitador de la respiración solo la deja subir 9 dB por compás (0,02→0,06→0,17→0,42).
  // Medido con un compás de margen: la cita de gypsyswing sonaba a 0,06-0,08, inaudible.
  // Cuánto de la intro ha sonado (0..1), o null fuera de ella. Mismo cálculo que INTRO_LIBRE:
  // progreso macro de la canción contra el segmento 'intro' del perfil de fases.
  function progresoDentroDeLaIntro() {
    if (String(state.autoComposerMacroPhase || "").toLowerCase() !== "intro") return null;
    const perfil = (typeof window.getAutoComposerMacroPhaseProfile === "function") ? window.getAutoComposerMacroPhaseProfile() : null;
    const segmentoIntro = Array.isArray(perfil) ? perfil.find((fase) => fase && fase.key === "intro") : null;
    const progresoDeCancion = Number(state.autoComposerMacroProgress);
    if (!segmentoIntro || !Number.isFinite(progresoDeCancion)) return null;
    const anchoIntro = Math.max(1e-6, Number(segmentoIntro.end) - Number(segmentoIntro.start));
    return Math.max(0, Math.min(1, (progresoDeCancion - Number(segmentoIntro.start)) / anchoIntro));
  }
  // LA INTRO CRECE HACIA LA CANCIÓN (2026-09-10). Medido con sonda de faders en ambient: la voz
  // más alta bajaba 0,44→0,27 en los primeros compases y ahí se quedaba — la intro partía del
  // nivel del final anterior y se apagaba. Ahora cada voz que suena en la intro sube, a lo largo
  // de ella, el 80 % del camino hasta su nivel de groove: la entrada del groove sigue siendo un
  // paso, pero la intro va hacia él.
  const CRECIMIENTO_DE_LA_INTRO = 0.8;
  const COMPASES_DE_APERTURA_DE_LA_CITA = 3;
  function vozDeLaCitaDeIntro(trackId, fases = ["intro", "gancho-final"], apertura = COMPASES_DE_APERTURA_DE_LA_CITA) {
    if (!Array.isArray(window.__songThemeRepriseBars)) return false;
    const compasSonando = Math.floor((Number(state.playbackStepCounter) || 0) / (window.STEPS || 16));
    const pista = String(trackId || "").toLowerCase();
    // …y la del gancho del final (gesto-de-final.js, 2026-11-03): el solista vuelve aunque el director lo tenga descansando.
    return window.__songThemeRepriseBars.some((ventana) => fases.includes(ventana.fase) && ventana.track === pista
      && compasSonando + apertura >= ventana.desde && compasSonando < ventana.hasta);
  }

  /**
   * Unifica los relojes de la canción (forma, arrangement, wrap) y decide el reroll periódico.
   *
   * Sale de runAutoComposerBar el 2026-09-21: esa función tenía 3.523 líneas en UNA pieza.
   * Tramo sin fugas (nada de lo que declara se usa después) ni `return` propio, comprobado con
   * scripts/refactor/bloques-extraibles.js.
   */
    // AIRE ENTRE CANCIONES (2026-08-26, Salto 3 del plan: "que las canciones TERMINEN —cadencia +
    // silencio—, no se fundan"): medio compás sin ataques tras el cierre, para que respire la cola del
    // acorde final. Solo géneros de FORMA (orquestal/étnico/jazz/banda…): un set de club encadena.
    // EL AIRE VA AL FINAL (2026-11-03, «brusquedades, saltos, parones»): se plantaba en la frontera y
    // callaba los pasos 0-7 del PRIMER compás de la canción nueva, que entraba en el tercer tiempo —un
    // tropezón, no una respiración—. Ahora calla la segunda mitad del ÚLTIMO compás de la saliente
    // (donde el final ya para la percusión, final-de-cancion.js) y la nueva entra en su 1. Esta pasada
    // corre en el paso 15 del penúltimo compás: el último ocupa los pasos +1…+16 del contador.
  // EL ESTILO SIGUIENTE ENTRA EN LA FRONTERA, NO CICLOS DESPUÉS (2026-11-03, el usuario: «cuando
  // encadeno estilos no terminan las canciones»). El salto de la lista se ENCOLABA y el encolado
  // solo se resuelve al cerrar un ciclo (cada autoComposerBars compases, o al vencer el tope de
  // 8): la canción saliente terminaba —ritardando, tacet, aire— y a continuación VOLVÍA A EMPEZAR
  // su intro sin reroll, para que el estilo nuevo la cortara a los 1-16 compases. Se oía como
  // una canción que no acaba y otra que entra a mitad. Aquí el empalme se resuelve en ESTE
  // compás, que es el 0 de la canción nueva. Sin el aviso de redoble (caería sobre el cierre) y
  // sin replantar el reloj otra vez (esta frontera ya lo hizo: el sello manual lo pondría a cero
  // y la intro duraría un compás de más). Si hay una transición en curso y no puede entrar, se
  // devuelve el sello manual y queda la vía de siempre. Lo mismo vale para la ROTACIÓN automática
  // de esta misma frontera (Aleatorio, fusión): ahí la espera llegaba a 31 compases en trance, goa,
  // psy, ambient o minimal, con el género viejo repitiendo intro sin canción nueva.
  function empalmarElPendienteEnLaFronteraDeCancion() {
    if (!state.autoComposerPendingGenre || state.autoComposerPendingGenre === state.autoComposerGenre) return;
    const pendienteEnLaFrontera = state.autoComposerPendingGenre;
    const selloManual = state.autoComposerPendingGenreManual;
    state.autoComposerPendingGenreManual = false;
    state.__genreSwapTelegraphedFor = pendienteEnLaFrontera;
    state.__empalmeEnFronteraDeCancion = true;
    try { resolverCambioDeGeneroPendiente(1, true); } catch (e) { window.RedDeFallos?.avisar(e, 'empalme en la frontera de canción'); }
    state.__empalmeEnFronteraDeCancion = false;
    if (state.autoComposerPendingGenre === pendienteEnLaFrontera) {
      state.autoComposerPendingGenreManual = selloManual;
      state.__genreSwapTelegraphedFor = null;
    }
  }

  function gobernarRelojesDeCancionYReroll(musicalStepCounter) {
    if (typeof window.rerollAutoComposerSongVariation === "function") {
      const songLenRaw = (typeof normalizeAutoComposerSongLengthBars === "function")
        ? Number(normalizeAutoComposerSongLengthBars(state.autoComposerSongLengthBars))
        : NaN;
      // UNIFICACIÓN DE RELOJES (2026-07-10, "las canciones no son emotivas"): el
      // default llevaba tiempo en 32 compases (bajado 64→32 en la era pre-dramaturgia
      // porque "no cambiaba"), pero el RESTO del sistema (forma, arrangement, wrap,
      // resolveAutoComposerLongFormBars) apunta a canciones de 2,6-3,6 MIN (~96-128
      // compases). Resultado medido en vivo: el hook del estribillo se capturaba y
      // reinsertaba bien (8×/canción)… y a los 45 s el reroll lo borraba todo —
      // stream de fragmentos, nada memorable. Con songLength "auto", la frontera de
      // reroll usa AHORA el mismo largo de forma que el resto (longFormBars); la
      // variedad intra-canción la ponen la dramaturgia/secciones, no el borrado de
      // identidad. Manual (número) manda; knob de A/B: window.SONG_BARS_AUTO.
      // Disparo por CRUCE DE CICLO (floor(barsAbs/songBars)) en vez de igualdad
      // exacta (% === 0), que era frágil: barsAbs se resetea en cada transición de
      // género (variation-system.js) y desalineaba el módulo → reroll perdido.
      const songBarsAutoOverride = Number(window.SONG_BARS_AUTO);
      const longFormVivo = Number(state.autoComposerLongFormBars);
      const autoBars = Number.isFinite(songBarsAutoOverride) ? songBarsAutoOverride
        : (Number.isFinite(longFormVivo) && longFormVivo > 0 ? longFormVivo
          : (typeof resolveAutoComposerLongFormBars === "function"
            ? Number(resolveAutoComposerLongFormBars(64, state.autoComposerSongForm, state.bpm)) : 64));
      let songBars = Math.max(24, Math.min((window.resolveAutoComposerLongFormBars?.techoDeCompases?.(state.autoComposerGenre, 128) || 128), Number.isFinite(songLenRaw) ? songLenRaw : (Number.isFinite(autoBars) && autoBars > 0 ? autoBars : 64)));
      // ── RELOJ UNIFICADO (auditoría composición 07-23, "DOS relojes de canción") ─────────
      // Antes: la canción (este reroll) duraba 64-128 compases pero el arco macro daba la vuelta
      // cada ~40 (SHORT_CYCLE) → el arco intro→clímax→despedida se repetía 2-3 veces POR canción
      // (varios picos, varias despedidas, clímax de SONG_SHAPE cayendo sobre un break). Ahora la
      // CANCIÓN ES EL CICLO: songBars = ciclo efectivo publicado por apply-macro-structure (que ya
      // incluye short-cycle, short-songs EDM y el factor calma — por eso aquí NO se re-aplica
      // calma), y la frontera de canción REPLANTA el reloj macro (autoComposerSongStartStep) →
      // un arco COMPLETO por canción, exactamente uno. Longitud manual del usuario: manda en
      // ambos relojes (apply-macro no la capa en unificado).
      const relojUnificado = true;
      const cicloEfectivoVivo = Number(state.autoComposerEffectiveCycleBars);
      // MANUAL = elección REAL del usuario (flag __songLengthUserChosen, plantado por el evento
      // change del select — los escritores por script asignan .value sin evento): el perfil por
      // género y generate-full-song escriben 64/96 en estado Y select al aplicar género (¡una de
      // las causas ORIGINALES de los dos relojes!) → un valor numérico no implica elección.
      if (relojUnificado && !(window.__songLengthUserChosen === true && Number.isFinite(songLenRaw))
          && Number.isFinite(cicloEfectivoVivo) && cicloEfectivoVivo > 0) {
        songBars = Math.max(24, Math.min((window.resolveAutoComposerLongFormBars?.techoDeCompases?.(state.autoComposerGenre, 160) || 160), cicloEfectivoVivo));   // 128 → 160 (10-06): el suelo de canción va en minutos y a 180 BPM pide 144
      } else {
        // RECETAS DE CALMA MÁS CORTAS (oído 07-06: "celta lleva 5 min y no cambia"): un aire/
        // lamento real dura ~2 min. Solo en el camino NO unificado (en el unificado la calma
        // ya viene aplicada dentro del ciclo efectivo). Knob: CALM_SONG_FACTOR.
        const recetaVivaLen = (typeof window.getActiveSongRecipe === "function") ? window.getActiveSongRecipe() : null;
        if (recetaVivaLen && recetaVivaLen.calma === true) {
          const factorCalma = Number.isFinite(Number(window.CALM_SONG_FACTOR))
            ? Math.max(0.3, Math.min(1, Number(window.CALM_SONG_FACTOR))) : 0.6;
          songBars = Math.max(24, Math.round(songBars * factorCalma));
        }
      }
      const barsAbs = Number(state.autoComposerBarsSinceGenreChange) || 0;
      const prevBars = Number(state.__periodicRerollBarsSeen) || 0;
      // Frontera por BASE ABSOLUTA + periodo de la canción ACTIVA (no floor de
      // ciclo): con periodos variables (recetas de calma acortan la canción) el
      // floor heredaba cruces del periodo anterior → danzas que cerraban a 37
      // compases. La base se planta en cada frontera; el periodo es el de la
      // receta que está sonando.
      if (barsAbs < prevBars || !Number.isFinite(state.__songBoundaryBase)) {
        state.__songBoundaryBase = 0;
        // Reloj unificado: un cambio de género resetea barsSinceGenreChange pero el reloj macro
        // seguía contando desde su arranque viejo → el arco podía disparar su ciclo a mitad de la
        // canción nueva. Al replantar la base de canción, replantamos TAMBIÉN el reloj macro.
        if (relojUnificado) state.autoComposerSongStartStep = Math.max(0, musicalStepCounter);
        // Cambio de género a mitad de ritardando/tacet: limpiar los gestos del final (el bpm lo
        // fija la transición del género nuevo; el tacet no debe arrastrarse a la canción nueva).
        if (Number.isFinite(state.__bpmAntesRitardando)) delete state.__bpmAntesRitardando;
        // La respiración es del intérprete de ESTA canción: no se arrastra a la
        // siguiente ni al género nuevo (que fija su propio tempo).
        if (window.TempoQueRespira) window.TempoQueRespira.restaurar(state);
        state.__songFinalTacet = false;
        state.__songSurpriseBar = null;
      }
      state.__periodicRerollBarsSeen = barsAbs;
      if (state.__cancionNuevaPedida && barsAbs > 0) {
        // Canción nueva pedida a mano (cara, ⏭): sin el ritardando de la saliente colgando.
        if (Number.isFinite(state.__bpmAntesRitardando)) {
          state.bpm = state.__bpmAntesRitardando;
          delete state.__bpmAntesRitardando;
        }
        window.FronterasDeCancion.empezarLaCancionPedidaEnEsteCompas(barsAbs, musicalStepCounter, relojUnificado);
      }
      // EL COMPÁS EN CANCIÓN EMPIEZA EN 0 (2026-09-07, sonda de relojes en vivo): barsAbs se
      // incrementa ANTES de llegar aquí (línea ~114), así que en el compás absoluto b vale b+1.
      // Con base 0 la frontera (barEnCancion >= songBars) disparaba en el compás 63 de una
      // canción de 64: la canción sonaba 63 compases, la fase pasaba a intro un compás antes que
      // el ciclo de apply-macro/chord-moment, y la I de la cadencia final (compás 63) la pisaba
      // la intro siguiente — medido en pop y classical: V en el 62, canción nueva en el 63, la I
      // nunca sonaba. Restando 1 el reloj de run-bar cuenta 0..63 como el macro: frontera en el
      // 64, ritardando en 62, tacet en 63 sobre la tónica.
      const barEnCancion = barsAbs - (Number(state.__songBoundaryBase) || 0)
        - (1)
        + Math.max(0, Math.round(Number(state.autoComposerDesplazamientoDeCancion) || 0));   // mando en vivo: el drop adelantado adelanta la canción entera
      // Publicar el reloj de canción EN COMPASES: es el único que avanza compás a compás
      // (el arco macro se recalcula 1×/ciclo, ver el gate de autoComposerBars más abajo).
      // Quien necesite saber "cuánto le queda a la canción" — el gesto de cierre — debe
      // leer esto, NO la fase macro publicada: la fase 'outro' dura menos que el paso de
      // esa rejilla y en la práctica nunca llega a ser la fase vigente.
      state.autoComposerSongBars = songBars;
      state.autoComposerBarEnCancion = barEnCancion;
      // La lista empalma el estilo siguiente justo en la frontera (más abajo): sus samples se piden
      // ocho compases antes para que no nazca mudo.
      if (barsAbs > 0 && barEnCancion === songBars - 8) window.FronterasDeCancion.precargarElEstiloDeLaCancionSiguiente(relojUnificado);
      // ── FINAL COMPUESTO + SORPRESA (auditoría 07-23, Fase 3) ─────────────────────────
      // La canción moría en fade sin gesto. Ahora: RITARDANDO en los 2 últimos compases
      // (−4%/−8%, solo géneros donde es idiomático: banda/acústicos/étnicos — nunca club),
      // TACET de batería en el último compás (la cadencia final V→I de chord-moment respira
      // con el bajo sosteniendo la tónica y la melodía en morendo), y UN STOP-TIME sembrado
      // por canción en la zona 55-75% (la banda calla un compás, el lead canta solo — la
      // sorpresa que un loop nunca da). Knobs: FINAL_COMPUESTO / SONG_SURPRISE.
      const generoDram = String(state.autoComposerGenre || "").toLowerCase();
      // El golpe seco y el fundido no frenan (2026-11-03, gesto-de-final.js): uno corta a tempo y el otro se va.
      const gestoDelRitardando = window.GestoDeFinal ? window.GestoDeFinal.deLaCancion() : null;
      const admiteRitardando = !/^(techno|hardtechno|minimal|gabber|hardcore|industrial|acid|psytrance|goa|dark|house|deephouse|techhouse|trance|edm|drumandbass|dubstep|breakbeat|synthwave|trap|hiphop|drill|reggaeton|ingravidez)$/.test(generoDram)
        && !(gestoDelRitardando && /^(golpe|desvanece)$/.test(gestoDelRitardando.tipo));
      // La canción que eligió el ritardando como gesto frena de verdad (−6/−14 %); las demás, el rit de siempre.
      const frenaDeVerdad = Boolean(gestoDelRitardando && gestoDelRitardando.tipo === 'ritardando');
      if (window.FINAL_COMPUESTO !== false && barsAbs > 0) {
        if (barEnCancion === songBars - 2) {
          if (admiteRitardando && !Number.isFinite(state.__bpmAntesRitardando)) {
            // La respiración se deshace ANTES de guardar el "antes" (2026-09-10). Sin esto el
            // ritardando guardaba el tempo YA inflexionado del compás anterior, y la respiración,
            // al apartarse justo después, restauraba su base ENCIMA del −4%: el cierre frenaba un
            // compás en vez de dos, y la canción siguiente arrancaba con la inflexión (+1-3%).
            if (window.TempoQueRespira) window.TempoQueRespira.restaurar(state);
            state.__bpmAntesRitardando = Number(state.bpm) || 120;
            state.bpm = Math.max(40, Math.round(state.__bpmAntesRitardando * (frenaDeVerdad ? 0.94 : 0.96)));
          }
          state.__songFinalTacet = false;
        } else if (barEnCancion === songBars - 1) {
          if (admiteRitardando && Number.isFinite(state.__bpmAntesRitardando)) {
            state.bpm = Math.max(40, Math.round(state.__bpmAntesRitardando * (frenaDeVerdad ? 0.86 : 0.92)));
          }
          // El tacet es la despedida por defecto: la batería calla y la cadencia final respira.
          // No vale para todos. En flamenco el cierre es lo CONTRARIO — palmas, cajón y guitarra
          // rematan juntos en el "1" y ahí se acaba; callar la percusión justo en ese compás deja
          // la falseta sola frenando, que es el "final raro" que se oía (07-26). Los géneros con
          // remate propio se saltan el tacet y su patrón de cierre (applyFlamencoDrums) manda.
          const generoDelTacet = String(state.autoComposerGenre || '').toLowerCase();
          const tieneRematePropio = generoDelTacet === 'flamenco' && true;
          state.__songFinalTacet = !tieneRematePropio;   // la batería calla: el cierre respira
        } else {
          state.__songFinalTacet = false;
          // RITARDANDO AUTO-REVERSIBLE (2026-07-30, oído: "a veces las canciones se
          // ralentizan en mitad de una canción y queda mal"). El ritardando solo se
          // deshacía en la frontera de canción (barEnCancion >= songBars), y eso da por
          // hecho que songBars no cambia. Sí cambia: el arco macro se recalcula, la receta
          // puede fijar otro largo y el reloj de canción se replanta al cambiar de género o
          // al rerollear. Si songBars CRECE justo después de que el ritardando dispare (en
          // ese momento barEnCancion era songBars−2 con el largo viejo), la frontera nunca
          // llega con ese valor y el tema se queda al −8% durante compases y compases: una
          // ralentización a mitad de canción que nadie deshace.
          // Estar fuera de la zona final es condición suficiente para restaurar: el gesto
          // dura dos compases por definición, así que no puede sobrevivir a salir de ellos.
          // Se restaura igual que en la frontera de canción (unas líneas más abajo): tocando
          // solo state.bpm, que es de donde lee stepDuration. Así el gesto se pone y se quita
          // por la misma vía.
          if (Number.isFinite(state.__bpmAntesRitardando)) {
            state.bpm = state.__bpmAntesRitardando;
            delete state.__bpmAntesRitardando;
          }
        }
      }
      // ── EL TEMPO QUE RESPIRA ────────────────────────────────────────────────
      // Después del ritardando a propósito: el cierre es un gesto más fuerte y
      // tiene la última palabra (el módulo se aparta solo cuando lo detecta).
      // Micro-elasticidad por compás — rubato de frase, acelerando de sesión o
      // empuje de estribillo según el género. Sale por la MISMA vía que el
      // ritardando (state.bpm y nada más), así que es reversible igual.
      // (la cara por movimientos —sanjo— entra ya en su tempo lento: sin esto su primer compás iba al tempo del cuerpo)
      if (window.TempoQueRespira && (barsAbs > 0 || (state.autoComposerSongRecipe && state.autoComposerSongRecipe.movimientos))) {
        window.TempoQueRespira.aplicarAlCompas(state, {
          genero: generoDram,
          fase: state.autoComposerBandSection || state.autoComposerMacroPhase,
          barEnCancion,
          songBars,
        });
      }
      window.CancionPartida?.efectosDelDesenlace(barsAbs);   // aquí se pasa en TODOS los compases; más abajo, solo en los de ciclo
      if (barsAbs > 0 && barEnCancion === songBars - 1) window.FronterasDeCancion.plantarElAireAlFinalDeLaCancion();
      if ((barsAbs > 0) && songBars >= 24) {
        if (!Number.isFinite(state.__songSurpriseBar)) {
          // Sembrado determinista por canción, zona 55-75% (nunca el mismo sitio dos veces).
          const semillaSorpresa = Math.abs(Number(state.autoComposerSongCounter) || 0);
          state.__songSurpriseBar = Math.floor(songBars * (0.55 + ((semillaSorpresa * 7) % 20) / 100));
        }
        state.__songDrumTacet = (barEnCancion === state.__songSurpriseBar);
      } else {
        state.__songDrumTacet = false;
      }
      if (barsAbs > 0 && barEnCancion >= songBars) {
        // La última canción de una sesión con hora acaba aquí: el transporte se para en su final, no en el reloj.
        if (window.PlanDeSesion && typeof window.PlanDeSesion.cerrarEnLaFrontera === 'function') window.PlanDeSesion.cerrarEnLaFrontera();
        // Canción nueva: restaurar el tempo pre-ritardando ANTES del reroll (que puede fijar
        // el suyo por receta) y re-sembrar la sorpresa de la canción entrante.
        if (Number.isFinite(state.__bpmAntesRitardando)) {
          state.bpm = state.__bpmAntesRitardando;
          delete state.__bpmAntesRitardando;
        }
        // Igual que el ritardando: la respiración se deshace ANTES del reroll,
        // para que la canción entrante parta del tempo limpio y no del inflexionado.
        if (window.TempoQueRespira) window.TempoQueRespira.restaurar(state);
        state.__songSurpriseBar = null;
        state.__songFinalTacet = false;
        // (El AIRE ENTRE CANCIONES se planta un compás antes: ver «EL AIRE VA AL FINAL» más arriba.)
        // El compás de la frontera ES el compás 0 de la canción nueva (mismo compás en el que
        // apply-macro replanta su reloj): la base se planta un compás atrás para que el reloj
        // de run-bar y el macro cuenten desde el mismo sitio en la canción siguiente (sonda de
        // relojes 2026-09-07: con base = barsAbs la segunda canción iba un compás por detrás).
        state.__songBoundaryBase = barsAbs - 1;
        state.autoComposerBarEnCancion = 0;
        // ── FRONTERA ÚNICA DE CANCIÓN (reloj unificado) ─────────────────────────────
        // Replantar el reloj macro: la canción nueva arranca su arco intro→…→outro desde
        // AQUÍ (un arco por canción). apply-macro-structure ve elapsed=0 y su frontera de
        // ciclo propia deja de disparar (una sola autoridad). La ROTACIÓN de género (que
        // vivía en esa frontera muerta) se asume aquí con los MISMOS guards.
        if (relojUnificado) {
          state.autoComposerSongStartStep = Math.max(0, musicalStepCounter);
          window.autoComposerLastSongCycleIndex = 0;
        }
        // LISTA DE REPRODUCCIÓN (genre-playlist.js): si hay un setlist activo, la
        // frontera de tema AVANZA al siguiente género en vez de rerollear el
        // mismo. Si el salto encola un cambio de género (devuelve true), NO
        // rerollamos el actual (va a cambiar en la frontera de frase); si no
        // (mismo género, fin sin bucle o lista inactiva), reroll normal.
        let saltoDePlaylist = false;
        if (window.GenrePlaylist && typeof window.GenrePlaylist.advanceAtSongBoundary === "function") {
          try { saltoDePlaylist = window.GenrePlaylist.advanceAtSongBoundary(); } catch (e) { window.RedDeFallos?.avisar(e, 'advanceAtSongBoundary'); }
        }
        let empalmarEnLaFrontera = saltoDePlaylist;
        if (!saltoDePlaylist) {
          // MODO COMBINAR: la frontera de canción NO rerollea aquí — planta el
          // flag que dispara el remix del PAR (shouldRemixAutoDjGenres) más
          // abajo en este mismo compás, y el reroll único corre DESPUÉS del
          // remix con el par nuevo. Rerollear aquí con el primario SALIENTE y
          // remixear justo después era doble trabajo con el género equivocado.
          const selectorGenero = document.getElementById("autoComposerGenre");
          if (selectorGenero && selectorGenero.value === "mixed") {
            state.__autoDjMixedSongBoundary = true;
          } else {
            // ROTACIÓN de género (reloj unificado): vivía en la frontera de ciclo de
            // apply-macro-structure, que con el replante ya no dispara — se asume aquí con
            // los MISMOS guards (sin lock manual, sin banda, sin géneros no-rotantes). Si
            // rota, la transición trae material fresco y NO rerollamos encima.
            let rotacionEncolada = false;
            // FUSIÓN elige otro cruce en cada canción (director-de-fusion.js): si cambia la base,
            // entra por este mismo carril (pendiente + precarga) y no se rerollea aquí.
            if (window.DirectorDeFusion && window.DirectorDeFusion.sigueEnLaCancionSiguiente()) {
              rotacionEncolada = window.DirectorDeFusion.alEmpezarCancion();
            } else if (relojUnificado && window.FronterasDeCancion.laRotacionPuedeCambiarDeGenero()) {
              // Elegido ocho compases antes (ver la precarga de arriba), si sigue valiendo.
              const preelegido = state.__rotacionPreelegida;
              const generoSiguiente = (preelegido && preelegido.desde === state.autoComposerGenre && preelegido.genero)
                ? preelegido.genero
                : window.pickNextAutoComposerGenre(state.autoComposerGenre);
              if (generoSiguiente && generoSiguiente !== state.autoComposerGenre) {
                state.autoComposerPendingGenre = generoSiguiente;
                // Precarga anticipada de sus bancos (ver precargarBancosDelGeneroPendiente):
                // el margen hasta la frontera de frase es lo único que evita que el género
                // entrante suene mudo mientras se descargan sus samples.
                if (typeof window.precargarBancosDelGeneroPendiente === "function") {
                  window.precargarBancosDelGeneroPendiente(generoSiguiente);
                }
                state.autoComposerPendingGenreManual = false; // rotación automática: sin tope de espera
                rotacionEncolada = true;
              }
            }
            empalmarEnLaFrontera = rotacionEncolada;
            // SIN ROTACIÓN, el timón invita a un alma (Timon.alEmpezarCancionSinRotacion): antes del reroll,
            // que es quien lee la escala del alma. Si rota, el alma del timón se va con el género viejo.
            // Con la LISTA sonando nadie invita almas: el timón metía un género de fuera de la lista
            // como secundario en cada frontera en la que la lista repetía estilo (2026-11-03, «se meten
            // géneros que no están en la lista»). El 🎨 de la radio tampoco.
            const laListaManda = state.autoComposerPlaylistActive === true;
            try {
              if (rotacionEncolada || laListaManda) window.Timon?.retirarAlma?.();
              // El 🎨 de la radio (mezcla-de-la-radio.js) pone su alma; si no la pone, la invita el timón.
              else if (!window.MezclaDeLaRadio?.alEmpezarCancion()) window.Timon?.alEmpezarCancionSinRotacion?.();
            } catch (e) { window.RedDeFallos?.avisar(e, 'Timon: alma de la canción'); }
            if (!rotacionEncolada) {
              try { window.rerollAutoComposerSongVariation(state.autoComposerGenre); } catch (e) { window.RedDeFallos?.avisar(e, 'rerollAutoComposerSongVariation'); }
            }
          }
        }
        if (empalmarEnLaFrontera) empalmarElPendienteEnLaFronteraDeCancion();
        state.__rotacionPreelegida = null;
      }
      // FORMA DE CANCIÓN (song-shape.js): posición DENTRO de la canción activa
      // (base+periodo, coherente con el reroll) para el arco global
      // (clímax final + despedida). Si PERIODIC_REROLL está apagado este bloque
      // no corre → sin posición → los triggers quedan en 1.0.
      if (typeof window.updateSongShapePosition === "function") {
        window.updateSongShapePosition(barEnCancion, songBars);
      }
    }
  }

  /**
   * Crossfader real al 100 %, género secundario y transición en curso.
   *
   * Sale de runAutoComposerBar el 2026-09-21: esa función tenía 3.523 líneas en UNA pieza.
   * Tramo sin fugas (nada de lo que declara se usa después) ni `return` propio, comprobado con
   * scripts/refactor/bloques-extraibles.js.
   */
  function resolverMezclaDeGenerosEnCurso() {
    const genreTransitionEnCurso = !!(window.GenreTransition
      && typeof window.GenreTransition.isInProgress === "function"
      && window.GenreTransition.isInProgress());
    if (state.autoComposerSecondaryGenre && state.autoComposerSecondaryGenre !== "none"
        && Number(state.autoComposerGenreBlend) >= 0.98
        && !genreTransitionEnCurso
        && typeof window.transitionToNewGenre === "function") {
      // Selector y setter con el NOMBRE VIRTUAL («taller» enciende su modo al entrar; el viejo primario Taller vuelve
      // al alma como la nave); las comparaciones con el estado, con el TRONCO que el estado guarda (2026-11-05).
      const crossfadeTarget = window.SegundoGenero.aLaVista(state);
      const troncoDelDestino = String(state.autoComposerSecondaryGenre);
      const crossfadePrevious = window.SegundoGenero.primarioConSuNombre(state) || "none";
      // 1) Cambiar el PRIMARIO por la VÍA DEL SELECT (su handler hace la transición DJ
      //    y re-ancla el manual-lock al género nuevo): llamando transitionToNewGenre
      //    directo el lock seguía apuntando al primario viejo y REVERTÍA la transición.
      state.autoComposerGenreBlend = 0; // antes del change: que la transición no re-dispare el crossfade
      const crossfadeSelect = document.getElementById("autoComposerGenre");
      if (crossfadeSelect && [...crossfadeSelect.options].some((o) => o.value === crossfadeTarget)) {
        crossfadeSelect.value = crossfadeTarget;
        crossfadeSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
      // Cinturón por si el listener del select murió (re-montaje de paneles).
      // OJO (auditoría 07-29): con GENRE_SWITCH_DJ el handler del select ENCOLA el
      // cambio (pendingGenre) y deja el género vivo en el saliente, así que
      // "genre !== target" era SIEMPRE verdad y el cinturón disparaba un swap
      // inmediato sin dip que pisaba la vía encolada — justo lo contrario del
      // toast "Mezclando en la próxima frase". Solo actúa si el cambio no quedó
      // NI aplicado NI encolado. Y si actúa, ancla el lock al DESTINO por el
      // setter canónico: transitionToNewGenre no toca el lock, y con el lock
      // apuntando al género viejo la siguiente frontera REVERTÍA el crossfade.
      // Y SE RESPETA QUE LA ROTACIÓN SE POSPONGA: transitionToNewGenre devuelve false sin
      // hacer nada si hay una transición en curso (su propio gate). Antes se descartaba ese
      // valor y el setter de abajo metía el género destino EN SECO igualmente — o sea, el
      // "doble swap sin máscara" que los otros dos gates de este mismo archivo existen para
      // impedir, colándose por este carril. Solo se ancla el lock si el cambio ocurrió.
      const cambioYaEncolado = state.autoComposerPendingGenre === troncoDelDestino;
      if (state.autoComposerGenre !== troncoDelDestino && !cambioYaEncolado) {
        if (window.transitionToNewGenre(troncoDelDestino) !== false) {
          window.setAutoComposerGenre(crossfadeTarget, { mode: "system", lock: true });
        }
      }
      // 2) INTERCAMBIO, no disolución — DIFERIDO hasta que la transición DJ termine
      //    (su limpieza final pone secundario='none' y pisaba el swap síncrono): el
      //    viejo primario queda como SECUNDARIO con el slider a 0 → la pareja de
      //    mezcla NO se pierde y el crossfader es bidireccional.
      const aplicarSwap = () => {
        window.SegundoGenero.fijar(state, crossfadePrevious);
        state.autoComposerGenreBlend = 0;
        for (const [selId, val] of [["autoComposerSecondaryGenre", crossfadePrevious], ["autoDjSecondaryGenreUnified", crossfadePrevious],
          ["autoComposerGenreBlend", "0"], ["autoDjBlendUnified", "0"]]) {
          const el = document.getElementById(selId);
          if (!el) continue;
          el.value = val;
          // Si el select aún tiene la lista estática corta y no contiene el género,
          // añadir la opción al vuelo para que la UI refleje el estado.
          if (el.tagName === "SELECT" && el.value !== val) {
            const opt = document.createElement("option");
            opt.value = val;
            opt.textContent = "+ " + val.charAt(0).toUpperCase() + val.slice(1);
            el.appendChild(opt);
            el.value = val;
          }
        }
      };
      let swapIntentos = 0;
      // Un solo vigilante a la vez: si quedó uno vivo de un crossfade anterior,
      // sustituirlo (su aplicarSwap ya es obsoleto — este trae el target nuevo).
      if (genreSwapWatchIntervalId !== null) clearInterval(genreSwapWatchIntervalId);
      genreSwapWatchIntervalId = setInterval(() => {
        swapIntentos += 1;
        const enCurso = !!(window.GenreTransition
          && typeof window.GenreTransition.isInProgress === "function"
          && window.GenreTransition.isInProgress());
        if (enCurso && swapIntentos < 30) return;
        clearInterval(genreSwapWatchIntervalId);
        genreSwapWatchIntervalId = null;
        aplicarSwap();
      }, 700);
      if (typeof showToast === "function") {
        showToast(`🎚️ Crossfade → ${crossfadeTarget.toUpperCase()} (mezcla lista de vuelta: + ${crossfadePrevious})`, { severity: "ok", duration: 2600 });
      }
    }

    const variationCheck = shouldRunAutoDjVariation();
    if (variationCheck.should) {
      applyAutoComposerVariation(variationCheck.rate);
      // Re-aplicar blend si está activo
      if (state.autoComposerSecondaryGenre !== "none" && state.autoComposerGenreBlend > 0) {
        applyBlendedGenreSettings();
      }
    }
  }

  /**
   * Una pasada por compás a las capas de ambiente y efecto por género: rumble, cinta, espacio,\n   * ingravidez, drone, tanpura, granular, convolución, industrial, sci-fi, coro ritual, theremin.
   *
   * Sale de runAutoComposerBar el 2026-09-21: esa función tenía 3.523 líneas en UNA pieza.
   * Tramo sin fugas (nada de lo que declara se usa después) ni `return` propio, comprobado con
   * scripts/refactor/bloques-extraibles.js.
   */
  function tickDeCapasDeAmbientePorCompas(currentBar) {
    if (typeof setRumbleForGenre === "function") setRumbleForGenre();
    // CINTA lofi/chillout: inserta/activa TapeEmulation (wow/flutter+hiss) por género.
    if (typeof setTapeForGenre === "function") setTapeForGenre();
    // ESPACIO: ping-pong delay sincronizado al tempo + autopan por rol (por género).
    if (typeof setSpaceMotionForBar === "function") setSpaceMotionForBar();
    // VIAJE de ingravidez (Tierra ancestral ↔ confines del universo): debe correr
    // ANTES que drone/reverb/psicoactiva, que leen su fase para moverse al unísono.
    if (typeof setIngravidezJourneyForBar === "function") setIngravidezJourneyForBar();
    // DRONE grave (suelo de ingravidez afinado a la tónica de la canción).
    if (typeof setDroneForBar === "function" && window.OrbitaVacio?.yaEntra?.("dron") !== false) setDroneForBar();   // órbita la escalona (orbita-paisajes.js)
    // CAMA DE SUEÑO: el pedal continuo en registro audible que une el colchón (solo sueño).
    if (window.CamaDeSueno) window.CamaDeSueno.paraElCompas();
    // TANPURA (frente 4, 2026-09-09): la referencia tonal de indio y asian dub, cuatro cuerdas
    // por modelo físico que se repulsan solas. Misma cadencia que el drone: por compás, decide
    // ella si toca encenderse, reafinarse o callar. Ver src/audio/cuerda-fisica.js.
    if (window.CuerdaFisica && typeof window.CuerdaFisica.setTanpuraForBar === "function") {
      try { window.CuerdaFisica.setTanpuraForBar(); } catch (e) { window.RedDeFallos?.avisar(e, "setTanpuraForBar"); }
    }
    // ARTICULACIÓN POR SECCIÓN (2026-09-09): pizzicato en el verso, trémolo en la subida,
    // sordina en el break, staccato en los golpes de metal — usando los bancos de técnica que
    // YA estaban grabados y que nadie conmutaba. Solo cambia si el banco está cacheado y es de
    // la misma familia. Ver src/autodj/articulacion-por-seccion.js.
    if (window.ArticulacionPorSeccion && typeof window.ArticulacionPorSeccion.aplicar === "function") {
      try { window.ArticulacionPorSeccion.aplicar(); } catch (e) { window.RedDeFallos?.avisar(e, "articulacionPorSeccion"); }
    }
    // COLCHÓN GRANULAR (frente 6, 2026-09-09): la nube de granos del banco cargado en cine,
    // ingravidez, ambient, newage, palimpsesto y orquestal. Como el drone: por compás, y ella
    // decide si le toca sonar. Ver src/audio/granular.js.
    if (window.Granular && typeof window.Granular.setGranularForBar === "function") {
      try { window.Granular.setGranularForBar(); } catch (e) { window.RedDeFallos?.avisar(e, "setGranularForBar"); }
    }
    // ESPACIO REAL: reverb de convolución con IR grabado (catedral) para ingravidez.
    if (typeof setConvolutionReverbForBar === "function") setConvolutionReverbForBar();
    window.PlateDeHouse?.actualizarPorCompas();
    window.BajoConMedios?.actualizarPorCompas();
    window.EcoDeClub?.actualizarPorCompas();
    window.BarroDelMaster?.actualizarPorCompas();
    window.RhodesDeHouse?.actualizarPorCompas();
    window.CoroDeMaquina?.actualizarPorCompas();
    window.AltavozYPhaser?.actualizarPorCompas();
    window.PlacaDeEstudio?.actualizarPorCompas();
    // TEXTURA INDUSTRIAL: capa SINTÉTICA (hum de máquina + estática, estaba SIN cablear) +
    // BED de SAMPLES reales (rumbles graves). Ambas se autorregulan por género (no-op
    // fuera de industrial/dark/hardtechno/...). Es el "ambiente de fábrica" oscuro.
    if (typeof ensureIndustrialTexture === "function") ensureIndustrialTexture(currentBar);
    if (typeof updateIndustrialRumbleBed === "function") updateIndustrialRumbleBed();
    // SCI-FI / CIBERNÉTICO: gestos procedurales (data-blips, radar, comms, zaps) por
    // compás en géneros espaciales/rave. No-op fuera de su lista. Esporádico por diseño.
    if (typeof ensureCyberFxLayer === "function" && window.OrbitaVacio?.yaEntra?.("cyber") !== false) ensureCyberFxLayer(currentBar);
    // DRONE de gaita (celta): bordón continuo bajo el chanter. No-op fuera de tonadas de gaita.
    if (typeof updateGaitaDrone === "function") updateGaitaDrone();
    // CORO RITUAL de órbita: coro espectral (tónica+quinta) + oleada épica de 16
    // compases (riser → bloom → voz lágrima). No-op fuera del modo órbita; DEBE
    // correr antes que applyOrbitaDrums (los hats leen window.orbitaWave).
    if (typeof updateOrbitaRitualForBar === "function" && window.OrbitaVacio?.yaEntra?.("ritual") !== false) updateOrbitaRitualForBar();
    // Precarga eager de la percusión celta (bodhrán/pandeireta/txalaparta) para que no caiga
    // al synth por no estar cacheada. Idempotente; no-op fuera de celta.
    if (typeof prewarmCelticPercussion === "function") prewarmCelticPercussion();

    // THEREMIN del AutoDJ — tick directo por compás: su modulación melódica (escala,
    // dirección, vibrato, filtro) dependía de los eventos AUTODJ_TICK del hub, que
    // nunca llegan → quedaba clavado en un pitido plano sin variación de tono. El
    // tick fuerza el modo autoDj, lo afina a la escala/tónica de la canción (vía
    // getLiveScaleDegrees dentro del subsistema) y acota su nivel a capa de color.
    // EN RADIO, NO (2026-08-01, "el theremin sigue sonando aunque pare la radio"): la
    // radio suena desde buffers PRE-RENDERIZADOS, pero este tick programa el oscilador
    // VIVO de window.audioCtx → theremin en directo ENCIMA de la radio (doble motor), y
    // si un render en vuelo tickea tras pararRadio, re-programa la envolvente DESPUÉS
    // del silenciado — el patrón re-programador/clamp que resucita silencios.
    if (typeof window.autoDjThereminTick === "function"
        && window.__RADIO_RENDER_OFFLINE !== true) {
      window.autoDjThereminTick(currentBar, (currentBar % 4) * 4);
    }
  }

  /**
   * La ventana de despedida — el último ~12 % de la canción — y su gesto de cierre.
   *
   * Sale de runAutoComposerBar el 2026-09-21: esa función tenía 3.523 líneas en UNA pieza.
   * Tramo sin fugas (nada de lo que declara se usa después) ni `return` propio, comprobado con
   * scripts/refactor/bloques-extraibles.js.
   */
  function aplicarGestoDeCierreDeCancion() {
    const compasesDeCancion = Number(state.autoComposerSongBars);
      const compasEnCancion = Number(state.autoComposerBarEnCancion);
      const compasesRestantes = compasesDeCancion - compasEnCancion;
      // Ventana de despedida: el último ~12% de la canción, entre 3 y 8 compases.
      const compasesDeDespedida = Number.isFinite(compasesDeCancion) && compasesDeCancion > 8
        ? Math.max(3, Math.min(8, Math.round(compasesDeCancion * 0.12))) : 0;
      // El compás del cierre (restantes = 0) va DENTRO de la ventana: es el más apagado de
      // todos. Dejarlo fuera restauraba la energía justo en el último compás — la despedida
      // se deshacía en el golpe final, que es exactamente el corte seco que se quería quitar.
      if (compasesDeDespedida && Number.isFinite(compasEnCancion)
          && compasesRestantes >= 0 && compasesRestantes <= compasesDeDespedida) {
        // Morendo NO acumulativo: se fija sobre la energía con la que ENTRÓ la despedida, así
        // el gesto es el mismo aunque apply-macro-structure reescriba la energía a mitad de la
        // ventana (corre en su propia rejilla y pisaría un decaimiento multiplicativo).
        if (!Number.isFinite(state.__energiaAntesDeLaDespedida)) {
          state.__energiaAntesDeLaDespedida = Number(state.autoComposerEnergy) || 0.5;
          state.__intensidadAntesDeLaDespedida = Number(state.autoComposerIntensity) || 0.5;
        }
        const avanceDespedida = compasesDeDespedida > 1
          ? Math.min(1, (compasesDeDespedida - compasesRestantes) / (compasesDeDespedida - 1)) : 1;
        const morendo = 1 - avanceDespedida * 0.55;   // se apaga ~55% hacia el borde del reroll
        state.autoComposerEnergy = Math.max(0.18, state.__energiaAntesDeLaDespedida * morendo);
        state.autoComposerIntensity = Math.max(0.16, state.__intensidadAntesDeLaDespedida * morendo);
        // La PEGADA también se retira: energía/intensidad mueven densidad y niveles, pero sin
        // bajar la velocity el último compás sigue golpeando igual de fuerte que el clímax.
        state.__despedidaVelMul = 1 - avanceDespedida * 0.5;
        // CIERRE IDIOMÁTICO (07-26, "el final de las canciones, la despedida, queda raro"): hay
        // géneros que NO se despiden desvaneciéndose. Un palo flamenco se REMATA — la llamada y
        // el golpe seco en el "1", todos a una — y un fundido ahí suena a fader bajado a mitad
        // de la falseta. La canción sigue decreciendo (la energía baja igual: el morendo de
        // arriba se mantiene), pero el ÚLTIMO compás recupera la pegada para que el remate
        // GOLPEE. El patrón del remate lo escribe applyFlamencoDrums.
        const generoDelCierre = String(state.autoComposerGenre || '').toLowerCase();
        if (generoDelCierre === 'flamenco' && compasesRestantes === 0) {
          state.__despedidaVelMul = 1.06;
        }
        // ── REPERTORIO DE FINALES (plan 08-26 punto 3): cada familia se despide en su
        // idioma, encima del morendo genérico.
        // EL GESTO LO ELIGE LA CANCIÓN (2026-11-03, gesto-de-final.js): antes era una regex por género y
        // todas las canciones de un género se despedían igual; ahora cada una elige entre los gestos de su idioma.
        const gestoDelCierre = window.GestoDeFinal ? window.GestoDeFinal.deLaCancion() : null;
        const tipoDelCierre = gestoDelCierre ? gestoDelCierre.tipo : '';
        if (tipoDelCierre === 'ritardando') {
            state.__ritardandoMul = 1 - avanceDespedida * 0.14;   // hasta −14% en el borde
          }
          // FUNDIDO: la canción de radio se va sin frenar ni golpear — más hondo que el morendo de todas.
          if (tipoDelCierre === 'desvanece') {
            state.autoComposerEnergy = Math.max(0.12, state.__energiaAntesDeLaDespedida * (1 - avanceDespedida * 0.8));
            state.autoComposerIntensity = Math.max(0.1, state.__intensidadAntesDeLaDespedida * (1 - avanceDespedida * 0.8));
            state.__despedidaVelMul = 1 - avanceDespedida * 0.7;
          }
          // CORTE SECO: la banda no se desvanece — toca a tope HASTA el
          // último golpe y luego nada (el aire entre canciones pone el silencio).
          if (tipoDelCierre === 'golpe') {
            state.autoComposerEnergy = state.__energiaAntesDeLaDespedida;
            state.autoComposerIntensity = state.__intensidadAntesDeLaDespedida;
            state.__despedidaVelMul = compasesRestantes === 0 ? 1.06 : 1.0;
          }
          // ECO DUB: el último compás lanza la cola entera al delay y el eco se queda
          // sonando mientras la banda se va — el adiós del sound system.
          const esDubFinal = tipoDelCierre === 'eco'
            || (generoDelCierre === 'fusion' && /^(trip|dublento)$/.test(String(state.autoComposerSongRecipe?.subgenre || '').toLowerCase()));
          if (esDubFinal && compasesRestantes === 0 && !state.__ecoFinalHecho) {
            state.__ecoFinalHecho = true;
            const wetFinal = window.delayWet;
            if (wetFinal && wetFinal.gain && typeof audioCtx !== 'undefined' && audioCtx) {
              try {
                const baseFinal = Number(wetFinal.gain.value) || 0.15;
                const ahora = window.RejillaDelCompas ? window.RejillaDelCompas.instante(audioCtx) : audioCtx.currentTime;
                wetFinal.gain.setValueAtTime(baseFinal, ahora);
                wetFinal.gain.linearRampToValueAtTime(Math.min(0.6, Math.max(baseFinal * 3, 0.35)), ahora + 0.1);
                wetFinal.gain.setTargetAtTime(baseFinal, ahora + 3.5, 0.8);
              } catch (e) { window.RedDeFallos?.avisar(e, "el gesto nunca rompe el compás"); }
            }
          }
      } else {
        // Al salir de la ventana (canción nueva) hay que DEVOLVER la energía: apply-macro no la
        // reescribe hasta su próxima frontera de ciclo — hasta 15 compases después en géneros de
        // ciclo largo — y la canción entrante arrancaría con la energía del morendo, mustia.
        state.__ritardandoMul = 1;
        state.__ecoFinalHecho = false;
        if (Number.isFinite(state.__energiaAntesDeLaDespedida)) {
          state.autoComposerEnergy = state.__energiaAntesDeLaDespedida;
          state.autoComposerIntensity = Number.isFinite(state.__intensidadAntesDeLaDespedida)
            ? state.__intensidadAntesDeLaDespedida : state.autoComposerIntensity;
        }
        delete state.__energiaAntesDeLaDespedida;
        delete state.__intensidadAntesDeLaDespedida;
        state.__despedidaVelMul = 1;
      }
  }

  /**
   * Macroestructura por compás, fills de sección, rampa del build y gestos hipnóticos.
   *
   * Sale de runAutoComposerBar el 2026-09-21: esa función tenía 3.523 líneas en UNA pieza.
   * Tramo sin fugas (nada de lo que declara se usa después) ni `return` propio, comprobado con
   * scripts/refactor/bloques-extraibles.js.
   */
  function aplicarMacroEstructuraYFillsDelCompas(mobilePlayWarmupActive, currentBar) {
    if (state.autoComposerBarCounter < state.autoComposerBars) {
      applyAutoComposerMacroStructure({
        startupWarmupActive: (window.__RADIO_RENDER_OFFLINE === true) ? false : (autoComposerStartupCyclesLeft > 0 || mobilePlayWarmupActive),
        isPhraseBoundary: false,
        soloArco: true,
      });
    }
    // SECTION_FILLS POR COMPÁS (2026-08-13, F7-B "los fills no llegan"). El bloque
    // original vive tras el return de ciclo de aquí abajo → solo se evaluaba 1 vez
    // cada autoComposerBars compases, y "¿el compás SIGUIENTE cambia de fase?" casi
    // nunca coincidía con ese único compás: medido en vivo, 0 fills en 2 min de rock
    // con 7 cambios de fase (su comentario dice "compás", su ejecución era "ciclo").
    // Aquí corre CADA compás: el redoble anuncia la frontera de verdad. La marca
    // __ultimoSectionFillBar evita doblar con la pasada de ciclo (que se conserva
    // como red). Knob compartido: window.SECTION_FILLS.
    // ── EL FINAL DE LA CANCIÓN ─────────────────────────────────────────────────────
    // En el último compás: golpe del grupo entero en el 1, la percusión para a partir del
    // paso 12 y las voces que sostienen hacen la cola. Ver final-de-cancion.js.
    if (typeof window.avanzarFinalDeCancion === 'function' && window.avanzarFinalDeCancion()) {
      try {
        // En el 1 del compás que viene (run-bar va por delante del reloj del audio): sin hora,
        // el golpe caía 0,15-0,45 s antes del tiempo fuerte en el que pega el resto del grupo.
        const pasoProgramado = Number(window.__ultimoPasoProgramadoEn);
        const primerTiempo = (Number.isFinite(pasoProgramado) && pasoProgramado > 0)
          ? pasoProgramado + (60 / Math.max(40, Number(state.bpm) || 120)) / 4 : undefined;
        if (typeof window.triggerEdmImpact === 'function') window.triggerEdmImpact(primerTiempo);
        if (typeof window.applyAutoComposerGenreDrumFill === 'function') {
          window.applyAutoComposerGenreDrumFill(state.autoComposerGenre,
            Number(state.autoComposerIntensity) || 0.7, true,
            { energy: 'drop', transitionStage: 1, force: true });
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "el final nunca puede romper el encadenado"); }
    }
    // ── LA INTRO APOTEÓSICA ────────────────────────────────────────────────────────
    // Corre una vez por compás mientras dure (2 compases por defecto) y se apaga sola.
    // El impacto del final es la entrada de las voces: ver intro-apoteosica.js.
    if (typeof window.avanzarIntroApoteosica === 'function' && state.__pasadaDelCompasCero !== true) {
      const entraTodo = window.avanzarIntroApoteosica(currentBar, Number(state.bpm) || Number(state.autoComposerBpm) || 120);
      if (entraTodo && typeof window.applyAutoComposerGenreDrumFill === 'function') {
        // Un crash en el downbeat de la entrada: el impacto sintetizado da el golpe grave,
        // el fill de batería le pone el brillo.
        try {
          window.applyAutoComposerGenreDrumFill(state.autoComposerGenre,
            Number(state.autoComposerIntensity) || 0.7, true,
            { energy: 'drop', transitionStage: 1, force: true });
        } catch (e) { window.RedDeFallos?.avisar(e, "la intro nunca puede romper el arranque"); }
      }
    }
    // ── EL CORTE ANTES DEL DROP ────────────────────────────────────────────────────
    // (2026-08-30, "que la música sorprenda, te haga volverte loco bailando").
    // El recurso más viejo y más eficaz que existe: quitar TODO el sonido una fracción de
    // compás justo antes de que entre la sección fuerte. El oído da por hecho que la
    // música sigue, se le retira el suelo, y cuando vuelve el drop pega el doble sin subir
    // ni un decibelio. El sistema tenía toda la maquinaria de secciones y este momento no
    // existía en ninguna parte.
    //
    // La bandera se reescribe en CADA compás (true o false, nunca se omite): así no puede
    // quedarse pegada y dejar un silencio permanente, que es la avería que convertiría
    // esto en un desastre. La lee triggerArrangementTrackStep, que es por donde pasan
    // todos los disparos. Es lógica de COMPÁS, no de reloj de pared: funciona igual en el
    // directo y en el render de la radio (los timers de pared no valen ahí).
    //        window.CORTE_PASOS (def 2 = una corchea) cuánto dura el silencio.
    if (typeof window.getAutoComposerPhaseAtBar === "function") {
      const faseAquiCorte = window.getAutoComposerPhaseAtBar(currentBar);
      const faseSigCorte = window.getAutoComposerPhaseAtBar(currentBar + 1);
      const claveAquiCorte = faseAquiCorte && faseAquiCorte.key;
      const claveSigCorte = faseSigCorte && faseSigCorte.key;
      // En los géneros de la baraja del club el corte solo cae si la carta de la canción lo pide
      // (baraja-de-sorpresas.js: un silencio en todos los drops de todas las canciones era la fórmula).
      const huecoDeLaCarta = window.BarajaDeSorpresas?.huecoEnCadaDrop?.();
      window.__corteAntesDelDrop = Boolean(
        (huecoDeLaCarta !== false)
        && claveAquiCorte && claveSigCorte
        && claveAquiCorte !== claveSigCorte
        // Solo hacia la sección FUERTE: cortar antes de un break o un verso no es un
        // efecto, es un fallo de audio. El silencio solo significa algo si lo que viene
        // detrás es más grande que lo que había.
        && /^(drop|peak)$/.test(String(claveSigCorte)));
      // EL EVENTO ÚNICO DE LA CANCIÓN (evento-unico.js): una vez por canción, en la
      // entrada de su sección más alta, el corte se convierte en algo más grande — un
      // compás entero de vacío, la voz que se queda sola o una doble parada. Va sobre el
      // MISMO gate que el corte, así que si se arma manda él (es el momento importante).
      window.__gateDelEventoUnico = null;
      if (typeof window.armarEventoUnico === "function") {
        const eventoArmado = window.armarEventoUnico(claveAquiCorte, claveSigCorte);
        if (eventoArmado && typeof window.gateDelEventoUnico === "function") {
          window.__gateDelEventoUnico = window.gateDelEventoUnico(eventoArmado.variante, window.STEPS || 16);
        }
      }
      // EL FALSO DROP (carta amago/falso-drop de la baraja del club): la primera llegada fuerte de la
      // canción entra SIN bombo ni bajo durante un compás —arriba todo está, abajo no hay suelo— y el
      // segundo compás revienta. Se arma una vez por canción y la bandera se reescribe cada compás,
      // como la del corte, para que no pueda quedarse pegada. La lee el bucle de pistas de schedule-note.
      window.__falsoDropEnEsteCompas = false;
      const cartaDelFalsoDrop = window.BarajaDeSorpresas?.cartaDeClub?.();
      if (cartaDelFalsoDrop && cartaDelFalsoDrop.nombre === 'falso-drop') {
        const faseAnteriorFalso = window.getAutoComposerPhaseAtBar(currentBar - 1);
        const claveAnteriorFalso = faseAnteriorFalso && faseAnteriorFalso.key;
        const contadorFalso = Number(state.autoComposerSongCounter) || 0;
        if (claveAquiCorte && claveAnteriorFalso && claveAquiCorte !== claveAnteriorFalso
            && /^(drop|peak)$/.test(String(claveAquiCorte)) && state.__falsoDropDeLaCancion !== contadorFalso) {
          state.__falsoDropDeLaCancion = contadorFalso;
          window.__falsoDropEnEsteCompas = true;
        }
      }
    } else {
      window.__corteAntesDelDrop = false;
      window.__gateDelEventoUnico = null;
      window.__falsoDropEnEsteCompas = false;
    }
    // LA RAMPA DEL BUILD (rampa-de-build.js): la subida sube — velocidad creciente de la
    // percusión de arriba, charles que subdivide en el último tercio y redoble en el compás
    // de cierre; y el primer compás del drop entra acentuado. Va ANTES de los gestos
    // hipnóticos para que el "bombo fuera" y el tartamudeo puedan pisarla si les toca.
    if (window.RampaDeBuild && typeof window.RampaDeBuild.aplicarRampaDeBuild === "function") {
      try { window.RampaDeBuild.aplicarRampaDeBuild(currentBar); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarRampaDeBuild'); }
    }
    // GESTOS DE LA FAMILIA HIPNÓTICA (gestos-hipnoticos.js): bombo fuera, redoble,
    // tartamudeo. Publica state.__gestoHipnotico para el bucle de pistas de schedule-note.
    if (window.GestosHipnoticos && typeof window.GestosHipnoticos.armarCompas === "function") {
      try { window.GestosHipnoticos.armarCompas(currentBar); } catch (e) { window.RedDeFallos?.avisar(e, 'armarCompas'); }
    }
    // LOS DUROS QUE RESPIRAN (duros-que-respiran.js): el filtro del bajo, el charles abierto y la reverb de la palmada siguen la fase.
    try { window.DurosQueRespiran?.aplicarCompas(currentBar); } catch (e) { window.RedDeFallos?.avisar(e, 'DurosQueRespiran'); }
    // LA CARTA DE LA SUBIDA DE LOS DUROS (baraja-de-builds.js): redoble, bombo que se aprieta, vaciado o ruido. Después de la
    // rampa, para que la carta mande en la rejilla del compás.
    try { window.BarajaDeBuilds?.aplicarCompas(currentBar); } catch (e) { window.RedDeFallos?.avisar(e, 'BarajaDeBuilds'); }
    // FILLS EN LOS CIERRES DE 8 DEL PICO (2026-09-08, pieza 4 del espectáculo): los fills de
    // sección solo caían en las fronteras de fase, así que un peak de 32 compases tenía UN fill.
    // Aquí, en peak/drop/final, cada cierre de frase de 8 trae un fill, y cada uno distinto: la
    // variante rota por número de frase (energía y etapa cambian los pasos del fill). El préstamo
    // se devuelve al compás siguiente como siempre (devolverPasosDelFill).
    if ((window.__ultimoSectionFillBar !== currentBar)
        && typeof window.applyAutoComposerGenreDrumFill === "function"
        && (window.__RADIO_RENDER_OFFLINE === true || !(autoComposerStartupCyclesLeft > 0 || mobilePlayWarmupActive))
        && ["kick", "snare"].some((t) => Array.isArray(state.patterns?.[t]) && state.patterns[t].some(Boolean))) {
      const faseFill8 = String(state.autoComposerMacroPhase || '').toLowerCase();
      const barMusical = (typeof window.PlanDeCancion?.barActual === 'function') ? window.PlanDeCancion.barActual() : currentBar;
      const planFill8 = window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
      const inicioFill8 = planFill8 && Number.isFinite(planFill8.inicio) ? planFill8.inicio : 0;
      const enFrase = ((barMusical - inicioFill8) % 8 + 8) % 8;
      // Con la carta «corte de frase» del pico de los duros (baraja-de-builds.js) el cierre de frase ES el corte: sin relleno.
      const elCierreEsDeLaCarta = window.BarajaDeBuilds?.tipoDePico?.() === 'corte-de-frase';
      if (/^(peak|drop|final|chorus)$/.test(faseFill8) && enFrase === 7 && !elCierreEsDeLaCarta) {
        const numFrase = Math.floor((barMusical - inicioFill8) / 8);
        const variantes = [{ energy: 'drop', transitionStage: 1 }, { energy: 'build', transitionStage: 0 }, { energy: 'steady', transitionStage: 1 }];
        // Qué frases cierran con relleno y por qué variante, lo decide la canción (baraja-de-builds.js, 11-17); null = sin relleno.
        const varianteDelCierre = window.BarajaDeBuilds?.rellenoDeCierreDeFrase ? window.BarajaDeBuilds.rellenoDeCierreDeFrase(numFrase) : ((numFrase % 3) + 3) % 3;
        const v = variantes[varianteDelCierre ?? 0];
        if (varianteDelCierre !== null) try {
          const acciones = window.applyAutoComposerGenreDrumFill(state.autoComposerGenre, Number(state.autoComposerIntensity) || 0.6, true, { energy: v.energy, transitionStage: v.transitionStage, force: true });
          if (acciones > 0) { window.__ultimoSectionFillBar = currentBar; try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('fill-cierre-8', 'run-bar', v.energy + '/' + v.transitionStage); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); } }
        } catch (e) { window.RedDeFallos?.avisar(e, 'fillCierre8'); }
      }
    }
    atenderAlTimon(mobilePlayWarmupActive, currentBar);
    if (window.SECTION_FILLS !== false
        && window.__ultimoSectionFillBar !== currentBar
        // la RADIO resetea los ciclos de arranque con CADA trozo (la lección de los
        // warmups): sin esta exención, los fills no disparaban JAMÁS en el render —
        // corpus 2026-08-13: arco-muerto 16 ALTA en radio vs 0 en directo.
        && (window.__RADIO_RENDER_OFFLINE === true
          || !(autoComposerStartupCyclesLeft > 0 || mobilePlayWarmupActive))
        && typeof window.applyAutoComposerGenreDrumFill === "function"
        && typeof window.getAutoComposerPhaseAtBar === "function"
        && ["kick", "snare"].some((t) => Array.isArray(state.patterns?.[t]) && state.patterns[t].some(Boolean))) {
      const faseAquiPB = window.getAutoComposerPhaseAtBar(currentBar);
      const faseSigPB = window.getAutoComposerPhaseAtBar(currentBar + 1);
      const claveAqui = faseAquiPB && faseAquiPB.key;
      const claveSig = faseSigPB && faseSigPB.key;
      if (claveAqui && claveSig && claveAqui !== claveSig) {
        const energiaFillPB = /^(peak|drop|build)$/.test(String(claveSig)) ? "build" : "steady";
        const accionesFillPB = window.applyAutoComposerGenreDrumFill(
          state.autoComposerGenre, Number(state.autoComposerIntensity) || 0.6, true,
          { energy: energiaFillPB, transitionStage: 1, force: true });
        if (accionesFillPB > 0) {
          window.__ultimoSectionFillBar = currentBar;
          state.autoComposerBassTurnaroundBarsLeft = Math.max(Number(state.autoComposerBassTurnaroundBarsLeft) || 0, 1);
        }
      }
    }
  }

  /**
   * ── EL TIMÓN, CADA COMPÁS (2026-10-19) ─────────────────────────────────────────────
   * Al cambiar de fase, la emoción de la canción se repiensa si el oyente movió la oscuridad (ver
   * EmotionEngine.reconsiderarPorElTimon). Va aquí, por compás, y no en checkMacroPhaseTransition:
   * esa corre una vez por ciclo y se pierde fronteras (la lección de los SECTION_FILLS del 08-13).
   *
   * EL ACUSE:
   * El oyente movió un eje: el compás que empieza ahora lleva un redoble, como el batería que ha
   * visto la seña del que dirige. Hacia arriba, el redoble que empuja; hacia abajo, el que asienta.
   * Sin batería no hay redoble: el acuse se pierde (ahí el timón solo se oye en el sonido).
   * Ver Timon.tomarAcuse; knob window.TIMON_ACUSE = false.
   */
  function atenderAlTimon(mobilePlayWarmupActive, currentBar) {
    const fase = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(currentBar)?.key : null;
    if (fase && typeof window.EmotionEngine?.reconsiderarPorElTimon === 'function') {
      try {
        const cambio = window.EmotionEngine.reconsiderarPorElTimon(state.autoComposerGenre, fase);
        if (cambio) window.TrazaDeGestos?.marcar?.('timon-repiensa-emocion', 'run-bar', cambio.antes + '→' + cambio.ahora);
      } catch (e) { window.RedDeFallos?.avisar(e, 'repensar la emoción por el timón'); }
    }
    // El arranque protegido (4 ciclos = un minuto largo) frena los redobles del MOTOR; este lo pide el oyente y es
    // uno solo: si esperara, el primer gesto de la noche no tendría respuesta. El del móvil (corto, por reloj) sí.
    if (typeof window.Timon?.tomarAcuse === 'function'
        && typeof window.applyAutoComposerGenreDrumFill === 'function'
        && (window.__RADIO_RENDER_OFFLINE === true || !mobilePlayWarmupActive)
        && ["kick", "snare"].some((t) => Array.isArray(state.patterns?.[t]) && state.patterns[t].some(Boolean))) {
      const acuse = window.Timon.tomarAcuse();
      if (acuse) {
        try {
          const accionesAcuse = window.applyAutoComposerGenreDrumFill(state.autoComposerGenre,
            Number(state.autoComposerIntensity) || 0.6, true,
            { energy: acuse.sentido > 0 ? 'build' : 'steady', transitionStage: 1, force: true });
          if (accionesAcuse > 0) {
            window.__ultimoSectionFillBar = currentBar;
            window.TrazaDeGestos?.marcar?.('timon-acuse', 'run-bar', acuse.eje + (acuse.sentido > 0 ? '+' : '−'));
          }
        } catch (e) { window.RedDeFallos?.avisar(e, 'acuse del timón'); }
      }
    }
  }

  /**
   * Cooldowns del bar-runner y reset del estado de frase para la humanización melódica.
   *
   * Sale de runAutoComposerBar el 2026-09-21: esa función tenía 3.523 líneas en UNA pieza.
   * Tramo sin fugas (nada de lo que declara se usa después) ni `return` propio, comprobado con
   * scripts/refactor/bloques-extraibles.js.
   */
  function actualizarCooldownsYEstadoDeFrase() {
    if (autoComposerStartupCyclesLeft > 0) autoComposerStartupCyclesLeft -= 1;
    // Actualizar cooldowns usando bar-runner helper
    updateCooldownCounters();
    // Resetear estado de frase para humanización melódica
    if (typeof resetMelodyPhraseState === "function") {
      resetMelodyPhraseState();
    }
  
    // Log periódico del ciclo (ya se registra arriba más frecuentemente)
    const currentGenre = String(state.autoComposerGenre || "mixed").toLowerCase();
  
    // ===== BALANCE AUTOMÁTICO DE VOLUMEN PARA TODOS LOS GÉNEROS =====
    // SNAP INICIAL POR GÉNERO (2026-08-26, medido con spy de setter en fusión: bajo
    // clavado en la siembra 0.8 con su perfil pidiendo 0.57 tras 35 s — la trompeta
    // ENTERRADA a −25.7 dB de su objetivo). La causa es de RELOJ: cycleCounter avanzaba
    // a ~1 ciclo/17 s, o sea que el lazo de cada-4-ciclos corre ~1 vez/minuto y con
    // lerp 0.15 la mezcla AFINADA del género tarda MINUTOS en llegar — casi toda
    // canción se escucha con la siembra genérica ("descompensación entre instrumentos"
    // recurrente en todos los géneros). Al ENTRAR en un género (y solo entonces, fuera
    // de transición: el salto cae en la frontera natural) se aplica el perfil de golpe;
    // el lazo suave sigue gobernando la deriva después.
    // La clave incluye la RECETA: los objetivos pueden cambiar por canción (p.ej. el
    // dominio banda↔synth por cara en fusión) y la frontera de canción es tan natural
    // para el salto como la de género.
    {
      const recetaSnap = (typeof window.getActiveSongRecipe === "function")
        ? window.getActiveSongRecipe() : null;
      const claveSnap = currentGenre + "|" + String((recetaSnap && recetaSnap.name) || "");
      if ((state.__balanceSnappedGenre !== claveSnap)
          && typeof applyAutoComposerVolumeBalance === "function"
          && !window.__genreCrossfadeActive
          && !(window.GenreTransition && typeof window.GenreTransition.isInProgress === "function" && window.GenreTransition.isInProgress())) {
        state.__balanceSnappedGenre = claveSnap;
        applyAutoComposerVolumeBalance(currentGenre, false);
      }
    }
    // Aplicar cada 4 ciclos para evitar cambios bruscos
    if (state.autoComposerCycleCounter % 4 === 0) {
      if (typeof applyAutoComposerVolumeBalance === "function") {
        const balanceChanges = applyAutoComposerVolumeBalance(currentGenre, true);
        if (balanceChanges > 0 && state.autoComposerCycleCounter % 16 === 0) {
          console.log(`[AutoDJ] Balance de volumen: ${balanceChanges} canales ajustados para "${currentGenre}"`);
        }
      }
      // Smart ducking: reduce instrumento cuando hay mucha actividad de drums
      if (typeof applyAutoDjSmartDucking === "function") {
        applyAutoDjSmartDucking();
      }
      // Limitar efectos según género para evitar saturación
      if (typeof applyAutoDjEffectsLimiter === "function") {
        applyAutoDjEffectsLimiter(currentGenre);
      }
      // Auto-nivelación: corregir canales con volumen excesivo
      if (typeof applyAutoDjAutoLevel === "function") {
        applyAutoDjAutoLevel();
      }
    }
  
    // Aplicar protección anti-saturación al inicio de cada ciclo
    const gainStagingCorrections = applyAutoComposerGainStaging();
    if (gainStagingCorrections > 0) {
      const now = Date.now();
      if (state.autoComposerDebugEnabled && (!autoComposerLastGainStagingLogAt || now - autoComposerLastGainStagingLogAt > 120000)) {
        autoComposerLastGainStagingLogAt = now;
        console.log(`[Auto DJ] Gain staging: ${gainStagingCorrections} correcciones aplicadas`);
      }
    }
  }

  /**
   * El género encolado: cuándo entra, anticipación del empalme y guardián de timbres.
   *
   * Sale de runAutoComposerBar el 2026-09-21: esa función tenía 3.523 líneas en UNA pieza.
   * Tramo sin fugas (nada de lo que declara se usa después) ni `return` propio, comprobado con
   * scripts/refactor/bloques-extraibles.js.
   */
  /**
   * ¿El cambio de género encolado aterriza al empezar el PRÓXIMO ciclo? Lo lee el planificador para programar
   * más música por delante SOLO en el compás anterior al empalme (scheduler.js, COLCHON_DEL_EMPALME_S): el
   * empalme bloquea el hilo hasta 1,25 s, pero un colchón grande durante toda la espera (hasta 8 compases)
   * retrasaría todo lo que se toca en el mando. Mismo criterio de frontera que resolverCambioDeGeneroPendiente.
   */
  function anotarSiElEmpalmeLlegaEnElProximoCiclo(phraseCycles, liveSetMode) {
    if (!state.autoComposerPendingGenre || state.autoComposerPendingGenre === state.autoComposerGenre) {
      state.__empalmeEnElProximoCiclo = null;
      return;
    }
    const proximoCiclo = (Number(state.autoComposerCycleCounter) || 0) + 1;
    const fronteraDeFrase = !liveSetMode || (proximoCiclo % phraseCycles === 0);
    const compasesPorCiclo = Math.max(1, Number(state.autoComposerBars) || 4);
    const esperaMaximaManual = window.__RelevoDeMezcla?.compasesDeEsperaDelBoton?.() ?? Math.max(4, Number(window.GENRE_SWITCH_MAX_WAIT_BARS) || 8);   // tope en compases y en segundos (relevo-de-mezcla.js)
    const topeManualVencido = state.autoComposerPendingGenreManual === true
      && ((proximoCiclo - (Number(state.autoComposerPendingGenreQueuedCycle) || 0)) * compasesPorCiclo) >= esperaMaximaManual;
    // Atado al género encolado: uno encolado DESPUÉS de esta cuenta no la hereda (el planificador lo da por inminente).
    state.__empalmeEnElProximoCiclo = { genero: state.autoComposerPendingGenre, llega: fronteraDeFrase || topeManualVencido };
  }

  function resolverCambioDeGeneroPendiente(phraseCycles, isPhraseBoundary) {
    if (state.autoComposerPendingGenre) window.precargarBancosDelGeneroPendiente?.(state.autoComposerPendingGenre);   // venga de donde venga (⏭, guion…), que baje ya
    const pendingGenreEsManual = Boolean(state.autoComposerPendingGenre) && state.autoComposerPendingGenreManual === true;
    const maxWaitBarsManualSwap = window.__RelevoDeMezcla?.compasesDeEsperaDelBoton?.() ?? Math.max(4, Number(window.GENRE_SWITCH_MAX_WAIT_BARS) || 8);
    const cyclesDesdeEncolado = (Number(state.autoComposerCycleCounter) || 0)
      - (Number(state.autoComposerPendingGenreQueuedCycle) || 0);
    const barsPorCiclo = Math.max(1, Number(state.autoComposerBars) || 4);
    const manualSwapVencido = pendingGenreEsManual
      && (cyclesDesdeEncolado * barsPorCiclo) >= maxWaitBarsManualSwap;
    // ANTICIPACIÓN DEL EMPALME (oído 2026-07-07 "el cambio de género es violento y
    // brusco"): el swap se conoce con antelación (pending) pero aterrizaba sin aviso
    // musical. Cuando la frontera está a la vista (≤2 ciclos, por frase o por tope
    // manual), telegrafiar UNA vez con la maquinaria de sección ya cableada al
    // transporte (perfil genre_to_swap: fill en el último compás + redoble). El
    // aviso es solo percusivo — el dip/corte de graves siguen llegando en el swap.
    // OJO (unificación 2026-07-09): el telegraf usa la máquina de sección GLOBAL
    // (initiate-transition.js), la única que procesa handle-transport-tick. La
    // llamada anterior a window.Transitions.initiateTransition iba a una máquina
    // interna del módulo cuyo tick no corría nadie → el fill/redoble NUNCA sonaban.
    if (state.autoComposerPendingGenre
        && state.__genreSwapTelegraphedFor !== state.autoComposerPendingGenre
        && window.GenreTransition?.generoListoParaEntrar?.(state.autoComposerPendingGenre) !== "bajando"   // no se anuncia un cambio que aún no puede entrar
        && typeof window.initiateTransition === "function") {
      const posicionEnFrase = state.autoComposerCycleCounter % phraseCycles;
      const cyclesHastaFrontera = ((phraseCycles - posicionEnFrase) % phraseCycles) || phraseCycles;
      const barsHastaFrontera = cyclesHastaFrontera * barsPorCiclo;
      const barsHastaTope = pendingGenreEsManual
        ? Math.max(1, maxWaitBarsManualSwap - (cyclesDesdeEncolado * barsPorCiclo))
        : Infinity;
      const barsHastaSwap = Math.min(barsHastaFrontera, barsHastaTope);
      if (barsHastaSwap <= barsPorCiclo * 2) {
        state.__genreSwapTelegraphedFor = state.autoComposerPendingGenre;
        try {
          window.initiateTransition("genre", "swap", barsHastaSwap);
        } catch (e) { window.RedDeFallos?.avisar(e, "el aviso nunca debe romper el compás"); }
      }
    }
    // ¿Hay una transición de género EN CURSO (wrapper o dip musical)? Se miran LAS DOS
    // máquinas: el lock del wrapper (GenreTransition) capa a ~6 s pero el sweep/dip de
    // Transitions dura hasta 10 s — los gates que solo miraban isInProgress() se abrían
    // en plena cola del dip y un swap podía aterrizar dentro del dip de otro.
    const hayTransicionDeGeneroEnCurso = () => !!((window.GenreTransition
      && typeof window.GenreTransition.isInProgress === "function"
      && window.GenreTransition.isInProgress())
      || (window.Transitions
      && typeof window.Transitions.isGenreTransitioning === "function"
      && window.Transitions.isGenreTransitioning()));
    // GATE DE TRANSICIÓN (auditoría 07-29): este carril — por donde aterrizan TODAS las
    // rotaciones automáticas y los cambios manuales encolados — mutaba el género en
    // plena transición DJ: el crossfade seguía mezclando hacia A con el state ya en B
    // (receta y tónica ya rerolleadas para B) → compases incoherentes y doble swap sin
    // máscara. El mismo patrón que ya se curó en transitionToNewGenre y en
    // applyMixedModeRemix. POSPONER, no descartar: el pending queda y la siguiente
    // frontera lo reintenta con la transición ya terminada.
    if ((isPhraseBoundary || manualSwapVencido) && state.autoComposerPendingGenre && !hayTransicionDeGeneroEnCurso() && Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, state.autoComposerPendingGenre) && (state.__empalmeEnFronteraDeCancion === true || (window.GenreTransition?.puedeEntrar?.(state.autoComposerPendingGenre, pendingGenreEsManual) ?? true))) {   // sin sus instrumentos no entra: sigue el actual, con tope
      // Tónica SALIENTE capturada antes de aplicar: el reroll de abajo elige una
      // tonalidad entrante armónicamente COMPATIBLE (mezcla DJ). transitionToNewGenre
      // ya lo hacía; esta ruta (pending→frontera, ahora también la del cambio MANUAL
      // encolado) cambiaba a tónica aleatoria = choque armónico en el empalme.
      const rootSalienteParaEmpalme = state.autoComposerPhraseRoot;
      const generoSalienteParaEmpalme = state.autoComposerGenre;
      // Cambio MANUAL encolado (autodj-setups): canción nueva al aplicarse, igual que el
      // botón inmediato (ver set-auto-composer-genre). La rotación automática ya plantó su
      // cero al encolar (variation-system), no se replanta para no abrir dos fronteras.
      const sitioParaSeguir = window.__RelevoDeMezcla?.sitioDelCambioAMano?.() || null;   // 12-12: a mitad de canción, el cambio a mano la sigue (relevo-de-mezcla.js)
      if (state.autoComposerPendingGenreManual === true && state.autoComposerPendingGenre !== state.autoComposerGenre && !(sitioParaSeguir && sitioParaSeguir.sigue)) state.autoComposerBarsSinceGenreChange = 0;
      // `fusion` encolado tal cual (la rotación lo saca del bombo sin pasar por el setter): entra ya como
      // la base de su cruce (director-de-fusion.js), como en cualquier otro carril.
      if (state.autoComposerPendingGenre === "fusion" && window.DirectorDeFusion) {
        state.autoComposerPendingGenre = window.DirectorDeFusion.resolverGenero("fusion", "rotacion");
      }
      state.autoComposerGenre = state.autoComposerPendingGenre;
      state.autoComposerPendingGenre = null;
      state.autoComposerPendingGenreManual = false;
      state.__genreSwapTelegraphedFor = null;
      // LA FORMA SIGUE AL GÉNERO (2026-09-18, el usuario: "hace cosas raras con los cambios de
      // género"). Aquí el género se escribe A PELO —sin pasar por applyAutoComposerGenreImmediate,
      // que es quien refresca el perfil de frase— así que la canción entrante se quedaba con la
      // FORMA de la saliente. Y unas líneas más abajo, applySongFormGenreCoercion compara el género
      // nuevo con la lista de esa forma vieja y, si no está, lo DEVUELVE: medido con una sonda de
      // rotación, house→reggaeton y reggaeton→house en el MISMO compás, cuatro veces en 400
      // compases (y una coerción a hardtechno que nadie había pedido). Dos autoridades peleando.
      // Refrescando el perfil aquí, la forma es la del género que entra y la coerción no tiene nada
      // que corregir.
      if (typeof window.applyAutoComposerGenrePhraseProfile === "function") {
        try { window.applyAutoComposerGenrePhraseProfile(state.autoComposerGenre); }
        catch (e) { window.RedDeFallos?.avisar(e, 'formaSigueAlGenero'); }
      }
      // DIP/riser EN EL SWAP (no al seleccionar): el dip del máster (~35%) debe
      // enmascarar el MOMENTO del empalme — perfil de loudness del género nuevo +
      // reset del meter-trim entran aquí, y sin máscara se oía "a veces se suben
      // volúmenes". Disparado al aplicar en vez de al encolar (el encolado puede
      // preceder al swap en hasta ~8 compases y el dip habría terminado).
      if (window.Transitions && typeof window.Transitions.initiateGenreTransition === "function"
          && generoSalienteParaEmpalme !== state.autoComposerGenre) {
        // userInitiated solo si el pending vino del SELECT manual (lock puesto al género
        // entrante) — así el guard "banda de locos" sigue bloqueando el FX en rotaciones
        // AUTOMÁTICAS desde géneros de banda, como siempre.
        const empalmeManual = state.autoComposerGenreManualLock === true
          && state.autoComposerLockedGenre === state.autoComposerGenre;
        try {
          window.Transitions.initiateGenreTransition(generoSalienteParaEmpalme, state.autoComposerGenre, {
            userInitiated: empalmeManual,
            enFronteraDeCancion: state.__empalmeEnFronteraDeCancion === true || Boolean(sitioParaSeguir),
            empalmeCorto: state.__empalmeEnFronteraDeCancion !== true,
          });
        } catch (e) { window.RedDeFallos?.avisar(e, "la transición FX nunca debe bloquear el cambio"); }
      }
      // skipSongReroll: la canción se sortea unas líneas más abajo CON enlace de tonalidad. Sin él,
      // el apply sorteaba otra antes (tónica al azar) y el contador de canción avanzaba dos veces.
      applyAutoComposerGenreImmediate(state.autoComposerGenre, {
        smoothTransition: true,
        skipSongReroll: typeof window.rerollAutoComposerSongVariation === "function",
      });
      applyAutoComposerGenreInstrumentHint(state.autoComposerGenre);
      // El shift de tonalidad solo lo mantiene/resetea band-composer (géneros de
      // banda); al pasar a un género no-banda quedaba pegado y transponía los
      // acordes del género nuevo. Resetear al cambiar de género evita la tonalidad
      // heredada y persistente.
      if (typeof window.resetAutoDjKeyModulation === "function") {
        window.resetAutoDjKeyModulation();
      } else {
        state.autoComposerKeyShift = 0;
      }
      // Cambio de género por esta ruta (fin de ciclo automático O cambio manual
      // encolado): rerollear la variación por canción con enlace armónico.
      if (typeof window.rerollAutoComposerSongVariation === "function") {
        window.rerollAutoComposerSongVariation(state.autoComposerGenre, { matchKeyToRoot: rootSalienteParaEmpalme });
      }
      if (sitioParaSeguir) window.__RelevoDeMezcla.seguirConOtroGenero(sitioParaSeguir);
    }
    // El enforcement del lock también espera a que no haya transición en curso: revertir
    // el género en pleno crossfade era exactamente la clase de doble swap sin máscara
    // que este archivo intenta impedir (se reintenta en la siguiente frontera).
    if (isPhraseBoundary && !hayTransicionDeGeneroEnCurso() && state.autoComposerGenreManualLock && state.autoComposerLockedGenre && state.autoComposerGenre !== state.autoComposerLockedGenre) {
      // CINTURÓN VIRTUAL (2026-08-07): si el lock guarda un nombre VIRTUAL (sueno/orbita/
      // palimpsesto-hard — p.ej. escrito a mano por una sonda o un preset viejo), re-aplicarlo
      // crudo dejaría un género DESCONOCIDO para los ~500 lookups. Se resuelve aquí mismo.
      {
        const lockCrudo = String(state.autoComposerLockedGenre || '');
        const LOCK_VIRTUAL = { sueno: 'ingravidez', orbita: 'ingravidez', 'palimpsesto-hard': 'palimpsesto', taller: 'industrial', asia: 'world', dub: 'reggae' };
        if (LOCK_VIRTUAL[lockCrudo]) {
          if (lockCrudo === 'sueno') { state.autoComposerSuenoMode = true; state.autoComposerOrbitaMode = false; }
          if (lockCrudo === 'orbita') { state.autoComposerOrbitaMode = true; state.autoComposerSuenoMode = false; }
          if (lockCrudo === 'palimpsesto-hard') state.autoComposerPalimpsestoDuro = true;
          if (lockCrudo === 'taller') state.autoComposerTallerMode = true;
          if (lockCrudo === 'asia') state.autoComposerAsiaMode = true; else if (lockCrudo === 'dub') state.autoComposerDubMode = true;
          state.autoComposerLockedGenre = LOCK_VIRTUAL[lockCrudo];
        }
        // Fusión: el tronco no es fijo, es la base del cruce vivo (director-de-fusion.js).
        if (lockCrudo === 'fusion' && window.DirectorDeFusion && window.DirectorDeFusion.baseDelLock()) {
          state.autoComposerLockedGenre = window.DirectorDeFusion.baseDelLock();
        }
      }
      if ((state.autoComposerPendingGenreManual === true)
          && state.autoComposerLockedGenre !== state.autoComposerGenre) {
        state.autoComposerBarsSinceGenreChange = 0;   // mismo criterio que arriba: canción nueva
      }
      state.autoComposerGenre = state.autoComposerLockedGenre;
      state.autoComposerPendingGenre = null;
      state.autoComposerPendingGenreManual = false;
      state.__genreSwapTelegraphedFor = null;
      applyAutoComposerGenreImmediate(state.autoComposerGenre, { smoothTransition: true });
      applyAutoComposerGenreInstrumentHint(state.autoComposerGenre);
      // La RECETA también: el lock corrige un género que la rotación desvió, pero la
      // receta por canción quedó tirada para el género desviado (p.ej. 'soulful' de
      // house sonando en flamenco → sin palo, sin compás de 12 ni escala pineada).
      if (typeof window.rerollAutoComposerSongVariation === "function") {
        window.rerollAutoComposerSongVariation(state.autoComposerGenre, {});
      }
    }
    // GUARDIÁN DE COHERENCIA DE TIMBRES (auditoría 07-15 "guitarra flamenca suena a piano"):
    // hay rutas que fijan state.autoComposerGenre SIN pasar por applyAutoComposerGenreImmediate
    // — p.ej. el select unificado de la fachada Sencillo con el transporte PARADO: al dar play
    // el género "ya es" el nuevo, ninguna frontera detecta cambio y los canales conservan los
    // timbres del género/sesión anterior (lead en flute, bajo PEGADO en reese — BassAudit ya
    // lo cazaba). Si el género vivo no coincide con el último cuyos timbres se aplicaron
    // (__ultimoGeneroAplicadoTimbres, lo mantiene el propio apply), re-aplicar. Cubre también
    // el primer play de una sesión restaurada (undefined). Solo actúa en estado roto, nunca
    // durante una transición en curso ni con un pending encolado.
    if (state.autoComposerEnabled) {
      const generoVivo = String(state.autoComposerGenre || "");
      const timbresAplicadosDe = window.__ultimoGeneroAplicadoTimbres;
      // Ambas máquinas (wrapper + dip musical): con solo isInProgress() el guardián se
      // abría a los ~6 s y re-aplicaba timbres dentro de la cola del dip de 10 s.
      const transicionEnCurso = hayTransicionDeGeneroEnCurso();
      if (generoVivo && timbresAplicadosDe !== generoVivo
          && !state.autoComposerPendingGenre && !transicionEnCurso
          && Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, generoVivo)) {
        applyAutoComposerGenreImmediate(generoVivo, { smoothTransition: true });
        applyAutoComposerGenreInstrumentHint(generoVivo);
        // Y la RECETA por canción: si se tiró con el género equivocado (arranque en
        // "auto" → rotación → receta ajena), el palo/escala/BPM no corresponden al
        // género curado (medido en vivo: receta 'soulful' de house en flamenco).
        const recetaVigente = state.autoComposerSongRecipe;
        const familiaOk = recetaVigente && recetaVigente.genre
          ? String(recetaVigente.genre).toLowerCase() === generoVivo
          : false;
        if (!familiaOk && typeof window.rerollAutoComposerSongVariation === "function") {
          window.rerollAutoComposerSongVariation(generoVivo, {});
        }
      }
    }
  }

  /**
   * Refresco de los controles visibles y consulta del plan tonal de la sección.
   *
   * Sale de runAutoComposerBar el 2026-09-21: esa función tenía 3.523 líneas en UNA pieza.
   * Tramo sin fugas (nada de lo que declara se usa después) ni `return` propio, comprobado con
   * scripts/refactor/bloques-extraibles.js.
   */
  function refrescarControlesYPlanTonal(isPhraseBoundary, fidelity) {
    {
      const nowMs = (typeof performance !== "undefined" ? performance.now() : Date.now());
      // Bajo Ravero el panel Pro está oculto (visibility:hidden, sigue maquetándose): repintar sus ~80 controles
      // y reconstruir sus selects cada compás era trabajo del hilo principal que nadie veía (2026-11-03). Solo el
      // cambio de género (el selector Pro lo lee el motor) y, al volver al panel Pro, el repintado pendiente.
      const panelProOculto = typeof document !== "undefined" && document.body
        && document.body.classList.contains("sm-active");
      const cambioDeGenero = state.autoComposerGenre !== state._lastRefreshedControlsGenre;
      if (panelProOculto && !cambioDeGenero) {
        state._controlesProPorRepintar = true;
      } else if (cambioDeGenero || state._controlesProPorRepintar
          || nowMs - (state._lastControlsRefreshMs || 0) > 250) {
        state._controlesProPorRepintar = false;
        refreshAutoComposerControls();
        state._lastControlsRefreshMs = nowMs;
        state._lastRefreshedControlsGenre = state.autoComposerGenre;
      }
    }
    if (isPhraseBoundary) {
      const melodyProfile = AUTO_COMPOSER_MELODY_PROFILES[state.autoComposerGenre] || AUTO_COMPOSER_MELODY_PROFILES.mixed;
      const preferredScales = Array.isArray(melodyProfile.preferredScales) ? melodyProfile.preferredScales : [];
      // Si el género declara un maqam, su escala base manda sobre el perfil: es
      // imprescindible para que la microafinación caiga en los grados correctos
      // (p.ej. arabic→bayati genera en frigia y el 2º grado se vuelve neutral).
      const maqamScale = (window.MaqamTuning && typeof window.MaqamTuning.getGenreMaqamScale === "function")
        ? window.MaqamTuning.getGenreMaqamScale(state.autoComposerGenre)
        : null;
      if (maqamScale) {
        if (state.autoComposerScale !== maqamScale) setAutoComposerScale(maqamScale);
      // REVERTIDO (2026-07-29): aquí se probó un lock DETERMINISTA —restaurar la escala en
      // cada frontera de frase en vez de con probabilidad 0,24— para cerrar la bitonalidad.
      // Fue un error y el usuario lo oyó de inmediato ("no suena nada bien, ninguna pista").
      // El motivo: cuando NO hay `autoComposerSongScale`, el destino es `preferredScales[0]`,
      // así que forzarlo siempre PISA cualquier escala que hubieran elegido la receta, la
      // emoción o una modulación — y deja el género clavado en su primera escala. El azar del
      // 0,24 no era descuido: es lo que deja vivir a esas otras decisiones.
      // La bitonalidad es real, pero se ataca donde nace (que la escala de la canción se fije
      // y se respete), no restaurando a martillazos por encima de todo.
      } else if ((state.autoComposerScale === "profile" || state.autoComposerSongScale
        || tiradaDelCompas() < fidelity.scaleLockChance) && preferredScales.length) {
        // LOCK DETERMINISTA con songScale activa: antes solo restauraba con
        // scaleLockChance (0.24 en fidelidad normal) → tras un drift, la escala
        // pisada sobrevivía frases enteras (bitonalidad). La songScale del reroll
        // (o del mood, que la escribe) manda SIEMPRE aunque no esté en el pool del
        // género: es la elección explícita de esta canción.
        const targetScale = state.autoComposerSongScale || preferredScales[0];
        if (targetScale && state.autoComposerScale !== targetScale) {
          setAutoComposerScale(targetScale);
        }
      }
      // El AutoDJ MANDA: el Motor Armónico sigue SIEMPRE la escala del AutoComposer.
      // Reaseguro barato cada phrase boundary para que harmonyScale no derive entre
      // cambios de género (normalizando minorPentatonic -> pentatonicMinor).
      const harmonyEngineScaleName = state.autoComposerScale === "minorPentatonic"
        ? "pentatonicMinor"
        : state.autoComposerScale;
      if (harmonyEngineScaleName && harmonyEngineScaleName !== "profile" && state.harmonyScale !== harmonyEngineScaleName) {
        state.harmonyScale = harmonyEngineScaleName;
      }
      applyAutoComposerDrumProbabilityAnchor(state.autoComposerGenre, fidelity.level === "strict" ? 1 : 0.78);
      // El hint conmuta el banco/instrumento al del genero; es IDEMPOTENTE (respeta el banco actual
      // si ya esta en los preferentes del genero). Antes solo corria con fidelity != "normal", asi que
      // en modo normal el banco se quedaba en el default (p.ej. arabic nunca pasaba a oud/ney). Ahora
      // corre siempre en phrase boundary (cada 1-2 ciclos segun fidelidad).
      if (state.autoComposerCycleCounter % (fidelity.level === "strict" ? 1 : 2) === 0) {
        applyAutoComposerGenreInstrumentHint(state.autoComposerGenre);
      }
      // Variación rítmica INTRA-canción de la darbuka: en arabic, en límite de
      // frase y con probabilidad, rotar a otro iqa (maqsum/baladi/saidi/...) para
      // que la percusión evolucione sin saturar de cambios.
      if (typeof window.applyArabicRhythmVariation === "function"
          && String(state.autoComposerGenre || "").toLowerCase() === "arabic"
          && tiradaDelCompas() < 0.35) {
        window.applyArabicRhythmVariation();
      }
    }
  }

  /** FASE · ELECTRÓNICOS: los multiplicadores objetivo de protagonistas (lead/melody/arp/stab) y relleno (pad/chords/keys) según la
   *  macro-fase: valle, build, drop o groove. Devuelve los dos; el cuerpo es el de siempre, movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function objetivosDeLasCapasPorFase(entrada) {
    let { leadTargetMul, padTargetMul } = entrada;
    const { isSparsePhase, currentGenreForBand, isMelodyContinuousGenre, isPsyTranceLeadGenre, isAtmosphericGenre, isBuildPhase, isDensePhase } = entrada;
        if (isSparsePhase) {
          // Atmosféricos 0.34→0.52: con 0.34 (×0.85 = 0.29 efectivo) + la reverb del
          // género, el lead era INAUDIBLE en los valles ("no oigo el arpa en ningún
          // momento" — las canciones pasan buena parte del tiempo en intro/break).
          // Ingravidez: el lead ES la aparición protagonista — SIN respiración por
          // fases ("¿por qué se baja el leader?"): volumen CONSTANTE; la dinámica
          // ya la lleva la campana de presencia de la propia frase.
          // Melodía continua (celta/árabe/folk): la TONADA es el hilo y suena de continuo
          // como en una sesión (el fiddle no se desvanece en la intro). 0.78→0.88: el usuario
          // aún lo oía "bajo / se baja al principio". El reel/jig debe entrar ya presente.
          leadTargetMul = currentGenreForBand === 'ingravidez' ? 1.0
            : (isMelodyContinuousGenre ? 0.88
            : (isPsyTranceLeadGenre ? 0.5
            : (isAtmosphericGenre ? 0.52 : 0.0)));
          // ══════════════════════════════════════════════════════════════════════════════════
          // EL DEFECTO ERA EL SILENCIO, Y LA AUDIBILIDAD SE PEDÍA POR NOMBRE (2026-07-30)
          // ──────────────────────────────────────────────────────────────────────────────────
          // Queja del usuario: "en muchas ocasiones hay pistas hundidas que apenas se oyen, es
          // bastante recurrente en muchos géneros".
          //
          // Las tres condiciones de arriba son listas de NOMBRES, y cada una se añadió después
          // de que el usuario se quejara de un género concreto: primero el celta ("el fiddle se
          // desvanece"), luego el psy ("el 303 desaparece en el break"), luego los atmosféricos
          // ("no oigo el arpa en ningún momento"). El que no esté en ninguna lista cae al 0.0
          // del final: su voz principal se APAGA en intro, outro y break, y una canción pasa
          // buena parte del tiempo en esas fases. O sea que el defecto del sistema es el
          // silencio y la audibilidad hay que pedirla por nombre — por eso el mismo bug vuelve
          // con cada género nuevo, y por eso la queja es "recurrente en muchos géneros".
          //
          // Clasificados los 64 géneros con las reglas reales, caían a 0 sin justificación:
          // classical, orchestral, medieval, balkanbeats, gypsyswing, lofi, sueno y orbita.
          // Una orquesta cuya cuerda se calla en la introducción no es una decisión artística.
          //
          // El arreglo no es añadir ocho nombres más —eso es lo que ha fallado tres veces— sino
          // preguntarle a la FAMILIA, que ya existe como fuente única (genre-taxonomy.js): en la
          // familia 'world' (acústicos, orquestales y étnicos) la melodía es el HILO del tema y
          // no desaparece nunca; en electronic y urban el contraste drop↔break SÍ es su drama y
          // ahí el 0.0 se queda. Suelo 0,5, el mismo nivel que ya se validó de oído para el psy
          // y los atmosféricos, y con Math.max: a ningún género que ya tuviera excepción se le
          // baja nada. Knob: window.VALLE_PISO_MELODICO (0 = comportamiento anterior).
          // ══════════════════════════════════════════════════════════════════════════════════
          const familiaDelGenero = (typeof window.getGenreFamily === 'function')
            ? window.getGenreFamily(currentGenreForBand) : null;
          if (familiaDelGenero === 'world') {
            const pisoValle = Number.isFinite(Number(window.VALLE_PISO_MELODICO))
              ? Math.max(0, Math.min(1, Number(window.VALLE_PISO_MELODICO))) : 0.5;
            leadTargetMul = Math.max(leadTargetMul, pisoValle);
          }
          padTargetMul = 0.28;   // queda un colchón tenue (respira, no muere)
          // EL BREAK DE GOA SUENA LLENO (2026-10-20): en el psy que grabó el usuario el break está solo 5,5 dB
          // bajo el drop —es el drop sin bombo ni bajo, no un valle— y con 0,5/0,28 el nuestro caía 12,5 dB y
          // el hueco de antes del drop no contrastaba con nada. Knob: GOA_BREAK_QUE_SUBE.
          if (currentGenreForBand === 'goa' && window.GOA_BREAK_QUE_SUBE !== false
              && /^(break|breakdown)$/.test(String((window.state || {}).autoComposerMacroPhase || '').toLowerCase())) {
            leadTargetMul = Math.max(leadTargetMul, 0.85);
            padTargetMul = Math.max(padTargetMul, 0.65);
          }
          // En la intro el colchón no se queda en el valle: crece hacia el 0,7 del groove.
          const progresoIntroRelleno = progresoDentroDeLaIntro();
          if (progresoIntroRelleno !== null) {
            padTargetMul = 0.28 + (0.7 - 0.28) * CRECIMIENTO_DE_LA_INTRO * progresoIntroRelleno;
            // El protagonista que ya suena en la intro (arpa de ambient, 303 del psy, tonada de world)
            // crece también hacia el 0,9 del groove; el que calla por diseño (lead de club) sigue fuera.
            if (leadTargetMul > 0 && leadTargetMul < 0.9) leadTargetMul += (0.9 - leadTargetMul) * CRECIMIENTO_DE_LA_INTRO * progresoIntroRelleno;
          }
        } else if (isBuildPhase) {
          // Melodía continua: la tonada NO cae en el build (antes 0.6 = el bajón que el usuario
          // oía "al principio", justo tras la intro). El fiddle/whistle se mantiene presente.
          leadTargetMul = currentGenreForBand === 'ingravidez' ? 1.0
            : (isMelodyContinuousGenre ? 0.88 : 0.6);
          padTargetMul = 0.8;
        } else if (isDensePhase) {
          leadTargetMul = 1.0;   // peak/drop = todo entra
          // El pad/relleno queda algo por DEBAJO del lead incluso en el drop: con ambos
          // a 1.0 las capas melódicas competían en el mismo nivel y "embarraban" (el lead
          // no cortaba). Arbitraje focal mínimo (el protagonista manda) sin perder cuerpo.
          padTargetMul = 0.82;
        } else {
          // groove / cuerpo del tema: el lead presente y el relleno armónico por debajo
          // para que el protagonista destaque (antes ambos a 0.9 = enmascaramiento).
          leadTargetMul = currentGenreForBand === 'ingravidez' ? 1.0 : 0.9;
          padTargetMul = 0.7;
        }
    return { leadTargetMul, padTargetMul };
  }

  /**
   * El riser/buildup de electrónica: barrido de ruido hacia el drop, con su verja por género.
   *
   * Sale de runAutoComposerBar el 2026-09-21: esa función tenía 3.523 líneas en UNA pieza.
   * Tramo sin fugas (nada de lo que declara se usa después) ni `return` propio, comprobado con
   * scripts/refactor/bloques-extraibles.js.
   */
  function dispararRiserDeSubida(startupWarmupActive, songForm, currentBar) {
    if (!startupWarmupActive
        && typeof window.triggerAutoRiser === "function"
        && typeof window.getAutoComposerMacroTotalBars === "function"
        && typeof window.getAutoComposerMacroPhaseProfile === "function"
        && ((String(state.autoComposerGenre || "").toLowerCase() === "fusion") || (typeof window.isElectronicGenre === "function" && window.isElectronicGenre(state.autoComposerGenre))
          || (typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode()))) {
      // RELOJ CANÓNICO (mismo fix que SECTION_FILLS): el riser se anticipaba sobre la rejilla
      // PURA → aterrizaba donde el drop NO estaba. Ahora usa la fase que de verdad sonará.
      const buildProfile = window.getAutoComposerMacroPhaseProfile(songForm);
      if (typeof window.getAutoComposerPhaseAtBar === "function"
          && Array.isArray(buildProfile) && buildProfile.length > 1) {
        const faseEn = (barAbs) => {
          const f = window.getAutoComposerPhaseAtBar(barAbs);
          return f ? f.key : null;
        };
        const faseActual = faseEn(currentBar);
        // El barrido de ESTA canción: 2 compases, 4 o ninguno (baraja-de-builds.js, 11-17: era el mismo en todos los drops).
        const compasesDelBarrido = window.BarajaDeBuilds?.compasesDelBarrido ? window.BarajaDeBuilds.compasesDelBarrido() : 2;
        const anticipo = compasesDelBarrido || 2;
        const faseEnDos = faseEn(currentBar + anticipo);
        if (faseActual !== faseEnDos && /^(peak|drop)$/.test(String(faseEnDos)) && (anticipo === 2 || faseEn(currentBar + anticipo - 1) === faseActual)) {
          if (compasesDelBarrido > 0) window.triggerAutoRiser(anticipo); // aterriza en el cambio de fase
          // IMPACTO DE DROP (2026-08-11): el ¡pum! del aterrizaje, programado al downbeat
          // exacto donde el riser resuelve — misma detección canónica, así que riser →
          // redoble pre-drop → impacto son UNA frase. Knob: window.DROP_IMPACT = false.
          if (typeof window.triggerDropImpact === "function" && typeof audioCtx !== "undefined" && audioCtx) {
            const dosCompases = (60 / (Number(state.bpm) || 120)) * 4 * anticipo;
            // Desde el 1 del compás que se compone (rejilla), no desde currentTime: «el downbeat exacto» de verdad.
            const desdeLaRejilla = window.RejillaDelCompas ? window.RejillaDelCompas.instante(audioCtx) : audioCtx.currentTime;
            window.triggerDropImpact(desdeLaRejilla + dosCompases, getAutoComposerEnergy01?.() ?? 0.7);
          }
        }
      }
    }
    // FINAL DE VERDAD PARA BANDA (2026-08-11): un compás antes de la frontera de canción,
    // la banda prepara el broche — se congela el acorde del downbeat del ÚLTIMO compás en
    // todos los clips melódicos/bajo (las notas del primer tiempo se alargan al compás
    // entero, lo posterior se calla) y el PLATO cae en ese downbeat. El fill de frontera
    // de abajo sigue poniendo el redoble de despedida: redoble → acorde tenido + plato →
    // canción nueva. Solo géneros de BANDA (los electrónicos tienen su kit del drop).
    if (!startupWarmupActive
        && typeof window.isBandGenre === "function" && window.isBandGenre(state.autoComposerGenre)
        && state.autoComposerSongShape
        && typeof window.__aplicarFinalDeBanda === "function"
        // El fundido no se congela en un acorde con plato: se va (gesto-de-final.js, 2026-11-03).
        && !(window.GestoDeFinal && (window.GestoDeFinal.deLaCancion() || {}).tipo === 'desvanece')) {
      const restanFinal = state.autoComposerSongShape.songBars - state.autoComposerSongShape.barInSong;
      // Este punto de run-bar corre en la rejilla de FRASE (~cada 8 compases, medido:
      // 7 ticks en 3 minutos), así que esperar restan===1 no llegaba nunca. El final se
      // ARMA desde el último tick de frase de la canción (restan≤8), calculando el compás
      // final absoluto y programando el plato a la distancia exacta. Una vez por canción.
      const cancionFinal = Number(state.autoComposerSongCounter) || 0;
      if (restanFinal >= 1 && restanFinal <= 8 && window.__finalArmadoParaCancion !== cancionFinal) {
        window.__finalArmadoParaCancion = cancionFinal;
        // −2 EMPÍRICO (2026-08-12): con restan−1 el compás final calculado quedaba DOS
        // compases después de la frontera real (medido: el BPM del rit solo aparecía en
        // rel=−2 y la frontera cruzaba en rel=−1 — el songShape va retrasado respecto al
        // reroll). Con el ajuste, el acorde congela el compás que de verdad suena último.
        const compasFinalAbs = Math.max(currentBar + 1, currentBar + restanFinal - 3);
        window.__compasFinalDeCancion = compasFinalAbs;
        // congelar el acorde en los clips que contienen el último compás
        if (window.arrangementState && Array.isArray(window.arrangementState.clips)) {
          for (const fclip of window.arrangementState.clips) {
            if (!fclip || !window.esClipReescribiblePorElMotor(fclip)) continue;
            if (!/^(bass|guitar_rhythm|guitar_lead|keys|chords|strings|brass|instrument|lead|melody)$/.test(String(fclip.trackId || "").toLowerCase())) continue;
            try { window.__aplicarFinalDeBanda(fclip, compasFinalAbs); } catch (e) { window.RedDeFallos?.avisar(e, '__aplicarFinalDeBanda'); }
          }
        }
        // el plato del broche, programado al downbeat del último compás
        if (typeof window.triggerCrashCymbal === "function" && typeof audioCtx !== "undefined" && audioCtx) {
          const unCompas = (60 / (Number(state.bpm) || 120)) * 4;
          const compasesHastaFinal = Math.max(1, compasFinalAbs - currentBar);
          const desdeLaRejilla = window.RejillaDelCompas ? window.RejillaDelCompas.instante(audioCtx) : audioCtx.currentTime;
          try { window.triggerCrashCymbal(desdeLaRejilla + unCompas * (compasesHastaFinal - 1), 0.8); } catch (e) { window.RedDeFallos?.avisar(e, 'triggerCrashCymbal'); }
          // RITARDANDO RETIRADO (2026-08-13, oído: "todo suena estirado/ralentizado" +
          // serie de BPM medida: cada final caía a ×0,81 durante 6+ s). Este rit de
          // ×0,88 (2026-08-11) se APILABA con el de FINAL_COMPUESTO (~línea 205, del
          // 07-23: −4%/−8%, con auto-restauración) que ya hacía el gesto — no lo vi al
          // añadir el mío y cada final de banda frenaba el DOBLE: 0,92×0,88=0,81, el
          // frenazo que el usuario oía canción tras canción. El broche conserva crash,
          // acorde congelado y tacet; el ritardando lo pone (una sola vez) FINAL_COMPUESTO.
        }
      } else if ((restanFinal > 8 || restanFinal < 0)
          && Number.isFinite(Number(window.__finalArmadoParaCancion))
          && (Number(state.autoComposerSongCounter) || 0) !== window.__finalArmadoParaCancion) {
        // LIBERAR SOLO AL CAMBIAR DE CANCIÓN (2026-08-12): liberar por restan>8 soltaba la
        // tregua EN MITAD de la canción cuando la forma se re-perfilaba (songBars cambió
        // 32→40 en vivo, medido) — la frontera llegaba con cf=-1, la frescura borraba el
        // acorde congelado y el broche no sonaba. El contador de canción no miente.
        // fuera de la ventana del final: liberar la tregua para que la frescura vuelva
        if (Number.isFinite(Number(window.__compasFinalDeCancion))) window.__compasFinalDeCancion = -1;
      }
    }
  }

  /** FASE · ELECTRÓNICOS: la respiración de las capas melódicas por pista (volumen objetivo por fase, protagonista, capa que descansa, suavizado). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function respiracionDeCapasMelodicas({ MELODIC_BREATHE_TRACKS, currentGenreForBand, macroPhaseRaw, FULL_MELODIC_VOLUME, arranqueDeLaIntro, entradaDelDrop, SMOOTH_FACTOR, leadTargetMul, padTargetMul, capaQueDescansa, isDensePhase, planSpotlightTrack, isSparsePhase }) {
        for (const trackId of MELODIC_BREATHE_TRACKS) {
          const channel = state.channels[trackId];
          if (!channel) continue;          // este género no tiene esta capa
          if (channel.muted) continue;     // respetar mute manual del usuario
          // SILENCIO SELLADO AJENO (censo de pausas 2026-07-31, solape S3): si el arco
          // étnico o un idiom de género dejaron esta capa callada a propósito, la
          // respiración no la re-lerpa hacia arriba en el mismo compás. El sello PROPIO
          // del director no bloquea: él re-evalúa cada compás y al subir la capa la
          // escritura sin flag limpia el sello — así nadie se queda atascado en 0.
          const selloSilencioAjeno = (typeof window.isChannelSilencioIntencional === "function")
            ? window.isChannelSilencioIntencional(trackId) : false;
          if (selloSilencioAjeno && selloSilencioAjeno !== "director-musical") continue;
          // ── DIRECTOR MUSICAL (v1, auditoría 07-23): si el director tiene partitura para este
          // género y papel para este track, SU volumen ES el objetivo — una sola autoridad de
          // "quién habla" (los parches spotlight/rest-layer/floors no re-arbitran encima; el
          // ajuste manual del usuario y el lerp suave siguen respetándose abajo). Género sin
          // partitura → null → la lógica de respiración de siempre (riesgo cero).
          const volDirector = (typeof window.DirectorMusical?.volObjetivo === 'function')
            ? window.DirectorMusical.volObjetivo(currentGenreForBand, macroPhaseRaw, trackId)
            : null;
          if (Number.isFinite(volDirector)) {
            if (typeof window.isChannelVolumeUserHeld === "function" && window.isChannelVolumeUserHeld(trackId)) continue;
            // BONO DE PROTAGONISTA (oído 08-26 "los leads se quedan pobres"): el techo
            // melódico (0.85) dejaba al protagonista por debajo del kick (0.95) — quien
            // manda tiene que LLENAR. Solo el papel protagonista lo supera (×1.12 →
            // ~0.95, tope 0.98); el resto de papeles respeta el techo, así que la
            // jerarquía se ENSANCHA en vez de subir todo. Knob: PROTAGONISTA_BONUS.
            const papelDir = (typeof window.DirectorMusical?.papelDe === 'function')
              ? String(window.DirectorMusical.papelDe(currentGenreForBand, macroPhaseRaw, trackId) || '')
              : '';
            const bonusProta = papelDir === 'protagonista'
              ? (Number.isFinite(Number(window.PROTAGONISTA_BONUS))
                ? Math.max(1, Math.min(1.25, Number(window.PROTAGONISTA_BONUS))) : 1.12)
              : 1;
            // La cita del tema en la intro va en una voz que el director suele tener en 'descansa':
            // en esos compases (y el anterior, para que el lerp llegue) suena al nivel de quien responde.
            // Y quien suena en la intro crece hacia su volumen de groove ('descansa' sigue fuera: su
            // entrada es el evento, no se adelanta).
            let volDeLaEscena = volDirector;
            const progresoIntroDirector = (volDirector > 0) ? progresoDentroDeLaIntro() : null;
            if (progresoIntroDirector !== null) {
              const volEnGroove = window.DirectorMusical.volObjetivo(currentGenreForBand, "groove", trackId);
              if (Number.isFinite(volEnGroove) && volEnGroove > volDirector) {
                volDeLaEscena = volDirector + (volEnGroove - volDirector) * CRECIMIENTO_DE_LA_INTRO * progresoIntroDirector;
              }
            }
            const volConCitaDeIntro = vozDeLaCitaDeIntro(trackId) ? Math.max(volDeLaEscena, 0.5) : volDeLaEscena;
            const objetivoDir = Math.min(0.98, FULL_MELODIC_VOLUME * volConCitaDeIntro * bonusProta);
            const volActualDir = Number(channel.volume) || 0;
            const siguienteDir = arranqueDeLaIntro ? objetivoDir : volActualDir + (objetivoDir - volActualDir) * SMOOTH_FACTOR;
            // EL QUE DESCANSA SE VA DEL TODO (2026-09-22, oído: "las composiciones de fusión suenan
            // anárquicas"). La rampa multiplica por 0,5 cada compás y deja de escribir cuando el paso
            // baja de 0,02 — o sea que la voz a la que el director dijo 'descansa' se queda APARCADA en
            // 0,03-0,04 con sus notas sonando bajito, para siempre. Medido en fusión: 1,8 voces por
            // compás arrastrándose entre 0,01 y 0,15 (6,4 idiomas a la vez contra 4,6 audibles de
            // verdad). Cuando el objetivo es silencio y ya queda poco, se cierra a cero y se sella.
            // APAGADO POR DEFECTO (2026-09-23): medido quitaba 1,5 voces fantasma por compás en fusión,
            // pero el usuario lo probó en caliente y su oído dijo que SIN él suena mejor — esas colas a
            // 0,03 aportan algo que la medida no ve. Se enciende con DESCANSO_SE_CIERRA = true.
            const cerrandoDelTodo = false;
            if (Math.abs(siguienteDir - volActualDir) > 0.02 || cerrandoDelTodo) {
              // Papel 'descansa' (objetivo 0) = silencio pedido: se SELLA para que la
              // siembra y el balance no lo resuciten. Al cambiar el papel, la escritura
              // sin flag de aquí mismo limpia el sello.
              setChannelVolume(trackId, cerrandoDelTodo ? 0 : siguienteDir,
                objetivoDir <= 0.001 ? { silencioIntencional: "director-musical" } : (arranqueDeLaIntro ? { smoothSec: (entradaDelDrop || state.__pasadaDelCompasCero === true) ? 0.06 : 1 } : undefined));
            }
            continue;
          }
          // DOS PALANCAS EN CALIENTE PARA `instrument` (2026-07-31). El usuario lo oye "mucho
          // más alto que el resto" en los electrónicos y hay que afinarlo A OÍDO: medir aquí no
          // sirve, la varianza entre pasadas del mismo género es de 6-8 dB y la corrección que
          // se busca es de ese orden. Así que en vez de otra ronda de medir-adivinar-rebuild,
          // se ajusta desde la consola con el tema sonando:
          //   INSTRUMENT_ES_PROTAGONISTA (inlineado el 2026-10-16: siempre activo) = true   → lo trata como voz principal
          //       (SUBE en el cuerpo: 0,9 en vez de 0,7; y BAJA en los valles: 0 en vez de 0,28)
          //   window.INSTRUMENT_VOL_MUL = 0.6            → recorte directo sobre su objetivo
          //       (baja en TODAS las fases; 1 = neutro. Es la palanca para "suena demasiado")
          let targetMul = PROTAGONIST_TRACKS.has(trackId) ? leadTargetMul : padTargetMul;
          // EL STAB RESPIRABA COMO UN SOLISTA (2026-08-10). `synth_stab` está en
          // PROTAGONIST_TRACKS junto a `lead`, así que recibía `leadTargetMul` y su fader
          // subía como el de una voz principal: medido en gabber, de 0,02 a 0,68, mientras la
          // percusión se mantenía estable entre 0,66 y 0,80. Eso contradice a la tabla
          // objetivo de mezcla, que clasifica `stab` como COLCHÓN, y es lo que el usuario oía
          // como "el stab tapa todo" en los picos. (Era también lo que hacía bailar 6-11 dB
          // las mediciones de eval:balance entre pasadas: según en qué fase cayera la ventana,
          // el stab estaba a 0,02 o a 0,68.)
          //
          // PERO EN ALGÚN GÉNERO EL STAB SÍ ES LA VOZ, y ahí bajarlo lo dejaría sin cantante.
          // La respuesta ya estaba escrita en VOZ_DE_MOTIVO_POR_GENERO (refresh-managed-clip-
          // midi): techno declara `synth_stab` como la voz que lleva el motivo. Y esa misma
          // tabla deja fuera A PROPÓSITO a hardtechno/gabber/hardcore/industrial/minimal, con
          // el motivo exacto de este bug — "cualquier pista melódica se llenaba de una melodía
          // protagonista que PISABA todo". Se pregunta a esa tabla en vez de inventar otra.
          // Sigue en PROTAGONIST_TRACKS para lo demás (no recibe el rescate de capas de los
          // valles: es acompañamiento, no una capa a la que haya que devolver presencia).
          // A/B en caliente: window.STAB_ES_PROTAGONISTA = true lo devuelve a como estaba.
          if (trackId === "synth_stab") {
            const vozDelGenero = (window.VOZ_DE_MOTIVO_POR_GENERO || {})[String(currentGenreForBand || "").toLowerCase()];
            if (vozDelGenero !== "synth_stab") targetMul = padTargetMul;
          }
          if (trackId === "instrument") {
            // RECORTE POR DEFECTO EN ELECTRÓNICOS Y URBANOS (2026-07-31). Medido: `instrument`
            // va 9,5 dB por encima de la siguiente capa melódica en techno y 11,9 en minimal.
            // Meterlo en el gobernador (arriba) solo le quitó 1,9 dB — no basta.
            //
            // Y subir a los demás NO ES OPCIÓN, está medido: el bus de música entra en un
            // limitador con threshold −2 y knee 12, así que de cada 4 dB que le metas salen
            // menos de 2. Con la mezcla pegada al limitador, la única forma de que algo se oiga
            // más es que otra cosa se oiga menos. Así que se baja al que domina, que además es
            // justo lo que pide el oído: "lo que molesta es que TAPA la percusión y todo lo
            // demás". −6 dB lo deja aún como voz principal (queda 3-6 dB sobre el resto) pero
            // sin comerse la mezcla. Knob: window.INSTRUMENT_VOL_MUL (1 = sin recorte).
            const familiaInst = (typeof window.getGenreFamily === "function")
              ? window.getGenreFamily(currentGenreForBand) : null;
            // dark FUERA del recorte (2026-07-31, "dark suena peor que ayer"): es atmosférico
            // —su colchón ES el género— y el déficit de `instrument` se midió en techno/minimal/
            // trance, no en él. Se le acumulaban tres bajadas a la vez (gobernador + recorte +
            // pump) sin haberlo medido nunca.
            // …y TRANCE Y EDM FUERA (2026-11-03, eval:balance --por-bus en dos canciones distintas): allí el recorte hacía lo
            // contrario, `instrument` −21,2/−20,6 dB bajo su objetivo en trance y −15 en edm, con el fader en 0,3. El tapón se midió
            // en techno y minimal, que lo conservan.
            const esAtmosfericoInst = /^(dark|ambient|newage|chillout|cinematic|ingravidez|trance|edm)$/.test(currentGenreForBand);
            const recorteInstrument = Number.isFinite(Number(window.INSTRUMENT_VOL_MUL))
              ? Number(window.INSTRUMENT_VOL_MUL)
              : ((!esAtmosfericoInst && (familiaInst === "electronic" || familiaInst === "urban")) ? 0.5 : 1);
            if (recorteInstrument > 0 && recorteInstrument !== 1) {
              targetMul *= Math.max(0.05, Math.min(1.5, recorteInstrument));
            }
          }
          // ×0.25 dejaba la capa FANTASMA (medido eval:balance afrobeats: arp a
          // −42 dB, 20 dB bajo el beat = "hay un instrumento que ni se oye").
          // 0.45 conserva el contraste descanso→drop pero se percibe como música,
          // no como fuga. Knob: REST_LAYER_MUL.
          const restLayerMul = Number.isFinite(Number(window.REST_LAYER_MUL))
            ? Math.max(0.1, Math.min(1, Number(window.REST_LAYER_MUL))) : 0.45;
          if (trackId === capaQueDescansa && !isDensePhase) targetMul *= restLayerMul;
          if (planSpotlightTrack && trackId === planSpotlightTrack) {
            // El Director Artístico (F5) gradúa el realce: épica/visceral el
            // protagonista manda más (×1.2-1.3 del 15% base), hipnótica menos.
            const focoKnob = (typeof window.ArtisticDirector?.getKnob === "function")
              ? window.ArtisticDirector.getKnob("foco", 1) : 1;
            targetMul = Math.min(1.0, Math.max(targetMul, padTargetMul) * (1 + 0.15 * focoKnob));
            // SUELO DEL PROTAGONISTA: en los valles la respiración hunde los pads
            // a 0.28 — también al que el plan declara protagonista de la sección
            // (medido eval:balance en lofi intro: spotlight=pad a −39 dB, 11 dB
            // bajo el beat = "hay instrumentos que ni escucho"). Quien manda en
            // la sección nunca es inaudible. Knob: SPOTLIGHT_FLOOR (def 0.6).
            const spotlightFloor = Number.isFinite(Number(window.SPOTLIGHT_FLOOR))
              ? Math.max(0, Math.min(1, Number(window.SPOTLIGHT_FLOOR))) : 0.6;
            targetMul = Math.max(targetMul, spotlightFloor);
          }
          // EL PLAN DE CAPAS MANDA sobre la respiración (cazado por
          // validate:audibility en lofi/keys): en los valles el colchón 0.28
          // hundía TAMBIÉN a las capas que el plan declara VIVAS en la sección
          // (lofi intro: keys toca según el plan — "las teclas polvorientas son
          // el alma" — pero quedaba a −44 dB, bajo el propio hiss de vinilo del
          // género = fantasma; y el spotlight, a solas en 0.6, TAPABA el resto).
          // Doble castigo: el plan ya vació capas en "off" — el contraste del
          // valle viene de esos vetos, no de enterrar a las supervivientes.
          // Solo capas de relleno (pad-class): el lead de techno/house SÍ muere
          // en los breaks por diseño (contraste drop↔break) y no se rescata.
          // Knob: PLAN_ACTIVE_FLOOR (def 0.5).
          // DIETA MÓVIL (2026-07-08 noche, "suena denso/pesado y se atasca"): en
          // dispositivo REAL el rescate de capas engorda los valles (más capas
          // simultáneas = más voces + mezcla más densa en un altavoz pequeño).
          // El móvil vuelve al colchón clásico; el escritorio conserva el plan.
          if (isSparsePhase
              && (window.__NGM_REAL_MOBILE !== true)
              && !PROTAGONIST_TRACKS.has(trackId)
              && window.GENRE_SECTION_LAYER_PLANS?.[currentGenreForBand]
              && typeof window.sectionLayerPlanSaysRest === "function"
              && !window.sectionLayerPlanSaysRest(currentGenreForBand, macroPhaseRaw, trackId)) {
            const planActiveFloor = Number.isFinite(Number(window.PLAN_ACTIVE_FLOOR))
              ? Math.max(0, Math.min(1, Number(window.PLAN_ACTIVE_FLOOR))) : 0.5;
            targetMul = Math.max(targetMul, planActiveFloor);
          }
          // Mismo suelo que en la rama del director para la voz de la cita del tema en la intro.
          if (vozDeLaCitaDeIntro(trackId)) targetMul = Math.max(targetMul, 0.5);
          // RESPETO AL AJUSTE MANUAL (2026-07-09): la respiración es el gobernador
          // dominante por compás en no-banda — sin este guard, el fader que el
          // usuario acaba de mover se revertiría al compás siguiente.
          if (typeof window.isChannelVolumeUserHeld === "function" && window.isChannelVolumeUserHeld(trackId)) continue;
          let targetVolume = FULL_MELODIC_VOLUME * targetMul;
          // COLCHÓN POR EXCEPCIÓN (09-08): pad/strings/organ solo donde el género de referencia
          // los tiene (club sin pad en groove, rock sin cuerdas…). Ver colchon-por-excepcion.js.
          if (window.ColchonPorExcepcion) {
            try { targetVolume = window.ColchonPorExcepcion.acotar(currentGenreForBand, macroPhaseRaw, trackId, targetVolume); }
            catch (e) { window.RedDeFallos?.avisar(e, 'ColchonPorExcepcion.acotar (respiración)'); }
          }
          const currentVolume = Number(channel.volume) || 0;
          // Lerp hacia el objetivo (transición suave, no corte seco).
          let nextVolume = arranqueDeLaIntro ? targetVolume : currentVolume + (targetVolume - currentVolume) * SMOOTH_FACTOR;
          // EL LERP ES SUAVE EN AMPLITUD Y BRUTAL EN DECIBELIOS (2026-08-16, oído: "el drill
          // tiene unos cambios de volumen exagerados"). Medido con eval:faders y localizado
          // con un espía en setChannelVolume: en drill, `melody` y `arp` daban saltos de
          // 23,2 y 24,7 dB en UN SOLO compás, mientras el resto de pistas se movía 0,2-2,3.
          // No era un fallo del lerp: ir de 0,03 a 0,5 ES la mitad del camino en amplitud…
          // y +24 dB al oído, que es la escala en la que se escucha. Estas son las capas que
          // entran en el clímax (el hook urbano), así que su recorrido de 30 dB es legítimo;
          // lo que no lo es es darlo de una vez.
          //   Se acota el paso POR COMPÁS en dB: una entrada desde casi nada tarda dos o tres
          // compases en subir, que es un fade de verdad y no un escalón. Knob:
          // window.RESPIRACION_SALTO_MAX_DB (0 lo desactiva).
          const saltoMaxDb = Number.isFinite(Number(window.RESPIRACION_SALTO_MAX_DB))
            ? Math.max(0, Number(window.RESPIRACION_SALTO_MAX_DB)) : 9;   // 12→9 (2026-08-26, plan Salto 2.1: el censo seguía marcando ⚠ a 12 — la entrada pasa de 2 a ~3 compases, fade de verdad)
          // El paso del lerp SIN acotar: el guard anti-spam de abajo se decide con él,
          // no con el paso ya acotado — si no, para volúmenes muy bajos el paso acotado
          // (proporcional a currentVolume) cae bajo el umbral y el canal se queda
          // congelado casi-mudo para siempre (zona muerta < ~0.007).
          const pasoSinAcotar = Math.abs(nextVolume - currentVolume);
          if (saltoMaxDb > 0 && nextVolume > 0.0005 && !arranqueDeLaIntro) {
            // La entrada desde 0 exacto (dB = −∞) también es "una entrada desde casi
            // nada": se siembra un suelo audible-apenas para que la rampa en dB exista
            // (0.01 → objetivo pleno en ~3 compases con el knob por defecto).
            const volumenBase = Math.max(currentVolume, 0.01);
            const saltoDb = 20 * Math.log10(nextVolume / volumenBase);
            if (Math.abs(saltoDb) > saltoMaxDb) {
              nextVolume = volumenBase * Math.pow(10, (saltoDb > 0 ? saltoMaxDb : -saltoMaxDb) / 20);
            }
          }
          // Evitar spamear re-renders si ya estamos prácticamente en el objetivo
          // (medido sobre el paso que el lerp QUERÍA dar, ver arriba).
          if (pasoSinAcotar > 0.02 || Math.abs(nextVolume - currentVolume) > 0.02) {
            // Y el paso que quede se reparte en el AudioParam en vez de escribirse de golpe:
            // sin `smoothSec`, setChannelVolume hace `gain.value = x` y hasta un paso acotado
            // entra como un escalón. Mismo knob que la orquestación por sección.
            const rampaRespiracion = Number.isFinite(Number(window.SECCION_VOLUMEN_RAMPA))
              ? Math.max(0, Number(window.SECCION_VOLUMEN_RAMPA)) : 0.25;   // 0.12→0.25 (2026-08-26): cada paso acotado se reparte en un cuarto de segundo — escalón → pendiente
            setChannelVolume(trackId, nextVolume, arranqueDeLaIntro ? { smoothSec: (entradaDelDrop || state.__pasadaDelCompasCero === true) ? 0.06 : 1 } : (rampaRespiracion > 0 ? { smoothSec: rampaRespiracion } : undefined));
          }
        }
  }

  /** FASE · ELECTRÓNICOS: el barrido de filtro que abre y cierra con la macro-fase. Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function barridoDeFiltroPorCompas({ currentGenreForBand, currentBar, macroPhaseRaw, MELODIC_BREATHE_TRACKS }) {
        if (window.BUILD_FILTER_SWEEP !== false) {
          const esElectronicoEvo = /^(techno|hardtechno|house|deephouse|techhouse|trance|psytrance|goa|acid|minimal|drumandbass|dubstep|breakbeat|edm|gabber|hardcore|industrial|dark|synthwave|jungle|raggamuffin)/.test(String(currentGenreForBand || ''));
          if (esElectronicoEvo) {
            // groove 6500→9000, intro 2600→3600, outro 3200→4200 (2026-09-08): el groove es
            // la mayor parte de la canción y a 6,5 kHz TODAS las capas melódicas iban −13 dB
            // a 12 kHz; el viaje del filtro se conserva (sigue habiendo 4 kHz de recorrido
            // entre groove y peak, y el break sigue cerrando a 1,5 k), pero el reposo ya no
            // es sordo.
            const PERFIL_CUTOFF_FASE = { intro: 3600, groove: 9000, build: 12500, peak: 13500, drop: 13500, break: 1500, final: 13000, outro: 4200 };
            // GOA: el break no se tapa (2026-10-20, ver GOA_BREAK_QUE_SUBE en get-macro-phase-profile): queda al
            // nivel del groove y la subida la hace el filtro de sección, que abre desde la mitad del break.
            const breakDeGoaAbierto = currentGenreForBand === 'goa' && window.GOA_BREAK_QUE_SUBE !== false && macroPhaseRaw === 'break';
            const objetivoCutoff = breakDeGoaAbierto ? PERFIL_CUTOFF_FASE.groove : (PERFIL_CUTOFF_FASE[String(macroPhaseRaw || 'groove')] || 6500);
            // MUTACIÓN TÍMBRICA POR FRONTERA (07-23): la rampa suave hace VIAJAR el filtro, pero un
            // drop de verdad GOLPEA de golpe. Al CRUZAR a una fase de impacto (drop/peak/chorus abre;
            // break cierra), el cutoff SALTA al objetivo ese compás (rampa=1) en vez de tardar ~15 —
            // es el "slam" que marca la frontera. El resto de fases siguen rampando suave.
            const faseCambio = macroPhaseRaw !== state.__soundEvoPrevPhase;
            const faseDeGolpe = /drop|peak|chorus|break/.test(String(macroPhaseRaw || ''));
            const slam = faseCambio && faseDeGolpe;
            const rampaEvo = slam ? 1 : (Number.isFinite(Number(window.SOUND_EVO_RAMP)) ? Number(window.SOUND_EVO_RAMP) : 0.14);
            for (const trackId of MELODIC_BREATHE_TRACKS) {
              const channel = state.channels[trackId];
              if (!channel || channel.muted) continue;
              if (channel.__preSweepFilterCutoff === undefined) channel.__preSweepFilterCutoff = (channel.filterCutoff ?? null);
              // La carta «filtro» de la subida de los duros (baraja-de-builds.js) lleva su propio recorrido: cerrado → abierto.
              const corteDeLaCarta = window.BarajaDeBuilds?.corteDelBuild?.(trackId, currentBar + 1);   // el corte vale para las notas del compás que se compone
              if (Number.isFinite(corteDeLaCarta)) { channel.filterCutoff = Math.max(200, Math.min(16000, corteDeLaCarta)); continue; }
              const base = Number.isFinite(Number(channel.filterCutoff)) ? Number(channel.filterCutoff) : objetivoCutoff;
              channel.filterCutoff = Math.max(200, Math.min(16000, Math.round(base + (objetivoCutoff - base) * rampaEvo)));
            }
            // ── EVOLUCIÓN MULTI-DIMENSIÓN (Fase pendiente del análisis del usuario: "cutoff,
            // resonancia, ancho estéreo, envío delay deberían moverse con intención") ─────────
            // El viaje del loop no es solo el filtro: el ANCHO respira (intro estrecho → peak
            // ancho), el ECO crece en el break (el hueco dub) y la RESONANCIA se afila en el
            // build. Mismo lerp/slam que el cutoff. width→multiplicador del autopan (space-
            // motion), delay→delayWet del máster (sobre la base del género), reso→
            // acidResonanceMul (solo presets resonantes; acid/goa/psy EXCLUIDOS: su grito 303
            // ya tiene dueño). Knob: window.SOUND_EVO_MULTI = false.
            if (window.SOUND_EVO_MULTI !== false) {
              const PERFIL_EVO_MULTI = {
                intro: { width: 0.7, reso: 1.0, delay: 0.9 },
                groove: { width: 1.0, reso: 1.0, delay: 1.0 },
                build: { width: 1.15, reso: 1.3, delay: 1.15 },
                peak: { width: 1.3, reso: 1.1, delay: 1.0 },
                drop: { width: 1.3, reso: 1.1, delay: 1.0 },
                break: { width: 0.85, reso: 0.9, delay: 1.5 },
                final: { width: 1.2, reso: 1.0, delay: 1.1 },
                outro: { width: 0.8, reso: 0.9, delay: 1.3 },
              };
              const evoM = PERFIL_EVO_MULTI[String(macroPhaseRaw || 'groove')] || PERFIL_EVO_MULTI.groove;
              const lerpEvo = (actual, objetivo) => actual + (objetivo - actual) * rampaEvo;
              window.__spaceEvoWidthMul = lerpEvo(Number(window.__spaceEvoWidthMul) || 1, evoM.width);
              const esAcidPropio = /^(acid|goa|psytrance)/.test(String(currentGenreForBand || ''));
              if (!esAcidPropio) {
                state.acidResonanceMul = lerpEvo(Number(state.acidResonanceMul) || 1, evoM.reso);
              }
              // Eco del máster: sobre la BASE que fijó el tono del género (state.delayMix).
              const delayNode = (typeof delayWet !== 'undefined' && delayWet) || window.delayWet;
              const baseDelay = Number(state.delayMix);
              if (delayNode && delayNode.gain && Number.isFinite(baseDelay)) {
                const objetivoDelay = Math.max(0, Math.min(0.6, baseDelay * evoM.delay));
                delayNode.gain.value = lerpEvo(Number(delayNode.gain.value) || baseDelay, objetivoDelay);
              }
            }
          } else {
            // Género NO electrónico: restaurar el techo de filtro previo (no dejar el club pegado).
            for (const trackId of MELODIC_BREATHE_TRACKS) {
              const channel = state.channels[trackId];
              if (!channel || channel.__preSweepFilterCutoff === undefined) continue;
              if (channel.__preSweepFilterCutoff === null) delete channel.filterCutoff;
              else channel.filterCutoff = channel.__preSweepFilterCutoff;
              delete channel.__preSweepFilterCutoff;
            }
            // Multi-dimensión: neutral al salir del mundo electrónico (ancho/reso/eco base).
            if (Number(window.__spaceEvoWidthMul) !== 1) window.__spaceEvoWidthMul = 1;
            if (Number(state.acidResonanceMul) > 1.001 || Number(state.acidResonanceMul) < 0.999) {
              state.acidResonanceMul = 1;
            }
            const delayNodeRestore = (typeof delayWet !== 'undefined' && delayWet) || window.delayWet;
            const baseDelayRestore = Number(state.delayMix);
            if (delayNodeRestore && delayNodeRestore.gain && Number.isFinite(baseDelayRestore)
                && Math.abs(Number(delayNodeRestore.gain.value) - baseDelayRestore) > 0.005) {
              delayNodeRestore.gain.value = baseDelayRestore;
            }
            // ── RESPIRACIÓN DE FILTRO DEL SUEÑO (auditoría 07-23 "microevolución tímbrica, no
            // más notas"): el colchón del sueño (chords/pad) respira MUY lento — el cutoff sube
            // y baja en un ciclo de ~48 compases (850↔1500 Hz), como la respiración de quien
            // duerme. Evolución sin una nota nueva. Restaurado al salir.
            const esSuenoRespira = (typeof window.isIngravidezSleepMode === 'function') && window.isIngravidezSleepMode();
            for (const trackSueno of ['chords', 'pad', 'strings', 'synth_pad']) {
              const canalSueno = state.channels[trackSueno];
              if (!canalSueno) continue;
              if (esSuenoRespira) {
                if (canalSueno.__preSuenoCutoff === undefined) canalSueno.__preSuenoCutoff = (canalSueno.filterCutoff ?? null);
                canalSueno.filterCutoff = Math.round(850 + 650 * (0.5 + 0.5 * Math.sin((2 * Math.PI * currentBar) / 48)));
              } else if (canalSueno.__preSuenoCutoff !== undefined) {
                if (canalSueno.__preSuenoCutoff === null) delete canalSueno.filterCutoff;
                else canalSueno.filterCutoff = canalSueno.__preSuenoCutoff;
                delete canalSueno.__preSuenoCutoff;
              }
            }
          }
          // Recordar la macro-fase de este compás → la mutación por frontera detecta el CRUCE.
          state.__soundEvoPrevPhase = macroPhaseRaw;
        }
  }

  /** FASE · ELECTRÓNICOS: el patrón de batería de la sección (DRUM_PATTERNS por género y sección, receta de charles, variación). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  // EL BOMBO DE HOUSE VA A NEGRAS (10-29, cartas de idioma: 20-44 % de compases con X...X...X...X... en las caras de
  // bombo a negras). Las variantes sorteadas por canción (variantB, hatsShuffle…) y las capas de encima añadían un golpe
  // en CADA compás (X...X...X...X.X.): el pulso de club se volvía cojo. En el house grabado ese golpe es la recogida
  // hacia la sección siguiente.
  // TAMPOCO AL CERRAR LA SECCIÓN (10-30, cartas de classic y peak: 88-89 %, «X...X...X...X... en los 4 compases de cada
  // frase»). El golpe de más se dejaba en el último compás de cada sección como recogida; en el house grabado (Chicago
  // y Nueva York) la recogida es de la caja y la palmada, y el bombo no se mueve: es el suelo de la pista.
  function bomboDeHouseALasNegras(pattern) {
    const bombo = pattern.kick;
    if (!Array.isArray(bombo) || bombo.length !== 16 || ![0, 4, 8, 12].every((paso) => Number(bombo[paso]) > 0)) return pattern;
    return { ...pattern, kick: bombo.map((golpe, paso) => (paso % 4 === 0 ? golpe : 0)) };
  }

  // …Y EN EL RESTO DEL CLUB DE BOMBO A NEGRAS (11-17, juez de electrónicos: techhouse click 36 %, edm festival 25-63 %,
  // electro 43 %, tech-oscuro 57 %: el golpe de más de variantB, bigroom o rolling en cada compás). Sus cartas piden lo
  // mismo que house, pero solo en groove y pico: el redoble de bombo de la subida es del idioma y se queda. Fuera las
  // caras cuya carta pide bombo roto (braindance; future-bass y uk-garage no llevan las cuatro negras y la guarda no las toca).
  function llevaBomboDeClub(genero, seccion, receta) {
    if (genero === "house") return true;
    return /^(deephouse|techhouse|techno|minimal|acid|edm)$/.test(genero) && /^(verse|drop|loop)$/.test(String(seccion || ""))
      && String((receta && receta.name) || "") !== "braindance";
  }

  function patronDeBateriaDeLaSeccion({ drumPatterns, drumGenreForBar, currentBar }) {
      if (window.DirigirLaBanda?.soloDeBateria?.()) return;   // el solo de la caja de ritmos lo escribe DirigirLaBanda en el 1 exacto (ver allí)
      if (drumPatterns && typeof applyBandDrumPattern === "function") {
        // LA BATERÍA CAE EN SU UNO (2026-10-29): la fase viva cambia al FINAL de este ciclo, así que con ella el primer
        // compás de cada sección sonaba con la batería de la anterior (el drop entraba con el charles del build).
        // Se pregunta la fase del compás que va a sonar, la misma línea de secciones que siguen las capas melódicas.
        const faseDelCompasQueSuena = window.getAutoComposerPhaseAtBar?.(currentBar)?.key;
        const sectionName = state.autoComposerBandSection
          || (window.getAutoComposerSectionKey?.(faseDelCompasQueSuena || state.autoComposerMacroPhase) || "verse");
        let pattern = drumPatterns[sectionName] || drumPatterns.verse || drumPatterns.chorus;
        let palmadaDeLaCara = null;
        // EL ESQUELETO DEL TRANCE NO SE TOCA (2026-09-24, "poco machacón" frente a seis temas de trance
        // y progresivo de netlabels CC). Grabado con el arnés, el charles cambiaba en CADA compás, el
        // bombo metía golpes de más (X...X...X.X.X..X) y la palmada caía una semicorchea antes (pasos
        // 3 y 11). El patrón escrito es correcto; lo deformaban las cuatro capas de abajo: la batería
        // aprendida, el molde de charles por canción, la densidad por receta y la rotación de Strudel.
        // En trance (y en las caras progresivas) el empuje ES la repetición exacta: sale el patrón tal
        // cual, redobles del build incluidos.
        const recetaDelEsqueleto = (typeof window.getActiveSongRecipe === "function" && window.getActiveSongRecipe()) || {};
        const esqueletoFijo = drumGenreForBar === "trance" || String(recetaDelEsqueleto.name || "") === "progressive";
        if (esqueletoFijo && pattern) {
          applyBandDrumPattern(window.BaseCompuesta?.charlesDeTrance?.(pattern, drumGenreForBar) || pattern, drumGenreForBar);
          pattern = null;
        }
        // Intercept con variante aprendida via SymbolicComposer (gated, duplicate-safe).
        // Todo el bloque usa drumGenreForBar (el género sorteado por la mezcla) para
        // que patrón, variante aprendida y Strudel sean coherentes entre sí.
        if (pattern && window.SymbolicComposer?.generateDrumsForGenre) {
          pattern = window.SymbolicComposer.generateDrumsForGenre(drumGenreForBar, pattern);
        }
        // GROOVE de canción: molde de hihat distinto por canción (sembrado en el reroll,
        // estable durante el tema) para que la BASE no suene igual entre canciones del
        // mismo género. Va antes de la receta y de la variación Strudel por compás, que
        // respiran encima. NUNCA toca kick/snare.
        if (pattern && typeof window.applySongGrooveVariation === "function") {
          pattern = window.applySongGrooveVariation(pattern, drumGenreForBar);
        }
        // SUB-ESTILO de canción (receta del reroll): el feel modula SOLO los
        // HIHATS (deep-dub/balada → menos 16avos; peaktime/driving → más).
        // kick/snare NUNCA se tocan (quitar kicks rompe el motor del género —
        // por eso la densidad de drums por receta no se aplicó de forma global).
        if (pattern && Array.isArray(pattern.hihat)
            && typeof window.getActiveSongRecipe === "function"
            && typeof applyPatternSectionModifier === "function") {
          const recipeForDrums = window.getActiveSongRecipe();
          const recipeEnergyForHats = (recipeForDrums && Number.isFinite(recipeForDrums.energy))
            ? recipeForDrums.energy : null;
          if (recipeEnergyForHats !== null && Math.abs(recipeEnergyForHats - 1) > 0.02) {
            const hatDensity = Math.max(0.7, Math.min(1.25, recipeEnergyForHats));
            // El feel es de la CANCIÓN y la sección: el mismo dado en cada compás (antes Math.random por compás).
            const dadoDelFeel = window.StrudelPatterns ? window.StrudelPatterns.mulberry32(window.StrudelPatterns.hashSeed(drumGenreForBar, Number(state.autoComposerSongVariant) || 0, `feel:${sectionName}`)) : undefined;
            pattern = { ...pattern, hihat: applyPatternSectionModifier(pattern.hihat, { density: hatDensity, azar: dadoDelFeel }) };
          }
        }
        // Variación rítmica estilo Strudel/TidalCycles (rotación por ciclo + degradeBy +
        // euclídeo opcional) SOLO en los hihats, sembrada por (género, compás): rompe la
        // monotonía sin tocar kick/snare. Va DESPUÉS del modificador de receta y ANTES de
        // volcar a state.patterns. Flag: window.STRUDEL_DRUM_VARIATION.
        // El charles de techno peaktime sale del mapa de importancia del Grids (charles-de-grids.js).
        if (pattern && window.CharlesDeGrids) pattern = window.CharlesDeGrids.aplicar(pattern, drumGenreForBar, sectionName);
        if (pattern && typeof window.applyStrudelDrumVariation === "function") {
          pattern = window.applyStrudelDrumVariation(pattern, drumGenreForBar, currentBar);
        }
        // LA VARIANTE SORTEADA, POR FIN AUDIBLE (2026-10-11, trampa en el banco de house: la canción
        // sorteaba garageRoto y el bombo sonaba a negras). Este volcado por compás de DRUM_PATTERNS
        // pisaba la variante de la canción (song-drum-variant.js) en CADA compás: solo sobrevivían las
        // que impone una cara. Ahora el esqueleto (bombo, caja, palmada) es el de la variante; el
        // charles sigue siendo el de la sección. Solo las pistas que la variante cambia respecto a la
        // base del género. Va al FINAL, tras la batería aprendida (SymbolicComposer, que la
        // devolvía a negras al tercer compás) y las capas de charles. Empezó por house; el 2026-10-11 (revisión de
        // electrónicos, «dale a todas») pasa a TODO género que llega a este volcado: unos 25 (techno, minimal, dnb,
        // dubstep, psy, los duros, urbanos…) tenían variantes que nunca habían sonado. Trance y las caras
        // progressive salen antes por TRANCE_ESQUELETO_FIJO (pattern = null): su empuje es la repetición exacta.
        // Knob: window.VARIANTE_SORTEADA_SUENA = false (ninguno) · = 'house' (solo house, lo de antes).
        const generosConVariante = window.VARIANTE_SORTEADA_SUENA === 'house' ? /^(house)$/ : /./;
        if (pattern && window.VARIANTE_SORTEADA_SUENA !== false && generosConVariante.test(drumGenreForBar)
            && typeof window.getAutoComposerSongDrumPatterns === "function") {
          const deLaCancion = window.getAutoComposerSongDrumPatterns(drumGenreForBar, sectionName);
          const baseDelGenero = (window.AUTO_COMPOSER_GENRE_PATTERNS || {})[drumGenreForBar] || {};
          if (deLaCancion) {
            const esqueleto = {};
            // LA CARA QUE TRAE SU GROOVE TRAE SU CHARLES (2026-10-30, disco: el charles de philly no sonó nunca). Ese groove ya apaga
            // el molde de charles (strudel-drum-variation); sin esto, su charles era siempre el de la sección. Un break mudo se respeta.
            const recetaDelGroove = state.autoComposerSongRecipe;
            const caraConGroove = recetaDelGroove && recetaDelGroove.drumVariant && String(recetaDelGroove.genre || "").toLowerCase() === drumGenreForBar && (pattern.hihat || []).some((golpe) => Number(golpe) > 0 || golpe === true);
            // LA QUE ELIGIÓ LA CARA SUENA AUNQUE SEA LA BASE (2026-11-12, juez de caras en hard techno: las cartas piden bombo
            // a negras, las caras declaran `golpeSeco` —que ES el bombo base— y aquí se descartaba por igual a la base, así que
            // sonaba el de la sección: corcheas en el 100 % de los compases). La comparación con la base evita pisar las
            // secciones con una copia de la base; si la variante la pidió la cara, es su batería y va entera.
            const varianteDeLaCancion = String(state.autoComposerSongDrumVariant || "");
            const laEligioLaCara = Boolean(recetaDelGroove && varianteDeLaCancion
              && (recetaDelGroove.drumVariant === varianteDeLaCancion
                || (Array.isArray(recetaDelGroove.variantesDeBateria) && recetaDelGroove.variantesDeBateria.includes(varianteDeLaCancion))));
            // …y el charles de la que eligió la cara también, salvo que la cara tenga el del mapa (charles-de-grids.js): desde el 12-17 las plantillas lo tapaban en seis de las siete caras de techno y quedaban tres dibujos (12-27).
            for (const pista of (caraConGroove || (laEligioLaCara && !window.CharlesDeGrids?.llevaElCharles?.(drumGenreForBar) && (pattern.hihat || []).some((golpe) => Number(golpe) > 0 || golpe === true))) ? ["kick", "snare", "clap", "hihat"] : ["kick", "snare", "clap"]) {
              const propia = deLaCancion[pista];
              const base = baseDelGenero[pista];
              if (Array.isArray(propia) && (laEligioLaCara || !(Array.isArray(base) && propia.every((paso, indice) => Number(paso) === Number(base[indice]))))) {
                esqueleto[pista] = propia.slice();
              }
            }
            if (Object.keys(esqueleto).length) pattern = { ...pattern, ...esqueleto, ...(esqueleto.hihat && Array.isArray(deLaCancion.hihatOpenness) ? { hihatOpenness: deLaCancion.hihatOpenness.slice() } : {}) };   // el charles de la cara trae su apertura (goa: el abierto a contratiempo)
            // La palmada de la cara: applyBandDrumPattern pone bombo, caja y charles, pero NO la palmada, que se quedaba la
            // de la sección (hard techno: ..X.X.X.....X... con la carta pidiendo 2 y 4). Se escribe abajo, tras aplicar.
            if (laEligioLaCara && Array.isArray(esqueleto.clap)) palmadaDeLaCara = esqueleto.clap;
          }
        }
        if (pattern && llevaBomboDeClub(drumGenreForBar, sectionName, recetaDelEsqueleto)) pattern = bomboDeHouseALasNegras(pattern);
        // EL BREAK TROCEADO DEL DNB (break-troceado.js): bombo y caja de un bucle de dos compases por
        // canción, editado en las juntas de la frase. Al final, para que ni la batería aprendida ni la
        // variante de canción lo pisen; el charles sigue siendo el de la sección.
        if (pattern && window.BreakTroceado) pattern = window.BreakTroceado.aplicarAlPatron(pattern, drumGenreForBar);
        // El break de medio tiempo del hard techno (baraja de breaks): el bombo en el 1 y el 3, aunque el break no lo traiga.
        if (pattern && String(faseDelCompasQueSuena || state.autoComposerMacroPhase || "") === "break" && window.BarajaDeBreaks?.tipoDeBreak?.() === "medio-tiempo") pattern = { ...pattern, kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0] };
        if (pattern && Array.isArray(pattern.snare) && String(drumGenreForBar || "").toLowerCase() === "hiphop" && !/^(break|intro|outro)$/.test(String(faseDelCompasQueSuena || state.autoComposerMacroPhase || ""))) pattern = { ...pattern, snare: pattern.snare.map((golpe, paso) => ((paso === 4 || paso === 12) ? 1 : golpe)) };   // el 2 y el 4 del hip-hop (11-24, ver apply-genre-drum-fill)
        if (pattern) applyBandDrumPattern(pattern, drumGenreForBar);
        if (pattern && palmadaDeLaCara && Array.isArray(state.patterns?.clap) && !state.lockedTracks?.has("clap")) {
          for (let paso = 0; paso < state.patterns.clap.length; paso += 1) state.patterns.clap[paso] = Boolean(palmadaDeLaCara[paso]);
          if (typeof window.syncPatternToBank === "function") window.syncPatternToBank("clap");
        }
        window.DirigirLaBanda?.contesta?.reponerTuRitmo?.();   // el ritmo que el oyente le ha dado a la caja (la-banda-contesta.js) no se pisa
      }
  }

  /** FASE · ELECTRÓNICOS: los volúmenes objetivo de las capas según la macro-fase (intro, break, build, drop), la respiración por pista y el barrido de filtro. Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function volumenesPorFaseDeElectronicos({ currentGenreForBand, currentBar }) {
      if ((typeof setChannelVolume === "function")
          && state.channels) {
        // Capas melódicas/armónicas que "entran y salen". La base rítmica
        // (kick/snare/hihat/clap/perc/drums) y el grave (bass/bass_synth/reese/
        // sub) NO están aquí: nunca se atenúan.
        // ¿Y SI LA BASE TAMBIÉN RESPIRA? (2026-08-11, "breakbeat suena monótono y podría
        // narrar más" / "en dark se ha perdido la gramática"). Medido en breakbeat: reese,
        // bass_synth, kick y snare CLAVADOS en 0,80 de principio a fin — solo el lead respira
        // (0,02-0,82). Y el arco dinámico de la canción entera se queda en 2-3 dB, cuando la
        // gramática de un breakbeat ES que el bajo desaparezca en el break y vuelva en el
        // drop. Con la base fija, no hay drop: hay una pared.
        //
        // APAGADO POR DEFECTO A PROPÓSITO: en techno/minimal el machaque constante SÍ es la
        // identidad del género, y esto es una decisión artística que se valida con el OÍDO,
        // no con una sonda. Para probarlo en caliente, con el tema sonando:
        //     window.AUTODJ_BASE_RESPIRA = true
        // Afecta solo a los géneros de DROP (los que viven del contraste break↔drop), nunca
        // a los hipnóticos. Si convence, se cambia el default y se retira el knob.
        //
        // RESERVA MEDIDA, léela antes de activarlo: tal como está, la base respira PERO
        // pierde techo — el reese pasa de estar clavado en 0,80 a moverse entre 0,45 y 0,61,
        // así que gana contraste y pierde pegada en el drop. Lo suyo sería que bajara en los
        // valles SIN perder el 0,80 del clímax (atenuación relativa, no target absoluto);
        // eso es trabajo aparte. Esto es un experimento para poder OÍR la idea, no la forma
        // final de hacerla.
        const GENEROS_DE_DROP = /^(breakbeat|drumandbass|dubstep|jungle|edm|trance|psytrance|goa|bigroom)/;
        const baseRespira = window.AUTODJ_BASE_RESPIRA === true
          && GENEROS_DE_DROP.test(String(currentGenreForBand || "").toLowerCase());
        const BASE_BREATHE_TRACKS = baseRespira
          ? ["bass", "bass_synth", "reese", "sub", "kick", "snare"]
          : [];
        const MELODIC_BREATHE_TRACKS = [
          "lead", "melody", "pad", "synth_pad", "arp",
          "synth_stab", "chords", "keys", "strings", "brass",
          // flute: sin ella aquí, el gobernador nunca visitaba la flauta → la partitura de flauta
          // del Director Musical (celta/indio: "la flauta entra POR SECCIONES", el diálogo que
          // faltaba) era un NO-OP. Además la flauta respira ahora con la banda como el resto de
          // voces melódicas en vez de quedar como drone estático (queja histórica del celta).
          "flute",
          // "instrument": EL ÚNICO CANAL MELÓDICO QUE SE QUEDABA FUERA (2026-07-31).
          // Oído del usuario: "en techno el instrumento suena mucho más alto que el resto, y
          // creo que pasa parecido en muchos electrónicos". Medido, y es exactamente eso:
          // techno +9,5 dB sobre la siguiente capa melódica, minimal +11,9, trance +2,2.
          //
          // La causa no era su ganancia: era que esta lista es la del gobernador que corre CADA
          // COMPÁS —el dominante en todo lo que no es banda— y `instrument` no estaba en ella.
          // Así que mientras las demás capas suben y bajan con la fase (0,28 en los valles, 0,7
          // de relleno, 1,0 en el clímax), esta se quedaba PLANA en lo que le hubiera dejado el
          // lazo lento, sonando siempre igual de fuerte. En los electrónicos se nota más porque
          // ahí `instrument` lleva material de verdad (171 notas en techno, 195 en minimal),
          // mientras que los géneros de banda usan roles con nombre y ni pasan por aquí.
          //
          // Entra como capa de RELLENO, no como protagonista: la corrección va hacia abajo, que
          // es lo que pide el oído, y donde de verdad manda ya lo rescata el suelo del
          // spotlight del plan de capas. Si en algún género se queda corto, el sitio es
          // PROTAGONIST_TRACKS, no subirle el fader.
          "instrument",
        ];
        // La base entra al mismo gobernador que las capas melódicas: así respira con la
        // fase (valle 0,28 · relleno 0,7 · clímax 1,0) en vez de quedarse plana en 0,80.
        if (BASE_BREATHE_TRACKS.length) MELODIC_BREATHE_TRACKS.push(...BASE_BREATHE_TRACKS);
        // LA CAMA DE TECHNO (2026-09-16 noche, sonda: texture con notas escritas y fader 0 en groove, build
        // y pico). La siembra la ponía a 0 en la intro y ningún gobernador la volvía a subir porque no estaba
        // en esta lista. Solo techno: su papel por fase lo declara el Director y lo acota ColchonPorExcepcion.
        if (String(currentGenreForBand || '').toLowerCase() === 'techno') MELODIC_BREATHE_TRACKS.push("texture");

        // Fase macro → multiplicador objetivo por tipo de capa.
        // LA MEZCLA CAE EN SU UNO (2026-10-29, como la batería en 007006c4): la fase viva cambia al FINAL del ciclo y esto
        // corre antes, así que los faders y el filtro de cada sección llegaban un compás tarde (medido en trance #3: el
        // drop sonaba con la mezcla del build). Se lee la fase del compás que va a sonar.
        const macroPhaseRaw = String(window.getAutoComposerPhaseAtBar?.(currentBar)?.key || state.autoComposerMacroPhase || "groove").toLowerCase();
        const phaseSectionKey = window.getAutoComposerSectionKey
          ? window.getAutoComposerSectionKey(macroPhaseRaw)
          : macroPhaseRaw;
        // getAutoComposerSectionKey: intro/outro→break, build→build, peak/chorus→drop, groove→verse.
        const isSparsePhase = phaseSectionKey === "break"
          || /intro|outro|break|breakdown/.test(macroPhaseRaw);
        const isBuildPhase = phaseSectionKey === "build" || /build/.test(macroPhaseRaw);
        const isDensePhase = phaseSectionKey === "drop"
          || /drop|peak|chorus/.test(macroPhaseRaw);

        // Volumen objetivo (multiplicador 0..1) de las capas melódicas por fase.
        // En sparse dejamos UN elemento melódico tenue (la primera capa disponible)
        // para que no quede solo percusión muerta; el resto baja mucho.
        // Conservador: nunca a 0 absoluto en pad (deja cola), bajada gradual.
        let leadTargetMul;   // lead/melody/arp/stab (capas "protagonistas")
        let padTargetMul;    // pad/strings/chords/keys (relleno armónico/atmósfera)
        const isAtmosphericGenre = /^(ingravidez|ambient|newage|chillout|cinematic|dark)$/.test(currentGenreForBand);
        // GÉNEROS DE MELODÍA CONTINUA (folk/world/étnicos): la TONADA es el hilo del tema
        // (fiddle/whistle/gaita en celta, oud/ney en árabe, sitar en indio…) y NO desaparece
        // en intro/break como hace el "drop" de la electrónica. BUG cazado con spy de setter:
        // en celta el lead se mandaba a leadTargetMul=0.0 en las fases sparse → la melodía se
        // DESVANECÍA a silencio (medido: el volumen del lead se halvaba compás a compás
        // 0.54→0.27→0.13→0.06→0.03 hasta quedar mudo, y las canciones pasan buena parte del
        // tiempo en intro/break). Estos géneros mantienen el lead presente en los valles.
        const isMelodyContinuousGenre = /^(celtic|celta|folk|folkatl|arabic|maqam|oriental|indian|raga|world|flamenco|klezmer|balkan|andino|nativeamerican|gaita|tango|bluegrass|country)$/.test(currentGenreForBand);
        // FAMILIA PSY/TRANCE (acid/goa/psytrance/trance): el LEAD ácido (303) y el ARP de
        // semicorcheas SON la firma psicodélica del género — el 303 burbujea de forma
        // CONTINUA, también a través del breakdown. Mismo bug que el celta: en las fases
        // sparse caían a leadTargetMul=0.0 → el tema "empieza bien (drop) y luego no parece
        // goa (intro/break)" porque desaparecían acid y arp. Mantienen presencia (dipped,
        // no muda) en los valles. NO incluye techno/house/dnb: esos sí vacían el lead en
        // los breaks por diseño (su drama es el contraste drop↔break).
        const isPsyTranceLeadGenre = /^(acid|goa|psytrance|trance)$/.test(currentGenreForBand);
        ({ leadTargetMul, padTargetMul } = objetivosDeLasCapasPorFase({ leadTargetMul, padTargetMul, isSparsePhase, currentGenreForBand, isMelodyContinuousGenre, isPsyTranceLeadGenre, isAtmosphericGenre, isBuildPhase, isDensePhase }));
        // EL DROP NO ENTIERRA LA PERCUSIÓN (2026-08-01, oído: "de repente se suben todos
        // los instrumentos y tapan al resto"): en electrónicos/urbanos los melódicos
        // reciben DOBLE subida en las fases densas —el fader de esta respiración (valle
        // 0.28 → peak 1.0 ≈ +11 dB) Y el empuje de velocity por fase— mientras la
        // percusión solo recibe la de velocity. Techo del fader melódico en fases no
        // valle: el contraste valle↔drop se conserva (≈ +9 dB) sin el muro que tapa el
        // beat de golpe. Knob: window.ELECTRONIC_DENSE_CAP (def 0.82; 1 = sin techo).
        {
          const familiaRespiracion = (typeof window.getGenreFamily === "function")
            ? window.getGenreFamily(currentGenreForBand) : null;
          if ((familiaRespiracion === "electronic" || familiaRespiracion === "urban") && !isSparsePhase) {
            const techoDenso = Number.isFinite(Number(window.ELECTRONIC_DENSE_CAP))
              ? Math.max(0.4, Math.min(1, Number(window.ELECTRONIC_DENSE_CAP))) : 0.82;
            leadTargetMul = Math.min(leadTargetMul, techoDenso);
            padTargetMul = Math.min(padTargetMul, techoDenso * 0.85);
          }
        }

        // DOS PALANCAS PARA EL COLCHÓN MELÓDICO ENTERO (2026-07-31). Oído del usuario: "los
        // demás se oyen muy bajos aunque suba el volumen al máximo". Y tiene razón en que el
        // fader no le sirve: la respiración deja las capas de relleno en 0,595, así que su
        // recorrido hasta el tope son +4,4 dB, y en techno el pad mide 17 dB por debajo de la
        // batería. Con esa distancia, el fader del mixer no es la herramienta.
        // Las dos que SÍ mueven todo el colchón, en caliente y con el tema sonando:
        //   window.MUL_PROTAGONISTA = 1.15   escala lead/melody/arp/synth_stab
        //   window.MUL_RELLENO      = 1.30   escala pad/chords/keys/strings/instrument…
        // Se aplican DESPUÉS de decidir la fase, así que la dinámica intro/build/clímax se
        // conserva entera: solo se mueve el punto de partida. Cuando el oído dé el número, se
        // fija en la tabla de fase de arriba y se quitan.
        {
          const escalaLead = Number(window.MUL_PROTAGONISTA);
          if (Number.isFinite(escalaLead) && escalaLead > 0) {
            leadTargetMul = Math.max(0, Math.min(1.2, leadTargetMul * escalaLead));
          }
          const escalaRelleno = Number(window.MUL_RELLENO);
          if (Number.isFinite(escalaRelleno) && escalaRelleno > 0) {
            padTargetMul = Math.max(0, Math.min(1.2, padTargetMul * escalaRelleno));
          }
        }

        // Volumen "pleno" de referencia para una capa melódica electrónica.
        const FULL_MELODIC_VOLUME = 0.85;
        // Factor de suavizado por compás (0..1): cuánto nos acercamos al objetivo.
        const SMOOTH_FACTOR = 0.5;

        // ARREGLO SORTEADO POR CANCIÓN: el reroll elige una "capa que descansa"
        // (state.autoComposerSongRestLayer) — esa capa se atenúa fuerte en el cuerpo
        // del tema y solo ENTRA en el drop/peak → dos canciones del mismo género
        // tienen FORMA distinta (antes la orquestación por fase era idéntica siempre).
        const capaQueDescansa = String(state.autoComposerSongRestLayer || "");

        // PROTAGONISTA DE LA SECCIÓN (plan de capas, dramaturgia Fase 2): el plan
        // declara quién manda en cada sección (chords en el groove, lead en el peak…).
        // Realce focal moderado — el contraste grande ya lo dan las entradas/salidas
        // de notas del propio plan (section-layer-plan.js); esto solo enfoca el oído.
        // LA INTRO ARRANCA DESDE SU NIVEL, NO DESDE EL FINAL ANTERIOR (2026-09-10, sonda de faders en
        // ambient): el primer compás de la canción heredaba el fader del final (0,56) y el lerp + el
        // límite de 9 dB tardaban seis compases en bajarlo — una V: la intro se apagaba antes de crecer.
        // En ese compás cada voz va directa a su objetivo con una rampa de 1 s (no un escalón seco:
        // los géneros de club no tienen aire entre canciones).
        //   No vale "compás 0 de la canción": esta respiración corre ANTES de que
        // applyAutoComposerMacroStructure publique la fase del compás, así que en el compás 0 aún ve
        // la fase del final y en el 1 ya es intro pero el contador vale 1 — nunca coincidían y el
        // arranque solo actuaba al empezar la sesión. Se marca el primer compás de CADA canción en
        // que se ve la intro; la clave lleva el género porque un cambio de género pone la base a 0.
        const claveDeCancionParaLaIntro = `${state.autoComposerGenre || ""}|${state.__songBoundaryBase ?? ""}`;
        const arranqueDeLaIntro = (macroPhaseRaw === "intro")
          && state.__introArrancadaEnCancion !== claveDeCancionParaLaIntro;
        if (arranqueDeLaIntro) state.__introArrancadaEnCancion = claveDeCancionParaLaIntro;
        const planSpotlightTrack = typeof window.sectionLayerPlanSpotlight === "function"
          ? window.sectionLayerPlanSpotlight(currentGenreForBand, macroPhaseRaw)
          : null;

        // EL DROP GOLPEA (2026-10-29): con el lerp del 50 % por compás la melodía del drop entraba a 0,37 y llegaba a 0,81
        // dos compases después (trance #3) — un drop que se va llenando. En la ENTRADA al drop de un género de club cada
        // capa va directa a su nivel con una rampa de 60 ms, como el arranque de la intro. Solo club: el tope de 9 dB por
        // compás nació de los saltos de drill (urbano, 08-16) y ahí sigue.
        const faseDelCompasAnterior = String(window.getAutoComposerPhaseAtBar?.(currentBar - 1)?.key || "").toLowerCase();
        const entradaDelDrop = isDensePhase && window.getGenreFamily?.(String(currentGenreForBand || "").toLowerCase()) === "electronic"
          && window.getAutoComposerSectionKey?.(faseDelCompasAnterior) !== "drop";
        respiracionDeCapasMelodicas({ MELODIC_BREATHE_TRACKS, currentGenreForBand, macroPhaseRaw, FULL_MELODIC_VOLUME, arranqueDeLaIntro: arranqueDeLaIntro || entradaDelDrop, entradaDelDrop, SMOOTH_FACTOR, leadTargetMul, padTargetMul, capaQueDescansa, isDensePhase, planSpotlightTrack, isSparsePhase });

        // EVOLUCIÓN TÍMBRICA POR FASE (07-23, "5 min sin cambiar el sonido = loop congelado"):
        // el cutoff de las capas synth VIAJA por macro-fase — intro cerrado(2.6k) → groove
        // medio(6.5k) → build/peak abriendo(13.5k) → BREAK filtrado(1.5k, el momento tenso) →
        // outro cerrando(3.2k). Rampeado suave (~0.14/compás → movimiento de ~15-20 compases)
        // = el "viaje" del filtro que hace que la electrónica EVOLUCIONE, no solo cambie de
        // patrón. Entra por channels[id].filterCutoff (cap de trackFilter en trigger-one-shot,
        // samples Y synths); r142 lo hace respirar DENTRO de ese techo. Solo electrónicos (los
        // acústicos no quieren el filtro de club); al salir del género se restaura el techo previo.
        // (Sustituye al viejo BUILD_FILTER_SWEEP, que solo abría en el build.) Opt-out: BUILD_FILTER_SWEEP=false.
        barridoDeFiltroPorCompas({ currentGenreForBand, currentBar, macroPhaseRaw, MELODIC_BREATHE_TRACKS });

        // RESONANCIA DEL 303 EN EL BUILD ("acidSweep"): el sweep de arriba ABRE el cutoff;
        // esto añade el GRITO resonante. En acid/goa/psytrance la Q de las voces resonantes
        // (presets con q>=6: acid/303) SUBE progresivamente durante el build → el squelch se
        // afila y "llora" hacia el drop, el gesto clásico del 303. Lo lee trigger-one-shot
        // vía state.acidResonanceMul (1 = neutro). Fuera del build se restaura a 1.
        if (/^(acid|goa|psytrance)$/.test(currentGenreForBand)) {
          if (isBuildPhase) {
            state.__acidResBars = (state.__acidResBars || 0) + 1;
            const progresoResonancia = Math.min(1, state.__acidResBars / 8);
            state.acidResonanceMul = 1 + progresoResonancia * 0.6; // 1.0 → 1.6 hacia el drop
          } else if (state.__acidResBars) {
            state.__acidResBars = 0;
            state.acidResonanceMul = 1;
          }
        } else if (state.acidResonanceMul && state.acidResonanceMul !== 1) {
          // Salimos de acid-family o se desactivó: no contaminar el siguiente género.
          state.__acidResBars = 0;
          state.acidResonanceMul = 1;
        }
      }
  }

  /**
   * FASE DEL COMPÁS · ELECTRÓNICOS (PLAN-DIEZ F9.4, 2026-10-17). Era un bloque de 796 líneas dentro de
   * runAutoComposerBar: el patrón de batería por sección de los géneros sin BandComposer, la respiración de
   * las capas melódicas en el drop, los volúmenes por sección y el barrido de filtro del build. Solo LEE lo
   * que recibe; no escribe ningún local del compás ni corta su flujo. Cuerpo movido tal cual.
   */
  function compasElectronicoPorCompas({ bandGenreCheckEachBar, currentGenreForBand, currentBar }) {
      // ALIAS por familia (mismo patrón que hook-helpers): hiphop/dark/edm/chillout no
      // tienen entrada propia en DRUM_PATTERNS → el bloque entero se saltaba y esos 4
      // géneros se quedaban con los drums CONGELADOS en lo sembrado (ni patrón por
      // sección, ni receta de hats, ni variación Strudel).
      const DRUM_PATTERN_GENRE_ALIAS = { hiphop: "trap", dark: "techno", edm: "house", chillout: "lofi" };
      const drumPatternsTable = window._autoDjBandComposer?.DRUM_PATTERNS;
      // MEZCLA DE GÉNEROS también en la BATERÍA, por compás: applyBlendedGenreSettings
      // mezclaba el patrón en los ticks de variación pero ESTE bloque lo PISABA al
      // compás siguiente con el patrón del primario → la batería del 2º género no se
      // oía nunca ("creo que no se mezclan"). Dado por compás (prob = blend) entre el
      // patrón del primario y el del secundario (solo si el secundario es electrónico
      // con patrón propio). La fusión banda×electrónico tiene su propio sistema por
      // CAPAS (genre-fusion) → con fusión activa no se sortea.
      let drumGenreForBar = currentGenreForBand;
      if (typeof window.getBlendedGenre === "function"
          && !(typeof window.isGenreFusionActive === "function" && window.isGenreFusionActive())) {
        const blendCandidate = window.getBlendedGenre();
        const candidateIsBand = typeof isBandGenre === "function" && isBandGenre(blendCandidate);
        if (!candidateIsBand
            && (drumPatternsTable?.[blendCandidate] || drumPatternsTable?.[DRUM_PATTERN_GENRE_ALIAS[blendCandidate]])) {
          drumGenreForBar = blendCandidate;
        }
      }
      let drumPatterns = drumPatternsTable?.[drumGenreForBar]
        || drumPatternsTable?.[DRUM_PATTERN_GENRE_ALIAS[drumGenreForBar]];
      // LA BASE SIN TABLA DE BATERÍA (2026-10-06, techno + flamenco al 65 %): si el reparto dio la base al
      // otro género y ese género no tiene patrón en DRUM_PATTERNS (flamenco: cajón y palmas viven en el
      // secuenciador, AUTO_COMPOSER_GENRE_PATTERNS), aquí se seguía aplicando el 4x4 del primario y el
      // pulso no cambiaba nunca. Se deja en paz la rejilla: applyBlendedGenreSettings ya la escribió con
      // el patrón entero de la base.
      const baseDelReparto = window.RepartoDePapeles && window.RepartoDePapeles.generoDe("base");
      if (baseDelReparto && baseDelReparto !== currentGenreForBand && drumGenreForBar !== baseDelReparto
          && window.AUTO_COMPOSER_GENRE_PATTERNS && window.AUTO_COMPOSER_GENRE_PATTERNS[baseDelReparto]) {
        drumPatterns = null;
      }
      patronDeBateriaDeLaSeccion({ drumPatterns, drumGenreForBar, currentBar });

      // CELTA (no es género de banda y NO tiene patrón en DRUM_PATTERNS → el bloque de arriba
      // se salta y la batería se quedaba CONGELADA con el patrón caótico del género anterior).
      // applyCeltaDrums escribe el bodhrán/pandero idiomático por compás/sub-género. Corre
      // SIEMPRE para celta (override incondicional). Se autogestiona por género. Knob: CELTA_DRUMS.
      if (typeof window.applyCeltaDrums === "function") window.applyCeltaDrums(state);
      // ARCO DE SECCIÓN acústico/étnico (2026-07-21): celta/gypsyswing/flamenco/balkan/árabe/
      // indio/nativo/orquestal no son géneros de banda → NO tenían el motor verse/chorus/bridge
      // de band-composer y sonaban planos (todas las pistas SIEMPRE, densidad constante = loop).
      // Este motor da estrofa/estribillo/puente REAL: silencia capas en las secciones bajas y
      // las mete en el clímax → el arreglo respira. Toca solo VOLÚMENES de canal (no las notas:
      // los motores de melodía siguen mandando). Se autogestiona por género.
      if (typeof window.applyEthnicSongArc === "function") window.applyEthnicSongArc(state);
      // Pulso de ÓRBITA 🛰 (no-op salvo modo órbita sobre ingravidez).
      if (typeof window.applyOrbitaDrums === "function") window.applyOrbitaDrums(state);
      // Telemetría de a bordo de órbita (bleeps sci-fi escasos; no-op fuera del modo).
      if (typeof window.applyOrbitaTelemetry === "function" && window.OrbitaVacio?.yaEntra?.("telemetria") !== false) window.applyOrbitaTelemetry(state);

      // BALCÁNICO: mismo caso que celta (no está en DRUM_PATTERNS). applyBalkanDrums escribe
      // el tapan (davul) sobre el esqueleto aksak (dum en fuertes/tek en rápidos) por compás
      // y metro (9/8, 7/8 o 4/4). Override incondicional para balkan.
      if (typeof window.applyBalkanDrums === "function") window.applyBalkanDrums(state);
      // FLAMENCO: cajón/palmas por PALO (soleá/bulería/alegrías = compás de 12; rumba/tangos = 4).
      // Override incondicional en flamenco (como celta/balkan).
      if (typeof window.applyFlamencoDrums === "function") window.applyFlamencoDrums(state);

      // SUELO DEL ARP HIPNÓTICO (psytrance/goa/trance): medido 07-06 — el TranceArp
      // COMPONE (175 notas de semicorcheas en los clips) pero el canal arp estaba a
      // volumen 0.13 → el ostinato hipnótico, LA seña del género, era inaudible
      // ("motor enterrado", mismo patrón que los canales a 0 de órbita). Suelo por
      // compás, solo empuja si está por debajo (no pisa un ajuste manual mayor).
      // Knob: window.PSY_ARP_FLOOR (0 = apagar el suelo).
      if (/^(psytrance|goa|trance)$/.test(String(state.autoComposerGenre || "").toLowerCase())) {
        const sueloArp = Number.isFinite(Number(window.PSY_ARP_FLOOR))
          ? Math.max(0, Math.min(1, Number(window.PSY_ARP_FLOOR))) : 0.5;
        const volArpActual = Number(state.channels?.arp?.volume) || 0;
        // RESPETO AL AJUSTE MANUAL (2026-07-09): si el usuario acaba de bajar el
        // arp a propósito, el suelo de audibilidad no se lo vuelve a subir.
        const arpUserHeld = typeof window.isChannelVolumeUserHeld === "function" && window.isChannelVolumeUserHeld("arp");
        // SILENCIO SELLADO (censo de pausas 2026-07-31): si un gobernador calló el arp a
        // propósito, este suelo de audibilidad no lo resucita (era el solape S10 del censo).
        const arpSellado = typeof window.isChannelSilencioIntencional === "function"
          && window.isChannelSilencioIntencional("arp");
        // EL DIRECTOR MANDA (2026-10-08, espía de setChannelVolume en trance): con partitura del director para el arp,
        // este suelo lo subía a 0,5 cada compás y el director lo devolvía a su nivel (0,22 en la intro, que crece): una
        // pelea por compás. Si el director tiene papel para el arp en esta fase, el suelo no actúa. Knob:
        // window.SUELO_ARP_CEDE_AL_DIRECTOR = false (la pelea de antes).
        const directorTienePapel = window.SUELO_ARP_CEDE_AL_DIRECTOR !== false && typeof window.DirectorMusical?.volObjetivo === "function"
          && Number.isFinite(window.DirectorMusical.volObjetivo(String(state.autoComposerGenre || "").toLowerCase(), String(state.autoComposerMacroPhase || ""), "arp"));
        if (sueloArp > 0 && !directorTienePapel && !arpUserHeld && !arpSellado && volArpActual < sueloArp * 0.85 && typeof window.setChannelVolume === "function") {
          window.setChannelVolume("arp", sueloArp);
        }
      }

      // ========== "RESPIRACIÓN" POR FASE PARA ELECTRÓNICOS ==========
      // Los géneros de banda entran/salen de capas por sección vía
      // SectionOrchestration (rama bandGenreCheckEachBar). Los electrónicos
      // (techno/house/trance/dnb/dubstep/psytrance...) NO tenían eso: todas las
      // capas melódicas sonaban a tope SIEMPRE → sin dinámica intro/break/drop.
      // Aquí atenuamos/silenciamos las capas melódicas (lead/pad/arp/synth_stab/
      // chords...) según la fase macro (state.autoComposerMacroPhase), dejando
      // SIEMPRE intactos kick/bass/drums/perc (el motor). Así el tema "respira":
      // en intro/break = solo base, en build sube, en peak/drop/groove = todo.
      //   - Transición SUAVE: cada compás acercamos el volumen al objetivo (lerp),
      //     no un corte seco.
      //   - Reversible: AUTODJ_ELECTRONIC_BREATHE (inlineado el 2026-10-16: siempre activo) = false lo desactiva.
      //   - NO pisa banda: vive dentro del bloque !bandGenreCheckEachBar.
      volumenesPorFaseDeElectronicos({ currentGenreForBand, currentBar });
  }

  /** FASE · BANDA: qué capas entran en cada sección (verse solo base, chorus mete lead). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function capasPorSeccionDeBanda({ bandResult, barInfo, elapsedBars }) {
          // …o si el oyente acaba de invitar a un músico o de retirarle la palabra (dirigir-la-banda.js, 2026-11-18): los
          // faders de la sección se reponen ya, sin esperar a la sección siguiente.
          if (Array.isArray(bandResult.instruments)
              && (barInfo?.isFirstBarOfSection || bandResult.sectionChanged || elapsedBars === 0 || window.DirigirLaBanda?.cambioDeInvitados?.())
              && typeof setChannelVolume === "function"
              && window.SectionOrchestration) {
            // Volúmenes por sección desde la FUENTE ÚNICA (SectionOrchestration):
            // un solo mapa rol→track y un solo cálculo de volumen (el lead en modo
            // riff suena algo más bajo que en modo melodía). Antes esta lógica y el
            // mapa trackToBandInstrument vivían aquí, descoordinados con
            // band-composer (gate de melodía) y sync-melodic-clips (fuente de notas).
            const trackVolumes = window.SectionOrchestration.resolveTrackVolumes(
              bandResult.sectionInfo || { instruments: bandResult.instruments, section: bandResult.section },
              bandResult.energy
            );
            for (const [trackId, volDeLaOrquestacion] of Object.entries(trackVolumes)) {
              // El gancho del final suena aunque la sección deje al solista fuera del outro (gesto-de-final.js, 2026-11-03).
              // La banda fija el fader una vez por SECCIÓN: se mira el gancho que cae dentro de los 8 compases que empiezan.
              const targetVol = vozDeLaCitaDeIntro(trackId, ["gancho-final"], 8) ? Math.max(Number(volDeLaOrquestacion) || 0, 0.5) : volDeLaOrquestacion;
              // Solo tocar canales que existen (este género puede no tener el track).
              const channel = state.channels?.[trackId];
              if (!channel) continue;
              // Respetar mute manual del usuario.
              if (channel.muted) continue;
              // RESPETO AL AJUSTE MANUAL (2026-07-09): fader recién tocado por el
              // usuario → la orquestación por sección no lo pisa.
              if (typeof window.isChannelVolumeUserHeld === "function" && window.isChannelVolumeUserHeld(trackId)) continue;
              // El cero de la orquestación se sella además como silencio intencional:
              // el sello de sección ya paraba a la siembra, pero el BALANCE lo seguía
              // subiendo a su suelo 0.02 = fantasma a −34 dB (censo de pausas, S2).
              // CON RAMPA, NO DE GOLPE (2026-08-16, oído: "el drill tiene unos cambios de
              // volumen exagerados"). `setChannelVolume` sin `smoothSec` escribe
              // `gain.value = x` de una vez, y aquí los saltos entre secciones son enormes:
              // medido en drill con eval:faders, `melody` y `arp` daban un salto de 24,7 y
              // 24,6 dB DE UNA MUESTRA A LA SIGUIENTE, mientras el resto de pistas se movían
              // 0,2-2,3 dB. Son las capas que entran solo en el clímax (el hook urbano), así
              // que su recorrido es legítimo — 30 dB— pero darlo de golpe se oye como un
              // escalón, no como que entra un instrumento.
              // 0,12 s: suficiente para que sea una entrada y no un clic, y corto para que el
              // cambio de sección siga siendo un gesto marcado. Knob: SECCION_VOLUMEN_RAMPA
              // (segundos; 0 vuelve al salto instantáneo).
              const rampaSeccion = Number.isFinite(Number(window.SECCION_VOLUMEN_RAMPA))
                ? Math.max(0, Number(window.SECCION_VOLUMEN_RAMPA)) : 0.25;   // 0.12→0.25 (2026-08-26): cada paso acotado se reparte en un cuarto de segundo — escalón → pendiente
              // La bajada a silencio también va con rampa: en dB es el escalón más
              // grande de todos, y setTargetAtTime llega a 0 sin problema. El sello
              // de silencio intencional convive con smoothSec.
              const opcionesVolumen = Number(targetVol) <= 0.001
                ? (rampaSeccion > 0
                  ? { silencioIntencional: "seccion-banda", smoothSec: rampaSeccion }
                  : { silencioIntencional: "seccion-banda" })
                : (rampaSeccion > 0 ? { smoothSec: rampaSeccion } : undefined);
              setChannelVolume(trackId, targetVol, opcionesVolumen);
              // SELLO "este volumen lo manda la sección" (2026-07-25). Sin él, un canal que la
              // orquestación silencia A PROPÓSITO (targetVol=0) era indistinguible de uno recién
              // creado sin volumen, y applyAutoDjSeedMixProfile lo RESUCITABA en la siguiente
              // resiembra → keys/synth_pad de rock PARPADEABAN (medido: entran 1-2 compases,
              // el siguiente cambio de sección los corta; 64 de 128 compases mudos con rachas
              // de 44). Se guarda el GÉNERO, no un booleano: al cambiar de género el sello deja
              // de coincidir y la siembra vuelve a mandar sola, sin hook de limpieza que se
              // pueda olvidar (un booleano pegado dejaría el canal mudo para siempre tras la
              // transición). Lo lee seed-mix-profile.js.
              channel.__seccionGobiernaVolumen = String(state.autoComposerGenre || "");
            }
          }
  }

  /** FASE · BANDA: el nivel del solista en los géneros de combo (jazz, salsa, soul…). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function nivelDelSolistaDeCombo({ bandResult, currentBar }) {
          if (COMBO_LEAD_GENRES.has(String(state.autoComposerGenre || "").toLowerCase())
              && typeof setChannelVolume === "function") {
            const comboLeadVol = 0.55 + (Number(bandResult.energy) || 0.6) * 0.45;
            // TURNOS (07-28): el nivel PLENO va al que solea AHORA, no siempre al sax.
            // Misma fuente de verdad que la composición (combo-solo-turns.js): si la
            // mezcla y el compositor decidieran por su cuenta, en el turno del piano
            // sonaría el comping a volumen de solo y el solo a volumen de comping.
            const generoDelCombo = String(state.autoComposerGenre || "").toLowerCase();
            // Mismo reloj que usa el compositor para los clips (compás del arreglo):
            // el turno de 8 compases es múltiplo del clip de 2, así que ningún clip
            // cae a caballo entre dos turnos y el fader nunca cambia a media frase.
            const compasActualDelTurno = Math.max(0, Math.round(Number(currentBar) || 0));
            const solistaDelTurno = (typeof window.ComboSoloTurns?.solistaEnCompas === "function")
              ? window.ComboSoloTurns.solistaEnCompas(generoDelCombo, compasActualDelTurno)
              : "guitar_lead";
            const soleaElPiano = (solistaDelTurno === "keys");
            const desiredSaxVol = comboLeadVol;              // sax: solista pleno
            // Piano/keys de comping POR DEBAJO del solo pero PRESENTE. Subido 0.58→0.78
            // ("en jazz el piano apenas se escucha"): el ×0.58 dejaba el comping ~−5 dB, y
            // encima el sample de piano (gainMul 1.40) es más flojo que el sax (1.65+makeup)
            // → se hundía ~−9 dB. 0.78 lo recupera sin taparlo. Knob window.JAZZ_COMBO_COMP_LEVEL.
            const compRatio = Number.isFinite(Number(window.JAZZ_COMBO_COMP_LEVEL))
              ? Math.max(0.3, Math.min(1, Number(window.JAZZ_COMBO_COMP_LEVEL))) : 0.78;
            // En SU turno el piano sube a nivel de solista; fuera de él, comping.
            const desiredKeysVol = soleaElPiano ? comboLeadVol : comboLeadVol * compRatio;
            const keysChannel = state.channels?.keys;
            const leadChannel = state.channels?.guitar_lead;
            // Re-afirmar CADA compás (no solo al cambiar de turno): la orquestación por
            // sección vuelve a poner ambos a nivel pleno y "tapaba" otra vez el solo.
            // Solo se llama a setChannelVolume si el volumen se ha DESVIADO (>0.03) del
            // objetivo, para no spamear re-renders.
            // RESPETO AL AJUSTE MANUAL (2026-07-09): la re-afirmación por compás
            // del combo no pisa un fader recién tocado por el usuario.
            const userHeld = (track) => typeof window.isChannelVolumeUserHeld === "function" && window.isChannelVolumeUserHeld(track);
            if (leadChannel && !leadChannel.muted && !userHeld("guitar_lead")
                && Math.abs((Number(leadChannel.volume) || 0) - desiredSaxVol) > 0.03) {
              setChannelVolume("guitar_lead", desiredSaxVol);
            }
            if (keysChannel && !keysChannel.muted && !userHeld("keys")
                && Math.abs((Number(keysChannel.volume) || 0) - desiredKeysVol) > 0.03) {
              setChannelVolume("keys", desiredKeysVol);
            }
            // EL CONTRABAJO, A NIVEL DE SOLISTA EN SU TURNO (combo-solo-turns): la orquestación
            // del solo lo dejaba a 0,66 y el solo de bajo se perdía bajo el comping de guitarra.
            const bassChannel = state.channels?.bass;
            if (solistaDelTurno === "bass" && bassChannel && !bassChannel.muted && !userHeld("bass")
                && (Number(bassChannel.volume) || 0) < comboLeadVol - 0.03) {
              setChannelVolume("bass", comboLeadVol);
            }
          }
  }

  /** FASE · BANDA: el riff de guitarra de la canción, compás a compás. Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function riffDeGuitarraPorCompas({ guitarRiff, bandResult, barInSection, isFirstBar, baseRoot, elapsedBars, riffName }) {
          if (Array.isArray(state.clipNotes) && guitarRiff.length > 0) {
            // DENSIFICACION: en chorus/solo/bridge, rellenar nulls con passing
            // tones de la escala minor pentatonic (0, 3, 5, 7, 10) para que
            // la melodia no suene "suelta con pocas notas". Verse queda
            // sparse a proposito para dejar aire.
            const isDenseSection = ['chorus', 'solo', 'bridge', 'final'].includes(bandResult.section);
            const densifyChance = isDenseSection ? 0.28 : 0.0;
            const denseScale = [0, 3, 5, 7, 10]; // minor pentatonic
            const densifiedRiff = guitarRiff.slice();
            if (densifyChance > 0) {
              // Encontrar la ultima nota antes de cada null
              let lastOffset = 0;
              for (let step = 0; step < Math.min(16, densifiedRiff.length); step += 1) {
                const n = densifiedRiff[step];
                if (n === null) {
                  if (tiradaDelCompas() < densifyChance) {
                    // Passing tone: grado adyacente al ultimo (stepwise feel)
                    const currentIdx = denseScale.indexOf(((lastOffset % 12) + 12) % 12);
                    const idxMove = tiradaDelCompas() < 0.5 ? -1 : 1;
                    const nextIdx = currentIdx >= 0
                      ? Math.max(0, Math.min(denseScale.length - 1, currentIdx + idxMove))
                      : Math.floor(tiradaDelCompas() * denseScale.length);
                    const newOffset = denseScale[nextIdx];
                    densifiedRiff[step] = { offset: newOffset, velocity: 0.72 };
                  }
                } else {
                  lastOffset = typeof n === 'object' ? (Number(n.offset) || 0) : Number(n) || 0;
                }
              }
            }

            // MUTACION POR BAR: cambiar 1-2 pitches cada bar para evitar loop
            // exacto. Solo en chorus y solo una pequeña mutacion (1-2 semitonos).
            if (isDenseSection && barInSection > 0) {
              const mutationCount = 1 + (barInSection % 2);
              for (let m = 0; m < mutationCount; m += 1) {
                const mutateStep = Math.floor(tiradaDelCompas() * 16);
                const n = densifiedRiff[mutateStep];
                if (n !== null && n !== undefined) {
                  const baseOffset = typeof n === 'object' ? (Number(n.offset) || 0) : Number(n) || 0;
                  const mutated = denseScale[Math.floor(tiradaDelCompas() * denseScale.length)]
                    + Math.floor(baseOffset / 12) * 12;
                  densifiedRiff[mutateStep] = typeof n === 'object'
                    ? { ...n, offset: mutated }
                    : mutated;
                }
              }
            }

            let appliedNotes = 0;
            for (let step = 0; step < Math.min(16, densifiedRiff.length); step++) {
              const riffNote = densifiedRiff[step];
              if (riffNote === null || riffNote === undefined) {
                state.clipNotes[step] = null;
              } else {
                const offset = typeof riffNote === "object" ? (riffNote.offset || 0) : riffNote;
                // BASE VELOCITY mas alta (0.92) + accent en strong beats (1, 3) boost.
                // Antes era 0.85 plano → melodias "sin punch". Ahora notas de
                // downbeat destacan y chorus se escucha "lanzado".
                const baseVelFromRiff = typeof riffNote === "object" ? (riffNote.velocity || 0.92) : 0.92;
                const isStrongBeat = step % 4 === 0;
                let velocity = baseVelFromRiff * (isStrongBeat ? 1.1 : 1.0);
                // ENERGY-MODULATED VELOCITY: secciones con energy alto suenan
                // mas fuertes. Rango 0.6*vel (muy suave) → 1.1*vel (climax).
                // Antes: verse (energy 0.6) y chorus (energy 0.85) producian
                // notas con IGUAL velocity base → no habia contraste dinamico
                // entre secciones → suena a "ensayo" sin dinamica de cancion.
                const bandEnergy = Number(bandResult.energy) || 0.6;
                const energyFactor = 0.6 + bandEnergy * 0.55;
                velocity *= energyFactor;
                if (!isFirstBar && barInSection > 0) {
                  velocity *= (0.9 + tiradaDelCompas() * 0.2);
                  if (tiradaDelCompas() < 0.1) velocity *= 0.5;
                }
                // Duración expresiva según sección: chorus/solo/bridge = legato
                // (2.4-3.8 steps = 300-475ms a 120 BPM, ya no clampa al mínimo).
                // Verse/intro = intermedio (2.0-2.8). note.duration se multiplica
                // por stepDur en el scheduler con clamp min 0.3s — valores <2.4
                // producen todos la misma duración y melodías suenan staccato.
                const isLegatoSection = ['chorus', 'solo', 'bridge', 'final'].includes(bandResult.section);
                const durBase = isLegatoSection ? 1.7 : 1.3;
                const durRange = isLegatoSection ? 0.9 : 0.55;
                state.clipNotes[step] = {
                  midi: Math.max(36, Math.min(84, baseRoot + offset)),
                  velocity: Math.max(0.4, Math.min(1.0, velocity)),
                  duration: durBase + tiradaDelCompas() * durRange,
                };
                appliedNotes++;
              }
            }
            // Fill cada 4 compases — notas cortas intencionales (staccato)
            if (barInSection % 4 === 3 && tiradaDelCompas() < 0.5) {
              for (const step of [12, 13, 14, 15]) {
                if (tiradaDelCompas() < 0.6) {
                  state.clipNotes[step] = {
                    midi: Math.max(36, Math.min(84, baseRoot + Math.floor(tiradaDelCompas() * 7) * 2)),
                    velocity: 0.75 + tiradaDelCompas() * 0.25,
                    // Fill es staccato deliberado: 0.6-1.2 → clampa a 0.3s
                    duration: 0.6 + tiradaDelCompas() * 0.6,
                  };
                  appliedNotes++;
                }
              }
            }
            if (appliedNotes > 0) {
              const clipWasDisabled = !state.clipEnabled;
              state.clipEnabled = true;
              if (clipWasDisabled || isFirstBar || barInSection % 4 === 0) {
                if (typeof updateClipStatus === "function") updateClipStatus();
                if (typeof refreshClipButtons === "function") refreshClipButtons();
              }
            }
            // Sincronizar clips del arrangement con las nuevas notas.
            // UNIFICACIÓN (fase 4): un solo escritor por clip — refreshAutoDjManagedClipMidi
            // vía el barrido (rellena vacíos; la frescura la da run-bar-maintenance).
            // El escritor legacy syncMelodicClipsWithClipNotes fue retirado.
            if (typeof refreshAutoDjMelodicClipsUnified === "function") {
              refreshAutoDjMelodicClipsUnified();
            }
            if (elapsedBars % 8 === 0 && typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
              const notePitches = state.clipNotes.filter(n => n).map(n => n.midi);
              const uniquePitches = Array.from(new Set(notePitches)).sort((a, b) => a - b);
              console.log(`[BandComposer] Riff "${riffName}" | notas: ${appliedNotes} | unique: [${uniquePitches.join(',')}] | first 5: [${notePitches.slice(0,5).join(',')}]`);
            }
          }
  }

  /** FASE · BANDA: la batería del compás cuando no la escribe el idioma (patrón por sección de BandComposer o variación Strudel). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function bateriaDeBandaPorCompas({ bateriaLaEscribeElIdioma, currentGenreForBand, electronicBeatApplied, bandResult, currentBar, strudelBandOpts }) {
          if (bateriaLaEscribeElIdioma) {
            // El idioma escribe kick/snare/hihat/clap enteros unas líneas más abajo; no hay
            // ventana en la que la rejilla se quede sin patrón.
            // LA SALSA, AQUÍ Y EN CADA COMPÁS (2026-10-15, cazado con un espía sobre el arnés): el
            // tramo de los idiomas de más abajo corre UNA vez cada 4 compases (3, 7, 11…). Al reggae le
            // basta —su patrón es de un compás—, pero la clave de la salsa es un ciclo de DOS: escrita
            // cada 4, el lado «3» se quedaba sonando del compás 3 al 6 y el redoble del 7 hasta el 10.
            if (window.SalsaIdiom?.escribeLaBateria(currentGenreForBand) === true) {
              window.SalsaIdiom.aplicarBateria(state);
            }
          } else if (!electronicBeatApplied && bandResult.drumPattern && typeof applyBandDrumPattern === "function") {
            let bandPattern = bandResult.drumPattern;
            if (window.SymbolicComposer?.generateDrumsForGenre) {
              bandPattern = window.SymbolicComposer.generateDrumsForGenre(currentGenreForBand, bandPattern);
            }
            if (typeof window.applyStrudelDrumVariation === "function") {
              bandPattern = window.applyStrudelDrumVariation(bandPattern, currentGenreForBand, currentBar, strudelBandOpts);
            }
            // Un golpe o dos de bombo/caja distintos cada compás, donde los pega un batería real (variacion-de-bateria-aprendida.js).
            if (window.VariacionDeBateriaAprendida) bandPattern = window.VariacionDeBateriaAprendida.variar(bandPattern, currentGenreForBand, currentBar);
            applyBandDrumPattern(bandPattern, currentGenreForBand);
          } else if (!electronicBeatApplied) {
            const drumPatterns = window._autoDjBandComposer?.DRUM_PATTERNS?.[currentGenreForBand];
            const sectionKey = bandResult.section?.toLowerCase() || "verse";
            let fallbackPattern = drumPatterns?.[sectionKey] || drumPatterns?.verse;
            if (fallbackPattern && window.SymbolicComposer?.generateDrumsForGenre) {
              fallbackPattern = window.SymbolicComposer.generateDrumsForGenre(currentGenreForBand, fallbackPattern);
            }
            if (fallbackPattern && typeof window.applyStrudelDrumVariation === "function") {
              fallbackPattern = window.applyStrudelDrumVariation(fallbackPattern, currentGenreForBand, currentBar, strudelBandOpts);
            }
            if (fallbackPattern && window.VariacionDeBateriaAprendida) fallbackPattern = window.VariacionDeBateriaAprendida.variar(fallbackPattern, currentGenreForBand, currentBar);
            if (fallbackPattern && typeof applyBandDrumPattern === "function") {
              applyBandDrumPattern(fallbackPattern, currentGenreForBand);
            }
          }
  }

  /**
   * FASE DEL COMPÁS · BANDA (PLAN-DIEZ F9.4, 2026-10-17). Era un bloque de 407 líneas dentro de runAutoComposerBar:
   * la sincronización con BandComposer (sección, volúmenes por sección, fills, cambios de patrón). Solo LEE lo
   * que recibe. Cuerpo movido tal cual.
   */
  function compasDeBandaPorCompas({ currentGenreForBand, currentBar }) {
      if (typeof applyBandComposition === "function") {
        const bandResult = applyBandComposition();
        if (bandResult) {
          const barInfo = bandResult.sectionInfo;
          // Reloj de POSICIÓN (V3) + bandera sectionChanged del composer: el gate por
          // isFirstBarOfSection podía no visitarse (ciclo cada 2 compases) y los
          // volúmenes por sección no se aplicaban en la entrada real.
          const elapsedBars = typeof getAutoDjSongPositionBar === "function"
            ? getAutoDjSongPositionBar()
            : (typeof getAutoDjElapsedBars === "function" ? getAutoDjElapsedBars() : currentBar);

          // ORQUESTACION POR SECCION: silenciar tracks no incluidos en la lista
          // de instrumentos de la seccion actual. Antes, bandResult.instruments
          // se calculaba pero nunca se aplicaba → verse sonaba con guitar_lead
          // al mismo volumen que chorus → "ensayo" sin estructura.
          // Ahora verse puede sonar solo drums+bass+rhythm, chorus mete lead.
          capasPorSeccionDeBanda({ bandResult, barInfo, elapsedBars });

          // COMBO de jazz liderado por SAXO: el SAX (guitar_lead) es el SOLISTA →
          // volumen PLENO. El PIANO (keys/rhodes) ACOMPAÑA con acordes → algo por debajo
          // del solo (presente, pero sin taparlo). ANTES esto estaba AL REVÉS (keys pleno,
          // guitar_lead a 0.2) porque guitar_lead era la trompeta de fondo; al pasar el sax
          // a guitar_lead, este código lo HUNDÍA a 0.2 → "algo baja el sax, se oye lejos".
          nivelDelSolistaDeCombo({ bandResult, currentBar });

          // SYNC guitar_rhythm AL CHORD ACTUAL: refrescar el midi del clip
          // rhythm activo cada bar para que su baseNote siga el chordRoot
          // publicado por BandComposer. Sin esto, rhythm tocaba C4 fijo
          // mientras bass/lead seguian la progresion → "banda de locos".
          // El refresh reutiliza refreshAutoDjManagedClipMidi que ahora lee
          // chordRoot del state para el pattern del rhythm.
          // DEDUP: la regen de run-bar-maintenance ya refresca guitar_rhythm con la disciplina loopedBar
          // (sin tocar el clip que suena). El refresh inline que vivía aquí modificaba el clip MIENTRAS
          // suena y era trabajo duplicado; se retiró (knob inlineado el 2026-10-16, búsqueda del clip
          // muerta podada el 2026-10-27).

          // Log cada 4 compases (solo depurando: con la consola de DevTools abierta cada log cuesta en el hilo principal)
          if (elapsedBars % 4 === 0 && typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
            console.log(`[BandComposer] ${bandResult.section} (bar ${(barInfo?.barInSection || 0) + 1}/${barInfo?.bars || '?'}) | Acorde: ${bandResult.chordOffset >= 0 ? '+' : ''}${bandResult.chordOffset} | Energía: ${Math.round(bandResult.energy * 100)}%${bandResult.isFill ? ' [FILL]' : ''}`);
          }
  
          // FUSIÓN ≥50% (base electrónica): el slider decanta hacia lo electrónico → el
          // BEAT lo lleva el género electrónico (4x4 synth + pump), mientras la
          // ESTRUCTURA/acordes y los INSTRUMENTOS REALES de banda (guitarra/Rhodes/oud)
          // siguen tocando ENCIMA = "organic house / live techno". Sustituimos SOLO la
          // batería (no la composición de banda); real-drums detecta el flip y usa synth.
          const barFusion = (typeof getGenreFusion === "function") ? getGenreFusion() : null;
          // Beat electrónico de la fusión por DADO DE COMPÁS con prob = edmAmount
          // (ajustado a oído): antes era todo-o-nada por baseSide — con base BANDA
          // nunca entraba el 4x4 (la fusión no se oía en la batería) y con base EDM
          // la batería de banda desaparecía del todo. Ahora al 45% de mezcla ~45% de
          // los compases llevan el beat electrónico y el resto la batería de banda,
          // de forma continua en todo el recorrido del slider.
          // Respiración: la probabilidad del dado se modula por el plan de la
          // fusión (getFusionLayerAllowance) — en break/intro/outro el 4x4 calla
          // y la receta de canción decide si ESTA canción es "de club" o no.
          const fusionBeatAllowance = (barFusion && barFusion.active && typeof getFusionLayerAllowance === "function")
            ? getFusionLayerAllowance("beat", bandResult.section)
            : 1;
          // Con REPARTO DE PAPELES el pulso es de la base y el dado se apaga: la máquina del alma pone su
          // bombo como capa constante (percusion-del-alma.js), no un compás sí y otro no (2026-10-06).
          const pulsoRepartido = !!(window.RepartoDePapeles && window.RepartoDePapeles.actual().activo);
          const fusionElectronicBeat = !!(barFusion && barFusion.active && !pulsoRepartido
            && tiradaDelCompas() < Math.max(0, Math.min(1, Number(barFusion.edmAmount) || 0)) * fusionBeatAllowance);
          let electronicBeatApplied = false;
          if (fusionElectronicBeat && typeof applyBandDrumPattern === "function") {
            const edmDrums = window._autoDjBandComposer?.DRUM_PATTERNS?.[barFusion.edmGenre];
            if (edmDrums) {
              const sectionKeyForEdm = bandResult.section?.toLowerCase() || "verse";
              let edmPattern = edmDrums[sectionKeyForEdm] || edmDrums.verse || edmDrums.chorus;
              if (edmPattern) {
                if (window.SymbolicComposer?.generateDrumsForGenre) {
                  edmPattern = window.SymbolicComposer.generateDrumsForGenre(barFusion.edmGenre, edmPattern);
                }
                applyBandDrumPattern(edmPattern, barFusion.edmGenre);
                electronicBeatApplied = true;
              }
            }
          }
          // Aplicar patrones de batería de banda. SymbolicComposer envuelve canonical.
          // Variación Strudel TAMBIÉN en banda (solo hihats): los 16 géneros de banda
          // quedaban fuera (la rama no-banda sí la aplicaba) y justo jazz/blues/reggae/
          // ska — forzados a patrón canónico — eran los drums más estáticos de la app.
          // En reggae/ska el contratiempo del skank es identidad → sin rotación (solo
          // degradeBy). Determinista por (género, compás), coste ~0.
          // …Y NINGUNA BANDA ROTA EL CHARLES (2026-09-24, oído: «en country la batería va a otro
          // ritmo»). Además del molde por canción (reroll-song-variation), aquí se giraba 1-4 pasos
          // cada dos compases: grabado en country, el charles en negras saltaba a `...X...X...X...X`.
          // Un baterista varía quitando o añadiendo golpes (el degradeBy, que se queda), no
          // desplazando el pulso. Knob: CHARLES_DE_BANDA_ROTA = true vuelve a rotar.
          const strudelBandOpts = {
            rotate: window.CHARLES_DE_BANDA_ROTA === true
              && !(currentGenreForBand === "reggae" || currentGenreForBand === "ska"),
          };
          // GÉNEROS CON IDIOMA DE PERCUSIÓN PROPIO (2026-09-18, dictamen de oído: "suena muy
          // vacío reggae"). Reggae, ska y raggamuffin tienen su groove en reggae-idiom, que lo
          // elige por SUBESTILO de la cara —steppers a cuatro negras, rockers en 1 y 3, one-drop
          // solo en el 3— y se aplica más abajo, en el mismo bar. Aplicar además la tabla
          // estática era DOBLE GOBIERNO sobre la misma rejilla: DRUM_PATTERNS.reggae declara un
          // one-drop FIJO (bombo solo en el paso 8) para verse, chorus y dub.
          //
          // CAZADO CON UN ESPÍA de pila sobre state.patterns (sonda --preludio), que es lo que
          // resolvió el caso después de que dos hipótesis a ojo fallaran — el orden real por
          // compás era:
          //     reggae-idiom.js:195      kick[0]=1 kick[4]=1 kick[12]=1   (steppers) y clap a 0
          //     band-composer.js:4046    kick[0]=0 kick[4]=0 kick[12]=0   ← le borra el bombo
          // El idioma corregía al final del compás, pero para entonces el scheduler ya había
          // leído la rejilla: sonaba el one-drop con una cara `steppers`. Por eso arreglarlo en
          // set-song-section no movió nada — esa no era la ruta, y lo dijo el espía, no yo.
          // La salsa también (2026-10-15): su batería la escribe salsa-idiom en notación completa;
          // las tablas estáticas de salsa están comprimidas a medio tempo.
          const bateriaLaEscribeElIdioma = (typeof window.generoTieneIdiomaDePercusion === "function"
            && window.generoTieneIdiomaDePercusion(currentGenreForBand))
            || window.SalsaIdiom?.escribeLaBateria(currentGenreForBand) === true;
          bateriaDeBandaPorCompas({ bateriaLaEscribeElIdioma, currentGenreForBand, electronicBeatApplied, bandResult, currentBar, strudelBandOpts });
  
          // Aplicar fill pendiente
          if (state._pendingBandFill) {
            applyBandDrumPattern(state._pendingBandFill, currentGenreForBand);
            state._pendingBandFill = null;
          }
  
          // APLICAR RIFFS en CADA compás
          const baseRoot = bandResult.chordRoot || 48;
          const barInSection = barInfo?.barInSection || 0;
          const isFirstBar = barInfo?.isFirstBarOfSection;
          const guitarRiff = bandResult.guitarRiff || [];
          const riffName = bandResult.riffName || "unknown";
  
          riffDeGuitarraPorCompas({ guitarRiff, bandResult, barInSection, isFirstBar, baseRoot, elapsedBars, riffName });
        }
      }
  }

  function runAutoComposerBar() {
    // Temporizador de sesión: si el tiempo elegido se cumplió, esto detiene el
    // AutoDJ (con fundido previo) — comprobar ANTES de componer el compás.
    if (typeof window.checkAutoDjSessionTimer === "function") window.checkAutoDjSessionTimer();
    // Verificar precondiciones usando helper de bar-runner.js
    const preconditions = checkAutoDjPreconditions();
    if (!preconditions.canRun) return;
  
    // DEVOLVER lo que el fill del compás anterior pidió prestado al patrón. Va aquí, al
    // principio del compás, porque este es el único punto por el que pasan TODAS las rutas
    // —directo y render de radio— una vez por compás. Ver drum-fills.js.
    if (typeof window.devolverPasosDelFill === "function") window.devolverPasosDelFill();
    // Y lo que el momento desnudo calló, si su ventana ya pasó (aire-de-la-cancion.js).
    // El gesto del momento desnudo se APLICA aquí (antes solo se acotaba al escribir el fader, así
    // que en 39 de 63 géneros no llegaba a ocurrir); su gemelo de vuelta es la línea de abajo.
    if (window.AireDeLaCancion && typeof window.AireDeLaCancion.aplicarPorCompas === "function") {
      try { window.AireDeLaCancion.aplicarPorCompas(); } catch (e) { window.RedDeFallos?.avisar(e, 'AireDeLaCancion.aplicarPorCompas'); }
    }
    if (window.AireDeLaCancion && typeof window.AireDeLaCancion.devolverCallados === "function") {
      try { window.AireDeLaCancion.devolverCallados(); } catch (e) { window.RedDeFallos?.avisar(e, 'AireDeLaCancion.devolverCallados'); }
    }
    if (window.ColchonPorExcepcion && typeof window.ColchonPorExcepcion.devolverEnSuSeccion === "function") {
      try { window.ColchonPorExcepcion.devolverEnSuSeccion(); } catch (e) { window.RedDeFallos?.avisar(e, 'ColchonPorExcepcion.devolverEnSuSeccion'); }
    }
    // El arco de espacio (carta de la canción, I4): la reverb se abre a lo largo de la canción. Ver arco-de-espacio.js.
    if (window.ArcoDeEspacio) {
      try { window.ArcoDeEspacio.aplicarPorCompas(); } catch (e) { window.RedDeFallos?.avisar(e, 'ArcoDeEspacio.aplicarPorCompas'); }
    }

    // La jam (jam-session.js) decide la etapa del turno ANTES de componer: el compás ya sale con el reparto nuevo.
    if (window.JamSession && window.JamSession.dirige()) {
      try { window.JamSession.alCompas(); } catch (e) { window.RedDeFallos?.avisar(e, 'JamSession.alCompas'); }
    }

    // Asegurar clipNotes válido
    ensureClipNotesArray();
  
    const cycleProfileStart = performance.now();
    hideWorkspaceWelcomePanel();
    ensureAutoDjHandsFreeState({ seedBars: Math.max(8, Number(state.autoComposerBars) || 8) });
    const musicalStepCounter = Number.isFinite(Number(state.autoComposerTransportAbsoluteStep))
      ? Number(state.autoComposerTransportAbsoluteStep)
      : (Number(state.playbackStepCounter) || 0);
    const currentBar = Math.floor(Math.max(0, musicalStepCounter) / STEPS);
    let profileMark = performance.now();
    runAutoDjBarMaintenance(currentBar);
    recordAutoDjProfilerSection("maintenance", performance.now() - profileMark);
    profileMark = performance.now();
  
    // Modo lite en dispositivo restringido (móvil real/tier/hardware débil):
    // ejecutar ciclos expresivos con menos frecuencia (compases alternos).
    const liteMode = hasConstrainedPerfBudget();
    // EL RENDER OFFLINE NO ES UN ARRANQUE (2026-08-06, "la radio suena cutre/plana"):
    // este warmup es reloj de PARED (Date.now) y en un render más rápido que el tiempo
    // real cubría trozos enteros — con él activo, densityBudget 0,3 mataba TODA la
    // dramaturgia transversal (fills de sección, riser, respiro, automatización).
    const mobilePlayWarmupActive = (window.__RADIO_RENDER_OFFLINE === true) ? false : isMobilePlayStabilizing();
    // El ciclo expresivo (runAutoComposerExpressiveLifecycles: rotación de
    // instrumentos, melodías, registro y estilo) se saltaba SIEMPRE bajo
    // AUTO_DJ_STABLE_RUNTIME → monotonía total ("todo el rato igual, no varían
    // instrumentos ni melodías"). El flag protege de loadInstrumentSamplerBank +
    // applyPreset, que en MÓVIL provocan cortes/silencio; en DESKTOP esa carga es
    // asumible. Por eso el salto estable solo aplica en móvil: en desktop el ciclo
    // expresivo vuelve a correr y el AutoDJ rota material. Las demás ramas de
    // AUTO_DJ_STABLE_RUNTIME (playback path, lookAhead) se mantienen intactas.
    // Móvil REAL (a prueba del disfraz de deploy): varias mitigaciones de este archivo
    // estaban keyed a IS_MOBILE_DEVICE puro y por tanto MUERTAS en el teléfono
    // (auditoría 07-15 "acelera/ralentiza"), incluida la retención del target de BPM.
    const esMovilRealBar = (typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE)
      || window.__NGM_REAL_MOBILE === true;
    // RADIO RENDER-AHEAD: el ctx vivo de la radio solo reproduce buffers ya cocinados,
    // así que el salto estable (pensado para proteger el DIRECTO móvil de cargas de
    // banco a mitad de compás) aquí solo congelaba los contadores de rotación
    // (instrumento/estilo/registro) → radio móvil sin variación entre canciones. El
    // ciclo en sí es barato (contadores + theremin/sawblade); las rotaciones caras
    // siguen domadas por el presupuesto corto de liteMode y las guardas de bancos
    // cacheados. Knob: window.RADIO_COMPOSICION_MOVIL = false restaura el salto.
    const radioRenderOffline = window.__RADIO_RENDER_OFFLINE === true
      && window.RADIO_COMPOSICION_MOVIL !== false;
    const stableExpressiveSkip = AUTO_DJ_STABLE_RUNTIME && esMovilRealBar && !radioRenderOffline;
    const skipExpressiveCycle = stableExpressiveSkip || (liteMode && (mobilePlayWarmupActive || state.autoComposerCycleCounter % 2 !== 0));
    if (!skipExpressiveCycle) {
      runAutoComposerExpressiveLifecycles();
    } else if (window.MOBILE_EXPRESSIVE !== false && typeof window.runThereminInvitadoLifecycle === "function") {
      // Móvil: el theremín invitado sí (un oscilador); la rotación de bancos/estilo sigue
      // congelada (los contadores no avanzan). Knob: window.MOBILE_EXPRESSIVE = false.
      window.runThereminInvitadoLifecycle();
    }
    state.autoComposerBarCounter += 1;
    // Contador para gate de transiciones de genero (ver maybeQueueGenreTransition):
    // requiere min 32 bars entre cambios para evitar "rock → ska → house en 30s".
    state.autoComposerBarsSinceGenreChange = (Number(state.autoComposerBarsSinceGenreChange) || 0) + 1;
    stepAutoComposerEnergyBuildBar();
    // INTRO LIBRE (ver trigger-drum-sound.js): la percusión calla durante la fase intro en los
    // géneros cuya forma real empieza a solo (taqsim / alap / falseta), salvo el ÚLTIMO compás
    // de la intro, que sirve de llamada (el dum que anuncia el ritmo). Se recalcula cada compás
    // y se LIMPIA fuera de la intro: nadie más escribe este flag.
    {
      const generoIntro = String(state.autoComposerGenre || '').toLowerCase();
      const faseIntro = String(state.autoComposerMacroPhase || '').toLowerCase() === 'intro';
      const generoDeIntroLibre = /^(arabic|indian|flamenco)$/.test(generoIntro);
      let dentroDeLaIntro = false;
      if (faseIntro && generoDeIntroLibre) {
        const perfilIntro = (typeof window.getAutoComposerMacroPhaseProfile === 'function')
          ? window.getAutoComposerMacroPhaseProfile() : null;
        const faseIntroPerfil = Array.isArray(perfilIntro) ? perfilIntro.find((f) => f && f.key === 'intro') : null;
        const totalCiclo = Number(state.autoComposerEffectiveCycleBars) || 0;
        const finIntro = Number(faseIntroPerfil && faseIntroPerfil.end);
        const progreso = Number(state.autoComposerMacroProgress);
        // Último compás de la intro = llamada: progreso ≥ fin − (1 compás en fracción de ciclo).
        dentroDeLaIntro = !(Number.isFinite(finIntro) && totalCiclo > 0 && Number.isFinite(progreso)
          && progreso >= finIntro - (1 / totalCiclo));
      }
      state.__introLibre = dentroDeLaIntro;
    }

    // REROLL PERIÓDICO de canción (fix "lleva rato sin variaciones"): el cycleIndex de
    // apply-macro-structure depende de playbackStepCounter, que se REINICIA con la
    // ventana acotada (seekToBar(0)) → nunca alcanza totalBars → la "canción nueva" no
    // se detecta y el reroll (escala/tónica/lead/EMOCIÓN) nunca se dispara: el set se
    // queda clavado en el mismo material (medido: 407 compases, cycleIndex 0). Aquí
    // rerollamos cada songLengthBars usando barsSinceGenreChange, que SÍ avanza de forma
    // monotónica. Variación INTRA-género (no cambia de género; respeta el manual lock).
    gobernarRelojesDeCancionYReroll(musicalStepCounter);
  
    // === TRANSICIONES EDM AUTOMÁTICAS ===
    // Disparar efectos de transición para géneros electrónicos
    const edmTransitions = window.EdmTransitions || window._autoDjEdmTransitions;
    if (edmTransitions && edmTransitions.hasEdmTransitions) {
      const genre = String(state.autoComposerGenre || 'mixed').toLowerCase();
      if (edmTransitions.hasEdmTransitions(genre) && state.__pasadaDelCompasCero !== true) {
        const bpm = Number(state.bpm) || 120;
        const time = window.RejillaDelCompas ? window.RejillaDelCompas.instante(audioCtx) : (audioCtx?.currentTime || 0);
        edmTransitions.triggerScheduledEffects(currentBar, time, bpm);
      }
    }
  
    // === SISTEMA DE VARIACIÓN AUTOMÁTICA (usando bar-runner helpers) ===
    // CROSSFADER REAL al 100%: con el slider de mezcla a tope, el secundario NO puede
    // sonar "puro" (el primario sigue mandando en instrumentación/estructura: a 100%
    // sonaba "rock vestido de techno" y además la fusión por capas se apaga en los
    // extremos por diseño). Lo que un DJ espera al llegar al 100% es CAMBIAR de género:
    // transición real al secundario y reset de la mezcla. El 0% ya es limpio de serie.
    // OJO: la transición DJ interna (genre-transition startDjCrossfade) usa ESTAS
    // MISMAS variables (pone secundario=destino y sube blend 0→1 en pasos) → sin el
    // gate isInProgress, este detector confundía la transición interna con un
    // crossfade del usuario y se pisaban mutuamente.
    resolverMezclaDeGenerosEnCurso();
  
    // === SISTEMA DE EVOLUCIÓN AUTOMÁTICA (usando bar-runner helpers) ===
    // Gate en movil: applyAutoComposerEvolution muta patterns + clipNotes cada
    // bar → caro en CPU. En movil bloquea scheduler y causa silencio. El usuario
    // puede forzar evolucion via UI si quiere.
    const evolutionCheck = shouldRunAutoDjEvolution();
    // En radio móvil, evolución con CADENCIA REDUCIDA (1 de cada 4 compases): mutar
    // patterns/clipNotes cada compás es lo que ahogaba el scheduler del directo móvil;
    // offline el coste amortizado es asumible y devuelve la evolución de melodías que
    // la radio móvil perdía entera con el gate de liteMode.
    const evolucionRadioMovil = radioRenderOffline && state.autoComposerCycleCounter % 4 === 0;
    if (evolutionCheck.should && (!liteMode || evolucionRadioMovil)) {
      applyAutoComposerEvolution(evolutionCheck.speed);
    }

    // === MODO MIXED: RE-MEZCLAR GÉNEROS (usando bar-runner helpers) ===
    // En móvil YA NO se veta entero (antes el par quedaba CONGELADO para
    // siempre = monotonía): la rotación en sí es barata; lo caro era la carga
    // de samples, y eso lo evita el filtro de géneros baratos de
    // applyMixedModeRemix({liteMode}) (electrónicos o con bancos cacheados).
    // Tónica SALIENTE antes del remix: la canción del par nuevo se sortea en una tonalidad compatible
    // (como el carril del pendiente), no al azar en la frontera (2026-11-03, «saltos» al combinar).
    const rootAntesDelRemix = state.autoComposerPhraseRoot;
    const generoAntesDelRemix = state.autoComposerGenre;
    if (shouldRemixAutoDjGenres().should) {
      applyMixedModeRemix({ liteMode });
    }
    // Frontera de canción en modo combinar: el reroll de variación corre UNA
    // vez, DESPUÉS del remix, con el primario ya nuevo (si el remix no pudo
    // rotar — transición en curso, pocos candidatos — rerollea el vigente:
    // canción nueva garantizada en cada frontera).
    if (state.__autoDjMixedSongBoundary === true) {
      state.__autoDjMixedSongBoundary = false;
      if (typeof window.rerollAutoComposerSongVariation === "function") {
        const enlaceDeTonalidad = (state.autoComposerGenre !== generoAntesDelRemix && rootAntesDelRemix != null)
          ? { matchKeyToRoot: rootAntesDelRemix } : undefined;
        try { window.rerollAutoComposerSongVariation(state.autoComposerGenre, enlaceDeTonalidad); } catch (e) { window.RedDeFallos?.avisar(e, 'rerollAutoComposerSongVariation'); }
      }
    }
  
    // ========== SINCRONIZACIÓN BAND COMPOSER (CADA COMPÁS) ==========
    // FIX: Mover ANTES del early return para que se ejecute en CADA compás
    const currentGenreForBand = String(state.autoComposerGenre || "mixed").toLowerCase();
    const bandGenreCheckEachBar = typeof isBandGenre === "function" && isBandGenre(currentGenreForBand);
    // RUMBLE del kick (dark/hard techno/industrial): ajustar wet/delay por género y BPM
    // una vez por compás (no por golpe, para no crear artefactos en la cola del delay).
    tickDeCapasDeAmbientePorCompas(currentBar);

    // ========== DRUM PATTERNS PARA ELECTRÓNICOS ==========
    // Aunque EDM no tiene BandComposer completo, ahora tiene DRUM_PATTERNS
    // específicos (kick 4-on-floor en house, halftime en dubstep, rolls en dnb).
    // Antes caían a fallback rock → techno sonaba a rock lento.
    if (!bandGenreCheckEachBar) compasElectronicoPorCompas({ bandGenreCheckEachBar, currentGenreForBand, currentBar });

    if (bandGenreCheckEachBar) compasDeBandaPorCompas({ currentGenreForBand, currentBar });
    // ========== FIN SINCRONIZACIÓN BAND COMPOSER ==========
  
    // GESTO DE CIERRE (dramaturgia F4 — "FINAL-SECO"): la energía del outro era
    // PLANA (apply-macro-structure fija el target 1×/ciclo, no por compás) → la
    // canción no se despedía, se cortaba al rotar. Morendo POR COMPÁS: mientras la
    // fase actual sea la ÚLTIMA del perfil, energía/intensidad decaen multiplicativo
    // (~×0.61 en 8 compases) → run-bar baja niveles/densidad con ellas = despedida
    // audible. La canción nueva renace con el tirón de fase de apply-macro (0.55).
    // MEDIDO 07-25 (eval:dramaturgia ambient FINAL-SECO persistente): la condición "la fase
    // macro es la última del perfil" NUNCA se cumple, así que este gesto llevaba muerto desde
    // que se escribió — y con él el morendo de apply-macro-structure, gateado por lo mismo. La
    // fase se recalcula 1× cada state.autoComposerBars compases (gate unas líneas más abajo),
    // pero la fase 'outro' ocupa el último 6-12% del ciclo = 3-5 compases: cae ENTERA entre dos
    // muestreos. Y cuando la rejilla sí caería dentro, la frontera de canción ya ha replantado
    // autoComposerSongStartStep en ese mismo compás → apply-macro ve elapsed=0 y publica 'intro'.
    // La despedida se ancla ahora al reloj de canción en compases, que sí avanza uno a uno.
    aplicarGestoDeCierreDeCancion();

    // ── EL ARCO SE MUEVE CADA COMPÁS (07-25, medido: arabic no tenía clímax NINGUNO) ────────
    // applyAutoComposerMacroStructure vivía solo DESPUÉS del gate de abajo = 1 evaluación cada
    // state.autoComposerBars compases. Medido: un ciclo de 40 compases con paso 8 se muestrea
    // 5 veces, SIEMPRE en el mismo sitio (progreso 0.000 0.179 0.385 0.590 0.795) — y los
    // perfiles tienen 6-7 fases, así que por aritmética siempre sobran fases que no se visitan.
    // En arabic (arabic-journey) el 'peak' ocupa 0.80-0.94: cae entre la última muestra y el
    // reroll → su arco real era intro→groove→build→intro, sin pico, con el perfil declarando
    // 0.88 de energía en un clímax que nadie llegaba a oír. Lo mismo mataba 'outro' en todos.
    // Ahora el arco (fase + energía + multiplicador de velocity) se evalúa compás a compás; el
    // trabajo de FRONTERA (mastering, rotación de respaldo) sigue 1×/ciclo vía soloArco.
    // De paso, el crescendo del build deja de ser un escalón cada 8 compases y sube continuo.
    aplicarMacroEstructuraYFillsDelCompas(mobilePlayWarmupActive, currentBar);
    if (state.autoComposerBarCounter < state.autoComposerBars) return;
    state.autoComposerBarCounter = 0;
    state.autoComposerCycleCounter += 1;
    // Mismo criterio que arriba: los ciclos de arranque protegen el primer play EN VIVO
    // (y se resetean con cada enable — en radio, con CADA TROZO: la canción entera vivía
    // en "arranque protegido"). Offline no hay nada que proteger.
    const startupWarmupActive = (window.__RADIO_RENDER_OFFLINE === true)
      ? false : (autoComposerStartupCyclesLeft > 0 || mobilePlayWarmupActive);
    actualizarCooldownsYEstadoDeFrase();
  
    const profile = getAutoComposerGenreProfile();
    const realBandMode = AUTO_COMPOSER_REAL_BAND_GENRES.has(state.autoComposerGenre);
    const songForm = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : "auto";
    const songFormForced = songForm !== "auto";
    const allowSongFormGenreCoercion = songFormForced && !state.autoComposerGenreManualLock;
    const songFormProfile = window.AutoDjSongFormProfiles?.getSongFormProfile?.(songForm)
      || { phraseMul: 1, mutateMul: 1, fillMul: 1, randomMul: 1, styleMul: 1, instrumentMul: 1, tempoCapMobile: 0.55, tempoCapDesktop: 0.8, actionCap: 2, minStyleBonus: 0, minInstrumentBonus: 0 };
    const fidelity = getAutoDjGenreFidelityProfile(state.autoComposerGenreFidelity);
    const prevMacroPhase = state.autoComposerMacroPhase || "intro";
  
    // Calcular isPhraseBoundary ANTES de llamar a applyAutoComposerMacroStructure
    // para que la transición sea correcta en límites de frase
    const liveSetModeEarly = Boolean(state.autoComposerLiveSetMode);
    const phraseBarsEarly = Math.max(4, Number(state.autoComposerLivePhraseBars) || 8);
    const phraseCyclesEarly = Math.max(1, Math.round(phraseBarsEarly / Math.max(1, Number(state.autoComposerBars) || 4)));
    const isPhraseBoundaryEarly = !liveSetModeEarly || (state.autoComposerCycleCounter % phraseCyclesEarly === 0);
  
    const macroState = applyAutoComposerMacroStructure({ startupWarmupActive, isPhraseBoundary: isPhraseBoundaryEarly });
  
    // Verificar transición de fase usando bar-runner helper
    const phaseTransition = checkMacroPhaseTransition(prevMacroPhase, macroState?.phase);
    // GATE DE GÉNERO (2026-07-13): el riser es un BARRIDO DE RUIDO (whoosh electrónico). Sin
    // gate sonaba en TODOS los géneros al entrar en peak/drop → "adornos/fondos de electrónica"
    // en clásica/celta/árabe (fases macro con peak cada ~32 compases). Su gemelo anticipado
    // (EDM_BUILDUP, ~línea 1875) ya está limitado a electrónicos+órbita; este quedó sin gatear.
    // Se restringe igual: solo electrónicos (+órbita), donde el whoosh SÍ pertenece al idioma.
    const esClubFusion = String(state.autoComposerGenre || "").toLowerCase() === "fusion"; // dramaturgia de club sin el resto del set electrónico
    const riserGeneroPermitido = esClubFusion
      || (typeof window.isElectronicGenre === "function" && window.isElectronicGenre(state.autoComposerGenre))
      || (typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode());
    if (phaseTransition.shouldTriggerRiser && riserGeneroPermitido && typeof triggerAutoRiser === "function" && window.BarajaDeBuilds?.compasesDelBarrido?.() !== 0) {
      triggerAutoRiser(2); // Riser de 2 bars
    }
    const macroPhaseChanged = phaseTransition.changed;
  
    if ((realBandMode || songFormForced) && !arrangementState.enabled) {
      toggleArrangementMode(true);
      updateArrangementLabel(getArrangementForStep(state.playbackStepCounter).name);
    }
    // Calcular intensidad usando bar-runner helper
    const intensityInfo = calculateAutoDjIntensity();
    const energy = intensityInfo.energy;
    const intensity = intensityInfo.effective;
  
    // Aplicar tone floor usando bar-runner helper
    applyToneFloor(state.autoComposerGenre);
  
    // Obtener perfil de comportamiento usando bar-runner helper
    const behaviorMode = AUTO_DJ_BEHAVIOR_MODES.has(state.autoComposerBehaviorMode) ? state.autoComposerBehaviorMode : "club";
    const behavior = getBehaviorProfile(behaviorMode);
    const stableSoundLock = Boolean(state.autoComposerStableSoundLock);
    const liveSetMode = Boolean(state.autoComposerLiveSetMode);
    const ultraStableMode = Boolean(state.autoComposerUltraStableMode);
    const infiniteMelodyMode = Boolean(state.autoComposerInfiniteMelodyMode);
    const progBuildMode = Boolean(state.autoComposerProgBuildMode);
    const stabilityBase = clamp(Number(state.autoComposerStability) || 0.72, 0, 1);
    const stabilityBoosted = liveSetMode ? clamp(stabilityBase * 1.2, 0, 1) : stabilityBase;
    const stability = ultraStableMode ? clamp(Math.max(stabilityBoosted, 0.9), 0, 1) : stabilityBoosted;
    const volatility = 1 - stability;
    const phraseBarsBase = Math.max(4, Number(state.autoComposerLivePhraseBars) || 8);
    const phraseBarsPre = infiniteMelodyMode ? Math.max(64, phraseBarsBase) : phraseBarsBase;
    const phraseBars = Math.max(4, Math.round(phraseBarsPre * songFormProfile.phraseMul));
    const phraseCycles = Math.max(1, Math.round(phraseBars / Math.max(1, Number(state.autoComposerBars) || 4)));
    const isPhraseBoundary = !liveSetMode || (state.autoComposerCycleCounter % phraseCycles === 0);
    // TOPE de espera del cambio MANUAL encolado ("no cambia de género cuando selecciono
    // otro"): la frontera de frase puede estar a 32-64 compases (trance/goa/ambient/
    // minimal, o melodía infinita ≥64) → el "en la próxima frase" del toast se convertía
    // en 40-120 s de nada (medido headless: trance→salsa tardaba 42.7 s). Si el pending
    // vino del SELECT (el lock apunta al pending) y ya esperó ≥ GENRE_SWITCH_MAX_WAIT_BARS
    // (def 8 compases), aterriza en la próxima frontera de CICLO — que también es un
    // empalme de regeneración musicalmente limpio. Las rotaciones AUTOMÁTICAS no llevan
    // tope: su espera larga es por diseño. Knob: window.GENRE_SWITCH_MAX_WAIT_BARS.
    resolverCambioDeGeneroPendiente(phraseCycles, isPhraseBoundary);
    anotarSiElEmpalmeLlegaEnElProximoCiclo(phraseCycles, liveSetMode);
    if (window.AutoDjGenreCoercion && typeof window.AutoDjGenreCoercion.applySongFormGenreCoercion === "function") {
      window.AutoDjGenreCoercion.applySongFormGenreCoercion({
        state,
        // La forma VIVA: si el swap de este mismo compás la refrescó, la capturada arriba está vieja.
        songForm: AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : "auto",
        isPhraseBoundary,
        allowSongFormGenreCoercion,
        applyAutoComposerGenreImmediate,
        applyAutoComposerGenreInstrumentHint,
      });
    }
    // Actualizar UI: inmediato al cambiar el género; el resto throttleado a ~4/s.
    // Antes se refrescaba en CADA compás → reescritura de muchos controles DOM
    // (reflows) que en tempos altos saturaba el hilo principal y causaba cortes.
    refrescarControlesYPlanTonal(isPhraseBoundary, fidelity);

    // ═══════════════════════════════════════════════════════════════════════════
    // CREATIVITY ENGINE INTEGRATION
    // Integra sistemas avanzados de IA: motivos musicales, Markov mejorado,
    // curvas de energía y algoritmos genéticos para patrones más creativos.
    // ═══════════════════════════════════════════════════════════════════════════
    // Gate CreativityEngine en movil: corre Markov + motivos + genetic cada bar,
    // cada uno itera sobre patterns/clips y muta. En movil bloquea scheduler.
    // UNA SOLA FAMILIA MARKOV (2026-10-07, usuario: «lo de Markov, ¿lo estamos usando?… si es preciso
    // unifica»). Compone con los n-gram de orden 3 aprendidos del corpus (acordes, melodía, bajo, batería).
    // Este motor es la generación anterior: cuatro escritores con Math.random sin sembrar (Markov a mano,
    // motivos, genético, curva de energía) que reescribían el charles, la caja y el bajo por pasos encima
    // de los compositores, y cuyo historial son parches (bajo en 54/57, palmada fantasma en ingravidez,
    // charles a semicorcheas en medieval). En móvil ya no corría: apagado, escritorio y móvil componen
    // igual. Sus botones de la interfaz siguen siendo herramientas manuales.
    // Medido: no se distingue del ruido (la misma canción grabada dos veces ya cambia la batería en 44-64
    // de 64 compases), así que el oído decide. El knob de vuelta atrás se inlineó el 11-03: lo de antes está en el historial.
  
    const minStyleBars = infiniteMelodyMode
      ? Math.max(96, ultraStableMode ? 128 : 96)
      : (ultraStableMode ? 32 : (realBandMode ? (12 + Math.round(stability * 14)) : (6 + Math.round(stability * 6))));
    const minStyleBarsTuned = Math.max(4, minStyleBars + Number(songFormProfile.minStyleBonus || 0) + Number(fidelity.minStyleBonus || 0));
    const canStyleChange = false;   // rotación de estilo del AutoDJ cortada de raíz (2026-12-05, decisión del usuario): aplicaba un preset ENTERO a mitad de canción (rejilla, swing, sidechain, máster, canales, instrumento) y no volvía; medido, saltaba en 1 de 30 canciones. Elegir estilo a mano no pasa por aquí.
    const concertMode = Boolean(state.autoComposerConcertMode);
    const ceremonyMode = Boolean(state.autoComposerCeremonyMode);
    const ceremonyBars = ceremonyMode ? (Number(state.autoComposerCeremonyBars) || 32) : 0;
    const minInstrumentBars = infiniteMelodyMode
      ? Math.max(64, phraseBars)
      : (concertMode ? phraseBars : Math.max(2, realBandMode ? Math.round(8 + stability * 8) : Math.round(4 + stability * 4)));
    const minInstrumentBarsTuned = Math.max(2, minInstrumentBars + Number(songFormProfile.minInstrumentBonus || 0) + Number(fidelity.minInstrumentBonus || 0));
    const canInstrumentChange = Number(state.autoComposerBarsSinceInstrumentChange || 0) >= minInstrumentBarsTuned;
    const canRootChangeBase = infiniteMelodyMode
      ? (isPhraseBoundary && Number(state.autoComposerBarsSinceRootChange || 0) >= Math.max(ceremonyBars || 0, phraseBars * 2))
      : (!ceremonyMode || (isPhraseBoundary && Number(state.autoComposerBarsSinceRootChange || 0) >= ceremonyBars));
    const macroSectionName = getArrangementForStep(state.playbackStepCounter)?.name || "loop";
    // PLAN TONAL (tonal-plan.js, 2026-08-22): si el plan dice que en esta sección la CASA es
    // otra, la tónica de frase salta aquí, en la frontera, para todos los géneros. En banda
    // es la ÚNICA vía (el commit de raíz macro de abajo no corre: la banda no usa la capa de
    // instrumento), y en no-banda el commit siguiente ya parte de la casa nueva. Se compara
    // con la última casa APLICADA, no con phraseRoot: en no-banda phraseRoot lleva encima
    // la progresión lenta de fase y no es la casa.
    if (typeof window.casaTonalActual === "function" && window.AsiaIdioma?.tonicaQuieta?.() !== true) {   // Asia 🏯: sin viaje tonal
      const casaDelPlan = window.casaTonalActual(state.autoComposerMacroPhase, macroSectionName);
      // OJO: Number(null) es 0 — sin plan devuelve null y hay que descartarlo ANTES de convertir.
      if (casaDelPlan !== null && Number.isFinite(Number(casaDelPlan)) && Math.round(Number(casaDelPlan)) !== state.autoComposerCasaTonalAplicada) {
        state.autoComposerCasaTonalAplicada = Math.round(Number(casaDelPlan));
        state.autoComposerPhraseRoot = state.autoComposerCasaTonalAplicada;
        state.autoComposerMacroTargetRoot = state.autoComposerCasaTonalAplicada;
        state.autoComposerBarsSinceRootChange = 0;
        // Diario del viaje (lo lee el snapshot headless): compás, sección y casa aplicada.
        const diario = Array.isArray(state.autoComposerTonalLog) ? state.autoComposerTonalLog : [];
        diario.push({ bar: Math.floor((Number(state.playbackStepCounter) || 0) / (window.STEPS || 16)), seccion: macroSectionName, fase: state.autoComposerMacroPhase, casa: state.autoComposerCasaTonalAplicada, cancion: Number(state.autoComposerSongCounter) || 0 });
        state.autoComposerTonalLog = diario.slice(-64);
        // RECONCILIAR AQUÍ MISMO, NO EN EL COMPÁS SIGUIENTE (2026-09-15). El pase de tónica
        // del mantenimiento corre en la línea ~100 de esta misma función, o sea MIL LÍNEAS
        // ANTES de que la casa salte aquí: en el compás de la modulación reconciliaba contra
        // la tónica vieja (que aún no había cambiado) y los clips ya escritos no se ponían al
        // día hasta el compás siguiente. Eso es exactamente UN compás sonando en dos
        // tonalidades por cada cambio — medido en ska con `eval:viajetonal` (semilla 7): seis
        // compases en la canción, y en el peor 84 clips con 715 notas en la tónica de antes.
        // Transponer es gratis (no regenera nada), así que se hace en el mismo instante en
        // que se decide la casa nueva. El pase del mantenimiento sigue detrás como red.
        if (typeof window.reconciliarTonicaDeClips === "function") {
          window.reconciliarTonicaDeClips(((state.autoComposerCasaTonalAplicada % 12) + 12) % 12);
        }
      }
    }
    const macroTargetRoot = getAutoComposerMacroHarmonyRoot(profile, macroState, {
      phraseBars,
      songForm,
      genreKey: state.autoComposerGenre,
      sectionName: macroSectionName,
    });
    const macroRootNeedsCommit = Number.isFinite(Number(macroTargetRoot)) && (isPhraseBoundary || macroPhaseChanged || state.autoComposerPhraseBarsLeft <= 0);
    const macroRootDelta = Number.isFinite(Number(macroTargetRoot))
      ? Math.abs(Math.round(Number(macroTargetRoot)) - Math.round(Number(state.autoComposerPhraseRoot) || 48))
      : 0;
    const macroRootForceCommit = macroRootNeedsCommit && (macroRootDelta >= 1 || state.autoComposerPhraseBarsLeft <= 0);
    if (macroRootForceCommit && Number.isFinite(Number(macroTargetRoot))) {
      state.autoComposerMacroTargetRoot = Math.round(Number(macroTargetRoot));
      // Respetar phrasePlan: si hay plan activo, NO forzamos reset de phraseBarsLeft;
      // el plan controla cuando acaba la frase y esta linea rompia la memoria tematica.
      const leadPlanLocked = typeof window.isPhrasePlanStructurallyLocked === 'function'
        && window.isPhrasePlanStructurallyLocked('lead');
      if (!leadPlanLocked) {
        state.autoComposerPhraseBarsLeft = 0;
      }
    }
    const canRootChange = canRootChangeBase || macroRootForceCommit;
    if (ceremonyMode) {
      const lockedScale = state.autoComposerCeremonyLockedScale || state.autoComposerScale;
      if (state.autoComposerScale !== lockedScale) setAutoComposerScale(lockedScale);
    }
    const chaosBase = lerp(profile.chaosMin ?? 0.2, profile.chaosMax ?? 0.78, intensity);
    state.performanceChaos = clamp(chaosBase * (0.46 + volatility * 0.22 + intensity * 0.08), 0.03, 0.42);
    if (realBandMode) {
      state.performanceChaos = clamp(state.performanceChaos, 0.04, Math.min(0.18, fidelity.chaosCapBand));
    } else {
      const genericChaosCap = behaviorMode === "aggressive"
        ? 0.3
        : (esMovilRealBar ? 0.18 : 0.24);
      state.performanceChaos = clamp(state.performanceChaos, 0.03, Math.min(genericChaosCap, fidelity.chaosCapGeneric));
    }
  
    // Optimización adaptativa: reduce carga según dispositivo y lag del scheduler.
    // OJO DISFRAZ: en el deploy IS_MOBILE_DEVICE=false en teléfonos reales → el guard móvil
    // (recovery/tempoFreeze/bpmLock) llevaba MUERTO en producción. __NGM_REAL_MOBILE ve el móvil real.
    // EN RADIO, NO (2026-08-23, "en móvil la radio es más monótona"): este guard protege al
    // scheduler EN DIRECTO leyendo su lag y sus resyncs; en radio el audio sale de buffers
    // pre-renderizados y el hilo principal está ocupado RENDERIZANDO — el lag del scheduler
    // vivo se dispara por eso mismo, y el guard respondía congelando la composición
    // (ultraStable + intensidad ≤ 0,32, sin vuelta atrás). La radio tiene su propio
    // gobierno adaptativo (nivel de calidad + colchón).
    const guardEnRadio = window.__RADIO_RENDER_OFFLINE === true && true;
    const perfGuard = guardEnRadio ? null : window.AutoDjPerformanceGuard?.evaluatePerformanceGuard?.({
      state,
      isMobileDevice: IS_MOBILE_DEVICE || window.__NGM_REAL_MOBILE === true,
      audioStressProtectionActive,
      performanceMonitorSchedulerLagEma,
      performanceProfile,
      mobilePlayWarmupActive,
      schedulerResyncStrikeCount,
      startupWarmupActive,
      runAudioStabilityMaintenanceGuarded,
      applyAutoDjArrangementEvolution,
      refreshAutoComposerControls,
      refreshAutoComposerStatus,
      runAutoDjSessionMaintenance,
      autoComposerConsecutiveHighPressureCycles,
      autoComposerMobileRecoveryMode,
      autoComposerMobileTempoFreezeCycles,
      autoComposerMobileLastHardRecoveryAt,
      setPerformanceProfile,
      audioTimingMode,
      setAudioTimingMode,
      autoComposerMobileBpmLockBars,
      stableSoundLock,
      behaviorSkipBias: behavior.skipBias,
      visualizerPaused: visualizerState?.paused,
    }) || null;
    if (perfGuard?.aborted) return;
    autoComposerConsecutiveHighPressureCycles = perfGuard?.autoComposerConsecutiveHighPressureCycles ?? autoComposerConsecutiveHighPressureCycles;
    autoComposerMobileRecoveryMode = perfGuard?.autoComposerMobileRecoveryMode ?? autoComposerMobileRecoveryMode;
    autoComposerMobileTempoFreezeCycles = perfGuard?.autoComposerMobileTempoFreezeCycles ?? autoComposerMobileTempoFreezeCycles;
    autoComposerMobileLastHardRecoveryAt = perfGuard?.autoComposerMobileLastHardRecoveryAt ?? autoComposerMobileLastHardRecoveryAt;
    const globalAudioStress = perfGuard?.globalAudioStress ?? Boolean(audioStressProtectionActive);
    // En radio el lag del scheduler vivo no describe nada (ver guardEnRadio): presión 0.
    const lagPressure = guardEnRadio ? 0 : (perfGuard?.lagPressure ?? (Number(performanceMonitorSchedulerLagEma) || 0));
    const highPressure = guardEnRadio ? false : (perfGuard?.highPressure ?? (lagPressure > (IS_MOBILE_DEVICE ? 24 : 18)));
    const maintenanceFixes = perfGuard?.maintenanceFixes ?? 0;
    const mobileRecoveryMode = perfGuard?.mobileRecoveryMode ?? Boolean(IS_MOBILE_DEVICE && autoComposerMobileRecoveryMode);
    const mobileTempoFreeze = perfGuard?.mobileTempoFreeze ?? Boolean(IS_MOBILE_DEVICE && autoComposerMobileTempoFreezeCycles > 0);
    const mobileBpmLockActive = perfGuard?.mobileBpmLockActive ?? Boolean(IS_MOBILE_DEVICE && state.autoComposerMobileBpmHoldEnabled && autoComposerMobileBpmLockBars > 0);
    const effectiveStableSoundLock = perfGuard?.effectiveStableSoundLock ?? Boolean(stableSoundLock || mobileRecoveryMode || startupWarmupActive || globalAudioStress);
    const mobileSkipSecondary = perfGuard?.mobileSkipSecondary ?? false;
    const mobileSkipVisual = perfGuard?.mobileSkipVisual ?? false;
    const mobileSkipHeavy = perfGuard?.mobileSkipHeavy ?? false;
    const heavyPhase = perfGuard?.heavyPhase ?? (state.autoComposerCycleCounter % 4);
    const staggerHeavy = perfGuard?.staggerHeavy ?? Boolean(liteMode || highPressure || startupWarmupActive || mobileRecoveryMode || mobileTempoFreeze);
    const phasePolicy = computeAutoDjCyclePhasePolicy({
      staggerHeavy,
      isPhraseBoundary,
      heavyPhase,
    });
    // EL RENDER OFFLINE NO HEREDA EL ESTRÉS DEL DIRECTO (2026-08-12, oído móvil: "en
    // radio suenan pocas pistas, sin cuerpo, les falta gramática"). En un teléfono
    // low-end el perfil eco + las señales de estrés del ctx VIVO (que en radio solo
    // reproduce buffers ya cocinados) activaban hardRuntime dentro del render: sin
    // hooks, sin temas/counterline, densityBudget 0,3 — y esas capas son justo "las
    // que evitan canciones planas" (dixit la propia política). Mismo linaje que el
    // warmup de pared que mataba la dramaturgia del render (2026-08-06). Se
    // neutralizan SOLO las señales del directo; isMobileDevice se conserva
    // (guardedRuntime: presupuesto corto y chaosCap domado), respetando la lección
    // del 07-17 — presupuesto completo hundió el render bajo tiempo real.
    const renderConPoliticaPropia = window.__RADIO_RENDER_OFFLINE === true
      && true;
    const runtimePolicy = getAutoDjProfessionalRuntimePolicy({
      isMobileDevice: esMovilRealBar,
      startupWarmupActive,
      mobileRecoveryMode: renderConPoliticaPropia ? false : mobileRecoveryMode,
      mobileTempoFreeze: renderConPoliticaPropia ? false : mobileTempoFreeze,
      globalAudioStress: renderConPoliticaPropia ? false : globalAudioStress,
      highPressure: renderConPoliticaPropia ? false : highPressure,
      ultraStableMode,
      realBandMode,
      performanceProfileName: renderConPoliticaPropia && performanceProfile === "eco"
        ? "balanced" : performanceProfile,
      runtimeCapsProfile: renderConPoliticaPropia && autoDjRuntimeCapsProfile === "hard"
        ? "medium" : autoDjRuntimeCapsProfile,
    });
    state.performanceChaos = clamp(state.performanceChaos, 0.03, runtimePolicy.chaosCap);
    const phaseAllowsHooks = phasePolicy.phaseAllowsHooks && runtimePolicy.allowHooks !== false;
    const phaseAllowsThemes = phasePolicy.phaseAllowsThemes && runtimePolicy.allowThemes !== false;
    const phaseAllowsTexture = phasePolicy.phaseAllowsTexture;

    // THEREMIN/SAWBLADE: dispositivos de tono SOSTENIDO (voz/sierra) que en electrónicos
    // de baile suenan a "acordeón synth tocando melodías todo el rato, tapándolo todo"
    // (no pegan en techno/hardtechno/house...). Aunque el flag esté on, se bloquean en
    // esos géneros. Encajan en ambient/experimental/cinematic. Opt-out de la verja:
    // AUTODJ_EXPRESSIVE_IN_EDM (inlineado el 2026-10-16: siempre activo) = true.
    const _exprGenre = String(state.autoComposerGenre || '').toLowerCase();
    // ABIERTO EN HOUSE Y TECHNO (2026-08-23, encargo del usuario). La verja se puso por el
    // "acordeón synth tocando melodías todo el rato" — y ESO era el tocador de una nota
    // por compás (ciclo `0 4 2 0` idéntico toda la canción), que ya no existe: ahora toca
    // frases con pregunta/respuesta, dosificadas por turnos (una frase de cada tres) y solo
    // en las fases de tensión. Con ese tocador, el theremin en house/techno es el color
    // Detroit/Chicago que le pega, no un acordeón. Los demás de la lista (hardtechno,
    // gabber, trap, drill…) siguen cerrados: ahí no es idiomático por mucho que frasee.
    // Knob: AUTODJ_EXPRESSIVE_GENEROS_ABIERTOS (lista separada por comas) para probar otros.
    const _exprAbiertos = new Set(String(window.AUTODJ_EXPRESSIVE_GENEROS_ABIERTOS || 'house,techno')
      .split(',').map((g) => g.trim().toLowerCase()).filter(Boolean));
    const _exprOffInEdm = !_exprAbiertos.has(_exprGenre) && (
      (!!window.EdmEngine && typeof window.EdmEngine.isEdmGenre === 'function' && window.EdmEngine.isEdmGenre(_exprGenre))
      || /(techno|hardtechno|gabber|hardcore|industrial|dark|house|deephouse|techhouse|minimal|acid|dubstep|drumandbass|breakbeat|trap|drill|reggaeton|synthwave)/.test(_exprGenre)
    );

    const actionBatch = window.AutoDjActionOrchestrator?.orchestrateCoreActions?.({
      genre: state.autoComposerGenre,
      intensity,
      isPhraseBoundary,
      mobileSkipSecondary,
      mobileSkipVisual,
      mobileSkipHeavy,
      effectiveStableSoundLock,
      staggerHeavy,
      heavyPhase,
      volatility,
      isMobileDevice: esMovilRealBar,
      autoComposerThereminEnabled: state.autoComposerThereminEnabled && runtimePolicy.allowExpressiveDevices && !_exprOffInEdm,
      autoComposerSawbladeEnabled: state.autoComposerSawbladeEnabled && runtimePolicy.allowExpressiveDevices && !_exprOffInEdm,
      lerp,
      applyAutoComposerGenreVoicing,
      applyAutoComposerMixEnhancements,
      applyAutoComposerHarmony,
      applyAutoComposerMarkov,
      applyAutoComposerVisualizer,
      applyAutoComposerSonify,
      applyAutoComposerThereminParams,
      applyAutoComposerSawbladeParams,
      applyAutoComposerReturns,
      applyAutoComposerReactor,
      applyAutoComposerArpeggiator,
      applyAutoComposerMasterFx,
      applyAutoComposerDrums,
      applyAutoComposerVelocity,
      applyAutoComposerSongImport,
      applyAutoComposerEvolve,
      applyAutoComposerMasterEqPresets,
      applyAutoComposerMacro,
      applyAutoComposerVoiceMode,
      applyAutoComposerSceneTransitions,
      applyAutoComposerCue,
      applyAutoComposerClipControl,
      applyAutoComposerMelodyEnhancement,
      applyAutoComposerBassPattern,
      applyAutoComposerBassRole,
    }) || {};
    const harmonyActions = actionBatch.harmonyActions || 0;
    const markovActions = actionBatch.markovActions || 0;
    const visualizerActions = actionBatch.visualizerActions || 0;
    const sonifyActions = actionBatch.sonifyActions || 0;
    const thereminActions = actionBatch.thereminActions || 0;
    const sawbladeActions = actionBatch.sawbladeActions || 0;
    const returnActions = actionBatch.returnActions || 0;
    const reactorActions = actionBatch.reactorActions || 0;
    const arpActions = actionBatch.arpActions || 0;
    const masterFxActions = actionBatch.masterFxActions || 0;
    const drumsActions = actionBatch.drumsActions || 0;
    const velocityActions = actionBatch.velocityActions || 0;
    const songImportActions = actionBatch.songImportActions || 0;
    const evolveActions = actionBatch.evolveActions || 0;
    const masterEqActions = actionBatch.masterEqActions || 0;
    const macroActions = actionBatch.macroActions || 0;
    const voiceModeActions = actionBatch.voiceModeActions || 0;
    const sceneActions = actionBatch.sceneActions || 0;
    const cueActions = actionBatch.cueActions || 0;
    const clipControlActions = actionBatch.clipControlActions || 0;
    const melodyActions = actionBatch.melodyActions || 0;
    const bassPatternActions = actionBatch.bassPatternActions || 0;
    const bassRoleActions = actionBatch.bassRoleActions || 0;
    if (isPhraseBoundary && !startupWarmupActive && state.autoComposerTransitionFillBarsLeft <= 0) {
      const armTransitionChance = esMovilRealBar
        ? (0.02 + intensity * 0.03 + energy * 0.04)
        : (0.04 + intensity * 0.04 + energy * 0.06);
      if (runtimePolicy.allowTransitions && tiradaDelCompas() < armTransitionChance && (!mobileRecoveryMode || behaviorMode === "aggressive")) {
        state.autoComposerTransitionFillBarsLeft = 2;
        state.autoComposerTransitionFillStage = 0;
        state.autoComposerBassTurnaroundBarsLeft = 2;
      }
    }
    const fillEnergy = (progBuildMode && behaviorMode === "aggressive" && isPhraseBoundary) || ((highPressure && !mobileRecoveryMode) && energy >= 0.45)
      ? "build"
      : ((effectiveStableSoundLock || ultraStableMode || energy <= 0.24) ? "drop" : "steady");
    const transitionFillActive = state.autoComposerTransitionFillBarsLeft > 0;
    const transitionStage = transitionFillActive ? Math.max(0, Math.min(1, Number(state.autoComposerTransitionFillStage) || 0)) : -1;
    const arrangementCtx = getArrangementContextForStep(state.playbackStepCounter);
    const arrangement = arrangementCtx.section;
    const sectionName = arrangement?.name || "loop";
    const sectionKey = getAutoComposerSectionKey(sectionName);
    const prevSectionKey = String(state.autoComposerLastSectionKey || "loop");
    const songPlanState = getAutoComposerSongPlanState({
      plan: arrangementCtx.plan,
      songForm,
      genreKey: state.autoComposerGenre,
      stepCounter: state.playbackStepCounter,
    });
    const songPhraseState = getAutoComposerSongPhraseState(songPlanState, {
      songForm,
      genreKey: state.autoComposerGenre,
      phraseUnitBars: state.autoComposerBars,
    });
    const sectionGoal = songPlanState?.goal || null;
    const isActiveSection = ["loop", "verse", "chorus", "drop", "build"].includes(sectionKey);
    const planFamily = String(
      sectionGoal?.family
      || getAutoComposerMotifFamilyKey(songForm, sectionGoal?.sectionKey || sectionKey, sectionName)
      || "A"
    );
    if (isActiveSection) {
      state.autoComposerLastStrongFamily = planFamily;
    }
    if (arrangementCtx.isSectionStart) {
      // Elegir el HILO que cruza esta frontera (ancla-de-continuidad.js): una capa de
      // acompañamiento se queda como está durante los primeros compases mientras todo lo
      // demás se replanifica. Va lo primero del bloque para que el ancla esté marcada
      // antes de que nadie regenere nada en este mismo compás.
      if (typeof window.marcarFronteraDeSeccion === "function") {
        try {
          window.marcarFronteraDeSeccion(Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS));
        } catch (_e) { window.RedDeFallos?.avisar(_e, "el hilo no puede tumbar el cambio de sección"); }
      }
      const exitingSparseSection = ["intro", "break", "bridge", "outro"].includes(prevSectionKey);
      if (isActiveSection && exitingSparseSection) {
        state.autoComposerThemeRecallArmed = true;
        state.autoComposerThemeRecallFamily = String(state.autoComposerLastStrongFamily || planFamily || "A");
        state.autoComposerThemeRecallCyclesLeft = Math.max(1, Math.min(3, Number(state.autoComposerThemeRecallCyclesLeft) || 2));
      }
      if (isActiveSection) {
        state.autoComposerRepriseSectionStarts = Math.max(0, Number(state.autoComposerRepriseSectionStarts) || 0) + 1;
        const repriseEvery = songForm === "auto" ? 4 : 3;
        if (!state.autoComposerThemeRecallArmed && state.autoComposerRepriseSectionStarts % repriseEvery === 0) {
          const repriseTransposeSeq = [2, -2, 5];
          // Contador PROPIO de reprises (no el de inicios de sección): con repriseEvery=3,
          // repriseSectionStarts es siempre múltiplo de 3 → % 3 === 0 → la reprise quedaba
          // clavada en +2 y nunca usaba -2/+5. Este avanza 0,1,2 en cada disparo real.
          const repriseIdx = Math.max(0, Number(state.autoComposerRepriseFireCount) || 0);
          state.autoComposerRepriseFireCount = repriseIdx + 1;
          state.autoComposerRepriseArmed = true;
          state.autoComposerRepriseFamily = String(state.autoComposerLastStrongFamily || planFamily || "A");
          state.autoComposerRepriseTranspose = repriseTransposeSeq[repriseIdx % repriseTransposeSeq.length];
          state.autoComposerRepriseCyclesLeft = 1;
        }
      }
    }
    const themeRecallActive = Boolean(state.autoComposerThemeRecallArmed)
      && isActiveSection
      && (Number(state.autoComposerThemeRecallCyclesLeft) || 0) > 0;
    const themeRecallFamily = themeRecallActive
      ? String(state.autoComposerThemeRecallFamily || state.autoComposerLastStrongFamily || planFamily || "")
      : "";
    const repriseActive = !themeRecallActive
      && Boolean(state.autoComposerRepriseArmed)
      && isActiveSection
      && (Number(state.autoComposerRepriseCyclesLeft) || 0) > 0;
    const repriseFamily = repriseActive
      ? String(state.autoComposerRepriseFamily || state.autoComposerLastStrongFamily || planFamily || "")
      : "";
    const repriseTranspose = repriseActive
      ? Math.max(-7, Math.min(7, Math.round(Number(state.autoComposerRepriseTranspose) || 0)))
      : 0;
    const recallActive = themeRecallActive || repriseActive;
    const recallFamily = themeRecallActive ? themeRecallFamily : repriseFamily;
    const recallTranspose = themeRecallActive ? 0 : repriseTranspose;
    if (sectionGoal && !startupWarmupActive) {
      const goalHook = clamp(Number(sectionGoal.hook) || 0.68, 0.2, 0.95);
      const hookSmooth = isPhraseBoundary ? 0.28 : 0.12;
      state.autoComposerHookAmount = clamp(lerp(clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1), goalHook, hookSmooth), 0, 1);
      const energyBias = Number(sectionGoal.energyBias) || 0;
      const intensityBias = Number(sectionGoal.intensityBias) || 0;
      const stabilityTarget = clamp(Number(sectionGoal.stabilityTarget) || 0.72, 0.35, 0.95);
      state.autoComposerEnergy = clamp(state.autoComposerEnergy + energyBias * (isPhraseBoundary ? 0.08 : 0.03), 0, 1);
      state.autoComposerIntensity = clamp(state.autoComposerIntensity + intensityBias * (isPhraseBoundary ? 0.08 : 0.03), 0, 1);
      state.autoComposerStability = clamp(lerp(state.autoComposerStability, stabilityTarget, isPhraseBoundary ? 0.18 : 0.06), 0, 1);
      if (isPhraseBoundary && arrangementCtx.isSectionStart && tiradaDelCompas() < clamp(Number(sectionGoal.reharmChance) || 0.2, 0.08, 0.7)) {
        // Respetar phrasePlan: si esta activo, el plan decide cuando reharmonizar.
        const leadPlanLocked = typeof window.isPhrasePlanStructurallyLocked === 'function'
          && window.isPhrasePlanStructurallyLocked('lead');
        if (!leadPlanLocked) {
          state.autoComposerPhraseBarsLeft = 0;
        }
      }
    }
    let hookAutoActions = 0;
    let hookActions = 0;
    let counterlineActions = 0;
    let leadThemeActions = 0;
    let vocalLayerActions = 0;
    let vocalTimbreActions = 0;
    let cadenceActions = 0;
    let drumFillActions = 0;
    let reggaeRootsActions = 0;
    let arrangementHumanizeActions = 0;
    let sectionMixActions = 0;
    let sectionLiftActions = 0;
    let bandRealismActions = 0;
    let instGuardActions = 0;
    let moodActions = 0;
    const chaosInput = document.getElementById("chaos");
    if (chaosInput && !mobileRecoveryMode) chaosInput.value = String(state.performanceChaos);
    // FUENTE ÚNICA de tempo: AUTO_COMPOSER_GENRE_TEMPOS (canónica, la misma que usa
    // getAutoDjSimpleGenreDefaultBpm para el default del UI). Antes esto derivaba el
    // BPM objetivo de profile.bpmMin/bpmMax de GENRE_PROFILES, que para varios géneros
    // CONTRADICE los tempos (techno decía 146-156 ahí pero el canónico/default es
    // 130-150; dark 122-142 vs 90-120) → el AutoDJ ARRANCABA a un BPM y DERIVABA a otro.
    // Fallback al rango del profile si el género no está en la tabla de tempos.
    const genreTempoRange = (typeof window.rangoTempoDelGenero === 'function')
      ? window.rangoTempoDelGenero(state.autoComposerGenre)
      : null;
    let tempoTargetLo = (genreTempoRange && Number.isFinite(genreTempoRange.min)) ? genreTempoRange.min : (profile.bpmMin ?? 110);
    let tempoTargetHi = (genreTempoRange && Number.isFinite(genreTempoRange.max)) ? genreTempoRange.max : (profile.bpmMax ?? 145);
    // MODO ÓRBITA 🛰: ingravidez vive casi parada (su rango de género); órbita
    // camina — el rango del MODO sustituye al del género heredado.
    if (typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode()
        && window.ORBITA_TEMPO_RANGE) {
      tempoTargetLo = window.ORBITA_TEMPO_RANGE.min;
      tempoTargetHi = window.ORBITA_TEMPO_RANGE.max;
    }
    // SUB-ESTILO de canción (receta del reroll): acota el BPM a una FRANJA dentro
    // del rango del género (balada=tercio bajo, driving=tercio alto...) → cada
    // canción vive en su tempo propio en vez de derivar por todo el rango.
    const songRecipeForTempo = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    if (songRecipeForTempo && Array.isArray(songRecipeForTempo.bpm) && songRecipeForTempo.bpm.length === 2) {
      const tempoSpan = tempoTargetHi - tempoTargetLo;
      const bandLoFraction = clamp(Number(songRecipeForTempo.bpm[0]) || 0, 0, 1);
      const bandHiFraction = clamp(Number(songRecipeForTempo.bpm[1]) || 1, 0, 1);
      const recipeLo = tempoTargetLo + tempoSpan * Math.min(bandLoFraction, bandHiFraction);
      const recipeHi = tempoTargetLo + tempoSpan * Math.max(bandLoFraction, bandHiFraction);
      tempoTargetLo = recipeLo;
      tempoTargetHi = Math.max(recipeLo + 1, recipeHi);
    }
    // TECHO DE TEMPO (2026-10-11): 200, o el de la cara si declara tempoPropio por encima (reel, jig, bluegrass).
    const techoDeTempo = (window.rangoTempoDelGenero?.techo?.() || 200);
    // Y su suelo (2026-11-07): 60, o el del género si declara menos (ingravidez 48-66).
    const sueloDeTempo = (window.rangoTempoDelGenero?.suelo?.() || 60);
    const profileBpmTargetRandom = Math.round(lerp(tempoTargetLo, tempoTargetHi, tiradaDelCompas()));
    let profileBpmTarget = profileBpmTargetRandom;
    // En móvil, mantener el target BPM varias barras para evitar sensación de frenazo/acelerón.
    if (esMovilRealBar && !state.autoComposerTempoLockEnabled) {
      const holdBarsNow = Math.max(0, Math.round(Number(state.autoComposerTempoTargetHoldBars) || 0));
      const lastTarget = Math.max(sueloDeTempo, Math.min(techoDeTempo, Number(state.autoComposerTempoTargetBpm) || Number(state.bpm) || 120));
      const renewTarget = holdBarsNow <= 0 || !Number.isFinite(Number(state.autoComposerTempoTargetBpm));
      if (renewTarget) {
        const stableTarget = Math.max(sueloDeTempo, Math.min(techoDeTempo, profileBpmTargetRandom));
        state.autoComposerTempoTargetBpm = stableTarget;
        state.autoComposerTempoTargetHoldBars = Math.max(3, Math.min(8, Math.round(3 + stability * 4)));
        profileBpmTarget = stableTarget;
      } else {
        profileBpmTarget = lastTarget;
        state.autoComposerTempoTargetHoldBars = holdBarsNow - 1;
      }
    } else {
      state.autoComposerTempoTargetBpm = profileBpmTargetRandom;
      state.autoComposerTempoTargetHoldBars = 0;
    }
    const tempoRpsBase = Math.max(0.1, Math.min(8, Number(state.autoComposerTempoRps) || 1.6));
    const tempoRps = ultraStableMode
      ? Math.min(0.7, tempoRpsBase * (0.4 + volatility * 0.45))
      : tempoRpsBase * (0.45 + volatility * 0.55) * behavior.tempoMul;
    const tempoRpsClamped = realBandMode
      ? Math.min(tempoRps, songFormForced ? (esMovilRealBar ? songFormProfile.tempoCapMobile : songFormProfile.tempoCapDesktop) : (esMovilRealBar ? 0.55 : 0.8))
      : tempoRps;
    const barsPerCycle = Math.max(1, Math.min(32, Number(state.autoComposerBars) || 4));
    // El tempo que respira inflexiona state.bpm por compás (±3 %); el ciclo parte de la BASE, no del
    // compás inflexionado, o el objetivo (y la base que la respiración replanta después) hereda el gesto.
    const bpmSinRespiracion = (window.TempoQueRespira && typeof window.TempoQueRespira.baseSinGesto === 'function')
      ? Number(window.TempoQueRespira.baseSinGesto(state)) : Number(state.bpm);
    const currentBpm = Math.max(sueloDeTempo, Math.min(techoDeTempo, bpmSinRespiracion || Number(state.bpm) || 120));
    if (mobileBpmLockActive) {
      autoComposerMobileBpmLockBars = Math.max(0, autoComposerMobileBpmLockBars - barsPerCycle);
    }
    const secondsPerBar = (60 / currentBpm) * 4;
    const cycleSeconds = Math.max(0.25, secondsPerBar * barsPerCycle);
    const genreSettlingActive = Number(performance.now() - autoComposerGenreLastChangeAtMs) < (IS_MOBILE_DEVICE ? 7600 : 6200);
    const maxDeltaBpm = tempoRpsClamped * cycleSeconds;
    const genreTempo = ((typeof window.rangoTempoDelGenero === 'function')
      && window.rangoTempoDelGenero(state.autoComposerGenre)) || AUTO_COMPOSER_GENRE_TEMPOS.mixed;
    // IDENTIDAD DE TEMPO DE LA RECETA: el bias de fidelidad (tempoTargetBias, 0.85 en
    // "strict") arrastraba el objetivo hacia el centro del GÉNERO ENTERO → la franja de
    // la receta quedaba aniquilada (medido en celta: reel [122-138] y lamento [92-103]
    // acababan AMBOS clavados en ~116 = el centro 92-138). Resultado: "todas las
    // canciones suenan a la misma" y los sub-estilos rápidos (reel/jig frenético) no
    // se oían NUNCA. La receta ES la fidelidad al género (el reel es idioma celta),
    // así que con receta activa el bias tira hacia el centro DE SU FRANJA, que ya
    // vive dentro del rango del género.
    const recipeBandActive = Boolean(songRecipeForTempo && Array.isArray(songRecipeForTempo.bpm) && songRecipeForTempo.bpm.length === 2);
    const profileBpmCenter = clamp(
      recipeBandActive ? (tempoTargetLo + tempoTargetHi) * 0.5 : (Number(genreTempo.min) + Number(genreTempo.max)) * 0.5,
      sueloDeTempo, techoDeTempo);
    // TEMPO FUERA DE RANGO (regresión "flamenco va muy rápido/a saco"): las guardas de móvil
    // (settling/freeze/mobileBpmLock/stress) congelaban el target en currentBpm — el BPM ENTRANTE de
    // otro género. En móvil estresado alguna guarda está SIEMPRE activa → el tempo se quedaba clavado
    // ALTO y no bajaba nunca a los 90-130 del género (el rasgueo sonaba amontonado/frenético). Ahora, si
    // el tempo actual está claramente FUERA del rango del género, dejamos que el target sea el del género
    // (converge por los caps, que ya son pequeños en settling) aunque una guarda esté activa; dentro de
    // rango se mantiene la congelación (evita micro-cambios en ventanas frágiles).
    const tempoFueraDeRango = currentBpm > Number(genreTempo.max) + 4 || currentBpm < Number(genreTempo.min) - 4;
    const desiredTarget = state.autoComposerTempoLockEnabled
      ? Math.max(sueloDeTempo, Math.min(techoDeTempo, Number(state.autoComposerTempoLockBpm) || currentBpm))
      : ((startupWarmupActive || mobileTempoFreeze || mobileBpmLockActive || globalAudioStress || genreSettlingActive) && !tempoFueraDeRango ? currentBpm : profileBpmTarget);
    // EL ANCLA, DENTRO DEL RANGO DEL GÉNERO (11-07, «el tempo arrastra»): al cambiar de género el ancla solo
    // se acerca un 60 % al rango nuevo (apply-genre-immediate), y desde 120 el sueño (48-66) arrancaba con
    // el ancla en ~78. Con poca volatilidad el objetivo pesa un 80 % del ancla, así que el tempo SUBÍA
    // hacia 73 durante 20 compases aunque su franja pedía 49. Un ancla fuera del rango del género no
    // representa nada de este género: se acota al mismo rango que el objetivo (genreBiasedTarget).
    // Con el tempo fijado a mano (candado) se respeta el suelo y techo del motor.
    const anchor = state.autoComposerTempoLockEnabled
      ? clamp(Number(state.autoComposerTempoAnchorBpm) || currentBpm, sueloDeTempo, techoDeTempo)
      : clamp(Number(state.autoComposerTempoAnchorBpm) || currentBpm,
          Math.max(sueloDeTempo, Number(genreTempo.min) || sueloDeTempo), Math.min(techoDeTempo, Number(genreTempo.max) || techoDeTempo));
    const genreBiasedTarget = state.autoComposerTempoLockEnabled
      ? desiredTarget
      : clamp(lerp(desiredTarget, profileBpmCenter, fidelity.tempoTargetBias), Number(genreTempo.min), Number(genreTempo.max));
    // DESVÍO DE TEMPO DEL MANDO (Fase 4 del PLAN-MANDO-MOVIL): el móvil sugiere un tempo;
    // aquí se SUMA un delta acotado (neutro 0 sin mando) al objetivo y el resultado se acota
    // al rango del género, que es el dueño del tempo. Sin mando el delta es 0 y la expresión
    // es exactamente la de siempre (misma huella del compositor).
    const desvioTempoMando = (window.MandoInstrumento && typeof window.MandoInstrumento.desvioDeTempo === 'function')
      ? (Number(window.MandoInstrumento.desvioDeTempo()) || 0)
      : 0;
    const blendedTarget = state.autoComposerTempoLockEnabled
      ? desiredTarget
      : (desvioTempoMando === 0
        ? lerp(anchor, genreBiasedTarget, 0.2 + volatility * 0.8)
        // LA RULETA DE TEMPO DEL MANDO MANDA (2026-12-11, medido: pidiendo 128 desde 122 seguía en 121 a los 20 s): el
        // desvío se sumaba a un objetivo que tira a la franja de la cara. Con sugerencia viva el objetivo ES lo pedido.
        : clamp(currentBpm + desvioTempoMando, Number(genreTempo.min), Number(genreTempo.max)));
    state.autoComposerTempoAnchorBpm = lerp(anchor, blendedTarget, 0.12 + volatility * 0.24);
    const targetDelta = blendedTarget - currentBpm;
    const deadband = ultraStableMode ? 1.2 : 0.25;
    const effectiveTargetDelta = Math.abs(targetDelta) <= deadband ? 0 : targetDelta;
    const warmupDeltaCap = startupWarmupActive ? (IS_MOBILE_DEVICE ? 0.16 : 0.3) : (mobileTempoFreeze ? 0.2 : maxDeltaBpm);
    const hardDeltaCap = genreSettlingActive
      ? (IS_MOBILE_DEVICE ? 0.45 : 0.7)
      : (IS_MOBILE_DEVICE ? (behaviorMode === "aggressive" ? 0.9 : 0.7) : (behaviorMode === "aggressive" ? 2.0 : 1.35));
    const fidelityDeltaMul = clamp(Number(fidelity.tempoDeltaMul) || 1, 0.4, 1);
    const bandDeltaCap = (IS_MOBILE_DEVICE ? 0.22 : 0.38) * fidelityDeltaMul;
    const finalDeltaCap = Math.max(0.1, Math.min(warmupDeltaCap, realBandMode ? Math.min(hardDeltaCap, bandDeltaCap) : hardDeltaCap));
    // APROXIMACIÓN RÁPIDA AL TEMPO DEL GÉNERO: con el cap constante (1.35 BPM/ciclo
    // desktop), un cambio a un género lejano en tempo (p.ej. chillout→hardtechno, hueco
    // de 40-70 BPM) tardaba MINUTOS en llegar → "las canciones parecen lentas" durante
    // todo ese tramo. Cuando el hueco es grande (>10 BPM) movemos un PORCENTAJE del hueco
    // por ciclo (geométrico: llega en ~4-5 ciclos y aterriza suave), en vez de la constante.
    // Solo fuera de settling/warmup/freeze/stress y NUNCA en realBandMode (una banda real
    // no pega saltos de tempo; su cap fino 0.38 es intencional). El ramp por ciclo de
    // beginAutoComposerTempoRamp sigue alisando cada paso.
    // El trigger mira el hueco al TARGET DEL GÉNERO (genreBiasedTarget), no al blended:
    // el lerp del anchor diluye effectiveTargetDelta (~20% del hueco con volatilidad baja)
    // y con la constante 1.35 el anchor tardaba en despegar. Al soltar el cap, el paso por
    // ciclo pasa a ser lo que pida el blended (que crece al mover el anchor) → geométrico.
    let approachDeltaCap = finalDeltaCap;
    const genreTempoGapAbs = Math.abs(genreBiasedTarget - currentBpm);
    // FRONTERA DE CANCIÓN (reroll): la banda de tempo de la RECETA suele distar
    // <10 BPM → nunca activaba la aproximación rápida y con el cap 1.35/ciclo el
    // tempo del sub-estilo no llegaba en TODA la canción (medido: lofi 4 recetas
    // a 80.0 clavado, dnb a 175 — la identidad de tempo era solo de tablas). Una
    // canción nueva puede arrancar hacia su tempo: el reroll arma unos ciclos de
    // aproximación rápida también para huecos pequeños.
    const rerollFastCycles = Math.max(0, Math.round(Number(state.autoComposerTempoFastCycles) || 0));
    if (rerollFastCycles > 0) state.autoComposerTempoFastCycles = rerollFastCycles - 1;
    if (!state.autoComposerTempoLockEnabled
      && !realBandMode
      && !startupWarmupActive && !genreSettlingActive
      && !mobileTempoFreeze && !mobileBpmLockActive && !globalAudioStress
      && (genreTempoGapAbs > 10 || (rerollFastCycles > 0 && genreTempoGapAbs > 3))) {
      const approachFactor = IS_MOBILE_DEVICE ? 0.22 : 0.35;
      approachDeltaCap = Math.max(finalDeltaCap, genreTempoGapAbs * approachFactor);
    }
    // …y su paso por ciclo no lleva el tope de la deriva (~0,3 BPM), tampoco en el arranque; la rampa lo reparte.
    if (desvioTempoMando !== 0 && !state.autoComposerTempoLockEnabled && !mobileTempoFreeze && !mobileBpmLockActive && !globalAudioStress) approachDeltaCap = Math.max(approachDeltaCap, IS_MOBILE_DEVICE ? 2.5 : 5);
    const limitedDelta = Math.max(-approachDeltaCap, Math.min(approachDeltaCap, effectiveTargetDelta));
    // RITARDANDO FINAL (repertorio de finales): el multiplicador frena el OBJETIVO —
    // la rampa y el cap por ciclo hacen el frenazo musical, no un salto.
    const ritardandoMul = Number.isFinite(Number(state.__ritardandoMul))
      ? Math.max(0.8, Math.min(1, Number(state.__ritardandoMul))) : 1;
    const limitedTargetBpm = Math.max(sueloDeTempo, Math.min(techoDeTempo, (currentBpm + limitedDelta) * ritardandoMul));
    const deltaAbs = Math.abs(limitedTargetBpm - currentBpm);
    const rampScale = startupWarmupActive ? 1.9 : 1;
    // (La rampa mueve el tempo BASE y el gesto de TempoQueRespira —respiración, movimientos del sanjo— sigue encima:
    // autocomposer-mood-tempo-controls.js, 11-10. Antes hubo aquí dos guardas para que no lo deshiciera.)
    beginAutoComposerTempoRamp(limitedTargetBpm, cycleSeconds * rampScale * (liveSetMode ? 1.4 : 1) * (ultraStableMode ? 1.3 : 1));
    if (runtimePolicy.allowTransitions && !startupWarmupActive && !mobileRecoveryMode && !mobileTempoFreeze && !globalAudioStress && deltaAbs >= 5.5 && isPhraseBoundary) {
      triggerAutoComposerTransitionCue(limitedDelta, intensity);
    }
    syncTempoUiAndTransport(false);
  
    let actions = 0;
    // Resolver la clave virtual (sueño/órbita/palimpsesto-hard): este lector corre POR
    // COMPÁS y con el género crudo desharía lo que el aplicador por canción ya resolvió.
    const toneProfileGenreKey = (typeof window.claveGeneroVirtual === "function")
      ? window.claveGeneroVirtual(AUTO_COMPOSER_TONE_PROFILES, state.autoComposerGenre)
      : state.autoComposerGenre;
    const toneProfile = AUTO_COMPOSER_TONE_PROFILES[toneProfileGenreKey] || AUTO_COMPOSER_TONE_PROFILES.mixed;
    // Solo construir debugEvents si el debug está activo para ahorrar memoria y CPU
    const debugActive = Boolean(state.autoComposerDebugEnabled) && !mobileRecoveryMode;
    const debugEvents = debugActive ? [
      `genre ${state.autoComposerGenre}`,
      `bpm ${Math.round(currentBpm)}=>${Math.round(limitedTargetBpm)}`,
      `rpm/s ${tempoRpsClamped.toFixed(1)} (${tempoRpsBase.toFixed(1)} base)`,
      `tempo ${state.autoComposerTempoLockEnabled ? "lock" : "free"}`,
      `mode ${behaviorMode}`,
      `fidelity ${fidelity.level}`,
      `form ${songForm}`,
      `arc ${(macroState?.phase || state.autoComposerMacroPhase || "intro")} ${Math.round(clamp(Number(macroState?.progress) || Number(state.autoComposerMacroProgress) || 0, 0, 1) * 100)}%`,
      `len ${normalizeAutoComposerSongLengthBars(state.autoComposerSongLengthBars)}`,
      `plan ${sectionGoal?.sectionKey || "none"}${sectionGoal?.family ? `:${sectionGoal.family}` : ""}${songPhraseState?.slot ? `/${songPhraseState.slot}` : ""} c${songPlanState?.cycleIndex ?? 0}`,
      `sec ${arrangement?.name || "loop"} ${arrangementCtx.barInSection + 1}/${Math.max(1, Number(arrangement?.bars) || 1)}`,
      `phrase ${isPhraseBoundary ? "hit" : "wait"}`,
      `warmup ${startupWarmupActive ? "on" : "off"}`,
      `runtime ${runtimePolicy.profile}`,
      `mstart ${mobilePlayWarmupActive ? "on" : "off"}`,
      `tfreeze ${mobileTempoFreeze ? "on" : "off"}`,
      `bpmhold ${mobileBpmLockActive ? "on" : "off"}`,
      `aguard ${globalAudioStress ? "on" : "off"}`,
      `ultra ${ultraStableMode ? "on" : "off"}`,
      `instGap ${Math.round(state.autoComposerBarsSinceInstrumentChange || 0)}/${minInstrumentBarsTuned}`,
      `rootGap ${Math.round(state.autoComposerBarsSinceRootChange || 0)}/${ceremonyMode ? ceremonyBars : "off"}`,
      `stab ${Math.round(stability * 100)}%`,
      `styleGap ${Math.round(state.autoComposerBarsSinceStyleChange || 0)}/${minStyleBarsTuned}`,
      `chaos ${state.performanceChaos.toFixed(2)}`,
      `energy ${Math.round(energy * 100)}%`,
      `tone ${Math.round(state.autoComposerToneAmount * 100)}%`,
      `stable ${effectiveStableSoundLock ? "on" : "off"}`,
      `drf ${Math.round(getAutoComposerDrummerFeel01() * 100)}%/${getAutoComposerDrummerStyle(state.autoComposerDrummerStyle)}`,
      `scale ${state.autoComposerScale}`,
      `mel ${Math.round(state.autoComposerMelody * 100)}%/${state.autoComposerMelodyRange}st`,
      `hook ${Math.round(clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1) * 100)}%`,
      `riff ${normalizeAutoDjRiffIntensity(state.autoComposerRiffIntensity)}`,
      `inst ${state.instrumentPreset}@${state.instrumentSamplerBank}${instrumentSampleBuffer ? ":buf" : ":nobuf"}`,
      `swing ${((state.swing ?? 0.12) * 100).toFixed(0)}%`,
      `sc ${((state.sidechainAmount ?? 0.55) * 100).toFixed(0)}%`,
      `eq ${(toneProfile.eqLow || 0).toFixed(0)}/${(toneProfile.eqMid || 0).toFixed(0)}/${(toneProfile.eqHigh || 0).toFixed(0)}`,
      `bus D${(toneProfile.busDrums || 1).toFixed(2)}/M${(toneProfile.busMusic || 1).toFixed(2)}`,
      `mb ${state.multibandEnabled ? "on" : "off"}`,
      `fv ${state.freeverbEnabled ? "on" : "off"}`,
    ] : [];
    const pushDebug = debugActive ? (...parts) => debugEvents.push(...parts) : null;
    recordAutoDjProfilerSection("context", performance.now() - profileMark);
    profileMark = performance.now();
    const creativeLayer = runAutoDjCreativeLayer({
      state,
      genre: state.autoComposerGenre,
      arrangementCtx,
      arrangement,
      intensity,
      isPhraseBoundary,
      startupWarmupActive,
      mobileRecoveryMode,
      effectiveStableSoundLock,
      mobileSkipSecondary,
      mobileSkipHeavy,
      phaseAllowsHooks,
      phaseAllowsThemes,
      phaseAllowsTexture,
      songPhraseState,
      sectionGoal,
      recallActive,
      recallFamily,
      recallTranspose,
      fillEnergy,
      transitionStage,
      profile,
      // FASE MACRO en vez del nombre del arrangement (que en el AutoDJ infinito es "Loop"
      // para siempre → todo el contraste por sección estaba MUERTO: sidechain, EQ por
      // sección, risers/drops, entrada/salida de capas. Pasar la fase viva (intro/build/
      // peak/drop/break) los ENCIENDE y el tema EVOLUCIONA.
      arrangementSectionName: macroState?.phase || state.autoComposerMacroPhase || arrangement?.name || "loop",
      runtimePolicy,
      pushDebug,
    });
    // MOTOR DE TEMA (docs/historico/planes-cumplidos/DISENO-MOTOR-TEMA.md): 1×/ciclo — traza la curva
    // emocional y planifica en shadow las fases no audibles (intro/final);
    // la captura y la inyección audible viven en refresh-managed-clip-midi.
    if (typeof window.applySongThemeShadow === "function") {
      window.applySongThemeShadow({
        currentBar,
        phase: macroState?.phase || state.autoComposerMacroPhase || "groove",
      });
    }
    hookAutoActions = creativeLayer.hookAutoActions || 0;
    hookActions = creativeLayer.hookActions || 0;
    counterlineActions = creativeLayer.counterlineActions || 0;
    leadThemeActions = creativeLayer.leadThemeActions || 0;
    vocalLayerActions = creativeLayer.vocalLayerActions || 0;
    vocalTimbreActions = creativeLayer.vocalTimbreActions || 0;
    cadenceActions = creativeLayer.cadenceActions || 0;
    drumFillActions = creativeLayer.drumFillActions || 0;
    // REGGAE/SKA: reescribe el GROOVE BASE por SUBESTILO (one-drop/steppers/rockers/nyabinghi/
    // dub/rocksteady/dancehall y las olas de ska) tras la batería de banda y ANTES de los fills.
    // Solo en compases SIN fill (drumFillActions===0) → no pisa los fills de banda ni los
    // SECTION_FILLS (que se superponen justo debajo). El módulo se autogestiona por género y
    // lee el subestilo de la receta. Override por compás.
    if (drumFillActions === 0 && typeof window.applyReggaeDrums === "function") {
      window.applyReggaeDrums(state);
    }
    // SECTION_FILLS: garantizar un fill que ANUNCIE el cambio de SECCIÓN. En el AutoDJ infinito
    // la "sección" viva es la FASE MACRO (intro/build/peak/drop/break), no el arrangement (que
    // es "Loop" para siempre → arrangementCtx.isSectionEnd nunca dispara). Calculamos con el
    // perfil de fases PURO si el compás SIGUIENTE entra en otra fase: si es el último compás de
    // la fase actual (lead-in) y la capa creativa NO metió fill (su disparo es probabilístico,
    // ~0.1, y casi nunca cae justo aquí), forzamos un redoble climático (stage 1 = steps 12-15)
    // que conduce a la sección entrante. No toca los fills de mitad de sección. Flag SECTION_FILLS.
    // Guard anti-regresión: solo forzamos si YA hay batería sonando (kick o snare con algún
    // golpe). Sin esto, géneros SIN batería (ambient/classical/orchestral, que caen al fill
    // fallback `mixed`) recibirían percusión inyectada justo en el cambio de sección.
    const haySectionFillDrums = ["kick", "snare"].some((t) =>
      Array.isArray(state.patterns?.[t]) && state.patterns[t].some(Boolean));
    if (window.SECTION_FILLS !== false
        && haySectionFillDrums
        && drumFillActions === 0
        && !startupWarmupActive
        && (Number(runtimePolicy.densityBudget) || 1) >= 0.4
        && typeof window.applyAutoComposerGenreDrumFill === "function"
        && typeof window.getAutoComposerMacroTotalBars === "function"
        && typeof window.getAutoComposerMacroPhaseProfile === "function") {
      // RELOJ CANÓNICO (bug puro-vs-efectivo, auditoría 07-23): antes se calculaba con el total
      // PURO (64-96) y base absoluta cuando lo que suena es el ciclo EFECTIVO (~40, short-cycle)
      // con base en songStartStep → el redoble anunciaba fronteras que no existían y las reales
      // pasaban sin redoble. getAutoComposerPhaseAtBar usa la MISMA matemática que la fase viva.
      const faseCanonica = (typeof window.getAutoComposerPhaseAtBar === "function")
        ? ((b) => { const f = window.getAutoComposerPhaseAtBar(b); return f ? f.key : null; })
        : null;
      const macroProfile = window.getAutoComposerMacroPhaseProfile(songForm);
      if (faseCanonica && Array.isArray(macroProfile) && macroProfile.length > 1) {
        const phaseThisBar = faseCanonica(currentBar);
        const phaseNextBar = faseCanonica(currentBar + 1);
        if (phaseThisBar && phaseNextBar && phaseThisBar !== phaseNextBar
            && window.__ultimoSectionFillBar !== currentBar) {
          const forcedSectionFill = window.applyAutoComposerGenreDrumFill(
            state.autoComposerGenre, intensity, true, { energy: fillEnergy, transitionStage: 1, force: true });
          if (forcedSectionFill > 0) {
            drumFillActions += forcedSectionFill;
            // El bajo acompaña el fill hacia el cambio (mismo gesto que el transition fill aleatorio).
            state.autoComposerBassTurnaroundBarsLeft = Math.max(Number(state.autoComposerBassTurnaroundBarsLeft) || 0, 1);
          }
        }
      }
    }
    // BUILD-UP ANTICIPADO (electrónicos): triggerAutoRiser existía pero disparaba
    // AL cambiar la fase (checkMacroPhaseTransition compara prev↔actual) → el riser
    // sonaba DURANTE el drop, no conduciendo hacia él. Aquí se ANTICIPA con el
    // perfil de fases puro (el mismo truco que SECTION_FILLS): a 2 compases de una
    // fase de subida (peak/drop) arranca el riser largo, que ATERRIZA justo en el
    // cambio; el redoble de SECTION_FILLS pone el último compás. Juntos = el build
    // clásico del EDM. Solo electrónicos (+órbita).
    dispararRiserDeSubida(startupWarmupActive, songForm, currentBar);
    // FILL DE FRONTERA DE CANCIÓN (song-shape): SECTION_FILLS de arriba anuncia cambios
    // de FASE macro, pero la frontera de CANCIÓN (el ciclo del reroll, barsAbs%songBars)
    // es otra rejilla y quedaba sin gesto — la canción moría sin que la batería
    // "cerrara". En el último compás (el más hondo de la despedida, velocity ~0.78)
    // forzamos el mismo redoble climático: emerge del fade como pickup hacia el tema
    // nuevo. Mismos guards que SECTION_FILLS (batería sonando, presupuesto, sin doblar
    // si ya hubo fill este compás). Va con el
    if (haySectionFillDrums
        && drumFillActions === 0
        && !startupWarmupActive
        && (Number(runtimePolicy.densityBudget) || 1) >= 0.4
        && typeof window.applyAutoComposerGenreDrumFill === "function"
        && state.autoComposerSongShape
        && (state.autoComposerSongShape.songBars - state.autoComposerSongShape.barInSong) === 1) {
      const songBoundaryFill = window.applyAutoComposerGenreDrumFill(
        state.autoComposerGenre, intensity, true, { energy: fillEnergy, transitionStage: 1, force: true });
      if (songBoundaryFill > 0) {
        drumFillActions += songBoundaryFill;
        state.autoComposerBassTurnaroundBarsLeft = Math.max(Number(state.autoComposerBassTurnaroundBarsLeft) || 0, 1);
      }
    }
    reggaeRootsActions = creativeLayer.reggaeRootsActions || 0;
    arrangementHumanizeActions = creativeLayer.arrangementHumanizeActions || 0;
    sectionMixActions = creativeLayer.sectionMixActions || 0;
    sectionLiftActions = creativeLayer.sectionLiftActions || 0;
    bandRealismActions = creativeLayer.bandRealismActions || 0;
    instGuardActions = creativeLayer.instGuardActions || 0;
    moodActions = creativeLayer.moodActions || 0;
    recordAutoDjProfilerSection("creative", performance.now() - profileMark);
    profileMark = performance.now();
    const ritualDriftApplied = applyAutoComposerRitualDrift(intensity, stability);
    if (window.AutoDjCycleReporter && typeof window.AutoDjCycleReporter.appendCoreActionDebugEvents === "function") {
      window.AutoDjCycleReporter.appendCoreActionDebugEvents({
        pushDebug,
        maintenanceFixes,
        ritualDriftApplied,
        transitionCueTriggered: runtimePolicy.allowTransitions && deltaAbs >= 5.5 && state.autoComposerTransitionFxEnabled && isPhraseBoundary,
        harmonyActions,
        markovActions,
        visualizerActions,
        sonifyActions,
        thereminActions,
        sawbladeActions,
        returnActions,
        reactorActions,
        arpActions,
        masterFxActions,
        drumsActions,
        velocityActions,
        songImportActions,
        evolveActions,
        masterEqActions,
        macroActions,
        voiceModeActions,
        sceneActions,
        cueActions,
        clipControlActions,
        melodyActions,
      });
    }
    if (themeRecallActive && state.autoComposerThemeRecallLastUsed) {
      pushDebug?.(`theme ${state.autoComposerThemeRecallLastUsed}`);
    }
    if (repriseActive) {
      pushDebug?.(`reprise ${recallFamily || "A"} ${repriseTranspose >= 0 ? `+${repriseTranspose}` : `${repriseTranspose}`}`);
    }
    if (bassPatternActions > 0) pushDebug?.(`bass ${bassPatternActions}`);
    if (bassRoleActions > 0) pushDebug?.(`bass role ${state.autoComposerBassRole}`);
    if (drumFillActions > 0 && transitionFillActive) pushDebug?.(`fill stage ${transitionStage + 1}/2`);
    // En dispositivo restringido, reducir el presupuesto de acciones para evitar sobrecarga
    const baseActionBudget = liteMode
      ? 1
      : Math.max(1, Math.min(2, Math.round(1 + intensity * 0.9 + volatility * 0.6)));
    const plannerMutateMul = clamp(Number(sectionGoal?.mutateMul) || 1, 0.35, 1.45);
    const plannerFillMul = clamp(Number(sectionGoal?.fillMul) || 1, 0.35, 1.5);
    const plannerStyleMul = clamp(Number(sectionGoal?.styleMul) || 1, 0.35, 1.5);
    const plannerInstrumentMul = clamp(Number(sectionGoal?.instrumentMul) || 1, 0.35, 1.5);
    const plannerRandomMul = clamp(Number(sectionGoal?.randomMul) || 1, 0.35, 1.5);
    const actionBudgetState = window.AutoDjActionBudget?.computeActionBudgetAndChances?.({
      clamp,
      isMobileDevice: IS_MOBILE_DEVICE,
      startupWarmupActive,
      mobileRecoveryMode,
      mobileTempoFreeze,
      globalAudioStress,
      ultraStableMode,
      isPhraseBoundary,
      baseActionBudget,
      behaviorActionMul: behavior.actionMul,
      fidelityActionMul: fidelity.actionMul,
      behaviorMode,
      highPressure,
      realBandMode,
      songFormActionCap: Number(songFormProfile.actionCap || 1),
      autoDjSessionStressCycles,
      infiniteMelodyMode,
      profile,
      intensity,
      volatility,
      behavior,
      fidelity,
      songFormMutateMul: songFormProfile.mutateMul,
      songFormFillMul: songFormProfile.fillMul,
      songFormRandomMul: songFormProfile.randomMul,
      songFormStyleMul: songFormProfile.styleMul,
      songFormInstrumentMul: songFormProfile.instrumentMul,
      planner: {
        mutateMul: plannerMutateMul,
        fillMul: plannerFillMul,
        styleMul: plannerStyleMul,
        instrumentMul: plannerInstrumentMul,
        randomMul: plannerRandomMul,
      },
    }) || {};
    const aggressiveMode = actionBudgetState.aggressiveMode ?? (behaviorMode === "aggressive");
    const stressLevel = actionBudgetState.stressLevel ?? clamp((Number(autoDjSessionStressCycles) || 0) / 10, 0, 1);
    const actionBudget = Math.max(0, Math.min(actionBudgetState.actionBudget ?? 0, runtimePolicy.hardActionBudget));
    const allowAction = () => actions < actionBudget;
    const aggressiveChanceMul = actionBudgetState.aggressiveChanceMul ?? 1;
    const mutateChancePlanned = actionBudgetState.mutateChancePlanned ?? 0;
    const fillChancePlanned = actionBudgetState.fillChancePlanned ?? 0;
    const randomTrackChancePlanned = actionBudgetState.randomTrackChancePlanned ?? 0;
    const styleChancePlanned = actionBudgetState.styleChancePlanned ?? 0;
    const instrumentChancePlanned = actionBudgetState.instrumentChancePlanned ?? 0;
    const batchPatternRefresh = Boolean(actionBudgetState.batchPatternRefresh ?? (liteMode || highPressure));
    if (batchPatternRefresh) suppressStepGridVisualRefresh = true;
  
    // Telemetría de la decisión (sondas headless: radio-variedad-movil-ab.js).
    window.__autoDjDecisionDebug = {
      styleChancePlanned, instrumentChancePlanned, canStyleChange, canInstrumentChange,
      cooldownStyle: Number(state.autoComposerStyleCooldownBars) || 0,
      ultraStableMode, realBandMode, intensity, actionBudget: actionBudgetState.actionBudget,
      hardActionBudget: runtimePolicy.hardActionBudget, minStyleBarsTuned, isPhraseBoundary,
    };
    const decisionSlice = window.AutoDjDecisionEngine?.runPatternStyleDecisions?.({
      state,
      actions,
      actionBudget,
      isPhraseBoundary,
      startupWarmupActive,
      autoComposerMutationCooldownCycles,
      autoComposerFillCooldownCycles,
      autoComposerRandomCooldownCycles,
      mutateChancePlanned,
      fillChancePlanned,
      randomTrackChancePlanned,
      styleChancePlanned,
      stability,
      intensity,
      volatility,
      progBuildMode,
      progBuildIntensity: state.autoComposerProgBuildIntensity,
      aggressiveChanceMul,
      deltaAbs,
      cycleCounter: state.autoComposerCycleCounter,
      limitedDelta,
      canStyleChange,
      realBandMode,
      fidelityLevel: fidelity.level,
      ultraStableMode,
      TRACKS,
      lockedTracks: state.lockedTracks,
      fidelityRandomMul: fidelity.randomMul,
      mutatePatterns,
      fillPatterns,
      randomizeTrackPattern,
      triggerAutoComposerProgressiveBuild,
      getAutoComposerStylePool,
      getAutoDjStrictStylePool,
      pickRandomEntry,
      applyStylePreset,
      lerp,
      clamp,
      applyAutoComposerExpressiveLayers,
      profile,
      realStylePools: AUTO_COMPOSER_REAL_STYLE_POOLS,
      pushDebug,
    }) || null;
    if (decisionSlice) {
      actions = Number(decisionSlice.actions) || actions;
      autoComposerMutationCooldownCycles = Number(decisionSlice.autoComposerMutationCooldownCycles) || 0;
      autoComposerFillCooldownCycles = Number(decisionSlice.autoComposerFillCooldownCycles) || 0;
      autoComposerRandomCooldownCycles = Number(decisionSlice.autoComposerRandomCooldownCycles) || 0;
    }
    const instrumentBoundaryOk = concertMode ? isPhraseBoundary : (isPhraseBoundary || !liveSetMode);
    let macroRootCommitted = false;
    if (instrumentBoundaryOk && state.autoComposerInstrumentEnabled && macroRootForceCommit && Number.isFinite(Number(state.autoComposerMacroTargetRoot))) {
      const minRootPhraseBars = ceremonyMode ? ceremonyBars : 0;
      if (applyAutoComposerInstrumentLayer(profile, intensity, {
        allowRootChange: true,
        minPhraseBars: minRootPhraseBars,
        forcedRoot: state.autoComposerMacroTargetRoot,
        skipClipGeneration: realBandMode,
      })) {
        state.autoComposerBarsSinceInstrumentChange = 0;
        state.autoComposerBarsSinceRootChange = 0;
        pushDebug?.(`macro root ${state.autoComposerPhraseRoot}`);
        macroRootCommitted = true;
      }
    }
    const mustRecoverInstrument = instrumentBoundaryOk
      && state.autoComposerInstrumentEnabled
      && realBandMode
      && (!instrumentSampleBuffer
        || state.instrumentPreset !== "mic-sample"
        || !getAutoComposerPreferredRealBanks(
          state.autoComposerGenre,
          getAutoComposerSectionKey(arrangement?.name || "loop"),
          AUTO_COMPOSER_REAL_BAND_SECTION_ROLES[state.autoComposerGenre]?.[getAutoComposerSectionKey(arrangement?.name || "loop")]
            || AUTO_COMPOSER_REAL_BAND_SECTION_ROLES[state.autoComposerGenre]?.loop
            || null,
        ).includes(state.instrumentSamplerBank));
    if (mustRecoverInstrument) {
      const minRootPhraseBars = ceremonyMode ? ceremonyBars : 0;
      if (applyAutoComposerInstrumentLayer(profile, intensity, {
        allowRootChange: canRootChange,
        minPhraseBars: minRootPhraseBars,
        forcedRoot: macroRootForceCommit && !macroRootCommitted ? state.autoComposerMacroTargetRoot : null,
        skipClipGeneration: realBandMode,
      })) {
        state.autoComposerBarsSinceInstrumentChange = 0;
        pushDebug?.(`inst recover ${state.instrumentPreset}`, `root ${state.autoComposerPhraseRoot}`);
        actions += 1;
      }
    }
    if (instrumentBoundaryOk && canInstrumentChange && allowAction() && state.autoComposerInstrumentEnabled && tiradaDelCompas() < instrumentChancePlanned) {
      const minRootPhraseBars = ceremonyMode ? ceremonyBars : 0;
      if (applyAutoComposerInstrumentLayer(profile, intensity, {
        allowRootChange: canRootChange,
        minPhraseBars: minRootPhraseBars,
        forcedRoot: macroRootForceCommit && !macroRootCommitted ? state.autoComposerMacroTargetRoot : null,
        skipClipGeneration: realBandMode,
      })) {
        state.autoComposerBarsSinceInstrumentChange = 0;
        pushDebug?.(`inst ${state.instrumentPreset}`, `root ${state.autoComposerPhraseRoot}`);
        actions += 1;
      }
    }
    actions = runAutoDjArrangementLayer({
      state,
      actions,
      actionBudget,
      isPhraseBoundary,
      startupWarmupActive,
      mobileRecoveryMode,
      effectiveStableSoundLock,
      intensity,
      sectionName,
      isMobileDevice: IS_MOBILE_DEVICE,
      highPressure,
      globalAudioStress,
      arrangementCtx,
      songForm,
      motifFamily: sectionGoal?.family || state.autoComposerLastStrongFamily || "A",
      phraseSlot: songPhraseState?.slot || "A",
      volatility,
      stability,
      realBandMode,
      drumFillActions,
      reggaeRootsActions,
      arrangementHumanizeActions,
      sectionMixActions,
      sectionLiftActions,
      bandRealismActions,
      instGuardActions,
      melodyActions,
      hookActions,
      counterlineActions,
      vocalLayerActions,
      vocalTimbreActions,
      cadenceActions,
      bassPatternActions,
      bassRoleActions,
      batchPatternRefresh,
      pushDebug,
    }).actions;
    recordAutoDjProfilerSection("arrangement", performance.now() - profileMark);
    profileMark = performance.now();
    finalizeAutoDjCycleState({
      state,
      isPhraseBoundary,
      themeRecallActive,
      repriseActive,
      sectionKey,
      startupWarmupActive,
      mobileRecoveryMode,
      autoComposerStartupCyclesLeft,
      actions,
      refreshAutoComposerStatus,
      debugActive,
      debugEvents,
    });
    recordAutoDjProfilerSection("finalize", performance.now() - profileMark);
    // Traza de BATERÍA por compás (Nivel C de cobertura): la batería no usa midi-clips, así
    // que el trace de clips era ciego a ella. Aquí, una vez por compás y FUERA del scheduler
    // de audio, resumimos el patrón final (densidad+hash) para medir variación/densidad de
    // drums por género/sección. Coste: hashear ~6 arrays de 16. Flag window.DRUM_TRACE.
    if (window.DRUM_TRACE !== false && window.AutoDJCompositionTrace?.recordDrumBar) {
      try {
        window.AutoDJCompositionTrace.recordDrumBar({ bar: currentBar, fill: drumFillActions > 0 });
      } catch (_e) { window.RedDeFallos?.avisar(_e, "la traza nunca debe romper el compás"); }
    }
    finalizeAutoDjProfilerCycle(performance.now() - cycleProfileStart);
  }

  window.runAutoComposerBar = runAutoComposerBar;
  console.log('[AutoComposer.RunBar] Modulo cargado');
})();
