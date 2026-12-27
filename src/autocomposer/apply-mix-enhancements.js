/**
 * AUTO-COMPOSER — Mix Enhancements (Fase 1) · app.js:26103
 * Aplica perfil de tono del genero (swing/humanize/sidechain/EQ/buses/comp/freeverb/canales).
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 2 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-mix-enhancements') : Math.random());

  function applyAutoComposerMixEnhancements(genreKey, intensity, blend = 1) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const TONE_PROFILES = window.AUTO_COMPOSER_TONE_PROFILES || {};
    const TRACKS = window.TRACKS || [];
    const getLowEndGuard = window.getAutoComposerLowEndGuard
      || (() => ({ sidechainMin: 0, sidechainMax: 1, eqLowMax: 12 }));

    const effectiveGenreKey = (typeof window.isIngravidezSleepMode === 'function'
      && window.isIngravidezSleepMode()
      && TONE_PROFILES.sueno)
      ? 'sueno'
      : genreKey;
    const tone = TONE_PROFILES[effectiveGenreKey] || TONE_PROFILES.mixed || {};
    const lowEndGuard = getLowEndGuard(genreKey);
    const guardedSidechain = clamp(Number.isFinite(Number(tone.sidechain)) ? Number(tone.sidechain) : 0.5, lowEndGuard.sidechainMin, lowEndGuard.sidechainMax);
    const guardedEqLow = Math.min(Number.isFinite(Number(tone.eqLow)) ? Number(tone.eqLow) : 0, lowEndGuard.eqLowMax);
    const toneMix = clamp(Number(state.autoComposerToneAmount) || 0, 0, 1);
    const effectiveBlend = clamp(blend * toneMix, 0, 1);
    if (effectiveBlend <= 0.0001) return;

    const setInputSmooth = (id, targetValue, min, max) => {
      const el = document.getElementById(id);
      if (!el) return;
      const current = Number(el.value);
      const next = clamp(lerp(current, targetValue, effectiveBlend), min, max);
      el.value = String(next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };

    // El swing objetivo es el de la cara si la declara (swingIdiomaticoDelGenero, 2026-10-11);
    // en modo sueño manda el perfil 'sueno'.
    const swingDeLaCara = (effectiveGenreKey === genreKey && typeof window.swingIdiomaticoDelGenero === 'function')
      ? window.swingIdiomaticoDelGenero(genreKey) : null;
    const swingObjetivo = Number.isFinite(Number(swingDeLaCara)) ? Number(swingDeLaCara) : tone.swing;
    if (swingObjetivo !== undefined) {
      setInputSmooth('swing', swingObjetivo, 0, 0.45);
      state.swing = clamp(lerp(state.swing ?? 0.12, swingObjetivo, effectiveBlend), 0, 0.45);
    }
    if (tone.humanize !== undefined) {
      setInputSmooth('humanize', tone.humanize, 0, 0.2);
      state.humanize = clamp(lerp(state.humanize ?? 0.04, tone.humanize, effectiveBlend), 0, 0.2);
    }
    if ((tone.swing !== undefined || tone.humanize !== undefined) && typeof window.syncSwingToWorklet === 'function') {
      window.syncSwingToWorklet();
    }

    if (tone.sidechain !== undefined) {
      setInputSmooth('sidechain', guardedSidechain, 0, 1);
      state.sidechainAmount = clamp(lerp(state.sidechainAmount ?? 0.55, guardedSidechain, effectiveBlend), 0, 1);
      state.sidechain = state.sidechainAmount; // (rama setSidechainAmount eliminada: nunca existió; este sync ES la aplicación real)
    }
    if (tone.sidechainSource !== undefined) {
      const scSourceEl = document.getElementById('sidechainSource');
      if (scSourceEl && tiradaDelCompas() < effectiveBlend * 0.5) {
        scSourceEl.value = tone.sidechainSource;
        scSourceEl.dispatchEvent(new Event('change', { bubbles: true }));
        state.sidechainSource = tone.sidechainSource;
      }
    }

    if (tone.eqLow !== undefined) setInputSmooth('masterEqLow', guardedEqLow, -12, 12);
    if (tone.eqMid !== undefined) setInputSmooth('masterEqMid', tone.eqMid, -12, 12);
    if (tone.eqHigh !== undefined) setInputSmooth('masterEqHigh', tone.eqHigh, -12, 12);

    // EQ DE MÁSTER: DETERMINISTA Y BIDIRECCIONAL (2026-07-27).
    //
    // Antes se encendía con `Math.random() < blend * 0.6` y NO había ninguna rama que lo
    // apagara. Tres consecuencias, todas audibles y ninguna intencionada:
    //   · el mismo género sonaba distinto en cada sesión según cayera el dado;
    //   · al no apagarse nunca, tras un rato quedaba activo casi siempre;
    //   · y al cambiar de género ARRASTRABA la ecualización del anterior hasta que el
    //     nuevo la pisara — un flamenco heredando la curva de un techno.
    // El usuario lo oyó como "suena turbia, como altavoces viejos rotos, sin
    // cristalinidad" en clásica, celta, flamenco y salsa: el eqMid es un peaking a
    // 1200 Hz (Q 0.8), o sea la zona del sonido "a caja", y los acústicos son justo los
    // que más energía tienen ya ahí.
    //
    // Ahora el estado del EQ lo decide el PERFIL, no el azar: si el género pide una
    // curva que merezca la pena (>1 dB en alguna banda) se enciende; si no, se apaga.
    const eqBtn = document.getElementById('masterEqToggleBtn');
    if (eqBtn) {
      const pideEq = Math.abs(guardedEqLow || 0) > 1
        || Math.abs(tone.eqMid || 0) > 1
        || Math.abs(tone.eqHigh || 0) > 1;
      if (pideEq !== Boolean(state.masterEqEnabled)) eqBtn.click();
    }

    // FIX raíz (gain-staging): estas dos SOLO movían el slider DOM y dependían de un
    // listener que NO actualiza state.busLevels → medido: slider busMusicVol=0.96 pero
    // state.busLevels.music=0.78, así que el musicBus.gain real se quedaba en 0.78 e
    // IGNORABA el busMusic del tone profile (por género). Por eso ningún ajuste de
    // loudness por género tenía efecto. Como swing/humanize/sidechain de arriba,
    // actualizamos TAMBIÉN el estado y forzamos el routing al bus.
    if (tone.busDrums !== undefined) {
      setInputSmooth('busDrumsVol', tone.busDrums, 0, 1.5);
      if (state.busLevels) state.busLevels.drums = clamp(lerp(state.busLevels.drums ?? 1, tone.busDrums, effectiveBlend), 0, 1.5);
    }
    if (tone.busMusic !== undefined) {
      setInputSmooth('busMusicVol', tone.busMusic, 0, 1.5);
      if (state.busLevels) state.busLevels.music = clamp(lerp(state.busLevels.music ?? 1, tone.busMusic, effectiveBlend), 0, 1.5);
    }
    if (typeof window.updateBusRouting === 'function') window.updateBusRouting();

    if (tone.delayMix !== undefined) {
      // El delay respeta la FORMA de la receta activa (el eco del dub, la sequedad
      // de un peaktime): sin esto, cada re-aplicación del tone por género pisaba el
      // delay que la variación de espacio por canción acababa de poner.
      const formaReceta = (typeof window.getRecipeSpaceShape === 'function')
        ? window.getRecipeSpaceShape(state.autoComposerSongRecipe) : null;
      const delayObjetivo = clamp(tone.delayMix * ((formaReceta && formaReceta.delay) || 1), 0, 0.6);
      setInputSmooth('delayMix', delayObjetivo, 0, 0.6);
      state.delayMix = clamp(lerp(state.delayMix ?? 0.18, delayObjetivo, effectiveBlend), 0, 0.6);
    }

    if (tone.comp !== undefined) {
      setInputSmooth('masterComp', tone.comp, 0, 1);
      state.masterComp = clamp(lerp(state.masterComp ?? 0.55, tone.comp, effectiveBlend), 0, 1);
    }

    // EL FREEVERB TAMBIÉN SE APAGA (2026-08-25, oído: "toda la música tiene como un
    // efecto iglesia o eco"). Este bloque solo sabía ENCENDER: en cuanto sonaba un género
    // con reverb (43 de ellos la declaran) el freeverb GLOBAL quedaba puesto… y los
    // géneros SECOS por diseño —techno, minimal, la familia dura, el drill— lo heredaban
    // para siempre, porque nadie lo apagaba jamás. Un techno con cola de iglesia no es
    // techno. Ahora es simétrico: si el tono del género declara la reverb apagada, se
    // apaga. Mismo gesto que el encendido (click al botón, que hace su fade) y con la
    // misma cautela de no tocarlo si el usuario lo está manejando.
    if (tone.freeverb && tone.freeverb.enabled === false && state.freeverbEnabled) {
      const btnApagar = document.getElementById('freeverbEnableBtn');
      if (btnApagar && !(typeof window.isChannelVolumeUserHeld === 'function' && window.isChannelVolumeUserHeld('freeverb'))) {
        btnApagar.click();
      }
    }
    if (tone.freeverb && tone.freeverb.enabled) {
      const freeverbBtn = document.getElementById('freeverbEnableBtn');
      if (freeverbBtn && !state.freeverbEnabled && tiradaDelCompas() < effectiveBlend * 0.4) {
        freeverbBtn.click();
      }
      if (state.freeverbEnabled) {
        setInputSmooth('freeverbRoomSize', tone.freeverb.roomSize, 0, 0.99);
        setInputSmooth('freeverbDamping', tone.freeverb.damping, 0, 1);
        setInputSmooth('freeverbWet', tone.freeverb.wet, 0, 1);
        setInputSmooth('freeverbDry', tone.freeverb.dry, 0, 1);
      }
    }

    if (tone.channelVols && typeof window.syncChannelUiToAudio === 'function') {
      TRACKS.forEach((track) => {
        const targetVol = tone.channelVols[track];
        if (targetVol === undefined) return;
        const panel = document.querySelector(`.channel[data-channel="${track}"]`);
        const volInput = panel?.querySelector('.vol');
        if (!volInput) return;
        const currentVol = Number(volInput.value) || 0.7;
        const nextVol = clamp(lerp(currentVol, targetVol, effectiveBlend * 0.5), 0, 1);
        volInput.value = String(nextVol);
        const pan = panel?.querySelector('.pan')?.value ?? '0';
        const filter = panel?.querySelector('.filter')?.value ?? '8000';
        window.syncChannelUiToAudio(track, nextVol, pan, filter);
      });
    }
  }

  window.applyAutoComposerMixEnhancements = applyAutoComposerMixEnhancements;
  console.log('[AutoComposer.ApplyMixEnhancements] Modulo cargado');
})();
