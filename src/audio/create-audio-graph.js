/**
 * CREACIÓN DEL GRAFO DE AUDIO (desmontaje de app.js — sesión dedicada con red
 * perceptiva eval:render/compare A/B).
 *
 * createAudioGraph construye TODO el grafo WebAudio: buses (drums/music/
 * instrument/cue/master), cadena de máster (EQ/fuzz/comp/limiter/safety),
 * FX sends (delay/reverb), cadena del instrumento (saturator/folder/crusher/
 * ring/cabinet/disperse), medidores y worklets. Se invoca en el primer gesto
 * del usuario (audio unlock) y tras cerrar el contexto.
 *
 * Lee 125 globals y ASIGNA 91 `let` top-level de app.js (audioCtx, channels,
 * buses, nodos del máster…) — todas resoluciones/escrituras en tiempo de
 * LLAMADA sobre el ámbito global compartido: mover el cuerpo no cambia qué
 * bindings toca (verificado con acorn y A/B perceptivo).
 */
(function () {
  'use strict';

// En lowpass y highpass, BiquadFilterNode.Q va en DECIBELIOS (especificación de Web Audio); en peaking y bandpass es lineal.
const qEnDecibelios = (qLineal) => 20 * Math.log10(qLineal);

// LOS CUATRO SATURADORES QUE NO TENÍAN OVERSAMPLE (2026-08-29, oído: "en radio los hard se
// oyen sucios"). `driveNode`, `masterFuzzNode`, `instrumentSaturator` e
// `instrumentWavefolder` son waveshapers: generan armónicos muy por encima de la señal y lo
// que pasa de Nyquist se REFLEJA hacia abajo como alias metálico. Sólo `masterSoftClipper`
// llevaba oversample (2x). En directo, a 48 kHz, se nota poco; el render de radio corre a
// 32 kHz y baja hasta 16, y ahí el reflejo cae dentro de la música.
//
// EL TRADE-OFF, QUE ES LO DELICADO: el oversample cuesta CPU, y en radio quedarse sin CPU
// hace que el motor BAJE el sample rate — que es justo lo que provoca el alias. Subirlo a
// lo bruto puede empeorar el problema que intenta arreglar. Por eso es adaptativo:
//   · directo, o render con calidad PLENA (nivel 0): 2x, el mismo que el softclipper y el
//     limitador de radio.
//   · render de radio ya degradado (nivel ≥ 1): "none" — a esas alturas la prioridad es que
//     el colchón no se rompa; ahí manda la atenuación por Nyquist
//     (SATURACION_POR_NYQUIST), que no cuesta CPU.
// El umbral es 1 y no 2 porque el coste está MEDIDO y es serio: en este equipo un
// waveshaper con 2x cuesta +145 % y con 4x +393 % (render offline de 4 s, media de 8
// pasadas). Por cuatro nodos, en un render que va a 1,86× de tiempo real, no hay margen
// para gastarlo cuando la calidad ya está recortada.
// Knob: window.SATURADORES_OVERSAMPLE = false lo desactiva del todo · "4x" fuerza el máximo.
const SATURADORES_VIGILADOS = [];
function oversampleQueTocaAhora() {
  const forzado = window.SATURADORES_OVERSAMPLE;
  if (forzado === false) return 'none';
  if (forzado === '4x' || forzado === '2x' || forzado === 'none') return forzado;
  const radio = window.RadioEstado;
  const nivel = Number(radio && radio.nivelCalidad);
  // (2026-09-03) window.RadioEstado no se exponía → esta rama era código muerto y el
  // oversample iba siempre a 2x en radio. Al exponerlo, la política se acota: apagarlo
  // solo cuando de verdad falta CPU (móvil, o colchón NO lleno) y con la calidad ya
  // recortada (nivel ≥ 2). En escritorio con el colchón lleno el alias no compra nada.
  if (window.__RADIO_RENDER_OFFLINE === true && Number.isFinite(nivel) && nivel >= 2) {
    const esMovil = window.__NGM_REAL_MOBILE === true || window.IS_MOBILE_DEVICE === true;
    if (esMovil || !(radio && radio.colchonLleno === true)) return 'none';
  }
  // 4x EN ESCRITORIO SI SE PIDE (2026-09-05, oído: "los agudos ásperos"). La aspereza de
  // agudos en un waveshaper es alias: los armónicos que genera pasan de Nyquist y se
  // REFLEJAN hacia abajo, cayendo dentro de la música como parciales inarmónicos. 2x lo
  // reduce; 4x lo reduce mucho más. No se pone por defecto porque está MEDIDO que cuesta
  // +393 % de CPU por nodo (frente al +145 % de 2x), y quedarse sin CPU provoca justo el
  // problema que se intenta arreglar. Pero en un escritorio holgado es la mejora de calidad
  // más directa que hay en la cadena, así que se deja a un knob:
  //     ?knob=SATURADORES_OVERSAMPLE=4x
  // En móvil se ignora aunque se pida: ahí no hay margen y el remedio sería peor.
  if (window.__NGM_REAL_MOBILE === true || window.IS_MOBILE_DEVICE === true) return '2x';
  // 4x DONDE LA SATURACIÓN ES "FUZZ" (2026-09-06, oído: "el hardtechno suena sucio y
  // distorsionado, lo que peor suena es el hihat"). El fuzz es la saturación que más
  // armónicos genera —el propio repo lo dice al quitárselo al metal: "la más sucia y la que
  // menos definición deja, y actúa sobre el bus de TODO el género"—, y el charles de
  // hardtechno vive en 8,5 kHz: sus armónicos se van muy por encima de Nyquist y vuelven
  // reflejados. Por eso suena sucio DIGITAL en vez de sucio analógico, y por eso lo peor es
  // justo el hihat. 2x no basta para ese caso.
  // Es el sitio donde el coste de CPU compra algo: sólo estos géneros, sólo en escritorio.
  // No se toca el CARÁCTER (el fuzz se queda): esto quita el alias, no la distorsión.
  try {
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
      const tabla = window.AUTO_COMPOSER_GENRE_SATURATION_TYPES;
      // TOPE 2x (2026-12-10): el 4x del fuzz ya no compra nada medible (ver TOPE_DE_SOBREMUESTREO abajo).
      if (tabla && tabla[genero] === 'fuzz') return '2x';
  } catch (e) { window.RedDeFallos?.avisar(e, 'oversample: leer la saturación del género'); }
  return '2x';
}
// Cada trozo de radio trae un OfflineAudioContext nuevo: guardar sus nodos aquí lo retendría entero para siempre.
// Los del directo se quedan aunque un render ocupe audioCtx en este momento.
function soltarSaturadoresDeContextosViejos(contextoActual) {
  for (let indice = SATURADORES_VIGILADOS.length - 1; indice >= 0; indice -= 1) {
    const contexto = SATURADORES_VIGILADOS[indice].context;
    if (contexto === contextoActual) continue;
    if (!contexto || contexto.state === 'closed' || typeof contexto.startRendering === 'function') SATURADORES_VIGILADOS.splice(indice, 1);
  }
}
// `preferido` es lo que el llamador querría cuando hay CPU de sobra (el fuzz pide 4x en los
// géneros muy drivados). La política SOLO puede rebajarlo: si la radio está degradada manda
// el 'none', porque ahí el alias lo controla la atenuación por Nyquist, que es gratis.
// Lo que pidió cada nodo la última vez (2026-11-03): al refrescar en bloque (radio que degrada, vigía de fluidez
// que baja y devuelve) se aplicaba la política a todos por igual y el 4x que pedía el fuzz se perdía hasta que su
// setter volviera a correr.
const PREFERIDO_POR_SATURADOR = new WeakMap();
const RANGO_DE_OVERSAMPLE = { none: 0, '2x': 1, '4x': 2 };
// El VIGÍA DE FLUIDEZ (vigia-de-fluidez.js) puede poner un TECHO cuando el hilo de audio no llega: nada por encima.
function conElTechoDelVigia(valor) {
  const techo = window.VigiaDeFluidez && typeof window.VigiaDeFluidez.techoDeSobremuestreo === 'function'
    ? window.VigiaDeFluidez.techoDeSobremuestreo() : null;
  if (!techo || !(techo in RANGO_DE_OVERSAMPLE) || !(valor in RANGO_DE_OVERSAMPLE)) return valor;
  return RANGO_DE_OVERSAMPLE[valor] > RANGO_DE_OVERSAMPLE[techo] ? techo : valor;
}
// TOPE DE SOBREMUESTREO 2x (2026-12-10, «¿se puede optimizar el render sin perder calidad?»). Medido con la señal REAL
// que entra en cada saturador (techno, rock, hardtechno, metal, dubstep, psytrance; ventanas más fuertes de 20 s): lo que
// el 4x cambia frente al 2x queda a −84…−130 dB de la señal en TODOS (fuzz del máster, drive, guitarras por voz, pantalla).
// Inaudible. Y el 4x cuesta ~2,7× lo que el 2x por nodo. Solo el knob SATURADORES_OVERSAMPLE='4x' lo vuelve a pedir.
// 2x → nada NO es gratis en todos (el saturador de duros-que-respiran deja alias a −31 dB): eso se queda.
function conElTopeDe2x(valor) {
  return (valor === '4x' && window.SATURADORES_OVERSAMPLE !== '4x') ? '2x' : valor;
}
function valorDeOversampleParaElNodo(preferido) {
  const politica = oversampleQueTocaAhora();
  return conElTechoDelVigia(conElTopeDe2x((politica === 'none' || !preferido) ? politica : preferido));
}
function aplicarOversampleSaturador(nodo, preferido) {
  if (!nodo) return;
  if (SATURADORES_VIGILADOS.indexOf(nodo) < 0) {
    soltarSaturadoresDeContextosViejos(nodo.context);
    SATURADORES_VIGILADOS.push(nodo);
  }
  PREFERIDO_POR_SATURADOR.set(nodo, preferido || null);
  const valor = valorDeOversampleParaElNodo(preferido);
  try { nodo.oversample = valor; } catch (e) { window.RedDeFallos?.avisar(e, "nodo sin la propiedad"); }
  if (typeof RamaSubLimpio !== 'undefined') RamaSubLimpio.alinear();
}
window.aplicarOversampleSaturador = aplicarOversampleSaturador;
// EL CRUCE DEL SUB LIMPIO, EN FASE (2026-12-10). La rama de agudos pasa por driveNode y masterFuzzNode; con sobremuestreo
// Chrome retrasa cada uno 128 muestras (2x) o 192 (4x), medido con un impulso. La rama de graves limpios no pasa por
// ellos: llegaba 5,8-8,7 ms antes, casi medio periodo a 110 Hz, y el Linkwitz-Riley que debía sumar plano se restaba en
// el cruce. Aquí la rama de graves espera lo mismo que tardan los saturadores. La latencia se mide una vez en el propio
// navegador (Firefox/Safari pueden no coincidir); hasta entonces, la de Chrome. Knob: MASTER_SUB_LIMPIO_ALINEADO=false.
const RamaSubLimpio = (() => {
  const latenciaEnMuestras = { none: 0, '2x': 128, '4x': 192 };
  async function medirLatencias() {
    if (typeof OfflineAudioContext !== 'function') return;
    for (const modo of ['2x', '4x']) {
      const contexto = new OfflineAudioContext(1, 2048, 44100);
      const impulso = contexto.createBuffer(1, 2048, 44100); impulso.getChannelData(0)[256] = 0.5;
      const fuente = contexto.createBufferSource(); fuente.buffer = impulso;
      const saturador = contexto.createWaveShaper(); saturador.curve = new Float32Array([-1, 0, 1]); saturador.oversample = modo;
      fuente.connect(saturador).connect(contexto.destination); fuente.start();
      const salida = (await contexto.startRendering()).getChannelData(0);
      let pico = 0; for (let indice = 1; indice < salida.length; indice += 1) if (Math.abs(salida[indice]) > Math.abs(salida[pico])) pico = indice;
      if (pico >= 256) latenciaEnMuestras[modo] = pico - 256;
    }
    alinear();
  }
  // Uno por contexto: el directo y cada render offline montan su máster; driveNode/masterFuzzNode apuntan al último.
  const retardoPorContexto = new WeakMap();
  function alinear() {
    const saturadores = [typeof driveNode !== 'undefined' ? driveNode : null, typeof masterFuzzNode !== 'undefined' ? masterFuzzNode : null];
    const contexto = saturadores[0] && saturadores[0].context;
    const retardoDelContexto = contexto && retardoPorContexto.get(contexto);
    if (!retardoDelContexto) return;
    const muestras = window.MASTER_SUB_LIMPIO_ALINEADO === false ? 0
      : saturadores.reduce((total, nodo) => total + (nodo && nodo.context === contexto ? (latenciaEnMuestras[nodo.oversample] || 0) : 0), 0);
    retardoDelContexto.delayTime.value = muestras / contexto.sampleRate;
  }
  function retardo(contexto) {
    const nuevo = contexto.createDelay(0.05);
    retardoPorContexto.set(contexto, nuevo);
    alinear();
    return nuevo;
  }
  medirLatencias().catch((error) => window.RedDeFallos?.avisar(error, 'medir la latencia del sobremuestreo'));
  return { retardo, alinear, latencias: () => ({ ...latenciaEnMuestras }) };
})();
// LOS SATURADORES POR NOTA TAMBIÉN OBEDECEN AL VIGÍA (2026-11-03, medido en la pestaña del usuario: psytrance crea
// 16-24 WaveShaper por segundo, uno por nota, con 2x/4x fijo). El techo del vigía (peldaños 1 y 4) solo llegaba a
// los saturadores de bus registrados arriba: a los de voz no. Estos no se registran (viven medio segundo): toman
// el valor del momento al nacer.
window.oversampleDeVoz = (preferido) => valorDeOversampleParaElNodo(preferido);
// Para que la radio lo reajuste cuando cambia de nivel de calidad, sin recrear el grafo.
function refrescarOversampleSaturadores() {
  const valor = conElTechoDelVigia(oversampleQueTocaAhora());
  let cambiados = 0;
  for (const nodo of SATURADORES_VIGILADOS) {
    // Cada nodo con SU preferencia (el fuzz de los muy drivados pide 4x), acotada por la política y el techo.
    const valorDelNodo = valorDeOversampleParaElNodo(PREFERIDO_POR_SATURADOR.get(nodo) || null);
    try { if (nodo.oversample !== valorDelNodo) { nodo.oversample = valorDelNodo; cambiados += 1; } } catch (e) { window.RedDeFallos?.avisar(e, "ignora"); }
  }
  if (typeof RamaSubLimpio !== 'undefined') RamaSubLimpio.alinear();
  return { valor, nodos: SATURADORES_VIGILADOS.length, cambiados };
}
window.refrescarOversampleSaturadores = refrescarOversampleSaturadores;

// Ensanchador mid/side del bus de música (extraído de createAudioGraph por el guardián de tamaño).
function conectarEnsanchadorMidSide(audioCtx, entrada, salida) {
  // ANCHURA DEL BUS DE MÚSICA, MID/SIDE (2026-09-08, medido: correlación L/R por encima de
  // 300 Hz 0,78-0,93 en house/rock/pop/trance, y ni el pan por rol ni la sala de batería la
  // mueven — panear una fuente MONO no descorrelaciona nada, la correlación solo baja con
  // señal DISTINTA en cada lado). Lo que sí tiene lados distintos son los sintes (osc1/osc2
  // desafinados a cada lado) y las colas de reverb: aquí se les sube el lado. M=(L+R)/2 no
  // se toca —suma mono idéntica, en el altavoz del móvil suena igual—; S=(L−R)/2 se
  // multiplica por ANCHO_LADOS_MUSICA (def 1,6) solo por encima de 250 Hz: el grave sigue
  // mono. Solo el bus de música: la batería y el máster no pasan por aquí.
  // S + (ancho−1)·HP(S), NO grave + ancho·agudo (2026-11-01): un LP y un HP de 2.º orden van en contrafase en
  // el cruce, y su suma abría en el lado un agujero de −47 dB a 198 Hz (250/√1,6), con −105 dB a 250 Hz si
  // ancho = 1. Sumando sobre el lado entero, ancho = 1 es la identidad exacta: la rama vale cero.
  // Knob: ANCHO_LADOS_MUSICA=1 devuelve la cadena de antes (los nodos quedan transparentes).
  // El knob es el ancho BASE. Por sección lo mueve UN solo dueño, el automix (apply-section-automix.js): en banda
  // la estrofa se estrecha y el estribillo se abre (2026-11-21). Se le deja el parámetro en window.AnchoDeLaMusica.
  const anchoLados = Math.max(0, Math.min(3, Number.isFinite(Number(window.ANCHO_LADOS_MUSICA)) ? Number(window.ANCHO_LADOS_MUSICA) : 1.6));
  const msSplit = audioCtx.createChannelSplitter(2);
  const msMerge = audioCtx.createChannelMerger(2);
  const midHalf = audioCtx.createGain(); midHalf.gain.value = 0.5;           // M = (L+R)/2
  const sideHalf = audioCtx.createGain(); sideHalf.gain.value = 0.5;         // S = (L−R)/2 · ancho
  const sideInvert = audioCtx.createGain(); sideInvert.gain.value = -1;
  // La Q de un highpass de Web Audio va en dB: −3,01 es el Butterworth (Q lineal 0,707).
  const sideBanda = audioCtx.createBiquadFilter(); sideBanda.type = "highpass"; sideBanda.frequency.value = 250; sideBanda.Q.value = 20 * Math.log10(Math.SQRT1_2);
  const sideExtra = audioCtx.createGain(); sideExtra.gain.value = anchoLados - 1;
  const sideSuma = audioCtx.createGain();                                     // S final = S + (ancho−1)·HP(S)
  const sideNeg = audioCtx.createGain(); sideNeg.gain.value = -1;
  entrada.connect(msSplit);
  msSplit.connect(midHalf, 0); msSplit.connect(midHalf, 1);                  // L+R
  msSplit.connect(sideHalf, 0); msSplit.connect(sideInvert, 1); sideInvert.connect(sideHalf);   // L−R
  sideHalf.connect(sideSuma);                                                 // el lado entero, intacto
  sideHalf.connect(sideBanda); sideBanda.connect(sideExtra); sideExtra.connect(sideSuma);       // más el ensanche del agudo
  midHalf.connect(msMerge, 0, 0); sideSuma.connect(msMerge, 0, 0);           // L' = M + S
  midHalf.connect(msMerge, 0, 1); sideSuma.connect(sideNeg); sideNeg.connect(msMerge, 0, 1);   // R' = M − S
  msMerge.connect(salida);
  // Cada grafo nuevo (también el del render offline) deja aquí SU parámetro: el automix nunca mueve el de un contexto muerto.
  window.AnchoDeLaMusica = { lados: sideExtra.gain, base: anchoLados, contexto: audioCtx };
}

// Overheads de la batería (extraído de createAudioGraph por el guardián de tamaño).
function conectarOverheads(audioCtx, busDeBateria, destino) {
  // OVERHEADS (2026-09-08, oído del usuario tras el ensanchador: "sigue con la percusión
  // estéreo"). Medido: subir la sala de batería 0,08→0,22 no movía la correlación L/R,
  // porque una IR de 2,6 s normalizada devuelve muy poco y lo poco es cola, no imagen. Lo
  // que da anchura a un kit grabado son los OVERHEADS: dos micros que oyen el mismo golpe
  // con reflexiones DISTINTAS en cada lado durante las primeras decenas de ms. Aquí, una IR
  // de 60 ms con ruido independiente por canal, caída de 18 ms y highpass a 500 Hz (el
  // bombo y el cuerpo de la caja siguen mono y al centro), en paralelo al seco y entrando
  // ANTES del glue para que se pegue al kit. Knob: OVERHEADS_SEND (def 0,35; 0 = como antes).
  const overheadsSend = audioCtx.createGain();
  overheadsSend.gain.value = Number.isFinite(Number(window.OVERHEADS_SEND)) ? Math.max(0, Math.min(1, Number(window.OVERHEADS_SEND))) : 0.35;
  if (window.HONEST_MOBILE_MODE !== true && overheadsSend.gain.value > 0) {
    const overheadsConvolver = audioCtx.createConvolver();
    // SIN normalize (medido con sonda aislada, 2026-09-08): con normalize=true esta IR de
    // 60 ms devolvía −23,8 dB respecto al seco —inaudible, correlación intacta— y la sala de
    // 2,6 s, −7,4 dB a envío 1 (a 0,08, −29 dB: por eso subirla no movía nada). La IR se
    // escala a energía unidad por canal y el nivel lo pone OVERHEADS_SEND, de verdad.
    overheadsConvolver.normalize = false;
    const irOverheads = audioCtx.createBuffer(2, Math.floor(audioCtx.sampleRate * 0.06), audioCtx.sampleRate);
    for (let canal = 0; canal < 2; canal += 1) {
      const datos = irOverheads.getChannelData(canal);
      const tau = audioCtx.sampleRate * 0.018;
      let estadoHp = 0; let anteriorX = 0;
      const coefHp = Math.exp(-2 * Math.PI * 500 / audioCtx.sampleRate);
      let energia = 0;
      for (let i = 0; i < datos.length; i += 1) {
        const ruido = (AzarDeAudio.tirar() * 2 - 1) * Math.exp(-i / tau);
        estadoHp = ruido - anteriorX + coefHp * estadoHp; anteriorX = ruido;
        datos[i] = estadoHp; energia += estadoHp * estadoHp;
      }
      const escalaUnidad = 1 / Math.sqrt(Math.max(1e-9, energia));
      for (let i = 0; i < datos.length; i += 1) datos[i] *= escalaUnidad;
      datos[Math.round(audioCtx.sampleRate * (canal ? 0.0009 : 0.0004))] += 0.25;   // primer frente, 0,5 ms de diferencia entre lados
    }
    overheadsConvolver.buffer = irOverheads;
    busDeBateria.connect(overheadsSend);
    overheadsSend.connect(overheadsConvolver);
    overheadsConvolver.connect(destino);
  }
}

function createAudioGraph() {
  cancelAudioContextIdleSuspendTimer();
  clearPendingTransportStartRetry();
  transportStartRetryCount = 0;
  audioCtx = createAudioContextInstance();
  // Exponer globalmente para módulos externos (ProfessionalSystems, etc.)
  window.audioCtx = audioCtx;

  // Listener para manejar suspend/resume del AudioContext
  // (importante para móvil y tabs en background)
  audioCtx.addEventListener('statechange', () => {
    console.log('[Audio] Context state:', audioCtx.state);
    if (audioCtx.state === 'running') {
      // Emitir evento para que otros módulos puedan inicializarse
      document.dispatchEvent(new CustomEvent('audioContextResumed'));
      // Si estaba reproduciendo, resincronizar el transport
      if (state.playing) {
        resyncTransportAfterResume();
      } else if (typeof scheduleAudioContextIdleSuspend === 'function') {
        // DESPIERTO SIN NADA QUE TOCAR (2026-12-09, «Chrome al 70 % con Ravero callado»): stop() programa la
        // suspensión a los 15 s, pero si después algo despierta el contexto —la carga de un banco que acaba tras la
        // pausa, el chequeo de salud, una capa— nadie la volvía a programar y el motor procesaba en vacío para
        // siempre (medido: pestaña de la web 10 h con el hilo de audio al 48 %). La suspensión mira antes si algo
        // necesita el audio (shouldKeepAudioContextAwake) y cualquier toque o tecla lo vuelve a despertar.
        scheduleAudioContextIdleSuspend();
      }
    } else if (audioCtx.state === 'suspended') {
      console.debug('[Audio] Context suspendido (tab en background o ahorro de batería)');
    }
  });

  startAudioHealthCheck(); // Iniciar monitoreo de salud del audio
  try { transportWorkletNode?.disconnect(); } catch {}
  try { transportWorkletSink?.disconnect(); } catch {}
  transportWorkletNode = null;
  transportWorkletSink = null;
  transportWorkletReady = false;
  transportWorkletLoading = false;
  transportWorkletGeneration += 1;
  if (USE_TRANSPORT_WORKLET) initTransportWorklet();

  masterBus = audioCtx.createGain();
  // EL FADER DEL USUARIO YA NO EMPUJA LA SATURACIÓN (2026-08-05, oído: "dark/gabber muy
  // sucios a tope de volumen"). masterBus es la CABEZA de la cadena (drive→fuzz→…): con
  // el slider aquí, a tope (1.5) toda la mezcla entraba +3.5 dB al waveshaper y los
  // géneros muy drivados se embarraban — y el limitador igualaba el nivel, así que se
  // oía "igual de fuerte pero más sucio". Peor aún en RADIO: el grafo del render offline
  // horneaba el slider DENTRO del PCM. masterBus queda clavado en la referencia de
  // calibración (1.0); el volumen del usuario vive en masterUserVolGain, POST-limitador
  // (ver abajo).
  masterBus.gain.value = 1;
  drumsBus = audioCtx.createGain();
  musicBus = audioCtx.createGain();

  // Gain para drums: balance entre pegada y no-dominancia. 1.8 original era
  // excesivo (caja-de-ritmos en bandas); 1.1 bajaba demasiado (poco peso en
  // solo-drums). 1.5 = punto medio validado.
  drumsBusPreGainNode = audioCtx.createGain();
  drumsBusPreGainNode.gain.value = 1.5;

  // Limitador para el bus de drums - protección transparente (igual en móvil y desktop).
  // OJO: un intento previo de "endurecerlo" en móvil (threshold -4, ratio 6, attack 1ms)
  // DISTORSIONABA los graves: con attack tan corto el compresor modula la ganancia dentro
  // del propio ciclo del kick (~60Hz) → distorsión armónica = "percusión saturada". El
  // control de nivel de drums en móvil se hace por GAIN (update-bus-pregains: headroom +
  // ?drumtrim), que es transparente; el limitador se queda solo como red de picos extremos.
  drumsBusLimiterNode = audioCtx.createDynamicsCompressor();
  drumsBusLimiterNode.threshold.value = -1;   // Solo picos más extremos
  drumsBusLimiterNode.knee.value = 8;         // Transición rápida
  drumsBusLimiterNode.ratio.value = 3;        // Compresión suave
  drumsBusLimiterNode.attack.value = 0.002;   // Attack rápido para punch
  drumsBusLimiterNode.release.value = 0.10;   // Release rápido

  // GLUE de bus de batería (FASE 6). El drumsBusLimiterNode de arriba es una RED DE
  // SEGURIDAD de picos (threshold -1 / ratio 3 → casi transparente): NO aglutina el
  // kit. Bajar SU threshold lo convertiría en glue pero perdería su rol de protección
  // y reabriría el histórico "graves saturados" (ver comentario del limiter). Por eso
  // insertamos un compresor DEDICADO de glue ANTES del limiter (no tocamos el limiter).
  // Aglutina kick/caja/hats en un cuerpo cohesionado ("muro" de banda) sin machacar.
  // CLAVE: attack ~6 ms para DEJAR PASAR el transiente del kick (bajar de 2ms le quita
  // pegada — problema documentado); ratio/threshold moderados para pegar, no aplastar.
  // Detrás de window.DRUM_BUS_GLUE (default true); =false → cadena idéntica a la previa.
  const drumBusGlueEnabled = (typeof window !== "undefined" && window.DRUM_BUS_GLUE === false) ? false : true;
  if (drumBusGlueEnabled) {
    drumsBusGlueNode = audioCtx.createDynamicsCompressor();
    drumsBusGlueNode.threshold.value = -8;    // entra en el cuerpo del kit, no solo picos
    drumsBusGlueNode.knee.value = 6;          // rodilla suave para que pegue gradual
    drumsBusGlueNode.ratio.value = 3.5;       // aglutina sin aplastar (3-4)
    drumsBusGlueNode.attack.value = 0.006;    // 6 ms: deja pasar el transiente del kick
    drumsBusGlueNode.release.value = 0.12;    // 120 ms: respira con el patrón
  } else {
    drumsBusGlueNode = null;
  }

  // Gain para música (synths/instrumentos)
  musicBusPreGainNode = audioCtx.createGain();
  // Los nodos de pregain de bus son `let` de app.js (no cuelgan de window): accesor de solo lectura
  // para los que MIRAN (vigía, registro, pieza del drop). El dueño único sigue siendo update-bus-pregains.
  window.getBusPreGainNodes = () => ({ drums: drumsBusPreGainNode, music: musicBusPreGainNode });
  musicBusPreGainNode.gain.value = 1.6;  // FIX: Aumentado de 1.1 a 1.6 para mayor presencia

  // Limitador para el bus de música - muy transparente
  musicBusLimiterNode = audioCtx.createDynamicsCompressor();
  musicBusLimiterNode.threshold.value = -2;   // Solo picos extremos
  musicBusLimiterNode.knee.value = 12;        // Transición suave
  musicBusLimiterNode.ratio.value = 2.5;      // Compresión muy suave
  musicBusLimiterNode.attack.value = 0.006;   // Attack lento para transparencia
  musicBusLimiterNode.release.value = 0.15;   // Release musical

  drumsBus.connect(drumsBusPreGainNode);
  // Glue (si está activo) ANTES del limiter de seguridad: pregain → glue → limiter.
  if (drumsBusGlueNode) {
    drumsBusPreGainNode.connect(drumsBusGlueNode);
    drumsBusGlueNode.connect(drumsBusLimiterNode);
  } else {
    drumsBusPreGainNode.connect(drumsBusLimiterNode);
  }
  // PRESENCIA DEL KIT (2026-08-01, MEDIDO: en techno el bus de percusión lleva las
  // bandas medias 15-17 dB por debajo de su propio sub — sub<90 a −2 dB, click 2-5k a
  // −18,8). En cualquier altavoz sin graves profundos (portátil/monitores pequeños) la
  // percusión pierde sus bandas dominantes y lo audible queda enterrado bajo los
  // melódicos: "mide alto pero no se oye" — no era un limitador, era el REPARTO
  // ESPECTRAL. Este peaking realza el crack/click (donde la percusión corta en
  // cualquier transductor) SIN tocar el sub (los equipos con graves conservan el
  // carácter). Ganancia 0 al nacer: la dosifica por familia genre-drum-presets
  // (electrónicos más, banda menos). Knob: window.DRUM_PRESENCE_DB.
  window.drumsBusPresenceNode = audioCtx.createBiquadFilter();
  window.drumsBusPresenceNode.type = "peaking";
  window.drumsBusPresenceNode.frequency.value = 3000;
  window.drumsBusPresenceNode.Q.value = 0.7;
  // Dosis INICIAL para el género ya activo (verificado con sonda: la dosificación de
  // genre-drum-presets corre al CAMBIAR de género y el grafo se crea después — una
  // sesión con género fijo se quedaba con gain 0 para siempre).
  try {
    const familiaPresenciaIni = (typeof window.getGenreFamily === "function")
      ? window.getGenreFamily(String(state.autoComposerGenre || "")) : null;
    const esElectronicaPresIni = familiaPresenciaIni === "electronic" || familiaPresenciaIni === "urban";
    window.drumsBusPresenceNode.gain.value = Number.isFinite(Number(window.DRUM_PRESENCE_DB))
      ? Math.max(0, Math.min(12, Number(window.DRUM_PRESENCE_DB)))
      : (esElectronicaPresIni ? 5 : 2);
  } catch (e) {
    window.drumsBusPresenceNode.gain.value = 2;
  }
  drumsBusLimiterNode.connect(window.drumsBusPresenceNode);
  window.drumsBusPresenceNode.connect(masterBus);
  // DUCK dedicado del bus de música (gain 1 = transparente): lo modulan modos
  // como ÓRBITA (sidechain suave pads↔kick) sin pelear con el preGain, cuyo
  // dueño es el lazo de loudness. Insertado SIEMPRE para no recablear en vivo.
  musicDuckGainNode = audioCtx.createGain();
  musicDuckGainNode.gain.value = 1;
  window.musicDuckGainNode = musicDuckGainNode;
  musicBus.connect(musicDuckGainNode);
  // BARRIDO DE FILTRO POR SECCIÓN (el gesto más reconocible de la electrónica: el filtro
  // que se cierra en el breakdown y se abre hacia el drop). Había DOS implementaciones y
  // las dos estaban muertas: scheduleFilterSweep salía siempre por `if (!state.masterFilter)`
  // —ese nodo no lo crea nadie— y applySectionFx buscaba un control #masterFilterFreq que
  // no existe en el DOM, además de no llamarse desde ningún sitio.
  // Va en el bus de MÚSICA, no en el máster: la batería debe seguir seca y presente cuando
  // el filtro cierra (si cierras el máster, el kick desaparece y eso es un fundido, no un
  // breakdown). Y así no se toca la cadena de mastering ni el brick-wall de seguridad.
  // TRANSPARENTE de fábrica (lowpass a 20 kHz = por encima del oído) e insertado SIEMPRE,
  // por la misma razón que el duck de aquí arriba: recablear en vivo es lo que rompe cosas.
  // Lo modula src/audio/section-filter-sweep.js. Opt-out: window.SECTION_FILTER_SWEEP=false.
  // `const` local + window (no una global bare más): los globales sin declarar de este
  // repo ya han costado ReferenceErrors de arranque por TDZ.
  const musicSweepFilterNode = audioCtx.createBiquadFilter();
  musicSweepFilterNode.type = "lowpass";
  // REPOSO EN NYQUIST, no en 20 kHz (corregido 07-29 tras "se oye menos cristalino").
  // Un lowpass a 20 kHz parece transparente sobre el papel, pero a 44.1 kHz el corte queda
  // pegadísimo a Nyquist (22.05 kHz) y los biquads de Web Audio NO son planos ahí: el
  // warping bilineal adelanta la caída y se lleva por delante la banda de 14-18 kHz, que
  // es justo donde vive el "aire" de hats y platillos. Y como el nodo está SIEMPRE
  // insertado, eso se pagaría en todo momento, no solo durante un breakdown.
  // En Nyquist el filtro es matemáticamente inerte en toda la banda audible.
  musicSweepFilterNode.frequency.value = audioCtx.sampleRate / 2;
  musicSweepFilterNode.Q.value = qEnDecibelios(0.5);   // por debajo de Butterworth: cero realce en el codo (0,5 a secas son 0,5 dB, Q 1,06: +1,6 dB)
  window.musicSweepFilterNode = musicSweepFilterNode;
  // EL HUECO PARA LA VOZ DEL TEMA (2026-10-28, «tocar encima»: la banda pisaba la melodía del tema que suena en otra
  // pestaña). Campana NEUTRA (0 dB = transparente: un peaking a 0 dB es la identidad) insertada siempre, por lo mismo que
  // el duck y el barrido: recablear en vivo rompe. Solo la mueve src/ui/tocar-encima-groove.js, que la ahonda unos dB donde
  // canta el tema mientras se toca encima y la devuelve a 0 al soltar. En el bus de MÚSICA: la batería no estorba a la voz.
  const musicHuecoDelTemaNode = audioCtx.createBiquadFilter();
  musicHuecoDelTemaNode.type = "peaking"; musicHuecoDelTemaNode.frequency.value = 700; musicHuecoDelTemaNode.Q.value = 0.9; musicHuecoDelTemaNode.gain.value = 0;
  window.musicHuecoDelTemaNode = musicHuecoDelTemaNode;
  musicDuckGainNode.connect(musicHuecoDelTemaNode);
  musicHuecoDelTemaNode.connect(musicSweepFilterNode);
  conectarEnsanchadorMidSide(audioCtx, musicSweepFilterNode, musicBusPreGainNode);
  musicBusPreGainNode.connect(musicBusLimiterNode);
  // FADER POST-LIMITADOR del bus de música (2026-10-05, balance de techno): la preganancia y el fader del bus van
  // ANTES del limitador, que aplana lo que se le quite (medido: −3,4 dB de base → −1,9 dB a la salida). Este nodo
  // baja DESPUÉS, donde el recorte llega entero. Lo escribe solo update-bus-pregains (tabla por género).
  const musicBusPostGainNode = audioCtx.createGain();
  musicBusPostGainNode.gain.value = 1;
  window.musicBusPostGainNode = musicBusPostGainNode;
  // INCLINACIÓN DE LA MÚSICA (2026-10-22): medios a 900 Hz y estante de agudos desde 3 kHz tras el limitador, neutros
  // al nacer; la dosis por género la escribe update-bus-pregains (INCLINACION_DE_LA_MUSICA_DB).
  const musicTiltMediosNode = audioCtx.createBiquadFilter();
  musicTiltMediosNode.type = "peaking"; musicTiltMediosNode.frequency.value = 900; musicTiltMediosNode.Q.value = 0.8; musicTiltMediosNode.gain.value = 0;
  const musicTiltAgudosNode = audioCtx.createBiquadFilter();
  musicTiltAgudosNode.type = "highshelf"; musicTiltAgudosNode.frequency.value = 3000; musicTiltAgudosNode.gain.value = 0;
  // El barro de 250 Hz (2026-10-24, goa: la música cargaba esa octava 3-4 dB sobre las referencias); 0 dB salvo quien la pida.
  const musicTiltBarroNode = audioCtx.createBiquadFilter();
  musicTiltBarroNode.type = "peaking"; musicTiltBarroNode.frequency.value = 250; musicTiltBarroNode.Q.value = 1.6; musicTiltBarroNode.gain.value = 0;   // con Q 1 se comía los 125 Hz
  // LA PRESENCIA A 2 kHz (2026-10-26, asiandub contra seis referencias de dub asiático): la octava de 2 kHz iba 4-7 dB corta
  // en todas las caras, con 500-1000 Hz ya por encima — el pico ancho de 900 no puede subirla sin empeorar los medios.
  const musicTiltPresenciaNode = audioCtx.createBiquadFilter();
  musicTiltPresenciaNode.type = "peaking"; musicTiltPresenciaNode.frequency.value = 2000; musicTiltPresenciaNode.Q.value = 1.4; musicTiltPresenciaNode.gain.value = 0;
  window.musicTiltNodes = { medios: musicTiltMediosNode, agudos: musicTiltAgudosNode, barro: musicTiltBarroNode, presencia: musicTiltPresenciaNode };
  musicBusLimiterNode.connect(musicTiltBarroNode);
  musicTiltBarroNode.connect(musicTiltMediosNode);
  musicTiltMediosNode.connect(musicTiltPresenciaNode);
  musicTiltPresenciaNode.connect(musicTiltAgudosNode);
  musicTiltAgudosNode.connect(musicBusPostGainNode);
  musicBusPostGainNode.connect(masterBus);
  // Por getBusPlaybackMultiplier (no busLevels directo) para que el loudnessComp por
  // género se aplique también aquí (init de buses), no solo vía updateBusRouting.
  drumsBus.gain.value = getBusPlaybackMultiplier("drums");
  musicBus.gain.value = getBusPlaybackMultiplier("music");

  // Exponer buses para módulos externos (ProfessionalSystems, VocalChops, etc.)
  window.masterBus = masterBus;
  window.musicBus = musicBus;
  window.drumsBus = drumsBus;

  const highpass = audioCtx.createBiquadFilter();
  highpass.type = "highpass";
  // En MÓVIL filtramos el sub-grave (~90Hz): el altavoz pequeño NO puede reproducir
  // 30-80Hz y distorsiona el cono al intentarlo ("saturado" que no baja con el volumen).
  // En desktop solo se quita el DC (20Hz). Afinable con ?hpf=N (90 def móvil, 20 = sin
  // filtro para comparar). Expuesto para la palanca de URL.
  const mobileHpfOverride = (typeof window !== "undefined" && typeof window.__mobileHpf === "number" && isFinite(window.__mobileHpf)) ? window.__mobileHpf : 90;
  // SUBSÓNICO DE ESCRITORIO PARA EL A/B (2026-10-04, "graves sucios" en gabber/hardtechno/industrial):
  // medido con oido:tanda, hardtechno lleva el 71 % de su energía en 20-40 Hz y gabber/industrial el 41 %,
  // que ningún casco ni altavoz pequeño reproduce y que empuja toda la cadena. window.SUBSONICO_HZ sube
  // este filtro en escritorio; sin él, 20 Hz como siempre.
  const subsonicoPedido = Number(window.SUBSONICO_HZ);
  const subsonicoEscritorio = Number.isFinite(subsonicoPedido) ? Math.max(20, Math.min(60, subsonicoPedido)) : 20;
  highpass.frequency.value = IS_MOBILE_DEVICE ? mobileHpfOverride : subsonicoEscritorio;
  window.masterHighpassNode = highpass;

  driveNode = audioCtx.createWaveShaper();
  aplicarOversampleSaturador(driveNode);
  setDrive(Number(document.getElementById("drive")?.value ?? 8));
  masterEqLowNode = audioCtx.createBiquadFilter();
  masterEqLowNode.type = "lowshelf";
  masterEqLowNode.frequency.value = 120;
  masterEqMidNode = audioCtx.createBiquadFilter();
  masterEqMidNode.type = "peaking";
  masterEqMidNode.frequency.value = 1200;
  masterEqMidNode.Q.value = 0.8;
  masterEqHighNode = audioCtx.createBiquadFilter();
  masterEqHighNode.type = "highshelf";
  masterEqHighNode.frequency.value = 7600;

  // AIRE/EXCITER de máster: highshelf SUAVE y SIEMPRE presente (no depende del EQ
  // master, que solo se conecta si el usuario lo activa). A 13 kHz añade el "brillo/
  // sheen" de una producción profesional sin tocar la energía media. Mono-consciente:
  // en móvil se modera (+1.4 dB) para no agudizar de más el altavoz pequeño; en
  // desktop +2.6 dB. Se inserta en reconnectMasterToneChain, antes del fuzz.
  masterAirNode = audioCtx.createBiquadFilter();
  masterAirNode.type = "highshelf";
  masterAirNode.frequency.value = 13000;
  masterAirNode.gain.value = IS_MOBILE_DEVICE ? 1.4 : 2.6;
  window.masterAirNode = masterAirNode;

  // PRESENCIA de máster (claridad): la inteligibilidad vive en 3-6 kHz y la mezcla
  // medía ~43 dB de caída ahí ("no suena muy claro en general"). OJO colocación: un
  // EQ ANTES del fuzz/compresores se RE-APLANA (medido: ±12 dB del shelf pre-fuzz
  // movían <1 dB la salida) → va POST masterCeilingCompressor (el masterLimiter de
  // después es solo ganancia), donde el cambio espectral SOBREVIVE; masterSafetyClip
  // sigue protegiendo aguas abajo. Ajuste vivo: window.masterPresenceNode.gain.value.
  masterPresenceNode = audioCtx.createBiquadFilter();
  masterPresenceNode.type = "highshelf";
  masterPresenceNode.frequency.value = 3800;
  masterPresenceNode.gain.value = updateMasterPostToneShaping.presenciaBaseDelMasterDb();
  window.masterPresenceNode = masterPresenceNode;

  delayNode = audioCtx.createDelay(0.45);
  delayNode.delayTime.value = 0.24;

  const delayFeedback = audioCtx.createGain();
  delayFeedback.gain.value = 0.28;
  delayWet = audioCtx.createGain();
  delayWet.gain.value = Number(document.getElementById("delayMix")?.value ?? 0.18);

  outputBus = audioCtx.createGain();
  outputBus.gain.value = 1;
  masterCompressor = audioCtx.createDynamicsCompressor();
  // Makeup gain post-compresor para compensar la pérdida de loudness de la compresión
  masterCompMakeup = audioCtx.createGain();
  masterCompMakeup.gain.value = 1;
  window.masterCompMakeup = masterCompMakeup;

  // Soft clipper para calidez - oversample 2x para menor latencia
  masterSoftClipper = audioCtx.createWaveShaper();
  masterSoftClipper.curve = makeMasterSoftClipCurve();
  masterSoftClipper.oversample = "2x";  // Reducido de 4x para menor latencia
  // Ceiling compressor - muy transparente, solo para protección final
  masterCeilingCompressor = audioCtx.createDynamicsCompressor();
  masterCeilingCompressor.knee.value = 6;   // Transición más suave
  masterCeilingCompressor.ratio.value = 10; // Menos agresivo
  masterCeilingCompressor.attack.value = 0.002;  // Un poco más lento
  masterCeilingCompressor.release.value = 0.08;  // Release más musical

  masterLimiter = audioCtx.createGain();
  masterSafetyTrim = audioCtx.createGain();
  masterSafetyTrim.gain.value = 1;
  masterFuzzNode = audioCtx.createWaveShaper();
  aplicarOversampleSaturador(masterFuzzNode);
  masterPostFuzzLowpassNode = audioCtx.createBiquadFilter();
  masterPostFuzzLowpassNode.type = "lowpass";
  masterPostFuzzPresenceNode = audioCtx.createBiquadFilter();
  masterPostFuzzPresenceNode.type = "peaking";
  masterPostFuzzPresenceNode.frequency.value = 3450;
  masterPostFuzzPresenceNode.Q.value = 1.05;
  masterPostFuzzPresenceNode.gain.value = 0;
  masterPostFuzzSubTightNode = audioCtx.createBiquadFilter();
  masterPostFuzzSubTightNode.type = "highpass";
  masterPostFuzzSubTightNode.frequency.value = 24;
  masterPostFuzzSubTightNode.Q.value = qEnDecibelios(0.65);
  masterOutputGain = audioCtx.createGain();
  // Expuesto para el auditor audible: es el punto POST-limiter/mastering (lo que
  // de verdad sale por los altavoces); medir clipping en masterBus (pre-cadena,
  // float interno >1.0 legal) daba falsos positivos masivos.
  window.masterOutputGain = masterOutputGain;
  // RED DE SEGURIDAD ANTI-SATURACIÓN (brick-wall): GARANTIZA que el máster nunca
  // supera el techo (~0.985) en NINGÚN género, pase lo que pase aguas arriba
  // (masterLimiter/masterSafetyTrim son meras ganancias, no limitan). Transparente
  // por debajo del knee; por encima asíntota al techo (no puede clippear). Va justo
  // ANTES de masterOutputGain → protege altavoces, grabación y medidor a la vez.
  // Permite "empujar loudness" sin pasarse. Desactivable: window.MASTER_SAFETY_CEILING.
  masterSafetyClip = audioCtx.createWaveShaper();
  masterSafetyClip.curve = makeMasterSafetyCurve(
    Number.isFinite(window.MASTER_SAFETY_CEILING) ? window.MASTER_SAFETY_CEILING : 0.985, 0.12);
  // oversample "none": con "2x" el filtrado de sobremuestreo mete overshoot (~0.03)
  // por encima del techo de la curva → rompía la GARANTÍA. Sin oversample, la salida
  // es ≤ máximo de la curva (0.962) sí o sí. El aliasing solo aparece en sobrecargas
  // extremas (donde el audio ya está saturando aguas arriba) → trade-off correcto
  // para una RED DE SEGURIDAD: garantizar el techo > pureza espectral en el clip.
  masterSafetyClip.oversample = "none";
  window.masterSafetyClip = masterSafetyClip;
  masterOutputSplit = audioCtx.createChannelSplitter(2);
  masterToLGain = audioCtx.createGain();
  masterToRGain = audioCtx.createGain();
  cueToLGain = audioCtx.createGain();
  cueToRGain = audioCtx.createGain();
  finalOutputMerger = audioCtx.createChannelMerger(2);
  cueBus = audioCtx.createGain();
  cueGain = audioCtx.createGain();
  masterStereoOutGain = audioCtx.createGain();
  masterMonoOutGain = audioCtx.createGain();
  masterMonoSplit = audioCtx.createChannelSplitter(2);
  masterMonoSum = audioCtx.createGain();
  masterMonoMerge = audioCtx.createChannelMerger(2);
  setMasterCompression(state.masterComp);
  setMasterCeiling(state.masterCeiling);
  setMasterFuzz(state.masterFuzz);
  setMasterEqBands(state.masterEqLow, state.masterEqMid, state.masterEqHigh);
  setMasterEqEnabled(state.masterEqEnabled);
  applyAutoDjSoftClipSettings();
  updateMasterPostToneShaping();
  if (isPanelPopoutWindow()) {
    // Popout windows are monitor/control surfaces: keep them silent to avoid layered audio.
    masterOutputGain.gain.value = 0;
    cueGain.gain.value = 0;
  }

  mediaDestination = audioCtx.createMediaStreamDestination();

  masterBus.connect(highpass);
  // AISLADOR DE TRES BANDAS (2026-10-13, ruletas Graves/Medios/Agudos del mando): el gesto que más usa
  // un DJ, quitar los graves de TODA la mezcla y meterlos de golpe en el drop. Va justo detrás del paso
  // alto, ANTES del reparto del sub (el sub limpio se salta el EQ del máster: un aislador ahí no quitaría
  // el bombo) y de donde vuelven los efectos del mando. A 0 dB un shelf y un peaking son la identidad
  // exacta (b = a): sin mando no cambia ni una muestra. Su único escritor es mando-desvio.js, que SUMA
  // sobre las ganancias (dB). Insertado SIEMPRE, como el duck y el barrido: recablear en vivo rompe cosas.
  const aisladorGraves = audioCtx.createBiquadFilter();
  aisladorGraves.type = "lowshelf";
  aisladorGraves.frequency.value = 250;
  aisladorGraves.gain.value = 0;
  const aisladorMedios = audioCtx.createBiquadFilter();
  aisladorMedios.type = "peaking";
  aisladorMedios.frequency.value = 1000;
  aisladorMedios.Q.value = 0.7;
  aisladorMedios.gain.value = 0;
  const aisladorAgudos = audioCtx.createBiquadFilter();
  aisladorAgudos.type = "highshelf";
  aisladorAgudos.frequency.value = 3500;
  aisladorAgudos.gain.value = 0;
  highpass.connect(aisladorGraves);
  aisladorGraves.connect(aisladorMedios);
  aisladorMedios.connect(aisladorAgudos);
  window.AisladorDelMaster = { graves: aisladorGraves, medios: aisladorMedios, agudos: aisladorAgudos };
  // ── SACAR EL SUB DE LA DISTORSIÓN — MEDIDO, Y APAGADO POR DEFECTO ────────────────────
  // El síntoma, en palabras del usuario: "cuando el grave entra a saco lo demás se
  // distorsiona… el grave suena bien pero lo demás se enturbia". Medido con la cadena
  // aislada (`npm run eval:subsplit`, sub 55 Hz + tono 1 kHz):
  //     cadena actual  → 78 % de intermodulación en el tono medio (108 % con drive 16),
  //                      y el medio CAE 7 dB en cuanto entra el grave. Eso es "tapa todo".
  //     con reparto    → 2 %.
  //
  // DOS DESPLIEGUES FALLIDOS ANTES DE ESTE, los dos por no medir lo que tocaba:
  //   v1, crossover de 2º orden: las ramas se CANCELABAN en el cruce (−240 dB a 110 Hz).
  //       Hoy lo vigila `npm run check:crossover` (recuperado el 11-01).
  //   v2, Linkwitz-Riley con la rama limpia a ganancia 1: la fase ya era plana, pero el sub
  //       salió +8,8 dB. En la cadena de siempre el grave pasa por el drive y el fuzz, que
  //       COMPRIMEN sus picos; al saltarse esa compresión, sube. Medida la ganancia que lo
  //       deja donde estaba: 0,35, y es estable con drive 4/8/16 (±1 dB).
  //
  // POR QUÉ ESTUVO APAGADO hasta el 09-08: al dejar de aplastarse contra el grave, los medios
  // suben entre 4,8 y 9,4 dB según el drive. Es lo correcto acústicamente, pero mueve el
  // balance de una mezcla calibrada a oído durante meses, y eso lo decide el oído, no yo.
  // Para probarlo: afinar: MASTER_SUB_LIMPIO_HZ (cruce),
  // MASTER_SUB_LIMPIO_GAIN (dosis de la rama limpia, 0,35 = grave donde está hoy).
  // ENCENDIDO POR DEFECTO (2026-09-08, oído del usuario tras el A/B: "sale más limpio").
  // Medido en la misma tanda (house/techno/rock × 3): sin compensar salía +3 LU más alto y
  // con 1,5 dB menos de cresta, porque los medios dejan de aplastarse contra el grave y el
  // limitador trabaja más. Por eso entra con un trim de −3 dB ANTES del reparto, para que
  // el nivel y la cresta queden donde estaban y lo que cambie sea la limpieza, no el
  // volumen. Knob: MASTER_SUB_LIMPIO_TRIM_DB.
  const trimDb = Number.isFinite(Number(window.MASTER_SUB_LIMPIO_TRIM_DB)) ? Number(window.MASTER_SUB_LIMPIO_TRIM_DB) : -3;
    const trimSubLimpio = audioCtx.createGain();
    trimSubLimpio.gain.value = Math.pow(10, Math.max(-12, Math.min(6, trimDb)) / 20);
    aisladorAgudos.connect(trimSubLimpio);
    window.masterSubLimpioTrim = trimSubLimpio;
    const hzCruce = Math.max(60, Math.min(200,
      Number.isFinite(Number(window.MASTER_SUB_LIMPIO_HZ)) ? Number(window.MASTER_SUB_LIMPIO_HZ) : 110));
    const dosisSub = Math.max(0, Math.min(1.5,
      Number.isFinite(Number(window.MASTER_SUB_LIMPIO_GAIN)) ? Number(window.MASTER_SUB_LIMPIO_GAIN) : 0.35));
    // Linkwitz-Riley 4: dos Butterworth por rama. En el cruce cada una cae 6 dB y llegan EN
    // FASE, así que la suma es plana (±0,00 dB, verificado por check:crossover).
    // OJO: en lowpass/highpass, BiquadFilterNode.Q va en DECIBELIOS (especificación de Web Audio; en
    // peaking y bandpass es lineal). Con Q.value = 0,707 cada etapa era una Q lineal de 1,085: la suma
    // daba +7,43 dB a 110 Hz (medido en Chrome), no plana. Butterworth son 20·log10(1/√2) = −3,01.
    const Q_BUTTERWORTH_EN_DB = 20 * Math.log10(Math.SQRT1_2);
    // Las dosis por género se calibraron sobre esa joroba: la rama de graves daba +2,2 dB a 55 Hz y ahora −0,5. Un
    // reajuste único, no la tabla, conserva la relación entre géneros. Medido (rock, reggae, house; s7, 30 s, offline):
    // la octava de 63 Hz, que perdía −5,8/−4,5/−2,3, queda en −1,1/−0,2/+1,6. Lo que sigue más bajo en 125-250 Hz es
    // la joroba retirada, y es a propósito.
    const REAJUSTE_RAMA_SUB_DB = 4;
    const filtroLR = (tipo) => {
      const f = audioCtx.createBiquadFilter();
      f.type = tipo; f.frequency.value = hzCruce; f.Q.value = Q_BUTTERWORTH_EN_DB;
      return f;
    };
    const agudos1 = filtroLR("highpass"); const agudos2 = filtroLR("highpass");
    const sub1 = filtroLR("lowpass"); const sub2 = filtroLR("lowpass");
    const subLimpio = audioCtx.createGain();
    subLimpio.gain.value = dosisSub;
    trimSubLimpio.connect(agudos1); agudos1.connect(agudos2); agudos2.connect(driveNode);
    const reajusteSub = audioCtx.createGain();
    reajusteSub.gain.value = Math.pow(10, REAJUSTE_RAMA_SUB_DB / 20);
    trimSubLimpio.connect(sub1); sub1.connect(sub2); sub2.connect(reajusteSub); reajusteSub.connect(RamaSubLimpio.retardo(audioCtx)).connect(subLimpio);
    subLimpio.connect(outputBus);
    window.masterSubLimpioGain = subLimpio;
  reconnectMasterToneChain();
  masterFuzzNode.connect(masterPostFuzzLowpassNode);
  masterPostFuzzLowpassNode.connect(masterPostFuzzPresenceNode);
  masterPostFuzzPresenceNode.connect(masterPostFuzzSubTightNode);
  masterPostFuzzSubTightNode.connect(outputBus);
  masterPostFuzzSubTightNode.connect(delayNode);
  delayNode.connect(delayFeedback);
  delayFeedback.connect(delayNode);
  delayNode.connect(delayWet);
  // El eco del máster pasa por una puerta que en techno/trance/edm se cierra (src/audio/eco-de-club.js).
  if (!(window.EcoDeClub && window.EcoDeClub.cablearMaster(audioCtx, delayWet, outputBus))) delayWet.connect(outputBus);

  outputBus.connect(masterCompressor);
  masterCompressor.connect(masterCompMakeup);
  masterCompMakeup.connect(masterSoftClipper);
  masterSoftClipper.connect(masterCeilingCompressor);
  // La campana del barro (src/audio/barro-del-master.js) va entre el techo y la presencia: en techno baja 200 Hz.
  if (!(window.BarroDelMaster && window.BarroDelMaster.cablear(audioCtx, masterCeilingCompressor, masterPresenceNode))) masterCeilingCompressor.connect(masterPresenceNode);
  // El limitador con anticipación (src/audio/limitador-de-master.js) va donde masterLimiter era solo una ganancia.
  if (!(window.LimitadorDeMaster && window.LimitadorDeMaster.cablear(audioCtx, masterPresenceNode, masterLimiter))) masterPresenceNode.connect(masterLimiter);
  masterLimiter.connect(masterSafetyTrim);
  // VOLUMEN DEL USUARIO, POST-LIMITADOR: cambia el NIVEL, nunca el carácter. En el
  // render OFFLINE de la radio se queda en 1.0 (su volumen se aplica en reproducción,
  // RadioEstado.masterGain) — sin esto el slider actuaba dos veces y una de ellas
  // horneada en el PCM. El safety-clip queda aguas abajo.
  const nodoVolumenUsuario = audioCtx.createGain();
  const esGrafoOffline = (typeof OfflineAudioContext !== 'undefined' && audioCtx instanceof OfflineAudioContext);
  nodoVolumenUsuario.gain.value = (esGrafoOffline)
    ? 1
    // Hasta el nominal: lo que pase de 1 empuja el makeup del máster (applyMasterUserVolume).
    : Math.max(0, Math.min(1, Number(document.getElementById("masterVol")?.value ?? state.masterVol ?? 1)));
  window.masterUserVolGain = nodoVolumenUsuario;
  masterSafetyTrim.connect(nodoVolumenUsuario);
  nodoVolumenUsuario.connect(masterStereoOutGain);
  nodoVolumenUsuario.connect(masterMonoSplit);
  masterMonoSplit.connect(masterMonoSum, 0);
  masterMonoSplit.connect(masterMonoSum, 1);
  masterMonoSum.gain.value = 0.5;
  masterMonoSum.connect(masterMonoMerge, 0, 0);
  masterMonoSum.connect(masterMonoMerge, 0, 1);
  masterMonoMerge.connect(masterMonoOutGain);
  masterStereoOutGain.connect(masterSafetyClip);
  masterMonoOutGain.connect(masterSafetyClip);
  masterSafetyClip.connect(masterOutputGain);
  setMonoCheck(state.masterMonoCheck);
  masterOutputGain.connect(masterOutputSplit);
  masterOutputSplit.connect(masterToLGain, 0);
  masterOutputSplit.connect(masterToRGain, 1);
  masterToLGain.connect(finalOutputMerger, 0, 0);
  masterToRGain.connect(finalOutputMerger, 0, 1);
  cueBus.connect(cueGain);
  cueGain.connect(cueToLGain);
  cueGain.connect(cueToRGain);
  cueToLGain.connect(finalOutputMerger, 0, 0);
  cueToRGain.connect(finalOutputMerger, 0, 1);
  // MONITOR DIRECTO: último nodo antes de los altavoces. El modo coche
  // (background-playback.js) lo silencia cuando la salida pasa al <audio> de
  // MediaSession — el grafo sigue conectado a destination para conservar el
  // reloj de render, pero sin doble audio (eco/flanging por latencia dispar).
  window.directMonitorGain = audioCtx.createGain();
  finalOutputMerger.connect(window.directMonitorGain);
  // Por la salida que elija el oyente, y por una segunda a la vez si quiere (salidas-de-audio.js).
  if (window.SalidasDeAudio) window.SalidasDeAudio.engancharSalida(audioCtx, window.directMonitorGain);
  else window.directMonitorGain.connect(audioCtx.destination);
  masterOutputGain.connect(mediaDestination);
  meterAnalyser = audioCtx.createAnalyser();
  // fftSize muy reducido en móvil para mejor rendimiento (512 vs 2048)
  const meterFftSize = IS_MOBILE_DEVICE ? 512 : 2048;
  meterAnalyser.fftSize = meterFftSize;
  meterAnalyser.smoothingTimeConstant = 0.82;
  meterArray = new Float32Array(meterAnalyser.fftSize);
  masterOutputGain.connect(meterAnalyser);
  meterCorrelationSplitter = audioCtx.createChannelSplitter(2);
  meterCorrelationAnalyserL = audioCtx.createAnalyser();
  meterCorrelationAnalyserR = audioCtx.createAnalyser();
  meterCorrelationAnalyserL.fftSize = meterFftSize;
  meterCorrelationAnalyserR.fftSize = meterFftSize;
  meterCorrelationAnalyserL.smoothingTimeConstant = 0.75;
  meterCorrelationAnalyserR.smoothingTimeConstant = 0.75;
  meterCorrelationArrayL = new Float32Array(meterCorrelationAnalyserL.fftSize);
  meterCorrelationArrayR = new Float32Array(meterCorrelationAnalyserR.fftSize);
  masterOutputGain.connect(meterCorrelationSplitter);
  meterCorrelationSplitter.connect(meterCorrelationAnalyserL, 0);
  meterCorrelationSplitter.connect(meterCorrelationAnalyserR, 1);
  // CORRELACIÓN SIN GRAVES (2026-10-17, PLAN-DIEZ F2.5). La correlación de banda ancha la mandan el bombo y el
  // sub, que son mono A PROPÓSITO: techno, hardtechno, gabber y reggaeton daban 1,00 en la ronda nocturna aunque
  // charles, palmas y acordes vayan a los lados. Un segundo par de analizadores tras un paso alto de 150 Hz mide
  // la anchura de lo que de verdad puede ser ancho (medios y agudos); es la cifra que hay que comparar con un
  // disco. Vive en meterStatsCache (no es un global nuevo); lo lee getMasterMeterStats → correlacionSinGraves.
  if (!IS_MOBILE_DEVICE) {
    const pasoAltoSinGraves = audioCtx.createBiquadFilter();
    pasoAltoSinGraves.type = 'highpass'; pasoAltoSinGraves.frequency.value = 150; pasoAltoSinGraves.Q.value = qEnDecibelios(Math.SQRT1_2);
    const divisorSinGraves = audioCtx.createChannelSplitter(2);
    const analizadorSinGravesL = audioCtx.createAnalyser(); const analizadorSinGravesR = audioCtx.createAnalyser();
    analizadorSinGravesL.fftSize = meterFftSize; analizadorSinGravesR.fftSize = meterFftSize;
    analizadorSinGravesL.smoothingTimeConstant = 0.75; analizadorSinGravesR.smoothingTimeConstant = 0.75;
    masterOutputGain.connect(pasoAltoSinGraves); pasoAltoSinGraves.connect(divisorSinGraves);
    divisorSinGraves.connect(analizadorSinGravesL, 0); divisorSinGraves.connect(analizadorSinGravesR, 1);
    meterStatsCache.__sinGraves = {
      analizadorL: analizadorSinGravesL, analizadorR: analizadorSinGravesR,
      muestrasL: new Float32Array(meterFftSize), muestrasR: new Float32Array(meterFftSize),
    };
  }
  // LUFS DE VERDAD (2026-10-16, PLAN-DIEZ F1.1): BS.1770 completo en un worklet que ve todas
  // las muestras (calibrado contra ffmpeg ebur128: ±0,05 LU y ±0,05 dBTP a 48/32/24 kHz).
  // De momento SOLO MIDE: deja lufsMomentario/lufsCorto/lufsIntegrado/picoVerdaderoReal en
  // meterStatsCache. El lazo de volumen sigue con lufsApprox, que lee 1,9-4,2 dB por DEBAJO
  // del real según el género; pasarlo a este cambia el volumen de cada género (F1.2, con A/B).
  // NUNCA EN UN RENDER OFFLINE (2026-11-04, «en la radio del móvil, tras un rato, el sonido se va
  // degenerando hasta ser casi ruido»): la radio monta un grafo por trozo en su propio
  // OfflineAudioContext, y un contexto con un AudioWorklet cargado no lo libera Chrome nunca (el hilo del
  // worklet queda de raíz persistente). Cada trozo dejaba vivo su contexto entero —reverbs, nodos, buffers—:
  // medido en móvil simulado, 41 trozos = 41 contextos vivos y +23 MB/min tras recolectar. Un teléfono
  // acaba asfixiado y la escalera de calidad baja sola. Además nadie lee el LUFS de un trozo offline, y el
  // suyo pisaba en meterStatsCache el del directo, que sí lo leen el lazo de volumen y el automix.
  const grafoEnRenderOffline = typeof audioCtx.startRendering === 'function';
  if (typeof window.createLUFSWorklet === 'function' && !grafoEnRenderOffline) {
    // El vigía de fluidez puede apagarle el pico verdadero (×4) cuando el hilo de audio no llega.
    Promise.resolve(window.createLUFSWorklet(audioCtx, {
      fuente: masterOutputGain,
      conPicoVerdadero: !IS_MOBILE_DEVICE,
      alLeer: (lectura) => {
        meterStatsCache.lufsMomentario = lectura.momentaneo;
        meterStatsCache.lufsCorto = lectura.corto;
        meterStatsCache.lufsIntegrado = lectura.integrado;
        meterStatsCache.picoVerdaderoReal = lectura.picoVerdaderoDb;
        meterStatsCache.lufsMedidoEn = lectura.tiempo;
      },
    })).then((nodo) => { if (nodo && window.VigiaDeFluidez) window.VigiaDeFluidez.registrarMedidorLufs(nodo); })
      .catch((e) => window.RedDeFallos?.avisar(e, 'medidor LUFS para el vigía'));
  }
  updateCueRouting();
  startMasterMeteringLoop();

  // Inicializar drum synth worklet en móvil para mejor rendimiento
  if (USE_DRUM_SYNTH_WORKLET) {
    initDrumSynthWorklet().catch((e) => {
      console.debug('[Drums] Drum synth worklet no disponible:', e.message);
    });
  }
  // La voz de sinte en worklet (11-03): se carga por contexto; hasta que esté, la voz sigue nativa.
  if (window.VozEnWorklet) window.VozEnWorklet.cargar(audioCtx);

  channels = {};
  // Espejo runtime: muchos módulos de src/ leen window.channels. El almacén real es el
  // `let channels` de app.js (asignado arriba). El guardián lo cuenta como colisión
  // estructural (falso positivo documentado en baseline) — mismo espejo que siempre existió.
  window.channels = channels;
  fxDelayInput = audioCtx.createGain();
  fxDelayNode = audioCtx.createDelay(0.8);
  fxDelayFeedback = audioCtx.createGain();
  fxDelayWet = audioCtx.createGain();
  window.fxDelayWet = fxDelayWet;
  // Asas para la COLA DUB de production-fx (2026-09-01): el gesto soundsystem sube el
  // feedback al entrar en el break y lo devuelve — sin asa pública no había forma.
  window.fxDelayFeedback = fxDelayFeedback;
  window.fxDelayNode = fxDelayNode;
  returnDelayPdcNode = audioCtx.createDelay(0.15);
  fxReverbInput = audioCtx.createGain();
  fxReverbConvolver = audioCtx.createConvolver();
  fxReverbWet = audioCtx.createGain();
  window.fxReverbWet = fxReverbWet;
  returnReverbPdcNode = audioCtx.createDelay(0.15);

  fxDelayNode.delayTime.value = 0.28;
  fxDelayFeedback.gain.value = 0.32;
  fxDelayWet.gain.value = state.returnDelayLevel;
  // En móvil, usar reverb más corto para ahorrar memoria y CPU
  const reverbSeconds = IS_MOBILE_DEVICE ? 1.2 : 2.6;
  const reverbDecay = IS_MOBILE_DEVICE ? 1.8 : 2.2;
  // HONESTO: si la entrada del convolver se gatea (abajo), no pagar tampoco la
  // GENERACIÓN síncrona de su IR en pleno arranque (auditoría 07-15: el pico de t=0).
  if (window.HONEST_MOBILE_MODE !== true) {
    fxReverbConvolver.buffer = createImpulseResponse(audioCtx, reverbSeconds, reverbDecay);
  }
  fxReverbWet.gain.value = state.returnReverbLevel;

  fxDelayInput.connect(fxDelayNode);
  fxDelayNode.connect(fxDelayFeedback);
  // La vuelta del eco pasa por la cinta (eco-de-cinta.js, solo suena en el dub; en el resto va directa).
  if (window.EcoDeCinta) window.EcoDeCinta.conectarVuelta(fxDelayFeedback, fxDelayNode); else fxDelayFeedback.connect(fxDelayNode);
  fxDelayNode.connect(fxDelayWet);
  fxDelayWet.connect(returnDelayPdcNode);
  returnDelayPdcNode.connect(masterBus);
  // MODO MÓVIL HONESTO: NO alimentar la reverb de convolución global (ConvolverNode = FFT,
  // de lo más caro del grafo; procesa cada muestra mientras reciba señal). El disfraz de
  // escritorio la dejaba a plena calidad (IR 2.6 s) en el móvil real — culpable del ax alto.
  // Solo saltamos la ENTRADA; la señal seca no pasa por aquí → sin riesgo de silencio.
  if (window.HONEST_MOBILE_MODE !== true) fxReverbInput.connect(fxReverbConvolver);
  fxReverbConvolver.connect(fxReverbWet);
  // EL ARCO DE ESPACIO (2026-10-15, carta de la canción I4): un nodo PROPIO en serie con el retorno de reverb. El
  // retorno (fxReverbWet) lo escriben el ánimo, el usuario y el mando; el arco no les pisa el valor: multiplica
  // detrás. Vale 1 salvo en las canciones cuya idea es el arco (arco-de-espacio.js).
  const arcoDeEspacioNode = audioCtx.createGain();
  arcoDeEspacioNode.gain.value = 1;
  window.arcoDeEspacioNode = arcoDeEspacioNode;
  fxReverbWet.connect(arcoDeEspacioNode);
  arcoDeEspacioNode.connect(returnReverbPdcNode);
  returnReverbPdcNode.connect(masterBus);

  // SALA DE BATERÍA (cohesión de banda): el worklet de drums sale 100% SECO a drumsBus,
  // en otra "sala" que el resto de la banda (los instrumentos sí tienen cola de reverb).
  // Un envío modesto a una reverb propia (misma IR generadora) mete la batería en un
  // espacio común → suena a banda tocando en la misma sala, no a pistas aisladas.
  // ADITIVO: send paralelo desde drumsBus, no toca ninguna cadena existente (sin riesgo
  // de feedback ni de pasar la batería por el procesado de instrumento). Su salida va
  // directa a masterBus, igual que el resto de returns. Ajuste en vivo: window.DRUM_ROOM_SEND
  // (0 = seco como antes; def 0.08, sutil). Validar a oído por género.
  const drumRoomConvolver = audioCtx.createConvolver();
  if (window.HONEST_MOBILE_MODE !== true) {
    // SIN LA COLA QUE NADIE OYE (2026-12-22, los cortes al mezclar). Censo del grafo vivo en reggae: esta sala sale con
    // un pico de −47 dBFS y su convolver es de lo más caro del grafo fijo de las bandas (un convolver cuesta en proporción
    // a lo que dura su impulso: medido aislado, 2,6 s en estéreo ≈ 5 puntos de un núcleo del hilo de audio; 1,35 s ≈ 2,8).
    // El impulso se corta donde cae 40 dB bajo su arranque (1,59 de 2,6 s): lo que se quita queda por debajo de −87 dBFS.
    drumRoomConvolver.buffer = createImpulseResponse(audioCtx, reverbSeconds, reverbDecay, { sinColaBajoDb: -40 });
  }
  conectarOverheads(audioCtx, drumsBus, drumsBusPreGainNode);
  const drumRoomSend = audioCtx.createGain();
  // 0,08 → 0,2 (2026-09-08): con normalize la sala devolvía −7,4 dB a envío 1, así que a
  // 0,08 iba −29 dB del seco, inaudible. A 0,2 queda a −21: una sala de fondo, no un eco.
  drumRoomSend.gain.value = Number.isFinite(Number(window.DRUM_ROOM_SEND)) ? Number(window.DRUM_ROOM_SEND) : 0.2;
  window.drumRoomSend = drumRoomSend;
  // MODO MÓVIL HONESTO: NO enviar la batería a la sala por convolución. Es el ConvolverNode
  // que MÁS ahoga en géneros densos (techno/industrial): la batería nunca calla → FFT cada
  // muestra, todo el tiempo. El disfraz de escritorio lo dejaba con IR 2.6 s. Culpable nº1
  // del ax:445 con lt:0. La batería sigue sonando SECA en masterBus → sin silencio.
  if (window.HONEST_MOBILE_MODE !== true) drumsBus.connect(drumRoomSend);
  // Puerta unitaria delante del impulso de ruido: el plate de house (plate-de-house.js) se cuelga al lado y se
  // funden por género. Con el plate apagado la puerta vale 1 y la ruta es la de siempre.
  const puertaDelRuidoDeLaSala = audioCtx.createGain();
  drumRoomSend.connect(puertaDelRuidoDeLaSala);
  puertaDelRuidoDeLaSala.connect(drumRoomConvolver);
  // El convolver normaliza por el valor eficaz del impulso a lo largo de TODA su duración: con la misma energía en menos
  // muestras, la sala recortada saldría ~2 dB más baja. Se devuelve aquí, detrás, porque el envío lo escriben otros.
  const nivelDeLaSalaRecortada = audioCtx.createGain();
  const impulsoDeLaSala = drumRoomConvolver.buffer;
  nivelDeLaSalaRecortada.gain.value = impulsoDeLaSala ? Math.sqrt(Math.floor(audioCtx.sampleRate * reverbSeconds) / impulsoDeLaSala.length) : 1;
  drumRoomConvolver.connect(nivelDeLaSalaRecortada);
  nivelDeLaSalaRecortada.connect(masterBus);
  window.PlateDeHouse?.cablear(audioCtx, drumRoomSend, puertaDelRuidoDeLaSala, masterBus);

  TRACKS.forEach((name) => {
    const sendCfg = state.channelSends[name] || DEFAULT_CHANNEL_SENDS[name];
    const insertCfg = state.channelInserts[name] || DEFAULT_CHANNEL_INSERTS[name];
    const latencyMs = Math.max(0, Math.min(120, Number(state.channelLatencyMs[name] ?? 0)));
    const input = audioCtx.createGain();
    const gain = audioCtx.createGain();
    const sidechainGain = audioCtx.createGain();
    const insertDryGain = audioCtx.createGain();
    const insertWetGain = audioCtx.createGain();
    const insertDriveNode = audioCtx.createWaveShaper();
    // ANTI-ALIASING (07-29, oído: "cuando los agudos suben mucho, causan como un ruido
    // gris"). Un waveshaper sin oversample dobla hacia abajo todo armónico que supere
    // Nyquist, y eso no suena a distorsión sino a RUIDO SIN TONO — gris, exactamente. El
    // efecto crece con la frecuencia de la nota, por eso solo se notaba en los agudos.
    // Es un nodo POR CANAL y permanente (14 en total, no por nota), así que 4x no pesa.
    // El shaper por voz de trigger-one-shot ya hacía esto (2x, y 4x en bajos graves); a la
    // cadena de inserción se le pasó.
    // 2x, NO 4x (corregido en caliente el 07-29: "al rato microparones y congelamiento
    // total del sonido"). Este nodo es POR CANAL —14 en total— y el oversample multiplica
    // el coste de proceso: a 4x eran 14 waveshapers costando como 56, permanentes y en el
    // hilo de AUDIO. Ahogaba el hilo y el contexto acababa congelándose.
    // 2x quita la mayor parte del aliasing (el ruido gris) por la mitad de coste, y es lo
    // mismo que usa el shaper por voz para los leads. El 4x se reserva para donde hay UN
    // solo nodo o el render es offline. Lección: medir el coste antes de subir calidad en
    // algo que se instancia por canal.
    // Revertible a oído (2026-07-29): quitar el aliasing limpia el "ruido gris" de los
    // agudos, pero ese ruido también aportaba PRESENCIA, y el oversample cuesta CPU. Es
    // uno de los pocos cambios recientes que afecta por igual a TODOS los géneros, así que
    // entra en la bisección de "suena más pobre en todos".
    // Con ?knob=ANTIALIAS_INSERCION=false o ?antes=1.
    insertDriveNode.oversample = "2x";
    const insertTiltNode = audioCtx.createBiquadFilter();
    const insertLowcutNode = audioCtx.createBiquadFilter();
    const insertMix = audioCtx.createGain();
    const pan = audioCtx.createStereoPanner();
    // PAN DE REPOSO POR CANAL (2026-09-08): mismo hallazgo que el corte de reposo — el slider
    // de la UI no llega al nodo en el AutoDJ y todo nacía en el centro. Charles a un lado y
    // clap al otro, como en el kit real (ver PAN_KIT_REAL en real-drum-samples). La UI, si
    // existe, sigue mandando después.
    const PAN_REPOSO_DEF = { kick: 0, bass: 0, snare: 0, hihat: 0.3, clap: -0.2 };
    pan.pan.value = Number.isFinite(Number(PAN_REPOSO_DEF[name])) ? Number(PAN_REPOSO_DEF[name]) : 0;
    const cueSendGain = audioCtx.createGain();
    const pdcDelay = audioCtx.createDelay(0.15);
    const filter = audioCtx.createBiquadFilter();
    const preDelaySend = audioCtx.createGain();
    const preReverbSend = audioCtx.createGain();
    const postDelaySend = audioCtx.createGain();
    const postReverbSend = audioCtx.createGain();
    filter.type = "lowpass";
    // CORTE DE REPOSO POR PISTA, NO 8 kHz PARA TODOS (2026-09-08, medido con eval:render
    // publicando `cortesHz`: kick/snare/hihat/clap a 8000 en los 3 géneros × 3 pasadas,
    // knobs aparte). El slider de index.html, los presets de estilo y los perfiles de tono
    // dicen otra cosa, pero en el AutoDJ ese valor no llegaba al nodo: se quedaba en el
    // 8000 que se escribía aquí. Con 12 dB/oct, un charles cortado a 8 kHz va −21 dB a
    // 16 kHz: ahí vive el "aire" que la mezcla no tenía y que el shelf del máster no puede
    // devolver. La UI, si existe, sigue mandando después (syncChannelUiToAudio).
    const CORTE_REPOSO_HZ = { kick: 8000, bass: 8000, snare: 12000, clap: 12000, hihat: 16000 };
    filter.frequency.value = CORTE_REPOSO_HZ[name] || 8000;
    // Butterworth, no el 1 de fábrica: con Q=1 el lowpass de cada canal REALZA +1,2 dB justo
    // en su corte (medido: 8 kHz en kick, 10 en charles) antes de caer — un pico de aspereza
    // en la zona que más fatiga, en TODOS los canales, siempre. La Q de un lowpass va en dB
    // (Web Audio): 0,707 a secas dejaba +1,63 dB a 5,6 kHz; −3,01 dB es el Butterworth de verdad.
    filter.Q.value = 20 * Math.log10(Math.SQRT1_2);
    gain.gain.value = 1.0;  // FIX: Aumentado de 0.75 para mejor presencia
    sidechainGain.gain.value = 1;
    insertTiltNode.type = "highshelf";
    insertTiltNode.frequency.value = 2800;
    insertTiltNode.gain.value = 0;
    insertLowcutNode.type = "highpass";
    insertLowcutNode.frequency.value = 20;

    input.connect(gain);
    gain.connect(sidechainGain);
    sidechainGain.connect(insertDryGain);
    sidechainGain.connect(insertDriveNode);
    insertDriveNode.connect(insertTiltNode);
    insertTiltNode.connect(insertLowcutNode);
    insertLowcutNode.connect(insertWetGain);
    insertDryGain.connect(insertMix);
    insertWetGain.connect(insertMix);
    insertMix.connect(filter);
    filter.connect(pan);
    // Bus por PATRÓN+HEURÍSTICA (auditoría 2026-07-08): el bare TRACK_BUS_MAP
    // (app-constants) solo tiene 5 claves exactas (kick/snare/hihat/clap/bass) —
    // cualquier canal melódico (pad/lead/keys/chords/arp…) daba undefined y el
    // fallback lo MISRUTEABA al bus de DRUMS (compresión/gain-staging de
    // percusión). ChannelMixer.getTrackBus usa el mapa rico de 25 patrones +
    // heurística drum-like, igual que channel-controls.
    const busName = (window.ChannelMixer && typeof window.ChannelMixer.getTrackBus === "function")
      ? window.ChannelMixer.getTrackBus(name)
      : (TRACK_BUS_MAP[name] || "drums");
    // El doble de Haas del acompañamiento (src/audio/estereo-por-fuente.js) va entre el paneo y el bus; las anclas, directas.
    if (!(window.EstereoPorFuente && window.EstereoPorFuente.cablear(audioCtx, name, pan, pdcDelay))) pan.connect(pdcDelay);
    pdcDelay.connect(busName === "music" ? musicBus : drumsBus);
    pan.connect(cueSendGain);
    cueSendGain.connect(cueBus);
    input.connect(preDelaySend);
    input.connect(preReverbSend);
    pan.connect(postDelaySend);
    pan.connect(postReverbSend);
    preDelaySend.connect(fxDelayInput);
    postDelaySend.connect(fxDelayInput);
    preReverbSend.connect(fxReverbInput);
    postReverbSend.connect(fxReverbInput);

    preDelaySend.gain.value = sendCfg.delayPre ? sendCfg.delay : 0;
    postDelaySend.gain.value = sendCfg.delayPre ? 0 : sendCfg.delay;
    preReverbSend.gain.value = sendCfg.reverbPre ? sendCfg.reverb : 0;
    postReverbSend.gain.value = sendCfg.reverbPre ? 0 : sendCfg.reverb;
    cueSendGain.gain.value = state.cueTracks.has(name) ? 1 : 0;
    pdcDelay.delayTime.value = 0;
    state.channelLatencyMs[name] = latencyMs;
    state.channelInserts[name] = {
      type: typeof insertCfg.type === "string" ? insertCfg.type : "none",
      amount: Number.isFinite(insertCfg.amount) ? Math.max(0, Math.min(1, Number(insertCfg.amount))) : 0,
      // Curva seleccionable del insert 'drive' (Fase 3); default = comportamiento histórico.
      curveType: typeof insertCfg.curveType === "string" ? insertCfg.curveType : "softclip",
    };

    channels[name] = {
      input,
      gain,
      sidechainGain,
      cueSendGain,
      insertDryGain,
      insertWetGain,
      insertDriveNode,
      insertTiltNode,
      insertLowcutNode,
      pan,
      pdcDelay,
      filter,
      preDelaySend,
      preReverbSend,
      postDelaySend,
      postReverbSend,
    };
    if (!state.trackGainNodes || typeof state.trackGainNodes !== "object") state.trackGainNodes = {};
    state.trackGainNodes[name] = gain;
    // Armónicos en paralelo del bajo (bajo-con-medios.js): tras el bombeo, de vuelta antes del filtro del canal.
    if (name === "bass") window.BajoConMedios?.cablear(audioCtx, sidechainGain, filter);
    applyChannelInsertState(name);
  });
  updatePdcCompensationRouting();

  instrumentBus = audioCtx.createGain();
  instrumentBus.gain.value = state.instrumentVol;
  window.instrumentBus = instrumentBus;
  instrumentSaturator = audioCtx.createWaveShaper();
  aplicarOversampleSaturador(instrumentSaturator);
  instrumentWavefolder = audioCtx.createWaveShaper();
  aplicarOversampleSaturador(instrumentWavefolder);
  instrumentCrusher = audioCtx.createWaveShaper();
  // Tight pre-distorsión: highpass ANTES del saturador. Por defecto neutro (10Hz);
  // setInstrumentCabinet/applyGuitarAmpTone lo suben (~60-150Hz) solo con guitarra
  // eléctrica, para que la distorsión no intermodule con los graves (embarre).
  instrumentPreDistortTight = audioCtx.createBiquadFilter();
  instrumentPreDistortTight.type = "highpass";
  instrumentPreDistortTight.frequency.value = 10;
  instrumentPreDistortTight.Q.value = qEnDecibelios(0.5);
  // Amp-sim "cabinet" por CONVOLUCIÓN: IR sintética de pantalla de ampli (sin
  // assets externos). Crossfade wet/dry: por defecto 100% dry (bypass total);
  // setInstrumentCabinet sube el wet solo cuando suena guitarra eléctrica.
  instrumentCabinetConvolver = audioCtx.createConvolver();
  instrumentCabinetConvolver.normalize = true;
  try { instrumentCabinetConvolver.buffer = createCabinetImpulseResponse(audioCtx); } catch (err) { window.RedDeFallos?.avisar(err, 'createCabinetImpulseResponse'); }
  instrumentCabinetWet = audioCtx.createGain();
  instrumentCabinetWet.gain.value = 0;
  instrumentCabinetDry = audioCtx.createGain();
  instrumentCabinetDry.gain.value = 1;
  instrumentRingGain = audioCtx.createGain();
  instrumentRingCarrier = audioCtx.createGain();
  instrumentRingConstant = audioCtx.createConstantSource();
  instrumentRingBaseGain = audioCtx.createGain();
  instrumentRingDepthGain = audioCtx.createGain();
  instrumentRingOsc = audioCtx.createOscillator();
  instrumentDisperseSend = audioCtx.createGain();
  instrumentDisperseDelay = audioCtx.createDelay(0.25);
  instrumentDisperseFeedback = audioCtx.createGain();
  instrumentDispersePan = audioCtx.createStereoPanner();

  setInstrumentDistort(state.instrumentDistort);
  setInstrumentFold(state.instrumentFold);
  setInstrumentCrush(state.instrumentCrush);
  setInstrumentRing(state.instrumentRing);
  setInstrumentDisperse(state.instrumentDisperse);

  instrumentRingConstant.offset.value = 1;
  instrumentRingOsc.type = "sine";
  instrumentRingOsc.start();
  instrumentRingConstant.start();
  instrumentDryGain = audioCtx.createGain();
  instrumentOutSum = audioCtx.createGain();
  instrumentPdcDelay = audioCtx.createDelay(0.15);
  instrumentDryGain.gain.value = 1;
  instrumentReverbSend = audioCtx.createGain();
  instrumentReverbSend.gain.value = state.instrumentReverb;
  window.instrumentReverbSend = instrumentReverbSend;

  const convolver = audioCtx.createConvolver();
  // Reverb más corto en móvil para reducir uso de memoria
  const instrumentReverbSeconds = IS_MOBILE_DEVICE ? 0.8 : 1.35;
  const instrumentReverbDecay = IS_MOBILE_DEVICE ? 1.1 : 1.35;
  if (window.HONEST_MOBILE_MODE !== true) {
    // Como la sala de batería (arriba), sin el final de la cola; aquí el corte es más prudente, a −50 dB, porque esta
    // reverb sí se oye: censada en cinco géneros sale hasta a −22 dBFS tras su retorno (lofi, cinematic, clásica), así
    // que lo que se quita queda por debajo de −72 dBFS. El impulso pasa de 1,35 a 1,14 s.
    convolver.buffer = createImpulseResponse(audioCtx, instrumentReverbSeconds, instrumentReverbDecay, { sinColaBajoDb: -50 });
  }
  const reverbReturn = audioCtx.createGain();
  // RETORNO ×3 (2026-09-08, oído del usuario tras el ensanchador y la percusión: "dale"
  // con las reverbs). Medido con sonda aislada: esta IR con normalize=true devuelve −10 dB
  // a envío 1; con el envío por género (mediana ~0,2) y el retorno 0,58 la cola quedaba a
  // −28 dB del seco, y en modo guitarra (tope 0,08) a −37: inaudible. Un disco lleva la
  // cola entre −12 y −20 dB. ×3 la sube a ~−18 sin tocar los envíos por género, que siguen
  // mandando el reparto relativo. Knob: REVERB_INSTRUMENTOS_MUL (1 = como antes).
  const multiplicadorRetorno = Math.max(0, Math.min(6, Number.isFinite(Number(window.REVERB_INSTRUMENTOS_MUL)) ? Number(window.REVERB_INSTRUMENTOS_MUL) : 3));
  reverbReturn.gain.value = 0.58 * multiplicadorRetorno;

  instrumentRingConstant.connect(instrumentRingBaseGain);
  instrumentRingBaseGain.connect(instrumentRingCarrier);
  instrumentRingOsc.connect(instrumentRingDepthGain);
  instrumentRingDepthGain.connect(instrumentRingCarrier);
  instrumentRingCarrier.connect(instrumentRingGain.gain);

  instrumentBus.connect(instrumentPreDistortTight);
  instrumentPreDistortTight.connect(instrumentSaturator);
  instrumentSaturator.connect(instrumentWavefolder);
  instrumentWavefolder.connect(instrumentCrusher);
  // Cabinet en paralelo dry/wet: crusher → dry → ring, y crusher → convolver → wet → ring.
  instrumentCrusher.connect(instrumentCabinetDry);
  instrumentCabinetDry.connect(instrumentRingGain);
  // El convolver (cab) NO se conecta a la entrada por defecto: convolucionar
  // cuesta CPU aunque el wet esté a 0. setInstrumentCabinet conecta crusher→
  // convolver SOLO cuando suena guitarra eléctrica (y nunca en móvil) → coste
  // cero el resto del tiempo. La salida convolver→wet→ring sí queda cableada.
  // EL GRAFO NUEVO NACE SIN CAB (2026-10-20, fallo del usuario en web-deploy: «Failed to execute 'disconnect'… not
  // connected»). La marca de conectado sobrevivía al grafo viejo: al rehacerlo con una guitarra eléctrica sonando,
  // setInstrumentCabinet creía el convolver ya alimentado y no lo conectaba —con el wet a 1 y el dry a 0, la guitarra
  // callaba hasta cambiar de timbre— y al cambiar intentaba desconectar lo que nunca se conectó.
  instrumentCabinetActive = false;
  instrumentCabinetConvolver.connect(instrumentCabinetWet);
  instrumentCabinetWet.connect(instrumentRingGain);
  instrumentRingGain.connect(instrumentDryGain);
  instrumentRingGain.connect(instrumentReverbSend);
  instrumentRingGain.connect(instrumentDisperseSend);
  instrumentDryGain.connect(instrumentOutSum);
  // MODO MÓVIL HONESTO: NO alimentar la reverb de convolución de instrumentos (ConvolverNode).
  // El disfraz de escritorio la dejaba con IR 1.35 s. El seco va por instrumentDryGain →
  // instrumentOutSum (arriba), así que saltar el send NO muda el instrumento.
  // Misma puerta unitaria que en la sala de la batería (plate-de-house.js). En móvil honesto no hay reverb de
  // instrumentos, así que tampoco plate.
  const puertaDelRuidoDeInstrumentos = audioCtx.createGain();
  if (window.HONEST_MOBILE_MODE !== true) {
    instrumentReverbSend.connect(puertaDelRuidoDeInstrumentos);
    puertaDelRuidoDeInstrumentos.connect(convolver);
    window.PlateDeHouse?.cablear(audioCtx, instrumentReverbSend, puertaDelRuidoDeInstrumentos, reverbReturn);
  }
  // El nivel que la normalización del convolver quita al acortar el impulso (ver la sala de batería). Va aquí y no en el
  // retorno porque por el retorno pasa también el plate de house.
  const nivelDeLaReverbRecortada = audioCtx.createGain();
  nivelDeLaReverbRecortada.gain.value = convolver.buffer ? Math.sqrt(Math.floor(audioCtx.sampleRate * instrumentReverbSeconds) / convolver.buffer.length) : 1;
  convolver.connect(nivelDeLaReverbRecortada);
  nivelDeLaReverbRecortada.connect(reverbReturn);
  reverbReturn.connect(instrumentOutSum);

  instrumentDisperseSend.connect(instrumentDisperseDelay);
  instrumentDisperseDelay.connect(instrumentDisperseFeedback);
  instrumentDisperseFeedback.connect(instrumentDisperseDelay);
  instrumentDisperseDelay.connect(instrumentDispersePan);
  instrumentDispersePan.connect(instrumentOutSum);
  instrumentOutSum.connect(instrumentPdcDelay);
  instrumentPdcDelay.connect(musicBus);
  // Punto de medición REAL del lead: los acústicos sampleados van gain→
  // instrumentOutSum (saltándose instrumentBus, que es la cadena synth/guitarra)
  // → los taps de stems/presence-guard sobre instrumentBus veían "lead AUSENTE"
  // con la gaita/violín sonando. Se exporta para medir donde TODO el lead suma.
  window.instrumentOutSum = instrumentOutSum;
  thereminPdcDelay = audioCtx.createDelay(0.15);
  sawBladePdcDelay = audioCtx.createDelay(0.15);
  updatePdcCompensationRouting();
  updateDisperserJitter();
  updateBusRouting();

  // RECABLEAR EL FREEVERB si estaba encendido (2026-08-03). Sus nodos cuelgan de
  // fxReverbInput y masterBus, que se acaban de recrear aquí: la instancia anterior
  // quedaría enganchada a nodos muertos, con el estado diciendo "encendido" y sin sonar
  // — la misma clase de fallo silencioso que tenía el cableado original.
  if (state.freeverbEnabled === true && typeof window.conectarFreeverbAlGrafo === 'function') {
    try { window.conectarFreeverbAlGrafo(); } catch (_e) { window.RedDeFallos?.avisar(_e, 'conectarFreeverbAlGrafo'); }
  }

  // AVISAR DE QUE YA HAY CONTEXTO — Y AL FINAL, NO AL CREARLO (2026-09-04).
  //
  // AudioContextManager tiene desde siempre un `onContextCreated` que estaba MAL POBLADO:
  // el creador de verdad —esta función— asignaba window.audioCtx a mano sin decírselo a
  // nadie, así que el arranque de subsistemas acababa sondeando cada 500 ms.
  //
  // El primer intento avisaba justo tras crear el contexto, arriba, y ROMPIÓ EL ARRANQUE en
  // producción: "Failed to execute 'connect' on 'AudioNode'" en getOrCreateTrackGainNode.
  // Un AudioContext recién creado NO es un motor listo — los buses, el máster y los envíos
  // se montan en las 150 líneas de aquí en medio, y los suscriptores se conectan a ellos.
  // El sondeo de 500 ms que se quitó llevaba años tapando ese acoplamiento por accidente.
  // Aquí abajo, "hay contexto" y "el grafo está montado" son ya la misma cosa.
  try {
    if (window.AudioContextManager && typeof window.AudioContextManager.setAudioContext === 'function') {
      window.AudioContextManager.setAudioContext(audioCtx);
    }
  } catch (error) {
    if (window.RedDeFallos && window.RedDeFallos.avisar) window.RedDeFallos.avisar(error, 'avisar del AudioContext nuevo');
  }
}

  window.createAudioGraph = createAudioGraph;

  // Contrato para background-playback.js (modo coche): el stream del máster
  // post-limiter que ya alimenta al MediaRecorder. Un MediaStream admite
  // varios consumidores, así que grabar y modo coche conviven sin conflicto.
  window.getMasterMediaStream = function getMasterMediaStream() {
    return (typeof mediaDestination !== 'undefined' && mediaDestination)
      ? mediaDestination.stream
      : null;
  };
})();
