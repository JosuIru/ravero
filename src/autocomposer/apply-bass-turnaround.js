/**
 * AUTO-COMPOSER — Bass Turnaround (Fase 1) · app.js:27143
 * Sobrescribe los ultimos 4 steps de la lineal de bajo con un turnaround cadencial.
 */
(function() {
  'use strict';

  function applyAutoComposerBassTurnaround(notesByStep, baseRoot, scale) {
    const STEPS = window.STEPS || 16;
    if (!Array.isArray(notesByStep) || notesByStep.length !== STEPS) return;
    // REGISTRO DE BAJO, NO DE PIANO (2026-08-25, quienSono() del usuario: la pista `bass`
    // alternaba 36 con 59-60 — un "bajo" en si3/do4). El turnaround corre DESPUÉS del
    // clamp de apply-bass-role (`Math.max(28, Math.min(57, …))`, el cap en A3 que mantiene
    // la línea dentro del registro y del rango bien muestreado del contrabajo) y reescribe
    // cuatro de los dieciséis pasos con su propio techo de 84: dos escritores de la misma
    // línea con varas distintas, y el último en escribir ganaba.
    // Se PLIEGA por octavas en vez de recortar: un clamp duro a 57 aplastaría degree2,
    // degree5 y la sensible contra el mismo techo y la cadencia dejaría de oírse como tal.
    const GRAVE_MIN = 28;
    const GRAVE_MAX = 57;
    const plegarAlRegistroDeBajo = (midi) => {
      let nota = Math.round(midi);
      while (nota > GRAVE_MAX) nota -= 12;
      while (nota < GRAVE_MIN) nota += 12;
      return nota;
    };
    const safeRoot = plegarAlRegistroDeBajo(baseRoot);
    const degree2 = safeRoot + (scale[1] ?? 2);
    const degree5 = safeRoot + (scale[4] ?? 7);
    const lead = safeRoot - 1;
    const shape = [degree2, degree5, lead, safeRoot];
    const targetSteps = [12, 13, 14, 15];
    targetSteps.forEach((step, idx) => {
      notesByStep[step] = plegarAlRegistroDeBajo(shape[idx]);
    });
  }

  window.applyAutoComposerBassTurnaround = applyAutoComposerBassTurnaround;
  console.log('[AutoComposer.ApplyBassTurnaround] Modulo cargado');
})();
