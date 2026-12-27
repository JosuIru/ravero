/**
 * AUTO-MIGRATED: openFreezeBounceUI (Fase 3)
 */
(function() {
  'use strict';

  function openFreezeBounceUI() {
    showFeatureUIModal("Freeze / Bounce", `
      <div class="freeze-bounce-ui">
        <div class="freeze-bounce-header">
          <h4>Congelar y Exportar Pistas</h4>
          <p>Reduce carga de CPU congelando pistas o exporta stems.</p>
        </div>
        <div class="freeze-bounce-tracks">
          <h5>Pistas Disponibles:</h5>
          <div class="freeze-track-list" id="freezeTrackList">
            ${/* `patterns` a secas no existe: los patrones viven en state.patterns. El
                 `|| {}` no salvaba nada porque el ReferenceError salta ANTES de evaluar el
                 ||, así que el panel "Congelar y Exportar Pistas" no llegaba a pintarse. */
              Object.keys((typeof state !== 'undefined' && state.patterns) || {}).map(track => `
              <div class="freeze-track-item">
                <input type="checkbox" id="freeze_${track}" />
                <label for="freeze_${track}">${track}</label>
                <button class="btn btn-small" onclick="freezeTrack('${track}')">Freeze</button>
                <button class="btn btn-small" onclick="bounceTrack('${track}')">Bounce</button>
              </div>
            `).join("")}
          </div>
        </div>
        <div class="freeze-bounce-actions">
          <button class="btn" onclick="freezeAllTracks()">Freeze Todas</button>
          <button class="btn btn-primary" onclick="bounceAllToStem()">Exportar Stems</button>
        </div>
      </div>
    `);
  }

  window.openFreezeBounceUI = openFreezeBounceUI;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openFreezeBounceUI cargado');
})();
