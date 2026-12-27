/**
 * AUTO-MIGRATED: applyAutoComposerGenreImmediate (Fase 3)
 */
(function() {
  'use strict';

  // Antes vivían en app.js como `let` de nivel superior y app.js carga el ÚLTIMO: la primera aplicación de
  // género (durante la carga) lanzaba «_lastGenreApplyKey is not defined» y se tragaba en un catch — la
  // primera canción podía quedarse sin timbres (destapado por RedDeFallos el 2026-10-17). Aquí, en su sitio.
  let _lastGenreApplyTime = 0;
  let _lastGenreApplyKey = "";

  /**
   * Valor de un paso de patrón CONSERVANDO su velocidad.
   *
   * Antes cada aplicador escribía `pattern[i] === 1`, que convierte en `false` todo lo que
   * no valga exactamente 1 — o sea que un golpe fantasma de 0,5 no sonaba flojito: no
   * sonaba en absoluto. Las tablas de género pueden declarar sombras (y deben: 1.140
   * golpes declarados y solo UNO con velocidad distinta de 1 es justo por qué la
   * percusión suena mecánica), y sin esto cualquier sombra que se añada se tira sola.
   *
   * Devuelve `false` para el silencio —no 0— porque es lo que escribían los aplicadores
   * de siempre y hay UI que dibuja la rejilla con booleanos; y el número tal cual para el
   * golpe, que es lo que el trigger ya sabía leer
   * (`paso === true || paso === 1 || (typeof paso === 'number' && paso > 0)`).
   */
  function velocidadDePatron(valor) {
    if (valor === true) return true;
    const numero = Number(valor);
    if (!Number.isFinite(numero) || numero <= 0) return false;
    return numero >= 1 ? true : numero;
  }

  /**
   * Escribe la velocidad declarada en la tabla DONDE DE VERDAD SE LEE.
   *
   * La presencia del golpe y su velocidad viven en arrays DISTINTOS: `state.patterns[t]`
   * dice si hay golpe y `state.patternVelocities[t]` con cuánta fuerza
   * (`track-step-trigger.js:947` y hermanas). Así que un 0,35 escrito solo en el patrón no
   * suena flojo: cuenta como golpe y sale a la velocidad que hubiera en el otro array —
   * normalmente 1, o sea A TOPE. Es la trampa de "dos rejillas" de siempre, aquí entre
   * presencia y peso.
   *
   * La rejilla de velocidades puede ser más larga que los 16 pasos (64 = cuatro compases),
   * y el patrón de 16 se repite sobre ella, así que la sombra se espeja cada 16 pasos o
   * solo valdría para el primer compás.
   */
  function escribirVelocidadDelPaso(track, paso, valorDeLaTabla) {
    const rejillas = state.patternVelocities;
    const rejilla = rejillas && rejillas[track];
    if (!Array.isArray(rejilla)) return;
    const numero = Number(valorDeLaTabla);
    // EL SILENCIO SE DEJA EN 1, NO EN 0 (2026-08-26, regresión propia cazada con la
    // telemetría del usuario en hardtechno: `kick 118/118 disparados → 79 sonaron`, la
    // mitad de las cajas perdidas y sin motivo anotado). Escribir 0 en los pasos que la
    // tabla deja vacíos parece inofensivo —ahí no hay golpe— pero los FILLS y el groove
    // añaden golpes justo en esos huecos, y se encontraban la velocidad a cero: el golpe
    // existía y salía mudo. La rejilla de velocidades es el peso de QUIEN PASE por ahí,
    // no una copia del patrón. Solo se escribe cuando hay sombra que declarar.
    if (!Number.isFinite(numero) || numero <= 0 || numero >= 1) {
      for (let i = paso; i < rejilla.length; i += 16) rejilla[i] = 1;
      return;
    }
    for (let i = paso; i < rejilla.length; i += 16) rejilla[i] = numero;
  }

  // ── PRECALENTAR LA PALETA DE SOLISTA DEL GÉNERO (2026-08-17) ───────────────────
  // El sorteo de timbre del lead (reroll-song-variation) y el SOLISTA INVITADO de las
  // bandas solo aceptan un banco real si YA está en caché: `skipUncachedBank` en el
  // primero, `if (isBankCached(guestCandidate))` en el segundo. Pero nadie pide esos
  // bancos hasta el momento de elegir, así que el que no esté caliente se descarta en
  // silencio — y en géneros cuya paleta es toda de bancos reales eso se repite canción
  // tras canción. Medido con eval:variety sobre 8 canciones: reggae no sacaba NUNCA su
  // solista invitado (órgano/trompeta) y world tardaba 5 canciones en salir del timbre
  // por defecto, mientras celtic (exceptuado del anti-glitch) y techno (paleta de
  // presets synth, sin carga) variaban desde la primera.
  //   Calentando la paleta al ENTRAR en el género, el banco llega cacheado a la decisión:
  // se gana la variedad SIN el micro-corte que obligó a exceptuar a celta y a sueño.
  //   Coste acotado: las paletas tienen 4,8 entradas de media (máx 10) y solo se piden
  // las que son banco REAL y no están ya cacheadas. preloadInstrumentBanks es idempotente
  // y no bloquea (fire-and-forget).
  //   MÓVIL EXCLUIDO a propósito: allí el reroll ya restringe el sorteo a bancos
  // cacheados, y cargar de más es justo lo que ahoga al teléfono.
  //   VIVE FUERA de applyAutoComposerGenreImmediate porque el wrapper de genre-transition
  // NO llama al original cuando la orquestación está activa (encola la petición): puesta
  // dentro, no se ejecutaba nunca por la ruta normal — verificado con control negativo.
  //        window.GENRE_TRANSITION_EAGER_PRELOAD = false apaga toda precarga temprana.
  // GÉNEROS DONDE SE PRECALIENTA. Restringido (2026-08-17, mismo día, tras oírlo):
  // calentar la paleta ENTERA de un género cuyo solista ES su identidad le quita al
  // anti-glitch justo la protección que lo mantenía en su instrumento. El aviso ya
  // estaba escrito en reroll-song-variation: "NO forzar otro banco cacheado-pero-
  // equivocado, que es lo que hacía que ARABIC ABANDONARA EL OUD y tirara de ney/violin
  // → flautas saturan, oud se oye peor". Al precargarle oud+ney+violin+qanun+dantranh+
  // saz de golpe, el sorteo pasó a rotarlos libremente y el usuario lo oyó al momento:
  // "lo de que arabic estaba casi perfecto ya no es así".
  //   Se queda solo donde se MIDIÓ que hace falta y no hay identidad que romper: las
  // bandas con solista INVITADO, cuya identidad es la guitarra rítmica —que no cambia—
  // y cuyo invitado se descartaba en silencio por no estar cacheado (reggae: 0 de 8
  // canciones antes, 2 de 8 después, su probabilidad de diseño).
  //   Los étnicos y los de paleta-identidad (arabic, celta, ingravidez, flamenco…) se
  // quedan como estaban: ahí el anti-glitch NO es un estorbo, es el guardián del carácter.
  const GENEROS_CON_PRECALENTADO = /^(rock|hardrock|blues|funkrock|reggae)$/;

  // GÉNEROS A LOS QUE SE LES CALIENTA SU IDENTIDAD DECLARADA, no la paleta de invitados
  // (2026-08-26, telemetría del usuario en la playlist Fusión: `42% real · synth 58%:
  // sub×12, distorted×11, pluck×6` — y `pluck` es literalmente el `fallbackPreset` de
  // fusión, o sea el fallback disparando a la vista).
  //
  // Fusión se define como "metales y teclados REALES sobre producción electrónica" y
  // declara trompeta, clavinet, rhodes, guitarra limpia y bajo eléctrico. Pero su paleta
  // de solista tiene DIECINUEVE bancos —la más ancha del catálogo, por diseño: un invitado
  // distinto por canción— y calentarla entera es justo lo que la nota de arriba prohíbe:
  // caro, y le quita al anti-glitch la protección del carácter (el caso árabe).
  //
  // Así que aquí se calienta lo que el género DECLARA TOCAR, que son cinco bancos fijos y
  // son su identidad — no el pool de invitados, que puede seguir llegando frío y cayendo
  // al timbre honesto de siempre. Es la diferencia entre "que suene su banda" y "que suene
  // cualquiera de sus 19 invitados".
  const GENEROS_CON_IDENTIDAD_CALIENTE = /^(fusion)$/;

  function bancosDeclaradosDelGenero(genreKey) {
    const mapa = (window.GENRE_TRACK_INSTRUMENTS || {})[String(genreKey || "").toLowerCase()];
    if (!mapa) return [];
    return [...new Set(Object.values(mapa).filter((v) => typeof v === "string" && v))];
  }

  function precalentarPaletaDeLeadDelGenero(genreKey) {
    const clave = String(genreKey || "").toLowerCase();
    const porPaleta = GENEROS_CON_PRECALENTADO.test(clave);
    const porIdentidad = GENEROS_CON_IDENTIDAD_CALIENTE.test(clave);
    if (!porPaleta && !porIdentidad) return;
    if (window.GENRE_TRANSITION_EAGER_PRELOAD === false) return;
    if (window.__NGM_REAL_MOBILE === true) return;
    if (typeof window.preloadInstrumentBanks !== "function") return;
    try {
      const candidatos = porIdentidad
        ? bancosDeclaradosDelGenero(clave)
        : ((window.GENRE_LEAD_PALETTE || {})[clave] || []);
      const bancosReales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
      const porCalentar = [...new Set(candidatos)].filter((entrada) => (
        Object.prototype.hasOwnProperty.call(bancosReales, entrada)
        && !(typeof window.isBankCached === "function" && window.isBankCached(entrada))
      ));
      if (!porCalentar.length) return;
      const promesaPaleta = window.preloadInstrumentBanks(porCalentar, { porSiAcaso: true, genero: clave });
      if (promesaPaleta && typeof promesaPaleta.catch === "function") promesaPaleta.catch(() => {});
    } catch (_e) { window.RedDeFallos?.avisar(_e, "la precarga NUNCA debe romper la aplicación del género"); }
  }
  window.precalentarPaletaDeLeadDelGenero = precalentarPaletaDeLeadDelGenero;

  // El ancla de batería diferida de la transición suave: un solo temporizador, porque el siguiente género lo anula.
  let temporizadorDelAnclaDeBateria = null;

  function applyAutoComposerGenreImmediate(genreKey, options = {}) {
    // RED de seguridad del género virtual "sueño": debe heredar TODA la config de
    // ingravidez. Si llega aquí sin pasar por el setter canónico (auditorías, presets
    // antiguos, automatizaciones), normalizamos TAMBIÉN el estado vivo: si no, los
    // siguientes run-bar vuelven a ver `sueno` como género real y pueden elegir recetas
    // de ingravidez no aptas para dormir (dub/psiconauta, disonancia, ecos).
    if (genreKey === "sueno") {
      genreKey = "ingravidez";
      state.autoComposerGenre = "ingravidez";
      state.autoComposerSuenoMode = true;
      state.autoComposerOrbitaMode = false;
    }
    if (genreKey === "taller") {
      genreKey = "industrial"; // género virtual taller 🏭 (11-05): misma red, sobre industrial
      state.autoComposerGenre = "industrial";
      state.autoComposerTallerMode = true;
    }
    if (genreKey === "dub") {
      genreKey = "reggae"; // género virtual dub 🎚 (12-14): misma red, sobre reggae
      state.autoComposerGenre = "reggae";
      state.autoComposerDubMode = true;
    }
    if (genreKey === "asia") {
      genreKey = "world"; // género virtual asia 🏯 (11-09): misma red, sobre world
      state.autoComposerGenre = "world";
      state.autoComposerAsiaMode = true;
    }
    if (genreKey === "orbita") {
      genreKey = "ingravidez"; // género virtual órbita: misma red que sueño
      state.autoComposerGenre = "ingravidez";
      state.autoComposerOrbitaMode = true;
      state.autoComposerSuenoMode = false;
    }
    // FUSIÓN (2026-10-19): misma red para el virtual de tronco variable. El alma entra aquí, con la
    // base: este aplicador corre antes del reroll tanto al elegir como en la frontera de frase.
    if (window.DirectorDeFusion) {
      genreKey = window.DirectorDeFusion.resolverGenero(genreKey, "aplicar");
      if (state.autoComposerGenre === "fusion" && genreKey !== "fusion") state.autoComposerGenre = genreKey;
      window.DirectorDeFusion.alAplicarGenero(genreKey);
    }
    // PLATILLOS Y TOMS HEREDADOS DEL GÉNERO ANTERIOR (2026-08-28, cazado por
    // SessionLedger.queCambioAlSaltarDeGenero: acid → techno arrastraba 'crash').
    // state.crashSteps/rideSteps/tomSteps/snareRimshot los ESCRIBE band-composer y solo
    // ÉL los limpia — pero band-composer no corre en los géneros electrónicos, así que
    // al saltar de uno de banda a techno la rejilla del anterior se quedaba puesta y
    // schedule-note la seguía disparando sin mirar el género: un crash por compás en
    // un género que no lo pide. Quien no escribe no debe heredar: al cambiar de género
    // se limpian, y el que los use volverá a escribirlos en su siguiente compás.
    for (const rejillaDeKit of ["crashSteps", "rideSteps"]) {
      if (Array.isArray(state[rejillaDeKit])) state[rejillaDeKit].fill(false);
    }
    if (Array.isArray(state.tomSteps)) state.tomSteps.fill(null);
    if (Array.isArray(state.snareRimshot)) state.snareRimshot.fill(false);

    // CONTUNDENCIA POR PISTA (inserts-por-genero.js, 2026-08-29): el bombo, la caja y el
    // bajo reciben su propia saturación en vez de esperar a que el máster los pegue a
    // todos juntos. Va aquí porque el perfil es por género y este es el momento en que el
    // género cambia; respeta cualquier insert que el usuario haya puesto a mano.
    if (typeof window.aplicarInsertsDelGenero === "function") {
      try { window.aplicarInsertsDelGenero(genreKey); } catch (_e) { window.RedDeFallos?.avisar(_e, 'aplicarInsertsDelGenero'); }
    }

    // Si AutoDJ está activo, siempre permitir generar patrones
    if (state.autoComposerEnabled && window.patternsExplicitlyCleared) {
      window.patternsExplicitlyCleared = false;
      console.log(`[Auto DJ] Flag window.patternsExplicitlyCleared reseteado (AutoDJ activo)`);
    }
  
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no regenerar
    if (window.patternsExplicitlyCleared && !state.autoComposerEnabled) {
      console.log(`[Auto DJ] Patrones limpiados explícitamente, omitiendo aplicación de género`);
      return;
    }
  
    // Evitar aplicaciones duplicadas del mismo género en menos de 500ms
    const now = performance.now();
    if (genreKey === _lastGenreApplyKey && now - _lastGenreApplyTime < 500) {
      console.log(`[Auto DJ] Género "${genreKey}" ya aplicado hace ${Math.round(now - _lastGenreApplyTime)}ms, omitiendo duplicado`);
      return;
    }
    // FIX estado residual: capturar el género previo para resetear bandState
    // (riffs/progresiones memorizados) solo cuando el género cambia realmente.
    const previousGenreApplyKey = _lastGenreApplyKey;
    _lastGenreApplyTime = now;
    _lastGenreApplyKey = genreKey;

    // Calienta la paleta de solista del género (ver precalentarPaletaDeLeadDelGenero).
    if (typeof window.precalentarPaletaDeLeadDelGenero === 'function') window.precalentarPaletaDeLeadDelGenero(genreKey);

    // Reset de estado de banda inter-canción al CAMBIAR de género manualmente (botones
    // de UI). La rotación automática pasa por el reroll, pero el cambio manual no, y
    // dejaba contaminando el género nuevo: el tema melódico (verso/estribillo) del
    // anterior se reinsertaba sobre otra escala, y los onsets del lead viejo abrían
    // huecos en la rítmica nueva. Limpiamos los tres aquí (idempotente si no cambia).
    if (genreKey !== previousGenreApplyKey) {
      // RECETA EN EL CAMBIO DIRECTO (2026-08-24, "recipe:null en la primera canción"):
      // la rotación automática pasa por el reroll (transition-to-new-genre) y los
      // handlers de UI rerollean tras llamar aquí — pero toda ruta que entra DIRECTA
      // (setAutoComposerGenre({apply}) de sondas, presets, generate-full-song, RADIO
      // vía render-ahead-probe) dejaba la PRIMERA canción del género sin receta, sin
      // sorteo de lead/batería/accomp y con la escala vieja: getActiveSongRecipe()
      // devolvía null (guard recipe.genre !== género) toda la canción — el patrón
      // "el primer género se aplica a medias", esta vez por la variación de canción.
      // Las vías que ya rerollean pasan skipSongReroll para no sortear DOS veces
      // (perderían el matchKeyToRoot de la transición).
      if (!options.skipSongReroll
          && typeof window.rerollAutoComposerSongVariation === 'function'
          && String((state.autoComposerSongRecipe || {}).genre || '').toLowerCase() !== String(genreKey).toLowerCase()) {
        try { window.rerollAutoComposerSongVariation(genreKey); } catch (_e) { window.RedDeFallos?.avisar(_e, 'rerollAutoComposerSongVariation'); }
      }
      state.autoComposerSongTheme = null;
      state.autoComposerVerseTheme = null;
      state.autoComposerLeadOnsets = null;
      state.autoComposerLeadOnsetsPorCompas = null;   // el detalle por compás caduca con el plano
      state.autoComposerLeadTesitura = null;          // la tesitura, igual: no dialogar contra un lead que ya no existe
      // TEMPO: con un salto GRANDE de tempo entre géneros (p.ej. gabber 170-200 → flamenco 90-130),
      // el anchor se ARRASTRABA desde el tempo viejo y "se quedaba la velocidad del género anterior".
      // Al cambiar de género, empujar el anchor A MEDIO CAMINO hacia el rango del nuevo YA + forzar
      // unos ciclos de aproximación rápida (run-bar afina el resto).
      const temposNuevo = (typeof window.rangoTempoDelGenero === "function")
          ? window.rangoTempoDelGenero(genreKey)
          : (window.AUTO_COMPOSER_GENRE_TEMPOS || {})[genreKey];
        if (temposNuevo && Number.isFinite(Number(temposNuevo.min)) && Number.isFinite(Number(temposNuevo.max))) {
          const medioTempo = (Number(temposNuevo.min) + Number(temposNuevo.max)) / 2;
          const anchorViejo = Number(state.autoComposerTempoAnchorBpm) || Number(state.bpm) || medioTempo;
          state.autoComposerTempoAnchorBpm = anchorViejo + (medioTempo - anchorViejo) * 0.6;
          state.autoComposerTempoFastCycles = Math.max(Number(state.autoComposerTempoFastCycles) || 0, 8);
        }
        // MÓVIL: el candado de BPM (mobileBpmLock, 8-16 compases tras un resync por lag) CONGELA el
        // tempo y desactiva la aproximación rápida → en móvil tier-bajo el salto de tempo de arriba se
        // ANULABA y "se quedaba la velocidad del género anterior". Un cambio de género es intencional:
        // suelta el candado y el hold anti-frenazo para que el tempo del nuevo género GANE.
        // BUG CORREGIDO: el contador VIVO es el global BARE de app.js (lo leen run-bar/scheduler);
        // escribir state.autoComposerMobileBpmLockBars era un NO-OP → el candado nunca se soltaba.
        try { autoComposerMobileBpmLockBars = 0; } catch (e) { window.RedDeFallos?.avisar(e, "global no declarado aún"); }
        state.autoComposerMobileBpmLockBars = 0;   // espejo por si algún lector mira state
        state.autoComposerTempoTargetHoldBars = 0;
      // KEYSHIFT: un puente de banda deja la tonalidad TRANSPUESTA (autoComposerKeyShift ≠ 0); si
      // sobrevive al cambio, el género nuevo suena en una tonalidad AJENA (choque armónico persistente,
      // el "pegado" del tempo pero en el eje de tono). Se centraliza el reset aquí (antes dependía de
      // que la ruta pasara por run-bar/transitionToNewGenre; rutas system/restore/coercion lo saltaban).
      if (typeof window.resetAutoDjKeyModulation === "function") window.resetAutoDjKeyModulation();
      else state.autoComposerKeyShift = 0;
      // ESCALA-CANCIÓN y EMOCIÓN: por la ruta system/restore (presets/snapshots) NO corre el reroll
      // → la escala-canción y la emoción del género VIEJO sobrevivían (autoComposerSongScale re-lockeaba
      // la escala vieja en run-bar). Limpiar la escala (run-bar re-fija la del nuevo género) y re-rodar
      // la emoción para el nuevo. En las rutas normales el reroll las vuelve a fijar después (inocuo).
      state.autoComposerSongScale = null;
      // Y EL MAQAM-CANCIÓN (arrastre 07-19): por estas mismas rutas sin reroll, un cambio
      // entre géneros de maqam (arabic→indian) heredaba el maqam del viejo
      // (getGenreMaqamName prefiere songMaqam al del género) — escala Y cents ajenos hasta
      // el siguiente reroll. En géneros sin maqam es inocuo (el getter ya devuelve null).
      state.autoComposerSongMaqam = null;
      state.autoComposerMaqamPool = null;
      // FX DE BUILD PEGADOS (arrastre 07-19): si la rotación sale del género electrónico
      // ANTES del drop, el tick EDM de run-bar (gated por género) ya no corre y nadie
      // soltaba: (a) el high-pass de build del MÁSTER (150-900 Hz → el género nuevo
      // entero SIN graves) y los efectos programados pendientes; (b) el sweep de cutoff
      // de las capas melódicas; (c) la resonancia 303. Se restaura aquí porque cubre
      // todas las rutas (los band genres se saltan el branch de run-bar que restaura).
      // Gate en _filterRaised: si un crossfade DJ orquesta el mismo HPF, ya capturó la
      // base limpia (transitions.js) y aquí no hay nada que soltar — no le pisamos rampas.
      if (window.EdmTransitions
          && typeof window.EdmTransitions.getTransitionState === "function"
          && window.EdmTransitions.getTransitionState()._filterRaised
          && typeof window.EdmTransitions.resetTransitionState === "function") {
        try { window.EdmTransitions.resetTransitionState(); } catch (e) { window.RedDeFallos?.avisar(e, 'resetTransitionState'); }
      }
      if (state.__buildSweepBars) {
        state.__buildSweepBars = 0;
        for (const trackId of Object.keys(state.channels || {})) {
          const channel = state.channels[trackId];
          if (!channel || channel.__preSweepFilterCutoff === undefined) continue;
          if (channel.__preSweepFilterCutoff === null) delete channel.filterCutoff;
          else channel.filterCutoff = channel.__preSweepFilterCutoff;
          delete channel.__preSweepFilterCutoff;
        }
      }
      if (state.acidResonanceMul && state.acidResonanceMul !== 1) {
        state.__acidResBars = 0;
        state.acidResonanceMul = 1;
      }
      if (window.EmotionEngine && typeof window.EmotionEngine.rollSongEmotion === "function") {
        try { window.EmotionEngine.rollSongEmotion(genreKey); } catch (e) { window.RedDeFallos?.avisar(e, 'rollSongEmotion'); }
      }
      if (window.PentatonicMelodyGenerator
        && typeof window.PentatonicMelodyGenerator.resetSongTheme === "function") {
        window.PentatonicMelodyGenerator.resetSongTheme();
      }
      // RESIDUO INTER-GÉNERO (2026-07-11, A OÍDO: "se oían restos del trance en
      // los instrumentos de jazz"): los clips melódicos managed SOBREVIVEN al
      // cambio con las NOTAS del género anterior, y la regen por frescura va
      // CAPADA (anti-parones) → los timbres nuevos recitaban frases viejas
      // durante muchos compases. Vaciarlos es barato (sin n-gram): quedan las
      // cáscaras y la regen capada las rellena escalonada — la banda del género
      // nuevo "entra" progresiva. El BAJO no se toca (fundamento neutro, tiene
      // su propio carril de regen).
      if (Array.isArray(window.arrangementState?.clips)) {
        let vaciados = 0;
        for (const clipViejo of window.arrangementState.clips) {
          if (!clipViejo || !window.esClipReescribiblePorElMotor(clipViejo) || !clipViejo.midiClipId) continue;
          const esMelodico = clipViejo.trackId === "instrument"
            || (typeof window.isAutoDjMelodicTrackId === "function" && window.isAutoDjMelodicTrackId(clipViejo.trackId));
          // EXCEPCIÓN AL "EL BAJO NO SE TOCA" (2026-08-08, oído: "a veces salta el bajo
          // sintético cutre y sin afinar"). La regla de arriba es buena —el bajo es
          // fundamento y vaciarlo deja un hueco— salvo cuando el género ENTRANTE no
          // quiere esa pista en absoluto: acid, minimal y compañía delegan el grave a
          // `bass_synth`, y para ellos hay un guardián (BassSynthExclusivo) que vacía
          // `bass`… pero solo cuando al clip le toca regenerarse. Viniendo de un género
          // que sí usa `bass` (techno con su `sub`), esos clips siguen SONANDO mientras
          // tanto: dos bajos a la vez, uno de ellos con las notas del género anterior.
          // Medido en acid: 40 notas clavadas en C2 conviviendo con las 123 del 303.
          // Aquí no se deja hueco al vaciarlos, porque el grave lo lleva el sintético.
          const esBajoDelegado = String(clipViejo.trackId || "") === "bass"
            && typeof window.elGraveLoLlevaElSintetico === "function"
            && window.elGraveLoLlevaElSintetico("bass");
          if (!esMelodico && !esBajoDelegado) continue;
          const midiViejo = window.midiClips ? window.midiClips[clipViejo.midiClipId] : null;
          if (midiViejo && Array.isArray(midiViejo.notes) && midiViejo.notes.length) {
            midiViejo.notes = [];
            midiViejo.modifiedAt = Date.now();
            vaciados += 1;
          }
        }
        if (vaciados && typeof window.invalidateActiveClipCache === "function") window.invalidateActiveClipCache();
        if (vaciados && typeof autoDjLog === "function" && typeof DEBUG_AUTODJ_LOGGING !== "undefined" && DEBUG_AUTODJ_LOGGING) {
          autoDjLog(`Cambio de género: ${vaciados} clips melódicos vaciados (adiós residuo del género anterior)`);
        }
      }
    }

    // Reset SOLO de todos los channels: en AutoDJ queremos la mezcla completa.
    // Si el usuario clickó ▶ (playTrackSolo) en un track durante test previo,
    // ese solo queda persistido y silencia el resto (kick/snare/hihat/clap
    // enmudecidos → "percusion muy baja"). Al aplicar un genero nuevo
    // asumimos que el usuario quiere toda la mezcla activa.
    // Salvo el solo pedido por URL (escucha.html, «🎯 solo lo nuevo»): el vigilante de solo-por-url.js lo repone, pero
    // en el medio segundo que tarda sonaba la mezcla entera — un golpe de batería suelto al empezar cada canción.
    const soloPorUrl = Boolean(window.SoloPorUrl && window.SoloPorUrl.pistas.length);
    if (state.channels && !soloPorUrl) {
      let hadSolo = false;
      for (const ch of Object.values(state.channels)) {
        if (ch && ch.solo) { ch.solo = false; hadSolo = true; }
      }
      if (hadSolo) {
        if (state.soloed?.clear) state.soloed.clear();
        console.log(`[Auto DJ] Solos de channels reseteados al aplicar genero "${genreKey}"`);
      }
    }

    const smoothTransition = Boolean(options.smoothTransition);
    // FIX: Permitir transiciones suaves incluso en stable runtime cuando se solicita explícitamente
    const useSmoothTransition = smoothTransition && state.playing;
    applyAutoComposerGenrePhraseProfile(genreKey);
    if (state.autoComposerHookGenre !== genreKey) {
      state.autoComposerHookGenre = "";
      state.autoComposerHookNotes = [];
      state.autoComposerHookBarsLeft = 0;
      state.autoComposerVocalLayerBarsLeft = 0;
      state.autoComposerVocalLayerMode = "hum";
    }
    const blendIntensity = clamp(Number(state.autoComposerIntensity) || 0.5, 0, 1);
    // claveGeneroVirtual cubre sueño Y también órbita/palimpsesto-hard, que el
    // special-case anterior (solo sueño) dejaba fuera: sus filas de tono eran muertas.
    const toneGenreKey = (typeof window.claveGeneroVirtual === "function")
      ? window.claveGeneroVirtual(AUTO_COMPOSER_TONE_PROFILES, genreKey)
      : genreKey;
    const tone = AUTO_COMPOSER_TONE_PROFILES[toneGenreKey] || AUTO_COMPOSER_TONE_PROFILES.mixed;
    // EL DUB VA LIMPIO (2026-10-22, «asiandub… saturado»): su perfil hereda de `electronic` drive 14 y fuzz 0,14,
    // que se suman al soft-clip del máster (ver getGenreProfile en mastering-chain). Aquí, los de reggae.
    // Knob: ASIANDUB_MASTER_LIMPIO = false → los del perfil.
    const toneLimpio = (genreKey === 'asiandub' && window.ASIANDUB_MASTER_LIMPIO !== false)
      ? { ...tone, drive: 7, fuzz: 0.05 } : tone;
    const lowEndGuard = getAutoComposerLowEndGuard(genreKey);
    const guardedSidechain = clamp(Number.isFinite(Number(tone.sidechain)) ? Number(tone.sidechain) : 0.5, lowEndGuard.sidechainMin, lowEndGuard.sidechainMax);
    const guardedEqLow = Math.min(Number.isFinite(Number(tone.eqLow)) ? Number(tone.eqLow) : 0, lowEndGuard.eqLowMax);
    const patterns = AUTO_COMPOSER_GENRE_PATTERNS[genreKey] || AUTO_COMPOSER_GENRE_PATTERNS.mixed;
    const tempos = (typeof window.rangoTempoDelGenero === "function" && window.rangoTempoDelGenero(genreKey))
      || AUTO_COMPOSER_GENRE_TEMPOS.mixed;
  
    // 0. Asegurar que hay clips en el arrangement para sincronizar
    // FIX: NO crear clips nuevos durante transiciones suaves para evitar cortes
    if (state.autoComposerEnabled && arrangementState?.enabled && !useSmoothTransition) {
      ensureAutoDjArrangementSeed({ bars: Math.max(8, Number(state.autoComposerBars) || 8) });
    }
  
    // 1. Patrones: transición progresiva para evitar cortes bruscos
    // IMPORTANTE: Para géneros de banda (rock, punk, reggae, ska, metal, etc.),
    // NO aplicar patrones electrónicos - el BandComposer gestiona la batería
    const isBandGenreForPatterns = typeof isBandGenre === "function" && isBandGenre(genreKey);

    // Al SALIR de banda hacia un género NO-banda: resetear también. Sin esto,
    // bandState.currentProgression y autoComposerBandChordRoot del género de banda
    // anterior seguían gobernando los acordes por posición del género electrónico
    // (getBandChordOffsetForBar sirve la progresión memorizada a CUALQUIER género y
    // chordRootForClip prefiere autoComposerBandChordRoot) → movimiento armónico
    // ajeno al género + ancla en el último acorde de banda con su keyShift.
    if (!isBandGenreForPatterns && genreKey !== previousGenreApplyKey) {
      if (typeof resetBandState === "function") resetBandState();
      // Limpiar TODA la familia autoComposerBand*, no solo ChordRoot: la Section rancia congelaba
      // la dinámica de secciones del género electrónico (run-bar:365 la prefiere → drums clavados
      // en una sola fila de DRUM_PATTERNS hasta apagar el AutoDJ), y BassRiff/ChordSymbol/LeadMelody
      // rancios se reutilizaban en géneros no-banda (el bajo electrónico tocaba el riff de la banda
      // anterior si BassLineGen declinaba).
      state.autoComposerBandChordRoot = null;
      state.autoComposerBandSection = null;
      state.autoComposerBandBassRiff = null;
      state.autoComposerBandLeadMelody = null;
      state.autoComposerBandChordSymbol = null;
      // Los dos campos de 2026-08-22 que solo escribe composeBar (banda): sin limpiarlos, un
      // techno tras un jazz heredaba "el VI es dominante" y, si el cambio caía en un compás
      // de entrada de sección, la caja electrónica hacía flam en el 2 y el 4 para siempre.
      state.autoComposerBandChordQualities = null;
      state.autoComposerBandChordQuality = null;
      state.snareFlamSteps = null;
    }

    if (isBandGenreForPatterns) {
      // FIX: resetear bandState al cambiar de género de banda. resetBandState existía
      // y estaba exportado pero NUNCA se llamaba → memorizedRiffs/currentProgression/
      // currentChordMutations del género anterior persistían y se reutilizaban (riffs
      // incoherentes tras transición rock→metal→reggae, etc.).
      if (genreKey !== previousGenreApplyKey && typeof resetBandState === "function") {
        resetBandState();
      }
      // Para géneros de banda, usar patrones del BandComposer en lugar de patrones electrónicos
      console.log(`[Auto DJ] Género de banda "${genreKey}" - batería gestionada por BandComposer`);
      // Aplicar solo patrón de bass si existe, el resto lo hace BandComposer
      if (patterns.bass && state.patterns.bass) {
        for (let i = 0; i < 16; i++) {
          state.patterns.bass[i] = patterns.bass[i] === 1;
        }
        syncPatternToBank("bass");
      }
      // SEMBRAR kick/snare/hihat/clap del NUEVO género para que no quede ~1 compás del patrón
      const bloqueadoTrackPatVel = (t) => state.lockedTracks && typeof state.lockedTracks.has === "function" && state.lockedTracks.has(t);
      // VELOCITIES NEUTRAS AL CAMBIAR DE GÉNERO (07-27, "la percusión va mucho más baja en
      // techno"). state.patternVelocities NO se reseteaba nunca: los idiomas que las
      // escriben (flamenco, balkan, celta, reggae, órbita, arabic) dejaban las suyas puestas
      // y el género siguiente las heredaba, porque los géneros SIN idioma de percusión
      // —techno y casi toda la electrónica— no reescriben ese array jamás.
      //
      // Antes no se notaba porque flamenco escribe en escala 0-127 y esos valores se usaban
      // como multiplicador gigante: la percusión heredada salía clavada al techo del clamp,
      // o sea a tope. Al normalizar la escala (r286) el arrastre se volvió audible en la
      // dirección contraria — un 92 heredado pasa a valer 0.72 y la percusión de techno
      // suena al 72% sin que nada lo explique.
      //
      // La cura es el reseteo, no deshacer la normalización: cada género debe empezar con
      // velocities neutras y, si tiene idioma propio, ya las reescribirá en su tick.
      if (state.patternVelocities) {
        for (const trackVel of ["kick", "snare", "hihat", "clap", "bass", "tom", "perc", "shaker", "rimshot"]) {
          const arr = state.patternVelocities[trackVel];
          if (Array.isArray(arr) && !bloqueadoTrackPatVel(trackVel)) {
            for (let i = 0; i < arr.length; i += 1) arr[i] = 1;
          }
        }
        // …Y EL GROOVE DEL GÉNERO ENCIMA (2026-08-14, oído: "techno lo veo rudimentario").
        // El comentario de arriba dice "si tiene idioma propio, ya las reescribirá en su
        // tick" — y eso SOLO pasa en los géneros de BANDA: el único llamador de
        // applyGrooveToVelocities es band-composer. En los electrónicos nadie las tocaba,
        // así que se quedaban PLANAS A 1: los cuatro bombos idénticos, los ocho charles
        // idénticos, un metrónomo. Y mientras tanto GROOVE_TEMPLATES tenía la curva de
        // cada uno escrita y sin leer (techno: 1,1 en los pulsos y 0,88-0,9 en las
        // subdivisiones; house: 1,15 y 0,75 — el vaivén que hace que house mezca).
        // Aquí se siembra al cambiar de género: la banda la sigue refinando en su tick y
        // los demás por fin tienen dinámica.
        if (typeof window.applyGrooveToVelocities === "function") {
          for (const trackVel of ["kick", "snare", "hihat", "clap"]) {
            const arr = state.patternVelocities[trackVel];
            if (!Array.isArray(arr) || bloqueadoTrackPatVel(trackVel)) continue;
            try {
              const conGroove = window.applyGrooveToVelocities(arr, genreKey);
              if (Array.isArray(conGroove) && conGroove.length === arr.length) {
                for (let i = 0; i < arr.length; i += 1) {
                  const v = Number(conGroove[i]);
                  if (Number.isFinite(v)) arr[i] = Math.max(0.2, Math.min(1.6, v));
                }
              }
            } catch (e) { window.RedDeFallos?.avisar(e, "la dinámica es un plus: nunca tumba el cambio de género"); }
          }
        }
      }
      // ELECTRÓNICO viejo (gabber→pop dejaba el kick de gabber hasta que BandComposer reescribía
      // por compás). Es una semilla neutra; BandComposer la refina después en tracks no bloqueados.
      const bloqueadoTrackPat = (t) => state.lockedTracks && typeof state.lockedTracks.has === "function" && state.lockedTracks.has(t);
      for (const trackDrum of ["kick", "snare", "hihat", "clap"]) {
        if (Array.isArray(patterns[trackDrum]) && Array.isArray(state.patterns[trackDrum]) && !bloqueadoTrackPat(trackDrum)) {
          // SIN APLANAR (2026-08-26): era `=== 1`, o sea que cualquier golpe con velocidad
          // distinta de 1 —un fantasma de 0,5— se convertía en `false` y DESAPARECÍA. No es
          // que sonara flojo: no sonaba. Medido: el kick de house declara un fantasma en el
          // paso 7 y en vivo salía a cero. El trigger acepta números desde siempre
          // (`paso === true || paso === 1 || (typeof paso === 'number' && paso > 0)`), así
          // que conservar el valor es además lo que el resto de la cadena ya esperaba.
          for (let i = 0; i < 16; i++) {
            state.patterns[trackDrum][i] = velocidadDePatron(patterns[trackDrum][i]);
            escribirVelocidadDelPaso(trackDrum, i, patterns[trackDrum][i]);
          }
          syncPatternToBank(trackDrum);
        }
      }
    } else if (useSmoothTransition) {
      startAutoComposerGenrePatternTransition(patterns, {
        ticks: IS_MOBILE_DEVICE ? 6 : 8,
        intervalMs: IS_MOBILE_DEVICE ? 130 : 100,
      });
    } else {
      // FIX: Distribuir trabajo de patrones para evitar bloqueo
      const tracksToUpdate = ["kick", "snare", "hihat", "clap", "bass"];
      let trackIndex = 0;
  
      function updateNextTrackPattern() {
        // Si se limpiaron los patrones y AutoDJ NO está activo, detener la actualización
        if (window.patternsExplicitlyCleared && !state.autoComposerEnabled) return;
  
        if (trackIndex < tracksToUpdate.length) {
          const track = tracksToUpdate[trackIndex];
          // La batería de la cara, si la impone, no la de la base del género (ver genre-pattern-transition).
          const deLaCara = typeof ensureAutoDjDrumSeedPattern?.varianteDeLaCara === 'function'
            ? ensureAutoDjDrumSeedPattern.varianteDeLaCara(String(state.autoComposerGenre || '').toLowerCase(), track, 'drumVariant') : null;
          const pattern = deLaCara ? deLaCara.pasos : patterns[track];
          if (pattern && state.patterns[track]) {
            for (let i = 0; i < 16; i++) {
              // Mismo motivo que arriba: `=== 1` borraba los golpes fantasma.
              state.patterns[track][i] = velocidadDePatron(pattern[i]);
              escribirVelocidadDelPaso(track, i, pattern[i]);
            }
            syncPatternToBank(track);
            syncPatternToActiveArrangementClip(track, false);
          }
          trackIndex++;
          // Siguiente track en el próximo frame
          requestAnimationFrame(updateNextTrackPattern);
        } else {
          // Todos los tracks actualizados, ahora guardar y actualizar UI
          setTimeout(() => {
            savePatternBankToStorage();
            if (typeof requestStepGridVisualRefresh === "function") {
              requestStepGridVisualRefresh();
            } else if (typeof createStepGrid === "function") {
              createStepGrid();
            }
            if (typeof updateArrangementUI === "function") {
              updateArrangementUI();
            }
          }, 16);
        }
      }
      requestAnimationFrame(updateNextTrackPattern);
    }
    // FIX: Durante transiciones suaves, NO resembrar patrones de drum inmediatamente
    // ya que startAutoComposerGenrePatternTransition ya hace la transición gradual
    // IMPORTANTE: Para géneros de banda, NO aplicar drum seed ni probabilidades electrónicas
    clearTimeout(temporizadorDelAnclaDeBateria);
    if (isBandGenreForPatterns) {
      // Géneros de banda: el BandComposer gestiona los patrones de batería
      console.log(`[Auto DJ] Batería para "${genreKey}" controlada por BandComposer`);
    } else if (!useSmoothTransition) {
      ensureAutoDjDrumSeed(false);
      applyAutoComposerDrumProbabilityAnchor(genreKey, 1);
    } else {
      // Para transiciones suaves, aplicar probabilidad gradualmente después
      temporizadorDelAnclaDeBateria = setTimeout(() => {
        applyAutoComposerDrumProbabilityAnchor(genreKey, 0.52);
      }, 800);
    }
  
    if (!useSmoothTransition) {
      // FIX: Diferir actualizaciones de UI/audio para evitar bloqueo del hilo principal
      // Actualizar state inmediatamente (rápido)
      // Number.isFinite (no ||): un género con drive/fuzz 0 (limpio a propósito) NO debe
      // caer al default. 12/0.1 solo aplican cuando el tono no define el valor.
      state.drive = Number.isFinite(Number(toneLimpio.drive)) ? Number(toneLimpio.drive) : 12;
      state.masterFuzz = Number.isFinite(Number(toneLimpio.fuzz)) ? Number(toneLimpio.fuzz) : 0.1;
      // Mismo criterio que drive/fuzz: un género recto a propósito (swing/humanize 0,
      // p.ej. electrónico cuantizado) NO debe caer al default y recibir shuffle/jitter.
      // La cara puede traer su propio swing (swingIdiomaticoDelGenero, 2026-10-11).
      const swingDeEntrada = (typeof window.swingIdiomaticoDelGenero === 'function') ? window.swingIdiomaticoDelGenero(toneGenreKey) : null;
      state.swing = Number.isFinite(Number(swingDeEntrada)) ? Number(swingDeEntrada)
        : (Number.isFinite(Number(tone.swing)) ? Number(tone.swing) : 0.1);
      // SWING POR TEMPO (2026-09-02, dictamen jazz: "el swing es mecánico"): un mismo
      // valor de swing suena a shuffle pesado a 200 BPM y a nada a 90. Un batería
      // swinguea MÁS cuanto más lento va (tresillo casi puro en medium, casi recto en
      // up-tempo). Solo en la familia que swinguea; ±12 % alrededor de 130 BPM.
      // Knob: window.SWING_POR_TEMPO = false.
      if (window.SWING_POR_TEMPO !== false && /^(jazz|gypsyswing|blues|soul|bossanova|swing)$/.test(String(toneGenreKey || ''))) {
        const bpmSwing = Number(state.bpm) || 120;
        const factorTempo = Math.max(0.88, Math.min(1.12, 1 + (130 - bpmSwing) / 250));
        state.swing = Math.max(0, Math.min(0.75, state.swing * factorTempo));
      }
      state.humanize = Number.isFinite(Number(tone.humanize)) ? Number(tone.humanize) : 0.05;
      state.sidechain = guardedSidechain;
      state.sidechainAmount = guardedSidechain;
      state.masterEqLow = guardedEqLow;
      state.masterEqMid = tone.eqMid || 0;
      state.masterEqHigh = tone.eqHigh || 0;
      // EL EQ DE GÉNERO NO SE ENCHUFABA NUNCA POR ESTA RAMA (2026-09-17). Quien decide si la
      // cadena del EQ entra en la señal es `applyAutoComposerMixEnhancements`, y sus TRES
      // llamadas viven en la rama de transición SUAVE. La radio y el export offline fijan el
      // género con `{ apply: 'immediate' }` → esta rama → la decisión no se tomaba nunca y
      // `state.masterEqEnabled` se quedaba en su false por defecto (app-state.js). Medido con
      // un espía sobre la función durante un render de dnb: CERO llamadas, botón "EQ inactiva"
      // y los tres nodos cargados con sus ganancias pero DESCONECTADOS de la cadena.
      // Afecta a 52 de los 71 géneros —los que declaran una curva que pasa el umbral— en radio
      // y en export: industrial, techno, hardtechno, trance, psytrance, goa, drumandbass, trap,
      // dubstep, lofi, edm, ambient…
      // Se aplica AQUÍ, y no llamando a mix-enhancements entera, a propósito: esta rama ya
      // escribe drive/fuzz/swing/sidechain por su cuenta y con otro criterio (sin `blend`), así
      // que invocarla duplicaría todo eso. Lo único que faltaba era la decisión del EQ, y se
      // toma con LA MISMA regla que la rama suave (>1 dB en alguna banda) para que las dos
      // vías coincidan. Vía oficial `setMasterEqEnabled` (reconecta la cadena y refresca el
      // botón) en vez del `eqBtn.click()` de allí: no depende de que el DOM exista, que es
      // justo lo que falla en un render headless.
      if (typeof window.setMasterEqEnabled === 'function') {
        const pideEqInmediato = Math.abs(guardedEqLow || 0) > 1
          || Math.abs(tone.eqMid || 0) > 1
          || Math.abs(tone.eqHigh || 0) > 1;
        if (pideEqInmediato !== Boolean(state.masterEqEnabled)) {
          window.setMasterEqEnabled(pideEqInmediato);
        }
        // Y las bandas a los nodos por la vía oficial: el camino de abajo las escribe en los
        // sliders del DOM dentro de un requestAnimationFrame, que en un render headless puede
        // no llegar a correr. Esto es idempotente con aquello.
        if (typeof window.setMasterEqBands === 'function') {
          window.setMasterEqBands(state.masterEqLow, state.masterEqMid, state.masterEqHigh);
        }
      }
  
      // Diferir actualizaciones de DOM y dispatchEvent al siguiente frame
      requestAnimationFrame(() => {
        // 2. Aplicar FILTROS de cada canal (distribuido)
        let trackIndex = 0;
        const tracksList = [...TRACKS];
        function applyNextTrackFilter() {
          if (trackIndex < tracksList.length) {
            const track = tracksList[trackIndex];
            const panel = document.querySelector(`.channel[data-channel="${track}"]`);
            const filterInput = panel?.querySelector(".filter");
            const volInput = panel?.querySelector(".vol");
            if (filterInput) {
              filterInput.value = String(tone[track] || 7000);
              filterInput.dispatchEvent(new Event("input", { bubbles: true }));
            }
            // !== undefined (no truthy): un channelVol de 0 es válido (classical/ingravidez
            // apagan kick/snare/hihat/clap) — el truthy lo saltaba y la batería del género
            // ANTERIOR seguía sonando los primeros compases.
            if (volInput && tone.channelVols && tone.channelVols[track] !== undefined) {
              volInput.value = String(tone.channelVols[track]);
              volInput.dispatchEvent(new Event("input", { bubbles: true }));
            }
            trackIndex++;
            if (trackIndex < tracksList.length) {
              requestAnimationFrame(applyNextTrackFilter);
            } else {
              // Después de todos los tracks, aplicar controles master
              requestAnimationFrame(applyMasterControls);
            }
          }
        }
  
        function applyMasterControls() {
          // 3. Aplicar DRIVE y FUZZ
          const driveInput = document.getElementById("drive");
          if (driveInput) {
            driveInput.value = String(state.drive);
            driveInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
          const fuzzInput = document.getElementById("masterFuzz");
          if (fuzzInput) {
            fuzzInput.value = String(state.masterFuzz);
            fuzzInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
  
          // 4. Aplicar SWING y HUMANIZE
          const swingInput = document.getElementById("swing");
          if (swingInput) {
            swingInput.value = String(state.swing);
            swingInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
          const humanizeInput = document.getElementById("humanize");
          if (humanizeInput) {
            humanizeInput.value = String(state.humanize);
            humanizeInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
  
          requestAnimationFrame(applySidechainAndEQ);
        }
  
        function applySidechainAndEQ() {
          // 5. Aplicar SIDECHAIN
          const sidechainInput = document.getElementById("sidechain");
          if (sidechainInput) {
            sidechainInput.value = String(state.sidechain);
            sidechainInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
          const scSourceSelect = document.getElementById("sidechainSource");
          if (scSourceSelect && tone.sidechainSource) {
            scSourceSelect.value = tone.sidechainSource;
            scSourceSelect.dispatchEvent(new Event("change", { bubbles: true }));
          }
  
          // 6. Aplicar EQ MASTER
          const eqLow = document.getElementById("masterEqLow");
          const eqMid = document.getElementById("masterEqMid");
          const eqHigh = document.getElementById("masterEqHigh");
          if (eqLow) {
            eqLow.value = String(state.masterEqLow);
            eqLow.dispatchEvent(new Event("input", { bubbles: true }));
          }
          if (eqMid) {
            eqMid.value = String(state.masterEqMid);
            eqMid.dispatchEvent(new Event("input", { bubbles: true }));
          }
          if (eqHigh) {
            eqHigh.value = String(state.masterEqHigh);
            eqHigh.dispatchEvent(new Event("input", { bubbles: true }));
          }
  
          // 7. Aplicar COMPRESIÓN
          const compInput = document.getElementById("masterComp");
          if (compInput) {
            compInput.value = String(tone.comp || 0.5);
            state.masterComp = parseFloat(compInput.value);
            compInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
  
          // MOTOR LIGERO (móvil gama baja con underruns, ax alto en el badge): el
          // freeverb (12 filtros IIR estéreo) y el delay de máster son de lo más caro
          // del grafo SIEMPRE-ON. En lite se aplican apagados sin tocar los perfiles.
          // LITE PROPORCIONAL (oído móvil 07-23, "la mayoría de géneros se quedan POBRES"):
          // apagar el espacio para TODOS los géneros era un botón demasiado gordo — freeverb/
          // delay de máster son nodos COMPARTIDOS (coste O(1), no por voz): los géneros
          // LIGEROS (la mayoría) pueden permitírselos y son lo que separa "canción" de
          // "maqueta seca". Solo los CAROS medidos (familia dura + bass pesado, los que
          // cortan) siguen a palo seco; el ULTRALITE (pánico) apaga todo como antes.
          const generoCaroLite = /(hardtechno|industrial|gabber|hardcore|dark|techno|minimal|trap|drill|dubstep|dnb|drumandbass|jungle|psytrance|breakcore)/
            .test(String(genreKey || '').toLowerCase());
          const motorLigero = window.AUDIO_ENGINE_ULTRALITE === true
            || (window.AUDIO_ENGINE_LITE === true
              && (generoCaroLite));
          // Espacio en movimiento (auto-pan + ping-pong): mismos criterios — el suelo lite
          // los apaga en el arranque para todo; aquí se reactivan por género LIGERO (nodos
          // por compás, baratos) y se mantienen apagados en los caros.
          if (window.AUDIO_ENGINE_LITE === true && window.AUDIO_ENGINE_ULTRALITE !== true
) {
            window.PINGPONG_DELAY = !generoCaroLite;
            window.AUTO_PAN = !generoCaroLite;
          }

          // 8. Aplicar DELAY MIX
          const delayMixInput = document.getElementById("delayMix");
          if (delayMixInput) {
            delayMixInput.value = String(motorLigero ? 0 : (tone.delayMix || 0.15));
            state.delayMix = parseFloat(delayMixInput.value);
            delayMixInput.dispatchEvent(new Event("input", { bubbles: true }));
          }

          // 9. Aplicar FREEVERB si está configurado (forzado OFF en motor ligero)
          const freeverbCfg = (motorLigero && tone.freeverb)
            ? { ...tone.freeverb, enabled: false }
            : tone.freeverb;
          if (freeverbCfg) {
            const freeverbBtn = document.getElementById("freeverbEnableBtn");
            if (freeverbBtn) {
              if (freeverbCfg.enabled && !state.freeverbEnabled) {
                freeverbBtn.click();
              } else if (!freeverbCfg.enabled && state.freeverbEnabled) {
                freeverbBtn.click();
              }
            }
            if (freeverbCfg.enabled) {
              const roomInput = document.getElementById("freeverbRoomSize");
              const dampInput = document.getElementById("freeverbDamping");
              const wetInput = document.getElementById("freeverbWet");
              if (roomInput) { roomInput.value = String(freeverbCfg.roomSize); roomInput.dispatchEvent(new Event("input")); }
              if (dampInput) { dampInput.value = String(freeverbCfg.damping); dampInput.dispatchEvent(new Event("input")); }
              if (wetInput) { wetInput.value = String(freeverbCfg.wet); wetInput.dispatchEvent(new Event("input")); }
            }
          }
        }
  
        // Iniciar la cadena de actualizaciones
        applyNextTrackFilter();
      });
    } else {
      // Transición suave: aplicar efectos principales gradualmente
      applyAutoComposerGenreVoicing(genreKey, 0.2);
      applyAutoComposerMixEnhancements(genreKey, blendIntensity, 0.2);
  
      // Aplicar efectos esenciales del género con nudge gradual
      const nudgeStep = 0.15;
      // MISMO CRITERIO QUE LA RAMA INMEDIATA (~línea 361): con `||`, un género que declara
      // drive/fuzz 0 —limpio A PROPÓSITO— caía al default y recuperaba la suciedad. Afecta a
      // flamenco, medieval, cinematic, acustico y sueno, que declaran fuzz 0 con su comentario
      // ("la orquesta épica se saturaba"). Y esta rama es la que corre POR DEFECTO cuando el
      // AutoDJ cambia de género, así que el fix vivía en la mitad que casi nunca se ejecuta.
      const driveDelGenero = Number.isFinite(Number(toneLimpio.drive)) ? Number(toneLimpio.drive) : 12;
      const fuzzDelGenero = Number.isFinite(Number(toneLimpio.fuzz)) ? Number(toneLimpio.fuzz) : 0.1;
      if (typeof nudgeRangeValueWithInput === "function") {
        nudgeRangeValueWithInput("drive", driveDelGenero, nudgeStep * 2);
        nudgeRangeValueWithInput("masterFuzz", fuzzDelGenero, nudgeStep);
        nudgeRangeValueWithInput("sidechain", guardedSidechain, nudgeStep);
        nudgeRangeValueWithInput("masterEqLow", guardedEqLow, nudgeStep * 1.5);
        nudgeRangeValueWithInput("masterEqMid", tone.eqMid || 0, nudgeStep);
        nudgeRangeValueWithInput("masterEqHigh", tone.eqHigh || 0, nudgeStep);
      }
  
      if (autoComposerGenreBlendTimerId) TimerRegistry.clear(autoComposerGenreBlendTimerId);
      autoComposerGenreBlendTimerId = TimerRegistry.setTimeout(() => {
        applyAutoComposerGenreVoicing(genreKey, 0.36);
        applyAutoComposerMixEnhancements(genreKey, blendIntensity, 0.3);
        // Segunda ronda de nudge para acercar más a los valores objetivo
        if (typeof nudgeRangeValueWithInput === "function") {
          nudgeRangeValueWithInput("drive", driveDelGenero, nudgeStep * 3);
          nudgeRangeValueWithInput("masterFuzz", fuzzDelGenero, nudgeStep * 2);
          nudgeRangeValueWithInput("sidechain", guardedSidechain, nudgeStep * 2);
        }
        autoComposerGenreBlendTimerId = null;
      }, IS_MOBILE_DEVICE ? 260 : 190, "autocomposer");
    }
  
    // 10. Ajustar TEMPO al rango del género (si Tempo Lock no está activo)
    if (!state.autoComposerTempoLockEnabled) {
      const currentBpm = state.bpm || 120;
      let targetBpm = currentBpm;
      // BUG GENERAL (todos los géneros): antes se CLAMPABA al BORDE del rango → vinieras
      // de donde vinieras el bpm quedaba en el extremo más cercano (ingravidez en 66 =
      // su MÁXIMO viniendo de techno; un género lento en su MÍNIMO viniendo de algo
      // rápido), NO en su tempo característico. Fix: si el bpm queda FUERA del rango del
      // género nuevo (cambio grande), ir al CENTRO del rango (= tempo idiomático). Si ya
      // está DENTRO, conservarlo (continuidad de groove entre géneros afines).
      if (currentBpm < tempos.min || currentBpm > tempos.max) {
        targetBpm = Math.round((tempos.min + tempos.max) / 2);
      }
      // EMOCIÓN: empuja el tempo dentro del rango del género (furia rápido, tristeza
      // lento). Solo cuando ya vamos a fijar el tempo (cambio grande) o el actual está
      // en el rango — la emoción mueve hacia su tempo idiomático sin salirse del género.
      if (window.EmotionEngine && typeof window.EmotionEngine.applyEmotionTempo === 'function') {
        targetBpm = window.EmotionEngine.applyEmotionTempo(targetBpm, tempos.min, tempos.max);
      }
      // TECHO GLOBAL DE BPM (2026-08-28, "algunas canciones van a demasiadas bpms"):
      // punk sube a 195 y el thrash a 180 por idioma — si al oído es demasiado, el
      // usuario fija el número: window.BPM_CAP (p.ej. 150). Sin definir, no capa.
      const techoBpm = Number(window.BPM_CAP);
      if (Number.isFinite(techoBpm) && techoBpm >= 60) targetBpm = Math.min(targetBpm, techoBpm);
      if (targetBpm !== currentBpm) {
        // El ancla salta con el tempo (11-07): si se quedaba a medio camino del género anterior
        // (arriba, el 60 %), el ciclo de run-bar volvía a tirar del tempo hacia allí. Del sueño a 56
        // con el ancla en 82 salía una subida de 20 compases que nadie pidió.
        state.autoComposerTempoAnchorBpm = targetBpm;
        if (useSmoothTransition) {
          const barSec = (60 / Math.max((window.rangoTempoDelGenero?.suelo?.() || 60), Math.min((window.rangoTempoDelGenero?.techo?.() || 200), currentBpm))) * 4;
          beginAutoComposerTempoRamp(targetBpm, Math.max(0.8, barSec * 1.4));
          triggerAutoComposerTransitionCue(targetBpm - currentBpm, blendIntensity);
        } else {
          const tempoInput = document.getElementById("tempo");
          if (tempoInput) {
            tempoInput.value = String(targetBpm);
            state.bpm = targetBpm;
            tempoInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
        }
      }
    }
  
    if (smoothTransition && !state.playing) {
      applyAutoComposerGenreVoicing(genreKey, 0.38);
      applyAutoComposerMixEnhancements(genreKey, blendIntensity, 0.34);
    }
    autoComposerGenreLastChangeAtMs = performance.now();
  
    // Sincronizar escala preferida del género para melodías más acordes
    syncAutoComposerGenreScale(genreKey);
  
    // 11. Aplicar efectos de instrumentos específicos del género (dirt, fold, crush, ring, disperse, glide, lfo)
    // Lectura por window y NO como global bare (2026-07-27). Medido con eval:balance: en el
    // PRIMER género de una sesión el símbolo puede no estar aún —lo publica
    // config/auto-composer-profiles.js— y el bare lanzaba ReferenceError que ABORTABA esta
    // función a mitad: el género se quedaba sin FX de instrumento, sin multibanda y sin el
    // ajuste de pre-gains de buses, en silencio. Solo pasaba en el primer género (rock en una
    // tanda fallaba; rock aislado iba perfecto), que es como se camufló tanto tiempo.
    // El resto de consumidores del símbolo ya usaban este patrón; este era el único bare.
    const perfilesDeGenero = window.AUTO_COMPOSER_GENRE_PROFILES;
    if (!perfilesDeGenero) {
      console.warn("[autocomposer] AUTO_COMPOSER_GENRE_PROFILES aún no cargado: "
        + genreKey + " se aplica sin FX de instrumento");
    }
    const genreProfile = perfilesDeGenero
      ? (perfilesDeGenero[genreKey] || perfilesDeGenero.mixed)
      : null;
    if (genreProfile && genreProfile.instrumentFx) {
      const instrumentBlend = useSmoothTransition ? 0.25 : 0.4;
      applyAutoComposerInstrumentEffects(genreProfile, blendIntensity, instrumentBlend);
    }
  
    // 12. (RETIRADO 2026-08-13) La multibanda por género del AutoComposer nunca sonó
    // (triple rotura documentada en auto-composer.js) y era redundante con la
    // mastering-chain: borrada entera en el triaje F0.
    // Ajustar pre-gains de buses según el nuevo género para evitar saturación
    if (typeof updateBusPreGainsForGenre === "function") updateBusPreGainsForGenre();
  
    // Sincronizar con AutoDJSubsystem para actualizar control de Theremin/Sawblade.
    // origin:"app" es CRÍTICO: sin él, setGenre re-aplicaba el género MAPEADO
    // (ingravidez→ambient/techno) al composer entero y PISABA state.autoComposerGenre
    // → ping-pong de transiciones y "el género X suena al perfil de su vecino"
    // (BPM/theremin/mastering ajenos). Cazado por validate:autodj:browser.
    if (typeof AutoDJSubsystem !== "undefined" && AutoDJSubsystem.setGenre) {
      AutoDJSubsystem.setGenre(mapGenreForAutoDjSubsystem(genreKey), { origin: "app" });
    }
  
    // Invalidar caché de clips de synth para que se actualicen en el arrangement
    if (typeof invalidateSynthClipsCache === "function") invalidateSynthClipsCache();
  
    // 13. Configurar arpegiador según el género (si está disponible)
    if (typeof configureArpeggiatorForGenre === "function") {
      configureArpeggiatorForGenre(genreKey);
    }
  
    // 14. Configurar hi-hat openness según el género
    if (typeof configureHihatForGenre === "function") {
      configureHihatForGenre(genreKey);
    }
  
    // 15. Configurar efectos de guitarra y wah-wah para géneros de banda
    if (typeof applyBandGenreProfiles === "function") {
      applyBandGenreProfiles(genreKey);
    }
  
    // 16. Aplicar presets de sonido de drums específicos del género (808 vs 909 vs industrial, etc.)
    if (typeof applyGenreDrumPresets === "function") {
      applyGenreDrumPresets(genreKey, useSmoothTransition);
    }
  
    // 17. Aplicar parámetros de drums específicos del género (kickTune, kickBoom, drive)
    if (typeof applyAutoComposerDrums === "function") {
      applyAutoComposerDrums(genreKey, blendIntensity);
    }
  
    // 17b. LIMPIEZA AL SALIR DEL COSMOS (cazado 2026-07-09, "reggaetón tras órbita
    // suena muy mal, se ha roto"): la autocuración de órbita/ingravidez estampa
    // timbres siderales (orbita-*, bell, darkpad, pluck…) en los CANALES cada
    // compás; al cambiar de género, los canales que no entran en la reasignación
    // (podados del arrangement, slot primario) se quedaban con la campana espacial
    // sonando encima del género nuevo. Al salir de ingravidez se VACÍAN los
    // instrumentos de los canales melódicos y del slot primario → el sync del
    // paso 18 instrumenta el género destino desde cero (sus mapas/pools mandan).
    // Drums intactos. Solo dispara si el género APLICADO anterior era ingravidez.
    const generoAplicadoAnterior = String(window.__ultimoGeneroAplicadoTimbres || "");
    if (generoAplicadoAnterior === "ingravidez" && genreKey !== "ingravidez" && state.channels) {
      const esCanalPercusivo = (id) => /(kick|snare|hihat|clap|perc|tom|cymbal|crash|ride|808|drum|theremin|sawblade)/.test(id);
      for (const [canalId, canal] of Object.entries(state.channels)) {
        if (!canal || esCanalPercusivo(String(canalId).toLowerCase())) continue;
        if (canal.instrument) canal.instrument = "";
      }
      // El slot primario también hereda el preset sideral (bell/orbita-*): al
      // fallback del género destino; el sync/identity lo re-fijan justo después.
      const identidadDestino = (typeof AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY !== "undefined"
        && (AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY[genreKey] || AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY.mixed)) || {};
      if (state.instrumentPreset) state.instrumentPreset = identidadDestino.fallbackPreset || "lead";
    }
    window.__ultimoGeneroAplicadoTimbres = genreKey;
    // Sello temporal: el governor adaptativo NO cuenta strikes de ahogo normal durante
    // la ventana post-cambio (la ráfaga de decode de bancos es legítima y transitoria).
    window.__ultimoGeneroAplicadoTimbresAtMs = Date.now();

    // 18a. Crear los tracks del blueprint del género y PODAR los del género anterior
    // ANTES de asignar instrumentos. Sin esto, el sync re-instrumentaba tracks ajenos
    // ("ney" de arabic recibía bass-electric en funkrock) que sonaban ENCIMA de los
    // tracks propios del género nuevo → doble capa/saturación en cada cambio.
    if (typeof ensureAutoDjArrangementComposerTracks === "function" && state.autoComposerEnabled) {
      try { ensureAutoDjArrangementComposerTracks({ genre: genreKey }); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureAutoDjArrangementComposerTracks'); }
    }

    // 18. Sincronizar instrumentos del género con los tracks melódicos del arrangement
    if (typeof syncGenreInstrumentsToMelodicTracks === "function") {
      syncGenreInstrumentsToMelodicTracks(genreKey);
    }

    // 19. Tono de AMPLIFICADOR de guitarra POR GÉNERO, ya mismo (no solo en el reroll
    // de canción). Antes el drive/cabinet solo se fijaba al rerollear → al elegir un
    // género nuevo (p.ej. blues), la guitarra mantenía la distorsión del género
    // anterior (rock-ish) hasta el primer reroll → "no tiene distorsión adecuada para
    // cada género". Ahora blues suena a blues (drive bajo, cab oscuro) desde el bar 0.
    if (typeof window.pickGuitarToneForGenre === "function" && typeof window.applyGuitarAmpTone === "function") {
      try {
        // La familia de ampli de la CARA (2026-10-29, crossover-rage y raiz-tribal piden metal): el reroll ya la leía, pero
        // esto corre después y la pisaba con la del género — fusión no tiene fila y caía al ampli neutro (ganancia
        // 12-15 frente a 46-64 de metal). Solo la receta viva del mismo género.
        const recetaDelAmpli = (typeof window.getActiveSongRecipe === "function") ? window.getActiveSongRecipe() : null;
        const familiaDelAmpli = (recetaDelAmpli && recetaDelAmpli.ampFamily
          && String(recetaDelAmpli.genre || "").toLowerCase() === String(genreKey || "").toLowerCase())
          ? recetaDelAmpli.ampFamily : genreKey;
        const ampTone = window.pickGuitarToneForGenre(familiaDelAmpli);
        if (ampTone) window.applyGuitarAmpTone(ampTone);
      } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
    }

    // 20. ATMÓSFERA DE NATURALEZA: encender/ajustar la capa (viento, mar, noche, ballenas,
    // ruiseñor, búho...) al género si lo tiene; apagarla si no. CLAVE: la capa estaba
    // cargada y los 14 samples existen, pero NADIE la conectaba al género → ATMOSPHERE_ENABLED
    // se quedaba en off y la naturaleza NO sonaba nunca. Ahora ambient/newage/chillout/lofi/
    // cinematic/dark/etc. respiran de verdad.
    // MOTOR LIGERO MANDA (auditoría 12-14): el modo ligero (móvil honesto o gobernador que
    // aligera en vivo) apaga la atmósfera con ATMOSPHERE_ENABLED=false, pero aplicarLiteEnVivo
    // re-aplica el género justo después y aquí enable() la volvía a encender — precisamente
    // en los géneros que la tienen (ambient, dark, newage…). El aligerado no llegaba a aplicarse.
    const motorLigeroActivo = window.AUDIO_ENGINE_LITE === true || window.HONEST_MOBILE_MODE === true;
    if (window.AtmosphereLayer && typeof window.AtmosphereLayer.isActiveForGenre === "function") {
      try {
        if (!motorLigeroActivo && window.AtmosphereLayer.isActiveForGenre(genreKey)) {
          window.AtmosphereLayer.enable();
          window.AtmosphereLayer.setGenre(genreKey);
        } else {
          window.AtmosphereLayer.disable();
        }
      } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
    }

    // Reset del SEND de sala de batería al default: órbita lo sube a 0.3 (percusión espacial) y sin
    // esto quedaba pegado en el siguiente género (batería bañada en reverb cósmico fuera de órbita).
    if (window.drumRoomSend && window.drumRoomSend.gain) {
      const defaultRoom = Number.isFinite(Number(window.DRUM_ROOM_SEND)) ? Number(window.DRUM_ROOM_SEND) : 0.08;
      window.drumRoomSend.gain.value = defaultRoom;
    }

    console.log(`[Auto DJ] Género "${genreKey}" aplicado: patrón + filtros + FX + instrumentFx + multiband + tempo + arpeggiator + hihat + guitarFx + drumPresets + drumParams + trackInstruments`);
    refreshAutoComposerStatus(`género ${genreKey} aplicado`);
  }

  window.applyAutoComposerGenreImmediate = applyAutoComposerGenreImmediate;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoComposerGenreImmediate cargado');
})();
