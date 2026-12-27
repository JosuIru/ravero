/**
 * PERCUSIÓN LATINA AUXILIAR — claves, cowbell (campana) y güiro reales (CC0 Virtuosity).
 * ============================================================================
 * La conga/bongó (latin-percussion.js) cubren el beat; esto añade la capa que hace que
 * salsa/latin suenen DE VERDAD a salsa: la CLAVE (el patrón rector son 3-2), la CAMPANA
 * marcando el tiempo y el GÜIRO en los contratiempos. Son patrones FIJOS idiomáticos, no
 * derivados del beat. Samples reales CC0 (Virtuosity Drums), round-robin anti-mecánico.
 *
 * Se engancha en maybeTriggerLatinDrum (latin-percussion.js): cuando suena percusión latina
 * lee state.playbackStepCounter y dispara las piezas cuyo patrón incluye ese step (una sola
 * vez por step). Reproduce el buffer directo → drumsBus, como conga/darbuka.
 *
 * Opt-out: window.LATIN_AUX_ENABLED = false. Volumen: window.LATIN_AUX_GAIN (def 1).
 */
(function () {
  'use strict';

  // + ska/reggae (2026-07-06): el shaker/maracas continuo del roots, el cowbell de
  // rockers/two-tone y el güiro del ska clásico — la capa de mano que les faltaba.
  // Sus pasos van por subestilo abajo; dub/nyabinghi/ska-punk quedan VACÍOS a
  // propósito (espacio, ritual y crudeza son su seña). Disparo vía trigger-hat.
  const GENRES = new Set(['salsa', 'latin', 'cumbia', 'ska', 'reggae', 'bossanova']);
  // Config de assets por pieza (samples reales CC0). Los PASOS por defecto = salsa (son clave 3-2,
  // el esqueleto rítmico de la salsa). El subestilo de la receta puede sobrescribir los pasos.
  const PATTERNS = {
    claves:  { steps: [0, 3, 6, 10, 12], gain: 1.0, base: 'assets/multisamples/ready-lite/latin-aux/claves',  rr: 4 },
    cowbell: { steps: [0, 4, 8, 12],     gain: 0.7, base: 'assets/multisamples/ready-lite/latin-aux/cowbell', rr: 4 },
    guiro:   { steps: [2, 6, 10, 14],    gain: 0.55, base: 'assets/multisamples/ready-lite/latin-aux/guiro',  rr: 4 },
    // 2ª tanda Virtuosity (2026-07-03): TIMBALES/maracas/cabasa/agogó reales.
    // Timbal sobrio por defecto: el golpe de parche como GESTO, no como ritmo continuo
    // (la cáscara/campana ya la cubre el cowbell): grave en el pickup al 1 (step 15,
    // el remate de frase más universal de la salsa) y agudo en la mitad del compás.
    'timbale-lo': { steps: [15], gain: 0.6,  base: 'assets/multisamples/ready-lite/latin-aux/timbale-lo', rr: 4 },
    'timbale-hi': { steps: [7],  gain: 0.5,  base: 'assets/multisamples/ready-lite/latin-aux/timbale-hi', rr: 4 },
    // Maracas en corcheas rectas: el colchón continuo del son/salsa (gain bajo: textura).
    maracas: { steps: [0, 2, 4, 6, 8, 10, 12, 14], gain: 0.3, base: 'assets/multisamples/ready-lite/latin-aux/maracas', rr: 4 },
    // Cabasa y agogó: apagados por defecto — entran por subestilo (cabasa=chachachá,
    // agogó=cumbia), donde SON la seña. [] = solo suenan donde el override los pide.
    cabasa:     { steps: [], gain: 0.4,  base: 'assets/multisamples/ready-lite/latin-aux/cabasa',   rr: 4 },
    'agogo-hi': { steps: [], gain: 0.45, base: 'assets/multisamples/ready-lite/latin-aux/agogo-hi', rr: 4 },
    'agogo-lo': { steps: [], gain: 0.5,  base: 'assets/multisamples/ready-lite/latin-aux/agogo-lo', rr: 4 },
  };
  // PASOS POR SUBESTILO: la salsa (son/dura/mambo/timba/songo/guaracha/romantica/genérico) usa el
  // son clave + campana + güiro (los PATTERNS por defecto). Pero cumbia/merengue/bachata/bolero NO
  // son música de clave (tienen güira/guacharaca) → quitamos la clave y dejamos el scrape/campana
  // idiomático. El chachachá mantiene clave pero con la campana en el "cha-cha-cha". Subestilo sin
  // entrada aquí (= salsa) usa los pasos por defecto de PATTERNS. [] = pieza apagada.
  // OVERRIDE POR GÉNERO (antes que el subestilo): bossanova usa recetas de la
  // familia jazz (swing/bebop/bossa...) pero su capa de mano es SIEMPRE la
  // bossa — clave brasileña suave + cabasa en corcheas (el susurro de João).
  const STEPS_POR_GENERO = {
    bossanova: { claves: [0, 3, 6, 10, 13], cabasa: [0, 2, 4, 6, 8, 10, 12, 14] },
  };
  // GANANCIA POR GÉNERO (2026-08-18) — la misma pieza no pesa lo mismo en cada música.
  // Oído: "lo oigo de fondo continuo, no en los golpes" (bossanova).
  //   La cabasa de bossa toca corcheas rectas (8 por compás): no son golpes, es un colchón
  // permanente de ruido agudo. En chachachá la cabasa ES la seña del estilo y tiene que
  // oírse; aquí el propio código la describe como "el susurro de João", y un susurro no va
  // a la misma altura que un patrón protagonista. Referencia interna: las MARACAS, que
  // hacen exactamente este papel de colchón continuo, están a 0,3 "gain bajo: textura" —
  // la cabasa estaba a 0,4, por encima de la pieza cuyo rol comparte.
  //   Se multiplica en vez de reescribir PATTERNS.cabasa.gain para no bajarla en
  // salsa/latin/cumbia/ska/reggae, donde nadie se ha quejado y donde entra por subestilo.
  //   MEDIDO (eval:bisecar, pareado, ventanas de 20 s ×3 repeticiones): apagar esta capa
  // quita el 81 / 68 / 60 % de TODA la energía aguda de bossanova, contra 6 / 3 / −3 % del
  // control negativo (GENRE_FX_VINYL, que en bossanova no puede hacer nada). Sin solape: es
  // esta capa. Bossanova venía midiendo la energía aguda ~2,3× la de jazz y el suelo de
  // ruido 6,5 dB más alto, y con la capa apagada aterriza exactamente en el nivel de jazz.
  //   OJO CON LA VENTANA: con ventanas de 12 s la misma prueba daba 23 % y el control 24 %,
  // o sea NADA concluyente. La diferencia entre "no se demuestra" y "está clarísimo" fueron
  // los segundos de captura, no el efecto. Aquí la ventana corta miente.
  // Knobs: window.LATIN_AUX_GAIN_POR_GENERO = false (desactiva) o un objeto propio.
  const GANANCIA_POR_GENERO_DEFAULT = {
    bossanova: { cabasa: 0.5 },   // 0,4 × 0,5 = 0,20 (−6 dB) → por debajo de las maracas
  };
  function multiplicadorDeGanancia(genero, pieza) {
    if (window.LATIN_AUX_GAIN_POR_GENERO === false) return 1;
    const tabla = (window.LATIN_AUX_GAIN_POR_GENERO && typeof window.LATIN_AUX_GAIN_POR_GENERO === 'object')
      ? window.LATIN_AUX_GAIN_POR_GENERO
      : GANANCIA_POR_GENERO_DEFAULT;
    const porPieza = tabla[genero];
    const valor = porPieza ? Number(porPieza[pieza]) : NaN;
    return (Number.isFinite(valor) && valor > 0) ? valor : 1;
  }

  const STEPS_POR_SUBESTILO = {
    // ── REGGAE (subestilos de reggaeFamily) — el shaker (maracas) es el colchón
    // idiomático del roots; el cowbell marca en rockers/steppers/dancehall.
    roots:      { maracas: [0, 2, 4, 6, 8, 10, 12, 14] },
    lovers:     { maracas: [0, 2, 4, 6, 8, 10, 12, 14] },
    rocksteady: { maracas: [0, 2, 4, 6, 8, 10, 12, 14] },   // compartido con el rocksteady de ska
    rockers:    { maracas: [0, 2, 4, 6, 8, 10, 12, 14], cowbell: [0, 8] },
    steppers:   { maracas: [0, 2, 4, 6, 8, 10, 12, 14], cowbell: [0, 8] },
    dancehall:  { cowbell: [0, 8] },
    dub:        {},        // el dub vive del ESPACIO — nada de capa de mano
    nyabinghi:  {},        // ritual: percusión de mano pendiente (framedrum, otra ruta)
    // ── SKA — güiro en los offbeats (con el skank) en el clásico; cowbell two-tone.
    ska1:       { guiro: [2, 6, 10, 14] },
    ska2:       { cowbell: [0, 8] },
    ska3:       {},        // ska-punk: crudo, sin adornos

    // Piezas sin entrada en un override = APAGADAS en ese subestilo (el lookup de abajo
    // hace `override[pieza] || []`) — así los subestilos viejos no heredan por accidente
    // las piezas nuevas donde no son idiomáticas.
    cumbia:   { claves: [], cowbell: [0, 4, 8, 12], guiro: [0, 2, 4, 6, 8, 10, 12, 14],   // güiro/guacharaca = el motor
                'agogo-hi': [2, 10], 'agogo-lo': [6, 14] },                                // campana doble de la cumbia sonidera
    merengue: { claves: [], cowbell: [0, 4, 8, 12], guiro: [0, 2, 4, 6, 8, 10, 12, 14] }, // güira fast scrape
    bachata:  { claves: [], cowbell: [], guiro: [2, 6, 10, 14] },                          // güira suave a contratiempo
    bolero:   { claves: [], cowbell: [], guiro: [],
                maracas: [0, 2, 4, 6, 8, 10, 12, 14] },                                    // bolero = maracas suaves, nada más
    chacha:   { claves: [0, 3, 6, 10, 12], cowbell: [4, 6, 8, 12, 14], guiro: [2, 6, 10, 14], // campana cha-cha-cha
                cabasa: [0, 2, 4, 6, 8, 10, 12, 14],                                       // la cabasa ES el chachachá
                'timbale-lo': [0, 8], 'timbale-hi': [4, 12] },                             // timbal marcando el pulso
    // ── SALSA interna (2026-07-13): son/dura/mambo/timba/songo/guaracha/romantica compartían el
    // default (son clave) → sonaban IGUAL. Cada uno con su firma; la CAMPANA es el rasgo que más
    // los separa (son/romántica sobria on-beat; mambo/dura = campana de MAMBO en corcheas; timba/
    // songo sincopadas cubanas; guaracha rápida con güiro denso). La son clave [0,3,6,10,12] se
    // mantiene en todos (el esqueleto). Overrides COMPLETOS: la pieza omitida se apaga.
    son:       { claves: [0, 3, 6, 10, 12], cowbell: [0, 4, 8, 12], guiro: [2, 6, 10, 14],
                 'timbale-lo': [15], 'timbale-hi': [7], maracas: [0, 2, 4, 6, 8, 10, 12, 14] },
    dura:      { claves: [0, 3, 6, 10, 12], cowbell: [0, 2, 4, 6, 8, 10, 12, 14], guiro: [2, 6, 10, 14], // NY dura: campana de mambo
                 'timbale-lo': [0, 8, 15], 'timbale-hi': [3, 7, 11], maracas: [0, 2, 4, 6, 8, 10, 12, 14] }, // + timbal duro
    mambo:     { claves: [0, 3, 6, 10, 12], cowbell: [0, 2, 4, 6, 8, 10, 12, 14], guiro: [2, 6, 10, 14], // big band, campana driving
                 'timbale-lo': [0, 8], 'timbale-hi': [4, 12], 'agogo-hi': [7, 15], maracas: [0, 2, 4, 6, 8, 10, 12, 14] },
    timba:     { claves: [0, 3, 6, 10, 12], cowbell: [0, 3, 6, 8, 11, 14], guiro: [2, 6, 10, 14],       // cubana sincopada, densa
                 'timbale-lo': [5, 13, 15], 'timbale-hi': [3, 7, 11], cabasa: [0, 2, 4, 6, 8, 10, 12, 14],
                 maracas: [0, 2, 4, 6, 8, 10, 12, 14] },
    songo:     { claves: [0, 3, 6, 10, 12], cowbell: [0, 6, 8, 14], guiro: [2, 6, 10, 14],               // songo cubano, funky
                 'timbale-lo': [2, 10, 15], 'timbale-hi': [4, 7, 12], maracas: [0, 2, 4, 6, 8, 10, 12, 14] },
    guaracha:  { claves: [0, 3, 6, 10, 12], cowbell: [0, 4, 8, 12], guiro: [0, 2, 4, 6, 8, 10, 12, 14],  // rápida, güiro protagonista
                 'timbale-hi': [7], maracas: [0, 2, 4, 6, 8, 10, 12, 14] },
    romantica: { claves: [0, 3, 6, 10, 12], cowbell: [0, 8], guiro: [2, 10],                             // suave, sobria
                 maracas: [0, 2, 4, 6, 8, 10, 12, 14] },
  };

  const buffers = {}; // pieza -> [AudioBuffer...]
  let loading = false;
  // Un corte de red al entrar en salsa/cumbia dejaba la pieza muda toda la sesión (loading no volvía a false y
  // buffers[pieza] quedaba como [] → «ya cargada»). Ahora se reintenta lo que faltó, como mucho cada 15 s.
  // Medido con el reloj del contexto de audio (el compositor no lee el reloj de pared: check:motorpuro).
  const ESPERA_ENTRE_REINTENTOS_S = 15;
  let ultimoIntentoS = -Infinity;
  let lastStep = -1;
  let rrCounter = 0;
  // Cache del patrón por subestilo: el subestilo de la receta no cambia compás a compás (solo
  // al rerollear canción), pero esto se llama una vez por SEMICORCHEA (~8/s a 120bpm) — evita
  // re-lowercasear y relookupear STEPS_POR_SUBESTILO en cada step cuando no ha cambiado nada.
  let lastSubestilo = null;
  let cachedOverride = null;

  function getCtx() {
    return window.audioCtx || (window.state && window.state.audioContext) || null;
  }

  function ensureLoaded() {
    if (loading) return;
    const ctx = getCtx();
    if (!ctx || ctx.currentTime - ultimoIntentoS < ESPERA_ENTRE_REINTENTOS_S) return;
    const pendientes = Object.entries(PATTERNS).filter(([pieza]) => !buffers[pieza]);
    if (pendientes.length === 0) return;
    loading = true;
    ultimoIntentoS = ctx.currentTime;
    const cargas = [];
    pendientes.forEach(([pieza, cfg]) => {
      buffers[pieza] = [];
      for (let i = 1; i <= cfg.rr; i += 1) {
        cargas.push(fetch(`${cfg.base}/${pieza}-${i}.mp3`)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('404'))))
          // En la radio, ctx puede ser el offline de un trozo ya terminado (decodeAudioData rechaza): el vivo si lo hay.
          .then((ab) => ((window.__decodeAudioCtx && window.__decodeAudioCtx.state !== 'closed') ? window.__decodeAudioCtx : ctx).decodeAudioData(ab))
          .then((buf) => { buffers[pieza].push(buf); })
          .catch((error) => window.RedDeFallos?.anotar(error, 'percusión latina auxiliar: cargar ' + pieza)));
      }
    });
    Promise.all(cargas).then(() => {
      // Una pieza sin ninguna toma vuelve a «pendiente» para el próximo intento.
      pendientes.forEach(([pieza]) => { if (!buffers[pieza].length) delete buffers[pieza]; });
      loading = false;
    });
  }

  function reproducir(pieza, time, gain) {
    const ctx = getCtx();
    const arr = buffers[pieza];
    if (!ctx || !arr || !arr.length) return;
    const buf = arr[(rrCounter++) % arr.length];
    if (!buf || !(buf.duration > 0.01)) return;
    const out = window.busDelContexto(ctx, window.drumsBus, window.musicBus, window.masterBus);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    const userGain = Number(window.LATIN_AUX_GAIN);
    g.gain.value = gain * (Number.isFinite(userGain) ? userGain : 1);
    src.connect(g); g.connect(out);
    // NUNCA caer a currentTime para percusión rítmica: dispararía el golpe AHORA (off-grid).
    if (!Number.isFinite(Number(time))) return;
    src.start(Number(time));
    src.onended = () => { try { src.disconnect(); g.disconnect(); } catch (e) {} };
  }

  // Llamada desde maybeTriggerLatinDrum con el `time` del step. Dispara las piezas cuyo
  // patrón incluye el step actual, una sola vez por step.
  function maybeTriggerLatinAux(time) {
    const st = window.state;
    if (!st) return;
    const genre = String(st.autoComposerGenre || '').toLowerCase();
    if (!GENRES.has(genre)) return;
    ensureLoaded();
    // Usar state.step (el paso de SCHEDULING, que CORRESPONDE al `time` recibido), NO
    // playbackStepCounter (el paso que SUENA, atrasado por el lookahead) → el cowbell/clave
    // elegía la pieza por un step y la tocaba en el time de OTRO = metálico fuera de rejilla
    // ("cucharas/cacerolas desacompasadas"). Fallback al contador si state.step no existe.
    const stepSrc = Number.isFinite(Number(st.step)) ? Number(st.step) : (Number(st.playbackStepCounter) || 0);
    const step = ((stepSrc % 16) + 16) % 16;
    if (step === lastStep) return; // ya disparado este step (varios roles pueden llamar)
    lastStep = step;
    // Pasos según el SUBESTILO de la receta (cumbia/merengue/... sin son clave); por defecto salsa.
    const subestilo = String(((st.autoComposerSongRecipe) || {}).subgenre || '').toLowerCase();
    if (subestilo !== lastSubestilo) {
      lastSubestilo = subestilo;
      cachedOverride = STEPS_POR_GENERO[genre] || STEPS_POR_SUBESTILO[subestilo] || null;
    }
    const override = cachedOverride;
    // Compás absoluto para anclar la CLAVE al mismo reloj que los acentos melódicos (clave-grid).
    const compasAbsoluto = Math.floor((Number(st.playbackStepCounter) || 0) / 16);
    for (const [pieza, cfg] of Object.entries(PATTERNS)) {
      let pasos = override ? (override[pieza] || []) : cfg.steps;
      // CLAVE alineada a la rejilla melódica: la son clave es un CICLO DE 2 COMPASES con dirección
      // (3-2/2-3 por canción). Antes latin-aux tocaba la son clave COMPRIMIDA en 1 compás y SIEMPRE
      // 3-2 → en las canciones 2-3 CONTRADECÍA el acento melódico (clave-grid.js) = "la clave se pelea
      // consigo misma". Ahora la clave percusiva deriva del MISMO reloj (getClaveStepsAtBar) → percusión
      // y melodía respiran la misma clave y la misma dirección. Solo salsa/latin y solo si la pieza clave
      // está activa en este subestilo (cumbia/merengue/bachata/bolero la apagan; bossa tiene la suya).
      // Opt-out: CLAVE_AUX_GRID (inlineado el 2026-10-16: siempre activo) = false. Ojo FASE: validar a oído que no va desfasada 1 compás.
      if ((pieza === 'claves' && pasos.length)
          && typeof window.getClaveStepsAtBar === 'function'
          && (genre === 'salsa' || genre === 'latin')) {
        pasos = window.getClaveStepsAtBar(compasAbsoluto);
      }
      if (pasos.includes(step)) reproducir(pieza, time, cfg.gain * multiplicadorDeGanancia(genre, pieza));
    }
  }

  window.maybeTriggerLatinAux = maybeTriggerLatinAux;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[LatinAuxPercussion] cargado (claves/cowbell/güiro CC0)');
})();
