/**
 * AUTO-COMPOSER — Apply Drums & Velocity (Fase 1) · app.js:27226, 27310
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 4 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-drums-vel') : Math.random());

  function applyAutoComposerDrums(genreKey, intensity) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_DRUMS_PROFILES || {};
    const BAND_PRESETS = window.AUTO_COMPOSER_BAND_MIX_PRESETS || {};
    const IS_MOBILE = window.IS_MOBILE_DEVICE || false;

    // GÉNEROS VIRTUALES (2026-10-28): órbita llega aquí como 'ingravidez'; su fila de bombo
    // (kickBoom/drive) era inalcanzable sin resolver la clave virtual (patrón de la casa).
    const claveBombo = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(PROFILES, genreKey) : genreKey;
    const profile = PROFILES[claveBombo] || PROFILES.mixed || {};
    let actions = 0;

    // + palimpsesto-hard por su clave virtual (2026-11-19): su género vivo es «palimpsesto» y no estaba nunca en la lista.
    const highImpactGenres = new Set(["drumandbass", "dubstep", "gabber", "hardtechno", "industrial", "palimpsesto-hard"]);
    const isHighImpact = highImpactGenres.has(genreKey) || highImpactGenres.has(claveBombo);

    const skipChance = IS_MOBILE ? 0.25 : 0.1;
    if (!isHighImpact && tiradaDelCompas() > skipChance + intensity * 0.08) return actions;

    const lerpAmount = isHighImpact ? 0.5 : 0.15;
    const boomLerp = isHighImpact ? 0.6 : 0.18;
    const driveLerp = isHighImpact ? 0.4 : 0.12;

    const kickTuneInput = document.getElementById("kickTune");
    if (kickTuneInput) {
      // El slider kickTune va de -24 (muy grave) a +8 (agudo). Antes el
      // codigo clampeaba a [0, 1] ignorando el rango real → kicks neutros.
      // Luego lo mapeamos a rango completo pero los profiles hardtechno
      // (0.32) y gabber (0.15) producian kicks subsónicos (40-71 Hz)
      // casi inaudibles en muchos setups.
      // Fix: mapear profile 0-1 a rango efectivo [-10, +4] semitonos. Con
      // ese rango, hardtechno=0.32 → -5.5 (grave pero audible), gabber=
      // 0.15 → -7.9, neutral=0.5 → -3. Kick siempre suena.
      const sliderMin = Number(kickTuneInput.min) || -24;
      const sliderMax = Number(kickTuneInput.max) || 8;
      const effectiveMin = -10;
      const effectiveMax = 4;
      const current = parseFloat(kickTuneInput.value) || 0;
      const profileNorm = (profile.kickTune || 0.5) * (0.85 + intensity * 0.25);
      const target = effectiveMin + clamp(profileNorm, 0, 1) * (effectiveMax - effectiveMin);
      kickTuneInput.value = String(clamp(lerp(current, target, lerpAmount), sliderMin, sliderMax));
      kickTuneInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const kickBoomInput = document.getElementById("kickBoom");
    if (kickBoomInput) {
      const current = parseFloat(kickBoomInput.value) || 0.5;
      const targetMul = isHighImpact ? (0.9 + intensity * 0.1) : (0.75 + intensity * 0.4);
      const target = (profile.kickBoom || 0.5) * targetMul;
      kickBoomInput.value = String(clamp(lerp(current, target, boomLerp), 0, 1));
      kickBoomInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const driveInput = document.getElementById("drive");
    if (driveInput) {
      // Slider drive va de 0 a 30 (no 0-1). Antes el codigo lo clampeaba
      // a [0,1] → drive casi nulo para hardtechno. Un primer fix mapeo a
      // [0, 24] pero causo saturacion extrema: el multiband+softclip del
      // master aplastaba la percusion ("no suena percusion apenas").
      // Rango efectivo bajado [0,16]→[0,9]: la rampa de energía empujaba el drive del
      // máster hasta ~6-8 en techno durante los builds → "al rato se satura el bajo"
      // (el máster no clippea pero el drive alto distorsiona el grave sawtooth). A 9 el
      // pico de techno baja a ~5 (×0.6 scale = ~3 efectivo) y hardtechno sigue con cuerpo.
      // Dos perillas para afinar a oído: window.AUTO_COMPOSER_DRIVE_MAX (este techo) y
      // window.MASTER_DRIVE_SCALE (0.6, escala global en setDrive).
      const sliderMin = Number(driveInput.min) || 0;
      const sliderMax = Number(driveInput.max) || 30;
      const effectiveMax = Number.isFinite(Number(window.AUTO_COMPOSER_DRIVE_MAX)) ? Number(window.AUTO_COMPOSER_DRIVE_MAX) : 9;
      const current = parseFloat(driveInput.value) || 0;
      const targetMul = isHighImpact ? (0.85 + intensity * 0.25) : (0.7 + intensity * 0.5);
      const profileNorm = (profile.drive || 0.3) * targetMul;
      const target = sliderMin + clamp(profileNorm, 0, 1) * (effectiveMax - sliderMin);
      driveInput.value = String(clamp(lerp(current, target, driveLerp), sliderMin, sliderMax));
      driveInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const bandPreset = BAND_PRESETS[genreKey];
    if (bandPreset && tiradaDelCompas() < 0.32) {
      const nudge = window.nudgeRangeValueWithInput;
      if (typeof nudge === "function") {
        if (nudge("swing", bandPreset.swing, 0.015)) actions += 1;
        if (nudge("humanize", bandPreset.humanize, 0.012)) actions += 1;
        if (nudge("sidechain", bandPreset.sidechain, 0.018)) actions += 1;
        if (nudge("busDrumsVol", bandPreset.busDrums, 0.02)) actions += 1;
        if (nudge("busMusicVol", bandPreset.busMusic, 0.02)) actions += 1;
      }

      if (bandPreset.trackVols && state.channels) {
        const vols = bandPreset.trackVols;
        const tracks = ["kick", "snare", "hihat", "bass", "clap", "instrument"];
        for (const track of tracks) {
          if (vols[track] !== undefined && state.channels[track]) {
            // RESPETO AL AJUSTE MANUAL (2026-07-09): fader recién tocado por el
            // usuario → este empujón hacia el preset de banda se lo salta.
            if (typeof window.isChannelVolumeUserHeld === "function" && window.isChannelVolumeUserHeld(track)) continue;
            const currentVol = Number(state.channels[track].volume) || 0.8;
            const targetVol = vols[track];
            const newVol = clamp(lerp(currentVol, targetVol, 0.15), 0.1, 1);
            // ARBITRAJE (2026-07-08): sin pre-escritura redundante — el setter
            // canónico ya escribe estado+nodo+sistema unificado+UI.
            if (typeof window.setChannelVolume === "function") {
              window.setChannelVolume(track, newVol, { smoothSec: 0.05 });
            }
          }
        }
        actions += 1;
      }
    }

    return actions;
  }

  function applyAutoComposerVelocity(genreKey, intensity) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_VELOCITY_PROFILES || {};
    const profile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    if (tiradaDelCompas() > 0.06 + intensity * 0.04) return actions;

    const curveSelect = document.getElementById("velocityCurve");
    if (curveSelect && tiradaDelCompas() < 0.15 && profile.curve) {
      const options = Array.from(curveSelect.options || []);
      const matchOpt = options.find(o => o.value === profile.curve || o.textContent.toLowerCase().includes(profile.curve));
      if (matchOpt && curveSelect.value !== matchOpt.value) {
        curveSelect.value = matchOpt.value;
        curveSelect.dispatchEvent(new Event("change", { bubbles: true }));
        actions++;
      }
    }

    const sensitivityInput = document.getElementById("velocitySensitivity");
    if (sensitivityInput) {
      const current = parseFloat(sensitivityInput.value) || 0.7;
      const target = (profile.sensitivity || 0.7) * (0.85 + intensity * 0.25);
      sensitivityInput.value = String(clamp(lerp(current, target, 0.15), 0.2, 1));
      sensitivityInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    return actions;
  }

  window.applyAutoComposerDrums = applyAutoComposerDrums;
  window.applyAutoComposerVelocity = applyAutoComposerVelocity;

  console.log('[AutoComposer.ApplyDrumsVel] Modulo cargado (2 funciones)');
})();
