(function () {
  "use strict";

  function silencioFirmado(clip) {
    const midiClip = clip && clip.midiClipId && typeof window.getMidiClip === "function" ? window.getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !midiClip.__silencioFirmado || (Array.isArray(midiClip.notes) && midiClip.notes.length > 0)) return false;
    // La firma de ESPERA (segunda voz del alma) vale mientras la voz siga sin notas: la decide CapasDelAlma.
    // Las firmas con condición (espera de la segunda voz, sección de la banda del alma) las decide CapasDelAlma.
    if (typeof midiClip.__silencioFirmado === 'string') return !!(window.CapasDelAlma && window.CapasDelAlma.silencioVigente(clip, midiClip));
    return midiClip.__silencioFirmado === true;
  }

  function ensureMelodicWindowHealth(ctx, currentBar, lookaheadBars = 8) {
    const arrangementState = ctx?.arrangementState;
    const isAudioArrangementClip = ctx?.isAudioArrangementClip;
    const isAutoDjMelodicTrackId = ctx?.isAutoDjMelodicTrackId;
    const getAutoDjClipMidiNotesCount = ctx?.getAutoDjClipMidiNotesCount;
    const repairAutoDjMelodicClipContent = ctx?.repairAutoDjMelodicClipContent;
    const refreshAutoDjManagedClipMidi = ctx?.refreshAutoDjManagedClipMidi;
    const getAutoDjActiveMelodicManagedClipsAtBar = ctx?.getAutoDjActiveMelodicManagedClipsAtBar;
    const forceAutoDjMelodicBridgeAtBar = ctx?.forceAutoDjMelodicBridgeAtBar;
    const intensity = Number(ctx?.intensity) || 0.58;

    if (!arrangementState || !Array.isArray(arrangementState.clips)) return 0;

    const startBar = Math.max(0, Math.floor(Number(currentBar) || 0));
    const endBar = Math.max(startBar + 1, startBar + Math.max(2, Math.floor(Number(lookaheadBars) || 8)));
    let repaired = 0;
    let rellenosEnCamino = 0;

    for (let i = 0; i < arrangementState.clips.length; i += 1) {
      const clip = arrangementState.clips[i];
      if (!clip || !window.esClipDelMotor(clip)) continue;
      if (typeof isAudioArrangementClip === "function" && isAudioArrangementClip(clip)) continue;
      if (typeof isAutoDjMelodicTrackId === "function" && !isAutoDjMelodicTrackId(clip.trackId)) continue;

      const clipStart = Number(clip.startBar) || 0;
      const clipEnd = clipStart + Math.max(1, Number(clip.durationBars) || 1);
      if (clipEnd <= startBar || clipStart >= endBar) continue;

      const noteCount = typeof getAutoDjClipMidiNotesCount === "function"
        ? getAutoDjClipMidiNotesCount(clip)
        : 0;
      if (noteCount > 0) continue;
      // CALLADO A PROPÓSITO (2026-12-10): un clip cuyo escritor firmó el silencio (__silencioFirmado: la segunda voz que
      // espera, el reposo intencional) no está roto. Recomponerlo daba el mismo silencio, cada compás y por tres caminos.
      if (silencioFirmado(clip)) continue;
      // Vacío pero con su relleno ya en la cola de fondo (la siembra confirma sin componer en directo): no se rehace
      // aquí, en el tick. La cola lo hace en el acto si suena ya y fuerza lo urgente dos compases antes.
      if (window.RegeneracionDeFondo?.estaEncargado?.(clip)) { rellenosEnCamino += 1; continue; }

      let didRepair = false;
      if (typeof window.ensureIngravidezSleepCradleForClip === "function"
        && window.ensureIngravidezSleepCradleForClip(clip)) {
        didRepair = true;
      }
      if (typeof repairAutoDjMelodicClipContent === "function"
        && repairAutoDjMelodicClipContent(clip, intensity)) {
        didRepair = true;
      }
      const afterRepairNotes = typeof getAutoDjClipMidiNotesCount === "function"
        ? getAutoDjClipMidiNotesCount(clip)
        : 0;
      if (afterRepairNotes <= 0 && typeof refreshAutoDjManagedClipMidi === "function"
        && refreshAutoDjManagedClipMidi(clip)) {
        didRepair = true;
      }
      if (didRepair) {
        repaired += 1;
      }
    }

    const activeNow = typeof getAutoDjActiveMelodicManagedClipsAtBar === "function"
      ? getAutoDjActiveMelodicManagedClipsAtBar(startBar)
      : [];
    const hasNotesNow = Array.isArray(activeNow) && activeNow.some((clip) => {
      if (typeof getAutoDjClipMidiNotesCount !== "function") return false;
      return getAutoDjClipMidiNotesCount(clip) > 0;
    });

    if (!hasNotesNow && repaired === 0 && rellenosEnCamino === 0 && typeof forceAutoDjMelodicBridgeAtBar === "function") {
      forceAutoDjMelodicBridgeAtBar(startBar, intensity);
    }

    return repaired;
  }

  window.AutoDjArrangementHealth = Object.freeze({
    ensureMelodicWindowHealth,
  });
})();
