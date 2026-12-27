/**
 * AutoDJRuntimeInspector
 *
 * Observability layer for maintenance/debugging. It is intentionally passive:
 * no timers, no audio graph probes, no scheduling hooks. Everything is computed
 * on demand from existing state, clips, composition traces and voice traces.
 */
(function () {
  "use strict";

  const DEFAULT_LIMITS = {
    tracks: 80,
    voices: 80,
    clips: 120,
    warnings: 40,
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function safeArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function nowStep() {
    const steps = Number(window.STEPS) || 16;
    return Math.max(0, Math.floor(Number(window.state?.playbackStepCounter) || 0)) % steps;
  }

  function absoluteStep() {
    return Math.max(0, Math.floor(Number(window.state?.playbackStepCounter) || 0));
  }

  function currentBar() {
    const steps = Number(window.STEPS) || 16;
    return Math.floor(absoluteStep() / steps);
  }

  function normalizeRole(trackId, traceRole) {
    const raw = String(traceRole || trackId || "unknown").toLowerCase();
    if (/kick/.test(raw)) return "kick";
    if (/snare|clap|rim/.test(raw)) return "snare";
    if (/hat|ride|crash|cymbal|shaker/.test(raw)) return "hihat";
    if (/bass|sub|rumble|808/.test(raw)) return "bass";
    if (/lead|solo|melody|riff|stab/.test(raw)) return "lead";
    if (/pad|string|choir|drone/.test(raw)) return "pad";
    if (/chord|keys|piano|organ|rhodes/.test(raw)) return "chords";
    if (/arp/.test(raw)) return "arp";
    if (/perc|conga|bongo|djembe|darbuka|metal/.test(raw)) return "perc";
    return raw || "unknown";
  }

  function bandFor(trackId, instrument, role) {
    const haystack = `${trackId || ""} ${instrument || ""} ${role || ""}`.toLowerCase();
    if (/kick|bass|sub|808|rumble|reese|upright|tuba/.test(haystack)) return "low";
    if (/snare|clap|rim|perc|conga|bongo|djembe|darbuka|metal/.test(haystack)) return "transient";
    if (/hat|cymbal|shaker|ride|crash|bell|glass|pluck|supersaw|acid|stab|arp/.test(haystack)) return "high";
    return "mid";
  }

  function getTrackList(limit) {
    const out = [];
    const seen = new Set();
    const add = (track) => {
      const id = String(track || "").trim();
      if (!id || seen.has(id) || out.length >= limit) return;
      seen.add(id);
      out.push(id);
    };
    try { safeArray(window.getPlaybackTracksCache?.()).forEach(add); } catch (_e) { window.RedDeFallos?.avisar(_e, 'forEach'); }
    Object.keys(window.state?.channels || {}).forEach(add);
    safeArray(window.TRACKS).forEach(add);
    safeArray(window.arrangementState?.clips).forEach((clip) => add(clip?.trackId));
    return out;
  }

  function getMidiClipFor(clip) {
    if (!clip?.midiClipId) return null;
    try {
      if (typeof window.getMidiClip === "function") return window.getMidiClip(clip.midiClipId);
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'runtime-inspector.js · getMidiClipFor'); }
    return window.midiClips?.[clip.midiClipId] || null;
  }

  function getTrace(clip, midiClip) {
    try {
      if (window.AutoDJCompositionTrace?.getTraceForClip) {
        return window.AutoDJCompositionTrace.getTraceForClip(clip);
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'runtime-inspector.js · getTrace'); }
    return midiClip?.__compositionTrace || clip?.__compositionTrace || null;
  }

  function getActiveClip(trackId, absStep) {
    try {
      if (typeof window.getActiveArrangementClipForTrack === "function") {
        return window.getActiveArrangementClipForTrack(trackId, absStep);
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'runtime-inspector.js · getActiveClip'); }
    const steps = Number(window.STEPS) || 16;
    const bar = Math.floor(Math.max(0, Number(absStep) || 0) / steps);
    return safeArray(window.arrangementState?.clips).find((clip) => {
      if (!clip || clip.muted || String(clip.trackId || "") !== String(trackId)) return false;
      const start = Number(clip.startBar) || 0;
      const end = start + Math.max(1, Number(clip.durationBars) || 1);
      return bar >= start && bar < end;
    }) || null;
  }

  function channelInfo(trackId) {
    const ch = window.state?.channels?.[trackId] || {};
    const volume = Number(ch.volume);
    return {
      muted: Boolean(ch.muted || window.state?.muted?.has?.(trackId)),
      solo: Boolean(ch.solo || window.state?.soloed?.has?.(trackId)),
      volume: Number.isFinite(volume) ? volume : null,
      pan: Number.isFinite(Number(ch.pan)) ? Number(ch.pan) : null,
      instrument: String(ch.instrument || ""),
    };
  }

  function noteStats(midiClip) {
    const notes = safeArray(midiClip?.notes);
    if (!notes.length) return { count: 0, minPitch: null, maxPitch: null };
    let minPitch = Infinity;
    let maxPitch = -Infinity;
    for (const note of notes) {
      const pitch = Number(note?.pitch ?? note?.note);
      if (!Number.isFinite(pitch)) continue;
      minPitch = Math.min(minPitch, pitch);
      maxPitch = Math.max(maxPitch, pitch);
    }
    return {
      count: notes.length,
      minPitch: minPitch === Infinity ? null : minPitch,
      maxPitch: maxPitch === -Infinity ? null : maxPitch,
    };
  }

  function recentVoices(limit) {
    const voices = safeArray(window.__voiceTrace).slice(-limit);
    return voices.map((voice) => ({
      track: String(voice?.track || ""),
      role: normalizeRole(voice?.track),
      route: String(voice?.ruta || voice?.route || ""),
      instrument: String(voice?.instrument || voice?.bank || ""),
      pitch: Number.isFinite(Number(voice?.pitch)) ? Number(voice.pitch) : null,
      velocity: Number.isFinite(Number(voice?.velocity)) ? Number(voice.velocity) : null,
      at: voice?.at || voice?.time || null,
    }));
  }

  function explainTrack(trackId, options = {}) {
    const abs = Number.isFinite(Number(options.absoluteStep)) ? Number(options.absoluteStep) : absoluteStep();
    const ch = channelInfo(trackId);
    const clip = getActiveClip(trackId, abs);
    const midiClip = getMidiClipFor(clip);
    const trace = getTrace(clip, midiClip);
    const stats = noteStats(midiClip);
    const role = normalizeRole(trackId, trace?.role);
    const instrument = ch.instrument || String(trace?.instrument || trackId);
    const voices = recentVoices(40).filter((voice) => voice.track === trackId);
    const midiRequired = !/^(kick|snare|hihat|perc)$/.test(role)
      && (clip?.type === "midi" || Boolean(clip?.midiClipId));
    const reasons = [];

    if (ch.muted) reasons.push("channel-muted");
    if (Number.isFinite(ch.volume) && ch.volume <= 0.001) reasons.push("volume-zero");
    if (!clip) reasons.push("no-active-clip");
    if (clip?.muted) reasons.push("clip-muted");
    if (clip && !midiClip && midiRequired) reasons.push("missing-midi-clip");
    if (midiClip && stats.count === 0) reasons.push("empty-midi");
    const recentVoiceExpected = stats.count > 0 || (midiRequired && !/^(kick|snare|hihat|perc)$/.test(role));
    if (!voices.length && clip && recentVoiceExpected && !ch.muted && !(Number.isFinite(ch.volume) && ch.volume <= 0.001)) {
      reasons.push("not-triggered-in-recent-trace");
    }

    const audible = voices.some((voice) => voice.route === "sample" || voice.route === "SYNTH" || voice.route === "synth");
    const state = audible ? "audible"
      : (reasons.length ? "not-audible" : "unknown");

    return {
      track: String(trackId),
      state,
      role,
      band: bandFor(trackId, instrument, role),
      channel: ch,
      activeClip: clip ? {
        id: String(clip.id || ""),
        trackId: String(clip.trackId || ""),
        startBar: Number(clip.startBar) || 0,
        durationBars: Math.max(1, Number(clip.durationBars) || 1),
        muted: Boolean(clip.muted),
        midiClipId: String(clip.midiClipId || ""),
      } : null,
      midi: stats,
      trace: trace ? {
        generator: String(trace.generator || ""),
        role: String(trace.role || ""),
        genre: String(trace.genre || ""),
        section: String(trace.section || ""),
        noteHash: String(trace.noteHash || ""),
      } : null,
      recentVoiceCount: voices.length,
      lastVoice: voices.length ? voices[voices.length - 1] : null,
      reasons,
    };
  }

  function buildWarnings(tracks, limits) {
    const warnings = [];
    const byBand = tracks.reduce((acc, track) => {
      if (track.state === "not-audible") return acc;
      acc[track.band] = acc[track.band] || [];
      acc[track.band].push(track.track);
      return acc;
    }, {});
    for (const [band, list] of Object.entries(byBand)) {
      const cap = band === "low" ? 4 : (band === "transient" ? 5 : 7);
      if (list.length > cap) warnings.push({ type: "masking-risk", band, tracks: list.slice(0, 12) });
    }
    for (const track of tracks) {
      if (track.reasons.includes("missing-midi-clip") || track.reasons.includes("empty-midi")) {
        warnings.push({ type: "silent-track", track: track.track, reasons: track.reasons.slice() });
      }
      if (track.reasons.includes("not-triggered-in-recent-trace")) {
        warnings.push({ type: "expected-but-not-recently-audible", track: track.track, role: track.role });
      }
    }
    const voiceDebug = window.__voiceDebug;
    if (voiceDebug) {
      const inst = Number(voiceDebug.instrument);
      const maxInst = Number(voiceDebug.maxInstrument);
      if (Number.isFinite(inst) && Number.isFinite(maxInst) && maxInst > 0 && inst >= maxInst * 0.9) {
        warnings.push({ type: "voice-pool-near-limit", instrument: inst, maxInstrument: maxInst });
      }
    }
    return warnings.slice(0, limits.warnings);
  }

  // Salud del TRANSPORTE/scheduler — sin probes de audio (solo lee números). Directamente útil
  // para el SILENCIO "con todo sano": si el reloj deja de disparar pese a estar playing y con
  // gains/voces OK, aquí se ve. El mecanismo confirmado: el scheduler solo dispara si
  // nextNoteTime < ctxTime + scheduleAhead; si nextNoteTime queda MÁS allá de esa ventana, el
  // while no corre → NO se programa nada → silencio con el timer vivo.
  function buildTransportHealth() {
    const s = window.state || {};
    const ctx = window.audioCtx || null;
    const ctxTime = ctx && Number.isFinite(ctx.currentTime) ? ctx.currentTime : null;
    const nextNoteTime = Number(s.nextNoteTime);
    const scheduleAhead = Number(s.scheduleAhead);
    const lagMs = (ctxTime != null && Number.isFinite(nextNoteTime))
      ? Math.round((ctxTime - nextNoteTime) * 1000) : null;
    const beyondWindow = (ctxTime != null && Number.isFinite(nextNoteTime) && Number.isFinite(scheduleAhead))
      ? (nextNoteTime > ctxTime + scheduleAhead + 0.0005) : null;
    const playing = Boolean(s.playing);
    const timerAlive = Boolean(s.timerId);
    let health = "ok";
    if (playing) {
      if (!timerAlive && !window.transportWorkletReady) health = "no-timer";
      else if (beyondWindow) health = "next-note-beyond-window"; // ← la causa del silencio que vimos
      else if (lagMs != null && lagMs > 300) health = "scheduler-behind";
    }
    return {
      health, playing, timerAlive,
      ctxState: ctx ? ctx.state : null,
      lagMs, scheduleAheadMs: Number.isFinite(scheduleAhead) ? Math.round(scheduleAhead * 1000) : null,
      beyondWindow,
    };
  }

  function getNow(options = {}) {
    const limits = { ...DEFAULT_LIMITS, ...(options.limits || {}) };
    const abs = Number.isFinite(Number(options.absoluteStep)) ? Number(options.absoluteStep) : absoluteStep();
    const tracks = getTrackList(limits.tracks).map((track) => explainTrack(track, { absoluteStep: abs }));
    const voices = recentVoices(limits.voices);
    const state = window.state || {};
    return {
      generatedAt: Date.now(),
      bar: Math.floor(abs / (Number(window.STEPS) || 16)),
      step: abs % (Number(window.STEPS) || 16),
      absoluteStep: abs,
      playing: Boolean(state.playing),
      genre: String(state.autoComposerGenre || ""),
      pendingGenre: String(state.autoComposerPendingGenre || ""),
      recipe: state.autoComposerSongRecipe ? { ...state.autoComposerSongRecipe } : null,
      scale: String(state.autoComposerScale || ""),
      bpm: Number.isFinite(Number(state.bpm)) ? Number(state.bpm) : null,
      songSpace: state.autoComposerSongSpace ? { ...state.autoComposerSongSpace } : null,
      songVariant: Number.isFinite(Number(state.autoComposerSongVariant)) ? Number(state.autoComposerSongVariant) : null,
      hardtechnoVariant: state.hardtechnoVariant || null,
      voicePool: window.__voiceDebug ? {
        instrument: Number(window.__voiceDebug.instrument),
        drum: Number(window.__voiceDebug.drum),
        maxInstrument: Number(window.__voiceDebug.maxInstrument),
      } : null,
      transport: buildTransportHealth(),
      tracks,
      recentVoices: voices,
      warnings: buildWarnings(tracks, limits),
    };
  }

  function exportReport(options = {}) {
    const now = getNow(options);
    const activeTracks = now.tracks.filter((track) => track.state === "audible" || track.activeClip);
    return {
      ...now,
      summary: {
        activeTracks: activeTracks.length,
        audibleTracks: now.tracks.filter((track) => track.state === "audible").length,
        notAudibleTracks: now.tracks.filter((track) => track.state === "not-audible").length,
        recentVoices: now.recentVoices.length,
        warnings: now.warnings.length,
      },
    };
  }

  window.AutoDJRuntimeInspector = {
    getNow,
    explainTrack,
    exportReport,
  };

  if (typeof DEBUG_LOGGING !== "undefined" && DEBUG_LOGGING) {
    console.log("[AutoDJRuntimeInspector] cargado");
  }
})();
