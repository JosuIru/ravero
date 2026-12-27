/**
 * TEMPORIZADOR DE DORMIR ⏾ — para el modo Sueño (y cualquier sesión nocturna):
 * el volumen del máster se desvanece LENTAMENTE durante N minutos hasta el
 * silencio y entonces la reproducción se detiene. Cancelable en cualquier
 * momento (volver a "off" restaura el volumen original al instante).
 *
 * Modula window.masterBus.gain multiplicativamente sobre el valor al armarlo
 * (no toca el slider del usuario). window.setSleepTimer(minutos|0).
 */
(function () {
  'use strict';

  let intervalo = null;
  let inicioMs = 0;
  let duracionMs = 0;
  let gainOriginal = 1;

  function cancelar(restaurar) {
    // Solo hay algo que restaurar si un timer estaba ARMADO: restaurar sin
    // timer previo pisaría el volumen del usuario con un gainOriginal rancio.
    const habiaTimer = intervalo !== null;
    if (intervalo) { clearInterval(intervalo); intervalo = null; }
    if (restaurar && habiaTimer && window.masterBus && window.masterBus.gain) {
      window.masterBus.gain.setTargetAtTime(gainOriginal, window.audioCtx ? window.audioCtx.currentTime : 0, 0.2);
    }
    const sel = document.getElementById('sleepTimerSelect');
    if (sel && sel.value !== '0') sel.value = '0';
  }

  function setSleepTimer(minutos) {
    const min = Math.max(0, Number(minutos) || 0); // fraccionarios válidos (tests)
    const habiaTimer = intervalo !== null;
    cancelar(min === 0);
    if (min === 0) {
      if (habiaTimer && typeof window.showToast === 'function') window.showToast('Temporizador de dormir cancelado', { severity: 'info' });
      return;
    }
    if (!window.masterBus || !window.masterBus.gain) return;
    // La referencia de masterBus es 1 (ley POST: el volumen del usuario va después del limitador). Se leía el valor del
    // momento: armado con la música parada (masterBus a 0) tomaba 0,8, y armado en mitad de un fundido, lo que pillara;
    // al cancelar o terminar, la música se quedaba a ese nivel hasta el siguiente play (12-07).
    gainOriginal = 1;
    inicioMs = Date.now();
    duracionMs = min * 60000;
    if (typeof window.showToast === 'function') {
      window.showToast(`🌙 Desvaneciendo durante ${min} min…`, { severity: 'info' });
    }
    intervalo = setInterval(() => {
      const progreso = (Date.now() - inicioMs) / duracionMs;
      if (!window.masterBus || !window.masterBus.gain) return;
      if (progreso >= 1) {
        cancelar(false);
        // Silencio total → parar transporte y restaurar el gain para la próxima sesión.
        try { document.getElementById('stopBtn')?.click(); } catch (e) { window.RedDeFallos?.anotar(e, 'sleep-timer.js · setSleepTimer'); /* seguir */ }
        window.masterBus.gain.value = gainOriginal;
        if (typeof window.showToast === 'function') window.showToast('🌙 Buenas noches', { severity: 'info' });
        return;
      }
      // Curva suave (cuadrática): imperceptible al principio, decidida al final.
      const factor = Math.max(0, 1 - progreso * progreso);
      window.masterBus.gain.setTargetAtTime(gainOriginal * factor, window.audioCtx.currentTime, 2.5);
    }, 5000);
  }

  window.setSleepTimer = setSleepTimer;
})();
