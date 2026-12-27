// Caché y precarga de bancos de instrumento reales. Migradas del monolito app.js (lote 126).
// Orquestan el caché/precarga; NO crean nodos de audio (la carga real la hace
// loadRealInstrumentSamplerBank, que se queda en app.js y aquí se invoca como global en runtime).
// Deps globales (runtime): normalizeRealSamplerBankKey (src/core/normalizers.js),
// INSTRUMENT_REAL_SAMPLER_BANKS (src/config/instruments-real.js), devLog (src/, lote 111),
// loadRealInstrumentSamplerBank (app.js), y los estados top-level de app.js loadedRealInstrumentBanks
// (Map) y _preloadBanksGeneration (let, REASIGNADO) vía el global lexical scope compartido.
(function () {
  "use strict";

  // ¿El banco ya está cargado/cacheado?
  function isBankCached(bankKey) {
    const normalizedKey = normalizeRealSamplerBankKey(bankKey);
    return loadedRealInstrumentBanks.has(normalizedKey);
  }

  // ¿Está el banco ENTERO? Uno provisional (solo cobertura, ver sampler-bank-loading) ya suena
  // —isBankCached dice que sí— pero aún le falta la segunda pasada de la precarga.
  function bancoCompletoEnCache(bankKey) {
    const cacheado = loadedRealInstrumentBanks.get(normalizeRealSamplerBankKey(bankKey));
    // …ni el que entró con una toma por zona como género invitado y ya no lo es (PoliticasDeBanco.tomasDelInvitado).
    return Boolean(cacheado) && !cacheado.provisional && !window.PoliticasDeBanco.tomasDelInvitado.pendienteDeCompletar(cacheado, normalizeRealSamplerBankKey(bankKey));
  }

  // Avanza la generación de precarga (corta tandas de géneros abandonados — "última gana").
  function bumpInstrumentBankPreloadGeneration() {
    _preloadBanksGeneration += 1;
    bancosQueSuenan.clear();   // lo que sonaba era del género que se va
  }

  // CONTADOR de precargas en curso. La precarga es secuencial y asíncrona: entre banco y banco
  // no hay "carga en vuelo" y sin embargo la tanda sigue viva. El motor (Motor.preparar) espera a
  // cero antes de componer: el bootstrap ramifica por isBankCached y una precarga a medias hacía
  // que la misma semilla diera dos canciones (2026-09-16).
  let _precargasActivas = 0;
  function precargasDeBancosActivas() { return _precargasActivas; }
  async function preloadInstrumentBanks(bankKeys, opciones) {
    _precargasActivas += 1;
    try {
      return await preloadInstrumentBanksInterno(bankKeys, opciones);
    } finally {
      _precargasActivas -= 1;
    }
  }

  // UN BANCO A LA VEZ, PARA TODA LA APP (2026-10-14, el primer play). Cada tanda era secuencial, pero
  // tandas había cinco a la vez: la del género, la paleta del solista, la de cada nota que pide un banco
  // frío, el staccato de la trompeta, las articulaciones del bajo. Medido en 4G con
  // scripts/eval/primer-play.js: en reggae se repartían 1,1 MB/s entre ocho bancos y en 40 s no terminó
  // NINGUNO — cero notas con su instrumento. Ahora cada banco pide turno; las primeras pasadas
  // (cobertura, prioridad 0) van antes que el resto de capas (1) vengan de la tanda que vengan, y a
  // igual prioridad, por orden de llegada. Knob: window.PRECARGA_UN_BANCO_A_LA_VEZ = false.
  const esperandoTurno = [];
  let turnoOcupado = false;
  let ordenDeLlegada = 0;
  // EL BANCO QUE YA SUENA, PRIMERO (2026-10-14, el primer play). Por orden de llegada, el piano de los
  // acordes de reggae y el de orquestal llegaban los ÚLTIMOS: la paleta del solista y los bancos de gesto
  // (violin-trem) pedían turno antes, y nadie los tocaba aún, mientras el piano sonaba con el sinte
  // sustituto cada compás. Una nota que pide un banco frío lo marca (trigger-one-shot) y ese banco pasa
  // delante de los de su misma pasada: su cobertura antes que cualquier otra cobertura, y su resto de
  // capas antes que el resto de capas de otros. Knob: window.PRECARGA_BANCO_QUE_SUENA_PRIMERO = false.
  // Entre dos que suenan, primero el que más notas está tocando con el sustituto (2026-10-15): en orquestal
  // las cuerdas (2 notas sustitutas, 13,7 MB de cobertura) llegaron antes y el piano (68 notas) esperó 12 s.
  const bancosQueSuenan = new Map();   // banco → notas que lo pidieron sin tenerlo
  function marcarBancoQueSuena(bankKey) {
    const clave = normalizeRealSamplerBankKey(bankKey || "none");
    if (clave && clave !== "none") bancosQueSuenan.set(clave, (bancosQueSuenan.get(clave) || 0) + 1);
  }
  // LO QUE TOCA, PRIMERO (2026-10-22, primer play de rock en 4G: el bajo pedía turno a los 16 s y sonaba el sub
  // sintético hasta los 20; en powerpop la guitarra rítmica, la última, a los 31). Cada tanda pide sus bancos de uno en
  // uno, así que en la cola solo está la cabeza de cada una: al acabar la guitarra, la tanda del acompañamiento (piano +
  // órgano, accomp-reroll) ya tenía el piano esperando y el bajo de la tanda del género aún no había pedido turno —
  // 6,9 MB de piano Iowa delante—. Y el sinte de diseño con el que suenan el bajo y la guitarra mientras no llega su
  // banco no se marca como sustituto, así que nadie los adelantaba. Ahora, en cada pasada: primero el bajo de la cara y
  // los bancos que ya suenan; después los de las pistas del arreglo vivo; al final lo que alguien pidió por si acaso.
  // Knob: PRECARGA_LO_QUE_TOCA_PRIMERO = false.
  function bancosQueTocanAhora(generoPedido) {
    if (window.PRECARGA_LO_QUE_TOCA_PRIMERO === false || typeof getGenreTrackInstrument !== "function") return null;
    const genero = String(generoPedido || (window.state || {}).autoComposerGenre || "");
    const bancoDe = (pista) => {
      const banco = getGenreTrackInstrument(genero, pista);
      return banco ? normalizeRealSamplerBankKey(banco) : "";
    };
    const pistas = (typeof arrangementState !== "undefined" && arrangementState && Array.isArray(arrangementState.tracks))
      ? arrangementState.tracks.map((pista) => String((pista && pista.id) || "")).filter(Boolean) : [];
    // …y los del género que está a punto de entrar (12-23): su bajo y sus pistas hacían cola detrás de toda la paleta.
    const generoQueViene = window.GenreTransition?.generoQueViene?.() || "";
    const deLaEntrada = generoQueViene && (!generoPedido || generoPedido === generoQueViene)
      ? window.GenreTransition.bancosDeLaEntrada(generoQueViene) : [];
    return { bajo: bancoDe("bass"), dePistas: new Set([...pistas.map(bancoDe).filter(Boolean), ...deLaEntrada]) };
  }
  function rangoEnLaCola(fila, queToca) {
    const suena = window.PRECARGA_BANCO_QUE_SUENA_PRIMERO !== false && bancosQueSuenan.has(fila.banco);
    const delante = suena || Boolean(queToca && queToca.bajo === fila.banco) ? 2 : (queToca && queToca.dePistas.has(fila.banco) ? 1 : 0);
    return fila.prioridad * 3 - delante;
  }
  function repartirTurno() {
    if (turnoOcupado || !esperandoTurno.length) return;
    const notasQueLoPiden = (fila) => (window.PRECARGA_BANCO_QUE_SUENA_PRIMERO !== false && bancosQueSuenan.get(fila.banco)) || 0;
    const queToca = bancosQueTocanAhora();
    esperandoTurno.sort((filaA, filaB) => rangoEnLaCola(filaA, queToca) - rangoEnLaCola(filaB, queToca)
      || notasQueLoPiden(filaB) - notasQueLoPiden(filaA) || filaA.orden - filaB.orden);
    const siguiente = esperandoTurno.shift();
    turnoOcupado = true;
    let soltado = false;
    siguiente.entregar(() => {
      if (soltado) return;
      soltado = true;
      turnoOcupado = false;
      repartirTurno();
    });
  }
  // Un banco que se toma respiros entre muestra y muestra ocupa el turno varios segundos: si detrás espera la cobertura de
  // algo que suena o que va a entrar, acelera (lo consulta sampler-bank-loading en cada muestra).
  // Se engancha al pedir turno, no al cargar: este archivo va ANTES que politicas-de-banco-de-sampler.js en index.html.
  function engancharLaPrisa() {
    const respiro = window.PoliticasDeBanco?.decodificacionConRespiro;
    if (respiro) respiro.hayPrisa = () => esperandoTurno.some((fila) => fila.prioridad === 0 && !respiro.puedeEsperar(fila.banco, true));
  }
  function pedirTurnoDeBanco(prioridad, banco) {
    engancharLaPrisa();
    if (window.PRECARGA_UN_BANCO_A_LA_VEZ === false) return Promise.resolve(() => {});
    // EL SONIDO QUE ELIGE EL MANDO NO HACE COLA (2026-12-25, el usuario: «el teclado del mando no carga bien alguno de
    // los instrumentos, como el arpa o la guitarra»). El turno no se interrumpe: quien cambiaba de sonido en el móvil
    // esperaba a que el banco anterior bajase ENTERO (la guitarra, 93 MB) antes de empezar el suyo. Medido en la web:
    // órgano y vibráfono a los 18-19 s, y más de 25 s detrás de la guitarra; mientras, la tecla sonaba con el
    // instrumento de la canción. Su cobertura (una muestra por nota) baja ya, a la vez que lo que tenga el turno; el
    // resto de sus capas sí espera, que para entonces ya suena.
    if (prioridad === 0 && window.PoliticasDeBanco?.loTieneElMando?.(banco)) return Promise.resolve(() => {});
    return new Promise((entregar) => {
      esperandoTurno.push({ prioridad, banco, orden: ordenDeLlegada++, entregar });
      repartirTurno();
    });
  }
  // `yaNoHaceFalta` se consulta AL RECIBIR el turno: en la espera otra tanda pudo dejar el banco listo, o
  // el género cambió (generación de precarga). La MISMA petición (generación, banco, pasada) ya en cola se
  // comparte: la nota que suena con un banco frío vuelve a pedirlo cada 1,5 s, y sin esto se apilaban
  // cien tandas esperando turno para descubrir, una a una, que el banco ya estaba.
  const peticionesEnCola = new Map();
  function cargarConTurno(bankKey, prioridad, opcionesDeCarga, yaNoHaceFalta) {
    const clave = `${_preloadBanksGeneration}|${bankKey}|${prioridad}`;
    if (!peticionesEnCola.has(clave)) {
      peticionesEnCola.set(clave, cargarConTurnoSinCompartir(bankKey, prioridad, opcionesDeCarga, yaNoHaceFalta)
        .finally(() => peticionesEnCola.delete(clave)));
    }
    return peticionesEnCola.get(clave);
  }
  async function cargarConTurnoSinCompartir(bankKey, prioridad, opcionesDeCarga, yaNoHaceFalta) {
    const soltarTurno = await pedirTurnoDeBanco(prioridad, bankKey);
    try {
      if (yaNoHaceFalta()) return;
      const spec = INSTRUMENT_REAL_SAMPLER_BANKS[bankKey];
      // Cargar sin cambiar el preset activo
      if (spec) await loadRealInstrumentSamplerBank(bankKey, spec, false, false, opcionesDeCarga);
      // El banco principal se activó con su cobertura (esperarCoberturaConTurno): ya entero, se reactiva
      // desde la caché para que el panel y el mapa global tengan todas sus capas.
      if (spec && !opcionesDeCarga.soloCobertura && window.__instrumentSampleMapBank === bankKey && bancoCompletoEnCache(bankKey)) {
        await loadRealInstrumentSamplerBank(bankKey, spec, false, true);
      }
    } finally {
      soltarTurno();
    }
  }

  // El banco PRINCIPAL (loadInstrumentSamplerBank) espera aquí su cobertura, marcado como banco que suena, y
  // deja el resto de capas encolado sin esperarlo. Sin cola (knob) o con el banco ya usable, vuelve enseguida.
  async function esperarCoberturaConTurno(bankKey) {
    const clave = normalizeRealSamplerBankKey(bankKey || "none");
    if (!clave || clave === "none" || !INSTRUMENT_REAL_SAMPLER_BANKS[clave]) return;
    if (bancoCompletoEnCache(clave)) return;
    if (typeof window.honestModeBlocksRealSamples === "function" && window.honestModeBlocksRealSamples()) return;
    marcarBancoQueSuena(clave);
    preloadInstrumentBanks([clave]).catch((error) => window.RedDeFallos?.avisar(error, 'encolar el banco principal'));
    if (isBankCached(clave)) return;
    const miGeneracion = _preloadBanksGeneration;
    try {
      await cargarConTurno(clave, 0, { soloCobertura: true },
        () => miGeneracion !== _preloadBanksGeneration || isBankCached(clave));
    } catch (error) { window.RedDeFallos?.avisar(error, 'cobertura del banco principal (la carga directa lo intenta entero)'); }
  }

  // LA PALETA «POR SI ACASO» NO ECHA A NADIE (2026-11-17, el usuario: «que no se atasque a la primera»; «cuando
  // llevo rato se carga la memoria y el semáforo se pone amarillo o rojo»). Al fijar un género se pide TODO lo que
  // podría usar, para que no nazca mudo: tres tandas (la del relevo, la paleta caliente y la del reparto). Fusión
  // pide 21 bancos y la canción toca 2-4; en la caché caben 16 bancos o 220 MB. Medido: 43 cargas y 26 expulsiones
  // en 80 s, la memoria de JS a 1 GB, y un círculo: la carga da cortes, el vigía y el gobernador reaplican el
  // género para aligerar, y reaplicarlo vuelve a pedir los 21. En la caja negra del usuario, los avisos del
  // semáforo caían justo ahí (fusión, 15 precargas en vuelo).
  // Ahora, en esas tandas (`porSiAcaso`): lo que HACE FALTA entra siempre —lo asignado a una pista, lo que el mapa
  // del género da a las pistas del arreglo, el bajo, lo que una nota ya pidió y el primero de la lista (el
  // solista)—; el resto entra mientras QUEPA sin expulsar. No ocupa sitio lo precargado para OTRO género que
  // nunca sonó ni está asignado: eso es lo que sale. Para que la cola de una paleta grande también llegue a
  // sonar, cada canción deja entrar a UNO de los que no cabían, por turno (la caché suelta al más viejo sin sonar).
  // Las demás precargas (un instrumento concreto que va a tocar) no pasan por aquí.
  const MEGAS_ESTIMADOS_POR_BANCO = 30;   // medido en fusión y árabe: 5-93 MB, media ~25
  // Lo que pesó cada banco la última vez que estuvo entero en la caché: con la estimación a ciegas entraban el
  // piano (111 MB) y la guitarra (93) como si pesaran 30, y el presupuesto echaba después a otros recién cargados.
  const megasQuePesaba = new Map();
  const precargadoParaElGenero = new Map();   // banco → género para el que se precargó por si acaso
  let cancionDeLaUltimaRotacion = "";
  function losQueCaben(bancos, opciones) {
    const politica = window.PoliticasDeBanco;
    if (!opciones || opciones.porSiAcaso !== true || !politica || typeof politica.haSonado !== "function") return bancos;
    const estado = window.state || {};
    const genero = String(opciones.genero || estado.autoComposerGenre || "");
    const asignados = politica.bancosAsignadosAlArreglo();
    const queToca = bancosQueTocanAhora(genero);
    const haceFalta = (banco, indice) => indice === 0 || asignados.has(banco) || bancosQueSuenan.has(banco)
      || Boolean(queToca && (queToca.bajo === banco || queToca.dePistas.has(banco)));
    // Un banco a medias (solo cobertura) acabará pesando lo que pesó entero, no lo que pesa ahora.
    const megasPrevistos = (banco) => {
      const enCache = loadedRealInstrumentBanks.get(banco);
      if (enCache && !enCache.provisional) return politica.megasDeBanco(enCache);
      return megasQuePesaba.has(banco) ? megasQuePesaba.get(banco) : MEGAS_ESTIMADOS_POR_BANCO;
    };
    let megasOcupados = 0;
    let bancosOcupados = 0;
    const ocupan = new Set();
    for (const [clave, datos] of loadedRealInstrumentBanks) {
      if (politica.esBancoDeGestoCache(clave)) continue;
      const deOtroGenero = precargadoParaElGenero.has(clave) && precargadoParaElGenero.get(clave) !== genero;
      if (deOtroGenero && !politica.haSonado(clave) && !asignados.has(clave)) continue;
      if (!datos.provisional) megasQuePesaba.set(clave, politica.megasDeBanco(datos));
      ocupan.add(clave);
      megasOcupados += megasPrevistos(clave);
      bancosOcupados += 1;
    }
    const presupuesto = politica.presupuestoEnMegas();
    const tope = typeof MAX_CACHED_INSTRUMENT_BANKS !== "undefined" ? MAX_CACHED_INSTRUMENT_BANKS : 16;
    const admitidos = new Set();
    const admitir = (banco) => {
      admitidos.add(banco);
      precargadoParaElGenero.set(banco, genero);
      if (ocupan.has(banco) || politica.esBancoDeGestoCache(banco)) return;
      ocupan.add(banco);
      megasOcupados += megasPrevistos(banco);
      bancosOcupados += 1;
    };
    const cabe = (banco) => ocupan.has(banco) || politica.esBancoDeGestoCache(banco)
      || (bancosOcupados < tope && (!(presupuesto > 0) || megasOcupados + megasPrevistos(banco) <= presupuesto));
    const porSiAcaso = [];
    bancos.forEach((banco, indice) => { if (haceFalta(banco, indice)) admitir(banco); else porSiAcaso.push(banco); });
    const sinSitio = [];
    for (const banco of porSiAcaso) { if (cabe(banco)) admitir(banco); else sinSitio.push(banco); }
    const cancion = genero + "#" + (Number(estado.autoComposerSongCounter) || 0);
    if (sinSitio.length && cancion !== cancionDeLaUltimaRotacion) {
      cancionDeLaUltimaRotacion = cancion;
      admitir(sinSitio[(Number(estado.autoComposerSongCounter) || 0) % sinSitio.length]);
    }
    return bancos.filter((banco) => admitidos.has(banco));
  }

  // Precarga secuencial de bancos no cacheados, cancelable si avanza la generación.
  async function preloadInstrumentBanksInterno(bankKeys, opciones) {
    // MODO MÓVIL HONESTO — HÍBRIDO: synth-only solo en electrónicos. Cortamos la precarga
    // cuando la barrera bloquearía igual (no lanzar N throws+warns); en bandas/acústicos la
    // precarga de bancos reales sigue permitida.
    if (typeof window.honestModeBlocksRealSamples === "function" && window.honestModeBlocksRealSamples()) return;
    const uniqueBanks = losQueCaben([...new Set(bankKeys.map(normalizeRealSamplerBankKey))].filter((key) => key && key !== "none"), opciones);
    const banksToLoad = uniqueBanks.filter(key => !bancoCompletoEnCache(key) && key !== "none");
    // PRIORIDAD DE CARGA (07-25): la carga es SECUENCIAL (abajo). r233 cargaba el BAJO primero (arabic tenía
    // el upright-bass en posición ~9 de 10 → synth hasta cargar los 8 anteriores). PERO poner el bajo ANTES
    // que TODO retrasaba el LEAD → en flamenco (guitar-flamenca, banco DENSO de 144 samples, la ESTRELLA) la
    // guitarra sonaba ESTIRADA ("MUY estirado", sin cuerpo/disonante) mientras cargaba tras el bajo. Cura:
    // priorizar el BAJO **y** el banco PRIMARIO del pool (banksToLoad[0] = casi siempre el lead) → ambos
    // cargan ASAP; los pads/color/2ª voz toleran el retardo. Arreglado árabe (bajo no-último) sin sacrificar
    // el lead.
    if (banksToLoad.length > 2) {
      const bancoPrimario = banksToLoad[0];   // el lead del pool, ANTES de ordenar
      const esPrioritario = (k) => (/(bass|upright|contrabaj|808)/.test(String(k)) || k === bancoPrimario) ? 0 : 1;
      banksToLoad.sort((a, b) => esPrioritario(a) - esPrioritario(b));
    }

    if (banksToLoad.length === 0) {
      devLog("InstrumentCache", " Todos los bancos ya están cacheados");
      return;
    }

    // ÚLTIMA GANA por GÉNERO: si la generación avanza (cambio de género), las tandas
    // del género abandonado se cortan en el siguiente banco — sin esto seguían
    // descargando+decodificando WAVs en paralelo con el género nuevo ("se amontona").
    const miGeneracion = _preloadBanksGeneration;

    console.log(`[Instrument Cache] Precargando ${banksToLoad.length} bancos: ${banksToLoad.join(", ")}`);

    // DOS PASADAS (2026-10-14, el primer play): primero una muestra por nota de CADA banco de la tanda
    // —todos quedan usables, provisionales— y después el resto de capas. En una sola pasada el último
    // banco de la cola esperaba a que los anteriores bajasen ENTEROS: en 4G, el piano de reggae no
    // llegó en 90 s y la guitarra del skank, a los 88. Knob: window.CARGA_POR_COBERTURA = false.
    if (window.CARGA_POR_COBERTURA !== false) {
      for (const bankKey of banksToLoad) {
        if (miGeneracion !== _preloadBanksGeneration) return;
        if (isBankCached(bankKey)) continue;
        try {
          await cargarConTurno(bankKey, 0, { soloCobertura: true },
            () => miGeneracion !== _preloadBanksGeneration || isBankCached(bankKey));
        } catch (err) {
          console.warn(`[Instrument Cache] Error en la cobertura de ${bankKey}:`, err.message);
        }
      }
    }

    // Cargar bancos secuencialmente para evitar saturar la red
    for (const bankKey of banksToLoad) {
      if (miGeneracion !== _preloadBanksGeneration) {
        console.log(`[Instrument Cache] Precarga cancelada (nueva tanda en curso): quedaban ${banksToLoad.length - banksToLoad.indexOf(bankKey)} bancos`);
        return;
      }
      if (bancoCompletoEnCache(bankKey)) continue;
      try {
        await cargarConTurno(bankKey, 1, {},
          () => miGeneracion !== _preloadBanksGeneration || bancoCompletoEnCache(bankKey));
      } catch (err) {
        console.warn(`[Instrument Cache] Error cargando ${bankKey}:`, err.message);
      }
    }
  }

  window.isBankCached = isBankCached;
  window.bumpInstrumentBankPreloadGeneration = bumpInstrumentBankPreloadGeneration;
  window.preloadInstrumentBanks = preloadInstrumentBanks;
  window.precargasDeBancosActivas = precargasDeBancosActivas;
  window.marcarBancoQueSuena = marcarBancoQueSuena;
  window.esperarCoberturaConTurno = esperarCoberturaConTurno;
})();
