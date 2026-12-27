/**
 * Autosave periódico del proyecto en localStorage. Migrado del monolito app.js (lote 66).
 *
 * Dependencias globales (permanecen en app.js / otros módulos src/, accesibles por el
 * entorno léxico global compartido; los `let` de estado se reasignan desde aquí — la
 * escritura cruzada al binding global funciona en runtime):
 *   - let top-level app.js: applyingProjectSnapshot, projectAutosaveDirty,
 *     projectLastSavedHash, projectAutosaveTimerId.
 *   - const: PROJECT_AUTOSAVE_INTERVAL_MS (app.js), PROJECT_AUTOSAVE_STORAGE_KEY (app-constants.js).
 *   - helpers ya en src/: getProjectSnapshot, hashProjectSnapshot, pushAutosaveHistoryEntry.
 *   - globals: TimerRegistry, localStorage.
 */
(function () {
  "use strict";

  function autosaveProjectNow(force = false) {
    if (applyingProjectSnapshot) return;
    if (window.EnlaceDeCancion && typeof window.EnlaceDeCancion.esSesionEfimera === 'function' && window.EnlaceDeCancion.esSesionEfimera()) return ;   // sesión efímera de un enlace: ni restaura ni guarda (ver enlace-de-cancion.js)

    if (!force && !projectAutosaveDirty) return;
    const snapshot = getProjectSnapshot();
    const hash = hashProjectSnapshot(snapshot);
    if (hash === projectLastSavedHash) {
      projectAutosaveDirty = false;
      return;
    }
    // Guardar el SNAPSHOT (no el hash): el hash solo sirve para detectar cambios; el
    // lector (restore-autosaved-project.js) hace JSON.parse esperando el snapshot, así que
    // escribir el hash hacía que la recuperación de sesión fallara SIEMPRE en silencio.
    // Con la cuota llena o el almacenamiento bloqueado setItem lanza; esto corre en el nivel superior de app.js al
    // arrancar (attachMasterControls → autosaveProjectNow(true)) y la excepción cortaba el script entero: la app no
    // arrancaba hasta borrar los datos del sitio. Sin sitio, no se guarda; la música sigue.
    try {
      localStorage.setItem(PROJECT_AUTOSAVE_STORAGE_KEY, JSON.stringify(snapshot));
    } catch (error) {
      window.RedDeFallos?.anotar(error, 'autoguardado del proyecto (¿almacenamiento lleno?)');
      return;
    }
    projectLastSavedHash = hash;
    projectAutosaveDirty = false;
    pushAutosaveHistoryEntry(snapshot, hash, false, "Autosave", false);
  }

  function setupProjectAutosave() {
    if (projectAutosaveTimerId) TimerRegistry.clear(projectAutosaveTimerId);
    projectAutosaveTimerId = TimerRegistry.setInterval(() => autosaveProjectNow(false), PROJECT_AUTOSAVE_INTERVAL_MS, "project");
  }

  window.autosaveProjectNow = autosaveProjectNow;
  window.setupProjectAutosave = setupProjectAutosave;
})();
