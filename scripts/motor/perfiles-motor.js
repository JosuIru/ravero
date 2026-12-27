'use strict';
/**
 * LOS PERFILES DEL MOTOR — qué scripts del manifest van al bundle de la librería (2026-10-15).
 *
 * Viven aquí y no dentro de build-motor.js porque los leen DOS: el build y el guardián
 * check:motorpuro. El guardián tenía su copia de las carpetas y no de los archivos: en un árbol
 * sin dist/ (un worktree recién creado) contaba como motor setenta archivos que el build deja
 * fuera y daba cien acoplamientos «nuevos» que no lo eran. Una sola lista, dos lectores.
 */
// Carpetas FUERA del motor. Empieza conservador (solo lo que es a todas luces pantalla);
// la vara dirá si se puede quitar más. El orden relativo de lo que queda no se toca.
const PERFILES = {
  motor: {
    // src/mando/ (2026-09-29): el mando móvil dirige la app en vivo y solo se carga con ?mando=; el
    // compositor no lo lee. Dentro del perfil ponía check:motorpuro en rojo (document, audio, reloj).
    excluirCarpetas: ['src/ui/', 'src/visualizer/', 'src/debug/', 'src/midi/', 'src/persistence/', 'src/ai/', 'src/mando/', 'src/sesion/'],   // sesion: la capa del oyente (cuaderno, timón, guion), no compone; el motor la consulta con window.X?.() y sin ella compone igual
    // Archivos que no componen (2026-09-16, bajar check:motorpuro): deshacer, packs, biblioteca
    // de loops, grabación, plantillas, recuperación, telemetría. Cada tanda se valida con
    // `check:motor --completa --contra-app`: si la huella no cambia, no componían.
    excluirArchivos: [
      'src/subsystems/undo-redo-subsystem.js', 'src/subsystems/producer-packs-subsystem.js',
      'src/subsystems/loop-library-subsystem.js', 'src/subsystems/audio-recording-subsystem.js',
      'src/core/template-manager.js', 'src/arrangement/arrangement-templates.js',
      'src/core/ai-music-creator.js', 'src/core/recovery-manager.js',
      'src/core/flush-performance-telemetry-buffer.js', 'src/core/init-performance-monitor.js',
      // La VIDA de palimpsesto (2026-09-17): vive en tiempo real —el diario apunta la hora de cada día y la
      // vida muere tras 20 min de silencio— y guarda sus vidas en localStorage. Es de la ESCUCHA en directo,
      // no de la librería determinista: en el bundle palimpsesto compone sin vida (sus enganches tienen guarda).
      'src/autocomposer/vida-de-palimpsesto.js',
      // El REGISTRO DE EMISIÓN del hilo musical (2026-09-26): apunta la hora de cada canción en el local y la
      // guarda en localStorage. Es de la radio sonando en un bar, no del compositor; nadie del motor lo llama.
      'src/export/registro-de-emision.js',
      // Tanda 2 (2026-09-17): paneles y modales del arrangement, pedalera, amplificador, sintes
      // vintage, GarageBand, edición de audio, grabación, importación, diagnóstico, depuración,
      // control remoto, websocket, tooltips y vista de sesión.
      'src/subsystems/arrangement/context-menu.js', 'src/subsystems/arrangement/keyboard-shortcuts.js',
      'src/subsystems/arrangement/modal-audio.js', 'src/subsystems/arrangement/modal-effects.js',
      'src/subsystems/arrangement/modal-instruments.js', 'src/subsystems/arrangement/clip-resize.js',
      'src/subsystems/arrangement/clips-editing.js', 'src/subsystems/arrangement/markers.js',
      'src/subsystems/arrangement/ui-tracks.js', 'src/subsystems/arrangement/panel-setup.js',
      'src/subsystems/arrangement/song-presets.js', 'src/subsystems/arrangement/audio-import.js',
      'src/subsystems/amp-designer-subsystem.js', 'src/subsystems/pedalboard-subsystem.js',
      // garageband-features-subsystem.js SE QUEDA: define configureArpeggiatorForGenre,
      // configureHihatForGenre y applyBandGenreProfiles, que el compositor usa (jazz componía
      // 13 notas de más sin él). Lógica del compositor en un subsistema de "funciones GarageBand":
      // candidato a mudarse a src/autocomposer en la fase B.
      'src/subsystems/vintage-synths-subsystem.js',
      'src/subsystems/smart-instruments-subsystem.js', 'src/subsystems/studio-features-subsystem.js',
      'src/subsystems/audio-editing-subsystem.js', 'src/subsystems/beat-sequencer-subsystem.js',
      // i18n-tooltips.js se queda: legacy-systems llama a tUi() a pelo en un sitio y con guarda en otro (la
      // heurística de stubs es por archivo). Es una tabla de textos; no compone.
      'src/core/init-session-view.js', 'src/core/init-stem-separator.js',
      'src/core/init-template-manager-system.js', 'src/core/tauri-remote-control.js',
      'src/core/connect-live-websocket.js', 'src/core/capture-song-snippet.js',
      'src/core/play-imported-song.js', 'src/core/stop-imported-song.js', 'src/core/audio-file-handler.js',
      'src/core/toggle-recording.js', 'src/core/setup-history-tracking.js',
      'src/core/refresh-performance-monitor.js', 'src/core/refresh-risk-snapshot-status.js',
      'src/core/refresh-runtime-debug.js', 'src/core/runtime-debug.js', 'src/core/debug-utils.js',
      'src/core/quick-audio-diagnostic.js', 'src/core/finish-quick-audio-diagnostic.js',
      'src/core/update-quick-audio-diag-status.js', 'src/core/update-live-control-status.js',
      'src/core/apply-live-control.js', 'src/core/attach-live-sync-dom-mirroring.js',
      'src/core/execute-shortcut-command.js', 'src/sequencer/session-view.js',
    ],
    // Tablas de DATOS que viven en carpetas de interfaz pero las lee el motor en tiempo de carga
    // (DRUM_PRESETS / DRUM_PARAMS_LIST en ui-config.js: app.js muere sin ellas). Un stub no vale
    // para datos; el archivo entra. Candidato a mudarse a src/config/ en la fase B.
    incluirArchivos: ['src/ui/ui-config.js'],
  },
};

/** Rutas del manifest (sin comentarios ni prefijo module:) que entran en el perfil. */
function rutasDelPerfil(perfil, manifest, mantener = new Set()) {
  const todos = manifest.filter((entrada) => entrada && !entrada.startsWith('//')).map((e) => e.replace(/^module:/, ''));
  return todos.filter((ruta) => (perfil.incluirArchivos || []).includes(ruta) || mantener.has(ruta)
    || (!perfil.excluirCarpetas.some((c) => ruta.startsWith(c)) && !perfil.excluirArchivos.includes(ruta)));
}

module.exports = { PERFILES, rutasDelPerfil };
