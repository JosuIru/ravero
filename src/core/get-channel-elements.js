/**
 * AUTO-MIGRATED: getChannelElements (Fase 3)
 */
(function() {
  'use strict';

  function getChannelElements(track) {
    if (!channelElementCache.has(track)) {
      const panel = document.querySelector(`.channel[data-channel="${track}"]`);
      if (!panel) return null;
      channelElementCache.set(track, {
        panel,
        summary: panel.querySelector(".channel-compact-summary"),
        vol: panel.querySelector(".vol"),
        pan: panel.querySelector(".pan"),
        filter: panel.querySelector(".filter"),
        prob: panel.querySelector(".prob"),
      });
    }
    return channelElementCache.get(track);
  }

  window.getChannelElements = getChannelElements;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getChannelElements cargado');
})();
