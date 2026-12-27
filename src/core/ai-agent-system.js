/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                  NEON GRID MIXER - AI Agent System                        ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema de control por comandos de voz/texto con agentes IA autónomos.  ║
 * ║  Reconoce intenciones del usuario y ejecuta acciones en la mezcla.       ║
 * ║  Extraído de SISTEMA 6 (app.js) para modularización.                     ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
(function() {
    'use strict';

    // ============================================
    // CONSTANTES Y VARIABLES DE ESTADO
    // ============================================

    let aiAgentIntervalId = null; // ID del timer (TimerRegistry si disponible)
    let aiAgentLastActionTime = 0;

    // Referencia a TimerRegistry si está disponible
    const getTimerRegistry = () => typeof TimerRegistry !== 'undefined' ? TimerRegistry : null;

    // ============================================
    // AI AGENT SYSTEM
    // ============================================

    const AIAgentSystem = {
      agents: {
        composer: {
          name: "Compositor",
          description: "Genera patrones y melodías",
          actions: ["generatePattern", "generateBass", "setProgression", "setScale"]
        },
        mixer: {
          name: "Mezclador",
          description: "Ajusta niveles y EQ",
          actions: ["setVolume", "setPan", "setEQ", "setEffects"]
        },
        performer: {
          name: "Performer",
          description: "Controla evolución en tiempo real",
          actions: ["triggerFill", "mutatePattern", "transitionScene", "adjustIntensity"]
        },
        soundDesigner: {
          name: "Diseñador Sonoro",
          description: "Modifica timbres",
          actions: ["setPreset", "adjustSynth", "applySonify"]
        }
      },

      intentPatterns: [
        { pattern: /más\s*(intenso|fuerte|energía|power)/i, action: "adjustIntensity", params: { delta: 0.2 } },
        { pattern: /menos\s*(intenso|fuerte|energía)/i, action: "adjustIntensity", params: { delta: -0.2 } },
        { pattern: /(cambio|transición|siguiente)/i, action: "transitionScene", params: {} },
        { pattern: /(genera|crea)\s*(bass|bajo)/i, action: "generateBass", params: {} },
        { pattern: /(genera|crea)\s*(kick|bombo)/i, action: "generatePattern", params: { track: "kick" } },
        { pattern: /(genera|crea)\s*(snare|caja)/i, action: "generatePattern", params: { track: "snare" } },
        { pattern: /(genera|crea)\s*(hihat|charles)/i, action: "generatePattern", params: { track: "hihat" } },
        { pattern: /(oscuro|dark|tenebroso)/i, action: "setMood", params: { mood: "dark" } },
        { pattern: /(brillante|bright|alegre)/i, action: "setMood", params: { mood: "bright" } },
        { pattern: /(fill|redoble|golpe)/i, action: "triggerFill", params: {} },
        { pattern: /(mutate|varia|cambia\s*patrones)/i, action: "mutatePatterns", params: {} },
        { pattern: /(calma|tranquilo|suave)/i, action: "setMood", params: { mood: "calm" } },
        { pattern: /(random|aleatorio)/i, action: "randomize", params: {} },
        { pattern: /escala\s*(mayor|major)/i, action: "setScale", params: { scale: "major" } },
        { pattern: /escala\s*(menor|minor)/i, action: "setScale", params: { scale: "minor" } },
        { pattern: /escala\s*(dorian|dórica)/i, action: "setScale", params: { scale: "dorian" } },
        { pattern: /escala\s*(phrygian|frigia)/i, action: "setScale", params: { scale: "phrygian" } },
        { pattern: /tonalidad\s*([A-G]#?b?)/i, action: "setKey", params: {} },
        // Style presets por voz
        { pattern: /(techno\s*industrial|industrial)/i, action: "applyStylePreset", params: { preset: "technoIndustrial" } },
        { pattern: /(techno\s*minimal|minimal)/i, action: "applyStylePreset", params: { preset: "technoMinimal" } },
        { pattern: /(berghain)/i, action: "applyStylePreset", params: { preset: "technoBerghain" } },
        { pattern: /(deep\s*house)/i, action: "applyStylePreset", params: { preset: "deepHouse" } },
        { pattern: /(disco|nu-disco)/i, action: "applyStylePreset", params: { preset: "disco" } },
        { pattern: /(acid\s*house|acid)/i, action: "applyStylePreset", params: { preset: "acidHouse" } },
        { pattern: /(ambient\s*drone|drone)/i, action: "applyStylePreset", params: { preset: "ambientDrone" } },
        { pattern: /(dark\s*ambient)/i, action: "applyStylePreset", params: { preset: "darkAmbient" } },
        { pattern: /(uplifting\s*trance|uplifting)/i, action: "applyStylePreset", params: { preset: "upliftingTrance" } },
        { pattern: /(psy\s*trance|psytrance)/i, action: "applyStylePreset", params: { preset: "psyTrance" } },
        { pattern: /(dark\s*psy)/i, action: "applyStylePreset", params: { preset: "darkPsy" } },
        { pattern: /(progressive\s*trance)/i, action: "applyStylePreset", params: { preset: "progressiveTrance" } }
      ],

      parseIntent(message) {
        const lowMsg = message.toLowerCase().trim();

        for (const pattern of this.intentPatterns) {
          const match = lowMsg.match(pattern.pattern);
          if (match) {
            const params = { ...pattern.params };

            // Extraer parámetros dinámicos
            if (pattern.action === "setKey" && match[1]) {
              params.key = match[1].toUpperCase();
            }

            return {
              action: pattern.action,
              params,
              confidence: 0.8
            };
          }
        }

        return { action: null, params: {}, confidence: 0 };
      },

      async executeAction(intent) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const { action, params } = intent;
        let message = "";

        switch (action) {
          case "adjustIntensity":
            const newIntensity = Math.max(0, Math.min(1,
              (globalState.autoComposerIntensity || 0.5) + (params.delta || 0.1)
            ));
            if (typeof state !== 'undefined') {
              state.autoComposerIntensity = newIntensity;
            }
            const intensityEl = document.getElementById("autoComposerIntensity");
            if (intensityEl) intensityEl.value = newIntensity;
            message = `Intensidad: ${Math.round(newIntensity * 100)}%`;
            break;

          case "transitionScene":
            const scenes = ["A", "B", "C"];
            const currentIndex = scenes.indexOf(globalState.currentScene || "A");
            const nextScene = scenes[(currentIndex + 1) % scenes.length];
            if (typeof loadScene === "function") loadScene(nextScene);
            message = `Transición a escena ${nextScene}`;
            break;

          case "generateBass":
            if (typeof HarmonyEngine !== 'undefined') {
              HarmonyEngine.applyBassLineToPattern();
            }
            message = "Bass line generada";
            break;

          case "generatePattern":
            const track = params.track || "kick";
            if (typeof randomizeTrackPattern === "function") {
              randomizeTrackPattern(track);
            }
            message = `Patrón ${track} generado`;
            break;

          case "triggerFill":
            if (typeof fillPatterns === "function") {
              fillPatterns();
            }
            message = "Fill ejecutado";
            break;

          case "mutatePatterns":
            if (typeof mutatePatterns === "function") {
              mutatePatterns();
            }
            message = "Patrones mutados";
            break;

          case "setMood":
            if (params.mood === "dark") {
              if (typeof setMasterEqBands === "function") setMasterEqBands(-2, -1, -3);
              if (typeof state !== 'undefined') {
                state.masterFuzz = Math.min(1, (state.masterFuzz || 0) + 0.15);
                if (typeof setMasterFuzz === "function") setMasterFuzz(state.masterFuzz);
              }
              message = "Mood oscuro aplicado";
            } else if (params.mood === "bright") {
              if (typeof setMasterEqBands === "function") setMasterEqBands(0, 1, 3);
              if (typeof state !== 'undefined') {
                state.masterFuzz = Math.max(0, (state.masterFuzz || 0) - 0.1);
                if (typeof setMasterFuzz === "function") setMasterFuzz(state.masterFuzz);
              }
              message = "Mood brillante aplicado";
            } else if (params.mood === "calm") {
              if (typeof state !== 'undefined') {
                state.autoComposerIntensity = Math.max(0.2, (state.autoComposerIntensity || 0.5) - 0.3);
                state.masterFuzz = Math.max(0, (state.masterFuzz || 0) - 0.2);
                if (typeof setMasterFuzz === "function") setMasterFuzz(state.masterFuzz);
              }
              message = "Mood calmado aplicado";
            }
            break;

          case "randomize":
            const tracks = typeof TRACKS !== 'undefined' ? TRACKS : [];
            tracks.forEach(trackName => {
              if (typeof randomizeTrackPattern === "function" && !globalState.lockedTracks?.has(trackName)) {
                randomizeTrackPattern(trackName);
              }
            });
            message = "Todos los patrones aleatorizados";
            break;

          case "setScale":
            if (typeof HarmonyEngine !== 'undefined') {
              HarmonyEngine.setScale(params.scale);
            }
            message = `Escala: ${params.scale}`;
            break;

          case "setKey":
            if (typeof HarmonyEngine !== 'undefined') {
              HarmonyEngine.setKey(params.key);
            }
            message = `Tonalidad: ${params.key}`;
            break;

          case "applyStylePreset":
            const presetName = params.preset;
            if (typeof HarmonyEngine !== 'undefined' && presetName && HarmonyEngine.stylePresets?.[presetName]) {
              HarmonyEngine.applyStylePreset(presetName);
              const presetDisplayName = HarmonyEngine.stylePresets[presetName].name;
              message = `Estilo aplicado: ${presetDisplayName}`;
              // Actualizar selector en UI
              const presetSelect = document.getElementById("harmonyStylePreset");
              if (presetSelect) presetSelect.value = presetName;
            } else {
              message = `Preset no encontrado: ${presetName}`;
            }
            break;

          default:
            message = "Acción no reconocida";
        }

        this.log(message);
        return { success: true, message };
      },

      log(message) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const timestamp = new Date().toLocaleTimeString();
        const logEntry = `[${timestamp}] ${message}`;

        if (typeof state !== 'undefined') {
          if (!state.aiAgentLog) state.aiAgentLog = [];
          state.aiAgentLog.unshift(logEntry);
          if (state.aiAgentLog.length > 50) {
            state.aiAgentLog.pop();
          }
        }

        const logEl = document.getElementById("aiAgentLog");
        if (logEl) {
          logEl.textContent = logEntry;
        }

        const historyEl = document.getElementById("aiAgentHistory");
        if (historyEl && globalState.aiAgentLog) {
          // textContent, no innerHTML: una entrada del registro no debe poder
          // interpretarse como HTML si algún día lleva texto de fuera.
          historyEl.innerHTML = "";
          globalState.aiAgentLog.slice(0, 10).forEach((entry) => {
            const entradaEl = document.createElement("div");
            entradaEl.className = "ai-log-entry";
            entradaEl.textContent = entry;
            historyEl.appendChild(entradaEl);
          });
        }
      },

      // Agente autónomo
      autonomousAgent: {
        enabled: false,
        intervalMs: 4000,

        start() {
          this.enabled = true;
          if (typeof state !== 'undefined') {
            state.aiAgentAutonomous = true;
          }
          const registry = getTimerRegistry();
          if (registry) {
            aiAgentIntervalId = registry.setInterval(() => this.tick(), this.intervalMs, "ai-agent");
          } else {
            aiAgentIntervalId = setInterval(() => this.tick(), this.intervalMs);
          }
          AIAgentSystem.log("Agente autónomo activado");
        },

        stop() {
          this.enabled = false;
          if (typeof state !== 'undefined') {
            state.aiAgentAutonomous = false;
          }
          if (aiAgentIntervalId) {
            const registry = getTimerRegistry();
            if (registry) {
              registry.clear(aiAgentIntervalId);
            } else {
              clearInterval(aiAgentIntervalId);
            }
            aiAgentIntervalId = null;
          }
          AIAgentSystem.log("Agente autónomo desactivado");
        },

        tick() {
          const globalState = typeof state !== 'undefined' ? state : {};
          if (!globalState.playing || !this.enabled) return;

          const intensity = this._analyzeIntensity();
          const monotony = this._analyzeMonotony();
          const now = Date.now();

          // Evitar acciones muy frecuentes
          if (now - aiAgentLastActionTime < 3000) return;

          const tracks = typeof TRACKS !== 'undefined' ? TRACKS : [];

          // Decisiones basadas en análisis
          if (monotony > 0.7 && Math.random() < 0.3) {
            // Demasiado repetitivo
            const track = tracks[Math.floor(Math.random() * tracks.length)];
            if (track && !globalState.lockedTracks?.has(track)) {
              AIAgentSystem.executeAction({
                action: "generatePattern",
                params: { track }
              });
              aiAgentLastActionTime = now;
              if (typeof state !== 'undefined') {
                state.aiAgentBarsSinceChange = 0;
              }
            }
          }

          if (intensity < 0.3 && (globalState.aiAgentBarsSinceChange || 0) > 8 && Math.random() < 0.2) {
            // Build up
            AIAgentSystem.executeAction({
              action: "adjustIntensity",
              params: { delta: 0.15 }
            });
            aiAgentLastActionTime = now;
          }

          if (intensity > 0.85 && Math.random() < 0.15) {
            // Demasiado intenso, break
            AIAgentSystem.executeAction({
              action: "setMood",
              params: { mood: "calm" }
            });
            aiAgentLastActionTime = now;
          }
        },

        _analyzeIntensity() {
          const globalState = typeof state !== 'undefined' ? state : {};
          const tracks = typeof TRACKS !== 'undefined' ? TRACKS : [];
          const totalSteps = typeof STEPS !== 'undefined' ? STEPS : 16;

          let activeSteps = 0;
          tracks.forEach(track => {
            if (globalState.patterns?.[track]) {
              activeSteps += globalState.patterns[track].filter(s => s === 1).length;
            }
          });
          const patternDensity = tracks.length > 0 ? activeSteps / (tracks.length * totalSteps) : 0;
          const fxIntensity = ((globalState.masterFuzz || 0) + (globalState.sidechain || 0)) / 2;
          return patternDensity * 0.6 + fxIntensity * 0.4;
        },

        _analyzeMonotony() {
          const globalState = typeof state !== 'undefined' ? state : {};
          return Math.min(1, (globalState.aiAgentBarsSinceChange || 0) / 16);
        }
      },

      async processUserCommand(message) {
        const intent = this.parseIntent(message);

        if (intent.action) {
          const result = await this.executeAction(intent);
          return result;
        }

        return {
          success: false,
          message: 'Comandos: "más intenso", "genera bass", "transición", "oscuro", "fill", "mutate", "escala menor", "tonalidad Am"'
        };
      }
    };

    // ============================================
    // FUNCIONES AUXILIARES
    // ============================================

    function attachAIAgentControls() {
      const inputEl = document.getElementById("aiAgentInput");
      const sendBtn = document.getElementById("aiAgentSend");
      const autoToggle = document.getElementById("aiAgentAutoToggle");

      if (inputEl && sendBtn) {
        const processCommand = async () => {
          const message = inputEl.value.trim();
          if (!message) return;

          inputEl.value = "";
          const result = await AIAgentSystem.processUserCommand(message);

          if (!result.success) {
            AIAgentSystem.log(result.message);
          }
        };

        sendBtn.addEventListener("click", processCommand);
        inputEl.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            processCommand();
          }
        });
      }

      if (autoToggle) {
        autoToggle.addEventListener("change", () => {
          if (autoToggle.checked) {
            AIAgentSystem.autonomousAgent.start();
          } else {
            AIAgentSystem.autonomousAgent.stop();
          }
        });
      }
    }

    // Incrementar contador de bars sin cambio
    function aiAgentTrackBars() {
      const globalState = typeof state !== 'undefined' ? state : {};
      if (globalState.aiAgentAutonomous && globalState.playing) {
        if (typeof state !== 'undefined') {
          state.aiAgentBarsSinceChange = (state.aiAgentBarsSinceChange || 0) + 1;
        }
      }
    }

    // ============================================
    // EXPORTAR
    // ============================================

    if (typeof module !== 'undefined' && module.exports) {
      module.exports = { AIAgentSystem, attachAIAgentControls, aiAgentTrackBars };
    }

    if (typeof window !== 'undefined') {
      window.AIAgentSystem = AIAgentSystem;
      window.attachAIAgentControls = attachAIAgentControls;
      window.aiAgentTrackBars = aiAgentTrackBars;
    }

})();
