/**
 * ============================================================================
 * PIANO ROLL SUBSYSTEM
 * Editor de notas MIDI estilo GarageBand
 * ============================================================================
 *
 * Exporta:
 * - PIANO_ROLL_* constantes
 * - pianoRollState
 * - openPianoRoll, closePianoRoll, showPianoRollPanel
 * - addNoteToClip, removeNoteFromClip, updateNoteVelocity
 * - renderPianoRollPanel, renderPianoRollGrid, renderPianoRollKeyboard
 * - quantizeStep, setQuantization, setTool
 */

(function() {
  'use strict';

// === PIANO ROLL: Editor de notas MIDI estilo GarageBand ===
// ============================================================================

const PIANO_ROLL_STORAGE_KEY = "neon-grid-piano-roll-v1";
const PIANO_ROLL_DEFAULT_OCTAVES = 4;
const PIANO_ROLL_MIN_NOTE = 36;   // C2
const PIANO_ROLL_MAX_NOTE = 84;   // C6
const PIANO_ROLL_QUANTIZE_OPTIONS = ["1/4", "1/8", "1/16", "1/32", "off"];
const PIANO_ROLL_TOOLS = ["pencil", "eraser", "select", "velocity"];
const PIANO_ROLL_MIN_ZOOM = 0.5;
const PIANO_ROLL_MAX_ZOOM = 3;

// Estado del Piano Roll
const pianoRollState = {
  visible: false,
  currentClipId: null,
  orientation: "vertical",
  tool: "pencil",
  quantization: "1/16",
  snapEnabled: true,
  zoomX: 1,
  zoomY: 1,
  scrollX: 0,
  scrollY: 0,
  selectedNotes: new Set(),
  clipboard: [],
  viewOctaveStart: 3,
  viewOctaveRange: 4,
  // Estado de resize interactivo
  resizing: false,
  resizingNoteId: null,
  resizeStartX: 0,
  resizeOriginalDuration: 0,
  // Estado de drag/move interactivo
  dragging: false,
  draggingNoteId: null,
  dragStartX: 0,
  dragStartY: 0,
  dragOriginalStep: 0,
  dragOriginalPitch: 0,
};

// Estructura de un clip MIDI
const midiClips = {};

function ensureMidiClipsStore() {
  return midiClips;
}

function getMidiClip(midiClipId) {
  const safeId = String(midiClipId || "").trim();
  if (!safeId) return null;
  return ensureMidiClipsStore()[safeId] || null;
}

function hasMidiClip(midiClipId) {
  return Boolean(getMidiClip(midiClipId));
}

function upsertMidiClip(midiClip) {
  if (!midiClip || !midiClip.id) return null;
  ensureMidiClipsStore()[midiClip.id] = midiClip;
  return midiClip;
}

function removeMidiClip(midiClipId) {
  const safeId = String(midiClipId || "").trim();
  if (!safeId) return false;
  if (!Object.prototype.hasOwnProperty.call(midiClips, safeId)) return false;
  delete midiClips[safeId];
  if (pianoRollState?.currentClipId === safeId) {
    pianoRollState.currentClipId = null;
  }
  return true;
}

function replaceMidiClips(nextClips) {
  Object.keys(midiClips).forEach((clipId) => {
    delete midiClips[clipId];
  });
  if (nextClips && typeof nextClips === "object") {
    Object.assign(midiClips, nextClips);
  }
  if (pianoRollState?.currentClipId && !midiClips[pianoRollState.currentClipId]) {
    pianoRollState.currentClipId = null;
  }
  return midiClips;
}

function diagnoseMidiClipReferences() {
  const arrangementClips = Array.isArray(arrangementState?.clips) ? arrangementState.clips : [];
  const midiStore = ensureMidiClipsStore();
  const usedMidiIds = new Set();
  const missingRefs = [];
  const orphanMidiClips = [];

  arrangementClips.forEach((clip) => {
    if (!clip || isAudioArrangementClip(clip)) return;
    const midiClipId = String(clip.midiClipId || "").trim();
    if (!midiClipId) return;
    usedMidiIds.add(midiClipId);
    if (!getMidiClip(midiClipId)) {
      missingRefs.push({
        clipId: clip.id || null,
        trackId: clip.trackId || null,
        midiClipId,
      });
    }
  });

  Object.keys(midiStore).forEach((midiClipId) => {
    const midiClip = midiStore[midiClipId];
    const isSynthetic = /^synth_/.test(midiClipId);
    if (!usedMidiIds.has(midiClipId) && !isSynthetic) {
      orphanMidiClips.push({
        midiClipId,
        trackId: midiClip?.trackId || null,
        notes: Array.isArray(midiClip?.notes) ? midiClip.notes.length : 0,
      });
    }
  });

  const summary = {
    arrangementClips: arrangementClips.length,
    midiClips: Object.keys(midiStore).length,
    missingRefs: missingRefs.length,
    orphanMidiClips: orphanMidiClips.length,
  };
  devLog("MidiClip"," References]", summary);
  // console.table SOLO en modo debug: la auditoría corre periódica (tarjeta de
  // integridad) y, al haber huérfanos, volcaba la tabla completa en cada pasada →
  // spam de consola (y console.table no es gratis). La CUENTA sigue en el resumen
  // de arriba y en la tarjeta de integridad del workspace.
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    if (missingRefs.length > 0) console.table(missingRefs);
    if (orphanMidiClips.length > 0) console.table(orphanMidiClips);
  }
  return { summary, missingRefs, orphanMidiClips };
}

function repairMidiClipReferences() {
  const arrangementClips = Array.isArray(arrangementState?.clips) ? arrangementState.clips : [];
  let regenerated = 0;
  let removedOrphans = 0;

  arrangementClips.forEach((clip) => {
    if (!clip || isAudioArrangementClip(clip)) return;
    const midiClipId = String(clip.midiClipId || "").trim();
    if (!midiClipId || !hasMidiClip(midiClipId)) {
      clip.midiClipId = "";
      const repairedId = ensureMidiClipFromArrangementClip(clip);
      if (repairedId) regenerated += 1;
    }
  });

  const usedMidiIds = new Set();
  arrangementClips.forEach((clip) => {
    const midiClipId = String(clip?.midiClipId || "").trim();
    if (midiClipId) usedMidiIds.add(midiClipId);
  });

  Object.keys(ensureMidiClipsStore()).forEach((midiClipId) => {
    const midiClip = getMidiClip(midiClipId);
    const isSynthetic = /^synth_/.test(midiClipId);
    const isCurrentPianoRoll = pianoRollState?.currentClipId === midiClipId;
    if (!usedMidiIds.has(midiClipId) && !isSynthetic && !isCurrentPianoRoll) {
      if (removeMidiClip(midiClipId)) removedOrphans += 1;
    }
  });

  const report = diagnoseMidiClipReferences();
  const summary = {
    regenerated,
    removedOrphans,
    remainingMissingRefs: report.summary.missingRefs,
    remainingOrphans: report.summary.orphanMidiClips,
  };
  devLog("MidiClip"," Repair]", summary);
  return { summary, report };
}

// SELLO DE EDICIÓN MANUAL. refreshAutoDjManagedClipMidi reescribe midiClip.notes en
// ~20 puntos sin preguntar por nadie, así que editar un clip del AutoDJ era tirar el
// trabajo: en el siguiente refresco volvía la frase generada. El sello lleva la
// canción y el género en que se editó porque los clips gestionados se RECICLAN: si el
// AutoDJ ya va por otra canción u otro género, este clip sirve a música distinta y el
// bloqueo debe caducar (si no, la pista quedaría congelada para siempre). Lo lee
// refresh-managed-clip-midi.js (guardián a la entrada) — sin ese lector el sello no
// existiría, que es el fallo de __autoCadenceSeed (escrito en 9 sitios, leído en 0).
function stampManualEditOnMidiClip(midiClip) {
  if (!midiClip) return;
  midiClip.__edicionManual = {
    cancion: Number(state?.autoComposerSongCounter) || 0,
    genero: String(state?.autoComposerGenre || ""),
    cuando: Date.now(),
  };
}

function isMidiClipManuallyEdited(midiClip) {
  return Boolean(midiClip?.__edicionManual);
}

// Soltar el bloqueo: el usuario quiere que el AutoDJ vuelva a componer esta pista.
function releaseManualEditOnMidiClip(midiClip) {
  if (!midiClip?.__edicionManual) return false;
  delete midiClip.__edicionManual;
  return true;
}

function toggleManualEditLockOnCurrentClip() {
  const clip = getCurrentMidiClip();
  if (!clip) return;
  if (releaseManualEditOnMidiClip(clip)) {
    showToast("Clip liberado: el AutoDJ volverá a componerlo", { severity: "info" });
  } else {
    stampManualEditOnMidiClip(clip);
    showToast("Clip protegido: el AutoDJ no lo reescribirá", { severity: "info" });
  }
  savePianoRollToStorage();
  updatePianoRollControls();
}

// ========== UNDO/REDO DE NOTAS ==========
// El sistema de comandos (undo-redo-subsystem) tenía NoteCommand/NotesTransposeCommand
// pero nadie los construía, y su _getClip() buscaba en `pianoRollState.clips`, una
// propiedad que no existe (los clips viven en el registro midiClips) → aunque se
// hubieran poblado, no habrían hecho nada. Resultado: Ctrl+Z no deshacía NADA del piano
// roll. En vez de instrumentar las 15 funciones de edición una por una, se engancha al
// único paso por el que todas pasan (notifyMidiClipMutation): se guarda una línea base
// de las notas del clip abierto y, cuando cambian, se registra un comando con el antes
// y el después. Un gesto = un comando (el arrastre y el resize solo notifican al
// soltar), así que Ctrl+Z deshace por gestos, no nota a nota.
let lineaBaseNotasUndo = null;   // { clipId, notas }

function clonarNotasParaUndo(notas) {
  const lista = Array.isArray(notas) ? notas : [];
  // Copia plana: las notas son datos (sin AudioNodes), pero se descartan los campos
  // temporales del arrastre para que no acaben en el historial.
  return lista.map((nota) => {
    const copia = { ...nota };
    delete copia._dragOriginalStep;
    delete copia._dragOriginalPitch;
    delete copia._previewDuration;
    return copia;
  });
}

function capturePianoRollUndoBaseline(midiClip = getCurrentMidiClip()) {
  if (!midiClip) { lineaBaseNotasUndo = null; return; }
  if (lineaBaseNotasUndo?.clipId === midiClip.id) return;
  lineaBaseNotasUndo = { clipId: midiClip.id, notas: clonarNotasParaUndo(midiClip.notes) };
}

function registrarEdicionDeNotasEnHistorial(midiClip) {
  if (!midiClip || typeof executeCommand !== "function") return;
  if (lineaBaseNotasUndo?.clipId !== midiClip.id) {
    capturePianoRollUndoBaseline(midiClip);
    return;
  }
  const notasAntes = lineaBaseNotasUndo.notas;
  const notasDespues = clonarNotasParaUndo(midiClip.notes);
  // Comparación barata: nada que registrar si el gesto no cambió las notas (mover una
  // nota y devolverla al mismo sitio no debe gastar un paso del historial).
  if (JSON.stringify(notasAntes) === JSON.stringify(notasDespues)) return;

  const clipId = midiClip.id;
  const aplicar = (notas) => {
    const destino = getMidiClip(clipId);
    if (!destino) return;
    destino.notes = clonarNotasParaUndo(notas);
    destino.modifiedAt = Date.now();
    pianoRollState.selectedNotes.clear();
    schedulePianoRollUiUpdate();
    savePianoRollToStorage();
  };

  lineaBaseNotasUndo = { clipId, notas: notasDespues };
  // Duck typing sobre la API de executeCommand (execute/undo/description): así se
  // reutilizan su pila, su límite de historial y sus botones de la barra.
  executeCommand({
    type: "PIANO_ROLL_NOTES",
    description: `Editar notas (${midiClip.name || clipId})`,
    // execute() se invoca al registrar: reaplicar el resultado es idempotente, y es lo
    // que hace que Rehacer funcione sin código extra.
    execute() { aplicar(notasDespues); },
    undo() { aplicar(notasAntes); },
    toJSON() { return { type: "PIANO_ROLL_NOTES", clipId, description: this.description }; },
  });
}

function notifyMidiClipMutation(midiClip, options = {}) {
  if (!midiClip) return;
  if (options.markManual !== false) {
    midiClip.__autoCadenceSeed = false;
    stampManualEditOnMidiClip(midiClip);
    // EDITAR ES QUEDÁRSELO: el clip sale del alcance del AutoDJ de forma permanente, no
    // solo hasta el próximo cambio de género (que es lo que dura __edicionManual).
    if (window.ClipOwnership?.degradarPorEdicionDeMidiClip) {
      const capturado = window.ClipOwnership.degradarPorEdicionDeMidiClip(midiClip.id);
      if (capturado && typeof window.showToast === "function") {
        window.showToast("Clip capturado: el Auto DJ ya no lo reescribe", { severity: "info" });
      }
    }
    if (options.history !== false) registrarEdicionDeNotasEnHistorial(midiClip);
  }
  midiClip.modifiedAt = Date.now();
  if (options.render !== false) {
    schedulePianoRollUiUpdate();
  }
  if (options.persist !== false) {
    savePianoRollToStorage();
  }
}
let pianoRollKeyboardHandlerBound = false;
let pianoRollGridRenderRaf = null;
let pianoRollUiUpdateRaf = null;
let pianoRollKeyboardRenderSignature = "";

function schedulePianoRollGridRender() {
  if (pianoRollGridRenderRaf) return;
  pianoRollGridRenderRaf = requestAnimationFrame(() => {
    pianoRollGridRenderRaf = null;
    renderPianoRollGrid();
  });
}

function schedulePianoRollUiUpdate() {
  if (pianoRollUiUpdateRaf) return;
  pianoRollUiUpdateRaf = requestAnimationFrame(() => {
    pianoRollUiUpdateRaf = null;
    updatePianoRollUI();
  });
}

function createMidiClip(clipLength = 16) {
  return {
    id: crypto.randomUUID?.() || `midi_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: "New Clip",
    length: clipLength,
    quantization: "1/16",
    notes: [],
    createdAt: Date.now(),
    modifiedAt: Date.now(),
  };
}

// Ids de nota: prefijo al azar por sesión + contador. Un randomUUID por nota costaba el 8 % de
// un cambio de género (miles de notas nuevas dentro del tick del reloj; eval:reloj --perfil=empalme,
// 2026-09-29). Únicos igual: el prefijo separa sesiones y el contador, las notas de esta.
const PREFIJO_DE_IDS_DE_NOTA = `n${(crypto.randomUUID?.() || Math.random().toString(36).slice(2)).replace(/-/g, '').slice(0, 10)}`;
let contadorDeIdsDeNota = 0;

// Estructura de una nota MIDI
function createMidiNote(pitch, startStep, durationSteps = 1, velocity = 100) {
  contadorDeIdsDeNota += 1;
  return {
    id: `${PREFIJO_DE_IDS_DE_NOTA}-${contadorDeIdsDeNota.toString(36)}`,
    pitch,             // MIDI note number (0-127)
    startStep,         // Posición de inicio en steps
    durationSteps,     // Duración en steps
    velocity,          // Velocidad (0-127)
    selected: false,
  };
}

function normalizeMidiClipNotePositionsInClip(midiClip) {
  if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length === 0) return;
  const clipLength = Math.max(1, Number(midiClip.length) || 16);
  const notes = midiClip.notes.filter((note) => note && Number.isFinite(Number(note.startStep)));
  if (!notes.length) return;

  const hasVisibleNote = notes.some((note) => {
    const start = Number(note.startStep);
    return start >= 0 && start < clipLength;
  });
  if (hasVisibleNote) return;

  const minStart = Math.min(...notes.map((note) => Number(note.startStep)));
  if (!Number.isFinite(minStart)) return;

  notes.forEach((note) => {
    const normalizedStart = Number(note.startStep) - minStart;
    note.startStep = Math.max(0, Math.round(normalizedStart));
    const duration = Math.max(1, Math.round(Number(note.durationSteps) || 1));
    note.durationSteps = Math.max(1, Math.min(duration, Math.max(1, clipLength - note.startStep)));
  });
}

// ========== VENTANA VERTICAL VISIBLE (auto-encaje) ==========
// El render solo dibuja notas con pitch dentro de [viewOctaveStart*12,
// (viewOctaveStart+viewOctaveRange)*12) y la ventana estaba CLAVADA en 36..83 sin
// ningún control que la moviera → el 4,1% de las notas que compone el AutoDJ no se
// podían ver JAMÁS (medido 2026-08-17 sobre 8.369 notas de 8 géneros): el bajo vive
// en 31..40 (en techno 60 de 64 notas del bass_synth quedaban fuera: piano roll
// vacío para una pista que sí suena) y por arriba se salían ney (86), lead (85) y
// el instrument de lofi (88). Ahora la ventana se ENCAJA al contenido real del clip
// al abrirlo/cambiarlo, y hay botones de octava para moverla a mano.
const PIANO_ROLL_MIN_VIEW_OCTAVES = 3;   // menos que esto y no cabe una frase
const PIANO_ROLL_MAX_VIEW_OCTAVES = 8;   // 96 filas; más es coste de DOM sin ganancia
let pianoRollFittedClipId = null;
let ultimaFirmaBusquedaDeClip = "";

function fitPianoRollViewToClipNotes(midiClip, options = {}) {
  const notes = Array.isArray(midiClip?.notes) ? midiClip.notes : [];
  const pitches = notes
    .map((note) => Number(note?.pitch))
    .filter((pitch) => Number.isFinite(pitch) && pitch >= 0 && pitch <= 127);
  if (pitches.length === 0) return false;

  const lowestPitch = Math.min(...pitches);
  const highestPitch = Math.max(...pitches);
  // Una octava entera de margen arriba y abajo: así el usuario puede arrastrar
  // notas fuera del registro actual sin que desaparezcan al instante.
  const firstOctave = Math.max(0, Math.floor(lowestPitch / 12) - 1);
  const lastOctave = Math.min(10, Math.floor(highestPitch / 12) + 1);
  const neededOctaves = clamp(
    lastOctave - firstOctave + 1,
    PIANO_ROLL_MIN_VIEW_OCTAVES,
    PIANO_ROLL_MAX_VIEW_OCTAVES,
  );
  const nextStart = clamp(firstOctave, 0, Math.max(0, 11 - neededOctaves));

  const changed = nextStart !== pianoRollState.viewOctaveStart
    || neededOctaves !== pianoRollState.viewOctaveRange;
  pianoRollState.viewOctaveStart = nextStart;
  pianoRollState.viewOctaveRange = neededOctaves;
  if (changed && options.render !== false) schedulePianoRollUiUpdate();
  return changed;
}

// Encaja SOLO al cambiar de clip: si reencajara en cada render pelearía con los
// botones de octava del usuario (movería la vista de vuelta en el siguiente frame).
function fitPianoRollViewToCurrentClipIfNeeded() {
  const clip = getCurrentMidiClip();
  if (!clip) return false;
  if (pianoRollFittedClipId === clip.id) return false;
  pianoRollFittedClipId = clip.id;
  return fitPianoRollViewToClipNotes(clip, { render: false });
}

function shiftPianoRollViewOctave(deltaOctaves) {
  const delta = Math.round(Number(deltaOctaves) || 0);
  if (!delta) return;
  const maxStart = Math.max(0, 11 - pianoRollState.viewOctaveRange);
  const nextStart = clamp(pianoRollState.viewOctaveStart + delta, 0, maxStart);
  if (nextStart === pianoRollState.viewOctaveStart) return;
  pianoRollState.viewOctaveStart = nextStart;
  // Movimiento manual: que el auto-encaje no lo pise en el próximo render.
  pianoRollFittedClipId = getCurrentMidiClip()?.id || pianoRollFittedClipId;
  schedulePianoRollUiUpdate();
  savePianoRollToStorage();
}

// "Ver todo": vuelve a encajar la ventana al clip actual aunque ya se hubiera
// encajado (el botón de la lupa, para recuperarse de un desplazamiento manual).
function refitPianoRollViewToCurrentClip() {
  const clip = getCurrentMidiClip();
  if (!clip) return;
  pianoRollFittedClipId = clip.id;
  fitPianoRollViewToClipNotes(clip);
  savePianoRollToStorage();
}

// Etiqueta del registro visible ("C2–C6"), para que se vea de un golpe si el clip
// puede quedar fuera de la ventana.
function describePianoRollVisibleRange() {
  const firstNote = pianoRollState.viewOctaveStart * 12;
  const lastNote = (pianoRollState.viewOctaveStart + pianoRollState.viewOctaveRange) * 12 - 1;
  const nameOf = (midiNote) => {
    const names = typeof NOTE_NAMES !== "undefined" ? NOTE_NAMES : [];
    const noteName = names[midiNote % 12] || String(midiNote);
    return `${noteName}${Math.floor(midiNote / 12) - 1}`;
  };
  return `${nameOf(firstNote)}–${nameOf(lastNote)}`;
}

function markCurrentMidiClipAsManualEdit() {
  const clip = getCurrentMidiClip();
  if (!clip) return;
  notifyMidiClipMutation(clip, { render: false, persist: false });
}

// PODA AL ARRANCAR (2026-08-17). loadPianoRollFromStorage restauraba TODOS los clips
// guardados, incluidos los huérfanos de sesiones anteriores, y el cosechador del AutoDJ
// (run-bar-maintenance) solo actúa con el AutoDJ en marcha y solo sobre clips con
// arrangementClipId → el registro crecía en cada arranque: medido 88 → 380 clips en 8
// cargas de página, con 255 sin dueño. Y cada guardado es un JSON.stringify SÍNCRONO
// del objeto entero, así que el coste crece con la basura acumulada.
// Se conservan: los referenciados por el arreglo, los sintéticos (synth_*) y los que
// llevan edición manual del usuario (aún no reclamados por ningún clip del arreglo).
function prunePianoRollOrphansAtStartup() {
  const referencedMidiIds = new Set();
  const arrangementClips = Array.isArray(arrangementState?.clips) ? arrangementState.clips : [];
  arrangementClips.forEach((clip) => {
    const midiClipId = String(clip?.midiClipId || "").trim();
    if (midiClipId) referencedMidiIds.add(midiClipId);
  });

  // GUARDA: initPianoRoll corre después de initArrangement (navigation-subsystem), así
  // que a esta altura los clips del arreglo ya están cargados. Si aun así no hay
  // ninguno, la carga puede haber fallado o llegar más tarde — y podar entonces sería
  // borrar clips que el arreglo va a reclamar. Ante la duda, no se toca nada.
  if (referencedMidiIds.size === 0) return 0;

  let podados = 0;
  Object.keys(ensureMidiClipsStore()).forEach((midiClipId) => {
    if (referencedMidiIds.has(midiClipId)) return;
    if (/^synth_/.test(midiClipId)) return;
    const midiClip = getMidiClip(midiClipId);
    if (isMidiClipManuallyEdited(midiClip)) return;
    if (removeMidiClip(midiClipId)) podados += 1;
  });

  if (podados > 0) {
    devLog("PianoRoll", `podados ${podados} midiClips huérfanos del almacenamiento`);
    savePianoRollToStorage();
  }
  return podados;
}

function initPianoRoll() {
  loadPianoRollFromStorage();
  prunePianoRollOrphansAtStartup();
  renderPianoRollPanel();
}

function openPianoRoll(clipId = null) {
  pianoRollState.visible = true;
  if (!Number.isFinite(pianoRollState.zoomX) || pianoRollState.zoomX < 1.2) {
    pianoRollState.zoomX = 1.2;
  }

  // Sincronizar clips de sintetizadores (incluyendo notas del Auto DJ) antes de resolver el clip
  if (typeof syncSynthTracksClips === "function") {
    syncSynthTracksClips();
  }

  // Si no llega clip explícito, priorizar el clip SELECCIONADO en el arrangement
  // sobre el último clip abierto: "pincho un clip y abro el piano roll" debe
  // enseñar ESE clip, no el de la sesión anterior (que ganaba siempre porque
  // resolveBest corta en cuanto el preferred resuelve).
  const selectedArrangementClipId = (typeof arrangementState !== "undefined" && arrangementState?.selectedClipId) || null;
  const resolvedClipId = resolveBestPianoRollClipId(clipId || selectedArrangementClipId || pianoRollState.currentClipId);
  if (resolvedClipId) {
    pianoRollState.currentClipId = resolvedClipId;
  } else {
    // Fallback extremo: crear un clip temporal con semilla audible para evitar piano vacío.
    const fallbackTrack = String(findBestMelodicTrackForPiano() || "lead");
    const newClip = createMidiClip(16);
    newClip.trackId = fallbackTrack;
    newClip.name = `${fallbackTrack} - Seed`;
    const base = getTrackBaseNote(fallbackTrack);
    const isBassLike = /(bass|sub|808)/.test(fallbackTrack.toLowerCase());
    // (getCadenceFallbackOffsets nunca existió; estos offsets inline eran la ruta real)
    const offsets = isBassLike ? [0, 0, 7, 5] : [0, 3, 7, 10];
    const starts = [0, 4, 8, 12];
    newClip.notes = starts.map((startStep, index) =>
      createMidiNote(
        Math.max(0, Math.min(127, base + offsets[index % offsets.length])),
        startStep,
        2,
        isBassLike ? 82 : 92,
      ),
    );
    newClip.__autoCadenceSeed = true;
    upsertMidiClip(newClip);
    pianoRollState.currentClipId = newClip.id;
  }
  ensurePianoRollCurrentClip();
  // Encajar la ventana vertical ANTES del primer render: si el clip vive en un
  // registro que la ventana guardada no cubre (bajo grave, ney agudo), el usuario
  // veía el piano roll vacío y no tenía cómo llegar a las notas.
  fitPianoRollViewToCurrentClipIfNeeded();

  if (!document.getElementById("pianoRollGrid")) {
    renderPianoRollPanel();
  }
  updatePianoRollUI();
  showPianoRollPanel();
}

function closePianoRoll() {
  pianoRollState.visible = false;
  pianoRollState.selectedNotes.clear();
  hidePianoRollPanel();
  savePianoRollToStorage();
}

function getCurrentMidiClip() {
  if (!pianoRollState.currentClipId) return null;
  return ensureMidiClipsStore()[pianoRollState.currentClipId] || null;
}

function isArrangementClipMelodicForPiano(clip) {
  if (!clip || isAudioArrangementClip(clip)) return false;
  const trackId = String(clip.trackId || "");
  const clipInstrument = String(clip.instrument || state.channels?.[trackId]?.instrument || "");
  const clipCategory = String(clip.instrumentCategory || "");
  const hint = `${trackId} ${clipInstrument} ${clipCategory}`.toLowerCase();
  if (isDrumLikeInstrument(clipInstrument, trackId)) return false;
  if (/(kick|snare|hihat|hat|clap|drum|perc|conga|bongo|timpani|shaker|tambourine)/.test(hint)) return false;
  return /(bass|sub|808|synth|lead|pad|keys|piano|guitar|string|violin|cello|brass|sax|flute|theremin|saw)/.test(hint);
}

function ensureMidiClipFromArrangementClip(clip) {
  if (!clip || isAudioArrangementClip(clip)) return null;
  const trackId = String(clip.trackId || "");
  const patternId = Number(clip.patternId) || 0;
  let midiClipId = String(clip.midiClipId || "").trim();
  let midiClip = midiClipId ? ensureMidiClipsStore()[midiClipId] : null;

  if (!midiClip) {
    midiClip = createMidiClip(Math.max(16, (Number(clip.durationBars) || 1) * STEPS));
    midiClip.name = `${trackId || "Track"} - P${patternId + 1}`;
    midiClip.trackId = trackId;
    midiClip.arrangementClipId = clip.id;
    upsertMidiClip(midiClip);
    midiClipId = midiClip.id;
    clip.midiClipId = midiClipId;
  }

  if (!Array.isArray(midiClip.notes)) midiClip.notes = [];
  if (midiClip.notes.length === 0 && Array.isArray(clip.midiNotes) && clip.midiNotes.length > 0) {
    const fallbackBaseNote = getTrackBaseNote(trackId);
    midiClip.notes = clip.midiNotes
      .map((note, index) => {
        const pitch = Number(note?.pitch ?? note?.note ?? note?.midi ?? fallbackBaseNote);
        const startStep = Number(note?.startStep ?? note?.start ?? note?.time ?? note?.step ?? index);
        const durationSteps = Number(note?.durationSteps ?? note?.duration ?? note?.dur ?? note?.length ?? 1);
        const velocity = Number(note?.velocity ?? note?.vel ?? note?.v ?? 100);
        return createMidiNote(
          Math.max(0, Math.min(127, Math.round(Number.isFinite(pitch) ? pitch : fallbackBaseNote))),
          Math.max(0, Math.round(Number.isFinite(startStep) ? startStep : index)),
          Math.max(1, Math.round(Number.isFinite(durationSteps) ? durationSteps : 1)),
          Math.max(1, Math.min(127, Math.round(Number.isFinite(velocity) ? velocity : 100))),
        );
      })
      .filter((note) => note && Number.isFinite(note.startStep));
    if (midiClip.notes.length > 0) midiClip.__autoCadenceSeed = false;
  }

  if (midiClip.notes.length === 0) {
    const pattern = getBestPatternDataForArrangementClip(clip);
    if (pattern) {
      populateMidiClipFromPattern(midiClip, pattern, window.PercusionDeGenero?.notaDeRelleno?.(trackId) ?? getTrackBaseNote(trackId));
      if (Array.isArray(midiClip.notes) && midiClip.notes.length > 0) midiClip.__autoCadenceSeed = false;
    }
  }

  // Sincronizar con state.clipNotes si es una pista melódica y tiene notas del Auto Composer
  const trackLower = String(trackId || "").toLowerCase();
  const isMelodicTrackForClipNotes = !isDrumLikeInstrument(trackId, trackId) && !/(bass|sub|808)/.test(trackLower);
  if (
    midiClip.notes.length === 0
    && isMelodicTrackForClipNotes
    && Array.isArray(state.clipNotes)
    && state.clipNotes.some(n => n && n.midi)
  ) {
    const baseNote = getTrackBaseNote(trackId);
    const notesFromClipNotes = [];
    for (let step = 0; step < state.clipNotes.length; step++) {
      const note = state.clipNotes[step];
      if (note && note.midi) {
        const midiNote = typeof createMidiNote === "function"
          ? createMidiNote(
              Math.max(0, Math.min(127, Math.round(note.midi))),
              step,
              Math.max(1, Math.round(Number(note.duration) || 1)),
              Math.max(1, Math.min(127, Math.round((Number(note.velocity) || 1) * 100)))
            )
          : {
              id: `clipnote_${step}_${Date.now()}`,
              pitch: Math.max(0, Math.min(127, Math.round(note.midi))),
              startStep: step,
              durationSteps: Math.max(1, Math.round(Number(note.duration) || 1)),
              velocity: Math.max(1, Math.min(127, Math.round((Number(note.velocity) || 1) * 100))),
            };
        notesFromClipNotes.push(midiNote);
      }
    }
    if (notesFromClipNotes.length > 0) {
      midiClip.notes = notesFromClipNotes;
      midiClip.__autoCadenceSeed = false;
      midiClip.modifiedAt = Date.now();
    }
  }

  // Fallback final: para pistas melódicas, inyectar una frase MIDI mínima
  // cuando no hay datos de patrón convertibles, evitando piano roll vacío.
  if (
    midiClip.notes.length === 0
    && !isDrumLikeInstrument(trackId, trackId)
    && !isAudioArrangementClip(clip)
  ) {
    const base = getTrackBaseNote(trackId);
    const lower = String(trackId || "").toLowerCase();
    const isBassLike = /(bass|sub|808)/.test(lower);
    // (getCadenceFallbackOffsets nunca existió; estos offsets inline eran la ruta real)
    const offsets = isBassLike ? [0, 0, 7, 5] : [0, 3, 7, 10];
    const starts = [0, 4, 8, 12];
    const duration = isBassLike ? 2 : 2;
    const velocity = isBassLike ? 82 : 92;
    midiClip.notes = starts.map((startStep, index) =>
      createMidiNote(
        Math.max(0, Math.min(127, base + offsets[index % offsets.length])),
        startStep,
        duration,
        velocity,
      ),
    );
    midiClip.modifiedAt = Date.now();
    midiClip.__autoCadenceSeed = true;
  }
  normalizeMidiClipNotePositionsInClip(midiClip);
  return midiClipId || null;
}

function getPatternStepsArray(patternData) {
  if (Array.isArray(patternData?.steps)) return patternData.steps;
  if (Array.isArray(patternData)) return patternData;
  return [];
}

function isPatternDataPopulated(patternData) {
  const steps = getPatternStepsArray(patternData);
  if (!steps.length) return false;
  return steps.some((step) => isPatternStepActive(step));
}

function getBestPatternDataForArrangementClip(clip) {
  if (!clip) return null;
  const trackId = String(clip.trackId || "");
  const patternId = Number(clip.patternId);
  const patternBank = state.patternBank?.[trackId];

  const candidates = [];
  if (patternBank && Number.isFinite(patternId) && patternBank[patternId] != null) {
    candidates.push(patternBank[patternId]);
  }
  if (patternBank && patternBank[0] != null) {
    candidates.push(patternBank[0]);
  }
  if (Array.isArray(state.patterns?.[trackId])) {
    candidates.push(state.patterns[trackId]);
  }

  const populated = candidates.find((pattern) => isPatternDataPopulated(pattern));
  if (populated) return populated;
  return candidates.find((pattern) => getPatternStepsArray(pattern).length > 0) || null;
}

function findBestMelodicTrackForPiano() {
  const selectedClip = arrangementState?.selectedClipId ? getClipById(arrangementState.selectedClipId) : null;
  if (selectedClip && !isAudioArrangementClip(selectedClip) && !isDrumLikeInstrument(selectedClip.trackId, selectedClip.trackId)) {
    return String(selectedClip.trackId || "");
  }

  const arrangementTracks = Array.isArray(arrangementState?.tracks) ? arrangementState.tracks.map((track) => track?.id).filter(Boolean) : [];
  const knownTracks = Array.from(new Set([
    ...arrangementTracks,
    ...Object.keys(state.patterns || {}),
    ...Object.keys(state.patternBank || {}),
    ...Object.keys(state.channels || {}),
  ]));

  const melodicTracks = knownTracks.filter((trackId) => {
    if (!trackId) return false;
    if (/audio/.test(String(trackId).toLowerCase())) return false;
    return !isDrumLikeInstrument(trackId, trackId);
  });

  const withActivity = melodicTracks.find((trackId) => {
    const selectedPattern = Number(state.selectedPatternIndex?.[trackId]) || 0;
    const pattern = state.patternBank?.[trackId]?.[selectedPattern] || state.patternBank?.[trackId]?.[0] || state.patterns?.[trackId];
    return isPatternDataPopulated(pattern);
  });
  if (withActivity) return withActivity;
  return melodicTracks[0] || null;
}

function ensureMidiClipFromTrackPattern(trackId) {
  const safeTrackId = String(trackId || "").trim();
  if (!safeTrackId || isDrumLikeInstrument(safeTrackId, safeTrackId)) return null;

  const existingWithNotes = Object.values(ensureMidiClipsStore()).find((clip) =>
    clip
    && String(clip.trackId || "") === safeTrackId
    && Array.isArray(clip.notes)
    && clip.notes.length > 0
  );
  if (existingWithNotes) return existingWithNotes.id;

  const selectedPattern = Number(state.selectedPatternIndex?.[safeTrackId]) || 0;
  const patternData = state.patternBank?.[safeTrackId]?.[selectedPattern]
    || state.patternBank?.[safeTrackId]?.[0]
    || state.patterns?.[safeTrackId];

  const clipLength = Math.max(16, getPatternStepsArray(patternData).length || STEPS);
  const midiClip = createMidiClip(clipLength);
  midiClip.name = `${safeTrackId} - Seed`;
  midiClip.trackId = safeTrackId;

  populateMidiClipFromPattern(midiClip, patternData, getTrackBaseNote(safeTrackId));
  if (!Array.isArray(midiClip.notes) || midiClip.notes.length === 0) {
    const starts = [0, 4, 8, 12];
    const base = getTrackBaseNote(safeTrackId);
    midiClip.notes = starts.map((start, idx) => createMidiNote(base + [0, 3, 7, 10][idx], start, 2, 90));
    midiClip.__autoCadenceSeed = true;
  } else {
    midiClip.__autoCadenceSeed = false;
  }
  normalizeMidiClipNotePositionsInClip(midiClip);

  upsertMidiClip(midiClip);
  return midiClip.id;
}

function ensurePianoRollCurrentClip(forceTrackId = null) {
  const current = getCurrentMidiClip();
  // Un clip de SEMILLA (cadencia de relleno inventada) no cuenta como "ya tengo algo":
  // si en la sesión hay música real, hay que ir a buscarla en vez de quedarse con ella.
  if (current
    && Array.isArray(current.notes)
    && current.notes.length > 0
    && !current.__autoCadenceSeed) {
    return current.id;
  }
  // Con una semilla abierta, lo de arriba manda a resolver en CADA render (y resolver
  // recorre los ~130 clips del arreglo). Firma barata para no repetir la búsqueda
  // mientras no haya cambiado nada que pueda dar un resultado distinto.
  if (current?.__autoCadenceSeed && !forceTrackId) {
    const firmaBusqueda = `${current.id}|${arrangementState?.clips?.length || 0}`
      + `|${Object.keys(ensureMidiClipsStore()).length}`;
    if (firmaBusqueda === ultimaFirmaBusquedaDeClip) return current.id;
    ultimaFirmaBusquedaDeClip = firmaBusqueda;
  }

  const resolved = resolveBestPianoRollClipId(pianoRollState.currentClipId);
  if (resolved && getMidiClip(resolved)) {
    pianoRollState.currentClipId = resolved;
    const clip = getMidiClip(resolved);
    if (Array.isArray(clip.notes) && clip.notes.length > 0) return resolved;
  }

  const fallbackTrackId = String(forceTrackId || findBestMelodicTrackForPiano() || "").trim();
  if (fallbackTrackId) {
    const fromTrack = ensureMidiClipFromTrackPattern(fallbackTrackId);
    if (fromTrack) {
      pianoRollState.currentClipId = fromTrack;
      return fromTrack;
    }
  }

  return null;
}

function resolveBestPianoRollClipId(preferred = null) {
  const preferredValue = String(preferred || "").trim();
  if (hasMidiClip(preferredValue)) return preferredValue;

  const selectedArrangementClip = arrangementState?.selectedClipId
    ? getClipById(arrangementState.selectedClipId)
    : null;
  const explicitArrangementClip = preferredValue ? getClipById(preferredValue) : null;

  const candidates = [];
  if (explicitArrangementClip) candidates.push(explicitArrangementClip);
  if (selectedArrangementClip && selectedArrangementClip !== explicitArrangementClip) {
    candidates.push(selectedArrangementClip);
  }

  const orderedClips = Array.isArray(arrangementState?.clips)
    ? [...arrangementState.clips].sort((a, b) => (Number(a.startBar) || 0) - (Number(b.startBar) || 0))
    : [];
  candidates.push(...orderedClips.filter((clip) => isArrangementClipMelodicForPiano(clip)));
  candidates.push(...orderedClips.filter((clip) => !isAudioArrangementClip(clip) && !isArrangementClipMelodicForPiano(clip)));

  // PRIMERA PASADA: música REAL, sin fabricar nada. ensureMidiClipFromArrangementClip
  // inventa una cadencia de relleno ([0,3,7,10] fijos, ni la escala ni el género) para
  // cualquier clip melódico sin datos, así que llamarlo dentro de la búsqueda hacía que
  // ganara el PRIMER clip por startBar con notas de mentira: medido en techno, abría un
  // theremin de 4 notas inventadas habiendo 450 notas compuestas en la sesión. Aquí solo
  // se miran los midiClips que YA existen y cuyas notas no son semilla.
  for (const clip of candidates) {
    const existingMidiId = String(clip?.midiClipId || "").trim();
    if (!existingMidiId) continue;
    const midiClip = getMidiClip(existingMidiId);
    if (!midiClip || midiClip.__autoCadenceSeed) continue;
    if (Array.isArray(midiClip.notes) && midiClip.notes.length > 0) return existingMidiId;
  }

  // SEGUNDA PASADA: ya vale materializar (patrones, state.clipNotes) y, en último
  // término, la semilla inventada — mejor un piano roll con algo que uno vacío.
  let fallbackId = null;
  for (const clip of candidates) {
    const midiId = ensureMidiClipFromArrangementClip(clip);
    if (!midiId) continue;
    if (!fallbackId) fallbackId = midiId;
    const midiClip = getMidiClip(midiId);
    if (!Array.isArray(midiClip?.notes) || midiClip.notes.length === 0) continue;
    // Entre dos clips con notas, el que tenga música real gana al de relleno.
    if (!midiClip.__autoCadenceSeed) return midiId;
  }

  if (fallbackId) return fallbackId;
  const fallbackTrackId = findBestMelodicTrackForPiano();
  if (fallbackTrackId) {
    const fromTrackId = ensureMidiClipFromTrackPattern(fallbackTrackId);
    if (fromTrackId) return fromTrackId;
  }
  return Object.keys(ensureMidiClipsStore()).find((id) => Array.isArray(getMidiClip(id)?.notes) && getMidiClip(id).notes.length > 0)
    || Object.keys(ensureMidiClipsStore())[0]
    || null;
}

function setCurrentClip(clipId) {
  if (!ensureMidiClipsStore()[clipId]) return;
  pianoRollState.currentClipId = clipId;
  pianoRollState.selectedNotes.clear();
  capturePianoRollUndoBaseline(getMidiClip(clipId));
  schedulePianoRollUiUpdate();
}

// ========== OPERACIONES CON NOTAS ==========

function addNote(pitch, startStep, durationSteps = 1, velocity = 100, options = {}) {
  const clip = getCurrentMidiClip();
  if (!clip) return null;

  // Aplicar cuantización si está habilitada
  const quantizedStart = pianoRollState.snapEnabled ? quantizeStep(startStep) : startStep;
  const quantizedDuration = pianoRollState.snapEnabled ? Math.max(1, quantizeStep(durationSteps)) : durationSteps;

  // Verificar límites
  if (quantizedStart < 0 || quantizedStart >= clip.length) return null;
  if (pitch < 0 || pitch > 127) return null;

  const note = createMidiNote(pitch, quantizedStart, quantizedDuration, velocity);
  // Con snap 1/32 (o snap off) la posición puede caer entre pasos: repartir en
  // startStep entero + subStep para que suene exactamente donde se ve.
  applyFractionalStepToNote(note, quantizedStart, clip.length);
  clip.notes.push(note);
  notifyMidiClipMutation(clip, { render: false });

  // Reproducir preview de la nota al crearla (si no está deshabilitado)
  if (options.preview !== false && typeof previewNote === "function") {
    previewNote(pitch);
  }

  schedulePianoRollUiUpdate();

  return note;
}

function removeNote(noteId) {
  const clip = getCurrentMidiClip();
  if (!clip) return false;

  const noteIndex = clip.notes.findIndex((n) => n.id === noteId);
  if (noteIndex === -1) return false;

  clip.notes.splice(noteIndex, 1);
  pianoRollState.selectedNotes.delete(noteId);
  notifyMidiClipMutation(clip);

  return true;
}

function moveNote(noteId, newPitch, newStartStep) {
  const clip = getCurrentMidiClip();
  if (!clip) return false;

  const note = clip.notes.find((n) => n.id === noteId);
  if (!note) return false;

  const quantizedStart = pianoRollState.snapEnabled ? quantizeStep(newStartStep) : newStartStep;

  // Aplicar cuantización a escala diatónica si está habilitada
  let finalPitch = newPitch;
  if (diatonicSessionState.enabled) {
    finalPitch = quantizeToScale(newPitch, diatonicSessionState.rootNote, diatonicSessionState.scale);
  }

  note.pitch = Math.max(0, Math.min(127, finalPitch));
  applyFractionalStepToNote(
    note,
    Math.max(0, Math.min(clip.length - note.durationSteps, quantizedStart)),
    clip.length,
  );
  notifyMidiClipMutation(clip);

  return true;
}

function resizeNote(noteId, newDurationSteps) {
  const clip = getCurrentMidiClip();
  if (!clip) return false;

  const note = clip.notes.find((n) => n.id === noteId);
  if (!note) return false;

  const quantizedDuration = pianoRollState.snapEnabled ? Math.max(1, quantizeStep(newDurationSteps)) : Math.max(1, newDurationSteps);
  const maxDuration = clip.length - note.startStep;

  note.durationSteps = Math.min(quantizedDuration, maxDuration);
  notifyMidiClipMutation(clip);

  return true;
}

/**
 * Redimensiona múltiples notas seleccionadas proporcionalmente.
 * @param {number} deltaSteps - Cambio en steps (positivo = alargar, negativo = acortar)
 */
function resizeSelectedNotes(deltaSteps) {
  const clip = getCurrentMidiClip();
  if (!clip) return false;

  if (pianoRollState.selectedNotes.size === 0) return false;

  pianoRollState.selectedNotes.forEach((noteId) => {
    const note = clip.notes.find((n) => n.id === noteId);
    if (note) {
      const newDuration = note.durationSteps + deltaSteps;
      const quantizedDuration = pianoRollState.snapEnabled
        ? Math.max(1, quantizeStep(newDuration))
        : Math.max(1, newDuration);
      const maxDuration = clip.length - note.startStep;
      note.durationSteps = Math.min(quantizedDuration, maxDuration);
    }
  });

  notifyMidiClipMutation(clip);

  return true;
}

/**
 * Mueve múltiples notas seleccionadas.
 * @param {number} deltaSteps - Cambio en posición horizontal (steps)
 * @param {number} deltaPitch - Cambio en pitch (semitonos)
 */
function moveSelectedNotes(deltaSteps, deltaPitch) {
  const clip = getCurrentMidiClip();
  if (!clip) return false;

  if (pianoRollState.selectedNotes.size === 0) return false;

  pianoRollState.selectedNotes.forEach((noteId) => {
    const note = clip.notes.find((n) => n.id === noteId);
    if (note) {
      // Mover horizontalmente (conservando el sub-paso: mover no debe recuantizar)
      const newStep = note.startStep + (Number(note.subStep) || 0) + deltaSteps;
      const quantizedStep = pianoRollState.snapEnabled
        ? quantizeStep(newStep)
        : newStep;
      applyFractionalStepToNote(
        note,
        Math.max(0, Math.min(clip.length - note.durationSteps, quantizedStep)),
        clip.length,
      );

      // Mover verticalmente (pitch)
      if (deltaPitch !== 0) {
        let newPitch = note.pitch + deltaPitch;
        // Aplicar escala diatónica si está activa
        if (typeof diatonicSessionState !== "undefined" && diatonicSessionState.enabled) {
          newPitch = quantizeToScale(newPitch, diatonicSessionState.rootNote, diatonicSessionState.scale);
        }
        note.pitch = Math.max(0, Math.min(127, newPitch));
      }
    }
  });

  notifyMidiClipMutation(clip);

  return true;
}

function setNoteVelocity(noteId, velocity) {
  const clip = getCurrentMidiClip();
  if (!clip) return false;

  const note = clip.notes.find((n) => n.id === noteId);
  if (!note) return false;

  note.velocity = Math.max(1, Math.min(127, velocity));
  notifyMidiClipMutation(clip);

  return true;
}

// ========== SELECCIÓN DE NOTAS ==========

function selectNote(noteId, addToSelection = false) {
  if (!addToSelection) {
    pianoRollState.selectedNotes.clear();
  }
  pianoRollState.selectedNotes.add(noteId);
  schedulePianoRollUiUpdate();
}

function deselectNote(noteId) {
  pianoRollState.selectedNotes.delete(noteId);
  schedulePianoRollUiUpdate();
}

function selectAllNotes() {
  const clip = getCurrentMidiClip();
  if (!clip) return;

  pianoRollState.selectedNotes.clear();
  clip.notes.forEach((note) => {
    pianoRollState.selectedNotes.add(note.id);
  });
  schedulePianoRollUiUpdate();
}

function deselectAllNotes() {
  pianoRollState.selectedNotes.clear();
  schedulePianoRollUiUpdate();
}

function deleteSelectedNotes() {
  const clip = getCurrentMidiClip();
  if (!clip) return;

  const noteIdsToDelete = [...pianoRollState.selectedNotes];
  noteIdsToDelete.forEach((noteId) => {
    const noteIndex = clip.notes.findIndex((n) => n.id === noteId);
    if (noteIndex !== -1) {
      clip.notes.splice(noteIndex, 1);
    }
  });

  pianoRollState.selectedNotes.clear();
  notifyMidiClipMutation(clip);
}

// ========== OPERACIONES EN LOTE ==========

function transposeSelectedNotes(semitones) {
  const clip = getCurrentMidiClip();
  if (!clip) return;

  pianoRollState.selectedNotes.forEach((noteId) => {
    const note = clip.notes.find((n) => n.id === noteId);
    if (note) {
      let newPitch = note.pitch + semitones;

      // Aplicar cuantización a escala si está habilitada
      if (diatonicSessionState.enabled) {
        newPitch = quantizeToScale(newPitch, diatonicSessionState.rootNote, diatonicSessionState.scale);
      }

      note.pitch = Math.max(0, Math.min(127, newPitch));
    }
  });

  notifyMidiClipMutation(clip);
}

function quantizeSelectedNotes(quantizeValue = null) {
  const clip = getCurrentMidiClip();
  if (!clip) return;

  const quantize = quantizeValue || pianoRollState.quantization;

  pianoRollState.selectedNotes.forEach((noteId) => {
    const note = clip.notes.find((n) => n.id === noteId);
    if (note) {
      // Cuantizar es volver A LA REJILLA: el sub-paso (humanize, snap 1/32) tiene que
      // desaparecer, o la nota seguiría sonando fuera del pulso tras pedir cuantizar.
      const position = note.startStep + (Number(note.subStep) || 0);
      applyFractionalStepToNote(note, quantizeStep(position, quantize), clip.length);
    }
  });

  notifyMidiClipMutation(clip);
}

function humanizeSelectedNotes(amount = 0.1) {
  const clip = getCurrentMidiClip();
  if (!clip) return;

  pianoRollState.selectedNotes.forEach((noteId) => {
    const note = clip.notes.find((n) => n.id === noteId);
    if (note) {
      // Humanizar timing (pequeño desplazamiento aleatorio). Va al sub-paso: dejarlo en
      // startStep fraccionario desplazaba la nota un paso ENTERO al dispararse (el motor
      // redondea), o sea que "humanizar" descolocaba el ritmo en vez de matizarlo.
      const timingOffset = (Math.random() - 0.5) * amount * 2;
      const currentPosition = note.startStep + (Number(note.subStep) || 0);
      applyFractionalStepToNote(note, Math.max(0, currentPosition + timingOffset), clip.length);

      // Humanizar velocity (±10%)
      const velocityOffset = Math.round((Math.random() - 0.5) * 25 * amount);
      note.velocity = Math.max(1, Math.min(127, note.velocity + velocityOffset));
    }
  });

  notifyMidiClipMutation(clip);
}

function duplicateSelectedNotes() {
  const clip = getCurrentMidiClip();
  if (!clip) return;

  const notesToDuplicate = clip.notes.filter((n) => pianoRollState.selectedNotes.has(n.id));
  if (notesToDuplicate.length === 0) return;

  // Encontrar el offset para duplicar (una nota después del último)
  const maxEndStep = Math.max(...notesToDuplicate.map((n) => n.startStep + n.durationSteps));
  const minStartStep = Math.min(...notesToDuplicate.map((n) => n.startStep));
  const offset = maxEndStep - minStartStep;

  pianoRollState.selectedNotes.clear();

  notesToDuplicate.forEach((originalNote) => {
    const newNote = createMidiNote(
      originalNote.pitch,
      originalNote.startStep + offset,
      originalNote.durationSteps,
      originalNote.velocity
    );

    if (newNote.startStep + newNote.durationSteps <= clip.length) {
      clip.notes.push(newNote);
      pianoRollState.selectedNotes.add(newNote.id);
    }
  });

  notifyMidiClipMutation(clip);
}

// ========== PORTAPAPELES ==========

function copySelectedNotes() {
  const clip = getCurrentMidiClip();
  if (!clip) return;

  pianoRollState.clipboard = clip.notes
    .filter((n) => pianoRollState.selectedNotes.has(n.id))
    .map((n) => ({ ...n }));

  if (pianoRollState.clipboard.length > 0) {
    showToast(`${pianoRollState.clipboard.length} nota(s) copiada(s)`, { severity: "info" });
  }
}

function pasteNotes(atStep = 0) {
  const clip = getCurrentMidiClip();
  if (!clip || pianoRollState.clipboard.length === 0) return;

  const minStartStep = Math.min(...pianoRollState.clipboard.map((n) => n.startStep));
  const offset = atStep - minStartStep;

  pianoRollState.selectedNotes.clear();

  pianoRollState.clipboard.forEach((originalNote) => {
    const newNote = createMidiNote(
      originalNote.pitch,
      originalNote.startStep + offset,
      originalNote.durationSteps,
      originalNote.velocity
    );

    if (newNote.startStep >= 0 && newNote.startStep + newNote.durationSteps <= clip.length) {
      clip.notes.push(newNote);
      pianoRollState.selectedNotes.add(newNote.id);
    }
  });

  notifyMidiClipMutation(clip);
}

// ========== CUANTIZACIÓN ==========

// Reparte una posición fraccionaria (snap 1/32, humanize) entre el paso ENTERO que el
// motor sabe disparar y el campo `subStep`, que track-step-trigger convierte en tiempo.
// Sin esto, un startStep de 4,5 se pintaba entre celdas y sonaba en la 5: el editor
// mentía sobre el resultado.
function applyFractionalStepToNote(note, fractionalStep, clipLength) {
  if (!note) return;
  const safeLength = Math.max(1, Number(clipLength) || 16);
  const position = Math.max(0, Math.min(safeLength - 0.001, Number(fractionalStep) || 0));
  const wholeStep = Math.floor(position);
  const fraction = position - wholeStep;
  note.startStep = wholeStep;
  // Por debajo de un 1% de paso no es una intención musical, es ruido de coma flotante.
  if (fraction > 0.01) note.subStep = fraction;
  else delete note.subStep;
}

function quantizeStep(stepValue, quantizeValue = null) {
  const quantize = quantizeValue || pianoRollState.quantization;

  if (quantize === "off") return stepValue;

  let gridSize = 1;
  switch (quantize) {
    case "1/4": gridSize = 4; break;
    case "1/8": gridSize = 2; break;
    case "1/16": gridSize = 1; break;
    case "1/32": gridSize = 0.5; break;
  }

  return Math.round(stepValue / gridSize) * gridSize;
}

function setQuantization(quantizeValue) {
  if (!PIANO_ROLL_QUANTIZE_OPTIONS.includes(quantizeValue)) return;
  pianoRollState.quantization = quantizeValue;
  updatePianoRollControls();
}

function setTool(toolName) {
  if (!PIANO_ROLL_TOOLS.includes(toolName)) return;
  pianoRollState.tool = toolName;
  updatePianoRollControls();
}

function setPianoRollZoom(nextZoomX = pianoRollState.zoomX, nextZoomY = pianoRollState.zoomY) {
  const zoomX = clamp(Number(nextZoomX) || 1, PIANO_ROLL_MIN_ZOOM, PIANO_ROLL_MAX_ZOOM);
  const zoomY = clamp(Number(nextZoomY) || 1, PIANO_ROLL_MIN_ZOOM, PIANO_ROLL_MAX_ZOOM);
  pianoRollState.zoomX = zoomX;
  pianoRollState.zoomY = zoomY;
  schedulePianoRollUiUpdate();
  updatePianoRollControls();
}

// ========== PERSISTENCIA ==========

// Escritura SÍNCRONA real (JSON.stringify de TODOS los midiClips ≈ cientos de KB +
// setItem). No llamar en bucle: usar savePianoRollToStorage() (debounced) salvo que
// haga falta persistir YA (p. ej. song-library lee la clave justo después del flush).
function savePianoRollToStorageNow() {
  if (window.EnlaceDeCancion && typeof window.EnlaceDeCancion.esSesionEfimera === 'function' && window.EnlaceDeCancion.esSesionEfimera()) return ;   // sesión efímera de un enlace: ni restaura ni guarda (ver enlace-de-cancion.js)
  try {
    const dataToSave = {
      version: 1,
      savedAt: Date.now(),
      clips: ensureMidiClipsStore(),
      currentClipId: pianoRollState.currentClipId,
      orientation: pianoRollState.orientation,
      // Ventana vertical: si no se guarda, el desplazamiento manual de octava se
      // perdía al recargar (y shiftPianoRollViewOctave llamaba a guardar en vano).
      viewOctaveStart: pianoRollState.viewOctaveStart,
      viewOctaveRange: pianoRollState.viewOctaveRange,
    };
    localStorage.setItem(PIANO_ROLL_STORAGE_KEY, JSON.stringify(dataToSave));
  } catch (err) {
    console.warn("[PianoRoll] Error al guardar:", err);
    if (typeof showToast === "function") {
      showToast("Error al guardar piano roll: almacenamiento lleno", { severity: "error" });
    }
  }
}

// DEBOUNCE (mismo patrón que arrangement/storage.js): notifyMidiClipMutation dispara
// un guardado por CADA mutación de nota (arrastrar una nota = ráfaga de stringify de
// ~400 KB síncronos que compiten con el audio). Coalescemos la ráfaga en una sola
// escritura ~450 ms tras el último cambio; flush en beforeunload/pagehide para no
// perder el último estado.
let pianoRollSaveDebounceTimer = null;
function flushPianoRollSave() {
  if (pianoRollSaveDebounceTimer !== null) {
    clearTimeout(pianoRollSaveDebounceTimer);
    pianoRollSaveDebounceTimer = null;
  }
  savePianoRollToStorageNow();
}
function savePianoRollToStorage() {
  if (pianoRollSaveDebounceTimer !== null) clearTimeout(pianoRollSaveDebounceTimer);
  pianoRollSaveDebounceTimer = setTimeout(() => {
    pianoRollSaveDebounceTimer = null;
    savePianoRollToStorageNow();
  }, 450);
}
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("beforeunload", flushPianoRollSave);
  window.addEventListener("pagehide", flushPianoRollSave);
}

function loadPianoRollFromStorage() {
  if (window.EnlaceDeCancion && typeof window.EnlaceDeCancion.esSesionEfimera === 'function' && window.EnlaceDeCancion.esSesionEfimera()) return false;   // sesión efímera de un enlace: ni restaura ni guarda (ver enlace-de-cancion.js)
  try {
    const stored = localStorage.getItem(PIANO_ROLL_STORAGE_KEY);
    if (!stored) return false;

    const data = JSON.parse(stored);
    if (!data || data.version !== 1) return false;

    if (data.clips) {
      replaceMidiClips(data.clips);
    }
    if (data.currentClipId && ensureMidiClipsStore()[data.currentClipId]) {
      pianoRollState.currentClipId = data.currentClipId;
    }
    if (data.orientation === "horizontal" || data.orientation === "vertical") {
      pianoRollState.orientation = data.orientation;
    }
    const savedOctaveRange = Number(data.viewOctaveRange);
    if (Number.isFinite(savedOctaveRange)) {
      pianoRollState.viewOctaveRange = clamp(
        Math.round(savedOctaveRange),
        PIANO_ROLL_MIN_VIEW_OCTAVES,
        PIANO_ROLL_MAX_VIEW_OCTAVES,
      );
    }
    const savedOctaveStart = Number(data.viewOctaveStart);
    if (Number.isFinite(savedOctaveStart)) {
      pianoRollState.viewOctaveStart = clamp(
        Math.round(savedOctaveStart),
        0,
        Math.max(0, 11 - pianoRollState.viewOctaveRange),
      );
    }

    return true;
  } catch (err) {
    console.warn("[PianoRoll] Error al cargar:", err);
    if (typeof showToast === "function") {
      showToast("Error al cargar piano roll guardado", { severity: "warn" });
    }
    return false;
  }
}

// ========== RENDERIZADO UI ==========

function renderPianoRollPanel() {
  const pianoRollPanel = document.getElementById("pianoRollPanel");
  if (!pianoRollPanel) return;

  pianoRollPanel.innerHTML = `
    <div class="piano-roll-header">
      <div class="piano-roll-tools">
        <button id="prToolPencil" class="btn btn-small ${pianoRollState.tool === "pencil" ? "active" : ""}" title="Lápiz">✏️</button>
        <button id="prToolEraser" class="btn btn-small ${pianoRollState.tool === "eraser" ? "active" : ""}" title="Borrador">🧹</button>
        <button id="prToolSelect" class="btn btn-small ${pianoRollState.tool === "select" ? "active" : ""}" title="Selección">⬜</button>
        <button id="prToolVelocity" class="btn btn-small ${pianoRollState.tool === "velocity" ? "active" : ""}" title="Velocity">📊</button>
      </div>
      <div class="piano-roll-quantize">
        <label>Snap:
          <select id="prQuantizeSelect">
            ${PIANO_ROLL_QUANTIZE_OPTIONS.map((q) =>
              `<option value="${q}" ${q === pianoRollState.quantization ? "selected" : ""}>${q}</option>`
            ).join("")}
          </select>
        </label>
        <button id="prSnapToggle" class="btn btn-small ${pianoRollState.snapEnabled ? "active" : ""}">
          ${pianoRollState.snapEnabled ? "Snap ON" : "Snap OFF"}
        </button>
      </div>
      <div class="piano-roll-zoom">
        <label>Zoom X:
          <button id="prZoomXOut" class="btn btn-small" title="Reducir Zoom X">−</button>
          <span id="prZoomXLabel" class="zoom-label">${Math.round((pianoRollState.zoomX || 1) * 100)}%</span>
          <button id="prZoomXIn" class="btn btn-small" title="Aumentar Zoom X">+</button>
        </label>
        <label>Zoom Y:
          <button id="prZoomYOut" class="btn btn-small" title="Reducir Zoom Y">−</button>
          <span id="prZoomYLabel" class="zoom-label">${Math.round((pianoRollState.zoomY || 1) * 100)}%</span>
          <button id="prZoomYIn" class="btn btn-small" title="Aumentar Zoom Y">+</button>
        </label>
      </div>
      <div class="piano-roll-octaves">
        <label>Octava:
          <button id="prOctaveDown" class="btn btn-small" title="Bajar la ventana una octava">▼</button>
          <span id="prOctaveLabel" class="zoom-label">${describePianoRollVisibleRange()}</span>
          <button id="prOctaveUp" class="btn btn-small" title="Subir la ventana una octava">▲</button>
          <button id="prOctaveFit" class="btn btn-small" title="Encajar la vista a las notas del clip">⤢</button>
        </label>
      </div>
      <div class="piano-roll-actions">
        <button id="prOrientationToggle" class="btn btn-small" title="Cambiar orientación del piano">
          ${pianoRollState.orientation === "horizontal" ? "↕ Vertical" : "↔ Horizontal"}
        </button>
        <button id="prPreviewBtn" class="btn btn-small" title="Preescuchar sin Play global">▶ Preview</button>
        <button id="prManualLock" class="btn btn-small" title="Proteger este clip de la reescritura del AutoDJ">🔓</button>
        <button id="prTransposeUp" class="btn btn-small" title="Transponer +1">↑</button>
        <button id="prTransposeDown" class="btn btn-small" title="Transponer -1">↓</button>
        <button id="prQuantize" class="btn btn-small" title="Cuantizar">Q</button>
        <button id="prHumanize" class="btn btn-small" title="Humanizar">H</button>
        <button id="prDuplicate" class="btn btn-small" title="Duplicar">D</button>
        <button id="prDelete" class="btn btn-small" title="Eliminar">🗑️</button>
      </div>
      <div class="piano-roll-scale">
        <label>Escala:
          <select id="prScaleSelect">
            <option value="off">Libre</option>
            ${Object.keys(DIATONIC_SCALES).map((scale) =>
              `<option value="${scale}" ${scale === diatonicSessionState.scale ? "selected" : ""}>${scale}</option>`
            ).join("")}
          </select>
        </label>
        <label>Raíz:
          <select id="prRootSelect">
            ${NOTE_NAMES.map((name, noteIndex) =>
              `<option value="${noteIndex}" ${noteIndex === diatonicSessionState.rootNote ? "selected" : ""}>${name}</option>`
            ).join("")}
          </select>
        </label>
      </div>
    </div>
    <div class="piano-roll-container" id="pianoRollContainer">
      <div class="piano-roll-keyboard" id="pianoRollKeyboard"></div>
      <div class="piano-roll-grid" id="pianoRollGrid"></div>
    </div>
    <div class="piano-roll-velocity-lane" id="pianoRollVelocityLane"></div>
  `;

  setupPianoRollEvents();
  updatePianoRollUI();
}

function setupPianoRollEvents() {
  // ============================================
  // LISTENERS MIGRADOS A src/ui/piano-roll-controls.js
  // ============================================
  // Los siguientes controles ahora son manejados por PianoRollControls:
  // - Tool buttons: prToolPencil, prToolEraser, prToolSelect, prToolVelocity
  // - Quantize/Snap: prQuantizeSelect, prSnapToggle
  // - Zoom: prZoomXOut, prZoomXIn, prZoomYOut, prZoomYIn
  // - Actions: prOrientationToggle, prPreviewBtn, prTransposeUp/Down,
  //            prQuantize, prHumanize, prDuplicate, prDelete
  // - Scale/Root: prScaleSelect, prRootSelect
  // PianoRollControls.init() se llama desde connectUIToHub() en app.js
  // ============================================

  // Refrescar PianoRollControls si está disponible
  if (typeof PianoRollControls !== "undefined" && PianoRollControls.refresh) {
    PianoRollControls.refresh();
  }

  // Keyboard shortcuts (evitar listeners duplicados al re-renderizar panel)
  if (!pianoRollKeyboardHandlerBound) {
    document.addEventListener("keydown", handlePianoRollKeyboard);
    pianoRollKeyboardHandlerBound = true;
  }
}

function applyPianoRollOrientationClass() {
  const panel = document.getElementById("pianoRollPanel");
  if (!panel) return;
  panel.classList.toggle("orientation-horizontal", pianoRollState.orientation === "horizontal");
}

function togglePianoRollOrientation() {
  pianoRollState.orientation = pianoRollState.orientation === "horizontal" ? "vertical" : "horizontal";
  schedulePianoRollUiUpdate();
  savePianoRollToStorage();
}

// ========== FUNCIONES DE RESIZE/DRAG INTERACTIVO ==========

// Versiones throttled de los handlers de mouse (creadas una vez, reutilizadas)
let throttledNoteResizeMove = null;
let throttledNoteDragMove = null;

/**
 * Inicia el resize de una nota arrastrando el borde derecho.
 */
function startNoteResize(noteId, startX, originalDuration, cellWidth) {
  pianoRollState.resizing = true;
  pianoRollState.resizingNoteId = noteId;
  pianoRollState.resizeStartX = startX;
  pianoRollState.resizeOriginalDuration = originalDuration;
  pianoRollState.resizeCellWidth = cellWidth;

  // Crear throttled handler si no existe
  if (!throttledNoteResizeMove) {
    throttledNoteResizeMove = createThrottledHandler(handleNoteResizeMove, 16);
  }

  // Agregar listeners temporales
  document.addEventListener("mousemove", throttledNoteResizeMove);
  document.addEventListener("mouseup", handleNoteResizeEnd);

  // Cambiar cursor global
  document.body.style.cursor = "ew-resize";
}

function handleNoteResizeMove(event) {
  if (!pianoRollState.resizing) return;

  const deltaX = event.clientX - pianoRollState.resizeStartX;
  const deltaSteps = deltaX / pianoRollState.resizeCellWidth;
  const newDuration = pianoRollState.resizeOriginalDuration + deltaSteps;

  // Si hay múltiples notas seleccionadas y la nota siendo redimensionada es una de ellas,
  // calcular el delta y aplicar a todas
  if (pianoRollState.selectedNotes.has(pianoRollState.resizingNoteId) &&
      pianoRollState.selectedNotes.size > 1) {
    // Actualizar preview visual (sin guardar aún)
    updateResizePreview(deltaSteps);
  } else {
    // Solo redimensionar la nota individual
    const clip = getCurrentMidiClip();
    if (clip) {
      const note = clip.notes.find((n) => n.id === pianoRollState.resizingNoteId);
      if (note) {
        const quantizedDuration = pianoRollState.snapEnabled
          ? Math.max(1, quantizeStep(newDuration))
          : Math.max(1, Math.round(newDuration));
        const maxDuration = clip.length - note.startStep;
        note.durationSteps = Math.min(quantizedDuration, maxDuration);
        schedulePianoRollGridRender();
      }
    }
  }
}

function handleNoteResizeEnd(event) {
  if (!pianoRollState.resizing) return;

  const deltaX = event.clientX - pianoRollState.resizeStartX;
  const deltaSteps = deltaX / pianoRollState.resizeCellWidth;

  // Si hay múltiples notas seleccionadas, aplicar resize a todas
  if (pianoRollState.selectedNotes.has(pianoRollState.resizingNoteId) &&
      pianoRollState.selectedNotes.size > 1) {
    resizeSelectedNotes(Math.round(deltaSteps));
  } else {
    const clip = getCurrentMidiClip();
    if (clip) notifyMidiClipMutation(clip, { render: false });
  }

  // Limpiar estado
  pianoRollState.resizing = false;
  pianoRollState.resizingNoteId = null;
  document.body.style.cursor = "";

  // Remover listeners (usar versión throttled)
  document.removeEventListener("mousemove", throttledNoteResizeMove);
  document.removeEventListener("mouseup", handleNoteResizeEnd);

  schedulePianoRollUiUpdate();
}

function updateResizePreview(deltaSteps) {
  const clip = getCurrentMidiClip();
  if (!clip) return;

  // Actualizar visualmente todas las notas seleccionadas
  pianoRollState.selectedNotes.forEach((noteId) => {
    const note = clip.notes.find((n) => n.id === noteId);
    if (note) {
      const newDuration = note.durationSteps + deltaSteps;
      note._previewDuration = Math.max(1, Math.round(newDuration));
    }
  });

  schedulePianoRollGridRender();
}

/**
 * Inicia el drag (mover) de una nota.
 */
function startNoteDrag(noteId, startX, startY, originalStep, originalPitch, cellWidth, cellHeight) {
  pianoRollState.dragging = true;
  pianoRollState.draggingNoteId = noteId;
  pianoRollState.dragStartX = startX;
  pianoRollState.dragStartY = startY;
  pianoRollState.dragOriginalStep = originalStep;
  pianoRollState.dragOriginalPitch = originalPitch;
  pianoRollState.dragCellWidth = cellWidth;
  pianoRollState.dragCellHeight = cellHeight;

  // Crear throttled handler si no existe
  if (!throttledNoteDragMove) {
    throttledNoteDragMove = createThrottledHandler(handleNoteDragMove, 16);
  }

  document.addEventListener("mousemove", throttledNoteDragMove);
  document.addEventListener("mouseup", handleNoteDragEnd);

  document.body.style.cursor = "move";
}

function handleNoteDragMove(event) {
  if (!pianoRollState.dragging) return;

  const deltaX = event.clientX - pianoRollState.dragStartX;
  const deltaY = event.clientY - pianoRollState.dragStartY;

  const deltaSteps = Math.round(deltaX / pianoRollState.dragCellWidth);
  const deltaPitch = -Math.round(deltaY / pianoRollState.dragCellHeight); // Negativo porque Y crece hacia abajo

  const clip = getCurrentMidiClip();
  if (!clip) return;

  // Mover SOLO los nodos DOM de las notas seleccionadas (left/top) en vez de
  // reconstruir todo el grid (innerHTML="") por frame. dragCellWidth/Height
  // coinciden con cellWidth/cellHeight del render; el grid completo se
  // reconstruye una sola vez en dragEnd (schedulePianoRollUiUpdate).
  const gridElement = document.getElementById("pianoRollGrid");
  const cellWidth = pianoRollState.dragCellWidth;
  const cellHeight = pianoRollState.dragCellHeight;
  const endNote = (pianoRollState.viewOctaveStart + pianoRollState.viewOctaveRange) * 12;

  // Map id→nota (O(1)) en vez de clip.notes.find() por cada nota seleccionada.
  const notesById = new Map(clip.notes.map((n) => [n.id, n]));

  pianoRollState.selectedNotes.forEach((noteId) => {
    const note = notesById.get(noteId);
    if (!note) return;
    // Guardar posición original si no existe
    if (note._dragOriginalStep === undefined) {
      // Con el sub-paso incluido: si no, arrastrar una nota la pegaba a la rejilla.
      note._dragOriginalStep = note.startStep + (Number(note.subStep) || 0);
      note._dragOriginalPitch = note.pitch;
    }

    // Clampa también por arriba (igual que moveNote): si no, una nota se arrastra
    // fuera del borde derecho del clip y persiste ahí.
    const newStep = Math.max(0, Math.min(clip.length - note.durationSteps, note._dragOriginalStep + deltaSteps));
    const newPitch = Math.max(0, Math.min(127, note._dragOriginalPitch + deltaPitch));

    applyFractionalStepToNote(
      note,
      pianoRollState.snapEnabled ? quantizeStep(newStep) : newStep,
      clip.length,
    );
    note.pitch = newPitch;

    if (gridElement) {
      const noteEl = gridElement.querySelector(`.piano-roll-note[data-note-id="${noteId}"]`);
      if (noteEl) {
        const rowFromTop = endNote - 1 - note.pitch;
        noteEl.style.left = `${(note.startStep + (Number(note.subStep) || 0)) * cellWidth}px`;
        noteEl.style.top = `${rowFromTop * cellHeight}px`;
      }
    }
  });
}

function handleNoteDragEnd(event) {
  if (!pianoRollState.dragging) return;

  const clip = getCurrentMidiClip();
  if (clip) {
    // Limpiar propiedades temporales
    clip.notes.forEach((note) => {
      delete note._dragOriginalStep;
      delete note._dragOriginalPitch;
      delete note._previewDuration;
    });
    notifyMidiClipMutation(clip, { render: false });
  }

  pianoRollState.dragging = false;
  pianoRollState.draggingNoteId = null;
  document.body.style.cursor = "";

  document.removeEventListener("mousemove", throttledNoteDragMove);
  document.removeEventListener("mouseup", handleNoteDragEnd);

  schedulePianoRollUiUpdate();
}

function handlePianoRollKeyboard(event) {
  if (!pianoRollState.visible) return;
  // Escuchaba en todo el documento: con el piano roll abierto, Retroceso o Ctrl+A en un campo de texto borraban o
  // seleccionaban notas, y Ctrl+C/Ctrl+V no copiaban ni pegaban texto en ninguna parte de la página.
  const objetivo = event.target;
  if (objetivo && (objetivo.isContentEditable || (objetivo.matches && objetivo.matches('input, textarea, select')))) return;

  // Ctrl/Cmd + A = Seleccionar todo
  if ((event.ctrlKey || event.metaKey) && event.key === "a") {
    event.preventDefault();
    selectAllNotes();
  }

  // Delete/Backspace = Eliminar selección
  if (event.key === "Delete" || event.key === "Backspace") {
    if (pianoRollState.selectedNotes.size > 0) {
      event.preventDefault();
      deleteSelectedNotes();
    }
  }

  // Ctrl/Cmd + C = Copiar
  const hayTextoSeleccionado = Boolean(window.getSelection && String(window.getSelection()).length);
  if ((event.ctrlKey || event.metaKey) && event.key === "c" && pianoRollState.selectedNotes.size > 0 && !hayTextoSeleccionado) {
    event.preventDefault();
    copySelectedNotes();
  }

  // Ctrl/Cmd + V = Pegar
  if ((event.ctrlKey || event.metaKey) && event.key === "v" && pianoRollState.clipboard.length > 0) {
    event.preventDefault();
    pasteNotes(0);
  }

  // Ctrl/Cmd + D = Duplicar
  if ((event.ctrlKey || event.metaKey) && event.key === "d") {
    event.preventDefault();
    duplicateSelectedNotes();
  }

  // Flechas para transponer (sin modificador) o redimensionar (con Shift)
  if (event.key === "ArrowUp" && pianoRollState.selectedNotes.size > 0) {
    event.preventDefault();
    if (event.shiftKey) {
      transposeSelectedNotes(12); // Octava arriba
    } else {
      transposeSelectedNotes(1); // Semitono arriba
    }
  }
  if (event.key === "ArrowDown" && pianoRollState.selectedNotes.size > 0) {
    event.preventDefault();
    if (event.shiftKey) {
      transposeSelectedNotes(-12); // Octava abajo
    } else {
      transposeSelectedNotes(-1); // Semitono abajo
    }
  }

  // Flechas izquierda/derecha para mover o redimensionar
  if (event.key === "ArrowLeft" && pianoRollState.selectedNotes.size > 0) {
    event.preventDefault();
    if (event.shiftKey) {
      // Shift+Left: acortar notas
      resizeSelectedNotes(-1);
    } else if (event.altKey || event.ctrlKey) {
      // Alt/Ctrl+Left: mover notas hacia la izquierda
      moveSelectedNotes(-1, 0);
    }
  }
  if (event.key === "ArrowRight" && pianoRollState.selectedNotes.size > 0) {
    event.preventDefault();
    if (event.shiftKey) {
      // Shift+Right: alargar notas
      resizeSelectedNotes(1);
    } else if (event.altKey || event.ctrlKey) {
      // Alt/Ctrl+Right: mover notas hacia la derecha
      moveSelectedNotes(1, 0);
    }
  }
}

function updatePianoRollUI() {
  if (!pianoRollState.visible && !document.getElementById("panelDrawer")?.classList.contains("open")) return;
  ensurePianoRollCurrentClip();
  fitPianoRollViewToCurrentClipIfNeeded();
  // Línea base del historial: sin ella, la primera edición del clip no tendría "antes"
  // que restaurar (solo se captura si el clip cambió, así que es una comparación de id).
  capturePianoRollUndoBaseline();
  applyPianoRollOrientationClass();
  renderPianoRollKeyboard();
  renderPianoRollGrid();
  renderPianoRollVelocityLane();
  updatePianoRollControls();
}

function renderPianoRollKeyboard() {
  const keyboardElement = document.getElementById("pianoRollKeyboard");
  if (!keyboardElement) return;
  const keyboardSignature = [
    pianoRollState.orientation,
    pianoRollState.viewOctaveStart,
    pianoRollState.viewOctaveRange,
    diatonicSessionState.enabled ? 1 : 0,
    diatonicSessionState.rootNote,
    diatonicSessionState.scale,
  ].join("|");
  if (keyboardSignature === pianoRollKeyboardRenderSignature && keyboardElement.childElementCount > 0) return;
  pianoRollKeyboardRenderSignature = keyboardSignature;

  keyboardElement.innerHTML = "";

  const startNote = pianoRollState.viewOctaveStart * 12;
  const endNote = (pianoRollState.viewOctaveStart + pianoRollState.viewOctaveRange) * 12;

  const isHorizontal = pianoRollState.orientation === "horizontal";
  const midiSequence = [];
  if (isHorizontal) {
    for (let midiNote = startNote; midiNote < endNote; midiNote++) midiSequence.push(midiNote);
  } else {
    for (let midiNote = endNote - 1; midiNote >= startNote; midiNote--) midiSequence.push(midiNote);
  }

  midiSequence.forEach((midiNote) => {
    const keyElement = document.createElement("div");
    const noteName = NOTE_NAMES[midiNote % 12];
    const octave = Math.floor(midiNote / 12) - 1;
    const isBlackKey = noteName.includes("#");

    keyElement.className = `piano-key ${isBlackKey ? "black" : "white"}`;
    keyElement.dataset.note = midiNote;

    // Marcar si está en la escala actual
    if (diatonicSessionState.enabled && isNoteInScale(midiNote, diatonicSessionState.rootNote, diatonicSessionState.scale)) {
      keyElement.classList.add("in-scale");
    }

    keyElement.innerHTML = `<span class="key-label">${noteName}${octave}</span>`;

    // Click para preescuchar la nota
    keyElement.addEventListener("mousedown", () => {
      previewNote(midiNote);
    });

    keyboardElement.appendChild(keyElement);
  });
}

function renderPianoRollGrid() {
  const gridElement = document.getElementById("pianoRollGrid");
  if (!gridElement) return;

  gridElement.innerHTML = "";

  const clip = getCurrentMidiClip();
  const clipLength = clip?.length || 16;

  const startNote = pianoRollState.viewOctaveStart * 12;
  const endNote = (pianoRollState.viewOctaveStart + pianoRollState.viewOctaveRange) * 12;
  const noteRange = endNote - startNote;

  const cellWidth = 20 * pianoRollState.zoomX;
  const cellHeight = 16 * pianoRollState.zoomY;

  gridElement.style.width = `${clipLength * cellWidth}px`;
  gridElement.style.height = `${noteRange * cellHeight}px`;
  gridElement.style.backgroundImage = [
    "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px)",
    "linear-gradient(to right, rgba(255,255,255,0.14) 1px, transparent 1px)",
  ].join(",");
  gridElement.style.backgroundSize = `${cellWidth}px 100%, ${cellWidth * 4}px 100%`;
  gridElement.style.backgroundRepeat = "repeat";
  gridElement.style.backgroundPosition = "0 0, 0 0";

  // Dibujar líneas de grid
  const rowsFragment = document.createDocumentFragment();
  for (let noteIndex = 0; noteIndex < noteRange; noteIndex++) {
    const midiNote = endNote - 1 - noteIndex;
    const rowElement = document.createElement("div");
    rowElement.className = "piano-roll-row";
    rowElement.style.height = `${cellHeight}px`;
    rowElement.dataset.note = midiNote;

    // Marcar filas en escala
    if (diatonicSessionState.enabled && isNoteInScale(midiNote, diatonicSessionState.rootNote, diatonicSessionState.scale)) {
      rowElement.classList.add("in-scale");
    }

    // Marcar teclas negras
    if (NOTE_NAMES[midiNote % 12].includes("#")) {
      rowElement.classList.add("black-key-row");
    }

    rowsFragment.appendChild(rowElement);
  }
  gridElement.appendChild(rowsFragment);

  // Renderizar notas
  if (clip) {
    const notesFragment = document.createDocumentFragment();
    // Determinar clase de instrumento para colorear notas
    const trackId = String(clip.trackId || "").toLowerCase();
    const clipInstrument = String(clip.instrument || state.channels?.[trackId]?.instrument || "").toLowerCase();
    const clipCategory = String(clip.instrumentCategory || "").toLowerCase();
    const instrumentHint = `${trackId} ${clipInstrument} ${clipCategory}`;
    let instrumentClass = "";
    if (/(drum|kick|snare|hihat|clap|perc|conga|bongo|tambourine|shaker)/.test(instrumentHint)) {
      instrumentClass = "instrument-drums";
    } else if (/(bass|sub|808)/.test(instrumentHint)) {
      instrumentClass = "instrument-bass";
    } else if (/(synth|lead|pad|saw|theremin|sawblade)/.test(instrumentHint)) {
      instrumentClass = "instrument-synth";
    } else if (/(piano|keys|keyboard|organ|rhodes)/.test(instrumentHint)) {
      instrumentClass = "instrument-piano";
    } else if (/(guitar|acoustic|electric)/.test(instrumentHint)) {
      instrumentClass = "instrument-guitar";
    } else if (/(string|violin|cello|viola|orchestr)/.test(instrumentHint)) {
      instrumentClass = "instrument-strings";
    } else if (/(brass|trumpet|horn|trombone|sax|flute|wind|clarinet|oboe)/.test(instrumentHint)) {
      instrumentClass = "instrument-brass";
    }

    clip.notes.forEach((note) => {
      if (note.pitch >= startNote && note.pitch < endNote) {
        const noteElement = document.createElement("div");
        noteElement.className = `piano-roll-note ${instrumentClass} ${pianoRollState.selectedNotes.has(note.id) ? "selected" : ""}`.trim();
        noteElement.dataset.noteId = note.id;

        const rowFromTop = endNote - 1 - note.pitch;
        // Pintar en la posición REAL de disparo (paso + sub-paso), no solo en la celda.
        const drawStep = note.startStep + (Number(note.subStep) || 0);
        noteElement.style.left = `${drawStep * cellWidth}px`;
        noteElement.style.top = `${rowFromTop * cellHeight}px`;
        noteElement.style.width = `${note.durationSteps * cellWidth - 2}px`;
        noteElement.style.height = `${cellHeight - 2}px`;

        // Color basado en velocity
        const velocityBrightness = 0.4 + (note.velocity / 127) * 0.6;
        noteElement.style.opacity = velocityBrightness;

        // ========== HANDLE DE RESIZE (borde derecho) ==========
        const resizeHandle = document.createElement("div");
        resizeHandle.className = "piano-roll-note-resize-handle";
        resizeHandle.style.cssText = `
          position: absolute;
          right: 0;
          top: 0;
          width: 6px;
          height: 100%;
          cursor: ew-resize;
          background: rgba(255,255,255,0.3);
          border-radius: 0 3px 3px 0;
        `;

        // Mousedown en handle: iniciar resize
        resizeHandle.addEventListener("mousedown", (event) => {
          event.stopPropagation();
          event.preventDefault();
          startNoteResize(note.id, event.clientX, note.durationSteps, cellWidth);
        });

        noteElement.appendChild(resizeHandle);

        // ========== EVENTOS DE NOTA ==========
        // Click: seleccionar o borrar
        noteElement.addEventListener("click", (event) => {
          event.stopPropagation();
          if (pianoRollState.tool === "eraser") {
            removeNote(note.id);
          } else {
            selectNote(note.id, event.shiftKey);
          }
        });

        // Doble click: editar velocity
        noteElement.addEventListener("dblclick", (event) => {
          event.stopPropagation();
          const newVelocity = prompt("Velocity (1-127):", note.velocity);
          if (newVelocity !== null) {
            setNoteVelocity(note.id, parseInt(newVelocity, 10) || 100);
          }
        });

        // Mousedown en nota: iniciar drag (mover)
        noteElement.addEventListener("mousedown", (event) => {
          // Ignorar si es en el handle de resize
          if (event.target.classList.contains("piano-roll-note-resize-handle")) return;
          if (pianoRollState.tool !== "select" && pianoRollState.tool !== "pencil") return;

          event.preventDefault();
          // Si la nota no está seleccionada, seleccionarla
          if (!pianoRollState.selectedNotes.has(note.id)) {
            selectNote(note.id, event.shiftKey);
          }
          startNoteDrag(note.id, event.clientX, event.clientY, note.startStep, note.pitch, cellWidth, cellHeight);
        });

        notesFragment.appendChild(noteElement);
      }
    });
    gridElement.appendChild(notesFragment);
  }

  // Evento click en grid para añadir notas (bind una sola vez)
  if (!gridElement.dataset.gridClickBound) {
    gridElement.addEventListener("click", handlePianoRollGridClick);
    gridElement.dataset.gridClickBound = "1";
  }
}

function handlePianoRollGridClick(event) {
  const gridElement = document.getElementById("pianoRollGrid");
  if (!gridElement) return;
  if (event.target !== gridElement && !event.target.classList.contains("piano-roll-row")) return;
  if (pianoRollState.tool !== "pencil") return;

  const clip = getCurrentMidiClip();
  const clipLength = clip?.length || 16;
  const startNote = pianoRollState.viewOctaveStart * 12;
  const endNote = (pianoRollState.viewOctaveStart + pianoRollState.viewOctaveRange) * 12;
  const cellWidth = 20 * pianoRollState.zoomX;
  const cellHeight = 16 * pianoRollState.zoomY;

  const rect = gridElement.getBoundingClientRect();
  const relativeX = event.clientX - rect.left;
  const relativeY = event.clientY - rect.top;

  const clickedStep = Math.floor(relativeX / cellWidth);
  const rowIndex = Math.floor(relativeY / cellHeight);
  const clickedPitch = endNote - 1 - rowIndex;

  if (clickedPitch >= startNote && clickedPitch < endNote && clickedStep >= 0 && clickedStep < clipLength) {
    addNote(clickedPitch, clickedStep, 1, 100);
  }
}

function renderPianoRollVelocityLane() {
  const velocityLaneElement = document.getElementById("pianoRollVelocityLane");
  if (!velocityLaneElement) return;

  velocityLaneElement.innerHTML = "";

  const clip = getCurrentMidiClip();
  if (!clip) return;

  const cellWidth = 20 * pianoRollState.zoomX;
  const maxHeight = 60;

  clip.notes.forEach((note) => {
    const barElement = document.createElement("div");
    barElement.className = `velocity-bar ${pianoRollState.selectedNotes.has(note.id) ? "selected" : ""}`;
    barElement.dataset.noteId = note.id;

    const barHeight = (note.velocity / 127) * maxHeight;
    barElement.style.left = `${(note.startStep + (Number(note.subStep) || 0)) * cellWidth}px`;
    barElement.style.width = `${cellWidth - 2}px`;
    barElement.style.height = `${barHeight}px`;
    barElement.style.bottom = "0";

    barElement.addEventListener("click", (event) => {
      selectNote(note.id, event.shiftKey);
    });

    velocityLaneElement.appendChild(barElement);
  });
}

function updatePianoRollControls() {
  // Actualizar botones de herramienta
  document.querySelectorAll(".piano-roll-tools .btn").forEach((btn) => btn.classList.remove("active"));
  document.getElementById(`prTool${pianoRollState.tool.charAt(0).toUpperCase() + pianoRollState.tool.slice(1)}`)?.classList.add("active");

  // Actualizar snap
  const snapToggle = document.getElementById("prSnapToggle");
  if (snapToggle) {
    snapToggle.textContent = pianoRollState.snapEnabled ? "Snap ON" : "Snap OFF";
    snapToggle.classList.toggle("active", pianoRollState.snapEnabled);
  }

  const zoomXLabel = document.getElementById("prZoomXLabel");
  if (zoomXLabel) zoomXLabel.textContent = `${Math.round((pianoRollState.zoomX || 1) * 100)}%`;
  const zoomYLabel = document.getElementById("prZoomYLabel");
  if (zoomYLabel) zoomYLabel.textContent = `${Math.round((pianoRollState.zoomY || 1) * 100)}%`;
  // Candado: refleja si el AutoDJ puede reescribir el clip abierto. Cerrado en cuanto
  // se toca una nota (lo sella notifyMidiClipMutation), y se puede soltar a mano.
  const manualLockBtn = document.getElementById("prManualLock");
  if (manualLockBtn) {
    const protegido = isMidiClipManuallyEdited(getCurrentMidiClip());
    manualLockBtn.textContent = protegido ? "🔒" : "🔓";
    manualLockBtn.classList.toggle("active", protegido);
    manualLockBtn.title = protegido
      ? "Protegido: el AutoDJ no reescribirá este clip (clic para liberarlo)"
      : "Proteger este clip de la reescritura del AutoDJ";
  }

  const octaveLabel = document.getElementById("prOctaveLabel");
  if (octaveLabel) octaveLabel.textContent = describePianoRollVisibleRange();
  const orientationBtn = document.getElementById("prOrientationToggle");
  if (orientationBtn) {
    orientationBtn.textContent = pianoRollState.orientation === "horizontal" ? "↕ Vertical" : "↔ Horizontal";
  }
}

function showPianoRollPanel() {
  if (typeof PanelDock !== "undefined" && typeof PanelDock.openPanel === "function") {
    const alreadyOpen = PanelDock.activePanel === "pianoroll"
      && PanelDock.drawer
      && PanelDock.drawer.classList.contains("open");
    PanelDock.openPanel("pianoroll", { forceReload: alreadyOpen });
    setTimeout(() => {
      if (typeof PanelDock.ensurePanelContent === "function") {
        PanelDock.ensurePanelContent("pianoroll");
      }
    }, 0);
    showToast("Piano Roll abierto", { severity: "info" });
    return;
  }

  const pianoRollPanel = document.getElementById("pianoRollPanel");
  if (pianoRollPanel) {
    pianoRollPanel.style.display = "flex";
    pianoRollPanel.classList.add("visible");
    showToast("Piano Roll abierto", { severity: "info" });
  }
}

function hidePianoRollPanel() {
  if (typeof PanelDock !== "undefined"
      && PanelDock.activePanel === "pianoroll"
      && typeof PanelDock.closeDrawer === "function") {
    PanelDock.closeDrawer();
    return;
  }
  const pianoRollPanel = document.getElementById("pianoRollPanel");
  if (pianoRollPanel) {
    pianoRollPanel.style.display = "none";
    pianoRollPanel.classList.remove("visible");
  }
}

function previewNote(midiNote, instrumentId = null) {
  ensurePianoPreviewAudioReady();
  if (!audioCtx) return;

  // Determinar el instrumento a usar
  const clip = getCurrentMidiClip();
  const clipInstrument = String(clip?.instrument || "").trim();
  const trackId = clip?.trackId || pianoRollState?.editingTrackId || "lead";
  const trackInstrument = String(state.channels?.[trackId]?.instrument || "").trim();
  const finalInstrument = instrumentId || clipInstrument || trackInstrument || "piano";

  const playTime = audioCtx.currentTime + 0.01;
  const velocity = 0.8;
  const duration = 0.4;

  // Usar triggerInstrumentOneShotAt para reproducir la nota
  if (typeof triggerInstrumentOneShotAt === "function") {
    triggerInstrumentOneShotAt(midiNote, playTime, duration, velocity, {
      stable: true,
      instrumentId: finalInstrument,
      trackId: trackId,
      isPreview: true
    });
  }
}

function ensurePianoPreviewAudioReady() {
  warmupAudioFromUserGesture();
  if (!audioCtx) return false;
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  // Si venimos de Stop, evitar que el hard-mute bloquee la preescucha.
  transportHardMuted = false;
  ensureKeyboardAudibleRouting();
  applyMasterPanelOutputState({ transportActive: true, timeConstant: 0.02 });
  return true;
}

function previewPianoRollSelection() {
  if (!ensurePianoPreviewAudioReady()) return;
  const clip = getCurrentMidiClip();
  if (!clip) {
    previewNote(getTrackBaseNote("lead"));
    return;
  }

  const selected = clip.notes.filter((note) => pianoRollState.selectedNotes.has(note.id));
  const notes = selected.length > 0
    ? selected
    : (clip.notes.length > 0 ? [clip.notes[0]] : []);

  if (!notes.length) {
    previewNote(getTrackBaseNote(String(clip.trackId || "lead")));
    return;
  }

  // Determinar el instrumento del clip o track
  const clipInstrument = String(clip.instrument || "").trim();
  const trackId = clip.trackId || "lead";
  const trackInstrument = String(state.channels?.[trackId]?.instrument || "").trim();
  const finalInstrument = clipInstrument || trackInstrument || "piano";

  const now = audioCtx?.currentTime || 0;
  notes.slice(0, 6).forEach((note, idx) => {
    const midi = Math.max(0, Math.min(127, Math.round(Number(note.pitch) || 60)));
    const velocity = Math.max(0.1, Math.min(1, (Number(note.velocity) || 100) / 127));
    const durationSec = Math.max(0.12, Math.min(1.2, (Number(note.durationSteps) || 1) * stepDuration()));
    const playTime = now + idx * 0.015;

    if (typeof triggerInstrumentOneShotAt === "function") {
      triggerInstrumentOneShotAt(midi, playTime, durationSec, velocity, {
        stable: true,
        instrumentId: finalInstrument,
        trackId: trackId,
        isPreview: true
      });
    }
  });
}

// ============================================================================
// === FIN PIANO ROLL ===
// ============================================================================

  // ============================================================================
  // === ALIAS/WRAPPERS para compatibilidad ===
  // ============================================================================

  // Alias para funciones de notas
  function addNoteToClip(pitch, startStep, durationSteps, velocity) {
    return addNote(pitch, startStep, durationSteps, velocity);
  }

  function removeNoteFromClip(noteId) {
    return removeNote(noteId);
  }

  function updateNoteVelocity(noteId, velocity) {
    return setNoteVelocity(noteId, velocity);
  }

  // showPianoRollPanel (PanelDock) y setPianoRollZoom (zoom X/Y independiente) reales
  // definidos ARRIBA. Los stubs legacy que vivían aquí (DOM directo a #pianoRollPanel y
  // zoom único) los pisaban por hoisting → ruta vieja en vez de PanelDock. Eliminados.

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  // Constantes
  window.PIANO_ROLL_STORAGE_KEY = PIANO_ROLL_STORAGE_KEY;
  window.PIANO_ROLL_DEFAULT_OCTAVES = PIANO_ROLL_DEFAULT_OCTAVES;
  window.PIANO_ROLL_MIN_NOTE = PIANO_ROLL_MIN_NOTE;
  window.PIANO_ROLL_MAX_NOTE = PIANO_ROLL_MAX_NOTE;
  window.PIANO_ROLL_QUANTIZE_OPTIONS = PIANO_ROLL_QUANTIZE_OPTIONS;
  window.PIANO_ROLL_TOOLS = PIANO_ROLL_TOOLS;
  
  // Estado
  window.pianoRollState = pianoRollState;
  
  // Funciones principales
  window.openPianoRoll = openPianoRoll;
  window.closePianoRoll = closePianoRoll;
  window.showPianoRollPanel = showPianoRollPanel;
  
  // Funciones de notas
  window.addNoteToClip = addNoteToClip;
  window.removeNoteFromClip = removeNoteFromClip;
  window.updateNoteVelocity = updateNoteVelocity;
  window.copySelectedNotes = copySelectedNotes;
  window.pasteNotes = pasteNotes;
  
  // OPERACIONES DE EDICIÓN. Faltaban TODAS (2026-08-17): este fichero es un IIFE, así que
  // sus funciones no son globales, y src/ui/piano-roll-controls.js las invoca por nombre
  // suelto tras un `typeof X === 'function'` que daba false → los botones Transponer ↑/↓,
  // Cuantizar (Q), Humanizar (H), Duplicar (D), Eliminar (🗑️) y Preview (▶) no hacían NADA
  // y el fallo era mudo (el guard se los tragaba, sin error en consola).
  window.getCurrentMidiClip = getCurrentMidiClip;
  window.setCurrentClip = setCurrentClip;
  window.addNote = addNote;
  window.removeNote = removeNote;
  window.moveNote = moveNote;
  window.resizeNote = resizeNote;
  window.setNoteVelocity = setNoteVelocity;
  window.selectNote = selectNote;
  window.deselectNote = deselectNote;
  window.selectAllNotes = selectAllNotes;
  window.deselectAllNotes = deselectAllNotes;
  window.deleteSelectedNotes = deleteSelectedNotes;
  window.transposeSelectedNotes = transposeSelectedNotes;
  window.quantizeSelectedNotes = quantizeSelectedNotes;
  window.humanizeSelectedNotes = humanizeSelectedNotes;
  window.duplicateSelectedNotes = duplicateSelectedNotes;
  window.moveSelectedNotes = moveSelectedNotes;
  window.resizeSelectedNotes = resizeSelectedNotes;
  window.previewNote = previewNote;
  window.previewPianoRollSelection = previewPianoRollSelection;

  // Funciones de cuantización y herramientas
  window.quantizeStep = quantizeStep;
  window.setQuantization = setQuantization;
  window.setTool = setTool;
  window.setPianoRollZoom = setPianoRollZoom;

  // Ventana vertical visible (el render recorta por pitch: sin esto, las notas
  // fuera de la octava mostrada son invisibles y no hay forma de alcanzarlas)
  window.fitPianoRollViewToClipNotes = fitPianoRollViewToClipNotes;
  window.refitPianoRollViewToCurrentClip = refitPianoRollViewToCurrentClip;
  window.shiftPianoRollViewOctave = shiftPianoRollViewOctave;
  window.describePianoRollVisibleRange = describePianoRollVisibleRange;

  // Sello de edición manual (lo LEE src/autodj/refresh-managed-clip-midi.js para no
  // pisar las notas que el usuario ha editado)
  window.stampManualEditOnMidiClip = stampManualEditOnMidiClip;
  window.isMidiClipManuallyEdited = isMidiClipManuallyEdited;
  window.releaseManualEditOnMidiClip = releaseManualEditOnMidiClip;
  window.toggleManualEditLockOnCurrentClip = toggleManualEditLockOnCurrentClip;

  // Historial de notas y poda del almacenamiento
  window.capturePianoRollUndoBaseline = capturePianoRollUndoBaseline;
  window.prunePianoRollOrphansAtStartup = prunePianoRollOrphansAtStartup;
  window.applyFractionalStepToNote = applyFractionalStepToNote;
  
  // Funciones de renderizado
  window.renderPianoRollPanel = renderPianoRollPanel;
  window.renderPianoRollGrid = renderPianoRollGrid;
  window.renderPianoRollKeyboard = renderPianoRollKeyboard;
  window.renderPianoRollVelocityLane = renderPianoRollVelocityLane;
  window.updatePianoRollUI = updatePianoRollUI;
  // FALTABAN (2026-08-17): piano-roll-controls.js las llama desde FUERA de este IIFE tras
  // un `typeof X === 'function'`, que sin export da false y el click no hace NADA, sin
  // error en consola. Consecuencias medidas: el botón Snap cambiaba el comportamiento pero
  // no su estado visual, y los selectores de Escala/Tónica no repintaban la rejilla
  // diatónica. Misma familia que los 6 botones de edición ya rescatados.
  window.updatePianoRollControls = updatePianoRollControls;
  window.schedulePianoRollUiUpdate = schedulePianoRollUiUpdate;
  
  // Funciones de persistencia
  window.savePianoRollToStorage = savePianoRollToStorage;
  window.savePianoRollToStorageNow = savePianoRollToStorageNow;
  window.flushPianoRollSave = flushPianoRollSave;
  window.loadPianoRollFromStorage = loadPianoRollFromStorage;
  
  // Funciones de interacción
  window.setupPianoRollEvents = setupPianoRollEvents;
  window.handlePianoRollGridClick = handlePianoRollGridClick;
  window.handlePianoRollKeyboard = handlePianoRollKeyboard;
  window.togglePianoRollOrientation = togglePianoRollOrientation;

  // Inicialización
  window.initPianoRoll = initPianoRoll;

  // Funciones de MIDI Clips
  window.midiClips = midiClips;
  window.getMidiClip = getMidiClip;
  window.hasMidiClip = hasMidiClip;
  window.upsertMidiClip = upsertMidiClip;
  window.removeMidiClip = removeMidiClip;
  window.replaceMidiClips = replaceMidiClips;
  window.createMidiClip = createMidiClip;
  window.createMidiNote = createMidiNote;
  window.diagnoseMidiClipReferences = diagnoseMidiClipReferences;
  window.repairMidiClipReferences = repairMidiClipReferences;
  window.ensureMidiClipFromArrangementClip = ensureMidiClipFromArrangementClip;
  window.getBestPatternDataForArrangementClip = getBestPatternDataForArrangementClip;
  window.normalizeMidiClipNotePositionsInClip = normalizeMidiClipNotePositionsInClip;
  window.resolveBestPianoRollClipId = resolveBestPianoRollClipId;

  console.log('[PianoRoll] Subsistema cargado (48+ funciones/estados exportados)');

})();
