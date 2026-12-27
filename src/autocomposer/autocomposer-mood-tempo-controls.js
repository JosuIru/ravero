// Controles de mood, rampa de tempo y baseline ritual del AutoComposer, migrados
// del monolito (lote 73). Leen/escriben state y refrescan UI; solo dependen de
// globals (state, performance, document) y de funciones globales ya en src/
// (clamp, lerp, syncTempoUiAndTransport, refreshAutoComposerStatus, etc.).
(function () {
  "use strict";

  // Reinicia los 6 ejes de mood a su valor neutro (0.5).
  function resetAutoComposerMood() {
    state.autoComposerMoodHappy = 0.5;
    state.autoComposerMoodBright = 0.5;
    state.autoComposerMoodAggro = 0.5;
    state.autoComposerMoodMelodic = 0.5;
    state.autoComposerMoodEnergy = 0.5;
    state.autoComposerMoodSpace = 0.5;
    refreshAutoComposerMoodControls();
  }

  // Asigna a cada eje de mood un valor aleatorio dentro de un rango moderado (0.2–0.8)
  // para evitar extremos que sonarían poco musicales.
  function randomizeAutoComposerMood() {
    state.autoComposerMoodHappy = 0.2 + Math.random() * 0.6;   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): botón de aleatorizar el mood: pedirlo es pedir azar
    state.autoComposerMoodBright = 0.2 + Math.random() * 0.6;
    state.autoComposerMoodAggro = 0.2 + Math.random() * 0.6;
    state.autoComposerMoodMelodic = 0.2 + Math.random() * 0.6;
    state.autoComposerMoodEnergy = 0.2 + Math.random() * 0.6;
    state.autoComposerMoodSpace = 0.2 + Math.random() * 0.6;
    refreshAutoComposerMoodControls();
  }

  // Refresca el lectorado de BPM del candado de tempo (texto + input numérico).
  function refreshAutoComposerTempoLockReadout() {
    const lockedBpm = Math.round(clamp(Number(state.autoComposerTempoLockBpm) || 120, (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200)));
    const readout = document.getElementById("autoComposerTempoLockBpmValue");
    if (readout) readout.textContent = String(lockedBpm);
    const numeric = document.getElementById("autoComposerTempoLockBpmNumber");
    if (numeric) numeric.value = String(lockedBpm);
  }

  // Arranca una rampa suave de tempo hacia targetBpm a lo largo de cycleSeconds.
  // Si el salto es despreciable, aplica el destino de golpe (sin rampa).
  function beginAutoComposerTempoRamp(targetBpm, cycleSeconds) {
    // LA RAMPA VIVE EN EL TEMPO BASE (2026-11-10): parte del tempo SIN el gesto del compás (TempoQueRespira) y mueve la
    // base; el gesto sigue encima. Partiendo de state.bpm, una rampa «a ningún sitio» deshacía la respiración.
    const bpmSinGesto = window.TempoQueRespira?.baseSinGesto ? Number(window.TempoQueRespira.baseSinGesto(state)) : Number(state.bpm);
    const fromBpm = clamp(bpmSinGesto || Number(state.bpm) || 120, (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200));
    const toBpm = clamp(Number(targetBpm) || fromBpm, (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200));
    state.autoComposerTempoRampFromBpm = fromBpm;
    state.autoComposerTempoRampToBpm = toBpm;
    state.autoComposerTempoRampStartMs = performance.now();
    state.autoComposerTempoRampDurationMs = Math.max(220, Math.min(4200, Number(cycleSeconds) * 1000 * 0.9));
    state.autoComposerTempoRampActive = Math.abs(toBpm - fromBpm) > 0.05;
    if (!state.autoComposerTempoRampActive) {
      escribirTempoBase(toBpm);
      syncTempoUiAndTransport(true);
    }
  }

  function escribirTempoBase(bpm) {
    if (window.TempoQueRespira?.moverLaBase) window.TempoQueRespira.moverLaBase(state, bpm);
    else state.bpm = bpm;
  }

  // Avanza la rampa de tempo en curso con easing smoothstep; al llegar al final
  // clava el BPM destino y sincroniza transporte/UI por última vez.
  function updateAutoComposerTempoRamp() {
    if (!state.autoComposerTempoRampActive) return;
    const durationMs = Math.max(1, Number(state.autoComposerTempoRampDurationMs) || 1);
    const elapsedMs = performance.now() - Number(state.autoComposerTempoRampStartMs || 0);
    const progress = clamp(elapsedMs / durationMs, 0, 1);
    const eased = progress * progress * (3 - 2 * progress);
    escribirTempoBase(lerp(state.autoComposerTempoRampFromBpm, state.autoComposerTempoRampToBpm, eased));
    syncTempoUiAndTransport(false);
    if (progress >= 1) {
      state.autoComposerTempoRampActive = false;
      escribirTempoBase(state.autoComposerTempoRampToBpm);
      syncTempoUiAndTransport(true);
    }
  }

  // Dispara un "drop" inmediato (build progresivo) si hay reproducción en curso.
  function triggerAutoComposerDropNow() {
    if (!state.playing) {
      refreshAutoComposerStatus("Drop Now: pulsa Play para oirlo");
      return;
    }
    const intensity = clamp(Number(state.autoComposerIntensity) || 0.55, 0, 1);
    triggerAutoComposerProgressiveBuild(Math.max(0.55, intensity), 8);
    refreshAutoComposerStatus(`drop now (${state.autoComposerProgBuildIntensity})`);
  }

  // Captura los niveles de FX actuales como baseline del "ritual drift" para
  // poder volver a ellos cuando la deriva termine.
  function captureAutoComposerRitualBaseline() {
    state.autoComposerRitualBaseToneAmount = clamp(Number(state.autoComposerToneAmount) || 0.78, 0, 1);
    state.autoComposerRitualBaseDelay = clamp(Number(state.returnDelayLevel) || 0.35, 0, 1);
    state.autoComposerRitualBaseReverb = clamp(Number(state.returnReverbLevel) || 0.4, 0, 1);
    state.autoComposerRitualBaseInstrumentReverb = clamp(Number(state.instrumentReverb) || 0.22, 0, 0.8);
  }

  window.resetAutoComposerMood = resetAutoComposerMood;
  window.randomizeAutoComposerMood = randomizeAutoComposerMood;
  window.refreshAutoComposerTempoLockReadout = refreshAutoComposerTempoLockReadout;
  window.beginAutoComposerTempoRamp = beginAutoComposerTempoRamp;
  window.updateAutoComposerTempoRamp = updateAutoComposerTempoRamp;
  window.triggerAutoComposerDropNow = triggerAutoComposerDropNow;
  window.captureAutoComposerRitualBaseline = captureAutoComposerRitualBaseline;
})();
