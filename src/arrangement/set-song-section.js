/**
 * AUTO-MIGRATED: setSongSection (Fase 3)
 */
(function() {
  'use strict';

  function setSongSection(section) {
    if (!PATTERN_SECTION_MODIFIERS[section]) return;
  
    currentSongSection = section;
    const genre = String(state.autoComposerGenre || "mixed").toLowerCase();
  
    // ========== INTEGRACIÓN BAND COMPOSER ==========
    // Para géneros de banda, usar los patrones de batería del band-composer
    if (typeof isBandGenre === "function" && isBandGenre(genre)) {
      // RELOJ DE POSICIÓN (V3): la sección se decide por la posición real del playhead
      // (mismo espacio que clip.startBar), no por los ciclos del composer.
      const elapsedBars = typeof getAutoDjSongPositionBar === "function"
        ? getAutoDjSongPositionBar()
        : (typeof getAutoDjElapsedBars === "function" ? getAutoDjElapsedBars() : 0);
  
      if (typeof getBandCurrentSection === "function") {
        const bandSection = getBandCurrentSection(genre, elapsedBars);
  
        if (bandSection) {
          // Aplicar patrones de batería específicos de banda
          if (typeof applyBandDrumPattern === "function") {
            const drumPatterns = window._autoDjBandComposer?.DRUM_PATTERNS?.[genre] ||
                                window._autoDjBandComposer?.DRUM_PATTERNS?.rock; // Fallback a rock
            const sectionKey = bandSection.section.toLowerCase();
  
            // Buscar el patrón: primero la sección exacta, luego fallback a verse
            let patternToApply = drumPatterns?.[sectionKey] || drumPatterns?.verse || drumPatterns?.chorus;
  
            if (patternToApply) {
              applyBandDrumPattern(patternToApply, genre);
  
              // Log de depuración
              const kickCount = patternToApply.kick?.filter(Boolean).length || 0;
              const snareCount = patternToApply.snare?.filter(Boolean).length || 0;
              const hihatCount = patternToApply.hihat?.filter(Boolean).length || 0;
              console.log(`[BandComposer] Batería ${genre}/${sectionKey}: kick=${kickCount}, snare=${snareCount}, hihat=${hihatCount}`);
  
              // Verificar si hay fill de transición
              if (bandSection.isLastBarOfSection && typeof generateBandDrumFill === "function") {
                const fill = generateBandDrumFill(genre);
                if (fill) {
                  state._pendingBandFill = fill;
                }
              }
              return; // Importante: no usar el fallback de patrones electrónicos
            }
          }
        }
      }
    }
    // ========== FIN INTEGRACIÓN BAND COMPOSER ==========
  
    // Fallback: usar el sistema de patrones existente
    const patterns = getPatternsForSection(state.autoComposerGenre, section);
  
    // Aplicar patrones
    state.patterns.kick = patterns.kick;
    state.patterns.snare = patterns.snare;
    state.patterns.hihat = patterns.hihat;
    state.patterns.clap = patterns.clap;
    state.patterns.bass = patterns.bass;
  
    console.log(`[AutoComposer] Sección cambiada a: ${section}`);
  }

  window.setSongSection = setSongSection;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setSongSection cargado');
})();
