/**
 * POLÍTICAS DE LOS BANCOS DE SAMPLER — mudadas aquí el 2026-09-19
 * ============================================================================
 * Cuánto se guarda (presupuesto en MEGAS, no en número de bancos), qué no se expulsa nunca
 * (los bancos de GESTO, diminutos y sin los cuales las articulaciones V3 quedan mudas; y los
 * que están asignados a un canal), y cada cuántos compases se permite cambiar el banco de un
 * slot (freno de cadencia: sin él, tres selectores legítimos rotan el banco y el oído lo
 * recibe como churn).
 *
 * Salen de src/instruments/sampler-bank-loading.js, que estaba 150 líneas por encima de su
 * tope. Se mudan enteras: cada comentario es una medición (la curva de memoria del 09-16, el
 * bug de julio de expulsar un banco en uso).
 *
 * ESTE ARCHIVO NO TOCA document, NI EL AUDIOCONTEXT, NI localStorage, NI EL RELOJ: por eso
 * acotarCachePorMegas recibe `ahoraMs` por parámetro en vez de leer Date.now(), y por eso el
 * `setInterval` de revisión se queda en el monolito. Es lo que mantiene verde check:motorpuro.
 *
 * Se carga ANTES que sampler-bank-loading.js (ver scripts/script-manifest.json).
 */
