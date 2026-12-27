/**
 * CUERDA FÍSICA — guía de ondas (Karplus-Strong extendido) en AudioWorklet. Frente 4 del plan de
 * síntesis (docs/PLAN-SINTESIS-2026-09-09.md).
 * ============================================================================
 * POR QUÉ WORKLET: el lazo de una cuerda es un retardo de un periodo realimentado; DelayNode no
 * baja de un cuanto de render (128 muestras = 344 Hz a 44,1 kHz), así que por encima de un Fa4
 * no hay cuerda posible con nodos nativos. El procesador vive aquí como texto y se carga con
 * addModule por CONTEXTO (Blob, mismo patrón que saturation-monitor): la radio offline crea un
 * contexto por trozo y lo pide otra vez.
 *
 * EL MODELO, por muestra: línea de retardo con lectura fraccionaria → filtro de pérdidas de un
 * polo (el brillo: cuánto agudo sobrevive cada vuelta) → reflexión con ganancia de decaimiento
 * (τ en segundos, independiente de la altura) → PUENTE NO LINEAL opcional (el jawari del sitar y
 * la tanpura: la cuerda golpea contra un puente curvo; aquí una compresión suave por encima de
 * un umbral que produce el zumbido brillante y lo apaga con la cuerda) → vuelta al retardo. La
 * excitación es la de siempre en KS: la línea se rellena con ruido filtrado por un peine cuyo
 * hueco es la POSICIÓN de pulsación (cerca del puente = fino y metálico; al centro = redondo).
 * Sin unísono, sin round robin: cada nota es distinta porque el ruido lo es.
 *
 * UN NODO POR VOZ (numberOfInputs 0, salida mono): la voz de síntesis lo usa como fuente igual
 * que la FM (osc1Output) y conserva su envolvente, filtro, paneo y bus. El nodo se programa por
 * TIEMPO DE CONTEXTO (arranca en `startAt`, suelta en `offAt`, muere solo tras la cola) porque el
 * worklet no tiene setValueAtTime. Presupuesto: entra en el gobernador de carga de la voz.
 *
 * TANPURA: cuatro cuerdas persistentes (Pa Sa Sa Sa′, o Ma según el raga) que se repulsan solas
 * cada ciclo con jawari alto y deriva lenta del umbral (el "jwari" que se abre y se cierra). Es
 * una capa por compás (setTanpuraForBar, en run-bar junto al drone) para indio y asian dub;
 * sustituye la referencia tonal que hoy hace un pad. Knobs de lectura: CUERDA_FISICA (false apaga
 * las voces), TANPURA (false apaga la capa), TANPURA_NIVEL (def 0,22), TANPURA_JAWARI (def 0,6).
 */
