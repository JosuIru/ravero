/**
 * AUTO-MIGRATED: openStemSeparatorUI (Fase 3)
 */
(function() {
  'use strict';

  function openStemSeparatorUI() {
    showFeatureUIModal("Stem Separator AI", `
      <div class="stem-separator-ui">
        <div class="stem-separator-header">
          <h4>Separador de Stems con IA</h4>
          <p>Separa pistas de audio en drums, bass, vocals y otros.</p>
        </div>
        <div class="stem-separator-upload">
          <div class="upload-zone" style="border: 2px dashed #444; padding: 40px; text-align: center; border-radius: 8px;">
            <p>🎵 Arrastra un archivo de audio aquí</p>
            <p class="muted">o</p>
            <button class="btn" onclick="showToast('Selecciona un archivo de audio', {severity: 'info'})">
              Seleccionar Archivo
            </button>
          </div>
        </div>
        <div class="stem-separator-options">
          <label>
            <input type="checkbox" checked /> Drums
          </label>
          <label>
            <input type="checkbox" checked /> Bass
          </label>
          <label>
            <input type="checkbox" checked /> Vocals
          </label>
          <label>
            <input type="checkbox" checked /> Other
          </label>
        </div>
        <div class="stem-separator-info">
          <p class="muted">⚠️ La separación de stems requiere procesamiento en servidor externo.</p>
          <p class="muted">Servicios compatibles: Demucs, Spleeter, LALAL.AI</p>
        </div>
      </div>
    `);
  }

  window.openStemSeparatorUI = openStemSeparatorUI;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openStemSeparatorUI cargado');
})();
