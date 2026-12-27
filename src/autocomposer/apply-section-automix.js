/**
 * AUTO-COMPOSER — Section Automix (Fase 1) · app.js:9119
 * Ajusta buses/FX/EQ/sidechain en funcion de la seccion actual de arrangement.
 */
(function() {
  'use strict';

  // CONTRASTE ENTRE SECCIONES (2026-08-30, "que la música sorprenda, no aburra").
  // La tabla iba de 0,82 (break) a 0,93 (drop) en batería: 1,1 dB entre la parte más floja
  // de la canción y su clímax. Y en música, de 0,86 a 0,90: menos de medio dB. O sea, la
  // canción sonaba igual de fuerte en el break que en el drop — que es la definición de
  // "no sorprende". En un club el break cae varios decibelios y el drop entra como una
  // puerta que se abre; ese contraste no se compra con volumen de máster, se hace aquí.
  // Ahora el recorrido es de 0,68 a 0,98 en batería (≈3,2 dB) y de 0,74 a 0,94 en música.
  // Sigue siendo prudente —un break de verdad cae más— pero es la primera vez que el
  // arreglo tiene dinámica de sección.
  // al rango plano de antes.
  const SECTION_AUTOMIX = {
    verse: { busDrums: 0.84, busMusic: 0.86, comp: 0.5, eqLow: 1, eqMid: 0, eqHigh: 0, reverb: 0.3, delay: 0.22 },
    build: { busDrums: 0.90, busMusic: 0.90, comp: 0.56, eqLow: 1, eqMid: 1, eqHigh: 1.5, reverb: 0.34, delay: 0.28 },
    // drop (=chorus en banda): comp 0.58→0.48 y drums un punto arriba — la sección
    // fuerte quiere TRANSITORIOS, no más compresión (medido: chorus +5.7 dB con
    // densidad de ataques ×0.12 = pared aplastada por el limiter).
    drop: { busDrums: 0.98, busMusic: 0.94, comp: 0.48, eqLow: 1.5, eqMid: 0, eqHigh: 1, reverb: 0.24, delay: 0.2 },
    // El break es el que más baja: es el hueco que hace grande a lo que viene después.
    // Más reverb y delay al caer el nivel (la sala se oye cuando la música se aparta).
    break: { busDrums: 0.68, busMusic: 0.74, comp: 0.46, eqLow: -1, eqMid: 1, eqHigh: 1, reverb: 0.44, delay: 0.34 },
    loop: { busDrums: 0.86, busMusic: 0.86, comp: 0.52, eqLow: 0, eqMid: 0, eqHigh: 0, reverb: 0.32, delay: 0.24 },
  };

  // EL ESTRIBILLO DE BANDA SE ABRE, NO SE SECA (2026-11-21). La tabla de arriba es la del club: el drop pega SECO y
  // compacto. Pero la banda entraba por ella con chorus = drop, y medido en rock (blues-rock) y pop (nocturno), semilla 7:
  // de la estrofa al estribillo la música subía 4-6 dB y nada más — reverb 0,31 → 0,23 (más seca), ancho del bus de
  // música igual en rock y 2,3 dB MÁS ESTRECHO en pop. En un disco de banda es al revés: la estrofa va seca, estrecha y
  // cerca; el estribillo se abre (guitarras a los lados, más sala), y el puente se va lejos. Eso es lo que hace oír que
  // «ahora viene lo bueno» sin saber música. Aquí solo el ESPACIO —reverb, delay y ancho—: el nivel, la compresión y
  // el EQ siguen con la tabla de arriba, que ya hacen bien su parte.
  // `ancho` multiplica los lados por encima de 250 Hz del ensanchador del bus de música (base 1,6; el grave sigue
  // mono, la suma mono no cambia). Intro, outro y break no están: siguen con el break de arriba.
  const ESPACIO_DE_BANDA = {
    verse: { reverb: 0.24, delay: 0.18, ancho: 0.85 },
    prechorus: { reverb: 0.28, delay: 0.22, ancho: 1.0 },
    chorus: { reverb: 0.34, delay: 0.26, ancho: 1.25 },
    bridge: { reverb: 0.40, delay: 0.32, ancho: 1.12 },
    solo: { reverb: 0.30, delay: 0.24, ancho: 1.0 },
  };
  // Con el nombre CRUDO de la sección: la clave normalizada junta pre-chorus y bridge en «build» y aquí son dos gestos.
  function espacioDeBanda(nombreDeSeccion) {
    const nombre = String(nombreDeSeccion || '').toLowerCase();
    if (nombre.includes('pre-chorus') || nombre.includes('prechorus')) return ESPACIO_DE_BANDA.prechorus;
    if (nombre.includes('chorus') || nombre.includes('peak') || nombre.includes('final')) return ESPACIO_DE_BANDA.chorus;
    if (nombre.includes('bridge')) return ESPACIO_DE_BANDA.bridge;
    if (nombre.includes('solo')) return ESPACIO_DE_BANDA.solo;
    if (nombre.includes('verse') || nombre.includes('groove')) return ESPACIO_DE_BANDA.verse;
    return null;
  }
  function esGeneroDeBanda(genero) {
    return typeof window.getGenreFamily === 'function' && window.getGenreFamily(genero) === 'band';
  }

  function applyAutoComposerSectionAutomix(sectionName, options = {}) {
    const state = window.state || {};
    const audioCtx = window.audioCtx;
    if (!state.autoComposerEnabled || !state.playing || !audioCtx) return 0;

    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const arrangementState = window.arrangementState;
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const getLowEndGuard = window.getAutoComposerLowEndGuard || (() => ({ eqLowMax: 12, sidechainMin: 0, sidechainMax: 1 }));
    const getEnergy01 = window.getAutoComposerEnergy01 || (() => 0.58);
    const getMasterMeterStats = window.getMasterMeterStats || (() => null);
    const nudgeRangeValueWithInput = window.nudgeRangeValueWithInput || (() => false);
    const isAudioArrangementClip = window.isAudioArrangementClip || (() => false);

    // LA INTRO DE HARD TECHNO NO ES UN HUECO (2026-11-22, «la intro es muy floja»): la clave normalizada manda intro → break
    // y aquí bajaba la batería 3 dB y la música más, como en el breakdown. La intro de DJ del hard techno es el bombo entero:
    // nivel de estrofa. El break de verdad sigue siendo el que más baja.
    const introQueMachaca = String(state.autoComposerGenre || '').toLowerCase() === 'hardtechno' && /intro/i.test(String(sectionName || ''));
    const sectionKey = introQueMachaca ? 'verse' : getSectionKey(sectionName);
    const profile = SECTION_AUTOMIX[sectionKey] || SECTION_AUTOMIX.loop;
    const lowEndGuard = getLowEndGuard(state.autoComposerGenre);
    const energy = getEnergy01();
    const intensity = clamp(Number(options.intensity) || Number(state.autoComposerIntensity) || 0.55, 0, 1);
    const meter = getMasterMeterStats();
    // El LUFS real cuando lo hay (BS.1770 corto, 3 s); el viejo leía 2-4 dB bajo (PLAN-DIEZ F1.2, mismo knob).
    const lufsReal = Number(meter?.lufsCorto);
    // El medidor va DESPUÉS del volumen del usuario: se descuenta (12-07), como en meter-loudness-control; si no, con el
    // volumen bajo este lazo leía una mezcla floja y aflojaba el sidechain. Por encima del nominal no se descuenta nada.
    const volumenDelUsuario = Math.max(0.01, Math.min(1, Number(state.masterVol) || 1));
    const lufs = ((window.LUFS_REAL_EN_EL_LAZO !== false && Number.isFinite(lufsReal) && lufsReal > -90) ? lufsReal : Number(meter?.lufsApprox)) - 20 * Math.log10(volumenDelUsuario);
    const hasLufs = Number.isFinite(lufs) && lufs > -120;
    if (hasLufs) state.autoComposerLastMasterLufs = lufs;
    const lufsErr = hasLufs ? clamp((-11.5 - lufs) / 6, -1, 1) : 0;
    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);
    const densityWindow = 8;
    const clipDensity = arrangementState && Array.isArray(arrangementState.clips) && arrangementState.clips.length > 0
      ? clamp(
        arrangementState.clips.reduce((acc, clip) => {
          if (!clip || isAudioArrangementClip(clip)) return acc;
          const start = Number(clip.startBar) || 0;
          const dur = Math.max(1, Number(clip.durationBars) || 1);
          const end = start + dur;
          if (start >= currentBar && start < currentBar + densityWindow) return acc + 1;
          if (end > currentBar && end <= currentBar + densityWindow) return acc + 0.5;
          return acc;
        }, 0) / 6,
        0,
        1.4,
      )
      : 0.35;
    const smooth = options.smooth !== false;
    let actions = 0;
    // EL CONTRASTE TIENE QUE LLEGAR A TIEMPO (2026-08-30). El nudge mueve 0,018 por
    // llamada: con el rango plano de antes daba igual, pero un salto de 0,30 entre break y
    // drop tardaría diecisiete llamadas en recorrerse — o sea, el drop llegaría afinado
    // cuando ya se hubiera acabado. En el compás en que CAMBIA la sección se permite un
    // paso mucho mayor (llegar de una vez es justo lo que hace que se oiga como un
    // cambio); dentro de la misma sección se sigue moviendo despacio, sin escalones.
    const cambioDeSeccion = window.__ultimaSeccionAutomix !== sectionKey;
    window.__ultimaSeccionAutomix = sectionKey;
    const busStep = (cambioDeSeccion)
      ? 0.34
      : (smooth ? 0.018 : 0.04);
    const fxStep = smooth ? 0.014 : 0.03;
    const compStep = smooth ? 0.012 : 0.028;
    const densityDown = clamp((clipDensity - 0.8) * 0.12, -0.08, 0.12);
    const denseArrangement = clipDensity >= 0.95;
    // LA DERIVA DE ENERGÍA (2026-08-30, oído del usuario: "al deslizarse el selector de
    // energía varía el volumen"). Tenía razón, y el mecanismo es este: apply-macro-structure
    // lerpea state.autoComposerEnergy hacia el objetivo de la fase CADA COMPÁS, así que el
    // factor de abajo cambiaba un poquito compás a compás y los faders de bus —que son
    // faders REALES, nudgeRangeValueWithInput dispara el evento input y mueve la ganancia—
    // no paraban quietos nunca. El fader nunca llegaba: siempre estaba yendo.
    //
    // La cura NO es quitar la energía del fader (una parte enérgica DEBE sonar más fuerte),
    // sino quitarle la CONTINUIDAD: la energía entra en tres escalones con trinquete
    // (histéresis), así que el fader se mueve cuando la música cambia de nivel de verdad,
    // llega a su sitio y SE QUEDA. Es lo que hace un técnico: no está toda la canción con
    // el dedo encima del fader, lo coloca y lo suelta.
    //
    // El contraste de SECCIÓN (break→drop, la mayor parte del recorrido: 4,3 dB en batería
    // y 2,9 dB en música) no se toca — ese escalón es musical y es el que sí queremos.
    const ESCALONES_DE_ENERGIA = [0.34, 0.60, 0.88];   // flojo · normal · fuerte
    // Umbrales de SUBIDA y de BAJADA distintos: sin esa banda muerta, una energía oscilando
    // alrededor del umbral haría flapear el escalón y volveríamos a tener el fader inquieto,
    // solo que a saltos en vez de a rastras.
    const SUBIR_A = [0.46, 0.74];
    const BAJAR_A = [0.38, 0.66];
    function escalonDeEnergia(energiaViva) {
      let escalon = Number.isFinite(Number(state.__escalonDeEnergiaMezcla))
        ? Number(state.__escalonDeEnergiaMezcla) : 1;
      while (escalon < 2 && energiaViva >= SUBIR_A[escalon]) escalon += 1;
      while (escalon > 0 && energiaViva < BAJAR_A[escalon - 1]) escalon -= 1;
      state.__escalonDeEnergiaMezcla = escalon;
      return ESCALONES_DE_ENERGIA[escalon];
    }
    // Solo para lo que MUEVE NIVEL (los dos buses y el compresor). El resto de lectores de
    // `energy` —reverb, delay, densidad, escritura— siguen con la energía continua: ahí la
    // deriva no se oye como "el volumen se mueve" y el detalle fino les hace falta.
    const energiaDeMezcla = escalonDeEnergia(energy);
    const drumsTargetBase = profile.busDrums * (0.92 + energiaDeMezcla * 0.16);
    const musicTargetBase = profile.busMusic * (0.94 + energiaDeMezcla * 0.12);
    // Géneros SIN batería (classical/ingravidez: tone busDrums = 0): el suelo 0.76 del
    // clamp RESUCITABA el bus de drums que el perfil de género apagó a propósito.
    const genreToneProfile = (window.AUTO_COMPOSER_TONE_PROFILES || {})[state.autoComposerGenre];
    // ÓRBITA (oído 07-15 "no es para nada bailable"): es ingravidez por debajo, así que
    // heredaba busDrums=0 ("etéreo por diseño") y el automix APAGABA el bus contra el que
    // orbita-mode escribe sus patrones bailables. En órbita el bus de batería vive como
    // en cualquier género de baile.
    const esOrbitaBailable = typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode();
    const genreBusDrums = esOrbitaBailable ? 0.92 : Number(genreToneProfile?.busDrums);
    const genreMutesDrumsBus = Number.isFinite(genreBusDrums) && genreBusDrums <= 0.05;
    // GÉNERO QUE PIDE BATERÍA BAJA (flamenco = palmas suaves, no kit al frente): antes el clamp solo
    // distinguía "mute total (≤0.05)" vs "suelo 0.76" — a flamenco (0.58) le resucitaba la batería a
    // ≥0.76 con el busDrums de SECCIÓN (~0.85). Ahora, si el género la quiere entre 0.05 y 0.76, se
    // respeta su busDrums como TECHO del target Y como suelo del clamp (la sección no lo resucita).
    const genreQuiereDrumsBajo = Number.isFinite(genreBusDrums) && genreBusDrums > 0.05 && genreBusDrums < 0.76;
    // EL SUELO ERA EL QUE APLANABA (2026-08-30). Daba igual lo que pidiera la tabla: el
    // clamp subía cualquier objetivo por debajo de 0,76, así que la sección más floja de
    // la canción no podía sonar más floja. Es el patrón conocido de la casa —un suelo
    // puesto para que nada se apague termina impidiendo que nada baje.
    // El suelo sigue existiendo (nadie quiere un bus muerto), pero es MÁS BAJO en las
    // secciones que existen para dejar hueco. OJO CON LA CLAVE (precisión 2026-08-30):
    // `getAutoComposerSectionKey` manda intro Y outro a "break", así que en la práctica la
    // única que llega aquí es "break" — y con ella entran las tres. Los otros dos nombres
    // se dejan por robustez si algún día ese normalizador los distingue, pero hoy no
    // llegan: un regex que los mencione no es una lista de lo que pasa, es una red.
    // En verso, drop y build el suelo se queda como estaba, que es donde protege de verdad.
    // `sectionKey` y no `sectionName`: la clave ya viene normalizada (intro/outro→break,
    // chorus/peak→drop), que es la misma que elige el perfil de arriba.
    const seccionDeHueco = /^(break|intro|outro)$/.test(String(sectionKey || '').toLowerCase());
    const contrasteActivo = true;
    const pisoBase = (contrasteActivo && seccionDeHueco) ? 0.60 : 0.76;
    const pisoDrums = genreQuiereDrumsBajo ? genreBusDrums : pisoBase;
    const drumsBaseEff = genreQuiereDrumsBajo
      ? Math.min(drumsTargetBase, genreBusDrums * (0.95 + energiaDeMezcla * 0.12))
      : drumsTargetBase;
    const drumsTarget = genreMutesDrumsBus
      ? 0
      : clamp(drumsBaseEff - densityDown * 0.35 + (denseArrangement ? 0.03 : 0), pisoDrums, 1.05);
    // NOTA: el loudnessComp por género NO se aplica aquí (varios sistemas nudge-an este
    // mismo slider y se pisaban). Se aplica en el PUNTO ÚNICO getBusPlaybackMultiplier
    // (app.js), al borde del audio, donde ningún guardián puede revertirlo.
    const pisoMusica = (contrasteActivo && seccionDeHueco) ? 0.62 : 0.70;
    const musicTarget = clamp(musicTargetBase - densityDown * 1.05 - (denseArrangement ? 0.04 : 0), pisoMusica, 1.02);
    const compTarget = clamp(profile.comp * (0.8 + energiaDeMezcla * 0.42) + intensity * 0.04 + Math.max(0, densityDown) * 0.45 + Math.max(0, -lufsErr) * 0.06, 0.28, 0.78);
    const espacio = esGeneroDeBanda(state.autoComposerGenre) ? espacioDeBanda(sectionName) : null;
    const reverbTarget = clamp((espacio ? espacio.reverb : profile.reverb) * (0.9 + (1 - energy) * 0.24), 0.08, 0.55);
    const delayTarget = clamp((espacio ? espacio.delay : profile.delay) * (0.9 + (1 - energy) * 0.2), 0.06, 0.45);
    // El ancho llega en el compás de la sección (rejilla) y con constante de 0,35 s: se abre, no salta.
    const anchoDeLaMusica = window.AnchoDeLaMusica;
    if (anchoDeLaMusica && anchoDeLaMusica.contexto === audioCtx && anchoDeLaMusica.base > 1) {
      const ladosObjetivo = Math.max(0, anchoDeLaMusica.base * (espacio ? espacio.ancho : 1) - 1);
      const ladosAnteriores = Number.isFinite(anchoDeLaMusica.ultimoObjetivo) ? anchoDeLaMusica.ultimoObjetivo : anchoDeLaMusica.base - 1;
      if (Math.abs(ladosObjetivo - ladosAnteriores) > 0.001) {
        if (window.RejillaDelCompas) window.RejillaDelCompas.programarObjetivo(anchoDeLaMusica.lados, ladosObjetivo, audioCtx, 0.35);
        else anchoDeLaMusica.lados.setTargetAtTime(ladosObjetivo, audioCtx.currentTime, 0.35);
        anchoDeLaMusica.ultimoObjetivo = ladosObjetivo;
        actions += 1;
      }
    }
    if (nudgeRangeValueWithInput('busDrumsVol', drumsTarget, busStep)) actions += 1;
    if (nudgeRangeValueWithInput('busMusicVol', musicTarget, busStep)) actions += 1;
    if (nudgeRangeValueWithInput('masterComp', compTarget, compStep)) actions += 1;
    if (nudgeRangeValueWithInput('returnReverbLevel', reverbTarget, fxStep)) actions += 1;
    if (nudgeRangeValueWithInput('returnDelayLevel', delayTarget, fxStep)) actions += 1;
    // EL EQ DEL GÉNERO ERA LETRA MUERTA (2026-08-18, investigando "hardtechno suena denso y
    // sucio"). Estas tres líneas escribían el EQ del máster con el valor de la SECCIÓN a
    // secas, así que el color declarado por cada género se borraba en el primer cambio de
    // sección y ya no volvía. Medido leyendo el mando real mientras sonaba:
    //
    //     hardtechno   declara eqMid −1,8 / eqHigh −1,3   →   sonaba +1 / +1
    //     dark         declara eqMid −1,5 / eqHigh −0,5   →   sonaba  0 / +1
    //
    // O sea, 2,8 dB al REVÉS en los medios de hardtechno. Alguien afinó el EQ de 60 y pico
    // géneros y no llegaba ninguno: el patrón "declarado que nadie lee" otra vez.
    //
    // La sección y el género no compiten: dicen cosas distintas. El género es el COLOR
    // (qué es esta música) y la sección es el GESTO (abrir en el build, cerrar en el
    // break). Así que la sección se aplica como DESVÍO sobre el color del género en vez de
    // sustituirlo. Un break sigue subiendo medios y agudos, pero partiendo de donde el
    // género los tenía.
    //
    // Se acota el resultado al rango del mando (±6) para que dos valores fuertes sumados no
    // se salgan, y el guard de graves se aplica DESPUÉS de sumar, que es donde protege.
    const eqDelGenero = (() => {
      const tabla = window.AUTO_COMPOSER_TONE_PROFILES || {};
      return tabla[String(state.autoComposerGenre || '').toLowerCase()] || null;
    })();
    const sumarEq = (campo) => {
      const deSeccion = Number(profile[campo]) || 0;
      const deGenero = eqDelGenero && Number.isFinite(Number(eqDelGenero[campo])) ? Number(eqDelGenero[campo]) : 0;
      return clamp(deGenero + deSeccion, -6, 6);
    };
    const guardedSectionEqLow = Math.min(sumarEq('eqLow'), lowEndGuard.eqLowMax);
    if (nudgeRangeValueWithInput('masterEqLow', guardedSectionEqLow, 0.6)) actions += 1;
    if (nudgeRangeValueWithInput('masterEqMid', sumarEq('eqMid'), 0.5)) actions += 1;
    if (nudgeRangeValueWithInput('masterEqHigh', sumarEq('eqHigh'), 0.6)) actions += 1;
    const sectionSidechainBias = sectionKey === 'drop'
      ? 0.03
      : (sectionKey === 'build' ? 0.015 : -0.015);
    const densitySidechainBias = denseArrangement ? -0.035 : Math.max(0, densityDown) * 0.18;
    const sidechainMax = Math.min(lowEndGuard.sidechainMax, denseArrangement ? 0.62 : 0.72);
    // EL OBJETIVO NO PUEDE PARTIR DE SÍ MISMO (2026-09-17). Esto sumaba el sesgo al valor
    // ACTUAL, así que no era un objetivo sino un INTEGRADOR SIN ANCLA: como el sesgo de sección
    // es -0,015 en TODO lo que no sea drop/build (intro, groove, break, verse, outro = casi toda
    // la canción), cada compás restaba otro escalón y el sidechain solo podía acabar en un
    // extremo — el suelo del guard o el techo. Medido en dnb: 0,30 clavado (= sidechainMin) al
    // arrancar y 0,62 (= el techo) pasado el primer drop. Nunca un valor intermedio, y nunca el
    // que pide el género. Perseguí antes tres tablas de `scMax` distintas creyendo que capaban
    // ellas; eran inertes, el que mandaba era este bucle.
    // El ancla es el sidechain que DECLARA el género, acotado por el guard del grave: los sesgos
    // de sección/densidad/loudness vuelven a ser lo que dicen ser —desviaciones alrededor del
    // carácter del género— en vez de una cuesta abajo. Si no hay perfil legible, se mantiene el
    // comportamiento anterior (partir del valor vivo) para no romper nada a ciegas.
    const anclaDelGenero = (() => {
      const perfiles = window.AUTO_COMPOSER_TONE_PROFILES || {};
      const delGenero = perfiles[String(state.autoComposerGenre || '').toLowerCase()];
      const declarado = Number(delGenero && delGenero.sidechain);
      if (!Number.isFinite(declarado)) return null;
      return clamp(declarado, lowEndGuard.sidechainMin, lowEndGuard.sidechainMax);
    })();
    const sidechainTarget = clamp(
      (anclaDelGenero ?? (Number(state.sidechainAmount ?? state.sidechain) || 0.52))
        + sectionSidechainBias
        + densitySidechainBias
        + Math.max(0, -lufsErr) * 0.05
        - Math.max(0, lufsErr) * 0.06,
      lowEndGuard.sidechainMin,
      sidechainMax,
    );
    if (nudgeRangeValueWithInput('sidechain', sidechainTarget, smooth ? 0.015 : 0.03)) actions += 1;
    return actions;
  }

  window.applyAutoComposerSectionAutomix = applyAutoComposerSectionAutomix;
  console.log('[AutoComposer.ApplySectionAutomix] Modulo cargado');
})();
