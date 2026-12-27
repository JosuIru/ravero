/**
 * AUTO-MIGRATED: ensureAutoDjManagedClipAudibility (Fase 3)
 */
(function() {
  'use strict';

  function ensureAutoDjManagedClipAudibility(clip, intensity = 0.58, { rellenoDeFondo = false } = {}) {
    if (!clip || isAudioArrangementClip(clip)) return false;
    const trackId = String(clip.trackId || "").trim();
    if (!trackId) return false;
    const safeIntensity = clamp(Number(intensity) || 0.58, 0, 1);
    // METAL PERC (industrial/hardtechno/gabber/hardcore): 'perc' es drum-like por su nombre,
    // pero en estos géneros su instrumento es 'metal-perc' (samples de yunque/brake drum tocados
    // como MELÓDICOS vía MIDI) y tiene escritor propio (IndustrialMetalPerc). Si cae en la rama
    // drum se crea un clip de PATRÓN sin midiClip → el escritor nunca corre y la capa queda MUDA.
    // Lo enrutamos a la rama melódica: refreshAutoDjManagedClipMidi crea el midiClip y escribe el
    // clang. metal-perc NO es un synth lead → no reabre la regresión "perc afinada a synth".
    // +orchestral (2026-08-26): sus TIMBALES son el mismo caso — banco de samples tocado
    // por MIDI, no patrón de batería. Sin esta salida caerían en la rama drum, se crearía
    // un clip de patrón sin midiClip y el escritor de timbales no correría nunca.
    const percComoMelodica = (trackId.toLowerCase() === "perc")
      && /(industrial|hardtechno|gabber|hardcore|orchestral|cinematic|fusion)/.test(String(state.autoComposerGenre || "").toLowerCase());
    const trackIsDrumLike = !percComoMelodica && isDrumLikeInstrument(trackId, trackId);
    const trackIsBassLike = isBassLikeTrack(trackId, state.channels?.[trackId]?.instrument);
    const basePatternId = Math.max(0, Math.floor(Number(clip.patternId) || 0));
  
    if (trackIsDrumLike) {
      clip.patternId = ensureAutoDjDrumSeedPattern(trackId, basePatternId, safeIntensity);
      return getAutoDjPatternDensity(trackId, clip.patternId) >= 0.08;
    }
  
    if (trackIsBassLike) {
      clip.patternId = ensureAutoDjBassSeedPattern(trackId, basePatternId, safeIntensity);
      if (getAutoDjPatternDensity(trackId, clip.patternId) < 0.08) {
        clip.patternId = buildAutoDjArrangementPatternVariant(trackId, clip.patternId, Math.max(0.5, safeIntensity));
      }
      return getAutoDjPatternDensity(trackId, clip.patternId) >= 0.08;
    }
  
    clip.patternId = ensureAutoDjMelodicSeedPattern(trackId, basePatternId, safeIntensity);
    window.ClipOwnership.marcarComoDelMotor(clip);
    // EL RELLENO LO HACE QUIEN LO ENCARGA (2026-10-26, «al cambiar de géneros a veces hay parones»). La siembra
    // confirmaba cada clip melódico nuevo rellenándolo AQUÍ, en el tick del reloj, y acto seguido encargaba otro
    // relleno del mismo clip a la cola de fondo: cada clip se componía dos veces. Medido tras un cambio de género:
    // 30 clips en el acto, 51 de los 72 ms del compás (×1; ~300 ms con CPU ×4). Con `rellenoDeFondo` el clip se da
    // por bueno y lo llena la cola (en el acto si suena ya; descartado si su relleno falla, como aquí).
    if (rellenoDeFondo) return true;
    if (!refreshAutoDjManagedClipMidi(clip)) return false;
    if (getAutoDjClipMidiNotesCount(clip) > 0) return true;
    // Generador devolvió TRUE con clip VACÍO = silencio INTENCIONAL (CeltaWindOff,
    // INTENTIONAL_REST): conservar el clip. Antes se descartaba y la resiembra de
    // la maintenance lo recreaba cada 2 compases → bucle crear→descartar eterno
    // (visible desde que la siembra selecciona pistas como flute; 2026-07-09).
    return true;
  }

  window.ensureAutoDjManagedClipAudibility = ensureAutoDjManagedClipAudibility;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureAutoDjManagedClipAudibility cargado');
})();
