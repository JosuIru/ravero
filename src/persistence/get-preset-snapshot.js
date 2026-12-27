/**
 * AUTO-MIGRATED: getPresetSnapshot (Fase 3)
 */
(function() {
  'use strict';

  function getPresetSnapshot() {
    const snapshot = getMixSnapshot();
    return {
      bpm: snapshot.bpm,
      swing: snapshot.swing,
      humanize: snapshot.humanize,
      sidechain: snapshot.sidechain,
      sidechainSource: snapshot.sidechainSource,
      cueVolume: snapshot.cueVolume,
      cueOutputMode: snapshot.cueOutputMode,
      patterns: snapshot.patterns,
      // AUTOMATION (2026-08-17): getMixSnapshot ya la trae (lanes, trims, modos) y
      // apply-preset ya sabe restaurarla, pero el preset la DESCARTABA aquí → guardar y
      // recargar el proyecto perdía toda la automation dibujada, y el historial del
      // proyecto (que se arma con este snapshot) tampoco la veía.
      automation: snapshot.automation,
      channels: snapshot.channelSettings,
      master: snapshot.master,
      buses: snapshot.buses,
      kick: snapshot.kick,
      reactor: snapshot.reactor,
      instrument: snapshot.instrument,
      locked: Array.from(state.lockedTracks),
    };
  }

  window.getPresetSnapshot = getPresetSnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getPresetSnapshot cargado');
})();
