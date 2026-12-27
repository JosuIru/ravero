#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn, spawnSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_GENRES = ['rock', 'jazz', 'arabic', 'ambient', 'techno'];

function parseArgs(argv) {
  const args = {
    genres: DEFAULT_GENRES,
    bars: 64,
    port: 8765,
    keepSnapshots: false,
    semilla: 0,
    knobs: null,
    outDir: path.join(os.tmpdir(), 'mesa-autodj-snapshots'),
  };
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--knobs') {
      // Knobs de A/B: --knobs '{"MI_FLAG":false}'. Se aplican ANTES de que arranque la
      // app, junto a la semilla. Con esto un cambio de composición se puede adjudicar:
      // dos snapshots, misma semilla y receta, el knob como única diferencia.
      try { args.knobs = JSON.parse(String(argv[i + 1] || 'null')); } catch (e) { args.knobs = null; }
      i += 1;
    } else if (arg === '--semilla') {
      // SEMILLA (2026-08-09) — Y LA RECETA IMPORTA MÁS QUE LA SEMILLA, que fue el
      // hallazgo. Sembrar Math.random NO basta: dos snapshots con la MISMA semilla
      // salieron con recetas distintas ("vhs-ballad" vs "outrun") y hasta escalas
      // distintas, porque el orden en que se consume la aleatoriedad depende de eventos
      // asíncronos (carga de bancos, red) y basta una llamada de más para desalinear
      // toda la secuencia. Eso explica por qué NADA reproducía en este repo.
      // Con `--semilla N --receta X` sí: medido en synthwave, dos pasadas dieron la
      // misma receta, la misma escala y 507 vs 512 notas (1%), y el detector dio 6,6% vs
      // 6,7% de 2ª menor — reproducible. Solo cambia la tónica, que es una transposición
      // y no afecta a nada relativo (choques, intervalos, registro).
      // ASÍ SE ADJUDICA UN CAMBIO DE COMPOSICIÓN: dos snapshots con misma semilla Y
      // misma receta, y pathology-detectors sobre ambos. Las sondas que cuentan pasos
      // sonando en tiempo real NO valen: no reproducen ni sembradas.
      args.semilla = Math.round(Number(argv[i + 1]) || 0);
      i += 1;
    } else if (arg === '--genres') {
      args.genres = String(argv[i + 1] || '').split(',').map((g) => g.trim()).filter(Boolean);
      i += 1;
    } else if (arg === '--receta') {
      args.receta = String(argv[i + 1] || '');
      i += 1;
    } else if (arg === '--bars') {
      args.bars = Math.max(8, Math.round(Number(argv[i + 1]) || args.bars));
      i += 1;
    } else if (arg === '--port') {
      args.port = Math.max(1024, Math.round(Number(argv[i + 1]) || args.port));
      i += 1;
    } else if (arg === '--out-dir') {
      args.outDir = path.resolve(argv[i + 1] || args.outDir);
      i += 1;
    } else if (arg === '--keep-snapshots') {
      args.keepSnapshots = true;
    }
  }
  return args;
}

function waitForHttp(url, timeoutMs = 10000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      http.get(url, (res) => {
        res.resume();
        resolve();
      }).on('error', (err) => {
        if (Date.now() - started > timeoutMs) reject(err);
        else setTimeout(tick, 150);
      });
    };
    tick();
  });
}

