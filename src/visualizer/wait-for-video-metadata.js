/**
 * AUTO-MIGRATED: waitForVideoMetadata (Fase 3)
 */
(function() {
  'use strict';

  function waitForVideoMetadata(video, timeoutMs = 2500) {
    if (!video) return Promise.resolve();
    if (video.readyState >= 1) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        video.removeEventListener("loadedmetadata", onReady);
        video.removeEventListener("canplay", onReady);
        resolve();
      };
      const onReady = () => finish();
      video.addEventListener("loadedmetadata", onReady, { once: true });
      video.addEventListener("canplay", onReady, { once: true });
      setTimeout(finish, timeoutMs);
    });
  }

  window.waitForVideoMetadata = waitForVideoMetadata;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] waitForVideoMetadata cargado');
})();
