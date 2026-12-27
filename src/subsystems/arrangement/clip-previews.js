/**
 * ============================================================================
 * ARRANGEMENT CLIP PREVIEWS MODULE
 * Renderizado de previews visuales para clips (waveforms, MIDI, synth)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // HASH HELPER
  // ============================================

  function hashStringToNumber(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  // ============================================
  // PATTERN NAME HELPER
  // ============================================

  function getPatternNameForClip(clip) {
    if (!clip) return "Clip";

    // Si tiene label personalizado, usarlo
    if (clip.label) return clip.label;

    // Si es clip de audio, mostrar nombre del archivo
    if (safeCall(window.isAudioArrangementClip, clip)) {
      return clip.audioFileName || clip.audioUrl?.split('/').pop() || "Audio";
    }

    // Buscar nombre del patron
    const patterns = window.state?.patternBank?.[clip.trackId];
    const pattern = patterns?.[clip.patternId];
    if (pattern?.name) return pattern.name;

    // Nombre por defecto basado en trackId
    const trackLabel = String(clip.trackId || "").replace(/[-_]+/g, " ");
    return `${trackLabel} #${(clip.patternId || 0) + 1}`;
  }

  // ============================================
  // CLIP CONTENT RENDERING
  // ============================================

  function renderClipContent(clip, patternName, barWidth) {
    const isAudioClip = safeCall(window.isAudioArrangementClip, clip) || false;
    const clipWidth = clip.durationBars * barWidth - 2;
    const clipHeight = 48;
    const clipTypeLabel = isAudioClip ? "Onda azul" : "Nota verde";
    const clipTypeHint = isAudioClip
      ? "Bucle de audio (no cambia de instrumento)"
      : "Bucle MIDI (sí cambia de instrumento)";

    // Prioridad: Instrumento del CLIP > Instrumento del TRACK > Categoria inferida
    const clipOwnInstrument = String(clip.instrument || "").trim();
    const trackInstrumentLabel = safeCall(window.getTrackInstrumentLabel, clip.trackId) || "";
    const instrumentLabel = clipOwnInstrument
      ? clipOwnInstrument.replace(/[-_]+/g, " ").replace(/\b\w/g, m => m.toUpperCase())
      : trackInstrumentLabel;

    const instrumentIconSvg = safeCall(window.getInstrumentIconSvg, clipOwnInstrument || clip.instrumentCategory || instrumentLabel || clip.trackId) || "";
    const clipTypeIconSvg = safeCall(window.getClipTypeIconSvg, isAudioClip) || "";

    // Indicador de que el clip tiene instrumento propio
    const hasOwnInstrument = clipOwnInstrument &&
      clipOwnInstrument.toLowerCase() !== String(window.state?.channels?.[clip.trackId]?.instrument || "").toLowerCase();
    const ownInstrumentClass = hasOwnInstrument ? "clip-own-instrument" : "";
    const ownInstrumentHint = hasOwnInstrument ? " (propio, diferente al track)" : "";

    // Header del clip
    let headerHtml = `
      <div class="clip-header">
        <div class="clip-row-top">
          <span class="clip-name" title="${patternName}">${patternName}</span>
          <span class="clip-kind-badge" title="${clipTypeHint}">${clipTypeIconSvg}<span>${clipTypeLabel}</span></span>
        </div>
        <div class="clip-row-bottom">
          <span class="clip-track-instrument ${ownInstrumentClass}" title="Instrumento del clip${ownInstrumentHint}">${instrumentIconSvg}<span>${instrumentLabel}</span></span>
        </div>
        ${clip.muted ? '<span class="clip-muted-badge">M</span>' : ''}
        ${clip.frozen ? '<span class="clip-frozen-badge">❄️</span>' : ''}
      </div>
    `;

    // Contenido visual segun tipo
    let contentHtml = '';
    const isSynthClip = clip.type === "synth";

    if (isAudioClip) {
      contentHtml = renderWaveformPreview(clip, clipWidth, clipHeight - 16);
    } else if (isSynthClip) {
      contentHtml = renderSynthClipPreview(clip, clipWidth, clipHeight - 16);
    } else {
      contentHtml = renderMIDIPatternPreview(clip, clipWidth, clipHeight - 16);
    }

    return headerHtml + `<div class="clip-content" style="height: ${clipHeight - 16}px; overflow: hidden;">${contentHtml}</div>`;
  }

  // ============================================
  // WAVEFORM PREVIEW
  // ============================================

  function renderWaveformPreview(clip, width, height) {
    // Si tiene waveform cacheado, usarlo
    if (clip.waveformPath) {
      return `
        <svg class="clip-waveform" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="width: 100%; height: 100%;">
          <path d="${clip.waveformPath}" fill="rgba(255,255,255,0.4)" stroke="rgba(255,255,255,0.6)" stroke-width="0.5"/>
        </svg>
      `;
    }

    // Si hay audioBuffer disponible, generar waveform
    if (clip.audioBuffer) {
      const waveformPath = generateWaveformPath(clip.audioBuffer, width, height);
      clip.waveformPath = waveformPath;
      return `
        <svg class="clip-waveform" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="width: 100%; height: 100%;">
          <path d="${waveformPath}" fill="rgba(255,255,255,0.4)" stroke="rgba(255,255,255,0.6)" stroke-width="0.5"/>
        </svg>
      `;
    }

    // Placeholder memoizado
    const cacheKey = `placeholder_${clip.id}_${Math.round(width)}`;
    if (!clip._placeholderSvg || clip._placeholderKey !== cacheKey) {
      const bars = Math.max(8, Math.floor(width / 6));
      let barsHtml = '';
      const seed = hashStringToNumber(clip.id || 'default');
      for (let i = 0; i < bars; i++) {
        const pseudoRandom = ((seed * (i + 1) * 9301 + 49297) % 233280) / 233280;
        const barHeight = 20 + pseudoRandom * 60;
        const x = (i / bars) * 100;
        barsHtml += `<rect x="${x}%" y="${50 - barHeight/2}%" width="3%" height="${barHeight}%" fill="rgba(255,255,255,0.3)" rx="1"/>`;
      }
      clip._placeholderSvg = barsHtml;
      clip._placeholderKey = cacheKey;
    }

    return `
      <svg class="clip-waveform audio-placeholder" viewBox="0 0 100 100" preserveAspectRatio="none" style="width: 100%; height: 100%;">
        ${clip._placeholderSvg}
      </svg>
    `;
  }

  // ============================================
  // SYNTH CLIP PREVIEW
  // ============================================

  function renderSynthClipPreview(clip, width, height) {
    const trackId = clip.trackId;
    const clipColor = clip.color || "#ff9800";

    // Para el instrumento, mostrar las notas de clipNotes
    if (trackId === "instrument") {
      const clipNotes = Array.isArray(window.state?.clipNotes) ? window.state.clipNotes : [];
      const activeNotes = clipNotes.filter(note => note !== null);

      if (activeNotes.length === 0) {
        return `
          <div class="clip-synth-placeholder" style="display: flex; align-items: center; justify-content: center; height: 100%; opacity: 0.6; font-size: 0.65rem; color: ${clipColor};">
            Instrumento activo
          </div>
        `;
      }

      const notesMidi = clipNotes.map((note, idx) => note ? { step: idx, midi: note.midi || 60 } : null).filter(Boolean);
      const minMidi = Math.min(...notesMidi.map(n => n.midi));
      const maxMidi = Math.max(...notesMidi.map(n => n.midi));
      const midiRange = Math.max(1, maxMidi - minMidi);
      const numSteps = 16;
      const stepWidth = width / numSteps;

      let notesHtml = '';
      notesMidi.forEach(noteData => {
        const x = (noteData.step / numSteps) * 100;
        const y = 100 - ((noteData.midi - minMidi) / midiRange) * 80 - 10;
        notesHtml += `<rect x="${x}%" y="${y}%" width="${Math.max(2, stepWidth - 1)}px" height="12%" fill="${clipColor}" opacity="0.85" rx="2"/>`;
      });

      return `
        <svg class="clip-synth-preview" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="width: 100%; height: 100%;">
          ${notesHtml}
        </svg>
      `;
    }

    // Para theremin/sawblade, mostrar una onda estilizada
    const iconEmoji = trackId === "theremin" ? "📡" : "🪚";
    const wavePath = generateSynthWavePath(width, height, trackId);

    return `
      <div class="clip-synth-live" style="position: relative; height: 100%;">
        <svg class="clip-synth-wave" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="width: 100%; height: 100%;">
          <path d="${wavePath}" fill="none" stroke="${clipColor}" stroke-width="2" opacity="0.7"/>
        </svg>
        <span style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); font-size: 1rem; opacity: 0.6;">${iconEmoji}</span>
      </div>
    `;
  }

  function generateSynthWavePath(width, height, trackId) {
    const midY = height / 2;
    const amplitude = height * 0.35;
    const frequency = trackId === "theremin" ? 3 : 5;
    let pathData = `M 0 ${midY}`;

    if (trackId === "sawblade") {
      const segments = Math.floor(width / 20);
      for (let i = 0; i <= segments; i++) {
        const x = (i / segments) * width;
        const y = midY + (i % 2 === 0 ? -amplitude : amplitude);
        pathData += ` L ${x} ${y}`;
      }
    } else {
      const points = 50;
      for (let i = 0; i <= points; i++) {
        const x = (i / points) * width;
        const y = midY + Math.sin((i / points) * Math.PI * 2 * frequency) * amplitude;
        pathData += ` L ${x} ${y}`;
      }
    }

    return pathData;
  }

  // ============================================
  // MIDI PATTERN PREVIEW
  // ============================================

  function renderMIDIPatternPreview(clip, width, height) {
    const trackId = clip.trackId;
    const patternId = clip.patternId;

    const patterns = window.state?.patternBank?.[trackId];
    const patternData = patterns?.[patternId]?.steps || window.state?.patternBank?.[trackId]?.[0]?.steps;

    if (!patternData) {
      return `
        <div class="clip-midi-placeholder" style="display: flex; align-items: center; justify-content: center; height: 100%; opacity: 0.5; font-size: 0.6rem;">
          ♫
        </div>
      `;
    }

    const trackLower = trackId.toLowerCase();
    const isDrumTrack = trackLower.includes('kick') || trackLower.includes('snare') ||
                        trackLower.includes('hihat') || trackLower.includes('clap') ||
                        trackLower.includes('drum') || trackLower.includes('perc');

    if (isDrumTrack) {
      return renderDrumPatternPreview(patternData, width, height);
    } else {
      return renderMelodicPatternPreview(clip, patternData, width, height);
    }
  }

  function renderDrumPatternPreview(patternData, width, height) {
    const steps = Array.isArray(patternData) ? patternData : [];
    const numSteps = Math.max(steps.length, 16);

    let stepsHtml = '';

    steps.forEach((step, index) => {
      if (step && (step.active !== false)) {
        const x = (index / numSteps) * 100;
        const velocity = step.velocity || step.v || 0.8;
        const stepHeight = velocity * 80;
        stepsHtml += `<rect x="${x}%" y="${100 - stepHeight}%" width="${90/numSteps}%" height="${stepHeight}%" fill="rgba(255,255,255,0.6)" rx="1"/>`;
      }
    });

    return `
      <svg class="clip-midi-preview drum-grid" viewBox="0 0 100 100" preserveAspectRatio="none" style="width: 100%; height: 100%;">
        <line x1="25%" y1="0" x2="25%" y2="100%" stroke="rgba(255,255,255,0.1)" stroke-width="0.5"/>
        <line x1="50%" y1="0" x2="50%" y2="100%" stroke="rgba(255,255,255,0.15)" stroke-width="0.5"/>
        <line x1="75%" y1="0" x2="75%" y2="100%" stroke="rgba(255,255,255,0.1)" stroke-width="0.5"/>
        ${stepsHtml}
      </svg>
    `;
  }

  function renderMelodicPatternPreview(clip, patternData, width, height) {
    const midiNotes = clip.midiNotes || [];

    if (midiNotes.length === 0) {
      const noteCount = Math.floor(Math.random() * 5) + 3;
      let notesHtml = '';
      for (let i = 0; i < noteCount; i++) {
        const x = (Math.random() * 80) + 5;
        const y = 20 + (Math.random() * 60);
        const noteWidth = 10 + (Math.random() * 20);
        notesHtml += `<rect x="${x}%" y="${y}%" width="${noteWidth}%" height="15%" fill="rgba(154, 255, 228, 0.6)" rx="2"/>`;
      }
      return `
        <svg class="clip-midi-preview melodic-roll" viewBox="0 0 100 100" preserveAspectRatio="none" style="width: 100%; height: 100%;">
          ${notesHtml}
        </svg>
      `;
    }

    const minNote = Math.min(...midiNotes.map(n => n.note || n.pitch || 60));
    const maxNote = Math.max(...midiNotes.map(n => n.note || n.pitch || 60));
    const noteRange = Math.max(maxNote - minNote, 12);
    const clipDuration = clip.durationBars * 4;

    let notesHtml = '';
    midiNotes.forEach(note => {
      const noteNum = note.note || note.pitch || 60;
      const startTime = note.start || note.time || 0;
      const duration = note.duration || note.dur || 0.25;

      const x = (startTime / clipDuration) * 100;
      const y = (1 - (noteNum - minNote) / noteRange) * 80 + 10;
      const noteWidth = Math.max((duration / clipDuration) * 100, 2);

      notesHtml += `<rect x="${x}%" y="${y}%" width="${noteWidth}%" height="${80/noteRange}%" fill="rgba(154, 255, 228, 0.7)" rx="1"/>`;
    });

    return `
      <svg class="clip-midi-preview melodic-roll" viewBox="0 0 100 100" preserveAspectRatio="none" style="width: 100%; height: 100%;">
        ${notesHtml}
      </svg>
    `;
  }

  // ============================================
  // WAVEFORM PATH GENERATION
  // ============================================

  function generateWaveformPath(audioBuffer, width, height) {
    if (!audioBuffer || !audioBuffer.getChannelData) {
      return '';
    }

    try {
      const channelData = audioBuffer.getChannelData(0);
      const samples = channelData.length;
      const samplesPerPixel = Math.max(1, Math.floor(samples / width));
      const midY = height / 2;

      let pathData = `M 0 ${midY}`;

      for (let x = 0; x < width; x++) {
        const startSample = x * samplesPerPixel;
        const endSample = Math.min(startSample + samplesPerPixel, samples);

        let max = 0;
        for (let i = startSample; i < endSample; i++) {
          const sample = channelData[i];
          if (sample > max) max = sample;
        }

        const y1 = midY - (max * midY * 0.9);
        pathData += ` L ${x} ${y1}`;
      }

      for (let x = width - 1; x >= 0; x--) {
        const startSample = x * samplesPerPixel;
        const endSample = Math.min(startSample + samplesPerPixel, samples);

        let min = 0;
        for (let i = startSample; i < endSample; i++) {
          const sample = channelData[i];
          if (sample < min) min = sample;
        }

        const y2 = midY - (min * midY * 0.9);
        pathData += ` L ${x} ${y2}`;
      }

      pathData += ' Z';
      return pathData;
    } catch (err) {
      console.warn('[Waveform] Error generando waveform:', err);
      return '';
    }
  }

  // ============================================
  // SIMPLE WAVEFORM DATA (for FlexTime)
  // ============================================

  function generateSimpleWaveformData(audioBuffer) {
    if (!audioBuffer) return [];

    try {
      const channelData = audioBuffer.getChannelData(0);
      const samples = channelData.length;
      const targetPoints = 200;
      const samplesPerPoint = Math.floor(samples / targetPoints);
      const waveformData = [];

      for (let i = 0; i < targetPoints; i++) {
        const startSample = i * samplesPerPoint;
        const endSample = Math.min(startSample + samplesPerPoint, samples);

        let max = 0;
        for (let j = startSample; j < endSample; j++) {
          const absValue = Math.abs(channelData[j]);
          if (absValue > max) max = absValue;
        }
        waveformData.push(max);
      }

      return waveformData;
    } catch (err) {
      console.warn('[Waveform] Error generando datos:', err);
      return [];
    }
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const ClipPreviewsModule = {
    hashStringToNumber,
    getPatternNameForClip,
    renderClipContent,
    renderWaveformPreview,
    renderSynthClipPreview,
    generateSynthWavePath,
    renderMIDIPatternPreview,
    renderDrumPatternPreview,
    renderMelodicPatternPreview,
    generateWaveformPath,
    generateSimpleWaveformData,
  };

  // Export interno
  window._arrangementClipPreviews = ClipPreviewsModule;

  // Exports publicos
  window.getPatternNameForClip = getPatternNameForClip;
  window.renderClipContent = renderClipContent;
  window.renderWaveformPreview = renderWaveformPreview;
  window.renderSynthClipPreview = renderSynthClipPreview;
  window.renderMIDIPatternPreview = renderMIDIPatternPreview;
  window.generateWaveformPath = generateWaveformPath;
  window.generateSimpleWaveformData = generateSimpleWaveformData;

  console.log('[ArrangementClipPreviews] Modulo cargado');

})();
