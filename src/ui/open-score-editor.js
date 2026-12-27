/**
 * AUTO-MIGRATED: openScoreEditorUI (Fase 3)
 */
(function() {
  'use strict';

  function openScoreEditorUI() {
    showFeatureUIModal("Score Editor - Notación Musical", `
      <div class="score-editor-ui">
        <div class="score-editor-header">
          <h4>Editor de Partituras</h4>
          <p>Visualiza y edita MIDI como notación musical tradicional.</p>
        </div>
        <div class="score-editor-controls">
          <label>Clave:
            <select id="scoreClef">
              <option value="treble">Sol (Treble)</option>
              <option value="bass">Fa (Bass)</option>
              <option value="alto">Do (Alto)</option>
            </select>
          </label>
          <label>Tonalidad:
            <select id="scoreKey">
              <option value="C">Do Mayor</option>
              <option value="G">Sol Mayor</option>
              <option value="D">Re Mayor</option>
              <option value="F">Fa Mayor</option>
              <option value="Bb">Sib Mayor</option>
            </select>
          </label>
          <label>
            <input type="checkbox" id="scoreShowNames" /> Mostrar nombres de notas
          </label>
        </div>
        <div class="score-editor-canvas-wrap">
          <canvas id="scoreEditorCanvas" width="800" height="200"></canvas>
        </div>
        <p class="muted">Abre un clip MIDI en el Piano Roll para visualizarlo aquí.</p>
      </div>
    `);
  
    // Renderizar partitura si hay notas
    setTimeout(() => {
      // (renderScoreToCanvas eliminado: nunca existió — el canvas queda como
      // placeholder; el render de partitura es feature aspiracional)
    }, 100);
  }

  window.openScoreEditorUI = openScoreEditorUI;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openScoreEditorUI cargado');
})();
