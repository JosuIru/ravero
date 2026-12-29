/**
 * Percusión celta real por SUB-GÉNERO (bodhrán / pandeireta / txalaparta).
 *
 * Los drums del beat se SINTETIZAN (triggerKick/Snare/Hat) → suenan electrónicos/"modernos",
 * lo que en celta rompe la esencia (el usuario: "demasiado moderno"). Este módulo reproduce
 * el sample REAL del tambor tradicional que corresponde a cada tradición:
 *   - irlandés/escocés/gaélico → BODHRÁN (frame drum, banco `framedrum` VCSL CC0).
 *   - gallego/celta            → PANDEIRETA (tambor de marco con sonajas, VCSL CC0).
 *   - vasco                    → TXALAPARTA (tablas de madera, scripts/build/generar-txalaparta.py).
 *
 * Espejo de arabic-percussion.js: reproduce el buffer DIRECTAMENTE (BufferSource → gain →
 * bus de drum). Degradación elegante: si el banco aún no está cargado (precarga async),
 * devuelve false → sigue el sintético (sin silencio). clap/tom/platos = suprimidos (estos
 * tambores no los tienen). Nodos en AudioNodeRegistry (categoría 'celtic-bodhran').
 *
 * Opt-out: window.CELTIC_PERCUSSION_ENABLED = false. Nivel: window.CELTIC_BODHRAN_GAIN.
 */
