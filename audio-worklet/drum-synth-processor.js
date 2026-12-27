/**
 * DrumSynthProcessor - Síntesis de drums en Audio Worklet
 * Genera audio directamente en el audio thread para mejor rendimiento en móvil
 */
// Tipo de voz → generador (la tabla del antiguo switch por muestra de process()).
const GENERADOR_POR_TIPO = Object.freeze({
      kick: 'generateKick',
      hihat: 'generateHihat',
      snare: 'generateSnare',
      bass: 'generateBass',
      wobble: 'generateWobbleBass',
      subbass: 'generateSubBass',
      riser: 'generateRiser',
      impact: 'generateImpact',
      hihatroll: 'generateHihatRoll',
      pitchdrop: 'generatePitchDrop',
      clap: 'generateClap',
      industrialkick: 'generateIndustrialKick',
      industrialsnare: 'generateIndustrialSnare',
      metalcrash: 'generateMetalCrash',
      machinegun: 'generateMachinegun',
      noiseburst: 'generateNoiseBurst',
      industrialbass: 'generateIndustrialBass',
      factoryhum: 'generateFactoryHum',
      hydraulic: 'generateHydraulic',
      grinder: 'generateGrinder',
      steampipe: 'generateSteamPipe',
      motorloop: 'generateMotorLoop',
      anvil: 'generateAnvil',
      chains: 'generateChains',
      sheetmetal: 'generateSheetMetal',
      drill: 'generateDrill',             // el taladro del taller de industrial (taller-de-industrial.js, 11-04)
      glassbreak: 'generateGlassBreak',   // cristales rotos (ídem)
      feedback: 'generateFeedback',
      distortednoise: 'generateDistortedNoise',
      clang: 'generateClang',
      gatedsynth: 'generateGatedSynth',
});

// SIN CLICS AL ACABAR NI AL ROBAR (2026-10-02). Cada generador da su voz por terminada en un
// instante fijo (p. ej. el bombo en decay+0,05 s) aunque aún suene: el bombo se cortaba al 6-9 %
// de su pico, la caja al ~19 %, el hihat abierto al ~20 % — un «tic» al final de cada golpe. Y al
// llenarse el cupo, la voz más antigua se quitaba en seco a media caída.
//  · Al acabar: el último valor de la voz no cae a cero de golpe; se desvanece en ~2 ms.
//  · Al robar: la voz robada baja a cero en 5 ms y solo entonces se quita.
const CAIDA_DEL_CORTE_S = 0.002;
const FUNDIDO_AL_ROBAR_S = 0.005;

// Golpes que pueden esperar en cola sin que la red de seguridad tire de ellos (ver triggerDrum).
const VOCES_EN_COLA_DE_SOBRA = 48;

class DrumSynthProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.voices = [];
    this.maxVoices = 8;
    this.saltos = new Float32Array(128); // por muestra del bloque: lo que valía cada voz al acabar
    this.resto = 0;                      // la suma de esos últimos valores, desvaneciéndose
    this.port.onmessage = (e) => this.handleMessage(e.data);
  }

  // Soft clipping para evitar distorsión (threshold alto para preservar volumen)
  softClip(sample) {
    const threshold = 0.92;
    if (Math.abs(sample) <= threshold) return sample;
    const sign = Math.sign(sample);
    const x = Math.abs(sample);
    return sign * (threshold + (1 - threshold) * Math.tanh((x - threshold) / (1 - threshold)));
  }

  // Limpieza de voces in-place para evitar GC en audio thread
  _cleanupVoices() {
    // PERF: compactación in-place de una sola pasada (mover voces vivas al frente
    // y truncar) en vez de splice por cada voz terminada. splice desplaza todos
    // los elementos posteriores en cada llamada → coste O(n) extra en el audio
    // thread cada vez que terminan varias voces.
    let writeIndex = 0;
    for (let readIndex = 0; readIndex < this.voices.length; readIndex++) {
      const voice = this.voices[readIndex];
      if (!voice.done) {
        if (writeIndex !== readIndex) this.voices[writeIndex] = voice;
        writeIndex++;
      }
    }
    this.voices.length = writeIndex;
  }

  handleMessage(data) {
    if (!data || typeof data !== "object") return;

    if (data.type === "trigger") {
      this.triggerDrum(data.drum, data.time, data.velocity, data.params);
    } else if (data.type === "setMaxVoices") {
      this.maxVoices = Math.max(2, Math.min(16, data.value || 8));
    }
  }

  triggerDrum(drum, time, velocity = 1, params = {}) {
    // Limpiar voces terminadas (in-place para evitar GC)
    this._cleanupVoices();

    // Limitar voces activas: la más antigua que aún no se está yendo baja en 5 ms (no en seco).
    // SOLO CUENTAN LAS QUE YA SUENAN (2026-11-03, el usuario: «apenas se oye percusión, se ha roto algo»). Con el
    // colchón adaptativo el planificador manda los golpes hasta 0,9 s antes: en psytrance eso son una docena de
    // golpes EN COLA, que contaban como voces vivas y obligaban a robar… el bombo y la caja que aún no habían
    // sonado (la «más antigua» de la lista era una voz pendiente). Lo pendiente no gasta nada: no cuenta ni se roba.
    const now = currentTime;
    let vivas = 0;
    for (const otra of this.voices) if (!otra.apagando && otra.startTime <= now) vivas += 1;
    if (vivas >= this.maxVoices) {
      const robada = this.voices.find((otra) => !otra.apagando && otra.startTime <= now);
      if (robada) robada.apagando = robada.fundido = Math.max(1, Math.round(FUNDIDO_AL_ROBAR_S * sampleRate));
    }
    // Red de seguridad contra un aluvión: con hueco para lo que hay en cola (un segundo de semicorcheas de sobra).
    if (this.voices.length >= this.maxVoices * 2 + VOCES_EN_COLA_DE_SOBRA) this.voices.shift();

    // Calcular tiempo de inicio: si el tiempo pasado es muy diferente del currentTime
    // del worklet, usar currentTime del worklet para evitar desincronización
    const timeDiff = Math.abs(time - now);
    // Si la diferencia es mayor a 1 segundo, probablemente están desincronizados
    const effectiveStartTime = timeDiff > 1 ? now : time;

    const voice = {
      type: drum,
      startTime: effectiveStartTime,
      velocity: Math.max(0.1, Math.min(1, velocity)),
      phase: 0,
      phase2: 0,
      done: false,
      params: params,
      elapsed: 0,
    };

    // Configurar parámetros específicos por tipo
    switch (drum) {
      case "kick":
        // CARÁCTER DEL KICK EN EL WORKLET (2026-09-20). Antes el worklet recibía SOLO
        // {tune, boom} e IGNORABA el CARÁCTER que la tabla ya calcula (kick-character.js
        // × AUTO_COMPOSER_RHYTHM_VOICE_PROFILES). Medido en banco aislado, en el mismo
        // punto de medida, eso dejaba la cola del kick del techno en 175 ms frente a los
        // 120 ms de la ruta NATIVA con carácter → a 134 bpm (negra = 448 ms) eso ES "sin
        // pegada". Los dos multiplicadores llegan ya COMPUESTOS desde triggerKick y valen
        // 1 por defecto → síntesis IDÉNTICA a la previa en todo género sin carácter
        // (verificado por md5 en el banco). Con el techno: T20 175 → 105 ms, pico 0,886.
        // (subMul y sweepMul también se probaron y NO movían nada medible → fuera.)
        voice.startFreq = 150 * (params.tune || 1) * (params.startFreqMul || 1);
        voice.endFreq = 40 * (params.tune || 1);
        voice.decay = (0.15 + (params.boom || 0.5) * 0.15) * (params.decayMul || 1);
        voice.sweep = 0.08;
        break;
      case "hihat":
        // Hi-hat con soporte open/closed
        // openness: 0 = closed (decay corto), 1 = open (decay largo)
        const openness = Math.max(0, Math.min(1, params.openness || 0));
        voice.openness = openness;
        voice.decay = 0.04 + openness * 0.35; // closed=0.04s, open=0.39s
        voice.filterFreq = 8000 + openness * 3000; // Más brillo si está abierto
        voice.resonance = 1.5 + openness * 2; // Más resonancia si está abierto
        // El kit de la canción (src/autodj/base-compuesta.js, 2026-12-27): sin él, el charles de siempre, igual muestra a muestra.
        if (params.kit) {
          voice.kitAfinacion = Math.max(0.65, Math.min(1.5, Math.pow(2, params.kit.pitch / 12)));
          voice.kitMetal = params.kit.metal;
          voice.decay *= params.kit.escalaDeCola;
          // La cola larga no sube el charles en la mezcla; el agudo, que se oye más, entra algo más bajo.
          voice.kitNivel = 0.95 / Math.sqrt(params.kit.escalaDeCola * voice.kitAfinacion);
        }
        break;
      case "snare":
        // Soportar pitch del preset (en semitonos)
        const snarePitch = params.pitch || 0;
        voice.toneFreq = 200 * Math.pow(2, snarePitch / 12);
        voice.decay = params.decay !== undefined ? (0.08 + params.decay * 0.12) : 0.12;
        break;
      case "bass":
        voice.freq = params.freq || 55;
        // Decay ampliado: el cap previo (0.15 + d*0.15 = máx 0.3s) hacía del bajo un
        // PLUCK de 220ms sin sostén — "no se oye el bajo" aunque sonara. Ahora una
        // negra de banda (decay≈0.8 → ~0.5s) sostiene de verdad.
        voice.decay = params.decay !== undefined ? (0.15 + params.decay * 0.45) : 0.26;
        break;
      case "wobble":
        // Wobble Bass para Dubstep/EDM
        voice.freq = params.freq || 55;
        voice.decay = params.decay !== undefined ? (0.3 + params.decay * 0.4) : 0.5;
        voice.lfoRate = params.lfoRate || 4; // Hz - velocidad del wobble
        voice.lfoDepth = params.lfoDepth || 0.8; // 0-1 profundidad del wobble
        voice.filterBase = params.filterBase || 200; // Frecuencia base del filtro
        voice.filterRange = params.filterRange || 2000; // Rango de modulación
        voice.lfoPhase = 0;
        voice.filterState = 0; // Estado del filtro lowpass
        voice.filterState2 = 0;
        break;
      case "subbass":
        // Sub-Bass dedicado (20-60Hz)
        voice.freq = Math.max(20, Math.min(80, params.freq || 40));
        voice.decay = params.decay !== undefined ? (0.4 + params.decay * 0.3) : 0.55;
        voice.subMix = params.subMix || 0.8; // Mezcla de sine puro
        voice.sawMix = params.sawMix || 0.2; // Mezcla de saw filtrado
        voice.filterFreq = params.filterFreq || 100; // Filtro para saw
        voice.filterState = 0;
        break;
      case "riser":
        // Riser/Sweep - ruido blanco con filtro subiendo
        voice.duration = params.duration || 2; // Duración en segundos
        voice.startFreq = params.startFreq || 200; // Frecuencia inicial del filtro
        voice.endFreq = params.endFreq || 8000; // Frecuencia final del filtro
        voice.resonance = params.resonance || 3; // Resonancia del filtro
        voice.noiseState = 0;
        voice.filterState = 0;
        voice.filterState2 = 0;
        break;
      case "impact":
        // Impact/Drop hit - golpe grave con reverb corto
        voice.freq = params.freq || 60;
        voice.decay = params.decay || 0.8;
        voice.punch = params.punch || 0.9; // Cantidad de "golpe" inicial
        voice.rumble = params.rumble || 0.6; // Cantidad de graves prolongados
        voice.filterState = 0;
        break;
      case "hihatroll":
        // Hi-hat roll rápido
        voice.rate = params.rate || 16; // Hits por segundo
        voice.decay = params.decay || 0.3;
        voice.openness = params.openness || 0.2;
        voice.rollPhase = 0;
        voice.lastHitTime = 0;
        voice.metalPhase1 = 0;
        voice.metalPhase2 = 0;
        break;
      case "pitchdrop":
        // Pitch drop dramático (para drops)
        voice.startFreq = params.startFreq || 800;
        voice.endFreq = params.endFreq || 40;
        voice.duration = params.duration || 0.5;
        voice.waveform = params.waveform || 'saw'; // 'saw', 'sine', 'square'
        voice.filterState = 0;
        break;
      case "clap":
        voice.decay = 0.1;
        voice.burstPhase = 0;
        if (params.kit) {
          voice.kitAfinacion = Math.max(0.6, Math.min(1.7, Math.pow(2, params.kit.pitch / 12)));
          voice.decay *= params.kit.escalaDeCola;
        }
        break;
      case "industrialkick":
        // Kick industrial distorsionado y agresivo
        voice.startFreq = params.freq || 180;
        voice.endFreq = 35;
        voice.decay = params.decay || 0.2;
        voice.distortion = params.distortion || 0.8;
        voice.sweep = 0.06;
        voice.noiseAmount = params.noise || 0.3;
        voice.noiseState = 0;
        // Cola TONAL del kit gabber (kick-character.js, TONO_GABBER): cae a una nota y la sostiene.
        // Sin `sostenido` el golpe es el industrialkick seco de siempre.
        voice.sostenido = params.sostenido || 0;
        if (voice.sostenido > 0) {
          voice.endFreq = params.endFreq || 55;
          voice.caida = params.caida || 0.016;
        }
        break;
      case "industrialsnare":
        // Snare industrial con ruido metálico
        voice.toneFreq = params.freq || 250;
        voice.decay = params.decay || 0.18;
        voice.metalFreq = params.metalFreq || 3200;
        voice.distortion = params.distortion || 0.6;
        voice.lastNoise = 0;
        voice.filteredNoise = 0;
        voice.metalPhase = 0;
        break;
      case "metalcrash":
        // Impacto metálico industrial
        voice.decay = params.decay || 0.35;
        voice.freqs = [1847, 2593, 3571, 4219, 5123]; // Frecuencias inarmónicas
        voice.phases = [0, 0, 0, 0, 0];
        voice.resonance = params.resonance || 0.7;
        voice.noiseState = 0;
        break;
      case "machinegun":
        // Sonido de golpes mecánicos repetitivos
        voice.rate = params.rate || 12;
        voice.decay = params.decay || 0.25;
        voice.freq = params.freq || 100;
        voice.hitPhase = 0;
        voice.clickPhase = 0;
        break;
      case "noiseburst":
        // Ráfaga de ruido filtrado (para efectos industriales)
        voice.decay = params.decay || 0.15;
        voice.filterFreq = params.filterFreq || 1500;
        voice.filterState = 0;
        voice.filterState2 = 0;
        voice.resonance = params.resonance || 4;
        break;
      case "industrialbass":
        // Bajo industrial grave y saturado
        voice.freq = params.freq || 40;
        voice.decay = params.decay || 0.4;
        voice.saturation = params.saturation || 0.7;
        voice.subOctave = params.subOctave || 0.5;  // Mezcla de sub-octava
        voice.harmonics = params.harmonics || 0.6;  // Armónicos adicionales
        voice.filterFreq = params.filterFreq || 300;
        voice.filterState = 0;
        voice.phase2 = 0;
        voice.phase3 = 0;
        break;
      case "factoryhum":
        // Zumbido de maquinaria de fábrica (50/60Hz con armónicos)
        voice.freq = params.freq || 50;  // Frecuencia de red eléctrica
        voice.decay = params.decay || 0.8;
        voice.buzz = params.buzz || 0.6;  // Cantidad de zumbido
        voice.rumble = params.rumble || 0.4;  // Graves adicionales
        voice.modRate = params.modRate || 0.5;  // Modulación lenta
        voice.modPhase = 0;
        voice.phase2 = 0;
        voice.phase3 = 0;
        break;
      case "hydraulic":
        // Pistón hidráulico - golpe + liberación de presión
        voice.decay = params.decay || 0.5;
        voice.pressure = params.pressure || 0.8;
        voice.hissDecay = params.hissDecay || 0.3;
        voice.punchFreq = params.punchFreq || 80;
        voice.filterState = 0;
        voice.noiseState = 0;
        break;
      case "grinder":
        // Amoladora/lijadora industrial
        voice.decay = params.decay || 0.6;
        voice.speed = params.speed || 8;  // Velocidad de rotación en Hz
        voice.grit = params.grit || 0.7;  // Cantidad de "arena"
        voice.metalFreq = params.metalFreq || 2400;
        voice.rotationPhase = 0;
        voice.noiseState = 0;
        voice.filterState = 0;
        break;
      case "steampipe":
        // Vapor/tubería - siseo con resonancia metálica
        voice.decay = params.decay || 0.4;
        voice.pressure = params.pressure || 0.8;
        voice.resonance = params.resonance || 3;
        voice.pipeFreq = params.pipeFreq || 800;
        voice.filterState = 0;
        voice.filterState2 = 0;
        break;
      case "motorloop":
        // Motor industrial - loop de baja frecuencia
        voice.freq = params.freq || 25;  // RPM muy bajo
        voice.decay = params.decay || 1.0;
        voice.cylinders = params.cylinders || 4;  // Simulación de cilindros
        voice.rumble = params.rumble || 0.6;
        voice.clickAmount = params.clickAmount || 0.3;  // Clics mecánicos
        voice.cylinderPhase = [0, 0, 0, 0, 0, 0, 0, 0];
        break;
      case "anvil":
        // Golpe de martillo sobre metal/yunque
        voice.decay = params.decay || 0.3;
        voice.metalFreqs = [1200, 2847, 4123, 5891];  // Frecuencias inarmónicas
        voice.phases = [0, 0, 0, 0];
        voice.hitIntensity = params.intensity || 0.8;
        voice.resonance = params.resonance || 0.6;
        break;
      case "chains":
        // Cadenas arrastrándose/golpeando
        voice.decay = params.decay || 0.5;
        voice.linkCount = params.links || 12;
        voice.metalness = params.metalness || 0.7;
        voice.speed = params.speed || 3;
        voice.phases = new Array(16).fill(0);
        voice.noiseState = 0;
        break;
      case "drill": {
        // TALADRO (11-04, «hormigonera, martillo eléctrico, taladro?»): el motor arranca, el tono sube al apretar contra la
        // pared, tiembla con la broca y baja al soltar.
        voice.decay = params.decay || 1.2;
        voice.freqLow = params.freqLow || 380;
        voice.freqHigh = params.freqHigh || 1500;
        voice.grit = params.grit || 0.6;
        voice.phase = 0;
        voice.phase2 = 0;
        voice.noiseState = 0;
        break;
      }
      case "glassbreak": {
        // CRISTALES ROTOS (11-04, «de vez en cuando una fuga de gas o unos cristales rotos»): un chasquido de ruido y una
        // lluvia de esquirlas, cada una un ping agudo con su propia caída, repartidas en ~0,6 s.
        voice.decay = params.decay || 0.9;
        voice.crackState = 0;
        const cuantas = params.shards || 26;
        voice.shards = [];
        for (let i = 0; i < cuantas; i += 1) {
          const cuando = Math.pow(Math.random(), 1.8) * (voice.decay * 0.7);
          voice.shards.push({ t0: cuando, f: 2600 + Math.random() * 6800, d: 0.025 + Math.random() * 0.09,
            amp: (0.35 + Math.random() * 0.65) * (1 - cuando / voice.decay), fase: Math.random() });
        }
        break;
      }
      case "sheetmetal": {
        // Chapa metálica vibrando/golpeada
        voice.decay = params.decay || 0.6;
        voice.size = params.size || 0.5;  // Tamaño de la chapa
        voice.thickness = params.thickness || 0.3;
        // PERF: precomputar las 6 frecuencias aquí (en el trigger) en vez de crear
        // el array literal en cada sample dentro del audio thread → evita GC/glitches.
        const sheetMetalBaseFreq = 150 + (1 - voice.size) * 400;
        voice.freqs = [
          sheetMetalBaseFreq,
          sheetMetalBaseFreq * 1.58,
          sheetMetalBaseFreq * 2.14,
          sheetMetalBaseFreq * 2.99,
          sheetMetalBaseFreq * 3.89,
          sheetMetalBaseFreq * 4.86,
        ];
        voice.phases = [0, 0, 0, 0, 0, 0];
        voice.filterState = 0;
        break;
      }
      case "feedback":
        // Feedback/acople de amplificador
        voice.decay = params.decay || 0.8;
        voice.freq = params.freq || 1200;
        voice.intensity = params.intensity || 0.7;
        voice.wobbleRate = params.wobble || 2;
        voice.filterState = 0;
        voice.filterState2 = 0;
        break;
      case "distortednoise":
        // Ruido blanco muy distorsionado (harsh noise)
        voice.decay = params.decay || 0.4;
        voice.harshness = params.harshness || 0.9;
        voice.filterFreq = params.filterFreq || 3000;
        voice.bitcrush = params.bitcrush || 4;
        voice.filterState = 0;
        break;
      case "clang":
        // Golpe metálico resonante (tuberías, vigas)
        voice.decay = params.decay || 0.4;
        voice.freq = params.freq || 180;
        voice.metallic = params.metallic || 0.8;
        voice.overtones = [1, 2.76, 5.4, 8.93];  // Parciales de tubo
        voice.phases = [0, 0, 0, 0];
        break;
      case "gatedsynth":
        // Synth con gate/stutter (EBM style)
        voice.freq = params.freq || 55;
        voice.decay = params.decay || 0.5;
        voice.gateRate = params.gateRate || 8;
        voice.gateDepth = params.gateDepth || 0.9;
        voice.sawMix = params.sawMix || 0.7;
        voice.pulseMix = params.pulseMix || 0.3;
        voice.filterFreq = params.filterFreq || 800;
        voice.filterState = 0;
        break;
      default:
        voice.done = true;
    }

    this.voices.push(voice);
  }

  process(inputs, outputs, parameters) {
    const output = outputs[0];
    if (!output || !output[0]) return true;

    const left = output[0];
    const right = output[1] || left;
    const now = currentTime;
    const muestrasDelBloque = left.length;

    // RENDIMIENTO SIN TOCAR UNA MUESTRA (2026-09-30). Tres cambios que no alteran ninguna
    // operación aritmética, comprobados con una huella de la salida bit a bit (banco en Node
    // con el azar sembrado: misma huella antes y después):
    //  · el generador de cada voz se elige UNA vez por bloque, no con un switch de 30 casos
    //    por muestra;
    //  · las dos salidas recibían exactamente la misma suma y el mismo recorte: se calcula la
    //    izquierda y la derecha se copia al final;
    //  · el recorte final comprueba el caso normal (|x| ≤ umbral) sin llamar a una función.
    left.fill(0);

    // Procesar cada voz
    const blockDuration = muestrasDelBloque / sampleRate;
    for (const voice of this.voices) {
      if (voice.done) continue;

      // Si la voz arranca después de este bloque completo (programada en el
      // lookahead), no hay nada que hacer. Antes el bucle interno iteraba las
      // 128 muestras solo para descartarlas con `continue` en el audio thread.
      if (voice.startTime >= now + blockDuration) continue;

      // Arrancar el bucle en la muestra donde la voz se vuelve audible en vez
      // de recorrer y descartar las muestras previas.
      const startSample = voice.startTime > now
        ? Math.ceil((voice.startTime - now) * sampleRate)
        : 0;

      // Un tipo desconocido suma silencio y no termina nunca, como hacía el switch.
      const nombreDelGenerador = GENERADOR_POR_TIPO[voice.type];
      if (!nombreDelGenerador) continue;
      const generar = this[nombreDelGenerador];

      for (let i = startSample; i < muestrasDelBloque; i++) {
        voice.elapsed = (now + i / sampleRate) - voice.startTime;
        let valor = generar.call(this, voice);
        if (voice.apagando) {
          valor *= voice.apagando / voice.fundido;
          voice.apagando -= 1;
          if (voice.apagando === 0) voice.done = true;
        }
        if (voice.done) {
          if (voice.ultimo) this.saltos[i] += voice.ultimo; // se acaba aquí: su último valor se desvanece
          break;
        }
        voice.ultimo = valor;
        left[i] += valor;
      }
    }

    // Soft clipping final en la salida para evitar distorsión cuando se suman múltiples voces
    const caida = Math.exp(-1 / (CAIDA_DEL_CORTE_S * sampleRate));
    if (this.saltos.length < muestrasDelBloque) this.saltos = new Float32Array(muestrasDelBloque);
    for (let i = 0; i < muestrasDelBloque; i++) {
      if (this.resto !== 0 || this.saltos[i] !== 0) {
        this.resto = this.resto * caida + this.saltos[i];
        this.saltos[i] = 0;
        if (this.resto < 1e-6 && this.resto > -1e-6) this.resto = 0;
        left[i] += this.resto;
      }
      const suma = left[i];
      if (!(suma <= 0.92 && suma >= -0.92)) left[i] = this.softClip(suma);
    }
    if (right !== left) right.set(left);

    // Limpiar voces terminadas in-place (evita crear nuevo array = no GC en audio thread)
    this._cleanupVoices();

    return true;
  }

  generateKick(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.05) {
      voice.done = true;
      return 0;
    }

    // Frequency sweep
    const sweepT = Math.min(1, t / voice.sweep);
    const freq = voice.startFreq + (voice.endFreq - voice.startFreq) * sweepT;

    // Oscillator
    voice.phase += freq / sampleRate;
    const osc = Math.sin(voice.phase * 2 * Math.PI);

    // Sub oscillator
    voice.phase2 += (freq * 0.5) / sampleRate;
    const sub = Math.sin(voice.phase2 * 2 * Math.PI) * 0.4;

    // Envelope
    const env = Math.exp(-t / (voice.decay * 0.5)) * voice.velocity;

    return this.softClip((osc + sub) * env * 0.7);
  }

  generateHihat(voice) {
    const t = voice.elapsed;
    const decayTime = voice.decay || 0.04;
    const openness = voice.openness || 0;

    if (t > decayTime + 0.05) {
      voice.done = true;
      return 0;
    }

    // Ruido blanco base
    const noise = Math.random() * 2 - 1;

    // Simulación de filtro highpass más pronunciado para hi-hat
    // Para closed: más filtrado (sonido más "apretado")
    // Para open: menos filtrado (más cuerpo)
    const filterAmount = 0.2 + openness * 0.15;
    let filtered = noise * filterAmount;
    const afinacion = voice.kitAfinacion || 1;
    if (voice.kitAfinacion) {
      // Un pasobanda de dos polos que sube y baja con la afinación: lo que separa un plato grueso de uno fino.
      const f = 2 * Math.sin(Math.PI * Math.min(0.16, (6200 * afinacion) / sampleRate));
      voice.svfBajo = (voice.svfBajo || 0) + f * (voice.svfBanda || 0);
      const alto = noise - voice.svfBajo - 0.9 * (voice.svfBanda || 0);
      voice.svfBanda = (voice.svfBanda || 0) + f * alto;
      filtered = (voice.svfBanda * 0.95 + alto * 0.06) * filterAmount * voice.kitNivel;
    }

    // Añadir componente metálico (ondas cuadradas inarmónicas)
    if (!voice.metalPhase1) voice.metalPhase1 = 0;
    if (!voice.metalPhase2) voice.metalPhase2 = 0;

    // Frecuencias metálicas inarmónicas
    const metalFreq1 = (6500 + openness * 1500) * afinacion;
    const metalFreq2 = (8200 + openness * 2000) * afinacion;

    voice.metalPhase1 += metalFreq1 / sampleRate;
    voice.metalPhase2 += metalFreq2 / sampleRate;

    // Ondas cuadradas para componente metálico
    const metal1 = (voice.metalPhase1 % 1 > 0.5 ? 1 : -1) * 0.08;
    const metal2 = (voice.metalPhase2 % 1 > 0.5 ? 1 : -1) * 0.06;

    // Mezclar ruido con componente metálico
    filtered += (metal1 + metal2) * (0.3 + openness * 0.2 + (voice.kitMetal || 0) * 0.7);

    // Envelope con dos etapas para hi-hat open
    let env;
    if (openness > 0.3) {
      // Hi-hat abierto: ataque rápido, sustain, decay largo
      const attackTime = 0.002;
      const sustainTime = 0.02 + openness * 0.08;
      if (t < attackTime) {
        env = (t / attackTime) * voice.velocity;
      } else if (t < sustainTime) {
        env = voice.velocity * 0.9;
      } else {
        env = Math.exp(-(t - sustainTime) / (decayTime * 0.6)) * voice.velocity * 0.9;
      }
    } else {
      // Hi-hat cerrado: decay exponencial simple
      env = Math.exp(-t / decayTime) * voice.velocity;
    }

    // Añadir un poco de "sizzle" para hi-hats abiertos
    const sizzle = openness > 0.5 ? Math.sin(t * 12000) * 0.02 * Math.exp(-t / 0.1) : 0;

    return this.softClip((filtered + sizzle) * env * 0.45);
  }

  generateSnare(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.05) {
      voice.done = true;
      return 0;
    }

    // Tone - cuerpo del snare
    voice.phase += voice.toneFreq / sampleRate;
    const tone = Math.sin(voice.phase * 2 * Math.PI) * 0.35;

    // Noise con filtrado simple (simulación highpass + lowpass)
    const rawNoise = Math.random() * 2 - 1;

    // Inicializar estados del filtro si no existen
    if (voice.lastNoise === undefined) voice.lastNoise = 0;
    if (voice.filteredNoise === undefined) voice.filteredNoise = 0;

    // Highpass simple: diferencia con muestra anterior (corta graves)
    const highpassed = rawNoise - voice.lastNoise * 0.7;
    voice.lastNoise = rawNoise;

    // Lowpass simple: promedio con muestra anterior (suaviza agudos digitales)
    const lowpassCoeff = 0.65; // Menor = más suave
    voice.filteredNoise = lowpassCoeff * highpassed + (1 - lowpassCoeff) * voice.filteredNoise;

    // Nivel de ruido reducido para menos "arena"
    const noise = voice.filteredNoise * 0.32;

    // Envelopes más punchy
    const toneEnv = Math.exp(-t / 0.04) * voice.velocity; // Más rápido decay del tono
    const noiseEnv = Math.exp(-t / (voice.decay * 0.85)) * voice.velocity;

    return this.softClip(tone * toneEnv + noise * noiseEnv);
  }

  generateBass(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.03) {
      voice.done = true;
      return 0;
    }

    // Sawtooth oscillator
    voice.phase += voice.freq / sampleRate;
    if (voice.phase > 1) voice.phase -= 1;
    const saw = (voice.phase * 2 - 1) * 0.4;

    // Sub sine
    voice.phase2 += (voice.freq * 0.5) / sampleRate;
    const sub = Math.sin(voice.phase2 * 2 * Math.PI) * 0.3;

    // MORDIENTE (2º armónico): da el "borde" que hace AUDIBLE la línea de bajo en
    // la mezcla y en altavoces pequeños; el saw+sub solos eran un colchón sordo.
    // Decae más rápido que el cuerpo (el ataque define, el sostén queda redondo).
    const biteEnv = Math.exp(-t / 0.09);
    const bite = Math.sin(voice.phase * 4 * Math.PI) * 0.16 * biteEnv;

    // Envelope
    const attackEnd = 0.01;
    let env;
    if (t < attackEnd) {
      env = (t / attackEnd) * voice.velocity;
    } else {
      env = Math.exp(-(t - attackEnd) / (voice.decay * 0.4)) * voice.velocity;
    }

    return this.softClip((saw + sub + bite) * env * 0.72);
  }

  /**
   * Wobble Bass - LFO modulando filtro lowpass para efecto dubstep
   */
  generateWobbleBass(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.05) {
      voice.done = true;
      return 0;
    }

    // LFO para modulación del filtro
    voice.lfoPhase += voice.lfoRate / sampleRate;
    if (voice.lfoPhase > 1) voice.lfoPhase -= 1;

    // LFO con forma de onda triangular para wobble más suave
    const lfoValue = Math.abs(voice.lfoPhase * 2 - 1);

    // Calcular frecuencia de corte del filtro modulada por LFO
    const filterCutoff = voice.filterBase + (lfoValue * voice.lfoDepth * voice.filterRange);

    // Oscilador principal: mezcla de saw y square para más armónicos
    voice.phase += voice.freq / sampleRate;
    if (voice.phase > 1) voice.phase -= 1;

    const saw = (voice.phase * 2 - 1);
    const square = voice.phase > 0.5 ? 1 : -1;
    const rawOsc = saw * 0.6 + square * 0.4;

    // Sub oscillator (una octava abajo)
    voice.phase2 += (voice.freq * 0.5) / sampleRate;
    if (voice.phase2 > 1) voice.phase2 -= 1;
    const subOsc = Math.sin(voice.phase2 * 2 * Math.PI) * 0.5;

    // Filtro lowpass resonante (2-pole)
    // Coeficientes simplificados para filtro de estado variable
    const fc = Math.min(filterCutoff / sampleRate, 0.45);
    const q = 2.5; // Resonancia para ese sonido "wub"
    const f = 2 * Math.sin(Math.PI * fc);
    const damp = 1 / q;

    // Filtro de estado variable
    const input = rawOsc;
    const highpass = input - voice.filterState - damp * voice.filterState2;
    voice.filterState2 += f * highpass;
    voice.filterState += f * voice.filterState2;
    const lowpass = voice.filterState;

    // Añadir resonancia
    const resonance = voice.filterState2 * (q - 1) * 0.3;

    // Mezclar señal filtrada con sub
    const mixed = (lowpass + resonance) * 0.5 + subOsc;

    // Envelope con sustain más largo
    const attackTime = 0.01;
    const sustainLevel = 0.85;
    let env;
    if (t < attackTime) {
      env = (t / attackTime) * voice.velocity;
    } else {
      const decayT = t - attackTime;
      env = (sustainLevel + (1 - sustainLevel) * Math.exp(-decayT * 3))
            * Math.exp(-decayT / voice.decay) * voice.velocity;
    }

    return this.softClip(mixed * env * 0.55);
  }

  /**
   * Sub-Bass - Oscilador dedicado para frecuencias muy graves (20-60Hz)
   */
  generateSubBass(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.08) {
      voice.done = true;
      return 0;
    }

    // Oscilador sine puro para sub graves limpios
    voice.phase += voice.freq / sampleRate;
    if (voice.phase > 1) voice.phase -= 1;
    const pureSine = Math.sin(voice.phase * 2 * Math.PI);

    // Oscilador saw filtrado para añadir un poco de carácter
    voice.phase2 += voice.freq / sampleRate;
    if (voice.phase2 > 1) voice.phase2 -= 1;
    const rawSaw = voice.phase2 * 2 - 1;

    // Filtro lowpass simple para el saw (1-pole)
    const filterCoeff = Math.min(voice.filterFreq / sampleRate * 2 * Math.PI, 0.9);
    voice.filterState += filterCoeff * (rawSaw - voice.filterState);
    const filteredSaw = voice.filterState;

    // Mezclar según parámetros
    const mixed = pureSine * voice.subMix + filteredSaw * voice.sawMix;

    // Envelope suave con attack lento para evitar clicks
    const attackTime = 0.015;
    const releaseStart = voice.decay * 0.7;
    let env;

    if (t < attackTime) {
      // Attack suave (curva sinusoidal para evitar armónicos no deseados)
      env = Math.sin((t / attackTime) * Math.PI * 0.5) * voice.velocity;
    } else if (t < releaseStart) {
      // Sustain
      env = voice.velocity;
    } else {
      // Release suave
      const releaseT = t - releaseStart;
      const releaseDur = voice.decay - releaseStart + 0.08;
      env = Math.cos((releaseT / releaseDur) * Math.PI * 0.5) * voice.velocity;
    }

    // Ganancia mayor para compensar frecuencias bajas
    return this.softClip(mixed * env * 0.88);
  }

  generateClap(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.04) {
      voice.done = true;
      return 0;
    }

    // Burst pattern (3 micro-hits)
    const burstInterval = 0.012;
    const burstCount = 3;
    let sample = 0;

    for (let b = 0; b < burstCount; b++) {
      const burstStart = b * burstInterval;
      const burstT = t - burstStart;
      if (burstT < 0 || burstT > 0.03) continue;

      // Filtered noise for each burst
      const noise = Math.random() * 2 - 1;
      const burstEnv = Math.exp(-burstT / 0.015) * (1 - b * 0.15);
      sample += noise * burstEnv * 0.3;
    }

    // Overall envelope
    const env = Math.exp(-t / voice.decay) * voice.velocity;
    if (voice.kitAfinacion) {
      // La palmada de la canción: cuerpo afinado y su cola de sala (los tres chasquidos solos duran 54 ms y son siempre iguales).
      const cola = (Math.random() * 2 - 1) * 0.12 * Math.exp(-Math.max(0, t - 0.02) / (voice.decay * 0.45));
      const f = 2 * Math.sin(Math.PI * Math.min(0.16, (1500 * voice.kitAfinacion) / sampleRate));
      const entrada = sample + (t > 0.02 ? cola : 0);
      voice.svfBajo = (voice.svfBajo || 0) + f * (voice.svfBanda || 0);
      const alto = entrada - voice.svfBajo - 0.8 * (voice.svfBanda || 0);
      voice.svfBanda = (voice.svfBanda || 0) + f * alto;
      sample = voice.svfBanda * 1.5 + alto * 0.14;
    }

    return this.softClip(sample * env);
  }

  /**
   * Riser/Sweep - Ruido blanco con filtro que sube para builds
   */
  generateRiser(voice) {
    const t = voice.elapsed;
    if (t > voice.duration + 0.1) {
      voice.done = true;
      return 0;
    }

    // Progreso del sweep (0 a 1)
    const progress = Math.min(1, t / voice.duration);

    // Ruido blanco
    const noise = Math.random() * 2 - 1;

    // Frecuencia del filtro que sube exponencialmente
    const freqProgress = Math.pow(progress, 0.7); // Curva más natural
    const filterFreq = voice.startFreq + (voice.endFreq - voice.startFreq) * freqProgress;

    // Filtro bandpass resonante (2-pole state variable)
    const fc = Math.min(filterFreq / sampleRate, 0.45);
    const q = Math.max(0.5, voice.resonance || 0.5);
    const f = 2 * Math.sin(Math.PI * fc);
    const damp = 1 / q;

    const input = noise;
    const highpass = input - voice.filterState - damp * voice.filterState2;
    voice.filterState2 += f * highpass;
    voice.filterState += f * voice.filterState2;
    const bandpass = voice.filterState2;

    // Envelope que sube con el progress
    const envAttack = Math.min(1, t / 0.05); // Attack de 50ms
    const envRelease = t > voice.duration ? Math.exp(-(t - voice.duration) / 0.1) : 1;
    const env = envAttack * envRelease * (0.3 + progress * 0.7) * voice.velocity;

    // Añadir un poco de pitched component al final
    const pitchedMix = progress > 0.7 ? (progress - 0.7) / 0.3 : 0;
    voice.phase = (voice.phase || 0) + (filterFreq * 0.5) / sampleRate;
    const pitched = Math.sin(voice.phase * 2 * Math.PI) * pitchedMix * 0.3;

    return this.softClip((bandpass + pitched) * env * 0.5);
  }

  /**
   * Impact - Sonido de impacto grave para drops
   */
  generateImpact(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) {
      voice.done = true;
      return 0;
    }

    // Componente de golpe inicial (kick muy grave)
    voice.phase = (voice.phase || 0) + voice.freq / sampleRate;
    const punchFreq = voice.freq * (1 + Math.exp(-t * 40) * 2); // Sweep rápido hacia abajo
    voice.phase += (punchFreq - voice.freq) / sampleRate;

    const punch = Math.sin(voice.phase * 2 * Math.PI);
    const punchEnv = Math.exp(-t / 0.08) * voice.punch;

    // Componente de rumble (graves prolongados)
    voice.phase2 = (voice.phase2 || 0) + (voice.freq * 0.5) / sampleRate;
    const rumble = Math.sin(voice.phase2 * 2 * Math.PI);
    const rumbleEnv = Math.exp(-t / (voice.decay * 0.5)) * voice.rumble;

    // Componente de ruido filtrado (crash inicial)
    const noise = Math.random() * 2 - 1;
    const filterCoeff = Math.exp(-t * 15);
    voice.filterState = (voice.filterState || 0) * 0.95 + noise * 0.05 * filterCoeff;
    const noiseEnv = Math.exp(-t / 0.15) * 0.3;

    // Mezclar componentes
    const mixed = punch * punchEnv + rumble * rumbleEnv + voice.filterState * noiseEnv;

    return this.softClip(mixed * voice.velocity * 0.7);
  }

  /**
   * Hi-hat Roll - Rolls rápidos de hi-hat para builds y fills
   */
  generateHihatRoll(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.05) {
      voice.done = true;
      return 0;
    }

    // El rate acelera hacia el final (accelerando). Se usa un rate efectivo
    // LOCAL; antes se mutaba voice.rate cada muestra (~44100x/seg) de forma
    // compuesta, disparando el rate exponencialmente y colapsando hitInterval
    // a casi cero → zumbido continuo en vez de un roll.
    const accelFactor = 1 + (t / voice.decay) * 0.5;
    const effectiveRate = (voice.rate || 16) * accelFactor;
    const hitInterval = 1 / effectiveRate;
    const currentHitIndex = Math.floor(t / hitInterval);
    const timeInHit = t - currentHitIndex * hitInterval;

    // Generar hit si estamos al inicio del intervalo
    let sample = 0;
    if (timeInHit < 0.04) { // Cada hit dura máximo 40ms
      // Ruido base
      const noise = Math.random() * 2 - 1;
      const filterAmount = 0.25 + voice.openness * 0.1;
      let filtered = noise * filterAmount;

      // Componente metálico
      const metalFreq1 = 6500 + voice.openness * 1500;
      const metalFreq2 = 8200 + voice.openness * 2000;
      voice.metalPhase1 += metalFreq1 / sampleRate;
      voice.metalPhase2 += metalFreq2 / sampleRate;

      const metal1 = (voice.metalPhase1 % 1 > 0.5 ? 1 : -1) * 0.06;
      const metal2 = (voice.metalPhase2 % 1 > 0.5 ? 1 : -1) * 0.04;
      filtered += (metal1 + metal2) * 0.3;

      // Envelope del hit individual
      const hitEnv = Math.exp(-timeInHit / (0.015 + voice.openness * 0.02));
      sample = filtered * hitEnv;
    }

    // Envelope general (fade out del roll)
    const rollEnv = Math.exp(-t / voice.decay) * voice.velocity;

    return this.softClip(sample * rollEnv * 0.4);
  }

  /**
   * Pitch Drop - Efecto de bajada de pitch dramática para drops
   */
  generatePitchDrop(voice) {
    const t = voice.elapsed;
    if (t > voice.duration + 0.1) {
      voice.done = true;
      return 0;
    }

    // Progreso del drop (0 a 1)
    const progress = Math.min(1, t / voice.duration);

    // Frecuencia que baja exponencialmente
    const freqProgress = Math.pow(1 - progress, 1.5); // Curva que acelera al final
    const currentFreq = voice.endFreq + (voice.startFreq - voice.endFreq) * freqProgress;

    // Oscilador según tipo de onda
    voice.phase = (voice.phase || 0) + currentFreq / sampleRate;
    if (voice.phase > 1) voice.phase -= 1;

    let osc = 0;
    switch (voice.waveform) {
      case 'sine':
        osc = Math.sin(voice.phase * 2 * Math.PI);
        break;
      case 'square':
        osc = voice.phase > 0.5 ? 1 : -1;
        break;
      case 'saw':
      default:
        osc = voice.phase * 2 - 1;
        break;
    }

    // Filtro lowpass que sigue la frecuencia
    const filterFreq = currentFreq * 2;
    const filterCoeff = Math.min(filterFreq / sampleRate * 2 * Math.PI, 0.9);
    voice.filterState = (voice.filterState || 0) + filterCoeff * (osc - voice.filterState);

    // Envelope
    const envAttack = Math.min(1, t / 0.01);
    const envRelease = t > voice.duration ? Math.exp(-(t - voice.duration) / 0.1) : 1;
    const env = envAttack * envRelease * voice.velocity;

    // Distorsión suave al final del drop
    const distortion = progress > 0.7 ? 1 + (progress - 0.7) * 0.5 : 1;

    return this.softClip(voice.filterState * env * 0.6 * distortion);
  }

  /**
   * Industrial Kick - Kick distorsionado y agresivo para música industrial
   */
  generateIndustrialKick(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.08) {
      voice.done = true;
      return 0;
    }

    // Frequency sweep más agresivo; con cola tonal (gabber), caída exponencial de 909 hasta la nota.
    const sweepT = Math.min(1, t / voice.sweep);
    const freq = voice.sostenido > 0
      ? voice.endFreq + (voice.startFreq - voice.endFreq) * Math.exp(-t / voice.caida)
      : voice.startFreq + (voice.endFreq - voice.startFreq) * sweepT;

    // Oscilador principal
    voice.phase += freq / sampleRate;
    let osc = Math.sin(voice.phase * 2 * Math.PI);

    // Añadir armónicos para más agresividad
    voice.phase2 = (voice.phase2 || 0) + (freq * 2) / sampleRate;
    const harm2 = Math.sin(voice.phase2 * 2 * Math.PI) * 0.3;

    voice.phase3 = (voice.phase3 || 0) + (freq * 3) / sampleRate;
    const harm3 = Math.sin(voice.phase3 * 2 * Math.PI) * 0.15;

    osc = osc + harm2 + harm3;

    // Distorsión hard clipping
    const distAmt = voice.distortion;
    osc = Math.tanh(osc * (1 + distAmt * 4)) * (1 - distAmt * 0.2);

    // Ruido de golpe (click inicial)
    const noise = Math.random() * 2 - 1;
    const noiseEnv = Math.exp(-t / 0.01) * voice.noiseAmount;

    // Envelope. Con cola tonal: el golpe cae a `sostenido` y la nota aguanta hasta el final de la
    // cola, donde se apaga en 60 ms (sin corte seco antes del bombo siguiente).
    let env;
    if (voice.sostenido > 0) {
      const golpe = (1 - voice.sostenido) * Math.exp(-t / 0.03);
      const nota = voice.sostenido * Math.exp(-t / (voice.decay * 2.5));
      const apagado = Math.max(0, Math.min(1, (voice.decay + 0.06 - t) / 0.06));
      env = (golpe + nota) * apagado * voice.velocity;
    } else {
      env = Math.exp(-t / (voice.decay * 0.4)) * voice.velocity;
    }

    return this.softClip((osc + noise * noiseEnv) * env * 0.75);
  }

  /**
   * Industrial Snare - Snare metálico y distorsionado
   */
  generateIndustrialSnare(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.08) {
      voice.done = true;
      return 0;
    }

    // Tono bajo distorsionado
    voice.phase += voice.toneFreq / sampleRate;
    let tone = Math.sin(voice.phase * 2 * Math.PI);
    tone = Math.tanh(tone * (1 + voice.distortion * 3));

    // Componente metálico con múltiples frecuencias
    voice.metalPhase += voice.metalFreq / sampleRate;
    const metal1 = Math.sin(voice.metalPhase * 2 * Math.PI);
    const metal2 = Math.sin(voice.metalPhase * 1.41 * 2 * Math.PI);
    const metal3 = Math.sin(voice.metalPhase * 2.37 * 2 * Math.PI);
    let metal = (metal1 + metal2 * 0.7 + metal3 * 0.5) * 0.15;
    metal = Math.tanh(metal * 3);

    // Ruido filtrado
    const rawNoise = Math.random() * 2 - 1;
    const highpassed = rawNoise - voice.lastNoise * 0.6;
    voice.lastNoise = rawNoise;
    voice.filteredNoise = 0.55 * highpassed + 0.45 * voice.filteredNoise;
    const noise = voice.filteredNoise * 0.4;

    // Envelopes
    const toneEnv = Math.exp(-t / 0.035) * voice.velocity;
    const metalEnv = Math.exp(-t / 0.08) * voice.velocity;
    const noiseEnv = Math.exp(-t / voice.decay) * voice.velocity;

    return this.softClip(tone * toneEnv * 0.4 + metal * metalEnv + noise * noiseEnv);
  }

  /**
   * Metal Crash - Impacto metálico inarmónico
   */
  generateMetalCrash(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) {
      voice.done = true;
      return 0;
    }

    // Múltiples osciladores inarmónicos
    let sample = 0;
    for (let i = 0; i < voice.freqs.length; i++) {
      voice.phases[i] += voice.freqs[i] / sampleRate;
      // Mezcla de sine y square para textura metálica
      const sine = Math.sin(voice.phases[i] * 2 * Math.PI);
      const square = voice.phases[i] % 1 > 0.5 ? 1 : -1;
      sample += (sine * 0.7 + square * 0.3) * (1 / (i + 1));
    }
    sample *= 0.25;

    // Ruido metálico
    const noise = Math.random() * 2 - 1;
    voice.noiseState = voice.noiseState * 0.85 + noise * 0.15;
    const noiseAmount = Math.exp(-t / 0.05) * 0.4;

    // Resonancia
    sample = Math.tanh(sample * voice.resonance);

    // Envelope con ataque rápido y decay largo
    const attackEnd = 0.002;
    let env;
    if (t < attackEnd) {
      env = (t / attackEnd) * voice.velocity;
    } else {
      env = Math.exp(-(t - attackEnd) / voice.decay) * voice.velocity;
    }

    return this.softClip((sample + voice.noiseState * noiseAmount) * env * 0.5);
  }

  /**
   * Machinegun - Golpes mecánicos repetitivos
   */
  generateMachinegun(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.05) {
      voice.done = true;
      return 0;
    }

    // Calcular hit actual
    const hitInterval = 1 / voice.rate;
    const hitIndex = Math.floor(t / hitInterval);
    const timeInHit = t - hitIndex * hitInterval;

    let sample = 0;
    if (timeInHit < 0.025) {
      // Click metálico inicial
      voice.clickPhase += 800 / sampleRate;
      const click = Math.sin(voice.clickPhase * 2 * Math.PI) * Math.exp(-timeInHit / 0.003);

      // Golpe de percusión
      voice.hitPhase += voice.freq / sampleRate;
      const hit = Math.sin(voice.hitPhase * 2 * Math.PI) * Math.exp(-timeInHit / 0.01);

      // Ruido de mecánica
      const noise = (Math.random() * 2 - 1) * Math.exp(-timeInHit / 0.008) * 0.3;

      sample = click * 0.5 + hit * 0.4 + noise;
      sample = Math.tanh(sample * 2); // Distorsión
    }

    // Envelope general
    const env = Math.exp(-t / voice.decay) * voice.velocity;

    return this.softClip(sample * env * 0.6);
  }

  /**
   * Noise Burst - Ráfaga de ruido filtrado para efectos industriales
   */
  generateNoiseBurst(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.05) {
      voice.done = true;
      return 0;
    }

    // Ruido blanco
    const noise = Math.random() * 2 - 1;

    // Filtro bandpass resonante
    const fc = Math.min(voice.filterFreq / sampleRate, 0.45);
    const q = Math.max(0.5, voice.resonance || 0.5);
    const f = 2 * Math.sin(Math.PI * fc);
    const damp = 1 / q;

    const highpass = noise - voice.filterState - damp * voice.filterState2;
    voice.filterState2 += f * highpass;
    voice.filterState += f * voice.filterState2;
    const bandpass = voice.filterState2;

    // Envelope con ataque instantáneo
    const env = Math.exp(-t / voice.decay) * voice.velocity;

    return this.softClip(bandpass * env * 0.5);
  }

  /**
   * Industrial Bass - Bajo grave saturado con armónicos para música industrial
   */
  generateIndustrialBass(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) {
      voice.done = true;
      return 0;
    }

    // Oscilador fundamental (saw)
    voice.phase += voice.freq / sampleRate;
    if (voice.phase > 1) voice.phase -= 1;
    let fundamental = voice.phase * 2 - 1;

    // Sub-octava para peso extra
    voice.phase2 += (voice.freq * 0.5) / sampleRate;
    if (voice.phase2 > 1) voice.phase2 -= 1;
    const subOctave = Math.sin(voice.phase2 * 2 * Math.PI) * voice.subOctave;

    // Armónicos superiores para "grit"
    voice.phase3 += (voice.freq * 2) / sampleRate;
    if (voice.phase3 > 1) voice.phase3 -= 1;
    const harmonics = (voice.phase3 * 2 - 1) * voice.harmonics * 0.4;

    // Mezclar
    let mixed = fundamental + subOctave + harmonics;

    // Saturación (waveshaping)
    const satAmt = voice.saturation;
    mixed = Math.tanh(mixed * (1 + satAmt * 5)) * (1 - satAmt * 0.15);

    // Filtro lowpass simple
    const filterCoeff = Math.min(voice.filterFreq / sampleRate * 2, 0.9);
    voice.filterState = voice.filterState + filterCoeff * (mixed - voice.filterState);

    // Envelope con sustain
    const attackEnd = 0.02;
    const sustainEnd = voice.decay * 0.6;
    let env;
    if (t < attackEnd) {
      env = (t / attackEnd) * voice.velocity;
    } else if (t < sustainEnd) {
      env = voice.velocity * 0.85;
    } else {
      env = Math.exp(-(t - sustainEnd) / (voice.decay * 0.4)) * voice.velocity * 0.85;
    }

    return this.softClip(voice.filterState * env * 0.7);
  }

  /**
   * Factory Hum - Zumbido de maquinaria de fábrica (50/60Hz)
   */
  generateFactoryHum(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) {
      voice.done = true;
      return 0;
    }

    // Frecuencia base (50Hz o 60Hz típico de red eléctrica)
    voice.phase += voice.freq / sampleRate;
    const fundamental = Math.sin(voice.phase * 2 * Math.PI);

    // Armónicos pares (característicos de transformadores)
    voice.phase2 += (voice.freq * 2) / sampleRate;
    const harm2 = Math.sin(voice.phase2 * 2 * Math.PI) * 0.5;

    voice.phase3 += (voice.freq * 3) / sampleRate;
    const harm3 = Math.sin(voice.phase3 * 2 * Math.PI) * 0.25;

    // Modulación lenta (variación de carga)
    voice.modPhase += voice.modRate / sampleRate;
    const modulation = 1 + Math.sin(voice.modPhase * 2 * Math.PI) * 0.15;

    // Ruido de rumble (vibraciones mecánicas)
    const rumbleNoise = (Math.random() * 2 - 1) * voice.rumble * 0.1;

    // Mezclar
    let mixed = (fundamental + harm2 + harm3) * modulation * voice.buzz + rumbleNoise;

    // Saturación suave
    mixed = Math.tanh(mixed * 1.5);

    // Envelope con fade in/out suave
    const fadeIn = Math.min(1, t / 0.1);
    const fadeOut = t > voice.decay ? Math.exp(-(t - voice.decay) / 0.1) : 1;
    const env = fadeIn * fadeOut * voice.velocity;

    return this.softClip(mixed * env * 0.5);
  }

  /**
   * Hydraulic - Pistón hidráulico (golpe + siseo de presión)
   */
  generateHydraulic(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.15) {
      voice.done = true;
      return 0;
    }

    // Fase 1: Golpe mecánico inicial (primeros 50ms)
    let punch = 0;
    if (t < 0.05) {
      voice.phase = (voice.phase || 0) + voice.punchFreq / sampleRate;
      const punchFreq = voice.punchFreq * (1 + (0.05 - t) * 20);
      voice.phase += (punchFreq - voice.punchFreq) / sampleRate;
      punch = Math.sin(voice.phase * 2 * Math.PI) * Math.exp(-t / 0.015) * voice.pressure;
    }

    // Fase 2: Siseo de liberación de presión
    let hiss = 0;
    if (t > 0.02) {
      const hissT = t - 0.02;
      const noise = Math.random() * 2 - 1;
      // Filtro highpass para siseo
      voice.noiseState = (voice.noiseState || 0) * 0.85 + noise * 0.15;
      const filtered = noise - voice.noiseState;
      hiss = filtered * Math.exp(-hissT / voice.hissDecay) * voice.pressure * 0.4;
    }

    // Componente metálico (clic de válvula)
    let metalClick = 0;
    if (t < 0.01) {
      metalClick = (Math.random() * 2 - 1) * Math.exp(-t / 0.002) * 0.5;
    }

    const mixed = punch + hiss + metalClick;
    const env = voice.velocity;

    return this.softClip(mixed * env * 0.6);
  }

  /**
   * Grinder - Amoladora/lijadora industrial
   */
  generateGrinder(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) {
      voice.done = true;
      return 0;
    }

    // Rotación base
    voice.rotationPhase += voice.speed / sampleRate;
    const rotation = Math.sin(voice.rotationPhase * 2 * Math.PI);

    // Ruido de fricción modulado por rotación
    const noise = Math.random() * 2 - 1;
    const modulatedNoise = noise * (0.5 + rotation * 0.5) * voice.grit;

    // Componente metálico agudo
    voice.phase = (voice.phase || 0) + voice.metalFreq / sampleRate;
    const metal = Math.sin(voice.phase * 2 * Math.PI) * 0.15;

    // Filtro para "arena"
    const filterCoeff = 0.3 + voice.grit * 0.4;
    voice.filterState = voice.filterState * (1 - filterCoeff) + modulatedNoise * filterCoeff;

    // Mezclar
    let mixed = voice.filterState + metal * (1 + rotation * 0.5);

    // Saturación
    mixed = Math.tanh(mixed * 2);

    // Envelope con sustain
    const fadeIn = Math.min(1, t / 0.05);
    const fadeOut = t > voice.decay ? Math.exp(-(t - voice.decay) / 0.1) : 1;
    const env = fadeIn * fadeOut * voice.velocity;

    return this.softClip(mixed * env * 0.45);
  }

  /**
   * Steam Pipe - Vapor/tubería con resonancia metálica
   */
  generateSteamPipe(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) {
      voice.done = true;
      return 0;
    }

    // Ruido blanco base (vapor)
    const noise = Math.random() * 2 - 1;

    // Filtro bandpass resonante (resonancia de tubería)
    const fc = Math.min(voice.pipeFreq / sampleRate, 0.45);
    const q = Math.max(0.5, voice.resonance || 0.5);
    const f = 2 * Math.sin(Math.PI * fc);
    const damp = 1 / q;

    const input = noise * voice.pressure;
    const highpass = input - voice.filterState - damp * voice.filterState2;
    voice.filterState2 += f * highpass;
    voice.filterState += f * voice.filterState2;
    const bandpass = voice.filterState2;

    // Modulación de presión (fluctuaciones)
    const pressureMod = 1 + Math.sin(t * 15) * 0.1 + Math.sin(t * 7) * 0.05;

    // Componente de graves (rumble de tubería)
    const rumble = Math.sin(t * 30) * 0.1 * Math.exp(-t / 0.2);

    const mixed = (bandpass * pressureMod + rumble);

    // Envelope
    const fadeIn = Math.min(1, t / 0.02);
    const fadeOut = t > voice.decay ? Math.exp(-(t - voice.decay) / 0.08) : 1;
    const env = fadeIn * fadeOut * voice.velocity;

    return this.softClip(mixed * env * 0.5);
  }

  /**
   * Motor Loop - Motor industrial de baja frecuencia
   */
  generateMotorLoop(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) {
      voice.done = true;
      return 0;
    }

    // Frecuencia base del motor
    const motorFreq = voice.freq;
    let motorSound = 0;

    // Simular cilindros disparando en secuencia
    const cylinders = Math.min(voice.cylinders, 8);
    const cylinderInterval = 1 / (motorFreq * cylinders);

    for (let c = 0; c < cylinders; c++) {
      const phase = (t * motorFreq * cylinders + c / cylinders) % 1;
      voice.cylinderPhase[c] = phase;

      // Cada cilindro produce un pulso
      if (phase < 0.1) {
        const pulseEnv = Math.exp(-phase / 0.02);
        motorSound += Math.sin(phase * 80 * Math.PI) * pulseEnv * 0.3;
      }
    }

    // Rumble de baja frecuencia
    voice.phase = (voice.phase || 0) + motorFreq / sampleRate;
    const rumble = Math.sin(voice.phase * 2 * Math.PI) * voice.rumble;

    // Clics mecánicos aleatorios
    let clicks = 0;
    if (Math.random() < voice.clickAmount * 0.1) {
      clicks = (Math.random() * 2 - 1) * 0.2;
    }

    // Mezclar
    let mixed = motorSound + rumble + clicks;

    // Saturación suave
    mixed = Math.tanh(mixed * 1.8);

    // Envelope con sustain largo
    const fadeIn = Math.min(1, t / 0.1);
    const fadeOut = t > voice.decay ? Math.exp(-(t - voice.decay) / 0.15) : 1;
    const env = fadeIn * fadeOut * voice.velocity;

    return this.softClip(mixed * env * 0.55);
  }

  /**
   * Anvil - Golpe de martillo sobre yunque/metal
   */
  generateAnvil(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) {
      voice.done = true;
      return 0;
    }

    let sample = 0;

    // Múltiples frecuencias metálicas inarmónicas
    for (let i = 0; i < voice.metalFreqs.length; i++) {
      voice.phases[i] += voice.metalFreqs[i] / sampleRate;
      const partial = Math.sin(voice.phases[i] * 2 * Math.PI);
      // Cada parcial decae a diferente velocidad
      const partialEnv = Math.exp(-t / (voice.decay * (0.3 + i * 0.2)));
      sample += partial * partialEnv * (1 / (i + 1));
    }

    // Golpe inicial (transiente)
    const hitTransient = Math.exp(-t / 0.003) * voice.hitIntensity;
    const hitNoise = (Math.random() * 2 - 1) * hitTransient * 0.5;

    // Resonancia (ring)
    sample *= voice.resonance;
    sample += hitNoise;

    // Saturación metálica
    sample = Math.tanh(sample * 2.5);

    const env = voice.velocity;
    return this.softClip(sample * env * 0.5);
  }

  /**
   * Chains - Cadenas arrastrándose y golpeando
   */
  generateChains(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) {
      voice.done = true;
      return 0;
    }

    let sample = 0;

    // Simular múltiples eslabones con frecuencias diferentes
    const baseFreq = 800 + voice.metalness * 2000;
    for (let i = 0; i < voice.linkCount; i++) {
      // Cada eslabón tiene fase y frecuencia ligeramente diferente
      const linkFreq = baseFreq * (1 + (i * 0.15) + Math.sin(t * voice.speed + i) * 0.1);
      voice.phases[i] = (voice.phases[i] || 0) + linkFreq / sampleRate;

      // Activación aleatoria de eslabones (colisiones)
      const linkActive = Math.sin(t * voice.speed * 3 + i * 0.8) > 0.3;
      if (linkActive) {
        const linkSound = Math.sin(voice.phases[i] * 2 * Math.PI) * (1 / (i + 3));
        sample += linkSound;
      }
    }

    // Ruido de arrastre
    const dragNoise = (Math.random() * 2 - 1) * 0.15;
    voice.noiseState = voice.noiseState * 0.9 + dragNoise * 0.1;

    sample += voice.noiseState * voice.metalness;

    // Envelope con variación
    const envMod = 1 + Math.sin(t * voice.speed * 2) * 0.3;
    const fadeOut = t > voice.decay ? Math.exp(-(t - voice.decay) / 0.1) : 1;
    const env = voice.velocity * envMod * fadeOut;

    return this.softClip(sample * env * 0.4);
  }

  /**
   * Sheet Metal - Chapa metálica vibrando
   */
  /** Taladro: armónicos de motor que suben de tono al apretar, temblor de broca y grano de polvo. */
  generateDrill(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.08) { voice.done = true; return 0; }
    const aprieta = 1 - Math.exp(-t / 0.22);
    const suelta = t > voice.decay * 0.8 ? Math.max(0, 1 - (t - voice.decay * 0.8) / (voice.decay * 0.2 + 0.08)) : 1;
    const temblor = 1 + 0.025 * Math.sin(2 * Math.PI * 23 * t);
    const freq = (voice.freqLow + (voice.freqHigh - voice.freqLow) * aprieta * suelta) * temblor;
    voice.phase += freq / sampleRate;
    voice.phase2 += (freq * 2.01) / sampleRate;
    const motor = Math.sin(2 * Math.PI * voice.phase) * 0.55 + Math.sin(2 * Math.PI * voice.phase2) * 0.3
      + Math.sin(2 * Math.PI * voice.phase * 3.02) * 0.15;
    const ruido = Math.random() * 2 - 1;
    voice.noiseState += 0.35 * (ruido - voice.noiseState);
    const grano = (ruido - voice.noiseState) * voice.grit * (0.6 + 0.4 * Math.sin(2 * Math.PI * 41 * t));
    const env = Math.min(1, t / 0.02) * suelta * voice.velocity;
    return this.softClip(Math.tanh((motor + grano * 0.5) * 1.6) * env * 0.45);
  }

  /** Cristales rotos: chasquido de ruido brillante y esquirlas agudas que caen. */
  generateGlassBreak(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) { voice.done = true; return 0; }
    const ruido = Math.random() * 2 - 1;
    const brillante = ruido - voice.crackState;
    voice.crackState = ruido;
    let muestra = brillante * Math.exp(-t / 0.012) * 0.9;
    for (const esquirla of voice.shards) {
      const desde = t - esquirla.t0;
      if (desde < 0 || desde > esquirla.d * 6) continue;
      muestra += Math.sin(2 * Math.PI * (esquirla.f * desde + esquirla.fase)) * Math.exp(-desde / esquirla.d) * esquirla.amp * 0.3;
    }
    return this.softClip(muestra * voice.velocity * 0.6);
  }

  generateSheetMetal(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.15) {
      voice.done = true;
      return 0;
    }

    // Frecuencias precomputadas en triggerDrum (voice.freqs). Fallback defensivo
    // por si una voz antigua no las tuviera.
    const freqs = voice.freqs || [
      150 + (1 - voice.size) * 400,
    ];

    let sample = 0;
    for (let i = 0; i < freqs.length; i++) {
      voice.phases[i] = (voice.phases[i] || 0) + freqs[i] / sampleRate;
      // Mezcla de sine y square para textura metálica
      const sine = Math.sin(voice.phases[i] * 2 * Math.PI);
      const square = voice.phases[i] % 1 > 0.5 ? 1 : -1;
      const partial = (sine * 0.7 + square * 0.3 * voice.thickness) * Math.exp(-t / (voice.decay * (0.5 + i * 0.1)));
      sample += partial * (1 / (i + 1));
    }

    // Transiente de golpe
    const hitTransient = Math.exp(-t / 0.005) * 0.5;
    sample += (Math.random() * 2 - 1) * hitTransient;

    // Vibración/wobble característico de chapas
    const wobble = Math.sin(t * 15 + Math.sin(t * 3) * 2) * 0.1 * Math.exp(-t / 0.3);
    sample *= (1 + wobble);

    const env = voice.velocity;
    return this.softClip(sample * env * 0.45);
  }

  /**
   * Feedback - Acople de amplificador
   */
  generateFeedback(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) {
      voice.done = true;
      return 0;
    }

    // Oscilador base con deriva de frecuencia (inestabilidad del feedback)
    const freqDrift = Math.sin(t * voice.wobbleRate) * voice.freq * 0.1;
    voice.phase = (voice.phase || 0) + (voice.freq + freqDrift) / sampleRate;

    // Forma de onda distorsionada
    let osc = Math.sin(voice.phase * 2 * Math.PI);
    osc += Math.sin(voice.phase * 2.01 * 2 * Math.PI) * 0.3; // Ligero batido

    // Filtro resonante (simula el resonador del feedback)
    const fc = Math.min((voice.freq + freqDrift) / sampleRate, 0.45);
    const q = 8 + (voice.intensity || 0) * 10;
    const f = 2 * Math.sin(Math.PI * fc);
    const damp = 1 / q;

    const input = osc * voice.intensity;
    const highpass = input - voice.filterState - damp * voice.filterState2;
    voice.filterState2 += f * highpass;
    voice.filterState += f * voice.filterState2;
    let filtered = voice.filterState2;

    // Saturación agresiva
    filtered = Math.tanh(filtered * 3);

    // Envelope con build-up y sustain
    const buildUp = Math.min(1, t / 0.15);
    const fadeOut = t > voice.decay ? Math.exp(-(t - voice.decay) / 0.1) : 1;
    const env = buildUp * fadeOut * voice.velocity;

    return this.softClip(filtered * env * 0.5);
  }

  /**
   * Distorted Noise - Ruido harsh/abrasivo (power electronics style)
   */
  generateDistortedNoise(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.05) {
      voice.done = true;
      return 0;
    }

    // Ruido blanco
    let noise = Math.random() * 2 - 1;

    // Bitcrushing (reducción de bits)
    const levels = Math.pow(2, voice.bitcrush);
    noise = Math.round(noise * levels) / levels;

    // Filtro
    const filterCoeff = Math.min(voice.filterFreq / sampleRate * 2, 0.95);
    voice.filterState = voice.filterState * (1 - filterCoeff) + noise * filterCoeff;

    // Distorsión extrema en cascada
    let distorted = voice.filterState;
    for (let i = 0; i < 3; i++) {
      distorted = Math.tanh(distorted * (1 + voice.harshness * 4));
    }

    // Añadir frecuencias abrasivas
    const abrasive = Math.sin(t * 5000 * (1 + voice.harshness)) * 0.1;
    distorted += abrasive * voice.harshness;

    // Envelope
    const env = Math.exp(-t / voice.decay) * voice.velocity;

    return this.softClip(distorted * env * 0.4);
  }

  /**
   * Clang - Golpe metálico resonante (tubos, vigas)
   */
  generateClang(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.1) {
      voice.done = true;
      return 0;
    }

    let sample = 0;

    // Parciales de tubo/viga metálica
    for (let i = 0; i < voice.overtones.length; i++) {
      const freq = voice.freq * voice.overtones[i];
      voice.phases[i] = (voice.phases[i] || 0) + freq / sampleRate;

      const partial = Math.sin(voice.phases[i] * 2 * Math.PI);
      // Decays diferentes para cada parcial
      const partialDecay = voice.decay * (1 - i * 0.15);
      const partialEnv = Math.exp(-t / partialDecay);
      sample += partial * partialEnv * (1 / Math.sqrt(i + 1));
    }

    // Componente metálico agudo
    const metalHighFreq = voice.freq * 12;
    voice.phase = (voice.phase || 0) + metalHighFreq / sampleRate;
    const metalHigh = Math.sin(voice.phase * 2 * Math.PI) * 0.1 * Math.exp(-t / 0.03);
    sample += metalHigh * voice.metallic;

    // Transiente de golpe
    const hit = Math.exp(-t / 0.002) * 0.6;
    sample += (Math.random() * 2 - 1) * hit;

    // Saturación para carácter metálico
    sample = Math.tanh(sample * (1 + voice.metallic));

    const env = voice.velocity;
    return this.softClip(sample * env * 0.5);
  }

  /**
   * Gated Synth - Sintetizador con gate (estilo EBM)
   */
  generateGatedSynth(voice) {
    const t = voice.elapsed;
    if (t > voice.decay + 0.05) {
      voice.done = true;
      return 0;
    }

    // Osciladores
    voice.phase = (voice.phase || 0) + voice.freq / sampleRate;
    if (voice.phase > 1) voice.phase -= 1;

    // Saw wave
    const saw = (voice.phase * 2 - 1) * voice.sawMix;

    // Pulse wave (duty cycle variable)
    const pulseWidth = 0.3 + Math.sin(t * 2) * 0.15;
    const pulse = (voice.phase > pulseWidth ? 1 : -1) * voice.pulseMix;

    let mixed = saw + pulse;

    // Filtro lowpass
    const filterCoeff = Math.min(voice.filterFreq / sampleRate * 2, 0.9);
    voice.filterState = voice.filterState + filterCoeff * (mixed - voice.filterState);

    // Gate/stutter (característico de EBM)
    const gatePhase = (t * voice.gateRate) % 1;
    const gate = gatePhase < 0.5 ? 1 : (1 - voice.gateDepth);

    // Saturación
    let output = Math.tanh(voice.filterState * 2) * gate;

    // Envelope
    const attackEnd = 0.01;
    let env;
    if (t < attackEnd) {
      env = (t / attackEnd) * voice.velocity;
    } else {
      env = Math.exp(-(t - attackEnd) / (voice.decay * 0.5)) * voice.velocity;
    }

    return this.softClip(output * env * 0.6);
  }
}

registerProcessor("drum-synth-processor", DrumSynthProcessor);
