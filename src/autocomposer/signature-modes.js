/**
 * SIGNATURE MODES — identidad propia, no solo imitación de géneros (punto 4
 * del plan de puntuaciones). Un modo firma es un CRUCE CURADO: primario +
 * secundario + blend fijados con intención (no fusión aleatoria), más el mood
 * de sesión que le pega. Se apoya en la maquinaria existente:
 *   - fusión por capas (autoComposerSecondaryGenre/Blend → genre-mixer:
 *     el lead ancla el primario, la capa secundaria trae el otro mundo)
 *   - motor de tema (el peak con tema aumentado ya es de serie en F3)
 *   - mood de sesión (session-mood.js) para la rotación de recetas
 *
 * v1 con tres modos; calibración fina pendiente de oído (los blends son
 * puntos de partida). Selección desde el selector 🎚 de la topbar (optgroup
 * "Modos firma") o window.applySignatureMode(id). Elegir un mood normal
 * deshace la fusión del modo (predecible: el selector dice lo que suena).
 */
(function () {
  'use strict';

  const SIGNATURE_MODES = {
    'firma-trance-celta': {
      label: 'Trance celta',
      primario: 'trance', secundario: 'celtic', blend: 0.45,
      mood: 'general',
      // El hook-que-vuelve del trance + la tonada modal celta: el motor de
      // tema (activo en ambos pilotos) hace la apoteosis aumentada de serie.
    },
    'firma-ritual-industrial': {
      label: 'Ritual industrial',
      primario: 'industrial', secundario: 'arabic', blend: 0.4,
      mood: 'general',
      // Metal-perc real + muro sintético sobre el mundo modal del maqam:
      // el ritual = pulso máquina con alma antigua.
    },
    'firma-atlantico-oscuro': {
      label: 'Atlántico oscuro',
      primario: 'celtic', secundario: 'dark', blend: 0.35,
      mood: 'emocional',
      // El folk atlántico con sombra: aires/lamentos más presentes (mood
      // emocional) y la capa dark debajo del fiddle/gaita.
    },
  };

  function applySignatureMode(id) {
    const modo = SIGNATURE_MODES[id];
    if (!modo || typeof window.state === 'undefined' || !window.state) return false;
    // Cambiar el PRIMARIO por la misma vía que el usuario: el select pro
    // #autoComposerGenre — su handler fija autoComposerGenre + el manual-lock
    // (sin el lock, la rotación automática pisaba el modo en segundos).
    const selGenero = document.getElementById('autoComposerGenre');
    if (selGenero) {
      selGenero.value = modo.primario;
      selGenero.dispatchEvent(new Event('change'));
    } else if (typeof window.applyAutoComposerGenreImmediate === 'function') {
      window.applyAutoComposerGenreImmediate(modo.primario, { smoothTransition: true, userInitiated: true });
    } else {
      // ARBITRAJE (2026-07-09): el último fallback (sin DOM ni applyImmediate) va
      // por el setter canónico en modo manual — fija también el lock, igual que
      // el handler del select de la ruta principal (ver comentario de arriba).
      window.setAutoComposerGenre(modo.primario);
    }
    window.state.autoComposerSecondaryGenre = modo.secundario;
    window.state.autoComposerGenreBlend = modo.blend;
    if (typeof window.setSessionMood === 'function') window.setSessionMood(modo.mood);
    window.__signatureMode = id;
    // Reflejar en los controles de mezcla si están montados.
    const selSecundario = document.getElementById('autoComposerSecondaryGenre');
    if (selSecundario) selSecundario.value = modo.secundario;
    // OJO: el slider es min=0 max=1 step=0.05 (NO porcentaje) — escribir "45"
    // lo clampaba a 1 y la UI decía 100% con el estado en 0.45.
    const sliderBlend = document.getElementById('autoComposerGenreBlend');
    if (sliderBlend) sliderBlend.value = String(modo.blend);
    const rotuloBlend = document.getElementById('autoComposerGenreBlendValue');
    if (rotuloBlend) rotuloBlend.textContent = Math.round(modo.blend * 100) + '%';
    if (typeof window.showToast === 'function') {
      window.showToast('Modo firma: ' + modo.label, { severity: 'info' });
    }
    return true;
  }

  function clearSignatureMode() {
    if (!window.__signatureMode || typeof window.state === 'undefined' || !window.state) return;
    window.state.autoComposerSecondaryGenre = 'none';
    window.state.autoComposerGenreBlend = 0;
    window.__signatureMode = null;
    const selSecundario = document.getElementById('autoComposerSecondaryGenre');
    if (selSecundario) selSecundario.value = 'none';
  }

  window.applySignatureMode = applySignatureMode;
  window.clearSignatureMode = clearSignatureMode;
})();
