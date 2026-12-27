/**
 * AUTO-MIGRATED: extractYoutubeVideoId (Fase 3)
 */
(function() {
  'use strict';

  function extractYoutubeVideoId(inputUrl) {
    try {
      const url = new URL(inputUrl);
      const host = url.hostname.replace(/^www\./, "");
      if (host === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] || "";
      if (host === "youtube.com" || host === "m.youtube.com") {
        if (url.pathname === "/watch") return url.searchParams.get("v") || "";
        if (url.pathname.startsWith("/shorts/")) return url.pathname.split("/")[2] || "";
        if (url.pathname.startsWith("/embed/")) return url.pathname.split("/")[2] || "";
      }
    } catch {
      return "";
    }
    return "";
  }

  window.extractYoutubeVideoId = extractYoutubeVideoId;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] extractYoutubeVideoId cargado');
})();
