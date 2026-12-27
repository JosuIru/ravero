/**
 * triggerTom: síntesis de tom acústico (low/mid/high) via triangle+sine osc
 * con pitch bend descendente caracteristico del tom real (similar al kick pero
 * con frecuencia inicial mas alta y decay mas largo).
 *
 * Se usa para fills de banda (rock/metal/punk/funkrock/grunge). Los toms dan
 * sensacion de "baterista real" en los fills — antes solo habia kick/snare/hihat.
 *
 * Tipos:
 *   - "low"  (~80Hz start → 50Hz): floor tom
 *   - "mid"  (~140Hz start → 90Hz): rack tom 1
 *   - "high" (~200Hz start → 130Hz): rack tom 2
 */
(function() {
  'use strict';

  const TOM_PROFILES = {
    low:  { startFreq: 84,  endFreq: 52,  decay: 0.5,  body: 0.98, noise: 0.06, pan: -0.12 },
    mid:  { startFreq: 146, endFreq: 92,  decay: 0.38, body: 0.88, noise: 0.05, pan: 0.04 },
    high: { startFreq: 205, endFreq: 132, decay: 0.3,  body: 0.78, noise: 0.045, pan: 0.12 },
  };

  function triggerTom(ctx, channelGain, time, velocity = 1, type = "mid") {
    if (!ctx || !channelGain) return;
    // En arabic los toms no son percusión árabe → suprimir (solo darbuka).
    // channelGain al 4º argumento (2026-08-17): estas funciones lo declaran y NINGÚN
    // llamador lo pasaba → quedaba `undefined` y la percusión real salía por el bus de
    // batería, saltándose fader, mute/solo, pan e inserts del canal que sustituye.
    if (typeof maybeTriggerFlamencoDrum === "function" && maybeTriggerFlamencoDrum("tom", time, velocity)) return;
    if (typeof maybeTriggerArabicDrum === "function" && maybeTriggerArabicDrum("tom", time, velocity, channelGain)) return;
    if (typeof maybeTriggerLatinDrum === "function" && maybeTriggerLatinDrum("tom", time, velocity, channelGain)) return;
    // El pool no gobierna un render OFFLINE: allí las notas del trozo se programan todas de
    // golpe y ninguna ha soltado su voz todavía, así que el contador se dispara y los golpes
    // siguientes se descartan sin llegar a existir. El safety-timer de abajo ya se curó de
    // esto en su día; este cap se quedó fuera. Mismo criterio por contexto.
    const tomEnRenderOffline = typeof OfflineAudioContext !== 'undefined'
      && typeof ctx !== 'undefined' && ctx instanceof OfflineAudioContext;
    if (!tomEnRenderOffline) {
      if (typeof activeDrumVoiceCount !== 'undefined'
          && typeof runtimeMaxDrumVoices !== 'undefined'
          && activeDrumVoiceCount >= runtimeMaxDrumVoices) return;
      if (typeof activeDrumVoiceCount !== 'undefined') activeDrumVoiceCount++;
    }

    const profile = TOM_PROFILES[type] || TOM_PROFILES.mid;
    const finalVelocity = Number(velocity) === 0 ? 0 : Math.max(0.1, Math.min(1.2, Number(velocity) || 1)); // cero es cero (caza 08-28)
    if (finalVelocity === 0) return;
    const decay = profile.decay;

    // Oscilador principal: triangle con pitch bend descendente (caracter tom)
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(profile.startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(profile.endFreq, time + decay * 0.6);

    // Armonico agudo para "click" inicial (ataque)
    const click = ctx.createOscillator();
    click.type = "sine";
    click.frequency.setValueAtTime(profile.startFreq * 3, time);
    click.frequency.exponentialRampToValueAtTime(profile.startFreq * 1.5, time + 0.018);

    const noise = ctx.createBufferSource();
    noise.buffer = ensureDrumNoiseBuffer(ctx, "snare");
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.value = Math.max(1800, profile.startFreq * 10);
    noiseFilter.Q.value = 0.7;

    // Envelope principal
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.62 * finalVelocity * profile.body, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

    // Envelope click (corto)
    const clickGain = ctx.createGain();
    clickGain.gain.value = 0;
    clickGain.gain.linearRampToValueAtTime(0.22 * finalVelocity, time + 0.001);
    clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.025);

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    noiseGain.gain.linearRampToValueAtTime(profile.noise * finalVelocity, time + 0.001);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + Math.min(0.08, decay * 0.22));

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = "lowpass";
    toneFilter.frequency.value = Math.max(1800, profile.startFreq * 12);

    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) panner.pan.value = profile.pan;

    osc.connect(gain);
    click.connect(clickGain);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);

    gain.connect(toneFilter);
    clickGain.connect(toneFilter);
    noiseGain.connect(toneFilter);
    if (panner) {
      toneFilter.connect(panner);
      panner.connect(channelGain);
    } else {
      toneFilter.connect(channelGain);
    }

    osc.start(time);
    click.start(time);
    noise.start(time);
    osc.stop(time + decay + 0.05);
    click.stop(time + 0.04);
    noise.stop(time + Math.min(0.11, decay * 0.28 + 0.02));

    let released = false;
    let safetyTimerId = 0;
    const releaseVoice = () => {
      if (released) return;
      released = true;
      if (safetyTimerId) { cancelarLiberacionVoz(safetyTimerId); safetyTimerId = 0; }
      if (typeof activeDrumVoiceCount !== 'undefined') {
        activeDrumVoiceCount = Math.max(0, activeDrumVoiceCount - 1);
      }
      try { osc.disconnect(); } catch {}
      try { click.disconnect(); } catch {}
      try { noise.disconnect(); } catch {}
      try { noiseFilter.disconnect(); } catch {}
      try { noiseGain.disconnect(); } catch {}
      try { toneFilter.disconnect(); } catch {}
      try { panner?.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
      try { clickGain.disconnect(); } catch {}
    };
    osc.onended = releaseVoice;
    // Sin safety-timer en ctx OFFLINE: es reloj de pared y desconectaría los nodos antes
    // de que el render llegue a su instante (ver el porqué completo en trigger-kick.js).
    const esCtxOffline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
    if (!esCtxOffline) safetyTimerId = programarLiberacionVoz(releaseVoice, Math.max(0, (time - ctx.currentTime) * 1000) + Math.round(decay * 1000) + 120);
  }

  window.triggerTom = triggerTom;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[TriggerTom] Modulo cargado (low/mid/high)');
  }
})();
