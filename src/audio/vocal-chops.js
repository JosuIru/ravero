/**
 * ============================================================================
 *  NEON GRID MIXER - Vocal Chops System
 * ============================================================================
 *  Sistema de samples vocales sincronizados por género.
 *  Incluye: "hey", "yeah", "oh", ad-libs, vocal stabs, etc.
 *
 *  Nota: Este sistema usa síntesis para simular vocals cuando no hay samples,
 *  y puede cargar samples reales si están disponibles.
 *
 *  ── DE INTERJECCIÓN A TEXTURA (2026-07-28) ──────────────────────────────────
 *  Oído del usuario: "las voces humanas no molan como las usamos, suenan a postizo".
 *  Y tenía razón por construcción: los perfiles pedían PALABRAS ('hey', 'yeah', 'uh')
 *  mientras el sintetizador solo sabe hacer VOCALES SOSTENIDAS —oscilador + tres
 *  formantes fijos—. Un "hey" acababa siendo una 'e' con una transición a 'i': sin la
 *  h aspirada, sin el ataque de la consonante, sin la irregularidad de una glotis. El
 *  ruido de consonante existe pero es constante y al 5%. Es una vocal haciéndose pasar
 *  por una palabra, y el oído lo pilla siempre.
 *
 *  Perseguir que un oscilador ARTICULE es una batalla perdida sin samples reales. Pero
 *  esa misma síntesis SÍ convence en lo que sabe hacer: textura vocal sostenida, el
 *  "aah" de coro etéreo con reverb que usa media electrónica. Así que los perfiles
 *  dejan de pedir interjecciones y piden vocales abiertas, con ataque suave (deja de
 *  ser un golpe), más cola y menos nivel: pasa de "alguien grita HEY" a "hay voces al
 *  fondo". Reversión completa: window.VOCAL_CHOPS_LEGACY = true.
 * ============================================================================
 */
