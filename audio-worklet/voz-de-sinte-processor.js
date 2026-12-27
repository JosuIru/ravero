/**
 * VOZ DE SINTE EN UN WORKLET — la cadena por nota de `reproducirVozSynth`, en un solo nodo (2026-11-03).
 * ================================================================================================
 * Medido en el hilo de audio (eval:hiloaudio, ronda 3): el grafo fijo (máster, worklets, capas) cuesta
 * 12-13 % de un núcleo; TOCANDO, 61-70 %. Las notas son 50-58 puntos, y cada nota de sinte montaba
 * ~20 nodos nativos (2 osciladores, 2 paneos, ganancia, filtro, cascada, LFO de respiración, LFO del
 * filtro, sub, tercera voz, abanico de unísono, ruido, FM…): ~400 nodos creados por segundo, cada uno
 * con su hilo de automatización, su mezclado y su recolección de basura.
 *
 * Este procesador hace LA MISMA MATEMÁTICA en un bucle: los osciladores son tablas de onda limitadas en
 * banda como las de Chromium (4096 muestras, un rango cada 400 cents, parciales recortados por rango,
 * interpolación entre muestras y entre rangos, normalizadas al pico del rango completo); el paneo es
 * el de StereoPanner con entrada mono (potencia constante); el filtro es el biquad paso bajo de
 * Chromium (la Q del paso bajo va en dB); la envolvente y el corte llegan como AudioParam, así que las
 * rampas (exponencial, lineal, setTarget) y lo que se conecta desde fuera (LfoDeTempo al corte) las
 * sigue haciendo el navegador exactamente igual que sobre los nodos nativos.
 *
 * REGLA (maxima-calidad-en-pc-capaz): esto NO es un recorte. Lo que no reproduce idéntico (órgano con
 * drawbars y Leslie, PWM, sync por onda periódica, formantes, FM de cuatro operadores, cuerda, wavetable,
 * anillo) no entra aquí: la voz anfitriona sigue montando la cadena nativa para esos casos.
 *
 * Protocolo con el anfitrión (src/instruments/voz-en-worklet.js):
 *  · processorOptions: nada obligatorio (el nodo nace mudo).
 *  · port 'armar' {inicio, fin, osciladores, filtro, lfos…}: fija la nota. Antes de `inicio` calla.
 *  · Pasado `fin` manda 'fin' al anfitrión y devuelve false: el nodo se recoge solo.
 *  · AudioParams: envolvente (ganancia a-rate), corte (Hz a-rate), resonancia (dB, k-rate),
 *    frecuencia (Hz a-rate, la de osc1/osc2: slide y pitchEnv la automatizan).
 */

const TAMANO_DE_TABLA = 4096;
const MEDIA_TABLA = TAMANO_DE_TABLA / 2;
const BANDAS_POR_OCTAVA = 3;
const CENTS_POR_RANGO = 1200 / BANDAS_POR_OCTAVA;
const NUMERO_DE_RANGOS = Math.floor(0.5 + BANDAS_POR_OCTAVA * Math.log2(TAMANO_DE_TABLA));
const DOS_PI = Math.PI * 2;

// --- FFT inversa radix-2 (compleja, in situ) para fabricar las tablas una vez por forma de onda ---
function fftInversa(real, imag) {
  const n = real.length;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = real[i]; real[i] = real[j]; real[j] = t;
      t = imag[i]; imag[i] = imag[j]; imag[j] = t;
    }
  }
  for (let longitud = 2; longitud <= n; longitud <<= 1) {
    const angulo = DOS_PI / longitud;           // signo + = inversa
    const wr = Math.cos(angulo), wi = Math.sin(angulo);
    for (let i = 0; i < n; i += longitud) {
      let cr = 1, ci = 0;
      for (let k = 0; k < longitud / 2; k += 1) {
        const ur = real[i + k], ui = imag[i + k];
        const vr = real[i + k + longitud / 2] * cr - imag[i + k + longitud / 2] * ci;
        const vi = real[i + k + longitud / 2] * ci + imag[i + k + longitud / 2] * cr;
        real[i + k] = ur + vr; imag[i + k] = ui + vi;
        real[i + k + longitud / 2] = ur - vr; imag[i + k + longitud / 2] = ui - vi;
        const nuevoCr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr; cr = nuevoCr;
      }
    }
  }
}

