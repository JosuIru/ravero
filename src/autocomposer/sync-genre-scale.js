/**
 * AUTO-MIGRATED: syncAutoComposerGenreScale (Fase 3)
 */
(function() {
  'use strict';

  function syncAutoComposerGenreScale(genreKey) {
    const melodyProfile = AUTO_COMPOSER_MELODY_PROFILES[genreKey] || AUTO_COMPOSER_MELODY_PROFILES.mixed;
    if (!melodyProfile?.preferredScales?.length) return;

    // LA ESCALA DE LA CARA MANDA SOBRE LA DEL GÉNERO (2026-09-18, dictamen de oído:
    // "¿se supone que esto que suena es flamenco???" en un tanguillo).
    //
    // Esta función escribía state.autoComposerScale DIRECTAMENTE con preferredScales[0]
    // —"siempre actualizar", decía— y corre al APLICAR un género, o sea DESPUÉS del reroll
    // que ya había fijado la escala de la cara. En flamenco preferredScales[0] es
    // 'phrygian', así que las tres caras alegres del género (rumba, alegrías y tanguillo,
    // que declaran scale:'major' y progresión 'pop') perdían su modo en cuanto el AutoDJ
    // reaplicaba el género: sonaba una progresión pop pensada en MAYOR sobre escala FRIGIA.
    // Medido en el panel del usuario: keys al 30 % de notas fuera y afinación 26/100; y en
    // punto único con la sonda, cara tanguillo, antes 'major' → después 'phrygian'.
    // El reroll ya trata la escala de la receta como autoridad ("la receta sigue mandando
    // sobre esto", dice también GENRE_SIGNATURE_SCALE); esta era la única ruta que no se
    // había enterado. Se toma como escala efectiva y no con un return temprano para que el
    // sistema diatónico, el Motor Armónico y la UI queden en el MISMO modo: dejarlos en el
    // del género era la otra mitad del mismo desajuste.
    // La receta tiene que ser la del género que se está aplicando: una rancia de otro
    // género no manda aquí (mismo cinturón que el resto de lectores de la receta).
    const recetaViva = state.autoComposerSongRecipe;
    const escalaDeLaCara = (recetaViva && recetaViva.genre === genreKey
      && typeof recetaViva.scale === 'string' && AUTO_COMPOSER_SCALE_MAP[recetaViva.scale])
      ? recetaViva.scale : null;
    const primaryScale = escalaDeLaCara || melodyProfile.preferredScales[0];

    // Siempre actualizar el estado directamente con la escala del perfil
    // Esto garantiza que las melodías usen la escala correcta del género
    if (AUTO_COMPOSER_SCALE_MAP[primaryScale]) {
      state.autoComposerScale = primaryScale;
      // Limpiar el caché de intervalos para forzar recálculo con nueva escala
      if (typeof autoComposerScaleIntervalsCache !== "undefined") {
        autoComposerScaleIntervalsCache.clear();
      }
      // IMPORTANTE: Sincronizar también el sistema diatónico para que las notas
      // cuantizadas usen la escala del género, no una escala fija
      if (typeof diatonicSessionState !== "undefined" && diatonicSessionState.enabled) {
        diatonicSessionState.scale = primaryScale;
        // Actualizar el indicador visual del modo diatónico
        const diatonicIndicator = document.getElementById("diatonicSessionIndicator");
        if (diatonicIndicator) {
          const rootName = typeof NOTE_NAMES !== "undefined" ? NOTE_NAMES[diatonicSessionState.rootNote] : "C";
          diatonicIndicator.textContent = `🎹 ${rootName} ${primaryScale}`;
        }
        // Actualizar selector de escala diatónica en UI si existe
        const diatonicScaleSelect = document.getElementById("diatonicScale");
        if (diatonicScaleSelect) {
          const options = Array.from(diatonicScaleSelect.options || []);
          const matchOpt = options.find(o => o.value === primaryScale);
          if (matchOpt) {
            diatonicScaleSelect.value = matchOpt.value;
          }
        }
      }
    }
  
    // Sincronizar también con la UI si existe
    const scaleSelect = document.getElementById("autoComposerScale");
    if (scaleSelect && scaleSelect.value !== primaryScale) {
      const options = Array.from(scaleSelect.options || []);
      const matchOpt = options.find(o => o.value === primaryScale);
      if (matchOpt) {
        scaleSelect.value = matchOpt.value;
        scaleSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  
    // Sincronizar el Motor Armónico con la escala del género: el AutoDJ MANDA.
    // Se fija state.harmonyScale DIRECTAMENTE (autoritativo y robusto aunque el
    // <select> no tenga la opción), y se normaliza el nombre del AutoComposer al
    // del Motor Armónico (minorPentatonic -> pentatonicMinor) para que
    // rock/funkrock/grunge no caigan a "minor" por desajuste de nombre.
    const harmonyEngineScaleName = primaryScale === "minorPentatonic" ? "pentatonicMinor" : primaryScale;
    state.harmonyScale = harmonyEngineScaleName;
    const harmonyScaleSelect = document.getElementById("harmonyScale");
    if (harmonyScaleSelect && harmonyScaleSelect.value !== harmonyEngineScaleName) {
      const matchOpt = Array.from(harmonyScaleSelect.options || []).find(o => o.value === harmonyEngineScaleName);
      if (matchOpt) {
        harmonyScaleSelect.value = matchOpt.value;
        harmonyScaleSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  
    // Ajustar la octava del instrumento según el género
    const genreOctaveMap = {
      metal: 3,
      punk: 3,
      rock: 4,
      reggae: 3,
      ska: 4,
      pop: 4,
      synthwave: 4,
      drill: 3,
      reggaeton: 3,
      afrobeats: 4,
      industrial: 3,
      techno: 3,
      house: 4,
      trance: 4,
      goa: 4,
      ambient: 5,
      lofi: 4,
      trap: 3,
      dubstep: 2,
      drumandbass: 3,
      dark: 3,
      hardcore: 3,
      mixed: 4
    };
    const targetOctave = genreOctaveMap[genreKey] || 4;
    state.instrumentOctave = targetOctave;
    const octaveInput = document.getElementById("instrumentOctave");
    if (octaveInput) {
      octaveInput.value = String(targetOctave);
      octaveInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  window.syncAutoComposerGenreScale = syncAutoComposerGenreScale;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] syncAutoComposerGenreScale cargado');
})();
