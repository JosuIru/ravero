/**
 * BED de RUMBLE industrial — samples reales (Signature Sounds "Low Rumble", CC0).
 * ============================================================================
 * Capa de fondo SOSTENIDA con drones GRAVES reales para industrial/dark/hardtechno/
 * hardcore/gabber — y para el modo ÓRBITA, que no es un género sino una bandera sobre
 * ingravidez: la oscuridad/peso de fábrica que el synth no alcanza. Complementa a la
 * textura SINTÉTICA (industrial-texture.js: hum de máquina + estática) — síntesis =
 * carácter; samples = peso grave real.
 *
 * Bucle a bajo volumen sobre el bus de música. Carga perezosa (solo al entrar en un
 * género con textura). Se PARA explícitamente al detener la repro (playback-stop) para
 * no dejar un drone zombi. Opt-out: window.INDUSTRIAL_RUMBLE_BED_ENABLED = false.
 */
(function() {
  'use strict';

  // gabber AÑADIDO (2026-07-29): faltaba, y el hueco solo se veía cruzando las dos capas de
  // cama. El diseño es que la oscuridad la den JUNTAS la textura sintética (hum de máquina,
  // industrial-texture.js) y este peso grave de samples; gabber tenía la primera y no la
  // segunda — hum sin cuerpo. Se descubrió al revisar por qué los cuatro géneros duros
  // declaran `drone: industrial-drone` en el mapa (una declaración muerta: el blueprint NO
  // crea ese track a propósito, porque el drone melódico "sonaba a acordeón").
  // + techno (2026-08-14, oído: "pobre, poco machacón, podría ser más oscuro y
  // completo"): el rumble ES el suelo del techno de club moderno — la cola grave
  // continua bajo el kick. Gain moderado (su musicBus va normal, sin el crush de
  // hardtechno) para que sea cimiento, no barro.
  const BED_GENRES = new Set(["industrial", "dark", "hardtechno", "hardcore", "gabber", "techno"]);
  const RUMBLE_URLS = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `assets/multisamples/ready-lite/industrial-texture/rumble-${i}.wav`);
  // hardtechno SUBIDO 0.24→0.55: su musicBus está crusheado a 0.25 (para subdir el lead), lo
  // que aplastaba también esta atmósfera → se compensa para que el bed oscuro SE SIENTA. Los
  // otros géneros mantienen su musicBus normal, así que su gain no cambia.
  // gabber va por DEBAJO de hardcore (0.15 → 0.12): es el más saturado del grupo —kick
  // distorsionado a tope y fuzz de máster— y una cama grave generosa se le comería el
  // hueco del bombo, que es justo lo que define el género.
  const GAIN_BY_GENRE = { dark: 0.22, industrial: 0.2, hardtechno: 0.55, hardcore: 0.15, gabber: 0.12,
    // techno 0,18→0,10 (2026-08-14, oído: "la percusión suena muy baja comparada con
    // el resto"): el bed conecta al musicBus SIN pasar por canal → no duckea con el
    // kick — 0,18 de cama continua sumaba al lado de los INSTRUMENTOS e inclinaba el
    // balance música↔percusión. A la mitad; la mejora fina futura es duckear el bed.
    techno: 0.10 };

  let buffers = null, loading = false, loadedOk = false, loadPromise = null;
  // Si fallaban las ocho (corte de red al entrar en techno industrial) la cama callaba toda la sesión: ahora se
  // reintenta, como mucho cada 15 s.
  let ultimoIntentoRumbleS = -Infinity;   // reloj del contexto de audio (el compositor no lee el de pared)
  let currentSource = null, currentGainNode = null, currentLowpass = null, currentDuckNode = null;
  let currentLfo = null, currentLfoGain = null;   // movimiento del filtro (respiración)

  async function loadRumbleBuffers() {
    if (typeof audioCtx === "undefined" || !audioCtx) return false;
    if (buffers && (loadedOk || audioCtx.currentTime - ultimoIntentoRumbleS < 15)) return loadedOk;
    if (loadPromise) return loadPromise;
    ultimoIntentoRumbleS = audioCtx.currentTime;
    loading = true; buffers = [];
    loadPromise = (async () => {
      for (const url of RUMBLE_URLS) {
        try {
          // EL DEPLOY LO CONVIERTE A FLAC (2026-09-24, radio en el móvil: 404 en rumble-1..4.wav). El
          // optimizador del deploy pasa los WAV a FLAC y la poda borra el WAV si nadie lo nombra LITERAL;
          // esta ruta se monta con plantilla y la poda no la veía → la cama del techno muda en la web.
          // Si el WAV no está, se pide su FLAC hermano (mismo contenido, sin pérdida).
          let res = await fetch(url, { cache: "force-cache" });
          if (!res.ok && /\.wav$/.test(url)) res = await fetch(url.replace(/\.wav$/, ".flac"), { cache: "force-cache" });
          // En la radio, audioCtx puede ser el offline de un trozo ya terminado (decodeAudioData rechaza): el vivo si lo hay.
          const ctxDeDecodificar = (window.__decodeAudioCtx && window.__decodeAudioCtx.state !== "closed") ? window.__decodeAudioCtx : audioCtx;
          if (res.ok) buffers.push(await ctxDeDecodificar.decodeAudioData(await res.arrayBuffer()));
        } catch (e) { window.RedDeFallos?.avisar(e, 'industrial-rumble-bed: cargar ' + url); }
      }
      loadedOk = buffers.length > 0;
      return loadedOk;
    })().finally(() => {
      loading = false;
      loadPromise = null;
    });
    return loadPromise;
  }

  function bedDest() {
    return (typeof musicBus !== "undefined" && musicBus)
      || (typeof masterBus !== "undefined" && masterBus)
      || audioCtx.destination;
  }

  function stopBed(fadeSec) {
    if (!currentSource || !currentGainNode) { currentSource = null; currentGainNode = null; currentLowpass = null; currentLfo = null; currentLfoGain = null; return; }
    const fade = Number.isFinite(fadeSec) ? fadeSec : 0.6;
    const now = audioCtx.currentTime;
    const src = currentSource, gainNode = currentGainNode, lp = currentLowpass, lfo = currentLfo, lfoGain = currentLfoGain;
    try {
      gainNode.gain.cancelScheduledValues(now);
      gainNode.gain.setValueAtTime(Math.max(0.0001, Number(gainNode.gain.value) || 0.0001), now);
      gainNode.gain.linearRampToValueAtTime(0.0001, now + fade);
    } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    if (typeof window !== "undefined" && window.setTimeout) {
      window.setTimeout(() => {
        try { src.stop(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { if (lfo) lfo.stop(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { src.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { if (lp) lp.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { if (lfo) lfo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { if (lfoGain) lfoGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { gainNode.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      }, fade * 1000 + 150);
    }
    currentSource = null; currentGainNode = null; currentLowpass = null; currentLfo = null; currentLfoGain = null; currentDuckNode = null;
  }

  function startBed(index, targetGain) {
    if (!buffers || !buffers.length) return;
    const idx = ((Math.floor(Number(index) || 0) % buffers.length) + buffers.length) % buffers.length;
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = buffers[idx]; src.loop = true;
    // DETUNE leve por canción → la cama no es la misma nota plana cada vez; "respira" en tono.
    try { src.playbackRate.value = 0.94 + AzarDeAudio.tirar() * 0.1; } catch (e) { window.RedDeFallos?.avisar(e, 'random'); }
    const lp = audioCtx.createBiquadFilter();
    // CAVERNOSO/OSCURO: corte bajado 2000→1200 (más tenebroso, menos medios; "sala de fábrica"
    // profunda en vez de drone con presencia). Tunable: window.INDUSTRIAL_RUMBLE_BED_CUTOFF.
    const bedCutoff = Number.isFinite(Number(window.INDUSTRIAL_RUMBLE_BED_CUTOFF))
      ? Math.max(400, Math.min(4000, Number(window.INDUSTRIAL_RUMBLE_BED_CUTOFF))) : 1200;
    lp.type = "lowpass"; lp.frequency.value = bedCutoff; lp.Q.value = 0.4;
    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.exponentialRampToValueAtTime(Math.max(0.001, targetGain), now + 1.4); // entra suave
    // NODO DE DUCK EN SERIE (2026-08-14): el ducking con el kick no puede vivir en
    // gainNode — la rampa de mantenimiento por compás (setTargetAtTime cada update)
    // lo pisaría. Nodo dedicado: solo lo toca duckIndustrialRumbleBed.
    const duckNode = audioCtx.createGain();
    duckNode.gain.value = 1;
    src.connect(lp); lp.connect(gainNode); gainNode.connect(duckNode); duckNode.connect(bedDest());
    src.start(now);
    // RESPIRACIÓN: LFO MUY lento sobre el corte del lowpass → el drone abre/cierra de
    // timbre como una sala que respira, en vez de quedar congelado.
    //   (INDUSTRIAL_RUMBLE_BED_MOTION_ENABLED: knob retirado el 2026-10-13 (sin tocar en 30+ días; la historia de git guarda la otra rama).)
    let lfo = null, lfoGain = null;
    try {
        lfo = audioCtx.createOscillator(); lfo.type = "sine";
        lfo.frequency.value = 0.022 + AzarDeAudio.tirar() * 0.02;   // ~24-45s por ciclo (apenas perceptible)
        lfoGain = audioCtx.createGain(); lfoGain.gain.value = 650;  // ±650 Hz alrededor de 2000
        lfo.connect(lfoGain); lfoGain.connect(lp.frequency);
        lfo.start(now);
      } catch (e) { lfo = null; lfoGain = null; }
    currentSource = src; currentGainNode = gainNode; currentLowpass = lp;
    currentLfo = lfo; currentLfoGain = lfoGain; currentDuckNode = duckNode;
  }

  /**
   * DUCKING CON EL KICK (2026-08-14, tras validar el nivel a oído): el rumble de club
   * real ES la cola del bombo — respira con él, no suena por encima. En cada kick el
   * bed cae a ~1/3 en 5 ms y recupera en ~250 ms (tau 0,08). Solo en techno por ahora
   * (los duros llevan meses con la cama plana y validada; cambiarles el gesto pide
   * oreja). La llama trigger-kick, patrón maybeTrigger*.
   */
  // + hardtechno/industrial/dark (2026-09-02, dictamen: "la cama de rumble le roba el sub"):
  // el duck con el kick existía solo para techno; en los tres que llevan la cama más alta
  // el bombo tiene que ganar el sótano en cada golpe.
  const DUCK_GENRES = new Set(["techno", "hardtechno", "industrial", "dark"]);
  function duckIndustrialRumbleBed(time) {
    if (!currentDuckNode) return;
    if (typeof state === "undefined" || !DUCK_GENRES.has(String(state.autoComposerGenre || "").toLowerCase())) return;
    try {
      const cuando = Math.max(audioCtx.currentTime, Number(time) || audioCtx.currentTime);
      const g = currentDuckNode.gain;
      g.cancelScheduledValues(cuando);
      g.setValueAtTime(Math.max(0.05, Number(g.value) || 1), cuando);
      g.linearRampToValueAtTime(0.35, cuando + 0.005);
      g.setTargetAtTime(1, cuando + 0.03, 0.08);
    } catch (e) { window.RedDeFallos?.avisar(e, "el duck es un matiz: nunca tumba el bed"); }
  }
  window.duckIndustrialRumbleBed = duckIndustrialRumbleBed;

  // Llamar por compás (run-bar): idempotente. Arranca el bed al entrar en género con
  // textura, ajusta el nivel, y lo PARA al salir o al detenerse la repro.
  function updateIndustrialRumbleBed() {
    if (window.INDUSTRIAL_RUMBLE_BED_ENABLED === false) { stopBed(0.6); return; }
    if (typeof state === "undefined" || !state || typeof audioCtx === "undefined" || !audioCtx) return;
    const generoReal = String(state.autoComposerGenre || "").toLowerCase();
    // Fusión con cara de base dura toma la cama de esa base (ver fusionBaseActiva).
    const genre = (generoReal === "fusion" && typeof window.fusionBaseActiva === "function")
      ? (window.fusionBaseActiva() || generoReal) : generoReal;
    // ÓRBITA (2026-07-29, "más hard, con influencias de dark"): el modo órbita es
    // `ingravidez` con bandera, así que por género NUNCA entraba aquí. Este peso grave es
    // justo lo que le faltaba para acercarse a los duros — y NO debe alcanzar ni a
    // ingravidez pura ni a sueño, que son lo contrario (por eso se pregunta por el MODO,
    // no por el género).
    const enOrbita = typeof window.isIngravidezOrbitaMode === "function"
      && window.isIngravidezOrbitaMode();
    const active = Boolean(state.autoComposerEnabled) && Boolean(state.playing)
      && (BED_GENRES.has(genre) || enOrbita);
    if (!active) { if (currentSource) stopBed(1.0); return; }
    if (!loadedOk) {
      if (loading || loadPromise) return;
      loadRumbleBuffers().then((ok) => { if (ok) updateIndustrialRumbleBed(); });
      return;
    }
    // Órbita deja el cuerpo medio-grave al bajo Reese; el rumble solo sostiene el
    // suelo y no debe enmascarar la línea musical.
    const targetGain = enOrbita ? (Number.isFinite(Number(window.ORBITA_RUMBLE_GAIN))
      ? Math.max(0, Math.min(0.6, Number(window.ORBITA_RUMBLE_GAIN))) : 0.12)
      : (generoReal === "fusion" ? 0.10 : (GAIN_BY_GENRE[genre] || 0.26))   // fusión: cama discreta (oído 09-02 'muy sucio')
      // Escala para el A/B de los graves sucios (2026-10-04): window.RUMBLE_CAMA_ESCALA (número; sin él, 1).
      * (Number.isFinite(Number(window.RUMBLE_CAMA_ESCALA)) ? Math.max(0, Number(window.RUMBLE_CAMA_ESCALA)) : 1)
      // El tipo de suelo de la canción (base-compuesta.js, 12-27): en un suelo seco la cama llenaba el silencio tras el bombo.
      * (generoReal === "fusion" || enOrbita ? 1 : (window.BaseCompuesta?.suelo?.(genre)?.cama ?? 1));
    if (!currentSource) {
      // Rumble por "canción". SEMILLA CORREGIDA (2026-08-25): leía
      // `state.autoComposerSongSeed`, que NO EXISTE — nadie la escribe en todo el repo
      // (cazado con el barrido de estado leído-sin-escritor). Caía siempre al fallback
      // `barCounter/64`, un contador que se resetea por ciclo: la cama de rumble no
      // rotaba "por canción" como promete su comentario, se quedaba clavada. La semilla
      // de canción del proyecto es `autoComposerSongCounter` (misma que usan
      // acid-sequence, song-drum-variant y el reroll).
      const seed = Number.isFinite(Number(state.autoComposerSongCounter))
        ? Number(state.autoComposerSongCounter)
        : Math.floor((Number(state.autoComposerBarCounter) || 0) / 64);
      startBed(seed, targetGain);
    } else if (currentGainNode) {
      currentGainNode.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.5);
    }
  }

  window.updateIndustrialRumbleBed = updateIndustrialRumbleBed;
  window.stopIndustrialRumbleBed = function () { stopBed(0.5); };
  if (typeof DEBUG_LOGGING !== "undefined" && DEBUG_LOGGING) console.log("[IndustrialRumbleBed] módulo cargado");
})();
