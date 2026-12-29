/**
 * Percusión de mano real (conga/bongó/djembé) para el beat del AutoDJ.
 *
 * Igual que arabic-percussion.js con la darbuka: en géneros de percusión de mano, los
 * golpes del beat se tocan con percusión REAL (CC0) en vez del kit sintético → deja de
 * sonar a "batería de rock" y suena a sección de percusión.
 *   - salsa / latin → CONGA (tumba grave / quinto slap) + BONGÓ (martillo)
 *   - afrobeats / world → DJEMBÉ (grave / medio / slap)
 *
 * Mapeo de rol del beat → golpe:
 *   kick  (ponche/bombo, grave) → tono GRAVE (tumba de conga / djembé low)
 *   snare (acento)              → SLAP agudo (quinto de conga / djembé slap)
 *   hihat (continuo)            → tono MEDIO / bongó (martillo)
 * Los roles que no existen (clap/crash/ride/tom) se SUPRIMEN (return true sin sonar →
 * aborta el sintético del llamante) para que no se acoplen.
 *
 * Reproduce el buffer DIRECTAMENTE (BufferSource → drumsBus), como la darbuka, para no
 * saturar el pool de voces de instrumentos. Degradación elegante: si el banco aún no está
 * cargado (precarga async), devuelve false → sigue el kit sintético (sin silencio).
 */
