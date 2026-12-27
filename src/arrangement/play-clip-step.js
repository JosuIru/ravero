/**
 * AUTO-MIGRATED: playClipStep (Fase 3)
 */
(function() {
  'use strict';

  function playClipStep(step, time, stepDur, arrangementGain, sectionName = "loop") {
    if (!state.clipEnabled || state.clipMuted) return;
  
    // IMPORTANTE: Cuando el arrangement está habilitado, NO reproducir state.clipNotes.
    // El arrangement controla toda la reproducción a través de triggerArrangementTrackStep.
    // state.clipNotes es solo para el modo "mixer/beat sequencer" sin arrangement.
    if (arrangementState?.enabled) {
      return; // El arrangement maneja toda la reproducción
    }
  
    // Verificar si el track "instrument" está muteado en el mixer/arrangement
    const instrumentChannel = state.channels?.instrument;
    const instrumentMuted = state.muted.has("instrument") || Boolean(instrumentChannel?.muted);
    const anyChannelSolo = Object.values(state.channels || {}).some((ch) => Boolean(ch?.solo));
    const instrumentSolo = Boolean(instrumentChannel?.solo);
    const instrumentSoloBlocked = (state.soloed.size > 0 && !state.soloed.has("instrument")) || (anyChannelSolo && !instrumentSolo);
    if (instrumentMuted || instrumentSoloBlocked) return;
  
    const note = state.clipNotes[step];
    if (!note) return;
    // Ganancia de la sección para la pista del clip (2026-08-17: `arrangementGain`
    // se recibía y se descartaba con un `gainMul = 1` fijo — el clip era la única
    // fuente que no seguía el nivel de sección del arreglo). Mismo acceso que el
    // resto de fuentes en schedule-note (`arrangementGain?.[track] ?? 1`).
    const gainMul = Math.max(0, Math.min(2, Number(arrangementGain?.instrument ?? 1) || 0));
    // EL CERO ES CERO (caza 08-28): cuando la sección apaga `instrument` (gain 0), los
    // suelos 0.08 de abajo resucitaban el acorde entero como fantasmas a −22 dB
    // (N voces del strum gastadas por step). Silencio real y sin gasto.
    if (gainMul <= 0) return;
    const clipVelocity = Math.max(0.05, Math.min(1.2, Number(note.velocity) || 1));
    // Mínimo de clipDuration aumentado a 0.3s, máximo 2.2s para melodías más largas
    // Suelo de 0.3 s = más del TRIPLE del paso por encima de 140 BPM: las notas de clip se
    // solapaban en todo el electrónico rápido. Límites atados al tempo (noteSecondsFromSteps).
    const pasosDeClip = Number(note.duration) || 1.1;
    const clipDuration = (typeof window.noteSecondsFromSteps === 'function')
      ? window.noteSecondsFromSteps(pasosDeClip, { stepDur, sueloFijo: 0.3 })
      : Math.max(0.3, Math.min(2.2, stepDur * pasosDeClip));
    const clipOffset = Math.max(0, Math.min(stepDur * 0.95, stepDur * (Number(note.offset) || 0)));
    const chordNotes = Array.isArray(note.notes) && note.notes.length
      ? note.notes.filter((midi) => Number.isFinite(midi))
      : getRootNoteSet(note.midi);
    const baseTriggerTime = time + clipOffset;
    // Obtener instrumento asignado al track "instrument"
    const instrumentTrackInstrument = String(state.channels?.instrument?.instrument || "").trim();
    const clipInstrumentId = instrumentTrackInstrument || "lead";
  
    const bandGenres = new Set(["rock", "punk", "reggae", "ska", "metal", "funkrock", "grunge", "blues"]);
    const bandMode = Boolean(state.autoComposerEnabled && bandGenres.has(state.autoComposerGenre) && chordNotes.length >= 2);
  
    // Parámetros para humanización
    const humanizeGenre = String(state.autoComposerGenre || "mixed").toLowerCase();
    const humanizeBpm = Number(state.bpm) || 120;
  
    if (!bandMode) {
      chordNotes.forEach((midi, idx) => {
        let velocity = Math.max(0.08, clipVelocity * gainMul);
        let noteTime = baseTriggerTime + idx * 0.001;
        let noteDuration = clipDuration;
        // Vibrato del humanizador → lector en trigger-one-shot. Como el slide y el bend:
        // solo en la nota única de la línea (ondular todas las voces de un acorde a la
        // vez = coro desafinado, no expresión).
        let vibratoDeClip = null;

        // Aplicar humanización expresiva
        if (typeof humanizeMelodyNote === "function") {
          const humanized = humanizeMelodyNote(
            { midi, time: noteTime, duration: noteDuration, velocity },
            step,
            humanizeGenre,
            { bpm: humanizeBpm, phrasePosition: step, phraseLength: 16, nextNoteExists: idx < chordNotes.length - 1, trackId: "instrument" }
          );
          noteTime = humanized.time;
          velocity = Math.max(0.08, humanized.velocity * gainMul);
          noteDuration = humanized.duration;
          if (humanized.vibrato && humanized.vibrato.enabled && chordNotes.length === 1) {
            vibratoDeClip = humanized.vibrato;
          }
        }

        triggerInstrumentOneShotAt(midi, noteTime, noteDuration, velocity, {
          stable: true,
          instrumentId: clipInstrumentId,
          trackId: "instrument",
          // Slide 303 (acid): solo tiene sentido en la nota única de la línea,
          // no en las notas de un acorde inyectado.
          slideFromMidi: chordNotes.length === 1 ? (Number(note.slideFromMidi) || 0) : 0,
          // Bend de blues: igual que el slide, solo en la nota única — doblar la cuerda de
          // todas las voces de un acorde a la vez no es un gesto de guitarrista.
          bendUpCents: chordNotes.length === 1 ? (Number(note.bendUpCents) || 0) : 0,
          vibrato: vibratoDeClip,
        });
      });
      return;
    }
  
    const sortedNotes = [...new Set(chordNotes.map((midi) => Math.round(midi)))].sort((a, b) => a - b);
    const maxNotes = state.autoComposerGenre === "punk" ? 3 : 4;
    const shapedNotes = sortedNotes.length > maxNotes ? sortedNotes.slice(0, maxNotes) : sortedNotes;
    const role = String(state.autoComposerInstrumentRole || "rhythm");
    const barNumber = Math.max(1, Math.floor((Number(state.playbackStepCounter) || 0) / STEPS) + 1);
    const oddBar = barNumber % 2 === 1;
    let roleNotes = shapedNotes;
    if (role === "bass") {
      roleNotes = shapedNotes.slice(0, Math.min(2, shapedNotes.length));
    } else if (role === "lead") {
      roleNotes = shapedNotes.slice(Math.max(0, shapedNotes.length - 2));
    } else {
      roleNotes = shapedNotes;
    }
    if (AUTO_COMPOSER_REAL_BAND_GENRES.has(state.autoComposerGenre) && roleNotes.length >= 2) {
      if (oddBar) {
        // Call: barra impar más estable (menos notas).
        roleNotes = roleNotes.slice(0, Math.max(1, Math.ceil(roleNotes.length / 2)));
      } else {
        // Response: barra par más abierta para responder.
        roleNotes = shapedNotes;
      }
    }
    // Groove real por género/rol: evita fraseo MIDI genérico.
    if (bandMode && role === "rhythm") {
      const riff = getAutoComposerRiffProfile(state.autoComposerGenre);
      if (state.autoComposerGenre === "reggae" || state.autoComposerGenre === "ska") {
        // Skank: contratiempo (2,6,10,14 en grid de 16 pasos).
        const skankSoft = [2, 6, 10, 14];
        const skankMedium = [2, 4, 6, 10, 12, 14];
        const skankHard = [1, 2, 4, 6, 8, 10, 12, 14];
        const allowed = riff.riffPattern === "hard"
          ? skankHard
          : (riff.riffPattern === "soft" ? skankSoft : skankMedium);
        if (!allowed.includes(step % STEPS)) return;
      } else if (state.autoComposerGenre === "metal") {
        // Metal riff: 8th + gallop para sensación de riff continuo.
        const hardGallop = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15];
        const mediumGallop = [0, 2, 3, 4, 6, 7, 8, 10, 12, 14];
        const softGallop = [0, 2, 4, 6, 8, 10, 12, 14];
        const allowed = riff.riffPattern === "hard"
          ? hardGallop
          : (riff.riffPattern === "soft" ? softGallop : mediumGallop);
        if (!allowed.includes(step % STEPS)) return;
      } else if (state.autoComposerGenre === "pop") {
        // Pop guitarrero: 8ths estables con acentos en negras.
        const popHard = [0, 2, 4, 6, 8, 10, 12, 14];
        const popMedium = [0, 2, 4, 8, 10, 12, 14];
        const popSoft = [0, 4, 8, 12];
        const allowed = riff.riffPattern === "hard"
          ? popHard
          : (riff.riffPattern === "soft" ? popSoft : popMedium);
        if (!allowed.includes(step % STEPS)) return;
      } else if (state.autoComposerGenre === "punk") {
        // Downstrokes 8th: mantener ataque constante en pares.
        if (step % 2 !== 0) return;
      } else if (state.autoComposerGenre === "rock") {
        // Rock rítmico: anclas en negras + alguna contra.
        const rockHard = [0, 2, 3, 4, 6, 8, 10, 11, 12, 14];
        const rockMedium = [0, 2, 4, 6, 8, 10, 12, 14];
        const rockSoft = [0, 4, 8, 12];
        const allowed = riff.riffPattern === "hard"
          ? rockHard
          : (riff.riffPattern === "soft" ? rockSoft : rockMedium);
        if (!allowed.includes(step % STEPS)) return;
      }
    } else if (bandMode && role === "bass") {
      // Bajo más estructurado: base en negras con pickups suaves.
      const onBeat = step % 4 === 0;
      const pickup = step % 8 === 7;
      if (!onBeat && !pickup) return;
    }
    const strumProfile = getAutoComposerClipStrumProfile(state.autoComposerGenre, step, stepDur, roleNotes.length, sectionName);
    const riff = getAutoComposerRiffProfile(state.autoComposerGenre);
    const genreTune = AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING[state.autoComposerGenre] || null;
    const genreAccentMul = clamp(Number(genreTune?.accentMul) || 1, 0.8, 1.2);
    const strumNotes = strumProfile.directionDown ? roleNotes : [...roleNotes].reverse();
    const strumSpreadSec = Math.max(0.001, Number(strumProfile.spreadSec) || 0.008);
    const maxOffset = Math.min(stepDur * 0.2, strumSpreadSec * Math.max(1, strumNotes.length - 1));
    // Mínimo de gateDur aumentado a 0.3s para notas audibles
    const gateDur = Math.max(0.3, clipDuration * clamp(Number(strumProfile.gateMul) || 0.85, 0.55, 1.1));
  
    strumNotes.forEach((midi, idx) => {
      const stepAccent = (step % 4 === 0) ? 1.08 : ((step % 4 === 2) ? 1.02 : 0.96);
      const riffAccent = riff.riffPattern === "hard"
        ? ((step % 4 === 0 || step % 4 === 3) ? 1.08 : 0.98)
        : (riff.riffPattern === "soft" ? 0.96 : 1);
      const accent = (idx === 0
        ? 1.08
        : (state.autoComposerGenre === "reggae" && idx === strumNotes.length - 1 ? 0.94 : 1)) * stepAccent * riffAccent * riff.accentMul * genreAccentMul;
  
      let noteVelocity = clamp(clipVelocity * gainMul * accent, 0.08, 1.2);
      let noteOffset = Math.min(maxOffset, idx * strumSpreadSec);
      let noteDuration = gateDur;
  
      // Aplicar humanización expresiva adicional para géneros instrumentales
      if (typeof humanizeMelodyTiming === "function" && typeof humanizeMelodyDuration === "function") {
        // Humanizar timing con micro-variaciones
        const timingOffset = humanizeMelodyTiming(0, step, humanizeGenre, humanizeBpm);
        noteOffset += (timingOffset - 0) * 0.5; // Aplicar solo 50% del offset para no romper el strum
  
        // Humanizar duración
        noteDuration = humanizeMelodyDuration(gateDur, step, humanizeGenre, { nextNoteExists: idx < strumNotes.length - 1 });
  
        // Humanizar velocity sutilmente (ya tiene acentos de género)
        if (typeof humanizeMelodyVelocity === "function") {
          const humanizedVel = humanizeMelodyVelocity(noteVelocity, step, humanizeGenre, { phrasePosition: step });
          // Mezclar 30% humanizado, 70% original (para preservar acentos de género)
          noteVelocity = noteVelocity * 0.7 + humanizedVel * 0.3;
        }
      }
  
      triggerInstrumentOneShotAt(midi, baseTriggerTime + noteOffset, noteDuration, clamp(noteVelocity, 0.08, 1.2), {
        stable: true,
        articulation: strumProfile.articulation,
        instrumentId: clipInstrumentId,
        trackId: "instrument",
      });
    });
  }

  window.playClipStep = playClipStep;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] playClipStep cargado');
})();
