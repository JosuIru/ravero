/**
 * AUTO-MIGRATED: pumpSidechain (Fase 3)
 */
(function() {
  'use strict';

  function pumpSidechain(targetGainNode, time, amount, stepDur) {
    if (!targetGainNode || amount <= 0) return;
    const now = Math.max(0, Number(audioCtx?.currentTime) || 0);
    const safeTime = Math.max(0, Number.isFinite(Number(time)) ? Number(time) : now);
    const safeStepDur = Math.max(0.01, Number.isFinite(Number(stepDur)) ? Number(stepDur) : 0.125);
  
    // ====== SIDECHAIN MEJORADO: curva más musical y suave ======
    const floor = Math.max(0.15, 1 - amount * 0.88);
    // SIN CLIC (2026-09-17, oído: "chasquea… va con el bombo" en synthwave). 3 ms de ataque hundiendo un
    // bajo grave es un clic por construcción: el periodo de un La1 son 18 ms. Suelo de 8 ms; el golpe del
    // bombo tapa el ataque igual. Knob: window.SIDECHAIN_ATAQUE_MIN_S.
    const ataqueMinimo = Number.isFinite(Number(window.SIDECHAIN_ATAQUE_MIN_S)) ? Math.max(0.001, Number(window.SIDECHAIN_ATAQUE_MIN_S)) : 0.008;
    const attackTime = ataqueMinimo + (1 - amount) * 0.006;
    const holdTime = 0.015 + amount * 0.02; // Hold corto para punch
    const releaseTime = Math.max(0.005, Math.min(safeStepDur * 0.85, 0.08 + amount * 0.14));
  
    // Curva de release logarítmica para sensación más natural
    const releaseTarget = safeTime + attackTime + holdTime;
  
    // El ancla era `gain.value` leído AHORA y aplicado en `safeTime` (hasta ~100 ms en el futuro): si a esa
    // hora la curva del golpe anterior iba por otro valor, escalón seco = clic. cancelAndHoldAtTime congela el
    // valor que la automatización tendrá DE VERDAD en safeTime.
    const parametro = targetGainNode.gain;
    // EL ATAQUE EMPEZABA CIENTOS DE MS ANTES DEL BOMBO (2026-09-24, prueba aislada en Chrome y en Node:
    // con golpes cada 0,48 s la ganancia ya iba por 0,92 a 280 ms del golpe siguiente y la media caía a
    // 0,87). cancelAndHoldAtTime NO crea un punto cuando no hay ninguna curva en marcha —el caso normal
    // entre golpes, cuando la ganancia ya volvió a 1 con el setValueAtTime del final—, así que la rampa de
    // ataque de 8-14 ms arrancaba desde ese último evento: el bajo se hundía durante todo el tiempo en vez
    // de bombear con el golpe. Si el golpe llega con la recuperación anterior ya cerrada, se ancla el 1 en
    // su instante; si llega a mitad de otra curva, cancelAndHold sí sostiene el valor real.
    const finDelBombeoAnterior = Number(targetGainNode.__finDelBombeo) || 0;
    if (typeof parametro.cancelAndHoldAtTime === 'function') {
      parametro.cancelAndHoldAtTime(safeTime);
      if (safeTime >= finDelBombeoAnterior) parametro.setValueAtTime(1, safeTime);
    } else {
      parametro.cancelScheduledValues(safeTime);
      parametro.setValueAtTime(Math.max(0.0001, Number(parametro.value) || 1), safeTime);
    }
    targetGainNode.__finDelBombeo = safeTime + safeStepDur * 0.95;
  
    // Attack rápido
    targetGainNode.gain.linearRampToValueAtTime(floor, safeTime + attackTime);
  
    // Hold breve en el punto más bajo
    targetGainNode.gain.setValueAtTime(floor, releaseTarget);
  
    // Release con curva exponencial suave (más musical). Target = 1.0 (no 0.95): con
    // 0.95 el bajo quedaba ~0.45 dB por debajo entre golpes y la rampa tendía a ~0.96
    // antes del salto a 1.0 de la línea siguiente → micro-escalón por step. Tendiendo a
    // 1.0, el release recupera el nivel completo y el setValueAtTime final solo confirma.
    // τ ACOTADO a la ventana real de release (≥4.5τ antes del set final): con amount
    // alto y 16avos rápidos, τ=releaseTime*0.4 solo llegaba a ~70-85% cuando caía el
    // setValueAtTime(1) → escalón audible de +1.5-3 dB POR STEP en el bus del bajo.
    const releaseWindow = Math.max(0.01, (safeTime + safeStepDur * 0.95) - releaseTarget);
    const releaseTau = Math.min(releaseTime * 0.4, releaseWindow / 4.5);
    targetGainNode.gain.setTargetAtTime(1, releaseTarget, releaseTau);

    // Asegurar que vuelve a 1 al final (con τ acotado, la curva ya ha convergido aquí)
    targetGainNode.gain.setValueAtTime(1, safeTime + safeStepDur * 0.95);
  }

  window.pumpSidechain = pumpSidechain;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] pumpSidechain cargado');
})();