/** Coeficiente seno (b_n) de la forma básica, como GenerateBasicWaveform de Chromium. */
function coeficienteDeLaForma(forma, n) {
  const factorPi = 2 / (n * Math.PI);
  switch (forma) {
    case 'square': return (n & 1) ? 2 * factorPi : 0;
    case 'sawtooth': return factorPi * ((n & 1) ? 1 : -1);
    case 'triangle': return (n & 1) ? 8 * Math.sin(n * Math.PI / 2) / (n * n * Math.PI * Math.PI) : 0;
    default: return n === 1 ? 1 : 0;   // sine
  }
}

const tablasPorForma = new Map();
/** Tablas limitadas en banda por rango: x(θ) = Σ b_n sin(nθ), parciales recortados por rango, pico normalizado con el rango 0. */
function tablasDe(forma) {
  if (tablasPorForma.has(forma)) return tablasPorForma.get(forma);
  const tablas = [];
  let escalaDeNormalizacion = 1;
  const real = new Float64Array(TAMANO_DE_TABLA);
  const imag = new Float64Array(TAMANO_DE_TABLA);
  for (let rango = 0; rango < NUMERO_DE_RANGOS; rango += 1) {
    const centsRecortados = rango * CENTS_POR_RANGO;
    const parciales = Math.floor(Math.pow(2, -centsRecortados / 1200) * MEDIA_TABLA);
    real.fill(0); imag.fill(0);
    for (let n = 1; n < parciales; n += 1) {
      // Σ b_n sin(nθ) ⇔ espectro hermítico con X[n] = -i·b_n/2 y X[N-n] = +i·b_n/2 (la escala 1/N la absorbe la normalización).
      const b = coeficienteDeLaForma(forma, n);
      imag[n] = -b; imag[TAMANO_DE_TABLA - n] = b;
    }
    fftInversa(real, imag);
    const tabla = new Float32Array(TAMANO_DE_TABLA);
    if (rango === 0) {
      let pico = 0;
      for (let i = 0; i < TAMANO_DE_TABLA; i += 1) pico = Math.max(pico, Math.abs(real[i]));
      escalaDeNormalizacion = pico > 0 ? 1 / pico : 1;
    }
    for (let i = 0; i < TAMANO_DE_TABLA; i += 1) tabla[i] = real[i] * escalaDeNormalizacion;
    tablas.push(tabla);
  }
  tablasPorForma.set(forma, tablas);
  return tablas;
}

/** Un oscilador de tabla: fase en [0,1), frecuencia por muestra, interpolación lineal entre muestras y rangos. */
class Oscilador {
  constructor(forma, frecuenciaMasBaja) {
    this.forma = forma;
    this.tablas = forma === 'sine' ? null : tablasDe(forma);
    this.frecuenciaMasBaja = frecuenciaMasBaja;
    this.fase = 0;
  }
  muestra(frecuenciaHz, incremento) {
    const fase = this.fase;
    this.fase += incremento;
    if (this.fase >= 1) this.fase -= Math.floor(this.fase);
    else if (this.fase < 0) this.fase -= Math.floor(this.fase);
    if (!this.tablas) return Math.sin(DOS_PI * fase);
    const abs = Math.abs(frecuenciaHz);
    const ratio = abs > 0 ? abs / this.frecuenciaMasBaja : 0.5;
    let rangoDeTono = 1 + 1200 * Math.log2(ratio) / CENTS_POR_RANGO;
    if (rangoDeTono < 0) rangoDeTono = 0; else if (rangoDeTono > NUMERO_DE_RANGOS - 1) rangoDeTono = NUMERO_DE_RANGOS - 1;
    const indiceAlto = Math.floor(rangoDeTono);               // menos recortado
    const indiceBajo = indiceAlto < NUMERO_DE_RANGOS - 1 ? indiceAlto + 1 : indiceAlto;
    const pesoDelBajo = rangoDeTono - indiceAlto;
    const posicion = fase * TAMANO_DE_TABLA;
    const i0 = Math.floor(posicion);
    const fraccion = posicion - i0;
    const i1 = (i0 + 1) & (TAMANO_DE_TABLA - 1);
    const tablaAlta = this.tablas[indiceAlto], tablaBaja = this.tablas[indiceBajo];
    const alta = tablaAlta[i0] + fraccion * (tablaAlta[i1] - tablaAlta[i0]);
    const baja = tablaBaja[i0] + fraccion * (tablaBaja[i1] - tablaBaja[i0]);
    return (1 - pesoDelBajo) * alta + pesoDelBajo * baja;
  }
}

