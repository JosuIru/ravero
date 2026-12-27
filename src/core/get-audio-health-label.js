/**
 * AUTO-MIGRATED: getAudioHealthLabel (Fase 3)
 */
(function() {
  'use strict';

  function getAudioHealthLabel() {
    const now = performance.now();
    if (now - audioHealthLabelCacheAt < 180) return audioHealthLabelCacheValue;
    if (!audioCtx) {
      audioHealthLabelCacheAt = now;
      audioHealthLabelCacheValue = "off";
      return "off";
    }
    if (audioCtx.state !== "running") {
      audioHealthLabelCacheAt = now;
      audioHealthLabelCacheValue = "sleep";
      return "sleep";
    }
    let peak = 0;
    if (meterAnalyser) {
      try {
        meterAnalyser.getFloatTimeDomainData(AUDIO_HEALTH_LABEL_PROBE_BUFFER);
        for (let i = 0; i < AUDIO_HEALTH_LABEL_PROBE_BUFFER.length; i += 1) {
          peak = Math.max(peak, Math.abs(AUDIO_HEALTH_LABEL_PROBE_BUFFER[i]));
        }
      } catch {
        peak = 0;
      }
    }
    const lag = Number(performanceMonitorSchedulerLagEma) || 0;
    // CLIP SOSTENIDO, no instantáneo: el limiter del master empuja los picos cerca de
    // 1.0 y su compresor tiene attack ~2ms, así que transientes normales (kick/caja)
    // cruzan 0.985 en un frame suelto SIN ser clipping audible. Marcar "clip" por ese
    // pico aislado disparaba autosave del proyecto (serialización pesada → glitch),
    // modo eco y recorte de voces. Exigimos que el pico se mantenga ≥3 lecturas
    // consecutivas (el muestreo lo gobierna el monitor de rendimiento) para tratarlo
    // como clip real sostenido y no como un transiente normal.
    if (peak > 0.985) {
      audioHealthClipStrikes = Math.min(6, audioHealthClipStrikes + 1);
    } else {
      audioHealthClipStrikes = 0;
    }
    const next = audioHealthClipStrikes >= 3 ? "clip" : (lag > 45 ? "load" : "ok");
    audioHealthLabelCacheAt = now;
    audioHealthLabelCacheValue = next;
    return next;
  }

  window.getAudioHealthLabel = getAudioHealthLabel;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAudioHealthLabel cargado');
})();
