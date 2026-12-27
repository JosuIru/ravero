/**
 * ============================================================================
 *  AUTO-COMPOSER — Genre Blend (Fase 1)
 * ============================================================================
 *  Extraído de app.js:25873-25966.
 *
 *  Funciones:
 *   - applyAutoComposerVariation(variationRate) — delega a variation-system
 *   - applyAutoComposerEvolution(evolveSpeed)  — delega a variation-system
 *   - applyBlendedGenreSettings()              — mezcla dos géneros por blend
 *
 *  Dependencias globales (ya disponibles en window):
 *   - state, clamp
 *   - AUTO_COMPOSER_TONE_PROFILES, AUTO_COMPOSER_GENRE_PROFILES,
 *     AUTO_COMPOSER_GENRE_PATTERNS
 *   - syncPatternToBank, refreshAutoComposerStatus, requestStepGridVisualRefresh
 *   - patternsExplicitlyCleared (module-local de app.js, expuesto via window)
 * ============================================================================
 */

(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('genre-blend') : Math.random());

  function applyAutoComposerVariation(variationRate = 0.45) {
    if (typeof window._autoDjVariationSystem?.applyAutoComposerVariation === "function") {
      return window._autoDjVariationSystem.applyAutoComposerVariation(variationRate);
    }
  }

  function applyAutoComposerEvolution(evolveSpeed = 0.5) {
    if (typeof window._autoDjVariationSystem?.applyAutoComposerEvolution === "function") {
      return window._autoDjVariationSystem.applyAutoComposerEvolution(evolveSpeed);
    }
  }

  /** Lo que la mezcla dejó puesto vuelve al primario: canales, clips del alma y tono. */
  function deshacerLaMezcla(primaryGenre, almaQueSonaba) {
    const state = window.state || {};
    try {
      if (typeof window.syncArrangementTrackInstrumentState === "function") window.syncArrangementTrackInstrumentState();
    } catch (e) { window.RedDeFallos?.avisar(e, "deshacerLaMezcla: canales"); }
    try {
      if (state.autoComposerEnabled && typeof window.flushAutoDjInheritedClipNotesForGenreChange === "function") {
        window.flushAutoDjInheritedClipNotesForGenreChange({ sinBajo: true });
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "deshacerLaMezcla: clips del alma"); }
    try {
      if (typeof window.applyAutoComposerMixEnhancements === "function") {
        const intensidad = Math.max(0, Math.min(1, Number(state.autoComposerIntensity) || 0.5));
        window.applyAutoComposerMixEnhancements(primaryGenre, intensidad, 1);
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "deshacerLaMezcla: tono"); }
    if (typeof window.autoDjLog === "function") window.autoDjLog(` Mezcla fuera: ${almaQueSonaba} deja de sonar, vuelve ${primaryGenre} entero`);
  }

  // Mezcla parámetros de dos géneros según el blend amount
  function llevarAlTempoDeLaBase(state, bpmDeLaBase, bpmActual) {
    // SE LLEVA, NO SE SALTA (2026-11-03, «brusquedades, saltos»): cruzar el 50 % pasa a media
    // canción (la deriva lo mueve sola) y el tempo saltaba en seco de un compás al siguiente.
    // Sonando, rampa de dos compases; el ancla del ciclo de tempo va con ella para que no tire atrás.
    // Esto se llama en cada tick de variación: con la rampa ya camino de este tempo, no reiniciarla.
    const yaVaHaciaLaBase = state.autoComposerTempoRampActive === true
      && Math.abs(Number(state.autoComposerTempoRampToBpm) - bpmDeLaBase) < 0.5;
    if (yaVaHaciaLaBase) {
      // nada: la rampa en curso llega sola
    } else if (state.playing && window.__RADIO_RENDER_OFFLINE !== true && typeof window.beginAutoComposerTempoRamp === 'function') {
      window.beginAutoComposerTempoRamp(bpmDeLaBase, (60 / Math.max(40, bpmActual || 120)) * 4 * 2);
      state.autoComposerTempoTargetBpm = bpmDeLaBase;
      state.autoComposerTempoAnchorBpm = bpmDeLaBase;
    } else {
      state.bpm = bpmDeLaBase;
      const tempoInput = document.getElementById('tempo');
      if (tempoInput) tempoInput.value = String(bpmDeLaBase);
    }
  }

  // LA VOZ CAMBIA DE DUEÑO SIN QUITAR LA MEZCLA (2026-12-12, «los deslizadores, que no hagan saltos»): al bajar del
  // umbral con el deslizador aún por encima de 0, el canal volvía al sinte de la base pero los clips sembrados
  // conservaban la frase del alma — medido: seis compases de notas del oud tocadas por el FM del techno, hasta la
  // canción siguiente. Mismo remedio que al quitar la mezcla: se vacían los clips melódicos heredados (no el que
  // suena) y el barrido los reescribe con el idioma de quien canta ahora. Solo dentro de la misma pareja: el relevo
  // y la rotación ya sortean su canción.
  function vaciarSiLaVozCambiaDeDueno(primaryGenre, secondaryGenre) {
    const pareja = primaryGenre + '|' + secondaryGenre;
    const vozDeAhora = String((window.RepartoDePapeles && window.RepartoDePapeles.generoDe('lead')) || primaryGenre);
    const vozDeAntes = applyBlendedGenreSettings._vozQueSonaba;
    applyBlendedGenreSettings._vozQueSonaba = { pareja, voz: vozDeAhora };
    if (vozDeAntes && vozDeAntes.pareja === pareja && vozDeAntes.voz !== vozDeAhora && state.playing && state.autoComposerEnabled
        && typeof window.flushAutoDjInheritedClipNotesForGenreChange === "function") {
      try { window.flushAutoDjInheritedClipNotesForGenreChange({ sinBajo: true }); } catch (e) { window.RedDeFallos?.avisar(e, 'mezcla: la voz cambia de dueño'); }
    }
  }

  // La precarga del alma se repite cuando sube de nivel (12-12): el nivel se asienta en la raya del compás, y la precarga
  // de las pistas que nacen ahí (segunda voz) cancelaba esta, que es por generación: el oud no llegaba nunca. Está cacheada.
  function clavePrecargaDelAlma(secondaryGenre) {
    return secondaryGenre + '|' + String((window.RepartoDePapeles && window.RepartoDePapeles.actual().nivel) || '');
  }

  /** Drive, vaivén, bombeo y ecualización entre los dos géneros, en la proporción que diga el reparto. */
  function tonoMezclado(primaryGenre, secondaryGenre, tone1, tone2, pesoDelSecundario) {
    const lerp = (desde, hasta, proporcion) => desde + (hasta - desde) * proporcion;
    // UN CERO DECLARADO ES UN CERO (2026-12-27): con `tono || 0.4`, el acústico, el gypsy y el medieval (bombeo 0) entraban
    // a la mezcla bombeando a 0,4, y dark y flamenco (swing 0), con vaivén. Mismo criterio que apply-genre-immediate.
    const mezclarTono = (clave, porDefecto) => {
      const valorDe = (tono) => (Number.isFinite(Number(tono[clave])) ? Number(tono[clave]) : porDefecto);
      return lerp(valorDe(tone1), valorDe(tone2), pesoDelSecundario);
    };
    // Y el swing es el de la CARA si lo declara: esto se reaplica en cada variación y la devolvía al del género.
    const swingDe = (genero) => {
      const swing = typeof window.swingIdiomaticoDelGenero === 'function' ? window.swingIdiomaticoDelGenero(genero) : null;
      return Number.isFinite(swing) ? swing : 0.1;
    };
    return {
      drive: Math.round(mezclarTono('drive', 12)),
      fuzz: mezclarTono('fuzz', 0.1),
      swing: lerp(swingDe(primaryGenre), swingDe(secondaryGenre), pesoDelSecundario),
      humanize: mezclarTono('humanize', 0.05),
      sidechain: mezclarTono('sidechain', 0.4),
      eqLow: mezclarTono('eqLow', 0),
      eqMid: mezclarTono('eqMid', 0),
      eqHigh: mezclarTono('eqHigh', 0),
    };
  }

  function applyBlendedGenreSettings() {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && window.patternsExplicitlyCleared) {
      window.patternsExplicitlyCleared = false;
    }
    if (window.patternsExplicitlyCleared && !state.autoComposerEnabled) {
      return;
    }

    const primaryGenre = String(state.autoComposerGenre || "mixed").toLowerCase().replace(/\s+/g, "");
    const secondaryGenre = String(state.autoComposerSecondaryGenre || "none").toLowerCase().replace(/\s+/g, "");
    const blend = clamp(Number(state.autoComposerGenreBlend) || 0, 0, 1);

    // LAS PISTAS DE LA MEZCLA NACEN AL MOVER EL DESLIZADOR (2026-10-06): la `segunda_voz` del alma
    // (capas-del-alma.js) entra en el blueprint de la base mientras el alma canta, y los tracks solo se
    // creaban al aplicar el género → aparecía en la siguiente canción. Aquí se crean (y se podan al
    // bajar la mezcla) al instante; los clips los pone la siembra periódica de run-bar-maintenance.
    if (typeof window.ensureAutoDjArrangementComposerTracks === "function") {
      try { window.ensureAutoDjArrangementComposerTracks({ genre: primaryGenre }); } catch (e) { window.RedDeFallos?.avisar(e, 'ensureAutoDjArrangementComposerTracks (mezcla)'); }
    }
    // QUITAR LA MEZCLA TAMBIÉN DESHACE (2026-10-31, el usuario: «mezclo acid con metal pero al quitar la
    // mezcla algunas pistas de acid seguían sonando»). Hasta aquí, con el alma fuera, este aplicador solo
    // podaba `segunda_voz`/`maquina` y salía: los clips ya sembrados por delante con la voz del alma (el
    // reparto a nivel 'voz' escribe el lead con SU generador), el instrumento del CANAL (el 303 del alma,
    // fijado al sembrar y que el mapa solo resincroniza con el reparto ACTIVO) y el tono/espacio
    // interpolados se quedaban como estaban hasta la canción siguiente. Ahora, al pasar de mezcla a
    // sin mezcla: canales al timbre del primario, clips melódicos heredados vaciados (el barrido los
    // reescribe en 1-2 compases con el idioma del primario, sin tocar el que suena) y tono del primario.
    // Solo si la mezcla anterior era de verdad (no la rampa interna del crossfade DJ, que usa las mismas
    // variables). Sin knob: un global más por un apagador que nadie pediría (censo congelado).
    if (secondaryGenre === "none" || blend === 0) {
      const mezclaQueSonaba = applyBlendedGenreSettings._mezclaQueSonaba;
      applyBlendedGenreSettings._mezclaQueSonaba = null;
      applyBlendedGenreSettings._vozQueSonaba = null;
      if (mezclaQueSonaba && !window.__genreCrossfadeActive) {
        deshacerLaMezcla(primaryGenre, mezclaQueSonaba);
      }
      return;
    }
    if (!window.__genreCrossfadeActive) applyBlendedGenreSettings._mezclaQueSonaba = secondaryGenre;
    if (!window.__genreCrossfadeActive) vaciarSiLaVozCambiaDeDueno(primaryGenre, secondaryGenre);

    // PRECARGA DEL SECUNDARIO EN SEGUNDO PLANO: al activar/cambiar la mezcla, los bancos del 2º
    // género se cargaban EN VIVO la primera vez que se necesitaban (decodificar WAVs de golpe) →
    // bloqueo del hilo principal = "se aturulla/congela" al fusionar. Aquí los precargamos en
    // background (preloadInstrumentBanks: cacheado, SECUENCIAL uno a uno, cancelable por generación
    // → no satura la red ni el hilo), una sola vez por secundario, para que cuando la fusión los use
    // ya estén listos.
    const clavePrecarga = clavePrecargaDelAlma(secondaryGenre);
    if ((applyBlendedGenreSettings._lastPreloadedSecondary !== clavePrecarga)
        && typeof window.preloadInstrumentBanks === "function") {
      applyBlendedGenreSettings._lastPreloadedSecondary = clavePrecarga;
      try {
        // SOLO LO QUE LA MEZCLA TOCA (2026-11-17). Antes se precargaba la lista entera de bancos del segundo género
        // (árabe: 12) y la canción asignaba 2: medido con un paseo de mezclas, la caché se iba a 689 MB con
        // presupuesto de 220 y casi todo lo cargado no sonaba nunca. Lo que una pista adopte del segundo género lo
        // precarga quien lo asigna (sync-genre-instruments); aquí quedan el solista, su segunda voz y su mano.
        const secBanks = [];
        // El LEAD del secundario también (reparto de papeles, nivel 'voz'): el mapa de instrumentos
        // solo lo adopta si el banco ya está cacheado, y hay géneros cuya lista de bancos no lo trae.
        if (typeof window.getGenreTrackInstrument === "function") {
          const leadDelSecundario = window.getGenreTrackInstrument(secondaryGenre, "lead");
          const bancosReales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
          if (leadDelSecundario && Object.prototype.hasOwnProperty.call(bancosReales, leadDelSecundario)
              && !secBanks.includes(leadDelSecundario)) secBanks.push(leadDelSecundario);
          // Y su SEGUNDA VOZ y el instrumento de su COLOR (capas-del-alma.js: el ney que dobla al oud, el acordeón del
          // oom-pah, la guitarra de highlife de la cara…). El mapa solo los adopta con el banco cacheado.
          const bancosDeLasCapas = window.CapasDelAlma && typeof window.CapasDelAlma.bancosParaPrecargar === "function"
            ? window.CapasDelAlma.bancosParaPrecargar(secondaryGenre) : [];
          for (const bancoDeCapa of bancosDeLasCapas) {
            if (Object.prototype.hasOwnProperty.call(bancosReales, bancoDeCapa) && !secBanks.includes(bancoDeCapa)) secBanks.push(bancoDeCapa);
          }
          // Y su MANO (percusion-del-alma.js): darbuka/bendir/conga no están en la lista de bancos del
          // género (los cargan sus módulos perezosamente) y el EXPORT compone en un bucle síncrono que no
          // deja llegar una precarga tardía — medido 10-07: la mano del alma salía MUDA en el render
          // (sinPerc idéntico al control). Precargados aquí, el export los espera como al resto.
          const manoDelSecundario = (window.PercusionDelAlma && window.PercusionDelAlma.MANO_POR_GENERO || {})[secondaryGenre];
          for (const bancoDeMano of ((manoDelSecundario && manoDelSecundario.bancos) || [])) {
            if (Object.prototype.hasOwnProperty.call(bancosReales, bancoDeMano) && !secBanks.includes(bancoDeMano)) secBanks.push(bancoDeMano);
          }
        }
        if (secBanks.length) {
          const preloadPromise = window.preloadInstrumentBanks(secBanks);
          if (preloadPromise && typeof preloadPromise.catch === "function") preloadPromise.catch(() => {});
        }
      } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
    }

    const TONE = window.AUTO_COMPOSER_TONE_PROFILES || {};
    const PATTERNS = window.AUTO_COMPOSER_GENRE_PATTERNS || {};

    const tone1 = TONE[primaryGenre] || TONE.mixed || {};
    const tone2 = TONE[secondaryGenre] || TONE.mixed || {};

    const lerp = (a, b, t) => a + (b - a) * t;

    // REPARTO DE PAPELES (2026-10-05): la PRODUCCIÓN (tono y espacio) es de la BASE. El alma tiñe
    // un poco (hasta un cuarto del camino al 50 %), pero el drive, la EQ y el sidechain no se
    // quedan a medias entre dos géneros: eso era el "ni uno ni otro". Sin reparto, el lerp clásico.
    const reparto = (window.RepartoDePapeles && window.RepartoDePapeles.actual()) || null;
    const pesoDelSecundario = (reparto && reparto.activo)
      ? (reparto.base === primaryGenre ? reparto.cantidadDeAlma * 0.25 : 1 - reparto.cantidadDeAlma * 0.25)
      : blend;

    const blendedTone = tonoMezclado(primaryGenre, secondaryGenre, tone1, tone2, pesoDelSecundario);

    state.drive = blendedTone.drive;
    state.masterFuzz = blendedTone.fuzz;
    state.swing = blendedTone.swing;
    state.humanize = blendedTone.humanize;
    state.sidechain = blendedTone.sidechain;
    state.sidechainAmount = blendedTone.sidechain;
    state.masterEqLow = blendedTone.eqLow;
    state.masterEqMid = blendedTone.eqMid;
    state.masterEqHigh = blendedTone.eqHigh;

    // FUSIÓN DEL ESPACIO (reverb + delay): el blend de arriba solo mezcla el TONO (drive/EQ/
    // sidechain); el reverb y el delay se quedaban con el PRIMARIO. Por eso a 50% la mezcla sonaba
    // "a un género con interferencia del otro" y no a fusión: el ESPACIO (el sitio donde suena, lo
    // que más define a qué se parece) seguía siendo el del primario. Aquí interpolamos reverb
    // (wet/roomSize/damping) y delay hacia el secundario en proporción al blend, moviendo los
    // sliders REALES (que disparan los aplicadores al audio, igual que apply-mix-enhancements) → el
    // espacio también se funde. Solo si el slider existe; reverb solo audible con freeverb activo
    // (si está apagado, no rompe).
    const setSliderBlend = (id, v1, v2) => {
        const a = Number.isFinite(Number(v1)) ? Number(v1) : Number(v2);
        const b = Number.isFinite(Number(v2)) ? Number(v2) : Number(v1);
        if (!Number.isFinite(a) || !Number.isFinite(b)) return; // ningún género define este parámetro
        const el = document.getElementById(id);
        if (!el) return;
        el.value = String(lerp(a, b, pesoDelSecundario));
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const fv1 = tone1.freeverb || {};
      const fv2 = tone2.freeverb || {};
      // El delay respeta la FORMA de la receta activa (eco del dub): este blend se
      // re-aplica periódicamente y era el que ARRASTRABA el delay del dub de vuelta
      // al tone plano (medido 0.45→0.22 en ~2s). Misma escala que apply-mix-enhancements.
      const formaRecetaBlend = (typeof window.getRecipeSpaceShape === 'function')
        ? window.getRecipeSpaceShape((window.state || {}).autoComposerSongRecipe) : null;
      const escalaDelayReceta = (formaRecetaBlend && formaRecetaBlend.delay) || 1;
      setSliderBlend('delayMix',
        Number(tone1.delayMix) * escalaDelayReceta,
        Number(tone2.delayMix) * escalaDelayReceta);
      setSliderBlend('freeverbWet', fv1.wet, fv2.wet);
      setSliderBlend('freeverbRoomSize', fv1.roomSize, fv2.roomSize);
      setSliderBlend('freeverbDamping', fv1.damping, fv2.damping);

    // TEMPO DE LA BASE, no punto medio (2026-10-05). Antes se interpolaba entre los centros
    // idiomáticos de los dos géneros según el blend: blues (~92) con hardtechno (~157) caía a
    // ~125 al 50 %, donde no vive NINGUNO de los dos — los dos fuera de sitio. Un cruce de verdad
    // tiene una BASE que manda el pulso (la que lleva batería y bajo) y un alma que se adapta a
    // ella. La base es el primario por debajo de 0,5 y el secundario a partir de 0,5 (el mismo
    // umbral con que decanta genre-fusion). El tempo salta en ese cruce, pero salta a un tempo
    // idiomático; el gradual de antes recorría tempos de nadie. Si el motor ya fijó un tempo en
    // la franja de la base (tempo por cara), no se toca.
    const TEMPOS = window.AUTO_COMPOSER_GENRE_TEMPOS || {};
      const leerRango = (genero) => ((typeof window.rangoTempoDelGenero === 'function')
        && window.rangoTempoDelGenero(genero)) || TEMPOS[genero] || TEMPOS.mixed;
      // Quién es la base lo dice el reparto (un dueño): con el centro contenido, al 51 % sigue siendo
      // el primario hasta el relevo. Sin reparto, el umbral de siempre.
      const generoBase = (reparto && reparto.activo) ? reparto.base : (blend <= 0.5 ? primaryGenre : secondaryGenre);
      const rangoBase = leerRango(generoBase);
      if (rangoBase && Number(rangoBase.min) > 0 && Number(rangoBase.max) > 0) {
        const bpmActual = Math.round(Number(state.bpm) || 0);
        const yaEnFranjaDeLaBase = bpmActual >= Number(rangoBase.min) && bpmActual <= Number(rangoBase.max);
        // EL TEMPO DE LA BASE ES EL DE SU CARA, SI LA TIENE (2026-11-17, el segundo tirón de tempo tras el relevo). Al
        // relevar, la canción de la base nueva ya trae su tempo (reroll: el de la cara, p. ej. 152 en industrial), pero
        // `state.bpm` aún es el de la base vieja, así que la guarda de arriba no lo veía «en la franja» y esto llevaba el
        // tempo —y el ancla, y el viaje del relevo— al CENTRO del género (150). Acabado el viaje, el ciclo de run-bar
        // tiraba otra vez hacia el tempo de la cara: medido en directo, 137 → 150 en ocho compases y luego 150 → 152,6.
        // Solo cuando la base es el primario: `autoComposerBpmDeLaCancion` es el tempo de SU canción.
        const tempoDeLaCara = generoBase === primaryGenre ? Number(state.autoComposerBpmDeLaCancion) : NaN;
        const laCaraViveEnLaFranja = tempoDeLaCara >= Number(rangoBase.min) && tempoDeLaCara <= Number(rangoBase.max);
        const bpmDeLaBase = laCaraViveEnLaFranja ? Math.round(tempoDeLaCara) : Math.round((Number(rangoBase.min) + Number(rangoBase.max)) / 2);
        // Con el tempo bloqueado (el del usuario o uno prestado: relevo, enlace, tocar encima) manda ese,
        // no la base: antes esto lo escribía igual y el relevo lo devolvía un compás después.
        const tempoBloqueado = state.autoComposerTempoLockEnabled === true;
        if (!tempoBloqueado && !yaEnFranjaDeLaBase && bpmDeLaBase > 0 && bpmDeLaBase !== bpmActual) {
          llevarAlTempoDeLaBase(state, bpmDeLaBase, bpmActual);
        }
      }

    const patterns1 = PATTERNS[primaryGenre] || PATTERNS.mixed || {};
    const patterns2 = PATTERNS[secondaryGenre] || PATTERNS.mixed || {};

    ["kick", "snare", "hihat", "clap"].forEach((track) => {
      const p1 = patterns1[track] || [];
      const p2 = patterns2[track] || [];
      if (!state.patterns?.[track]) return;

      for (let i = 0; i < 16; i++) {
        const v1 = p1[i] || 0;
        const v2 = p2[i] || 0;
        if (v1 === v2) {
          state.patterns[track][i] = v1 === 1;
        } else if (reparto && reparto.activo) {
          // El patrón del secuenciador es de la BASE, entero: sin dado por paso.
          state.patterns[track][i] = (reparto.base === secondaryGenre ? v2 : v1) === 1;
        } else {
          state.patterns[track][i] = tiradaDelCompas() < (v1 ? (1 - blend) : blend);
        }
      }
      if (typeof window.syncPatternToBank === "function") window.syncPatternToBank(track);
    });

    if (typeof window.refreshAutoComposerStatus === "function") {
      const resumenDelReparto = window.RepartoDePapeles && window.RepartoDePapeles.resumen();
      window.refreshAutoComposerStatus(resumenDelReparto
        ? `${resumenDelReparto} · ${Math.round(blend * 100)}%`
        : `${primaryGenre} + ${Math.round(blend * 100)}% ${secondaryGenre}`);
    }
    if (typeof window.requestStepGridVisualRefresh === "function") {
      window.requestStepGridVisualRefresh();
    }
  }

  // Aliases globales (mantener hasta migrar todas las llamadas)
  window.applyAutoComposerVariation = applyAutoComposerVariation;
  window.applyAutoComposerEvolution = applyAutoComposerEvolution;
  window.applyBlendedGenreSettings = applyBlendedGenreSettings;

  console.log('[AutoComposer.GenreBlend] Modulo cargado');

})();