function startServer(port) {
  const proc = spawn('python3', ['scripts/dev-server-nocache.py', String(port)], {
    cwd: REPO_ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const logs = [];
  proc.stdout.on('data', (chunk) => logs.push(String(chunk)));
  proc.stderr.on('data', (chunk) => logs.push(String(chunk)));
  proc.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[browser-audit] dev server exited with code ${code}`);
      if (logs.length) console.error(logs.join(''));
    }
  });
  return proc;
}

async function runGenre(page, genre, bars, receta) {
  const resultadoDeCompases = await page.evaluate(async ({ genre, bars, receta }) => {
    const STEPS = window.STEPS || 16;
    // Género VÁLIDO: un typo en --genres correría igual con fallbacks silenciosos
    // y auditaría otra cosa. Mejor reventar aquí con la lista real.
    const allGenres = Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) ? window.AUTO_COMPOSER_ALL_GENRES : [];
    if (allGenres.length && !allGenres.includes(genre)) {
      throw new Error(`género desconocido "${genre}" (no está en AUTO_COMPOSER_ALL_GENRES)`);
    }
    if (window.audioCtx && window.audioCtx.state !== 'running') {
      try { await window.audioCtx.resume(); } catch (_err) {}
    }
    // SIN DJ crossfade en la auditoría: con playing=true, applyAutoComposerGenreImmediate
    // entraría en modo crossfade (aplicación DIFERIDA ~6s + autoComposerGenreBlend≠0
    // durante la simulación) → el snapshot auditaría material MEZCLADO de dos géneros.
    window.AUTODJ_DJ_BLEND = false;
    // RECETA FIJADA (2026-08-05): si se pasa --receta, se fija el palo/subestilo para que
    // la sonda mida SIEMPRE el mismo caso. Sin esto, verificar un cambio que solo actúa en
    // ciertas recetas depende del sorteo: midiendo el picado del flamenco cayeron cuatro
    // snapshots seguidos en palos hondos, justo donde el cambio no debe notarse.
    if (receta && typeof window.forceSongRecipe === 'function') window.forceSongRecipe(receta);
    window.pickNextAutoComposerGenre = () => genre;
    if (typeof window.setAutoComposerGenre === 'function') {
      window.setAutoComposerGenre(genre, { apply: 'immediate' });
    } else {
      window.state.autoComposerGenre = genre;
    }
    const effectiveGenre = String(window.state.autoComposerGenre || genre).toLowerCase();
    if (genre === 'sueno') {
      window.state.autoComposerSuenoMode = true;
      window.state.autoComposerOrbitaMode = false;
    } else if (genre === 'orbita') {
      window.state.autoComposerOrbitaMode = true;
      window.state.autoComposerSuenoMode = false;
    }
    window.state.autoComposerPendingGenre = null;
    window.state.autoComposerGenreManualLock = true;
    window.state.autoComposerLockedGenre = effectiveGenre;
    window.state.autoComposerEnabled = true;
    window.state.autoComposerSongwriterMode = true;
    window.state.autoComposerSongLengthBars = Math.max(64, bars);
    window.state.autoComposerLongFormBars = Math.max(64, bars);
    window.state.playing = true;
    window.state.playbackStepCounter = 0;
    if (typeof window.setAutoComposerEnabled === 'function') {
      try { window.setAutoComposerEnabled(true); } catch (_err) {}
    }
    if (typeof window.applyAutoComposerGenreImmediate === 'function') {
      try { window.applyAutoComposerGenreImmediate(genre); } catch (_err) {}
    }
    if (typeof window.ensureAutoDjHandsFreeState === 'function') {
      try { window.ensureAutoDjHandsFreeState({ forceSeed: true, seedBars: Math.max(64, bars) }); } catch (_err) {}
    }
    if (typeof window.ensureAutoDjArrangementSeed === 'function') {
      try { window.ensureAutoDjArrangementSeed({ bars: Math.max(64, bars) }); } catch (_err) {}
    }
    // LÍNEA DE TIEMPO POR COMPÁS (2026-07-25). El snapshot era una FOTO: `channelState` se
    // lee en UN instante y eso no distingue "roto" de "descansando" — de ahí salieron 3 de
    // los 4 falsos positivos de eval:patologias (acusar al lead de mudo cuando el instante
    // caía en el outro; leer autoComposerPhraseRoot como si fuera la tonalidad cuando en
    // los géneros no-banda se reasigna a mitad de canción). El bucle de compases ya está
    // aquí: muestrear dentro sale casi gratis y convierte la foto en PELÍCULA. Con esto se
    // ven parpadeos, rachas mudas y raíces que se mueven — cosas invisibles en un instante.
    const linea = [];
    for (let bar = 0; bar < bars; bar += 1) {
      window.state.autoComposerGenre = effectiveGenre;
      if (genre === 'sueno') window.state.autoComposerSuenoMode = true;
      if (genre === 'orbita') window.state.autoComposerOrbitaMode = true;
      window.state.autoComposerPendingGenre = null;
      window.state.playing = true;
      window.state.playbackStepCounter = bar * STEPS;
      try { window.runAutoComposerBar?.(); } catch (_err) {}
      try { window.runAutoDjBarMaintenance?.(bar); } catch (_err) {}
      if (bar % 4 === 0) {
        try { window.refreshAutoDjMelodicClipsUnified?.(); } catch (_err) {}
      }
      try {
        const volumenes = {};
        const canales = window.state.channels || {};
        for (const idPista of Object.keys(canales)) {
          const canal = canales[idPista];
          if (!canal) continue;
          const volumen = Number(canal.volume);
          if (Number.isFinite(volumen)) volumenes[idPista] = Math.round(volumen * 1000) / 1000;
        }
        // La SECCIÓN de banda (verse/chorus/bridge…), que es la que decide el reparto de
        // instrumentos. Ojo: getArrangementContextForStep().section devuelve un OBJETO, no
        // un nombre — usarlo daba "[object Object]" y dejaba la sección inservible.
        // getBandCurrentSection es la misma fuente que consulta la orquestación.
        let seccion = null;
        try {
          const info = window.getBandCurrentSection?.(effectiveGenre, bar);
          if (info && typeof info.section === 'string') seccion = info.section;
        } catch (_err) { seccion = null; }
        linea.push({
          bar,
          fase: window.state.autoComposerMacroPhase || null,
          seccion,
          // La RAÍZ viaja por compás a propósito: en no-banda se reasigna dentro de la
          // canción, y sin verla moverse cualquier juicio de tonalidad es una conjetura.
          raiz: Number.isFinite(Number(window.state.autoComposerPhraseRoot))
            ? Number(window.state.autoComposerPhraseRoot) : null,
          keyShift: Number(window.state.autoComposerKeyShift) || 0,
          volumenes,
        });
      } catch (_err) { /* la línea de tiempo es diagnóstico: nunca debe tumbar la auditoría */ }
    }
    if (Array.isArray(window.arrangementState?.clips)) {
      for (const clip of window.arrangementState.clips) {
        if (!clip || !clip.__autoDjManaged) continue;
        if (typeof window.isAudioArrangementClip === 'function' && window.isAudioArrangementClip(clip)) continue;
        const id = String(clip.trackId || '').toLowerCase();
        const isDrum = /(kick|snare|hat|clap|perc|drum|tom)/.test(id);
        if (isDrum) continue;
        try { window.refreshAutoDjManagedClipMidi?.(clip); } catch (_err) {}
        try { window.ensureIngravidezSleepCradleForClip?.(clip); } catch (_err) {}
      }
    }
    return { ok: true, linea };
  }, { genre, bars, receta });
  const lineaDeTiempo = (resultadoDeCompases && Array.isArray(resultadoDeCompases.linea))
    ? resultadoDeCompases.linea : [];

  await page.evaluate(async () => {
    const clips = Array.isArray(window.arrangementState?.clips) ? window.arrangementState.clips : [];
    const banks = [...new Set(clips
      .filter((clip) => clip && clip.__autoDjManaged
        && !/(kick|snare|hat|clap|perc|drum|tom)/i.test(String(clip.trackId || ''))
        // LISTA BLANCA FUERA (2026-08-03). Esta sonda precarga y ESPERA estos bancos antes
        // de disparar; toda pista que no estuviera en la lista entraba con su banco sin
        // cachear y sonaba con el sinte de reemplazo. `bass` no estaba, y eso producía 291
        // voces de "pedía bass-electric → synth:sub" (metal 68 %, punk 34 %, pop 37 %) que
        // parecían un fallo del motor y eran de la medición. Rock se salvaba de rebote:
        // como también espera a `organ`, ese tiempo de más dejaba llegar el bajo — por eso
        // rock medía bien y metal mal con el MISMO banco declarado.
        //
        // Tampoco estaban `ney`, `flute` ni `winds`, así que el mismo falso positivo caía
        // sobre el ney de arabic y la travesera de celta/indian. El criterio correcto no es
        // enumerar lo melódico —esa lista siempre se queda corta— sino excluir lo que no
        // tiene banco real que esperar, que es justo lo que ya hace el filtro de percusión
        // de la línea de arriba.
        && String(clip.trackId || '').trim() !== '')
      .map((clip) => String(clip.instrument || window.state?.channels?.[clip.trackId]?.instrument || '').trim())
      .filter((bank) => bank && bank !== 'none')
      .map((bank) => window.normalizeRealSamplerBankKey ? window.normalizeRealSamplerBankKey(bank) : bank)
      .filter((bank) => bank && bank !== 'none' && window.INSTRUMENT_REAL_SAMPLER_BANKS?.[bank]))];
    if (banks.length && typeof window.preloadInstrumentBanks === 'function') {
      try { await window.preloadInstrumentBanks(banks); } catch (_err) {}
    }
    if (!banks.length || typeof window.isBankCached !== 'function') return;
    const started = Date.now();
    while (Date.now() - started < 8000) {
      if (banks.every((bank) => window.isBankCached(bank))) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  });

  const playbackTrace = await page.evaluate(async ({ genre, bars }) => {
    const STEPS = window.STEPS || 16;
    const effectiveGenre = String(window.state?.autoComposerGenre || genre).toLowerCase();
    const managedClips = Array.isArray(window.arrangementState?.clips) ? window.arrangementState.clips : [];
    const clipHasNotes = (clip) => {
      if (!clip || !clip.midiClipId || typeof window.getMidiClip !== 'function') return false;
      const midiClip = window.getMidiClip(clip.midiClipId);
      return !!(midiClip && Array.isArray(midiClip.notes) && midiClip.notes.length);
    };
    const leadStarts = managedClips
      .filter((clip) => clip && clip.__autoDjManaged && clipHasNotes(clip)
        && /(lead|solo|melody)/i.test(String(clip.trackId || '')))
      .map((clip) => Math.max(0, Math.round(Number(clip.startBar) || 0)))
      .filter((bar) => Number.isFinite(bar));
    const leadPadStarts = managedClips
      .filter((clip) => clip && clip.__autoDjManaged && clipHasNotes(clip)
        && /(lead|solo|melody|pad|string|choir|drone|stab|instrument)/i.test(String(clip.trackId || '')))
      .map((clip) => Math.max(0, Math.round(Number(clip.startBar) || 0)))
      .filter((bar) => Number.isFinite(bar));
    const instrumentStarts = managedClips
      .filter((clip) => clip && clip.__autoDjManaged && clip.midiClipId)
      .map((clip) => Math.max(0, Math.round(Number(clip.startBar) || 0)))
      .filter((bar) => Number.isFinite(bar));
    const focusStartBar = leadStarts.length
      ? Math.min(...leadStarts)
      : (leadPadStarts.length ? Math.min(...leadPadStarts) : (instrumentStarts.length ? Math.min(...instrumentStarts) : 0));
    const smokeBars = Math.max(4, Math.min(12, Math.round(Number(bars) || 8) - focusStartBar));
    window.__traceVoices = true;
    window.__voiceTrace = [];
    if ((!window.channels || !window.channels.kick) && typeof window.start === 'function') {
      const wasPlaying = Boolean(window.state?.playing);
      window.state.playing = false;
      try { window.start({ source: 'browser-audit', sync: false }); } catch (_err) {}
      if (!wasPlaying && window.state) window.state.playing = true;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if ((!window.channels || !window.channels.kick) && typeof window.createAudioGraph === 'function') {
      try { window.createAudioGraph(); } catch (_err) {}
      try { window.attachChannelControls?.(); } catch (_err) {}
      try { window.initAudioSubsystems?.(); } catch (_err) {}
    }
    if (window.audioCtx && window.audioCtx.state !== 'running') {
      try { await window.audioCtx.resume(); } catch (_err) {}
    }
    if (!window.audioCtx || typeof window.scheduleNote !== 'function' || !window.channels?.kick) {
      return {
        available: false,
        reason: !window.audioCtx ? 'audioCtx no disponible'
          : (typeof window.scheduleNote !== 'function' ? 'scheduleNote no disponible' : 'channels.kick no disponible'),
        voices: [],
        muestras: [],
      };
    }
    window.state.autoComposerGenre = effectiveGenre;
    if (genre === 'sueno') window.state.autoComposerSuenoMode = true;
    if (genre === 'orbita') window.state.autoComposerOrbitaMode = true;
    window.state.autoComposerEnabled = true;
    window.state.playing = true;
    if (typeof window.ensureIngravidezSleepCradleForClip === 'function'
        && Array.isArray(window.arrangementState?.clips)) {
      for (const clip of window.arrangementState.clips) {
        try { window.ensureIngravidezSleepCradleForClip(clip); } catch (_err) {}
      }
    }
    const baseTime = window.audioCtx.currentTime + 0.05;
    const stepDurSec = Math.max(0.04, Math.min(0.16,
      (typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0.125) || 0.125));
    const startStep = focusStartBar * STEPS;
    const totalSteps = Math.max(STEPS * 4, smokeBars * STEPS);
    const playbackTracks = typeof window.getPlaybackTracksCache === 'function' ? window.getPlaybackTracksCache() : [];
    const gateCounts = {};
    const activeCounts = {};
    const triggerableStarts = {};
    const channelState = {};
    for (const track of playbackTracks) {
      if (!/(lead|solo|melody|pad|string|choir|drone|chord|keys|stab|instrument)/i.test(String(track || ''))) continue;
      channelState[track] = {
        volume: Number(window.state.channels?.[track]?.volume),
        muted: Boolean(window.state.channels?.[track]?.muted),
        probability: Number(window.state.channelProbability?.[track] ?? 1),
        // EL OTRO FADER (2026-08-03). Hay DOS y el disparo mira los dos:
        // track-step-trigger corta la voz si `state.mix[track].volume` es 0
        // (`ceroDelFaderDeArreglo`), aunque el canal esté abierto. Sin este dato, un
        // diagnóstico de "pista con notas que no suena" se queda a medias: el snapshot
        // enseñaba el canal al 0.75 y la pista muda, sin nada que lo explicara.
        mixVolume: Number(window.state.mix?.[track]?.volume ?? 1),
      };
    }
    for (let i = 0; i < totalSteps; i += 1) {
      const abs = startStep + i;
      window.state.playbackStepCounter = abs;
      for (const track of playbackTracks) {
        if (!/(lead|solo|melody|pad|string|choir|drone|stab|instrument)/i.test(String(track || ''))) continue;
        try {
          const activeClip = window.getActiveArrangementClipForTrack?.(track, abs);
          if (activeClip) activeCounts[track] = (activeCounts[track] || 0) + 1;
          if (activeClip?.midiClipId) {
            const midiClip = window.getMidiClip?.(activeClip.midiClipId);
            if (midiClip && Array.isArray(midiClip.notes) && midiClip.notes.length) {
              const localStep = window.getClipLocalStep?.(activeClip, abs);
              const maxStartStep = Math.max(...midiClip.notes.map((n) => Number(n?.startStep) || 0));
              const midiLength = activeClip.__autoDjManaged
                ? Math.max(1, Number(midiClip.length) || 0, Math.max(1, Number(activeClip.durationBars || 1) * STEPS), maxStartStep + 1)
                : (maxStartStep < STEPS
                  ? STEPS
                  : Math.max(1, Number(midiClip.length) || 0, Math.max(1, Number(activeClip.durationBars || 1) * STEPS), maxStartStep + 1));
              const midiStep = Math.round(Number(localStep) || 0) % midiLength;
              if (midiClip.notes.some((note) => Math.round(Number(note?.startStep) || 0) === midiStep)) {
                triggerableStarts[track] = (triggerableStarts[track] || 0) + 1;
              }
            }
          }
          const patterns = window.state.patternsSnapshot || window.state.patterns || {};
          if (window.shouldTrackPlayWithArrangement?.(track, abs % STEPS, abs, patterns, window.state.muted, window.state.soloed)) {
            gateCounts[track] = (gateCounts[track] || 0) + 1;
          }
        } catch (_err) {}
      }
      // The audit schedules many future steps in a tight loop. In real playback,
      // voice counters drain as notes finish; here they can saturate before later
      // tracks (especially leads) are exercised. Reset only the diagnostic counters
      // so this smoke checks routing/gating instead of the artificial compression.
      try { window.__voiceDebug?.reset?.(); } catch (_err) {}
      try { window.scheduleNote(abs % STEPS, baseTime + i * stepDurSec); } catch (_err) {}
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
    const voices = Array.isArray(window.__voiceTrace) ? window.__voiceTrace.slice() : [];
    // DISPAROS DE MUESTRA (2026-07-28). El ring de triggerInstrumentOneShot: qué banco,
    // qué wav y cuántos semitonos se estiró cada nota. Es lo que `quienSono()` enseña en
    // consola, y con lo que se cazó a mano el acordeón desafinado de balcánica; sin
    // llevarlo al snapshot, ese diagnóstico solo existe si alguien está mirando en vivo.
    const muestras = (Array.isArray(window.__sampleTriggerLog) ? window.__sampleTriggerLog : [])
      .slice(-400)
      .map((hit) => ({
        t: Number(hit.t) || 0,
        track: String(hit.track || ''),
        banco: String(hit.bank || ''),
        wav: String(hit.wav || ''),
        nota: Number(hit.notaPedida),
        zona: Number(hit.zona),
        semitonos: Number(hit.semitonos),
        // Las dos velocities del disparo (capa vs nivel) — ver el chivato en
        // trigger-one-shot: sin ellas, "¿por qué salió esta capa?" no se puede
        // adjudicar desde el snapshot.
        layerVel: Number(hit.layerVel),
        vel: Number(hit.vel),
      }))
      .filter((hit) => hit.banco && Number.isFinite(hit.semitonos));
    window.__traceVoices = false;
    if (window.state?.timerId) {
      try { clearInterval(window.state.timerId); } catch (_err) {}
      window.state.timerId = null;
    }
    // QUÉ BANCOS LLEGARON A ESTAR LISTOS (2026-08-03). Una voz que pide un banco real y
    // no lo encuentra cacheado NO calla: suena con un preset sintético (bass-electric →
    // synth:sub, ney → synth:pluck, tuba → synth:violin). Sin esta foto, la traza dice que
    // la sustitución ocurrió pero no si fue porque el banco no se pidió, no se precargó o
    // no llegó a tiempo. `slotGlobal` es state.instrumentSamplerBank, el banco único que
    // el motor tiene "montado": las pistas cuyo banco no esté cacheado dependen de él.
    const bancos = { slotGlobal: null, bufferGlobalListo: false, pedidosPorElGenero: [], cacheados: [], sinCachear: [] };
    try {
      bancos.slotGlobal = String(window.state?.instrumentSamplerBank || 'none');
      bancos.bufferGlobalListo = Boolean(window.instrumentSampleBuffer);
      const pistasParaBanco = [...new Set([
        ...(Array.isArray(window.arrangementState?.tracks) ? window.arrangementState.tracks.map((t) => String(t?.id || '')) : []),
        'guitar_lead', 'guitar_rhythm', 'lead', 'brass', 'keys', 'pad', 'strings', 'bass', 'instrument', 'flute',
      ])].filter(Boolean);
      for (const pista of pistasParaBanco) {
        const banco = typeof window.getGenreTrackInstrument === 'function'
          ? window.getGenreTrackInstrument(genre, pista) : null;
        if (!banco || banco === 'none') continue;
        const normalizado = typeof window.normalizeRealSamplerBankKey === 'function'
          ? window.normalizeRealSamplerBankKey(banco) : banco;
        if (!normalizado || normalizado === 'none') continue;
        const listo = typeof window.isBankCached === 'function' ? Boolean(window.isBankCached(normalizado)) : null;
        bancos.pedidosPorElGenero.push(pista + '=' + normalizado);
        (listo ? bancos.cacheados : bancos.sinCachear).push(normalizado);
      }
      bancos.cacheados = [...new Set(bancos.cacheados)];
      bancos.sinCachear = [...new Set(bancos.sinCachear)];
    } catch (_e) { /* diagnóstico opcional: nunca tumba el snapshot */ }
    return { available: true, focusStartBar, smokeBars, playbackTracks, channelState, activeCounts, gateCounts, triggerableStarts, voices, muestras, bancos };
  }, { genre, bars });

  await new Promise((resolve) => setTimeout(resolve, 250));

  return page.evaluate(() => {
    if (!window.AutoDJCompositionTrace || typeof window.AutoDJCompositionTrace.buildSnapshot !== 'function') {
      throw new Error('AutoDJCompositionTrace.buildSnapshot no disponible');
    }
    if (typeof window.ensureIngravidezSleepCradleForClip === 'function'
        && Array.isArray(window.arrangementState?.clips)) {
      for (const clip of window.arrangementState.clips) {
        try { window.ensureIngravidezSleepCradleForClip(clip); } catch (_err) {}
      }
    }
    const snapshot = window.AutoDJCompositionTrace.buildSnapshot();
    try {
      snapshot.seedDiagnostics = {
        tracks: Array.isArray(window.arrangementState?.tracks)
          ? window.arrangementState.tracks.map((track) => ({
            id: String(track?.id || ''),
            name: String(track?.name || ''),
            category: String(track?.instrumentCategory || ''),
          }))
          : [],
        channels: Object.fromEntries(Object.entries(window.state?.channels || {}).map(([id, channel]) => [id, {
          volume: Number(channel?.volume),
          muted: Boolean(channel?.muted),
          instrument: String(channel?.instrument || ''),
        }])),
        selectedPatternIndex: { ...(window.state?.selectedPatternIndex || {}) },
        clipCountsByTrack: (Array.isArray(window.arrangementState?.clips) ? window.arrangementState.clips : [])
          .reduce((acc, clip) => {
            const id = String(clip?.trackId || '');
            if (id) acc[id] = (acc[id] || 0) + 1;
            return acc;
          }, {}),
        placement: Object.fromEntries(['kick', 'bass', 'lead', 'flute', 'brass', 'chords'].map((id) => [id, {
          canPlace0: typeof window.canPlaceAutoDjArrangementClip === 'function'
            ? Boolean(window.canPlaceAutoDjArrangementClip(id, 0, 2, null)) : null,
          collision0: window.ClipUtils?.checkClipCollision
            ? Boolean(window.ClipUtils.checkClipCollision({ trackId: id, startBar: 0, durationBars: 2 }, window.arrangementState?.clips || [])) : null,
        }])),
        spatialIndexTracks: window.ClipSpatialIndex?.trackGrids
          ? Array.from(window.ClipSpatialIndex.trackGrids.keys()).map(String)
          : [],
      };
    } catch (_err) { /* diagnostico opcional */ }
    // Contexto extra para asserts del auditor: el género que el SUBSISTEMA acabó
    // usando (cazaría el bug "ingravidez→fallback techno": theremin/BPM ajenos) y
    // el rango de tempo canónico del género activo.
    try {
      const g = String(window.state?.autoComposerGenre || '').toLowerCase();
      const tempos = window.AUTO_COMPOSER_GENRE_TEMPOS || {};
      snapshot.expectedBpmRange = tempos[g] ? { min: tempos[g].min, max: tempos[g].max } : null;
      snapshot.subsystemGenre = (typeof window.mapGenreForAutoDjSubsystem === 'function')
        ? window.mapGenreForAutoDjSubsystem(g) : null;
    } catch (_err) { /* metadatos opcionales */ }
    return snapshot;
  }).then((snapshot) => {
    snapshot.playbackTrace = playbackTrace;
    // La película, junto a la foto: playbackTrace sigue siendo el instante (barato, y lo
    // consumen auditores viejos); lineaDeTiempo es la evolución compás a compás.
    snapshot.lineaDeTiempo = lineaDeTiempo;
    return snapshot;
  });
}

function isBenignPageError(message) {
  const text = String(message || '');
  return /Web MIDI API was not granted|MIDILearn.*MIDI Access|NotAllowedError: Permission to use Web MIDI/i.test(text);
}

async function main() {
  const args = parseArgs(process.argv);
  fs.mkdirSync(args.outDir, { recursive: true });

  const server = startServer(args.port);
  const url = `http://127.0.0.1:${args.port}/index.html`;
  let browser = null;
  let failures = 0;

  try {
    await waitForHttp(url);
    browser = await puppeteer.launch({
      executablePath: '/usr/bin/google-chrome',
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--autoplay-policy=no-user-gesture-required',
        '--disable-web-security',
        '--mute-audio', '--use-fake-device-for-media-stream',
        '--window-size=1400,900',
      ],
      defaultViewport: { width: 1400, height: 900 },
    });

    for (const genre of args.genres) {
      const page = await browser.newPage();
      await page.setBypassServiceWorker(true);
      if (args.semilla) {
        await page.evaluateOnNewDocument((sem) => {
          let estado = sem >>> 0;
          Math.random = function mulberry32() {
            estado = (estado + 0x6D2B79F5) >>> 0;
            let t = estado;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
          };
        }, args.semilla);
      }
      if (args.knobs && typeof args.knobs === 'object') {
        await page.evaluateOnNewDocument((k) => { Object.assign(window, k); }, args.knobs);
      }
      const pageErrors = [];
      page.on('pageerror', (err) => pageErrors.push(String(err && err.message || err)));
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const text = `[console] ${msg.text()}`;
          if (!isBenignPageError(text)) pageErrors.push(text);
        }
      });

      console.log(`\n[browser-audit] ${genre}: cargando app`);
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.evaluate(() => {
        try { window.localStorage?.clear(); } catch (_err) {}
        try { window.sessionStorage?.clear(); } catch (_err) {}
      });
      await page.waitForFunction(() => window.state && window.AutoDJCompositionTrace && window.ensureAutoDjArrangementSeed, { timeout: 45000 });
      const snapshot = await runGenre(page, genre, args.bars, args.receta);
      snapshot.auditGenre = genre;
      snapshot.pageErrors = pageErrors;
      // ASSERT género EFECTIVO: pedimos X pero ¿la app acabó en X? (cazaría
      // ping-pongs de transición y coerciones de songForm/subsistema).
      const effectiveGenre = String(snapshot.state?.autoComposerGenre || '').toLowerCase();
      const expectedEffectiveGenre = genre === 'sueno' || genre === 'orbita' ? 'ingravidez' : genre;
      if (effectiveGenre !== expectedEffectiveGenre) {
        failures += 1;
        console.error(`[browser-audit] ${genre}: el género efectivo fue "${effectiveGenre}" (esperado "${expectedEffectiveGenre}")`);
      }

      const snapshotPath = path.join(args.outDir, `autodj-${genre}-${Date.now()}.json`);
      fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2));
      console.log(`[browser-audit] ${genre}: snapshot ${snapshotPath}`);

      const audit = spawnSync(process.execPath, ['scripts/validate/autodj-composition-audit.js', '--snapshot', snapshotPath], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
      });
      process.stdout.write(audit.stdout || '');
      process.stderr.write(audit.stderr || '');
      const blockingPageErrors = pageErrors.filter((err) => !isBenignPageError(err));
      if (audit.status !== 0 || blockingPageErrors.length > 0) {
        failures += 1;
        if (blockingPageErrors.length > 0) {
          console.error(`[browser-audit] ${genre}: page errors:`);
          blockingPageErrors.slice(0, 10).forEach((err) => console.error(`  ${err}`));
        }
      }
      if (!args.keepSnapshots) {
        try { fs.unlinkSync(snapshotPath); } catch (_err) {}
      }
      await page.close();
    }
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }

  if (failures > 0) {
    console.error(`\n[browser-audit] FAIL genres=${failures}`);
    process.exit(1);
  }
  console.log('\n[browser-audit] PASS');
}

main().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