(function () {
  'use strict';

  // Cuántos bancos se han expulsado. La memoria de timbre vigila el censo de la caché: con la caché llena cada
  // llegada expulsa a otro, el tamaño no se mueve y sin este contador esa llegada no se notaba.
  let bancosExpulsados = 0;

  // FRENO DE CADENCIA DEL SLOT (2026-08-12, canario eval:fronteras: rock→arabic con 5
  // cambios de banco en 25 s — oud→ney→bass-electric→oud→ney). Tres selectores
  // legítimos (hint por sección, capa del arreglo, health-guard) rotan el banco cada
  // uno a su ritmo y el oído lo recibe como churn. Mismo remedio con precedente que la
  // modulación (ROOT_CHANGE_MIN_BARS): el banco del slot no cambia más de una vez cada
  // BANK_CHANGE_MIN_BARS compases DENTRO del mismo género — el cambio de género queda
  // exento (el marcador lleva el género con el que se estampó).
  // Knob: window.BANK_CHANGE_MIN_BARS (default 4; 0 lo desactiva).
  function registrarCambioDeBancoInstrumento() {
    const compasAhora = Math.floor(Math.max(0, Number(window.state?.playbackStepCounter) || 0) / (window.STEPS || 16));
    window.__ultimoCambioBancoInstrumento = {
      bar: compasAhora,
      genero: String(window.state?.autoComposerGenre || "").toLowerCase(),
    };
  }
  function bancoInstrumentoCambioReciente() {
    const minBars = Number.isFinite(Number(window.BANK_CHANGE_MIN_BARS)) ? Number(window.BANK_CHANGE_MIN_BARS) : 4;
    if (minBars <= 0) return false;
    const marca = window.__ultimoCambioBancoInstrumento;
    if (!marca) return false;
    if (marca.genero !== String(window.state?.autoComposerGenre || "").toLowerCase()) return false;
    const compasAhora = Math.floor(Math.max(0, Number(window.state?.playbackStepCounter) || 0) / (window.STEPS || 16));
    return (compasAhora - marca.bar) < minBars;
  }
  window.registrarCambioDeBancoInstrumento = registrarCambioDeBancoInstrumento;
  window.bancoInstrumentoCambioReciente = bancoInstrumentoCambioReciente;

// BANCOS DE GESTO (articulaciones V3: spiccato/trémolo/pizz/sordina/swell/trill):
// EXENTOS del tope de caché. El fix del thrashing de classical (tope 32→16 +
// trimeo de listas) los sacó de la precarga y, como el swap por contexto solo
// entra "si el banco YA está en caché", TODA la capa de articulaciones quedó
// muerta en silencio. Son ~1/10 del peso de un banco completo (1 capa, 25-45
// mp3 ≈ 2-4 MB vs ~25 MB de un Philharmonia de 3 capas): eximir los ~7 gestos
// cuesta ≈ un banco y medio y no re-crea la condición del thrashing (que era
// de bancos GRANDES). No cuentan para el tope ni son candidatos a evicción.
function esBancoDeGestoCache(bankKey) {
  return /-(spic|trem|pizz|sord|swell|trill)$/.test(String(bankKey || ""));
}
// …PERO SOLO MIENTRAS SU ORQUESTA TOCA (2026-12-23). «Diminutos» era verdad en mp3 (2-4 MB); hoy, decodificados, los ocho
// gestos pesan ~370 MB (violin-sord 105, violin-trem 93). Caja negra del 12-22: tras pasar por clásica seguían en la caché
// dos horas después, en techno. Exentos de salir pero contados en el total, dejaban los 220 MB siempre superados: cada
// revisión echaba al resto de instrumentos, que se volvían a pedir y a decodificar (126 expulsiones en tres horas).
// Quien los pide es la orquesta (sync-genre-instruments, gesto-de-arco-orquestal): con ella siguen exentos, y entonces
// tampoco cuentan para el presupuesto; sin ella son un banco más y salen cuando dejan de sonar.
const GENEROS_CON_GESTOS = /^(classical|orchestral|cinematic)$/;
function hayOrquestaTocandoOEntrando() {
  const estado = window.state || {};
  const invitado = Number(estado.autoComposerGenreBlend) > 0 ? estado.autoComposerSecondaryGenre : "";
  return [estado.autoComposerGenre, generoQueViene(), invitado].some((genero) => GENEROS_CON_GESTOS.test(String(genero || "").toLowerCase()));
}
// El género que está a punto de entrar y los bancos con los que nacerá (genre-transition.js es quien lo sabe).
function generoQueViene() {
  return window.GenreTransition?.generoQueViene?.() || "";
}
function bancosDelQueViene() {
  const genero = generoQueViene();
  return genero ? (window.GenreTransition.bancosDeLaEntrada(genero) || []) : [];
}
// PRESUPUESTO EN MEGAS, NO SOLO EN NÚMERO DE BANCOS (2026-09-16). Informe del usuario: memoria JS 910 MB
// con cortes de audio. Medido con scripts/eval/curva-de-memoria.js: con un género quieto la memoria es
// PLANA (0,3 MB/min, sin fuga), pero cada género con samples suma y nada se devuelve — techno 66 MB,
// tras pasear house/acid/trance 505 MB. El tope era de 16 BANCOS, calculado en julio con bancos de
// ~25 MB; hoy piano-acoustic decodificado pesa 111 MB y house sola deja 333 MB en caché. Con este
// tamaño de heap las pausas del recolector llegan a cortar el audio.
// Se expulsa por último USO (loadedAt, que el fast-path toca al sonar), y NUNCA un banco que haya
// sonado hace menos de BANCOS_PROTEGIDOS_MS: expulsar uno en uso lo haría caer al sinte (bug de julio).
// Knobs: window.BANCOS_PRESUPUESTO_MB (def 220 escritorio, 110 móvil; 0 = sin presupuesto). Medido: tras 2 min de house solo sonaba rhodes; piano, cuatro bajos, órgano y fm-piano (219 MB) llevaban 116-118 s sin tocar — precargados y nunca usados.
const BANCOS_PROTEGIDOS_MS = 90000;
// LO PRECARGADO QUE NUNCA SONÓ NO SE GANA LOS 90 s (2026-11-17, el usuario: «cuando llevo rato y hago mezclas se
// carga la memoria y el semáforo se pone amarillo o rojo»). Medido con un paseo de mezclas (house + una mezcla cada
// 15 s): la caché llegó a 689 MB con presupuesto de 220 y 46 expulsiones en 4 min. La mezcla precarga la paleta
// entera del segundo género (árabe: 12 bancos) y la canción asigna 2; como `loadedAt` nace en la CARGA, toda la
// tanda quedaba protegida 90 s y el presupuesto no podía tocarla, mientras el tope por número echaba a los de la
// base. Ahora la protección larga es para lo que HA SONADO (lo marca la ruta por la que toca toda nota de banco:
// getCachedBankSampleMap); lo que solo se precargó tiene PRECARGA_SIN_SONAR_PROTEGIDA_MS para que alguien lo
// adopte (el mapa de instrumentos solo adopta bancos ya en caché) y, si nadie lo hace, es lo primero en salir.
const PRECARGA_SIN_SONAR_PROTEGIDA_MS = 20000;
const ultimaVezQueSono = new Map();   // banco → ms de la última nota que tocó de él desde que está en caché
function marcarQueSuena(clave, ahoraMs) {
  ultimaVezQueSono.set(clave, Number(ahoraMs) || 0);
  if (retenidosPorElMando.has(clave)) retenidosPorElMando.set(clave, Number(ahoraMs) || 0);   // tocarlo renueva la retención
}
// LO QUE TIENE UN MANDO EN LA MANO NO SE EXPULSA (2026-11-18, cajas negras del usuario: con un mando conectado, una
// expulsión cada 30 s durante veinte minutos con la caché quieta en 6 bancos). El instrumento del mando no está en
// ningún canal de la canción, así que no contaba como asignado: salía en cuanto la canción llenaba el presupuesto, el
// mando lo volvía a pedir («pedir hasta que esté») y volvía a salir a los 20 s por no haber sonado todavía. Cada vuelta
// es una decodificación y un análisis en el hilo principal. El mando avisa de lo que tiene (al pedirlo y al comprobar
// que está) y eso cuenta como asignado mientras lo renueve; si deja de hacerlo, caduca solo.
const RETENCION_DEL_MANDO_MS = 600000;
const retenidosPorElMando = new Map();
function retenerParaElMando(banco, ahoraMs) {
  if (banco) retenidosPorElMando.set(normalizeRealSamplerBankKey(String(banco)), Number(ahoraMs) || 0);
}
// ¿Lo tiene un mando en la mano AHORA? (lo consultan la cola de precarga y el respiro: quien toca no espera)
function loTieneElMando(banco) {
  return retenidosPorElMando.has(normalizeRealSamplerBankKey(String(banco || "")));
}
function haSonado(clave) {
  return ultimaVezQueSono.has(clave);
}
function expulsar(clave) {
  loadedRealInstrumentBanks.delete(clave);
  ultimaVezQueSono.delete(clave);   // si vuelve a entrar por precarga, vuelve a ser «nunca sonó»
  bancosExpulsados += 1;
}
// El candidato a salir: primero el más viejo de los que nunca sonaron; solo si no hay, el más viejo de los demás.
function elegirElQueSale(candidatos) {
  let elegido = null;
  for (const candidato of candidatos) {
    if (!elegido
      || (candidato.sono !== elegido.sono ? !candidato.sono : candidato.momento < elegido.momento)) elegido = candidato;
  }
  return elegido ? elegido.clave : null;
}
function megasDeBanco(datos) {
  if (!datos) return 0;
  if (Number.isFinite(datos.megas)) return datos.megas;
  const vistos = new Set();
  let bytes = 0;
  for (const zona of datos.sampleMap || []) {
    const buffer = zona && zona.buffer;
    if (!buffer || vistos.has(buffer)) continue;
    vistos.add(buffer);
    bytes += (Number(buffer.length) || 0) * (Number(buffer.numberOfChannels) || 1) * 4;
  }
  datos.megas = bytes / 1048576;
  return datos.megas;
}
function presupuestoEnMegas() {
  const esMovil = typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE;
  return Number.isFinite(Number(window.BANCOS_PRESUPUESTO_MB)) ? Number(window.BANCOS_PRESUPUESTO_MB) : (esMovil ? 110 : 220);
}
function acotarCachePorMegas(bancoRecienCargado, ahoraMs) {
  const presupuesto = presupuestoEnMegas();
  if (!(presupuesto > 0)) return;
  const gestosExentos = hayOrquestaTocandoOEntrando();
  const esGestoExento = (clave) => gestosExentos && esBancoDeGestoCache(clave);
  let total = 0;
  for (const [clave, datos] of loadedRealInstrumentBanks) if (!esGestoExento(clave)) total += megasDeBanco(datos);
  // El reloj entra por PARÁMETRO (2026-09-19): este módulo no toca relojes de pared, y eso es
  // lo que le permite vivir fuera de la fachada (check:motorpuro cuenta POR ARCHIVO). Quien
  // llama pasa el reloj de pared; el intervalo de revisión periódica se queda en el monolito.
  const ahora = Number(ahoraMs);
  // PROTECCIÓN POR ASIGNACIÓN, no solo por marca de uso (sonda 09-16 en house: bass-electric sonaba con
  // 35 disparos y su loadedAt marcaba 44 s — su ruta de disparo no toca la marca). Un banco asignado a
  // cualquier canal del arreglo actual NO se expulsa, suene o no en este instante.
  const asignados = bancosAsignadosAlArreglo(ahora);
  while (total > presupuesto) {
    const candidatos = [];
    for (const [clave, datos] of loadedRealInstrumentBanks) {
      if (clave === bancoRecienCargado || esGestoExento(clave) || asignados.has(clave)) continue;
      const sono = haSonado(clave);
      if (ahora - (Number(datos.loadedAt) || 0) < (sono ? BANCOS_PROTEGIDOS_MS : PRECARGA_SIN_SONAR_PROTEGIDA_MS)) continue;
      candidatos.push({ clave, sono, momento: Number(datos.loadedAt) || 0 });
    }
    const masViejo = elegirElQueSale(candidatos);
    if (!masViejo) break;   // todo lo que queda está sonando: se respeta, aunque se pase del presupuesto
    total -= megasDeBanco(loadedRealInstrumentBanks.get(masViejo));
    expulsar(masViejo);
    console.log(`[Instrument Cache] Expulsado por memoria: ${masViejo} (caché ${Math.round(total)} MB / presupuesto ${presupuesto} MB)`);
  }
}

// Los bancos asignados a algún canal del arreglo actual: suenen o no en este instante, son de esta canción.
// SOLO CANALES CON PISTA (2026-12-23): la poda entre géneros borra la pista pero no su canal, y el canal guardaba su
// instrumento para siempre. En la caja negra del 12-22, techno seguía protegiendo el piano (158 MB), el violín (98) y el
// clarinete que habían quedado de clásica. El banco principal se protege aparte: suena por otra ruta y no deja marca de uso.
// Y cuentan también los del género que está entrando: sin sonar aún, a los 20 s salían justo antes de hacer falta.
function bancosAsignadosAlArreglo(ahoraMs) {
  const asignados = new Set();
  const ahora = Number(ahoraMs);
  for (const [clave, renovadoMs] of retenidosPorElMando) {
    if (Number.isFinite(ahora) && ahora - renovadoMs > RETENCION_DEL_MANDO_MS) retenidosPorElMando.delete(clave);
    else asignados.add(clave);
  }
  try {
    const estado = window.state || {};
    const pistas = new Set(((window.arrangementState && window.arrangementState.tracks) || []).map((pista) => String((pista && pista.id) || "")));
    if (estado.instrumentSamplerBank) asignados.add(normalizeRealSamplerBankKey(String(estado.instrumentSamplerBank)));
    for (const banco of bancosDelQueViene()) asignados.add(banco);
    for (const [idDeCanal, canal] of Object.entries(estado.channels || {})) {
      if (pistas.size && !pistas.has(idDeCanal)) continue;
      if (canal && canal.instrument) asignados.add(normalizeRealSamplerBankKey(String(canal.instrument)));
    }
  } catch (error) { window.RedDeFallos?.avisar(error, "bancos asignados"); }
  return asignados;
}

// EL TOPE POR NÚMERO, CON LA MISMA PROTECCIÓN QUE EL DE MEMORIA (2026-10-04, el usuario en árabe y fusión:
// "con el tiempo se quedaban solo bajo y percusión y alguna nota suelta de flauta", tras media hora
// enredando). Al pasar de MAX_CACHED_INSTRUMENT_BANKS (16 escritorio / 10 móvil) se expulsaba el banco de
// loadedAt más viejo SIN mirar si sonaba —dos copias de ese bucle en sampler-bank-loading.js—, y la marca de
// uso no es fiable (sonda del 09-16: bass-electric con 35 disparos y loadedAt de hace 44 s). Al cambiar
// muchas veces de estilo y cara se cargan más de 16, y cada banco nuevo podía echar uno de la canción que
// suena: esas pistas se quedaban sin su sonido. Ahora nunca un banco asignado al arreglo; si todos lo están,
// se respeta el exceso.
// Knob: window.TOPE_DE_BANCOS_PROTEGE = false (el de antes).
function acotarCachePorCuenta(bancoRecienCargado, ahoraMs, tope) {
  if (contarBancosNoGesto() <= tope) return null;
  const protege = window.TOPE_DE_BANCOS_PROTEGE !== false;
  const ahora = Number(ahoraMs);
  const asignados = protege ? bancosAsignadosAlArreglo(ahora) : new Set();
  const candidatos = [];
  for (const [clave, datos] of loadedRealInstrumentBanks) {
    if (clave === bancoRecienCargado || esBancoDeGestoCache(clave)) continue;
    // Solo lo ASIGNADO al arreglo: proteger además lo tocado en los últimos 90 s (como hace el de megas) dejaba
    // la caché en 30 bancos al arrancar —la precarga los marca a todos de golpe— y la memoria es lo que este
    // tope cuida (09-16: 910 MB y cortes). Lo asignado es la protección fiable; la marca de uso, no.
    if (protege && asignados.has(clave)) continue;
    // Una precarga que aún está en su ventana de adopción cuenta como «sonó»: no sale antes que uno viejo de verdad.
    const sono = haSonado(clave) || ahora - (Number(datos.loadedAt) || 0) < PRECARGA_SIN_SONAR_PROTEGIDA_MS;
    candidatos.push({ clave, sono, momento: Number(datos.loadedAt) || 0 });
  }
  const masViejo = elegirElQueSale(candidatos);
  if (masViejo) expulsar(masViejo);
  return masViejo;
}

function contarBancosNoGesto() {
  let cuenta = 0;
  for (const clave of loadedRealInstrumentBanks.keys()) {
    if (!esBancoDeGestoCache(clave)) cuenta += 1;
  }
  return cuenta;
}

// UNA TOMA POR NOTA Y CAPA MIENTRAS EL BANCO ES DEL GÉNERO INVITADO (2026-12-21, el usuario: «cuando mezclo con órbita
// tengo muchos parones… muchas veces viene de cuando se cargan instrumentos»). Medido con la mezcla órbita + reggae: al
// entrar el segundo género el hilo de audio sube de ~57 a 72-78 % de un núcleo durante 4-5 s, y no es por nada del grafo
// (ni nodos, ni rampas, ni notas): es el navegador decodificando los bancos del invitado en otros núcleos, que le quita
// velocidad al del audio. De los 541 MB decodificados, 328 son de UN banco, la guitarra limpia: 338 archivos para 97
// zonas (nota × capa), porque cada zona trae hasta 4 tomas de la misma nota. Las tomas repetidas son un lujo —que dos
// golpes seguidos del skank no suenen clonados— y son el 71 % del trabajo. Mientras el banco lo pide SOLO el género
// invitado de una mezcla, entra con la primera toma de cada zona: todas las notas y todas las dinámicas, sin estirar nada.
// Cuando deja de ser invitado (se acaba la mezcla o su género pasa a ser la base), la precarga lo completa: las muestras
// ya decodificadas no se vuelven a pedir (la caché por URL de sampler-bank-loading.js).
const BANCOS_QUE_ENTRAN_CON_UNA_TOMA = new Set(["guitar-electric-clean"]);
const ES_TOMA_REPETIDA = /_rr[2-9]\d*\.[a-z0-9]+$/i;   // el mismo criterio del reductor (build-sampler-lite-file-list.js)
function entraConUnaToma(bankKey) {
  if (!BANCOS_QUE_ENTRAN_CON_UNA_TOMA.has(bankKey)) return false;
  const estado = window.state || {};
  const generoInvitado = String(estado.autoComposerSecondaryGenre || "none");
  if (generoInvitado === "none" || !(Number(estado.autoComposerGenreBlend) > 0)) return false;
  const bancosDeLaBase = typeof window.bancosQueNecesitaElGenero === "function"
    ? window.bancosQueNecesitaElGenero(String(estado.autoComposerGenre || "")) : [];
  return !bancosDeLaBase.includes(bankKey);
}
function sinTomasRepetidas(archivos) {
  const primerasTomas = archivos.filter((entrada) => !ES_TOMA_REPETIDA.test(typeof entrada === "object" ? String(entrada?.file || entrada?.url || "") : String(entrada || "")));
  // Un banco cuyos nombres no siguen el patrón _rrN se queda como está: no se recorta a ciegas.
  return primerasTomas.length >= 4 ? primerasTomas : archivos;
}
// DECODIFICAR CON RESPIRO MIENTRAS SUENA (12-22). Al entrar una mezcla, decodificar los bancos del invitado (173 MB en
// 2 s) subía el hilo de audio de 59 a 72 % de un núcleo aunque el trabajo va en OTROS núcleos: de ahí salían los parones
// al mezclar. Medido en frío, dos pasadas: una muestra cada vez y, tras cada una, tres veces lo que tardó sin decodificar,
// deja el hilo en 60-64 % (lo mismo que una mezcla que no carga nada); con respiro ×1 o solo de una en una el pico sigue.
// El precio: esos bancos tardan ~9 s en vez de 2. Por eso solo esperan los que la base NO necesita (el invitado y lo que
// se precarga para después); los instrumentos del género que suena cargan como siempre.
const RESPIRO_POR_TIEMPO_DE_DECODIFICACION = 3;
let turnoDeDecodificacionConRespiro = Promise.resolve();
// EL QUE ENTRA NO ESPERA; LO QUE YA SUENA, SÍ (2026-12-23, el usuario: «al cambiar de género suena mal porque no están
// cargados los instrumentos… y al cargar instrumentos se producen cortes»). Dos agujeros del respiro del 12-22:
//   · el género que está a punto de entrar no es «la base», así que sus instrumentos bajaban con respiro ×3 y llegaban
//     después del cambio. Su cobertura (una muestra por nota: con eso ya suena) va ahora sin esperas.
//   · al entrar, ese género YA es la base y el resto de sus capas se decodificaba de golpe, en pleno empalme. Un banco
//     que ya suena con su cobertura no tiene prisa: sus capas van siempre con respiro.
// `hayPrisa` lo rellena bank-preload.js: si algo urgente hace cola, el que está cargando deja de tomarse respiros.
function puedeEsperarSuTurno(bankKey, esCobertura) {
  const estado = window.state || {};
  if (!estado.playing) return false;
  // La radio renderiza por delante en un contexto offline: ahí no hay hilo de audio en tiempo real que proteger.
  if (typeof OfflineAudioContext === "function" && window.audioCtx instanceof OfflineAudioContext) return false;
  const enCache = loadedRealInstrumentBanks.get(bankKey);
  if (!esCobertura && enCache && enCache.provisional) return true;
  if (esCobertura && bancosDelQueViene().includes(bankKey)) return false;
  // Lo que alguien acaba de elegir en su mando: hay un dedo esperando sobre la tecla, y su cobertura es pequeña.
  if (esCobertura && loTieneElMando(bankKey)) return false;
  const bancosDeLaBase = typeof window.bancosQueNecesitaElGenero === "function"
    ? window.bancosQueNecesitaElGenero(String(estado.autoComposerGenre || "")) : [];
  return !bancosDeLaBase.includes(bankKey);
}
function decodificarEnSuTurnoConRespiro(decodificar) {
  const turno = turnoDeDecodificacionConRespiro.then(async () => {
    const inicioDeLaDecodificacion = performance.now();
    try { return await decodificar(); }
    finally {
      const respiroEnMilisegundos = (performance.now() - inicioDeLaDecodificacion) * RESPIRO_POR_TIEMPO_DE_DECODIFICACION;
      await new Promise((seguir) => setTimeout(seguir, respiroEnMilisegundos));
    }
  });
  turnoDeDecodificacionConRespiro = turno.catch(() => {});
  return turno;
}
// ¿Le faltan tomas que YA le tocarían? (lo lee la precarga para no darlo por entero)
function tomasPendientesDeCompletar(datosDelBanco, bankKey) {
  return Boolean(datosDelBanco && datosDelBanco.tomasRecortadas) && !entraConUnaToma(bankKey);
}

  window.PoliticasDeBanco = {
    tomasDelInvitado: { entraConUnaToma, sinTomasRepetidas, pendienteDeCompletar: tomasPendientesDeCompletar },
    decodificacionConRespiro: { puedeEsperar: puedeEsperarSuTurno, enSuTurno: decodificarEnSuTurnoConRespiro, hayPrisa: () => false },
    bancosExpulsados: () => bancosExpulsados,
    esBancoDeGestoCache: esBancoDeGestoCache,
    BANCOS_PROTEGIDOS_MS: BANCOS_PROTEGIDOS_MS,
    megasDeBanco: megasDeBanco,
    acotarCachePorMegas: acotarCachePorMegas,
    acotarCachePorCuenta: acotarCachePorCuenta,
    marcarQueSuena: marcarQueSuena,
    retenerParaElMando: retenerParaElMando,
    loTieneElMando: loTieneElMando,
    presupuestoEnMegas: presupuestoEnMegas,
    bancosAsignadosAlArreglo: bancosAsignadosAlArreglo,
    haSonado: haSonado,
    contarBancosNoGesto: contarBancosNoGesto,
    registrarCambioDeBancoInstrumento: registrarCambioDeBancoInstrumento,
    bancoInstrumentoCambioReciente: bancoInstrumentoCambioReciente,
  };
})();
