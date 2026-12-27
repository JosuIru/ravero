/**
 * AUTO-MIGRATED: getAutoComposerSongFormLabel (Fase 3)
 */
(function() {
  'use strict';

  function getAutoComposerSongFormLabel(songForm) {
    if (songForm === "classic") return "Classic";
    if (songForm === "festival-edm") return "Festival EDM";
    if (songForm === "deep-house-journey") return "Deep House Journey";
    if (songForm === "cinematic-drop") return "Cinematic Intro->Drop";
    if (songForm === "techno-peak-time") return "Techno Peak-Time";
    if (songForm === "lofi-tape") return "LoFi Tape";
    if (songForm === "dnb-roller") return "Drum&Bass Roller";
    if (songForm === "warmup-set") return "Warmup Set";
    if (songForm === "prime-time-set") return "Prime Time";
    if (songForm === "closing-set") return "Closing Set";
    if (songForm === "rock-anthem") return "Rock Anthem";
    if (songForm === "metal-breakdown") return "Metal Breakdown";
    if (songForm === "pop-radio") return "Pop Radio";
    if (songForm === "punk-fast") return "Punk Fast";
    if (songForm === "ska-party") return "Ska Party";
    if (songForm === "reggae-dub") return "Reggae Dub";
    if (songForm === "reggae-roots") return "Reggae Roots";
    return "Auto";
  }

  window.getAutoComposerSongFormLabel = getAutoComposerSongFormLabel;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerSongFormLabel cargado');
})();
