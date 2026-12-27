/**
 * AUTO-MIGRATED: ensureAutoDjAudibleStarterClips (Fase 3)
 */
(function() {
  'use strict';

  function ensureAutoDjAudibleStarterClips(options = {}) {
    if (!arrangementState || !Array.isArray(arrangementState.tracks)) return 0;
    const intensity = clamp(Number(options.intensity) || Number(state.autoComposerIntensity) || 0.58, 0, 1);
    const startBar = Math.max(0, Math.floor(Number(options.startBar) || 0));
    // PLANES FIELES (2026-09-08, synthwave de referencia): el plan de capas veta por sección y el
    // veto se decide con la fase del PRIMER compás del clip. Un starter de 16 compases cruza
    // intro→groove y se lleva la decisión equivocada media estrofa (medido: lead 0,12 en el
    // groove). Con starters de 4 (el resto de clips ya son de 2) las fronteras del plan caen
    // en fronteras de clip y el veto sale exacto sin podar nada.
    const generoStarter = String(state.autoComposerGenre || '').toLowerCase();
    // (09-08, segunda pasada: vale para cualquier género con plan de capas, no solo los fieles — el
    // starter de 16 de house vaciaba el lead media estrofa con la decisión de la intro.)
    const planFielStarter = !!(window.GENRE_SECTION_LAYER_PLANS && window.GENRE_SECTION_LAYER_PLANS[generoStarter]);
    const durationBars = planFielStarter ? 4 : Math.max(4, Math.min(32, Math.floor(Number(options.durationBars) || 16)));
    const availableTrackIds = [];
    const availableTrackIdSet = new Set();
    for (const track of arrangementState.tracks) {
      const id = String(track?.id || "").trim();
      if (id) {
        availableTrackIds.push(id);
        availableTrackIdSet.add(id);
      }
    }
    const preferredMelodicTracks = [];
    for (const entry of getAutoDjComposerTrackBlueprints(state.autoComposerGenre)) {
      const id = String(entry?.id || "").trim();
      if (id && availableTrackIdSet.has(id)) preferredMelodicTracks.push(id);
    }
    const fallbackMelodicTracks = [
      "guitar_lead", "guitar_rhythm", "lead", "pad", "synth_pad", "chords", "melody", "keys", "instrument",
    ].filter((trackId) => availableTrackIds.includes(trackId));
    const useFallbackMelodicTracks = preferredMelodicTracks.length === 0;
    const melodicStarterTracks = [...new Set([
      ...preferredMelodicTracks.slice(0, 2),
      ...(useFallbackMelodicTracks ? fallbackMelodicTracks : []),
    ])].slice(0, 2);
    const starterTracks = ["kick", "snare", "hihat", "clap", "bass", ...melodicStarterTracks].filter(Boolean);
    let created = 0;
  
    starterTracks.forEach((trackId) => {
      // Antes: requeria UN clip que cubriera TODO el rango startBar..startBar+15.
      // Si el seed creaba 8 clips de 2 bars cubriendo 0-15, este check fallaba
      // ("no existe un clip largo") y trataba de crear uno de 16 bars,
      // chocando con los pequenos. Luego cleanupAutoDjOverlappingClips
      // borraba los pequenos dejando solo el grande.
      // Ahora: skip si hay CUALQUIER clip managed en la ventana (tramo ya
      // cubierto por el seeding de coreTracks).
      const rangeStart = startBar;
      const rangeEnd = startBar + Math.max(1, durationBars);
      const hasCoverage = arrangementState.clips.some((clip) => {
        if (!clip || isAudioArrangementClip(clip)) return false;
        if (String(clip.trackId || "") !== trackId) return false;
        const cStart = Number(clip.startBar) || 0;
        const cEnd = cStart + Math.max(1, Number(clip.durationBars) || 1);
        return cStart < rangeEnd && cEnd > rangeStart;
      });
      if (hasCoverage) return;
      if (!arrangementState.tracks.some((track) => String(track?.id || "") === trackId)) return;
      if (!canPlaceAutoDjArrangementClip(trackId, startBar, durationBars, null)) return;
      const basePatternId = Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[trackId]) || 0));
      const seededPatternId = trackId === "bass"
        ? ensureAutoDjBassSeedPattern(trackId, basePatternId, intensity)
        : (isDrumLikeInstrument(trackId, trackId)
            ? ensureAutoDjDrumSeedPattern(trackId, basePatternId, intensity)
            : ensureAutoDjMelodicSeedPattern(trackId, basePatternId, intensity));
      const clip = addClip(trackId, seededPatternId, startBar, durationBars, { silent: true });
      if (commitAutoDjManagedClip(clip, intensity)) {
        if (!isDrumLikeInstrument(trackId, trackId) && typeof window.refreshAutoDjManagedClipMidi === "function") {
          try { window.refreshAutoDjManagedClipMidi(clip); } catch (_err) { window.RedDeFallos?.avisar(_err, 'refreshAutoDjManagedClipMidi'); }
        }
        created += 1;
      }
    });
  
    return created;
  }

  window.ensureAutoDjAudibleStarterClips = ensureAutoDjAudibleStarterClips;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureAutoDjAudibleStarterClips cargado');
})();
