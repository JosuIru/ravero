/**
 * Control remoto vía TAURI (para Claude Code y terminal) — desmontaje de app.js.
 *
 * Solo se activa dentro del runtime Tauri (window.__TAURI__); en navegador es un
 * no-op en tiempo de carga. Las referencias del handler (state, TRACKS, STEPS,
 * setElementValue, applyAutoComposerGenreImmediate…) son globals de runtime que
 * resuelven en tiempo de LLAMADA, cuando app.js ya cargó.
 */
(function initTauriRemoteControl() {
  // Solo activar si estamos en Tauri
  if (typeof window.__TAURI__ === "undefined") return;

  const { listen } = window.__TAURI__.event;
  const { invoke } = window.__TAURI__.core;

  devLog("ControlRemoto"," Inicializando control por terminal...");

  // Handler de comandos
  async function handleControlCommand(event) {
    const data = event.payload;
    const cmd = data?.cmd;
    const args = data?.args || {};
    let response = { status: "ok", cmd };

    try {
      switch (cmd) {
        // Transporte
        case "play":
          document.getElementById("playBtn")?.click();
          response.playing = true;
          break;
        case "stop":
          document.getElementById("stopBtn")?.click();
          response.playing = false;
          break;
        case "pause":
          if (state.playing) document.getElementById("stopBtn")?.click();
          response.playing = false;
          break;

        // BPM
        case "bpm":
          const bpmValue = Math.max(60, Math.min(200, Number(args.value) || 120));
          state.bpm = bpmValue;
          setElementValue("bpm", bpmValue);
          response.bpm = bpmValue;
          break;

        // Género
        case "genre":
          // FIX: antes llamaba a setAutoComposerGenre (inexistente → el comando no hacía NADA,
          // ni asignaba state). El setter real es applyAutoComposerGenreImmediate; replicamos la
          // ruta UI viva (asignar state + aplicar con transición suave).
          if (args.value && typeof window.setAutoComposerGenre === "function") {
            // Setter canónico (auditoría 2026-07-08): antes escribía el género sin
            // tocar lock/pending → podía revertirse en la siguiente rotación.
            window.setAutoComposerGenre(args.value, { apply: "smooth" });
            response.genre = args.value;
          }
          break;

        // Auto DJ
        case "autoDj":
          if (args.enabled !== undefined) {
            state.autoComposerEnabled = Boolean(args.enabled);
            const autoComposerEnabledCheckbox = document.getElementById("autoComposerEnabled");
            if (autoComposerEnabledCheckbox) autoComposerEnabledCheckbox.checked = state.autoComposerEnabled;
            if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
          }
          response.autoDjEnabled = state.autoComposerEnabled;
          break;

        // Intensidad
        case "intensity":
          const intensityValue = Math.max(0, Math.min(1, Number.isFinite(Number(args.value)) ? Number(args.value) : 0.5));
          state.autoComposerIntensity = intensityValue;
          const intensitySlider = document.getElementById("autoComposerIntensity");
          if (intensitySlider) intensitySlider.value = intensityValue;
          response.intensity = intensityValue;
          break;

        // Chaos
        case "chaos":
          const chaosValue = Math.max(0, Math.min(1, Number.isFinite(Number(args.value)) ? Number(args.value) : 0.3));
          state.performanceChaos = chaosValue;
          response.chaos = chaosValue;
          break;

        // Mutate
        case "mutate":
          if (typeof mutatePatterns === "function") mutatePatterns();
          response.mutated = true;
          break;

        // Fill
        case "fill":
          if (typeof fillPatterns === "function") fillPatterns({ manual: true });
          response.filled = true;
          break;

        // Randomize
        case "randomize":
          TRACKS.forEach(track => {
            if (!state.lockedTracks?.has(track)) {
              for (let i = 0; i < STEPS; i++) {
                state.patterns[track][i] = Math.random() > 0.65 ? 1 : 0;
              }
            }
          });
          if (typeof requestStepGridVisualRefresh === "function") requestStepGridVisualRefresh();
          response.randomized = true;
          break;

        // Clear
        case "clear":
          TRACKS.forEach(track => {
            if (!state.lockedTracks?.has(track)) {
              for (let i = 0; i < STEPS; i++) state.patterns[track][i] = 0;
            }
          });
          if (typeof requestStepGridVisualRefresh === "function") requestStepGridVisualRefresh();
          response.cleared = true;
          break;

        // Mute/Unmute
        case "mute":
          if (args.track && TRACKS.includes(args.track)) {
            state.muted[args.track] = true;
            response.muted = args.track;
          }
          break;
        case "unmute":
          if (args.track && TRACKS.includes(args.track)) {
            state.muted[args.track] = false;
            response.unmuted = args.track;
          }
          break;

        // Solo/Unsolo
        case "solo":
          if (args.track && TRACKS.includes(args.track)) {
            state.soloed[args.track] = true;
            response.soloed = args.track;
          }
          break;
        case "unsolo":
          if (args.track && TRACKS.includes(args.track)) {
            state.soloed[args.track] = false;
            response.unsoloed = args.track;
          }
          break;

        // Volume
        case "volume":
          const volValue = Math.max(0, Math.min(1, Number.isFinite(Number(args.value)) ? Number(args.value) : 0.8));
          const masterVol = document.getElementById("masterVol");
          if (masterVol) {
            masterVol.value = volValue;
            masterVol.dispatchEvent(new Event("input"));
          }
          response.volume = volValue;
          break;

        // Preset de instrumento
        case "preset":
          if (args.name) {
            const presetSelect = document.getElementById("instrumentSelect");
            if (presetSelect) {
              presetSelect.value = args.name;
              presetSelect.dispatchEvent(new Event("change"));
            }
            response.preset = args.name;
          }
          break;

        // Escala
        case "scale":
          if (args.value) {
            setAutoComposerScale(args.value);
            response.scale = args.value;
          }
          break;

        // Reverb
        case "reverb":
          const reverbValue = Math.max(0, Math.min(1, Number.isFinite(Number(args.value)) ? Number(args.value) : 0.3));
          const reverbSlider = document.getElementById("returnReverbLevel");
          if (reverbSlider) {
            reverbSlider.value = reverbValue;
            reverbSlider.dispatchEvent(new Event("input"));
          }
          response.reverb = reverbValue;
          break;

        // Delay
        case "delay":
          const delayValue = Math.max(0, Math.min(1, Number.isFinite(Number(args.value)) ? Number(args.value) : 0.2));
          const delaySlider = document.getElementById("returnDelayLevel");
          if (delaySlider) {
            delaySlider.value = delayValue;
            delaySlider.dispatchEvent(new Event("input"));
          }
          response.delay = delayValue;
          break;

        // Drive
        case "drive":
          const driveValue = Math.max(0, Math.min(30, Number.isFinite(Number(args.value)) ? Number(args.value) : 10));
          const driveSlider = document.getElementById("drive");
          if (driveSlider) {
            driveSlider.value = driveValue;
            driveSlider.dispatchEvent(new Event("input"));
          }
          response.drive = driveValue;
          break;

        // Swing
        case "swing":
          const swingValue = Math.max(0, Math.min(1, Number.isFinite(Number(args.value)) ? Number(args.value) : 0.1));
          state.swing = swingValue;
          const swingSlider = document.getElementById("swing");
          if (swingSlider) swingSlider.value = swingValue;
          response.swing = swingValue;
          break;

        // Set Pattern
        case "setPattern":
          if (args.track && TRACKS.includes(args.track) && Array.isArray(args.pattern)) {
            const pattern = args.pattern.slice(0, STEPS).map(v => v ? 1 : 0);
            while (pattern.length < STEPS) pattern.push(0);
            state.patterns[args.track] = pattern;
            if (typeof requestStepGridVisualRefresh === "function") requestStepGridVisualRefresh();
            response.track = args.track;
            response.pattern = pattern;
          }
          break;

        // SECURITY: Comando eval deshabilitado por seguridad
        // Permite ejecución de código arbitrario - usar solo en desarrollo
        case "eval":
          response = {
            status: "error",
            error: "eval command disabled for security reasons. Use getState instead."
          };
          break;

        // Get State
        case "getState":
          response = {
            status: "ok",
            state: {
              playing: state.playing,
              bpm: state.bpm,
              genre: state.autoComposerGenre,
              autoDjEnabled: state.autoComposerEnabled,
              intensity: state.autoComposerIntensity,
              chaos: state.performanceChaos,
              scale: state.autoComposerScale,
              swing: state.swing,
              humanize: state.humanize,
              sidechain: state.sidechain,
              instrumentPreset: state.instrumentPreset,
              muted: { ...state.muted },
              soloed: { ...state.soloed },
              step: state.step,
              patterns: { ...state.patterns },
            }
          };
          break;

        default:
          response = { status: "error", error: `Unknown command: ${cmd}` };
      }
    } catch (error) {
      response = { status: "error", error: error.message };
    }

    // Enviar respuesta a Rust
    try {
      await invoke("control_response", { response: JSON.stringify(response) });
    } catch (e) {
      console.error("[Control Remoto] Error enviando respuesta:", e);
    }
  }

  // Escuchar comandos de Tauri
  listen("control-command", handleControlCommand).then(() => {
    devLog("ControlRemoto"," ✓ Escuchando comandos en puerto 19847");
    devLog("ControlRemoto"," Usa: curl http://127.0.0.1:19847/help");
  }).catch(err => {
    console.error("[Control Remoto] Error al iniciar listener:", err);
  });

  // Exponer funciones para debug
  window.remoteControl = {
    sendCommand: async (cmd, args = {}) => {
      handleControlCommand({ payload: { cmd, args } });
    },
    help: () => {
      console.log("Comandos disponibles:");
      console.log("  play, stop, pause");
      console.log("  bpm {value: 120}");
      console.log("  genre {value: 'techno'}");
      console.log("  autoDj {enabled: true}");
      console.log("  intensity {value: 0.5}");
      console.log("  chaos {value: 0.3}");
      console.log("  mutate, fill, randomize, clear");
      console.log("  mute/unmute {track: 'kick'}");
      console.log("  solo/unsolo {track: 'kick'}");
      console.log("  volume {value: 0.8}");
      console.log("  preset {name: 'lead'}");
      console.log("  scale {value: 'minor'}");
      console.log("  reverb/delay {value: 0.3}");
      console.log("  drive {value: 10}");
      console.log("  swing {value: 0.1}");
      console.log("  setPattern {track: 'kick', pattern: [1,0,0,0,...]}");
      console.log("  getState");
    }
  };
})();
