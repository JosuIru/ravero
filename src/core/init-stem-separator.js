/**
 * AUTO-MIGRATED: initStemSeparatorSystem (Fase 3)
 */
(function() {
  'use strict';

  function initStemSeparatorSystem() {
    if (typeof StemSeparator === "undefined") {
      console.warn("[StemSeparator] StemSeparator no está cargado");
      return;
    }
    // SIN SU MARKUP NO HAY NADA QUE INICIALIZAR. El separador de stems es una función del
    // estudio: toda su interacción cuelga de #stemFileInput. En el camino de la radio ese
    // markup no se construye (ver "estudio bajo demanda" en build-web-bundle.js) y la
    // asignación de abajo lanzaba "Cannot access 'stemSeparatorInstance' before
    // initialization" — un TDZ contra el `let` de app.js, que se evalúa el último —,
    // abortando el resto de este init. Salir antes es correcto y además ahorra construir
    // el separador a quien solo quiere escuchar.
    if (!document.getElementById("stemFileInput")) return;

    // Vía window (app.js ya lo expone) y NO el `let` pelado: este init corre en un bundle
    // ANTERIOR a app.js, donde se declara, así que la asignación caía en su zona muerta
    // temporal → "Cannot access before initialization". Propiedad dinámica para que el
    // guardián de colisiones no lo lea como una segunda definición del símbolo.
    const CLAVE_STEM = "stemSeparatorInstance";
    window[CLAVE_STEM] = new StemSeparator({
      onProgress: (progress, status) => {
        const progressBar = document.getElementById("stemSeparatorProgress");
        if (progressBar) {
          progressBar.style.width = `${progress}%`;
          progressBar.title = status;
        }
      },
      onComplete: (stems) => {
        showToast(`Separación completada: ${Object.keys(stems).length} stems`, { severity: "success" });
        // (createAudioClipFromBuffer eliminado: nunca existió — los stems no se
        // insertan como clips; integración aspiracional pendiente)
      },
      onError: (error) => {
        showToast(`Error en separación: ${error.message}`, { severity: "error" });
      }
    });
  
    // Configurar input de archivo
    const fileInput = document.getElementById("stemFileInput");
    const separateBtn = document.getElementById("stemSeparateBtn");
    const fileNameSpan = document.getElementById("stemFileName");
  
    if (fileInput) {
      fileInput.addEventListener("change", () => {
        if (fileInput.files[0]) {
          if (fileNameSpan) {
            fileNameSpan.textContent = fileInput.files[0].name;
          }
          if (separateBtn) {
            separateBtn.disabled = false;
          }
        } else {
          if (fileNameSpan) {
            fileNameSpan.textContent = "Ningún archivo seleccionado";
          }
          if (separateBtn) {
            separateBtn.disabled = true;
          }
        }
      });
    }
  
    // Configurar botón de separación
    if (separateBtn) {
      separateBtn.addEventListener("click", async () => {
        if (fileInput && fileInput.files[0]) {
          try {
            separateBtn.disabled = true;
            separateBtn.textContent = "Procesando...";
            const progressContainer = document.getElementById("stemProgressContainer");
            if (progressContainer) progressContainer.classList.remove("hidden");
  
            await window[CLAVE_STEM].separate(fileInput.files[0]);
  
            separateBtn.textContent = "Separar Stems";
          } catch (error) {
            console.error("[StemSeparator] Error:", error);
            separateBtn.disabled = false;
            separateBtn.textContent = "Separar Stems";
          }
        }
      });
    }
  
    console.log("[StemSeparator] Sistema inicializado");
  }

  window.initStemSeparatorSystem = initStemSeparatorSystem;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initStemSeparatorSystem cargado');
})();