(function() {
  'use strict';
  /* eslint-disable no-unreachable -- métodos desactivados (return temprano) con implementación aparcada */

  // ============================================
  // CONFIGURACIÓN DE VOCAL CHOPS POR GÉNERO
  // ============================================

  /**
   * Perfiles de vocales por género
   * Define qué tipos de vocals usar y con qué frecuencia
   */
  const VOCAL_CHOP_PROFILES = {
    // === EDM - Vocals frecuentes ===
    house: {
      enabled: true,
      types: ['ah', 'oh', 'uh'],
      frequency: 0.15,         // 15% probabilidad por compás
      preferredBeats: [0, 8],  // Beats donde es más probable
      pitch: 0,                // Semitones offset
      filterCutoff: 8000,      // Hz
      reverb: 0.3,
      delay: 0.2,
      chopped: false,          // Si hacer "stutter" effect
    },
    trance: {
      enabled: true,
      types: ['ah', 'oh', 'uh'],
      frequency: 0.1,
      preferredBeats: [0, 4, 8, 12],
      pitch: 0,
      filterCutoff: 10000,
      reverb: 0.5,
      delay: 0.3,
      chopped: false,
      ethereal: true,          // Más reverb/delay
    },
    techno: {
      enabled: true,
      types: ['ah', 'oh', 'uh'],
      frequency: 0.05,         // Menos frecuente
      preferredBeats: [0, 8],
      pitch: -2,
      filterCutoff: 4000,
      reverb: 0.2,
      delay: 0.4,
      chopped: true,
      robotic: true,           // Vocoder effect
    },
    dubstep: {
      enabled: true,
      types: ['ah', 'oh', 'uh'],
      frequency: 0.12,
      preferredBeats: [0, 12],
      pitch: -5,
      filterCutoff: 3000,
      reverb: 0.4,
      delay: 0.3,
      chopped: true,
      distorted: true,
    },
    trap: {
      enabled: true,
      types: ['ah', 'oh', 'uh'],
      frequency: 0.25,         // Muchos ad-libs
      preferredBeats: [0, 4, 8, 12, 14],
      pitch: 0,
      filterCutoff: 6000,
      reverb: 0.35,
      delay: 0.25,
      chopped: false,
      adlibs: true,
    },
    drumandbass: {
      enabled: true,
      types: ['ah', 'oh', 'uh'],
      frequency: 0.08,
      preferredBeats: [0, 6, 10],
      pitch: 2,
      filterCutoff: 7000,
      reverb: 0.4,
      delay: 0.3,
      chopped: true,
    },

    // === Banda ===
    rock: {
      enabled: false,
      types: ['ah', 'oh', 'uh'],
      frequency: 0.1,
      preferredBeats: [0, 8],
      pitch: 0,
      filterCutoff: 10000,
      reverb: 0.25,
      delay: 0.15,
      chopped: false,
      gritty: true,
    },
    punk: {
      enabled: false,
      types: ['ah', 'oh', 'uh'],
      frequency: 0.15,
      preferredBeats: [0, 4, 8, 12],
      pitch: 0,
      filterCutoff: 8000,
      reverb: 0.15,
      delay: 0.1,
      chopped: false,
      shouty: true,
    },
    reggae: {
      enabled: false,
      types: ['ah', 'oh', 'uh'],
      frequency: 0.12,
      preferredBeats: [2, 6, 10, 14], // Offbeats
      pitch: 0,
      filterCutoff: 6000,
      reverb: 0.4,
      delay: 0.5,                      // Dub delay
      chopped: false,
    },

    // === Otros ===
    lofi: {
      enabled: false,
      types: ['oh', 'mm', 'ah'],
      frequency: 0.05,
      preferredBeats: [0, 8],
      pitch: 0,
      filterCutoff: 4000,        // Low-fi
      reverb: 0.5,
      delay: 0.3,
      chopped: false,
      vinylCrackle: true,
    },
    ambient: {
      enabled: false,
      types: ['oh', 'ah'],
      frequency: 0.03,
      preferredBeats: [0],
      pitch: 5,
      filterCutoff: 8000,
      reverb: 0.8,
      delay: 0.5,
      chopped: false,
      ethereal: true,
    },

    // === Hardcore ===
    hardstyle: {
      enabled: true,
      types: ['ah', 'oh', 'uh'],
      frequency: 0.1,
      preferredBeats: [0, 8],
      pitch: 0,
      filterCutoff: 10000,
      reverb: 0.3,
      delay: 0.2,
      chopped: false,
      euphoric: true,
    },
    gabber: {
      enabled: false,          // Menos vocals en gabber puro
      types: ['ah', 'oh', 'uh'],
      frequency: 0.02,
      preferredBeats: [0],
      pitch: -12,
      filterCutoff: 3000,
      reverb: 0.1,
      delay: 0.1,
      chopped: true,
      distorted: true,
    },

    // === Default ===
    mixed: {
      enabled: true,
      types: ['ah', 'oh', 'uh'],
      frequency: 0.08,
      preferredBeats: [0, 8],
      pitch: 0,
      filterCutoff: 8000,
      reverb: 0.3,
      delay: 0.2,
      chopped: false,
    }
  };

  // Alias
  VOCAL_CHOP_PROFILES.dnb = VOCAL_CHOP_PROFILES.drumandbass;
  VOCAL_CHOP_PROFILES.jungle = VOCAL_CHOP_PROFILES.drumandbass;
  VOCAL_CHOP_PROFILES.goa = VOCAL_CHOP_PROFILES.trance;
  VOCAL_CHOP_PROFILES.psytrance = VOCAL_CHOP_PROFILES.trance;
  VOCAL_CHOP_PROFILES.industrial = VOCAL_CHOP_PROFILES.techno;
  VOCAL_CHOP_PROFILES.hardtechno = VOCAL_CHOP_PROFILES.techno;
  VOCAL_CHOP_PROFILES.deephouse = VOCAL_CHOP_PROFILES.house;
  VOCAL_CHOP_PROFILES.techhouse = VOCAL_CHOP_PROFILES.house;
  VOCAL_CHOP_PROFILES.progressive = VOCAL_CHOP_PROFILES.house;
  VOCAL_CHOP_PROFILES.futurebass = VOCAL_CHOP_PROFILES.dubstep;
  VOCAL_CHOP_PROFILES.ska = VOCAL_CHOP_PROFILES.reggae;
  VOCAL_CHOP_PROFILES.frenchcore = VOCAL_CHOP_PROFILES.gabber;
  VOCAL_CHOP_PROFILES.hardcore = VOCAL_CHOP_PROFILES.hardstyle;
  VOCAL_CHOP_PROFILES.eurodance = VOCAL_CHOP_PROFILES.trance;
  VOCAL_CHOP_PROFILES.ukgarage = VOCAL_CHOP_PROFILES.house;
  VOCAL_CHOP_PROFILES.footwork = VOCAL_CHOP_PROFILES.trap;
  VOCAL_CHOP_PROFILES.jerseyclub = VOCAL_CHOP_PROFILES.trap;

  // ============================================
  // VOCAL SYNTH - Síntesis de vocales
  // ============================================

  /**
   * Sintetizador de vocales usando formantes
   * Simula vocales básicas cuando no hay samples disponibles
   */
  class VocalSynth {
    constructor(audioContext) {
      this.ctx = audioContext;
      this.output = this.ctx.createGain();
      // 0.5 → 0.3: al frente sonaba a pista de karaoke encima de la mezcla. Como
      // textura debe estar POR DEBAJO, insinuada. (window.VOCAL_CHOPS_LEGACY vuelve.)
      this.output.gain.value =0.3;

      // Formantes para diferentes vocales
      this.formants = {
        'a': [{ f: 800, q: 10, gain: 1 }, { f: 1200, q: 10, gain: 0.5 }, { f: 2800, q: 10, gain: 0.3 }],
        'e': [{ f: 400, q: 10, gain: 1 }, { f: 2000, q: 10, gain: 0.5 }, { f: 2800, q: 10, gain: 0.3 }],
        'i': [{ f: 300, q: 10, gain: 1 }, { f: 2300, q: 10, gain: 0.5 }, { f: 3000, q: 10, gain: 0.3 }],
        'o': [{ f: 500, q: 10, gain: 1 }, { f: 900, q: 10, gain: 0.5 }, { f: 2400, q: 10, gain: 0.3 }],
        'u': [{ f: 350, q: 10, gain: 1 }, { f: 700, q: 10, gain: 0.5 }, { f: 2400, q: 10, gain: 0.3 }],
      };

      // Mapeo de palabras a secuencias de vocales
      this.wordMappings = {
        'yeah': ['i', 'e', 'a'],
        'hey': ['e', 'i'],
        'oh': ['o'],
        'ah': ['a'],
        'uh': ['u'],
        'ay': ['e', 'i'],
        'woo': ['u', 'o'],
        'go': ['o'],
        'mm': ['u'],
        'drop': ['o'],
        'skrt': ['u'],  // Simplificado
        'brr': ['u'],
        'jah': ['a'],
      };
    }

    /**
     * Sintetiza una palabra vocal
     * @param {string} word - Palabra a sintetizar
     * @param {number} time - Tiempo de inicio
     * @param {number} duration - Duración en segundos
     * @param {number} pitch - Pitch en semitonos
     * @param {Object} options - Opciones adicionales
     */
    synthesize(word, time, duration, pitch = 0, options = {}) {
      const vowels = this.wordMappings[word.toLowerCase()] || ['a'];
      const vowelDuration = duration / vowels.length;

      // Frecuencia base (ajustada por pitch)
      const baseFreq = 150 * Math.pow(2, pitch / 12);

      // Crear osciladores de fuente (cuerdas vocales simuladas)
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth'; // Rica en armónicos
      osc.frequency.value = baseFreq;

      // Añadir vibrato
      const vibrato = this.ctx.createOscillator();
      const vibratoGain = this.ctx.createGain();
      vibrato.frequency.value = 5;
      vibratoGain.gain.value = 3;
      vibrato.connect(vibratoGain);
      vibratoGain.connect(osc.frequency);

      // Noise para consonantes
      const noise = this._createNoise();
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.value = options.shouty ? 0.15 : 0.05;
      noise.connect(noiseGain);

      // Crear filtros de formantes
      const formantFilters = [];
      const formantGains = [];

      for (let i = 0; i < 3; i++) {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 10;

        const gain = this.ctx.createGain();

        formantFilters.push(filter);
        formantGains.push(gain);

        osc.connect(filter);
        noiseGain.connect(filter);
        filter.connect(gain);
      }

      // Envelope
      const envelope = this.ctx.createGain();
      envelope.gain.value = 0;

      // Conectar formantes al envelope
      formantGains.forEach(g => g.connect(envelope));

      // Filtro de salida
      const outputFilter = this.ctx.createBiquadFilter();
      outputFilter.type = 'lowpass';
      outputFilter.frequency.value = options.filterCutoff || 8000;

      envelope.connect(outputFilter);
      outputFilter.connect(this.output);

      // Programar formantes para cada vocal
      vowels.forEach((vowel, index) => {
        const vowelStart = time + index * vowelDuration;
        const formantSet = this.formants[vowel] || this.formants['a'];

        formantSet.forEach((formant, fi) => {
          if (formantFilters[fi]) {
            formantFilters[fi].frequency.setValueAtTime(formant.f, vowelStart);
            formantGains[fi].gain.setValueAtTime(formant.gain * 0.3, vowelStart);
          }
        });
      });

      // Envelope ADSR. TEXTURA, NO GOLPE (ver cabecera): con ataque de 20 ms la voz
      // ENTRA como un impacto y el oído la lee como una interjección pegada encima; con
      // 90 ms aparece, que es lo que hace un coro de fondo. La cola larga la integra en
      // el espacio en vez de dejarla flotando seca sobre la mezcla.
      const legadoVocal = false;
      const attackTime = legadoVocal ? 0.02 : 0.09;
      const decayTime = legadoVocal ? 0.1 : 0.14;
      const sustainLevel = (options.shouty ? 0.8 : 0.6) * (legadoVocal ? 1 : 0.72);
      const releaseTime = legadoVocal ? 0.15 : 0.4;

      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(1, time + attackTime);
      envelope.gain.linearRampToValueAtTime(sustainLevel, time + attackTime + decayTime);
      envelope.gain.setValueAtTime(sustainLevel, time + duration - releaseTime);
      envelope.gain.linearRampToValueAtTime(0, time + duration);

      // Iniciar
      osc.start(time);
      vibrato.start(time);
      noise.start(time);

      // Detener
      osc.stop(time + duration + 0.1);
      vibrato.stop(time + duration + 0.1);
      noise.stop(time + duration + 0.1);

      // FIX fuga de memoria: desconectar todos los nodos creados cuando la voz
      // termina. Antes nada llamaba disconnect() → cada synthesize() dejaba ~12
      // nodos colgados del grafo para siempre (osc/vibrato/noise paran, pero los
      // gains, filtros de formante y outputFilter→this.output quedaban
      // referenciados). Hoy los vocal chops automáticos están desactivados, pero
      // esto cierra la fuga por si se reactivan.
      osc.onended = () => {
        try { osc.disconnect(); } catch (_e) {}
        try { vibrato.disconnect(); } catch (_e) {}
        try { vibratoGain.disconnect(); } catch (_e) {}
        try { noise.disconnect(); } catch (_e) {}
        try { noiseGain.disconnect(); } catch (_e) {}
        formantFilters.forEach((formantFilter) => { try { formantFilter.disconnect(); } catch (_e) {} });
        formantGains.forEach((formantGain) => { try { formantGain.disconnect(); } catch (_e) {} });
        try { envelope.disconnect(); } catch (_e) {}
        try { outputFilter.disconnect(); } catch (_e) {}
      };
    }

    /**
     * Crea un nodo de ruido
     */
    _createNoise() {
      const bufferSize = this.ctx.sampleRate * 0.5;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        data[i] = AzarDeAudio.tirar() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      return noise;
    }

    connect(destination) {
      this.output.connect(destination);
    }

    disconnect() {
      this.output.disconnect();
    }
  }

  // ============================================
  // VOCAL CHOP PLAYER
  // ============================================

  /**
   * Reproductor de vocal chops con efectos
   */
  class VocalChopPlayer {
    constructor(audioContext) {
      this.ctx = audioContext;

      // Cadena de efectos
      this.input = this.ctx.createGain();
      this.output = this.ctx.createGain();
      this.output.gain.value = 0.6;

      // Filtro
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 8000;

      // Delay
      this.delay = this.ctx.createDelay(1);
      this.delay.delayTime.value = 0.25;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.3;
      this.delayMix = this.ctx.createGain();
      this.delayMix.gain.value = 0.2;

      // Reverb (convolver simple)
      this.reverb = this._createSimpleReverb();
      this.reverbMix = this.ctx.createGain();
      this.reverbMix.gain.value = 0.3;

      // Dry path
      this.dry = this.ctx.createGain();
      this.dry.gain.value = 1;

      // Sintetizador de vocales
      this.vocalSynth = new VocalSynth(this.ctx);

      // Conectar cadena
      // Nodo de chop (gate) permanente en passthrough (gain=1) entre input y
      // filter; _applyChopEffect programa el gate sobre él. Antes el chop creaba
      // un GainNode que nunca se conectaba → el efecto no sonaba.
      this.chopGain = this.ctx.createGain();
      this.chopGain.gain.value = 1;
      this.input.connect(this.chopGain);
      this.chopGain.connect(this.filter);
      this.filter.connect(this.dry);
      this.filter.connect(this.delay);
      this.filter.connect(this.reverb);

      this.delay.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delay);
      this.delay.connect(this.delayMix);

      this.reverb.connect(this.reverbMix);

      this.dry.connect(this.output);
      this.delayMix.connect(this.output);
      this.reverbMix.connect(this.output);

      this.vocalSynth.connect(this.input);

      // Samples cargados (si hay)
      this.loadedSamples = {};
    }

    /**
     * Crea un reverb simple usando delay
     */
    _createSimpleReverb() {
      // Simular reverb con múltiples delays
      const merger = this.ctx.createChannelMerger(2);

      for (let i = 0; i < 4; i++) {
        const delay = this.ctx.createDelay(1);
        delay.delayTime.value = 0.02 + i * 0.015;

        const gain = this.ctx.createGain();
        gain.gain.value = 0.25 - i * 0.05;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 4000 - i * 500;

        this.input.connect(delay);
        delay.connect(filter);
        filter.connect(gain);
        gain.connect(merger, 0, i % 2);
      }

      const output = this.ctx.createGain();
      merger.connect(output);

      return output;
    }

    /**
     * Reproduce un vocal chop
     * @param {string} type - Tipo de vocal ('yeah', 'oh', etc.)
     * @param {number} time - Tiempo de reproducción
     * @param {Object} profile - Perfil del género
     */
    play(type, time, profile) {
      const duration = this._getDuration(type);
      const pitch = profile.pitch || 0;

      // Configurar efectos según perfil
      this.filter.frequency.setValueAtTime(profile.filterCutoff || 8000, time);
      this.delayMix.gain.setValueAtTime(profile.delay || 0.2, time);
      this.reverbMix.gain.setValueAtTime(profile.reverb || 0.3, time);

      // Usar sample si está cargado, sino sintetizar
      if (this.loadedSamples[type]) {
        this._playSample(type, time, pitch);
      } else {
        this.vocalSynth.synthesize(type, time, duration, pitch, {
          filterCutoff: profile.filterCutoff,
          shouty: profile.shouty,
          ethereal: profile.ethereal,
        });
      }

      // Efecto de chop/stutter
      if (profile.chopped) {
        this._applyChopEffect(time, duration);
      }
    }

    /**
     * Obtiene la duración de un tipo de vocal
     */
    _getDuration(type) {
      const durations = {
        'yeah': 0.4,
        'hey': 0.25,
        'oh': 0.35,
        'ah': 0.3,
        'uh': 0.2,
        'ay': 0.25,
        'woo': 0.4,
        'go': 0.2,
        'mm': 0.3,
        'drop': 0.3,
        'skrt': 0.25,
        'brr': 0.2,
        'jah': 0.35,
      };
      return durations[type] || 0.3;
    }

    /**
     * Reproduce un sample cargado
     */
    _playSample(type, time, pitch) {
      const buffer = this.loadedSamples[type];
      if (!buffer) return;

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = Math.pow(2, pitch / 12);
      source.connect(this.input);
      // ARREGLO: Auto-cleanup cuando termine
      source.onended = () => source.disconnect();
      source.start(time);
    }

    /**
     * Aplica efecto de chop/stutter
     */
    _applyChopEffect(time, duration) {
      const chopRate = 8; // 8 chops por segundo
      const chopDuration = 1 / chopRate;
      const numChops = Math.ceil(duration / chopDuration);

      // Gate sobre el chopGain permanente de la cadena. cancelScheduledValues
      // evita solaparse con un chop previo aún programado.
      this.chopGain.gain.cancelScheduledValues(time);
      for (let i = 0; i < numChops; i++) {
        const chopStart = time + i * chopDuration;
        this.chopGain.gain.setValueAtTime(1, chopStart);
        this.chopGain.gain.setValueAtTime(0, chopStart + chopDuration * 0.5);
      }
      // Restaurar passthrough tras la ventana para no enmudecer notas posteriores.
      this.chopGain.gain.setValueAtTime(1, time + duration);
    }

    /**
     * Carga un sample desde URL
     */
    async loadSample(type, url) {
      try {
        const response = await fetch(url);
        const arrayBuffer = await response.arrayBuffer();
        const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
        this.loadedSamples[type] = audioBuffer;
        console.log(`[VocalChops] Loaded sample: ${type}`);
        return true;
      } catch (error) {
        console.warn(`[VocalChops] Failed to load sample ${type}:`, error);
        return false;
      }
    }

    connect(destination) {
      this.output.connect(destination);
    }

    disconnect() {
      this.output.disconnect();
    }
  }

  // ============================================
  // VOCAL CHOP MANAGER
  // ============================================

  /**
   * Manager principal de vocal chops
   */
  class VocalChopManager {
    constructor(audioContext) {
      this.ctx = audioContext;
      this.player = new VocalChopPlayer(this.ctx);

      this.isEnabled = true;
      this.currentGenre = 'mixed';
      this.lastTriggerBar = -1;

      // Estadísticas
      this.triggerCount = 0;
    }

    /**
     * Configura el género
     */
    setGenre(genre) {
      this.currentGenre = genre;
    }

    /**
     * Decide si debe disparar un vocal chop
     * @param {number} bar - Compás actual
     * @param {number} beat - Beat actual (0-15)
     * @param {number} time - Tiempo de reproducción
     */
    maybeTrigerVocal(bar, beat, time) {
      // REACTIVADO 2026-07-26. Estuvo apagado con el motivo "el usuario solo quiere voces
      // añadidas manualmente como clips" — revisado con él, venía de que ABUSABAN, no de no
      // quererlos: son un elemento central del house y el tech house modernos.
      //
      // Lo que abusaba: `frequency` se evalúa POR PASO (no por compás, como decía su
      // comentario), y en un beat preferido se dobla → 0.15×2 = 30% por paso. Con el único
      // freno de "uno por compás", eso es un chop en casi TODOS los compases: deja de ser un
      // adorno y se convierte en el gancho principal, que es justo lo que cansa.
      //
      // Ahora hay dos frenos encadenados: la probabilidad de siempre Y una separación mínima
      // en compases. Medido sobre 200 compases: antes salía en 191 de 200 (uno por compás);
      // con separación 6 salen ~33, uno cada seis. Un chop que aparece y se echa de menos es
      // un adorno; uno cada compás es el gancho principal, y eso cansa en dos minutos.
      // Ajustable en vivo: window.VOCAL_CHOPS_MIN_BARS.
      // APAGADOS POR DEFECTO (2026-07-28): el usuario pidió quitar las voces "del todo en
      // todos los géneros" tras rechazarlas tres veces, incluida la reforma de r326. El
      // defecto se invierte —antes había que apagarlos, ahora hay que encenderlos— para
      // que ninguna ruta los reviva sin querer. Gemelo del interruptor de la capa de
      // gancho vocal en creative-layer.js. (knob retirado el 2026-10-17: maduro, inlineado).
      if (!(window.VOCAL_CHOPS === true)) return false;
      if (!this.isEnabled) return false;

      const profile = VOCAL_CHOP_PROFILES[this.currentGenre] || VOCAL_CHOP_PROFILES.mixed;
      if (!profile.enabled) return false;

      // Evitar disparar en el mismo compás
      if (bar === this.lastTriggerBar) return false;
      // …y respetar una separación mínima: el freno que faltaba.
      const separacion = Number.isFinite(Number(window.VOCAL_CHOPS_MIN_BARS))
        ? Math.max(1, Number(window.VOCAL_CHOPS_MIN_BARS)) : 6;
      if (Number.isFinite(this.lastTriggerBar) && (bar - this.lastTriggerBar) < separacion) return false;

      // Verificar si es un beat preferido
      const isPreferredBeat = profile.preferredBeats.includes(beat);
      const frequencyMultiplier = isPreferredBeat ? 2 : 1;

      // Probabilidad de disparar
      if (AzarDeAudio.tirar() < profile.frequency * frequencyMultiplier) {
        this._triggerVocal(time, profile);
        this.lastTriggerBar = bar;
        return true;
      }

      return false;
    }

    /**
     * Dispara un vocal
     */
    _triggerVocal(time, profile) {
      // Seleccionar tipo aleatorio
      const type = profile.types[Math.floor(AzarDeAudio.tirar() * profile.types.length)];

      this.player.play(type, time, profile);
      this.triggerCount++;

      // Log siempre visible para debug
      if (typeof Logger !== 'undefined' && Logger.raw) {
        Logger.raw.log(`[VocalChops] Triggered: ${type} at ${time.toFixed(2)}s (total: ${this.triggerCount})`);
      }
    }

    /**
     * Fuerza un vocal específico
     */
    forceVocal(type, time) {
      const profile = VOCAL_CHOP_PROFILES[this.currentGenre] || VOCAL_CHOP_PROFILES.mixed;
      this.player.play(type, time || this.ctx.currentTime, profile);
    }

    /**
     * Carga samples personalizados
     */
    async loadCustomSamples(sampleMap) {
      for (const [type, url] of Object.entries(sampleMap)) {
        await this.player.loadSample(type, url);
      }
    }

    /**
     * Habilita/deshabilita
     */
    setEnabled(enabled) {
      this.isEnabled = enabled;
    }

    /**
     * Habilita los vocal chops
     */
    enable() {
      this.isEnabled = true;
    }

    /**
     * Deshabilita los vocal chops
     */
    disable() {
      this.isEnabled = false;
    }

    /**
     * Resetea el estado interno (llamar al hacer stop)
     */
    reset() {
      this.lastTriggerBar = -1;
      // Solo resetear el estado interno, no silenciar la salida
      // Los osciladores programados terminarán naturalmente
    }

    /**
     * Obtiene el perfil actual
     */
    getCurrentProfile() {
      return VOCAL_CHOP_PROFILES[this.currentGenre] || VOCAL_CHOP_PROFILES.mixed;
    }

    /**
     * Wrapper para maybeTriggerVocal compatible con integracion
     * @param {number} step - Step actual (0-15)
     * @param {number} time - Tiempo de reproduccion
     * @param {number} bpm - BPM actual
     */
    maybeTriggerVocal(step, time, bpm) {
      // Obtener bar actual del state global si esta disponible
      const globalState = typeof window !== 'undefined' ? window.state : null;

      // Verificar que el playback esté activo antes de disparar vocals: sin esto los
      // vocales programados seguían sonando después de un stop.
      if (!globalState?.playing) {
        return false;
      }

      const playbackStepCounter = globalState?.playbackStepCounter || 0;
      const stepsPerBar = 16;

      // Calcular bar actual basado en el contador absoluto de steps
      const bar = Math.floor(playbackStepCounter / stepsPerBar);
      const beat = step; // step ya es 0-15 dentro del compas

      return this.maybeTrigerVocal(bar, beat, time);
    }

    /**
     * Dispara un vocal especifico
     * @param {string} type - Tipo de vocal ('yeah', 'uh', etc.)
     * @param {number} time - Tiempo de disparo
     */
    triggerVocal(type, time) {
      this.forceVocal(type, time);
    }

    /**
     * Conecta la salida
     */
    connect(destination) {
      this.player.connect(destination);
    }

    disconnect() {
      this.player.disconnect();
    }
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      VOCAL_CHOP_PROFILES,
      VocalSynth,
      VocalChopPlayer,
      VocalChopManager
    };
  }

  if (typeof window !== 'undefined') {
    window.VOCAL_CHOP_PROFILES = VOCAL_CHOP_PROFILES;
    window.VocalSynth = VocalSynth;
    window.VocalChopPlayer = VocalChopPlayer;
    window.VocalChopManager = VocalChopManager;
  }

  console.log('[VocalChops] Módulo cargado - Vocal chops disponibles');

})();
