/**
 * AUTO-MIGRATED: refreshRuntimeDebugStatus (Fase 3)
 */
(function() {
  'use strict';

  function refreshRuntimeDebugStatus(fps, lagAvg, lagPeak, audioState, audioHealth, hidden = false) {
    if (!runtimeDebugStatusEl) runtimeDebugStatusEl = document.getElementById("runtimeDebugStatus");
    if (!runtimeDebugInlineEl) runtimeDebugInlineEl = document.getElementById("runtimeDebugInline");
    if (!runtimeDebugStatusEl && !runtimeDebugInlineEl) return;
    if (hidden) {
      const hiddenSignature = "hidden";
      if (hiddenSignature === runtimeDebugLastUiSignature) return;
      runtimeDebugLastUiSignature = hiddenSignature;
      runtimeDebugStatusEl?.classList.remove("runtime-debug-good", "runtime-debug-warn", "runtime-debug-bad");
      runtimeDebugInlineEl?.classList.remove("runtime-debug-good", "runtime-debug-warn", "runtime-debug-bad");
      if (runtimeDebugStatusEl) runtimeDebugStatusEl.textContent = "Dbg: hidden";
      if (runtimeDebugInlineEl) runtimeDebugInlineEl.textContent = "Dbg: hidden";
      runtimeDebugLastSnapshot = `[${new Date().toISOString()}] Dbg: hidden`;
      runtimeDebugStatusEl?.classList.add("runtime-debug-warn");
      runtimeDebugInlineEl?.classList.add("runtime-debug-warn");
      return;
    }
    const workletState = hasWorkletTransport()
      ? "wk:on"
      : (transportWorkletLoading ? "wk:loading" : "wk:off");
    const schedulerState = state.timerId
      ? "sch:int"
      : (hasWorkletTransport() && state.playing ? "sch:wk" : "sch:off");
    const mobileStart = isMobilePlayStabilizing() ? "mstart:on" : "mstart:off";
    const text = `Dbg: ${audioState}/${audioHealth} ${workletState} ${schedulerState} lag ${lagAvg.toFixed(1)}/${Math.round(lagPeak)} fps ${Math.round(fps)} vD ${activeDrumVoiceCount}/${runtimeMaxDrumVoices} vI ${activeInstrumentVoiceCount}/${runtimeMaxInstrumentVoices} dj ${state.autoComposerEnabled ? "on" : "off"} ${mobileStart}`;
    const severe = audioHealth === "clip" || lagPeak > (IS_MOBILE_DEVICE ? 70 : 58) || fps < (IS_MOBILE_DEVICE ? 10 : 18);
    const warning = !severe && (audioHealth === "load" || lagPeak > (IS_MOBILE_DEVICE ? 48 : 38) || fps < (IS_MOBILE_DEVICE ? 18 : 28));
    const levelClass = severe ? "runtime-debug-bad" : (warning ? "runtime-debug-warn" : "runtime-debug-good");
    const signature = `${hidden ? "h" : "v"}|${text}|${levelClass}`;
    if (signature === runtimeDebugLastUiSignature) return;
    runtimeDebugLastUiSignature = signature;
    runtimeDebugStatusEl?.classList.remove("runtime-debug-good", "runtime-debug-warn", "runtime-debug-bad");
    runtimeDebugInlineEl?.classList.remove("runtime-debug-good", "runtime-debug-warn", "runtime-debug-bad");
    if (runtimeDebugStatusEl) runtimeDebugStatusEl.textContent = text;
    if (runtimeDebugInlineEl) runtimeDebugInlineEl.textContent = text;
    runtimeDebugLastSnapshot = `[${new Date().toISOString()}] ${text}`;
    runtimeDebugStatusEl?.classList.add(levelClass);
    runtimeDebugInlineEl?.classList.add(levelClass);
  }

  window.refreshRuntimeDebugStatus = refreshRuntimeDebugStatus;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshRuntimeDebugStatus cargado');
})();
