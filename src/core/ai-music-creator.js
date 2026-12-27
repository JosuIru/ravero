/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                  NEON GRID MIXER - AI Music Creator                       ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema de creación musical por IA multi-proveedor.                     ║
 * ║  Soporta: Mistral, Claude, OpenAI, Ollama, LM Studio.                    ║
 * ║  Extraído de SISTEMA 14 (app.js) para modularización.                    ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
(function() {
    'use strict';

    // ============================================
    // VARIABLES GLOBALES EXTERNAS REQUERIDAS
    // ============================================
    // state, audioCtx, fxDelayWet, fxReverbWet, TRACKS_SET
    // start, stop, renderPatterns, applyInstrumentPreset
    // applyStylePreset, setMasterFuzz, setDrive
    // loadInstrumentSamplerBank, normalizeRealSamplerBankKey
    // pushUndoStateDebounced, HarmonyEngine

    // Variable para transición de BPM (usar var para evitar conflictos con app.js)
    var bpmTransitionTimer = null;

    // Helper para acceder a TimerRegistry si está disponible
    var getTimerReg = function() {
      return typeof TimerRegistry !== 'undefined' ? TimerRegistry : null;
    };

    // Escapa texto que viene de FUERA (respuesta de la IA, JSON de acciones, endpoints de
    // servidores locales) antes de interpolarlo en HTML. Sin esto, un `<img onerror>`
    // devuelto por el modelo o el proveedor ejecuta código en el origen y se lleva las
    // claves que viven en localStorage. Local al IIFE: no añade un global.
    function esc(texto) {
      return String(texto == null ? '' : texto).replace(/[&<>"']/g, (caracter) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[caracter]));
    }

    // ============================================
    // AI MUSIC CREATOR
    // ============================================

    var AIMusicCreator = {
      // Configuración de proveedores
      providers: {
        mistral: {
          name: "Mistral AI",
          apiUrl: "https://api.mistral.ai/v1/chat/completions",
          models: [
            { id: "mistral-small-latest", name: "Mistral Small (Recomendado)", free: false },
            { id: "mistral-large-latest", name: "Mistral Large", free: false },
            { id: "open-mistral-nemo", name: "Mistral Nemo (Gratis)", free: true },
            { id: "codestral-latest", name: "Codestral", free: false }
          ],
          keyUrl: "https://console.mistral.ai/",
          keyName: "mistralApiKey"
        },
        claude: {
          name: "Claude (Anthropic)",
          apiUrl: "https://api.anthropic.com/v1/messages",
          models: [
            // 12-09: los cuatro de antes estaban retirados salvo Opus 4.5 (la API contestaba 404: el chat no
            // funcionaba). Quien tenga guardado uno viejo cae al primero (syncModelWithProvider).
            { id: "claude-haiku-5-5", name: "Claude Haiku 5.5 (Rápido)", free: false },
            { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", free: false },
            { id: "claude-opus-5-5", name: "Claude Opus 5.5 (Pro)", free: false }
          ],
          keyUrl: "https://console.anthropic.com/",
          keyName: "claudeApiKey"
        },
        openai: {
          name: "OpenAI",
          apiUrl: "https://api.openai.com/v1/chat/completions",
          models: [
            { id: "gpt-3.5-turbo", name: "GPT-3.5 Turbo", free: false },
            { id: "gpt-4-turbo", name: "GPT-4 Turbo", free: false },
            { id: "gpt-4o", name: "GPT-4o", free: false }
          ],
          keyUrl: "https://platform.openai.com/api-keys",
          keyName: "openaiApiKey"
        },
        ollama: {
          name: "Ollama (Local)",
          apiUrl: "http://localhost:11434/api/chat",
          models: [
            { id: "llama3", name: "Llama 3 8B", free: true, local: true },
            { id: "llama3:70b", name: "Llama 3 70B", free: true, local: true },
            { id: "mistral", name: "Mistral 7B", free: true, local: true },
            { id: "codellama", name: "Code Llama", free: true, local: true },
            { id: "mixtral", name: "Mixtral 8x7B", free: true, local: true }
          ],
          keyUrl: "https://ollama.ai/",
          keyName: null, // No requiere key
          local: true
        },
        lmstudio: {
          name: "LM Studio (Local)",
          apiUrl: "http://localhost:1234/v1/chat/completions",
          models: [
            { id: "local-model", name: "Modelo Cargado", free: true, local: true }
          ],
          keyUrl: "https://lmstudio.ai/",
          keyName: null,
          local: true
        }
      },

      // Estado actual
      currentProvider: "mistral",
      currentModel: "mistral-small-latest",
      apiKeys: {},
      isProcessing: false,
      conversationHistory: [],
      autoApply: true,

      // System prompt para producción musical
      systemPrompt: `Eres un productor musical experto con décadas de experiencia. Conoces profundamente TODOS los géneros musicales: rock, metal, funk, jazz, hip-hop, electrónica, reggae, soul, punk, disco, y cualquier otro.

Controlas una mesa de mezclas y drum machine con 16 steps. USA TU CONOCIMIENTO MUSICAL para crear patrones AUTÉNTICOS de cada género. No uses patrones genéricos - crea ritmos que capturen la ESENCIA del estilo pedido.

IMPORTANTE: Responde SIEMPRE con JSON. Sin JSON = sin música.

ACCIONES:

RITMO (crea patrones auténticos del género):
- setBpm: {"type":"setBpm","value":128}
- setPattern: {"type":"setPattern","track":"kick","steps":[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0]}
  Tracks: kick, snare, hihat, clap, bass (16 steps, 1=golpe, 0=silencio)
  IMPORTANTE: Crea patrones que suenen al género real. Funk=sincopado, Metal=agresivo, Reggae=offbeat, etc.
- setSwing: {"type":"setSwing","value":0.25} (0-1, crucial para funk/jazz/hip-hop)
- setHumanize: {"type":"setHumanize","value":0.15} (0-1)

3. MEZCLA POR CANAL:
- setVolume: {"type":"setVolume","track":"kick","value":0.8} (0-1)
- setFilter: {"type":"setFilter","track":"kick","value":5000} (200-12000 Hz)
- setPan: {"type":"setPan","track":"kick","value":0} (-1 izq a 1 der)
- muteTrack: {"type":"muteTrack","track":"hihat"}
- unmuteTrack: {"type":"unmuteTrack","track":"hihat"}

4. EFECTOS MASTER:
- setDelay: {"type":"setDelay","value":0.3} (0-1)
- setReverb: {"type":"setReverb","value":0.4} (0-1)
- setFuzz: {"type":"setFuzz","value":0.2} (0-1)
- setDrive: {"type":"setDrive","value":15} (0-30)
- setSidechain: {"type":"setSidechain","value":0.7} (0-1)
- setMasterVol: {"type":"setMasterVol","value":0.75} (0-1)

5. INSTRUMENTO/SINTETIZADOR:
- setInstrument: {"type":"setInstrument","preset":"supersaw"}
  Presets: supersaw, neon-lead, darkpad, sub, electro, analog-warm, infernalbass
- setRealInstrument: {"type":"setRealInstrument","bank":"guitar-spanish"}
  Banks EXACTOS (NO inventes otros): accordion-real, accordion, guitar-electric, guitar-spanish, bass-electric, trumpet, violin, cello, none
  NOTA: Para piano/teclado usa "accordion". NO existe banco "piano".
- setHarmony: {"type":"setHarmony","key":"A","scale":"minor"}
  Scales: major, minor, dorian, phrygian, lydian, mixolydian, locrian
- generateMelody: {"type":"generateMelody"}

6. SONIDO DEL KICK:
- setKickTune: {"type":"setKickTune","value":-5} (-24 a +8 semitonos)
- setKickBoom: {"type":"setKickBoom","value":0.6} (0-1, mas boom = mas grave/largo)

7. AUTO DJ CONTINUO:
- autoDj: {"type":"autoDj","enabled":true,"mode":"continuous","genre":"techno","bpm":128,"bars":16}
  mode: continuous | beat
  genre opcional: mixed, industrial, house, techno, hardtechno, trance, goa, drumandbass, trap, dubstep, lofi, ambient, dark, rock, punk, reggae, ska, pop, reggaeton, afrobeats, metal, synthwave, drill, hardcore
- autoDjRecipe: {"type":"autoDjRecipe","prompt":"set oscuro continuo","genre":"techno","bpm":128,"bars":16}
  Usa el motor de receta del Auto DJ (genera evolucion continua)

8. CONTROL:
- play: {"type":"play"}
- stop: {"type":"stop"}

FORMATO OBLIGATORIO:
\`\`\`json
{"actions":[{"type":"applyStyle","style":"ambient"},{"type":"setBpm","value":95},{"type":"play"}],"explanation":"Tu explicacion"}
\`\`\`

USA TU CONOCIMIENTO MUSICAL:
- Conoces cómo suenan TODOS los géneros y artistas
- Crea patrones AUTÉNTICOS, no genéricos. Un funk-metal debe tener síncopas reales
- El kick y snare definen el groove. El hihat da el feel. El bass ancla todo
- Usa swing para funk/jazz/hip-hop. Usa humanize para sonar más real
- Drive y fuzz para distorsión (rock/metal). Reverb/delay para ambientes

INSTRUMENTOS DISPONIBLES:
- setRealInstrument: guitar-electric, guitar-spanish, bass-electric, violin, cello, trumpet, accordion
- setInstrument (synths): supersaw, neon-lead, darkpad, sub, electro, analog-warm, infernalbass

9. ROCK/METAL (nuevas características):
- setStepVelocity: {"type":"setStepVelocity","track":"snare","step":4,"velocity":0.3}
  Velocity: 0.3=ghost note, 1=normal, 1.2=accent
- setHihatOpenness: {"type":"setHihatOpenness","step":2,"openness":0.8}
  openness: 0=closed, 1=open (para hi-hat abierto/cerrado por step)
- loadRiffPreset: {"type":"loadRiffPreset","track":"guitar","preset":"crossover-groove"}
  Presets: crossover-groove, metal-chug, funk-rock, punk-power, bass-slap, djent-groove
- setWahWah: {"type":"setWahWah","enabled":true,"mode":"auto","lfoRate":3,"resonance":8}
  mode: auto, manual, envelope. lfoRate: 0.5-10 Hz. resonance: 2-15
- setPitchShifter: {"type":"setPitchShifter","enabled":true,"semitones":12,"mode":"shimmer"}
  semitones: -12 a +12. mode: normal, shimmer, octave, detune
- setKillSwitch: {"type":"setKillSwitch","enabled":true,"pattern":[1,0,1,0,1,1,0,0]}
  pattern: 1=sonido, 0=silencio (efecto staccato rítmico del interruptor de pastillas)

IMPORTANTE:
- Responde en español
- SIEMPRE incluye JSON válido
- NO uses comentarios // en el JSON
- Crea patrones que capturen la ESENCIA del artista/género pedido
- Para rock/metal usa ghost notes en snare, hi-hat abierto/cerrado, y riffs con técnicas`,

      init() {
        this.loadSavedConfig();
        this.setupEventListeners();
        this.updateProviderUI();
        if (this.providers[this.currentProvider]?.local) {
          this.refreshLocalModels(true).then(() => this.updateProviderUI()).catch((e) => { if (typeof DEBUG_LOGGING !== "undefined" && DEBUG_LOGGING) console.warn("[AIMusicCreator] refreshLocalModels failed:", e?.message); });
        }
        console.log("[AI Music] Sistema multi-proveedor inicializado");
      },

      loadSavedConfig() {
        // Cargar API keys guardadas
        Object.keys(this.providers).forEach(providerId => {
          const provider = this.providers[providerId];
          if (provider.keyName) {
            const savedKey = localStorage.getItem(provider.keyName);
            if (savedKey) {
              this.apiKeys[providerId] = savedKey;
            }
          }
        });

        // Cargar proveedor y modelo guardados
        const savedProvider = localStorage.getItem("aiMusicProvider");
        const savedModel = localStorage.getItem("aiMusicModel");

        if (savedProvider && this.providers[savedProvider]) {
          this.currentProvider = savedProvider;
        }
        if (savedModel) {
          this.currentModel = savedModel;
        }
        this.syncModelWithProvider();
      },

      getLocalBaseUrl(providerId) {
        const key = `aiLocalBaseUrl_${providerId}`;
        const stored = (typeof localStorage !== "undefined" ? localStorage.getItem(key) : "") || "";
        const fallback = providerId === "lmstudio" ? "http://localhost:1234" : "http://localhost:11434";
        return String(stored || fallback).trim().replace(/\/+$/, "");
      },

      getLocalBaseUrlCandidates(providerId) {
        const primary = this.getLocalBaseUrl(providerId);
        const fallbacks = providerId === "lmstudio"
          ? ["http://localhost:1234", "http://127.0.0.1:1234"]
          : ["http://localhost:11434", "http://127.0.0.1:11434"];
        const unique = [];
        [primary, ...fallbacks].forEach((url) => {
          const normalized = String(url || "").trim().replace(/\/+$/, "");
          if (!normalized || unique.includes(normalized)) return;
          unique.push(normalized);
        });
        return unique;
      },

      persistLocalBaseUrl(providerId, baseUrl) {
        const normalized = String(baseUrl || "").trim().replace(/\/+$/, "");
        if (!normalized) return;
        try {
          localStorage.setItem(`aiLocalBaseUrl_${providerId}`, normalized);
        } catch {
          // ignore storage failures
        }
      },

      syncSelectionFromUI() {
        const providerSelect = document.getElementById("aiProviderSelect");
        const modelSelect = document.getElementById("aiModelSelect");
        const nextProvider = String(providerSelect?.value || "").trim();
        if (nextProvider && this.providers[nextProvider] && nextProvider !== this.currentProvider) {
          this.currentProvider = nextProvider;
          localStorage.setItem("aiMusicProvider", nextProvider);
          this.syncModelWithProvider();
        }
        const nextModel = String(modelSelect?.value || "").trim();
        if (nextModel) {
          this.currentModel = nextModel;
          localStorage.setItem("aiMusicModel", nextModel);
        } else {
          this.syncModelWithProvider();
        }
      },

      syncModelWithProvider() {
        const provider = this.providers[this.currentProvider];
        if (!provider || !Array.isArray(provider.models) || provider.models.length === 0) {
          this.currentModel = "";
          return;
        }
        const hasCurrent = provider.models.some((model) => model.id === this.currentModel);
        if (!hasCurrent) {
          this.currentModel = provider.models[0].id;
        }
        localStorage.setItem("aiMusicModel", this.currentModel);
      },

      async refreshLocalModels(force = false) {
        const providerId = this.currentProvider;
        if (!(providerId === "ollama" || providerId === "lmstudio")) return;

        const provider = this.providers[providerId];
        if (!provider || !provider.local) return;
        if (!force && Array.isArray(provider.models) && provider.models.length > 0) return;

        const baseCandidates = this.getLocalBaseUrlCandidates(providerId);
        const defaultModels = providerId === "ollama"
          ? [
              { id: "llama3", name: "Llama 3 8B", free: true, local: true },
              { id: "mistral", name: "Mistral 7B", free: true, local: true },
            ]
          : [{ id: "local-model", name: "Modelo Cargado", free: true, local: true }];

        try {
          let discovered = [];
          if (providerId === "ollama") {
            for (let i = 0; i < baseCandidates.length && discovered.length === 0; i += 1) {
              const baseUrl = baseCandidates[i];
              let res = await fetch(`${baseUrl}/api/tags`, { method: "GET" }).catch(() => null);
              if (res?.ok) {
                const data = await res.json().catch(() => ({}));
                const models = Array.isArray(data?.models) ? data.models : [];
                discovered = models
                  .map((entry) => String(entry?.name || entry?.model || "").trim())
                  .filter(Boolean)
                  .map((id) => ({ id, name: id, free: true, local: true }));
                if (discovered.length > 0) this.persistLocalBaseUrl(providerId, baseUrl);
                break;
              }
              res = await fetch(`${baseUrl}/v1/models`, { method: "GET" }).catch(() => null);
              if (res?.ok) {
                const data = await res.json().catch(() => ({}));
                const models = Array.isArray(data?.data) ? data.data : [];
                discovered = models
                  .map((entry) => String(entry?.id || "").trim())
                  .filter(Boolean)
                  .map((id) => ({ id, name: id, free: true, local: true }));
                if (discovered.length > 0) this.persistLocalBaseUrl(providerId, baseUrl);
              }
            }
          } else if (providerId === "lmstudio") {
            for (let i = 0; i < baseCandidates.length && discovered.length === 0; i += 1) {
              const baseUrl = baseCandidates[i];
              const res = await fetch(`${baseUrl}/v1/models`, { method: "GET" }).catch(() => null);
              if (res?.ok) {
                const data = await res.json().catch(() => ({}));
                const models = Array.isArray(data?.data) ? data.data : [];
                discovered = models
                  .map((entry) => String(entry?.id || "").trim())
                  .filter(Boolean)
                  .map((id) => ({ id, name: id, free: true, local: true }));
                if (discovered.length > 0) this.persistLocalBaseUrl(providerId, baseUrl);
              }
            }
          }

          provider.models = discovered.length > 0 ? discovered : defaultModels;
        } catch {
          provider.models = defaultModels;
        }

        this.syncModelWithProvider();
      },

      setupEventListeners() {
        const providerSelect = document.getElementById("aiProviderSelect");
        const modelSelect = document.getElementById("aiModelSelect");
        const apiKeyInput = document.getElementById("aiApiKeyInput");
        const sendBtn = document.getElementById("aiChatSendBtn");
        const clearBtn = document.getElementById("aiChatClearBtn");
        const chatInput = document.getElementById("aiChatInput");
        const autoApplyCheckbox = document.getElementById("aiAutoApply");
        const presetBtns = document.querySelectorAll(".ai-preset-btn");
        const testConnectionBtn = document.getElementById("aiTestConnectionBtn");

        // Cambiar proveedor
        providerSelect?.addEventListener("change", (e) => {
          this.setProvider(e.target.value);
        });

        // Cambiar modelo
        modelSelect?.addEventListener("change", (e) => {
          this.currentModel = e.target.value;
          localStorage.setItem("aiMusicModel", e.target.value);
        });

        // Guardar API key (en input para guardar mientras se escribe)
        apiKeyInput?.addEventListener("input", (e) => {
          const provider = this.providers[this.currentProvider];
          if (provider.keyName) {
            this.apiKeys[this.currentProvider] = e.target.value.trim();
          }
        });
        apiKeyInput?.addEventListener("change", (e) => {
          const provider = this.providers[this.currentProvider];
          if (provider.keyName && e.target.value.trim()) {
            localStorage.setItem(provider.keyName, e.target.value.trim());
            this.updateStatus("API key guardada", "success");
          }
        });

        // Test conexión
        testConnectionBtn?.addEventListener("click", () => this.testConnection());

        // Enviar mensaje
        sendBtn?.addEventListener("click", () => this.sendMessage());

        // Enter para enviar
        chatInput?.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            this.sendMessage();
          }
        });

        // Limpiar chat
        clearBtn?.addEventListener("click", () => this.clearChat());

        // Auto-aplicar
        autoApplyCheckbox?.addEventListener("change", (e) => {
          this.autoApply = e.target.checked;
        });

        // Presets rápidos
        presetBtns.forEach(btn => {
          btn.addEventListener("click", () => {
            const prompt = btn.dataset.prompt;
            const input = document.getElementById("aiChatInput");
            if (input) {
              input.value = prompt;
              this.sendMessage();
            }
          });
        });
      },

      setProvider(providerId) {
        if (!this.providers[providerId]) return;

        this.currentProvider = providerId;
        localStorage.setItem("aiMusicProvider", providerId);
        this.syncModelWithProvider();
        this.updateProviderUI();
        if (this.providers[providerId]?.local) {
          this.refreshLocalModels(true).then(() => this.updateProviderUI()).catch((e) => { if (typeof DEBUG_LOGGING !== "undefined" && DEBUG_LOGGING) console.warn("[AIMusicCreator] refreshLocalModels failed:", e?.message); });
        }
      },

      updateProviderUI() {
        const provider = this.providers[this.currentProvider];
        const providerSelect = document.getElementById("aiProviderSelect");
        const modelSelect = document.getElementById("aiModelSelect");
        const apiKeyInput = document.getElementById("aiApiKeyInput");
        const apiKeyLabelText = document.getElementById("aiApiKeyLabelText");
        const apiKeyLink = document.getElementById("aiApiKeyLink");
        const apiKeyRow = document.querySelector(".ai-apikey-row");
        const localInfo = document.getElementById("aiLocalInfo");
        const testBtn = document.getElementById("aiTestConnectionBtn");

        // Actualizar selector de proveedor
        if (providerSelect) {
          providerSelect.value = this.currentProvider;
        }

        this.syncModelWithProvider();

        // Actualizar modelos disponibles
        if (modelSelect) {
          modelSelect.innerHTML = provider.models.map(model =>
            `<option value="${esc(model.id)}" ${model.id === this.currentModel ? "selected" : ""}>
              ${esc(model.name)}${model.free ? " ✓" : ""}
            </option>`
          ).join("");
        }

        // Actualizar visibilidad de API key y info local
        if (provider.local) {
          // Proveedor local (Ollama/LM Studio)
          if (apiKeyRow) apiKeyRow.style.display = "none";
          if (localInfo) localInfo.style.display = "block";
          if (testBtn) testBtn.style.display = "inline-flex";
        } else {
          // Proveedor con API
          if (apiKeyRow) apiKeyRow.style.display = "flex";
          if (localInfo) localInfo.style.display = "none";
          if (apiKeyInput) {
            apiKeyInput.value = this.apiKeys[this.currentProvider] || "";
          }
          if (apiKeyLabelText) {
            apiKeyLabelText.textContent = `API Key ${provider.name}`;
          }
          if (apiKeyLink) {
            apiKeyLink.href = provider.keyUrl;
            apiKeyLink.textContent = "Obtener API key →";
          }
        }
        this.renderConnectionDiagnostics();
      },

      ensureConnectionDiagnosticsUI() {
        let diag = document.getElementById("aiConnectionDiagnostics");
        if (diag) return diag;
        const status = document.getElementById("aiStatusIndicator");
        const host = status?.parentElement || document.getElementById("aiLocalInfo")?.parentElement;
        if (!host) return null;
        diag = document.createElement("div");
        diag.id = "aiConnectionDiagnostics";
        diag.className = "ai-connection-diagnostics";
        diag.style.cssText = "margin-top:0.45rem;padding:0.45rem 0.55rem;border:1px solid rgba(255,255,255,0.12);border-radius:8px;background:rgba(10,14,24,0.45);font-size:0.72rem;line-height:1.35;color:var(--muted);";
        host.appendChild(diag);
        return diag;
      },

      renderConnectionDiagnostics() {
        const diag = this.ensureConnectionDiagnosticsUI();
        if (!diag) return;
        const provider = this.providers[this.currentProvider];
        const providerName = provider?.name || this.currentProvider;
        const model = this.currentModel || "n/a";
        const isLocal = Boolean(provider?.local);
        const baseUrl = isLocal ? this.getLocalBaseUrl(this.currentProvider) : (provider?.apiUrl || "");
        const keyPresent = provider?.keyName ? Boolean(this.apiKeys[this.currentProvider]) : true;
        const statusText = this.lastStatusText || "Sin test reciente";
        const statusType = this.lastStatusType || "default";
        const statusColor = statusType === "success"
          ? "#22c55e"
          : (statusType === "error" ? "#ef4444" : (statusType === "loading" ? "#f59e0b" : "#94a3b8"));
        diag.innerHTML = `
          <div><strong>Proveedor:</strong> ${esc(providerName)}</div>
          <div><strong>Modelo:</strong> ${esc(model)}</div>
          <div><strong>Endpoint:</strong> <code>${esc(baseUrl || "n/a")}</code></div>
          <div><strong>API Key:</strong> ${provider?.keyName ? (keyPresent ? "configurada" : "faltante") : "no requerida"}</div>
          <div><strong>Estado:</strong> <span style="color:${statusColor}">${esc(statusText)}</span></div>
        `;
      },

      async testConnection() {
        this.syncSelectionFromUI();
        const provider = this.providers[this.currentProvider];

        if (!provider.local && !this.apiKeys[this.currentProvider]) {
          this.updateStatus("Falta API key", "error");
          return;
        }

        this.updateStatus("Probando conexión...", "loading");

        try {
          if (provider.local) {
            // Para proveedores locales, verificar servidor y refrescar lista de modelos.
            await this.refreshLocalModels(true);
            this.updateProviderUI();
            const candidates = this.getLocalBaseUrlCandidates(this.currentProvider);
            let okBase = "";
            for (let i = 0; i < candidates.length && !okBase; i += 1) {
              const baseUrl = candidates[i];
              const urls = this.currentProvider === "ollama"
                ? [`${baseUrl}/api/tags`, `${baseUrl}/v1/models`]
                : [`${baseUrl}/v1/models`];
              for (let j = 0; j < urls.length; j += 1) {
                const response = await fetch(urls[j], { method: "GET" }).catch(() => null);
                if (response?.ok) {
                  okBase = baseUrl;
                  this.persistLocalBaseUrl(this.currentProvider, baseUrl);
                  break;
                }
              }
            }
            if (okBase) this.updateStatus(`${provider.name} conectado ✓ (${okBase})`, "success");
            else this.updateStatus(`${provider.name} no disponible. Prueba: ollama serve / ollama list`, "error");
          } else {
            // Hacer una petición simple
            await this.callAPI("Hola");
            this.updateStatus("Conexión exitosa ✓", "success");
          }
        } catch (error) {
          this.updateStatus(`Error: ${error.message}`, "error");
        }
      },

      async sendMessage() {
        this.syncSelectionFromUI();
        const input = document.getElementById("aiChatInput");
        const message = input?.value.trim();

        if (!message) return;

        const provider = this.providers[this.currentProvider];
        if (!provider.local && !this.apiKeys[this.currentProvider]) {
          this.addMessage("system", `⚠️ Por favor, ingresa tu API key de ${provider.name} primero.`);
          return;
        }

        if (this.isProcessing) return;

        this.addMessage("user", message);
        input.value = "";

        this.isProcessing = true;
        this.updateStatus("Pensando...", "loading");
        this.showTypingIndicator();

        try {
          const response = await this.callAPI(message);
          this.hideTypingIndicator();

          const aiMessage = this.parseResponse(response);
          this.addMessage("ai", aiMessage.text, aiMessage.actions);

          if (this.autoApply && aiMessage.actions?.length > 0) {
            this.executeActions(aiMessage.actions);
          }

          this.updateStatus("Listo", "success");
        } catch (error) {
          this.hideTypingIndicator();
          console.error("[AI Music] Error:", error);
          this.addMessage("ai", `❌ Error: ${error.message}`);
          this.updateStatus("Error", "error");
        } finally {
          this.isProcessing = false;
        }
      },

      async callAPI(userMessage) {
        this.conversationHistory.push({ role: "user", content: userMessage });

        if (this.conversationHistory.length > 10) {
          this.conversationHistory = this.conversationHistory.slice(-10);
        }

        const provider = this.providers[this.currentProvider];
        let response;

        switch (this.currentProvider) {
          case "claude":
            response = await this.callClaudeAPI(userMessage);
            break;
          case "ollama":
            response = await this.callOllamaAPI(userMessage);
            break;
          case "lmstudio":
            response = await this.callLMStudioAPI(userMessage);
            break;
          case "openai":
            response = await this.callOpenAIAPI(userMessage);
            break;
          case "mistral":
          default:
            response = await this.callMistralAPI(userMessage);
            break;
        }

        this.conversationHistory.push({ role: "assistant", content: response });
        return response;
      },

      async callMistralAPI(userMessage) {
        const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${this.apiKeys.mistral}`
          },
          body: JSON.stringify({
            model: this.currentModel,
            messages: [
              { role: "system", content: this.systemPrompt },
              ...this.conversationHistory
            ],
            temperature: 0.7,
            max_tokens: 1500
          })
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const errorMsg = errorData.message || errorData.error?.message || `Status ${response.status}`;
          throw new Error(`Error Mistral: ${errorMsg}`);
        }
        const data = await response.json();
        return data.choices[0].message.content;
      },

      async callClaudeAPI(userMessage) {
        // Del navegador a Anthropic con la clave de cada usuario, como Mistral y OpenAI (2026-12-22). Antes pasaba por
        // un proxy con la clave del servidor: la del usuario se pedía y no se usaba, y el gasto lo pagaba el sitio.
        // La última cabecera es la que exige Anthropic para admitir llamadas desde una página.
        const response = await fetch(this.providers.claude.apiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": this.apiKeys.claude,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true"
          },
          body: JSON.stringify({
            model: this.currentModel,
            max_tokens: 1500,
            // Estos modelos razonan siempre y ese razonamiento cuenta dentro de max_tokens: con esfuerzo bajo
            // les sobra para contestar en un chat y no se comen los 1500 pensando.
            output_config: { effort: "low" },
            system: this.systemPrompt,
            messages: this.conversationHistory.map(m => ({
              role: m.role === "assistant" ? "assistant" : "user",
              content: m.content
            }))
          })
        });

        if (!response.ok) {
          if (response.status === 401) throw new Error("Claude no acepta esa API key: revísala en los ajustes del chat");
          const datosDelError = await response.json().catch(() => ({}));
          throw new Error(`Error Claude: ${datosDelError.error?.message || response.status}`);
        }
        const data = await response.json();
        // El primer bloque puede ser el de razonamiento (vacío): se busca el de texto.
        if (data.stop_reason === "refusal") throw new Error("Claude no ha querido contestar a eso");
        const bloquesDeTexto = Array.isArray(data.content) ? data.content.filter((bloque) => bloque && bloque.type === "text") : [];
        if (!bloquesDeTexto.length) throw new Error("Claude no ha devuelto texto");
        return bloquesDeTexto.map((bloque) => bloque.text).join("");
      },

      async callOpenAIAPI(userMessage) {
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${this.apiKeys.openai}`
          },
          body: JSON.stringify({
            model: this.currentModel,
            messages: [
              { role: "system", content: this.systemPrompt },
              ...this.conversationHistory
            ],
            temperature: 0.7,
            max_tokens: 1500
          })
        });

        if (!response.ok) throw new Error(`Error OpenAI: ${response.status}`);
        const data = await response.json();
        return data.choices[0].message.content;
      },

      async callOllamaAPI(userMessage) {
        const chatPayload = {
          model: this.currentModel,
          messages: [
            { role: "system", content: this.systemPrompt },
            ...this.conversationHistory
          ],
          stream: false
        };
        const generatePrompt = [
          `SYSTEM:\n${this.systemPrompt}`,
          ...this.conversationHistory.map((m) => `${String(m.role || "user").toUpperCase()}:\n${m.content}`),
          "ASSISTANT:"
        ].join("\n\n");

        const tryRequest = async (url, body) => {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          if (!res.ok) return { ok: false, status: res.status, data: null };
          const data = await res.json().catch(() => ({}));
          return { ok: true, status: res.status, data };
        };

        const baseCandidates = this.getLocalBaseUrlCandidates("ollama");
        const tried = [];
        for (let i = 0; i < baseCandidates.length; i += 1) {
          const baseUrl = baseCandidates[i];
          let result = await tryRequest(`${baseUrl}/api/chat`, chatPayload);
          tried.push(`${baseUrl}/api/chat:${result.status}`);
          if (result.ok) {
            this.persistLocalBaseUrl("ollama", baseUrl);
            return result.data?.message?.content || "";
          }

          if (result.status === 404 || result.status === 405) {
            result = await tryRequest(`${baseUrl}/api/generate`, {
              model: this.currentModel,
              prompt: generatePrompt,
              stream: false,
            });
            tried.push(`${baseUrl}/api/generate:${result.status}`);
            if (result.ok) {
              this.persistLocalBaseUrl("ollama", baseUrl);
              return result.data?.response || "";
            }

            result = await tryRequest(`${baseUrl}/v1/chat/completions`, {
              model: this.currentModel,
              messages: chatPayload.messages,
              temperature: 0.7,
              max_tokens: 1500,
            });
            tried.push(`${baseUrl}/v1/chat/completions:${result.status}`);
            if (result.ok) {
              this.persistLocalBaseUrl("ollama", baseUrl);
              return result.data?.choices?.[0]?.message?.content || "";
            }
          }
        }

        throw new Error(`Ollama no disponible. Endpoints probados: ${tried.join(", ")}`);
      },

      async callLMStudioAPI(userMessage) {
        const baseUrl = this.getLocalBaseUrl("lmstudio");
        const response = await fetch(`${baseUrl}/v1/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: this.currentModel || "local-model",
            messages: [
              { role: "system", content: this.systemPrompt },
              ...this.conversationHistory
            ],
            temperature: 0.7,
            max_tokens: 1500
          })
        });

        if (!response.ok) throw new Error(`LM Studio no disponible en ${baseUrl}. ¿Está corriendo el servidor?`);
        const data = await response.json();
        return data.choices[0].message.content;
      },

      parseResponse(response) {
        let text = response;
        let actions = [];

        // Intentar extraer JSON de varias formas
        let jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/);
        if (!jsonMatch) jsonMatch = response.match(/```\s*([\s\S]*?)\s*```/);
        if (!jsonMatch) jsonMatch = response.match(/(\{[\s\S]*"actions"[\s\S]*\})/);

        if (jsonMatch) {
          try {
            let jsonStr = jsonMatch[1].trim();
            // Limpiar comentarios JavaScript (// y /* */)
            jsonStr = jsonStr.replace(/\/\/[^\n]*/g, '');
            jsonStr = jsonStr.replace(/\/\*[\s\S]*?\*\//g, '');
            // Limpiar comas finales antes de } o ]
            jsonStr = jsonStr.replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');
            // Limpiar saltos de linea multiples
            jsonStr = jsonStr.replace(/\n\s*\n/g, '\n');
            console.log("[AI Music] JSON limpio:", jsonStr.substring(0, 200));
            const parsed = JSON.parse(jsonStr);
            actions = parsed.actions || [];
            text = parsed.explanation || response.replace(/```[\s\S]*```/g, '').trim() || "Acciones aplicadas.";
            console.log("[AI Music] Parsed actions:", actions.length);
          } catch (e) {
            console.warn("[AI Music] Error parseando JSON:", e);
            // Intentar extraer acciones basicas del texto
            actions = this.extractActionsFromText(response);
            text = response.replace(/```[\s\S]*```/g, '').trim();
          }
        } else {
          // Sin JSON, intentar extraer del texto
          actions = this.extractActionsFromText(response);
        }

        return { text, actions };
      },

      // Genera un patrón con variación basado en un patrón base
      generateVariedPattern(basePattern, variation = 0.2) {
        return basePattern.map((step, i) => {
          if (step === 1) {
            // Puede quitar un hit con probabilidad de variation
            return Math.random() > variation ? 1 : 0;
          } else {
            // Puede añadir un hit con probabilidad de variation/2
            return Math.random() < variation / 2 ? 1 : 0;
          }
        });
      },

      // Patrones base por género con variaciones
      getGenrePatterns(genre) {
        const patterns = {
          house: {
            kick: [[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], [1,0,0,0,1,0,0,0,1,0,1,0,1,0,0,0], [1,0,0,1,1,0,0,0,1,0,0,0,1,0,0,0]],
            hihat: [[0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], [0,0,1,0,0,0,1,0,0,1,1,0,0,0,1,0]],
            clap: [[0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,0]],
          },
          trap: {
            kick: [[1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0], [1,0,0,1,0,0,1,0,0,0,0,0,1,0,0,0], [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0]],
            hihat: [[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1], [1,1,0,1,1,1,0,1,1,1,0,1,1,1,1,1]],
            snare: [[0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1]],
          },
          techno: {
            kick: [[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], [1,0,0,0,1,0,0,1,1,0,0,0,1,0,0,0], [1,0,1,0,1,0,0,0,1,0,1,0,1,0,0,0]],
            hihat: [[0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], [0,1,1,1,0,1,0,1,0,1,1,1,0,1,0,1], [1,1,0,1,1,1,0,1,1,1,0,1,1,1,0,1]],
            clap: [[0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], [0,0,0,0,1,0,0,0,0,0,0,0,1,0,1,0]],
          },
          lofi: {
            kick: [[1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0], [1,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0], [1,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0]],
            snare: [[0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1]],
            hihat: [[0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], [0,0,1,0,0,1,1,0,0,0,1,0,0,1,1,0]],
          },
          ambient: {
            kick: [[1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], [1,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0], [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0]],
            bass: [[1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], [1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0]],
            snare: [[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]],
            hihat: [[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]],
          },
          dnb: {
            kick: [[1,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0], [1,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0]],
            snare: [[0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0], [0,0,0,0,1,0,0,1,0,0,1,0,0,0,0,0]],
            hihat: [[1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], [1,1,0,1,1,0,1,0,1,1,0,1,1,0,1,0]],
          },
          jazz: {
            kick: [[1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0], [1,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0], [1,0,0,1,0,0,1,0,0,0,1,0,0,0,0,0]],
            snare: [[0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1], [0,0,0,0,1,0,0,0,0,0,1,0,1,0,0,0]],
            hihat: [[1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], [1,0,1,1,1,0,1,0,1,0,1,1,1,0,1,0]],
          },
          epic: {
            kick: [[1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0]],
            snare: [[0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0]],
            bass: [[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0]],
          },
          disney: {
            kick: [[1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], [1,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0]],
            snare: [[0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0], [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0]],
            bass: [[1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0], [1,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0]],
          },
        };
        return patterns[genre] || patterns.house;
      },

      // Selecciona un patrón aleatorio del género
      pickRandomPattern(genre, track) {
        const genrePatterns = this.getGenrePatterns(genre);
        const trackPatterns = genrePatterns[track];
        // Si no hay patrones para este track, devolver patrón vacío
        if (!trackPatterns || trackPatterns.length === 0) {
          return [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
        }
        const basePattern = trackPatterns[Math.floor(Math.random() * trackPatterns.length)];
        // Aplicar pequeña variación
        return this.generateVariedPattern(basePattern, 0.1);
      },

      extractActionsFromText(text) {
        const actions = [];
        const lowerText = text.toLowerCase();
        let detectedGenre = null;
        const allowedGenres = (typeof AUTO_COMPOSER_STYLE_POOLS === "object" && AUTO_COMPOSER_STYLE_POOLS)
          ? Object.keys(AUTO_COMPOSER_STYLE_POOLS)
          : ["mixed", "industrial", "house", "techno", "hardtechno", "trance", "goa", "drumandbass", "trap", "dubstep", "lofi", "ambient", "dark", "rock", "punk", "reggae", "ska", "pop", "reggaeton", "afrobeats", "metal", "synthwave", "drill", "hardcore"];
        const allowedGenreSet = new Set(allowedGenres);
        const genreAliases = [
          ["hard techno", "hardtechno"],
          ["hard-techno", "hardtechno"],
          ["hardtechno", "hardtechno"],
          ["dnb", "drumandbass"],
          ["drum and bass", "drumandbass"],
          ["drum&bass", "drumandbass"],
          ["drum n bass", "drumandbass"],
          ["lo-fi", "lofi"],
          ["lofi", "lofi"],
          ["afrobeat", "afrobeats"],
          ["afrobeats", "afrobeats"],
          ["reggaeton", "reggaeton"],
          ["synth wave", "synthwave"],
          ["synthwave", "synthwave"],
          ["hard core", "hardcore"],
          ["hardcore", "hardcore"],
          ["industrial", "industrial"],
          ["house", "house"],
          ["techno", "techno"],
          ["trance", "trance"],
          ["goa", "goa"],
          ["trap", "trap"],
          ["dubstep", "dubstep"],
          ["ambient", "ambient"],
          ["dark", "dark"],
          ["rock", "rock"],
          ["punk", "punk"],
          ["reggae", "reggae"],
          ["ska", "ska"],
          ["pop", "pop"],
          ["metal", "metal"],
          ["drill", "drill"],
        ];
        const detectGenreFromText = () => {
          for (const [token, genreKey] of genreAliases) {
            if (lowerText.includes(token) && allowedGenreSet.has(genreKey)) return genreKey;
          }
          return null;
        };
        detectedGenre = detectGenreFromText();

        // Detectar BPM
        const bpmMatch = text.match(/(\d{2,3})\s*bpm/i);
        if (bpmMatch) {
          actions.push({ type: "setBpm", value: parseInt(bpmMatch[1], 10) });
        }
        const bpmValue = bpmMatch ? parseInt(bpmMatch[1], 10) : null;

        const wantsContinuousAutoDj = /\b(auto\s*dj|autodj|continu[oa]|continuamente|sin\s*parar|sin\s*corte|canci[oó]n(?:es)?\s*(?:completa|continua)|set\s*largo|full\s*song|continuous)\b/.test(lowerText);
        const wantsBeatOnly = /\b(solo\s*beat|solo\s*ritmo|only\s*beat|beat\s*solo|drum\s*loop|pattern\s*only)\b/.test(lowerText);
        if (wantsContinuousAutoDj || wantsBeatOnly) {
          const autoDjAction = {
            type: "autoDj",
            enabled: true,
            mode: wantsBeatOnly ? "beat" : "continuous"
          };
          if (Number.isFinite(bpmValue)) autoDjAction.bpm = bpmValue;
          actions.push(autoDjAction);
        }

        // Detectar generos y aplicar presets con patrones variados
        if (lowerText.includes("house")) {
          detectedGenre = "house";
          actions.push({ type: "setBpm", value: 118 + Math.floor(Math.random() * 10) });
          actions.push({ type: "setPattern", track: "kick", steps: this.pickRandomPattern("house", "kick") });
          actions.push({ type: "setPattern", track: "hihat", steps: this.pickRandomPattern("house", "hihat") });
          actions.push({ type: "setPattern", track: "clap", steps: this.pickRandomPattern("house", "clap") });
        } else if (lowerText.includes("trap")) {
          detectedGenre = "trap";
          actions.push({ type: "setBpm", value: 135 + Math.floor(Math.random() * 15) });
          actions.push({ type: "setPattern", track: "kick", steps: this.pickRandomPattern("trap", "kick") });
          actions.push({ type: "setPattern", track: "hihat", steps: this.pickRandomPattern("trap", "hihat") });
          actions.push({ type: "setPattern", track: "snare", steps: this.pickRandomPattern("trap", "snare") });
        } else if (lowerText.includes("techno")) {
          detectedGenre = "techno";
          actions.push({ type: "setBpm", value: 125 + Math.floor(Math.random() * 15) });
          actions.push({ type: "setPattern", track: "kick", steps: this.pickRandomPattern("techno", "kick") });
          actions.push({ type: "setPattern", track: "hihat", steps: this.pickRandomPattern("techno", "hihat") });
          actions.push({ type: "setPattern", track: "clap", steps: this.pickRandomPattern("techno", "clap") });
        } else if (lowerText.includes("lo-fi") || lowerText.includes("lofi")) {
          detectedGenre = "lofi";
          actions.push({ type: "setBpm", value: 75 + Math.floor(Math.random() * 15) });
          actions.push({ type: "setSwing", value: 35 + Math.floor(Math.random() * 20) });
          actions.push({ type: "setHumanize", value: 25 + Math.floor(Math.random() * 15) });
          actions.push({ type: "setPattern", track: "kick", steps: this.pickRandomPattern("lofi", "kick") });
          actions.push({ type: "setPattern", track: "snare", steps: this.pickRandomPattern("lofi", "snare") });
          actions.push({ type: "setPattern", track: "hihat", steps: this.pickRandomPattern("lofi", "hihat") });
        } else if (lowerText.includes("disney") || lowerText.includes("cinemat") || lowerText.includes("magico") || lowerText.includes("mágico")) {
          // Disney/Cinematico: Magico, orquestal, alegre
          actions.push({ type: "setBpm", value: 90 + Math.floor(Math.random() * 15) });
          actions.push({ type: "setSwing", value: 10 + Math.floor(Math.random() * 15) });
          actions.push({ type: "setHumanize", value: 20 + Math.floor(Math.random() * 15) });
          // Patrones suaves y espaciados
          actions.push({ type: "setPattern", track: "kick", steps: this.pickRandomPattern("disney", "kick") });
          actions.push({ type: "setPattern", track: "snare", steps: this.pickRandomPattern("disney", "snare") });
          actions.push({ type: "setPattern", track: "hihat", steps: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] });
          actions.push({ type: "setPattern", track: "clap", steps: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] });
          // Bass melodico
          actions.push({ type: "setPattern", track: "bass", steps: this.pickRandomPattern("disney", "bass") });
          // Mucho reverb y delay para espacialidad cinematica
          actions.push({ type: "setReverb", value: 0.6 + Math.random() * 0.2 });
          actions.push({ type: "setDelay", value: 0.2 + Math.random() * 0.15 });
          // Armonia mayor (alegre) - variedad de tonalidades
          const majorKeys = ["C", "G", "D", "F", "Bb"];
          actions.push({ type: "setHarmony", key: majorKeys[Math.floor(Math.random() * majorKeys.length)], scale: "major" });
          // Instrumento brillante
          actions.push({ type: "setInstrument", preset: "neon-lead" });
          actions.push({ type: "generateMelody" });
        } else if (lowerText.includes("epic") || lowerText.includes("épico") || lowerText.includes("heroic")) {
          // Epico/Heroico: ostinato de cine épico moderno
          actions.push({ type: "setBpm", value: 80 + Math.floor(Math.random() * 15) });
          actions.push({ type: "setSwing", value: Math.floor(Math.random() * 10) });
          actions.push({ type: "setHumanize", value: 5 + Math.floor(Math.random() * 15) });
          actions.push({ type: "setPattern", track: "kick", steps: this.pickRandomPattern("epic", "kick") });
          actions.push({ type: "setPattern", track: "snare", steps: this.pickRandomPattern("epic", "snare") });
          actions.push({ type: "setPattern", track: "bass", steps: this.pickRandomPattern("epic", "bass") });
          actions.push({ type: "setReverb", value: 0.65 + Math.random() * 0.2 });
          actions.push({ type: "setDelay", value: 0.25 + Math.random() * 0.15 });
          actions.push({ type: "setSidechain", value: 0.3 + Math.random() * 0.3 });
          // Tonalidades épicas
          const epicKeys = ["D", "E", "A", "C", "G"];
          actions.push({ type: "setHarmony", key: epicKeys[Math.floor(Math.random() * epicKeys.length)], scale: "minor" });
          actions.push({ type: "setInstrument", preset: "darkpad" });
        } else if (lowerText.includes("jazz") || lowerText.includes("swing")) {
          actions.push({ type: "setBpm", value: 100 + Math.floor(Math.random() * 25) });
          actions.push({ type: "setSwing", value: 45 + Math.floor(Math.random() * 20) });
          actions.push({ type: "setHumanize", value: 30 + Math.floor(Math.random() * 15) });
          actions.push({ type: "setPattern", track: "kick", steps: this.pickRandomPattern("jazz", "kick") });
          actions.push({ type: "setPattern", track: "snare", steps: this.pickRandomPattern("jazz", "snare") });
          actions.push({ type: "setPattern", track: "hihat", steps: this.pickRandomPattern("jazz", "hihat") });
          actions.push({ type: "setReverb", value: 0.3 + Math.random() * 0.2 });
          // Escalas de jazz
          const jazzScales = ["dorian", "mixolydian", "lydian", "minor"];
          const jazzKeys = ["F", "Bb", "C", "G", "Eb"];
          actions.push({ type: "setHarmony", key: jazzKeys[Math.floor(Math.random() * jazzKeys.length)], scale: jazzScales[Math.floor(Math.random() * jazzScales.length)] });
        } else if (lowerText.includes("ambient") || lowerText.includes("relajante") || lowerText.includes("chill")) {
          detectedGenre = "ambient";
          actions.push({ type: "setBpm", value: 65 + Math.floor(Math.random() * 20) });
          actions.push({ type: "setSwing", value: 5 + Math.floor(Math.random() * 15) });
          actions.push({ type: "setHumanize", value: 10 + Math.floor(Math.random() * 15) });
          actions.push({ type: "setPattern", track: "kick", steps: this.pickRandomPattern("ambient", "kick") });
          actions.push({ type: "setPattern", track: "snare", steps: this.pickRandomPattern("ambient", "snare") });
          actions.push({ type: "setPattern", track: "hihat", steps: this.pickRandomPattern("ambient", "hihat") });
          actions.push({ type: "setPattern", track: "bass", steps: this.pickRandomPattern("ambient", "bass") });
          actions.push({ type: "setReverb", value: 0.75 + Math.random() * 0.2 });
          actions.push({ type: "setDelay", value: 0.35 + Math.random() * 0.2 });
          // Tonalidades relajantes
          const ambientKeys = ["A", "E", "D", "G", "C"];
          const ambientScales = ["minor", "dorian", "lydian"];
          actions.push({ type: "setHarmony", key: ambientKeys[Math.floor(Math.random() * ambientKeys.length)], scale: ambientScales[Math.floor(Math.random() * ambientScales.length)] });
          actions.push({ type: "setInstrument", preset: "darkpad" });
        }

        const autoDjAction = actions.find((action) => action && action.type === "autoDj");
        if (autoDjAction) {
          autoDjAction.genre = detectedGenre || autoDjAction.genre || "mixed";
          if (!Number.isFinite(autoDjAction.bpm) && Number.isFinite(bpmValue)) autoDjAction.bpm = bpmValue;
        }

        if (actions.length > 0) {
          actions.push({ type: "play" });
          console.log("[AI Music] Acciones extraidas del texto:", actions.length);
        }

        return actions;
      },

      executeActions(actions) {
        // Obtener referencias globales (usar window.state para acceso explícito)
        const globalState = window.state || (typeof state !== 'undefined' ? state : {});
        const globalFxDelayWet = typeof fxDelayWet !== 'undefined' ? fxDelayWet : null;
        const globalFxReverbWet = typeof fxReverbWet !== 'undefined' ? fxReverbWet : null;
        const globalTracksSet = typeof TRACKS_SET !== 'undefined' ? TRACKS_SET : new Set();
        const setAutoDjEnabled = typeof setAutoComposerEnabled === "function"
          ? setAutoComposerEnabled
          : (typeof window !== "undefined" && typeof window.setAutoComposerEnabled === "function" ? window.setAutoComposerEnabled : null);
        const applyAutoDjRecipe = typeof applyAutoDjSimpleRecipe === "function"
          ? applyAutoDjSimpleRecipe
          : (typeof window !== "undefined" && typeof window.applyAutoDjSimpleRecipe === "function" ? window.applyAutoDjSimpleRecipe : null);
        const applyAutoDjGenreNow = typeof applyAutoComposerGenreImmediate === "function"
          ? applyAutoComposerGenreImmediate
          : (typeof window !== "undefined" && typeof window.applyAutoComposerGenreImmediate === "function" ? window.applyAutoComposerGenreImmediate : null);
        const refreshAutoDjControls = typeof refreshAutoComposerControls === "function"
          ? refreshAutoComposerControls
          : (typeof window !== "undefined" && typeof window.refreshAutoComposerControls === "function" ? window.refreshAutoComposerControls : null);
        const refreshAutoDjStatus = typeof refreshAutoComposerStatus === "function"
          ? refreshAutoComposerStatus
          : (typeof window !== "undefined" && typeof window.refreshAutoComposerStatus === "function" ? window.refreshAutoComposerStatus : null);

        console.log("[AI Music] ========== EJECUTANDO ACCIONES ==========");
        console.log("[AI Music] Total acciones:", actions.length);
        console.log("[AI Music] Tipos:", actions.map(a => a.type));
        console.log("[AI Music] Acciones completas:", JSON.stringify(actions, null, 2));
        console.log("[AI Music] Estado actual:");
        console.log("  - globalState existe:", !!globalState);
        console.log("  - globalState.patterns:", Object.keys(globalState.patterns || {}));
        console.log("  - arrangementState:", !!window.arrangementState);
        console.log("  - arrangement enabled:", window.arrangementState?.enabled);
        console.log("  - clips actuales:", window.arrangementState?.clips?.length || 0);
        console.log("[AI Music] ==========================================");

        const results = [];
        const wasPlaying = globalState.playing;

        // Agrupar acciones para aplicar de forma más suave
        let needsRestart = false;

        actions.forEach(action => {
          try {
            console.log("[AI Music] Procesando:", action.type, action);
            switch (action.type) {
              case "clearAll":
                // Limpiar todos los patrones y clips antes de cargar algo nuevo
                if (typeof window.clearAllPatternsAndClips === 'function') {
                  window.clearAllPatternsAndClips();
                } else {
                  // Fallback: limpiar manualmente
                  const tracks = ['kick', 'snare', 'hihat', 'bass', 'clap'];
                  tracks.forEach(track => {
                    if (globalState.patterns?.[track]) {
                      globalState.patterns[track] = new Array(16).fill(0);
                    }
                    if (globalState.patternVelocities?.[track]) {
                      globalState.patternVelocities[track] = new Array(64).fill(1);
                    }
                  });
                  if (globalState.hihatOpenness) {
                    globalState.hihatOpenness = new Array(64).fill(0);
                  }
                  // Limpiar notas del instrumento/melodía
                  if (globalState.clipNotes) {
                    globalState.clipNotes = Array.from({ length: 16 }, () => null);
                  }
                  if (globalState.autoComposerHookNotes) {
                    globalState.autoComposerHookNotes = [];
                  }
                  if (globalState.bassNotesByStep) {
                    globalState.bassNotesByStep = Array.from({ length: 16 }, () => null);
                  }
                  // Desactivar autoComposer y clip de instrumento
                  if (globalState.autoComposerEnabled !== undefined) {
                    globalState.autoComposerEnabled = false;
                  }
                  if (globalState.clipEnabled !== undefined) {
                    globalState.clipEnabled = false;
                  }
                  if (window.arrangementState?.clips) {
                    window.arrangementState.clips = [];
                  }
                }
                results.push("Limpiado");
                break;

              case "setBpm":
                // Guardar cambio de BPM para aplicar gradualmente
                const targetBpm = Math.max(60, Math.min(200, action.value));
                const currentBpm = globalState.bpm;

                // Transición gradual de BPM (20 pasos en 500ms)
                if (wasPlaying && Math.abs(targetBpm - currentBpm) > 5) {
                  // Cancelar transición anterior si existe
                  var reg = getTimerReg();
                  if (bpmTransitionTimer) {
                    if (reg) reg.clear(bpmTransitionTimer);
                    else clearInterval(bpmTransitionTimer);
                  }
                  const steps = 20;
                  const stepTime = 25;
                  const bpmStep = (targetBpm - currentBpm) / steps;
                  let stepCount = 0;
                  var bpmCallback = () => {
                    stepCount++;
                    globalState.bpm = Math.round(currentBpm + (bpmStep * stepCount));
                    const tempoEl = document.getElementById("tempo");
                    if (tempoEl) tempoEl.value = globalState.bpm;
                    if (stepCount >= steps) {
                      if (reg) reg.clear(bpmTransitionTimer);
                      else clearInterval(bpmTransitionTimer);
                      bpmTransitionTimer = null;
                      globalState.bpm = targetBpm;
                      if (tempoEl) tempoEl.value = targetBpm;
                    }
                  };
                  if (reg) {
                    bpmTransitionTimer = reg.setInterval(bpmCallback, stepTime, "ai-music");
                  } else {
                    bpmTransitionTimer = setInterval(bpmCallback, stepTime);
                  }
                } else {
                  globalState.bpm = targetBpm;
                  const tempoEl = document.getElementById("tempo");
                  if (tempoEl) {
                    tempoEl.value = globalState.bpm;
                    tempoEl.dispatchEvent(new Event("input", { bubbles: true }));
                  }
                }
                results.push(`BPM: ${targetBpm}`);
                break;

              case "setSwing":
                globalState.swing = Math.max(0, Math.min(1, action.value > 1 ? action.value / 100 : action.value));
                const swingEl = document.getElementById("swing");
                if (swingEl) {
                  swingEl.value = globalState.swing;
                  swingEl.dispatchEvent(new Event("input", { bubbles: true }));
                }
                results.push(`Swing: ${Math.round(globalState.swing * 100)}%`);
                break;

              case "setHumanize":
                globalState.humanize = Math.max(0, Math.min(1, action.value > 1 ? action.value / 100 : action.value));
                const humEl = document.getElementById("humanize");
                if (humEl) {
                  humEl.value = globalState.humanize;
                  humEl.dispatchEvent(new Event("input", { bubbles: true }));
                }
                results.push(`Humanize: ${Math.round(globalState.humanize * 100)}%`);
                break;

              case "setSidechain":
                globalState.sidechain = Math.max(0, Math.min(1, action.value));
                const scEl = document.getElementById("sidechain");
                if (scEl) {
                  scEl.value = globalState.sidechain;
                  scEl.dispatchEvent(new Event("input", { bubbles: true }));
                }
                results.push(`Sidechain: ${(globalState.sidechain * 100).toFixed(0)}%`);
                break;

              case "setPattern":
                console.log("[AI DEBUG setPattern] Track:", action.track, "Steps:", action.steps);
                console.log("[AI DEBUG setPattern] globalState.patterns existe:", !!globalState.patterns);
                console.log("[AI DEBUG setPattern] patternBank existe:", !!globalState.patternBank);

                // Verificar si el track existe, si no, crearlo
                if (globalState.patterns && action.steps) {
                  // Si el track no existe en patterns, inicializarlo
                  if (!globalState.patterns[action.track]) {
                    console.log("[AI DEBUG setPattern] Creando nuevo track en patterns:", action.track);
                    globalState.patterns[action.track] = new Array(16).fill(false);
                  }

                  // Convertir a booleanos y guardar
                  const boolPattern = action.steps.slice(0, 16).map(v => v === 1 || v === true);
                  globalState.patterns[action.track] = boolPattern;
                  console.log("[AI DEBUG setPattern] Patrón aplicado a state.patterns:", boolPattern);

                  // *** IMPORTANTE: También guardar en patternBank para que el scheduler lo encuentre ***
                  if (!globalState.patternBank) globalState.patternBank = {};
                  if (!globalState.patternBank[action.track]) {
                    globalState.patternBank[action.track] = [];
                  }
                  // Guardar/actualizar en patternBank[0] (patrón por defecto)
                  const patternId = action.patternId ?? 0;
                  if (!globalState.patternBank[action.track][patternId]) {
                    globalState.patternBank[action.track][patternId] = {
                      name: `AI Pattern ${patternId + 1}`,
                      steps: boolPattern
                    };
                  } else {
                    globalState.patternBank[action.track][patternId].steps = boolPattern;
                  }
                  console.log("[AI DEBUG setPattern] Patrón guardado en patternBank[" + action.track + "][" + patternId + "]");

                  // Actualizar UI del mixer
                  const container = document.querySelector(`[data-track="${action.track}"] .steps, .steps[data-track="${action.track}"]`);
                  console.log("[AI DEBUG setPattern] Container encontrado:", container ? "sí" : "no");
                  if (container) {
                    container.querySelectorAll(".step").forEach((el, i) => {
                      el.classList.toggle("active", boolPattern[i]);
                    });
                  }

                  // FIX dead-call: renderPatterns nunca existió (la rejilla no se
                  // refrescaba tras setPattern del AI). Refresh vivo:
                  if (typeof requestStepGridVisualRefresh === "function") {
                    requestStepGridVisualRefresh();
                  }

                  // Crear clip en el arrangement si está habilitado
                  const arrState = window.arrangementState;
                  console.log("[AI DEBUG setPattern] arrangementState enabled:", arrState?.enabled);
                  console.log("[AI DEBUG setPattern] clips actuales:", arrState?.clips?.length || 0);

                  if (arrState && arrState.enabled) {
                    const clipTrackId = action.track;
                    // Verificar si ya existe un clip para este track
                    const existingClip = arrState.clips?.find(c => c.trackId === clipTrackId && !c.isAudio);
                    console.log("[AI DEBUG setPattern] Clip existente:", existingClip ? existingClip.id : "ninguno");

                    if (!existingClip) {
                      // Crear clip nuevo para los primeros 8 compases
                      const loopEnd = Math.max(8, arrState.loopEnd || 8);
                      console.log("[AI DEBUG setPattern] Creando clip, bars 0-" + loopEnd);

                      if (typeof window.createArrangementClip === "function") {
                        const newClip = window.createArrangementClip(clipTrackId, clipTrackId, 0, loopEnd);
                        // *** IMPORTANTE: Asignar patternId para que el scheduler encuentre el patrón ***
                        newClip.patternId = patternId;
                        newClip.pattern = boolPattern; // También guardar directamente por compatibilidad
                        arrState.clips.push(newClip);
                        console.log("[AI DEBUG setPattern] Clip creado con patternId:", patternId);
                      }
                    } else {
                      // Actualizar patrón del clip existente
                      existingClip.patternId = patternId;
                      existingClip.pattern = boolPattern;
                      console.log("[AI DEBUG setPattern] Clip actualizado, patternId:", patternId);
                    }

                    // Invalidar caché del scheduler
                    if (typeof window.invalidateActiveClipCache === "function") {
                      window.invalidateActiveClipCache();
                    }

                    // Actualizar UI del arrangement
                    if (typeof window.updateArrangementUI === "function") {
                      window.updateArrangementUI();
                    }
                  }

                  results.push(`[${action.track.toUpperCase()}]`);
                } else {
                  console.log("[AI DEBUG setPattern] SKIP - sin patterns o steps");
                }
                break;

              case "setDelay":
                globalState.returnDelayLevel = Math.max(0, Math.min(1, action.value > 1 ? action.value / 100 : action.value));
                if (globalFxDelayWet) globalFxDelayWet.gain.value = globalState.returnDelayLevel;
                const delEl = document.getElementById("returnDelayLevel");
                if (delEl) {
                  delEl.value = globalState.returnDelayLevel;
                  delEl.dispatchEvent(new Event("input", { bubbles: true }));
                }
                results.push(`Delay: ${(globalState.returnDelayLevel * 100).toFixed(0)}%`);
                break;

              case "setReverb":
                globalState.returnReverbLevel = Math.max(0, Math.min(1, action.value > 1 ? action.value / 100 : action.value));
                if (globalFxReverbWet) globalFxReverbWet.gain.value = globalState.returnReverbLevel;
                const revEl = document.getElementById("returnReverbLevel");
                if (revEl) {
                  revEl.value = globalState.returnReverbLevel;
                  revEl.dispatchEvent(new Event("input", { bubbles: true }));
                }
                results.push(`Reverb: ${(globalState.returnReverbLevel * 100).toFixed(0)}%`);
                break;

              case "setFuzz":
                globalState.masterFuzz = Math.max(0, Math.min(1, action.value > 1 ? action.value / 100 : action.value));
                if (typeof setMasterFuzz === "function") setMasterFuzz(globalState.masterFuzz);
                const fuzzEl = document.getElementById("masterFuzz");
                if (fuzzEl) {
                  fuzzEl.value = globalState.masterFuzz;
                  fuzzEl.dispatchEvent(new Event("input", { bubbles: true }));
                }
                results.push(`Fuzz: ${(globalState.masterFuzz * 100).toFixed(0)}%`);
                break;

              case "setInstrument":
                if (typeof applyInstrumentPreset === "function") {
                  applyInstrumentPreset(action.preset);
                  // Activar clip y reproducción
                  globalState.clipEnabled = true;
                  if (typeof refreshClipButtons === "function") refreshClipButtons();
                  if (typeof updateClipStatus === "function") updateClipStatus();
                  results.push(`[INST] ${action.preset}`);
                }
                break;

              case "applyStyle":
                if (action.style && typeof applyStylePreset === "function") {
                  applyStylePreset(action.style);
                  results.push(`[STYLE] ${action.style}`);
                }
                break;

              case "setVolume":
                if (action.track && globalTracksSet.has(action.track)) {
                  const channelPanel = document.querySelector(`.channel[data-channel="${action.track}"]`);
                  const volInput = channelPanel?.querySelector(".vol");
                  if (volInput) {
                    const normalizedVal = Math.max(0, Math.min(1, action.value));
                    volInput.value = normalizedVal;
                    volInput.dispatchEvent(new Event("input", { bubbles: true }));
                    results.push(`Vol ${action.track}: ${Math.round(normalizedVal * 100)}%`);
                  }
                }
                break;

              case "setFilter":
                if (action.track && globalTracksSet.has(action.track)) {
                  const channelPanel = document.querySelector(`.channel[data-channel="${action.track}"]`);
                  const filterInput = channelPanel?.querySelector(".filter");
                  if (filterInput) {
                    const filterVal = Math.max(200, Math.min(12000, action.value));
                    filterInput.value = filterVal;
                    filterInput.dispatchEvent(new Event("input", { bubbles: true }));
                    results.push(`Filter ${action.track}: ${filterVal}Hz`);
                  }
                }
                break;

              case "setPan":
                if (action.track && globalTracksSet.has(action.track)) {
                  const channelPanel = document.querySelector(`.channel[data-channel="${action.track}"]`);
                  const panInput = channelPanel?.querySelector(".pan");
                  if (panInput) {
                    const panVal = Math.max(-1, Math.min(1, action.value));
                    panInput.value = panVal;
                    panInput.dispatchEvent(new Event("input", { bubbles: true }));
                    results.push(`Pan ${action.track}: ${panVal > 0 ? "R" : panVal < 0 ? "L" : "C"}${Math.abs(Math.round(panVal * 100))}%`);
                  }
                }
                break;

              case "muteTrack":
                if (action.track && globalTracksSet.has(action.track)) {
                  if (globalState.muted && !globalState.muted.has(action.track)) {
                    globalState.muted.add(action.track);
                    if (typeof updateChannelButtonState === "function") updateChannelButtonState(action.track);
                    results.push(`[MUTE] ${action.track}`);
                  }
                }
                break;

              case "unmuteTrack":
                if (action.track && globalTracksSet.has(action.track)) {
                  if (globalState.muted && globalState.muted.has(action.track)) {
                    globalState.muted.delete(action.track);
                    if (typeof updateChannelButtonState === "function") updateChannelButtonState(action.track);
                    results.push(`[UNMUTE] ${action.track}`);
                  }
                }
                break;

              case "setDrive":
                const driveVal = Math.max(0, Math.min(30, action.value));
                if (typeof setDrive === "function") setDrive(driveVal);
                const driveInput = document.getElementById("drive");
                if (driveInput) {
                  driveInput.value = driveVal;
                  driveInput.dispatchEvent(new Event("input", { bubbles: true }));
                }
                results.push(`Drive: ${driveVal}`);
                break;

              case "setMasterVol":
                const masterVolVal = Math.max(0, Math.min(1, action.value));
                globalState.masterVolume = masterVolVal;
                const masterVolInput = document.getElementById("masterVol") || document.getElementById("masterVolume");
                if (masterVolInput) {
                  masterVolInput.value = masterVolVal;
                  masterVolInput.dispatchEvent(new Event("input", { bubbles: true }));
                }
                results.push(`Master: ${Math.round(masterVolVal * 100)}%`);
                break;

              case "setRealInstrument":
                if (action.bank && typeof loadInstrumentSamplerBank === "function") {
                  // Alias para instrumentos comunes que la IA puede pedir
                  const bankAliases = {
                    "piano": "accordion",
                    "piano-grand": "accordion",
                    "keys": "accordion",
                    "keyboard": "accordion",
                    "strings": "violin",
                    "bass": "bass-electric",
                    "guitar": "guitar-spanish",
                    "violin-strings": "violin",
                    "cello-strings": "cello",
                    "electric-guitar": "guitar-electric",
                    "spanish-guitar": "guitar-spanish",
                    "acoustic-guitar": "guitar-spanish",
                  };
                  let bankKey = action.bank.toLowerCase();
                  if (bankAliases[bankKey]) {
                    console.log(`[AI Music] Bank alias: ${action.bank} -> ${bankAliases[bankKey]}`);
                    bankKey = bankAliases[bankKey];
                  }
                  const validBanks = ["accordion-real", "accordion", "guitar-electric", "guitar-spanish", "bass-electric", "trumpet", "violin", "cello", "none"];
                  if (validBanks.includes(bankKey)) {
                    const normalizedBank = typeof normalizeRealSamplerBankKey === "function"
                      ? normalizeRealSamplerBankKey(bankKey)
                      : bankKey;
                    globalState.instrumentSamplerBank = normalizedBank;
                    globalState.instrumentPreset = "mic-sample";
                    const bankSelect = document.getElementById("instrumentSamplerBank");
                    if (bankSelect) bankSelect.value = normalizedBank;
                    const presetSelect = document.getElementById("instrumentSelect");
                    if (presetSelect) presetSelect.value = "mic-sample";

                    loadInstrumentSamplerBank(normalizedBank, true).then(() => {
                      console.log(`[AI Music] Real instrument loaded: ${normalizedBank}`);
                    }).catch(e => console.warn(`[AI Music] Error loading ${normalizedBank}:`, e));
                    results.push(`[SAMPLER] ${normalizedBank}`);
                  } else {
                    // Fallback al acordeón si el banco no es válido
                    console.warn(`[AI Music] Unknown bank: ${action.bank}, using accordion fallback`);
                    loadInstrumentSamplerBank("accordion", true);
                    results.push(`[SAMPLER] accordion (fallback)`);
                  }
                }
                break;

              case "setKickTune":
                const tuneVal = Math.max(-24, Math.min(8, action.value));
                globalState.kickTune = tuneVal;
                const kickTuneInput = document.getElementById("kickTune");
                if (kickTuneInput) {
                  kickTuneInput.value = tuneVal;
                  kickTuneInput.dispatchEvent(new Event("input", { bubbles: true }));
                }
                results.push(`Kick Tune: ${tuneVal > 0 ? "+" : ""}${tuneVal}`);
                break;

              case "setKickBoom":
                const boomVal = Math.max(0, Math.min(1, action.value));
                globalState.kickBoom = boomVal;
                const kickBoomInput = document.getElementById("kickBoom");
                if (kickBoomInput) {
                  kickBoomInput.value = boomVal;
                  kickBoomInput.dispatchEvent(new Event("input", { bubbles: true }));
                }
                results.push(`Kick Boom: ${Math.round(boomVal * 100)}%`);
                break;

              case "setHarmony":
                globalState.harmonyKey = action.key || "C";
                globalState.harmonyScale = action.scale || "minor";
                const keyEl = document.getElementById("harmonyKey");
                const scaleEl = document.getElementById("harmonyScale");
                if (keyEl) {
                  keyEl.value = globalState.harmonyKey;
                  keyEl.dispatchEvent(new Event("change", { bubbles: true }));
                }
                if (scaleEl) {
                  scaleEl.value = globalState.harmonyScale;
                  scaleEl.dispatchEvent(new Event("change", { bubbles: true }));
                }
                results.push(`[KEY] ${action.key} ${action.scale}`);
                break;

              case "autoDj":
              case "autoDjRecipe": {
                const genreAliasesMap = {
                  "hard techno": "hardtechno",
                  "hard-techno": "hardtechno",
                  "dnb": "drumandbass",
                  "drum and bass": "drumandbass",
                  "drum&bass": "drumandbass",
                  "drum n bass": "drumandbass",
                  "lo-fi": "lofi",
                  "afrobeat": "afrobeats",
                  "synth wave": "synthwave",
                  "hard core": "hardcore"
                };
                const normalizeGenre = (rawGenre) => {
                  const next = String(rawGenre || "").trim().toLowerCase();
                  const mapped = genreAliasesMap[next] || next;
                  const stylePools = (typeof AUTO_COMPOSER_STYLE_POOLS === "object" && AUTO_COMPOSER_STYLE_POOLS)
                    ? AUTO_COMPOSER_STYLE_POOLS
                    : null;
                  if (stylePools && Object.prototype.hasOwnProperty.call(stylePools, mapped)) return mapped;
                  return (stylePools && Object.prototype.hasOwnProperty.call(stylePools, "mixed")) ? "mixed" : (mapped || "mixed");
                };
                const requestedMode = String(action.mode || "continuous").toLowerCase();
                const continuous = requestedMode !== "beat";
                const shouldEnable = action.enabled !== false;
                const recipeOptions = {
                  prompt: action.prompt || "",
                  genre: normalizeGenre(action.genre || globalState.autoComposerGenre || "mixed"),
                  bpm: Number.isFinite(action.bpm) ? action.bpm : globalState.bpm,
                  bars: Number.isFinite(action.bars) ? action.bars : globalState.autoDjSimpleBars,
                  surprise: Boolean(action.surprise),
                  variation: Boolean(action.variation),
                  energyBoost: Boolean(action.energyBoost)
                };

                if (!shouldEnable) {
                  if (setAutoDjEnabled) setAutoDjEnabled(false);
                  results.push("[AUTO DJ] off");
                  break;
                }

                if (!continuous) {
                  if (setAutoDjEnabled) setAutoDjEnabled(false);
                  results.push("[AUTO DJ] beat mode");
                  break;
                }

                if (applyAutoDjRecipe) {
                  applyAutoDjRecipe(recipeOptions);
                } else {
                  if (action.genre && applyAutoDjGenreNow) {
                    applyAutoDjGenreNow(String(action.genre), { smoothTransition: true });
                  }
                  if (setAutoDjEnabled) setAutoDjEnabled(true);
                  if (refreshAutoDjControls) refreshAutoDjControls();
                  if (refreshAutoDjStatus) refreshAutoDjStatus(`ai autodj ${recipeOptions.genre}`);
                }
                if (!globalState.playing && typeof start === "function") start();
                results.push(`[AUTO DJ] continuous ${recipeOptions.genre}`);
                break;
              }

              case "generateMelody":
                if (typeof HarmonyEngine !== "undefined" && HarmonyEngine.applyBassLineToPattern) {
                  HarmonyEngine.applyBassLineToPattern();
                  HarmonyEngine.advanceProgression();
                  results.push("Melodía generada");
                }
                break;

              case "setEq":
                if (action.low !== undefined && typeof masterEqLowNode !== 'undefined') masterEqLowNode.gain.value = (action.low - 1) * 12;
                if (action.mid !== undefined && typeof masterEqMidNode !== 'undefined') masterEqMidNode.gain.value = (action.mid - 1) * 12;
                if (action.high !== undefined && typeof masterEqHighNode !== 'undefined') masterEqHighNode.gain.value = (action.high - 1) * 12;
                results.push("EQ ✓");
                break;

              case "play":
                // Solo iniciar si no está reproduciendo
                if (!globalState.playing && typeof start === "function") {
                  start();
                  results.push("[PLAY]");
                }
                break;

              case "stop":
                if (globalState.playing && typeof stop === "function") {
                  stop();
                  results.push("[STOP]");
                }
                break;

              // === ROCK/METAL ACTIONS ===
              case "setStepVelocity":
              case "setGhostNote":
                if (action.track && globalState.patternVelocities && globalState.patternVelocities[action.track]) {
                  const stepIndex = Math.max(0, Math.min(63, action.step || 0));
                  const velocity = Math.max(0.1, Math.min(1.5, action.velocity || 1));
                  globalState.patternVelocities[action.track][stepIndex] = velocity;
                  results.push(`[${action.track}] step ${stepIndex} vel: ${velocity}`);
                }
                break;

              case "setHihatOpenness":
              case "setHihatOpen":
                if (globalState.hihatOpenness) {
                  const stepIndex = Math.max(0, Math.min(63, action.step || 0));
                  const openness = Math.max(0, Math.min(1, action.openness || 0));
                  globalState.hihatOpenness[stepIndex] = openness;
                  results.push(`[HH] step ${stepIndex} open: ${Math.round(openness * 100)}%`);
                }
                break;

              case "loadRiffPreset":
                if (action.preset && typeof window.loadRiffPreset === "function") {
                  const trackId = action.track || "guitar";
                  window.loadRiffPreset(trackId, action.preset);
                  if (globalState.riffSequencer) {
                    globalState.riffSequencer.enabled = true;
                    globalState.riffSequencer.activeRiffs[trackId] = action.preset;
                  }
                  results.push(`[RIFF] ${trackId}: ${action.preset}`);
                }
                break;

              case "setWahWah":
                if (globalState.wahWah) {
                  if (typeof action.enabled === "boolean") {
                    globalState.wahWah.enabled = action.enabled;
                    if (typeof window.setWahWahEnabled === "function") {
                      window.setWahWahEnabled(action.enabled);
                    }
                  }
                  if (action.mode) {
                    globalState.wahWah.mode = action.mode;
                    if (typeof window.setWahWahMode === "function") {
                      window.setWahWahMode(action.mode);
                    }
                  }
                  if (typeof action.lfoRate === "number") {
                    globalState.wahWah.lfoRate = action.lfoRate;
                    if (typeof window.setWahWahLfoRate === "function") {
                      window.setWahWahLfoRate(action.lfoRate);
                    }
                  }
                  if (typeof action.resonance === "number") {
                    globalState.wahWah.resonance = action.resonance;
                    if (typeof window.setWahWahResonance === "function") {
                      window.setWahWahResonance(action.resonance);
                    }
                  }
                  results.push(`[WAH] ${action.enabled ? "ON" : "OFF"} ${action.mode || ""}`);
                }
                break;

              case "setPitchShifter":
                if (globalState.pitchShifter) {
                  if (typeof action.enabled === "boolean") {
                    globalState.pitchShifter.enabled = action.enabled;
                    if (typeof window.setPitchShifterEnabled === "function") {
                      window.setPitchShifterEnabled(action.enabled);
                    }
                  }
                  if (typeof action.semitones === "number") {
                    globalState.pitchShifter.semitones = action.semitones;
                    if (typeof window.setPitchShifterSemitones === "function") {
                      window.setPitchShifterSemitones(action.semitones);
                    }
                  }
                  if (action.mode) {
                    globalState.pitchShifter.mode = action.mode;
                    if (typeof window.setPitchShifterMode === "function") {
                      window.setPitchShifterMode(action.mode);
                    }
                  }
                  results.push(`[PITCH] ${action.semitones || 0} st ${action.mode || ""}`);
                }
                break;

              case "setKillSwitch":
              case "setKillSwitchPattern":
                if (globalState.killSwitch) {
                  if (typeof action.enabled === "boolean") {
                    globalState.killSwitch.enabled = action.enabled;
                    if (typeof window.setKillSwitchEnabled === "function") {
                      window.setKillSwitchEnabled(action.enabled);
                    }
                  }
                  if (Array.isArray(action.pattern)) {
                    globalState.killSwitch.pattern = action.pattern.slice(0, 16);
                    if (typeof window.setKillSwitchPattern === "function") {
                      window.setKillSwitchPattern(action.pattern);
                    }
                  }
                  results.push(`[KILLSW] ${action.enabled ? "ON" : "OFF"}`);
                }
                break;
            }
          } catch (e) {
            console.error(`[AI Music] Error en acción ${action.type}:`, e);
          }
        });

        // Si estaba reproduciendo y se detuvo inesperadamente, reiniciar suavemente
        if (wasPlaying && !globalState.playing) {
          const hasStopAction = actions.some(a => a.type === "stop");
          if (!hasStopAction) {
            // Reinicio suave después de un pequeño delay
            setTimeout(() => {
              if (!globalState.playing && typeof start === "function") {
                start();
              }
            }, 50);
          }
        }

        // Si hay acción de play pero ya estaba corriendo, no hacer nada (transición seamless)
        const hasPlayAction = actions.some(a => a.type === "play");
        if (hasPlayAction && !wasPlaying && !globalState.playing && typeof start === "function") {
          start();
          results.push("[PLAY]");
        }

        if (results.length > 0) {
          this.showActionResults(results);
        }

        if (typeof pushUndoStateDebounced === "function") {
          pushUndoStateDebounced("AI Music Creator");
        }
      },

      showActionResults(results) {
        // Mostrar en el mensaje del chat (texto pequeño)
        const container = document.getElementById("aiChatMessages");
        const lastMessage = container?.lastElementChild;

        if (lastMessage?.classList.contains("ai-message-ai")) {
          const content = lastMessage.querySelector(".ai-message-content");
          if (content) {
            const resultEl = document.createElement("div");
            resultEl.className = "ai-action-result";
            resultEl.innerHTML = `✅ ${results.map((resultado) => esc(resultado)).join(" • ")}`;
            content.appendChild(resultEl);
          }
        }

        // Mostrar panel de feedback visual con badges
        this.showChangesFeedbackPanel(results);
      },

      showChangesFeedbackPanel(results) {
        const feedbackPanel = document.getElementById("aiChangesFeedback");
        const changesList = document.getElementById("aiChangesList");
        const changesCount = document.getElementById("aiChangesCount");

        if (!feedbackPanel || !changesList) return;

        // Limpiar lista anterior
        changesList.innerHTML = "";

        // Categorizar los resultados y crear badges
        const badges = results.map(result => {
          const resultText = String(result);
          let badgeType = "default";
          let icon = "⚡";
          let label = "";
          let value = resultText;

          // Detectar tipo de cambio
          if (resultText.includes("BPM")) {
            badgeType = "bpm";
            icon = "🎵";
            label = "BPM";
            value = resultText.replace("BPM:", "").replace("BPM", "").trim();
          } else if (resultText.includes("[STYLE]") || resultText.includes("Style")) {
            badgeType = "style";
            icon = "🎨";
            label = "Estilo";
            value = resultText.replace("[STYLE]", "").trim();
          } else if (resultText.includes("Delay") || resultText.includes("Reverb") || resultText.includes("Fuzz") || resultText.includes("Drive") || resultText.includes("Sidechain")) {
            badgeType = "fx";
            icon = "🔊";
            const parts = resultText.split(":");
            label = parts[0]?.trim() || "FX";
            value = parts[1]?.trim() || resultText;
          } else if (resultText.includes("[INST]") || resultText.includes("[SAMPLER]")) {
            badgeType = "inst";
            icon = "🎹";
            label = "Inst";
            value = resultText.replace("[INST]", "").replace("[SAMPLER]", "").trim();
          } else if (resultText.includes("[KEY]") || resultText.includes("Melodía")) {
            badgeType = "harmony";
            icon = "🎼";
            label = "Armonía";
            value = resultText.replace("[KEY]", "").replace("Melodía", "").trim() || "✓";
          } else if (resultText.includes("[AUTO DJ]")) {
            badgeType = "autodj";
            icon = "🤖";
            label = "Auto DJ";
            value = resultText.replace("[AUTO DJ]", "").trim();
          } else if (resultText.includes("[PLAY]")) {
            badgeType = "play";
            icon = "▶️";
            label = "";
            value = "Play";
          } else if (resultText.includes("[STOP]")) {
            badgeType = "play";
            icon = "⏹️";
            label = "";
            value = "Stop";
          } else if (resultText.includes("[MUTE]")) {
            badgeType = "mute";
            icon = "🔇";
            label = "Mute";
            value = resultText.replace("[MUTE]", "").trim();
          } else if (resultText.includes("[UNMUTE]")) {
            badgeType = "track";
            icon = "🔊";
            label = "Unmute";
            value = resultText.replace("[UNMUTE]", "").trim();
          } else if (resultText.match(/^\[.*\]$/)) {
            badgeType = "track";
            icon = "🥁";
            label = "Pattern";
            value = resultText.replace(/[\[\]]/g, "");
          } else if (resultText.includes("Swing") || resultText.includes("Humanize")) {
            badgeType = "fx";
            icon = "🎚️";
            const parts = resultText.split(":");
            label = parts[0]?.trim() || "";
            value = parts[1]?.trim() || resultText;
          } else if (resultText.includes("Vol ") || resultText.includes("Filter ") || resultText.includes("Pan ")) {
            badgeType = "track";
            icon = "🎛️";
            const parts = resultText.split(":");
            label = parts[0]?.trim() || "";
            value = parts[1]?.trim() || resultText;
          } else if (resultText.includes("Kick") || resultText.includes("Master")) {
            badgeType = "track";
            icon = "🔈";
            const parts = resultText.split(":");
            label = parts[0]?.trim() || "";
            value = parts[1]?.trim() || resultText;
          }

          return { badgeType, icon, label, value };
        });

        // Crear badges HTML
        badges.forEach(badge => {
          const badgeEl = document.createElement("span");
          badgeEl.className = `ai-change-badge type-${badge.badgeType}`;
          badgeEl.innerHTML = `
            <span class="ai-change-icon">${esc(badge.icon)}</span>
            ${badge.label ? `<span class="ai-change-label">${esc(badge.label)}</span>` : ""}
            <span class="ai-change-value">${esc(badge.value)}</span>
          `;
          changesList.appendChild(badgeEl);
        });

        // Actualizar contador
        if (changesCount) {
          changesCount.textContent = badges.length;
        }

        // Mostrar panel con animación
        feedbackPanel.classList.remove("hidden");
        feedbackPanel.classList.add("showing");

        // Ocultar después de 8 segundos
        var reg = getTimerReg();
        if (this.changesFeedbackTimer) {
          if (reg) reg.clear(this.changesFeedbackTimer);
          else clearTimeout(this.changesFeedbackTimer);
        }
        var self = this;
        var feedbackCallback = function() {
          feedbackPanel.classList.add("hidden");
          feedbackPanel.classList.remove("showing");
        };
        if (reg) {
          this.changesFeedbackTimer = reg.setTimeout(feedbackCallback, 8000, "ai-music");
        } else {
          this.changesFeedbackTimer = setTimeout(feedbackCallback, 8000);
        }
      },

      addMessage(type, content, actions = null) {
        const container = document.getElementById("aiChatMessages");
        if (!container) return;

        const messageEl = document.createElement("div");
        messageEl.className = `ai-message ai-message-${type}`;

        const avatar = type === "user" ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>' : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="3"/><path d="M12 8v3M7 15h.01M17 15h.01M10 18h4"/></svg>';

        // Crear botón para aplicar acciones manualmente si no está autoApply
        let actionsHtml = "";
        if (actions?.length > 0 && !this.autoApply) {
          actionsHtml = `<button class="btn btn-small ai-apply-btn" style="margin-top:0.5rem;font-size:0.7rem;">Aplicar ${actions.length} acciones</button>`;
        }

        messageEl.innerHTML = `
          <span class="ai-avatar">${avatar}</span>
          <div class="ai-message-content">${this.formatMessage(content)}${actionsHtml}</div>
        `;

        // Añadir event listener al botón si existe
        if (actions?.length > 0 && !this.autoApply) {
          const btn = messageEl.querySelector(".ai-apply-btn");
          if (btn) {
            btn.addEventListener("click", () => {
              this.executeActions(actions);
              btn.disabled = true;
              btn.textContent = "Aplicado ✓";
            });
          }
        }

        container.appendChild(messageEl);
        container.scrollTop = container.scrollHeight;
      },

      formatMessage(content) {
        // Escapar PRIMERO: el markdown de abajo solo añade etiquetas conocidas
        // (<strong>/<em>/<code>/<br>), así que el texto de fuera nunca entra como HTML.
        return esc(content)
          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
          .replace(/\*(.*?)\*/g, '<em>$1</em>')
          .replace(/`([^`]+)`/g, '<code>$1</code>')
          .replace(/\n/g, '<br>');
      },

      showTypingIndicator() {
        const container = document.getElementById("aiChatMessages");
        if (!container) return;

        const el = document.createElement("div");
        el.className = "ai-message ai-message-ai ai-typing-container";
        el.id = "aiTypingIndicator";
        el.innerHTML = `
          <span class="ai-avatar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="3"/><path d="M12 8v3M7 15h.01M17 15h.01M10 18h4"/></svg></span>
          <div class="ai-message-content">
            <div class="ai-typing"><span></span><span></span><span></span></div>
          </div>
        `;
        container.appendChild(el);
        container.scrollTop = container.scrollHeight;
      },

      hideTypingIndicator() {
        document.getElementById("aiTypingIndicator")?.remove();
      },

      updateStatus(text, type = "default") {
        const indicator = document.getElementById("aiStatusIndicator");
        const statusText = indicator?.querySelector(".ai-status-text");
        if (indicator) indicator.className = `ai-status-indicator ${type}`;
        if (statusText) statusText.textContent = text;
        this.lastStatusText = text;
        this.lastStatusType = type;
        this.renderConnectionDiagnostics();
      },

      clearChat() {
        const container = document.getElementById("aiChatMessages");
        if (!container) return;

        const welcome = container.querySelector(".ai-message-system");
        container.innerHTML = "";
        if (welcome) container.appendChild(welcome);

        this.conversationHistory = [];
        this.updateStatus("Chat limpiado", "success");
      }
    };

    // ============================================
    // FUNCIÓN DE INICIALIZACIÓN
    // ============================================

    function initAIMusicCreator() {
      AIMusicCreator.init();
    }

    // ============================================
    // EXPORTAR
    // ============================================

    if (typeof module !== 'undefined' && module.exports) {
      module.exports = { AIMusicCreator, initAIMusicCreator };
    }

    if (typeof window !== 'undefined') {
      window.AIMusicCreator = AIMusicCreator;
      window.initAIMusicCreator = initAIMusicCreator;
    }

})();
