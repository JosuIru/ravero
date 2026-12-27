/**
 * ============================================================================
 * EXPORT MIDI — Standard MIDI File (Format 1) desde el arrangement generado
 * ============================================================================
 *
 * El motor es simbólico, así que el MIDI sale LIMPIO y con la estructura real
 * (a diferencia de los generadores por difusión, cuyo MIDI es pobre en
 * polifonía). Recorre los clips del arrangement y vuelca:
 *   - Clips melódicos: window.midiClips[midiClipId].notes  (pitch/startStep/
 *     durationSteps/velocity) → una pista MIDI por track del arrangement.
 *   - Clips de batería: el patrón del PatternBank (steps 0/1 + velocity 0..1) →
 *     una pista de percusión en el canal 10 (índice 9) con notas GM.
 *
 * Resolución temporal (VERIFICADA contra el motor):
 *   PPQ (division) = 480 ticks por NEGRA.
 *   16 steps por compás, 4 steps por beat  → 120 ticks por step.
 *   1 compás = 1920 ticks.
 */
(function () {
  'use strict';

  const PPQ = 480;                 // ticks por negra (estándar)
  const STEPS_PER_BAR = 16;
  const STEPS_PER_BEAT = 4;
  const TICKS_PER_STEP = PPQ / STEPS_PER_BEAT;   // 120
  const TICKS_PER_BAR = TICKS_PER_STEP * STEPS_PER_BAR; // 1920
  const DRUM_CHANNEL = 9;          // canal 10 (0-indexed) = percusión GM

  // Mapa de track de batería → nota GM. Espejo de getTrackBaseNote pero
  // self-contained para no acoplar el exportador a la cadena de arrangement.
  const DRUM_GM_NOTE = [
    [/kick|bd|808/, 36],   // Bass Drum 1 / Kick
    [/snare|sd/, 38],      // Acoustic Snare
    [/clap/, 39],          // Hand Clap
    [/hihat|hat|hh/, 42],  // Closed Hi-Hat
    [/openhat|ohh/, 46],   // Open Hi-Hat
    [/tom/, 45],           // Low Tom
    [/ride/, 51],          // Ride Cymbal
    [/crash|cymbal/, 49],  // Crash Cymbal
    [/perc|conga|bongo|cowbell|shaker|rim|clave/, 37], // Side Stick (genérico)
  ];

  const DRUM_TRACK_RE = /(kick|snare|hihat|hat|clap|tom|perc|cymbal|ride|crash|drum|808|909|shaker|cowbell|conga|bongo)/i;

  function isDrumTrack(trackId) {
    return DRUM_TRACK_RE.test(String(trackId || ''));
  }

  function drumNoteFor(trackId) {
    const lower = String(trackId || '').toLowerCase();
    for (const [re, note] of DRUM_GM_NOTE) {
      if (re.test(lower)) return note;
    }
    return 38;
  }

  // ---- escritura de bytes ----------------------------------------------------

  function writeVarLen(value) {
    // cantidad de longitud variable MIDI (7 bits por byte, MSB de continuación)
    let buffer = value & 0x7f;
    const bytes = [];
    // eslint-disable-next-line no-cond-assign
    while ((value >>= 7)) {
      buffer <<= 8;
      buffer |= (value & 0x7f) | 0x80;
    }
    while (true) {
      bytes.push(buffer & 0xff);
      if (buffer & 0x80) buffer >>= 8;
      else break;
    }
    return bytes;
  }

  function strBytes(text) {
    const bytes = [];
    for (let i = 0; i < text.length; i += 1) bytes.push(text.charCodeAt(i) & 0xff);
    return bytes;
  }

  function uint32(value) {
    return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
  }

  // Empaqueta una lista de eventos {tick, bytes} (ya ordenada) en un MTrk.
  function buildTrackChunk(events, nameMeta) {
    const body = [];
    if (nameMeta) {
      const nameBytes = strBytes(String(nameMeta).slice(0, 64));
      body.push(0x00, 0xff, 0x03, ...writeVarLen(nameBytes.length), ...nameBytes);
    }
    let lastTick = 0;
    for (const event of events) {
      const delta = Math.max(0, event.tick - lastTick);
      lastTick = event.tick;
      body.push(...writeVarLen(delta), ...event.bytes);
    }
    // End of Track
    body.push(0x00, 0xff, 0x2f, 0x00);
    return [...strBytes('MTrk'), ...uint32(body.length), ...body];
  }

  // Ordena por tick; a igual tick, los note-off (0x80) van antes que los
  // note-on (0x90) para no solapar notas repetidas en la misma posición.
  function sortEvents(events) {
    return events
      .map((event, index) => ({ event, index }))
      .sort((a, b) => {
        if (a.event.tick !== b.event.tick) return a.event.tick - b.event.tick;
        const aOff = (a.event.bytes[0] & 0xf0) === 0x80 ? 0 : 1;
        const bOff = (b.event.bytes[0] & 0xf0) === 0x80 ? 0 : 1;
        if (aOff !== bOff) return aOff - bOff;
        return a.index - b.index; // estable
      })
      .map((wrapped) => wrapped.event);
  }

  function clampMidi(value) {
    return Math.max(0, Math.min(127, Math.round(Number(value) || 0)));
  }

  // ---- recolección de notas desde el arrangement -----------------------------

  // Devuelve { trackId: [{tick, bytes}] } con note-on/off por track con contenido.
  // `compases`: dónde acaba la canción. El AutoDJ siembra por delante (pides 64 y el arrangement llega al 72): sin
  // el corte, el .mid duraba más de lo pedido. Lo que suena al llegar al final se apaga justo ahí.
  function collectTrackEvents(arrangementState, compases = Infinity) {
    const finEnTicks = compases * TICKS_PER_BAR;
    const midiClips = window.midiClips || {};
    const byTrack = new Map();
    let melodicChannel = 0;
    const channelByTrack = new Map();

    function channelFor(trackId, drum) {
      if (drum) return DRUM_CHANNEL;
      if (channelByTrack.has(trackId)) return channelByTrack.get(trackId);
      // saltar el canal 9 (percusión) al asignar canales melódicos
      if (melodicChannel === DRUM_CHANNEL) melodicChannel += 1;
      const channel = Math.min(15, melodicChannel);
      melodicChannel += 1;
      channelByTrack.set(trackId, channel);
      return channel;
    }

    function pushNote(trackId, channel, note, velocity, startTick, durationTicks) {
      if (startTick >= finEnTicks) return;
      if (!byTrack.has(trackId)) byTrack.set(trackId, []);
      const events = byTrack.get(trackId);
      const safeNote = clampMidi(note);
      const onVel = Math.max(1, clampMidi(velocity));
      events.push({ tick: startTick, bytes: [0x90 | channel, safeNote, onVel] });
      events.push({ tick: Math.min(finEnTicks, startTick + Math.max(1, durationTicks)), bytes: [0x80 | channel, safeNote, 0] });
    }

    const clips = Array.isArray(arrangementState.clips) ? arrangementState.clips : [];
    for (const clip of clips) {
      if (!clip || clip.muted) continue;
      const trackId = String(clip.trackId || 'track');
      const startBar = Number(clip.startBar) || 0;
      if (startBar >= compases) continue;
      const durationBars = Math.max(1, Number(clip.durationBars) || 1);
      const barTick = startBar * TICKS_PER_BAR;

      // 1) clip melódico con notas MIDI
      const midiClip = clip.midiClipId ? midiClips[clip.midiClipId] : null;
      if (midiClip && Array.isArray(midiClip.notes) && midiClip.notes.length) {
        const drum = isDrumTrack(trackId);
        const channel = channelFor(trackId, drum);
        for (const note of midiClip.notes) {
          // subStep: fracción de paso que el editor guarda aparte (snap 1/32, humanize)
          // y que el motor convierte en tiempo real. En MIDI hay resolución de ticks de
          // sobra, así que se suma aquí — sin esto el .mid exportado sonaba cuantizado a
          // 1/16 aunque la sesión tuviera el matiz.
          // EN TICKS DESDE EL MODELO (2026-11-03, PLAN-DIEZ F5.4): resolucion-de-clip.js usa la misma PPQ (480),
          // así que un clip en ticks sale 1:1 y uno de pasos da la cuenta de siempre (paso + subStep) × 120.
          const resolucion = window.ResolucionDeClip;
          const inicioEnTicks = resolucion.inicioEnTicks(note, midiClip);
          const duracionEnTicks = Math.max(TICKS_PER_STEP, resolucion.duracionEnTicks(note, midiClip) || TICKS_PER_STEP);
          const pitch = drum ? drumNoteFor(trackId) : clampMidi(note.pitch);
          pushNote(
            trackId,
            channel,
            pitch,
            Number.isFinite(Number(note.velocity)) ? note.velocity : 100,
            barTick + inicioEnTicks,
            duracionEnTicks,
          );
        }
        continue;
      }

      // 2) clip de batería resuelto por el PatternBank (steps 0/1 + velocity 0..1)
      if (isDrumTrack(trackId) && window.PatternBank && typeof window.PatternBank.getPattern === 'function') {
        const pattern = window.PatternBank.getPattern(trackId, Number(clip.patternId) || 0);
        const steps = pattern && Array.isArray(pattern.steps) ? pattern.steps : null;
        if (steps && steps.length) {
          const note = drumNoteFor(trackId);
          const channel = DRUM_CHANNEL;
          const patternLen = steps.length;
          for (let bar = 0; bar < durationBars; bar += 1) {
            for (let step = 0; step < patternLen; step += 1) {
              if (!steps[step]) continue;
              const vel = pattern.velocity && Number.isFinite(Number(pattern.velocity[step]))
                ? Math.round(Number(pattern.velocity[step]) * 127)
                : 100;
              const tick = (startBar + bar) * TICKS_PER_BAR + step * TICKS_PER_STEP;
              pushNote(trackId, channel, note, vel, tick, TICKS_PER_STEP);
            }
          }
        }
      }
    }

    return byTrack;
  }

  // ---- API -------------------------------------------------------------------

  /** @param {{compases?: number}} [opciones] sin `compases`, el arrangement entero (la mesa). */
  function buildMidiBlob({ compases } = {}) {
    const arrangementState = window._arrangementState && window._arrangementState.arrangementState;
    if (!arrangementState) return null;
    const byTrack = collectTrackEvents(arrangementState, compases > 0 ? compases : Infinity);
    if (!byTrack.size) return null;

    const bpm = Math.max(20, Math.min(300, Number(window.state && window.state.bpm) || 120));
    const microsecondsPerBeat = Math.round(60000000 / bpm);

    // Pista 0 (conductor): tempo + signatura 4/4.
    const conductor = [
      { tick: 0, bytes: [0xff, 0x51, 0x03, (microsecondsPerBeat >> 16) & 0xff, (microsecondsPerBeat >> 8) & 0xff, microsecondsPerBeat & 0xff] },
      { tick: 0, bytes: [0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08] },
    ];

    const trackChunks = [buildTrackChunk(conductor, 'Ravero')];
    for (const [trackId, events] of byTrack) {
      trackChunks.push(buildTrackChunk(sortEvents(events), trackId));
    }

    const numTracks = trackChunks.length;
    const header = [
      ...strBytes('MThd'), ...uint32(6),
      0x00, 0x01,                          // format 1
      (numTracks >> 8) & 0xff, numTracks & 0xff,
      (PPQ >> 8) & 0xff, PPQ & 0xff,        // division (ticks por negra)
    ];

    const allBytes = header.concat(...trackChunks);
    return new Blob([new Uint8Array(allBytes)], { type: 'audio/midi' });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function exportArrangementMidi() {
    let blob = null;
    try {
      blob = buildMidiBlob();
    } catch (err) {
      console.error('[MidiExport] error construyendo el MIDI:', err);
      if (typeof window.showToast === 'function') window.showToast('Error al exportar MIDI', { severity: 'error' });
      return false;
    }
    if (!blob) {
      if (typeof window.showToast === 'function') {
        window.showToast('No hay arrangement que exportar todavía', { severity: 'info' });
      }
      return false;
    }
    downloadBlob(blob, 'ravero.mid');
    if (typeof window.showToast === 'function') {
      window.showToast('MIDI exportado', { severity: 'success', autoCloseMs: 3500 });
    }
    return true;
  }

  window.MidiExport = { exportArrangementMidi, buildMidiBlob };
  // Alias global para handlers/onclick legacy.
  window.exportArrangementMidi = exportArrangementMidi;
})();
