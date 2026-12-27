/**
 * AUTO-MIGRATED: initMIDILearnSystem (Fase 3)
 */
(function() {
  'use strict';

  function initMIDILearnSystem() {
    if (typeof MIDILearnSystem === "undefined") {
      console.warn("[MIDILearn] MIDILearnSystem no está cargado");
      return;
    }
  
    midiLearnSystem = new MIDILearnSystem({
      audioContext: window.audioCtx || null,
      onMIDIMessage: (msg) => {
        // Log de actividad MIDI (opcional)
        if (msg.type === "cc") {
          // Actualizar indicador visual de MIDI (si existe)
          const midiActivityIndicator = document.querySelector("#midiActivityIndicator");
          if (midiActivityIndicator) {
            midiActivityIndicator.classList.add("active");
            clearTimeout(midiActivityIndicator._timeout);
            midiActivityIndicator._timeout = setTimeout(() => {
              midiActivityIndicator.classList.remove("active");
            }, 100);
          }
        }
      },
      onLearnComplete: (mapping) => {
        console.log(`[MIDILearn] Mapping creado: ${mapping.paramKey} -> CH${mapping.channel + 1} CC${mapping.ccNumber}`);
      },
      onMappingsChange: (mappings) => {
        // Actualizar badge con número de mappings
        const midiBtn = document.querySelector("#midiLearnBtn");
        if (midiBtn) {
          const badge = midiBtn.querySelector(".midi-badge") || document.createElement("span");
          badge.className = "midi-badge";
          badge.textContent = mappings.length;
          badge.style.display = mappings.length > 0 ? "inline" : "none";
          if (!midiBtn.contains(badge)) {
            midiBtn.appendChild(badge);
          }
        }
      }
    });
  
    // Registrar controles principales para MIDI Learn
    registerMIDILearnableControls();
  
    // Configurar botón del panel MIDI
    const midiLearnBtn = document.querySelector("#midiLearnBtn");
    if (midiLearnBtn) {
      midiLearnBtn.addEventListener("click", () => {
        if (midiLearnSystem) {
          midiLearnSystem.togglePanel();
        }
      });
    }
  
    devLog("MIDILearn"," Sistema inicializado correctamente");
  }

  window.initMIDILearnSystem = initMIDILearnSystem;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initMIDILearnSystem cargado');
})();
