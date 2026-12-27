/**
 * ============================================================================
 * ARRANGEMENT CLIPS OPERATIONS MODULE
 * Operaciones avanzadas: split, merge, fade, transpose, quantize, reverse
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // SYNC clip.midiNotes -> midiClip.notes
  // ============================================
  //
  // BUG QUE ARREGLA: las ops del menú contextual (reverse/quantize/transpose/loop/split)
  // mutan `clip.midiNotes`, pero el playback y el piano-roll leen `midiClip.notes`
  // (resuelto vía `clip.midiClipId`). La siembra clip.midiNotes -> midiClip.notes es
  // UNIDIRECCIONAL y de una sola vez (solo cuando midiClip.notes está vacío), así que en
  // cualquier clip ya abierto en el piano-roll esas ops editaban datos que nadie relee
  // = no-op silencioso.
  //
  // Tras una EDICIÓN MANUAL del usuario reescribimos midiClip.notes a partir de
  // clip.midiNotes, traduciendo los campos y minteando id con el helper real. NO tocamos
  // el flujo del AutoDJ: este helper solo se invoca desde las ops de menú.
  //
  // Traducción de campos clip.midiNotes -> midiClip.notes:
  //   pitch        -> pitch          (igual)
  //   startStep    -> startStep      (igual)
  //   duration     -> durationSteps  (RENOMBRADO: el mismatch que causaba el bug)
  //   velocity     -> velocity       (igual)
  //   (sin id)     -> id             (minteado por createMidiNote, UUID)
  function syncClipNotesToMidiClip(clip) {
    if (!clip) return false;

    const midiClipId = String(clip.midiClipId || "").trim();
    if (!midiClipId) return false;

    const resolveMidiClip = window.getMidiClip;
    if (typeof resolveMidiClip !== "function") return false;

    const midiClip = resolveMidiClip(midiClipId);
    if (!midiClip) return false;

    if (!Array.isArray(clip.midiNotes)) return false;

    const mintMidiNote = window.createMidiNote;

    midiClip.notes = clip.midiNotes.map((sourceNote, index) => {
      const pitch = Math.max(0, Math.min(127, Math.round(
        Number(sourceNote?.pitch ?? sourceNote?.note ?? sourceNote?.midi ?? 60)
      )));
      const startStep = Math.max(0, Math.round(
        Number(sourceNote?.startStep ?? index)
      ));
      // clip.midiNotes usa `duration`; midiClip.notes usa `durationSteps`.
      const durationSteps = Math.max(1, Math.round(
        Number(sourceNote?.duration ?? sourceNote?.durationSteps ?? 1)
      ));
      const velocity = Math.max(1, Math.min(127, Math.round(
        Number(sourceNote?.velocity ?? 100)
      )));

      if (typeof mintMidiNote === "function") {
        return mintMidiNote(pitch, startStep, durationSteps, velocity);
      }
      // Fallback defensivo si el piano-roll aún no ha cargado: misma forma + id minteado.
      return {
        id: (crypto?.randomUUID?.() || `note_${Date.now()}_${index}`),
        pitch,
        startStep,
        durationSteps,
        velocity,
        selected: false,
      };
    });

    // El piano-roll y el playback releen midiClip.notes en vivo; un bump de modifiedAt es
    // el mecanismo que ya usa el resto del código (AutoDJ) para que se reflejen los cambios.
    midiClip.modifiedAt = Date.now();
    // Marca como edición manual: ya no es semilla auto-cadencia regenerable.
    midiClip.__autoCadenceSeed = false;

    return true;
  }

  // ============================================
  // SPLIT CLIP
  // ============================================

  function splitClip(clipId, splitBar) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) {
      safeCall(window.showToast, "Clip no encontrado", { severity: "error" });
      return null;
    }

    const absoluteSplitBar = clip.startBar + splitBar;

    if (splitBar <= 0 || splitBar >= clip.durationBars) {
      safeCall(window.showToast, "El punto de corte debe estar dentro del clip", { severity: "warning" });
      return null;
    }

    const firstDuration = splitBar;
    const secondDuration = clip.durationBars - splitBar;

    // Calcular la división de notas ANTES de mutar el clip (el resize de abajo no las
    // toca, pero las capturamos por claridad y para no depender del orden).
    const stepsPerBar = 16;
    const splitStep = splitBar * stepsPerBar;
    let firstNotes = null;
    let secondNotes = null;
    if (clip.midiNotes && Array.isArray(clip.midiNotes)) {
      firstNotes = clip.midiNotes.filter(note => note.startStep < splitStep);
      secondNotes = clip.midiNotes
        .filter(note => note.startStep >= splitStep)
        .map(note => ({ ...note, startStep: note.startStep - splitStep }));
    }

    // IMPORTANTE: encoger el original PRIMERO y añadir la 2ª mitad DESPUÉS. Si se añade
    // antes, el original todavía ocupa todo su span → addClip detecta colisión en
    // absoluteSplitBar y devuelve null → se perdían las notas Y la 2ª mitad, con un toast
    // de "éxito" engañoso (bug de pérdida de datos en una interacción común).
    safeCall(window.resizeClip, clipId, firstDuration);
    const secondClip = safeCall(window.addClip, clip.trackId, clip.patternId, absoluteSplitBar, secondDuration);

    if (secondClip) {
      secondClip.color = clip.color;
      secondClip.instrumentCategory = clip.instrumentCategory;
      if (firstNotes) {
        clip.midiNotes = firstNotes;
        secondClip.midiNotes = secondNotes;
        // Si el original ya estaba abierto en el piano-roll, su midiClip.notes quedaría
        // obsoleto tras recortar las notas → sincroniza. El 2º clip es nuevo (sin
        // midiClipId), así que su sync es no-op hasta que se abra (siembra normal).
        syncClipNotesToMidiClip(clip);
        syncClipNotesToMidiClip(secondClip);
      }
      // Dividir fades
      if (clip.fadeIn !== undefined) {
        secondClip.fadeOut = clip.fadeOut;
        clip.fadeOut = 0;
        secondClip.fadeIn = 0;
      }
    } else {
      // El resize ya se aplicó; al menos no perdemos el original. Avisamos del fallo real
      // en vez del falso "éxito" anterior.
      safeCall(window.showToast, "No se pudo crear la 2ª mitad del clip", { severity: "warning" });
    }

    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);

    if (secondClip) {
      safeCall(window.showToast, `Clip dividido en bar ${absoluteSplitBar + 1}`, { severity: "success" });
    }

    return {
      first: clip,
      second: secondClip
    };
  }

  // ============================================
  // MERGE CLIPS
  // ============================================

  function mergeClips(clipIds) {
    if (!clipIds || clipIds.length < 2) {
      safeCall(window.showToast, "Se necesitan al menos 2 clips para unir", { severity: "warning" });
      return null;
    }

    const clips = clipIds
      .map(id => safeCall(window.getClipById, id))
      .filter(c => c !== null)
      .sort((a, b) => a.startBar - b.startBar);

    if (clips.length < 2) {
      safeCall(window.showToast, "Clips no encontrados", { severity: "error" });
      return null;
    }

    const trackId = clips[0].trackId;
    if (!clips.every(c => c.trackId === trackId)) {
      safeCall(window.showToast, "Todos los clips deben estar en el mismo track", { severity: "warning" });
      return null;
    }

    // Verificar adyacencia
    for (let i = 1; i < clips.length; i++) {
      const prevEnd = clips[i - 1].startBar + clips[i - 1].durationBars;
      const currentStart = clips[i].startBar;
      if (Math.abs(prevEnd - currentStart) > 0.1) {
        safeCall(window.showToast, "Los clips deben ser adyacentes para unirlos", { severity: "warning" });
        return null;
      }
    }

    const mergedStartBar = clips[0].startBar;
    const mergedEndBar = clips[clips.length - 1].startBar + clips[clips.length - 1].durationBars;
    const mergedDuration = mergedEndBar - mergedStartBar;

    const mergedClip = safeCall(window.addClip, trackId, clips[0].patternId, mergedStartBar, mergedDuration);

    if (mergedClip) {
      mergedClip.color = clips[0].color;
      mergedClip.instrumentCategory = clips[0].instrumentCategory;

      // Fusionar notas MIDI
      const allMidiNotes = [];
      const stepsPerBar = 16;

      clips.forEach(clip => {
        if (clip.midiNotes && Array.isArray(clip.midiNotes)) {
          const barOffset = (clip.startBar - mergedStartBar) * stepsPerBar;
          clip.midiNotes.forEach(note => {
            allMidiNotes.push({
              ...note,
              startStep: note.startStep + barOffset
            });
          });
        }
      });

      if (allMidiNotes.length > 0) {
        mergedClip.midiNotes = allMidiNotes;
      }

      mergedClip.fadeIn = clips[0].fadeIn || 0;
      mergedClip.fadeOut = clips[clips.length - 1].fadeOut || 0;

      clips.forEach(clip => safeCall(window.removeClip, clip.id));
      safeCall(window.selectClip, mergedClip.id);
    }

    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);

    safeCall(window.showToast, `${clips.length} clips fusionados`, { severity: "success" });

    return mergedClip;
  }

  // ============================================
  // FADE IN/OUT
  // ============================================

  function setClipFadeIn(clipId, fadeTime) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    clip.fadeIn = Math.max(0, Math.min(2, fadeTime));
    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);
  }

  function setClipFadeOut(clipId, fadeTime) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    clip.fadeOut = Math.max(0, Math.min(2, fadeTime));
    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);
  }

  // ============================================
  // GAIN
  // ============================================

  function setClipGain(clipId, gain) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    clip.gain = Math.max(0, Math.min(2, gain));
    safeCall(window.saveArrangementToStorage);
  }

  // ============================================
  // TRANSPOSE
  // ============================================

  function transposeClip(clipId, semitones) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip || !clip.midiNotes) {
      safeCall(window.showToast, "El clip no tiene notas MIDI para transponer", { severity: "warning" });
      return;
    }

    const clampedSemitones = Math.max(-24, Math.min(24, semitones));

    clip.midiNotes = clip.midiNotes.map(note => ({
      ...note,
      pitch: note.pitch + clampedSemitones
    }));

    clip.transposeOffset = (clip.transposeOffset || 0) + clampedSemitones;

    syncClipNotesToMidiClip(clip);

    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);

    safeCall(window.showToast, `Clip transpuesto ${clampedSemitones > 0 ? '+' : ''}${clampedSemitones} semitonos`, { severity: "success" });
  }

  // ============================================
  // QUANTIZE
  // ============================================

  function quantizeClip(clipId, gridSize = 4) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip || !clip.midiNotes) {
      safeCall(window.showToast, "El clip no tiene notas MIDI para cuantizar", { severity: "warning" });
      return;
    }

    const gridSteps = 16 / gridSize;

    clip.midiNotes = clip.midiNotes.map(note => {
      const quantizedStart = Math.round(note.startStep / gridSteps) * gridSteps;
      return {
        ...note,
        startStep: quantizedStart
      };
    });

    syncClipNotesToMidiClip(clip);

    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);

    safeCall(window.showToast, `Clip cuantizado a 1/${gridSize}`, { severity: "success" });
  }

  // ============================================
  // REVERSE
  // ============================================

  function reverseClip(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip || !clip.midiNotes || clip.midiNotes.length === 0) {
      safeCall(window.showToast, "El clip no tiene notas MIDI para invertir", { severity: "warning" });
      return;
    }

    const stepsPerBar = 16;
    const totalSteps = clip.durationBars * stepsPerBar;

    clip.midiNotes = clip.midiNotes.map(note => ({
      ...note,
      // Clampa: las notas que cruzan el final darían startStep negativo y se
      // apilarían en step 0; mantenlas dentro de [0, totalSteps - duration].
      startStep: Math.max(0, Math.min(totalSteps - note.duration, totalSteps - note.startStep - note.duration))
    }));

    syncClipNotesToMidiClip(clip);

    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);

    safeCall(window.showToast, "Clip invertido", { severity: "success" });
  }

  // ============================================
  // LOOP CONTENT
  // ============================================

  function loopClipContent(clipId, times = 2) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip || !clip.midiNotes) {
      safeCall(window.showToast, "El clip no tiene notas MIDI", { severity: "warning" });
      return;
    }

    times = Math.max(1, Math.min(8, times));

    // resizeClip clampará la duración a (arrangementState.length - clip.startBar);
    // limita las copias a las que caben para no dejar notas colgando fuera del clip.
    const arrangementState = window._arrangementState?.arrangementState;
    if (arrangementState && Number.isFinite(arrangementState.length) && clip.durationBars > 0) {
      const maxBars = arrangementState.length - clip.startBar;
      const maxTimes = Math.floor(maxBars / clip.durationBars);
      times = Math.max(1, Math.min(times, maxTimes));
    }

    const stepsPerBar = 16;
    const originalSteps = clip.durationBars * stepsPerBar;
    const originalNotes = [...clip.midiNotes];

    for (let i = 1; i < times; i++) {
      const offset = i * originalSteps;
      originalNotes.forEach(note => {
        clip.midiNotes.push({
          ...note,
          startStep: note.startStep + offset
        });
      });
    }

    safeCall(window.resizeClip, clipId, clip.durationBars * times);
    syncClipNotesToMidiClip(clip);
    safeCall(window.showToast, `Contenido duplicado ${times}x`, { severity: "success" });
  }

  // ============================================
  // TOGGLE CLIP MUTE
  // ============================================

  function toggleClipMute(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    clip.muted = !clip.muted;
    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);
  }

  // ============================================
  // FREEZE/UNFREEZE CLIP
  // ============================================

  function freezeClip(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    clip.frozen = !clip.frozen;
    const action = clip.frozen ? "congelado" : "descongelado";

    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);
    safeCall(window.showToast, `Clip ${action}`, { severity: "success" });
  }

  // ============================================
  // FIT CLIP TO LOOP
  // ============================================

  function fitClipToLoop(clipId) {
    const { arrangementState } = window._arrangementState || {};
    const clip = safeCall(window.getClipById, clipId);
    if (!clip || !arrangementState) return;

    const loopLength = arrangementState.loopEnd - arrangementState.loopStart;
    if (loopLength <= 0) return;

    safeCall(window.moveClip, clipId, arrangementState.loopStart);
    safeCall(window.resizeClip, clipId, loopLength);

    safeCall(window.showToast, "Clip ajustado al loop", { severity: "success" });
  }

  // ============================================
  // DUPLICATE TO NEXT BAR
  // ============================================

  function duplicateClipToNextBar(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    const newStartBar = clip.startBar + clip.durationBars;
    const newClip = safeCall(window.addClip, clip.trackId, clip.patternId, newStartBar, clip.durationBars);

    if (newClip) {
      newClip.color = clip.color;
      newClip.midiNotes = clip.midiNotes ? [...clip.midiNotes] : undefined;
      safeCall(window.selectClip, newClip.id);
      safeCall(window.showToast, "Clip duplicado", { severity: "success" });
    }

    return newClip;
  }

  // ============================================
  // NORMALIZE AUDIO CLIP
  // ============================================

  function normalizeAudioClip(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip || !safeCall(window.isAudioArrangementClip, clip)) {
      safeCall(window.showToast, "Solo se pueden normalizar clips de audio", { severity: "warning" });
      return;
    }

    // Proyectos viejos ya guardados pueden traer audioBuffer corrupto ({} tras un
    // JSON.stringify de un AudioBuffer en vivo): trátalo como "sin buffer", no crashees.
    if (!clip.audioBuffer || typeof clip.audioBuffer.getChannelData !== "function") {
      safeCall(window.showToast, "El clip no tiene buffer de audio cargado", { severity: "warning" });
      return;
    }

    try {
      const channelData = clip.audioBuffer.getChannelData(0);
      let maxAbs = 0;

      for (let i = 0; i < channelData.length; i++) {
        const absValue = Math.abs(channelData[i]);
        if (absValue > maxAbs) maxAbs = absValue;
      }

      if (maxAbs > 0 && maxAbs < 1) {
        const normFactor = 1 / maxAbs;
        clip.gain = (clip.gain || 1) * normFactor;

        safeCall(window.saveArrangementToStorage);
        safeCall(window.showToast, `Clip normalizado (gain: ${clip.gain.toFixed(2)})`, { severity: "success" });
      } else {
        safeCall(window.showToast, "El clip ya esta normalizado", { severity: "info" });
      }
    } catch (err) {
      console.warn('[NormalizeClip] Error:', err);
      safeCall(window.showToast, "Error al normalizar", { severity: "error" });
    }
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const ClipsOperationsModule = {
    splitClip,
    mergeClips,
    setClipFadeIn,
    setClipFadeOut,
    setClipGain,
    transposeClip,
    quantizeClip,
    reverseClip,
    loopClipContent,
    toggleClipMute,
    freezeClip,
    fitClipToLoop,
    duplicateClipToNextBar,
    normalizeAudioClip,
    syncClipNotesToMidiClip,
  };

  // Export interno
  window._arrangementClipsOperations = ClipsOperationsModule;

  // Exports publicos
  window.splitClip = splitClip;
  window.mergeClips = mergeClips;
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (setClipFadeIn)
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (setClipFadeOut)
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (setClipGain)
  window.transposeClip = transposeClip;
  window.quantizeClip = quantizeClip;
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (reverseClip)
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (loopClipContent)
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (toggleClipMute)
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (freezeClip)
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (fitClipToLoop)
  // export retirado (lote colisiones 2026-07-09): duplicateClipToNextBar —
  // PISADO por context-menu.js (carga después; su copia es la BUENA tras el
  // fix 9ae1974 que copia midiNotes/color y clona el midiClip).
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (normalizeAudioClip)
  window.syncClipNotesToMidiClip = syncClipNotesToMidiClip;

  console.log('[ArrangementClipsOperations] Modulo cargado');

})();
