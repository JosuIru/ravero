/**
 * AUTO-MIGRATED: applyPatternSectionModifier (Fase 3)
 */
(function() {
  'use strict';

  function applyPatternSectionModifier(basePattern, modifier) {
    if (!modifier || !basePattern) return basePattern;
    // LO QUE EL GÉNERO NO TIENE, LA SECCIÓN NO LO INVENTA (2026-09-07, country: las palmas del
    // estribillo salían de aquí — `addSteps` sobre una fila de clap toda a cero). Una pista
    // vacía en el patrón base es una decisión del género; el modificador de sección solo
    // mueve golpes donde ya los hay.
    if (Array.isArray(basePattern) && basePattern.length && basePattern.every((v) => !v)) return basePattern;
  
    let pattern = [...basePattern];
    // `modifier.azar` (2026-10-28): un dado sembrado para que la misma sección dé el mismo patrón en cada compás.
    // Con Math.random el «feel» de la receta se volvía a sortear compás a compás y el bucle de club no volvía nunca.
    const azar = typeof modifier.azar === 'function' ? modifier.azar : Math.random;
  
    // Remover steps específicos
    if (modifier.removeSteps) {
      for (const step of modifier.removeSteps) {
        if (step < pattern.length) pattern[step] = 0;
      }
    }
  
    // Añadir steps específicos
    if (modifier.addSteps) {
      for (const step of modifier.addSteps) {
        if (step < pattern.length) pattern[step] = 1;
      }
    }
  
    // Aplicar densidad. OJO: la rama de aumentar (density > 1.0) estaba anidada
    // dentro de `if (pattern[i] === 1)` y luego comprobaba `pattern[i] === 0`
    // (imposible) → era código MUERTO y los buildups/drops/fills con density 1.2-2.0
    // no añadían ningún golpe. Ahora cada rama recorre el tipo de step que le toca:
    // reducir quita golpes existentes, aumentar rellena pasos vacíos.
    if (modifier.density !== undefined && modifier.density !== 1.0) {
      for (let i = 0; i < pattern.length; i++) {
        if (pattern[i] === 1 && modifier.density < 1.0) {
          // Reducir: probabilidad de quitar un golpe existente
          if (azar() > modifier.density) pattern[i] = 0;
        } else if (pattern[i] === 0 && modifier.density > 1.0) {
          // Aumentar: probabilidad de rellenar un paso vacío
          if (azar() < (modifier.density - 1.0)) pattern[i] = 1;
        }
      }
    }
  
    // Roll de snare/hihat para buildups
    if (modifier.roll && modifier.density > 1.0) {
      // Crear roll gradual (más denso hacia el final)
      for (let i = 8; i < 16; i++) {
        if (azar() < (i - 7) / 8) pattern[i] = 1;
      }
    }
  
    return pattern;
  }

  window.applyPatternSectionModifier = applyPatternSectionModifier;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyPatternSectionModifier cargado');
})();