(function () {
  'use strict';

  // Banco + mapeo rol→midi por tradición. El bodhrán: kick="dún" grave (36), tipper="tá"
  // agudo (41). Pandeireta: golpe con sonajas (38) + shake jingle (42). Txalaparta: las
  // dos tablas — Lo grave (36) y Hi agudo (43), que alternan (su sonido característico).
  // Los midis apuntan a las zonas REALES del manifiesto (no al pitch nominal del nombre del
  // fichero): la txalaparta tiene cuatro tablas, de la grave (36) a la aguda (43); la pandeireta, golpe en 36
  // y sonaja/jingle en 41. Con pickZoneForMidi por cercanía, kick=Lo y snare/hihat=Hi caen en
  // tablas DISTINTAS → recupera el Hi/Lo del txalaparta y el shake de la pandeireta.
  // GÉNEROS CON PERCUSIÓN TRADICIONAL PROPIA (sacado a constante 2026-08-10: estaba suelto
  // en un test inline dentro de celticPercussionActive y no se leía de un vistazo).
  // +medieval (2026-08-12): tocaba el bombo y la caja del SINTETIZADOR pese a declarar
  // `framedrum` en AUTO_COMPOSER_GENRE_BANKS y a tener afinación propia en real-drum-samples
  // ("nakers y tambor de marco"). Cae al banco por defecto de activeBankName() —framedrum—,
  // que es justo el tambor de marco medieval, y ninguno de sus subgéneros (canto-llano,
  // estampie, saltarello, cantiga, monodia, arsnova) casa con las ramas vasca ni gallega.
  // `world` NO entra aquí: su percusión real es el djembé, que le llega por latin-percussion.
  const GENEROS_PERCUSION_TRADICIONAL = /^(celtic|celta|nativeamerican|medieval)$/;
  function tienePercusionTradicional(genero) {
    return GENEROS_PERCUSION_TRADICIONAL.test(String(genero || '').toLowerCase());
  }

  const BANKS = {
    framedrum:  { kick: 36, snare: 41, hihat: 41, hihatOpen: 41 },   // bodhrán: dún grave / tá agudo
    pandeireta: { kick: 38, snare: 38, hihat: 42, hihatOpen: 42 },   // golpe (≈36) / jingle (≈41) por cercanía
    txalaparta: { kick: 36, snare: 43, hihat: 43, hihatOpen: 43 },   // la tabla grave alterna con la aguda
  };

  // Sub-género (de la receta de canción) → banco de percusión tradicional.
  function activeBankName() {
    if (typeof state === 'undefined' || !state) return 'framedrum';
    const sub = String((state.autoComposerSongRecipe || {}).subgenre || '').toLowerCase();
    if (sub === 'vasco') return 'txalaparta';
    if (/^(celta|gallego|galaico)$/.test(sub)) return 'pandeireta';
    return 'framedrum'; // irlandés/escocés/gaélico (y default)
  }

  function pickZoneForMidi(map, midi) {
    let nearest = null;
    let nearestDist = Infinity;
    for (let i = 0; i < map.length; i++) {
      const z = map[i];
      const lo = Number.isFinite(z.midiMin) ? z.midiMin : z.midi;
      const hi = Number.isFinite(z.midiMax) ? z.midiMax : z.midi;
      if (midi >= lo && midi <= hi) return z;
      // Estos bancos folk tienen zonas de UN punto cuyo midi no siempre coincide con el
      // rol pedido (el manifiesto del txalaparta/pandeireta sale del proxy VCSL con midis
      // raros). Sin esto, cualquier rol no-exacto caía a map[0] → el txalaparta sonaba
      // SIEMPRE la misma tabla (sin Hi/Lo) y la pandeireta nunca hacía el shake. Caer a la
      // zona MÁS CERCANA preserva la intención (Lo vs Hi, golpe vs sonaja).
      const center = Number.isFinite(z.midi) ? z.midi : (lo + hi) / 2;
      const dist = Math.abs(center - midi);
      if (dist < nearestDist) { nearestDist = dist; nearest = z; }
    }
    return nearest || map[0] || null;
  }

  const preloadStarted = Object.create(null);
  function ensureLoaded(bank) {
    if (preloadStarted[bank]) return;
    if (typeof preloadInstrumentBanks !== 'function') return;
    preloadStarted[bank] = true;
    try {
      const p = preloadInstrumentBanks([bank]);
      if (p && typeof p.catch === 'function') p.catch(() => { preloadStarted[bank] = false; });
    } catch (e) { preloadStarted[bank] = false; }
  }

  function celticPercussionActive() {
    if (typeof state === 'undefined' || !state) return null;
    // nativeamerican añadido: su latido pow-wow sonaba en kit SINTÉTICO; cae al banco 'framedrum'
    // por defecto (activeBankName), que ES un tambor de marco real (= el tambor pow-wow) y ya lo precarga.
    if (!tienePercusionTradicional(state.autoComposerGenre)) return null;
    const bank = activeBankName();
    const cached = typeof isBankCached === 'function' && isBankCached(bank);
    if (!cached) { ensureLoaded(bank); return null; }
    return bank;
  }

  /**
   * Reproduce el tambor tradicional para un rol del beat. Devuelve true si lo hizo (el
   * sintetizador llamante aborta con `return`); false si no aplica (sigue el synth).
   */
  function maybeTriggerCelticDrum(role, time, velocity, channelGain) {
    const bank = celticPercussionActive();
    if (!bank) return false;
    // Estos tambores NO tienen claps/platos/toms del kit moderno: suprimir (true sin sonar)
    // → aborta también el sintético del llamante. Esto es lo que quita lo "electrónico".
    if (role === 'clap' || role === 'tom' || role === 'ride' || role === 'crash' || role === 'perc') return true;
    const midi = BANKS[bank] && BANKS[bank][role];
    if (!midi) return false;
    if (typeof audioCtx === 'undefined' || !audioCtx) return false;
    if (typeof getCachedBankSampleMap !== 'function') return false;
    const map = getCachedBankSampleMap(bank);
    if (!map || !map.length) return false;
    const zone = pickZoneForMidi(map, midi);
    const buffer = zone && (zone.buffer || (Array.isArray(zone.layers) && zone.layers[0] && zone.layers[0].buffer));
    if (!buffer || !(Number(buffer.duration) > 0.02)) return false;
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      // Variación de tono sutil: un tambor de mano no suena idéntico golpe a golpe.
      src.detune.value = (((Number(time) || 0) * 13) % 9 - 4) * 12;
      const gain = audioCtx.createGain();
      // Niveles por rol subidos (medido 07-05, "batería ENTERRADA 31.5dB"): el
      // banco framedrum venía a −9..−19 dB de pico (normalizado a −3 con backup
      // en _orig_backup/) y el tipper a lvl 0.4 × velocity ~0.3 quedaba a −29 dB
      // por golpe = inaudible bajo la banda. El tipper ES el pulso del bodhrán.
      const lvl = Number.isFinite(Number(window.CELTIC_BODHRAN_GAIN))
        ? Number(window.CELTIC_BODHRAN_GAIN)
        : (role === 'kick' ? 1.0 : (role === 'snare' ? 0.75 : 0.65));
      // Suelo solo para golpes positivos: velocity 0 explícita queda muda (cero intencional).
      gain.gain.value = (Number(velocity) === 0 ? 0 : Math.max(0.08, Math.min(1.4, (Number(velocity) || 0.8)))) * lvl;
      src.connect(gain);
      gain.connect(window.busDelContexto(audioCtx, channelGain, window.drumsBus, window.musicBus));
      src.start(time);
      // Gestión de recursos vía AudioNodeRegistry (todo nodo nuevo se registra). Al terminar
      // el golpe libera AMBOS nodos; si el contexto se destruye, releaseCategory los caza.
      // Liberación IDEMPOTENTE onended + safety-timer (patrón trigger-kick/one-shot): con
      // onended a solas, si el ctx se suspende/ahoga (pantalla apagada) el callback no
      // salta y los nodos del golpe quedan colgados del bus hasta el GC (churn).
      const reg = window.AudioNodeRegistry;
      let liberarNodos;
      if (reg && typeof reg.registerNode === 'function') {
        const srcId = reg.registerNode(src, 'celtic-bodhran');
        const gainId = reg.registerNode(gain, 'celtic-bodhran');
        liberarNodos = () => { reg.release(srcId); reg.release(gainId); };
      } else {
        liberarNodos = () => { try { src.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } try { gain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } };
      }
      let liberado = false;
      let safetyTimerId = 0;
      const liberarGolpe = () => {
        if (liberado) return;
        liberado = true;
        if (safetyTimerId) { clearTimeout(safetyTimerId); safetyTimerId = 0; }
        liberarNodos();
      };
      src.onended = liberarGolpe;
      const esperaMs = Math.max(0, ((Number(time) || 0) - audioCtx.currentTime) * 1000);
      // En un cálculo en archivo (radio, exportar) no: cortaría el golpe antes de sonar (ver percusion-de-muestras.js).
      if (typeof audioCtx.startRendering !== 'function') safetyTimerId = setTimeout(liberarGolpe, Math.max(300, esperaMs + buffer.duration * 1000 + 500));
      return true;
    } catch (e) { return false; }
  }

  // PRECARGA EAGER: nada precargaba la percusión celta → los primeros (o todos los) golpes
  // caían al SYNTH ("percusión electrónica"). Precarga los 3 bancos al entrar en celta para
  // que el bodhrán/pandeireta/txalaparta estén cacheados ANTES del primer beat. Idempotente.
  function prewarmCelticPercussion() {
    if (typeof state === 'undefined' || !state) return;
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    if (!tienePercusionTradicional(genero)) return;
    // medieval/nativeamerican (2026-09-07): solo entraba celta, así que su tambor de marco se
    // cargaba PEREZOSO al primer golpe y hasta entonces sonaba el kit sintético. Cargan solo
    // el framedrum (su único banco); celta sigue precargando los tres.
    ensureLoaded('framedrum');
    if (/^(celtic|celta)$/.test(genero)) { ensureLoaded('pandeireta'); ensureLoaded('txalaparta'); }
  }

  window.maybeTriggerCelticDrum = maybeTriggerCelticDrum;
  window.prewarmCelticPercussion = prewarmCelticPercussion;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[CelticPercussion] bodhrán/pandeireta/txalaparta cargado');
})();
