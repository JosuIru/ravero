/**
 * GOBERNADOR DE DENSIDAD — quién CALLA en este compás.
 * ============================================================================
 * El motor tiene muchos módulos que AÑADEN voces (compositores, directores,
 * orquestadores, segundas voces, adornos, capas de expresividad) y ninguno que gobierne
 * el TOTAL. Medido sobre los snapshots del AutoDJ (2026-07-29):
 *
 *     rock        4,30 voces por paso ·  90% de los pasos con 3 o más voces
 *     orchestral  5,67 voces por paso · 100% de los pasos · 6,8 alturas distintas a la vez
 *     classical   5,33 voces por paso · 100% de los pasos · 7,2 alturas distintas a la vez
 *
 * Siete clases de altura sonando a la vez, el cien por cien del tiempo, no es armonía: es
 * un racimo. Y explica las dos palabras del usuario, que parecían contradecirse —"pobre" y
 * "forzada"—: forzada porque nunca respira nada, y pobre porque cuando suena todo a la vez
 * NADA DESTACA, así que la mezcla se percibe menos rica aunque tenga más notas (rock pasó
 * de 465 a 549 notas justo cuando empeoró la sensación).
 *
 * Un arreglo real hace lo contrario: DECIDE que las cuerdas callen en la estrofa para que
 * entre el viento. Aquí el silencio sólo ocurría por accidente —la mitad de los clips están
 * vacíos porque nadie los llenó— mientras las voces que sí tienen notas tocaban sin parar.
 *
 * QUÉ HACE. Por compás (nunca por paso, que cortaría notas a la mitad) elige qué voces
 * MELÓDICAS entran en el presupuesto de la sección y calla el resto. La base —batería y
 * bajo— nunca entra aquí: es el suelo del género.
 *
 * TURNOS, no jerarquía fija: las voces por encima del presupuesto rotan con el compás, así
 * que a lo largo de la canción todas suenan, y el que calla vuelve. Eso es lo que hace que
 * se oiga como orquestación y no como pistas apagadas.
 *
 *        window.DENSIDAD_MAX_VOCES fuerza un presupuesto fijo (para A/B a oído).
 */
