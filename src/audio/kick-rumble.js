/**
 * RUMBLE del kick (dark / hard techno / industrial).
 * ============================================================================
 * El low-end "rodante" que define el techno oscuro/duro moderno (Berlin/Birmingham):
 * el kick alimenta una COLA con feedback (delay grave + realimentación) → un rumble
 * grave continuo entre golpes, en vez de kicks secos aislados. Es lo que da el "suelo
 * sucio que rueda" que faltaba ("flojo, nada industrial").
 *
 * Cadena (lazy, una sola vez): burst grave por kick → input → lowpass 180Hz →
 * highpass 28Hz (quita DC/sub-rumble inútil) → delay (≈ corchea, sincronizado al BPM) →
 * feedback (loop) → wet → drumsBus. El wet se abre solo en los géneros con rumble y se
 * dosifica por género. Opt-out: window.KICK_RUMBLE_ENABLED = false.
 */
(function() {
  'use strict';

  let rumbleInput = null, rumbleLowpass = null, rumbleDelay = null,
      rumbleFeedback = null, rumbleWet = null, rumbleReady = false,
      rumbleCtx = null, // contexto en el que se construyó la cadena (detecta cambios)
      rumbleDuck = null, // ganancia de SIDECHAIN del rumble al kick (bombeo)
      rumbleReverb = null, // FASE 1: reverb larga de la cola (convolver IR ~2.5s)
      rumbleShaper = null, // FASE 1: distorsión de la cola (waveshaper) — el "rumble sucio"
      rumbleTone = null,   // FASE 1: lowpass final (tono del rumble, post-distorsión)
      rumbleSalidaBus = null,        // poda por desconexión: bus de salida (para reconectar)
      rumbleSalidaConectada = false, // ¿la cadena tiene camino a destination?
      rumblePodaTimer = null,        // timer del fade antes de podar (salida de género)
      rumbleInactividadTimer = null, // hombre muerto por kick: stop/breakdown → desconectar
      rumbleWetObjetivo = 0;         // el wet PEDIDO (no el leído del AudioParam: ver triggerKickRumble)

  // PODA POR INACTIVIDAD (mismo hombre muerto que el convolver cavernoso): la poda por
  // género no cubre el STOP ni los breakdowns largos — el convolver + delay con feedback
  // seguían procesando silencio indefinidamente dentro de dark/techno con el transporte
  // parado. Cada kick rearma 12s (la cola del rumble muere mucho antes); sin kicks, se
  // desconecta la salida y el siguiente kick reconecta ANTES de disparar su burst.
  function rearmarPodaInactividadRumble() {
    if (rumbleInactividadTimer) clearTimeout(rumbleInactividadTimer);
    rumbleInactividadTimer = null;
    // Offline no hay transporte que se pare: el contexto se descarta entero. Y este reloj es de pared: un trozo que tarde
    // más de 12 s en renderizar perdería el rumble a mitad, con los kicks ya programados (radio y export de techno oscuro).
    if (typeof OfflineAudioContext !== "undefined" && audioCtx instanceof OfflineAudioContext) return;
    rumbleInactividadTimer = setTimeout(() => {
      rumbleInactividadTimer = null;
      try { if (rumbleDuck) rumbleDuck.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      rumbleSalidaConectada = false;
    }, 12000);
  }

  // Curva de distorsión (tanh suave→duro según drive). Cacheada por drive.
  const _rumbleCurveCache = {};
  function rumbleDistortionCurve(drive) {
    const key = drive.toFixed(2);
    if (_rumbleCurveCache[key]) return _rumbleCurveCache[key];
    const n = 2048, curve = new Float32Array(n);
    const k = 1 + drive * 12; // drive 0..1 → k 1..13 (saturación creciente)
    for (let i = 0; i < n; i += 1) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(k * x) / Math.tanh(k); // normalizada a ±1
    }
    _rumbleCurveCache[key] = curve;
    return curve;
  }

  // IR de reverb larga para la cola del rumble: ruido con decaimiento exponencial.
  // Mono (el rumble va mono). length por segundos, decay controla la cola.
  function makeRumbleIR(seconds, decay) {
    const sr = audioCtx.sampleRate;
    const len = Math.max(1, Math.floor(sr * seconds));
    const buf = audioCtx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = (AzarDeAudio.tirar() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  // Géneros con rumble (techno oscuro/duro/industrial). Otros → wet 0 (sin efecto).
  // gabber NO va aquí a propósito: su identidad es el kick distorsionado PUNZANTE/seco; el
  // sub-rumble sostenido lo EMBORRONA ("gabber sucio"). Su oscuridad viene del kick+leads.
  // + palimpsesto-hard (2026-11-19, cruce de los virtuales con las listas de los duros): su género vivo es «palimpsesto» y
  // generoDelRumble lo traduce, como a órbita. Valores entre industrial y hard techno.
  const RUMBLE_GENRES = new Set(["dark", "hardtechno", "industrial", "hardcore", "techno", "minimal", "orbita", "palimpsesto-hard"]);
  // ÓRBITA LLEVA RUMBLE (2026-10-21, oído: "le falta hard" con ORBITA_HARD ya en 0,95 — la
  // palanca de dureza estaba al tope y seguía sabiendo a poco). Lo que separa el techno
  // industrial del limpio no es más bombo, es la COLA grave distorsionada que rueda entre
  // bombo y bombo, y órbita no la tenía: se reescribe a 'ingravidez' y nunca entraba en esta
  // tabla. Aquí se resuelve el género efectivo: 'orbita' cuando el modo está encendido.
  // Knob: ORBITA_RUMBLE=false (la órbita seca de antes).
  function generoDelRumble(generoReal) {
    if (generoReal === "ingravidez" && window.ORBITA_RUMBLE !== false
        && typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode()) return "orbita";
    if (generoReal === "palimpsesto" && window.PalimpsestoCorpus?.modoDuro?.() === true) return "palimpsesto-hard";
    return generoReal;
  }

  function clampLocal(value, min, max) { return Math.max(min, Math.min(max, value)); }

  function ensureRumbleChain() {
    // Si el contexto cambió (render offline por trozos, o recreación del grafo tras
    // pérdida de contexto), los nodos cacheados pertenecen al contexto VIEJO →
    // reconstruir en el nuevo, o el connect da error cross-context.
    if (rumbleReady && rumbleCtx === audioCtx) return true;
    rumbleReady = false;
    // MÓVIL honesto/lite: el rumble monta un ConvolverNode con IR de 2.5s que procesa CONTINUO
    // (FFT permanente) — de lo más caro del grafo. Escapaba al modo honesto (que sí apaga los
    // otros convolvers) porque este archivo no tenía gate. En tier bajo, fuera.
    if (window.HONEST_MOBILE_MODE === true || window.AUDIO_ENGINE_LITE === true) return false;
    if (typeof audioCtx === "undefined" || !audioCtx) return false;
    const dest = (typeof drumsBus !== "undefined" && drumsBus)
      || (typeof musicBus !== "undefined" && musicBus)
      || (typeof masterBus !== "undefined" && masterBus)
      || audioCtx.destination;
    rumbleInput = audioCtx.createGain();
    rumbleLowpass = audioCtx.createBiquadFilter();
    rumbleLowpass.type = "lowpass"; rumbleLowpass.frequency.value = 180; rumbleLowpass.Q.value = 0.6;
    const highpass = audioCtx.createBiquadFilter();
    highpass.type = "highpass"; highpass.frequency.value = 28; highpass.Q.value = 0.5;
    rumbleDelay = audioCtx.createDelay(1.0);
    rumbleDelay.delayTime.value = 0.21;
    rumbleFeedback = audioCtx.createGain(); rumbleFeedback.gain.value = 0.62;
    rumbleWet = audioCtx.createGain(); rumbleWet.gain.value = 0; // lo abre setRumbleForGenre
    // SIDECHAIN del rumble al kick: la firma del techno duro moderno es el rumble que
    // "respira"/bombea con cada golpe (duck en el kick, recupera entre golpes). Antes el
    // rumbleWet iba DIRECTO a dest → cola constante, plana, "enterrada y sin bombear".
    // Insertamos un nodo de ganancia (rumbleDuck) que pumpRumbleSidechain duckea por kick.
    // El rumble se mantiene MONO (no tocamos canales; es una cadena mono → bus).
    rumbleDuck = audioCtx.createGain(); rumbleDuck.gain.value = 1;
    // FASE 1 — RUMBLE DE VERDAD: la cola del kick → REVERB larga → DISTORSIÓN → tono.
    // Es lo que la escena (Berlín/schranz) marca como esencial: "la reverb metida en
    // distorsión es lo que crea el rumble". Antes la cola del delay salía LIMPIA (solo
    // lowpass) → sonaba a eco, no a rumble sucio rodante. Parámetros expuestos en caliente.
    rumbleReverb = audioCtx.createConvolver();
    // IR más corta (2.5→1.8s; 1.2s en máquina justa): el convolver procesa FFT CONTINUA y su coste
    // escala con la longitud — era de los mayores culpables de microparones/"se ralentiza" en
    // industrial en equipos al límite. 1.8s sigue rodando; el carácter lo pone la distorsión.
    const rumbleLenDefault = (typeof window.isLowEndDevice === 'function' && window.isLowEndDevice()) ? 1.2 : 1.8;
    const rumbleLen = Number.isFinite(Number(window.RUMBLE_LENGTH_SEC))
      ? clampLocal(Number(window.RUMBLE_LENGTH_SEC), 0.5, 4) : rumbleLenDefault; // "rumble length" (s)
    rumbleReverb.buffer = makeRumbleIR(rumbleLen, 3.0);
    rumbleShaper = audioCtx.createWaveShaper();
    const rumbleDrive = Number.isFinite(Number(window.RUMBLE_DRIVE))
      ? clampLocal(Number(window.RUMBLE_DRIVE), 0, 1) : 0.62; // 0.5→0.62 (07-15 "brutalista"): la cola del kick MUERDE más — es EL sonido Berghain; el tono lowpass mantiene el grind oscuro
    rumbleShaper.curve = rumbleDistortionCurve(rumbleDrive);
    rumbleShaper.oversample = "2x";
    rumbleTone = audioCtx.createBiquadFilter();
    rumbleTone.type = "lowpass"; // "tono": corta el filo agudo que la distorsión genera
    rumbleTone.frequency.value = Number.isFinite(Number(window.RUMBLE_TONE_HZ))
      ? clampLocal(Number(window.RUMBLE_TONE_HZ), 80, 600) : 200;
    rumbleTone.Q.value = 0.6;
    // Cadena: input → LP → HP → delay(+feedback↺) → [seca + reverb] → distorsión → tono → wet → duck → dest
    rumbleInput.connect(rumbleLowpass);
    rumbleLowpass.connect(highpass);
    highpass.connect(rumbleDelay);
    rumbleDelay.connect(rumbleFeedback);
    rumbleFeedback.connect(rumbleDelay);
    rumbleDelay.connect(rumbleShaper);   // cola seca → distorsión (mantiene el cuerpo/ataque)
    rumbleDelay.connect(rumbleReverb);   // cola → reverb larga...
    rumbleReverb.connect(rumbleShaper);  // ...→ distorsión (la reverb saturada = el "rumble")
    rumbleShaper.connect(rumbleTone);
    rumbleTone.connect(rumbleWet);
    rumbleWet.connect(rumbleDuck);
    rumbleDuck.connect(dest);
    rumbleSalidaBus = dest;
    rumbleSalidaConectada = true;
    rumbleReady = true;
    rumbleCtx = audioCtx;
    window.rumbleWetNode = rumbleWet;
    window.rumbleShaperNode = rumbleShaper; // ajuste en caliente del drive
    window.rumbleToneNode = rumbleTone;     // ajuste en caliente del tono
    return true;
  }

  // Ajusta wet (por género) y el tiempo de delay (sincronizado al BPM). Llamar al cambiar
  // de compás/género — NO por golpe (cambiar delayTime mientras suena la cola da artefactos).
  function setRumbleForGenre() {
    if (window.KICK_RUMBLE_ENABLED === false) {
      // El flag en caliente debe APAGAR el rumble, no solo congelar ajustes futuros:
      // antes el wet se quedaba sonando al último nivel indefinidamente.
      if (rumbleReady && rumbleWet && typeof audioCtx !== "undefined" && audioCtx) {
        rumbleWet.gain.setTargetAtTime(0, audioCtx.currentTime, 0.25);
      }
      return;
    }
    if (typeof state === "undefined" || !state) return;
    // FUSIÓN toma prestada la base de su cara (2026-09-02): una cara 'hardtechno' o
    // 'industrial' trae su rumble, el resto no. Ver fusionBaseActiva en el reroll.
    const generoReal = String(state.autoComposerGenre || "").toLowerCase();
    const genre = (generoReal === "fusion" && typeof window.fusionBaseActiva === "function")
      ? (window.fusionBaseActiva() || generoReal) : generoDelRumble(generoReal);
    const active = Boolean(state.autoComposerEnabled) && RUMBLE_GENRES.has(genre);
    // NO construir hasta que un género con rumble lo pida (auditoría 07-15: el convolver
    // de 1.8s se montaba y procesaba en TODOS los géneros aunque el wet fuera 0).
    if (!active && !rumbleReady) return;
    if (!ensureRumbleChain()) return;
    // PODA POR DESCONEXIÓN: género sin rumble → tras la cola del fade se desconecta la
    // salida (el convolver deja de procesar); al volver a un género con rumble, reconectar.
    if (!active) {
      if (rumbleWetObjetivo > 0.002) { rumbleWetObjetivo = 0; rumbleWet.gain.setTargetAtTime(0, audioCtx.currentTime, 0.25); }
      if (rumbleSalidaConectada && !rumblePodaTimer) {
        rumblePodaTimer = setTimeout(() => {
          rumblePodaTimer = null;
          const generoAhoraReal = String(state.autoComposerGenre || "").toLowerCase();
          const generoAhora = (generoAhoraReal === "fusion" && typeof window.fusionBaseActiva === "function")
            ? (window.fusionBaseActiva() || generoAhoraReal) : generoDelRumble(generoAhoraReal);
          if (RUMBLE_GENRES.has(generoAhora)) return;
          try { rumbleDuck.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          rumbleSalidaConectada = false;
        }, 4000);
      }
      return;
    }
    // La RECONEXIÓN vive en triggerKickRumble (solo los kicks alimentan la cadena):
    // reconectar aquí, por compás, desharía la poda por inactividad en breakdowns sin kick.
    if (rumblePodaTimer) { clearTimeout(rumblePodaTimer); rumblePodaTimer = null; }
    // Más rumble en los más oscuros/cavernosos; menos en techno/minimal (más seco).
    // hardtechno 0.6→0.45 e industrial 0.48→0.40 (2026-09-11, "densos, sin nitidez"): sin rumble el máster
    // de hardtechno se comía 1,6 dB menos de crest; se recorta la cola grave sin quitarla.
    // Órbita: entre hardtechno y dark — la cola tiene que rodar debajo del viaje, no taparlo; en la
    // ANOMALÍA de la misión sube al nivel de dark y en la REENTRADA afloja (el contraste es la caña).
    const faseOrbita = (genre === "orbita" && typeof window.getOrbitaMision === "function") ? window.getOrbitaMision().fase : null;
    const wetOrbita = faseOrbita === "anomalia" ? 0.5 : (faseOrbita === "reentrada" ? 0.3 : 0.42);
    const wetByGenre = { dark: 0.3 /* 0,5 → 0,3 (12-12): a 130 BPM la cola del rumble llenaba el hueco entre bombos */, industrial: 0.40, hardtechno: 0.45, hardcore: 0.36, techno: 0.26, minimal: 0.24, orbita: wetOrbita, "palimpsesto-hard": 0.42 };
    // Fusión toma el rumble de su base A LA MITAD (oído 2026-09-02 "muy sucio"): el rumble
    // pleno se calibró para géneros sin banda; aquí tiene que rodar debajo, no delante.
    const wet = active ? ((wetByGenre[genre] || 0.3) * (generoReal === "fusion" ? 0.5 : 1)) : 0;
    const now = window.RejillaDelCompas?.instante(audioCtx) ?? audioCtx.currentTime;
    // La cola de esta canción (base-compuesta.js, 12-27): distancia del eco, cuánto rueda, cómo raspa. Era la misma siempre.
    const cola = window.BaseCompuesta?.rumble?.(genre) || null;
    rumbleWetObjetivo = wet * (cola ? cola.nivel : 1);
    rumbleWet.gain.setTargetAtTime(rumbleWetObjetivo, now, 0.25);
    rumbleFeedback.gain.setTargetAtTime(cola ? cola.realimentacion : (genre === "dark" || genre === "industrial" || genre === "orbita" ? 0.68 : 0.6), now, 0.25);
    // Delay = corchea del tempo (rueda con el groove). Solo se ajusta aquí (no por golpe).
    const bpm = Number(state.bpm) || 140;
    const eighthNote = clampLocal((60 / bpm) * (cola ? cola.semicorcheas / 4 : 0.5), 0.08, 0.6);
    rumbleDelay.delayTime.setTargetAtTime(eighthNote, now, 0.15);
    // FASE 1: DRIVE (distorsión de la cola) por género — más sucio en los duros. Override
    // global window.RUMBLE_DRIVE. Y TONO (lowpass post-distorsión) en caliente.
    const driveByGenre = { dark: 0.55, industrial: 0.68, hardtechno: 0.6, hardcore: 0.7, gabber: 0.64, techno: 0.35, minimal: 0.3, orbita: faseOrbita === "anomalia" ? 0.66 : 0.58, "palimpsesto-hard": 0.6 }; // gabber 0.72→0.64: la cola grave saturaba ("graves distorsionan" r245), sigue pesada pero limpia; industrial 0.6→0.68: cola grave más pesada ("salvaje")
    const drive = Number.isFinite(Number(window.RUMBLE_DRIVE))
      ? clampLocal(Number(window.RUMBLE_DRIVE), 0, 1)
      : clampLocal((driveByGenre[genre] ?? 0.5) + (cola ? cola.suciedad : 0), 0, 1);
    if (rumbleShaper) rumbleShaper.curve = rumbleDistortionCurve(drive);
    if (rumbleTone && Number.isFinite(Number(window.RUMBLE_TONE_HZ))) {
      rumbleTone.frequency.setTargetAtTime(clampLocal(Number(window.RUMBLE_TONE_HZ), 80, 600), now, 0.15);
    } else if (rumbleTone) rumbleTone.frequency.setTargetAtTime(cola ? cola.tonoHz : 200, now, 0.15);
  }

  // Dispara un burst grave en el rumble por cada kick (la cola del delay+feedback = rumble).
  // No-op si el wet está cerrado (géneros sin rumble) → seguro llamarlo en todos los kicks.
  function triggerKickRumble(time, velocity) {
    // Contexto cambiado (render por trozos / recreación del grafo): los nodos
    // cacheados son del contexto viejo → invalidar y saltar este burst; la cadena
    // se reconstruye en el nuevo contexto vía setRumbleForGenre/ensureRumbleChain.
    if (rumbleReady && rumbleCtx !== audioCtx) { rumbleReady = false; return; }
    // Se mira el wet PEDIDO, no `gain.value` (2026-10-21): en el render OFFLINE (radio, export)
    // el AudioParam no refleja la automatización hasta startRendering —currentTime es 0— y
    // `value` seguía en 0: el rumble de dark/techno/industrial llegaba MUDO a la radio.
    if (!rumbleReady || !rumbleWet || rumbleWetObjetivo <= 0.002) return;
    if (typeof audioCtx === "undefined" || !audioCtx) return;
    // Reconectar si la poda por inactividad nos dejó sin camino, y rearmar el hombre muerto.
    if (!rumbleSalidaConectada && rumbleDuck && rumbleSalidaBus) {
      try { rumbleDuck.connect(rumbleSalidaBus); } catch (e) { window.RedDeFallos?.avisar(e, 'connect'); }
      rumbleSalidaConectada = true;
    }
    rearmarPodaInactividadRumble();
    // SIDECHAIN: duckea el rumble en cada kick para que BOMBEE (no quede plano). Reusa
    // pumpSidechain (misma curva musical que el resto del pump del proyecto). El release
    // se acota a ~una negra del tempo: el rumble se recupera entre kicks (4x4) → "pulsing".
    // (RUMBLE_SIDECHAIN: knob retirado el 2026-10-13 (sin tocar en 30+ días; la historia de git guarda la otra rama).)
    if (rumbleDuck && typeof pumpSidechain === "function") {
      const bpm = (typeof state !== "undefined" && state && Number(state.bpm)) || 140;
      const beatDur = 60 / bpm; // la negra: ventana de recuperación entre kicks 4x4
      // Profundidad del duck del rumble (independiente del sidechain del bajo). Fuerte
      // por defecto: el bombeo del rumble ES la firma del género. Tunable.
      const rumbleDuckAmount = Number.isFinite(Number(window.RUMBLE_SIDECHAIN_AMOUNT))
        ? Number(window.RUMBLE_SIDECHAIN_AMOUNT) : 0.8;
      pumpSidechain(rumbleDuck, time, rumbleDuckAmount, beatDur);
    }
    const osc = audioCtx.createOscillator();
    osc.type = "sine";
    // Afina el burst a la TÓNICA del tema (no a un 46→34 Hz fijo): así el rumble
    // "canta" la fundamental del tema y no choca con el bajo. Pliega la tónica a la
    // octava SUB-grave (~28-46 Hz) y baja una 2ª menor en la cola (peso descendente).
    // Fallback al comportamiento anterior (46→34) si no hay tónica disponible.
    let burstHz = 46;
    const phraseRoot = (typeof state !== "undefined" && state)
      ? Number(state.autoComposerPhraseRoot) + (Number(state.autoComposerKeyShift) || 0)   // la tónica que suena tras un lift
      : NaN;
    if (Number.isFinite(phraseRoot)) {
      // Frecuencia MIDI de la tónica, plegada a las sub-octavas hasta caer en ~28-46 Hz.
      let tonicHz = 440 * Math.pow(2, (phraseRoot - 69) / 12);
      while (tonicHz > 46) tonicHz /= 2;
      while (tonicHz < 23) tonicHz *= 2;
      burstHz = clampLocal(tonicHz, 23, 46);
    }
    const burstTailHz = clampLocal(burstHz * 0.9438, 20, burstHz); // ~1 semitono abajo
    osc.frequency.setValueAtTime(burstHz, time);
    osc.frequency.exponentialRampToValueAtTime(burstTailHz, time + 0.08);
    const burstGain = audioCtx.createGain();
    // FASE 1: "punch" del transiente grave que alimenta la cola. window.RUMBLE_PUNCH.
    const punch = Number.isFinite(Number(window.RUMBLE_PUNCH)) ? clampLocal(Number(window.RUMBLE_PUNCH), 0.1, 1.5) : 0.5;
    const level = punch * clampLocal(Number(velocity) || 1, 0.1, 1.3);
    burstGain.gain.setValueAtTime(0.0001, time);
    burstGain.gain.linearRampToValueAtTime(level, time + 0.004);
    burstGain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
    osc.connect(burstGain);
    burstGain.connect(rumbleInput);
    osc.start(time);
    osc.stop(time + 0.14);
    osc.onended = () => {
      try { osc.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { burstGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    };
  }

  window.triggerKickRumble = triggerKickRumble;
  window.setRumbleForGenre = setRumbleForGenre;
  if (typeof DEBUG_LOGGING !== "undefined" && DEBUG_LOGGING) console.log("[KickRumble] módulo cargado");
})();
