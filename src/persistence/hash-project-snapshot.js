/**
 * AUTO-MIGRATED: hashProjectSnapshot (Fase 3)
 */
(function() {
  'use strict';

  function hashProjectSnapshot(snapshot) {
    // Huella de CONTENIDO real del snapshot. La versión anterior hasheaba claves
    // que no existen en el nivel superior (bpm/swing/step… viven en .preset) e
    // incrustaba Date.now() "para garantizar unicidad" → el hash NUNCA coincidía
    // y toda la deduplicación aguas abajo (autosave, historial de undo de 80
    // entradas, recovery) guardaba copias idénticas sin parar: serialize +
    // localStorage.setItem periódicos aunque no hubiera cambios (long-tasks en
    // móvil). Se excluye savedAt: es el timestamp de captura, no contenido.
    const str = JSON.stringify(snapshot, (key, value) => (key === "savedAt" ? undefined : value)) || "";
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
    }
    // La longitud acompaña al hash djb2 para abaratar colisiones; los lectores
    // solo comparan igualdad (la identidad de entrada la dan id/savedAt propios).
    return `${hash}-${str.length}`;
  }

  window.hashProjectSnapshot = hashProjectSnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] hashProjectSnapshot cargado');
})();
