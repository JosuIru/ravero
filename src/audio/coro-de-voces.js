/**
 * CORO DE VOCES — un grupo de gente cantando encima de cualquier género, con su interruptor (2026-12-07)
 * ============================================================================
 * El usuario: «¿cómo verías un género de voces, coros o algo así para mezclar con los otros géneros y así añadirles
 * voz? ¿O cómo lo harías para añadirlas de tal forma que no afecten y se pueda prescindir totalmente de ellas si no
 * las quiero usar?» → «interruptor para género de voces». No ocupa el hueco del segundo género: es una capa aparte
 * que se enciende y se apaga, y vale también sobre una mezcla de dos géneros.
 *
 * Las pruebas de voz anteriores (voz por formantes, voz invitada) no le gustaron: eran síntesis. Esto son GRABACIONES:
 * unas treinta personas cantando una vocal tenida, hombres y mujeres a la octava (banco `coro`, Freesound CC0;
 * scripts/ingest/coro/montar-banco-coro.py las lleva a seis notas por vocal conservando los formantes).
 *
 *   · QUÉ CANTA: el acorde que la base tiene ESCRITO en ese medio compás: las notas que más suenan en sus pistas de
 *     armonía (si callan, la tríada de la escala viva sobre el bajo). No trae armonía propia: por
 *     eso vale para cualquier género sin tocarlo. Cambia de acorde con la base (se mira al empezar el compás y a
 *     la mitad) y respira cuando a la grabación se le acaba el aire.
 *   · LA MELODÍA (12-08): en las secciones fuertes el grupo corea, a una voz, las notas largas de la solista
 *     (de una negra en adelante); el acorde sigue por debajo, más bajo y con la vocal cerrada.
 *   · CUÁNDO Y CÓMO, SEGÚN LA FAMILIA DEL GÉNERO (12-11, tabla MANERAS_POR_FAMILIA): en una banda, el acorde entero
 *     con la vocal abierta en el pico y el final, y dos voces con la vocal cerrada en la segunda mitad de cada frase
 *     de ocho compases; en el club canta en el BREAK (el «aah» largo) y calla en el groove; en reggae entra a
 *     contratiempo; en gospel y soul es protagonista; en los duros, un coro grave solo en el break y la subida.
 *     Cada canción elige sus dos vocales, si corea o contesta y si grita (sembrado: la misma canción, lo mismo).
 *   · CONTESTA (12-11): cuando la solista acaba una frase y deja hueco, el grupo responde con notas del acorde.
 *   · CRECE (12-11): en la subida entra bajo y sube compás a compás; cada pico va un poco más fuerte que el anterior,
 *     y desde el segundo el acorde gana una cuarta voz y, en las canciones que gritan, un «¡hup!» antes del compás.
 *   · QUE NO AFECTE: apagado, `disparar` vuelve en la primera línea y el banco ni se pide. Encendido, no escribe en
 *     ninguna pista ni en el estado de la canción, tira de SU dado sembrado (no gasta el azar compartido: la base
 *     compone nota por nota lo mismo con coro que sin él) y sale por su propia cadena al bus de música.
 *
 * Interruptor: la casilla «Voces» junto a «Mezclar con» (src/ui/interruptor-de-voces.js; se recuerda entre sesiones),
 * o CoroDeVoces.encender(true). Este archivo no toca la página ni el almacenamiento: es motor.
 * Diagnóstico: CoroDeVoces.estado(). Namespace único: window.CoroDeVoces.
 */
