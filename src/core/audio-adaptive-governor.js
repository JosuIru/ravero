/**
 * GOBERNADOR ADAPTATIVO DE AUDIO — "no puede ser que tenga que probar yo".
 *
 * Mide en runtime si el hilo de audio se AHOGA (el reloj del contexto avanza menos
 * que el reloj de pared = underruns → "sucio/saturado/entrecortado") y baja el motor
 * de nivel automáticamente, recordando el resultado por dispositivo (localStorage):
 *
 *   nivel 0  motor completo (default)
 *   nivel 1  LITE en vivo: capas de ambiente fuera + freeverb/delay de máster fuera
 *            (re-aplica el tono del género actual; sin recargar)
 *   nivel 2  LITE + 24 kHz: mitad de coste de TODO el DSP. Exige recrear el
 *            AudioContext → se persiste y se recarga UNA sola vez (con aviso).
 *   nivel 3  ULTRALITE: además recorta el DSP POR VOZ (cap de voces sostenidas 4,
 *            unísono supersaw y PWM fuera). En vivo, sin recarga.
 *
 * En la siguiente visita el nivel guardado se aplica desde el arranque
 * (audio-engine-lite.js y audio-context.js leen NGM_AUDIO_TIER), así que la
 * calibración ocurre UNA vez por dispositivo, no en cada sesión.
 *
 * Umbrales conservadores para cero falsos positivos en equipos sanos: solo cuenta
 * ventanas con la página visible y reproduciendo de principio a fin.
 * Opt-out: window.AUDIO_ADAPTIVE = false. Reset del nivel guardado: ?tier=0.
 */
