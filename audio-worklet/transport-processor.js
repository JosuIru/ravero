class NGTransportProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bpm = 120;
    // lookAhead unificado: 80ms = balance entre latencia y precisión
    // (valores más bajos = menor latencia, valores más altos = más tolerancia a jitter)
    this.lookAhead = 0.08;
    this.totalSteps = 16;
    this.stepsPerBeat = 4;
    this.currentStep = 0;
    this.stepCounter = 0;
    this.nextStepTime = 0;
    this.running = false;

    // === ARRANGEMENT MODE: Variables para timeline/arrangement ===
    this.arrangementMode = false;
    this.arrangementLength = 0;  // Longitud total en steps
    this.absoluteStep = 0;       // Posición absoluta en el arrangement
    this.loopEnabled = false;
    this.loopStart = 0;          // Step de inicio del loop
    this.loopEnd = 0;            // Step de fin del loop

    // === PATTERN LENGTH: Soporte para patrones de longitud variable ===
    this.patternLengths = {};    // Longitud por pista: { kick: 16, snare: 32, ... }
    this.patternKeys = [];       // Cache de keys para evitar Object.entries() en process()
    this.trackStepsCache = {};   // Objeto reutilizable para evitar GC
    this.hasPatternLengths = false; // Flag para evitar Object.keys().length
    this.lcmLength = 16;         // LCM de todas las longitudes (para sincronización)

    // === SWING: Groove/shuffle para steps pares/impares ===
    this.swingAmount = 0;        // 0-100, donde 50 = neutral, 100 = máximo swing
    this.swingGrid = 8;          // 8 = aplica a 1/8, 16 = aplica a 1/16
    this.humanize = 0;           // 0-50ms de variación aleatoria

    this.port.onmessage = (event) => this.handleMessage(event.data);
  }

  handleMessage(data) {
    if (!data || typeof data !== "object") return;
    const type = data.type;

    if (type === "config") {
      this.setConfig(data);
      return;
    }

    if (type === "setBpm") {
      this.setBpm(data.bpm);
      return;
    }

    if (type === "start") {
      this.setConfig(data);
      const startTime = Number(data.startTime);
      this.nextStepTime = Number.isFinite(startTime) ? Math.max(0, startTime) : currentFrame / sampleRate;
      const absoluteStep = Number(data.absoluteStep);
      const step = Number(data.step);
      if (Number.isFinite(absoluteStep) && absoluteStep >= 0) {
        this.absoluteStep = Math.floor(absoluteStep);
        this.currentStep = this.absoluteStep % this.totalSteps;
      } else {
        this.currentStep = Number.isFinite(step) ? this.clampStep(step) : 0;
        this.absoluteStep = this.currentStep;
      }
      this.stepCounter = this.absoluteStep;
      this.running = true;
      return;
    }

    if (type === "stop") {
      this.running = false;
      return;
    }

    // === NUEVOS MENSAJES ===

    if (type === "setPatternLength") {
      // Establece la longitud de un patrón específico por pista
      const trackName = data.track;
      const newLength = Number(data.length);
      if (trackName && Number.isFinite(newLength) && newLength > 0 && newLength <= 64) {
        this.patternLengths[trackName] = Math.floor(newLength);
        this.recalculateLcmLength();
      }
      return;
    }

    if (type === "setArrangement") {
      // Activa/desactiva modo arrangement con parámetros de loop
      this.arrangementMode = Boolean(data.enabled);
      if (Number.isFinite(data.length)) {
        this.arrangementLength = Math.max(1, Math.floor(data.length));
      }
      if (Number.isFinite(data.loopStart)) {
        this.loopStart = Math.max(0, Math.floor(data.loopStart));
      }
      if (Number.isFinite(data.loopEnd)) {
        this.loopEnd = Math.max(0, Math.floor(data.loopEnd));
      }
      this.loopEnabled = Boolean(data.loopEnabled);
      return;
    }

    if (type === "seek") {
      // Salta a una posición específica
      const targetStep = Number(data.step);
      if (Number.isFinite(targetStep) && targetStep >= 0) {
        this.absoluteStep = Math.floor(targetStep);
        this.currentStep = this.absoluteStep % this.totalSteps;
        // Opcional: resetear nextStepTime para sincronización inmediata
        if (data.immediate) {
          this.nextStepTime = currentFrame / sampleRate;
        }
      }
      return;
    }

    if (type === "setLoop") {
      // Configura la región de loop
      if (Number.isFinite(data.start)) {
        this.loopStart = Math.max(0, Math.floor(data.start));
      }
      if (Number.isFinite(data.end)) {
        this.loopEnd = Math.max(0, Math.floor(data.end));
      }
      if (typeof data.enabled === "boolean") {
        this.loopEnabled = data.enabled;
      }
      return;
    }

    if (type === "setSwing") {
      // Configura el swing/groove
      const amount = Number(data.amount);
      if (Number.isFinite(amount)) {
        this.swingAmount = Math.max(0, Math.min(100, amount));
      }
      const grid = Number(data.grid);
      if (grid === 8 || grid === 16) {
        this.swingGrid = grid;
      }
      const humanize = Number(data.humanize);
      if (Number.isFinite(humanize)) {
        this.humanize = Math.max(0, Math.min(50, humanize));
      }
      return;
    }

    if (type === "resync") {
      // Resincroniza el processor después de que el AudioContext vuelve de suspended
      const ct = Number(data.currentTime);
      if (Number.isFinite(ct) && this.running) {
        // Reiniciar nextStepTime al tiempo actual + pequeño offset
        this.nextStepTime = ct + 0.025;
      }
      return;
    }
  }

  setConfig(cfg) {
    this.setBpm(cfg.bpm);
    const la = Number(cfg.lookAhead);
    if (Number.isFinite(la)) this.lookAhead = Math.max(0.01, Math.min(0.5, la));
    const steps = Number(cfg.steps);
    if (Number.isFinite(steps)) this.totalSteps = Math.max(1, Math.floor(steps));
    const spb = Number(cfg.stepsPerBeat);
    if (Number.isFinite(spb)) this.stepsPerBeat = Math.max(1, Math.floor(spb));
  }

  setBpm(value) {
    const bpm = Number(value);
    if (Number.isFinite(bpm)) this.bpm = Math.max(20, Math.min(300, bpm));
  }

  clampStep(step) {
    const s = Math.floor(step);
    if (s < 0) return 0;
    if (s >= this.totalSteps) return this.totalSteps - 1;
    return s;
  }

  getStepDurationSeconds() {
    return 60 / this.bpm / this.stepsPerBeat;
  }

  // Calcula el offset de swing para un step dado
  getSwingOffset(step) {
    if (this.swingAmount === 0) return 0;

    const stepDur = this.getStepDurationSeconds();

    // El swing afecta a steps alternos según el grid
    // swingGrid 8 = afecta cada 2 steps (1/8 notes en un grid de 1/16)
    // swingGrid 16 = afecta cada step impar
    const gridDivisor = this.swingGrid === 8 ? 2 : 1;
    const swingStep = Math.floor(step / gridDivisor);

    // Solo aplica swing a steps "off-beat" (impares en el contexto del grid)
    if (swingStep % 2 === 0) return 0;

    // Swing como porcentaje del step duration
    // 0% = sin swing, 50% = neutral (estándar), 100% = máximo shuffle
    // Convertimos 0-100 a un rango de delay: 0ms a ~50% del step
    const swingRatio = (this.swingAmount / 100) * 0.5;
    return stepDur * swingRatio;
  }

  // Obtiene humanize aleatorio
  getHumanizeOffset() {
    if (this.humanize === 0) return 0;
    // Random entre -humanize y +humanize en ms, convertido a segundos
    return ((Math.random() * 2 - 1) * this.humanize) / 1000;
  }

  // Calcula el LCM (mínimo común múltiplo) de todas las longitudes de patrón
  recalculateLcmLength() {
    // Actualizar cache de keys para evitar Object.entries() en process()
    this.patternKeys = Object.keys(this.patternLengths);
    this.hasPatternLengths = this.patternKeys.length > 0;

    // Pre-inicializar trackStepsCache con las keys actuales
    this.trackStepsCache = {};
    for (let i = 0; i < this.patternKeys.length; i++) {
      this.trackStepsCache[this.patternKeys[i]] = 0;
    }

    if (!this.hasPatternLengths) {
      this.lcmLength = this.totalSteps;
      return;
    }

    // Calcular LCM usando el cache de keys
    let result = this.patternLengths[this.patternKeys[0]];
    for (let i = 1; i < this.patternKeys.length; i++) {
      result = this.lcm(result, this.patternLengths[this.patternKeys[i]]);
    }
    // Limitar a un máximo razonable para evitar ciclos muy largos
    this.lcmLength = Math.min(result, 256);
  }

  // Máximo común divisor
  gcd(a, b) {
    while (b !== 0) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a;
  }

  // Mínimo común múltiplo
  lcm(a, b) {
    return Math.abs(a * b) / this.gcd(a, b);
  }

  // Calcula el bar actual basado en la posición absoluta
  getCurrentBar() {
    return Math.floor(this.absoluteStep / this.totalSteps);
  }

  process() {
    if (!this.running) return true;

    const now = currentFrame / sampleRate;
    const horizon = now + this.lookAhead;
    const stepDur = this.getStepDurationSeconds();

    while (this.nextStepTime < horizon) {
      // Calcular posición de step por track usando cache (evita GC en audio thread)
      if (this.hasPatternLengths) {
        for (let i = 0; i < this.patternKeys.length; i++) {
          const key = this.patternKeys[i];
          this.trackStepsCache[key] = this.absoluteStep % this.patternLengths[key];
        }
      }

      // Calcular offsets de swing y humanize
      const swingOffset = this.getSwingOffset(this.currentStep);
      const humanizeOffset = this.getHumanizeOffset();
      const totalOffset = swingOffset + humanizeOffset;

      // Enviar tick con información extendida
      this.port.postMessage({
        type: "tick",
        step: this.currentStep,
        absoluteStep: this.absoluteStep,
        bar: this.getCurrentBar(),
        time: this.nextStepTime + totalOffset,  // Tiempo ajustado con swing/humanize
        baseTime: this.nextStepTime,            // Tiempo sin ajuste para visuales
        counter: this.stepCounter,
        arrangementMode: this.arrangementMode,
        trackSteps: this.hasPatternLengths ? this.trackStepsCache : null,
        lcmLength: this.lcmLength,
        swingOffset: swingOffset,
        humanizeOffset: humanizeOffset,
      });

      this.nextStepTime += stepDur;
      this.stepCounter += 1;
      this.absoluteStep += 1;

      // Manejar loop en modo arrangement
      if (this.arrangementMode && this.loopEnabled && this.loopEnd > this.loopStart) {
        if (this.absoluteStep >= this.loopEnd) {
          this.absoluteStep = this.loopStart;
        }
      }

      // Calcular currentStep basado en totalSteps (para compatibilidad)
      this.currentStep = this.absoluteStep % this.totalSteps;
    }

    return true;
  }
}

registerProcessor("ng-transport-processor", NGTransportProcessor);