(function() {
  'use strict';

  // Config por género: bancos (grave/agudo) + MIDIs de golpe por rol + fuerza por rol.
  // kick/snare/hat = pares de MIDI que se ALTERNAN por tiempo (variación de golpe).
  const GENRE_PERC = {
    salsa:     { lowBank: 'conga',  hiBank: 'bongo',  kick: [55, 57], snare: [64, 67], hat: [60, 64], gains: [1.6, 1.35, 0.95] },
    latin:     { lowBank: 'conga',  hiBank: 'bongo',  kick: [55, 57], snare: [64, 67], hat: [60, 64], gains: [1.6, 1.35, 0.95] },
    afrobeats: { lowBank: 'djembe', hiBank: 'djembe', kick: [55, 57], snare: [63, 67], hat: [58, 60], gains: [1.5, 1.3, 0.9] },
    world:     { lowBank: 'djembe', hiBank: 'djembe', kick: [55, 57], snare: [63, 67], hat: [58, 60], gains: [1.5, 1.3, 0.9] },
    // INDIAN: NO va aquí (2026-11-05). La entrada de julio usaba el bongó como «proxy de tabla» cuando no había
    // tabla; desde el 09-10 existe el kit real `drumkit-tabla` (real-drum-samples.js) y desde el 10-28 la mano
    // va DELANTE del kit en triggerDrumSound → el bongó tapaba la tabla en todo el indio. Sin entrada, suena la tabla.
  };

  function pickZoneForMidi(map, midi) {
    for (let i = 0; i < map.length; i++) {
      const z = map[i];
      const lo = Number.isFinite(z.midiMin) ? z.midiMin : z.midi;
      const hi = Number.isFinite(z.midiMax) ? z.midiMax : z.midi;
      if (midi >= lo && midi <= hi) return z;
    }
    return map[0] || null;
  }

  const preloadStarted = Object.create(null);
  // Precarga lazy de los bancos del género cuando entra. Mientras carga,
  // maybeTriggerLatinDrum cae al kit sintético (sin silencio).
  function ensurePercLoaded(cfg) {
    const key = cfg.lowBank + '|' + cfg.hiBank;
    if (preloadStarted[key]) return;
    if (typeof preloadInstrumentBanks !== 'function') return;
    preloadStarted[key] = true;
    try {
      const banks = cfg.lowBank === cfg.hiBank ? [cfg.lowBank] : [cfg.lowBank, cfg.hiBank];
      const p = preloadInstrumentBanks(banks);
      if (p && typeof p.catch === 'function') p.catch(() => { preloadStarted[key] = false; });
    } catch (e) { preloadStarted[key] = false; }
  }

  // Devuelve la config del género actual si la percusión de mano aplica y el banco grave
  // está cargado; si no, null (cae al kit sintético).
  function activeConfig() {
    if (typeof state === 'undefined' || !state) return null;
    const cfg = GENRE_PERC[String(state.autoComposerGenre || '').toLowerCase()];
    if (!cfg) return null;
    const cached = typeof isBankCached === 'function' && isBankCached(cfg.lowBank);
    if (!cached) { ensurePercLoaded(cfg); return null; }
    return cfg;
  }

  /**
   * Reproduce el golpe de percusión de mano para un rol del beat. Devuelve true si lo hizo
   * (el sintetizador llamante debe abortar con `return`); false si no aplica.
   */
  function maybeTriggerLatinDrum(role, time, velocity, channelGain) {
    const cfg = activeConfig();
    if (!cfg) return false;
    // CAPA AUXILIAR (claves/cowbell/güiro reales): patrón latino fijo por step. Se llama aquí
    // (cuando hay actividad de percusión latina) y se autogestiona por step. Ver latin-aux-percussion.js.
    if (typeof window.maybeTriggerLatinAux === 'function') { try { window.maybeTriggerLatinAux(time); } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); } }
    // Roles que NO existen en la sección de percusión de mano: suprimir (sin sonar) para
    // que el clap/plato/tom sintético no se acople encima.
    if (role === 'clap' || role === 'crash' || role === 'ride' || role === 'tom' || role === 'perc') return true;
    let pair, roleIdx, useHiBank;
    if (role === 'kick') { pair = cfg.kick; roleIdx = 0; useHiBank = false; }
    else if (role === 'snare') { pair = cfg.snare; roleIdx = 1; useHiBank = true; }
    else if (role === 'hihat' || role === 'hihatOpen') { pair = cfg.hat; roleIdx = 2; useHiBank = true; }
    else return false;
    // DEDUP anti-doble (~55 ms): el mismo golpe puede dispararse desde el clip + el
    // secuenciador vivo con desfase → el golpe se duplica/acopla.
    const lastByRole = maybeTriggerLatinDrum._lastByRole || (maybeTriggerLatinDrum._lastByRole = Object.create(null));
    const nowT = Number(time) || 0;
    if (lastByRole[role] !== undefined && Math.abs(nowT - lastByRole[role]) < 0.055) return true;
    lastByRole[role] = nowT;
    if (typeof audioCtx === 'undefined' || !audioCtx) return false;
    if (typeof getCachedBankSampleMap !== 'function') return false;
    const map = getCachedBankSampleMap(useHiBank ? cfg.hiBank : cfg.lowBank);
    if (!map || !map.length) return false;
    // VARIACIÓN de golpe (abierto/apagado, macho/hembra, low/mid del djembé) alternando
    // el par por tiempo → no suena a una sola muestra repetida.
    const useMidi = pair[(Math.floor(nowT * (6 + roleIdx)) % 2)];
    const zone = pickZoneForMidi(map, useMidi);
    if (!zone) return false;
    const buffer = zone.buffer || (Array.isArray(zone.layers) && zone.layers[0] && zone.layers[0].buffer) || null;
    if (!buffer || !(Number(buffer.duration) > 0.02)) return false;

    const out = window.busDelContexto(audioCtx, channelGain, window.drumsBus, window.musicBus, window.masterBus);
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      // micro-variación de tono por golpe (percusión de mano nunca es idéntica).
      src.detune.value = ((((nowT * 13) % 5) - 2) * 12);
      const gain = audioCtx.createGain();
      const vel = (Number(velocity) === 0 ? 0 : Math.max(0.1, Math.min(1.5, Number(velocity) || 0.8)));
      gain.gain.value = vel * (cfg.gains[roleIdx] || 1);
      src.connect(gain);
      gain.connect(out);
      src.start(time);
      // Liberación IDEMPOTENTE onended + safety-timer (patrón trigger-kick/one-shot): con
      // onended a solas, si el ctx se suspende/ahoga (pantalla apagada en móvil) el callback
      // no salta y los nodos del golpe quedan colgados del bus hasta el GC (churn).
      let liberado = false;
      let safetyTimerId = 0;
      const liberarGolpe = () => {
        if (liberado) return;
        liberado = true;
        if (safetyTimerId) { clearTimeout(safetyTimerId); safetyTimerId = 0; }
        try { src.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { gain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      };
      src.onended = liberarGolpe;
      const esperaMs = Math.max(0, ((Number(time) || 0) - audioCtx.currentTime) * 1000);
      // En un cálculo en archivo (radio, exportar) no: cortaría el golpe antes de sonar (ver percusion-de-muestras.js).
      if (typeof audioCtx.startRendering !== 'function') safetyTimerId = setTimeout(liberarGolpe, Math.max(300, esperaMs + buffer.duration * 1000 + 500));
    } catch (e) {
      return false;
    }
    return true;
  }

  // Activo para el género actual (lo usan otros módulos para gating).
  function latinPercActive() { return activeConfig() != null; }

  window.maybeTriggerLatinDrum = maybeTriggerLatinDrum;
  window.latinPercActive = latinPercActive;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[LatinPercussion] Módulo cargado (conga/bongó/djembé)');
})();
