/**
 * ============================================================================
 *  AUTO-COMPOSER — Apply Visualizer & Sonify (Fase 1)
 * ============================================================================
 *  Extraído de app.js:27192-27289.
 *
 *  Funciones migradas:
 *   - applyAutoComposerVisualizer(genreKey, intensity)
 *   - applyAutoComposerSonify(genreKey, intensity)
 * ============================================================================
 */

(function() {
  'use strict';

  function applyAutoComposerVisualizer(genreKey, intensity) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_VISUALIZER_PROFILES || {};
    const vizProfile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (Math.random() > 0.08 + intensity * 0.07) return actions;   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): el visualizador no suena

    const glowInput = document.getElementById("vizGlow");
    if (glowInput) {
      const current = parseFloat(glowInput.value) || 0.5;
      const target = (vizProfile.glow || 0.5) * (0.7 + intensity * 0.5);
      glowInput.value = String(clamp(lerp(current, target, 0.25), 0, 1));
      glowInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const trailsInput = document.getElementById("vizTrails");
    if (trailsInput) {
      const current = parseFloat(trailsInput.value) || 0.5;
      const target = (vizProfile.trails || 0.5) * (0.8 + intensity * 0.3);
      trailsInput.value = String(clamp(lerp(current, target, 0.2), 0, 1));
      trailsInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const smoothInput = document.getElementById("vizSmoothing");
    if (smoothInput && Math.random() < 0.1) {
      const current = parseFloat(smoothInput.value) || 0.5;
      const target = 0.8 - intensity * 0.5;
      smoothInput.value = String(clamp(lerp(current, target, 0.15), 0.1, 0.95));
      smoothInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const colorInput = document.getElementById("vizColor");
    if (colorInput && Math.random() < 0.05) {
      const colorMap = {
        red: "#ff3333", cyan: "#00ffff", green: "#33ff33", purple: "#aa33ff",
        rainbow: "#ff00ff", orange: "#ff8800", pink: "#ff66aa", blue: "#3366ff",
        warm: "#ffaa44", yellow: "#ffff33"
      };
      const targetColor = colorMap[vizProfile.color] || "#00ffff";
      colorInput.value = targetColor;
      colorInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    return actions;
  }

  function applyAutoComposerSonify(genreKey, intensity) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_SONIFY_PROFILES || {};
    const sonifyProfile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (Math.random() > 0.06 + intensity * 0.04) return actions;

    const morphInput = document.getElementById("sonifyMorph");
    if (morphInput) {
      const current = parseFloat(morphInput.value) || 0.5;
      const target = (sonifyProfile.morph || 0.5) * (0.8 + intensity * 0.4);
      morphInput.value = String(clamp(lerp(current, target, 0.2), 0, 1));
      morphInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const droneInput = document.getElementById("sonifyDroneLevel");
    if (droneInput) {
      const current = parseFloat(droneInput.value) || 0.3;
      const target = (sonifyProfile.droneLevel || 0.3) * (0.6 + intensity * 0.6);
      droneInput.value = String(clamp(lerp(current, target, 0.15), 0, 0.8));
      droneInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const materialSelect = document.getElementById("sonifyMaterial");
    if (materialSelect && Math.random() < 0.03) {
      const options = Array.from(materialSelect.options);
      const matchOpt = options.find(o => o.value === sonifyProfile.material || o.textContent.toLowerCase().includes(sonifyProfile.material));
      if (matchOpt) {
        materialSelect.value = matchOpt.value;
        materialSelect.dispatchEvent(new Event("change", { bubbles: true }));
        actions++;
      }
    }

    return actions;
  }

  window.applyAutoComposerVisualizer = applyAutoComposerVisualizer;
  window.applyAutoComposerSonify = applyAutoComposerSonify;

  console.log('[AutoComposer.ApplyViz] Modulo cargado (2 funciones)');

})();
