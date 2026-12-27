/**
 * CARGA DE BANCOS DE SAMPLER (desmontaje de app.js): applyInstrumentRealPreset,
 * loadRealInstrumentSamplerBank y loadInstrumentSamplerBank, con su semáforo
 * anti-carreras (_samplerBankLoading…) como estado privado del módulo.
 *
 * Deps (state, audioCtx, INSTRUMENT_*_BANKS, buffers instrumentSample*, decode
 * slots, createAudioGraph…) resuelven en tiempo de LLAMADA vía el ámbito global
 * compartido; las asignaciones bare (instrumentSampleBuffer/Map/Name…) escriben
 * los MISMOS bindings top-level de app.js que antes.
 */
(function () {
  'use strict';

  // Las políticas de caché y cadencia de los bancos viven en
  // src/instruments/politicas-de-banco-de-sampler.js (cargado antes): se leen una vez, al
  // cargar, para que el resto del archivo siga llamándolas por su nombre desnudo — ningún
  // punto de llamada cambia. `acotarCachePorMegas` recibe el reloj por parámetro: este
  // archivo ya toca document/audio/reloj (es la fachada), el módulo de políticas no toca
  // ninguno (check:motorpuro cuenta POR ARCHIVO).
  const esBancoDeGestoCache = window.PoliticasDeBanco.esBancoDeGestoCache;
  const acotarCachePorMegas = window.PoliticasDeBanco.acotarCachePorMegas;
  const acotarCachePorCuenta = window.PoliticasDeBanco.acotarCachePorCuenta;
  const contarBancosNoGesto = window.PoliticasDeBanco.contarBancosNoGesto;
  const registrarCambioDeBancoInstrumento = window.registrarCambioDeBancoInstrumento;




// REVISIÓN PERIÓDICA: la expulsión se decidía solo al cargar un banco nuevo, y un género de pura síntesis
// (techno) no carga ninguno — tras pasear por house los 334 MB de sus bancos se quedaban toda la sesión
// (curva de memoria, 09-16). Cada 30 s se vuelve a acotar; lo que suena sigue protegido.
if (typeof window !== "undefined" && !window.__revisionDeCacheDeBancos) {
  window.__revisionDeCacheDeBancos = setInterval(() => {
    // La caché la crea app.js, el último script: en una carga de más de 30 s la primera revisión llegaba antes que ella (2026-12-27).
    if (typeof loadedRealInstrumentBanks === "undefined") return;
    try { acotarCachePorMegas(null, Date.now()); } catch (error) { window.RedDeFallos?.avisar(error, "acotarCachePorMegas"); }
  }, 30000);
}


async function applyInstrumentRealPreset(presetKey, options = {}) {
  const { loadBank = true, autoSwitchPreset = true, updateStatus = true } = options;
  const key = normalizeRealSamplerBankKey(String(presetKey || ""));
  const preset = REAL_INSTRUMENT_PLAY_PRESETS[key];
  if (!preset) return false;
  if (loadBank && (normalizeRealSamplerBankKey(state.instrumentSamplerBank) !== preset.bankKey || !instrumentSampleBuffer)) {
    await loadInstrumentSamplerBank(preset.bankKey, autoSwitchPreset);
  }
  const numberOr = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  state.instrumentSampleHumanize = Math.max(0, Math.min(1, numberOr(preset.sample?.humanize, 0)));
  state.instrumentSampleRoundRobin = Math.max(1, Math.min(6, Math.round(numberOr(preset.sample?.roundRobin, 1))));
  state.instrumentSampleLength = Math.max(0, Math.min(1, numberOr(preset.sample?.length, 0.62)));
  state.instrumentSamplePunch = Math.max(0, Math.min(1, numberOr(preset.sample?.punch, 0.28)));
  state.instrumentReverb = Math.max(0, Math.min(0.8, numberOr(preset.tone?.reverb, 0.22)));
  state.instrumentSpread = Math.max(0, Math.min(28, Math.round(numberOr(preset.tone?.spread, 14))));
  state.instrumentLfoDepth = Math.max(0, Math.min(1, numberOr(preset.tone?.lfoDepth, 0.22)));
  state.instrumentDistort = Math.max(0, Math.min(1, numberOr(preset.tone?.distort, 0.26)));
  state.instrumentFold = Math.max(0, Math.min(1, numberOr(preset.tone?.fold, 0.22)));
  state.instrumentCrush = Math.max(0, Math.min(1, numberOr(preset.tone?.crush, 0.18)));
  state.instrumentRing = Math.max(0, Math.min(1, numberOr(preset.tone?.ring, 0.24)));
  state.instrumentDisperse = Math.max(0, Math.min(1, numberOr(preset.tone?.disperse, 0.2)));

  const realPresetInput = document.getElementById("instrumentRealPreset");
  if (realPresetInput) realPresetInput.value = key;
  const humanizeInput = document.getElementById("instrumentSampleHumanize");
  const roundRobinInput = document.getElementById("instrumentSampleRoundRobin");
  const lengthInput = document.getElementById("instrumentSampleLength");
  const punchInput = document.getElementById("instrumentSamplePunch");
  const reverbInput = document.getElementById("instrumentReverb");
  const spreadInput = document.getElementById("instrumentSpread");
  const lfoDepthInput = document.getElementById("instrumentLfoDepth");
  const distortInput = document.getElementById("instrumentDistort");
  const foldInput = document.getElementById("instrumentFold");
  const crushInput = document.getElementById("instrumentCrush");
  const ringInput = document.getElementById("instrumentRing");
  const disperseInput = document.getElementById("instrumentDisperse");
  if (humanizeInput) humanizeInput.value = String(state.instrumentSampleHumanize);
  if (roundRobinInput) roundRobinInput.value = String(state.instrumentSampleRoundRobin);
  if (lengthInput) lengthInput.value = String(state.instrumentSampleLength);
  if (punchInput) punchInput.value = String(state.instrumentSamplePunch);
  if (reverbInput) reverbInput.value = String(state.instrumentReverb);
  if (spreadInput) spreadInput.value = String(state.instrumentSpread);
  if (lfoDepthInput) lfoDepthInput.value = String(state.instrumentLfoDepth);
  if (distortInput) distortInput.value = String(state.instrumentDistort);
  if (foldInput) foldInput.value = String(state.instrumentFold);
  if (crushInput) crushInput.value = String(state.instrumentCrush);
  if (ringInput) ringInput.value = String(state.instrumentRing);
  if (disperseInput) disperseInput.value = String(state.instrumentDisperse);
  if (instrumentReverbSend) instrumentReverbSend.gain.value = state.instrumentReverb;
  if (instrumentSaturator) setInstrumentDistort(state.instrumentDistort);
  if (instrumentWavefolder) setInstrumentFold(state.instrumentFold);
  if (instrumentCrusher) setInstrumentCrush(state.instrumentCrush);
  if (instrumentRingGain) setInstrumentRing(state.instrumentRing);
  if (instrumentDisperseSend) setInstrumentDisperse(state.instrumentDisperse);
  if (updateStatus) updateInstrumentMicStatus(`Sampler de micro: preset ${preset.label} aplicado.`);
  return true;
}

// MODO MÓVIL HONESTO — HÍBRIDO: ¿debe honesto bloquear los bancos de samples reales AHORA?
// Solo si (a) el modo honesto está activo Y (b) el género que suena es electrónico. Así las
// bandas conservan su timbre real y los electrónicos (densos, identidad synth) siguen sin el
// coste de decode/memoria de los bancos. Único punto de verdad para la decisión synth-only.
window.honestModeBlocksRealSamples = function honestModeBlocksRealSamples() {
  if (window.HONEST_MOBILE_MODE !== true) return false;
  const st = window.state || {};
  // Durante una transición, la decisión debe tomarla el género DESTINO (para él se cargan los
  // bancos): antes decidía el SALIENTE → al ir electrónico→banda se bloqueaban los bancos de la
  // BANDA entrante ("suena raro en synth"). secondaryGenre = destino durante el crossfade.
  const secundario = String(st.autoComposerSecondaryGenre || "none");
  const generoDecisor = secundario !== "none" ? secundario : String(st.autoComposerGenre || "");
  // 'mixed' rota el pool electrónico (industrial/hardTechno/goa...) pero no está en la lista de
  // isElectronicGenre → nunca bloqueaba. En honesto, mixed cuenta como electrónico (synth-only).
  if (generoDecisor === "mixed") return true;
  return typeof window.isElectronicGenre === "function" && window.isElectronicGenre(generoDecisor);
};

// ── UNA CARGA POR BANCO A LA VEZ ────────────────────────────────────────────────────────
// MEDIDO el 2026-09-15 (90 s de house, contando por URL): 1.641 descargas de sample para
// 1.053 archivos DISTINTOS — un 36 % de re-descargas, con el mismo `.flac` pedido hasta 8
// veces, y 538 de esas repeticiones saliendo de `bank-preload.js:66`. La causa: `isBankCached`
// solo mira si el banco ESTÁ EN EL MAPA, y un banco que se está descargando AHORA todavía no
// lo está. Dos tandas de precarga seguidas (dos pistas, un cambio de cara, el guardián de
// salud) veían el mismo banco "sin cachear" y arrancaban la descarga entera otra vez.
//
// No es solo red: cada repetición vuelve a `decodeAudioData` + corrección de timbre + análisis
// de rango EN EL HILO PRINCIPAL. Es justo el trabajo que dispara el lag del planificador, y
// pasado el umbral el guardián degrada la MÚSICA (intensidad 0,32 + arreglo mínimo) — o sea
// que esto es una de las causas de "en un PC flojo suena más pobre".
//
// El dedupe va aquí y no en la precarga para que proteja a TODOS los llamadores (el guardián
// de salud, el cambio de género, la vista de arreglo). El reintento de banco incompleto del
// fast-path llama a la implementación SIN dedupe a propósito: ahí la repetición es querida.
const _cargasDeBancoEnVuelo = new Map();

// UNA MUESTRA, UNA DESCARGA (2026-10-14, el primer play). Medido con scripts/eval/primer-play.js en 4G
// contra web-deploy: guitar-flamenca, guitar-spanish y guitar-classical son el MISMO material (48
// archivos idénticos; lo que cambia es cómo se tocan: grain, ganancia, pulsada), y flamenco precarga
// dos de ellas → la guitarra, la estrella, bajaba y se decodificaba DOS veces mientras la canción
// sonaba con el sinte sustituto. El dedupe de arriba es por BANCO; este es por ARCHIVO: la muestra ya
// decodificada (y recortada, y con su corrección de timbre, que dependen solo de la URL) se reutiliza.
// WeakRef AL BUFFER (lo que retienen los bancos; un envoltorio propio lo recogería el GC al momento y la
// segunda pasada volvía a bajarlo todo: medido, el piano 36 MB en vez de 29): la caché no retiene audio —
// cuando el tope de bancos expulsa los que lo usaban, se libera. Lo que falló no entra (el reintento de
// banco incompleto vuelve a pedirlo). Knob: MUESTRA_UNA_DESCARGA=false.
const _muestrasDecodificadasPorUrl = new Map();   // url → Promise<{ decoded, playable } | null> en vuelo, o { buffer: WeakRef, playable }
async function muestraDecodificadaCompartida(fileUrl, decodificar) {
  if (window.MUESTRA_UNA_DESCARGA === false || typeof WeakRef !== "function") return decodificar();
  const guardada = _muestrasDecodificadasPorUrl.get(fileUrl);
  if (guardada && guardada.buffer instanceof WeakRef) {
    const bufferVivo = guardada.buffer.deref();
    if (bufferVivo) return { decoded: bufferVivo, playable: guardada.playable };
  } else if (guardada) {
    const enVuelo = await guardada;
    if (enVuelo) return enVuelo;
  }
  const promesa = decodificar();
  _muestrasDecodificadasPorUrl.set(fileUrl, promesa);
  let resultado = null;
  try {
    resultado = await promesa;
  } finally {
    if (_muestrasDecodificadasPorUrl.get(fileUrl) === promesa) {
      if (resultado) _muestrasDecodificadasPorUrl.set(fileUrl, { buffer: new WeakRef(resultado.decoded), playable: resultado.playable });
      else _muestrasDecodificadasPorUrl.delete(fileUrl);
    }
  }
  return resultado;
}

// `opcionesDeCarga.soloCobertura` (la primera pasada de la precarga, bank-preload.js): una muestra por
// nota y el banco queda USABLE en la caché como `provisional`; la carga completa lo reemplaza después.
async function loadRealInstrumentSamplerBank(bankKey, spec, autoSwitchPreset = true, commitGlobals = true, opcionesDeCarga = {}) {
  let clave = String(bankKey || "");
  try { clave = normalizeRealSamplerBankKey(clave); } catch (e) { window.RedDeFallos?.avisar(e, 'normalizar la clave de banco (se usa la cruda)'); }
  const enVuelo = _cargasDeBancoEnVuelo.get(clave);
  if (enVuelo) {
    // Esperar a la carga que ya está en marcha en vez de abrir otra. Si esto era una precarga
    // pura (no aplica preset ni globals) y el banco ya quedó en caché, no hay nada más que hacer.
    // Un banco PROVISIONAL (solo cobertura) no cuenta como cargado para una precarga completa.
    try { await enVuelo; } catch (e) { window.RedDeFallos?.avisar(e, 'la carga de banco ya en vuelo falló; se reintenta aquí'); }
    const cacheado = loadedRealInstrumentBanks.get(clave);
    if (!commitGlobals && !autoSwitchPreset && cacheado && (!cacheado.provisional || opcionesDeCarga.soloCobertura)) return;
  }
  const promesa = cargarBancoRealSinDeduplicar(bankKey, spec, autoSwitchPreset, commitGlobals, opcionesDeCarga);
  _cargasDeBancoEnVuelo.set(clave, promesa);
  try {
    return await promesa;
  } finally {
    if (_cargasDeBancoEnVuelo.get(clave) === promesa) _cargasDeBancoEnVuelo.delete(clave);
  }
}

// EL BANCO QUE ENTRÓ COMO INVITADO CON UNA TOMA POR ZONA (PoliticasDeBanco.tomasDelInvitado dice cuándo y por qué) se
// vigila: nadie vuelve a pedir un banco que ya está en la caché, así que en cuanto deja de ser invitado se encola su carga
// entera (la precarga decide si aún hace falta); si la caché lo expulsó, no hay nada que completar.
const bancosRecortadosVigilados = new Map();   // banco → intervalo
function vigilarHastaCompletarLasTomas(bankKey) {
  if (bancosRecortadosVigilados.has(bankKey)) return;
  bancosRecortadosVigilados.set(bankKey, setInterval(() => {
    const datosDelBanco = loadedRealInstrumentBanks.get(bankKey);
    const sigueRecortado = Boolean(datosDelBanco && datosDelBanco.tomasRecortadas);
    if (sigueRecortado && window.PoliticasDeBanco.tomasDelInvitado.entraConUnaToma(bankKey)) return;
    clearInterval(bancosRecortadosVigilados.get(bankKey)); bancosRecortadosVigilados.delete(bankKey);
    if (sigueRecortado && typeof window.preloadInstrumentBanks === "function") {
      window.preloadInstrumentBanks([bankKey]).catch((error) => window.RedDeFallos?.avisar(error, "completar las tomas del banco que entró como invitado"));
    }
  }, 4000));
}

// EL TOPE DE MUESTRAS DE CADA BANCO: [móvil, escritorio]. Lo lee cargarBancoRealSinDeduplicar (el porqué de que exista una
// tabla, y de sus cuatro excepciones que son letra muerta, está allí, donde se elige el cupo). Fuera de la función desde el
// 2026-11-18: eran 235 líneas de datos dentro de una función de 900. OJO: scripts/validate/bancos-reducidos-cubren-el-rango.js
// y scripts/audit/check-llega-al-altavoz.js la leen del texto de este archivo: que siga siendo una const con este nombre.
  const TOPE_POR_BANCO = {
    // Cuatro tablas × dos fuerzas × tres tomas de 0,6 s (1,3 MB): sin las tomas, un redoble es la misma muestra repetida.
    txalaparta: [24, 24],
    'txalaparta-piedra': [16, 16], 'txalaparta-hierro': [16, 16], 'txalaparta-hielo': [16, 16],   // dos tomas
    // 18/18 → 54/120 (2026-08-28): el tope viejo es de cuando estos specs servían un
    // banco de 18 notas y UNA capa. Hoy apuntan a Karoryfer (36 notas cromáticas × 3
    // capas p/mf/f) y el 18 servía SEIS notas para 36 semitonos: 6 st de estiramiento
    // medio, el peor del catálogo. Lo cazó check:material-servido — y de paso destapó
    // que la rama esGuitarraDensaDeCapas del ternario de abajo era LETRA MUERTA: este
    // tope explícito se consulta ANTES y siempre ganaba (mismo patrón que el piano).
    // Tanda 2026-09-07 (bancos nuevos, todos ligeros: caben enteros; sin tope propio el
    // genérico de 72 partiría las capas del CP80 en 23 notas → 18).
    "epiano-cp80": [81, 81],
    "epiano-pianet": [49, 49],
    "erhu": [40, 40],
    "hang": [51, 51],
    "jaw-harp": [48, 48],
    // 120 → 180/340 en escritorio (2026-11-06, «las guitarras de rock suenan cutres»): la Emily
    // (guitar-electric) trae ahora sus 3 tomas en las 4 capas y la green (clean) hasta 4
    // (scripts/muestras/tomas-de-karoryfer.py). Con 120 el reductor tiraba las tomas repetidas —van
    // antes que las notas— y el chug volvía a ser la misma grabación golpe a golpe. El móvil sigue
    // en 54: allí se quedan solo las tomas 1, como antes.
    // 180 → 420 (11-06): + 240 entradas de suelta (60 archivos, una entrada por capa; ver suelta-de-cuerda.js).
    "guitar-electric": [54, 420],
    "guitar-electric-clean": [54, 340],
    // 29 → 31 (2026-11-14, check:altavoz): la entrada [31, 31] de abajo se escribió con el nombre del MANIFEST
    // (guitar-kar-jazz) y nunca casó; el banco se quedaba en este 29 viejo y perdía 2 de sus 31 notas.
    "guitar-electric-jazz": [31, 31],
    "guitar-flamenca": [32, 48],
    // ROUND-ROBINS Y DENSIDAD (2026-09-16). Estos bancos doblaron archivos sin doblar
    // NOTAS: dos tomas por zona (el motor las alterna con su cursor y así una nota
    // repetida no suena clonada) o, en la tuba, 27 notas cromáticas en vez de 9. Con el
    // tope genérico de 72 el recorte se llevaba por delante justo lo que se acababa de
    // ganar. El móvil se queda con la mitad: el recorte reduce por NOTA conservando todas
    // sus capas, así que degrada repartido, no por un extremo.
    // Los que NO tenían entrada propia (2026-09-16). Ver la nota de más abajo.
    "sax-stac": [20, 40],
    // 60→220 y 52→234 (2026-10-21): spiccatos derivados del arco de U Iowa (44/46 notas × 3
    // capas × 2 tomas, 18 y 20 MB): caben enteros en escritorio; el móvil se queda con la mitad.
    "violin-spic": [110, 220],
    "cello-spic": [117, 234],
    // OJO, "trumpet-stab" NO es la clave del banco: el motor lo llama `trumpet-stab-phil`
    // (nombre viejo que se quedó al sustituir Philharmonia por VSCO-2) y "trumpet-stab" es
    // solo el nombre del MANIFEST. La entrada con el nombre del manifest no casa nunca y es
    // letra muerta silenciosa — cazado en revisión el 2026-09-16. Esta tabla se indexa por
    // CLAVE DE BANCO (instruments-real.js), no por manifest.
    "trumpet-stab-phil": [22, 44],
    // 9/18 → 43/124 (2026-07-29). El tope viejo salía de un manifest de 45 archivos con 9
    // zonas y muestras de 2,7 MB (sin recortar), donde no cabía otra cosa. Otra sesión los
    // regeneró en r369 —"la guitarra tocaba 130 s por nota"— y ahora son 124 archivos, 43
    // notas y 257 KB por muestra: el banco entero pesa 32,6 MB, comparable al cello (26,8)
    // que ya carga completo. Con el tope viejo la guitarra española se quedaba en 9 de 43
    // notas en móvil, casi medio tono de estiramiento en buena parte del mástil.
    // AVISO: estos números dependen del manifest. Si un banco se regenera, hay que volver
    // aquí — npm run validate:cobertura-bancos lo caza.
    "guitar-spanish": [43, 124],
    "guitar-classical": [43, 124],
    // ORQUESTA (2026-07-29, "en clásica/orquesta/cine desafinan y se van los agudos").
    // Medido el estiramiento por banco —semitonos entre muestras vecinas ÷ 2, que es lo
    // que se oye— los peores del catálogo son todos instrumentos de orquesta. Estos dos
    // son los únicos que tienen muestras EN DISCO sin cargar: el tope genérico (14 en
    // móvil) los recortaba a la mitad. El arpa cubre 73 semitonos y con 14 muestras iba a
    // ±2,81 st; entera baja a ±1,74. El piano de una capa, de ±3,27 a ±1,70. Cuestan 9,2
    // y 9,5 MB — menos que la guitarra eléctrica, que ya carga entera.
    //
    // Los demás pobres son pobres EN DISCO y no se arreglan con un tope: marimba (±3,06),
    // timpani (±3,00), celesta (±3,00), xylophone (±2,93), tuba-9muestras (±2,92). Para
    // esos hace falta material nuevo o no usarlos fuera de su zona densa.
    // 22→31 (2026-08-07): densify-bank añadió 9 zonas derivadas (rubberband) que
    // tapan el hueco 65→72 y afinan el mapa; con el tope viejo se quedarían fuera
    // justo las agudas (la carga corta el manifest ordenado por midi).
    "harp": [31, 31],
    // Bancos DENSIFICADOS 2026-08-07 (densify-bank.py / extract-arabturk): sin tope propio
    // caían al genérico (14 en móvil) y en móvil se quedaban PEOR que el disco — el
    // guardián validate:cobertura-bancos lo canta. Pesan poco (168 KB / 304 KB / 2,1 MB),
    // así que caben enteros en móvil; el oud además es el lead de arabic.
    "celesta": [22, 22],
    "sitar": [17, 17],   // densificado 2026-08-07: 8 muestras reales + 9 derivadas
    "musicbox": [26, 26],
    "oud": [23, 23],
    "piano-acoustic-1capa": [53, 53],
    // Densificados 2026-08-07 (densify-bank): sus topes viejos tiraban justo las zonas
    // recién creadas y el móvil se quedaba PEOR que el disco (validate:cobertura-bancos).
    // El rhodes además tenía tope 15 también en ESCRITORIO, o sea 15 de 27.
    // 27 → 48 (2026-09-07): ya no es jRhodes (27 muestras) sino el Wurlitzer EP200 de Greg
    // Sullivan, 20 notas × 4 capas = 48 flac y 2,4 MB: cabe entero; con 27 servía 11/20 notas.
    "rhodes": [48, 48],
    "juno-stab": [57, 57],   // 19 notas × 3 capas, 3,2 MB: entero (2026-10-14)
    "marimba": [24, 24],      // 4,9 MB
    "clavinet": [36, 36],     // 296 KB — el teclado que define el funk
    "vibraphone": [16, 16],   // 6,0 MB
    "panflute": [15, 15],     // 308 KB
    "xylophone": [18, 18],    // 3,1 MB
    "kalimba": [11, 11],      // 1,8 MB — lead de world
    // LOTE 2026-08-25 — "aún hay notas que se estiran". `npm run validate:cobertura-bancos`
    // separa dos casos y aquí se atacan los dos:
    //
    // (a) MATERIAL EN DISCO SIN CARGAR — el tope genérico dejaba fuera notas que existen.
    //     Es gratis salvo RAM, y estos pesan poco: organ 6,8 MB (cargaba 14 de 16 · ±2,31
    //     st), accordion 1,4 MB (14 de 17 · ±4 de hueco), harmonium 5,4 MB (20 de 39 en
    //     ESCRITORIO), sax-tenor 12,9 MB (14 de 23 · ±1,69) — todos por debajo del cello
    //     (26,8) que ya carga entero.
    //     Fuera del lote a propósito: renaissance-organ (56,7 MB) y piano-acoustic (46,3),
    //     demasiado para subirlos en móvil sin medir antes el arranque.
    //
    // (b) POBRES EN DISCO — densificados con rubberband a hueco-max 2 en esta misma
    //     sesión (densify-bank.py), así que sus topes viejos tirarían justo las zonas
    //     nuevas: celesta 8→22 zonas, clavinet 11→36, banjo 6→14, musicbox 11→26,
    //     folk-harp 12→23. Pesan entre 0,4 y 7,1 MB.
    "organ": [32, 32],
    "accordion": [17, 17],
    // Clave del BANCO, no del manifest (2026-11-14, check:altavoz): escrita como "accordion-with-rel" no casaba
    // y el acordeón real caía al cupo de reserva: 2 de 16 notas fuera en móvil.
    "accordion-real": [17, 17],
    "harmonium": [39, 39],
    // 2026-09-16: el banco pasa a estar CABLEADO (antes su manifest era huérfano) y son
    // 23 notas × 2 capas = 46 archivos; con el tope viejo servía 11 de 23 notas.
    "sax-tenor": [24, 46],
    "folk-harp": [23, 23],
    // 14 → 58 (2026-09-07): el banjo pasó de 6 notas FluidR3 a ganjo, 27 notas × round-robin
    // = 58 flac y 2 MB: cabe entero; con 14 servía 5/18 notas.
    "banjo": [58, 58],
    // Densificados también a hueco-max 2 en el mismo lote (sin tope propio caerían al
    // genérico y las zonas nuevas se quedarían fuera): french-horn-swell 12→23,
    // guitar-electric-jazz 16→31 (arriba), trumpet-stac 11→19.
    // 23→27→93 (2026-09-16, dos veces en el mismo día): primero el banco CC0 de VSCO-2
    // (9 notas × 3 capas) y luego el de U Iowa, que son 37 notas × 3 capas. Cada vez que
    // cambia el banco hay que volver aquí: el tope viejo servía 13 de sus 37 notas.
    "french-horn-swell": [48, 93],
    "trumpet-stac": [19, 19],
    // renaissance-organ: 27 notas en disco y el genérico cargaba 20 en escritorio (±2,00
    // st). Entero pesa 56,7 MB — más que el piano (46,3), que ya carga completo aquí— así
    // que sube SOLO en escritorio; en móvil se queda en 14 hasta medir el arranque.
    "renaissance-organ": [14, 27],
    // ── BANCOS MULTICAPA RECORTADOS POR EL TOPE GENÉRICO (censo 2026-08-28) ──────────
    // El genérico de multicapa (72 escritorio) divide entre las capas: un banco de 3
    // capas sirve 24 NOTAS por muchas que tenga en disco. Medido banco a banco (zonas,
    // notas raíz, rango y peso real), estos servían menos notas de las que tienen y su
    // peso es comparable al del cello (26,8 MB) o al piano (46,3), que ya cargan
    // completos por esta misma razón. La columna que decide es st/nota: cuánto estira
    // el sampler entre muestra y muestra.
    //
    // piano-acoustic: su tope propio (30/90) estaba ESCRITO más abajo pero era
    // INALCANZABLE — la rama multicapa lo captura antes (el propio archivo lo llamaba
    // "letra muerta"). Servía 24 de 30 notas para 87 semitonos: 3,62 st/nota, el peor
    // del catálogo. Aquí sí se cumple la intención ya declarada.
    // 2026-09-16: banco reconstruido desde el mismo U Iowa con 44 notas en vez de 30 (de
    // 3,00 a 2,00 semitonos por muestra) y sin recorte. OJO: esta entrada MANDA sobre el
    // ternario de más abajo, que también nombra piano-acoustic — es la cuarta vez hoy que
    // una tabla tiene dos sitios donde tocar el mismo banco. El de abajo es letra muerta.
    "piano-acoustic": [45, 130],
    // violin-lead-phil (el violín SOLISTA de celta/clásica/fusión cruzada): 49 notas en
    // disco, servía 24 → 2,0 st/nota. 16,7 MB, más barato que el cello.
    "violin-lead-phil": [54, 147],
    // SAX y CLARINETE (2026-08-28, "cómo toca el saxo"): Philharmonia con 3 capas
    // NORMALIZADAS y hueco máximo de 2 st — de los mejores bancos del catálogo. Pero
    // con 2,9 archivos por nota, el tope genérico multicapa (72) servía 24 de sus 41
    // zonas: se tiraba el 40% de un material excelente y el sax es LEAD en jazz, funk,
    // soul y las caras funk de fusión. Pesan 13,6 y 13,4 MB (el cello, con tope propio,
    // pesa 26,8): caben de sobra. El techo cubre sus 119 y 139 archivos.
    // TROMPETA (2026-08-30, oído: "las trompas y trompetas en general"): con 2,9 capas y el
    // tope genérico servía 24 de sus 37 zonas → ±6 SEMITONOS de estiramiento, media octava
    // de pitch-shift. A esa distancia los formantes del metal se desplazan y el instrumento
    // deja de sonar a trompeta: es el "cantan a MIDI / zombies fantasmales" de siempre.
    // Y el guardián de material NO lo veía: su clave va sin comillas en instruments-real y
    // el patrón exigía comillas (41 de 80 bancos invisibles, corregido el mismo día).
    "trumpet": [54, 111],
    // TUBA: mismo caso que la trompeta y también invisible para el guardián hasta hoy
    // (clave sin comillas). Con 3 capas servía 24 de sus 41 zonas.
    // 126→81 (2026-09-16): el banco es otro. La War Tuba de Karoryfer son 27 notas
    // cromáticas × 3 capas = 81 archivos y 6,2 MB: cabe entero.
    "tuba": [42, 81],
    // LA CUERDA SOLISTA Y EL TROMBÓN (2026-08-30, con el guardián viendo por fin los 80
    // bancos). Los tres tienen 3 capas de velocity y contra el tope genérico servían la
    // MITAD de sus zonas: cello 24/49, viola 25/49, trombone 24/33. Su estiramiento
    // resultante (±1 st) queda por debajo del umbral de alarma del guardián, así que no
    // "saltaba" — pero en un solista de cuerda un semitono de pitch-shift se oye en el
    // timbre, no en la afinación: es la diferencia entre un cello y un cello de plástico.
    // Pesan 25,9 · 23,2 · 8,0 MB (el piano, con tope propio, pesa 46,3).
    "cello": [54, 150],
    "viola": [54, 140],
    // EL VIOLÍN, QUE SE HABÍA QUEDADO FUERA (2026-11-14). Desde el re-troceado de octubre (3 capas, 100-109 archivos)
    // caía en el tope genérico de bancos con capas (72 / 24) y el reductor lite le dejaba UNA toma por nota —medido con
    // el reductor real: 43 archivos, v0 2 · v1 32 · v2 9—: las tres dinámicas no sonaban nunca y la capa no seguía a la
    // fuerza (por eso «el solista toca en mf» ni se notaba). En móvil, 24 tomas para 43 notas: media melodía estirada
    // desde la vecina. Pesa 30 MB en web-deploy, como el chelo: entero en escritorio; en móvil, todas las notas.
    "violin": [54, 110],
    // Sus articulaciones derivadas del mismo arco, con el mismo bug (una toma por nota en escritorio): sordina 106
    // archivos (27 MB), trino 111 (17 MB).
    "violin-sord": [54, 110],
    "violin-trill": [54, 112],
    "trombone": [54, 102],
    // 123→128 (2026-09-16): Weresax con DOS tomas por zona (32 notas × 2 capas × 2).
    // El móvil sube a 64 — el recorte reduce por NOTA conservando sus capas, así que
    // degrada repartido y no se come las dos tomas de unas zonas sí y otras no.
    "sax": [64, 128],
    "clarinet": [54, 141],
    // Gestos de cuerda: en ESCRITORIO ya cargaban completos (su banco cabe en el tope
    // genérico); estas entradas suben el MÓVIL, donde el 24 los recortaba. Son baratos
    // (pizz 3,9 MB, trem 11,7).
    // 56 → 60 (2026-08-31): al corregir los 5 midis que mentían una octava, sus muestras
    // cambiaron de zona y el banco pasó a tener 25 zonas con 2,2 capas — el tope viejo
    // servía 24 de 25. Cuesta 3,9 MB en total: cabe entero.
    // 60→44 (2026-09-16): el banco CC0 tiene 23 zonas con 2 tomas = 44 archivos.
    // 44 → 67 (2026-11-14, check:altavoz): desde el 10-22 el banco es el pizzicato de Iowa, 33 notas × 2 capas =
    // 67 archivos. Con 44 el escritorio servía una sola capa por nota (25 capas fuera) y el móvil 22 de 33 notas.
    // Móvil 33: todas las notas, una toma por nota, como el resto de la cuerda.
    "violin-pizz": [33, 67],
    // 42→112 (2026-10-21): trémolo derivado del arco de Iowa, 44 notas × 3 capas. Pesa 78 MB
    // (las tomas largas del arco): entero en escritorio, 42 en móvil como hasta ahora.
    "violin-trem": [42, 112],
    // Vientos y graves de banda: flauta travesera casi completa ya (7,1 MB) y el
    // contrabajo, que es el suelo de jazz/clásica/bossa (18 MB, más barato que el cello).
    "transverse-flute": [36, 74],
    // RECORTADOS SIN QUERER (2026-11-14, inventario de la carga real con el banco de timbre: zonas en caché frente al
    // manifest). Sin cupo propio caían en el genérico de 20 (14 en móvil) o en el de capas (72 / 24): taller 20 de 63
    // notas, percusión de Asia 20 de 36, metal-perc 20 de 29, dizi 20 de 25, gayageum 20 de 23, flauta recta una toma
    // por nota (39 de 73), bongo y conga sin sus tomas alternas (7 de 33 y de 21). Pesan 0,6-7 MB: enteros también en
    // móvil, salvo la flauta recta (36, como la travesera).
    "transverse-flute-recta": [36, 74],
    "taller": [63, 63],
    "coro": [42, 42],   // 12-07: seis notas × cuatro vocales (el cupo genérico de 20 lo dejaba sin la boca cerrada); 12-11: seis vocales y seis golpes
    "percusion-asia": [36, 36],
    "metal-perc": [29, 29],
    "dizi": [25, 25],
    "gayageum": [23, 23],
    "bongo": [33, 33],
    "conga": [21, 21],
    "double-bass": [54, 132],
    // french-horn: 44 notas servidas en 24 (1,79 st/nota) y 26,6 MB — el peso exacto del
    // cello, que carga completo. Es el metal sinfónico de classical/orchestral/cinematic.
    "french-horn": [54, 124],
    // Los ruidos del roce de guitarra (roce-de-guitarra.js): cada nota es UNA toma distinta (dedos, púa, mano; raspados
    // largos y cortos), no una altura. Con el cupo genérico se perdían tomas (1 de 21 en escritorio, 7 en móvil) y el
    // roce elegía entre menos. Son tomas cortas: caben enteras.
    "ruidos-de-guitarra": [21, 21],
    "raspado-de-cuerda": [16, 16],
    // (guitar-spanish/classical ya tienen su tope propio arriba, línea ~326.)
  };

async function cargarBancoRealSinDeduplicar(bankKey, spec, autoSwitchPreset = true, commitGlobals = true, opcionesDeCarga = {}) {
  if (IS_FILE_PROTOCOL) {
    throw new Error("file_protocol_cors_block");
  }
  // MODO MÓVIL HONESTO — HÍBRIDO (§3 re-decidido A OÍDO 07-13): synth-only SOLO en géneros
  // ELECTRÓNICOS (su identidad ES el synth → siguen ligeros). Las bandas/acústicos/world
  // vuelven a cargar sus bancos reales (fiddle/cello/sax/oud…) porque en synth "sonaban muy
  // raros", y el ahogo grave (ax:445) NO eran los samples sino los ConvolverNodes/worklet de
  // batería (ya arreglados). La barrera de fetch de assets/multisamples solo se aplica cuando
  // el género activo es electrónico. Los llamadores absorben el throw con fallback a synth.
  if (window.honestModeBlocksRealSamples()) {
    throw new Error("honest_mobile_mode_synth_only");
  }
  if (!audioCtx && !audioUserInteracted && !audioUnlockInFlight && !state.playing) {
    updateInstrumentMicStatus("Sampler de micro: banco pendiente (inicia Play o toca para activar audio).");
    return;
  }
  if (!audioCtx) {
    createAudioGraph();
    attachChannelControls();
  }
  // En un render (export, radio, oído) el contexto es un OfflineAudioContext: está «suspendido» hasta que
  // arranca startRendering y no admite resume(). Cada render dejaba aquí un fallo falso en la RedDeFallos.
  // Y CON LA RADIO EN MARCHA TAMPOCO (2026-11-04): el suspendido es el contexto del directo, que la radio duerme a
  // propósito (dormirContextosDelDirecto en render-ahead-probe.js); despertarlo aquí lo dejaba gastando CPU toda la
  // sesión. La radio decodifica sobre su propio contexto (window.__decodeAudioCtx).
  const radioEnMarcha = window.__RADIO_RENDER_OFFLINE === true;
  if (audioCtx.state === "suspended" && !radioEnMarcha && !(typeof OfflineAudioContext !== "undefined" && audioCtx instanceof OfflineAudioContext)) {
    try {
      await audioCtx.resume();
    } catch (e) {
      // Algunos navegadores exigen un gesto del usuario; la decodificación y la carga siguen
      // igual, así que esto NO corta la carga del banco. Pero deja rastro: si el contexto no
      // arranca no suena NADA, y ése es justo el fallo que llega como "no se oye" sin una sola
      // línea en ningún sitio — y en móvil, que es donde se escucha, no hay consola que abrir.
      window.RedDeFallos?.avisar(e, 'reanudar el AudioContext antes de cargar un banco (¿sin gesto del usuario?)');
    }
  }

  // FAST-PATH DE CACHÉ: si el banco ya está decodificado en loadedRealInstrumentBanks,
  // activarlo DESDE la caché sin volver a fetch+decode. Antes esta función re-decodificaba
  // TODO el banco en cada cambio de banco/género (decodeAudioData + trim + análisis de cada
  // sample en el main thread) aunque ya estuviera cacheado → picos de CPU que cortaban el
  // scheduler de audio ("chisporroteo"/silencio en móvil al rotar instrumentos). El
  // re-decode era 100% desperdicio: las voces ya tocan desde getCachedBankSampleMap(), no
  // desde estos globales. Beneficia móvil y escritorio; no reduce variedad de timbre.
  if (commitGlobals) {
    const cachedBankForFastPath = loadedRealInstrumentBanks.get(bankKey);
    const cachedSampleMap = cachedBankForFastPath?.sampleMap;
    // Un banco PROVISIONAL (solo cobertura) no entra por aquí —el banco activo se carga entero— salvo que lo
    // pida el banco principal que hace cola (`aceptarProvisional`): la cola lo completa y lo reactiva.
    if (Array.isArray(cachedSampleMap) && cachedSampleMap.length > 0 && cachedSampleMap[0]?.buffer
        && (!cachedBankForFastPath.provisional || opcionesDeCarga.aceptarProvisional === true)) {
      cachedBankForFastPath.loadedAt = Date.now(); window.PoliticasDeBanco.marcarQueSuena(bankKey, cachedBankForFastPath.loadedAt); // TOUCH para LRU: mantener vivo lo que suena (el banco activo toca desde los globales, no por el getter)
      // Banco cacheado INCOMPLETO (wavs fallidos): reintentar UNA vez por sesión en segundo
      // plano (cache-only); si la recarga trae más zonas, el commit-cache lo reemplaza.
      if (!cachedBankForFastPath.incompleto) _bancosIncompletosReintentados.delete(bankKey);
      if (cachedBankForFastPath.incompleto && !_bancosIncompletosReintentados.has(bankKey)) {
        _bancosIncompletosReintentados.add(bankKey);
        setTimeout(() => {
          try {
            cargarBancoRealSinDeduplicar(bankKey, spec, false, false)
              .catch((e) => window.RedDeFallos?.avisar(e, 'reintentar en segundo plano un banco cacheado incompleto'));
          } catch (e) { window.RedDeFallos?.avisar(e, 'lanzar el reintento de banco incompleto'); }
        }, 1200);
      }
      instrumentSampleMap = cachedSampleMap;
      instrumentSampleZoneCursor.clear();
      instrumentSampleVariantBuffers = [];
      instrumentSampleVariantIndex = 0;
      instrumentSampleBuffer = cachedSampleMap[0].buffer;
      instrumentSampleName = `Bank ${spec.label}`;
      // Sello de PROPIEDAD del mapa global: el slot state.instrumentSamplerBank lo
      // escriben varios sitios al SELECCIONAR (antes de cargar) → el trigger no debe
      // fiarse del slot si el mapa vigente aún es del banco anterior (timbre cruzado).
      window.__instrumentSampleMapBank = bankKey;
      if (state.instrumentSamplerBank !== bankKey) registrarCambioDeBancoInstrumento();
      state.instrumentSamplerBank = bankKey;
      state.instrumentSampleRootMidi = Math.max(24, Math.min(96, Math.round(spec.rootMidi || 60)));
      state.instrumentSampleGrain = Math.max(0, Math.min(1, Number(spec.grain) || 0.2));
      const rootInputCached = document.getElementById("instrumentSampleRoot");
      const grainInputCached = document.getElementById("instrumentSampleGrain");
      const bankSelectCached = document.getElementById("instrumentSamplerBank");
      if (rootInputCached) rootInputCached.value = String(state.instrumentSampleRootMidi);
      if (grainInputCached) grainInputCached.value = String(state.instrumentSampleGrain);
      if (bankSelectCached) bankSelectCached.value = bankKey;
      if (autoSwitchPreset && state.instrumentPreset !== "mic-sample") {
        state.instrumentPreset = "mic-sample";
        const instrumentSelectCached = document.getElementById("instrumentSelect");
        if (instrumentSelectCached) instrumentSelectCached.value = "mic-sample";
      }
      if (Object.prototype.hasOwnProperty.call(REAL_INSTRUMENT_PLAY_PRESETS, bankKey)) {
        await applyInstrumentRealPreset(bankKey, { loadBank: false, autoSwitchPreset: false, updateStatus: false });
      }
      updateInstrumentMicStatus(`Sampler de micro: banco ${spec.label} listo (caché).`);
      refreshInstrumentMicButtons();
      return;
    }
  }

  let files = Array.isArray(spec.files) ? spec.files.slice() : [];
  let manifestDeclaraVelocityLayers = false;
  if (!files.length) {
    // El MANIFEST se REVALIDA siempre (cache:"no-cache"): es un JSON diminuto y, si se
    // queda cacheada una versión vieja (p.ej. trompeta con 4 muestras en vez de 18), el
    // loader cargaba el banco a medias y sonaba estirado/"no como alguien tocando". Los
    // SAMPLES (más abajo) SÍ siguen con caché normal — eso es lo pesado que no queremos
    // re-descargar. no-cache = petición condicional (304 si no cambió), no re-descarga
    // completa.
    let response = await fetch(spec.manifestUrl, { cache: "no-cache" });
    // El «202 text/html» del hosting bajo ráfaga (ver descargarSampleConReintentos): un reintento antes de dar el
    // banco por roto; si no, response.json() reventaba con el HTML y el banco entero se quedaba sin cargar.
    if (response.status === 202 || /text\/html/i.test(response.headers.get("content-type") || "")) {
      await new Promise((resolver) => setTimeout(resolver, 400 + AzarDeAudio.tirar() * 400));
      response = await fetch(spec.manifestUrl, { cache: "no-cache" });
    }
    if (!response.ok) throw new Error(`manifest_fetch_failed:${spec.manifestUrl}`);
    const manifest = await response.json();
    files = Array.isArray(manifest?.files) ? manifest.files : [];
    // El flag MULTICAPA vive en el MANIFEST (28 manifests lo declaran), NO en el spec de
    // instruments-real.js: leerlo solo del spec dejaba la rama multicapa MUERTA (sax/clarinet/
    // trompa/cello/viola/… con 88-150 wavs capados al genérico 20 ≈ 7 notas = todo estirado
    // ±5-6 st, "desafinan"). Se captura aquí para quickCap.
    manifestDeclaraVelocityLayers = manifest?.velocityLayers === true || Number(manifest?.velocityLayers) > 1;
  }
  if (!files.length) throw new Error("manifest_empty");
  const fullFileCount = files.length;
  // trumpet/violin tienen capas de velocidad (mf+ff) reales: necesitan un cap mayor para
  // conservar DENSIDAD de notas (afinación, menos pitch-shift) Y las 2 dinámicas por nota.
  // El reductor lite es velocity-aware (reparte notas, mantiene ambas capas de cada una).
  // DISPOSITIVO REAL, no el disfraz (2026-07-08, "petardea desde hoy en móvil"):
  // desde el parche de escritorio-por-defecto (07-04) IS_MOBILE_DEVICE es false en
  // el teléfono → TODOS los caps móviles de este cargador quedaron MUERTOS (3ª
  // aparición de "protección muerta por disfraz"). Nadie lo notó porque el banco
  // gordo (bass-electric-cc0, 43MB) daba 404... hasta subirlo hoy: el móvil pasó a
  // decodificar bancos COMPLETOS en el main thread. La RAM/CPU del teléfono siguen
  // siendo de teléfono aunque el audio se decida como desktop: para POLÍTICAS DE
  // CARGA manda __NGM_REAL_MOBILE (misma regla que model-load-policy).
  const esMovilRealParaCarga = window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE;
  // REGLA GENERAL (2026-07-10, la 2ª aparición del mismo bug en un día): un banco
  // MULTICAPA declarado (manifest velocityLayers:true — cello/viola/trompa/sax/
  // piano Philharmonia+Iowa, 88-150 archivos) capado al genérico (20) queda en
  // ~7 notas revueltas → TODO se sirve estirado ±5-6 st ("las trompetas y las
  // gaitas desafinan", cazado con quienSono: cello nota 60 servido por zona 55
  // teniendo las 49 notas en disco). Desktop: sin cap práctico (flac mono ~450KB);
  // móvil: reductor velocity-aware a 36.
  // 400→96 (2026-07-10, 'el navegador se atasca en clásico'): 400 = 'sin cap' cargaba
  // TODOS los samples de TODOS los bancos multicapa a la vez → clásico (15 bancos)
  // decodificaba ~1400 samples en el hilo principal y colgaba el navegador. 96 (32
  // notas × 3 capas = sample cada ~1.5 st sobre 4 octavas) evita la desafinación
  // IGUAL (el bug era cap 20 = 7 notas) pero a un tercio de la carga.
  // CELLO PHILHARMONIA (147 muestras): el tope genérico de los multicapa (72) lo dejaba en 24
  // notas de 49, estirando el resto varios semitonos — el "no suena convincente" de los
  // acústicos. Cargarlo entero cuesta 26,8 MB, MENOS que la trompeta (36,2) y el piano (46,3),
  // que ya se cargan completos: es de los bancos más baratos por muestra del catálogo
  // (~178 KB frente a 514 del piano). En MÓVIL se mantiene el 24 de siempre.
  //
  // LA VIOLA SE QUEDA FUERA, y no por coste. Se subió con el cello y el usuario oyó las
  // composiciones "desafinadas". Medida la afinación real de sus 149 muestras: dispersión
  // ±20,4 cents y 30 muestras desviadas MÁS DE 25 cents (la peor, −58, más de medio
  // semitono), frente a ±10,8 del cello y del violín. Con el tope en 72 sonaba una selección
  // que esquivaba buena parte de esas muestras; al cargarla entera empezaron a salir todas.
  // Hasta saber si es afinación real del banco o el vibrato del intérprete falseando la
  // medida, se queda como estaba: lo que oye el usuario manda sobre la mejora teórica.
  const esCuerdaFrotadaDensa = bankKey === "cello";
  // GUITARRAS KARORYFER COMPLETAS (2026-08-28, del frente de material del plan): sus
  // specs vivos apuntan a bancos de 107-108 zonas (36 notas cromáticas × 3 capas p/mf/f)
  // pero el tope genérico de multicapa (72 escritorio / 24 móvil) servía 24 notas — y en
  // móvil OCHO. La dinámica que escribimos (backbeat, tacto del guitarrista, ghosts) solo
  // cambia de TIMBRE si las 3 capas de la nota están cargadas, así que el recorte se comía
  // justo lo que hace que no suene a MIDI. Son baratas: 15 MB el banco entero (140 KB por
  // muestra) frente a los 26,8 del cello, que ya se carga completo por la misma razón.
  // En móvil se sube a 54 (18 notas × 3 capas): la mitad del banco, con dinámica.
  // Reversión: GUITAR_BANK_COMPLETO (inlineado el 2026-10-16: siempre activo) = false.
  const esGuitarraDensaDeCapas = /^guitar-(electric|electric-clean)$/.test(String(bankKey || ""));
  // TOPE EXPLÍCITO POR BANCO [móvil, escritorio]. Se consulta ANTES que nada: el genérico
  // de abajo (14/20) está pensado para bancos de una capa y pocas notas, y cada banco que
  // alguien oyó estirado se fue añadiendo como excepción.
  //
  // LAS GUITARRAS FALTABAN TODAS (2026-07-28, "no carga bien las guitarras"). Medido en
  // móvil: guitar-electric servía 14 de sus 18 notas repartidas sobre 49 semitonos —±1,75
  // st de estiramiento en TODO el mástil— y guitar-flamenca 14 de 48. Enteras cuestan 9,5
  // MB (electric/clean), 10,1 (jazz) y 19,8 (flamenca): todas por debajo del cello (26,8)
  // que ya se carga completo, así que su tope es su propio tamaño.
  //
  // LAS ESPAÑOLAS NO CABEN: 2,7 MB por muestra (el piano son 514 KB), 126,7 MB el banco.
  // Son 9 zonas × 5 capas, y el reductor conservaba las capas sacrificando zonas → 4 de 9
  // para 32 semitonos, casi una octava de estiramiento. El arreglo no es subir el tope
  // sino el reductor por COBERTURA de build-sampler-lite-file-list: con 9/18 conserva las
  // 9 zonas con 1-2 capas. DEUDA DE ASSETS: esas muestras están sin recortar, ahí está el
  // problema de fondo.
  //
  // OJO — las cuatro excepciones de abajo (trumpet, piano-acoustic, violin, bass-electric)
  // son LETRA MUERTA: sus manifests declaran velocityLayers:true, así que la primera rama
  // del ternario los captura siempre y nunca se llega a sus valores. Se dejan como están a
  // propósito: llevan meses inertes, o sea que 24/72 es lo que el usuario ha estado oyendo
  // y validando, y "arreglarlas" bajaría el bajo de 72 a 40 muestras — una regresión.
  // El banco del género invitado entra con una toma por zona (PoliticasDeBanco.tomasDelInvitado).
  const tomasRecortadas = window.PoliticasDeBanco.tomasDelInvitado.entraConUnaToma(bankKey);
  if (tomasRecortadas) files = window.PoliticasDeBanco.tomasDelInvitado.sinTomasRepetidas(files);
  const topeExplicitoDelBanco = TOPE_POR_BANCO[bankKey];
  const quickCap = topeExplicitoDelBanco
    ? (esMovilRealParaCarga ? topeExplicitoDelBanco[0] : topeExplicitoDelBanco[1])
    : ((spec && spec.velocityLayers === true) || manifestDeclaraVelocityLayers)
    ? (esMovilRealParaCarga ? (esGuitarraDensaDeCapas ? 54 : 24) : (esCuerdaFrotadaDensa ? 150 : (esGuitarraDensaDeCapas ? 120 : 72)))
    : bankKey === "trumpet"
    ? (esMovilRealParaCarga ? 42 : 108)
    // piano-acoustic multicapa (2026-07-10): 30 notas × 3 capas = 88 archivos —
    // el cap genérico (20) lo dejaba en ~7 notas mezcladas ("piano MUDO"/estirado).
    // 90→130 (2026-09-16): el banco se reconstruyó desde el mismo material de U Iowa con
    // el doble de notas (44 en vez de 30: de 3,00 a 2,00 semitonos por muestra) y sin las
    // muestras recortadas que tenía. Son 130 archivos y 66 MB; en móvil sube a 45 para no
    // perder la mitad de las notas nuevas justo donde el estiramiento más se oye.
    : (bankKey === "piano-acoustic"
      ? (esMovilRealParaCarga ? 45 : 130)
      : (bankKey === "violin"
      ? (esMovilRealParaCarga ? 16 : 32)
      // bass-electric (Growlybass): 10 notas × 4 capas = 40 archivos. El cap
      // genérico (20) lo dejaba en 5 NOTAS (zonas 36/42/48/54/60) → todas las
      // notas del bajo estiradas hasta ±5 st = "el bajista aprendiendo" incluso
      // con el banco perfecto en disco (medido: 20/40 zonas en caché, nota 40
      // servida por la zona 45). Es el bajo de CASI TODOS los géneros de banda:
      // densidad de notas completa en desktop; en móvil el reductor lite
      // velocity-aware lo deja en 20 (10 notas × 2 capas).
      : (bankKey === "bass-electric" || bankKey === "upright-bass"
        ? (esMovilRealParaCarga ? 20 : 40)
        : (esMovilRealParaCarga ? 14 : 20))));
  // NO GASTAR EL CUPO EN NOTAS QUE EL MOTOR NUNCA PIDE (auditoría 2026-07-30).
  // El clamp de reproducción (REAL_BANK_PLAYBACK_PROFILE) PLIEGA por octavas cualquier
  // nota dentro de [midiMin, midiMax] (trigger-one-shot ~3056), así que las muestras del
  // manifest que caen fuera de ese rango no pueden sonar JAMÁS. Pero el reductor lite
  // reparte el cupo por TODO el rango del manifest, así que se las llevaba igual: en
  // guitar-flamenca, 21 de 48 muestras están fuera del clamp [40,72] (9 graves que además
  // son notas bajadas de tono artificialmente — duran 11-16 s frente a los 5 s del Mi
  // grave real — y 12 agudas que el techo del idiom no alcanza) → en móvil ~14 de las 32
  // plazas se iban en notas mudas y la zona que SÍ se toca quedaba estirada. Medido, le
  // pasa a 13 de los 31 bancos con clamp declarado (metal-perc 43%, bass-electric-muted
  // 38%, bass-electric 30%, guitar-spanish 26%…).
  // Es un filtro CONSERVADOR: si dejara el banco por debajo de 8 notas se descarta (un
  // clamp mal puesto no debe enmudecer un banco) y lo que se cae se dice en voz alta.
  const perfilDeClamp = (window.REAL_BANK_PLAYBACK_PROFILE || {})[bankKey];
  if (perfilDeClamp && Number.isFinite(Number(perfilDeClamp.midiMin))
      && Number.isFinite(Number(perfilDeClamp.midiMax)) && files.length > quickCap) {
    const suelo = Number(perfilDeClamp.midiMin);
    const techo = Number(perfilDeClamp.midiMax);
    const dentroDelClamp = files.filter((entrada) => {
      const midi = Number(entrada && entrada.midi);
      return !Number.isFinite(midi) || (midi >= suelo && midi <= techo);
    });
    const notasQueQuedan = new Set(dentroDelClamp.map((e) => Number(e && e.midi)).filter(Number.isFinite)).size;
    if (dentroDelClamp.length < files.length && notasQueQuedan >= 8) {
      console.log(`[SamplerBank] ${bankKey}: ${files.length - dentroDelClamp.length} muestra(s) fuera del clamp [${suelo},${techo}] excluidas de la carga (el cupo va a las ${notasQueQuedan} notas que sí suenan).`);
      files = dentroDelClamp;
    }
  }
  let modeLabel = "full";
  if (files.length > quickCap) {
    files = buildRealSamplerLiteFileList(files, quickCap);
    modeLabel = "lite";
  }

  // PRIMERO LA COBERTURA (2026-10-14, el primer play). Un banco solo era usable cuando habían bajado
  // TODAS sus muestras: medido con scripts/eval/primer-play.js en 4G contra web-deploy, orquestal no
  // tuvo piano, trompeta ni clarinete en 90 s (sonaban con el sinte sustituto) y el piano de flamenco
  // llegó a los 47 s — 130 archivos, 29 MB, cuando una muestra por nota son 7. La primera pasada de
  // la precarga pide solo eso: por cada nota, la capa más cercana a un mezzoforte (sin releases ni
  // round-robins), con su rango de velocity abierto a 0-127, y lo publica como banco PROVISIONAL. La
  // completa llega después y lo reemplaza; las muestras ya bajadas no se vuelven a pedir (la caché
  // por URL de arriba). Si la cobertura es casi el banco entero (una muestra por nota, como la guitarra
  // flamenca), no hay nada que adelantar y se carga completo ya. Knob: window.CARGA_POR_COBERTURA = false.
  let esCargaDeCobertura = false;
  if (opcionesDeCarga.soloCobertura === true && !commitGlobals) {
    // Solo las notas que el clamp de reproducción deja sonar (ver «NO GASTAR EL CUPO» arriba, que solo
    // filtra pasado el tope): en guitar-flamenca son 27 de 48 — la cobertura no gasta red en notas mudas.
    const sueloDeCobertura = perfilDeClamp && Number.isFinite(Number(perfilDeClamp.midiMin)) ? Number(perfilDeClamp.midiMin) : -Infinity;
    const techoDeCobertura = perfilDeClamp && Number.isFinite(Number(perfilDeClamp.midiMax)) ? Number(perfilDeClamp.midiMax) : Infinity;
    const mejorPorNota = new Map();
    for (const entrada of files) {
      const archivo = typeof entrada === "object" && entrada?.file ? String(entrada.file) : String(entrada || "");
      const nombre = archivo.split("/").pop() || "";
      if (!nombre || isReleaseSampleFilename(nombre)) continue;
      const midi = typeof entrada === "object" && Number.isFinite(entrada?.midi) ? entrada.midi
        : (parseMidiRangeFromSampleFilename(nombre)?.root ?? parseMidiFromSampleFilename(nombre));
      if (!Number.isFinite(midi) || midi < sueloDeCobertura || midi > techoDeCobertura) continue;
      const velocidadBaja = typeof entrada === "object" && Number.isFinite(entrada?.velLow) ? entrada.velLow : 0;
      const velocidadAlta = typeof entrada === "object" && Number.isFinite(entrada?.velHigh) ? entrada.velHigh : 127;
      const distanciaAlMezzoforte = Math.abs((velocidadBaja + velocidadAlta) / 2 - 90);
      const actual = mejorPorNota.get(midi);
      if (!actual || distanciaAlMezzoforte < actual.distanciaAlMezzoforte) mejorPorNota.set(midi, { entrada, distanciaAlMezzoforte });
    }
    const cobertura = [...mejorPorNota.values()].map((fila) => fila.entrada);
    if (cobertura.length >= 4 && cobertura.length < files.length * 0.8) {
      files = cobertura;
      esCargaDeCobertura = true;
    }
  }

  const baseByZone = new Map();
  const releaseByZone = new Map();
  const failedFiles = [];
  // Señal de cancelación (se aborta al cambiar de banco); se pasa al fetch para
  // cancelar de verdad las descargas en curso.
  // La PRECARGA (cache-only, commitGlobals=false) NO se suscribe al abort COMPARTIDO:
  // ese abort lo dispara la carga del banco ACTIVO al cambiar de banco, y abortaba la
  // precarga a media descarga → bancos PARCIALES (p.ej. trompeta 4 de 18 zonas) que el
  // guard de caché de abajo CONGELABA. Eso hacía que la trompeta sonara "estirada / no
  // como alguien tocando" (4 zonas cubriendo todo el rango = pitch-shift extremo).
  // Las cargas del banco activo (commitGlobals=true) SÍ siguen siendo abortables.
  const abortSignal = (commitGlobals && _samplerBankLoadAbortController)
    ? _samplerBankLoadAbortController.signal
    : undefined;

  // DESCARGA CON REINTENTOS (2026-08-15). Un hosting que corta conexiones bajo carga
  // sostenida tumbaba bancos ENTEROS: medido contra el servidor real, 40 de 240 peticiones
  // (17%) morían sin respuesta cuando se pedían en ráfaga, mientras que sueltas o en tandas
  // pequeñas iban todas a 200. Al violín le fallaron sus 61 ficheros de golpe → mapped
  // vacío → `bank_without_valid_zones` → fallback a síntesis, y de ahí el "VOZ AJENA
  // (mic-sample)" que el BassAudit reportaba en celta: el auditor decía la verdad, pero la
  // causa estaba tres eslabones más abajo, en la red.
  //
  // Solo se reintenta lo que puede curarse solo: caída de conexión y errores 5xx/429 del
  // servidor. Un 404 o un 403 son permanentes —el fichero no está o no se puede leer— y
  // reintentarlos solo añade latencia a un banco que ya está roto. El abort tampoco se
  // reintenta: si el usuario cambió de género, esta carga sobra.
  //
  // La espera crece (250 ms, luego 750 ms) y lleva jitter aleatorio a propósito: los
  // workers de descarga van en paralelo y sin desfase reintentarían todos en el mismo
  // instante, reproduciendo la ráfaga que provocó el corte. El jitter los reparte.
  // Knobs: window.SAMPLE_FETCH_REINTENTOS (0 = comportamiento anterior, sin reintento).
  const ESPERAS_REINTENTO_MS = [250, 750];
  async function descargarSampleConReintentos(urlDelSample, senalDeAborto) {
    const reintentosMaximos = Number.isFinite(Number(window.SAMPLE_FETCH_REINTENTOS))
      ? Math.max(0, Number(window.SAMPLE_FETCH_REINTENTOS))
      : ESPERAS_REINTENTO_MS.length;
    let ultimoError = null;
    for (let intento = 0; intento <= reintentosMaximos; intento++) {
      if (senalDeAborto?.aborted) return null;
      try {
        const respuesta = await fetch(urlDelSample, senalDeAborto ? { signal: senalDeAborto } : undefined);
        // Bajo ráfaga el hosting contesta «202 text/html» (cabecera de build-web-bundle.js): es `ok`, pero el HTML
        // llegaba a decodeAudioData, rechazaba y el archivo quedaba fallido sin pasar por los reintentos. Solo
        // vale 200/206 que no sea HTML; un 2xx raro o HTML se trata como transitorio.
        const esHtml = /text\/html/i.test(respuesta.headers.get("content-type") || "");
        if ((respuesta.status === 200 || respuesta.status === 206) && !esHtml) return respuesta;
        // Permanente (404/403/410…): no insistir, el fichero no va a aparecer.
        const esTransitorio = respuesta.ok || respuesta.status >= 500 || respuesta.status === 429 || respuesta.status === 0;
        if (!esTransitorio) return null;
        ultimoError = new Error(`http_${respuesta.status}`);
      } catch (error) {
        // Un abort no es un fallo de red: se propaga como "no cargues esto".
        if (senalDeAborto?.aborted || error?.name === "AbortError") return null;
        ultimoError = error;
      }
      if (intento < reintentosMaximos) {
        const espera = ESPERAS_REINTENTO_MS[Math.min(intento, ESPERAS_REINTENTO_MS.length - 1)];
        await new Promise((resolver) => setTimeout(resolver, espera + AzarDeAudio.tirar() * espera));
      }
    }
    // OJO con el gate: `DEBUG_LOGGING` es un const de ámbito de SCRIPT en app.js, así que
    // window.DEBUG_LOGGING es undefined SIEMPRE y este aviso no se vería nunca. Hay que
    // leer el identificador desnudo. Knob propio para encenderlo sin tocar el global:
    // SAMPLE_FETCH_DEBUG (inlineado el 2026-10-16: siempre activo) = true.
    const trazarFallos = typeof DEBUG_LOGGING !== "undefined" && DEBUG_LOGGING;
    if (ultimoError && trazarFallos) {
      console.warn("[SamplerBank] sample no recuperado tras reintentos:", urlDelSample, ultimoError?.message || ultimoError);
    }
    return null;
  }

  // El decode de una muestra, con su hueco en el semáforo y, si puede esperar, con respiro. Sacado de loadOneSample
  // (pasaba de su tope); lee bankKey y esCargaDeCobertura de la carga en curso, igual que antes.
  const decodificarLaMuestra = async (arr) => {
    // Semáforo global: no saturar los workers de decode durante el playback.
    const decodificarConSuHueco = async () => {
      await acquireDecodeSlot();
      try {
        // Contexto de decode: preferir el dedicado si existe (window.__decodeAudioCtx, lo
        // fija el modo Radio render-ahead). Durante la radio el global `audioCtx` apunta
        // a un OfflineAudioContext YA TERMINADO entre trozos → decodeAudioData sobre él
        // rechaza y el banco queda sin samples SIN reintento ("pistas que no cargan" al
        // rotar de género). El AudioBuffer resultante es válido cross-context.
        const decodeCtx = (window.__decodeAudioCtx && window.__decodeAudioCtx.state !== 'closed')
          ? window.__decodeAudioCtx : audioCtx;
        return await decodeCtx.decodeAudioData(arr.slice(0));
      } finally {
        releaseDecodeSlot();
      }
    };
    // Mientras suena, lo que la base no necesita (el invitado de la mezcla, lo precargado) decodifica de uno en uno
    // y con respiro: es lo que quita el pico del hilo de audio al entrar la mezcla (PoliticasDeBanco).
    const respiro = window.PoliticasDeBanco.decodificacionConRespiro;
    return !respiro.hayPrisa() && respiro.puedeEsperar(bankKey, esCargaDeCobertura) ? await respiro.enSuTurno(decodificarConSuHueco) : await decodificarConSuHueco();
  };
  // Carga un sample (fetch + decode) → metadata + buffer, o null si falla/aborta.
  async function loadOneSample(fileEntry, i) {
    const fileUrl = typeof fileEntry === "object" && fileEntry?.file
      ? String(fileEntry.file || "")
      : String(fileEntry || "");
    if (!fileUrl) return null;
    const name = fileUrl.split("/").pop() || `sample-${i + 1}.wav`;
    const explicitMidi = typeof fileEntry === "object" && Number.isFinite(fileEntry?.midi) ? fileEntry.midi : null;
    const explicitMidiHigh = typeof fileEntry === "object" && Number.isFinite(fileEntry?.midiHigh) ? fileEntry.midiHigh : null;
    // En la cobertura cada nota tiene UNA capa: su rango se abre a toda la velocity (si no, un golpe
    // fuera de ese rango no encontraría zona y caería al sinte sustituto, que es lo que se quiere evitar).
    const explicitVelLow = !esCargaDeCobertura && typeof fileEntry === "object" && Number.isFinite(fileEntry?.velLow) ? fileEntry.velLow : 0;
    const explicitVelHigh = !esCargaDeCobertura && typeof fileEntry === "object" && Number.isFinite(fileEntry?.velHigh) ? fileEntry.velHigh : 127;
    // LOOP POINTS HORNEADOS (2026-09-09, scripts/build/hornear-loops.py): el manifest puede
    // traer `loopStart`/`loopEnd` en segundos del archivo, con la costura ya fundida en el
    // audio. Sin ellos, las dos rutas de voz inventan el bucle (del ataque al final del
    // sostenido, sin crossfade): en tomas de 1-2 s eso es un clic por vuelta y un bombeo de
    // nivel — el "estirado" y el "suena a lata". Con ellos, el bucle vive donde lo puso el
    // horneador. El recorte de carga solo corta la COLA (MAX_REAL_SAMPLE_SECONDS), así que el
    // tiempo del archivo y el del buffer coinciden.
    const explicitLoopStart = typeof fileEntry === "object" && Number.isFinite(fileEntry?.loopStart) ? Number(fileEntry.loopStart) : NaN;
    const explicitLoopEnd = typeof fileEntry === "object" && Number.isFinite(fileEntry?.loopEnd) ? Number(fileEntry.loopEnd) : NaN;
    // COMPENSACIÓN DE NIVEL POR MUESTRA (07-27). Los bancos traen dispersión de grabación:
    // medido con scripts/audit/timbre-por-nota.py, la nylon Philharmonia tiene notas que salen
    // +6 a +12 dB sobre sus vecinas DE LA MISMA CAPA (una nota pp que suena casi como un ff) →
    // se oye como "notas que estallan" en mitad de la falseta. El gainMul del PERFIL de banco
    // (sampler-banks.js) no sirve: es plano para todo el banco, sube y baja todas por igual.
    // Este factor va POR MUESTRA en el manifest, así que corrige la nota descarriada sin tocar
    // el resto. 1 (o ausente) = sin cambio.
    // CAPAS EN ORDEN (2026-10-22, revisión de muestras): las tomas se normalizaron por sonoridad al
    // trocear y en 294 capas la pp sonaba MÁS fuerte que la ff de la misma nota (bajo eléctrico −11 dB,
    // Emily −14, violín con sordina −14). Como el motor escala el nivel con la velocidad, una pp más
    // alta que la ff anula la dinámica: el crescendo no sube. `gainMulCapa` (manifest, escrito por el
    // barrido del 10-22) baja la capa invertida hasta la capa superior; nunca sube. Knob de A/B:
    // CAPAS_EN_ORDEN = false lo ignora.
    const factorDeCapa = (window.CAPAS_EN_ORDEN !== false && typeof fileEntry === "object" && Number.isFinite(fileEntry?.gainMulCapa))
      ? Math.max(0.05, Math.min(1, fileEntry.gainMulCapa))
      : 1;
    const explicitGainMul = (typeof fileEntry === "object" && Number.isFinite(fileEntry?.gainMul)
      ? Math.max(0.05, Math.min(4, fileEntry.gainMul))
      : 1) * factorDeCapa;
    // AFINACIÓN FINA POR MUESTRA (2026-10-18, oído en balkan: "el clarinete a veces desafina"). Cents que
    // la grabación se desvía de su nota temperada, medidos por scripts/audit/afinacion-fina.py (el violín
    // de U Iowa tiene notas a ±45 c; las capas pp y mf del clarinete, 27 c entre sí). Viaja con la capa
    // como gainMul y el reproductor lo descuenta del playbackRate. 0 (o ausente) = afinada.
    // TOPE ±75 (era ±50; 2026-11-22): el chanter de la gaita está grabado bajo entero y su Re#5/Mi5 suenan −62 c; con
    // ±50 se quedaban 12 c bajos y en canción el Mi salía «sistemático» −10…−13 c. A −62 c la toma sigue más cerca de
    // su nota que de la vecina; un error de la vara (octava) serían 1.200 c, no 60.
    const TOPE_DE_CORRECCION_CENTS = 75;
    const explicitCentsDeAfinacion = typeof fileEntry === "object" && Number.isFinite(fileEntry?.centsDeAfinacion)
      ? Math.max(-TOPE_DE_CORRECCION_CENTS, Math.min(TOPE_DE_CORRECCION_CENTS, fileEntry.centsDeAfinacion))
      : 0;
    // …y la del ATAQUE (2026-11-22, celta): lo que suena en una nota corta, antes del bucle. Ver afinacion-del-ataque.js.
    const explicitCentsDeAtaque = typeof fileEntry === "object" && Number.isFinite(fileEntry?.centsDeAtaque)
      ? Math.max(-TOPE_DE_CORRECCION_CENTS, Math.min(TOPE_DE_CORRECCION_CENTS, fileEntry.centsDeAtaque))
      : null;
    // BRILLO POR MUESTRA (2026-11-12, violín «a gaita, chillón»): dB de un estante de agudos a 1,8 kHz que lleva la toma
    // a la curva suave de su banco (scripts/build/igualar-brillo-por-muestra.py). En el violín de Iowa Re5-Fa#5 salían
    // 2-3× más brillantes que Sol5: cada pocas notas, otro instrumento. Lo aplica trigger-one-shot. 0 = sin estante.
    const explicitBrilloDb = typeof fileEntry === "object" && Number.isFinite(fileEntry?.brilloDb)
      ? Math.max(-9, Math.min(9, fileEntry.brilloDb))
      : 0;
    const midiRange = parseMidiRangeFromSampleFilename(name);
    const midi = explicitMidi ?? midiRange?.root ?? parseMidiFromSampleFilename(name);
    if (!Number.isFinite(midi)) return null;
    // FIX 2026-07-05 (cazado con quienSono): si el manifest da `midi` explícito, el
    // rango parseado del FILENAME no debe pisarlo — con nombres tipo FreePats
    // ("Fingered1#D2_2.wav") el parser devuelve basura (min 26/max 38 para un sample
    // que es D3=50) y la zona acababa cubriendo [26..50] con root 50: la nota 36
    // elegía esa zona a −14 semitonos TENIENDO zona exacta. El filename solo manda
    // cuando el manifest no trae metadata.
    const midiMin = explicitMidi !== null
      ? explicitMidi
      : (Number.isFinite(midiRange?.min) ? midiRange.min : midi);
    const midiMax = explicitMidiHigh
      ?? (explicitMidi !== null ? explicitMidi : (Number.isFinite(midiRange?.max) ? midiRange.max : midi));
    const zoneKey = `${midiMin}:${midiMax}:${Math.round(midi)}:${explicitVelLow}:${explicitVelHigh}`;
    const safeFileUrl = fileUrl.replace(/#/g, "%23");
    try {
      const muestra = await muestraDecodificadaCompartida(fileUrl, async () => {
        const audioResponse = await descargarSampleConReintentos(safeFileUrl, abortSignal);
        if (!audioResponse) return null;
        const arr = await audioResponse.arrayBuffer();
        let decodificado = await decodificarLaMuestra(arr);
        if (!decodificado) return null;
        decodificado = trimDecodedSampleBuffer(decodificado);
        // CORRECCIÓN DE TIMBRE POR BANCO (r270): los vientos venían nasales (trompeta/flauta,
        // 46-63% de su energía en 800-2000 Hz) o apagados (trombón/trompa, presencia y aire
        // al 1%). Se corrige UNA VEZ aquí, sobre el buffer ya decodificado, no por voz: es
        // arreglar el material, no un efecto artístico. Ver src/instruments/timbre-correction.js.
        if (typeof window.corregirTimbreDeMuestra === "function") {
          decodificado = await window.corregirTimbreDeMuestra(decodificado, fileUrl);
        }
        return { decoded: decodificado, playable: analyzeSamplePlayableRange(decodificado) };
      });
      if (!muestra) { failedFiles.push(fileUrl); return null; }
      const { decoded, playable } = muestra;
      return {
        zoneKey,
        isRelease: isReleaseSampleFilename(name),
        entry: {
          midi, midiMin, midiMax,
          velLow: explicitVelLow, velHigh: explicitVelHigh,
          gainMul: explicitGainMul,
          centsDeAfinacion: explicitCentsDeAfinacion,
          centsDeAtaque: explicitCentsDeAtaque,
          brilloDb: explicitBrilloDb,
          loopStartSec: (explicitLoopEnd > explicitLoopStart && explicitLoopStart >= 0 && explicitLoopEnd <= decoded.duration) ? explicitLoopStart : NaN,
          loopEndSec: (explicitLoopEnd > explicitLoopStart && explicitLoopStart >= 0 && explicitLoopEnd <= decoded.duration) ? explicitLoopEnd : NaN,
          buffer: decoded,
          playStartSec: playable.playStartSec,
          playEndSec: playable.playEndSec,
          name: name.replace(/\.[^/.]+$/, ""),
        },
      };
    } catch {
      failedFiles.push(fileUrl);
      return null;
    }
  }

  // PARALELO con concurrencia limitada (antes era secuencial → 20 samples en serie
  // tardaban tanto que la carga solía abortarse antes de terminar → fallback a
  // síntesis cruda). Pool de workers; resultados en orden de archivo.
  // Durante reproducción en móvil bajamos la concurrencia de decode a 2: cada sample
  // hace copia (arrayBuffer.slice) + decodeAudioData + trim + análisis con coste en el
  // MAIN thread; 4 a la vez generan picos que cortan el scheduler de audio. Repartirlo
  // en 2 alarga un poco la primera carga pero deja respirar al audio (los bancos ya
  // cacheados ni llegan aquí: entran por el fast-path de arriba sin decode).
  // CONCURRENCIA consciente del PLAYBACK (fix chisporroteo crónico): el desktop
  // decodificaba 8 bancos EN PARALELO SIEMPRE — al rotar de género el AutoDJ carga todos
  // los bancos del nuevo de golpe (200+ zonas) y 8 decodes concurrentes saturan los
  // workers de audio del navegador → underruns = "chisporrotea y se para". Durante el
  // playback se baja a 3 (desktop)/2 (móvil): carga algo más lenta pero el audio respira.
  // Parado, rápido (8/4). Override: window.DECODE_CONCURRENCY_PLAYING.
  const concPlaying = Number.isFinite(Number(window.DECODE_CONCURRENCY_PLAYING))
    ? Number(window.DECODE_CONCURRENCY_PLAYING)
    : (esMovilRealParaCarga ? 2 : 3);
  const decodeConcurrency = state.playing ? concPlaying : (esMovilRealParaCarga ? 4 : 8);
  const concurrency = Math.min(decodeConcurrency, files.length);
  const results = new Array(files.length).fill(null);
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < files.length) {
      const i = nextIndex; nextIndex += 1;
      results[i] = await loadOneSample(files[i], i);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  // ¿Faltó alguna muestra? Se cuentan ARCHIVOS cargados, no zonas: un banco con varias tomas por zona (la guitarra limpia,
  // 338 archivos en 97 zonas) salía siempre «incompleto» comparando zonas con archivos, y el fast-path lo recargaba en vano.
  const faltanMuestras = results.filter(Boolean).length < files.length || failedFiles.length > 0;

  // Poblar zonas en orden de archivo (preserva el "first" de cada zona).
  for (const result of results) {
    if (!result) continue;
    const targetMap = result.isRelease ? releaseByZone : baseByZone;
    if (!targetMap.has(result.zoneKey)) targetMap.set(result.zoneKey, []);
    targetMap.get(result.zoneKey).push(result.entry);
  }

  const mapped = Array.from(baseByZone.entries()).map(([zoneKey, entries]) => {
    const first = entries[0] || {};
    return {
      midi: Number(first.midi) || 60,
      midiMin: Number.isFinite(first.midiMin) ? first.midiMin : (Number(first.midi) || 60),
      midiMax: Number.isFinite(first.midiMax) ? first.midiMax : (Number(first.midi) || 60),
      velLow: Number.isFinite(first.velLow) ? first.velLow : 0,
      velHigh: Number.isFinite(first.velHigh) ? first.velHigh : 127,
      name: first.name || `sample-${zoneKey}`,
      gainMul: Number.isFinite(first.gainMul) ? first.gainMul : 1,
      centsDeAfinacion: Number.isFinite(first.centsDeAfinacion) ? first.centsDeAfinacion : 0,
      centsDeAtaque: Number.isFinite(first.centsDeAtaque) ? first.centsDeAtaque : null,
      brilloDb: Number.isFinite(first.brilloDb) ? first.brilloDb : 0,
      buffer: first.buffer || null,
      playStartSec: Number.isFinite(first.playStartSec) ? first.playStartSec : 0,
      playEndSec: Number.isFinite(first.playEndSec) ? first.playEndSec : (first.buffer?.duration || 0),
      loopStartSec: Number.isFinite(first.loopStartSec) ? first.loopStartSec : NaN,
      loopEndSec: Number.isFinite(first.loopEndSec) ? first.loopEndSec : NaN,
      layers: entries.map((entry) => ({
        buffer: entry.buffer,
        playStartSec: Number.isFinite(entry.playStartSec) ? entry.playStartSec : 0,
        playEndSec: Number.isFinite(entry.playEndSec) ? entry.playEndSec : (entry.buffer?.duration || 0),
        loopStartSec: Number.isFinite(entry.loopStartSec) ? entry.loopStartSec : NaN,
        loopEndSec: Number.isFinite(entry.loopEndSec) ? entry.loopEndSec : NaN,
        // nombre del wav de ESTA capa: sin él es imposible saber qué sample concreto
        // sonó cuando una nota "sale rara" (el zone.name solo nombra la primera capa)
        name: entry.name || "",
        // la compensación es del ARCHIVO, así que viaja con la capa: dos variantes de la
        // misma zona pueden estar grabadas a niveles distintos.
        gainMul: Number.isFinite(entry.gainMul) ? entry.gainMul : 1,
        centsDeAfinacion: Number.isFinite(entry.centsDeAfinacion) ? entry.centsDeAfinacion : 0,
        centsDeAtaque: Number.isFinite(entry.centsDeAtaque) ? entry.centsDeAtaque : null,
        brilloDb: Number.isFinite(entry.brilloDb) ? entry.brilloDb : 0,
      })).filter((layer) => layer.buffer),
      buffers: entries.map((entry) => entry.buffer).filter(Boolean),
      releaseBuffers: (releaseByZone.get(zoneKey) || []).map((entry) => entry.buffer).filter(Boolean),
    };
  }).filter((entry) => entry.buffer);
  if (!mapped.length) {
    const detail = failedFiles[0] ? `:${failedFiles[0]}` : "";
    throw new Error(`bank_without_valid_zones${detail}`);
  }

  mapped.sort((a, b) => {
    const minA = Number.isFinite(a.midiMin) ? a.midiMin : a.midi;
    const minB = Number.isFinite(b.midiMin) ? b.midiMin : b.midi;
    if (minA !== minB) return minA - minB;
    return a.midi - b.midi;
  });
  // PRECARGA (commitGlobals=false): solo poblar el CACHÉ de bancos, SIN tocar los
  // globales activos (instrumentSampleMap/Buffer/state.instrumentSamplerBank). Antes
  // la precarga de N bancos llamaba aquí por cada uno y el ÚLTIMO pisaba el banco
  // activo previsto → "instrumento equivocado / flapping tras cambiar de género".
  if (esCargaDeCobertura) {
    // Solo si nadie ha dejado ya algo mejor (otra carga, completa o provisional, que ganó la carrera).
    if (!loadedRealInstrumentBanks.has(bankKey)) {
      loadedRealInstrumentBanks.set(bankKey, { sampleMap: mapped, spec: spec, loadedAt: Date.now(), incompleto: false, provisional: true });
      acotarCachePorCuenta(bankKey, Date.now(), MAX_CACHED_INSTRUMENT_BANKS);
      acotarCachePorMegas(bankKey, Date.now());
      console.log(`[Instrument Cache] Banco ${bankKey} usable con cobertura (${mapped.length} notas); el resto, después.`);
    }
    return;
  }
  if (!commitGlobals) {
    const prevCachedBank = loadedRealInstrumentBanks.get(bankKey);
    const prevZoneCount = prevCachedBank?.sampleMap?.length || 0;
    // Cachear si NO estaba, O si esta carga trae MÁS zonas que la cacheada: una carga
    // completa (18 zonas) reemplaza a una parcial previa (4 zonas) de un load abortado.
    // Sin esto, un banco a medias se congelaba para siempre ("trompeta estirada").
    if (mapped.length > 0 && (!prevCachedBank || prevCachedBank.provisional || (prevCachedBank.tomasRecortadas && !tomasRecortadas) || mapped.length > prevZoneCount)) {
      // `incompleto` por CONTEO REAL, no solo por failedFiles: un fetch ABORTADO devuelve
      // null sin apuntarse como fallido, y el banco truncado (11/27 zonas, "rhodes MUY
      // estirado" cazado con getCachedBankSampleMap) se cacheaba como sano — el fast-path
      // lo servía toda la sesión sin sanarlo. Con el flag, el fast-path reintenta.
      loadedRealInstrumentBanks.set(bankKey, { sampleMap: mapped, spec: spec, loadedAt: Date.now(), incompleto: faltanMuestras, tomasRecortadas });
      if (tomasRecortadas) vigilarHastaCompletarLasTomas(bankKey);
      // Tope y evicción SOLO sobre bancos no-gesto (ver esBancoDeGestoCache).
      acotarCachePorCuenta(bankKey, Date.now(), MAX_CACHED_INSTRUMENT_BANKS);   // protege lo que suena (politicas-de-banco-de-sampler.js)
      acotarCachePorMegas(bankKey, Date.now());
      console.log(`[Instrument Cache] Banco ${bankKey} precargado (cache-only). Total: ${loadedRealInstrumentBanks.size}`);
    }
    return;
  }

  // Si esta carga fue ABORTADA por una más nueva (cambio de banco rápido), NO pisar los
  // globales activos con este banco viejo: el fetch abortado se captura y sigue, pero el
  // commit de globales seguía ejecutándose → "instrumento equivocado". Cachear y salir.
  // MISMA comparación de zonas que la precarga (arriba): sin ella, un abort a media descarga
  // cacheaba el banco PARCIAL y el fast-path lo servía para siempre ("trompeta estirada" congelada).
  if (abortSignal && abortSignal.aborted) {
    const prevAbortBank = loadedRealInstrumentBanks.get(bankKey);
    const prevAbortZones = prevAbortBank?.sampleMap?.length || 0;
    if (mapped.length > 0 && (!prevAbortBank || mapped.length > prevAbortZones)) {
      // Un abort casi siempre deja el banco a medias: marcarlo para que el fast-path lo sane.
      loadedRealInstrumentBanks.set(bankKey, { sampleMap: mapped, spec: spec, loadedAt: Date.now(), incompleto: faltanMuestras, tomasRecortadas });
      if (tomasRecortadas) vigilarHastaCompletarLasTomas(bankKey);
      acotarCachePorMegas(bankKey, Date.now());
    }
    return;
  }

  instrumentSampleMap = mapped;
  instrumentSampleZoneCursor.clear();
  instrumentSampleVariantBuffers = [];
  instrumentSampleVariantIndex = 0;
  instrumentSampleBuffer = mapped[0].buffer;
  instrumentSampleName = `Bank ${spec.label}`;
  // Sello de PROPIEDAD del mapa global (ver fast-path arriba): sin él, en la
  // ventana selección→carga el trigger servía zonas del banco ANTERIOR con la
  // etiqueta del nuevo (violin_56 a −20st como "accordion-real", medido en balkan).
  window.__instrumentSampleMapBank = bankKey;

  if (state.instrumentSamplerBank !== bankKey) registrarCambioDeBancoInstrumento();
  state.instrumentSamplerBank = bankKey;
  state.instrumentSampleRootMidi = Math.max(24, Math.min(96, Math.round(spec.rootMidi || 60)));
  state.instrumentSampleGrain = Math.max(0, Math.min(1, Number(spec.grain) || 0.2));
  const rootInput = document.getElementById("instrumentSampleRoot");
  const grainInput = document.getElementById("instrumentSampleGrain");
  const bankSelect = document.getElementById("instrumentSamplerBank");
  if (rootInput) rootInput.value = String(state.instrumentSampleRootMidi);
  if (grainInput) grainInput.value = String(state.instrumentSampleGrain);
  if (bankSelect) bankSelect.value = bankKey;

  if (autoSwitchPreset && state.instrumentPreset !== "mic-sample") {
    state.instrumentPreset = "mic-sample";
    const instrumentSelect = document.getElementById("instrumentSelect");
    if (instrumentSelect) instrumentSelect.value = "mic-sample";
  }
  if (Object.prototype.hasOwnProperty.call(REAL_INSTRUMENT_PLAY_PRESETS, bankKey)) {
    await applyInstrumentRealPreset(bankKey, { loadBank: false, autoSwitchPreset: false, updateStatus: false });
  }
  const releaseCount = mapped.reduce((sum, zone) => sum + zone.releaseBuffers.length, 0);
  const rangedCount = mapped.reduce((sum, zone) => sum + ((zone.midiMax > zone.midiMin) ? 1 : 0), 0);
  const failSuffix = failedFiles.length ? `, ${failedFiles.length} omitidos` : "";
  const modeSuffix = modeLabel === "lite" ? `, modo lite ${files.length}/${fullFileCount}` : "";
  updateInstrumentMicStatus(`Sampler de micro: banco ${spec.label} listo (${mapped.length} zonas, ${rangedCount} rango, ${releaseCount} releases${modeSuffix}${failSuffix}).`);
  refreshInstrumentMicButtons();

  // Guardar en caché de bancos múltiples. Antes 'solo si no existe ya' → una carga COMPLETA
  // nunca reemplazaba la PARCIAL cacheada por un abort previo (banco a medias congelado).
  // Misma regla de zonas que la precarga: actualizar si trae MÁS zonas.
  const prevCommitBank = loadedRealInstrumentBanks.get(bankKey);
  const prevCommitZones = prevCommitBank?.sampleMap?.length || 0;
  if (mapped.length > 0 && (!prevCommitBank || prevCommitBank.provisional || (prevCommitBank.tomasRecortadas && !tomasRecortadas) || mapped.length > prevCommitZones)) {
    loadedRealInstrumentBanks.set(bankKey, {
      sampleMap: mapped,
      spec: spec,
      // Marca de banco INCOMPLETO (wavs fallidos por red flaky): el fast-path lo reintentará
      // una vez en segundo plano; antes se cacheaba como completo = agujeros permanentes.
      incompleto: faltanMuestras,
      loadedAt: Date.now(),
      tomasRecortadas,
    });
    if (tomasRecortadas) vigilarHastaCompletarLasTomas(bankKey);
    // Limitar tamaño del caché — tope y evicción SOLO sobre bancos no-gesto
    // (ver esBancoDeGestoCache arriba: los gestos son diminutos y sin ellos
    // las articulaciones V3 quedan mudas).
    const expulsadoPorCuenta = acotarCachePorCuenta(bankKey, Date.now(), MAX_CACHED_INSTRUMENT_BANKS);   // protege lo que suena
    if (expulsadoPorCuenta) console.log(`[Instrument Cache] Eliminado banco antiguo: ${expulsadoPorCuenta}`);
    acotarCachePorMegas(bankKey, Date.now());
    console.log(`[Instrument Cache] Banco ${bankKey} cacheado. Total: ${loadedRealInstrumentBanks.size}`);
  }
}

// FIX BUG 7: Guard para evitar race conditions en cargas concurrentes
let _samplerBankLoading = false;
let _samplerBankLoadingKey = null;
let _samplerBankLoadAbortController = null;
let _samplerBankLastRequestTime = 0;
let _samplerBankPendingRequest = null;   // última petición descartada por el throttle (se procesa al acabar la activa)
const _bancosIncompletosReintentados = new Set();   // bancos con wavs fallidos ya reintentados (1 vez/sesión)
const SAMPLER_BANK_THROTTLE_MS = 200; // Mínimo 200ms entre solicitudes de banco

async function loadInstrumentSamplerBank(bankKey, autoSwitchPreset = true) {
  const rawKey = String(bankKey || "none");
  const key = rawKey === "none" ? "none" : normalizeRealSamplerBankKey(rawKey);

  // Guard: si ya estamos cargando el mismo banco, ignorar
  if (_samplerBankLoading && _samplerBankLoadingKey === key) {
    // Log reducido para evitar spam
    return;
  }

  // Throttle: evitar solicitudes demasiado rápidas. BUG CORREGIDO: descartaba EN SILENCIO la
  // petición de un banco DISTINTO → rotación rápida de género dejaba al nuevo género SIN su banco
  // (hasta que el lazy-preload de una nota lo rescatara). Ahora se ENCOLA la última descartada y
  // el finally de la carga activa la procesa.
  const now = performance.now();
  if (now - _samplerBankLastRequestTime < SAMPLER_BANK_THROTTLE_MS && _samplerBankLoading) {
    if (_samplerBankLoadingKey !== key) {
      _samplerBankPendingRequest = { bankKey: rawKey, autoSwitchPreset };
    }
    return;
  }
  _samplerBankLastRequestTime = now;

  // Si hay otra carga en progreso, marcarla para cancelación (sin log para reducir spam)
  if (_samplerBankLoading && _samplerBankLoadingKey !== key) {
    if (_samplerBankLoadAbortController) {
      _samplerBankLoadAbortController.abort();
    }
  }

  _samplerBankLoading = true;
  _samplerBankLoadingKey = key;
  _samplerBankLoadAbortController = new AbortController();

  try {
  const spec = INSTRUMENT_SAMPLER_BANKS[key];
  const realSpec = INSTRUMENT_REAL_SAMPLER_BANKS[key];
  if (!spec && !realSpec) {
    updateInstrumentMicStatus("Sampler de micro: selecciona un banco válido.", true);
    return;
  }
  if (realSpec && state.autoComposerRealInstrumentsEnabled !== false) {
    try {
      // EL BANCO PRINCIPAL TAMBIÉN HACE COLA (2026-10-15, el primer play). Asignar una pista y el guardián de
      // salud cambian este banco y lo bajaban ENTERO fuera de la cola de precarga: en reggae con 4G, la
      // guitarra del skank (14,8 MB) y la española del guardián (5 MB) se repartían la red con la cobertura
      // del piano que ya sonaba con el sustituto. Ahora espera su turno como banco que suena, se activa con
      // la cobertura y la cola lo completa después (bank-preload lo reactiva entero). Knob:
      // window.BANCO_PRINCIPAL_POR_LA_COLA = false.
      let opcionesDelPrincipal = {};
      if (window.BANCO_PRINCIPAL_POR_LA_COLA !== false && typeof window.esperarCoberturaConTurno === "function") {
        const miCarga = _samplerBankLoadAbortController;
        await window.esperarCoberturaConTurno(key);
        if (miCarga && miCarga.signal.aborted) return;   // otro banco principal pidió paso mientras esperaba
        opcionesDelPrincipal = { aceptarProvisional: true };
      }
      await loadRealInstrumentSamplerBank(key, realSpec, autoSwitchPreset, true, opcionesDelPrincipal);
      return;
    } catch (err) {
      if (IS_FILE_PROTOCOL) {
        if (!realSamplerFileModeWarned) {
          realSamplerFileModeWarned = true;
          console.warn("[Mic Sampler] Bancos reales desactivados en file://. Inicia servidor local (http://localhost).");
          updateInstrumentMicStatus("Sampler de micro: file:// bloquea los bancos reales. Usa http://localhost.", true);
        }
        state.autoComposerRealInstrumentsEnabled = false;
      }
      console.warn(`[Mic Sampler] Real bank failed (${key}), fallback synth bank:`, err);
      if (!spec) throw err;
      updateInstrumentMicStatus(`Sampler de micro: ${realSpec.label} no está disponible; usando fallback sintético.`, true);
    }
  }
  if (!spec) {
    updateInstrumentMicStatus(`Sampler de micro: no hay banco sintético disponible para ${realSpec?.label || key}.`, true);
    return;
  }
  if (!audioCtx && !audioUserInteracted && !audioUnlockInFlight && !state.playing) {
    updateInstrumentMicStatus("Sampler de micro: banco pendiente (inicia Play o toca para activar audio).");
    return;
  }
  if (!audioCtx) {
    createAudioGraph();
    attachChannelControls();
  }
  if (audioCtx.state === "suspended" && window.__RADIO_RENDER_OFFLINE !== true && !(typeof OfflineAudioContext !== "undefined" && audioCtx instanceof OfflineAudioContext)) {   // ver la carga de banco: un render no se reanuda, ni el directo dormido por la radio
    try {
      await audioCtx.resume();
    } catch (e) {
      // Igual que arriba: se sigue, porque el camino de arranque de voz lo reintenta con el
      // primer gesto. El aviso está para cuando NO es eso y el contexto se queda muerto.
      window.RedDeFallos?.avisar(e, 'reanudar el AudioContext al arrancar una voz (¿sin gesto del usuario?)');
    }
  }
  const rrCount = Math.max(1, Math.min(6, Math.round(Number(state.instrumentSampleRoundRobin) || 1)));
  const variants = [];
  for (let i = 0; i < rrCount; i += 1) {
    const offset = rrCount <= 1 ? 0 : (i / (rrCount - 1) - 0.5) * 0.35;
    const variantBuffer = generateInstrumentSamplerBankBuffer(key, offset);
    if (variantBuffer) variants.push(variantBuffer);
  }
  const buffer = variants[0] || null;
  if (!buffer) {
    updateInstrumentMicStatus("Sampler de micro: no se pudo generar el banco.", true);
    return;
  }

  state.instrumentSamplerBank = key;
  clearInstrumentSampleMap();
  instrumentSampleVariantBuffers = variants;
  instrumentSampleVariantIndex = 0;
  setInstrumentSampleBuffer(buffer, `Bank ${spec.label}`);
  state.instrumentSampleRootMidi = Math.max(24, Math.min(96, Math.round(spec.rootMidi || 60)));
  state.instrumentSampleGrain = Math.max(0, Math.min(1, Number(spec.grain) || 0.2));

  const rootInput = document.getElementById("instrumentSampleRoot");
  const grainInput = document.getElementById("instrumentSampleGrain");
  const bankSelect = document.getElementById("instrumentSamplerBank");
  if (rootInput) rootInput.value = String(state.instrumentSampleRootMidi);
  if (grainInput) grainInput.value = String(state.instrumentSampleGrain);
  if (bankSelect) bankSelect.value = key;

  if (autoSwitchPreset && state.instrumentPreset !== "mic-sample") {
    state.instrumentPreset = "mic-sample";
    const instrumentSelect = document.getElementById("instrumentSelect");
    if (instrumentSelect) instrumentSelect.value = "mic-sample";
  }
  const fallbackLabel = realSpec ? `${spec.label} (fallback)` : spec.label;
  updateInstrumentMicStatus(`Sampler de micro: banco ${fallbackLabel} listo.`);
  } finally {
    // Limpiar el estado de carga SOLO si seguimos siendo la carga activa. Si una carga
    // MÁS NUEVA entró mientras esta corría (cambio de banco rápido), ella es la dueña del
    // estado: borrárselo desactivaría su guard de reentrada y dejaría entrar una 3ª carga
    // concurrente pisándose entre sí.
    if (_samplerBankLoadingKey === key) {
      _samplerBankLoading = false;
      _samplerBankLoadingKey = null;
      _samplerBankLoadAbortController = null;
      // Procesar la petición ENCOLADA por el throttle (si la hay y es de OTRO banco):
      // sin esto, la rotación de género rápida perdía el banco del género nuevo.
      if (_samplerBankPendingRequest && normalizeRealSamplerBankKey(String(_samplerBankPendingRequest.bankKey || "none")) !== key) {
        const pendiente = _samplerBankPendingRequest;
        _samplerBankPendingRequest = null;
        setTimeout(() => { loadInstrumentSamplerBank(pendiente.bankKey, pendiente.autoSwitchPreset).catch(() => {}); }, 40);
      } else {
        _samplerBankPendingRequest = null;
      }
    }
  }
}

  window.applyInstrumentRealPreset = applyInstrumentRealPreset;
  window.loadRealInstrumentSamplerBank = loadRealInstrumentSamplerBank;
  // Cuántas cargas de banco hay en vuelo ahora mismo (para Motor.preparar: esperar a cero).
  window.cargasDeBancoEnVuelo = () => _cargasDeBancoEnVuelo.size;
  window.loadInstrumentSamplerBank = loadInstrumentSamplerBank;
})();
