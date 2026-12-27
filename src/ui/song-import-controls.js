/**
 * Setters de los controles de la canción importada (volumen, EQ, sintetizador de
 * apoyo, playback rate, fade). Migrado del monolito app.js (lote 46).
 *
 * Dependencias globales (permanecen en app.js, accesibles por el entorno léxico
 * global compartido; los `let` de estado de la canción (importedSongVolume, EQ,
 * songSynth*, songPlaybackRate, songFadeAmount) se reasignan desde aquí: la escritura
 * cruzada al binding global funciona en runtime):
 *   - clamp, audioCtx, nodos de la canción y del sintetizador, importedSongSource.
 *   - helpers que permanecen en app.js: updateEqLabel.
 *   - estatus/EQ/limpieza migrados aquí (lote 69): updateSongImportStatus,
 *     applyImportedSongEqValues, clearImportedSongFilters.
 *   - labels migradas aquí (lote 61): updateSongSegmentLabel, updateSongVolumeLabel,
 *     updateSongSynthButtonLabel, updateSongPlaybackRateLabel, updateSongFadeLabel.
 *   - helpers ya en src/: getSongSegmentTimes, formatSongSeconds,
 *     ensureSongSynthOscillator, stopSongSynthOscillator.
 */
(function () {
  "use strict";

  function updateSongSegmentLabel() {
    const label = document.getElementById("songSegmentLabel");
    if (!label) return;
    const { start, end } = getSongSegmentTimes();
    label.textContent = `Segmento: ${formatSongSeconds(start)}s – ${formatSongSeconds(end)}s · loop: ${
      importedSongLoop ? "activado" : "desactivado"
    }`;
  }

  function updateSongVolumeLabel() {
    const label = document.getElementById("songVolumeLabel");
    if (!label) return;
    label.textContent = `${Math.round(importedSongVolume * 100)}%`;
  }

  function updateSongSynthButtonLabel() {
    const btn = document.getElementById("songSynthToggle");
    if (!btn) return;
    btn.textContent = songSynthEnabled ? "Sintetizador de apoyo activo" : "Sintetizador de apoyo inactivo";
    btn.classList.toggle("active", songSynthEnabled);
  }

  function updateSongPlaybackRateLabel() {
    const label = document.getElementById("songPlaybackRateLabel");
    if (!label) return;
    label.textContent = `${songPlaybackRate.toFixed(2)}x`;
  }

  function updateSongFadeLabel() {
    const label = document.getElementById("songFadeLabel");
    if (!label) return;
    label.textContent = `${Math.round(songFadeAmount * 100)}%`;
  }

  function setSongVolume(value) {
    importedSongVolume = clamp(Number(value) || 0, 0, 1);
    const control = document.getElementById("songVolumeRange");
    if (control) control.value = String(importedSongVolume);
    updateSongVolumeLabel();
    if (importedSongGain && audioCtx) {
      const now = audioCtx.currentTime;
      importedSongGain.gain.cancelScheduledValues(now);
      importedSongGain.gain.setValueAtTime(importedSongVolume, now);
    }
  }

  function setSongEqLow(value) {
    importedSongEqLow = clamp(Number(value) || 0, -12, 12);
    const control = document.getElementById("songEqLowRange");
    if (control) control.value = String(importedSongEqLow);
    updateEqLabel("songEqLowLabel", importedSongEqLow);
    applyImportedSongEqValues();
  }

  function setSongEqMid(value) {
    importedSongEqMid = clamp(Number(value) || 0, -12, 12);
    const control = document.getElementById("songEqMidRange");
    if (control) control.value = String(importedSongEqMid);
    updateEqLabel("songEqMidLabel", importedSongEqMid);
    applyImportedSongEqValues();
  }

  function setSongEqHigh(value) {
    importedSongEqHigh = clamp(Number(value) || 0, -12, 12);
    const control = document.getElementById("songEqHighRange");
    if (control) control.value = String(importedSongEqHigh);
    updateEqLabel("songEqHighLabel", importedSongEqHigh);
    applyImportedSongEqValues();
  }

  function setSongSynthEnabled(enabled) {
    const next = Boolean(enabled);
    if (songSynthEnabled === next) {
      updateSongSynthButtonLabel();
      return;
    }
    songSynthEnabled = next;
    if (songSynthEnabled) ensureSongSynthOscillator();
    else stopSongSynthOscillator();
    updateSongSynthButtonLabel();
  }

  function setSongSynthType(value) {
    const next = ["sawtooth", "square", "triangle", "sine"].includes(value) ? value : "sawtooth";
    songSynthType = next;
    const control = document.getElementById("songSynthType");
    if (control) control.value = next;
    if (songSynthOscillator) songSynthOscillator.type = next;
  }

  function setSongSynthDetune(value) {
    songSynthDetune = clamp(Number(value) || 0, -20, 20);
    const control = document.getElementById("songSynthDetuneRange");
    if (control) control.value = String(songSynthDetune);
    const label = document.getElementById("songSynthDetuneLabel");
    if (label) label.textContent = `${songSynthDetune.toFixed(0)}¢`;
    if (songSynthOscillator && audioCtx) {
      songSynthOscillator.detune.setValueAtTime(songSynthDetune, audioCtx.currentTime);
    }
  }

  function setSongSynthLevel(value) {
    songSynthLevel = clamp(Number(value) || 0, 0, 1);
    const control = document.getElementById("songSynthLevelRange");
    if (control) control.value = String(songSynthLevel);
    const label = document.getElementById("songSynthLevelLabel");
    if (label) label.textContent = `${Math.round(songSynthLevel * 100)}%`;
    if (songSynthGainNode && audioCtx) {
      const now = audioCtx.currentTime;
      songSynthGainNode.gain.cancelScheduledValues(now);
      songSynthGainNode.gain.setTargetAtTime(songSynthLevel, now, 0.05);
    }
  }

  function setSongSynthRoot(value) {
    songSynthRoot = clamp(Number(value) || 110, 55, 440);
    const control = document.getElementById("songSynthRootRange");
    if (control) control.value = String(songSynthRoot);
    const label = document.getElementById("songSynthRootLabel");
    if (label) label.textContent = `${Math.round(songSynthRoot)} Hz`;
    if (songSynthOscillator && audioCtx) {
      songSynthOscillator.frequency.setValueAtTime(songSynthRoot, audioCtx.currentTime);
    }
  }

  function setSongPlaybackRate(value) {
    const next = clamp(Number(value) || 1, 0.5, 1.5);
    songPlaybackRate = next;
    const control = document.getElementById("songPlaybackRateRange");
    if (control) control.value = String(next);
    updateSongPlaybackRateLabel();
    if (importedSongSource) {
      try {
        importedSongSource.playbackRate.value = songPlaybackRate;
      } catch (error) {
        window.RedDeFallos?.anotar(error, 'song-import-controls.js · setSongPlaybackRate');
        // ignore if source already ended
      }
    }
  }

  function setSongFadeAmount(value) {
    const next = clamp(Number(value) || 0, 0, 0.5);
    songFadeAmount = next;
    const control = document.getElementById("songFadeRange");
    if (control) control.value = String(next);
    updateSongFadeLabel();
  }

  window.updateSongSegmentLabel = updateSongSegmentLabel;
  window.updateSongVolumeLabel = updateSongVolumeLabel;
  window.updateSongSynthButtonLabel = updateSongSynthButtonLabel;
  window.updateSongPlaybackRateLabel = updateSongPlaybackRateLabel;
  window.updateSongFadeLabel = updateSongFadeLabel;
  window.setSongVolume = setSongVolume;
  window.setSongEqLow = setSongEqLow;
  window.setSongEqMid = setSongEqMid;
  window.setSongEqHigh = setSongEqHigh;
  window.setSongSynthEnabled = setSongSynthEnabled;
  window.setSongSynthType = setSongSynthType;
  window.setSongSynthDetune = setSongSynthDetune;
  window.setSongSynthLevel = setSongSynthLevel;
  window.setSongSynthRoot = setSongSynthRoot;
  // Estatus, EQ y limpieza de filtros de la canción importada (lote 69).
  function updateSongImportStatus(message, isError = false) {
    const status = document.getElementById("songImportStatus");
    if (status) {
      status.textContent = message;
      status.classList.toggle("hint-error", Boolean(isError));
    }
    instrumentCompactSongText = String(message || "Canción: sin archivo.");
    instrumentCompactSongError = Boolean(isError);
    refreshInstrumentCompactStatusLine();
    if (isError) showToast(message, { severity: "error", key: `song-error:${message}` });
  }

  function applyImportedSongEqValues() {
    if (importedSongLowShelf) importedSongLowShelf.gain.value = importedSongEqLow;
    if (importedSongMidPeak) importedSongMidPeak.gain.value = importedSongEqMid;
    if (importedSongHighShelf) importedSongHighShelf.gain.value = importedSongEqHigh;
  }

  function clearImportedSongFilters() {
    [importedSongLowShelf, importedSongMidPeak, importedSongHighShelf].forEach((node) => {
      if (node) {
        try {
          node.disconnect();
        } catch {
          // ignore
        }
      }
    });
    importedSongLowShelf = null;
    importedSongMidPeak = null;
    importedSongHighShelf = null;
  }

  // Importa una canción de audio desde archivo y la prepara para el Lab. Migrada del
  // monolito app.js a su módulo de dominio. Deps window-accesibles (createAudioGraph,
  // attachChannelControls, decodeInstrumentMicBlob, tUi, stopImportedSong) y estado
  // importedSong* en lets top-level de app.js (entorno léxico global compartido).
  async function importSongFromFile(file) {
    if (!file) return;
    try {
      if (!audioCtx) {
        createAudioGraph();
        attachChannelControls();
      }
      if (audioCtx.state === "suspended") await audioCtx.resume();
      const decoded = await decodeInstrumentMicBlob(file);
      if (!decoded) {
        updateSongImportStatus(tUi("songLoadError"), true);
        return;
      }
      stopImportedSong();
      importedSongBuffer = decoded;
      importedSongName = file.name ? file.name.replace(/\.[^/.]+$/, "") : "Canción importada";
      const secs = Math.max(0, decoded.duration || 0).toFixed(2);
      updateSongImportStatus(`${tUi("songLoaded")}: ${importedSongName} (${secs}s).`);
      importedSongStart = 0;
      importedSongEnd = 1;
      importedSongLoop = false;
      const startRange = document.getElementById("songStartRange");
      if (startRange) startRange.value = "0";
      const endRange = document.getElementById("songEndRange");
      if (endRange) endRange.value = "1";
      const loopBtn = document.getElementById("songLoopBtn");
      if (loopBtn) loopBtn.textContent = tUi("loopOff");
      updateSongSegmentLabel();
    } catch {
      updateSongImportStatus(tUi("songInvalid"), true);
    }
  }

  window.setSongPlaybackRate = setSongPlaybackRate;
  window.setSongFadeAmount = setSongFadeAmount;
  window.updateSongImportStatus = updateSongImportStatus;
  window.applyImportedSongEqValues = applyImportedSongEqValues;
  window.clearImportedSongFilters = clearImportedSongFilters;
  window.importSongFromFile = importSongFromFile;
})();
