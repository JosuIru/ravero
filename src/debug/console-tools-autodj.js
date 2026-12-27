/**
 * Herramientas de DEBUG/consola del AutoDJ (Fase 3 — desmontaje de app.js).
 *
 * Estas funciones se ejecutan A MANO desde la consola DESPUÉS de la init, así que
 * todos los globals (state, AUTO_COMPOSER_*_PROFILES, getAutoDjProfilerSnapshot…)
 * ya existen en window cuando se invocan, aunque este archivo cargue antes que app.js.
 */
(function() {
  'use strict';

  // ========== DEBUG AUTO DJ ==========
  // Llamar desde consola: window.debugAutoDj() o debugAutoDj()
  window.debugAutoDj = function(verbose = false) {
    const genreProfile = AUTO_COMPOSER_GENRE_PROFILES[state.autoComposerGenre];
    const toneProfile = AUTO_COMPOSER_TONE_PROFILES[state.autoComposerGenre];
    const melodyProfile = AUTO_COMPOSER_MELODY_PROFILES[state.autoComposerGenre];
    const profiler = getAutoDjProfilerSnapshot();

    console.group('%c🎵 AUTO DJ DEBUG', 'font-size: 16px; font-weight: bold; color: #ff9800;');

    // Estado general
    console.group('📊 Estado General');
    console.log('Activo:', state.autoComposerEnabled);
    console.log('Playing:', state.playing);
    console.log('Género:', state.autoComposerGenre);
    console.log('Escala:', state.autoComposerScale);
    console.log('BPM:', state.bpm);
    console.log('Energía:', Math.round((typeof getAutoComposerEnergy01 === 'function' ? getAutoComposerEnergy01() : 0.5) * 100) + '%');
    console.log('Intensidad:', Math.round((state.autoComposerIntensity || 0.5) * 100) + '%');
    console.log('Song Form:', state.autoComposerSongForm);
    console.groupEnd();

    console.group('⏱️ Cycle Profiler');
    console.log('Cycles:', profiler.cycles);
    console.log('Total ms:', profiler.total.lastMs, '| EMA:', profiler.total.emaMs);
    Object.entries(profiler.sections).forEach(([key, bucket]) => {
      console.log(`${key}:`, `last ${bucket.lastMs}ms`, `ema ${bucket.emaMs}ms`, `max ${bucket.maxMs}ms`);
    });
    console.groupEnd();

    // Perfiles del género
    console.group('🎸 Perfil del Género: ' + state.autoComposerGenre);
    if (genreProfile) {
      console.log('BPM Range:', genreProfile.bpmMin + '-' + genreProfile.bpmMax);
      console.log('Density:', genreProfile.density);
      console.log('Presets:', genreProfile.presets?.join(', '));
      console.log('InstrumentFx:', genreProfile.instrumentFx);
    } else {
      console.warn('⚠️ No hay perfil de género para:', state.autoComposerGenre);
    }
    console.groupEnd();

    // Perfil de tono
    console.group('🎚️ Perfil de Tono');
    if (toneProfile) {
      console.log('Drive:', toneProfile.drive, '| Fuzz:', toneProfile.fuzz);
      console.log('Sidechain:', toneProfile.sidechain, '| Source:', toneProfile.sidechainSource);
      console.log('EQ (L/M/H):', toneProfile.eqLow + '/' + toneProfile.eqMid + '/' + toneProfile.eqHigh);
      console.log('Freeverb:', toneProfile.freeverb?.enabled ? 'ON' : 'OFF', toneProfile.freeverb);
      console.log('Channel Vols:', toneProfile.channelVols);
    } else {
      console.warn('⚠️ No hay perfil de tono para:', state.autoComposerGenre);
    }
    console.groupEnd();

    // Perfil de melodía
    console.group('🎹 Perfil de Melodía');
    if (melodyProfile) {
      console.log('Escalas preferidas:', melodyProfile.preferredScales?.join(', '));
      console.log('Melody Density:', melodyProfile.melodyDensity);
      console.log('Leap Size:', melodyProfile.leapSize);
      console.log('Rest Chance:', melodyProfile.restChance);
    } else {
      console.warn('⚠️ No hay perfil de melodía para:', state.autoComposerGenre);
    }
    console.groupEnd();

    // Patrones actuales
    console.group('🥁 Patrones de Drums');
    ['kick', 'snare', 'hihat', 'clap', 'bass'].forEach(track => {
      const pattern = state.patterns[track];
      if (pattern) {
        const visual = pattern.map(v => v ? '█' : '·').join('');
        const count = pattern.filter(Boolean).length;
        console.log(track.padEnd(6) + ':', visual, '(' + count + '/16 hits)');
      }
    });
    console.groupEnd();

    // Clips de instrumentos
    console.group('🎵 Clips de Instrumentos');
    console.log('Clip Enabled:', state.clipEnabled);
    console.log('Clip Notes (primeras 4):', state.clipNotes?.slice(0, 4));
    console.log('Instrument Preset:', state.instrumentPreset);
    console.log('Instrument Sampler Bank:', state.instrumentSamplerBank);
    console.groupEnd();

    // Efectos actuales
    console.group('🎛️ Efectos Actuales');
    console.log('Instrument Distort:', state.instrumentDistort);
    console.log('Instrument Fold:', state.instrumentFold);
    console.log('Instrument Crush:', state.instrumentCrush);
    console.log('Instrument Ring:', state.instrumentRing);
    console.log('Instrument Disperse:', state.instrumentDisperse);
    console.log('Master Drive:', state.drive);
    console.log('Master Fuzz:', state.masterFuzz);
    console.groupEnd();

    // Arrangement
    console.group('📋 Arrangement');
    console.log('Arrangement Enabled:', state.arrangementEnabled);
    if (state.arrangementEnabled && typeof getArrangementForStep === 'function') {
      const section = getArrangementForStep(state.playbackStepCounter);
      console.log('Current Section:', section?.name);
      console.log('Section Gain:', section?.gain);
    }
    console.groupEnd();

    if (verbose) {
      console.group('📦 Estado Completo (verbose)');
      const relevantKeys = Object.keys(state).filter(k => k.startsWith('autoComposer') || k.startsWith('instrument') || k.startsWith('clip'));
      relevantKeys.forEach(k => console.log(k + ':', state[k]));
      console.groupEnd();
    }

    console.groupEnd();

    return {
      genre: state.autoComposerGenre,
      scale: state.autoComposerScale,
      bpm: state.bpm,
      energy: typeof getAutoComposerEnergy01 === 'function' ? getAutoComposerEnergy01() : 0.5,
      patterns: state.patterns,
      clipNotes: state.clipNotes,
      genreProfile,
      toneProfile,
      melodyProfile,
      profiler,
    };
  };
})();
