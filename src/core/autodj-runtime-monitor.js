(function () {
  "use strict";

  // Red de seguridad: los 12 que el subsistema soportaba cuando esta función se escribió.
  // Solo se usa si AutoDJSubsystem aún no ha cargado; la lista REAL se deriva de sus
  // perfiles (ver generosConPerfilPropio) para que no vuelvan a desincronizarse.
  const SUBSISTEMA_SOPORTADO_MINIMO = new Set([
    "house", "techno", "hardtechno", "trance", "goa", "industrial",
    "dnb", "dubstep", "trap", "ambient", "lofi", "rock",
  ]);

  /**
   * Géneros que el subsistema sabe servir = los que tienen entrada en GENRE_PROFILES.
   *
   * Antes esto era una lista escrita a mano de 12 nombres que vivía AQUÍ mientras los
   * perfiles vivían en autodj-subsystem.js. Se añadieron 19 perfiles más (minimal,
   * techhouse, deephouse, acid, gabber, hardcore, psytrance, breakbeat, jungle, electro,
   * ukgarage, hardstyle…) y nadie actualizó la lista → eran INALCANZABLES: el fallbackMap
   * los traducía a su pariente y setGenre() nunca veía su nombre real, así que un minimal
   * se dirigía con la energía y el sawblade de un techno. Derivándola del propio índice de
   * perfiles, añadir un perfil basta para que llegue.
   */
  function generosConPerfilPropio() {
    const perfiles = typeof window !== "undefined"
      && window.AutoDJSubsystem
      && window.AutoDJSubsystem.GENRES;
    if (perfiles && typeof perfiles === "object") {
      const claves = Object.keys(perfiles);
      if (claves.length) return new Set(claves);
    }
    return SUBSISTEMA_SOPORTADO_MINIMO;
  }

  function mapGenreForAutoDjSubsystem(genreKey) {
    const requested = String(genreKey || "mixed").toLowerCase();
    // Mapeamos cada género SIN perfil propio a su vecino idiomático más cercano, en vez de
    // tirar a "house" por defecto (causa de "cambio de género y cae en house").
    // band→rock, urbano→trap, mundo/étnico/orquestal→ambient, electrónicos→su pariente.
    const fallbackMap = {
      mixed: "techno", auto: "techno",
      pop: "rock", punk: "rock", metal: "rock", hardrock: "rock", funkrock: "rock",
      grunge: "rock", blues: "rock", jazz: "rock", reggae: "rock", ska: "rock",
      funk: "rock", soul: "rock", salsa: "rock", latin: "rock", bossanova: "rock",
      reggaeton: "trap", afrobeats: "trap", drill: "trap", hiphop: "trap",
      classical: "ambient", orchestral: "ambient", cinematic: "ambient", newage: "ambient", celtic: "ambient", medieval: "ambient", balkan: "ambient",
      world: "ambient", chillout: "ambient", arabic: "ambient", indian: "ambient", nativeamerican: "ambient",
      // ingravidez SIN entrada caía al último recurso "techno" → BPM 151, theremin
      // + sawblade activos con energía 0.8 ("pad abusivo alto y protagonista") y
      // mastering/EdmEngine de techno en un género de dormir. Ambient es su vecino:
      // theremin etéreo suave (energy 0.3), SIN sierra, BPM lento.
      ingravidez: "ambient", sueno: "ambient", orbita: "goa", palimpsesto: "ambient",   // orbita→goa (2026-08-25): esta es la copia VIVA y estaba DESALINEADA con map-genre-subsystem.js, que ya decía "goa" con su motivo escrito ("la cara de club sideral, más cerca de goa/trance"). Manda esta, así que la intención no se cumplía ni cuando la clave era alcanzable.
      deephouse: "house", techhouse: "house", psytrance: "goa", acid: "techno",
      minimal: "techno", gabber: "hardtechno", hardcore: "hardtechno", edm: "trance",
      synthwave: "trance", breakbeat: "dnb", dark: "industrial",
      drumandbass: "dnb", drum_and_bass: "dnb", "drum-and-bass": "dnb", hard_techno: "hardtechno",
    };
    const soportados = generosConPerfilPropio();
    // El perfil PROPIO manda: solo se traduce lo que el subsistema no sabe servir. Antes el
    // fallbackMap se aplicaba PRIMERO y tapaba el perfil propio (gabber→hardtechno aunque
    // gabber tuviera el suyo). Las entradas del mapa para géneros que ya tienen perfil
    // siguen siendo útiles como degradación: si el subsistema aún no cargó, la lista cae a
    // SUBSISTEMA_SOPORTADO_MINIMO y el pariente vuelve a ser la respuesta correcta.
    if (soportados.has(requested)) return requested;
    // GÉNERO VIRTUAL (2026-08-25): órbita/sueño llegan reescritos a 'ingravidez' desde el
    // setter, así que su fila era inalcanzable. Mismo helper que usan artistic-director y
    // map-genre-subsystem (su gemela). Sin esto, órbita usaba el subsistema de ambient.
    const claveVirtualRM = (typeof window.claveGeneroVirtual === "function")
      ? window.claveGeneroVirtual(fallbackMap, requested) : requested;
    if (claveVirtualRM !== requested && fallbackMap[claveVirtualRM]) {
      const mapeadoVirtual = fallbackMap[claveVirtualRM];
      if (soportados.has(mapeadoVirtual)) return mapeadoVirtual;
    }
    const mapped = fallbackMap[requested] || requested;
    if (soportados.has(mapped)) return mapped;
    return "techno";  // último recurso neutro (antes "house", que sonaba a house ajeno)
  }

  function hashAutoDjMidiNotes(notes = []) {
    let hash = 2166136261 >>> 0;
    for (let i = 0; i < notes.length; i += 1) {
      const note = notes[i] || {};
      const pitch = Math.max(0, Math.min(127, Math.round(Number(note.note ?? note.pitch) || 60)));
      const start = Math.max(0, Math.round(Number(note.startStep) || 0));
      const duration = Math.max(1, Math.round(Number(note.duration ?? note.length) || 1));
      const velocity = Math.max(1, Math.min(127, Math.round(Number(note.velocity) || 96)));
      hash ^= (pitch + (start << 1) + (duration << 2) + (velocity << 3)) >>> 0;
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash.toString(16).padStart(8, "0");
  }

  function isMelodicTrackId(trackId) {
    const id = String(trackId || "").toLowerCase();
    const isDrumLike = typeof window.isDrumLikeInstrument === "function"
      ? window.isDrumLikeInstrument(id, id)
      : /(kick|snare|hat|clap|perc|drum|tom)/.test(id);
    return !isDrumLike && !/(bass|sub|808)/.test(id);
  }

  function getAutoDjPlaybackSnapshot() {
    const state = window.state || {};
    const arrangementState = window.arrangementState || {};
    const STEPS = Number(window.STEPS) || 16;
    const midiClips = window.midiClips || {};
    const step = Math.max(0, Number(state.playbackStepCounter) || 0);
    const bar = Math.floor(step / STEPS);
    const clips = Array.isArray(arrangementState.clips) ? arrangementState.clips : [];
    const managed = clips.filter((clip) => {
      if (!clip || !window.esClipDelMotor(clip)) return false;
      if (typeof window.isAudioArrangementClip === "function" && window.isAudioArrangementClip(clip)) return false;
      return true;
    });
    const melodic = managed.filter((clip) => isMelodicTrackId(clip.trackId));
    const activeNow = melodic.filter((clip) => {
      const start = Number(clip.startBar) || 0;
      const duration = Math.max(1, Number(clip.durationBars) || 1);
      return bar >= start && bar < (start + duration);
    });
    const activeClips = activeNow.map((clip) => {
      const midi = midiClips[clip.midiClipId] || null;
      const notes = Array.isArray(midi?.notes) ? midi.notes : [];
      return {
        id: clip.id,
        track: String(clip.trackId || ""),
        barRange: `${Number(clip.startBar) || 0}-${(Number(clip.startBar) || 0) + Math.max(1, Number(clip.durationBars) || 1)}`,
        patternId: Number(clip.patternId) || 0,
        midiClipId: String(clip.midiClipId || ""),
        notes: notes.length,
        hash: hashAutoDjMidiNotes(notes),
      };
    });
    return {
      playing: Boolean(state.playing),
      autoDj: Boolean(state.autoComposerEnabled),
      genre: state.autoComposerGenre,
      scale: state.autoComposerScale,
      bar,
      step,
      arrangementEnabled: Boolean(arrangementState.enabled),
      clipsTotal: clips.length,
      managedTotal: managed.length,
      activeMelodicClips: activeClips,
    };
  }

  function monitorAutoDj(intervalMs = 2000) {
    const registry = typeof TimerRegistry !== 'undefined' ? TimerRegistry : null;
    if (window._autoDjMonitorInterval) {
      if (registry) {
        registry.clear(window._autoDjMonitorInterval);
      } else {
        clearInterval(window._autoDjMonitorInterval);
      }
      console.log("%c🛑 Monitor Auto DJ detenido", "color: red;");
      window._autoDjMonitorInterval = null;
      return;
    }
    console.log(`%c▶️ Monitor Auto DJ iniciado (cada ${intervalMs}ms) - ejecutar de nuevo para detener`, "color: green;");
    let lastSignature = "";
    let lastBar = -1;
    const callback = () => {
      const state = window.state || {};
      const energy = typeof window.getAutoComposerEnergy01 === "function" ? window.getAutoComposerEnergy01() : 0.5;
      const section = typeof window.getArrangementForStep === "function" ? window.getArrangementForStep(state.playbackStepCounter)?.name : "loop";
      const snap = getAutoDjPlaybackSnapshot();
      const bar = snap.bar;
      const signature = snap.activeMelodicClips.map((clip) => `${clip.track}:${clip.patternId}:${clip.hash}`).join("|");
      const changed = signature && signature !== lastSignature;
      if (signature) lastSignature = signature;
      if (bar === lastBar && !changed) return;
      lastBar = bar;
      console.log(
        `%c[Bar ${bar}] ${state.autoComposerGenre} | ${section} | Energy: ${Math.round(energy * 100)}% | Scale: ${state.autoComposerScale} | Clips:${snap.activeMelodicClips.length}${changed ? " | Δmelody" : ""}`,
        "color: #00bcd4;"
      );
      if (snap.activeMelodicClips.length && changed) {
        console.table(snap.activeMelodicClips);
      }
    };
    if (registry) {
      window._autoDjMonitorInterval = registry.setInterval(callback, intervalMs, "monitor");
    } else {
      window._autoDjMonitorInterval = setInterval(callback, intervalMs);
    }
  }

  window.AutoDjRuntimeMonitor = Object.freeze({
    mapGenreForAutoDjSubsystem,
    hashAutoDjMidiNotes,
    getAutoDjPlaybackSnapshot,
    monitorAutoDj,
  });

  window.getAutoDjPlaybackSnapshot = getAutoDjPlaybackSnapshot;
  window.monitorAutoDj = monitorAutoDj;
})();
