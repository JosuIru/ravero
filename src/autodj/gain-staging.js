/**
 * ============================================================================
 * AUTO DJ GAIN STAGING
 * Sistema de gestión de ganancia para evitar saturación
 * ============================================================================
 */

(function() {
  'use strict';
  // Sin saltos (02-10, auditoría de sonido): niveles que suenan, con rampa corta; sin contexto corriendo, tal cual.
  const moverSuave = (param, valor) => {
    const ctx = window.audioCtx || null;
    if (ctx && ctx.state === 'running' && typeof param.setTargetAtTime === 'function') param.setTargetAtTime(valor, ctx.currentTime, 0.03);
    else param.value = valor;
  };

  // ============================================
  // CONSTANTES DE LÍMITES SEGUROS
  // ============================================

  // OJO (2026-12-17, espiado en metal: 16 escrituras de aquí frente a 4 de apply-drums-vel y 2 de apply-voicing):
  // el deslizador #drive va de 0 a 30 con paso 1 y este tope es de la escala 0-1 → cada compás deja el drive del
  // máster en 1, sea cual sea el `drive` del tono del género o del perfil de batería. Es así desde abril y es el sonido
  // que el usuario conoce; cambiar el tope cambia TODOS los géneros a la vez: solo con su oído.
  const AUTO_DJ_SAFE_LIMITS = window.AUTO_DJ_SAFE_LIMITS || {
    drive: 0.7,
    fuzz: 0.5,
    masterComp: 0.8,
    sidechain: 0.75,
    busDrums: 1.15,
    busMusic: 1.1,
    returnReverb: 0.6,
    returnDelay: 0.55,
    masterCeiling: 0.92,
    eqBoost: 6,
  };

  // ============================================
  // APPLY AUTO COMPOSER GAIN STAGING
  // Aplica gain staging para evitar saturación
  // ============================================

  function applyAutoComposerGainStaging() {
    const state = window.state || {};
    const limits = AUTO_DJ_SAFE_LIMITS;
    let corrections = 0;

    // Verificar y corregir drive
    const driveInput = document.getElementById("drive");
    if (driveInput) {
      const current = parseFloat(driveInput.value) || 0;
      if (current > limits.drive) {
        driveInput.value = String(limits.drive);
        state.drive = limits.drive;
        safeCall(window.queueUiElementEvent, driveInput, "input");
        corrections++;
      }
    }

    // Verificar y corregir fuzz
    const fuzzInput = document.getElementById("masterFuzz");
    if (fuzzInput) {
      const current = parseFloat(fuzzInput.value) || 0;
      if (current > limits.fuzz) {
        fuzzInput.value = String(limits.fuzz);
        state.masterFuzz = limits.fuzz;
        safeCall(window.queueUiElementEvent, fuzzInput, "input");
        corrections++;
      }
    }

    // Verificar compresión excesiva
    const compInput = document.getElementById("masterComp");
    if (compInput) {
      const current = parseFloat(compInput.value) || 0;
      if (current > limits.masterComp) {
        compInput.value = String(limits.masterComp);
        state.masterComp = limits.masterComp;
        safeCall(window.queueUiElementEvent, compInput, "input");
        corrections++;
      }
    }

    // Verificar sidechain excesivo
    const sidechainInput = document.getElementById("sidechain");
    if (sidechainInput) {
      const current = parseFloat(sidechainInput.value) || 0;
      if (current > limits.sidechain) {
        sidechainInput.value = String(limits.sidechain);
        state.sidechain = limits.sidechain;
        safeCall(window.queueUiElementEvent, sidechainInput, "input");
        corrections++;
      }
    }

    // Verificar buses de volumen
    const busDrumsInput = document.getElementById("busDrumsVol");
    if (busDrumsInput) {
      const current = parseFloat(busDrumsInput.value) || 1;
      if (current > limits.busDrums) {
        busDrumsInput.value = String(limits.busDrums);
        safeCall(window.queueUiElementEvent, busDrumsInput, "input");
        corrections++;
      }
    }

    const busMusicInput = document.getElementById("busMusicVol");
    if (busMusicInput) {
      const current = parseFloat(busMusicInput.value) || 1;
      if (current > limits.busMusic) {
        busMusicInput.value = String(limits.busMusic);
        safeCall(window.queueUiElementEvent, busMusicInput, "input");
        corrections++;
      }
    }

    // Verificar reverb/delay returns
    const reverbReturn = document.getElementById("returnReverbLevel");
    if (reverbReturn) {
      const current = parseFloat(reverbReturn.value) || 0;
      if (current > limits.returnReverb) {
        reverbReturn.value = String(limits.returnReverb);
        state.returnReverbLevel = limits.returnReverb;
        if (window.fxReverbWet) moverSuave(window.fxReverbWet.gain, limits.returnReverb);
        safeCall(window.queueUiElementEvent, reverbReturn, "input");
        corrections++;
      }
    }

    const delayReturn = document.getElementById("returnDelayLevel");
    if (delayReturn) {
      const current = parseFloat(delayReturn.value) || 0;
      if (current > limits.returnDelay) {
        delayReturn.value = String(limits.returnDelay);
        state.returnDelayLevel = limits.returnDelay;
        if (window.fxDelayWet) moverSuave(window.fxDelayWet.gain, limits.returnDelay);
        safeCall(window.queueUiElementEvent, delayReturn, "input");
        corrections++;
      }
    }

    // Verificar ceiling (headroom). masterCeiling es un MÁXIMO de seguridad, NO un
    // mínimo: antes forzaba el ceiling hacia ARRIBA (current < limit → subir a 0.92),
    // lo que QUITABA el headroom que el mastering por género/fase baja a propósito en
    // partes intensas. Ahora solo recortamos hacia ABAJO si excede el límite → se
    // respeta el ceiling bajo (más aire) y se garantiza el techo de seguridad.
    const ceilingInput = document.getElementById("masterCeiling");
    if (ceilingInput) {
      const current = parseFloat(ceilingInput.value) || 0.95;
      if (current > limits.masterCeiling) {
        ceilingInput.value = String(limits.masterCeiling);
        safeCall(window.queueUiElementEvent, ceilingInput, "input");
        corrections++;
      }
    }

    // Verificar EQ extremos
    ["masterEqLow", "masterEqMid", "masterEqHigh"].forEach(eqId => {
      const eqInput = document.getElementById(eqId);
      if (eqInput) {
        const current = parseFloat(eqInput.value) || 0;
        if (current > limits.eqBoost) {
          eqInput.value = String(limits.eqBoost);
          safeCall(window.queueUiElementEvent, eqInput, "input");
          corrections++;
        }
      }
    });

    return corrections;
  }

  // ============================================
  // GET AUTO COMPOSER GAIN REDUCTION FACTOR
  // Calcula un factor de reducción basado en cuántos efectos están activos
  // ============================================

  function getAutoComposerGainReductionFactor() {
    let activeEffects = 0;
    let totalGain = 1.0;

    const drive = parseFloat(document.getElementById("drive")?.value) || 0;
    const fuzz = parseFloat(document.getElementById("masterFuzz")?.value) || 0;
    const comp = parseFloat(document.getElementById("masterComp")?.value) || 0;
    const kickBoom = parseFloat(document.getElementById("kickBoom")?.value) || 0;

    // Cada efecto activo contribuye a la ganancia total
    if (drive > 0.2) { activeEffects++; totalGain += drive * 0.3; }
    if (fuzz > 0.1) { activeEffects++; totalGain += fuzz * 0.4; }
    if (comp > 0.5) { activeEffects++; totalGain += (comp - 0.5) * 0.2; }
    if (kickBoom > 0.5) { activeEffects++; totalGain += (kickBoom - 0.5) * 0.25; }

    // Si hay muchos efectos activos, reducir ganancia proporcionalmente
    if (activeEffects >= 3 || totalGain > 1.4) {
      return 1 / Math.sqrt(totalGain);
    }
    return 1.0;
  }

  // ============================================
  // CHECK HEADROOM
  // Verifica si hay suficiente headroom disponible
  // ============================================

  function checkHeadroom() {
    const state = window.state || {};
    const issues = [];

    const drive = Number(state.drive) || 0;
    const fuzz = Number(state.masterFuzz) || 0;
    const comp = Number(state.masterComp) || 0;

    if (drive > AUTO_DJ_SAFE_LIMITS.drive) {
      issues.push(`Drive alto: ${(drive * 100).toFixed(0)}%`);
    }
    if (fuzz > AUTO_DJ_SAFE_LIMITS.fuzz) {
      issues.push(`Fuzz alto: ${(fuzz * 100).toFixed(0)}%`);
    }
    if (comp > AUTO_DJ_SAFE_LIMITS.masterComp) {
      issues.push(`Compresión alta: ${(comp * 100).toFixed(0)}%`);
    }

    return {
      ok: issues.length === 0,
      issues,
      reductionFactor: getAutoComposerGainReductionFactor(),
    };
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const GainStagingModule = {
    applyAutoComposerGainStaging,
    getAutoComposerGainReductionFactor,
    checkHeadroom,
    SAFE_LIMITS: AUTO_DJ_SAFE_LIMITS,
  };

  // Export interno
  window._autoDjGainStaging = GainStagingModule;

  // Exports publicos
  window.applyAutoComposerGainStaging = applyAutoComposerGainStaging;
  window.getAutoComposerGainReductionFactor = getAutoComposerGainReductionFactor;

  console.log('[AutoDjGainStaging] Modulo cargado');

})();
