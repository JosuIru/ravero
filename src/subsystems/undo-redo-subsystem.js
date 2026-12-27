/**
 * Undo/Redo Subsystem
 * Sistema avanzado de deshacer/rehacer con soporte para múltiples tipos de comandos
 * Extraído de app.js - FASE 6
 */
(function() {
  'use strict';

  // ========== CONSTANTES ==========
  const UNDO_REDO_MAX_HISTORY = 50;
  const UNDO_REDO_STORAGE_KEY = "neon-grid-undo-history-v1";

  /**
   * Tipos de comandos soportados por el sistema Undo/Redo
   */
  const CommandTypes = {
    // Patrones
    PATTERN_STEP_TOGGLE: "pattern_step_toggle",
    PATTERN_STEP_VELOCITY: "pattern_step_velocity",
    PATTERN_CLEAR: "pattern_clear",
    PATTERN_RANDOMIZE: "pattern_randomize",
    PATTERN_SHIFT: "pattern_shift",
    PATTERN_CREATE: "pattern_create",
    PATTERN_DELETE: "pattern_delete",
    PATTERN_DUPLICATE: "pattern_duplicate",
    PATTERN_RENAME: "pattern_rename",
    PATTERN_LENGTH_CHANGE: "pattern_length_change",

    // Clips de Arrangement
    CLIP_ADD: "clip_add",
    CLIP_REMOVE: "clip_remove",
    CLIP_MOVE: "clip_move",
    CLIP_RESIZE: "clip_resize",
    CLIP_DUPLICATE: "clip_duplicate",

    // Piano Roll / Notas MIDI
    NOTE_ADD: "note_add",
    NOTE_REMOVE: "note_remove",
    NOTE_MOVE: "note_move",
    NOTE_RESIZE: "note_resize",
    NOTE_VELOCITY: "note_velocity",
    NOTES_TRANSPOSE: "notes_transpose",
    NOTES_QUANTIZE: "notes_quantize",

    // Pistas de Instrumento
    TRACK_ADD: "track_add",
    TRACK_REMOVE: "track_remove",
    TRACK_UPDATE: "track_update",
    TRACK_MOVE: "track_move",

    // Mezcla
    MIX_VOLUME: "mix_volume",
    MIX_PAN: "mix_pan",
    MIX_MUTE: "mix_mute",
    MIX_SOLO: "mix_solo",
    MIX_BPM: "mix_bpm",

    // Batch (múltiples acciones agrupadas)
    BATCH: "batch",
  };

  /**
   * Estado del sistema Undo/Redo
   */
  const undoRedoState = {
    undoStack: [],
    redoStack: [],
    isExecuting: false,
    batchMode: false,
    batchCommands: [],
    lastSaveTime: 0,
  };

  // ========== CLASE BASE COMMAND ==========

  /**
   * Clase base para todos los comandos
   */
  class Command {
    constructor(type, description = "") {
      this.type = type;
      this.description = description;
      this.timestamp = Date.now();
      this.id = `cmd_${this.timestamp}_${Math.random().toString(36).substr(2, 9)}`;
    }

    execute() {
      throw new Error("execute() must be implemented");
    }

    undo() {
      throw new Error("undo() must be implemented");
    }

    toJSON() {
      return {
        type: this.type,
        description: this.description,
        timestamp: this.timestamp,
        id: this.id,
      };
    }
  }

  // ========== COMANDOS DE PATRON ==========

  /**
   * Comando para toggle de step en un patrón
   */
  class PatternStepToggleCommand extends Command {
    constructor(trackName, stepIndex, previousValue, newValue, patternIndex = 0) {
      super(CommandTypes.PATTERN_STEP_TOGGLE, `Toggle step ${stepIndex} en ${trackName}`);
      this.trackName = trackName;
      this.stepIndex = stepIndex;
      this.previousValue = previousValue;
      this.newValue = newValue;
      this.patternIndex = patternIndex;
    }

    execute() {
      if (window.state?.patternBank[this.trackName]?.[this.patternIndex]) {
        window.state.patternBank[this.trackName][this.patternIndex].steps[this.stepIndex] = this.newValue;
        if (typeof window.syncPatternsFromBank === "function") window.syncPatternsFromBank();
        if (typeof window.requestStepGridVisualRefresh === "function") window.requestStepGridVisualRefresh(); // FIX dead-call: renderGrid nunca existió
      }
    }

    undo() {
      if (window.state?.patternBank[this.trackName]?.[this.patternIndex]) {
        window.state.patternBank[this.trackName][this.patternIndex].steps[this.stepIndex] = this.previousValue;
        if (typeof window.syncPatternsFromBank === "function") window.syncPatternsFromBank();
        if (typeof window.requestStepGridVisualRefresh === "function") window.requestStepGridVisualRefresh(); // FIX dead-call: renderGrid nunca existió
      }
    }

    toJSON() {
      return {
        ...super.toJSON(),
        trackName: this.trackName,
        stepIndex: this.stepIndex,
        previousValue: this.previousValue,
        newValue: this.newValue,
        patternIndex: this.patternIndex,
      };
    }
  }

  /**
   * Comando para cambio de velocity de un step
   */
  class PatternStepVelocityCommand extends Command {
    constructor(trackName, stepIndex, previousVelocity, newVelocity, patternIndex = 0) {
      super(CommandTypes.PATTERN_STEP_VELOCITY, `Velocity step ${stepIndex} en ${trackName}`);
      this.trackName = trackName;
      this.stepIndex = stepIndex;
      this.previousVelocity = previousVelocity;
      this.newVelocity = newVelocity;
      this.patternIndex = patternIndex;
    }

    execute() {
      if (window.state?.patternBank[this.trackName]?.[this.patternIndex]) {
        window.state.patternBank[this.trackName][this.patternIndex].velocity[this.stepIndex] = this.newVelocity;
        if (typeof window.syncPatternsFromBank === "function") window.syncPatternsFromBank();
      }
    }

    undo() {
      if (window.state?.patternBank[this.trackName]?.[this.patternIndex]) {
        window.state.patternBank[this.trackName][this.patternIndex].velocity[this.stepIndex] = this.previousVelocity;
        if (typeof window.syncPatternsFromBank === "function") window.syncPatternsFromBank();
      }
    }

    toJSON() {
      return {
        ...super.toJSON(),
        trackName: this.trackName,
        stepIndex: this.stepIndex,
        previousVelocity: this.previousVelocity,
        newVelocity: this.newVelocity,
        patternIndex: this.patternIndex,
      };
    }
  }

  /**
   * Comando para limpiar un patrón completo
   */
  class PatternClearCommand extends Command {
    constructor(trackName, previousPattern, patternIndex = 0) {
      super(CommandTypes.PATTERN_CLEAR, `Limpiar patrón ${trackName}`);
      this.trackName = trackName;
      this.previousPattern = structuredClone(previousPattern);
      this.patternIndex = patternIndex;
    }

    execute() {
      if (window.state?.patternBank[this.trackName]?.[this.patternIndex]) {
        const pattern = window.state.patternBank[this.trackName][this.patternIndex];
        pattern.steps.fill(0);
        pattern.velocity.fill(100);
        if (typeof window.syncPatternsFromBank === "function") window.syncPatternsFromBank();
        if (typeof window.requestStepGridVisualRefresh === "function") window.requestStepGridVisualRefresh(); // FIX dead-call: renderGrid nunca existió
      }
    }

    undo() {
      if (window.state?.patternBank[this.trackName]) {
        window.state.patternBank[this.trackName][this.patternIndex] = structuredClone(this.previousPattern);
        if (typeof window.syncPatternsFromBank === "function") window.syncPatternsFromBank();
        if (typeof window.requestStepGridVisualRefresh === "function") window.requestStepGridVisualRefresh(); // FIX dead-call: renderGrid nunca existió
      }
    }

    toJSON() {
      return {
        ...super.toJSON(),
        trackName: this.trackName,
        previousPattern: this.previousPattern,
        patternIndex: this.patternIndex,
      };
    }
  }

  /**
   * Comando para shift de un patrón
   */
  class PatternShiftCommand extends Command {
    constructor(trackName, direction, patternIndex = 0) {
      super(CommandTypes.PATTERN_SHIFT, `Shift ${direction > 0 ? "derecha" : "izquierda"} ${trackName}`);
      this.trackName = trackName;
      this.direction = direction;
      this.patternIndex = patternIndex;
    }

    execute() {
      this._shift(this.direction);
    }

    undo() {
      this._shift(-this.direction);
    }

    _shift(dir) {
      if (window.state?.patternBank[this.trackName]?.[this.patternIndex]) {
        const pattern = window.state.patternBank[this.trackName][this.patternIndex];
        if (dir > 0) {
          const last = pattern.steps.pop();
          pattern.steps.unshift(last);
          const lastVel = pattern.velocity.pop();
          pattern.velocity.unshift(lastVel);
        } else {
          const first = pattern.steps.shift();
          pattern.steps.push(first);
          const firstVel = pattern.velocity.shift();
          pattern.velocity.push(firstVel);
        }
        if (typeof window.syncPatternsFromBank === "function") window.syncPatternsFromBank();
        if (typeof window.requestStepGridVisualRefresh === "function") window.requestStepGridVisualRefresh(); // FIX dead-call: renderGrid nunca existió
      }
    }

    toJSON() {
      return {
        ...super.toJSON(),
        trackName: this.trackName,
        direction: this.direction,
        patternIndex: this.patternIndex,
      };
    }
  }

  // ========== COMANDOS DE NOTAS ==========

  /**
   * Comando para operaciones de notas (add/remove)
   */
  class NoteCommand extends Command {
    constructor(type, clipId, noteData, description) {
      super(type, description);
      this.clipId = clipId;
      this.noteData = structuredClone(noteData);
    }

    execute() {
      const clip = this._getClip();
      if (!clip) return;

      if (this.type === CommandTypes.NOTE_ADD) {
        clip.notes.push(structuredClone(this.noteData));
      } else if (this.type === CommandTypes.NOTE_REMOVE) {
        const idx = clip.notes.findIndex(n => n.id === this.noteData.id);
        if (idx !== -1) clip.notes.splice(idx, 1);
      }
      if (typeof window.updatePianoRollUI === "function") window.updatePianoRollUI();
    }

    undo() {
      const clip = this._getClip();
      if (!clip) return;

      if (this.type === CommandTypes.NOTE_ADD) {
        const idx = clip.notes.findIndex(n => n.id === this.noteData.id);
        if (idx !== -1) clip.notes.splice(idx, 1);
      } else if (this.type === CommandTypes.NOTE_REMOVE) {
        clip.notes.push(structuredClone(this.noteData));
      }
      if (typeof window.updatePianoRollUI === "function") window.updatePianoRollUI();
    }

    // Los clips MIDI viven en el registro `midiClips` del piano roll, NO en
    // pianoRollState (que solo guarda el id del clip abierto): buscarlos en
    // `pianoRollState.clips` devolvía undefined siempre, así que estos comandos eran
    // no-ops silenciosos. La ruta de undo que usa el piano roll hoy es el comando de
    // notas de piano-roll-subsystem.js; esto queda correcto para quien los use.
    _getClip() {
      return (typeof window.getMidiClip === "function" ? window.getMidiClip(this.clipId) : null);
    }

    toJSON() {
      return {
        ...super.toJSON(),
        clipId: this.clipId,
        noteData: this.noteData,
      };
    }
  }

  /**
   * Comando para transponer múltiples notas
   */
  class NotesTransposeCommand extends Command {
    constructor(clipId, noteIds, semitones) {
      super(CommandTypes.NOTES_TRANSPOSE, `Transponer ${noteIds.length} notas ${semitones > 0 ? "+" : ""}${semitones}`);
      this.clipId = clipId;
      this.noteIds = noteIds;
      this.semitones = semitones;
    }

    execute() {
      this._transpose(this.semitones);
    }

    undo() {
      this._transpose(-this.semitones);
    }

    _transpose(amount) {
      const clip = (typeof window.getMidiClip === "function" ? window.getMidiClip(this.clipId) : null);
      if (!clip) return;

      this.noteIds.forEach(noteId => {
        const note = clip.notes.find(n => n.id === noteId);
        if (note) {
          note.pitch = Math.max(0, Math.min(127, note.pitch + amount));
        }
      });
      if (typeof window.updatePianoRollUI === "function") window.updatePianoRollUI();
    }

    toJSON() {
      return {
        ...super.toJSON(),
        clipId: this.clipId,
        noteIds: this.noteIds,
        semitones: this.semitones,
      };
    }
  }

  // ========== COMANDOS DE CLIPS ==========

  /**
   * Comando para operaciones de clips (add/remove)
   */
  class ClipCommand extends Command {
    constructor(type, clipData, description) {
      super(type, description);
      this.clipData = structuredClone(clipData);
    }

    execute() {
      if (!window.arrangementState) return;

      if (this.type === CommandTypes.CLIP_ADD) {
        window.arrangementState.clips.push(structuredClone(this.clipData));
      } else if (this.type === CommandTypes.CLIP_REMOVE) {
        const idx = window.arrangementState.clips.findIndex(c => c.id === this.clipData.id);
        if (idx !== -1) window.arrangementState.clips.splice(idx, 1);
      }
      if (typeof window.renderArrangement === "function") window.renderArrangement();
    }

    undo() {
      if (!window.arrangementState) return;

      if (this.type === CommandTypes.CLIP_ADD) {
        const idx = window.arrangementState.clips.findIndex(c => c.id === this.clipData.id);
        if (idx !== -1) window.arrangementState.clips.splice(idx, 1);
      } else if (this.type === CommandTypes.CLIP_REMOVE) {
        window.arrangementState.clips.push(structuredClone(this.clipData));
      }
      if (typeof window.renderArrangement === "function") window.renderArrangement();
    }

    toJSON() {
      return {
        ...super.toJSON(),
        clipData: this.clipData,
      };
    }
  }

  // ========== COMANDOS DE PISTAS ==========

  /**
   * Comando para operaciones de pistas de instrumento
   */
  class TrackCommand extends Command {
    constructor(type, trackData, description) {
      super(type, description);
      this.trackData = structuredClone(trackData);
    }

    execute() {
      if (!window.instrumentTracksState) return;

      if (this.type === CommandTypes.TRACK_ADD) {
        window.instrumentTracksState.tracks.push(structuredClone(this.trackData));
      } else if (this.type === CommandTypes.TRACK_REMOVE) {
        const idx = window.instrumentTracksState.tracks.findIndex(t => t.id === this.trackData.id);
        if (idx !== -1) window.instrumentTracksState.tracks.splice(idx, 1);
      }
      if (typeof window.renderTrackManager === "function") window.renderTrackManager();
    }

    undo() {
      if (!window.instrumentTracksState) return;

      if (this.type === CommandTypes.TRACK_ADD) {
        const idx = window.instrumentTracksState.tracks.findIndex(t => t.id === this.trackData.id);
        if (idx !== -1) window.instrumentTracksState.tracks.splice(idx, 1);
      } else if (this.type === CommandTypes.TRACK_REMOVE) {
        window.instrumentTracksState.tracks.push(structuredClone(this.trackData));
      }
      if (typeof window.renderTrackManager === "function") window.renderTrackManager();
    }

    toJSON() {
      return {
        ...super.toJSON(),
        trackData: this.trackData,
      };
    }
  }

  // ========== COMANDO BATCH ==========

  /**
   * Comando batch que agrupa múltiples comandos
   */
  class BatchCommand extends Command {
    constructor(commands, description = "Operación múltiple") {
      super(CommandTypes.BATCH, description);
      this.commands = commands;
    }

    execute() {
      this.commands.forEach(cmd => cmd.execute());
    }

    undo() {
      [...this.commands].reverse().forEach(cmd => cmd.undo());
    }

    toJSON() {
      return {
        ...super.toJSON(),
        commands: this.commands.map(cmd => cmd.toJSON()),
      };
    }
  }

  // ========== FUNCIONES PRINCIPALES ==========

  /**
   * Ejecuta un comando y lo añade al historial
   */
  function executeCommand(command) {
    if (undoRedoState.isExecuting) return;

    if (undoRedoState.batchMode) {
      undoRedoState.batchCommands.push(command);
      command.execute();
      return;
    }

    undoRedoState.isExecuting = true;
    try {
      command.execute();
      undoRedoState.undoStack.push(command);
      undoRedoState.redoStack = [];

      if (undoRedoState.undoStack.length > UNDO_REDO_MAX_HISTORY) {
        undoRedoState.undoStack.shift();
      }

      updateUndoRedoUI();
      scheduleUndoHistorySave();
    } finally {
      undoRedoState.isExecuting = false;
    }
  }

  /**
   * Deshace el último comando
   */
  function undo() {
    if (undoRedoState.isExecuting || undoRedoState.undoStack.length === 0) return false;

    undoRedoState.isExecuting = true;
    try {
      const command = undoRedoState.undoStack.pop();
      command.undo();
      undoRedoState.redoStack.push(command);
      updateUndoRedoUI();
      scheduleUndoHistorySave();
      return true;
    } finally {
      undoRedoState.isExecuting = false;
    }
  }

  /**
   * Rehace el último comando deshecho
   */
  function redo() {
    if (undoRedoState.isExecuting || undoRedoState.redoStack.length === 0) return false;

    undoRedoState.isExecuting = true;
    try {
      const command = undoRedoState.redoStack.pop();
      command.execute();
      undoRedoState.undoStack.push(command);
      updateUndoRedoUI();
      scheduleUndoHistorySave();
      return true;
    } finally {
      undoRedoState.isExecuting = false;
    }
  }

  /**
   * Verifica si se puede deshacer
   */
  function canUndo() {
    return undoRedoState.undoStack.length > 0;
  }

  /**
   * Verifica si se puede rehacer
   */
  function canRedo() {
    return undoRedoState.redoStack.length > 0;
  }

  /**
   * Limpia el historial de undo/redo
   */
  function clearUndoHistory() {
    undoRedoState.undoStack = [];
    undoRedoState.redoStack = [];
    updateUndoRedoUI();
  }

  /**
   * Inicia modo batch para agrupar comandos
   */
  function startBatch() {
    undoRedoState.batchMode = true;
    undoRedoState.batchCommands = [];
  }

  /**
   * Finaliza modo batch y crea un BatchCommand
   */
  function endBatch(description = "Operación múltiple") {
    undoRedoState.batchMode = false;
    if (undoRedoState.batchCommands.length > 0) {
      const batch = new BatchCommand([...undoRedoState.batchCommands], description);
      undoRedoState.undoStack.push(batch);
      undoRedoState.redoStack = [];

      if (undoRedoState.undoStack.length > UNDO_REDO_MAX_HISTORY) {
        undoRedoState.undoStack.shift();
      }
      updateUndoRedoUI();
      scheduleUndoHistorySave();
    }
    undoRedoState.batchCommands = [];
  }

  /**
   * Cancela modo batch sin guardar
   */
  function cancelBatch() {
    undoRedoState.batchCommands.reverse().forEach(cmd => cmd.undo());
    undoRedoState.batchMode = false;
    undoRedoState.batchCommands = [];
  }

  // ========== UI ==========

  /**
   * Actualiza la UI de undo/redo
   */
  function updateUndoRedoUI() {
    const undoBtn = document.getElementById("undoBtn");
    const redoBtn = document.getElementById("redoBtn");
    const undoCount = document.getElementById("undoCount");
    const redoCount = document.getElementById("redoCount");

    if (undoBtn) {
      undoBtn.disabled = !canUndo();
      undoBtn.title = canUndo()
        ? `Deshacer: ${undoRedoState.undoStack[undoRedoState.undoStack.length - 1]?.description}`
        : "Nada que deshacer";
    }

    if (redoBtn) {
      redoBtn.disabled = !canRedo();
      redoBtn.title = canRedo()
        ? `Rehacer: ${undoRedoState.redoStack[undoRedoState.redoStack.length - 1]?.description}`
        : "Nada que rehacer";
    }

    if (undoCount) undoCount.textContent = undoRedoState.undoStack.length;
    if (redoCount) redoCount.textContent = undoRedoState.redoStack.length;
  }

  // ========== PERSISTENCIA ==========

  let saveTimeoutId = null;

  function scheduleUndoHistorySave() {
    if (saveTimeoutId) clearTimeout(saveTimeoutId);
    saveTimeoutId = setTimeout(() => {
      try {
        const data = {
          undo: undoRedoState.undoStack.slice(-20).map(c => c.toJSON()),
          redo: undoRedoState.redoStack.slice(-10).map(c => c.toJSON()),
        };
        localStorage.setItem(UNDO_REDO_STORAGE_KEY, JSON.stringify(data));
        undoRedoState.lastSaveTime = Date.now();
      } catch (e) {
        console.warn("[UndoRedo] Error guardando historial:", e);
      }
    }, 2000);
  }

  /**
   * Obtiene el historial de comandos
   */
  function getUndoHistory() {
    return {
      undo: undoRedoState.undoStack.map(c => ({ type: c.type, description: c.description, timestamp: c.timestamp })),
      redo: undoRedoState.redoStack.map(c => ({ type: c.type, description: c.description, timestamp: c.timestamp })),
    };
  }

  // ========== ATAJOS DE TECLADO ==========

  function initUndoRedoKeyboard() {
    document.addEventListener("keydown", (e) => {
      if (e.target.matches("input, textarea, select") || e.target.isContentEditable) return;
      // Con Mayúsculas (o el bloqueo activo) la tecla llega como «Z»: Ctrl+Mayús+Z no rehacía nunca.
      const tecla = String(e.key || "").toLowerCase();

      if ((e.ctrlKey || e.metaKey) && tecla === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
      if ((e.ctrlKey || e.metaKey) && tecla === "y") {
        e.preventDefault();
        redo();
      }
    });
  }

  // ========== FUNCIONES HELPER ==========

  function executePatternStepToggle(trackName, stepIndex, previousValue, newValue) {
    const patternIndex = window.state?.selectedPatternIndex[trackName] || 0;
    const command = new PatternStepToggleCommand(trackName, stepIndex, previousValue, newValue, patternIndex);
    executeCommand(command);
  }

  function executePatternStepVelocity(trackName, stepIndex, previousVelocity, newVelocity) {
    const patternIndex = window.state?.selectedPatternIndex[trackName] || 0;
    const command = new PatternStepVelocityCommand(trackName, stepIndex, previousVelocity, newVelocity, patternIndex);
    executeCommand(command);
  }

  function executePatternShift(trackName, direction) {
    const patternIndex = window.state?.selectedPatternIndex[trackName] || 0;
    const command = new PatternShiftCommand(trackName, direction, patternIndex);
    executeCommand(command);
  }

  function executePatternClear(trackName) {
    const patternIndex = window.state?.selectedPatternIndex[trackName] || 0;
    const previousPattern = structuredClone(window.state?.patternBank[trackName]?.[patternIndex]);
    if (!previousPattern) return;

    const command = new PatternClearCommand(trackName, previousPattern, patternIndex);
    executeCommand(command);
  }

  function executeNoteAdd(clipId, noteData) {
    const command = new NoteCommand(CommandTypes.NOTE_ADD, clipId, noteData, `Añadir nota`);
    executeCommand(command);
  }

  function executeNoteRemove(clipId, noteData) {
    const command = new NoteCommand(CommandTypes.NOTE_REMOVE, clipId, noteData, `Eliminar nota`);
    executeCommand(command);
  }

  function executeNotesTranspose(clipId, noteIds, semitones) {
    const command = new NotesTransposeCommand(clipId, noteIds, semitones);
    executeCommand(command);
  }

  function executeClipAdd(clipData) {
    const command = new ClipCommand(CommandTypes.CLIP_ADD, clipData, `Añadir clip`);
    executeCommand(command);
  }

  function executeClipRemove(clipData) {
    const command = new ClipCommand(CommandTypes.CLIP_REMOVE, clipData, `Eliminar clip`);
    executeCommand(command);
  }

  function executeTrackAdd(trackData) {
    const command = new TrackCommand(CommandTypes.TRACK_ADD, trackData, `Añadir pista: ${trackData.name}`);
    executeCommand(command);
  }

  function executeTrackRemove(trackData) {
    const command = new TrackCommand(CommandTypes.TRACK_REMOVE, trackData, `Eliminar pista: ${trackData.name}`);
    executeCommand(command);
  }

  // ========== EXPORTS ==========
  window.CommandTypes = CommandTypes;
  window.undoRedoState = undoRedoState;
  window.Command = Command;
  window.PatternStepToggleCommand = PatternStepToggleCommand;
  window.PatternStepVelocityCommand = PatternStepVelocityCommand;
  window.PatternClearCommand = PatternClearCommand;
  window.PatternShiftCommand = PatternShiftCommand;
  window.NoteCommand = NoteCommand;
  window.NotesTransposeCommand = NotesTransposeCommand;
  window.ClipCommand = ClipCommand;
  window.TrackCommand = TrackCommand;
  window.BatchCommand = BatchCommand;

  window.executeCommand = executeCommand;
  window.undo = undo;
  window.redo = redo;
  window.canUndo = canUndo;
  window.canRedo = canRedo;
  window.clearUndoHistory = clearUndoHistory;
  window.startBatch = startBatch;
  window.endBatch = endBatch;
  window.cancelBatch = cancelBatch;
  window.updateUndoRedoUI = updateUndoRedoUI;
  window.getUndoHistory = getUndoHistory;
  window.initUndoRedoKeyboard = initUndoRedoKeyboard;

  window.executePatternStepToggle = executePatternStepToggle;
  window.executePatternStepVelocity = executePatternStepVelocity;
  window.executePatternShift = executePatternShift;
  window.executePatternClear = executePatternClear;
  window.executeNoteAdd = executeNoteAdd;
  window.executeNoteRemove = executeNoteRemove;
  window.executeNotesTranspose = executeNotesTranspose;
  window.executeClipAdd = executeClipAdd;
  window.executeClipRemove = executeClipRemove;
  window.executeTrackAdd = executeTrackAdd;
  window.executeTrackRemove = executeTrackRemove;

  window.UNDO_REDO_MAX_HISTORY = UNDO_REDO_MAX_HISTORY;
  window.UNDO_REDO_STORAGE_KEY = UNDO_REDO_STORAGE_KEY;

  console.log('[UndoRedo] Subsistema cargado (25 funciones/clases exportadas)');
})();
