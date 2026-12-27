/**
 * AUTO-MIGRATED: addAutoDjGenre (Fase 3)
 */
(function() {
  'use strict';

  function addAutoDjGenre(genreName, baseGenre = "mixed", options = {}) {
    const nextKey = String(genreName || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s_-]/g, "")
      .replace(/\s+/g, "")
      .slice(0, 40);
    if (!nextKey) return null;
    if (Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, nextKey)) return nextKey;
  
    const sourceKey = Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, baseGenre) ? baseGenre : "mixed";
    const sourcePatterns = AUTO_COMPOSER_GENRE_PATTERNS[sourceKey] || AUTO_COMPOSER_GENRE_PATTERNS.mixed;
    const sourceProfile = AUTO_COMPOSER_GENRE_PROFILES[sourceKey] || AUTO_COMPOSER_GENRE_PROFILES.mixed;
    const sourceTone = AUTO_COMPOSER_TONE_PROFILES[sourceKey] || AUTO_COMPOSER_TONE_PROFILES.mixed;
    const sourceTempo = AUTO_COMPOSER_GENRE_TEMPOS[sourceKey] || AUTO_COMPOSER_GENRE_TEMPOS.mixed || { min: 110, max: 130 };
    const sourceInst = AUTO_COMPOSER_GENRE_INSTRUMENTS[sourceKey] || AUTO_COMPOSER_GENRE_INSTRUMENTS.mixed || ["lead"];
  
    AUTO_COMPOSER_STYLE_POOLS[nextKey] = [...(AUTO_COMPOSER_STYLE_POOLS[sourceKey] || AUTO_COMPOSER_STYLE_POOLS.mixed || ["industrial"])];
    AUTO_COMPOSER_GENRE_PATTERNS[nextKey] = cloneAutoDjGenreSource(sourcePatterns);
    AUTO_COMPOSER_GENRE_PROFILES[nextKey] = cloneAutoDjGenreSource(sourceProfile);
    AUTO_COMPOSER_TONE_PROFILES[nextKey] = cloneAutoDjGenreSource(sourceTone);
    AUTO_COMPOSER_GENRE_TEMPOS[nextKey] = cloneAutoDjGenreSource(sourceTempo);
    AUTO_COMPOSER_GENRE_INSTRUMENTS[nextKey] = cloneAutoDjGenreSource(sourceInst);
  
    const c = ensureAutoComposerControlsCache();
    rebuildAutoDjGenreSelect(c.simpleGenre, state.autoComposerGenre, true);
    // 4º arg: conservar los modos de rotación auto/mixed en el select Pro (ver
    // refresh-controls.js — el rebuild sin ellos rompía "aleatorio"/"combinar").
    rebuildAutoDjGenreSelect(c.genre, state.autoComposerGenre, false, true);
  
    if (options.notify !== false) {
      showToast(`Género "${formatAutoDjGenreLabel(nextKey)}" añadido`, { severity: "ok", key: "autodj-add-genre" });
    }
    return nextKey;
  }

  window.addAutoDjGenre = addAutoDjGenre;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] addAutoDjGenre cargado');
})();
