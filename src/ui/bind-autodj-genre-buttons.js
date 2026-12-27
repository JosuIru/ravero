/**
 * AUTO-MIGRATED: bindAutoDjGenreButtonsOnce (Fase 3)
 */
(function() {
  'use strict';

  function bindAutoDjGenreButtonsOnce() {
    if (autoDjGenreButtonsBound) return;
    autoDjGenreButtonsBound = true;
  
    const basePrompt = () => window.prompt("Basar género en (ej: techno, house, rock, mixed):", state.autoComposerGenre || "mixed");
    const namePrompt = () => window.prompt("Nombre del nuevo género (ej: futuregarage):", "");
  
    const bind = (btn, targetSelect) => {
      if (!btn || btn.dataset.autodjGenreBound) return;
      btn.dataset.autodjGenreBound = "1";
      btn.addEventListener("click", () => {
        const rawName = namePrompt();
        if (!rawName) return;
        const baseGenre = String(basePrompt() || "mixed").toLowerCase().trim();
        const created = addAutoDjGenre(rawName, baseGenre, { notify: true });
        if (!created) return;
        if (targetSelect) targetSelect.value = created;
        // Vía el setter canónico (auditoría 2026-07-08): el trío género+lock+pending
        // en un solo sitio — ver set-auto-composer-genre.js.
        window.setAutoComposerGenre(created, { apply: "smooth" });
        refreshAutoComposerControls();
        refreshAutoComposerStatus(`género ${created} añadido`);
      });
    };
  
    let simpleBtn = document.getElementById("autoDjSimpleAddGenreBtn");
    if (!simpleBtn) {
      const simpleSelect = document.getElementById("autoDjSimpleGenre");
      const simpleLabel = simpleSelect?.closest("label");
      if (simpleLabel) {
        simpleBtn = document.createElement("button");
        simpleBtn.type = "button";
        simpleBtn.id = "autoDjSimpleAddGenreBtn";
        simpleBtn.className = "btn btn-small";
        simpleBtn.style.marginTop = "6px";
        simpleBtn.textContent = "+ Género";
        simpleLabel.appendChild(simpleBtn);
      }
    }
  
    let proBtn = document.getElementById("autoComposerAddGenreBtn");
    if (!proBtn) {
      const proSelect = document.getElementById("autoComposerGenre");
      const proLabel = proSelect?.closest("label");
      if (proLabel) {
        proBtn = document.createElement("button");
        proBtn.type = "button";
        proBtn.id = "autoComposerAddGenreBtn";
        proBtn.className = "btn btn-small";
        proBtn.style.marginTop = "6px";
        proBtn.textContent = "+ Género";
        proLabel.appendChild(proBtn);
      }
    }
  
    bind(simpleBtn, document.getElementById("autoDjSimpleGenre"));
    bind(proBtn, document.getElementById("autoComposerGenre"));
  }

  window.bindAutoDjGenreButtonsOnce = bindAutoDjGenreButtonsOnce;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] bindAutoDjGenreButtonsOnce cargado');
})();