(function () {
  'use strict';

  // Voces MELÓDICAS simultáneas por sección. Son voces con notas propias, no pistas: la
  // batería y el bajo van aparte y no cuentan. Los números salen de arreglos reales — una
  // estrofa de banda se sostiene con tres voces y un estribillo abre a cuatro.
  //
  // Las claves son las CINCO fases normalizadas que devuelve getAutoComposerSectionKey
  // (verse/build/drop/break/loop): las fases reales (intro, groove, peak, chorus, final…)
  // se traducen a estas antes de mirar aquí. La primera versión de esta tabla usaba los
  // nombres SIN traducir (intro/chorus/bridge…) y además nadie le pasaba la fase — el
  // presupuesto era siempre el default 3 y toda la dramaturgia por sección estaba muerta.
  // OJO AL SUELO DE 3 (2026-07-30, regresión de oído: "dark ayer se oía muy bien y hoy peor").
  // El valle valía 2, y parecía lo correcto —"aquí es donde el arreglo respira"—, pero el
  // veredicto de oído que aprobó este gobernador se dio cuando la tabla estaba MUERTA y el
  // presupuesto era SIEMPRE 3. Al arreglar el cableado, el valle bajó por debajo de lo
  // aprobado y SIETE géneros perdieron una voz en intro/break (medido: dark, ambient,
  // chillout, lofi, newage, house, trap y rock pasaban de 3 voces a 2). En los géneros de
  // cama —dark, ambient— eso no es respirar, es quedarse desnudo: su identidad ES el colchón.
  //
  // Así que el valle vuelve a 3, que es el número validado, y la dramaturgia se queda con lo
  // que SÍ añade sin regresión: el clímax abre a 4. El contraste sigue existiendo (3→4), solo
  // que sin bajar de lo que el oído dio por bueno. Para probar el valle de 2 a oído:
  // window.DENSIDAD_VALLE = 2.
  const PRESUPUESTO_POR_SECCION = {
    verse: 3,
    build: 3,
    drop: 4,   // clímax (peak/chorus/final del plan macro): abre a cuatro voces
    break: 3,  // intro/outro/breakdown — ver nota de arriba: 3 es el suelo validado
    loop: 3,
  };
  const PRESUPUESTO_POR_DEFECTO = 3;

  // Las orquestas SÍ llevan más voces a la vez: es su lenguaje. Pero cinco tocando notas
  // DISTINTAS no es una orquesta, es un racimo — una orquesta real dobla y se turna. Se les
  // da una voz más que a una banda, no barra libre.
  const GENEROS_DE_ORQUESTA = /^(classical|orchestral|cinematic)$/;

  // Orden de prioridad: quién se queda cuando no caben todos. El lead es la voz que lleva
  // la canción; los pads y adornos son los primeros en ceder porque su ausencia se nota
  // menos y su presencia constante es justo lo que embarra.
  // `melody` va pegada al lead: ES el lead de los urbanos (trap/drill/reggaeton/hiphop,
  // blueprint melody+chords+arp+pad) y de raggamuffin. Sin ella aquí quedaba la ÚLTIMA en
  // prioridad — peor que el pad — y el hook callaba en el clímax mientras el relleno
  // sonaba siempre. `ney` es el viento solista árabe, junto a la flauta.
  // OJO: una pista que NO esté en esta lista cae automáticamente la ÚLTIMA
  // (`posicion === -1 ? PRIORIDAD.length`), o sea peor que el pad — y con el reparto por
  // densidad eso es hambruna permanente. Medido el 2026-08-26 con eval:hambruna:
  // `organ` (el colchón sostenido que se le añadió a la orquesta el 08-23 justo para
  // tapar un hueco) salía 312 veces negado y 30 permitido, y `texture` en techno 288/20.
  // Las dos estaban en los blueprints y en ningún sitio de aquí. Es el mismo patrón de
  // "dos listas que tienen que crecer juntas" de KNOWN_BLUEPRINT_TRACKS, así que ahora
  // hay guardián: npm run check:prioridad.
  const PRIORIDAD = ['lead', 'melody', 'guitar_lead', 'instrument', 'chords', 'guitar_rhythm',
    'keys', 'brass', 'winds', 'flute', 'ney', 'strings', 'synth_stab', 'arp',
    // `organ` VA ABAJO, con los colchones. Primero lo puse junto a `keys` y el A/B con
    // semilla lo tumbó: subirlo empuja un puesto hacia abajo a brass/winds/strings, y en
    // orchestral eso hundió los metales de 47 notas a 7 (208 negaciones). La trompa y las
    // maderas mandan más que el órgano, y este es un COLCHÓN sostenido —así lo describe el
    // propio blueprint que lo creó—, o sea de los que la cabecera de esta lista dice que
    // ceden primero. Lo que había que arreglar no era su altura, sino que estuviera FUERA
    // de la lista: implícito caía por debajo hasta del synth_pad.
    // `texture` es la cama de la electrónica dura. Va abajo —es fondo, no figura— pero
    // DECLARADA: implícita quedaba por debajo hasta del synth_pad, y una cama que suena el
    // 7 % del tiempo no es una cama. Medido: 288 negaciones/20 notas → 96/32.
    'organ', 'pad', 'texture', 'synth_pad'];

  // bass_synth explícito: el ancla ^bass$ no lo cubría y el bajo electrónico entraba en
  // los turnos del gobernador — el suelo del género no calla nunca.
  // bass_mid igual (2026-08-26): es la CAPA DE MEDIOS DEL MISMO BAJO en la electrónica
  // dura, y estaba pasando por los turnos —58 negaciones medidas en techno— por el mismo
  // agujero del ancla que ya se le tapó a bass_synth. Vale el mismo argumento palabra por
  // palabra: el suelo del género no calla nunca.
  const NUNCA_GOBERNADAS = /^(kick|snare|hihat|clap|tom|cymbal|crash|ride|perc|drums?|bass|bass_synth|bass_mid|sub|808|reese)$/;

  const cache = { compas: -1, permitidas: null, genero: '', fase: '' };

  // EL COLCHÓN NO SE TURNA (2026-08-30). Un pad que entra y sale cada compás es lo peor de
  // los dos mundos: ni sostiene —que es su único oficio— ni deja sitio a nadie. Medido en
  // synthwave en la radio: `pad:densidad-turno×16` y `synth_stab:densidad-turno×16` en 20
  // segundos, con 4 pistas sonando y 0,81 voces sostenidas por paso (fusion, el único que
  // el usuario no llama plano, sostiene 1,92). El cupo de 3 se calibró contra el racimo de
  // la orquesta, y en los electrónicos de cuatro capas siempre sobra exactamente una.
  //
  // Quitar el colchón del reparto NO es barra libre: quién tiene pad y en qué secciones lo
  // decide GENRE_SECTION_LAYER_PLANS, que es su sitio. Una capa vetada allí llega aquí con
  // el clip vacío y no suena de todas formas. Lo que se elimina es solo el TROCEADO por
  // turnos de una voz cuyo sentido es la continuidad — y con él se libera una plaza real
  // del cupo para las voces que sí se turnan (lead, arp, stab, chords), que siguen rotando
  // exactamente igual que antes.
  //
  // (DENSIDAD_COLCHON_FUERA: knob retirado el 2026-10-13.)
  // `strings` NO entra: en orquesta y clásica la cuerda es voz protagonista, no cama —
  // sacarla del reparto dejaba el valle sin nada que elegir (el guardián lo cazó: 27/27/27
  // en vez de 15/15/15). Y las orquestas quedan fuera enteras: su problema es el racimo.
  const COLCHONES = /^(pad|synth_pad|texture|cama)$/;

  // EL SKANK ES RIDDIM, NO CAPA (2026-09-22, oído: "al reggae le faltan guitarrillas, tiene
  // mucho hueco"). Con 3 plazas en el verso y cinco candidatas, el órgano entraba fijo (es el
  // protagonista del groove) y el skank se turnaba con colchón y teclado: sonaba UN TURNO DE
  // CADA TRES (arnés: guitar_rhythm con notas y fader, permiso negado en el verso). En reggae y
  // ska el contratiempo de guitarra es la base rítmica, como el bajo: el guitarrista no lo deja.
  // En qué secciones calla (el break dub) lo sigue decidiendo el plan de capas.
  // + raggamuffin (mismo día): su skank es firma por contrato y se negaba el 17 %.
  // + EL BUBBLE DEL REGGAE (mismo día): el órgano también es riddim y se negaba el 48 %. El
  // plan de capas ya los turna POR SECCIÓN (build sin órgano, break sin skank), que es lo que
  // su comentario pedía; el gobernador los troceaba además cada 4 compases por reloj.
  // + EL FIDDLE DE COUNTRY (2026-10-27, revisión del plan de capas, arnés con `permiso`): la estructura lo pone en
  // todos los versos y el gobernador se lo negaba en TODOS (cupo 3 = lead, instrument, chords; el fiddle, undécimo
  // en prioridad, no entraba nunca: «g.g.g» en cada compás de verso de dos canciones). El fiddle responde a la voz
  // entre frases —dos notas por compás—, no compite por densidad; en qué secciones calla lo decide la estructura.
  const RIDDIM_POR_GENERO = { reggae: /^(guitar_rhythm|organ)$/, ska: /^guitar_rhythm$/, raggamuffin: /^guitar_rhythm$/, country: /^strings$/ };

  // VOCES QUE UNA SECCIÓN NO PUEDE PERDER (2026-09-22). Los metales de la salsa son el
  // acontecimiento del estribillo y del mambo, y el reparto los callaba 30 de 72 compases de
  // chorus y 11 de 12 de build. En esas secciones suenan sin gastar plaza; en el verso se
  // siguen turnando. Claves = las de getAutoComposerSectionKey (chorus→drop, bridge→build).
  // ARABIC (2026-10-01): en el break de taqsim (get-macro-phase-profile.js, conBreakDeTaqsim) el
  // reparto dejaba sin turno al ney y al solista — sonaban bajo, cuerda y bordón: un valle sin
  // nadie improvisando, que es justo lo contrario de un taqsim. En ese break el viento y el
  // solista suenan sin gastar plaza. Las caras de baile no tienen break y no les afecta. La clave
  // 'fase:<fase macro>' apunta a la fase exacta: la clave de sección 'break' agrupa también intro
  // y outro, y ahí no se quiere cambiar nada.
  // LATIN (2026-11-10, lector hambruna sobre la caché del arnés): el merengue escribía metales en los 32 compases del
  // pico y sonaban en 1 (3 de 48 en toda la canción); son el jaleo del merengue igual que el mambo de la salsa.
  const VOCES_FIJAS_DE_SECCION = { salsa: { drop: ['brass'], build: ['brass'] }, latin: { drop: ['brass'], build: ['brass'] }, arabic: { 'fase:break': ['ney', 'lead'] } };

  function esGobernada(trackId, genero) {
    const id = String(trackId || '').toLowerCase();
    if (!id) return false;
    const generoEfectivo = String(genero || window.state?.autoComposerGenre || '').toLowerCase();
    if ((RIDDIM_POR_GENERO[generoEfectivo])
        && RIDDIM_POR_GENERO[generoEfectivo].test(id)) return false;
    // LA GUITARRA QUE HACE DE BAJO (2026-12-26). La cara que declara `sinBajo` (violão e voz) lleva el grave en el pulgar
    // de guitar_rhythm: por turnos callaba en un tercio de los compases y ahí la canción se quedaba sin graves.
    if (id === 'guitar_rhythm' && window.getActiveSongRecipe?.()?.sinBajo === true) return false;
    if (COLCHONES.test(id)
        && !GENEROS_DE_ORQUESTA.test(generoEfectivo)) return false;
    // La cama de synthwave que una cara de fusión toma de su base (fusion-material-de-la-base.js) vive en
    // `strings`, pero sigue siendo cama: en synthwave va en `texture` y no pide turno.
    if (generoEfectivo === 'fusion' && window.MaterialDeLaBase?.escribeLaBase(id) === 'synthwave') return false;
    return !NUNCA_GOBERNADAS.test(id);
  }

  function presupuestoDeEsteCompas(genero, claveSeccion) {
    const forzado = Number(window.DENSIDAD_MAX_VOCES);
    if (Number.isFinite(forzado) && forzado > 0) return Math.round(forzado);
    let presupuesto = PRESUPUESTO_POR_SECCION[claveSeccion];
    if (!Number.isFinite(presupuesto)) presupuesto = PRESUPUESTO_POR_DEFECTO;
    // EL BUILD TIENE QUE CONSTRUIR (2026-09-09, medido en vivo con el panel ya sin su sesgo:
    // en dos canciones seguidas de house, `groove 8.8 [bass 1.0 · lead 1.0 · chords 1.0 ·
    // synth_stab 1.0 · instrument 0.8]` y `build 8.8 [exactamente lo mismo]`). No es raro que
    // salieran iguales: la tabla de arriba le da al build el MISMO presupuesto que a la
    // estrofa, 3. Un build es por definición lo que crece hacia el drop, y con el mismo cupo
    // que la estrofa no puede crecer: la energía sube (el perfil de fase declara groove 0,57 →
    // build 0,94) pero no entra ninguna voz, así que el oído no oye construcción.
    //
    // La plaza extra llega en el ÚLTIMO TERCIO del build, no en todo él: así se oye entrar
    // algo justo antes del drop, que es donde un productor lo mete. Y el techo global NO sube
    // —el clímax sigue en 4—, con lo que esto no puede empeorar el racimo del que ya se quejó
    // el oído: solo mueve una voz a un sitio donde antes no estaba.
    if (claveSeccion === 'build') {
      // El progreso se saca del PERFIL DE FASE, que ya publica dónde empieza y acaba cada una
      // en fracción de canción (get-macro-phase-profile: build start 0.34 → end 0.52). No se
      // inventa estado nuevo: el guardián check:statehuerfano cazó al vuelo el campo que me
      // había inventado para esto, y con razón.
      const estado = window.state || {};
      const perfil = (typeof window.getAutoComposerMacroPhaseProfile === 'function')
        ? window.getAutoComposerMacroPhaseProfile() : null;
      const tramo = Array.isArray(perfil) ? perfil.find((f) => f && f.key === 'build') : null;
      const compases = Math.max(1, Number(estado.autoComposerSongBars) || 96);
      const compasActual = Math.max(0, Number(estado.autoComposerBarEnCancion) || 0);
      if (tramo && Number.isFinite(tramo.start) && Number.isFinite(tramo.end) && tramo.end > tramo.start) {
        const fraccion = compasActual / compases;
        const progreso = (fraccion - tramo.start) / (tramo.end - tramo.start);
        if (progreso >= 0.66) presupuesto += 1;
      }
    }
    // Knob para probar el valle estrecho a oído (ver nota de PRESUPUESTO_POR_SECCION).
    if (claveSeccion === 'break') {
      const valleForzado = Number(window.DENSIDAD_VALLE);
      if (Number.isFinite(valleForzado) && valleForzado > 0) presupuesto = Math.round(valleForzado);
    }
    if (GENEROS_DE_ORQUESTA.test(String(genero || ''))) presupuesto += 1;
    // LA ELECTRÓNICA DE CAPAS TAMBIÉN LLEVA UNA MÁS (2026-09-02, dictamen por género): el
    // cupo de 3 se calibró contra el racimo de la orquesta y en los electrónicos de club
    // y duros —lead + arp + stab + chords sobre pad— siempre sobraba exactamente una voz
    // (medido en fusión: 7 candidatas para 3 plazas, guitar_rhythm 155 negaciones en
    // 20 s; en synthwave, pad y stab turnándose cada compás). Sacar los colchones del
    // reparto (08-30) alivió pero no bastó. Aquí las capas SON el idioma: se les da
    // una plaza más, como a la orquesta. band, world y urbanos siguen con su cupo.
    // Knob: window.DENSIDAD_ELECTRONICA_EXTRA = false.
    if (window.DENSIDAD_ELECTRONICA_EXTRA !== false) {
      const familia = (typeof window.getGenreFamily === 'function') ? String(window.getGenreFamily(genero) || '') : '';
      if (familia === 'electronic') presupuesto += 1;
    }
    // La DENSIDAD de la curva emocional llega al presupuesto de voces (2026-08-17:
    // EmotionDirector.atBar().densidad se calculaba por compás y nadie la leía).
    // Solo los extremos mueven el cupo (±1 voz): el centro de la curva es neutro,
    // así el gobernador sigue mandando y la emoción solo lo matiza.
    // APAGADO POR DEFECTO (2026-08-17, mismo día, tras oírlo). Cablear la densidad
    // emocional al CUPO DE VOCES es correcto sobre el papel, pero quita una voz en
    // break/outro —y el `dub` del reggae mapea a break—, así que se sumaba al resto de
    // adelgazamientos del día y contribuía al "parecen medio dormidos, va muy lento".
    // La lección del repo es clara: cuando algo suena lento, el culpable es la DENSIDAD.
    // El cableado se conservó apagado para validarlo a solas; nadie lo encendió en dos meses y se podó el
    // 2026-10-13 (DENSIDAD_EMOCIONAL_AL_CUPO). La historia de git lo guarda.
    return presupuesto;
  }

  /**
   * ¿Puede sonar esta voz en el compás de `absoluteStep`?
   * Devuelve true para todo lo que no gobierna (base rítmica, bajo) y para el caso de que
   * el gobernador esté apagado o no haya datos suficientes: ante la duda, sonar.
   */
  function densidadPermiteVoz(trackId, absoluteStep) {
    const estado = window.state || {};
    if (!estado.autoComposerEnabled) return true;
    if (!esGobernada(trackId)) return true;

    const pasosPorCompas = Number(window.STEPS) || 16;
    const compas = Math.floor((Number(absoluteStep) || 0) / pasosPorCompas);
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    // La fase macro es de dónde sale el presupuesto y el protagonista; entra en la clave
    // de la caché para que un cambio de sección a mitad de compás no sirva la decisión vieja.
    const faseMacro = String(estado.autoComposerMacroPhase || '').toLowerCase();

    if (cache.compas !== compas || cache.genero !== genero || cache.fase !== faseMacro
        || !cache.permitidas) {
      cache.compas = compas;
      cache.genero = genero;
      cache.fase = faseMacro;
      cache.permitidas = decidirVocesDelCompas(compas, genero, absoluteStep, faseMacro);
    }
    return cache.permitidas.has(String(trackId || '').toLowerCase());
  }

  function decidirVocesDelCompas(compas, genero, absoluteStep, faseMacro) {
    const permitidas = new Set();
    const arreglo = window.arrangementState;
    const pistas = Array.isArray(arreglo && arreglo.tracks) ? arreglo.tracks : [];
    if (!pistas.length) return permitidas;

    // CANDIDATAS = las que de verdad tienen algo que tocar en este compás. Una pista sin
    // clip o con el clip vacío no consume presupuesto: si contara, las voces vacías
    // desplazarían a las que sí suenan y el arreglo saldría MÁS pobre, no mejor.
    const estado = window.state || {};
    const canales = estado.channels || {};
    const muteados = estado.muted instanceof Set ? estado.muted : null;
    const candidatas = [];
    const notasPorVoz = new Map();
    for (const pista of pistas) {
      const trackId = String((pista && pista.id) || '').toLowerCase();
      if (!trackId || !esGobernada(trackId, genero)) continue;
      // Una voz a volumen 0 o muteada no gasta plaza. La orquestación de sección apaga
      // así (volumen 0) los roles ausentes de la sección: si contaran, una pista MUDA
      // podía rotar fuera a una audible y sonaban 2 voces con presupuesto de 3.
      const canal = canales[trackId];
      if (canal && (canal.muted || Number(canal.volume ?? 1) <= 0.01)) continue;
      if (muteados && muteados.has(trackId)) continue;
      let tieneNotas = false;
      let notasEnEsteCompas = 0;
      try {
        if (typeof window.getActiveArrangementClipForTrack === 'function') {
          const clip = window.getActiveArrangementClipForTrack(trackId, absoluteStep);
          if (clip && !clip.muted) {
            const clipsMidi = window.midiClips || {};
            const contenido = clipsMidi[clip.midiClipId];
            // CUÁNTAS notas trae esta voz EN ESTE COMPÁS. Es el dato del que depende la
            // rotación por arco, y también quién entra siquiera en el reparto: una voz cuyo
            // clip tiene notas pero NINGUNA en este compás no toca nada aquí, así que no
            // debe gastar plaza (lo mismo que ya se decía del clip vacío).
            //
            // EL BUCLE DEL CLIP IMPORTA (07-30): getActiveArrangementClipForTrack devuelve a
            // propósito clips gestionados YA CADUCADOS, y el trigger los reproduce en BUCLE
            // con `relativeStep % (durationBars*STEPS)` (arrangement-step-helpers). Sin ese
            // módulo, un clip de 2 compases que empezó en el 10 y suena en el 40 daba
            // "ninguna nota en la ventana" y caía a un fallback que devolvía el total del
            // clip: el DOBLE o más de lo real, justo el número con el que se decide el
            // reparto. Peor aún con un silencio compuesto de un compás: 0 notas → fallback
            // con el clip entero → en el clímax esa voz MUDA se ponía la primera.
            // Ahora se cuenta lo que de verdad suena, y sin fallback que invente.
            if (contenido && Array.isArray(contenido.notes) && contenido.notes.length) {
              const pasosPorCompasClip = Number(window.STEPS) || 16;
              // La longitud sale de tres sitios por orden de fiabilidad: el clip del arreglo,
              // la rejilla del midiClip, y como último recurso el paso más alto que tenga
              // escrito. Con `|| 1` a secas, un clip sin durationBars plegaba TODO al primer
              // compás y las densidades salían iguales (y la elección, arbitraria).
              const pasoMasAlto = contenido.notes.reduce(
                (mx, n) => Math.max(mx, Math.round(Number(n && n.startStep) || 0)), 0);
              const duracionEnCompases = Math.max(1, Math.round(
                Number(clip.durationBars)
                || (Number(contenido.length) / pasosPorCompasClip)
                || (Math.floor(pasoMasAlto / pasosPorCompasClip) + 1)
              ));
              const compasAbsoluto = Math.floor((Number(absoluteStep) || 0) / pasosPorCompasClip);
              const desdeElInicio = compasAbsoluto - Math.round(Number(clip.startBar) || 0);
              const compasLocal = ((desdeElInicio % duracionEnCompases) + duracionEnCompases) % duracionEnCompases;
              const desde = compasLocal * pasosPorCompasClip;
              const hasta = desde + pasosPorCompasClip;
              // LA NOTA QUE VIENE SONANDO OCUPA PLAZA (2026-10-27, censo de house tras e1b68efe: el acorde tenido de 32
              // pasos ataca en el compás par y en el impar «no tiene notas», así que el gobernador lo daba por mudo —
              // permiso false en la grabación, aunque el colchón ligado sigue sonando— y repartía su plaza a otra voz.
              // Un colchón que se puso y se dejó está tocando: cuenta como una voz (misma regla que el lector
              // nota-sonando del arnés, que lo arregló en su lado el 09-23).
              let sostenidaDesdeAntes = false;
              for (const nota of contenido.notes) {
                const inicio = Number(nota && nota.startStep);
                if (!Number.isFinite(inicio)) continue;
                if (inicio >= desde && inicio < hasta) notasEnEsteCompas += 1;
                else if (inicio < desde && inicio + Math.max(1, Number(nota.durationSteps) || 1) > desde) sostenidaDesdeAntes = true;
              }
              if (!notasEnEsteCompas && sostenidaDesdeAntes) notasEnEsteCompas = 1;
              tieneNotas = notasEnEsteCompas > 0;
            }
          }
        }
      } catch (_e) { tieneNotas = false; }
      if (tieneNotas) {
        candidatas.push(trackId);
        notasPorVoz.set(trackId, notasEnEsteCompas);
      }
    }
    if (!candidatas.length) return permitidas;

    let claveSeccion = 'loop';
    try {
      claveSeccion = String((typeof window.getAutoComposerSectionKey === 'function'
        ? window.getAutoComposerSectionKey(faseMacro) : '') || 'loop').toLowerCase();
    } catch (_e) { claveSeccion = 'loop'; }

    const presupuesto = presupuestoDeEsteCompas(genero, claveSeccion);
    const fijasDelGenero = (VOCES_FIJAS_DE_SECCION[genero]) || {};
    const fijasDeSeccion = [
      ...(fijasDelGenero[claveSeccion] || []),
      ...(fijasDelGenero['fase:' + String(faseMacro || '').toLowerCase()] || []),
    ];
    for (const voz of fijasDeSeccion) {
      const posicion = candidatas.indexOf(voz);
      if (posicion === -1) continue;
      permitidas.add(voz);
      candidatas.splice(posicion, 1);
    }
    if (candidatas.length <= presupuesto) {
      candidatas.forEach((t) => permitidas.add(t));
      return permitidas;
    }

    const indiceDePrioridad = (trackId) => {
      const posicion = PRIORIDAD.indexOf(trackId);
      return posicion === -1 ? PRIORIDAD.length : posicion;
    };
    const ordenadas = candidatas.slice().sort((a, b) => indiceDePrioridad(a) - indiceDePrioridad(b));

    // El PROTAGONISTA que el plan de capas declara para esta sección entra SIEMPRE
    // (primera fija). Sin esto el gobernador contradecía al plan: en el peak de trap el
    // spotlight es "melody" —el hook, EL evento del drop— y aquí rotaba con el pad,
    // callando la mitad de las frases del clímax.
    let protagonista = '';
    try {
      protagonista = String((typeof window.sectionLayerPlanSpotlight === 'function'
        ? window.sectionLayerPlanSpotlight(genero, faseMacro) : '') || '').toLowerCase();
    } catch (_e) { protagonista = ''; }
    if (protagonista) {
      const posicionProtagonista = ordenadas.indexOf(protagonista);
      if (posicionProtagonista > 0) {
        ordenadas.splice(posicionProtagonista, 1);
        ordenadas.unshift(protagonista);
      }
    }
    // FOCO DE REPRISE (2026-08-26): si song-theme inyectó una cita del TEMA en este
    // compás, su voz portadora entra SIEMPRE — vetarla aquí era escribir la reprise y
    // no dejarla sonar (de 14-20 inyecciones, 3-4 audibles). Mismo trato que el
    // protagonista del plan.
    if (Array.isArray(window.__songThemeRepriseBars)) {
      for (const ventana of window.__songThemeRepriseBars) {
        if (compas >= ventana.desde && compas < ventana.hasta) {
          const vozDelTema = String(ventana.track || '');
          const posicionTema = ordenadas.indexOf(vozDelTema);
          if (posicionTema > 0) { ordenadas.splice(posicionTema, 1); ordenadas.unshift(vozDelTema); }
        }
      }
    }

    // Las dos primeras por prioridad se quedan SIEMPRE: son la voz que lleva la canción y
    // su apoyo. Sin este suelo, la rotación podría dejar un compás sin melodía.
    const fijas = Math.min(2, presupuesto);
    for (let i = 0; i < fijas; i += 1) permitidas.add(ordenadas[i]);

    // El resto se lo reparten POR TURNOS: a lo largo de la canción todas entran, y el que
    // calla vuelve. Es la diferencia entre sonar a orquestación y sonar a pistas apagadas.
    //
    // El turno dura una FRASE, no un compás. En un arreglo real las voces entran y salen
    // por frase; rotando cada compás, una misma voz aparecía y desaparecía cuatro veces en
    // el tiempo que dura una idea musical, y eso no se oye como orquestación sino como
    // parpadeo. Ajustable con window.DENSIDAD_COMPASES_POR_TURNO.
    const compasesPorTurno = Math.max(1, Number(window.DENSIDAD_COMPASES_POR_TURNO) || 4);
    // EL TURNO SE ANCLA A LA CANCIÓN, NO AL TRANSPORTE (2026-08-28). `compas` es
    // ABSOLUTO: cuenta desde que arrancó el transporte, así que la rejilla de turnos caía
    // donde cayera respecto a las frases de la canción en curso. Con una canción que
    // empieza en el compás 90, sus frases van 90-94-98 y los turnos cambiaban en
    // 92-96-100: desfase fijo, y cada voz rotativa ENTRABA A MITAD DE FRASE y se iba a
    // mitad de la siguiente. Es el "el pad suena raro, no arranca" del oído: no es que
    // suene poco, es que entra donde no empieza nada.
    //
    // OJO AL RELOJ QUE SE ELIGE: `getAutoDjSongPositionBar()` NO vale — devuelve
    // Math.floor(playbackStepCounter / STEPS), que es EXACTAMENTE el `compas` de aquí
    // (absoluteStep ES playbackStepCounter). Anclar a eso es un no-op que no mueve un
    // solo turno. El ancla real es `autoComposerSongStartStep`, que es donde EMPIEZA la
    // canción; misma fórmula que celta-idiom.js:1117.
    let compasDelTurno = compas;
    const estadoDelMotor = window.state || {};
      const inicioDeLaCancion = Math.max(0, Number(estadoDelMotor.autoComposerSongStartStep) || 0);
      // El cabezal da la vuelta con la ventana y el inicio de canción no: se comparan en el mismo reloj.
      const pasoDelCabezal = Number(estadoDelMotor.playbackStepCounter);
      const alPasoMusical = window.normalizarCompasAlRelojMusical?.paso;
      const pasoActual = alPasoMusical && Number.isFinite(pasoDelCabezal) ? alPasoMusical(pasoDelCabezal) : pasoDelCabezal;
      if (Number.isFinite(pasoActual) && pasoActual >= inicioDeLaCancion) {
        compasDelTurno = Math.max(0, Math.floor((pasoActual - inicioDeLaCancion) / (Number(window.STEPS) || 16)));
      }
    const turno = Math.floor(compasDelTurno / compasesPorTurno);
    let rotativas = ordenadas.slice(fijas);
    const huecos = Math.max(0, presupuesto - fijas);

    // ROTACIÓN QUE MIRA EL ARCO (2026-07-30). Hasta aquí el reparto era `(turno + i) %
    // rotativas.length`: un reloj de cuatro compases CIEGO a la fase y a cuántas notas lleva
    // cada voz. Medido con eval:dramaturgia comparando la correlación densidad↔fase de los
    // clips contra la de lo que suena, eso rompía el arco justo en los géneros donde el
    // material YA respiraba: blues +0,34→−0,22, hardrock +0,26→−0,03, gypsyswing +0,32→0,00,
    // jazz +0,33→+0,08, funk +0,27→+0,03 — los cinco de banda. La causa: en un clímax el
    // reloj podía sacar precisamente la voz más densa (las que llevan más notas suelen ir
    // bajas en PRIORIDAD: pad, strings), y en un valle mantenerla. La densidad que llegaba al
    // altavoz quedaba descorrelacionada del arco, o al revés.
    //
    // Un arreglista no reparte por reloj: en el clímax mete a los que TIENEN algo que decir y
    // en el valle deja a los que dicen poco. Así que:
    //
    //   · FASES EXTREMAS (break / build / drop): la elección la manda la DENSIDAD y NO se
    //     rota. Rotar aquí es justo lo que rompía el arco — un valle en el que la voz densa
    //     entra y sale cada cuatro compases no se oye como un valle, se oye como indecisión.
    //     Un valle tiene que sonar a valle DURANTE TODO EL VALLE.
    //   · FASES NEUTRAS (verse / loop): reparto por turnos, exactamente como antes. Ahí no
    //     hay arco al que seguir y la rotación es lo que da variedad; además es el
    //     comportamiento que el oído aprobó, y no se toca sin razón.
    //
    // La variedad no se pierde: sigue viniendo de las secciones neutras, de que la densidad
    // de cada voz CAMBIA compás a compás (el material se reescribe) y del propio arco.
    const AFINIDAD_POR_SECCION = { break: -1, verse: 0, loop: 0, build: 1, drop: 1 };
    const sentido =(AFINIDAD_POR_SECCION[claveSeccion] || 0);
    if (huecos > 0 && rotativas.length) {
      if (sentido !== 0) {
        const porDensidad = rotativas.slice().sort((a, b) => {
          const diferencia = (notasPorVoz.get(b) || 0) - (notasPorVoz.get(a) || 0);
          // +1 = las densas primero (clímax); −1 = las escasas primero (valle).
          // Empate: manda el orden de PRIORIDAD, que es como venían.
          return sentido > 0 ? diferencia : -diferencia;
        });
        // RED ANTI-HAMBRUNA (2026-08-26, sonda de radio en dnb: strings 117 disparos →
        // 0 sonando). El comentario de los turnos promete "a lo largo de la canción
        // todas entran", pero la elección por densidad se lo salta: una voz SIEMPRE
        // escasa (strings/pad de acordes, 1-2 notas/compás) pierde contra las densas en
        // TODOS los compases de arco — hambruna permanente y cupo del compositor
        // gastado en lo que no suena. Si una rotativa lleva demasiados turnos callada,
        // el ÚLTIMO hueco es suyo; la elección por densidad conserva el resto.
        // Knob: window.DENSIDAD_ANTIHAMBRUNA (turnos de gracia, def 4; false = fuera).
        // SOLO EN CLÍMAX (sentido>0): en el valle la promesa es la contraria — la voz
        // escasa se queda TODO el valle sin oscilar (lo vigila el guardián) — y las
        // densas que callan ahí ya cobran su turno en el arco alto.
        const turnosDeGracia = window.DENSIDAD_ANTIHAMBRUNA === false ? Infinity
          : Math.max(1, Number(window.DENSIDAD_ANTIHAMBRUNA) || 4);
        // El hambre se cuenta desde la última vez PERMITIDA o, si nunca lo fue, desde el
        // primer turno en que se la VIO como candidata (sin esto, en el arranque en frío
        // todas parecían hambrientas y una desplazaba a la densa que el clímax pide).
        for (const voz of rotativas) if (!primerTurnoVisto.has(voz)) primerTurnoVisto.set(voz, turno);
        const referenciaHambre = (t) => ultimoTurnoPermitido.get(t) ?? primerTurnoVisto.get(t) ?? turno;
        const hambrienta = (sentido > 0 && Number.isFinite(turnosDeGracia))
          ? rotativas
            .filter((t) => (turno - referenciaHambre(t)) >= turnosDeGracia)
            .sort((a, b) => referenciaHambre(a) - referenciaHambre(b))[0]
          : null;
        if (hambrienta) permitidas.add(hambrienta);
        for (const voz of porDensidad) {
          if (permitidas.size >= fijas + huecos) break;
          permitidas.add(voz);
        }
      } else {
        for (let i = 0; i < huecos; i += 1) {
          permitidas.add(rotativas[(turno + i) % rotativas.length]);
        }
      }
    }
    // Memoria de turnos para la red anti-hambruna (solo rotativas: las fijas no cuentan).
    for (const voz of permitidas) ultimoTurnoPermitido.set(voz, turno);
    return permitidas;
  }
  // Último turno en que cada voz gobernada tuvo permiso, y primer turno en que se la vio
  // como candidata (para la red anti-hambruna: el hambre se mide desde ahí).
  const ultimoTurnoPermitido = new Map();
  const primerTurnoVisto = new Map();

  window.densidadPermiteVoz = densidadPermiteVoz;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[GobernadorDensidad] cargado');
})();
