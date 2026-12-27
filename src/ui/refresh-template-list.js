/**
 * AUTO-MIGRATED: refreshTemplateList (Fase 3)
 */
(function() {
  'use strict';

  function refreshTemplateList() {
    const templateListEl = document.getElementById('templateList');
    if (!templateListEl) return;
  
    const savedTemplates = safeJsonParse(localStorage.getItem('ngmixer_templates'), {});
    const allTemplates = { ...PROJECT_TEMPLATES, ...savedTemplates };
  
    // Nombre, icono e id vienen de localStorage (plantillas guardadas por el usuario): escapados, y el id va en un
    // data- en vez de dentro de un onclick (un apóstrofo en el nombre rompía el clic o metía código).
    templateListEl.innerHTML = Object.entries(allTemplates).map(([id, template]) => `
      <div class="template-item" data-template-id="${escaparHtml(id)}">
        <span class="template-icon">${escaparHtml(template.icon || '📁')}</span>
        <span class="template-name">${escaparHtml(template.name)}</span>
        ${!PROJECT_TEMPLATES[id] ? `<button class="template-delete-btn" data-template-id="${escaparHtml(id)}">✕</button>` : ''}
      </div>
    `).join('');
    templateListEl.querySelectorAll('.template-item').forEach((fila) => {
      fila.addEventListener('click', () => loadTemplate(fila.dataset.templateId));
    });
    templateListEl.querySelectorAll('.template-delete-btn').forEach((boton) => {
      boton.addEventListener('click', (evento) => { evento.stopPropagation(); deleteTemplate(boton.dataset.templateId); });
    });
  }

  function escaparHtml(texto) {
    return String(texto == null ? '' : texto).replace(/[&<>"']/g, (caracter) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[caracter]));
  }

  window.refreshTemplateList = refreshTemplateList;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshTemplateList cargado');
})();