(function () {
  'use strict';

  // EL AZAR DEL WORKLET VIVE DENTRO DEL WORKLET (2026-09-24). Desde b6347717 (09-17, "el azar del
  // audio va aparte del de la composición") el ruido de la pulsación llamaba a AzarDeAudio.tirar(),
  // que es un global de la PÁGINA: en el ámbito del AudioWorklet no existe, pulsar() lanzaba un
  // ReferenceError y el procesador moría callado. Resultado: ninguna cuerda física sonaba —oud,
  // sitar, koto, clave, nylon, tanpura— ni en directo ni en export (probado en un OfflineAudioContext
  // aislado: pico 0,0000; la simulación en Node sí sonaba porque allí el global se definía a mano).
  // Ahora el procesador lleva su generador propio, sembrado por altura e instante de la nota:
  // determinista, así el render de Node y el del navegador siguen dando lo mismo.
  const WORKLET_SOURCE = `
    function crearAzarDeCuerda(semilla) {
      let x = (semilla >>> 0) || 0x9e3779b9;
      return { tirar() { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; } };
    }
    class NgCuerda extends AudioWorkletProcessor {
      constructor(opts) {
        super();
        const p = (opts && opts.processorOptions) || {};
        this.sr = sampleRate;
        this.hz = Math.max(20, Number(p.hz) || 220);
        this.vel = Math.max(0.05, Math.min(1, Number(p.vel) || 0.7));
        this.brillo = Math.max(0.05, Math.min(0.98, Number(p.brillo) || 0.6));
        this.tau = Math.max(0.05, Number(p.tau) || 1.5);
        this.tauOff = Math.max(0.03, Number(p.tauOff) || 0.18);
        this.jawari = Math.max(0, Math.min(1, Number(p.jawari) || 0));
        this.posicion = Math.max(0.03, Math.min(0.5, Number(p.posicion) || 0.18));
        this.startAt = Number(p.startAt) || 0;
        this.offAt = Number(p.offAt) || Infinity;
        this.repetir = Number(p.repetir) || 0;      // tanpura: segundos entre pulsaciones (0 = una vez)
        this.derivaJawari = Number(p.derivaJawari) || 0;
        // LA BARRA DE ACERO (pedal steel, 2026-09-24): la nota entra DESLIZANDO desde deslizSemis
        // y llega en deslizSeg frenando (la barra que se posa), y después vibra lento y estrecho con
        // la mano (vibratoCents a vibratoHz, entrando tras vibratoRetardo). hzBase es la nota escrita;
        // this.hz, la que suena en cada bloque.
        this.hzBase = this.hz;
        this.azar = crearAzarDeCuerda(Math.round(this.hz * 1000) ^ Math.round((Number(p.startAt) || 0) * 44100));
        this.deslizSemis = Number(p.deslizSemis) || 0;
        this.deslizSeg = Math.max(0.01, Number(p.deslizSeg) || 0.2);
        this.vibratoCents = Number(p.vibratoCents) || 0;
        this.vibratoHz = Number(p.vibratoHz) || 4.5;
        this.vibratoRetardo = Math.max(0, Number(p.vibratoRetardo) || 0.35);
        this.N = 8192;
        this.buf = new Float32Array(this.N);
        this.ptr = 0;
        this.lp = 0;
        this.viva = false;
        this.soltada = false;
        this.silencio = 0;
        this.proximaPulsacion = this.startAt;
        if (this.deslizSemis) this.hz = this.hzBase * Math.pow(2, this.deslizSemis / 12);   // la pulsación arranca abajo
        this.fase = 0;
        this.port.onmessage = (e) => {
          const m = e.data || {};
          if (m.tipo === 'off') this.offAt = Number(m.en) || currentTime;
          if (m.tipo === 'hz') { this.hzBase = Math.max(20, Number(m.hz) || this.hzBase); this.hz = this.hzBase; }
          if (m.tipo === 'matar') this.muerta = true;
        };
      }
      // Longitud del lazo COMPENSADA: el filtro de pérdidas de un polo añade su retardo de fase
      // ((1-c)/c muestras) al periodo, y eso desafina PLANO tanto más cuanto más aguda la nota
      // — medido en simulación: −3 cents en La3, −13 en La5, −30 en Do7. Restándolo, el error
      // queda en 0 cents hasta 2 kHz y +9 en Sol7. Sin esta línea el modelo desafina.
      largoDelLazo() {
        const coefLp = 0.12 + 0.86 * this.brillo;
        return Math.max(2, this.sr / this.hz - (1 - coefLp) / coefLp);
      }
      pulsar() {
        const L = Math.max(2, Math.floor(this.largoDelLazo()));
        const hueco = Math.max(1, Math.floor(L * this.posicion));
        let prev = 0;
        const g = this.vel * 0.9;
        // ruido con paso bajo por el brillo y peine por la posición de pulsación
        const ruido = new Float32Array(L);
        for (let i = 0; i < L; i += 1) { const r = this.azar.tirar() * 2 - 1; prev = prev + (0.25 + 0.7 * this.brillo) * (r - prev); ruido[i] = prev; }
        // La excitación va DETRÁS del puntero (buf[ptr-L .. ptr-1]): el lazo lee a L muestras
        // hacia atrás, así que escribirla hacia delante la dejaba fuera del alcance del lector
        // y el propio lazo la sobrescribía con ceros — cuerda muda (cazado simulando el lazo).
        for (let i = 0; i < L; i += 1) {
          const peine = ruido[i] - (i >= hueco ? ruido[i - hueco] : 0) * 0.9;
          let w = this.ptr - L + i;
          while (w < 0) w += this.N;
          // Se SUMA a lo que aún vibra (a media altura) en vez de pisarlo: una tanpura se pulsa sobre la cuerda
          // sonando, y borrar el lazo de golpe cortaría la cola y el zumbido del jawari. La primera vez está a cero.
          this.buf[w % this.N] = this.buf[w % this.N] * 0.5 + g * peine;
        }
        this.viva = true; this.soltada = false; this.silencio = 0;
      }
      process(_inputs, outputs) {
        const out = outputs[0][0];
        if (!out) return true;
        if (this.muerta) return false;
        const n = out.length;
        const t0 = currentTime;
        const dt = 1 / this.sr;
        if ((this.deslizSemis || this.vibratoCents) && t0 >= this.startAt) {
          const transcurrido = t0 - this.startAt;
          const progreso = Math.min(1, transcurrido / this.deslizSeg);
          const frenado = 1 - Math.pow(1 - progreso, 2);            // la barra frena al posarse
          let cents = this.deslizSemis * 100 * (1 - frenado);
          if (this.vibratoCents && transcurrido > this.vibratoRetardo) {
            const entrada = Math.min(1, (transcurrido - this.vibratoRetardo) / 0.4);
            cents += this.vibratoCents * entrada * Math.sin(2 * Math.PI * this.vibratoHz * transcurrido);
          }
          this.hz = this.hzBase * Math.pow(2, cents / 1200);
        }
        const L = this.largoDelLazo();
        const tauViva = this.soltada ? this.tauOff : this.tau;
        // ganancia de reflexión por vuelta para decaer e^-1 en tau segundos
        const refl = Math.exp(-1 / (tauViva * this.hz));
        const coefLp = 0.12 + 0.86 * this.brillo;    // 1 = sin pérdidas de agudo
        let umbral = 1;
        if (this.jawari > 0) {
          this.fase += n * dt * 0.23;
          const deriva = this.derivaJawari ? (0.5 + 0.5 * Math.sin(this.fase)) * this.derivaJawari : 0;
          umbral = Math.max(0.02, (1 - this.jawari) * 0.9 + 0.05 - deriva * 0.3);
        }
        for (let i = 0; i < n; i += 1) {
          const t = t0 + i * dt;
          // Sin mirar \`viva\`: esa bandera no vuelve a false, así que la tanpura pulsaba una vez y callaba. La voz
          // normal no se repulsa porque tras pulsar deja proximaPulsacion en Infinity.
          if (t >= this.proximaPulsacion) {
            this.pulsar();
            this.proximaPulsacion = this.repetir > 0 ? t + this.repetir : Infinity;
          }
          if (this.viva && t >= this.offAt) this.soltada = true;
          // lectura fraccionaria a L muestras hacia atrás
          let rp = this.ptr - L;
          while (rp < 0) rp += this.N;
          const i0 = Math.floor(rp);
          const frac = rp - i0;
          const y = this.buf[i0] * (1 - frac) + this.buf[(i0 + 1) % this.N] * frac;
          this.lp += coefLp * (y - this.lp);
          let r = this.lp * refl;
          if (this.jawari > 0) {
            const a = Math.abs(r);
            if (a > umbral) r = Math.sign(r) * (umbral + (a - umbral) * 0.3);
          }
          this.buf[this.ptr] = r;
          this.ptr = (this.ptr + 1) % this.N;
          out[i] = y;
          if (this.viva && this.soltada) { if (Math.abs(y) < 1e-4) this.silencio += 1; else this.silencio = 0; }
        }
        // la voz de una sola pulsación muere sola tras la cola; la tanpura vive hasta 'matar'
        if (this.repetir <= 0 && this.soltada && this.silencio > this.sr * 0.25) return false;
        return true;
      }
    }
    registerProcessor('ng-cuerda', NgCuerda);
  `;

  const moduloPorCtx = new WeakMap();   // ctx → { promesa, listo }
  const contadores = { voces: 0, sinModulo: 0, tanpuras: 0 };

  /**
   * Carga el procesador en ESTE contexto (una vez por contexto: la radio crea uno por trozo).
   * Deja una bandera `listo` que se puede consultar en caliente, sin await, desde la ruta de la
   * voz — que no puede esperar a una promesa: la nota tiene que sonar en su instante.
   */
  function asegurarModulo(ctx) {
    if (!ctx || !ctx.audioWorklet) return Promise.resolve(false);
    const yaEsta = moduloPorCtx.get(ctx);
    if (yaEsta) return yaEsta.promesa;
    const entrada = { promesa: null, listo: false };
    const url = URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: 'application/javascript' }));
    entrada.promesa = ctx.audioWorklet.addModule(url)
      .then(() => { entrada.listo = true; return true; })
      .catch((e) => { window.RedDeFallos?.avisar(e, 'CuerdaFisica.addModule'); return false; })
      .finally(() => URL.revokeObjectURL(url));
    moduloPorCtx.set(ctx, entrada);
    return entrada.promesa;
  }
  function moduloListo(ctx) {
    const e = moduloPorCtx.get(ctx);
    if (!e) { asegurarModulo(ctx); return false; }
    return e.listo === true;
  }

  /**
   * Una voz de cuerda: devuelve { salida, nodos } o null si el módulo aún no está (primeras notas
   * tras abrir un contexto: la voz cae al sustractivo y la siguiente ya entra).
   */
  // EL OSHIDE DEL KOTO (2026-11-08, cara koto-dub de asiandub): el idioma escribe el deslizamiento de entrada en la nota
  // (`slideFromMidi`) y la voz de cuerda lo ignoraba: su deslizamiento solo venía del preset (la barra del pedal steel).
  // La mano izquierda del koto presiona la cuerda detrás del puente y la nota SUBE hasta su altura: solo desde abajo, uno
  // o dos semitonos, y lento (150 ms). Desde arriba no: soltar la presión es otro gesto, y el koto no lo hace al pulsar.
  function construir(ctx, cfgCuerda, hz, vel, tiempo, duracion, deslizEscritoSemis) {
    if (!ctx || !cfgCuerda) return null;
    const desliz = Number(deslizEscritoSemis);
    if (desliz <= -1 && desliz >= -2) cfgCuerda = Object.assign({}, cfgCuerda, { deslizSemis: desliz, deslizSeg: 0.15 });
    asegurarModulo(ctx);
    if (!moduloListo(ctx)) { contadores.sinModulo += 1; return null; }
    try {
      const nodo = new AudioWorkletNode(ctx, 'ng-cuerda', {
        numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1],
        processorOptions: {
          hz, vel, brillo: cfgCuerda.brillo, tau: cfgCuerda.tau, tauOff: cfgCuerda.tauOff,
          jawari: cfgCuerda.jawari, posicion: cfgCuerda.posicion,
          deslizSemis: cfgCuerda.deslizSemis, deslizSeg: cfgCuerda.deslizSeg,
          vibratoCents: cfgCuerda.vibratoCents, vibratoHz: cfgCuerda.vibratoHz, vibratoRetardo: cfgCuerda.vibratoRetardo,
          startAt: tiempo, offAt: tiempo + Math.max(0.05, duracion),
        },
      });
      nodo.onprocessorerror = (e) => window.RedDeFallos?.avisar(e, 'CuerdaFisica.processor');
      contadores.voces += 1;
      return { salida: nodo, nodos: [nodo] };
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'CuerdaFisica.construir');
      return null;
    }
  }

  // ── TANPURA ──────────────────────────────────────────────────────────────────
  const tanpuraPorCtx = new WeakMap();   // ctx → { cuerdas:[{nodo, midi}], salida, tonica, quinta }
  function tanpuraActiva(genero) { return window.TANPURA !== false && /^(indian|asiandub)$/.test(String(genero || '').toLowerCase()); }

  function afinacionTanpura() {
    const st = window.state || {};
    // + la modulación (2026-10-25, el usuario: «asiandub suena fatal y desafinado, por lo menos la cara templo»). La tónica
    // del motor es phraseRoot + keyShift (key-modulation.js); el bordón leía solo phraseRoot y, en cuanto la canción
    // modulaba, seguía sonando en la tonalidad vieja bajo todo lo demás. El arnés no lo ve: la tanpura no escribe notas.
    let tonica = Math.round((Number(st.autoComposerPhraseRoot) || 50) + (Number(st.autoComposerKeyShift) || 0));
    while (tonica > 55) tonica -= 12;
    while (tonica < 40) tonica += 12;
    const grados = (typeof window.gradosDeEscalaViva === 'function') ? window.gradosDeEscalaViva('tanpura') : [0, 2, 4, 5, 7, 9, 11];
    // Pa si el raga tiene quinta; si no, Ma (la afinación clásica de los ragas sin Pa)
    const segunda = grados.includes(7) ? 7 : (grados.includes(5) ? 5 : 7);
    return { tonica, cuerdas: [tonica + segunda, tonica + 12, tonica + 12, tonica] };   // Pa Sa Sa Sa'
  }

  function construirTanpura(ctx) {
    const out = window.busDelContexto(ctx, window.musicBus, window.masterBus);
    const salida = ctx.createGain();
    const nivel = Number(window.TANPURA_NIVEL);
    salida.gain.value = Number.isFinite(nivel) ? Math.max(0, Math.min(1, nivel)) : 0.22;
    const paso = ctx.createBiquadFilter(); paso.type = 'highpass'; paso.frequency.value = 70;
    const techo = ctx.createBiquadFilter(); techo.type = 'lowpass'; techo.frequency.value = 6500;
    salida.connect(paso); paso.connect(techo); techo.connect(out);
    const af = afinacionTanpura();
    const jawari = Number.isFinite(Number(window.TANPURA_JAWARI)) ? Math.max(0, Math.min(1, Number(window.TANPURA_JAWARI))) : 0.6;
    const ciclo = 3.4;   // segundos por vuelta de las cuatro cuerdas
    const cuerdas = af.cuerdas.map((midi, i) => {
      const hz = 440 * Math.pow(2, (midi - 69) / 12);
      const nodo = new AudioWorkletNode(ctx, 'ng-cuerda', {
        numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1],
        processorOptions: { hz, vel: 0.55, brillo: 0.62, tau: 4.5, tauOff: 4.5, jawari, posicion: 0.09, derivaJawari: 0.5,
          startAt: ctx.currentTime + 0.05 + i * (ciclo / 4), offAt: Infinity, repetir: ciclo },
      });
      const pan = ctx.createStereoPanner(); pan.pan.value = (i - 1.5) * 0.18;
      nodo.connect(pan); pan.connect(salida);
      return { nodo, pan, midi };
    });
    contadores.tanpuras += 1;
    return { cuerdas, salida, paso, techo, tonica: af.tonica, firma: af.cuerdas.join(',') };
  }

  function pararTanpura(ctx) {
    const t = tanpuraPorCtx.get(ctx);
    if (!t) return;
    const ahora = ctx.currentTime;
    try { t.salida.gain.setTargetAtTime(0.0001, ahora, 0.6); } catch (e) { void e; }
    setTimeout(() => {
      for (const c of t.cuerdas) { try { c.nodo.port.postMessage({ tipo: 'matar' }); c.nodo.disconnect(); c.pan.disconnect(); } catch (e) { void e; } }
      for (const n of [t.salida, t.paso, t.techo]) { try { n.disconnect(); } catch (e) { void e; } }
    }, 2500);
    tanpuraPorCtx.delete(ctx);
  }

  /** Por compás (run-bar, junto al drone): enciende, reafina o apaga la tanpura según el género. */
  function setTanpuraForBar() {
    const ctx = window.audioCtx;
    if (!ctx) return;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (!tanpuraActiva(genero) || window.__VOZ_ECONOMICA) { if (tanpuraPorCtx.has(ctx)) pararTanpura(ctx); return; }
    asegurarModulo(ctx);
    if (!moduloListo(ctx)) return;
    let t = tanpuraPorCtx.get(ctx);
    if (!t) { try { t = construirTanpura(ctx); tanpuraPorCtx.set(ctx, t); } catch (e) { window.RedDeFallos?.avisar(e, 'CuerdaFisica.tanpura'); } return; }
    const af = afinacionTanpura();
    if (af.cuerdas.join(',') !== t.firma) {
      t.cuerdas.forEach((c, i) => { c.midi = af.cuerdas[i]; c.nodo.port.postMessage({ tipo: 'hz', hz: 440 * Math.pow(2, (af.cuerdas[i] - 69) / 12) }); });
      t.firma = af.cuerdas.join(','); t.tonica = af.tonica;
    }
  }

  // Presets de voz (la voz de síntesis los toma por `motor: 'cuerda'`; filtro global abierto).
  const PRESETS = {
    'cuerda-sitar': { motor: 'cuerda', cuerda: { brillo: 0.78, tau: 2.6, tauOff: 0.35, jawari: 0.55, posicion: 0.11 }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, attack: 0.002, decay: 0.6, sustain: 0.9, release: 0.35, filter: 9000, q: 0.5, drift: 0 },
    'cuerda-tanpura-voz': { motor: 'cuerda', cuerda: { brillo: 0.62, tau: 4.5, tauOff: 1.0, jawari: 0.6, posicion: 0.09 }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, attack: 0.002, decay: 1.0, sustain: 0.9, release: 1.0, filter: 7000, q: 0.5, drift: 0 },
    'cuerda-oud': { motor: 'cuerda', cuerda: { brillo: 0.5, tau: 1.3, tauOff: 0.2, jawari: 0, posicion: 0.2 }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, attack: 0.002, decay: 0.4, sustain: 0.9, release: 0.25, filter: 6000, q: 0.5, drift: 0 },
    'cuerda-koto': { motor: 'cuerda', cuerda: { brillo: 0.7, tau: 1.8, tauOff: 0.25, jawari: 0.08, posicion: 0.14 }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, attack: 0.002, decay: 0.5, sustain: 0.9, release: 0.3, filter: 8000, q: 0.5, drift: 0 },
    'cuerda-clave': { motor: 'cuerda', cuerda: { brillo: 0.9, tau: 0.9, tauOff: 0.08, jawari: 0, posicion: 0.08 }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, attack: 0.001, decay: 0.3, sustain: 0.9, release: 0.1, filter: 10000, q: 0.5, drift: 0 },
    // PEDAL STEEL (2026-09-24, oído: «country tiene instrumentos pero no identidad»): el sonido que
    // más dice country y que no existía. Cuerda de acero de sustain largo (tau 5 s, brillo 0,9: con 0,66 el filtro de pérdidas la apagaba en medio segundo, simulado), pulsada con
    // púa de dedo cerca del puente (posición 0,13: fina y brillante), que ENTRA deslizando un
    // semitono y medio desde abajo en 0,22 s y vibra lento (±9 cents a 4,6 Hz tras 0,4 s). El ataque
    // de 0,14 s es el pedal de volumen: el golpe de la púa no se oye, la nota crece — el "llanto".
    // RESERVA: sin lujo (móvil, carga alta) la voz cae al sustractivo con wave1/wave2; triángulo +
    // sierra suave y el mismo deslizamiento por pitchEnv, para que tampoco ahí suene a pad de sierras.
    'cuerda-pedal-steel': { motor: 'cuerda', cuerda: { brillo: 0.9, tau: 5, tauOff: 0.45, jawari: 0, posicion: 0.13, deslizSemis: -1.5, deslizSeg: 0.22, vibratoCents: 9, vibratoHz: 4.6, vibratoRetardo: 0.4 }, wave1: 'triangle', wave2: 'sawtooth', detune: 4, pitchEnv: { fromSemis: -1.5, decay: 0.22 }, attack: 0.14, decay: 0.8, sustain: 0.92, release: 0.5, filter: 4500, q: 0.5, drift: 0 },
    'cuerda-nylon': { motor: 'cuerda', cuerda: { brillo: 0.42, tau: 1.6, tauOff: 0.2, jawari: 0, posicion: 0.24 }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, attack: 0.002, decay: 0.5, sustain: 0.9, release: 0.25, filter: 5500, q: 0.5, drift: 0 },
  };

  function estado() {
    const ctx = window.audioCtx;
    return Object.assign({ activa: true, moduloListo: ctx ? moduloListo(ctx) : null,
      tanpura: ctx && tanpuraPorCtx.has(ctx) ? tanpuraPorCtx.get(ctx).firma : null }, contadores);
  }

  window.CuerdaFisica = { construir, setTanpuraForBar, asegurarModulo, estado, PRESETS };
})();