/** Ganancias de StereoPanner con entrada mono (potencia constante). */
function gananciasDePaneo(pan) {
  const p = Math.max(-1, Math.min(1, Number(pan) || 0));
  const x = (p + 1) / 2;
  return [Math.cos(x * Math.PI / 2), Math.sin(x * Math.PI / 2)];
}

/** Biquad paso bajo de Chromium: la resonancia va en dB; corte normalizado al Nyquist. */
class PasoBajo {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.x1 = [0, 0]; this.x2 = [0, 0]; this.y1 = [0, 0]; this.y2 = [0, 0]; this.pasa = true; }
  fijar(corteNormalizado, resonanciaDb) {
    const corte = Math.max(0, Math.min(1, corteNormalizado));
    if (corte >= 1) { this.pasa = true; return; }
    this.pasa = false;
    if (corte <= 0) { this.b0 = 0; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; return; }
    const resonancia = Math.pow(10, resonanciaDb / 20);
    const theta = Math.PI * corte;
    const alpha = Math.sin(theta) / (2 * resonancia);
    const cosw = Math.cos(theta);
    const beta = (1 - cosw) / 2;
    const a0 = 1 + alpha;
    this.b0 = beta / a0; this.b1 = 2 * beta / a0; this.b2 = beta / a0;
    this.a1 = -2 * cosw / a0; this.a2 = (1 - alpha) / a0;
  }
  procesar(canal, x) {
    if (this.pasa) return x;
    const y = this.b0 * x + this.b1 * this.x1[canal] + this.b2 * this.x2[canal] - this.a1 * this.y1[canal] - this.a2 * this.y2[canal];
    this.x2[canal] = this.x1[canal]; this.x1[canal] = x;
    this.y2[canal] = this.y1[canal]; this.y1[canal] = y;
    return y;
  }
}

class VozDeSinteProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'envolvente', defaultValue: 0, minValue: 0, maxValue: 10, automationRate: 'a-rate' },
      { name: 'corte', defaultValue: 2000, minValue: 0, maxValue: 24000, automationRate: 'a-rate' },
      { name: 'resonancia', defaultValue: 0.8, minValue: -40, maxValue: 60, automationRate: 'k-rate' },
      { name: 'frecuencia', defaultValue: 440, minValue: 0, maxValue: 24000, automationRate: 'a-rate' },
    ];
  }

  constructor(opciones) {
    super(opciones);
    this.armada = false;
    this.terminada = false;
    this.nacimiento = currentTime;   // sin armar en 30 s (una voz abortada en el anfitrión) el nodo se recoge solo
    this.inicio = Infinity;
    this.fin = Infinity;
    this.nyquist = sampleRate / 2;
    this.frecuenciaMasBaja = this.nyquist / MEDIA_TABLA;
    this.filtro = new PasoBajo();
    this.cascada = null;
    this.port.onmessage = (evento) => {
      const mensaje = evento.data || {};
      if (mensaje.tipo === 'armar') this.armar(mensaje);
      else if (mensaje.tipo === 'cascada') { this.cascada = mensaje.activa ? (this.cascada || new PasoBajo()) : null; this.resonanciaDeCascada = Number(mensaje.resonancia) || 0.55; }
    };
  }

  armar(nota) {
    this.inicio = Number(nota.inicio);
    this.fin = Number(nota.fin);
    this.muestrasDesdeElInicio = 0;
    const nuevoOsc = (forma) => new Oscilador(forma, this.frecuenciaMasBaja);
    const voces = [];   // cada voz: oscilador, detune fijo (cents), ganancias L/R, si sigue la frecuencia automatizada y la respiración
    const osciladores = nota.osciladores || {};
    for (const principal of [osciladores.osc1, osciladores.osc2]) {
      if (!principal) continue;
      const [gl, gr] = gananciasDePaneo(principal.pan);
      voces.push({ osc: nuevoOsc(principal.forma), detune: Number(principal.detune) || 0, gl, gr, sigueFrecuencia: true, respira: true, fm: true });
    }
    for (const lateral of (osciladores.laterales || [])) {
      const [gl, gr] = gananciasDePaneo(lateral.pan);
      const ganancia = Number(lateral.ganancia) || 1;
      voces.push({ osc: nuevoOsc(lateral.forma), detune: Number(lateral.detune) || 0, gl: gl * ganancia, gr: gr * ganancia, sigueFrecuencia: false, respira: true, fm: false, frecuenciaFija: Number(lateral.frecuencia) });
    }
    this.voces = voces;
    this.sub = osciladores.sub ? { osc: nuevoOsc('sine'), frecuencia: Number(osciladores.sub.frecuencia), ganancia: Number(osciladores.sub.ganancia) } : null;
    // Respiración analógica: seno lento → ±cents en todos los osciladores (la del nativo iba a cada detune).
    this.respiracion = nota.respiracion ? { osc: nuevoOsc('sine'), hz: Number(nota.respiracion.hz), cents: Number(nota.respiracion.cents) } : null;
    // LFO del filtro: seno → Hz sumados al corte (y a la cascada, que respira igual).
    this.lfoDelFiltro = nota.lfoDelFiltro ? { osc: nuevoOsc('sine'), hz: Number(nota.lfoDelFiltro.hz), profundidadHz: Number(nota.lfoDelFiltro.profundidadHz) } : null;
    // FM clásica de la voz: modulador → Hz sumados a la frecuencia de osc1/osc2, con setTargetAtTime hacia el 12 %.
    this.fm = nota.fm ? {
      osc: nuevoOsc(String(nota.fm.forma || 'sine')), hz: Number(nota.fm.hz), picoHz: Number(nota.fm.picoHz),
      objetivoHz: Number(nota.fm.picoHz) * 0.12, tau: Math.max(0.001, Number(nota.fm.tau) || 0.3),
    } : null;
    // Ruido de ataque: blanco, de cfg.noise a 0,001 en exponencial durante 0,1 s y se corta a los 0,11 s.
    this.ruido = nota.ruido ? { ganancia: Number(nota.ruido.ganancia) } : null;
    this.cascada = nota.cascada ? (this.cascada || new PasoBajo()) : null;
    this.resonanciaDeCascada = Number(nota.resonanciaDeCascada) || 0.55;
    this.armada = true;
    this.port.postMessage({ tipo: 'armada' });   // el anfitrión (y la vara offline) saben que la nota ya está en el hilo de audio
  }

  process(entradas, salidas, parametros) {
    const salida = salidas[0];
    const izquierda = salida[0], derecha = salida[1] || salida[0];
    const cuadro = izquierda.length;
    const tiempoDelCuadro = currentTime;
    if (this.terminada) return false;
    if (!this.armada) return currentTime - this.nacimiento < 30;
    if (tiempoDelCuadro >= this.fin) {
      this.terminada = true;
      this.port.postMessage({ tipo: 'fin' });
      return false;
    }
    const envolvente = parametros.envolvente, corte = parametros.corte, frecuencia = parametros.frecuencia;
    const resonanciaDb = parametros.resonancia[0];
    const sr = sampleRate;
    const muestraDeInicio = Math.max(0, Math.round((this.inicio - tiempoDelCuadro) * sr));
    const muestraDeFin = Math.min(cuadro, Math.round((this.fin - tiempoDelCuadro) * sr));
    if (muestraDeInicio >= cuadro) return true;

    // Coeficientes del filtro una vez por cuadro (el LFO del filtro y el corte automatizado se leen al principio del cuadro).
    let corteDelCuadro = corte.length > 1 ? corte[muestraDeInicio] : corte[0];
    if (this.lfoDelFiltro) {
      const t = this.muestrasDesdeElInicio / sr;
      corteDelCuadro += Math.sin(DOS_PI * this.lfoDelFiltro.hz * t) * this.lfoDelFiltro.profundidadHz;
    }
    this.filtro.fijar(corteDelCuadro / this.nyquist, resonanciaDb);
    if (this.cascada) this.cascada.fijar(corteDelCuadro / this.nyquist, this.resonanciaDeCascada);

    const voces = this.voces;
    for (let i = muestraDeInicio; i < muestraDeFin; i += 1) {
      const n = this.muestrasDesdeElInicio;
      const t = n / sr;
      const frecuenciaBase = frecuencia.length > 1 ? frecuencia[i] : frecuencia[0];
      const centsDeRespiracion = this.respiracion ? Math.sin(DOS_PI * this.respiracion.hz * t) * this.respiracion.cents : 0;
      let hzDeFm = 0;
      if (this.fm) {
        const desvio = this.fm.objetivoHz + (this.fm.picoHz - this.fm.objetivoHz) * Math.exp(-t / this.fm.tau);
        hzDeFm = this.fm.osc.muestra(this.fm.hz, this.fm.hz / sr) * desvio;
      }
      let l = 0, r = 0;
      for (let v = 0; v < voces.length; v += 1) {
        const voz = voces[v];
        const hz = ((voz.sigueFrecuencia ? frecuenciaBase : voz.frecuenciaFija) + (voz.fm ? hzDeFm : 0))
          * Math.pow(2, (voz.detune + (voz.respira ? centsDeRespiracion : 0)) / 1200);
        const muestra = voz.osc.muestra(hz, hz / sr);
        l += muestra * voz.gl; r += muestra * voz.gr;
      }
      if (this.sub) {
        const s = this.sub.osc.muestra(this.sub.frecuencia, this.sub.frecuencia / sr) * this.sub.ganancia;
        l += s; r += s;
      }
      if (this.ruido && t < 0.11) {
        const g = this.ruido.ganancia * Math.pow(0.001 / this.ruido.ganancia, Math.min(1, t / 0.1));
        const blanco = (Math.random() * 2 - 1) * g;
        l += blanco; r += blanco;
      }
      const amplitud = envolvente.length > 1 ? envolvente[i] : envolvente[0];
      l *= amplitud; r *= amplitud;
      l = this.filtro.procesar(0, l); r = this.filtro.procesar(1, r);
      if (this.cascada) { l = this.cascada.procesar(0, l); r = this.cascada.procesar(1, r); }
      izquierda[i] = l; derecha[i] = r;
      this.muestrasDesdeElInicio += 1;
    }
    return true;
  }
}