(function () {
  'use strict';

  const BANCO = 'coro';
  // Ranuras del banco: vocal × 12 + clase de nota; solo hay grabación en las clases pares (do, re, mi, fa#, sol#,
  // la#) y el semitono que falta se afina aquí (±100 cents sobre un grupo de gente no se oye como cambio de timbre).
  const RANURA_DE_LA_VOCAL = { aah: 36, ooh: 48, oh: 60, mmm: 72, eh: 84, uh: 96 };
  const VOCALES_ABIERTAS = ['aah', 'oh', 'eh'];
  const VOCALES_CERRADAS = ['ooh', 'mmm', 'uh'];
  const VOCALES_GRAVES = ['mmm', 'ooh'];
  // Golpes sin nota del mismo grupo (12-11): cinco «¡hup!» y una ovación corta.
  const RANURAS_DEL_GRITO = [108, 109, 110, 111, 112];
  const RANURA_DE_LA_OVACION = 113;
  const NIVEL_DE_LOS_GRITOS = 0.5;

  // ══ CADA FAMILIA CANTA A SU MANERA (2026-12-11) ═════════════════════════════════════════════════════════════════
  // El coro hacía lo mismo en todo: callar en intro y break, suave en la estrofa, fuerte en el pico. Un coro de club
  // canta justo al revés (el «aah» largo es del break, y el groove va limpio), uno de reggae entra a contratiempo, el
  // de gospel es protagonista y en los duros, si hay voces, son un zumbido grave bajo el break. Las MANERAS:
  //   voces: cuántas del acorde · vocal: 'fuerte' (abierta) o 'suave' (cerrada) · entrada: cómo ataca
  //   soloSegundaMitad: contesta en los compases 4-7 de cada ocho · melodia: corea o contesta a la solista
  //   contratiempo: entra fuera del pulso y suelta antes de la mitad · crece: sube compás a compás
  const MANERAS = Object.freeze({
    contesta: { voces: 2, vocal: 'suave', entrada: 'suave', soloSegundaMitad: true },
    crece: { voces: 2, vocal: 'suave', entrada: 'suave', crece: true },
    colchon: { voces: 3, vocal: 'suave', entrada: 'lenta' },   // el colchón del break no ataca: aparece
    lleno: { voces: 3, vocal: 'fuerte', entrada: 'suave' },
    // Media frase sí y media no: medido en reggae, a contratiempo en todos los compases del groove era un tic más
    // encima de guitarra, Hammond y órgano (la queja de «siempre la misma base»).
    contratiempo: { voces: 2, vocal: 'suave', entrada: 'fuerte', contratiempo: true, soloSegundaMitad: true },
    fuerte: { voces: 3, vocal: 'fuerte', entrada: 'fuerte', melodia: true },
  });
  // Sección (intro, build, groove, peak, break, final, outro) → manera. La que no está, calla.
  // `quintasAlAire` (12-14): sin tercera. La base de techno y de los duros toca nota y quinta, hueca; el coro le
  // ponía la tercera de la escala (medido en techno: 13 de 76 voces eran esa tercera que la base no toca).
  // `reverb`: cuánta sala lleva el coro (por defecto ENVIO_A_LA_REVERB): un coro de club o de ambient está lejos, en
  // una nave; el de una banda de punk está en el local, pegado al micro.
  const MANERAS_POR_FAMILIA = Object.freeze({
    banda: { secciones: { groove: 'contesta', build: 'crece', peak: 'fuerte', final: 'fuerte' }, gritan: 0.35 },
    fiesta: { secciones: { groove: 'contesta', build: 'crece', peak: 'fuerte', final: 'fuerte' }, gritan: 0.7, reverb: 0.25 },
    club: { secciones: { break: 'colchon', build: 'crece', peak: 'fuerte', final: 'fuerte' }, reverb: 0.6 },
    hipnotico: { secciones: { break: 'colchon', build: 'crece' }, reverb: 0.6, quintasAlAire: true },
    duros: { secciones: { break: 'colchon', build: 'crece' }, grave: true, reverb: 0.6, quintasAlAire: true },
    // DARK, EL CORO QUE SE DESCUELGA (2026-12-12, «que dé más miedo, más oscura, tétrica, angustiosa»): un lamento. El
    // grupo entra con la vocal cerrada y cada voz va cayendo de tono a su ritmo mientras aguanta (entre medio semitono y
    // tono y medio): lo que empieza afinado acaba en un racimo que gime. Lejos, con mucha sala; también bajo el pico.
    tetrico: { secciones: { break: 'colchon' }, reverb: 0.75, seDescuelga: true },   // 12-13 (director-de-dark.js): solo en el break, y en los bloques que le tocan
    // Urbano +3,5 dB (12-14): el coro suena igual de fuerte en todo, pero la mezcla no. Medido donde canta: rock, house,
    // gospel, punk, ambient y techno entre −14 y −15 dB; trap a −10, cinco más fuerte, y el coro quedaba enterrado.
    urbano: { secciones: { groove: 'contesta', build: 'crece', peak: 'colchon', final: 'colchon' }, grave: true, nivel: 1.5 },
    reggae: { secciones: { groove: 'contratiempo', build: 'contratiempo', peak: 'fuerte', final: 'fuerte' }, gritan: 0.5 },
    gospel: { secciones: { groove: 'lleno', build: 'crece', break: 'colchon', peak: 'fuerte', final: 'fuerte' }, nivel: 1.15, oficio: 'las dos', gritan: 0.3 },
    ambiente: { secciones: { groove: 'colchon', build: 'colchon', break: 'colchon', peak: 'colchon', final: 'colchon' }, nivel: 0.9, reverb: 0.7 },
  });
  const FAMILIA_DEL_GENERO = [
    ['tetrico', /^dark$/],
    ['duros', /^(hardtechno|gabber|hardcore|industrial|metal|dubstep|palimpsesto-hard)$/],
    ['urbano', /^(trap|drill|hiphop)$/],
    ['hipnotico', /^(techno|minimal|acid|techhouse|psytrance|goa|palimpsesto)$/],
    ['club', /^(house|deephouse|trance|edm|synthwave|drumandbass|jungle|breakbeat)$/],
    ['reggae', /^(reggae|ska|raggamuffin|asiandub)$/],
    ['gospel', /^(gospel|soul|rnb|funk|disco)$/],
    ['ambiente', /^(ambient|newage|ingravidez|sueno|chillout|cinematic|orchestral|classical|orbita|lofi)$/],
    ['fiesta', /^(punk|balkan|balkanbeats|celtic|gypsyswing|funkrock)$/],
  ];
  const SECCION_CANONICA = [
    ['peak', /^(chorus|peak|drop|hook|climax)/], ['final', /^final/], ['build', /^(build|rise|pre)/],
    ['break', /^(break|bridge|puente)/], ['intro', /^(intro|alap)/], ['outro', /^(outro|ending|silence)/],
  ];
  const OFICIOS_EN_EL_PICO = ['corea', 'contesta', 'las dos'];
  const EMPUJE_DE_CADA_PICO = [0.85, 1, 1.1];   // el primero se guarda algo; el tercero y los siguientes, arriba
  const FRECUENCIA_DE_LA_TAPA = { grave: 1000, abierta: 18000 };
  // En techno y los duros el bajo no vive en `bass` sino en `bass_synth` y `bass_mid` (12-11, medido en techno: con
  // solo `bass`, que iba vacía, el coro no veía bajo y montaba su acorde sobre la tónica: 15 de 38 voces fuera).
  const PISTAS_DEL_BAJO = ['bass', 'bass_synth', 'bass_mid'];
  const PISTAS_DE_ARMONIA = ['chords', 'pad', 'keys', 'piano', 'organ', 'strings', 'guitar_rhythm', 'synth_stab', 'instrument', 'arp'];
  // Nivel de cada voz. Las grabaciones están a −21 dBFS de RMS. Medido en house (dos renders, con y sin coro, que
  // salieron con la base idéntica muestra a muestra: la resta era el coro solo): con 0,3 las dos voces suaves
  // quedaban 16 dB bajo la mezcla (no se notaban) y el acorde entero a 0,5, unos 6 dB por debajo. Con 0,75 el RMS
  // de toda la mezcla BAJABA medio dB: el coro empujaba al compresor del bus. Se queda en medio: suaves a ~12 dB
  // bajo la mezcla (se oye que hay gente al fondo) y el acorde entero a ~5. El oído del usuario tiene la última palabra.
  const NIVEL_FUERTE = 0.55;
  const NIVEL_SUAVE = 0.5;
  // La melodía coreada es UNA voz (un grupo entero a la octava): por encima del colchón, unos 6 dB bajo la mezcla.
  const NIVEL_DE_LA_MELODIA = 0.7;
  const ENVIO_A_LA_REVERB = 0.4;
  const LARGO_DE_LA_HISTORIA = 600;   // lo último que cantó, para medirlo contra la base (lector coro-con-la-base)
  // El grupo tarda medio segundo en entrar del todo; en las secciones fuertes se entra con la nota ya abierta.
  const ENTRADA_EN_LA_MUESTRA = { fuerte: 0.22, suave: 0.06, lenta: 0.06 };
  const SEGUNDOS_DE_ATAQUE = { fuerte: 0.05, suave: 0.14, lenta: 0.6 };
  const CONSTANTE_DE_SUELTA = 0.11;   // la voz que se va cae en ~0,4 s mientras entra la siguiente: ligado
  const PANORAMA_DE_LAS_VOCES = [0, -0.5, 0.5, 0.25];

  let encendido = false;
  const alCambiar = [];   // la casilla de la página (src/ui/interruptor-de-voces.js) se entera por aquí
  let cadena = null;
  let sonando = null;   // el acorde tenido: { clave, voces: [{ ganancia, nivel }], seAcabaEn }
  let melodia = null;   // lo que el grupo canta a una voz (corear o contestar): { voces: [{ ganancia }], hasta }
  let compasQueCanta = null;   // lo decidido al empezar el compás: { manera, familia, plan | calla, bancoCargado, hayMelodia }
  let planGuardado = { clave: null, plan: null };
  let recorrido = { cancion: null, seccion: null, compasesEnLaSeccion: 0, picosVistos: 0 };   // por dónde va la canción
  const diagnostico = { ataques: 0, notasCoreadas: 0, respuestas: 0, gritos: 0, ultimoMotivoDeSilencio: null, acorde: null, vocal: null, deDondeLaRaiz: null, pistaQueCorea: null, familia: null, manera: null, empuje: 1, historia: [] };

  function normalizar(texto) { return String(texto || '').toLowerCase(); }
  function estadoVivo() { return window.state || {}; }
  function claseDeNota(nota) { return ((Math.round(Number(nota)) % 12) + 12) % 12; }

  function familiaDe(genero) {
    const encontrada = FAMILIA_DEL_GENERO.find(([, generos]) => generos.test(genero));
    return encontrada ? encontrada[0] : 'banda';
  }

  /**
   * El género cuya familia decide cómo canta el coro. Con dos géneros mezclados manda el que pesa más: pasada la
   * mitad del deslizador «Mezcla», el segundo (un house mezclado al 70 % con reggae lleva el coro del reggae).
   */
  function generoQueManda(estado) {
    const segundo = normalizar(estado.autoComposerSecondaryGenre);
    const mezcla = Number(estado.autoComposerGenreBlend) || 0;
    return segundo && segundo !== 'none' && mezcla > 0.5 ? segundo : normalizar(estado.autoComposerGenre);
  }

  function claveDeLaCancion(estado) {
    return `${normalizar(estado.autoComposerGenre)}:${Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0))}`;
  }

  /**
   * Lo que esta canción decide de una vez: { familia, fuerte, suave (sus dos vocales), oficio (en el pico: corea a la
   * solista, le contesta o las dos), grita }. Dado propio y sembrado: no gasta el azar de la base.
   */
  function planDeLaCancion() {
    const estado = estadoVivo();
    const genero = normalizar(estado.autoComposerGenre);
    const elQueManda = generoQueManda(estado);
    const clave = `${claveDeLaCancion(estado)}:${elQueManda}`;
    if (planGuardado.clave === clave) return planGuardado.plan;
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const dado = window.Semillas && typeof window.Semillas.azar === 'function' ? window.Semillas.azar(genero, cancion, 'coro-de-voces') : () => 0;
    const unaDe = (lista) => lista[Math.floor(dado() * lista.length)] || lista[0];
    const familia = familiaDe(elQueManda);
    const manerasDeLaFamilia = MANERAS_POR_FAMILIA[familia];
    const plan = {
      familia,
      fuerte: unaDe(VOCALES_ABIERTAS),
      suave: unaDe(manerasDeLaFamilia.grave ? VOCALES_GRAVES : VOCALES_CERRADAS),
      oficio: manerasDeLaFamilia.oficio || unaDe(OFICIOS_EN_EL_PICO),
      // Las sílabas del estribillo coreado: no la misma vocal en todas las notas («oh-oh-eh-oh»), que así suena a
      // gente cantando algo y no a un órgano. Cuatro por canción, y la primera es la vocal fuerte.
      silabas: [0, 1, 2, 3].map(() => unaDe(VOCALES_ABIERTAS)),
      grita: dado() < (manerasDeLaFamilia.gritan || 0),
    };
    plan.silabas[0] = plan.fuerte;
    planGuardado = { clave, plan };
    return plan;
  }

  // Como el arpa de boca y el taller: la precarga es «la última gana», así que se vuelve a pedir mientras no haya
  // otra en vuelo. Solo se pide con el interruptor encendido: apagado, el coro no cuesta ni memoria.
  function bancoListo() {
    if (typeof window.isBankCached !== 'function') return false;
    if (window.isBankCached(BANCO)) return true;
    const enVuelo = typeof window.precargasDeBancosActivas === 'function' ? window.precargasDeBancosActivas() : 0;
    if (enVuelo === 0 && typeof window.preloadInstrumentBanks === 'function') {
      const carga = window.preloadInstrumentBanks([BANCO]);
      if (carga && carga.catch) carga.catch((error) => window.RedDeFallos?.anotar(error, 'coro de voces: el banco no cargó'));
    }
    return false;
  }

  /** La cadena propia, del contexto que suena: pasa-altos (el grave es del bajo) → salida → bus de música + reverb. */
  function cadenaDelContexto(contexto) {
    if (cadena && cadena.contexto === contexto) return cadena;
    const pasaAltos = contexto.createBiquadFilter();
    pasaAltos.type = 'highpass'; pasaAltos.frequency.value = 220; pasaAltos.Q.value = 0.7;
    // La tapa: abierta del todo salvo en las familias de coro grave (los duros), donde deja solo el zumbido de pecho.
    const tapa = contexto.createBiquadFilter();
    tapa.type = 'lowpass'; tapa.frequency.value = FRECUENCIA_DE_LA_TAPA.abierta; tapa.Q.value = 0.5;
    const salida = contexto.createGain();
    salida.gain.value = 1;
    pasaAltos.connect(tapa);
    tapa.connect(salida);
    salida.connect(window.busDelContexto(contexto, window.musicBus, window.masterBus));
    const reverb = window.instrumentReverbSend;
    let envio = null;
    if (reverb && reverb.context === contexto) {
      envio = contexto.createGain();
      envio.gain.value = ENVIO_A_LA_REVERB;
      salida.connect(envio);
      envio.connect(reverb);
    }
    cadena = { contexto, entrada: pasaAltos, tapa, salida, envio };
    return cadena;
  }

  /** Cuánto suena cada clase de nota en la ventana [pasoAbsoluto, +pasosDeVentana) de esas pistas, y cuál arranca antes. */
  function loQueSuenaEn(pistas, pasoAbsoluto, pasosDeVentana) {
    const peso = new Array(12).fill(0);
    let primera = null;
    if (typeof window.getActiveArrangementClipForTrack !== 'function' || typeof window.getMidiClip !== 'function'
        || typeof window.getClipLocalStep !== 'function') return { peso, primera };
    for (const pista of pistas) {
      const clip = window.getActiveArrangementClipForTrack(pista, pasoAbsoluto);
      if (!clip || clip.muted || !clip.midiClipId) continue;
      const clipMidi = window.getMidiClip(clip.midiClipId);
      if (!clipMidi || !Array.isArray(clipMidi.notes) || !clipMidi.notes.length) continue;
      const largo = Math.max(1, Number(clipMidi.length) || Number(clip.durationBars || 1) * (Number(window.STEPS) || 16));
      const desde = window.getClipLocalStep(clip, pasoAbsoluto) % largo;
      const hasta = desde + pasosDeVentana;
      for (const nota of clipMidi.notes) {
        const arranque = Number(nota.startStep) || 0;
        const final = arranque + Math.max(0.25, Number(nota.durationSteps) || 1);
        const solape = Math.min(final, hasta) - Math.max(arranque, desde);
        if (!(solape > 0) || !Number.isFinite(Number(nota.pitch))) continue;
        peso[claseDeNota(nota.pitch)] += solape;
        const entrada = Math.max(arranque, desde);
        if (!primera || entrada < primera.entrada || (entrada === primera.entrada && Number(nota.pitch) < primera.nota)) {
          primera = { entrada, nota: Number(nota.pitch) };
        }
      }
    }
    return { peso, primera };
  }

  /** La escala viva como clases de nota (o null): de ahí sale la tercera cuando las pistas de armonía callan. */
  function clasesDeLaEscala() {
    const estado = estadoVivo();
    const escala = typeof window.getLiveScaleDegrees === 'function' ? window.getLiveScaleDegrees() : null;
    const grados = escala && Array.isArray(escala.semis) && escala.semis.length >= 5 ? escala.semis : null;
    if (!grados) return null;
    const tonica = (Number(estado.autoComposerPhraseRoot) || 0) + (Number(estado.autoComposerKeyShift) || 0);
    return new Set(grados.map((grado) => claseDeNota(tonica + Number(grado))));
  }

  /** La clase de nota que más suena en esa cuenta (o null). */
  function laQueMasSuena(peso) {
    let mejor = null;
    peso.forEach((cuanto, clase) => { if (cuanto > 0 && (mejor === null || cuanto > peso[mejor])) mejor = clase; });
    return mejor;
  }

  /**
   * Lo que canta el coro en este medio compás: { voces: clases de nota por orden de peso, delBajo }.
   * LO QUE TOCAN LAS PISTAS DE ARMONÍA, TAL CUAL (2026-12-08). La primera versión montaba la tríada sobre la primera
   * nota del bajo, y el bajo entra muchas veces con una nota de paso o con la quinta: medido en pop contra las notas
   * que sonaron, 13 de 60 voces caían fuera de la base y 9 a un semitono de algo (el coro en La mientras la banda
   * tocaba Si mayor). Ahora canta las tres notas que más suenan en acordes, colchón, teclas y guitarra rítmica en esa
   * ventana (las de paso, por debajo de un cuarto del peso de la principal, no cuentan): no puede salirse de la base.
   * Solo si la armonía calla (o toca una sola nota) se monta la tríada por la escala sobre la nota del bajo que más
   * suena en la ventana —no la primera—, la raíz que publica la banda o la tónica.
   */
  function cantaAlAire() {
    return (MANERAS_POR_FAMILIA[planDeLaCancion().familia] || {}).quintasAlAire === true;
  }

  function acordeEn(pasoAbsoluto, pasosDeVentana, cuantasVoces = 3, sinTercera = false) {
    const estado = estadoVivo();
    const bajo = loQueSuenaEn(PISTAS_DEL_BAJO, pasoAbsoluto, pasosDeVentana);
    const armonia = loQueSuenaEn(PISTAS_DE_ARMONIA, pasoAbsoluto, pasosDeVentana);
    const delBajo = laQueMasSuena(bajo.peso);
    const principal = laQueMasSuena(armonia.peso);
    const queSuenan = principal === null ? [] : armonia.peso
      .map((cuanto, clase) => ({ cuanto, clase }))
      .filter((candidata) => candidata.cuanto >= armonia.peso[principal] * 0.25)
      .sort((una, otra) => otra.cuanto - una.cuanto)
      .slice(0, cuantasVoces)
      .map((candidata) => candidata.clase);
    // Sin tercera: fuera la que está a tres o cuatro semitonos sobre el bajo; si no quedan dos, nota y quinta.
    const esTerceraDelBajo = (clase) => delBajo !== null && [3, 4].includes((clase - delBajo + 12) % 12);
    const huecas = sinTercera ? queSuenan.filter((clase) => !esTerceraDelBajo(clase)) : queSuenan;
    if (huecas.length >= 2) { diagnostico.deDondeLaRaiz = 'armonía'; return { voces: huecas, delBajo }; }
    if (sinTercera && queSuenan.length >= 2 && delBajo !== null) {
      diagnostico.deDondeLaRaiz = 'armonía, al aire';
      return { voces: [delBajo, (delBajo + 7) % 12], delBajo };
    }

    let raiz;
    if (delBajo !== null) {
      raiz = delBajo; diagnostico.deDondeLaRaiz = 'bajo';
    } else if (estado.autoComposerBandChordRoot != null && Number.isFinite(Number(estado.autoComposerBandChordRoot))) {
      raiz = claseDeNota(estado.autoComposerBandChordRoot); diagnostico.deDondeLaRaiz = 'banda';
    } else if (principal !== null) {
      raiz = principal; diagnostico.deDondeLaRaiz = 'una nota de la armonía';
    } else {
      raiz = claseDeNota((Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0)); diagnostico.deDondeLaRaiz = 'tónica';
    }
    const escala = clasesDeLaEscala();
    const deLaEscala = (candidatos) => {
      const clases = candidatos.map((semitonos) => (raiz + semitonos) % 12);
      return (escala ? clases.find((clase) => escala.has(clase)) : undefined) ?? null;
    };
    // Si la armonía toca UNA sola nota (el stab de una nota del techno), esa nota va en el acorde en vez de la
    // tercera: el coro canta con lo que suena, no un acorde de manual al lado.
    const laDeLaArmonia = principal !== null && principal !== raiz ? principal : null;
    // Al aire, la nota de la armonía se queda salvo que sea justo la tercera, y la escala no pone ninguna.
    const laDeLaArmoniaQueVale = sinTercera && laDeLaArmonia !== null && [3, 4].includes((laDeLaArmonia - raiz + 12) % 12) ? null : laDeLaArmonia;
    const tercera = laDeLaArmoniaQueVale ?? (sinTercera ? null : deLaEscala([3, 4]));
    const quinta = deLaEscala([7, 6, 8]) ?? (raiz + 7) % 12;
    return { voces: [raiz, tercera, quinta].filter((clase, indice, todas) => clase !== null && todas.indexOf(clase) === indice), delBajo: raiz };
  }

  /** Grabación y afinación de una clase de nota: la suya si es par; si no, la vecina que no use otra voz del acorde. */
  function grabacionPara(clase, vocal, ocupadas) {
    let grabada = clase;
    if (clase % 2 !== 0) {
      const debajo = (clase + 11) % 12;
      const encima = (clase + 1) % 12;
      grabada = ocupadas.has(debajo) && !ocupadas.has(encima) ? encima : debajo;
    }
    ocupadas.add(grabada);
    let semitonos = clase - grabada;
    if (semitonos > 6) semitonos -= 12;
    if (semitonos < -6) semitonos += 12;
    return { ranura: RANURA_DE_LA_VOCAL[vocal] + grabada, cents: semitonos * 100 };
  }

  function bufferDeLaRanura(ranura) {
    const mapaDeZonas = typeof window.getCachedBankSampleMap === 'function' ? window.getCachedBankSampleMap(BANCO) : null;
    if (!Array.isArray(mapaDeZonas)) return null;
    const zona = mapaDeZonas.find((candidata) => Number(candidata.midi) === ranura
      || (Number.isFinite(candidata.midiMin) && ranura >= candidata.midiMin && ranura <= candidata.midiMax));
    return zona ? (zona.buffer || (Array.isArray(zona.layers) && zona.layers[0] && zona.layers[0].buffer) || null) : null;
  }

  /** Suelta lo que suena: cada voz cae sola y su grabación se acaba por su cuenta (no hay nada que parar a mano). */
  function soltar(tiempo) {
    if (!sonando) return;
    for (const voz of sonando.voces) {
      try {
        voz.ganancia.gain.cancelScheduledValues(tiempo);
        voz.ganancia.gain.setTargetAtTime(0, tiempo, CONSTANTE_DE_SUELTA);
      } catch (error) { window.RedDeFallos?.avisar(error, 'coro de voces: soltar una voz'); }
    }
    sonando = null;
  }

  /** Una voz del grupo en esa clase de nota: grabación, afinación, entrada y suelta programada. null si no hay grabación. */
  function vozDelGrupo({ clase, vocal, ocupadas, nivel, caracter, panorama, tiempo, sueltaPrevista, dado }) {
    const contexto = window.audioCtx;
    const grabacion = grabacionPara(clase, vocal, ocupadas);
    const buffer = bufferDeLaRanura(grabacion.ranura);
    if (!buffer || !(buffer.duration > 1)) return null;
    try {
      const fuente = contexto.createBufferSource();
      fuente.buffer = buffer;
      fuente.detune.value = grabacion.cents + (Number(window.TocarEncima?.centsDeAfinacion?.()) || 0) + (dado() - 0.5) * 8;
      if ((MANERAS_POR_FAMILIA[planDeLaCancion().familia] || {}).seDescuelga) {   // el lamento de dark: la voz cae de tono mientras aguanta
        fuente.detune.setValueAtTime(fuente.detune.value, tiempo);
        fuente.detune.linearRampToValueAtTime(fuente.detune.value - (50 + dado() * 100), Math.max(tiempo + 0.5, sueltaPrevista));
      }
      const ganancia = contexto.createGain();
      const nivelDeLaVoz = nivel * (0.9 + dado() * 0.2);
      ganancia.gain.value = 0;   // si se cancela antes de entrar (una respuesta programada), que no suene a tope
      ganancia.gain.setValueAtTime(0, tiempo);
      ganancia.gain.linearRampToValueAtTime(nivelDeLaVoz, tiempo + SEGUNDOS_DE_ATAQUE[caracter]);
      ganancia.gain.setTargetAtTime(0, sueltaPrevista, CONSTANTE_DE_SUELTA);
      let ultimo = ganancia;
      const nodos = [fuente, ganancia];
      if (typeof contexto.createStereoPanner === 'function') {
        const nodoDePanorama = contexto.createStereoPanner();
        nodoDePanorama.pan.value = panorama;
        ganancia.connect(nodoDePanorama);
        ultimo = nodoDePanorama;
        nodos.push(nodoDePanorama);
      }
      fuente.connect(ganancia);
      ultimo.connect(cadenaDelContexto(contexto).entrada);
      const entrada = ENTRADA_EN_LA_MUESTRA[caracter];
      fuente.onended = () => { for (const nodo of nodos) { try { nodo.disconnect(); } catch (error) { window.RedDeFallos?.avisar(error, 'coro de voces: desconectar una voz acabada'); } } };
      fuente.start(tiempo, entrada);
      return { ganancia, nivel: nivelDeLaVoz, seAcabaEn: tiempo + (buffer.duration - entrada) / Math.pow(2, fuente.detune.value / 1200) };
    } catch (error) { window.RedDeFallos?.avisar(error, 'coro de voces: cantar una voz'); return null; }
  }

  function dadoDelCompas(sal) {
    const estado = estadoVivo();
    return window.Semillas && typeof window.Semillas.azar === 'function'
      ? window.Semillas.azar(normalizar(estado.autoComposerGenre), Math.round(Number(estado.autoComposerBarsSinceGenreChange) || 0), `coro-de-voces:${sal}`) : () => 0.5;
  }

  function anotar(queCanta, clases, vocal, pasoAbsoluto) {
    diagnostico.historia.push({ paso: Number(pasoAbsoluto) || 0, que: queCanta, clases: clases.slice(), vocal, deDonde: queCanta === 'acorde' ? diagnostico.deDondeLaRaiz : undefined });
    if (diagnostico.historia.length > LARGO_DE_LA_HISTORIA) diagnostico.historia.shift();
  }

  /**
   * Canta el acorde. Cada voz lleva ya programada su suelta al final del compás: si la canción se para, el coro se
   * calla solo; si sigue con el mismo acorde, `aguantar` aplaza esa suelta un compás más.
   */
  function cantar(clases, vocal, caracter, nivel, tiempo, sueltaPrevista, clave) {
    const dado = dadoDelCompas(clave);
    const ocupadas = new Set(clases.filter((clase) => clase % 2 === 0));
    const voces = clases.map((clase, indice) => vozDelGrupo({
      clase, vocal, ocupadas: clase % 2 === 0 ? new Set() : ocupadas, nivel, caracter,
      panorama: PANORAMA_DE_LAS_VOCES[indice % PANORAMA_DE_LAS_VOCES.length], tiempo, sueltaPrevista, dado,
    })).filter(Boolean);
    if (!voces.length) return;
    sonando = { contexto: window.audioCtx, clave, voces, seAcabaEn: Math.min(...voces.map((voz) => voz.seAcabaEn)) };
    diagnostico.ataques += 1;
  }

  /** El mismo acorde sigue: la suelta programada se aplaza hasta el final de este compás. */
  function aguantar(tiempo, sueltaPrevista) {
    for (const voz of sonando.voces) {
      try {
        voz.ganancia.gain.cancelScheduledValues(tiempo);
        voz.ganancia.gain.setValueAtTime(voz.nivel, tiempo);
        voz.ganancia.gain.setTargetAtTime(0, sueltaPrevista, CONSTANTE_DE_SUELTA);
      } catch (error) { window.RedDeFallos?.avisar(error, 'coro de voces: aguantar una voz'); }
    }
  }

  // ══ EL CORO CANTA LA MELODÍA (2026-12-08) ═══════════════════════════════════════════════════════════════════════
  // El usuario: «a ver si puedes mejorar las voces». Lo que había era un colchón: acordes tenidos, nadie cantaba nada.
  // En las secciones fuertes el grupo canta ahora, a una voz y con la vocal abierta, las notas LARGAS de la solista
  // (de una negra en adelante: lo que un grupo de gente puede corear; las rápidas se las deja al instrumento). Es el
  // «oh-oh-oh» de un estribillo coreado, y como dobla lo que la canción ya canta, no puede rozar con ella. Por debajo
  // sigue el acorde, pero con la vocal cerrada y más bajo, para que melodía y colchón no salgan de la misma grabación.
  const PISTAS_DE_LA_SOLISTA = ['lead', 'guitar_lead', 'melody', 'instrument'];
  const PASOS_DE_UNA_NOTA_COREABLE = 4;

  /**
   * Las notas de la solista alrededor de pasoAbsoluto: [{ entrada (pasos desde pasoAbsoluto; negativa si ya empezó),
   * nota, pasos }], solo las que entran antes de +pasosDeVentana. De la primera pista solista que tenga notas.
   */
  function notasDeLaSolistaEn(pasoAbsoluto, pasosDeVentana) {
    if (typeof window.getActiveArrangementClipForTrack !== 'function' || typeof window.getMidiClip !== 'function'
        || typeof window.getClipLocalStep !== 'function') return [];
    for (const pista of PISTAS_DE_LA_SOLISTA) {
      const clip = window.getActiveArrangementClipForTrack(pista, pasoAbsoluto);
      if (!clip || clip.muted || !clip.midiClipId) continue;
      const clipMidi = window.getMidiClip(clip.midiClipId);
      if (!clipMidi || !Array.isArray(clipMidi.notes) || !clipMidi.notes.length) continue;
      const largo = Math.max(1, Number(clipMidi.length) || Number(clip.durationBars || 1) * (Number(window.STEPS) || 16));
      const desde = window.getClipLocalStep(clip, pasoAbsoluto) % largo;
      const notas = clipMidi.notes
        .filter((nota) => Number.isFinite(Number(nota.pitch)))
        .map((nota) => ({ entrada: Math.round(Number(nota.startStep) || 0) - desde, nota: Number(nota.pitch), pasos: Number(nota.durationSteps) || 1 }))
        .filter((nota) => nota.entrada < pasosDeVentana);
      if (notas.length) { diagnostico.pistaQueCorea = pista; return notas; }
    }
    return [];
  }

  /** De esas, las que un grupo puede corear: las que ENTRAN en la ventana y duran de una negra en adelante. */
  function notasCoreablesEn(pasoAbsoluto, pasosDeVentana) {
    return notasDeLaSolistaEn(pasoAbsoluto, pasosDeVentana).filter((nota) => nota.entrada >= 0 && nota.pasos >= PASOS_DE_UNA_NOTA_COREABLE);
  }

  function soltarLaMelodia(tiempo) {
    if (!melodia) return;
    for (const voz of melodia.voces) {
      try {
        voz.ganancia.gain.cancelScheduledValues(tiempo);
        voz.ganancia.gain.setTargetAtTime(0, tiempo, CONSTANTE_DE_SUELTA / 2);
      } catch (error) { window.RedDeFallos?.avisar(error, 'coro de voces: soltar la melodía'); }
    }
    melodia = null;
  }

  /** Si en este paso arranca una nota larga de la solista, el grupo la canta. Devuelve 1 si entró. */
  function corearLaMelodia(pasoAbsoluto, tiempo, vocal, duracionDelPaso) {
    const queArrancan = notasCoreablesEn(pasoAbsoluto, 1);
    if (!queArrancan.length) return 0;
    const nota = queArrancan.reduce((masAguda, otra) => (otra.nota > masAguda.nota ? otra : masAguda));   // la melodía, no su acorde
    soltarLaMelodia(tiempo);
    const clase = claseDeNota(nota.nota);
    const hasta = tiempo + nota.pasos * duracionDelPaso - 0.04;
    const voz = vozDelGrupo({
      clase, vocal, ocupadas: new Set(), nivel: NIVEL_DE_LA_MELODIA, caracter: 'fuerte', panorama: 0, tiempo,
      sueltaPrevista: hasta, dado: dadoDelCompas(`melodia:${pasoAbsoluto}`),
    });
    if (!voz) return 0;
    melodia = { contexto: window.audioCtx, voces: [voz], hasta };
    diagnostico.notasCoreadas += 1;
    anotar('melodía', [clase], vocal, pasoAbsoluto);
    return 1;
  }

  // ══ EL CORO CONTESTA (2026-12-11) ═══════════════════════════════════════════════════════════════════════════════
  // La otra mitad del oficio: no doblar a la solista sino responderle. Cuando acaba una frase y deja al menos una
  // negra de hueco dentro del compás, el grupo entra con una nota del acorde —la más cercana a donde ella lo dejó,
  // como quien recoge la frase— y, si el hueco da para ello, resuelve en la nota principal del acorde. Solo notas
  // del acorde escrito: la respuesta no puede rozar con la base.
  const PASOS_DEL_HUECO_MINIMO = 4;
  const PASOS_DE_LA_RESPUESTA_MAS_LARGA = 8;

  function distanciaEntreClases(una, otra) {
    const semitonos = Math.abs(una - otra) % 12;
    return Math.min(semitonos, 12 - semitonos);
  }

  /** El hueco que deja la solista en este paso: { pasos, dondeLoDejo (clase de nota) } o null si no acaba de callar. */
  function huecoDeLaSolista(pasoAbsoluto, pasosQueQuedan) {
    const notas = notasDeLaSolistaEn(pasoAbsoluto, pasosQueQuedan);
    const finalDe = (nota) => nota.entrada + nota.pasos;
    if (notas.some((nota) => nota.entrada <= 0 && finalDe(nota) > 0.01)) return null;   // sigue cantando (o entra ahora)
    const recienAcabadas = notas.filter((nota) => finalDe(nota) > -2 && finalDe(nota) <= 0.01);
    if (!recienAcabadas.length) return null;
    const proximaEntrada = notas.filter((nota) => nota.entrada > 0).reduce((antes, nota) => Math.min(antes, nota.entrada), pasosQueQuedan);
    const pasos = Math.min(proximaEntrada, pasosQueQuedan, PASOS_DE_LA_RESPUESTA_MAS_LARGA);
    if (pasos < PASOS_DEL_HUECO_MINIMO) return null;
    const ultima = recienAcabadas.reduce((masTardia, otra) => (finalDe(otra) > finalDe(masTardia) || (finalDe(otra) === finalDe(masTardia) && otra.nota > masTardia.nota) ? otra : masTardia));
    return { pasos, dondeLoDejo: claseDeNota(ultima.nota) };
  }

  /** Si la solista acaba de callar y hay hueco, el grupo responde. Devuelve cuántas notas programó. */
  function contestarALaSolista({ pasoParaLeer, pasosQueQuedan, tiempo, vocal, duracionDelPaso }) {
    if (melodia && melodia.hasta > tiempo) return 0;   // el grupo aún está con lo suyo
    const hueco = huecoDeLaSolista(pasoParaLeer, pasosQueQuedan);
    if (!hueco) return 0;
    const delAcorde = acordeEn(pasoParaLeer, hueco.pasos, 3, cantaAlAire()).voces;
    if (!delAcorde.length) return 0;
    const recoge = delAcorde.reduce((cercana, clase) => (distanciaEntreClases(clase, hueco.dondeLoDejo) < distanciaEntreClases(cercana, hueco.dondeLoDejo) ? clase : cercana));
    const resuelve = delAcorde.find((clase) => clase !== recoge);
    const enDosNotas = hueco.pasos >= 6 && resuelve !== undefined;
    const pasosDeLaPrimera = enDosNotas ? Math.floor(hueco.pasos / 2) : hueco.pasos;
    const tramos = [{ clase: recoge, entra: 0, pasos: pasosDeLaPrimera }];
    if (enDosNotas) tramos.push({ clase: resuelve, entra: pasosDeLaPrimera, pasos: hueco.pasos - pasosDeLaPrimera });
    soltarLaMelodia(tiempo);
    const hasta = tiempo + hueco.pasos * duracionDelPaso - 0.04;
    const voces = tramos.map((tramo) => vozDelGrupo({
      clase: tramo.clase, vocal, ocupadas: new Set(), nivel: NIVEL_DE_LA_MELODIA, caracter: 'fuerte', panorama: 0,
      tiempo: tiempo + tramo.entra * duracionDelPaso, sueltaPrevista: tiempo + (tramo.entra + tramo.pasos) * duracionDelPaso - 0.04,
      dado: dadoDelCompas(`respuesta:${pasoParaLeer}:${tramo.entra}`),
    })).filter(Boolean);
    if (!voces.length) return 0;
    melodia = { contexto: window.audioCtx, voces, hasta };
    diagnostico.respuestas += 1;
    for (const tramo of tramos) anotar('respuesta', [tramo.clase], vocal, pasoParaLeer + tramo.entra);
    return voces.length;
  }

  // ══ LOS GRITOS (2026-12-11) ═════════════════════════════════════════════════════════════════════════════════════
  // Golpes cortos del mismo grupo, sin nota. Solo en las canciones que gritan (sorteado por canción, y solo en las
  // familias donde pega: banda, fiesta, reggae, gospel) y solo desde el segundo pico: un «¡hup!» en el último tiempo
  // de cada dos compases, y una ovación corta al entrar el tercer pico o el final. Si salieran en todas las
  // canciones y desde el principio serían el tic que cansa.
  function gritar(ranura, tiempo, entradaEnLaMuestra) {
    const contexto = window.audioCtx;
    const buffer = bufferDeLaRanura(ranura);
    if (!buffer) return 0;
    try {
      const fuente = contexto.createBufferSource();
      fuente.buffer = buffer;
      const ganancia = contexto.createGain();
      ganancia.gain.value = NIVEL_DE_LOS_GRITOS;
      fuente.connect(ganancia);
      ganancia.connect(cadenaDelContexto(contexto).entrada);
      fuente.onended = () => { try { fuente.disconnect(); ganancia.disconnect(); } catch (error) { window.RedDeFallos?.avisar(error, 'coro de voces: desconectar un grito'); } };
      fuente.start(tiempo, entradaEnLaMuestra);
      diagnostico.gritos += 1;
      return 1;
    } catch (error) { window.RedDeFallos?.avisar(error, 'coro de voces: gritar'); return 0; }
  }

  function gritosDelPaso(paso, pasosDelCompas, tiempo, pasoParaLeer) {
    if (!compasQueCanta.plan.grita || recorrido.picosVistos < 2) return 0;
    const esLaEntrada = paso === 0 && recorrido.compasesEnLaSeccion === 0 && (recorrido.picosVistos >= 3 || recorrido.seccion === 'final');
    if (esLaEntrada) { anotar('ovación', [], null, pasoParaLeer); return gritar(RANURA_DE_LA_OVACION, tiempo, 0); }
    if (paso !== Math.round(pasosDelCompas * 0.75) || recorrido.compasesEnLaSeccion % 2 !== 1) return 0;
    const cual = RANURAS_DEL_GRITO[Math.floor(dadoDelCompas('grito')() * RANURAS_DEL_GRITO.length)] || RANURAS_DEL_GRITO[0];
    anotar('grito', [], null, pasoParaLeer);
    return gritar(cual, tiempo, 0);
  }

  function callarPor(motivo, tiempo) {
    diagnostico.ultimoMotivoDeSilencio = motivo;
    soltar(tiempo);
    soltarLaMelodia(tiempo);
    return 0;
  }

  function seccionCanonica(seccion) {
    const encontrada = SECCION_CANONICA.find(([, nombres]) => nombres.test(seccion));
    return encontrada ? encontrada[0] : (seccion ? 'groove' : 'intro');
  }

  /** Apunta por dónde va la canción (se llama al empezar cada compás): sección, compases en ella y picos vistos. */
  function seguirElRecorrido(estado) {
    const cancion = claveDeLaCancion(estado);
    const seccion = seccionCanonica(normalizar(estado.autoComposerMacroPhase));
    if (recorrido.cancion !== cancion) recorrido = { cancion, seccion: null, compasesEnLaSeccion: 0, picosVistos: 0 };
    if (recorrido.seccion === seccion) { recorrido.compasesEnLaSeccion += 1; return; }
    recorrido.seccion = seccion;
    recorrido.compasesEnLaSeccion = 0;
    if (seccion === 'peak' || seccion === 'final') recorrido.picosVistos += 1;
  }

  /** ¿Canta el coro en este compás, y cómo? { manera, familia, plan } o el motivo de su silencio ({ calla }). */
  function maneraDelCompas(estado) {
    if (estado.__songFinalTacet) return { calla: 'el último compás calla' };
    const plan = planDeLaCancion();
    const familia = MANERAS_POR_FAMILIA[plan.familia];
    const manera = MANERAS[familia.secciones[recorrido.seccion]];
    if (!manera) return { calla: `en ${plan.familia} calla en ${recorrido.seccion}` };
    const director = plan.familia === 'tetrico' && window.MiedoDeDark && window.MiedoDeDark.director;
    if (director && !director.permite('coro', Math.floor((Number(estado.playbackStepCounter) || 0) / (Number(window.STEPS) || 4 * 4)))) return { calla: 'el director de dark le da este bloque a otro' };
    // El coro que contesta calla la primera mitad de cada frase de ocho compases.
    const compas = Math.round(Number(estado.autoComposerBarsSinceGenreChange) || 0);
    if (manera.soloSegundaMitad && compas % 8 < 4) return { calla: 'espera a la segunda mitad de la frase' };
    return { manera, familia, plan };
  }

  /**
   * CRECE (12-11): cuánto empuja el coro entero en este compás. En la subida entra a poco más de la mitad y gana un
   * escalón por compás; cada pico va algo más fuerte que el anterior. Va a la salida de la cadena, con rampa: lo
   * que ya está sonando crece también. De paso pone la tapa de las familias de coro grave.
   */
  function ponerElEmpuje({ manera, familia }, tiempo) {
    let empuje = familia.nivel || 1;
    if (manera.crece) empuje *= Math.min(1.1, 0.55 + 0.08 * recorrido.compasesEnLaSeccion);
    if (manera.melodia) empuje *= EMPUJE_DE_CADA_PICO[Math.min(EMPUJE_DE_CADA_PICO.length, Math.max(1, recorrido.picosVistos)) - 1];
    diagnostico.empuje = empuje;
    try {
      const cadenaViva = cadenaDelContexto(window.audioCtx);
      cadenaViva.salida.gain.setTargetAtTime(empuje, tiempo, 0.35);
      cadenaViva.tapa.frequency.setTargetAtTime(familia.grave ? FRECUENCIA_DE_LA_TAPA.grave : FRECUENCIA_DE_LA_TAPA.abierta, tiempo, 0.1);
      if (cadenaViva.envio) cadenaViva.envio.gain.setTargetAtTime(familia.reverb || ENVIO_A_LA_REVERB, tiempo, 0.1);
    } catch (error) { window.RedDeFallos?.avisar(error, 'coro de voces: poner el empuje'); }
  }

  /** El acorde: { pasoParaLeer, pasosDeVentana } dicen qué leer; `hasta` (segundos), cuándo se suelta. Devuelve 1 si entró. */
  function sostenerElAcorde({ respira, pasoParaLeer, pasosDeVentana, hayMelodia, tiempo, hasta }) {
    const { manera, plan } = compasQueCanta;
    const cuartaVoz = manera.melodia && recorrido.picosVistos >= 2 ? 1 : 0;   // desde el segundo pico, el acorde se abre
    const acorde = acordeEn(pasoParaLeer, pasosDeVentana, 3 + cuartaVoz, cantaAlAire());
    // Con el grupo cantando a una voz por encima, el acorde de debajo va con la vocal cerrada y al nivel suave.
    const abierto = manera.vocal === 'fuerte' && !hayMelodia;
    const vocal = abierto ? plan.fuerte : plan.suave;
    const nivel = abierto ? NIVEL_FUERTE : NIVEL_SUAVE;
    // Dos voces: mejor las que no dobla el bajo (el color del acorde, no su suelo).
    const sinLaDelBajo = acorde.voces.filter((clase) => clase !== acorde.delBajo);
    const clases = manera.voces >= 3 ? acorde.voces : (sinLaDelBajo.length >= 2 ? sinLaDelBajo : acorde.voces).slice(0, 2);
    const clave = `${vocal}:${clases.join('-')}`;
    diagnostico.acorde = clases.slice();
    diagnostico.vocal = vocal;
    diagnostico.ultimoMotivoDeSilencio = null;
    // El mismo acorde se aguanta; solo se respira donde toca y si a la grabación no le queda aire hasta la suelta.
    if (sonando && sonando.clave === clave && !manera.contratiempo && (!respira || sonando.seAcabaEn > hasta + 0.25)) {
      aguantar(tiempo, hasta);
      return 0;
    }
    soltar(tiempo);
    cantar(clases, vocal, manera.entrada, nivel, tiempo, hasta, clave);
    anotar('acorde', clases, vocal, pasoParaLeer);
    return 1;
  }

  /**
   * Dónde entra el acorde en este paso, o null: { pasosDeVentana, pasosHastaLaSuelta, respira }. A tiempo: al empezar
   * el compás (respira) y a la mitad, hasta el final del compás. A contratiempo: un octavo de compás después de cada
   * mitad, y suelta antes de la siguiente —la voz entra donde el skank, pero cantando, no picando—.
   */
  function entradaDelAcorde(paso, pasosDelCompas, manera) {
    const mitad = pasosDelCompas % 2 === 0 ? pasosDelCompas / 2 : -1;
    if (!manera.contratiempo) {
      if (paso !== 0 && paso !== mitad) return null;
      return { pasosDeVentana: mitad > 0 ? mitad : pasosDelCompas, pasosHastaLaSuelta: pasosDelCompas - paso, respira: paso === 0 };
    }
    const retraso = Math.max(1, Math.round(pasosDelCompas / 8));
    const tramo = mitad > 0 ? mitad : pasosDelCompas;
    if (paso % tramo !== retraso) return null;
    return { pasosDeVentana: tramo - retraso, pasosHastaLaSuelta: tramo - retraso - 1, respira: true };
  }

  /** Lo que el grupo canta a una voz en este paso del pico, según el oficio de la canción. */
  function cantarAUnaVoz({ paso, pasosDelCompas, pasoParaLeer, tiempo, duracionDelPaso }) {
    const { plan } = compasQueCanta;
    let entradas = 0;
    if (plan.oficio !== 'contesta') entradas += corearLaMelodia(pasoParaLeer, tiempo, plan.silabas[diagnostico.notasCoreadas % plan.silabas.length], duracionDelPaso);
    if (plan.oficio !== 'corea' && !entradas) {
      entradas += contestarALaSolista({ pasoParaLeer, pasosQueQuedan: pasosDelCompas - paso, tiempo, vocal: plan.fuerte, duracionDelPaso });
    }
    return entradas + gritosDelPaso(paso, pasosDelCompas, tiempo, pasoParaLeer);
  }

  /** Al empezar el compás: por dónde va la canción, cómo canta el coro en él y con cuánto empuje. */
  function decidirElCompas(estado, pasoParaLeer, pasosDelCompas, tiempo) {
    seguirElRecorrido(estado);
    compasQueCanta = { ...maneraDelCompas(estado), bancoCargado: bancoListo() };   // el banco se pide desde el primer compás
    diagnostico.familia = compasQueCanta.plan ? compasQueCanta.plan.familia : diagnostico.familia;
    diagnostico.manera = compasQueCanta.calla ? null : recorrido.seccion;
    if (compasQueCanta.calla || !compasQueCanta.bancoCargado) return;
    ponerElEmpuje(compasQueCanta, tiempo);
    // Con oficio de contestar también hay voz por encima: el acorde de debajo se cierra igual.
    compasQueCanta.hayMelodia = compasQueCanta.manera.melodia === true
      && (compasQueCanta.plan.oficio !== 'corea' || notasCoreablesEn(pasoParaLeer, pasosDelCompas).length > 0);
  }

  // La radio y el export renderizan por trozos, cada uno en su contexto de audio: lo que quedó sonando en el
  // anterior ya no existe en este. Sin olvidarlo, el acorde «se aguantaba» en un contexto muerto y el coro callaba
  // hasta el siguiente cambio de acorde.
  function olvidarLoDeOtroContexto() {
    if (sonando && sonando.contexto !== window.audioCtx) sonando = null;
    if (melodia && melodia.contexto !== window.audioCtx) melodia = null;
  }

  /** Llamado en cada paso del secuenciador (run-sequencer-step.js). Devuelve cuántas entradas hubo en este paso. */
  function disparar(seqStep, tiempo, pasoAbsoluto) {
    // DARK CANTA SIEMPRE (2026-12-12, el usuario eligió «oscuro pero no da miedo»: el lamento, sin depender del interruptor).
    if (!encendido && familiaDe(generoQueManda(estadoVivo())) !== 'tetrico') {
      if (sonando || melodia) { soltar(tiempo); soltarLaMelodia(tiempo); }
      return 0;
    }
    const pasosDelCompas = Number(window.STEPS);
    if (!window.audioCtx || !(pasosDelCompas > 0)) return 0;
    olvidarLoDeOtroContexto();
    const paso = ((Number(seqStep) || 0) % pasosDelCompas + pasosDelCompas) % pasosDelCompas;
    const pasoParaLeer = Number.isFinite(Number(pasoAbsoluto)) ? Number(pasoAbsoluto) : paso;
    if (paso === 0) decidirElCompas(estadoVivo(), pasoParaLeer, pasosDelCompas, tiempo);
    if (!compasQueCanta) return 0;   // encendido a mitad de compás: entra en el siguiente
    if (compasQueCanta.calla) return paso === 0 ? callarPor(compasQueCanta.calla, tiempo) : 0;
    if (!compasQueCanta.bancoCargado) return paso === 0 ? callarPor('el banco no ha cargado', tiempo) : 0;

    const duracionDelPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) || 0.12 : 0.12;
    const { manera } = compasQueCanta;
    let entradas = 0;
    if (manera.melodia) entradas += cantarAUnaVoz({ paso, pasosDelCompas, pasoParaLeer, tiempo, duracionDelPaso });
    else if (melodia) soltarLaMelodia(tiempo);
    const entrada = entradaDelAcorde(paso, pasosDelCompas, manera);
    if (entrada) {
      entradas += sostenerElAcorde({
        respira: entrada.respira, pasoParaLeer, pasosDeVentana: entrada.pasosDeVentana, hayMelodia: compasQueCanta.hayMelodia === true,
        tiempo, hasta: tiempo + entrada.pasosHastaLaSuelta * duracionDelPaso,
      });
    }
    return entradas;
  }

  function encender(valor) {
    encendido = valor !== false;
    if (encendido) bancoListo();   // se pide ya: cuando llegue la primera sección que canta, las grabaciones están
    else if (window.audioCtx) { soltar(window.audioCtx.currentTime); soltarLaMelodia(window.audioCtx.currentTime); }
    for (const avisado of alCambiar) {
      try { avisado(encendido); } catch (error) { window.RedDeFallos?.avisar(error, 'coro de voces: avisar del interruptor'); }
    }
    return encendido;
  }

  window.CoroDeVoces = Object.freeze({
    disparar,
    encender,
    alCambiar: (funcion) => { if (typeof funcion === 'function') alCambiar.push(funcion); },
    encendido: () => encendido,
    estado: () => ({ ...diagnostico, recorrido: { ...recorrido }, plan: planGuardado.plan, encendido, sonando: sonando ? sonando.clave : null, bancoCargado: typeof window.isBankCached === 'function' && window.isBankCached(BANCO) }),
  });
})();
