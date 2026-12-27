/**
 * AUTO-MIGRATED: updateUiTierSelector (Fase 3)
 */
(function() {
  'use strict';

  function updateUiTierSelector() {
    const selectorElement = document.getElementById("uiTierSelector");
    if (!selectorElement) return;
  
    const tierValueElement = selectorElement.querySelector(".tier-value");
    if (tierValueElement) {
      tierValueElement.textContent = UI_TIER_LABELS[state.uiTier]?.name || UI_TIER_LABELS.essential.name;
    }
  
    // Actualizar items del menú
    const menuItems = document.querySelectorAll(".ui-tier-menu-item");
    menuItems.forEach((menuItem) => {
      const menuItemTier = menuItem.dataset.tier;
      menuItem.classList.toggle("active", menuItemTier === state.uiTier);
    });
  }

  window.updateUiTierSelector = updateUiTierSelector;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateUiTierSelector cargado');
})();
