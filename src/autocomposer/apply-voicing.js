/**
 * AUTO-COMPOSER — Genre Voicing (Fase 1) · app.js:24420
 */
(function() {
  'use strict';

  function applyAutoComposerGenreVoicing(genreKey, blend = 1) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const TONE_PROFILES = window.AUTO_COMPOSER_TONE_PROFILES || {};
    const TRACKS = window.TRACKS || [];

    const tone = TONE_PROFILES[genreKey] || TONE_PROFILES.mixed || {};
    const toneMix = clamp(Number(state.autoComposerToneAmount) || 0, 0, 1);
    const effectiveBlend = clamp(blend * toneMix, 0, 1);
    if (effectiveBlend <= 0.0001) return;

    TRACKS.forEach((track) => {
      const panel = document.querySelector(`.channel[data-channel="${track}"]`);
      const filterInput = panel?.querySelector(".filter");
      if (!filterInput) return;
      const current = Number(filterInput.value);
      // ABRIR LOS AGUDOS DE LA PERCUSIÓN (2026-09-08, medido con el audit de render: "aire"
      // 8-16 kHz a −27 dB en rock y −35 en pop contra −12..−18 de un disco). Los perfiles
      // de tono cierran charles a 7-11 kHz y clap/caja a 4-9 kHz, y el lowpass es de 12 dB
      // por octava: a 16 kHz un charles con corte a 10 kHz ya va −15 dB. Eso es justo la
      // banda del "brillo" que luego intenta devolver el shelf de aire del máster (+2,6 dB
      // a 13 kHz no compensa −15). El perfil sigue mandando el CARÁCTER relativo (lofi más
      // oscuro que trance): aquí se multiplica, no se iguala. Knob: ABRIR_AGUDOS_PERCUSION
      // (def 1,4; =1 devuelve los cortes de siempre). Techo 16 kHz, antes 12.
      const abrirAgudos = /^(hihat|snare|clap)$/.test(track)
        ? Math.max(0.5, Math.min(2.5, Number.isFinite(Number(window.ABRIR_AGUDOS_PERCUSION)) ? Number(window.ABRIR_AGUDOS_PERCUSION) : 1.4))
        : 1;
      const target = Number(tone[track] ?? current) * abrirAgudos;
      const next = clamp(lerp(current, target, effectiveBlend), 200, 16000);
      filterInput.value = String(next);
      const vol = panel?.querySelector(".vol")?.value ?? "0.7";
      const pan = panel?.querySelector(".pan")?.value ?? "0";
      if (typeof window.syncChannelUiToAudio === "function") {
        window.syncChannelUiToAudio(track, vol, pan, next);
      }
    });

    const driveInput = document.getElementById("drive");
    if (driveInput) {
      const dNow = Number(driveInput.value);
      const dTarget = Number(tone.drive ?? dNow);
      const dNext = clamp(lerp(dNow, dTarget, effectiveBlend), 0, 30);
      driveInput.value = String(dNext);
      if (typeof window.setDrive === "function") window.setDrive(dNext);
    }
    const fuzzInput = document.getElementById("masterFuzz");
    if (fuzzInput) {
      const fNow = Number(fuzzInput.value);
      const fTarget = Number(tone.fuzz ?? fNow);
      const fNext = clamp(lerp(fNow, fTarget, effectiveBlend), 0, 1);
      fuzzInput.value = String(fNext);
      state.masterFuzz = fNext;
      if (typeof window.setMasterFuzz === "function") window.setMasterFuzz(fNext);
    }
  }

  window.applyAutoComposerGenreVoicing = applyAutoComposerGenreVoicing;
  console.log('[AutoComposer.ApplyVoicing] Modulo cargado');
})();
