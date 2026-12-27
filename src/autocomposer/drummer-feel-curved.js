/**
 * AUTO-MIGRATED: getAutoComposerDrummerFeelCurved (Fase 3)
 */
(function() {
  'use strict';

  function getAutoComposerDrummerFeelCurved(
    genre = "",
    rawFeel = getAutoComposerDrummerFeel01(),
    style = getAutoComposerDrummerStyle(),
  ) {
    const x = clamp(Number(rawFeel) || 0, 0, 1);
    const g = String(genre || "").toLowerCase();
    let y = x;
    if (g === "punk") y = Math.pow(x, 0.82);
    else if (g === "rock") y = Math.pow(x, 0.92);
    else if (g === "reggae") y = Math.pow(x, 1.16);
    else if (g === "ska") y = Math.pow(x, 1.08);
    if (style === "tight") return clamp(Math.pow(y, 0.84), 0, 1);
    if (style === "loose") return clamp(Math.pow(y, 1.2), 0, 1);
    return clamp(y, 0, 1);
  }

  window.getAutoComposerDrummerFeelCurved = getAutoComposerDrummerFeelCurved;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerDrummerFeelCurved cargado');
})();
