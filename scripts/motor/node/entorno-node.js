/**
 * ENTORNO DE NODE PARA EL MOTOR (A3, segunda forma — EXPERIMENTAL, 2026-09-17).
 *
 * Lo mínimo del navegador que el perfil `motor` toca, fingido en Node: un `document` construido
 * desde dist/motor/dom-minimo.html (los elementos que el compositor lee, con sus valores y
 * opciones), un AudioContext hueco (nodos con connect/disconnect y AudioParams inertes: el
 * compositor simbólico no oye nada), almacenamiento en memoria, relojes congelados, azar de carga
 * sembrado, ids deterministas. Todo lo que aquí falte lo dirá el arranque (scripts/motor/node/
 * arrancar-motor.js) con un censo de errores por archivo.
 */
'use strict';
const fs = require('fs');
const path = require('path');

function elementoDeMentira(tag, atributos = {}, opciones = []) {
  const el = {
    tagName: String(tag).toUpperCase(), id: atributos.id || '', type: atributos.type || '', className: atributos.class || '',
    value: atributos.value !== undefined ? String(atributos.value) : '', checked: atributos.checked !== undefined, disabled: false, hidden: false,
    min: atributos.min, max: atributos.max, step: atributos.step, textContent: '', innerHTML: '', innerText: '', title: atributos.title || '',
    style: new Proxy({}, { get: (o, k) => (k === 'setProperty' || k === 'removeProperty' ? () => {} : (o[k] ?? '')), set: (o, k, v) => { o[k] = v; return true; } }),
    dataset: {}, classList: { add() {}, remove() {}, toggle() { return false; }, contains() { return false; } },
    children: [], childNodes: [], parentElement: null, parentNode: null, firstChild: null, lastChild: null, nextElementSibling: null,
    options: opciones.map((o, i) => ({ value: o.value, textContent: o.text, text: o.text, selected: Boolean(o.selected), index: i })),
    selectedIndex: Math.max(0, opciones.findIndex((o) => o.selected)),
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; }, appendChild(c) { return c; }, removeChild(c) { return c; },
    insertBefore(c) { return c; }, replaceChild(c) { return c; }, remove() {}, setAttribute(k, v) { this[k] = String(v); }, getAttribute(k) { return this[k] === undefined ? null : String(this[k]); },
    hasAttribute(k) { return this[k] !== undefined; }, removeAttribute(k) { delete this[k]; }, querySelector() { return null; }, querySelectorAll() { return []; },
    getElementsByClassName() { return []; }, getElementsByTagName() { return []; }, closest() { return null; }, contains() { return false; }, matches() { return false; },
    focus() {}, blur() {}, click() {}, scrollIntoView() {}, getBoundingClientRect() { return { x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 }; },
    getContext() { return null; }, offsetWidth: 0, offsetHeight: 0, clientWidth: 0, clientHeight: 0, scrollTop: 0, scrollHeight: 0,
    insertAdjacentHTML() {}, insertAdjacentElement() {}, cloneNode() { return elementoDeMentira(tag, atributos, opciones); }, toString() { return `[Elemento ${tag}#${atributos.id || ''}]`; },
  };
  if (opciones.length && el.value === '') { const sel = opciones.find((o) => o.selected) || opciones[0]; el.value = sel ? sel.value : ''; }
  if (el.tagName === 'INPUT' && el.type === 'checkbox') el.value = el.value || 'on';
  return el;
}

