/**
 * Percusión árabe real (darbuka/riq) para el beat del AutoDJ.
 *
 * Los drums del beat se SINTETIZAN (triggerKick/Snare/Hat) → suenan electrónicos.
 * Este módulo reproduce, cuando el género es árabe y el banco de samples "darbuka"
 * (CC0, Freesound hollandm) está cargado, el sample real de Dum/Tak/riq en su lugar.
 *
 * Reproduce el buffer DIRECTAMENTE (BufferSource → gain → bus del canal de drum),
 * NO vía triggerInstrumentOneShotAt: ese usa el pool de voces de instrumentos, que
 * las voces melódicas (oud/ney) saturan → los drums abortarían (bug observado:
 * maybeTriggerArabicDrum devolvía true pero sampleHits=0). Aquí no hay límite de
 * voces de instrumentos y el sample sale por el MISMO bus que el drum sintetizado.
 *
 * Mapeo de rol → MIDI (igual que drums-acoustic-manifest.json / GM):
 *   kick (Dum)=36, snare (Tak)=38, clap=39, hihat cerrado (riq)=42, abierto=46.
 *
 * Degradación elegante: si el banco aún no está cargado (la precarga es async),
 * devuelve false → el trigger sintético sigue su curso (nunca hay silencio).
 */
(function() {
  'use strict';

  const DARBUKA_BANK = 'darbuka';
  const FRAMEDRUM_BANK = 'framedrum';
  const FINGERCYMBALS_BANK = 'finger-cymbals';
  const ROLE_TO_MIDI = { kick: 36, snare: 38, clap: 39, hihat: 42, hihatOpen: 46 };

  function pickZoneForMidi(map, midi) {
    for (let i = 0; i < map.length; i++) {
      const z = map[i];
      const lo = Number.isFinite(z.midiMin) ? z.midiMin : z.midi;
      const hi = Number.isFinite(z.midiMax) ? z.midiMax : z.midi;
      if (midi >= lo && midi <= hi) return z;
    }
    return map[0] || null;
  }

  let darbukaPreloadStarted = false;
  // Auto-precarga lazy del banco darbuka cuando el género es árabe. NO va en
  // GENRE_BANKS (ahí syncGenreInstruments lo asignaría a un track melódico). Aquí
  // se carga aparte; mientras carga, maybeTriggerArabicDrum cae a síntesis (sin
  // silencio) y al terminar suenan los samples reales.
  function ensureDarbukaLoaded() {
    if (darbukaPreloadStarted) return;
    if (typeof preloadInstrumentBanks !== 'function') return;
    darbukaPreloadStarted = true;
    try {
      // Precargar darbuka + frame drum (cuerpo grave) + zills (acento metálico).
      const p = preloadInstrumentBanks([DARBUKA_BANK, FRAMEDRUM_BANK, FINGERCYMBALS_BANK]);
      if (p && typeof p.catch === 'function') p.catch(() => { darbukaPreloadStarted = false; });
    } catch (e) { darbukaPreloadStarted = false; }
  }

  // Capa de frame drum (bendir/def): un "boom" resonante grave layereado bajo el Dum
  // de la darbuka → da CUERPO al ritmo árabe. Opt-out: window.ARABIC_FRAMEDRUM_ENABLED.
  function playFrameDrumBoom(time, velocity, out) {
    if (typeof audioCtx === 'undefined' || !audioCtx) return;
    if (typeof getCachedBankSampleMap !== 'function') return;
    const map = getCachedBankSampleMap(FRAMEDRUM_BANK);
    if (!map || !map.length) return;
    // Elegir un golpe abierto grave (36 o 41) con round-robin simple por tiempo.
    const openMidis = [36, 41];
    const pickMidi = openMidis[(Math.floor((Number(time) || 0) * 7)) % openMidis.length];
    const zone = pickZoneForMidi(map, pickMidi);
    const buffer = zone && (zone.buffer || (Array.isArray(zone.layers) && zone.layers[0] && zone.layers[0].buffer));
    if (!buffer || !(Number(buffer.duration) > 0.02)) return;
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      const gain = audioCtx.createGain();
      const lvl = Number.isFinite(Number(window.ARABIC_FRAMEDRUM_GAIN)) ? Number(window.ARABIC_FRAMEDRUM_GAIN) : 0.9;
      gain.gain.value = (Number(velocity) === 0 ? 0 : Math.max(0.1, Math.min(1.4, (Number(velocity) || 0.8)))) * lvl;
      src.connect(gain);
      gain.connect(window.busDelContexto(audioCtx, out, window.drumsBus, window.musicBus));
      src.start(time);
      liberarGolpeAlAcabar(src, [src, gain], time, buffer.duration);
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  // Liberación IDEMPOTENTE onended + safety-timer (patrón trigger-kick/one-shot): con
  // onended a solas, si el ctx se suspende/ahoga (pantalla apagada en móvil) el callback
  // no salta y los nodos del golpe quedan colgados del bus hasta el GC (churn).
  function liberarGolpeAlAcabar(src, nodos, time, bufferDuration) {
    let liberado = false;
    let safetyTimerId = 0;
    const liberar = () => {
      if (liberado) return;
      liberado = true;
      if (safetyTimerId) { clearTimeout(safetyTimerId); safetyTimerId = 0; }
      for (const nodo of nodos) { try { if (nodo) nodo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
    };
    src.onended = liberar;
    const esperaMs = Math.max(0, ((Number(time) || 0) - audioCtx.currentTime) * 1000);
    // En un cálculo en archivo (radio, exportar) no: cortaría el golpe antes de sonar (ver percusion-de-muestras.js).
    if (typeof audioCtx.startRendering !== 'function') safetyTimerId = setTimeout(liberar, Math.max(300, esperaMs + bufferDuration * 1000 + 500));
  }

  // Acento de címbalos de dedo (zills/sagat): destello metálico cristalino sobre el
  // riq → el sabor de la bailarina.
  function playFingerCymbal(time, velocity, out) {
    if (typeof audioCtx === 'undefined' || !audioCtx) return;
    if (typeof getCachedBankSampleMap !== 'function') return;
    const map = getCachedBankSampleMap(FINGERCYMBALS_BANK);
    if (!map || !map.length) return;
    const zone = pickZoneForMidi(map, 42);
    const buffer = zone && (zone.buffer || (Array.isArray(zone.layers) && zone.layers[0] && zone.layers[0].buffer));
    if (!buffer || !(Number(buffer.duration) > 0.02)) return;
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      // leve variación de tono entre golpes (par de címbalos no perfectamente iguales).
      src.detune.value = (((Number(time) || 0) * 11) % 7 - 3) * 18;
      const gain = audioCtx.createGain();
      const lvl = Number.isFinite(Number(window.ARABIC_ZILLS_GAIN)) ? Number(window.ARABIC_ZILLS_GAIN) : 0.95;
      gain.gain.value = (Number(velocity) === 0 ? 0 : Math.max(0.1, Math.min(1.4, (Number(velocity) || 0.8)))) * lvl;
      src.connect(gain);
      gain.connect(window.busDelContexto(audioCtx, out, window.drumsBus, window.musicBus));
      src.start(time);
      liberarGolpeAlAcabar(src, [src, gain], time, buffer.duration);
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  function arabicPercussionActive() {
    if (typeof state === 'undefined' || !state) return false;
    if (String(state.autoComposerGenre || '').toLowerCase() !== 'arabic') return false;
    const cached = typeof isBankCached === 'function' && isBankCached(DARBUKA_BANK);
    if (!cached) { ensureDarbukaLoaded(); return false; }
    return true;
  }

  /**
   * Reproduce el sample de darbuka para un rol del beat. Devuelve true si lo hizo
   * (el sintetizador llamante debe abortar con `return`); false si no aplica.
   * @param {AudioNode} channelGain - bus del canal de drum (kick/snare/hihat).
   */
  function maybeTriggerArabicDrum(role, time, velocity, channelGain) {
    if (!arabicPercussionActive()) return false;
    // Percusión que NO existe en la música árabe (clap, platos, toms): suprimir
    // (return true sin sonar → aborta también el sintético del llamante). Sin esto
    // sonaban claps/platos sintéticos del AutoDJ acoplándose y TAPANDO la darbuka.
    // La darbuka (Dum/Tak/riq) lleva todo el ritmo árabe.
    if (role === 'clap' || role === 'tom' || role === 'ride' || role === 'crash' || role === 'perc') return true;
    const midi = ROLE_TO_MIDI[role];
    if (!midi) return false;
    // DINÁMICA POR SECCIÓN: la macro-fase fija un multiplicador (lo escribe
    // applyArabicSectionDynamics). En break/breakdown vale 0 → la percusión SE
    // CALLA (solo queda el dron/oud) y vuelve a entrar en el build → arabic respira
    // como una canción ("no se nota que cambia de sección"). En clímax sube a >1.
    const sectionMul = (typeof state !== 'undefined' && state && Number.isFinite(state.autoComposerArabicDarbukaMul))
      ? state.autoComposerArabicDarbukaMul : 1;
    if (sectionMul <= 0.001) return true;  // sección sin percusión: suprimir (sin sonar)
    // DEDUP anti-doble: el AutoDJ puede disparar el MISMO golpe desde dos fuentes
    // (el clip del arrangement + el secuenciador vivo de state.patterns) con un
    // pequeño desfase → la darbuka "se duplica/acopla". Ignorar un segundo disparo
    // del mismo rol dentro de ~55 ms (no afecta a semicorcheas, que van a >130 ms).
    const lastByRole = maybeTriggerArabicDrum._lastByRole || (maybeTriggerArabicDrum._lastByRole = Object.create(null));
    const nowT = Number(time) || 0;
    if (lastByRole[role] !== undefined && Math.abs(nowT - lastByRole[role]) < 0.055) return true;
    lastByRole[role] = nowT;
    if (typeof audioCtx === 'undefined' || !audioCtx) return false;
    if (typeof getCachedBankSampleMap !== 'function') return false;
    const map = getCachedBankSampleMap(DARBUKA_BANK);
    if (!map || !map.length) return false;
    const zone = pickZoneForMidi(map, midi);
    if (!zone) return false;
    const buffer = zone.buffer || (Array.isArray(zone.layers) && zone.layers[0] && zone.layers[0].buffer) || null;
    if (!buffer || !(Number(buffer.duration) > 0.02)) return false;

    // Enrutar por el BUS DE BATERÍA (no masterBus): así la darbuka coge el nivel y
    // la pegada del resto del beat y no queda "flotando" floja/desconectada por
    // detrás de la mezcla (el usuario la oía débil). Cae a masterBus/destination si
    // drumsBus no existe.
    const out = window.busDelContexto(audioCtx, channelGain, window.drumsBus, window.musicBus, window.masterBus);
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      const gain = audioCtx.createGain();
      // FUERZA por rol: el Dum (kick, golpe grave) lleva la pegada de la darbuka →
      // más nivel; Tak (snare) medio-fuerte; riq (hihat) más contenido. Subido
      // respecto al 0.85 plano anterior, que sonaba flojo. drumsBus + limiter del
      // master evitan saturación. velocity preserva la dinámica.
      const vel = (Number(velocity) === 0 ? 0 : Math.max(0.1, Math.min(1.5, Number(velocity) || 0.8)));
      // FUERZA subida: el Dum (golpe grave) es la pegada → bien fuerte; Tak medio;
      // riq contenido. El limiter del master protege de saturar.
      // riq (hihat) subido 1.25→1.55: el usuario "no lo oía". Queda al nivel del Tak
      // pero su contenido agudo + duración corta lo mantienen contenido en la mezcla.
      const roleGain = role === 'kick' ? 1.9 : (role === 'snare' ? 1.55 : 1.55);
      gain.gain.value = vel * roleGain * sectionMul;  // sectionMul: energía por sección
      src.connect(gain);
      gain.connect(out);
      src.start(time);
      liberarGolpeAlAcabar(src, [src, gain], time, buffer.duration);
      // CUERPO: layerear un boom de frame drum bajo el Dum (kick) → peso resonante
      // grave que da cuerpo al ritmo. Solo en el Dum y con el multiplicador de sección.
      if (role === 'kick' && sectionMul > 0.01) {
        playFrameDrumBoom(time, vel * 0.6 * sectionMul, out);
      }
      // Acento ocasional de zills sobre el riq (hihat) → destello metálico.
      if (role === 'hihat' && sectionMul > 0.01 && AzarDeAudio.tirar() < 0.22) {
        playFingerCymbal(time, vel * 0.7 * sectionMul, out);
      }
    } catch (e) {
      return false;
    }
    return true;
  }

  window.maybeTriggerArabicDrum = maybeTriggerArabicDrum;
  window.arabicPercussionActive = arabicPercussionActive;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[ArabicPercussion] Módulo cargado');
})();