(function() {
  'use strict';

  const TIER_STORAGE_KEY = 'NGM_AUDIO_TIER';
  const RELOAD_GUARD_KEY = 'NGM_AUDIO_TIER_RELOADED';
  const WINDOW_MS = 5000;
  // ms de atraso del reloj de audio por ventana de 5 s para considerarla "ahogada".
  // Un equipo sano mide 0-3; el Redmi 8 medía 300-1800. 250 deja margen de sobra
  // (subido de 120: el arranque/decode de bancos puede atascar picos legítimos).
  const STARVED_WINDOW_MS = () => (Number.isFinite(Number(window.AUDIO_ADAPTIVE_THRESHOLD_MS))
    ? Number(window.AUDIO_ADAPTIVE_THRESHOLD_MS) : 250);
  const STRIKES_TO_TIER1 = 4;   // ~20 s ahogado SEGUIDO → lite en vivo
  const STRIKES_TO_TIER2 = 5;   // ~25 s MÁS tras el lite → 24 kHz (recarga única)
  // AHOGO CATASTRÓFICO: un móvil que mide 700+ ms de atraso (medido en campo: 1773)
  // NO es un pico de decode — el motor no le cabe. Cuenta DOBLE y acorta el warmup,
  // para rescatarlo en ~2 ventanas en vez de 80 s (el usuario tapaba play/pause y el
  // contador de "reproducción continua" nunca llegaba a los 60 s → nunca degradaba).
  const CATASTROPHIC_MS = () => (Number.isFinite(Number(window.AUDIO_ADAPTIVE_CATASTROPHIC_MS))
    ? Number(window.AUDIO_ADAPTIVE_CATASTROPHIC_MS) : 700);
  // CALENTAMIENTO: la decodificación de bancos y el primer llenado de caches atascan
  // el audio unos segundos de forma LEGÍTIMA — medir ahí producía falsos positivos
  // que degradaban el motor EN TODOS los dispositivos (y quedaba persistido). No se
  // mide nada durante los primeros 60 s desde que empieza a reproducir.
  const WARMUP_MS = () => (Number.isFinite(Number(window.AUDIO_ADAPTIVE_WARMUP_MS)) ? Number(window.AUDIO_ADAPTIVE_WARMUP_MS) : 60000);
  // Warmup CORTO para el ahogo catastrófico: si el motor no cabe (700+ ms), no tiene
  // sentido esperar 60 s — a los 18 s ya se puede distinguir un pico de decode (que
  // remite) de una incapacidad sostenida (que no).
  const WARMUP_CATASTROPHIC_MS = 18000;

  // El gobernador SOLO gobierna dispositivos con pinta de móvil (viewport estrecho:
  // mismo criterio que la fachada — no usar UA/pointer, que el shim del deploy los
  // parchea). Un escritorio NUNCA se auto-degrada; si heredó un tier guardado por
  // error (bug previo), se LIMPIA solo al arrancar (auto-curación).
  function esDispositivoGobernable() {
    // Real-device (UA, estable) OR viewport. Antes SOLO viewport → un false transitorio
    // al arrancar (viewport sin asentar) disparaba la auto-curación que BORRA el tier
    // guardado ("al recargar ya no funciona el t"). El móvil real lo conserva siempre.
    if (window.__NGM_REAL_MOBILE === true) return true;
    try { return window.matchMedia && window.matchMedia('(max-width: 768px)').matches; } catch (_e) { return window.innerWidth <= 768; }
  }

  // SUELO EN FRÍO: mismo criterio que audio-engine-lite.js — un móvil REAL arranca ya
  // en tier 1 (lite) aunque no haya nada persistido, para no sonar a plena calidad y
  // petardear en la primera visita sin caché. Así el gobernador mide DESDE tier 1 y, si
  // aún se ahoga, escala directo a 2/3 en vez de re-descubrir el 1. No escribe nada:
  // el suelo se recalcula en cada arranque (el móvil real "siempre lite" es de proyecto).
  function sueloTierMovilReal() {
    // SUELO A PRUEBA (2026-08-23, "en móvil la música es más monótona que en el PC"): el
    // "siempre lite" castigaba también a los teléfonos capaces — sin capas de ambiente ni
    // reverb del máster PARA SIEMPRE. Si este dispositivo ya DEMOSTRÓ salud sostenida a
    // calidad completa (marca NGM_AUDIO_TIER_SANO, la pone la recuperación de abajo y la
    // borra cualquier ahogo), arranca a plena calidad; el gobernador sigue midiendo y
    // re-degrada solo si de verdad hace falta.
    try { if (localStorage.getItem(TIER_STORAGE_KEY + '_SANO') === '1') return 0; } catch (_e) { /* privado */ }
    return (window.__NGM_REAL_MOBILE === true && window.FORCE_FULL_QUALITY !== true) ? 1 : 0;
  }
  function marcarDispositivoSano(sano) {
    try {
      if (sano) localStorage.setItem(TIER_STORAGE_KEY + '_SANO', '1');
      else localStorage.removeItem(TIER_STORAGE_KEY + '_SANO');
    } catch (_e) { /* privado */ }
  }
  function getStoredTier() {
    let persistido = 0;
    try {
      persistido = Math.max(0, Math.min(3, Number(localStorage.getItem(TIER_STORAGE_KEY)) || 0));
      // CADUCIDAD (fix "degrada y NUNCA recupera"): una sesión mala (térmica, otras apps abiertas)
      // degradaba el dispositivo PARA SIEMPRE (24kHz/ultralite hasta ?tier=0 manual). El tier
      // persistido caduca a los 3 días → el dispositivo vuelve a intentar calidad completa y el
      // governor re-degrada solo si de verdad hace falta.
      const stampMs = Number(localStorage.getItem(TIER_STORAGE_KEY + '_AT')) || 0;
      const TIER_TTL_MS = 3 * 24 * 3600 * 1000;
      if (persistido > 0 && stampMs > 0 && (Date.now() - stampMs) > TIER_TTL_MS) {
        persistido = 0;
        localStorage.removeItem(TIER_STORAGE_KEY);
        localStorage.removeItem(TIER_STORAGE_KEY + '_AT');
      }
    } catch (_e) { persistido = 0; }
    return Math.max(persistido, sueloTierMovilReal());
  }
  function setStoredTier(tier) {
    try {
      localStorage.setItem(TIER_STORAGE_KEY, String(tier));
      localStorage.setItem(TIER_STORAGE_KEY + '_AT', String(Date.now()));
    } catch (_e) { /* privado/lleno */ }
  }

  function aplicarLiteEnVivo() {
    window.AUDIO_ENGINE_LITE = true;
    window.ATMOSPHERE_ENABLED = false;
    window.DRONE_LAYER = false;
    window.DRONE_DIDGERIDOO = false;
    window.PSYCHOACTIVE_LAYER = false;
    window.CYBER_FX = false;
    // Sin reaplicar el género: sonando no quitaba nada y sí retocaba la canción (ver vigia-de-fluidez.js, 12-23).
    if (typeof window.showToast === 'function') {
      window.showToast('Audio: aligerando el motor para este dispositivo…', { severity: 'info', key: 'audio-tier-1' });
    }
  }

  function escalarATier2() {
    setStoredTier(2);
    // PODA TÉRMICA DE DENSIDAD: en los móviles honestos (ya a 24 kHz + lite) este
    // escalón era un NO-OP — el teléfono seguía ahogándose sin que el governor tuviera
    // nada más que recortar hasta el ultralite. Ralear el relleno rítmico (semicorcheas
    // impares de hihat/perc, ver schedule-note) baja carga SOSTENIDA sin sonar roto.
    window.MOBILE_DENSITY_RELIEF = 0.7;
    // Y las VOCES SOSTENIDAS a 6 (los géneros ambientales — ingravidez medía ax>2000 —
    // no tienen batería que ralear: su carga son pads/cellos largos). El ultralite baja
    // luego a 4 si tampoco basta. Se respeta un knob ya fijado por el usuario.
    if (!Number.isFinite(Number(window.MOBILE_MAX_SUSTAINED_VOICES))) {
      window.MOBILE_MAX_SUSTAINED_VOICES = 6;
      try {
        if (window.InstrumentEngine && typeof window.InstrumentEngine.init === 'function') {
          window.InstrumentEngine.init({ isMobile: true });
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'reconfigurar InstrumentEngine al cambiar de nivel del gobernador'); }
    }
    // RECARGA INÚTIL: el tier 2 recarga para aplicar 24 kHz + lite — pero en modo honesto el
    // shim YA arranca a 24 kHz desde el frame 0. Recargar en pleno directo = corte de audio
    // gratis para aplicar lo que ya está. Se activa lite EN VIVO y se sigue (si aún se ahoga,
    // el tier 3 ULTRALITE actúa sin recarga).
    if (window.audioCtx && Number(window.audioCtx.sampleRate) <= 24000) {
      window.AUDIO_ENGINE_LITE = true;
      return;
    }
    let yaRecargado = false;
    try { yaRecargado = sessionStorage.getItem(RELOAD_GUARD_KEY) === '1'; } catch (_e) { /* noop */ }
    if (yaRecargado) return; // nunca bucles de recarga: una por sesión como máximo
    try { sessionStorage.setItem(RELOAD_GUARD_KEY, '1'); } catch (_e) { /* noop */ }
    if (typeof window.showToast === 'function') {
      window.showToast('Audio: optimizando para este dispositivo (un momento)…', { severity: 'warn', key: 'audio-tier-2' });
    }
    setTimeout(() => { try { window.location.reload(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'audio-adaptive-governor.js · escalarATier2'); /* noop */ } }, 1500);
  }

  // Nivel 3 ULTRALITE — para el teléfono al que ni el tier 2 (lite + 24 kHz) le
  // cabe el grafo (medido en campo: ax 400-2400 con t:2). Recorta el DSP POR VOZ:
  // cap de voces sostenidas a 4 (knob MOBILE_MAX_SUSTAINED_VOICES, respetado si el
  // usuario ya lo fijó) y unísono/PWM del supersaw fuera. Actúa EN VIVO (los gates
  // se consultan por nota), sin recarga.
  function aplicarUltraliteEnVivo() {
    window.AUDIO_ENGINE_ULTRALITE = true;
    window.MOBILE_DENSITY_RELIEF = 0.55;
    window.SUPERSAW_UNISON = false;
    window.PWM_ENABLED = false;
    if (!Number.isFinite(Number(window.MOBILE_MAX_SUSTAINED_VOICES))) {
      window.MOBILE_MAX_SUSTAINED_VOICES = 4;
    }
    // Reconfigurar el pool de voces con el cap nuevo (lee el knob de arriba).
    try {
      if (window.InstrumentEngine && typeof window.InstrumentEngine.init === 'function') {
        window.InstrumentEngine.init({ isMobile: true });
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'audio-adaptive-governor.js · aplicarUltraliteEnVivo'); /* el cap actúa igualmente en las voces nuevas */ }
    if (typeof window.showToast === 'function') {
      window.showToast('Audio: modo mínimo para este dispositivo…', { severity: 'warn', key: 'audio-tier-3' });
    }
  }

  // Escritorio: al recuperarse, los recortes POR VOZ del ultralite (poda de densidad y cap de voces,
  // pensados para móvil) no tienen tier 2 al que volver — se deshacen enteros y el pool vuelve a
  // su tamaño de escritorio. Sin esto la recuperación dejaba hihats raleados para toda la sesión.
  function deshacerRecortesPorVozEscritorio() {
    window.MOBILE_DENSITY_RELIEF = undefined;
    window.MOBILE_MAX_SUSTAINED_VOICES = undefined;
    try {
      if (window.InstrumentEngine && typeof window.InstrumentEngine.init === 'function') {
        window.InstrumentEngine.init({ isMobile: false });
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'reconfigurar InstrumentEngine al cambiar de nivel del gobernador'); }
  }

  function startAudioAdaptiveGovernor() {
    if (window.AUDIO_ADAPTIVE === false) return;
    // ESCRITORIO (2026-09-16, primer informe de un portátil flojo antes de la beta: 880 cortes en
    // 6 min, peor 1,46 s). "Un escritorio NUNCA se auto-degrada" dejaba a un PC flojo sin más red
    // que el alivio y el freeze, que miran el PLANIFICADOR y no el hilo de audio — medido a CPU ×6:
    // con los dos puestos el lag seguía al doble del umbral. Ahora el escritorio también se
    // gobierna, pero sin las dos cosas que hicieron daño la otra vez: NO persiste (cada sesión
    // empieza a calidad completa; el tier guardado por el bug viejo se sigue limpiando) y NO
    // recarga (el 24 kHz se salta: de lite a ultralite, todo en vivo). Umbrales y warmup, los de
    // siempre: un equipo sano mide 0-3 ms por ventana contra 250.
    const esEscritorio = !esDispositivoGobernable();
    if (esEscritorio) {
      try { localStorage.removeItem(TIER_STORAGE_KEY); localStorage.removeItem(TIER_STORAGE_KEY + '_AT'); } catch (_e) { /* noop */ }
    }
    const guardarTier = (nivel) => { if (!esEscritorio) setStoredTier(nivel); };
    window.__NGM_AUDIO_TIER_VIVO = () => ({ tier, escritorio: esEscritorio });

    let tier = esEscritorio ? 0 : getStoredTier();
    // Tier persistido de otra sesión: re-aplicar también la poda de densidad (la
    // recarga del tier 2 la perdía; el resto de flags los re-monta audio-engine-lite).
    if (tier >= 2 && !Number.isFinite(Number(window.MOBILE_DENSITY_RELIEF))) {
      window.MOBILE_DENSITY_RELIEF = tier >= 3 ? 0.55 : 0.7;
    }
    if (tier >= 2 && !Number.isFinite(Number(window.MOBILE_MAX_SUSTAINED_VOICES))) {
      window.MOBILE_MAX_SUSTAINED_VOICES = tier >= 3 ? 4 : 6;
    }
    let playingSinceMs = 0;
    // El nivel guardado ≥1 se materializa al arranque en audio-engine-lite.js (flags)
    // y ≥2 en audio-context.js (24 kHz); aquí solo seguimos midiendo por si hay que subir.
    let refPerf = 0;
    let refCtx = 0;
    let playedWholeWindow = false;
    let strikes = 0;
    let strikesTier2 = 0;
    let strikesTier3 = 0;
    let ventanasSanasTier3 = 0;
    let recuperacionUsada = false;
    let ventanasSanasTier1 = 0;
    let recuperacionTier1Usada = false;

    setInterval(() => {
      const ctx = window.audioCtx;
      const playingNow = Boolean(window.state && window.state.playing);
      if (!ctx || ctx.state !== 'running' || !playingNow || document.hidden) {
        refPerf = 0; playedWholeWindow = false; playingSinceMs = 0;
        return;
      }
      const nowPerf = performance.now();
      // Calentamiento: no medir hasta llevar WARMUP_MS reproduciendo seguido. Excepción:
      // el ahogo catastrófico usa un warmup CORTO (18 s) para rescatar rápido al móvil.
      if (!playingSinceMs) playingSinceMs = nowPerf;
      const reproduciendoMs = nowPerf - playingSinceMs;
      if (reproduciendoMs < Math.min(WARMUP_MS(), WARMUP_CATASTROPHIC_MS)) {
        refPerf = 0; playedWholeWindow = false;
        return;
      }
      if (refPerf && playedWholeWindow) {
        const esperadoSegundos = (nowPerf - refPerf) / 1000;
        const realSegundos = ctx.currentTime - refCtx;
        const atrasoMs = Math.max(0, (esperadoSegundos - realSegundos) * 1000);
        // Publicar el atraso para el overlay de diagnóstico (?dbg=1): es la métrica de
        // ahogo del hilo de audio ya calibrada en campo, mejor que recalcularla fuera.
        window.__NGM_AUDIO_STARVE_MS = Math.round(atrasoMs);
        const catastrofico = atrasoMs > CATASTROPHIC_MS();
        const ahogado = atrasoMs > STARVED_WINDOW_MS();
        // El ahogo NORMAL solo cuenta tras el warmup completo (evita falsos positivos
        // por decode). El CATASTRÓFICO cuenta ya tras el warmup corto (18 s) y DOBLE.
        const pasadoWarmupCompleto = reproduciendoMs >= WARMUP_MS();
        // Cambio de género reciente = ráfaga de decode LEGÍTIMA (bancos del género nuevo):
        // no cuenta como ahogo normal (el catastrófico sí — un motor que no cabe no es
        // un pico de decode). Sin esto, cada cambio de género sumaba strikes y una sesión
        // larga se degradaba de tier inevitablemente ("con el rato se deteriora").
        const cambioGeneroRecienteMs = Date.now() - (Number(window.__ultimoGeneroAplicadoTimbresAtMs) || 0);
        const enRafagaDeCambio = cambioGeneroRecienteMs >= 0 && cambioGeneroRecienteMs < 15000;
        const incremento = catastrofico ? 2 : (ahogado && pasadoWarmupCompleto && !enRafagaDeCambio ? 1 : 0);
        if (incremento && !esEscritorio) marcarDispositivoSano(false);   // un ahogo real retira la calidad probada
        if (tier === 0) {
          // Decaimiento suave (−1) en ventanas sanas en vez de reset duro: un móvil que
          // se ahoga a rachas sigue acumulando hacia la degradación.
          strikes = incremento ? strikes + incremento : Math.max(0, strikes - 1);
          if (strikes >= STRIKES_TO_TIER1) {
            tier = 1;
            guardarTier(1);
            strikes = 0;
            aplicarLiteEnVivo();
          }
        } else if (tier === 1) {
          strikesTier2 = incremento ? strikesTier2 + incremento : Math.max(0, strikesTier2 - 1);
          if (strikesTier2 >= STRIKES_TO_TIER2) {
            strikesTier2 = 0;
            if (esEscritorio) {
              // Sin recarga ni 24 kHz: del lite directo al ultralite en vivo.
              tier = 3;
              aplicarUltraliteEnVivo();
            } else {
              tier = 2;
              escalarATier2();
            }
          }
          // RECUPERACIÓN 1→0 (simétrica a la 3→2): ~3 min de ventanas sanas Y HOLGADAS
          // (< 60 ms, no solo bajo el umbral de ahogo) → calidad completa EN VIVO y marca
          // de dispositivo sano para arrancar a plena la próxima sesión. Una vez por
          // sesión; si re-ahoga, los strikes lo devuelven y la marca se borra arriba.
          const holgado = atrasoMs < 60;
          if (incremento || !holgado) {
            ventanasSanasTier1 = 0;
          } else {
            ventanasSanasTier1 += 1;
            if (ventanasSanasTier1 >= 36 && !recuperacionTier1Usada) {
              recuperacionTier1Usada = true;
              ventanasSanasTier1 = 0;
              tier = 0;
              try { localStorage.removeItem(TIER_STORAGE_KEY); localStorage.removeItem(TIER_STORAGE_KEY + '_AT'); } catch (_e) { /* noop */ }
              if (!esEscritorio) marcarDispositivoSano(true);
              // Deshacer el lite en vivo: fuera los overrides (mandan los defaults) y
              // la atmósfera, si el género que suena la lleva (sin reaplicar el género entero).
              window.AUDIO_ENGINE_LITE = false;
              window.ATMOSPHERE_ENABLED = undefined;
              window.DRONE_LAYER = undefined;
              window.DRONE_DIDGERIDOO = undefined;
              window.PSYCHOACTIVE_LAYER = undefined;
              window.CYBER_FX = undefined;
              window.VigiaDeFluidez?.atmosferaDelGeneroQueSuena?.();
              if (typeof window.showToast === 'function') {
                window.showToast('Audio: este dispositivo puede con la calidad completa — activada.', { severity: 'info', key: 'audio-tier-full' });
              }
            }
          }
        } else if (tier === 2) {
          // El 24 kHz + lite no bastó (seguimos ahogados tras la recarga del tier 2):
          // ULTRALITE en vivo — mismo criterio de strikes que los escalones previos.
          strikesTier3 = incremento ? strikesTier3 + incremento : Math.max(0, strikesTier3 - 1);
          if (strikesTier3 >= STRIKES_TO_TIER2) {
            tier = 3;
            strikesTier3 = 0;
            guardarTier(3);
            aplicarUltraliteEnVivo();
          }
        } else if (tier === 3) {
          // RECUPERACIÓN EN SESIÓN (fix "con el rato se deteriora y no vuelve"): el
          // ultralite (4 voces, sin unísono) era un TRINQUETE — un pico transitorio
          // (calor, otra app) degradaba el sonido para toda la sesión. Tras ~2 min de
          // ventanas SANAS seguidas se vuelve al tier 2 (los recortes de ultralite se
          // deshacen en vivo). Histéresis: una sola recuperación por sesión — si vuelve
          // a ahogarse, re-escala por strikes y ahí se queda (el motor no le cabe).
          if (incremento) {
            ventanasSanasTier3 = 0;
          } else {
            ventanasSanasTier3 += 1;
            if (ventanasSanasTier3 >= 24 && !recuperacionUsada) {
              recuperacionUsada = true;
              ventanasSanasTier3 = 0;
              // En escritorio no hubo tier 2 (sin 24 kHz): se vuelve al lite.
              tier = esEscritorio ? 1 : 2;
              guardarTier(2);
              window.AUDIO_ENGINE_ULTRALITE = false;
              window.SUPERSAW_UNISON = true;
              window.PWM_ENABLED = true;
              if (esEscritorio) {
                deshacerRecortesPorVozEscritorio();
              } else {
                window.MOBILE_DENSITY_RELIEF = 0.7; // se recupera un escalón, no del todo
                if (Number(window.MOBILE_MAX_SUSTAINED_VOICES) === 4) {
                  window.MOBILE_MAX_SUSTAINED_VOICES = 6; // el cap del tier 2, no el mínimo
                }
              }
              if (typeof window.showToast === 'function') {
                window.showToast('Audio: el dispositivo respira — recuperando calidad…', { severity: 'info', key: 'audio-tier-recover' });
              }
            }
          }
        }
      }
      refPerf = nowPerf;
      refCtx = ctx.currentTime;
      playedWholeWindow = true;
    }, WINDOW_MS);
  }

  window.startAudioAdaptiveGovernor = startAudioAdaptiveGovernor;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(startAudioAdaptiveGovernor, 4000), { once: true });
  } else {
    setTimeout(startAudioAdaptiveGovernor, 4000);
  }
})();
