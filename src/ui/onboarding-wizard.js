/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                 RAVERO - Onboarding Wizard                                ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Tutorial interactivo para nuevos usuarios.                              ║
 * ║  Guía paso a paso con highlights de elementos y tooltips.                ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  const STORAGE_KEY = 'ngmixer_onboarding_completed';
  const STORAGE_VERSION = 'v1';

  // Definición de los pasos del onboarding
  const ONBOARDING_STEPS = [
    {
      id: 'welcome',
      type: 'modal',
      title: 'Bienvenido al estudio de Ravero',
      subtitle: 'La mesa completa: lo que el AutoDJ compone, a la vista y a mano',
      features: [
        { icon: '🎹', title: 'Secuenciador', desc: 'Activa pasos y escribe tus propios ritmos' },
        { icon: '🎛️', title: 'Mezclador', desc: 'Volumen, panorama, efectos y automatización por pista' },
        { icon: '🎚️', title: 'AutoDJ', desc: 'Compone por género mientras suena: tú diriges, él toca' }
      ]
    },
    {
      id: 'play-button',
      type: 'highlight',
      target: '#playBtn',
      title: 'Tocar',
      description: 'Pulsa «Tocar» o la barra espaciadora para que empiece a sonar.',
      position: 'bottom'
    },
    {
      id: 'step-grid',
      type: 'highlight',
      target: '#stepGridPro',  // FIX: el elemento real es id=stepGridPro / class=step-grid-pro; antes '.step-grid' (clase inexistente) → querySelector null → el paso se saltaba
      title: 'Secuenciador por pasos',
      description: 'Haz clic en los cuadros para encender o apagar notas. Cada fila es un instrumento.',
      position: 'top'
    },
    {
      id: 'mixer',
      type: 'highlight',
      target: '.channel:first-child',
      title: 'Canal del mezclador',
      description: 'Ajusta volumen, panorama y filtro de cada instrumento. Con M lo silencias y con S lo oyes solo.',
      position: 'left'
    },
    {
      id: 'auto-dj',
      type: 'highlight',
      target: '#autoDjHeaderBtn',
      title: 'AutoDJ',
      description: 'Activa el AutoDJ: elige un género y compone la canción compás a compás mientras suena.',
      position: 'bottom'
    },
    {
      id: 'bpm',
      type: 'highlight',
      target: '.tempo-wrap',
      title: 'Tempo (BPM)',
      description: 'Ajusta la velocidad de la música. Arrastra el deslizador o haz doble clic para escribir un valor.',
      position: 'bottom'
    },
    {
      id: 'complete',
      type: 'modal',
      title: '¡Listo para crear!',
      subtitle: 'Ya conoces lo básico',
      features: [
        { icon: '⌨️', title: 'Atajos de teclado', desc: 'Espacio = tocar o parar, 1-5 = cambiar de pista' },
        { icon: '💾', title: 'Guardar proyecto', desc: 'Ctrl+S guarda tu sesión en el navegador' },
        { icon: '❓', title: 'Más ayuda', desc: 'Haz clic en «Tutorial» para ver esta guía de nuevo' }
      ]
    }
  ];

  let currentStep = 0;
  let overlayEl = null;
  let highlightEl = null;
  let tooltipEl = null;
  let isActive = false;
  // Hoisteado a ámbito de módulo: attachStepListeners se llama una vez POR PASO,
  // así que cleanup() debe poder retirar el listener anterior (evita disparos
  // múltiples de completeOnboarding por fuga de listeners de keydown).
  let escHandler = null;

  /**
   * Verifica si el onboarding ya fue completado
   */
  function isOnboardingCompleted() {
    // Un Ravero de la red (?seguir=: el móvil que toca pistas o hace de altavoz) no es alguien que
    // estrena el estudio: el tutorial tapaba el panel del seguidor y su «Activar el sonido» (06-10).
    if (/[?&]seguir=/.test(location.search)) return true;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored === STORAGE_VERSION;
    } catch (e) {
      return false;
    }
  }

  /**
   * Marca el onboarding como completado
   */
  function markOnboardingCompleted() {
    try {
      localStorage.setItem(STORAGE_KEY, STORAGE_VERSION);
    } catch (e) {
      console.warn('[Onboarding] No se pudo guardar estado');
    }
  }

  /**
   * Resetea el estado del onboarding
   */
  function resetOnboarding() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      // Ignorar
    }
  }

  /**
   * Inicia el onboarding wizard
   */
  function startOnboarding() {
    if (isActive) return;
    isActive = true;
    currentStep = 0;
    showStep(currentStep);
  }

  /**
   * Muestra el paso actual
   */
  function showStep(stepIndex) {
    const step = ONBOARDING_STEPS[stepIndex];
    if (!step) {
      completeOnboarding();
      return;
    }

    cleanup();

    if (step.type === 'modal') {
      showModalStep(step, stepIndex);
    } else if (step.type === 'highlight') {
      showHighlightStep(step, stepIndex);
    }
  }

  /**
   * Muestra un paso tipo modal
   */
  function showModalStep(step, stepIndex) {
    overlayEl = document.createElement('div');
    overlayEl.className = 'onboarding-overlay';
    overlayEl.setAttribute('role', 'dialog');
    overlayEl.setAttribute('aria-modal', 'true');
    overlayEl.setAttribute('aria-labelledby', 'onboarding-title');

    const isLastStep = stepIndex === ONBOARDING_STEPS.length - 1;
    const featuresHtml = step.features ? step.features.map(f => `
      <div class="onboarding-feature">
        <span class="onboarding-feature-icon">${f.icon}</span>
        <div class="onboarding-feature-text">
          <h3>${f.title}</h3>
          <p>${f.desc}</p>
        </div>
      </div>
    `).join('') : '';

    // «Omitir» también en el primer paso: ahí es donde quien ya conoce la mesa quiere salir.
    overlayEl.innerHTML = `
      <div class="onboarding-card">
        <div class="onboarding-header">
          <h2 id="onboarding-title">${step.title}</h2>
          <p>${step.subtitle || ''}</p>
        </div>
        <div class="onboarding-step-indicator">
          ${ONBOARDING_STEPS.map((_, i) => `
            <div class="onboarding-step-dot ${i === stepIndex ? 'active' : ''} ${i < stepIndex ? 'completed' : ''}"></div>
          `).join('')}
        </div>
        <div class="onboarding-content">
          ${featuresHtml}
        </div>
        <div class="onboarding-actions">
          <button class="onboarding-skip" data-action="skip">Omitir tutorial</button>
          <button class="btn btn-primary" data-action="${isLastStep ? 'complete' : 'next'}">
            ${isLastStep ? 'Empezar a crear' : 'Siguiente'}
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlayEl);
    attachStepListeners();

    // Focus en el botón principal
    overlayEl.querySelector('.btn-primary')?.focus();
  }

  /**
   * Muestra un paso tipo highlight
   */
  function showHighlightStep(step, stepIndex) {
    const targetEl = document.querySelector(step.target);
    const rect = targetEl ? targetEl.getBoundingClientRect() : null;
    // Saltar si el target NO existe O no está visible/maquetado (p.ej. su panel está
    // cerrado): con rect (0,0,0,0) el spotlight sale como una cajita en la esquina
    // superior izquierda y el tooltip se va fuera de pantalla → bloqueaba el tutorial.
    const targetVisible = !!rect && rect.width > 4 && rect.height > 4 &&
      rect.bottom > 0 && rect.right > 0 &&
      rect.top < window.innerHeight && rect.left < window.innerWidth;
    if (!targetVisible) {
      nextStep();
      return;
    }

    const padding = 8;

    // Crear highlight
    highlightEl = document.createElement('div');
    highlightEl.className = 'onboarding-highlight';
    highlightEl.style.cssText = `
      left: ${rect.left - padding}px;
      top: ${rect.top - padding}px;
      width: ${rect.width + padding * 2}px;
      height: ${rect.height + padding * 2}px;
    `;
    document.body.appendChild(highlightEl);

    // Crear tooltip
    tooltipEl = document.createElement('div');
    tooltipEl.className = `onboarding-tooltip ${step.position || 'bottom'}`;
    tooltipEl.setAttribute('role', 'tooltip');

    const isLastHighlight = stepIndex === ONBOARDING_STEPS.length - 2;

    tooltipEl.innerHTML = `
      <h4 style="margin: 0 0 8px 0; color: var(--accent);">${step.title}</h4>
      <p style="margin: 0 0 16px 0; color: var(--text); font-size: 0.9rem;">${step.description}</p>
      <div class="onboarding-step-indicator" style="margin-bottom: 12px;">
        ${ONBOARDING_STEPS.map((_, i) => `
          <div class="onboarding-step-dot ${i === stepIndex ? 'active' : ''} ${i < stepIndex ? 'completed' : ''}"></div>
        `).join('')}
      </div>
      <div style="display: flex; justify-content: space-between; gap: 8px;">
        <button class="onboarding-skip" data-action="skip">Omitir</button>
        <div style="display: flex; gap: 8px;">
          ${stepIndex > 1 ? '<button class="btn btn-small" data-action="prev">Anterior</button>' : ''}
          <button class="btn btn-small btn-primary" data-action="next">${isLastHighlight ? 'Finalizar' : 'Siguiente'}</button>
        </div>
      </div>
    `;

    // Posicionar tooltip
    positionTooltip(tooltipEl, rect, step.position || 'bottom');
    document.body.appendChild(tooltipEl);

    attachStepListeners();

    // Scroll el elemento a la vista si es necesario
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /**
   * Posiciona el tooltip relativo al elemento target
   */
  function positionTooltip(tooltip, targetRect, position) {
    const tooltipWidth = 320;
    const gap = 16;

    let left, top;

    switch (position) {
      case 'top':
        left = targetRect.left + targetRect.width / 2 - tooltipWidth / 2;
        // Si no cabe arriba, colocar DEBAJO: el translateY(-100%) restaría la altura del
        // tooltip y lo sacaría de pantalla por arriba (el clamp top>=16 no lo compensa).
        if (targetRect.top < 220) {
          top = targetRect.bottom + gap;
        } else {
          top = targetRect.top - gap;
          tooltip.style.transform = 'translateY(-100%)';
        }
        break;
      case 'bottom':
        left = targetRect.left + targetRect.width / 2 - tooltipWidth / 2;
        top = targetRect.bottom + gap;
        break;
      case 'left':
        left = targetRect.left - tooltipWidth - gap;
        top = targetRect.top + targetRect.height / 2;
        tooltip.style.transform = 'translateY(-50%)';
        break;
      case 'right':
        left = targetRect.right + gap;
        top = targetRect.top + targetRect.height / 2;
        tooltip.style.transform = 'translateY(-50%)';
        break;
      default:
        left = targetRect.left;
        top = targetRect.bottom + gap;
    }

    // Mantener dentro de la ventana
    left = Math.max(16, Math.min(window.innerWidth - tooltipWidth - 16, left));
    top = Math.max(16, top);

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
    tooltip.style.width = `${tooltipWidth}px`;
  }

  /**
   * Adjunta event listeners a los botones del paso actual
   */
  function attachStepListeners() {
    const container = overlayEl || tooltipEl;
    if (!container) return;

    container.addEventListener('click', (e) => {
      const action = e.target.dataset.action;
      if (action === 'next') {
        nextStep();
      } else if (action === 'prev') {
        prevStep();
      } else if (action === 'skip') {
        completeOnboarding({ omitido: true });
      } else if (action === 'complete') {
        completeOnboarding();
      }
    });

    // Cerrar con Escape. Retira primero el listener del paso anterior (si existe)
    // para no acumular handlers que disparan completeOnboarding varias veces.
    if (escHandler) document.removeEventListener('keydown', escHandler);
    escHandler = (e) => {
      if (e.key === 'Escape') {
        completeOnboarding({ omitido: true });
      }
    };
    document.addEventListener('keydown', escHandler);
  }

  /**
   * Avanza al siguiente paso
   */
  function nextStep() {
    currentStep++;
    showStep(currentStep);
  }

  /**
   * Retrocede al paso anterior
   */
  function prevStep() {
    if (currentStep > 0) {
      currentStep--;
      showStep(currentStep);
    }
  }

  /**
   * Completa el onboarding
   */
  function completeOnboarding({ omitido = false } = {}) {
    cleanup();
    markOnboardingCompleted();
    isActive = false;
    // La tarjeta de primer uso (first-run-hint.js) cuenta lo mismo en tres líneas: tras el
    // tutorial —visto u omitido— salía encima como un segundo tutorial. Se da por vista.
    try { localStorage.setItem('mmOnboarded', '1'); } catch (_e) { /* sin almacenamiento */ }
    document.getElementById('firstRunHint')?.remove();

    if (typeof showToast === 'function') {
      showToast(omitido
        ? 'Tutorial omitido. Pulsa "Tutorial" si quieres verlo.'
        : 'Tutorial completado. Pulsa "Tutorial" para verlo de nuevo.', { severity: 'ok' });
    }
  }

  /**
   * Limpia elementos del DOM
   */
  function cleanup() {
    if (escHandler) {
      document.removeEventListener('keydown', escHandler);
      escHandler = null;
    }
    if (overlayEl) {
      overlayEl.remove();
      overlayEl = null;
    }
    if (highlightEl) {
      highlightEl.remove();
      highlightEl = null;
    }
    if (tooltipEl) {
      tooltipEl.remove();
      tooltipEl = null;
    }
  }

  /**
   * Auto-inicia el onboarding para nuevos usuarios
   */
  function autoStartOnboarding() {
    // Esperar a que la app esté lista
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(checkAndStart, 1500);
      });
    } else {
      setTimeout(checkAndStart, 1500);
    }

    // El tutorial enseña el ESTUDIO: con la portada, la radio o la fachada móvil delante se
    // montaba detrás, invisible o asomando borroso tras el panel de radio. Espera a que el
    // estudio sea lo que se ve; si nunca lo es (oyente de radio), nunca aparece.
    function estudioALaVista() {
      const clases = document.body.classList;
      return !clases.contains('sm-active') && !clases.contains('mdj-active')
        && !document.getElementById('renderAheadPanel');
    }

    function checkAndStart() {
      if (isOnboardingCompleted()) return;
      if (!estudioALaVista()) { setTimeout(checkAndStart, 2000); return; }
      startOnboarding();
    }
  }

  // Conectar con botón de tutorial existente
  document.addEventListener('DOMContentLoaded', () => {
    const tutorialBtn = document.getElementById('tutorialBtn');
    if (tutorialBtn) {
      tutorialBtn.addEventListener('click', () => {
        resetOnboarding();
        startOnboarding();
      });
    }
  });

  // Auto-iniciar para nuevos usuarios
  autoStartOnboarding();

  console.log('[Onboarding] Wizard inicializado');

})();
