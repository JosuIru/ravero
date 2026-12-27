/**
 * MOOD DE SESIÓN — selector de intención para la rotación de recetas.
 *
 * "Que la app no solo genere bien, sino que cada canción tenga intención":
 * el mood sesga la rotación de recetas (pickSongRecipe) sin quitar variedad.
 *   general   — el equilibrio de siempre (~20% calma, todas las danzas)
 *   emocional — invita a aires/lamentos (~55% calma) y danzas suaves
 *   festival  — llena la pista (calma ~4%, danzas de energía alta primero)
 *
 * Persistido en localStorage (NGM_SESSION_MOOD); consumido vía
 * window.SESSION_MOOD. UI: <select id="sessionMoodSelect"> en la topbar.
 */
(function () {
  'use strict';

  const CLAVE_LS = 'NGM_SESSION_MOOD';
  const esValido = (m) => /^(general|emocional|festival)$/.test(String(m || ''));

  function setSessionMood(mood) {
    const valor = esValido(mood) ? mood : 'general';
    window.SESSION_MOOD = valor;
    try { localStorage.setItem(CLAVE_LS, valor); } catch (e) { /* privado */ }
    const sel = document.getElementById('sessionMoodSelect');
    if (sel && sel.value !== valor) sel.value = valor;
    if (typeof window.showToast === 'function') {
      const textos = { general: 'Mood: equilibrio', emocional: 'Mood: emocional — más aires y lamentos', festival: 'Mood: festival — danzas arriba' };
      window.showToast(textos[valor], { severity: 'info' });
    }
  }

  // Router del selector 🎚: los valores firma-* son SIGNATURE MODES (cruces
  // curados, signature-modes.js); un mood normal deshace la fusión del modo
  // (predecible: el selector dice lo que suena).
  function onSessionMoodSelect(valor) {
    if (/^firma-/.test(String(valor || '')) && typeof window.applySignatureMode === 'function') {
      window.applySignatureMode(valor);
      return;
    }
    if (typeof window.clearSignatureMode === 'function') window.clearSignatureMode();
    setSessionMood(valor);
  }

  let guardado = 'general';
  try { guardado = localStorage.getItem(CLAVE_LS) || 'general'; } catch (e) { /* privado */ }
  window.SESSION_MOOD = esValido(guardado) ? guardado : 'general';
  window.setSessionMood = setSessionMood;
  window.onSessionMoodSelect = onSessionMoodSelect;

  const sincronizarUi = () => {
    const sel = document.getElementById('sessionMoodSelect');
    if (sel) sel.value = window.SESSION_MOOD;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sincronizarUi, { once: true });
  else sincronizarUi();
})();
