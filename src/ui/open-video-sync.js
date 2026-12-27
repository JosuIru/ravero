/**
 * AUTO-MIGRATED: openVideoSyncUI (Fase 3)
 */
(function() {
  'use strict';

  function openVideoSyncUI() {
    showFeatureUIModal("Video Sync", `
      <div class="video-sync-ui">
        <div class="video-sync-header">
          <h4>Sincronización con Video</h4>
          <p>Sincroniza tu proyecto de audio con video.</p>
        </div>
        <div class="video-sync-preview">
          <div class="video-placeholder" style="width: 640px; height: 360px; background: #000; display: flex; align-items: center; justify-content: center; border-radius: 8px;">
            <span style="color: #666;">📹 Arrastra un video aquí o</span>
          </div>
        </div>
        <div class="video-sync-controls">
          <button class="btn btn-primary" onclick="showToast('Selecciona un archivo de video', {severity: 'info'})">
            Cargar Video
          </button>
          <label>Offset (ms):
            <input type="number" id="videoSyncOffset" value="0" style="width: 80px;" />
          </label>
          <label>
            <input type="checkbox" id="videoSyncLock" /> Bloquear al timeline
          </label>
        </div>
      </div>
    `);
  }

  window.openVideoSyncUI = openVideoSyncUI;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openVideoSyncUI cargado');
})();
