/**
 * GUARDIA ANTI-SATURACIÓN POR MEDIDOR — cierra el lazo del SaturationMonitor.
 *
 * Síntoma (Redmi 8 en el coche): "suena saturado/sucio" en géneros densos. El
 * detector FIABLE de eso es el SaturationMonitor (worklet post-limiter, ver
 * memoria del proyecto): % de muestras pegadas al techo del brick-wall. El
 * lazo de loudness existente (meter-loudness-control) mira crest+LUFS y
 * reacciona tarde cuando el material ya llega aplastado al limitador.
 *
 * Este módulo baja un trim GLOBAL de los buses cuando el monitor declara
 * saturación sostenida, y lo recupera despacio en limpio — el mismo idioma
 * asimétrico (bajar rápido 0.95, subir lento 1.004) del lazo de loudness.
 *
 * ARBITRAJE: NO escribe ningún nodo. Publica state.autoDjSaturationTrim y el
 * ÚNICO dueño del preGain (updateBusPreGainsForGenre) lo multiplica como un
 * factor más del producto target×medidor×fusión×presencia×saturación.
 *
 * Ámbito: solo móvil real (__NGM_REAL_MOBILE) — en escritorio la cadena está
 * calibrada a oído y el lazo LUFS basta. Forzable para pruebas con
 * window.AUTODJ_SATURATION_GUARD = true; opt-out ?satguard=0.
 */
(function () {
  'use strict';

  const GUARD_TICK_MS = 2000;
  // % de muestras pegadas al techo que consideramos "saturando" (el propio
  // monitor declara saturating con nearPct>3; pedimos persistencia además).
  const NEAR_CEILING_TRIGGER_PCT = 3;
  const TRIGGER_STREAK_TICKS = 2;   // ~4 s saturando antes de actuar
  const TRIM_STEP_DOWN = 0.95;
  // RECUPERACIÓN ACELERADA (07-29, oído: "cuando las canciones se ponen marchosas a veces
  // se satura y baja el volumen"). Con 1.004 y un tick de 2 s, deshacer UNA bajada de
  // −0.45 dB costaba ~13 ticks = casi medio minuto. En música que sube y baja de energía
  // constantemente eso no da tiempo: cada drop hundía otro escalón y el tema se iba
  // apagando sin volver nunca. 1.012 lo recupera en ~4 ticks (~8 s), y sigue siendo
  // ASIMÉTRICO —baja casi 4× más rápido de lo que sube—, que es lo que debe hacer un
  // guard de seguridad: reaccionar deprisa al peligro y soltar con prudencia.
  // La protección NO se toca: el escalón de bajada y el umbral quedan igual.
  const TRIM_STEP_UP = 1.012;
  const TRIM_FLOOR = 0.7;

  let saturatingStreak = 0;
  let guardTimerId = null;

  function isSaturationGuardActive() {
    if (window.AUTODJ_SATURATION_GUARD === false) return false;
    if (window.AUTODJ_SATURATION_GUARD === true) return true;
    return window.__NGM_REAL_MOBILE === true;
  }

  function saturationGuardTick() {
    if (!isSaturationGuardActive()) return;
    const st = window.state;
    if (!st || !st.playing) { saturatingStreak = 0; return; }
    const monitor = window.SaturationMonitor;
    if (!monitor || typeof monitor.getStats !== 'function') return;
    const stats = monitor.getStats();
    if (!stats.running) return;

    let saturationTrim = Number(st.autoDjSaturationTrim);
    if (!Number.isFinite(saturationTrim) || saturationTrim <= 0) saturationTrim = 1;
    const previousTrim = saturationTrim;

    if (stats.nearCeilingPct > NEAR_CEILING_TRIGGER_PCT || stats.clipPct > 0.01) {
      saturatingStreak++;
      if (saturatingStreak >= TRIGGER_STREAK_TICKS) {
        saturationTrim = Math.max(TRIM_FLOOR, saturationTrim * TRIM_STEP_DOWN);
      }
    } else {
      saturatingStreak = 0;
      // Recuperación lenta hacia el neutro: si el material se limpió (cambio de
      // género/sección), devolver el nivel sin escalón audible.
      saturationTrim = Math.min(1, saturationTrim * TRIM_STEP_UP);
    }

    if (saturationTrim !== previousTrim) {
      st.autoDjSaturationTrim = saturationTrim;
      try {
        if (typeof window.updateBusPreGainsForGenre === 'function') window.updateBusPreGainsForGenre();
      } catch (_e) { window.RedDeFallos?.avisar(_e, "el próximo tick del lazo de loudness lo aplicará igual"); }
    }
  }

  function startSaturationGuard() {
    if (guardTimerId !== null) return;
    guardTimerId = window.TimerRegistry
      ? window.TimerRegistry.setInterval(saturationGuardTick, GUARD_TICK_MS, 'audio')
      : setInterval(saturationGuardTick, GUARD_TICK_MS);
  }

  window.startSaturationGuard = startSaturationGuard;
  startSaturationGuard();
})();