// ================================================================================================
// NODO POR PISTA (11-03, segunda vuelta). Medido con un nodo POR NOTA: el hilo de audio no bajó (psytrance
// 46 % ↔ 46 %, trance 47-56 ↔ 52-56, rock 43-47 ↔ 43-45): lo caro no era el DSP de ~20 nodos sino el nodo en
// sí (crear, conectar, puerto, parámetros y recoger ~400 por segundo). Aquí UN nodo por pista vive toda la
// sesión y recibe las notas por mensaje; las automatizaciones (envolvente, corte, frecuencia) viajan como
// listas de eventos y se evalúan con la semántica de AudioParam, muestra a muestra, igual que las haría el
// navegador. Lo único que sigue entrando por AudioParam es el LfoDeTempo (`lfoDeTempo`, un seno compartido
// cuya fase no es reproducible dentro): cada voz lo escala a su propia profundidad.

/** Semántica de AudioParam para los eventos que usa la voz: setValueAtTime, linearRamp, exponentialRamp, setTarget. */
class LineaDeTiempo {
  constructor(eventos, porDefecto) {
    // Los eventos llegan en el orden en que el anfitrión los programó; un cancelScheduledValues(t) ya los recortó allí.
    this.eventos = (eventos || []).slice().sort((a, b) => a.t - b.t);
    this.porDefecto = porDefecto;
    this.cursor = 0;
  }
  valor(t) {
    const ev = this.eventos;
    while (this.cursor + 1 < ev.length && ev[this.cursor + 1].t <= t) this.cursor += 1;
    if (ev.length === 0 || t < ev[0].t) return this.porDefecto;
    const actual = ev[this.cursor];
    const siguiente = ev[this.cursor + 1];
    let base = actual.v;
    if (actual.tipo === 'target') {
      // setTargetAtTime: parte del valor que había (v0) hacia target con constante tau.
      base = actual.v + (actual.v0 - actual.v) * Math.exp(-(t - actual.t) / actual.tau);
    }
    if (!siguiente || siguiente.t <= actual.t) return base;
    if (siguiente.tipo === 'lineal') return base + (siguiente.v - base) * (t - actual.t) / (siguiente.t - actual.t);
    if (siguiente.tipo === 'exponencial') {
      if (base === 0 || (base > 0) !== (siguiente.v > 0)) return base;   // el navegador salta al valor anterior si no caben en la exponencial
      return base * Math.pow(siguiente.v / base, (t - actual.t) / (siguiente.t - actual.t));
    }
    return base;
  }
}

class VocesDePistaProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'lfoDeTempo', defaultValue: 0, minValue: -10, maxValue: 10, automationRate: 'a-rate' }];
  }
  constructor(opciones) {
    super(opciones);
    this.voces = [];
    this.nyquist = sampleRate / 2;
    this.frecuenciaMasBaja = this.nyquist / MEDIA_TABLA;
    this.port.onmessage = (evento) => {
      const mensaje = evento.data || {};
      if (mensaje.tipo === 'nota') this.voces.push(this.vozDe(mensaje));
      else if (mensaje.tipo === 'soltar') this.voces = this.voces.filter((voz) => voz.id !== mensaje.id);
    };
  }
  vozDe(nota) {
    const nuevoOsc = (forma) => new Oscilador(forma, this.frecuenciaMasBaja);
    const osciladores = nota.osciladores || {};
    const fuentes = [];
    for (const principal of [osciladores.osc1, osciladores.osc2]) {
      if (!principal) continue;
      const [gl, gr] = gananciasDePaneo(principal.pan);
      fuentes.push({ osc: nuevoOsc(principal.forma), detune: Number(principal.detune) || 0, gl, gr, sigueFrecuencia: true, respira: true, fm: true });
    }
    for (const lateral of (osciladores.laterales || [])) {
      const [gl, gr] = gananciasDePaneo(lateral.pan);
      const ganancia = Number(lateral.ganancia) || 1;
      fuentes.push({ osc: nuevoOsc(lateral.forma), detune: Number(lateral.detune) || 0, gl: gl * ganancia, gr: gr * ganancia, sigueFrecuencia: false, respira: true, fm: false, frecuenciaFija: Number(lateral.frecuencia) });
    }
    const auto = nota.automatizaciones || {};
    return {
      id: nota.id, inicio: Number(nota.inicio), fin: Number(nota.fin), muestras: 0,
      fuentes,
      sub: osciladores.sub ? { osc: nuevoOsc('sine'), frecuencia: Number(osciladores.sub.frecuencia), ganancia: Number(osciladores.sub.ganancia) } : null,
      respiracion: nota.respiracion ? { hz: Number(nota.respiracion.hz), cents: Number(nota.respiracion.cents) } : null,
      lfoDelFiltro: nota.lfoDelFiltro ? { hz: Number(nota.lfoDelFiltro.hz), profundidadHz: Number(nota.lfoDelFiltro.profundidadHz) } : null,
      fm: nota.fm ? { osc: nuevoOsc(String(nota.fm.forma || 'sine')), hz: Number(nota.fm.hz), picoHz: Number(nota.fm.picoHz), objetivoHz: Number(nota.fm.picoHz) * 0.12, tau: Math.max(0.001, Number(nota.fm.tau) || 0.3) } : null,
      ruido: nota.ruido ? { ganancia: Number(nota.ruido.ganancia) } : null,
      envolvente: new LineaDeTiempo(auto.envolvente, 0),
      corte: new LineaDeTiempo(auto.corte, 2000),
      frecuencia: new LineaDeTiempo(auto.frecuencia, 440),
      resonanciaDb: Number(nota.resonancia) || 0,
      profundidadLfoTempoHz: Number(nota.profundidadLfoTempoHz) || 0,
      filtro: new PasoBajo(),
      cascada: nota.cascada ? new PasoBajo() : null,
      resonanciaDeCascada: Number(nota.resonanciaDeCascada) || 0.55,
    };
  }
  process(entradas, salidas, parametros) {
    const salida = salidas[0];
    const izquierda = salida[0], derecha = salida[1] || salida[0];
    const cuadro = izquierda.length;
    const tiempoDelCuadro = currentTime;
    const sr = sampleRate;
    const lfoTempo = parametros.lfoDeTempo;
    izquierda.fill(0); derecha.fill(0);
    const terminadas = [];
    for (let v = 0; v < this.voces.length; v += 1) {
      const voz = this.voces[v];
      if (tiempoDelCuadro >= voz.fin) { terminadas.push(voz); continue; }
      const muestraDeInicio = Math.max(0, Math.round((voz.inicio - tiempoDelCuadro) * sr));
      const muestraDeFin = Math.min(cuadro, Math.round((voz.fin - tiempoDelCuadro) * sr));
      if (muestraDeInicio >= cuadro) continue;
      const tInicioCuadro = tiempoDelCuadro + muestraDeInicio / sr;
      let corteDelCuadro = voz.corte.valor(tInicioCuadro);
      if (voz.lfoDelFiltro) corteDelCuadro += Math.sin(DOS_PI * voz.lfoDelFiltro.hz * (voz.muestras / sr)) * voz.lfoDelFiltro.profundidadHz;
      if (voz.profundidadLfoTempoHz) corteDelCuadro += (lfoTempo.length > 1 ? lfoTempo[muestraDeInicio] : lfoTempo[0]) * voz.profundidadLfoTempoHz;
      voz.filtro.fijar(corteDelCuadro / this.nyquist, voz.resonanciaDb);
      if (voz.cascada) voz.cascada.fijar(corteDelCuadro / this.nyquist, voz.resonanciaDeCascada);
      const fuentes = voz.fuentes;
      for (let i = muestraDeInicio; i < muestraDeFin; i += 1) {
        const t = voz.muestras / sr;
        const tAbs = tiempoDelCuadro + i / sr;
        const frecuenciaBase = voz.frecuencia.valor(tAbs);
        const centsDeRespiracion = voz.respiracion ? Math.sin(DOS_PI * voz.respiracion.hz * t) * voz.respiracion.cents : 0;
        let hzDeFm = 0;
        if (voz.fm) {
          const desvio = voz.fm.objetivoHz + (voz.fm.picoHz - voz.fm.objetivoHz) * Math.exp(-t / voz.fm.tau);
          hzDeFm = voz.fm.osc.muestra(voz.fm.hz, voz.fm.hz / sr) * desvio;
        }
        let l = 0, r = 0;
        for (let f = 0; f < fuentes.length; f += 1) {
          const fuente = fuentes[f];
          const hz = ((fuente.sigueFrecuencia ? frecuenciaBase : fuente.frecuenciaFija) + (fuente.fm ? hzDeFm : 0))
            * Math.pow(2, (fuente.detune + (fuente.respira ? centsDeRespiracion : 0)) / 1200);
          const muestra = fuente.osc.muestra(hz, hz / sr);
          l += muestra * fuente.gl; r += muestra * fuente.gr;
        }
        if (voz.sub) { const s = voz.sub.osc.muestra(voz.sub.frecuencia, voz.sub.frecuencia / sr) * voz.sub.ganancia; l += s; r += s; }
        if (voz.ruido && t < 0.11) {
          const g = voz.ruido.ganancia * Math.pow(0.001 / voz.ruido.ganancia, Math.min(1, t / 0.1));
          const blanco = (Math.random() * 2 - 1) * g; l += blanco; r += blanco;
        }
        const amplitud = voz.envolvente.valor(tAbs);
        l *= amplitud; r *= amplitud;
        l = voz.filtro.procesar(0, l); r = voz.filtro.procesar(1, r);
        if (voz.cascada) { l = voz.cascada.procesar(0, l); r = voz.cascada.procesar(1, r); }
        izquierda[i] += l; derecha[i] += r;
        voz.muestras += 1;
      }
    }
    if (terminadas.length) {
      this.voces = this.voces.filter((voz) => !terminadas.includes(voz));
      this.port.postMessage({ tipo: 'fin', ids: terminadas.map((voz) => voz.id) });
    }
    return true;   // el nodo de la pista vive toda la sesión (ocioso cuesta un bucle vacío por cuadro)
  }
}

registerProcessor('voz-de-sinte-processor', VozDeSinteProcessor);
registerProcessor('voces-de-pista-processor', VocesDePistaProcessor);
