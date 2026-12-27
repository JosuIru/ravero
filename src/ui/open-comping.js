/**
 * AUTO-MIGRATED: openCompingUI (Fase 3)
 */
(function() {
  'use strict';

  function openCompingUI() {
    // Verificar si hay un track seleccionado
    const selectedTrack = state.selectedTrack || "kick";
    showToast(`Comping activado para track: ${selectedTrack}`, { severity: "info" });
  
    // (initCompingForTrack eliminado: nunca existió — el comping es UI aspiracional)
    // Mostrar UI básica de comping
    showFeatureUIModal("Comping - Takes & Lanes", `
      <div class="comping-ui">
        <div class="comping-header">
          <h4>Track: ${selectedTrack}</h4>
          <p>Graba múltiples tomas y selecciona las mejores partes.</p>
        </div>
        <div class="comping-controls">
          <button class="btn" onclick="showToast('Añadir toma: graba primero audio', {severity: 'info'});">
            + Nueva Toma
          </button>
          <button class="btn" onclick="showToast('Auto-selección de mejor toma (pendiente de implementar)', {severity: 'info'});">
            Auto-Select Mejor
          </button>
        </div>
        <div class="comping-takes-list" id="compingTakesList">
          <p class="muted">No hay tomas grabadas. Usa el botón de grabación para crear tomas.</p>
        </div>
      </div>
    `);
  }

  window.openCompingUI = openCompingUI;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openCompingUI cargado');
})();
