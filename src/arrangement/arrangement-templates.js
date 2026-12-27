// Plantillas de proyecto: carga, guardado y borrado (persistencia en localStorage). Migradas del
// monolito app.js (lote 121). Deps globales (runtime): PROJECT_TEMPLATES (src/config/misc-configs.js),
// safeJsonParse (src/core/utils.js), refreshTemplateList (src/ui/refresh-template-list.js), TRACKS,
// HarmonyEngine, updateStepGridVisuals, closeFeatureUIModal (src/ui/app-ui-helpers.js, lote 118),
// showToast, state, setElementValue (src/), y setBpm/setMasterFuzz (con guarda typeof).
(function () {
  "use strict";

  window.loadTemplate = function(templateId) {
    // Intentar cargar template predefinido
    let template = PROJECT_TEMPLATES[templateId];

    // Si no es predefinido, buscar en templates guardados
    if (!template) {
      const savedTemplates = safeJsonParse(localStorage.getItem('ngmixer_templates'), {});
      template = savedTemplates[templateId];
    }

    if (!template) {
      showToast(`Plantilla "${templateId}" no encontrada`, { severity: "error" });
      return;
    }

    showToast(`Cargando plantilla: ${template.name}...`, { severity: "info" });

    try {
      // Aplicar BPM — `applyBpm`, no `setBpm` (2026-08-25): setBpm NUNCA existió con ese
      // nombre (baseline de lecturas indefinidas), así que esta rama caía SIEMPRE al
      // fallback de abajo, que escribía state.bpm y un input `#bpm` que tampoco existe
      // (los reales son #tempo/#tempoValue/#hubBpmInput) y no avisaba ni al
      // ArrangementHub ni al worklet de transporte. Resultado: cargar una plantilla no
      // cambiaba el tempo de verdad. `applyBpm` (src/core/apply-bpm.js) hace las tres
      // cosas: clamp, estado, UI y notificación.
      if (template.bpm && typeof window.applyBpm === 'function') {
        window.applyBpm(template.bpm);
      } else if (template.bpm) {
        state.bpm = template.bpm;
        const bpmInput = document.getElementById('tempo');
        if (bpmInput) bpmInput.value = template.bpm;
      }

      // Aplicar escala y tonalidad
      if (template.scale && HarmonyEngine) {
        HarmonyEngine.setScale(template.scale);
      }
      if (template.key && HarmonyEngine) {
        HarmonyEngine.setKey(template.key);
      }

      // Aplicar patrones
      if (template.patterns) {
        Object.entries(template.patterns).forEach(([track, pattern]) => {
          if (state.patterns && state.patterns[track]) {
            state.patterns[track] = [...pattern];
          }
        });
        if (typeof updateStepGridVisuals === 'function') {
          updateStepGridVisuals();
        }
      }

      // Aplicar efectos
      if (template.effects) {
        if (template.effects.masterFuzz !== undefined) {
          state.masterFuzz = template.effects.masterFuzz;
          if (typeof setMasterFuzz === 'function') setMasterFuzz(state.masterFuzz);
        }
        if (template.effects.sidechain !== undefined) {
          // FIX (post-lote 121): antes llamaba a setSidechain(), función inexistente en todo el
          // repo (no-op silencioso) → el sidechain de la plantilla no se aplicaba. El ducking lee
          // `state.sidechainAmount ?? state.sidechain` y el input #sidechain, así que fijamos los
          // tres como hace el patrón vivo de src/persistence/apply-preset.js.
          const sidechainValue = template.effects.sidechain;
          state.sidechain = sidechainValue;
          state.sidechainAmount = sidechainValue;
          if (typeof setElementValue === 'function') setElementValue("sidechain", String(sidechainValue));
        }
        if (template.effects.returnDelayLevel !== undefined) {
          state.returnDelayLevel = template.effects.returnDelayLevel;
        }
      }

      // Cerrar modal si está abierto
      if (typeof closeFeatureUIModal === 'function') {
        closeFeatureUIModal();
      }

      showToast(`Plantilla "${template.name}" cargada`, { severity: "success" });
      console.log(`[Template] Loaded: ${templateId}`, template);
    } catch (error) {
      console.error("[Template] Error loading:", error);
      showToast(`Error al cargar plantilla: ${error.message}`, { severity: "error" });
    }
  };

  // Guarda la configuración actual como plantilla personalizada.
  window.saveCurrentAsTemplate = function() {
    const name = prompt("Nombre de la plantilla:");
    if (!name || !name.trim()) return;

    const templateId = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

    const template = {
      name: name.trim(),
      icon: "📁",
      bpm: state.bpm || 120,
      scale: HarmonyEngine?.currentScale || "minor",
      key: HarmonyEngine?.currentKey || "A",
      patterns: {},
      effects: {
        masterFuzz: state.masterFuzz || 0,
        sidechain: state.sidechain || 0,
        returnDelayLevel: state.returnDelayLevel || 0
      },
      savedAt: Date.now()
    };

    // Guardar patrones actuales
    TRACKS.forEach(track => {
      if (state.patterns && state.patterns[track]) {
        template.patterns[track] = [...state.patterns[track]];
      }
    });

    // Guardar en localStorage
    const savedTemplates = safeJsonParse(localStorage.getItem('ngmixer_templates'), {});
    savedTemplates[templateId] = template;
    localStorage.setItem('ngmixer_templates', JSON.stringify(savedTemplates));

    // Actualizar lista de templates en UI
    refreshTemplateList();

    showToast(`Plantilla "${name}" guardada`, { severity: "success" });
    console.log(`[Template] Saved: ${templateId}`, template);
  };

  // Elimina una plantilla personalizada (las predefinidas no se pueden borrar).
  window.deleteTemplate = function(templateId) {
    if (PROJECT_TEMPLATES[templateId]) {
      showToast("No se pueden eliminar plantillas predefinidas", { severity: "warning" });
      return;
    }

    const savedTemplates = safeJsonParse(localStorage.getItem('ngmixer_templates'), {});
    if (savedTemplates[templateId]) {
      const templateName = savedTemplates[templateId].name;
      delete savedTemplates[templateId];
      localStorage.setItem('ngmixer_templates', JSON.stringify(savedTemplates));
      refreshTemplateList();
      showToast(`Plantilla "${templateName}" eliminada`, { severity: "success" });
    }
  };
})();
