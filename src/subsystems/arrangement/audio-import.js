/**
 * ============================================================================
 * ARRANGEMENT AUDIO IMPORT MODULE
 * Grabacion e importacion de archivos de audio
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // START AUDIO RECORDING
  // ============================================

  async function startAudioRecording() {
    try {
      const audioTrackId = `audio_${Date.now()}`;
      safeCall(window.addArrangementTrack, { id: audioTrackId, name: 'Audio Recording', instrumentCategory: 'audio' });

      if (typeof window.startRecording === 'function') {
        window.startRecording(audioTrackId);
      } else if (typeof window.initAudioRecording === 'function') {
        await window.initAudioRecording();
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        safeCall(window.showToast, 'Grabando... presiona Stop para terminar', { severity: 'info' });

        if (typeof window.audioRecordingState !== 'undefined') {
          window.audioRecordingState.stream = stream;
          window.audioRecordingState.isRecording = true;
        }
      }
    } catch (error) {
      console.error('[Recording] Error:', error);
      safeCall(window.showToast, 'Error al acceder al microfono', { severity: 'error' });
    }
  }

  // ============================================
  // IMPORT AUDIO FILE
  // ============================================

  async function importAudioFile(file) {
    safeCall(window.showToast, `Importando: ${file.name}...`, { severity: 'info' });

    try {
      const audioContext = safeCall(window.getAudioContext) || window.audioCtx;
      if (!audioContext) {
        safeCall(window.showToast, 'Contexto de audio no disponible', { severity: 'error' });
        return;
      }

      const arrayBuffer = await file.arrayBuffer();
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

      const trackName = file.name.replace(/\.[^/.]+$/, '').substring(0, 20);
      const trackId = `audio_${Date.now()}`;

      safeCall(window.addArrangementTrack, { id: trackId, name: trackName, instrumentCategory: 'audio' });

      const durationSeconds = audioBuffer.duration;
      const bpm = window.state?.bpm || 120;
      const beatsPerSecond = bpm / 60;
      const durationBeats = durationSeconds * beatsPerSecond;
      const durationBars = Math.ceil(durationBeats / 4);

      const clip = {
        id: `clip_${Date.now()}`,
        trackId: trackId,
        type: 'audio',
        startBar: window._arrangementState?.arrangementState?.currentBar || 0,
        durationBars: durationBars,
        audioBuffer: audioBuffer,
        name: trackName,
        color: '#3498DB',
        waveformData: generateWaveformData(audioBuffer)
      };

      safeCall(window.arrangementInsertClip, clip, { trackId: trackId });
      safeCall(window.updateArrangementUI);
      safeCall(window.saveArrangementToStorage);

      safeCall(window.showToast, `Audio importado: ${trackName} (${durationBars} bars)`, { severity: 'success' });
    } catch (error) {
      console.error('[Import] Error:', error);
      safeCall(window.showToast, 'Error al importar audio', { severity: 'error' });
    }
  }

  // ============================================
  // GENERATE WAVEFORM DATA
  // ============================================

  function generateWaveformData(audioBuffer) {
    if (!audioBuffer) return null;

    const channelData = audioBuffer.getChannelData(0);
    const samples = 100;
    const blockSize = Math.floor(channelData.length / samples);
    const waveform = [];

    for (let i = 0; i < samples; i++) {
      const blockStart = i * blockSize;
      let maxAmplitude = 0;

      for (let j = 0; j < blockSize; j++) {
        const amplitude = Math.abs(channelData[blockStart + j] || 0);
        if (amplitude > maxAmplitude) {
          maxAmplitude = amplitude;
        }
      }

      waveform.push(maxAmplitude);
    }

    return waveform;
  }

  // ============================================
  // NORMALIZE AUDIO CLIP
  // ============================================

  function normalizeAudioClip(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) {
      safeCall(window.showToast, 'Clip no encontrado', { severity: 'warning' });
      return;
    }

    if (typeof window.normalizeAudio === 'function') {
      window.normalizeAudio(clipId);
    } else {
      if (clip.audioBuffer) {
        const channelData = clip.audioBuffer.getChannelData(0);
        let maxSample = 0;

        for (let i = 0; i < channelData.length; i++) {
          maxSample = Math.max(maxSample, Math.abs(channelData[i]));
        }

        if (maxSample > 0 && maxSample < 1) {
          const gain = 1 / maxSample;
          for (let i = 0; i < channelData.length; i++) {
            channelData[i] *= gain;
          }
          safeCall(window.showToast, 'Audio normalizado', { severity: 'success' });
        } else {
          safeCall(window.showToast, 'Audio ya esta normalizado', { severity: 'info' });
        }
      } else {
        safeCall(window.showToast, 'No hay buffer de audio disponible', { severity: 'warning' });
      }
    }
  }

  // ============================================
  // SHOW IMPORT AUDIO MODAL
  // ============================================

  function showImportAudioModal() {
    const existingModal = document.getElementById('importAudioModal');
    if (existingModal) existingModal.remove();

    const modalCategory = `modal:importAudio_${Date.now()}`;

    const modal = document.createElement('div');
    modal.id = 'importAudioModal';
    modal.className = 'pattern-editor-modal glass';
    modal.innerHTML = `
      <div class="pattern-editor-header">
        <div class="pattern-editor-title">
          <span class="pattern-editor-track-name" style="color: #3498DB">IMPORTAR AUDIO</span>
        </div>
        <div class="pattern-editor-controls">
          <button class="btn btn-small import-modal-close" title="Cerrar">x</button>
        </div>
      </div>
      <div class="import-audio-content" style="padding: 16px;">
        <div class="import-dropzone" style="border: 2px dashed var(--line); border-radius: 8px; padding: 40px; text-align: center; cursor: pointer;">
          <div style="font-size: 2rem; margin-bottom: 8px;">📁</div>
          <div style="color: var(--muted);">Arrastra un archivo de audio aqui</div>
          <div style="color: var(--muted); font-size: 0.8rem; margin-top: 4px;">o haz clic para seleccionar</div>
          <input type="file" id="audioFileInput" accept="audio/*" style="display: none;" />
        </div>
        <div class="import-info" style="margin-top: 16px; font-size: 0.75rem; color: var(--muted);">
          Formatos soportados: WAV, MP3, OGG, FLAC
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const dropzone = modal.querySelector('.import-dropzone');
    const fileInput = modal.querySelector('#audioFileInput');

    const closeModal = () => {
      safeCallWith(window.ListenerRegistry, window.ListenerRegistry?.removeCategory, modalCategory);
      modal.classList.remove('open');
      setTimeout(() => modal.remove(), 200);
    };

    safeCall(window.addManagedListener, modal.querySelector('.import-modal-close'), 'click', closeModal, modalCategory);

    safeCall(window.addManagedListener, dropzone, 'click', () => {
      fileInput.click();
    }, modalCategory);

    safeCall(window.addManagedListener, dropzone, 'dragover', (e) => {
      e.preventDefault();
      dropzone.style.borderColor = 'var(--accent)';
    }, modalCategory);

    safeCall(window.addManagedListener, dropzone, 'dragleave', () => {
      dropzone.style.borderColor = 'var(--line)';
    }, modalCategory);

    safeCall(window.addManagedListener, dropzone, 'drop', (e) => {
      e.preventDefault();
      dropzone.style.borderColor = 'var(--line)';
      const files = e.dataTransfer.files;
      if (files.length > 0) {
        importAudioFile(files[0]);
        closeModal();
      }
    }, modalCategory);

    safeCall(window.addManagedListener, fileInput, 'change', (e) => {
      const files = e.target.files;
      if (files.length > 0) {
        importAudioFile(files[0]);
        closeModal();
      }
    }, modalCategory);

    requestAnimationFrame(() => modal.classList.add('open'));
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const AudioImportModule = {
    startAudioRecording,
    importAudioFile,
    generateWaveformData,
    normalizeAudioClip,
    showImportAudioModal,
  };

  // Export interno
  window._arrangementAudioImport = AudioImportModule;

  // Exports publicos
  window.startAudioRecording = startAudioRecording;
  window.importAudioFile = importAudioFile;
  window.generateWaveformData = generateWaveformData;
  window.normalizeAudioClip = normalizeAudioClip;
  window.showImportAudioModal = showImportAudioModal;

  console.log('[ArrangementAudioImport] Modulo cargado');

})();
