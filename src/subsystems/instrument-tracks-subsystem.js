/**
 * Instrument Tracks Subsystem
 * Sistema de pistas de instrumento independientes
 * Extraído de app.js - FASE 5
 */
(function() {
  'use strict';

  // ========== CONSTANTES ==========
  const INSTRUMENT_TRACKS_STORAGE_KEY = "neon-grid-instrument-tracks-v1";
  const DEFAULT_TRACK_COLORS = ["#9affe4", "#ff5d7d", "#ffc857", "#5d9cff", "#c77dff", "#5dff8a", "#ff8a5d", "#5ddcff", "#ff9aed", "#9affb4"];
  const MAX_INSTRUMENT_TRACKS = 16;
  const BUS_OPTIONS = ["drums", "music", "fx", "master"];

  // ========== ESTADO ==========
  const instrumentTracksState = {
    tracks: [],
    selectedTrackId: null,
    nextTrackId: 1,
    clipboard: null,
  };

  // ========== FUNCIONES AUXILIARES ==========

  /**
   * Crea una nueva pista de instrumento con valores por defecto
   * @param {Object} options - Opciones de configuración
   * @returns {Object} - Nueva pista de instrumento
   */
  function createInstrumentTrack(options = {}) {
    const trackId = `inst_track_${instrumentTracksState.nextTrackId++}`;
    const trackIndex = instrumentTracksState.tracks.length;
    const defaultColor = DEFAULT_TRACK_COLORS[trackIndex % DEFAULT_TRACK_COLORS.length];

    return {
      id: trackId,
      name: options.name || `Instrumento ${trackIndex + 1}`,
      type: options.type || "synth",
      color: options.color || defaultColor,
      bus: options.bus || "music",
      volume: options.volume ?? 0.8,
      pan: options.pan ?? 0,
      muted: options.muted ?? false,
      solo: options.solo ?? false,
      armed: options.armed ?? false,
      samplerBank: options.samplerBank || null,
      sampleUrl: options.sampleUrl || null,
      synthPreset: options.synthPreset || "default",
      patternId: options.patternId || null,
      midiChannel: options.midiChannel ?? -1,
      midiInputEnabled: options.midiInputEnabled ?? false,
      createdAt: options.createdAt || Date.now(),
      modifiedAt: options.modifiedAt || Date.now(),
    };
  }

  // ========== FUNCIONES PRINCIPALES ==========

  /**
   * Inicializa el sistema de pistas de instrumento
   */
  function initInstrumentTracks() {
    loadInstrumentTracksFromStorage();
    renderTrackManager();
    if (typeof window.resyncTrackInstruments === "function") {
      setTimeout(() => window.resyncTrackInstruments(), 500);
    }
    if (typeof window.devLog === "function") {
      window.devLog("InstrumentTracks", " Sistema de pistas de instrumento inicializado");
    }
  }

  /**
   * Añade una nueva pista de instrumento
   * @param {Object} options - Opciones de configuración
   * @returns {Object|null} - La pista creada o null si se alcanzó el límite
   */
  function addInstrumentTrack(options = {}) {
    if (instrumentTracksState.tracks.length >= MAX_INSTRUMENT_TRACKS) {
      console.warn("[InstrumentTracks] Límite máximo de pistas alcanzado");
      return null;
    }

    const newTrack = createInstrumentTrack(options);
    instrumentTracksState.tracks.push(newTrack);
    instrumentTracksState.selectedTrackId = newTrack.id;

    saveInstrumentTracksToStorage();
    renderTrackManager();

    console.log(`[InstrumentTracks] Nueva pista creada: ${newTrack.name}`);
    return newTrack;
  }

  /**
   * Elimina una pista de instrumento
   * @param {string} trackId - ID de la pista a eliminar
   * @returns {boolean} - true si se eliminó correctamente
   */
  function removeInstrumentTrack(trackId) {
    const trackIndex = instrumentTracksState.tracks.findIndex((t) => t.id === trackId);
    if (trackIndex === -1) {
      console.warn(`[InstrumentTracks] Pista no encontrada: ${trackId}`);
      return false;
    }

    instrumentTracksState.tracks.splice(trackIndex, 1);

    if (instrumentTracksState.selectedTrackId === trackId) {
      instrumentTracksState.selectedTrackId = instrumentTracksState.tracks[0]?.id || null;
    }

    saveInstrumentTracksToStorage();
    renderTrackManager();

    console.log(`[InstrumentTracks] Pista eliminada: ${trackId}`);
    return true;
  }

  /**
   * Duplica una pista de instrumento
   * @param {string} trackId - ID de la pista a duplicar
   * @returns {Object|null} - La pista duplicada o null
   */
  function duplicateInstrumentTrack(trackId) {
    const sourceTrack = instrumentTracksState.tracks.find((t) => t.id === trackId);
    if (!sourceTrack) {
      console.warn(`[InstrumentTracks] Pista no encontrada para duplicar: ${trackId}`);
      return null;
    }

    const duplicatedTrack = addInstrumentTrack({
      ...sourceTrack,
      name: `${sourceTrack.name} (copia)`,
      createdAt: Date.now(),
      modifiedAt: Date.now(),
    });

    return duplicatedTrack;
  }

  /**
   * Actualiza las propiedades de una pista
   * @param {string} trackId - ID de la pista
   * @param {Object} updates - Propiedades a actualizar
   * @returns {boolean} - true si se actualizó correctamente
   */
  function updateInstrumentTrack(trackId, updates) {
    const track = instrumentTracksState.tracks.find((t) => t.id === trackId);
    if (!track) {
      console.warn(`[InstrumentTracks] Pista no encontrada: ${trackId}`);
      return false;
    }

    Object.assign(track, updates, { modifiedAt: Date.now() });

    saveInstrumentTracksToStorage();
    renderTrackManager();

    return true;
  }

  /**
   * Renombra una pista de instrumento
   */
  function renameInstrumentTrack(trackId, newName) {
    const sanitizedName = String(newName).trim().slice(0, 32);
    if (!sanitizedName) return false;
    return updateInstrumentTrack(trackId, { name: sanitizedName });
  }

  /**
   * Cambia el color de una pista
   */
  function setInstrumentTrackColor(trackId, color) {
    if (!/^#[0-9A-Fa-f]{6}$/.test(color)) return false;
    return updateInstrumentTrack(trackId, { color });
  }

  /**
   * Cambia el bus de routing de una pista
   */
  function setInstrumentTrackBus(trackId, bus) {
    if (!BUS_OPTIONS.includes(bus)) return false;
    return updateInstrumentTrack(trackId, { bus });
  }

  /**
   * Establece el volumen de una pista
   */
  function setInstrumentTrackVolume(trackId, volume) {
    const clampedVolume = Math.max(0, Math.min(1, Number(volume) || 0));
    return updateInstrumentTrack(trackId, { volume: clampedVolume });
  }

  /**
   * Establece el pan de una pista
   */
  function setInstrumentTrackPan(trackId, pan) {
    const clampedPan = Math.max(-1, Math.min(1, Number(pan) || 0));
    return updateInstrumentTrack(trackId, { pan: clampedPan });
  }

  /**
   * Toggle mute de una pista
   */
  function toggleInstrumentTrackMute(trackId) {
    const track = instrumentTracksState.tracks.find((t) => t.id === trackId);
    if (!track) return false;
    return updateInstrumentTrack(trackId, { muted: !track.muted });
  }

  /**
   * Toggle solo de una pista
   */
  function toggleInstrumentTrackSolo(trackId) {
    const track = instrumentTracksState.tracks.find((t) => t.id === trackId);
    if (!track) return false;
    return updateInstrumentTrack(trackId, { solo: !track.solo });
  }

  /**
   * Toggle armed (grabación) de una pista
   */
  function toggleInstrumentTrackArmed(trackId) {
    const track = instrumentTracksState.tracks.find((t) => t.id === trackId);
    if (!track) return false;
    return updateInstrumentTrack(trackId, { armed: !track.armed });
  }

  /**
   * Selecciona una pista
   */
  function selectInstrumentTrack(trackId) {
    const track = instrumentTracksState.tracks.find((t) => t.id === trackId);
    if (!track) return false;

    instrumentTracksState.selectedTrackId = trackId;
    renderTrackManager();

    window.dispatchEvent(new CustomEvent("instrumentTrackSelected", { detail: { trackId, track } }));

    return true;
  }

  /**
   * Obtiene la pista seleccionada actualmente
   */
  function getSelectedInstrumentTrack() {
    return instrumentTracksState.tracks.find((t) => t.id === instrumentTracksState.selectedTrackId) || null;
  }

  /**
   * Obtiene todas las pistas con solo activado
   */
  function getSoloedTracks() {
    return instrumentTracksState.tracks.filter((t) => t.solo);
  }

  /**
   * Verifica si una pista debe sonar (considerando mute y solo)
   */
  function shouldInstrumentTrackPlay(trackId) {
    const track = instrumentTracksState.tracks.find((t) => t.id === trackId);
    if (!track) return false;

    if (track.muted) return false;

    const soloedTracks = getSoloedTracks();
    if (soloedTracks.length > 0 && !track.solo) return false;

    return true;
  }

  /**
   * Mueve una pista a una nueva posición
   */
  function moveInstrumentTrack(trackId, newIndex) {
    const currentIndex = instrumentTracksState.tracks.findIndex((t) => t.id === trackId);
    if (currentIndex === -1) return false;

    const clampedIndex = Math.max(0, Math.min(instrumentTracksState.tracks.length - 1, newIndex));

    const [track] = instrumentTracksState.tracks.splice(currentIndex, 1);
    instrumentTracksState.tracks.splice(clampedIndex, 0, track);

    saveInstrumentTracksToStorage();
    renderTrackManager();

    return true;
  }

  /**
   * Copia una pista al portapapeles
   */
  function copyInstrumentTrackToClipboard(trackId) {
    const track = instrumentTracksState.tracks.find((t) => t.id === trackId);
    if (!track) return false;

    instrumentTracksState.clipboard = structuredClone(track);
    console.log(`[InstrumentTracks] Pista copiada al portapapeles: ${track.name}`);
    return true;
  }

  /**
   * Pega la pista del portapapeles
   */
  function pasteInstrumentTrackFromClipboard() {
    if (!instrumentTracksState.clipboard) {
      console.warn("[InstrumentTracks] No hay pista en el portapapeles");
      return null;
    }

    const pastedTrack = addInstrumentTrack({
      ...instrumentTracksState.clipboard,
      name: `${instrumentTracksState.clipboard.name} (pegado)`,
      createdAt: Date.now(),
      modifiedAt: Date.now(),
    });

    return pastedTrack;
  }

  /**
   * Asigna un sampler a una pista
   */
  function assignSamplerToTrack(trackId, sampleUrl, bankName = null) {
    return updateInstrumentTrack(trackId, {
      type: "sampler",
      sampleUrl: sampleUrl,
      samplerBank: bankName,
    });
  }

  /**
   * Asigna un preset de synth a una pista
   */
  function assignSynthPresetToTrack(trackId, presetName) {
    return updateInstrumentTrack(trackId, {
      type: "synth",
      synthPreset: presetName,
    });
  }

  /**
   * Asigna un patrón a una pista
   */
  function assignPatternToTrack(trackId, patternId) {
    return updateInstrumentTrack(trackId, { patternId });
  }

  /**
   * Configura el canal MIDI para una pista
   */
  function setInstrumentTrackMidiChannel(trackId, channel) {
    const validChannel = channel >= -1 && channel <= 15 ? Math.floor(channel) : -1;
    return updateInstrumentTrack(trackId, {
      midiChannel: validChannel,
      midiInputEnabled: validChannel >= 0,
    });
  }

  // ========== STORAGE ==========

  /**
   * Guarda las pistas en localStorage
   */
  function saveInstrumentTracksToStorage() {
    try {
      const dataToSave = {
        tracks: instrumentTracksState.tracks,
        nextTrackId: instrumentTracksState.nextTrackId,
        selectedTrackId: instrumentTracksState.selectedTrackId,
      };
      localStorage.setItem(INSTRUMENT_TRACKS_STORAGE_KEY, JSON.stringify(dataToSave));
      if (typeof window.devLog === "function") {
        window.devLog("InstrumentTracks", " Pistas guardadas en storage");
      }
    } catch (error) {
      console.error("[InstrumentTracks] Error guardando pistas:", error);
      if (typeof window.showToast === "function") {
        window.showToast("Error al guardar pistas: almacenamiento lleno", { severity: "error" });
      }
    }
  }

  /**
   * Carga las pistas desde localStorage
   */
  function loadInstrumentTracksFromStorage() {
    try {
      const savedData = localStorage.getItem(INSTRUMENT_TRACKS_STORAGE_KEY);
      if (savedData) {
        const parsed = JSON.parse(savedData);
        if (Array.isArray(parsed.tracks)) {
          instrumentTracksState.tracks = parsed.tracks;
          instrumentTracksState.nextTrackId = parsed.nextTrackId || instrumentTracksState.tracks.length + 1;
          instrumentTracksState.selectedTrackId = parsed.selectedTrackId || instrumentTracksState.tracks[0]?.id || null;
          console.log(`[InstrumentTracks] ${instrumentTracksState.tracks.length} pistas cargadas desde storage`);
        }
      }
    } catch (error) {
      console.error("[InstrumentTracks] Error cargando pistas:", error);
      if (typeof window.showToast === "function") {
        window.showToast("Error al cargar pistas guardadas", { severity: "warn" });
      }
    }
  }

  // ========== UI RENDERING ==========

  /**
   * Renderiza el gestor de pistas en la UI
   */
  function renderTrackManager() {
    const trackManagerContainer = document.getElementById("trackManagerContent");
    if (!trackManagerContainer) return;

    if (instrumentTracksState.tracks.length === 0) {
      trackManagerContainer.innerHTML = `
        <div class="track-manager-empty">
          <p>Aún no has creado pistas propias.</p>
          <p class="track-manager-empty-hint">Las de arriba (bombo, caja, bajo…) son las fijas de Ravero; aquí añades otras con el instrumento que quieras.</p>
          <button class="btn-primary" onclick="addInstrumentTrack()">
            + Crear pista
          </button>
        </div>
      `;
      return;
    }

    const tracksHtml = instrumentTracksState.tracks.map((track, index) => {
      const isSelected = track.id === instrumentTracksState.selectedTrackId;
      const shouldPlay = shouldInstrumentTrackPlay(track.id);

      return `
        <div class="track-manager-track ${isSelected ? "selected" : ""} ${!shouldPlay ? "muted" : ""}"
             data-track-id="${track.id}"
             style="--track-color: ${track.color}">
          <div class="track-manager-track-header">
            <span class="track-manager-track-number">${index + 1}</span>
            <span class="track-manager-track-color" style="background: ${track.color}"
                  onclick="showTrackColorPicker('${track.id}')"></span>
            <input class="track-manager-track-name"
                   value="${track.name}"
                   onchange="renameInstrumentTrack('${track.id}', this.value)"
                   onclick="event.stopPropagation()">
          </div>
          <div class="track-manager-track-controls">
            <button class="track-btn ${track.muted ? "active" : ""}"
                    onclick="toggleInstrumentTrackMute('${track.id}')" title="Mute">M</button>
            <button class="track-btn ${track.solo ? "active solo" : ""}"
                    onclick="toggleInstrumentTrackSolo('${track.id}')" title="Solo">S</button>
            <button class="track-btn ${track.armed ? "active armed" : ""}"
                    onclick="toggleInstrumentTrackArmed('${track.id}')" title="Armar">R</button>
            <select class="track-bus-select"
                    onchange="setInstrumentTrackBus('${track.id}', this.value)">
              ${BUS_OPTIONS.map((bus) => `<option value="${bus}" ${track.bus === bus ? "selected" : ""}>${bus}</option>`).join("")}
            </select>
          </div>
          <div class="track-manager-track-mixer">
            <input type="range" class="track-volume-slider" min="0" max="100"
                   value="${Math.round(track.volume * 100)}"
                   onchange="setInstrumentTrackVolume('${track.id}', this.value / 100)"
                   title="Volumen: ${Math.round(track.volume * 100)}%">
            <input type="range" class="track-pan-slider" min="-100" max="100"
                   value="${Math.round(track.pan * 100)}"
                   onchange="setInstrumentTrackPan('${track.id}', this.value / 100)"
                   title="Pan: ${track.pan > 0 ? "R" : track.pan < 0 ? "L" : "C"} ${Math.abs(Math.round(track.pan * 100))}">
          </div>
          <div class="track-manager-track-actions">
            <button class="track-action-btn" onclick="duplicateInstrumentTrack('${track.id}')" title="Duplicar">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="9" y="9" width="13" height="13" rx="2"/>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
              </svg>
            </button>
            <button class="track-action-btn" onclick="showTrackContextMenu(event, '${track.id}')" title="Más opciones">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="1"/>
                <circle cx="12" cy="5" r="1"/>
                <circle cx="12" cy="19" r="1"/>
              </svg>
            </button>
            <button class="track-action-btn delete" onclick="confirmRemoveInstrumentTrack('${track.id}')" title="Eliminar">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 6h18"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>
                <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </div>
      `;
    }).join("");

    trackManagerContainer.innerHTML = `
      <div class="track-manager-header">
        <span>Pistas de Instrumento (${instrumentTracksState.tracks.length}/${MAX_INSTRUMENT_TRACKS})</span>
        <button class="btn-add-track" onclick="addInstrumentTrack()"
                ${instrumentTracksState.tracks.length >= MAX_INSTRUMENT_TRACKS ? "disabled" : ""}>
          + Nueva
        </button>
      </div>
      <div class="track-manager-list">
        ${tracksHtml}
      </div>
    `;

    trackManagerContainer.querySelectorAll(".track-manager-track").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("button, input, select")) return;
        selectInstrumentTrack(el.dataset.trackId);
      });
    });
  }

  /**
   * Muestra el selector de color para una pista
   */
  function showTrackColorPicker(trackId) {
    const track = instrumentTracksState.tracks.find((t) => t.id === trackId);
    if (!track) return;

    const picker = document.createElement("div");
    picker.className = "track-color-picker";
    picker.innerHTML = `
      <div class="track-color-picker-overlay" onclick="this.parentElement.remove()"></div>
      <div class="track-color-picker-content">
        <p>Seleccionar color:</p>
        <div class="track-color-options">
          ${DEFAULT_TRACK_COLORS.map((color) => `
            <button class="track-color-option ${track.color === color ? "selected" : ""}"
                    style="background: ${color}"
                    onclick="setInstrumentTrackColor('${trackId}', '${color}'); this.closest('.track-color-picker').remove()">
            </button>
          `).join("")}
        </div>
        <input type="color" value="${track.color}"
               onchange="setInstrumentTrackColor('${trackId}', this.value); this.closest('.track-color-picker').remove()">
      </div>
    `;
    document.body.appendChild(picker);
  }

  /**
   * Muestra el menú contextual para una pista
   */
  function showTrackContextMenu(event, trackId) {
    event.preventDefault();
    event.stopPropagation();

    const track = instrumentTracksState.tracks.find((t) => t.id === trackId);
    if (!track) return;

    document.querySelectorAll(".track-context-menu").forEach((el) => el.remove());

    const menu = document.createElement("div");
    menu.className = "track-context-menu context-menu";
    menu.innerHTML = `
      <button onclick="copyInstrumentTrackToClipboard('${trackId}'); this.closest('.track-context-menu').remove()">
        📋 Copiar pista
      </button>
      <button onclick="pasteInstrumentTrackFromClipboard(); this.closest('.track-context-menu').remove()"
              ${!instrumentTracksState.clipboard ? "disabled" : ""}>
        📥 Pegar pista
      </button>
      <hr>
      <button onclick="moveInstrumentTrack('${trackId}', 0); this.closest('.track-context-menu').remove()">
        ⬆️ Mover al inicio
      </button>
      <button onclick="moveInstrumentTrack('${trackId}', ${instrumentTracksState.tracks.length - 1}); this.closest('.track-context-menu').remove()">
        ⬇️ Mover al final
      </button>
      <hr>
      <button onclick="showAssignSamplerModal('${trackId}'); this.closest('.track-context-menu').remove()">
        🎹 Asignar sampler
      </button>
      <button onclick="showAssignSynthModal('${trackId}'); this.closest('.track-context-menu').remove()">
        🎛️ Asignar synth
      </button>
      <hr>
      <button class="danger" onclick="confirmRemoveInstrumentTrack('${trackId}'); this.closest('.track-context-menu').remove()">
        🗑️ Eliminar pista
      </button>
    `;

    menu.style.position = "fixed";
    menu.style.left = `${event.clientX}px`;
    menu.style.top = `${event.clientY}px`;
    menu.style.zIndex = "10000";

    document.body.appendChild(menu);

    const closeHandler = (e) => {
      if (!menu.contains(e.target)) {
        menu.remove();
        document.removeEventListener("click", closeHandler);
      }
    };
    setTimeout(() => document.addEventListener("click", closeHandler), 0);
  }

  /**
   * Confirma la eliminación de una pista
   */
  function confirmRemoveInstrumentTrack(trackId) {
    const track = instrumentTracksState.tracks.find((t) => t.id === trackId);
    if (!track) return;

    if (confirm(`¿Eliminar la pista "${track.name}"? Esta acción no se puede deshacer.`)) {
      removeInstrumentTrack(trackId);
    }
  }

  /**
   * Modal para asignar sampler a una pista
   */
  function showAssignSamplerModal(trackId) {
    const sampleUrl = prompt("URL del sample (o nombre del banco):");
    if (sampleUrl) {
      assignSamplerToTrack(trackId, sampleUrl);
    }
  }

  /**
   * Modal para asignar synth a una pista
   */
  function showAssignSynthModal(trackId) {
    const presetName = prompt("Nombre del preset de synth:");
    if (presetName) {
      assignSynthPresetToTrack(trackId, presetName);
    }
  }

  /**
   * Obtiene el estado de mezcla de todas las pistas para snapshot
   */
  function getInstrumentTracksMixSnapshot() {
    return {
      tracks: instrumentTracksState.tracks.map((track) => ({
        id: track.id,
        volume: track.volume,
        pan: track.pan,
        muted: track.muted,
        solo: track.solo,
        bus: track.bus,
      })),
    };
  }

  /**
   * Restaura el estado de mezcla desde un snapshot
   */
  function restoreInstrumentTracksMixSnapshot(snapshot) {
    if (!snapshot?.tracks) return;

    snapshot.tracks.forEach((trackSnapshot) => {
      const track = instrumentTracksState.tracks.find((t) => t.id === trackSnapshot.id);
      if (track) {
        Object.assign(track, {
          volume: trackSnapshot.volume,
          pan: trackSnapshot.pan,
          muted: trackSnapshot.muted,
          solo: trackSnapshot.solo,
          bus: trackSnapshot.bus,
        });
      }
    });

    saveInstrumentTracksToStorage();
    renderTrackManager();
  }

  // ========== EXPORTS ==========
  window.instrumentTracksState = instrumentTracksState;
  window.initInstrumentTracks = initInstrumentTracks;
  window.addInstrumentTrack = addInstrumentTrack;
  window.removeInstrumentTrack = removeInstrumentTrack;
  window.duplicateInstrumentTrack = duplicateInstrumentTrack;
  window.updateInstrumentTrack = updateInstrumentTrack;
  window.renameInstrumentTrack = renameInstrumentTrack;
  window.setInstrumentTrackColor = setInstrumentTrackColor;
  window.setInstrumentTrackBus = setInstrumentTrackBus;
  window.setInstrumentTrackVolume = setInstrumentTrackVolume;
  window.setInstrumentTrackPan = setInstrumentTrackPan;
  window.toggleInstrumentTrackMute = toggleInstrumentTrackMute;
  window.toggleInstrumentTrackSolo = toggleInstrumentTrackSolo;
  window.toggleInstrumentTrackArmed = toggleInstrumentTrackArmed;
  window.selectInstrumentTrack = selectInstrumentTrack;
  window.getSelectedInstrumentTrack = getSelectedInstrumentTrack;
  window.getSoloedTracks = getSoloedTracks;
  window.shouldInstrumentTrackPlay = shouldInstrumentTrackPlay;
  window.moveInstrumentTrack = moveInstrumentTrack;
  window.copyInstrumentTrackToClipboard = copyInstrumentTrackToClipboard;
  window.pasteInstrumentTrackFromClipboard = pasteInstrumentTrackFromClipboard;
  window.assignSamplerToTrack = assignSamplerToTrack;
  window.assignSynthPresetToTrack = assignSynthPresetToTrack;
  window.assignPatternToTrack = assignPatternToTrack;
  window.setInstrumentTrackMidiChannel = setInstrumentTrackMidiChannel;
  window.renderTrackManager = renderTrackManager;
  window.showTrackColorPicker = showTrackColorPicker;
  window.showTrackContextMenu = showTrackContextMenu;
  window.confirmRemoveInstrumentTrack = confirmRemoveInstrumentTrack;
  window.showAssignSamplerModal = showAssignSamplerModal;
  window.showAssignSynthModal = showAssignSynthModal;
  window.getInstrumentTracksMixSnapshot = getInstrumentTracksMixSnapshot;
  window.restoreInstrumentTracksMixSnapshot = restoreInstrumentTracksMixSnapshot;

  // Constantes exportadas
  window.INSTRUMENT_TRACKS_STORAGE_KEY = INSTRUMENT_TRACKS_STORAGE_KEY;
  window.DEFAULT_TRACK_COLORS = DEFAULT_TRACK_COLORS;
  window.MAX_INSTRUMENT_TRACKS = MAX_INSTRUMENT_TRACKS;
  window.BUS_OPTIONS = BUS_OPTIONS;

  console.log('[InstrumentTracks] Subsistema cargado (34 funciones exportadas)');
})();
