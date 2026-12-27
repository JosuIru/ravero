/**
 * ============================================================================
 *  NEON GRID MIXER - Navigation Controls UI Module
 * ============================================================================
 *  Gestión centralizada de event listeners de navegación.
 *
 *  Responsabilidades:
 *  - Sidebar Tab Buttons
 *  - Sidebar Collapse
 *  - File Protocol Modal Buttons
 *  - Dock Sidebar Toggle
 *  - Workspace Tools Toggle
 * ============================================================================
 */

(function() {
  'use strict';

  const listenerRegistry = new Map();
  let listenerIdCounter = 0;
  let isInitialized = false;

  function registerListener(elementId, eventType, handler, options) {
    var element = document.getElementById(elementId);
    if (!element) return false;
    var registryKey = elementId + ':' + eventType;
    var existingEntry = listenerRegistry.get(registryKey);
    if (existingEntry) {
      existingEntry.element.removeEventListener(eventType, existingEntry.handler, existingEntry.options);
    }
    element.addEventListener(eventType, handler, options);
    listenerRegistry.set(registryKey, { element: element, eventType: eventType, handler: handler, options: options, elementId: elementId });
    return true;
  }

  function registerListenerOnElements(selector, eventType, handler) {
    var elements = document.querySelectorAll(selector);
    var count = 0;
    elements.forEach(function(element, index) {
      var uniqueId = 'selector_' + (++listenerIdCounter);
      var registryKey = uniqueId + ':' + eventType;
      element.addEventListener(eventType, handler);
      listenerRegistry.set(registryKey, { element: element, eventType: eventType, handler: handler, selector: selector });
      count++;
    });
    return count;
  }

  function removeAllListeners() {
    listenerRegistry.forEach(function(entry) {
      if (entry.element) {
        entry.element.removeEventListener(entry.eventType, entry.handler, entry.options);
      }
    });
    listenerRegistry.clear();
    listenerIdCounter = 0;
  }

  // ============================================
  // SIDEBAR CONTROLS
  // ============================================

  function setupSidebarControls() {
    // Sidebar tab buttons
    registerListenerOnElements('.sidebar-btn[data-tab]', 'click', handleSidebarTabClick);

    // Sidebar collapse button
    registerListener('sidebarCollapseBtn', 'click', handleSidebarCollapseClick);
  }

  function handleSidebarTabClick(event) {
    var btn = event.currentTarget;
    var tab = btn.dataset.tab;
    if (typeof SidebarNavigation !== 'undefined' && SidebarNavigation.setActiveTab) {
      SidebarNavigation.setActiveTab(tab);
    }
  }

  function handleSidebarCollapseClick(event) {
    event.preventDefault();
    event.stopPropagation();

    if (window.innerWidth <= 900) {
      if (typeof setMobileSidebarOpen === 'function') {
        setMobileSidebarOpen(false);
      }
      return;
    }

    var appRoot = typeof getCachedSelector === 'function' ? getCachedSelector('.app') : document.querySelector('.app');
    if (appRoot) {
      appRoot.classList.toggle('sidebar-collapsed');
      var isCollapsed = appRoot.classList.contains('sidebar-collapsed');
      try {
        localStorage.setItem('sidebarCollapsed', isCollapsed ? '1' : '0');
      } catch (e) { /* ignore */ }
    }

    if (typeof updateSidebarCollapseUi === 'function') {
      updateSidebarCollapseUi();
    }
  }

  // ============================================
  // FILE PROTOCOL MODAL
  // ============================================

  function setupFileProtocolControls() {
    registerListener('fileProtocolOpenLocalhostBtn', 'click', handleFileProtocolOpenLocalhost);
    registerListener('fileProtocolCopyCmdBtn', 'click', handleFileProtocolCopyCmd);
    registerListener('fileProtocolCloseBtn', 'click', handleFileProtocolClose);
  }

  function handleFileProtocolOpenLocalhost() {
    window.open('http://localhost:8080', '_blank', 'noopener');
  }

  function handleFileProtocolCopyCmd() {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText('python3 -m http.server 8080').then(function() {
        if (typeof showToast === 'function') {
          showToast('Comando copiado: python3 -m http.server 8080', { severity: 'ok' });
        }
      }).catch(function() {
        if (typeof showToast === 'function') {
          showToast('No se pudo copiar el comando.', { severity: 'warn' });
        }
      });
    }
  }

  function handleFileProtocolClose() {
    var notice = document.getElementById('fileProtocolNotice');
    if (notice) notice.remove();
  }

  // ============================================
  // DOCK SIDEBAR & WORKSPACE TOOLS
  // ============================================

  function setupDockControls() {
    registerListener('dockSidebarToggle', 'click', handleDockSidebarToggle);
    registerListener('workspaceToolsCloseBtn', 'click', handleWorkspaceToolsToggle);
    registerListener('workspaceToolsToggleBtn', 'click', handleWorkspaceToolsToggle);
  }

  function handleDockSidebarToggle(event) {
    event.preventDefault();
    event.stopPropagation();

    if (window.innerWidth <= 900) {
      var sidebar = typeof getCachedSelector === 'function' 
        ? getCachedSelector('.app-sidebar') 
        : document.querySelector('.app-sidebar');
      var isOpen = sidebar && sidebar.classList.contains('mobile-open');
      if (typeof setMobileSidebarOpen === 'function') {
        setMobileSidebarOpen(!isOpen);
      }
    } else {
      if (typeof toggleWorkspaceToolsPanel === 'function') {
        toggleWorkspaceToolsPanel();
      }
    }
  }

  function handleWorkspaceToolsToggle() {
    if (typeof toggleWorkspaceToolsPanel === 'function') {
      toggleWorkspaceToolsPanel();
    }
  }

  // ============================================
  // API PÚBLICA
  // ============================================

  function init() {
    if (isInitialized) {
      console.warn('[NavigationControls] Ya inicializado');
      return;
    }

    setupSidebarControls();
    setupFileProtocolControls();
    setupDockControls();

    isInitialized = true;
    console.log('[NavigationControls] Inicializado con ' + listenerRegistry.size + ' listeners');
  }

  function destroy() {
    removeAllListeners();
    isInitialized = false;
    console.log('[NavigationControls] Destruido');
  }

  function refresh() {
    destroy();
    init();
  }

  function getStats() {
    var stats = { isInitialized: isInitialized, listenerCount: listenerRegistry.size, listeners: [] };
    listenerRegistry.forEach(function(entry, key) {
      stats.listeners.push({
        key: key,
        eventType: entry.eventType,
        elementExists: !!(entry.element && entry.element.isConnected)
      });
    });
    return stats;
  }

  window.NavigationControls = {
    init: init,
    destroy: destroy,
    refresh: refresh,
    getStats: getStats,
    registerListener: registerListener,
    registerListenerOnElements: registerListenerOnElements,
    removeAllListeners: removeAllListeners
  };

  console.log('[NavigationControls] Módulo cargado');
})();
