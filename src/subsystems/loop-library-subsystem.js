/**
 * Loop Library Subsystem
 * Biblioteca de loops con importación, preview, detección de BPM y drag&drop
 * Extraído de app.js - FASE 8
 */
(function() {
  'use strict';

  // ========== CONSTANTES ==========
  const LOOP_LIBRARY_STORAGE_KEY = "neon-grid-loop-library-v1";
  const SUPPORTED_LOOP_FORMATS = [".wav", ".mp3", ".ogg", ".m4a", ".aac", ".flac"];

  // ========== ESTADO ==========
  const loopLibraryState = {
    loops: [],
    categories: ["Drums", "Bass", "Synth", "Guitar", "Vocals", "FX", "Other"],
    selectedCategory: "All",
    selectedType: "all",
    searchQuery: "",
    sortBy: "name",
    previewingLoop: null,
    previewSource: null,
    nextLoopId: 1,
  };

  // ========== FUNCIONES PRINCIPALES ==========

  function initLoopLibrary() {
    loadLoopLibraryFromStorage();
    setupLoopDropZone();
    renderLoopLibrary();
    if (typeof window.devLog === "function") {
      window.devLog("LoopLibrary", " Biblioteca de loops inicializada");
    }
  }

  function setupLoopDropZone() {
    var dropZone = document.getElementById("loopDropZone");
    if (!dropZone) return;

    dropZone.addEventListener("dragover", function(e) {
      e.preventDefault();
      dropZone.classList.add("drag-over");
    });

    dropZone.addEventListener("dragleave", function() {
      dropZone.classList.remove("drag-over");
    });

    dropZone.addEventListener("drop", async function(e) {
      e.preventDefault();
      dropZone.classList.remove("drag-over");

      var files = Array.from(e.dataTransfer.files).filter(function(file) {
        return SUPPORTED_LOOP_FORMATS.some(function(ext) {
          return file.name.toLowerCase().endsWith(ext);
        });
      });

      for (var i = 0; i < files.length; i++) {
        await importLoopFromFile(files[i]);
      }
    });
  }

  async function importLoopFromFile(file) {
    try {
      var arrayBuffer = await file.arrayBuffer();
      var audioContext = window.getAudioContext ? window.getAudioContext() : new AudioContext();
      var audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

      var detectedBpm = await detectBPM(audioBuffer);

      var loop = {
        id: "loop_" + loopLibraryState.nextLoopId++,
        name: file.name.replace(/\.[^/.]+$/, ""),
        fileName: file.name,
        type: "audio",
        category: guessCategory(file.name),
        bpm: detectedBpm,
        duration: audioBuffer.duration,
        sampleRate: audioBuffer.sampleRate,
        channels: audioBuffer.numberOfChannels,
        buffer: audioBuffer,
        waveformData: generateWaveformData(audioBuffer),
        color: window.DEFAULT_TRACK_COLORS ? window.DEFAULT_TRACK_COLORS[loopLibraryState.loops.length % window.DEFAULT_TRACK_COLORS.length] : "#3498DB",
        tags: [],
        favorite: false,
        createdAt: Date.now(),
      };

      loopLibraryState.loops.push(loop);
      saveLoopLibraryToStorage();
      renderLoopLibrary();

      if (typeof window.devLog === "function") {
        window.devLog("LoopLibrary", " Loop importado: " + loop.name + " (" + loop.bpm + " BPM)");
      }
    } catch (error) {
      console.error("[LoopLibrary] Error importando loop:", error);
    }
  }

  async function detectBPM(audioBuffer) {
    var rawData = audioBuffer.getChannelData(0);
    var sampleRate = audioBuffer.sampleRate;

    var blockSize = Math.floor(sampleRate * 0.02);
    var blocks = [];

    for (var i = 0; i < rawData.length; i += blockSize) {
      var energy = 0;
      var end = Math.min(i + blockSize, rawData.length);
      for (var j = i; j < end; j++) {
        energy += rawData[j] * rawData[j];
      }
      blocks.push(energy / (end - i));
    }

    var peaks = [];
    var sum = 0;
    for (var k = 0; k < blocks.length; k++) sum += blocks[k];
    var threshold = (sum / blocks.length) * 1.5;

    for (var m = 1; m < blocks.length - 1; m++) {
      if (blocks[m] > threshold && blocks[m] > blocks[m - 1] && blocks[m] > blocks[m + 1]) {
        peaks.push(m);
      }
    }

    if (peaks.length < 2) return 120;

    var intervals = [];
    for (var n = 1; n < peaks.length; n++) {
      intervals.push(peaks[n] - peaks[n - 1]);
    }

    var intervalSum = 0;
    for (var p = 0; p < intervals.length; p++) intervalSum += intervals[p];
    var avgInterval = intervalSum / intervals.length;
    var secondsPerBeat = (avgInterval * blockSize) / sampleRate;
    var bpm = Math.round(60 / secondsPerBeat);

    while (bpm < 60) bpm *= 2;
    while (bpm > 200) bpm /= 2;

    return bpm;
  }

  function guessCategory(fileName) {
    var lower = fileName.toLowerCase();
    if (/drum|kick|snare|hihat|hat|perc|tom|cymbal/i.test(lower)) return "Drums";
    if (/bass|sub|808/i.test(lower)) return "Bass";
    if (/synth|lead|pad|arp|pluck/i.test(lower)) return "Synth";
    if (/guitar|gtr|acoustic/i.test(lower)) return "Guitar";
    if (/vocal|vox|voice|choir/i.test(lower)) return "Vocals";
    if (/fx|effect|riser|impact|sweep/i.test(lower)) return "FX";
    return "Other";
  }

  function previewLoop(loopId) {
    stopLoopPreview();

    var loop = loopLibraryState.loops.find(function(l) { return l.id === loopId; });
    if (!loop || !loop.buffer) return;

    var audioContext = window.getAudioContext ? window.getAudioContext() : new AudioContext();
    loopLibraryState.previewSource = audioContext.createBufferSource();
    loopLibraryState.previewSource.buffer = loop.buffer;
    loopLibraryState.previewSource.connect(audioContext.destination);
    loopLibraryState.previewSource.start();
    loopLibraryState.previewingLoop = loopId;

    loopLibraryState.previewSource.onended = function() {
      loopLibraryState.previewingLoop = null;
      renderLoopLibrary();
    };

    renderLoopLibrary();
  }

  function stopLoopPreview() {
    if (loopLibraryState.previewSource) {
      try {
        loopLibraryState.previewSource.stop();
      } catch (e) {
        // Ignorar si ya se detuvo
      }
      loopLibraryState.previewSource = null;
    }
    loopLibraryState.previewingLoop = null;
  }

  function addLoopToArrangement(loopId, startBar) {
    startBar = startBar || 0;
    var actualStartBar = startBar || (typeof window.arrangementState !== "undefined" ? window.arrangementState.currentBar : 0);
    addLoopToArrangementAtPosition(loopId, null, actualStartBar);
  }

  function addLoopToArrangementAtPosition(loopId, trackId, startBar) {
    trackId = trackId || null;
    startBar = startBar || 0;

    var loop = loopLibraryState.loops.find(function(l) { return l.id === loopId; });
    if (!loop) {
      if (typeof window.showToast === "function") {
        window.showToast('Loop no encontrado', { severity: 'warning' });
      }
      return null;
    }

    var projectBpm = (window.state && window.state.bpm) ? window.state.bpm : 120;
    var stretchRatio = loop.bpm / projectBpm;
    var adjustedDuration = loop.duration * stretchRatio;

    var beatsPerBar = 4;
    var secondsPerBar = (60 / projectBpm) * beatsPerBar;
    var durationBars = Math.max(1, Math.ceil(adjustedDuration / secondsPerBar));

    var targetTrackId = trackId;
    if (!targetTrackId && window.arrangementState && window.arrangementState.tracks) {
      var audioTrack = window.arrangementState.tracks.find(function(t) {
        return t.id.toLowerCase().indexOf('audio') !== -1 ||
               t.id.toLowerCase().indexOf('vocal') !== -1 ||
               t.id.toLowerCase().indexOf('loop') !== -1;
      });
      targetTrackId = audioTrack ? audioTrack.id : (window.arrangementState.tracks[0] ? window.arrangementState.tracks[0].id : 'kick');
    }

    var arrangementClip = {
      id: "arr_loop_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      type: "audio",
      loopId: loopId,
      trackId: targetTrackId,
      startBar: startBar,
      durationBars: durationBars,
      color: loop.color || '#3498DB',
      name: loop.name,
      originalBpm: loop.bpm,
      stretchRatio: stretchRatio,
      audioBuffer: loop.buffer,
    };

    if (typeof window.arrangementState !== "undefined") {
      var hasCollision = window.arrangementState.clips.some(function(existingClip) {
        return existingClip.trackId === targetTrackId &&
          startBar < existingClip.startBar + existingClip.durationBars &&
          startBar + durationBars > existingClip.startBar;
      });

      if (hasCollision) {
        if (typeof window.showToast === "function") {
          window.showToast('Ya existe un clip en esa posición', { severity: 'warning' });
        }
        return null;
      }

      if (typeof window.arrangementInsertClip === "function") {
        window.arrangementInsertClip(arrangementClip, { trackId: targetTrackId || null });
      }
      if (typeof window.updateArrangementUI === "function") {
        window.updateArrangementUI();
      }
      if (typeof window.saveArrangementToStorage === "function") {
        window.saveArrangementToStorage();
      }

      if (typeof window.showToast === "function") {
        window.showToast('Loop "' + loop.name + '" añadido en bar ' + (startBar + 1), { severity: 'success' });
      }

      if (typeof window.ArrangementHub !== 'undefined') {
        window.ArrangementHub.emit('loop:added', { clip: arrangementClip, loop: loop });
      }
    }

    if (typeof window.devLog === "function") {
      window.devLog("LoopLibrary", " Loop añadido: " + loop.name + " en " + targetTrackId + " @ bar " + (startBar + 1));
    }
    return arrangementClip;
  }

  function deleteLoop(loopId) {
    var loopIndex = loopLibraryState.loops.findIndex(function(l) { return l.id === loopId; });
    if (loopIndex === -1) return;

    var loop = loopLibraryState.loops[loopIndex];
    if (!confirm('¿Eliminar "' + loop.name + '" de la biblioteca?')) return;

    loopLibraryState.loops.splice(loopIndex, 1);
    saveLoopLibraryToStorage();
    renderLoopLibrary();
  }

  function getFilteredLoops() {
    var filtered = loopLibraryState.loops.slice();

    if (loopLibraryState.selectedCategory !== "All") {
      filtered = filtered.filter(function(l) { return l.category === loopLibraryState.selectedCategory; });
    }

    if (loopLibraryState.selectedType !== "all") {
      filtered = filtered.filter(function(l) { return String(l.type || "audio").toLowerCase() === loopLibraryState.selectedType; });
    }

    if (loopLibraryState.searchQuery) {
      var query = loopLibraryState.searchQuery.toLowerCase();
      filtered = filtered.filter(function(l) {
        return l.name.toLowerCase().indexOf(query) !== -1 ||
          l.tags.some(function(t) { return t.toLowerCase().indexOf(query) !== -1; });
      });
    }

    filtered.sort(function(a, b) {
      switch (loopLibraryState.sortBy) {
        case "bpm": return a.bpm - b.bpm;
        case "duration": return a.duration - b.duration;
        case "date": return b.createdAt - a.createdAt;
        default: return a.name.localeCompare(b.name);
      }
    });

    return filtered;
  }

  function saveLoopLibraryToStorage() {
    try {
      var loopsMetadata = loopLibraryState.loops.map(function(loop) {
        return {
          id: loop.id,
          name: loop.name,
          fileName: loop.fileName,
          type: loop.type || "audio",
          category: loop.category,
          bpm: loop.bpm,
          duration: loop.duration,
          color: loop.color,
          tags: loop.tags,
          favorite: loop.favorite,
          createdAt: loop.createdAt,
        };
      });
      localStorage.setItem(LOOP_LIBRARY_STORAGE_KEY, JSON.stringify(loopsMetadata));
    } catch (error) {
      console.error("[LoopLibrary] Error guardando:", error);
    }
  }

  function loadLoopLibraryFromStorage() {
    try {
      var saved = localStorage.getItem(LOOP_LIBRARY_STORAGE_KEY);
      if (saved) {
        var loopsMetadata = JSON.parse(saved);
        loopLibraryState.nextLoopId = loopsMetadata.length + 1;
        loopLibraryState.loops = loopsMetadata.map(function(loop) {
          return {
            id: loop.id,
            name: loop.name,
            fileName: loop.fileName,
            type: loop.type || "audio",
            category: loop.category,
            bpm: loop.bpm,
            duration: loop.duration,
            color: loop.color,
            tags: loop.tags || [],
            favorite: loop.favorite || false,
            createdAt: loop.createdAt,
            buffer: null,
            waveformData: null,
          };
        });
      }
    } catch (error) {
      console.error("[LoopLibrary] Error cargando:", error);
    }
  }

  function generateWaveformData(audioBuffer) {
    var rawData = audioBuffer.getChannelData(0);
    var samples = 100;
    var blockSize = Math.floor(rawData.length / samples);
    var waveform = [];
    for (var i = 0; i < samples; i++) {
      var sum = 0;
      for (var j = 0; j < blockSize; j++) {
        sum += Math.abs(rawData[i * blockSize + j]);
      }
      waveform.push(sum / blockSize);
    }
    var max = Math.max.apply(null, waveform);
    return waveform.map(function(v) { return max > 0 ? v / max : 0; });
  }

  function renderWaveformSVG(waveformData) {
    var width = 150;
    var height = 30;
    var points = [];
    for (var i = 0; i < waveformData.length; i++) {
      var x = (i / waveformData.length) * width;
      var y = height / 2 - waveformData[i] * (height / 2) * 0.9;
      points.push(x + "," + y);
    }
    for (var j = waveformData.length - 1; j >= 0; j--) {
      var x2 = (j / waveformData.length) * width;
      var y2 = height / 2 + waveformData[j] * (height / 2) * 0.9;
      points.push(x2 + "," + y2);
    }
    return '<svg viewBox="0 0 ' + width + ' ' + height + '" preserveAspectRatio="none">' +
      '<polygon points="' + points.join(" ") + '" fill="currentColor" opacity="0.7"/></svg>';
  }

  function renderLoopLibrary() {
    var container = document.getElementById("loopLibraryContent");
    if (!container) return;

    var filteredLoops = getFilteredLoops();
    var categoriesOptions = loopLibraryState.categories.map(function(cat) {
      var selected = loopLibraryState.selectedCategory === cat ? " selected" : "";
      return '<option value="' + cat + '"' + selected + '>' + cat + '</option>';
    }).join("");

    var loopsHtml = '';
    if (filteredLoops.length === 0) {
      loopsHtml = '<div class="no-loops">No hay loops</div>';
    } else {
      loopsHtml = filteredLoops.map(function(loop) {
        var loopType = String(loop.type || "audio").toLowerCase();
        var typeIcon = loopType === "midi" ? "🟢" : "🔵";
        var typeLabel = loopType === "midi" ? "MIDI" : "Audio";
        var isPlaying = loopLibraryState.previewingLoop === loop.id;
        var waveformSvg = loop.waveformData ? renderWaveformSVG(loop.waveformData) : "";

        return '<div class="loop-item ' + (isPlaying ? 'playing' : '') + '" draggable="true" ondragstart="event.dataTransfer.setData(\'loopId\', \'' + loop.id + '\')">' +
          '<div class="loop-waveform" style="--loop-color: ' + loop.color + '">' + waveformSvg + '</div>' +
          '<div class="loop-info">' +
          '<span class="loop-name">' + typeIcon + ' ' + loop.name + '</span>' +
          '<span class="loop-meta">' + loop.bpm + ' BPM · ' + loop.duration.toFixed(1) + 's · ' + loop.category + '</span>' +
          '<span class="loop-meta">' + typeLabel + '</span>' +
          '</div>' +
          '<div class="loop-actions">' +
          '<button onclick="' + (isPlaying ? 'stopLoopPreview' : 'previewLoop') + '(\'' + loop.id + '\')" title="' + (isPlaying ? 'Detener' : 'Preview') + '">' + (isPlaying ? '⏹' : '▶') + '</button>' +
          '<button onclick="addLoopToArrangement(\'' + loop.id + '\')" title="Añadir al timeline">➕</button>' +
          '<button onclick="deleteLoop(\'' + loop.id + '\')" title="Eliminar">🗑</button>' +
          '</div></div>';
      }).join("");
    }

    container.innerHTML = '<div class="loop-library-header">' +
      '<input type="text" class="loop-search" placeholder="Buscar loops..." value="' + loopLibraryState.searchQuery + '" oninput="loopLibraryState.searchQuery = this.value; renderLoopLibrary()">' +
      '<select class="loop-category-filter" onchange="loopLibraryState.selectedCategory = this.value; renderLoopLibrary()">' +
      '<option value="All">Todas</option>' + categoriesOptions + '</select>' +
      '<select class="loop-type-filter" onchange="loopLibraryState.selectedType = this.value; renderLoopLibrary()">' +
      '<option value="all"' + (loopLibraryState.selectedType === "all" ? " selected" : "") + '>Todos</option>' +
      '<option value="audio"' + (loopLibraryState.selectedType === "audio" ? " selected" : "") + '>🔵 Audio</option>' +
      '<option value="midi"' + (loopLibraryState.selectedType === "midi" ? " selected" : "") + '>🟢 MIDI</option></select>' +
      '<select class="loop-sort" onchange="loopLibraryState.sortBy = this.value; renderLoopLibrary()">' +
      '<option value="name">Nombre</option><option value="bpm">BPM</option><option value="duration">Duración</option><option value="date">Fecha</option></select></div>' +
      '<div id="loopDropZone" class="loop-drop-zone"><span>📁 Arrastra archivos de audio aquí</span>' +
      '<input type="file" accept="' + SUPPORTED_LOOP_FORMATS.join(",") + '" multiple onchange="Array.from(this.files).forEach(function(f){importLoopFromFile(f)})"></div>' +
      '<div class="loop-list">' + loopsHtml + '</div>';
  }

  // ========== EXPORTS ==========
  window.loopLibraryState = loopLibraryState;
  window.initLoopLibrary = initLoopLibrary;
  window.setupLoopDropZone = setupLoopDropZone;
  window.importLoopFromFile = importLoopFromFile;
  window.detectBPM = detectBPM;
  window.guessCategory = guessCategory;
  window.previewLoop = previewLoop;
  window.stopLoopPreview = stopLoopPreview;
  window.addLoopToArrangement = addLoopToArrangement;
  window.addLoopToArrangementAtPosition = addLoopToArrangementAtPosition;
  window.deleteLoop = deleteLoop;
  window.getFilteredLoops = getFilteredLoops;
  window.saveLoopLibraryToStorage = saveLoopLibraryToStorage;
  window.loadLoopLibraryFromStorage = loadLoopLibraryFromStorage;
  window.renderLoopLibrary = renderLoopLibrary;

  window.LOOP_LIBRARY_STORAGE_KEY = LOOP_LIBRARY_STORAGE_KEY;
  window.SUPPORTED_LOOP_FORMATS = SUPPORTED_LOOP_FORMATS;

  console.log('[LoopLibrary] Subsistema cargado (15 funciones exportadas)');
})();
