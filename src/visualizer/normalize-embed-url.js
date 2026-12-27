/**
 * AUTO-MIGRATED: normalizeVisualizerEmbedUrl (Fase 3)
 */
(function() {
  'use strict';

  function normalizeVisualizerEmbedUrl(rawUrl) {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed) return null;
  
    const ytId = extractYoutubeVideoId(trimmed);
    if (ytId) {
      const src =
        `https://www.youtube.com/embed/${ytId}?autoplay=1&mute=1&loop=1&controls=0&modestbranding=1&rel=0&playlist=${ytId}`;
      return { type: "youtube", src };
    }
  
    try {
      const url = new URL(trimmed);
      if (url.protocol === "http:" || url.protocol === "https:") {
        return { type: "iframe", src: url.toString() };
      }
    } catch {
      return null;
    }
    return null;
  }

  window.normalizeVisualizerEmbedUrl = normalizeVisualizerEmbedUrl;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] normalizeVisualizerEmbedUrl cargado');
})();
