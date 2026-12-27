/**
 * AUTO-MIGRATED: initUiTierSelector (Fase 3)
 */
(function() {
  'use strict';

  function initUiTierSelector() {
    const topbar = document.querySelector(".topbar-controls") || document.querySelector(".topbar");
    if (!topbar) return;
  
    // Crear el selector de tier si no existe
    let existingSelector = document.getElementById("uiTierSelector");
    if (existingSelector) return;
  
    const selectorContainer = document.createElement("div");
    selectorContainer.id = "uiTierSelector";
    selectorContainer.className = "ui-tier-selector";
    selectorContainer.setAttribute("role", "button");
    selectorContainer.setAttribute("aria-haspopup", "menu");
    selectorContainer.setAttribute("aria-expanded", "false");
    selectorContainer.setAttribute("tabindex", "0");
    selectorContainer.innerHTML = `
      <span class="tier-label">UI</span>
      <span class="tier-value">${UI_TIER_LABELS[state.uiTier]?.name || UI_TIER_LABELS.essential.name}</span>
      <div class="ui-tier-menu" role="menu" aria-label="Seleccionar nivel de interfaz">
        <div class="ui-tier-menu-item${state.uiTier === 'essential' ? ' active' : ''}" data-tier="essential" role="menuitem">
          <span class="tier-icon">●</span>
          <div class="tier-info">
            <div class="tier-name">Esencial</div>
            <div class="tier-desc">Controles básicos para empezar</div>
          </div>
          <svg class="tier-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
            <polyline points="20,6 9,17 4,12"/>
          </svg>
        </div>
        <div class="ui-tier-menu-item${state.uiTier === 'advanced' ? ' active' : ''}" data-tier="advanced" role="menuitem">
          <span class="tier-icon">●●</span>
          <div class="tier-info">
            <div class="tier-name">Avanzado</div>
            <div class="tier-desc">Funciones completas</div>
          </div>
          <svg class="tier-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
            <polyline points="20,6 9,17 4,12"/>
          </svg>
        </div>
        <div class="ui-tier-menu-item${state.uiTier === 'pro' ? ' active' : ''}" data-tier="pro" role="menuitem">
          <span class="tier-icon">●●●</span>
          <div class="tier-info">
            <div class="tier-name">Pro</div>
            <div class="tier-desc">Todas las opciones</div>
          </div>
          <svg class="tier-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
            <polyline points="20,6 9,17 4,12"/>
          </svg>
        </div>
      </div>
    `;
  
    // Buscar buen lugar para insertar
    const bpmSection = topbar.querySelector(".topbar-bpm") || topbar.querySelector("#topbarBpm");
    if (bpmSection) {
      bpmSection.parentNode.insertBefore(selectorContainer, bpmSection);
    } else {
      topbar.appendChild(selectorContainer);
    }
  
    // Event listeners
    const tierMenu = selectorContainer.querySelector(".ui-tier-menu");
    if (!tierMenu) return;
    tierMenu.classList.add("ui-tier-menu-floating");
    document.body.appendChild(tierMenu);
  
    let tierMenuOpen = false;
    const closeTierMenu = () => {
      if (!tierMenuOpen) return;
      tierMenuOpen = false;
      tierMenu.classList.remove("open");
      selectorContainer.setAttribute("aria-expanded", "false");
    };
    const positionTierMenu = () => {
      const rect = selectorContainer.getBoundingClientRect();
      const menuRect = tierMenu.getBoundingClientRect();
      const viewportW = window.innerWidth || document.documentElement.clientWidth || 0;
      const viewportH = window.innerHeight || document.documentElement.clientHeight || 0;
      const margin = 8;
      const menuWidth = Math.max(menuRect.width || 240, 220);
      const menuHeight = Math.max(menuRect.height || 180, 120);
      const placeAbove = rect.bottom + margin + menuHeight > viewportH && rect.top > menuHeight + margin;
      const top = placeAbove
        ? Math.max(margin, rect.top - menuHeight - margin)
        : Math.min(viewportH - menuHeight - margin, rect.bottom + margin);
      const left = Math.max(margin, Math.min(viewportW - menuWidth - margin, rect.right - menuWidth));
      tierMenu.style.top = `${Math.round(top)}px`;
      tierMenu.style.left = `${Math.round(left)}px`;
      tierMenu.style.minWidth = `${Math.max(180, Math.round(rect.width))}px`;
    };
    const openTierMenu = () => {
      if (tierMenuOpen) return;
      tierMenuOpen = true;
      positionTierMenu();
      tierMenu.classList.add("open");
      selectorContainer.setAttribute("aria-expanded", "true");
    };
    const toggleTierMenu = () => {
      if (tierMenuOpen) closeTierMenu();
      else openTierMenu();
    };
  
    selectorContainer.addEventListener("click", (event) => {
      if (event.target.closest(".ui-tier-menu-item")) return;
      toggleTierMenu();
    });
  
    // Selección de tier
    tierMenu.querySelectorAll(".ui-tier-menu-item").forEach((menuItem) => {
      menuItem.addEventListener("click", () => {
        const selectedTier = menuItem.dataset.tier;
        setUiTier(selectedTier);
        closeTierMenu();
      });
    });
  
    // Cerrar menú al hacer click fuera
    document.addEventListener("click", (event) => {
      if (selectorContainer.contains(event.target) || tierMenu.contains(event.target)) return;
      closeTierMenu();
    });
  
    // Soporte de teclado
    selectorContainer.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggleTierMenu();
      } else if (event.key === "Escape") {
        closeTierMenu();
      }
    });
    window.addEventListener("resize", () => {
      if (!tierMenuOpen) return;
      positionTierMenu();
    });
    window.addEventListener("scroll", () => {
      if (!tierMenuOpen) return;
      positionTierMenu();
    }, { passive: true });
  
    // Aplicar tier inicial
    document.body.classList.add(`ui-tier-${state.uiTier}`);
  }

  window.initUiTierSelector = initUiTierSelector;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initUiTierSelector cargado');
})();