// Parser minúsculo del DOM mínimo (elementos planos con atributos; los <select> traen <option>).
function parsearDomMinimo(html) {
  const porId = new Map();
  const reEl = /<(select|textarea)\b([^>]*)>([\s\S]*?)<\/\1>|<(\w+)\b([^>]*?)\/?>(?:[^<]*<\/\4>)?/g;
  const atributos = (s) => { const a = {}; for (const m of String(s).matchAll(/([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) a[m[1]] = m[2] ?? m[3] ?? m[4] ?? ''; return a; };
  let m;
  while ((m = reEl.exec(html))) {
    const tag = m[1] || m[4]; const attrs = atributos(m[2] || m[5] || '');
    if (!attrs.id) continue;
    const opciones = [];
    if (m[1] === 'select') for (const o of (m[3] || '').matchAll(/<option\b([^>]*)>([^<]*)<\/option>/g)) { const oa = atributos(o[1]); opciones.push({ value: oa.value !== undefined ? oa.value : o[2].trim(), text: o[2].trim(), selected: 'selected' in oa }); }
    if (m[1] === 'textarea') attrs.value = (m[3] || '').trim();
    porId.set(attrs.id, elementoDeMentira(tag, attrs, opciones));
  }
  return porId;
}

class ParamDeMentira { constructor(v) { this.value = v; this.defaultValue = v; this.minValue = -3.4e38; this.maxValue = 3.4e38; } setValueAtTime(v) { this.value = v; return this; } linearRampToValueAtTime(v) { this.value = v; return this; } exponentialRampToValueAtTime(v) { this.value = v; return this; } setTargetAtTime(v) { this.value = v; return this; } setValueCurveAtTime() { return this; } cancelScheduledValues() { return this; } cancelAndHoldAtTime() { return this; } }
class NodoDeMentira { constructor(ctx, tipo, params = {}) { this.context = ctx; this.__tipo = tipo; this.numberOfInputs = 1; this.numberOfOutputs = 1; this.channelCount = 2; for (const [k, v] of Object.entries(params)) this[k] = new ParamDeMentira(v); this.type = 'sine'; this.buffer = null; this.loop = false; this.curve = null; this.oversample = 'none'; this.normalize = true; this.fftSize = 2048; this.frequencyBinCount = 1024; this.smoothingTimeConstant = 0.8; this.onended = null; this.port = { postMessage() {}, onmessage: null, start() {}, close() {} }; this.parameters = { get: (n) => new ParamDeMentira(0) }; } connect(d) { return d; } disconnect() {} start() {} stop() {} getByteFrequencyData(a) { a.fill(0); } getByteTimeDomainData(a) { a.fill(128); } getFloatFrequencyData(a) { a.fill(-100); } getFloatTimeDomainData(a) { a.fill(0); } setPeriodicWave() {} setPosition() {} setOrientation() {} }
class BufferDeMentira { constructor({ numberOfChannels = 2, length = 1, sampleRate = 44100 }) { this.numberOfChannels = numberOfChannels; this.length = length; this.sampleRate = sampleRate; this.duration = length / sampleRate; this._c = Array.from({ length: numberOfChannels }, () => new Float32Array(length)); } getChannelData(i) { return this._c[i] || this._c[0]; } copyFromChannel() {} copyToChannel() {} }
class ContextoDeMentira {
  constructor(opciones = {}) { this.sampleRate = Number(opciones.sampleRate) || 44100; this.currentTime = 0; this.state = 'running'; this.baseLatency = 0.01; this.outputLatency = 0.02; this.destination = new NodoDeMentira(this, 'destination'); this.listener = { setPosition() {}, setOrientation() {} }; this.audioWorklet = { addModule: () => Promise.resolve() }; this.onstatechange = null; }
  addEventListener() {} removeEventListener() {} dispatchEvent() { return true; }
  resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); } close() { this.state = 'closed'; return Promise.resolve(); }
  createGain() { return new NodoDeMentira(this, 'gain', { gain: 1 }); } createOscillator() { return new NodoDeMentira(this, 'osc', { frequency: 440, detune: 0 }); }
  createBiquadFilter() { return new NodoDeMentira(this, 'biquad', { frequency: 350, Q: 1, gain: 0, detune: 0 }); } createDelay() { return new NodoDeMentira(this, 'delay', { delayTime: 0 }); }
  createDynamicsCompressor() { return new NodoDeMentira(this, 'comp', { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 }); } createStereoPanner() { return new NodoDeMentira(this, 'pan', { pan: 0 }); }
  createPanner() { return new NodoDeMentira(this, 'panner', { positionX: 0, positionY: 0, positionZ: 0 }); } createWaveShaper() { return new NodoDeMentira(this, 'shaper'); } createConvolver() { return new NodoDeMentira(this, 'conv'); }
  createAnalyser() { return new NodoDeMentira(this, 'analyser'); } createBufferSource() { return new NodoDeMentira(this, 'source', { playbackRate: 1, detune: 0 }); } createConstantSource() { return new NodoDeMentira(this, 'const', { offset: 1 }); }
  createChannelSplitter() { return new NodoDeMentira(this, 'split'); } createChannelMerger() { return new NodoDeMentira(this, 'merge'); } createScriptProcessor() { return new NodoDeMentira(this, 'script'); } createMediaStreamDestination() { return Object.assign(new NodoDeMentira(this, 'msd'), { stream: { getTracks: () => [] } }); }
  createMediaElementSource() { return new NodoDeMentira(this, 'mes'); } createMediaStreamSource() { return new NodoDeMentira(this, 'mss'); } createPeriodicWave() { return {}; }
  createBuffer(c, l, sr) { return new BufferDeMentira({ numberOfChannels: c, length: l, sampleRate: sr }); }
  // DECODIFICADOR DE MENTIRA: el compositor simbólico no oye; lo que necesita es que el banco
  // quede "cargado" (isBankCached) para tomar las mismas ramas que en el navegador. Un segundo de
  // silencio con la frecuencia del contexto basta (las tesituras vienen de FichasDeInstrumento).
  decodeAudioData(ab, ok, ko) { const buffer = new BufferDeMentira({ numberOfChannels: 2, length: this.sampleRate, sampleRate: this.sampleRate }); if (typeof ok === 'function') { try { ok(buffer); } catch (e) { if (typeof ko === 'function') ko(e); } } return Promise.resolve(buffer); }
  startRendering() { return Promise.resolve(new BufferDeMentira({ length: this.length || 1 })); }
}
class OfflineDeMentira extends ContextoDeMentira { constructor(a, b, c) { super(typeof a === 'object' ? a : { sampleRate: c }); this.length = typeof a === 'object' ? a.length : b; } }

// EL HUECO ANTES DE UN setTargetAtTime (2026-09-24, "haz que el motor node suene igual"). Medido con el
// mismo grafo en los dos motores: si un parámetro queda quieto (tras setValueAtTime o al acabar una
// rampa) y un setTargetAtTime empieza MÁS TARDE, node-web-audio-api no mantiene el valor en el hueco
// — lo infla (el sub del kick: 0,43 → 1,11; un 1 → 4,55) —, cuando el estándar y Chrome lo mantienen.
// Ese era el bombo con subgrave de más y el máster desbordado del render de Node. Si el objetivo
// empieza en el MISMO instante que un setValueAtTime, Node lo hace bien: aquí se lleva la línea de
// automatización de cada parámetro y, antes de un setTargetAtTime con hueco, se fija el valor que
// debería tener en ese instante. Knob (variable de entorno): RAVERO_SIN_PARCHE_OBJETIVO=1.
function parchearSetTargetAtTime(libreria) {
  if (process.env.RAVERO_SIN_PARCHE_OBJETIVO === '1') return;
  const Parametro = libreria && libreria.AudioParam;
  if (!Parametro || Parametro.prototype.__objetivoParcheado) return;
  const lineas = new WeakMap();
  const lineaDe = (param) => { let l = lineas.get(param); if (!l) { l = []; lineas.set(param, l); } return l; };
  const valorInicial = (param) => { try { return Number(param.value); } catch (_e) { return 0; } };
  // Valor que el parámetro tiene en `instante` según su línea (eventos ordenados por tiempo).
  function valorEn(param, instante) {
    const linea = lineaDe(param);
    let valor = linea.__inicial !== undefined ? linea.__inicial : valorInicial(param);
    let tiempoPrevio = 0;
    for (let i = 0; i < linea.length; i += 1) {
      const ev = linea[i];
      if (ev.tiempo > instante) {
        if (ev.tipo === 'lineal' && instante > tiempoPrevio) return valor + (ev.valor - valor) * ((instante - tiempoPrevio) / (ev.tiempo - tiempoPrevio));
        if (ev.tipo === 'exponencial' && instante > tiempoPrevio && valor > 0 && ev.valor > 0) return valor * Math.pow(ev.valor / valor, (instante - tiempoPrevio) / (ev.tiempo - tiempoPrevio));
        break;
      }
      if (ev.tipo === 'objetivo') {
        const siguiente = linea[i + 1];
        const hasta = Math.min(instante, siguiente ? siguiente.tiempo : instante);
        valor = ev.valor + (valor - ev.valor) * Math.exp(-(hasta - ev.tiempo) / Math.max(1e-6, ev.constante));
        tiempoPrevio = hasta;
        continue;
      }
      valor = ev.valor; tiempoPrevio = ev.tiempo;
    }
    return valor;
  }
  const anotar = (param, ev) => {
    const linea = lineaDe(param);
    if (linea.__inicial === undefined) linea.__inicial = valorInicial(param);
    linea.push(ev); linea.sort((a, b) => a.tiempo - b.tiempo);
  };
  const proto = Parametro.prototype;
  const original = {
    setValueAtTime: proto.setValueAtTime, linearRampToValueAtTime: proto.linearRampToValueAtTime,
    exponentialRampToValueAtTime: proto.exponentialRampToValueAtTime, setTargetAtTime: proto.setTargetAtTime,
    cancelScheduledValues: proto.cancelScheduledValues, cancelAndHoldAtTime: proto.cancelAndHoldAtTime,
  };
  proto.setValueAtTime = function (valor, tiempo) { anotar(this, { tipo: 'valor', valor: Number(valor), tiempo: Number(tiempo) }); return original.setValueAtTime.call(this, valor, tiempo); };
  proto.linearRampToValueAtTime = function (valor, tiempo) { anotar(this, { tipo: 'lineal', valor: Number(valor), tiempo: Number(tiempo) }); return original.linearRampToValueAtTime.call(this, valor, tiempo); };
  proto.exponentialRampToValueAtTime = function (valor, tiempo) { anotar(this, { tipo: 'exponencial', valor: Number(valor), tiempo: Number(tiempo) }); return original.exponentialRampToValueAtTime.call(this, valor, tiempo); };
  proto.setTargetAtTime = function (objetivo, inicio, constante) {
    const linea = lineaDe(this);
    const ultimo = linea.length ? linea[linea.length - 1].tiempo : -1;
    if (Number(inicio) > ultimo) {
      const sostenido = valorEn(this, Number(inicio));
      if (Number.isFinite(sostenido)) { anotar(this, { tipo: 'valor', valor: sostenido, tiempo: Number(inicio) }); original.setValueAtTime.call(this, sostenido, inicio); }
    }
    anotar(this, { tipo: 'objetivo', valor: Number(objetivo), tiempo: Number(inicio), constante: Number(constante) });
    return original.setTargetAtTime.call(this, objetivo, inicio, constante);
  };
  proto.cancelScheduledValues = function (tiempo) { const l = lineaDe(this); for (let i = l.length - 1; i >= 0; i -= 1) if (l[i].tiempo >= tiempo) l.splice(i, 1); return original.cancelScheduledValues.call(this, tiempo); };
  if (original.cancelAndHoldAtTime) proto.cancelAndHoldAtTime = function (tiempo) {
    const sostenido = valorEn(this, Number(tiempo)); const l = lineaDe(this);
    for (let i = l.length - 1; i >= 0; i -= 1) if (l[i].tiempo >= tiempo) l.splice(i, 1);
    anotar(this, { tipo: 'valor', valor: sostenido, tiempo: Number(tiempo) });
    return original.cancelAndHoldAtTime.call(this, tiempo);
  };
  proto.__objetivoParcheado = true;
}

function instalarEntorno({ repo, semillaDeCarga = 0x9E3779B9, silencioso = true, audioReal = false, assets = process.env.RAVERO_ASSETS || '' } = {}) {
  const opciones = { audioReal };
  const rutaAssetsExternos = assets ? path.resolve(assets) : '';
  const g = globalThis;
  const domMinimo = fs.readFileSync(path.join(repo, 'dist', 'motor', 'dom-minimo.html'), 'utf8');
  const porId = parsearDomMinimo(domMinimo);
  const cuerpo = elementoDeMentira('body', { id: 'body' });
  // EVENTOS DE CARGA: el motor engancha inits a DOMContentLoaded y load (document y window). Se
  // guardan y `dispararEventosDeCarga()` los ejecuta cuando todos los scripts han corrido, en el
  // mismo orden que el navegador: DOMContentLoaded en document, luego load en window.
  const oyentes = { document: {}, window: {} };
  const registrar = (donde) => (tipo, fn) => { (oyentes[donde][tipo] = oyentes[donde][tipo] || []).push(fn); };
  const documento = {
    addEventListener: registrar('document'),
    body: cuerpo, documentElement: elementoDeMentira('html', { id: 'html' }), head: elementoDeMentira('head', { id: 'head' }), hidden: false, visibilityState: 'visible', readyState: 'complete', title: 'Ravero · motor (node)', activeElement: null, currentScript: null,
    getElementById: (id) => porId.get(String(id)) || null, querySelector: (s) => { const m = /^#([\w-]+)$/.exec(String(s)); return m ? (porId.get(m[1]) || null) : null; }, querySelectorAll: () => [],
    getElementsByClassName: () => [], getElementsByTagName: () => [], createElement: (t) => elementoDeMentira(t), createElementNS: (ns, t) => elementoDeMentira(t), createTextNode: (t) => ({ textContent: t }), createDocumentFragment: () => elementoDeMentira('fragment'),
    removeEventListener() {}, dispatchEvent(e) { for (const fn of (oyentes.document[e && e.type] || [])) { try { fn.call(documento, e); } catch (err) { g.__erroresAsincronos && g.__erroresAsincronos.push('document.' + e.type + ': ' + String(err && err.message).slice(0, 120)); } } return true; }, hasFocus: () => true, scripts: [], fonts: { ready: Promise.resolve() }, cookie: '',
  };
  const almacen = () => { const m = new Map(); return { get length() { return m.size; }, key: (i) => Array.from(m.keys())[i] ?? null, getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null), setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: (k) => { m.delete(String(k)); }, clear: () => m.clear() }; };
  let estadoAzar = semillaDeCarga >>> 0;
  const azar = () => { estadoAzar |= 0; estadoAzar = (estadoAzar + 0x6D2B79F5) | 0; let t = Math.imul(estadoAzar ^ (estadoAzar >>> 15), 1 | estadoAzar); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let contadorIds = 0;
  const INSTANTE_FIJO = 1750000000000;
  // FETCH DESDE EL DISCO: las rutas relativas del motor (manifests de bancos, modelos n-gram,
  // samples) se leen del repo. Los .flac/.wav se sirven como bytes; el decodificador de arriba
  // ni los mira. Lo que no exista devuelve 404, como el servidor.
  const fetchPropio = async (url, opciones) => {
    const texto = String(url && url.url ? url.url : url);
    if (/^https?:\/\/(?!localhost)/.test(texto)) return new Response('', { status: 404, statusText: 'sin red en Node' });
    const relativa = decodeURIComponent(texto.replace(/^https?:\/\/localhost(:\d+)?\//, '').replace(/^\.?\//, '').split('?')[0]);
    let ruta = path.join(repo, relativa);
    // BANCOS FUERA DEL PAQUETE (2026-09-18): los samples pesan cientos de MB y no viajan con la
    // librería. Si el archivo no está junto al código y RAVERO_ASSETS apunta a una carpeta
    // `assets/` externa (la del repo, o la descargada de la web), se lee de ahí.
    if (!fs.existsSync(ruta) && rutaAssetsExternos && /^assets\//.test(relativa)) ruta = path.join(rutaAssetsExternos, relativa.replace(/^assets\//, ''));
    // La web publica los samples en FLAC (sin pérdida) y los manifests del código piden .wav.
    if (!fs.existsSync(ruta) && /\.wav$/i.test(ruta) && fs.existsSync(ruta.replace(/\.wav$/i, '.flac'))) ruta = ruta.replace(/\.wav$/i, '.flac');
    if (process.env.RAVERO_TRAZA_FETCH) { try { fs.appendFileSync(process.env.RAVERO_TRAZA_FETCH, relativa + '\n'); } catch (_e) { /* traza opcional */ } }
    try {
      const datos = fs.readFileSync(ruta);
      const tipo = /\.json$/.test(ruta) ? 'application/json' : (/\.(flac|wav|ogg|mp3)$/.test(ruta) ? 'audio/*' : (/\.js$/.test(ruta) ? 'text/javascript' : 'text/plain'));
      return new Response(datos, { status: 200, headers: { 'content-type': tipo, 'content-length': String(datos.length) } });
    } catch (_e) { return new Response('', { status: 404, statusText: 'no existe: ' + ruta }); }
  };
  // AUDIO REAL (opcional, Node ≥ 22): node-web-audio-api (Rust, mismo API que el navegador) para
  // RENDERIZAR de verdad sin Chrome: decodifica los bancos, corre worklets y OfflineAudioContext.
  // El contexto vivo se abre sin tarjeta de sonido (sinkId 'none'): el motor lo crea al preparar,
  // pero aquí nadie lo escucha. Sin la librería, o con Node viejo, se queda el audio hueco.
  let libreriaDeAudio = null;
  let motivoSinAudioReal = 'no pedido';
  if (opciones.audioReal) {
    try {
      // node-web-audio-api es un módulo ES que se carga con require(): existe desde Node 22.12.
      const [mayor, menor] = String(process.versions.node).split('.').map(Number);
      if (mayor < 22 || (mayor === 22 && menor < 12)) throw new Error(`renderizar audio pide Node ≥ 22.12 (este es ${process.versions.node}); componer y sacar MIDI funciona igual`);
      libreriaDeAudio = require('node-web-audio-api');
      parchearSetTargetAtTime(libreriaDeAudio);
      motivoSinAudioReal = '';
    } catch (error) { motivoSinAudioReal = String(error && error.message || error); }
  }
  const rutaDeUrl = (url) => path.join(repo, decodeURIComponent(String(url).replace(/^https?:\/\/localhost(:\d+)?\//, '').replace(/^\.?\//, '').split('?')[0]));
  // addModule del worklet recibe una URL relativa a la página; en Node hay que darle la ruta del repo.
  const envolverWorklet = (contexto) => {
    const worklet = contexto.audioWorklet;
    if (!worklet || worklet.__envuelto) return;
    const original = worklet.addModule.bind(worklet);
    // URLs `blob:` (2026-09-25, bases de tonos del mundo): la cuerda física, el medidor de LUFS y el
    // de saturación registran su worklet desde un Blob (el patrón por contexto de la radio). Tratada
    // como ruta del repo salía `<repo>/blob:nodedata:…` → addModule fallaba y el oud, el sitar, la
    // tanpura, el koto y el pedal steel sonaban MUDOS en todo render de Node (árabe taqsim: RMS 0,044).
    // Se resuelve el Blob, se vuelca a un archivo temporal y se carga ese archivo.
    worklet.addModule = (url, ...resto) => {
      if (!String(url).startsWith('blob:')) return original(rutaDeUrl(url), ...resto);
      const blob = require('buffer').resolveObjectURL(String(url));
      if (!blob) return Promise.reject(new Error('blob de worklet no encontrado: ' + url));
      return blob.text().then((codigo) => {
        const rutaTemporal = path.join(require('os').tmpdir(), 'worklet-' + require('crypto').createHash('sha1').update(codigo).digest('hex').slice(0, 12) + '.mjs');
        // Escritura ATÓMICA: con renders en paralelo, otro proceso podía ver el archivo ya creado
        // pero a medio escribir, cargar un .mjs truncado y dejar las cuerdas mudas en ese render.
        // Se escribe con nombre propio del proceso y se renombra (rename es atómico en el mismo disco).
        if (!fs.existsSync(rutaTemporal)) {
          const rutaDeEscritura = `${rutaTemporal}.${process.pid}.tmp`;
          fs.writeFileSync(rutaDeEscritura, codigo);
          fs.renameSync(rutaDeEscritura, rutaTemporal);
        }
        return original(rutaTemporal, ...resto);
      });
    };
    worklet.__envuelto = true;
  };
  // WAVESHAPER CON CURVA REASIGNABLE: node-web-audio-api no deja cambiar `curve` una vez puesta
  // ("cannot assign curve twice"), y el motor la cambia en 41 sitios (soft-clip del máster por
  // estado, drive de la saturación…). Se devuelve un compuesto entrada(Gain) → shaper → salida(Gain)
  // que ES el GainNode de entrada (así `x.connect(compuesto)` es nativo) y cuyo connect/disconnect
  // van por la salida; cada asignación de curva crea un shaper nuevo y recablea por dentro.
  const crearShaperReasignable = (contexto) => {
    const NodoBase = libreriaDeAudio.AudioNode.prototype;
    const entrada = contexto.createGain();
    const salida = contexto.createGain();
    const crearShaperNativo = () => new libreriaDeAudio.WaveShaperNode(contexto);
    let shaper = crearShaperNativo();
    let curvaActual = null;
    let sobremuestreo = 'none';
    NodoBase.connect.call(entrada, shaper); shaper.connect(salida);
    const recablear = () => {
      const nuevo = crearShaperNativo();
      nuevo.oversample = sobremuestreo;
      if (curvaActual) nuevo.curve = curvaActual;
      NodoBase.connect.call(entrada, nuevo); nuevo.connect(salida);
      try { NodoBase.disconnect.call(entrada, shaper); shaper.disconnect(); } catch (_e) { /* ya suelto */ }
      shaper = nuevo;
    };
    Object.defineProperties(entrada, {
      curve: { get: () => curvaActual, set: (curva) => { curvaActual = curva ? Float32Array.from(curva) : null; recablear(); }, configurable: true },
      oversample: { get: () => sobremuestreo, set: (valor) => { sobremuestreo = String(valor || 'none'); try { shaper.oversample = sobremuestreo; } catch (_e) { /* */ } }, configurable: true },
      connect: { value: (...args) => salida.connect(...args), configurable: true, writable: true },
      disconnect: { value: (...args) => salida.disconnect(...args), configurable: true, writable: true },
      __esShaperCompuesto: { value: true },
    });
    return entrada;
  };
  // SETTARGET SIN EVENTO PREVIO (bug de node-web-audio-api, medido 2026-09-17 con un A/B de
  // primitivas contra Chrome): `gain.setTargetAtTime(0, t, tau)` como PRIMERA automatización de un
  // AudioParam deja el valor ANTES de `t` en +28 dB en vez de en el valor actual (Chrome: 1.0).
  // El motor lo hace 258 veces (colas de voces): la batería salía 10 dB más grave y aplastada.
  // Aquí, si el parámetro no tiene eventos, se ancla primero su valor actual en `t` (lo que
  // hace el navegador por especificación). Lo mismo para setValueCurveAtTime (primer tramo).
  const anclarParametrosSinEventos = () => {
    const ParamProto = libreriaDeAudio.AudioParam && libreriaDeAudio.AudioParam.prototype;
    if (!ParamProto || ParamProto.__anclado) return;
    const conEventos = new WeakSet();
    const marcar = (nombre) => { const original = ParamProto[nombre]; if (typeof original !== 'function') return; ParamProto[nombre] = function (...args) { conEventos.add(this); return original.apply(this, args); }; };
    const anclar = (nombre) => {
      const original = ParamProto[nombre]; if (typeof original !== 'function') return;
      const setValueAtTime = ParamProto.setValueAtTime;
      ParamProto[nombre] = function (valor, instante, ...resto) {
        if (!conEventos.has(this)) { try { setValueAtTime.call(this, this.value, Math.max(0, Number(instante) || 0)); } catch (_e) { /* fuera de rango: que decida el original */ } }
        conEventos.add(this);
        return original.call(this, valor, instante, ...resto);
      };
    };
    for (const nombre of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'cancelScheduledValues', 'cancelAndHoldAtTime']) marcar(nombre);
    for (const nombre of ['setTargetAtTime', 'setValueCurveAtTime']) anclar(nombre);
    ParamProto.__anclado = true;
  };
  // SIERRA Y CUADRADA AL NIVEL DE CHROME (2026-09-24, paridad del render de Node). Medido con el mismo
  // oscilador en los dos motores: seno y triangular son idénticos, pero la sierra y la cuadrada de
  // node-web-audio-api salen 1,2-1,4 dB MÁS FUERTES (rms 0,5765 contra 0,4895; 0,9988 contra 0,8476):
  // Chrome normaliza esas formas por el rizado de Gibbs y Node no. Casi todos los sintes del motor usan
  // sierra o cuadrada, así que en Node sonaban más fuertes que en la app. El oscilador conserva su API y
  // su salida pasa por una ganancia que vale 0,849 con sierra/cuadrada y 1 con lo demás.
  // Knob (variable de entorno): RAVERO_SIN_NIVEL_CHROME=1.
  const NIVEL_CHROME_POR_TIPO = { sawtooth: 0.849, square: 0.849 };
  const crearOsciladorComoChrome = (contexto, crearNativo) => {
    const oscilador = crearNativo();
    if (process.env.RAVERO_SIN_NIVEL_CHROME === '1') return oscilador;
    const NodoBase = libreriaDeAudio.AudioNode.prototype;
    const compensacion = contexto.createGain();
    NodoBase.connect.call(oscilador, compensacion);
    const descriptorTipo = Object.getOwnPropertyDescriptor(libreriaDeAudio.OscillatorNode.prototype, 'type');
    const ajustar = (tipo) => { compensacion.gain.value = NIVEL_CHROME_POR_TIPO[tipo] || 1; };
    ajustar(oscilador.type);
    Object.defineProperty(oscilador, 'type', {
      configurable: true,
      get() { return descriptorTipo.get.call(this); },
      set(valor) { descriptorTipo.set.call(this, valor); ajustar(valor); },
    });
    const setPeriodicWaveNativo = oscilador.setPeriodicWave.bind(oscilador);
    oscilador.setPeriodicWave = (onda) => { setPeriodicWaveNativo(onda); compensacion.gain.value = 1; };
    oscilador.connect = (...argumentos) => compensacion.connect(...argumentos);
    oscilador.disconnect = (...argumentos) => compensacion.disconnect(...argumentos);
    return oscilador;
  };
  if (libreriaDeAudio) anclarParametrosSinEventos();
  const clasesDeAudio = libreriaDeAudio ? (() => {
    class ContextoVivo extends libreriaDeAudio.AudioContext {
      constructor(opcionesCtx = {}) { super({ ...(opcionesCtx || {}), sinkId: 'none' }); envolverWorklet(this); }
      createWaveShaper() { return crearShaperReasignable(this); }
      createOscillator() { return crearOsciladorComoChrome(this, () => super.createOscillator()); }
      // El AudioContext de la librería no es un EventTarget y el motor engancha `statechange`.
      addEventListener() {} removeEventListener() {} dispatchEvent() { return true; }
      // Sin implementar en la librería (issue 91): el grafo del directo los crea para grabar y
      // para la radio; aquí nadie graba. Un Gain con un `stream` vacío mantiene el grafo entero.
      createMediaStreamDestination() { const nodo = this.createGain(); nodo.stream = { id: 'sin-stream', active: false, getTracks: () => [], getAudioTracks: () => [], addEventListener() {}, removeEventListener() {} }; return nodo; }
      createMediaStreamSource() { return this.createGain(); }
      createMediaElementSource() { return this.createGain(); }
    }
    class ContextoOffline extends libreriaDeAudio.OfflineAudioContext {
      constructor(...argumentos) { super(...argumentos); envolverWorklet(this); }
      createWaveShaper() { return crearShaperReasignable(this); }
      createOscillator() { return crearOsciladorComoChrome(this, () => super.createOscillator()); }
      addEventListener() {} removeEventListener() {} dispatchEvent() { return true; }
    }
    const resto = {};
    for (const nombre of Object.keys(libreriaDeAudio)) {
      if (/^[A-Z]/.test(nombre) && !['AudioContext', 'OfflineAudioContext'].includes(nombre)) resto[nombre] = libreriaDeAudio[nombre];
    }
    return { ...resto, AudioContext: ContextoVivo, webkitAudioContext: ContextoVivo, OfflineAudioContext: ContextoOffline };
  })() : {
    AudioContext: ContextoDeMentira, webkitAudioContext: ContextoDeMentira, OfflineAudioContext: OfflineDeMentira, BaseAudioContext: ContextoDeMentira, AudioWorkletNode: NodoDeMentira, AudioBuffer: BufferDeMentira, AudioParam: ParamDeMentira, AudioNode: NodoDeMentira, GainNode: NodoDeMentira, AnalyserNode: NodoDeMentira, AudioScheduledSourceNode: NodoDeMentira, AudioBufferSourceNode: NodoDeMentira, OscillatorNode: NodoDeMentira,
  };
  // Node 21+ trae `navigator` (y otros) como getters de solo lectura: se pisan con defineProperty.
  const asignarGlobales = (destino, valores) => {
    for (const [nombre, valor] of Object.entries(valores)) {
      try { destino[nombre] = valor; if (destino[nombre] === valor) continue; } catch (_e) { /* getter: abajo */ }
      Object.defineProperty(destino, nombre, { value: valor, configurable: true, writable: true, enumerable: true });
    }
  };
  asignarGlobales(g, clasesDeAudio);
  asignarGlobales(g, {
    fetch: fetchPropio,
    window: g, self: g, document: documento, navigator: { userAgent: 'Node/Ravero-motor', hardwareConcurrency: 8, deviceMemory: 8, language: 'es', languages: ['es'], platform: 'Linux', onLine: true, mediaDevices: { getUserMedia: () => Promise.reject(new Error('sin micro')) }, requestMIDIAccess: undefined, storage: { estimate: () => Promise.resolve({ quota: 1e9, usage: 0 }) }, connection: undefined, vibrate() {}, sendBeacon() { return true; } },
    localStorage: almacen(), sessionStorage: almacen(), indexedDB: undefined,
    location: { href: 'http://localhost/motor', search: '', hash: '', hostname: 'localhost', protocol: 'http:', pathname: '/motor', origin: 'http://localhost', reload() {} }, history: { pushState() {}, replaceState() {}, back() {} },
    screen: { width: 1280, height: 800, availWidth: 1280, availHeight: 800 }, innerWidth: 1280, innerHeight: 800, outerWidth: 1280, outerHeight: 800, devicePixelRatio: 1, scrollX: 0, scrollY: 0,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    requestAnimationFrame: (cb) => setTimeout(() => cb(performance.now()), 16), cancelAnimationFrame: (id) => clearTimeout(id), requestIdleCallback: (cb) => setTimeout(() => cb({ timeRemaining: () => 50, didTimeout: false }), 1), cancelIdleCallback: (id) => clearTimeout(id),
    Audio: class { constructor() { this.src = ''; this.volume = 1; this.paused = true; } play() { return Promise.resolve(); } pause() {} load() {} addEventListener() {} removeEventListener() {} canPlayType() { return ''; } },
    Image: class { constructor() { this.src = ''; } }, MutationObserver: class { observe() {} disconnect() {} takeRecords() { return []; } }, ResizeObserver: class { observe() {} disconnect() {} unobserve() {} }, IntersectionObserver: class { observe() {} disconnect() {} unobserve() {} },
    Worker: undefined, WebSocket: undefined, MediaRecorder: undefined, BroadcastChannel: undefined, Notification: undefined, FileReader: class {}, DOMParser: class { parseFromString() { return documento; } },
    getComputedStyle: () => new Proxy({}, { get: () => '' }), alert() {}, confirm() { return false; }, prompt() { return null; }, scrollTo() {}, scroll() {}, focus() {}, blur() {}, open() { return null; }, close() {}, print() {},
    addEventListener: registrar('window'), removeEventListener() {}, dispatchEvent(e) { for (const fn of (oyentes.window[e && e.type] || [])) { try { fn.call(g, e); } catch (err) { g.__erroresAsincronos && g.__erroresAsincronos.push('window.' + e.type + ': ' + String(err && err.message).slice(0, 120)); } } return true; }, postMessage() {}, parent: g, top: g, frames: [], frameElement: null, isSecureContext: true, origin: 'http://localhost',
    HTMLElement: class {}, HTMLInputElement: class {}, HTMLSelectElement: class {}, HTMLCanvasElement: class {}, HTMLMediaElement: class {}, SVGElement: class {}, Node: class {}, Element: class {}, KeyboardEvent: g.Event || class {}, MouseEvent: g.Event || class {}, PointerEvent: g.Event || class {}, TouchEvent: g.Event || class {}, InputEvent: g.Event || class {},
  });
  if (!g.CustomEvent) g.CustomEvent = class extends g.Event { constructor(t, o = {}) { super(t, o); this.detail = o.detail; } };
  Math.random = azar;
  // Node 18 no expone `crypto` como global (Node 19+ sí): el webcrypto del módulo, con randomUUID determinista.
  const webcrypto = g.crypto || require('crypto').webcrypto;
  const criptoPropio = { getRandomValues: (a) => webcrypto.getRandomValues(a), subtle: webcrypto.subtle, randomUUID: () => { contadorIds += 1; return `00000000-0000-4000-8000-${contadorIds.toString(16).padStart(12, '0')}`; } };
  try { Object.defineProperty(g, 'crypto', { value: criptoPropio, configurable: true, writable: true }); } catch (_e) { /* */ }
  // En el navegador una excepción en un temporizador se registra y sigue; en Node mata el proceso.
  g.__erroresAsincronos = [];
  process.on('uncaughtException', (e) => { g.__erroresAsincronos.push(String(e && e.stack || e).split('\n').slice(0, 2).join(' | ')); });
  process.on('unhandledRejection', (e) => { g.__erroresAsincronos.push('promesa: ' + String(e && e.message || e).slice(0, 160)); });
  Date.now = () => INSTANTE_FIJO;
  // `performance` de Node es de solo lectura: se sustituye entero por un objeto propio (el motor
  // reasigna performance.now al componer con reloj virtual).
  const perfPropio = { now: () => 123456.789, timeOrigin: INSTANTE_FIJO, mark() {}, measure() {}, getEntriesByName() { return []; }, getEntriesByType() { return []; }, clearMarks() {}, clearMeasures() {}, memory: { usedJSHeapSize: 0, totalJSHeapSize: 0, jsHeapSizeLimit: 0 } };
  try { Object.defineProperty(g, 'performance', { value: perfPropio, configurable: true, writable: true }); } catch (_e) { /* */ }
  g.LEARNED_GROOVE_ENABLED = false;
  g.LEARNED_PROGRESSIONS_SEED = 20260916;
  if (silencioso) { const nada = () => {}; g.console = Object.assign(Object.create(console), { log: nada, info: nada, debug: nada, warn: nada, table: nada, group: nada, groupEnd: nada, time: nada, timeEnd: nada }); }
  // Devuelve una promesa porque los inits de verdad van dentro de un setTimeout del handler de
  // DOMContentLoaded (navigation-subsystem: "pequeño delay para asegurar que todo está
  // renderizado"): ahí nacen las 8 pistas y canales del arreglo (initArrangement). Sin esperar a
  // que ese timer corra, el motor compone con 5 patrones y sin pistas → Node ≠ navegador.
  const dispararEventosDeCarga = async (esperaMs = 400) => {
    const Ev = g.Event || function (tipo) { this.type = tipo; };
    documento.dispatchEvent(new Ev('DOMContentLoaded'));
    g.dispatchEvent(new Ev('load'));
    if (typeof g.onload === 'function') { try { g.onload(new Ev('load')); } catch (_e) { /* */ } }
    await new Promise((resolver) => setTimeout(resolver, esperaMs));
  };
  return { porId, documento, dispararEventosDeCarga, oyentes, audioReal: Boolean(libreriaDeAudio), motivoSinAudioReal, rutaDeUrl, rutaAssetsExternos };
}

module.exports = { instalarEntorno, parsearDomMinimo, elementoDeMentira, ContextoDeMentira, parchearSetTargetAtTime };
