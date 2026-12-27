/**
 * AUTO-MIGRATED: ensureAutoDjArrangementSeed (Fase 3)
 */
(function() {
  'use strict';

  // La familia del motor de club vive en EscenasAB (una sola lista).
  const esGeneroDelMotorDeClub = (genero) => Boolean(window.EscenasAB && window.EscenasAB.esGeneroDelMotorDeClub(genero));
  // LA PROTAGONISTA DE LA INTRO ABRE LA CANCIÓN (2026-10-26, asiandub «suena fatal»: el director da la intro a
  // `instrument` —«la voz india sola sobre el drone»— y el escalonado de dos en dos la metía en el compás 8 en las
  // 12 canciones medidas; los primeros 8 compases sonaban a −32 dB, con la protagonista callada y el lead apagado
  // por el propio director). Si el director dice que esta pista lleva la intro, entra en el 0.
  const llevaLaIntro = (trackId) => typeof window.DirectorMusical?.papelDe === 'function'
    && window.DirectorMusical.papelDe((window.state || {}).autoComposerGenre, 'intro', trackId) === 'protagonista';

  // SE DESCUENTA LO QUE RETROCEDE EL RELOJ DE LA CANCIÓN, NO EL CABEZAL (2026-11-02). El arco se mide
  // en el transporte absoluto, que no vuelve con este seek: restar el cabezal adelantaba la canción
  // tantos compases como llevaba la ventana. Sin transporte, el reloj es el propio cabezal.
  const relojDeLaCancion = (state) => (Number.isFinite(Number(state.autoComposerTransportAbsoluteStep))
    ? Number(state.autoComposerTransportAbsoluteStep) : Number(state.playbackStepCounter) || 0);

  function volverAlCompasCeroSinMoverLaCancion(state) {
    const relojAntesDelSalto = relojDeLaCancion(state);
    seekToBar(0);
    const pasosRebobinados = Math.max(0, relojAntesDelSalto - relojDeLaCancion(state));
    const arranqueDeCancion = Number(state.autoComposerSongStartStep);
    if (Number.isFinite(arranqueDeCancion)) {
      state.autoComposerSongStartStep = Math.max(0, arranqueDeCancion - pasosRebobinados);
    }
  }

  function ensureAutoDjArrangementSeed(options = {}) {
    if (typeof arrangementState === "undefined" || !arrangementState || !Array.isArray(arrangementState.clips)) return 0;
    hideWorkspaceWelcomePanel();

    // Rebuild ClipSpatialIndex para evitar colisiones fantasma. Debug Chrome
    // revelo: cualquier mutacion directa de arrangementState.clips (splice,
    // filter) no invalida el index → addClip via ClipUtils.checkClipCollision
    // detecta clips fantasma y rechaza. Tras borrados se quedaba TODO con 0
    // clips nuevos (retorna null siempre). Rebuild antes de sembrar asegura
    // que el index refleja el estado real del array.
    //
    // GATING: el rebuild es O(clips) y runAutoDjBarMaintenance invoca este seed
    // cada 2 bars durante la reproduccion. Reconstruir en cada llamada aunque
    // los clips no hayan cambiado es trabajo redundante en el hot path (causa de
    // los parones/ralentizacion). El index solo rastrea POSICION (trackId,
    // startBar, durationBars); calculamos una firma posicional barata y solo
    // reconstruimos si cambio. Los cambios de patternId no afectan al index, asi
    // que no fuerzan rebuild; altas/bajas/movimientos de clips si cambian la
    // firma → se reconstruye (preservando el fix de colisiones fantasma).
    let spatialSig = arrangementState.clips.length;
    for (const clip of arrangementState.clips) {
      const trackKey = String(clip?.trackId || "").length;
      spatialSig = (spatialSig * 31 + (Number(clip?.startBar) || 0) * 7 + (Number(clip?.durationBars) || 0) + trackKey) | 0;
    }
    if (ensureAutoDjArrangementSeed._lastSpatialSig !== spatialSig) {
      ensureAutoDjArrangementSeed._lastSpatialSig = spatialSig;
      try {
        if (window.ClipSpatialIndex) {
          if (typeof window.ClipSpatialIndex.clear === "function") window.ClipSpatialIndex.clear();
          if (typeof window.ClipSpatialIndex.rebuild === "function") {
            window.ClipSpatialIndex.rebuild(arrangementState.clips);
          } else if (typeof window.ClipSpatialIndex.addClip === "function") {
            for (const clip of arrangementState.clips) {
              window.ClipSpatialIndex.addClip(clip);
            }
          }
        }
        // FIX: getClipById usa window.ClipIndex; si el seed solo reconstruye
        // ClipSpatialIndex, ClipIndex queda obsoleto para clips sembrados por
        // AutoDJ (freeze/edit/context-menu fallaban). Reconstruir ambos índices.
        if (window.ClipIndex && typeof window.ClipIndex.rebuild === "function") {
          window.ClipIndex.rebuild(arrangementState.clips);
        }
      } catch (_err) { window.RedDeFallos?.avisar(_err, "no bloqueante"); }
    }
  
    const songwriterMode = state.autoComposerSongwriterMode !== false;
    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);
    const minSeedHorizonBars = state.playing ? 16 : 12;
    // Sembrar más por delante para evitar sensación de un único clip y ventanas
    // vacías. Tambien respetar la longitud actual del arrangement (loopEnd) —
    // antes el seed solo cubria currentBar+horizon, dejando drums mudos en
    // los tramos antes de currentBar y despues del horizon aunque el loop
    // reprodujera todo el arrangement. Ahora target cubre toda la ventana
    // reproducible.
    const existingLength = Math.max(0, Number(arrangementState.length) || 0);
    // Techo dinamico: antes estaba fijado a 32 bars, lo que hacia que incluso
    // con macro-forma larga el AutoDJ sembrara y loopeara siempre 0..32. Eso
    // protege del crecimiento infinito, pero tambien provoca el reinicio
    // audible que el usuario percibe como "vuelve a empezar". Respetamos la
    // longitud configurada/auto-longform y mantenemos un limite duro razonable.
    const normalizeSongLength = window.normalizeAutoComposerSongLengthBars || ((value) => value);
    const resolveLongFormBars = window.resolveAutoComposerLongFormBars || null;
    const configuredLength = normalizeSongLength(state.autoComposerSongLengthBars);
    const longFormBars = Number(state.autoComposerLongFormBars);
    const requestedSongBars = configuredLength === "auto"
      ? (Number.isFinite(longFormBars) && longFormBars > 0
        ? longFormBars
        : (songwriterMode && typeof resolveLongFormBars === "function"
          ? resolveLongFormBars(64, state.autoComposerSongForm, state.bpm)
          : 64))
      : Number(configuredLength);
    const MAX_ARRANGEMENT_BARS = Math.max(32, Math.min((window.resolveAutoComposerLongFormBars?.techoDeCompases?.(state.autoComposerGenre, 128) || 128), Math.round(Number(requestedSongBars) || 64)));
    // La ventana que de VERDAD recorre el playhead: la longitud del arreglo. La usan tanto el
    // salto de abajo como el compás efectivo de la siembra, para no volver a tener dos
    // referencias distintas (ver las notas de esos dos sitios).
    const largoVentanaSeed = Math.max(1, Math.round(Number(arrangementState.length) || 0) || MAX_ARRANGEMENT_BARS);
    // WRAP DE VENTANA (songwriter, sin loop de worklet): el playhead crecía sin tope
    // más allá del techo (≤128) → la poda borraba TODOS los clips de la ventana y la
    // resiembra los recreaba en 0..targetBars (posiciones que ya no sonarían), en bucle
    // cada 2 compases (churn de CPU/storage + "los clips que se ven no son los que
    // suenan" estructural, con lo audible en manos del fallback "último clip"). Un seek
    // explícito UNA VEZ POR VENTANA (no por resiembra — ese fue el bug de la línea
    // roja) equivale al wrap del loop sin tocar el invariante songwriter-sin-loop de
    // la UI. El contenido se regenera continuamente: no es un reinicio musical.
    // DOS ENVOLTURAS DEL PLAYHEAD, CON REFERENCIAS DISTINTAS (2026-08-10). Este seek saltaba
    // al compás 0 al pasar MAX_ARRANGEMENT_BARS, mientras run-bar-maintenance envuelve con la
    // LONGITUD REAL del arreglo y por módulo. Con un arreglo de 106 compases y el techo en 96,
    // el que mandaba era este: saltaba en el 96 y se comía los compases 96-105 de un tirón —
    // un salto brusco del cabezal, medido como un hueco de 3,6 s en el audio. Y son DOS
    // escritores del mismo reloj con criterios distintos, que es la clase de bug que el
    // proyecto ya arrastra documentada en otros sitios.
    // Ahora la condición usa la misma referencia que la poda y la siembra (`largoVentanaSeed`),
    // así que este seek solo actúa si de verdad se acabó el arreglo — y normalmente ni llega a
    // hacer falta, porque la maintenance ya lo ha envuelto por módulo, sin salto.
    const techoParaElSalto = Math.max(largoVentanaSeed, MAX_ARRANGEMENT_BARS);
    if (songwriterMode && state.playing && currentBar >= techoParaElSalto) {
      // EL WRAP NO ES UN REINICIO MUSICAL — Y EL RELOJ DE CANCIÓN TIENE QUE ENTERARSE
      // (2026-07-26). seekToBar(0) devuelve el cabezal al compás 0 para envolver la ventana,
      // pero playbackStepCounter es TAMBIÉN el reloj del que apply-macro-structure deriva el
      // arco (elapsed = currentStep − autoComposerSongStartStep). Al caer a 0 de golpe, ese
      // elapsed se va a cero y la fase macro salta a 'intro' — que en rock significa solo
      // batería+bajo: guitarras, lead y keys enmudecen (los "parones sin sentido"), la
      // melodía se reinicia al volver (los "cambios repentinos") y el ir y venir de voces
      // ahoga el hilo de audio (los "microparones"). Un síntoma por cada cara del mismo salto.
      // Arreglo: descontar del arranque de canción lo MISMO que rebobinamos, para que el
      // tiempo transcurrido siga siendo continuo a través del wrap. El contenido se regenera
      // igual; lo que se conserva es en qué punto del arco va la canción.
      volverAlCompasCeroSinMoverLaCancion(state);
    }
    // EL HORIZONTE USA EL MISMO TECHO QUE EL SALTO (2026-10-08, «instrument sin NI UN clip» en una canción sí y
    // en otra no, cazado en vivo con un vigía). Con la duración de canción fija en 64 y el arreglo en 256, el
    // cabezal pasa del 64 sin saltar (el salto ya mira `techoParaElSalto`), pero aquí el tope seguía siendo
    // MAX_ARRANGEMENT_BARS: targetBars se clavaba en 64 y toda pista melódica que ya llegaba al 64 se saltaba
    // hasta la vuelta del 256 (medido: instrument terminaba en el 64 con el cabezal en el 96; las demás las
    // estiran otros caminos). Knob: window.HORIZONTE_CON_EL_TECHO_DEL_SALTO = false (el tope de antes).
    const techoDelHorizonte = window.HORIZONTE_CON_EL_TECHO_DEL_SALTO === false ? MAX_ARRANGEMENT_BARS : techoParaElSalto;
    const targetBars = Math.min(
      techoDelHorizonte,
      Math.max(
        8,
        Number(options.bars) || 8,
        existingLength,
        // Solo aumentar por horizon si aun no llegamos al techo
        currentBar >= techoDelHorizonte ? 0 : currentBar + minSeedHorizonBars
      )
    );
    if (arrangementState.length < targetBars) {
      setArrangementLength(targetBars);
    }
    // VENTANA VIVA DE SIEMBRA (arbitraje siembra↔poda, 2026-07-10): sembrar
    // SIEMPRE desde 0 hasta targetBars peleaba con la poda de mantenimiento —
    // en modo lineal (songwriter, sin lazo) la poda conserva solo
    // [playhead−16, playhead+32] y esta resiembra recreaba cada tick los
    // compases ya sonados (detrás) y los de más allá del horizonte (delante):
    // medido en vivo 419→146→419 clips cada 2 compases, para siempre (churn de
    // CPU + localStorage ×4). Los compases a la espalda del playhead no vuelven
    // a sonar (hasta el wrap, que ya resetea currentBar a 0 y re-cubre desde 0
    // solo), así que la siembra se limita a la VENTANA VIVA, espejo de la poda:
    // todo el lazo si hay lazo activo; [playhead−2, playhead+32] en lineal.
    const loopLenSeed = (Number(arrangementState.loopEnd) || 0) - (Number(arrangementState.loopStart) || 0);
    const loopActivoSeed = Boolean(arrangementState.loopEnabled) && loopLenSeed > 1;
    // LA SIEMBRA Y LA PODA TIENEN QUE HABLAR DEL MISMO COMPÁS (2026-08-10, oído: "los
    // espacios son un BUG, vacían el arrangement y reinician cosas… de pronto para la melodía
    // y la percusión y corta todo", recurrente). Aquí se envolvía el compás contra
    // MAX_ARRANGEMENT_BARS y la poda de run-bar-maintenance lo envuelve contra la LONGITUD
    // REAL del arreglo. Cuando las dos no coinciden —y no coinciden en cuanto el arreglo
    // crece por encima del techo: medido `arreglo 106` con MAX en 96— cada uno cree que
    // estamos en un compás distinto: con el playhead en el 99, la siembra sembraba en 0..32 y
    // la poda conservaba [83..131], así que borraba justo lo recién sembrado y el compás que
    // sonaba se quedaba SIN NINGÚN CLIP.
    //
    // Medido con la sonda de parones (npm run eval:parones):
    //   t=213,1s c99  ventana [83..131]: 119→66 · borrados en 0..80 · cubren el compás: 3
    //   t=221,4s c103 ventana [87..135]: 101→48 · borrados en 0..84 · cubren el compás: 0
    // y en el audio, silencios de 1,8-2,4 s a −64 dB en los compases impares, uno cada 4,3 s.
    // Es la tercera vez que este churn siembra↔poda se caza (los comentarios de la poda
    // narran las dos anteriores); esta vez la puerta era la referencia de envoltura.
    const barEfectivoSeed = (songwriterMode && currentBar >= largoVentanaSeed)
      ? (currentBar % largoVentanaSeed)
      : currentBar;
    // Horizonte por PESO de género (espejo de run-bar-maintenance): los orquestales
    // de voz pesada viven con ventana corta (+16) — classical se congelaba con el
    // régimen de +32 (peso-de-voz × clips, reproducido 2026-07-11).
    const esGeneroPesadoSeed = /^(classical|orchestral|cinematic)$/.test(String(state.autoComposerGenre || "").toLowerCase());
    const horizonteSeedBars = Number(options.soloLosPrimeros) > 0 ? Number(options.soloLosPrimeros) : (esGeneroPesadoSeed ? 16 : 32);
    // NO HAY AGUJERO DETRÁS DEL PLAYHEAD — comprobado con contadores (2026-08-09). Se
    // sospechó que la siembra perdía una carrera contra el playhead y dejaba mudo el tramo
    // que va del compás 16 en adelante, porque midiendo el arreglo AL FINAL de la sesión esos
    // compases no tenían ni un clip. Es un ARTEFACTO DE LA PODA: la ventana viva conserva
    // [playhead−16, playhead+32], así que lo que quedó a la espalda ya está borrado cuando
    // uno mira. Los contadores lo dejaron claro: la siembra corre cada 2 compases, su rango
    // cubre la zona (playhead 17 → siembra [14..34]) y addClip devuelve OK ahí.
    // Y medido EN VIVO, anotando cada compás en el instante en que el playhead lo pisa: no
    // hay un solo compás sin notas. Para medir huecos de verdad hay que muestrear mientras
    // suena (scratchpad/hueco-en-vivo.js), nunca leer el arreglo al final.
    const seedStartBar = loopActivoSeed ? 0 : Math.max(0, (Math.floor(barEfectivoSeed / 2) * 2) - 2);
    const seedEndBar = loopActivoSeed ? targetBars : Math.min(targetBars, barEfectivoSeed + horizonteSeedBars);
    // PRESUPUESTO DE CREACIÓN por llamada (2026-07-11, "cambio brusco con parón"):
    // tras un cambio de género la poda inter-género tira los clips melódicos viejos
    // y esta siembra RE-CREABA toda la ventana en UN tick (~150 addClip+audibilidad
    // = el pico de 200-330 ms medido = el parón audible de la transición). Con el
    // presupuesto, el primer tick cubre lo INMEDIATO junto al playhead (el bucle va
    // por compás ascendente desde seedStartBar) y la cadencia de 2 compases completa
    // el resto — mismo patrón que maxRegenPorTick. Knob: window.SEED_CREATE_BUDGET.
    let presupuestoCrear = Math.max(8, Number(window.SEED_CREATE_BUDGET) || 40);
    if (!arrangementState.enabled) {
      toggleArrangementMode(true);
    }
  
    const createdTracks = ensureAutoDjArrangementComposerTracks({ genre: state.autoComposerGenre });
    const desiredTrackBlueprints = [
      ...getAutoDjFoundationTrackBlueprints(state.autoComposerGenre),
      ...getAutoDjComposerTrackBlueprints(state.autoComposerGenre),
    ];
  
    // Obtener TODOS los tracks disponibles (no solo los 5 básicos)
    const allTrackIds = [...new Set([
      ...(Array.isArray(TRACKS) ? TRACKS : []),
      ...(Array.isArray(arrangementState.tracks) ? arrangementState.tracks.map((track) => String(track.id || "").trim()) : []),
      ...desiredTrackBlueprints.map((entry) => String(entry?.id || "").trim()),
    ].filter(Boolean))];
  
    // Categorizar tracks por tipo para mejor distribución
    const drumTracks = ["kick", "snare", "hihat", "clap"].filter((id) => allTrackIds.includes(id));
    const bassTracks = ["bass"].filter((id) => allTrackIds.includes(id));
    const melodicTracks = allTrackIds.filter((id) =>
      !drumTracks.includes(id) && !bassTracks.includes(id) &&
      (id.includes("synth") || id.includes("lead") || id.includes("pad") ||
       id.includes("keys") || id.includes("melody") || id.includes("chord") ||
       id.includes("inst_track") || id.includes("perc") ||
       id.includes("guitar") || id.includes("brass") || id.includes("string") ||
       id.includes("arp") || id.includes("reese") ||
       // eval:balance 2026-07-09 "instrument/flute SIN-NOTAS": el filtro conocía
       // 'inst_track' pero NO 'instrument' a secas (el slot melódico principal),
       // ni los vientos/cuerdas étnicos con escritor propio. Misma clase de bug
       // que ney/qanun/winds en el selector de score.
       id === "instrument" || id.includes("flute") || id.includes("ney") ||
       id.includes("oud") || id.includes("winds") || id.includes("qanun") ||
       id.includes("organ") || id.includes("rhythm"))
    );
    const preferredMelodicIds = desiredTrackBlueprints
      .map((entry) => String(entry?.id || "").trim())
      .filter(Boolean)
      .filter((id) => !drumTracks.includes(id) && !bassTracks.includes(id))
      .filter((id) => allTrackIds.includes(id));
    // SOLO PISTAS REALES del arrangement (eval:balance 2026-07-09 "flute SIN-NOTAS"):
    // allTrackIds mezcla la lista GLOBAL de tracks con las del blueprint, así que
    // candidatas fantasma (chords/keys/melody en celtic) puntuaban alto, ganaban
    // plaza en el tope… y luego addClip fallaba en silencio porque el track no
    // existe → las reales (flute) perdían su plaza contra fantasmas.
    const realArrangementTrackIds = new Set(
      (Array.isArray(arrangementState.tracks) ? arrangementState.tracks : [])
        .map((track) => String(track?.id || "").trim()).filter(Boolean),
    );
    // EL INVITADO QUE NADIE LLAMÓ (2026-08-28, el usuario en synthwave: "los instrumentos
    // van a distinto rollo, no dicen lo mismo"). Medido con SessionLedger.vanAUna: la
    // pista `instrument` salía en los CUATRO peores roces del género (33 % y 29 % de
    // ataques simultáneos a semitono o tritono) — y el blueprint de synthwave no la
    // declara: sus voces son lead, pad, arp, synth_stab y perc.
    //
    // `instrument` es el slot melódico GENÉRICO del núcleo: existe en `arrangementState
    // .tracks` para todos los géneros, y como el filtro de arriba lo admite por nombre,
    // se colaba en la siembra de cualquiera que tuviera cupo libre. En los géneros que SÍ
    // lo declaran (la mayoría de los étnicos y de banda) es su voz principal y debe
    // seguir entrando; en los que no, es una voz sin timbre decidido ni papel asignado
    // componiendo por libre encima de las demás. Eso no es una capa extra: es otro músico
    // tocando otra canción en la misma sala.
    //
    // Solo se filtra ESTA pista y solo cuando el género declara un blueprint melódico
    // propio: los géneros sin blueprint siguen contando con ella como voz de relleno.
    const blueprintDeclaraInstrument = preferredMelodicIds.includes("instrument");
    const hayBlueprintMelodico = preferredMelodicIds.length > 0;
    const melodicTracksFiltradas = (blueprintDeclaraInstrument || !hayBlueprintMelodico)
      ? melodicTracks
      : melodicTracks.filter((id) => id !== "instrument");

    const orderedMelodicTracks = [...new Set([...preferredMelodicIds, ...melodicTracksFiltradas])]
      .filter((id) => realArrangementTrackIds.has(id));
  
    // Tracks principales: TODOS los drums + bass para sonido completo estilo Suno
    const coreTracks = [...drumTracks, ...bassTracks].filter((id) => allTrackIds.includes(id));
    // Tracks adicionales: más melódicas para riqueza armónica. Antes max=3 —
    // resultado: 1-2 capas y sensacion de produccion pobre. Ahora max=5
    // (lead + pad + arp + stab + strings/chords segun blueprint del genero).
    const genreKey = String(state.autoComposerGenre || "").toLowerCase();
    // Caps subidos (+1 cada uno): el usuario "suena vacío / pocas capas". Más voces
    // simultáneas = más lleno. El cap real lo limita la longitud del blueprint (min abajo).
    let genreExtraTrackCap = 6;
    if (/(industrial|hardtechno|gabber|hardcore)/.test(genreKey)) genreExtraTrackCap = 4;
    else if (/(techno|minimal|acid)/.test(genreKey)) genreExtraTrackCap = 4;
    else if (/(house|deephouse|techhouse)/.test(genreKey)) genreExtraTrackCap = 4;
    else if (/(drumandbass|dubstep|breakbeat)/.test(genreKey)) genreExtraTrackCap = 4;
    else if (/(trap|drill|hiphop|reggaeton|afrobeats)/.test(genreKey)) genreExtraTrackCap = 4;  // 3→4: urbanos sonaban delgados (pocas capas)
    else if (genreKey === "balkan") genreExtraTrackCap = 3;
    const maxExtraTracks = Math.min(genreExtraTrackCap, orderedMelodicTracks.length);
    let extraTracks = selectAutoDjMelodicSeedTracks(orderedMelodicTracks, maxExtraTracks);
    if (genreKey === "balkan") {
      const canonBalkan = ["lead", "brass", "chords"];
      extraTracks = canonBalkan.filter((id) => orderedMelodicTracks.includes(id));
    }

    // METAL PERC (industrial/hardtechno/gabber/hardcore): el track 'perc' tiene escritor MIDI
    // propio (IndustrialMetalPerc en refresh-managed-clip-midi) y su instrumento resuelve a
    // 'metal-perc' (yunque/brake drum VCSL), NO a un lead synth → no reabre la regresión
    // histórica de "perc afinada sonando a synth lead". PERO su roleScore en el seeder es 0,
    // así que nunca se sembraba como clip melódico y la capa "Metal Perc" del blueprint quedaba
    // MUDA. La forzamos aquí (genre-scoped) para que EXISTA un clip managed; el barrido unificado
    // y la maintenance (que ya contemplan 'perc') lo rellenan con el clang metálico cada compás.
    // Los TIMBALES de orchestral (2026-08-26) llegan por esta misma puerta y por la misma
    // razón: `perc` tiene roleScore 0 en el seeder, así que sin forzarlo no existiría clip
    // que rellenar y los timbales quedarían mudos igual que el clang industrial. El banco
    // `timpani` tampoco es un synth lead, así que no reabre la regresión "perc afinada".
    if ((/(industrial|hardtechno|gabber|hardcore|orchestral|cinematic|fusion)/.test(genreKey))
        && orderedMelodicTracks.includes("perc")
        && !extraTracks.includes("perc")) {
      extraTracks.push("perc");
    }

    // FUSIÓN: EL ARP ES EL MOTOR, NO UN CANDIDATO (2026-08-27, cazado en vivo con
    // debugArrangementPlaybackNow: arp SIN CLIP con fader sano — el seeder elige 6 de 8
    // pistas por roleScore y el arp perdía la plaza contra keys/chords según el sorteo).
    // "el rave melódico ES un arpegio" (cabecera del blueprint): sin arp no hay mitad electrónica.
    // Garantizado como el canon de balkan — fuera del tope, siempre que la pista exista.
    if (genreKey === "fusion"
        && orderedMelodicTracks.includes("arp")
        && !extraTracks.includes("arp")) {
      extraTracks.push("arp");
    }
    // LA VOZ Y LA SEGUNDA VOZ DE LA MEZCLA, FUERA DEL TOPE (2026-10-06, capas-del-alma): al ganar la base
    // la pista `segunda_voz`, el tope de techno (4) la sorteaba contra pad/chords/texture y la garantía del
    // mapa se gastaba en ella: `instrument` —la voz— se quedó SIN CLIPS (medido: techno + arabic sin
    // instrument). Con reparto activo, la pista en la que canta la base y la segunda voz entran siempre.
    if (window.RepartoDePapeles && window.RepartoDePapeles.actual().activo) {
      for (const pistaDeLaMezcla of [window.RepartoDePapeles.pistaDeVozDe(genreKey), "segunda_voz", "maquina", "banda_del_alma"]) {
        if (pistaDeLaMezcla && realArrangementTrackIds.has(pistaDeLaMezcla) && !extraTracks.includes(pistaDeLaMezcla)) extraTracks.push(pistaDeLaMezcla);
      }
    }

    // LA GUITARRA METAL, FUERA DEL TOPE (2026-10-08, guitarra-metal-de-los-duros.js): solo en las canciones que la
    // traen; si no, el tope de 4 la sortearía contra pad/chords/texture y el guitarrazo no llegaría a sonar.
    if (window.GuitarraMetalDeLosDuros && window.GuitarraMetalDeLosDuros.ventana()
        && realArrangementTrackIds.has("guitarra_metal") && !extraTracks.includes("guitarra_metal")) extraTracks.push("guitarra_metal");

    // GARANTÍA DEL MAPA (eval:balance 2026-07-09 "flute/instrument SIN-NOTAS"):
    // pistas que el mapa explícito pista→instrumento del género DECLARA (flute
    // celta, ney árabe…) entran aunque el tope de score las corte — el género las
    // quiere sonando por definición. Máx +2 para no inflar la mezcla; qué suena
    // de verdad en cada sección lo siguen decidiendo el plan y la orquestación.
    if (typeof getGenreTrackInstrument === "function") {
      let extrasDelMapa = 0;
      const candidatosMapa = [...new Set([...orderedMelodicTracks, ...allTrackIds])]
        .filter((id) => realArrangementTrackIds.has(id))
        .filter((id) => !drumTracks.includes(id) && !bassTracks.includes(id)
          && !/(theremin|sawblade|kick|snare|hihat|clap|tom|cymbal|808)/.test(String(id).toLowerCase()));
      for (const trackId of candidatosMapa) {
        if (extrasDelMapa >= 2) break;
        if (extraTracks.includes(trackId)) continue;
        const instrumentoDeclarado = getGenreTrackInstrument(genreKey, trackId);
        if (instrumentoDeclarado && instrumentoDeclarado !== "none") {
          extraTracks.push(trackId);
          extrasDelMapa += 1;
        }
      }
    }

    const allTracksToUse = [...coreTracks, ...extraTracks]; // Sin límite artificial
    if (allTracksToUse.length === 0) return 0;

    // De fondo si se puede (run-bar-maintenance.js): la siembra de un cambio de género rellena
    // decenas de clips de golpe y corre dentro del tick del reloj. `vacio` = se rellena aunque ya
    // suene, y en el acto si suena en menos de dos compases.
    const seRellenaComoMelodica = (clip, tid = String(clip?.trackId || "").toLowerCase()) => !(drumTracks.includes(tid) || bassTracks.includes(tid) || /(kick|snare|hihat|clap|tom|drum|perc|bass|808)/.test(tid));
    const refreshCreatedMelodicClip = (clip, { vacio = false, descartarSiFalla = false } = {}) => {
      if (!clip || typeof window.refreshAutoDjManagedClipMidi !== "function" || !seRellenaComoMelodica(clip)) return;
      const regenerar = () => {
        let relleno = true; // sin relleno, el clip confirmado sin componer se va (como lo descartaba la confirmación)
        try { relleno = window.refreshAutoDjManagedClipMidi(clip); } catch (_err) { window.RedDeFallos?.avisar(_err, 'refreshAutoDjManagedClipMidi'); }
        if (descartarSiFalla && relleno === false) window.discardArrangementClipSilently?.(clip);
      };
      if (window.RegeneracionDeFondo) window.RegeneracionDeFondo.regenerarSegunElCompas(clip, regenerar, { aunqueSuene: vacio });
      else regenerar();
    };
  
    let created = 0;
    const seededCoreTracks = [];
    const seededExtraTracks = [];
  
    // Para tracks principales (drums/bass): clips continuos desde bar 0.
    // Antes usabamos lastTrackEndBar → si habia clips viejos de otro genero
    // (persistidos de storage o clips de genero anterior que quedaron),
    // el seed arrancaba donde terminaban los viejos, dejando bars 0-X
    // sin cobertura del genero actual y con clips incoherentes detras.
    // Ahora: los drums siempre cubren bar 0..targetBars. Los overlaps con
    // clips viejos los limpia cleanupAutoDjOverlappingClips al final.
    coreTracks.forEach((trackId) => {
      const basePatternId = Number(state.selectedPatternIndex?.[trackId]) || 0;
      // Asegurar que los tracks de base tengan contenido basado en el género
      const patternId = ["kick", "snare", "hihat", "clap"].includes(trackId)
        ? ensureAutoDjDrumSeedPattern(trackId, basePatternId, Number(state.autoComposerIntensity) || 0.58)
        : trackId === "bass" && typeof ensureAutoDjBassSeedPattern === "function"
          ? ensureAutoDjBassSeedPattern(trackId, basePatternId, Number(state.autoComposerIntensity) || 0.58)
        : basePatternId;
      seededCoreTracks.push(trackId);
      // La batería ALTA de la cara (la balada que crece: el tramo quieto y, en lo alto, el 4×4): los clips que
      // caen en build/peak/drop/chorus/final llevan su patrón. Sin cara que la declare, nada cambia.
      const patronAlto = typeof ensureAutoDjDrumSeedPattern?.patronAltoDeLaCara === 'function'
        && ["kick", "snare", "hihat", "clap"].includes(trackId)
        ? ensureAutoDjDrumSeedPattern.patronAltoDeLaCara(trackId) : null;
      const patronDelCompas = (compas) => {
        if (!Number.isFinite(patronAlto) || typeof window.getAutoComposerPhaseAtBar !== 'function') return patternId;
        const fase = String((window.getAutoComposerPhaseAtBar(compas) || {}).key || '').toLowerCase();
        return /(build|peak|drop|chorus|final)/.test(fase) ? patronAlto : patternId;
      };
      // Enfoque idempotente: para cada bar par [0, 2, ..., targetBars), si
      // ya existe un clip managed de este track en ese startBar, actualizar
      // su patternId al nuevo (género actual). Si no existe, crear.
      // Antes hacíamos splice manual + addClip, pero el ClipSpatialIndex no
      // se invalidaba → addClip detectaba colisiones fantasma y retornaba
      // null. Este enfoque evita el problema y preserva clips audibles.
      const existingByStartBar = new Map();
      // Si la CARA impone batería, TODOS los clips de batería del motor en la ventana la llevan, no
      // solo los de la rejilla par: los medios clips que parten las microvariaciones conservaban el
      // patrón de la canción anterior (medido: caja en 4 y 14 en el verso quieto de la balada que crece,
      // una variante vieja de la base de fusión). Sin cara que imponga, todo sigue como estaba.
      const caraImponeBateria = ["kick", "snare", "hihat", "clap"].includes(trackId)
        && true
        && Boolean((state.autoComposerSongRecipe || {}).drumVariant)
        && String((state.autoComposerSongRecipe || {}).genre || '').toLowerCase() === String(state.autoComposerGenre || '').toLowerCase();
      for (const clip of arrangementState.clips) {
        if (!clip || !window.esClipReescribiblePorElMotor(clip)) continue;
        if (String(clip.trackId || "") !== trackId) continue;
        existingByStartBar.set(Number(clip.startBar) || 0, clip);
        const inicioDelClip = Number(clip.startBar) || 0;
        if (caraImponeBateria && inicioDelClip >= seedStartBar && inicioDelClip < seedEndBar) {
          const patronQueToca = patronDelCompas(inicioDelClip);
          if (clip.patternId !== patronQueToca) { clip.patternId = patronQueToca; clip.modifiedAt = Date.now(); }
        }
      }
      for (let startBar = seedStartBar; startBar < seedEndBar; startBar += 2) {
        const existing = existingByStartBar.get(startBar);
        const patronDeEsteClip = patronDelCompas(startBar);
        if (existing) {
          // Actualizar patternId del clip existente al pattern del género actual
          if (existing.patternId !== patronDeEsteClip) {
            existing.patternId = patronDeEsteClip;
            existing.modifiedAt = Date.now();
          }
          continue;
        }
        // El mapa de idempotencia solo ve clips en la REJILLA PAR (startBar
        // exacto). Pero el continuity-guard crea starters de 16 bars en
        // currentBar arbitrario y el bridge melódico clips en bar impar →
        // solapan este hueco sin estar en el mapa. Antes addClip colisionaba
        // y mostraba "Ya existe un clip en esa posición" en bucle en CADA
        // resiembra (cada 2 compases, móvil atascado). El solape ya es
        // cobertura: saltar el hueco sin intentar crear.
        if (typeof canPlaceAutoDjArrangementClip === "function"
            && !canPlaceAutoDjArrangementClip(trackId, startBar, 2, null)) {
          continue;
        }
        if (presupuestoCrear <= 0) break; // crear cuesta; actualizar patternId no
        const clip = addClip(trackId, patronDeEsteClip, startBar, 2, { silent: true });
        if (clip && !isAudioArrangementClip(clip)) {
          window.ClipOwnership.marcarComoDelMotor(clip);
          try {
            ensureAutoDjManagedClipAudibility(clip, Number(state.autoComposerIntensity) || 0.58);
          } catch (_err) { window.RedDeFallos?.avisar(_err, "no bloqueante"); }
          created += 1;
          presupuestoCrear -= 1;
        }
      }
    });
  
    // Para tracks melódicos: clips con variación (no todos al mismo tiempo)
    const anchorTrackId = preferredMelodicIds.find((trackId) => extraTracks.includes(trackId)) || extraTracks[0] || "";
    extraTracks.forEach((trackId, trackIndex) => {
      const isAnchor = trackId === anchorTrackId;
      // Usar cache O(1) en lugar de reduce O(n) para evitar stutter en scheduler
      const lastTrackEndBar = typeof getLastClipEndBarForTrack === "function"
        ? getLastClipEndBarForTrack(trackId)
        : arrangementState.clips.reduce((maxEnd, clip) => {
            if (!clip || isAudioArrangementClip(clip) || String(clip.trackId || "") !== trackId) return maxEnd;
            const clipStart = Number(clip.startBar) || 0;
            const clipDur = Math.max(1, Number(clip.durationBars) || 1);
            return Math.max(maxEnd, clipStart + clipDur);
          }, 0);
      // El ANCHOR (lead / voz melódica principal) NO se salta aunque ya tenga clips
      // por delante: DEBE cubrir desde bar 0 para que la melodía suene desde el inicio.
      // Sin esto, los clips del lead quedaban a partir de lastTrackEndBar (bar 26+ tras
      // varias resiembras) → el playhead no encontraba clip activo → sampleHits=0 → "no
      // hay melodía". Los demás tracks sí respetan lastTrackEndBar (entran escalonados).
      if (!isAnchor && lastTrackEndBar >= targetBars) return;
      const basePatternId = Number(state.selectedPatternIndex?.[trackId]) || 0;
      const primaryPatternId = ensureAutoDjMelodicSeedPattern(trackId, basePatternId, Number(state.autoComposerIntensity) || 0.58);
      const secondaryPatternId = buildAutoDjArrangementPatternVariant(trackId, primaryPatternId, Math.max(0.5, Number(state.autoComposerIntensity) || 0.58));
      seededExtraTracks.push(trackId);
      const preferredIndex = preferredMelodicIds.indexOf(trackId);
      const earlyPreferred = preferredIndex >= 0 && preferredIndex < 2;
      let earlyEntryBar = earlyPreferred ? preferredIndex * 2 : Math.min(trackIndex * 2, Math.floor(targetBars / 2));
      // …Y EN EL CLUB LA CAPA NUEVA ENTRA EN EL CAMBIO DE FRASE (2026-10-24, mismo knob que el hueco de abajo). El
      // escalonado de dos en dos es de banda: el pluck de tech house (pista 5) entraba en el compás 10. Un DJ mete la
      // capa en el 1 de la frase: la entrada se redondea al múltiplo de 8 siguiente (2 → 8, 10 → 16).
      if (!isAnchor && esGeneroDelMotorDeClub(state.autoComposerGenre)
          && window.HUECO_DE_CLUB_AL_FINAL_DE_FRASE !== false) {
        earlyEntryBar = Math.ceil(earlyEntryBar / 8) * 8;
      }
      if (!isAnchor && llevaLaIntro(trackId)) earlyEntryBar = 0;
      // El escalonado es la entrada de la PRIMERA canción. Una ventana nueva del arreglo empieza a mitad de canción, a
      // menudo en el pico: ahí nadie vuelve a entrar de dos en dos compases (12-25).
      // Con el reloj por detrás de ese inicio, el apunte es de la sesión anterior (Stop y Play, arrancar la radio) y la
      // canción empieza de verdad: entra escalonada.
      const inicioDeLaVentana = Number(state.autoComposerWindowStartBar) || 0;
      if (inicioDeLaVentana > 0 && relojDeLaCancion(state) >= inicioDeLaVentana * STEPS) earlyEntryBar = 0;
      // Anchor: SIEMPRE desde bar 0 hasta el final de la ventana (cobertura total de
      // la melodía principal). Resto: entran escalonados desde lastTrackEndBar.
      // Clamp a la VENTANA VIVA (ver arriba): el anchor "desde bar 0" solo tiene
      // sentido al inicio de canción — con el playhead avanzado, bar 0 ya no
      // volverá a sonar y re-sembrarlo era parte del churn siembra↔poda.
      const entryBar = Math.max(seedStartBar, isAnchor ? 0 : Math.max(lastTrackEndBar, earlyEntryBar));
      const exitBar = Math.min(seedEndBar, isAnchor
        ? targetBars
        : Math.max(targetBars - trackIndex * 2, entryBar + 4));

      // Idempotencia para el anchor: si ya existe un clip managed en ese startBar (de
      // una resiembra previa), no duplicar. Garantiza cobertura 0..targetBars sin
      // acumular clips (igual que los core drums/bass).
      const anchorExistingByStartBar = new Map();
      if (isAnchor) {
        for (const clip of arrangementState.clips) {
          if (!clip || !window.esClipReescribiblePorElMotor(clip) || String(clip.trackId || "") !== trackId) continue;
          anchorExistingByStartBar.set(Number(clip.startBar) || 0, clip);
        }
      }

      // Interleaving: tracks no-anchor dejan huecos intencionales para que el
      // arrangement no suene "todo encendido siempre". El anchor toca continuo.
      for (let startBar = entryBar; startBar < exitBar; startBar += 2) {
        if (isAnchor) {
          if (anchorExistingByStartBar.has(startBar)) continue; // ya cubierto
        } else {
          const barPair = Math.floor(startBar / 2);
          // LOS HUECOS SON INTENCIONALES, PERO COINCIDÍAN (2026-08-09, oído: "hay canciones
          // con muchos espacios… algunos pueden estar bien pero parece excederse a veces").
          // Que cada pista calle un par de compases está bien pensado y se queda. El problema
          // era el módulo FIJO de 4: las pistas cuyos índices se diferencian en 4 caen SIEMPRE
          // a la vez y SIEMPRE en el mismo punto de la frase, así que con 5-6 melódicas hay
          // garantizado un bache doble cada 8 compases. Medido en vivo, compás a compás: la
          // densidad se desploma de ~40 notas y 6 pistas a 7-12 notas y 2-3 pistas en los
          // compases 6-7, 14-15 y 22-23 — siempre faltando `chords` e `instrument`, que es lo
          // que se oye como un corte.
          //
          // Con el módulo igual al número de pistas melódicas, en cada par calla EXACTAMENTE
          // UNA y va rotando: se conserva la respiración (y hasta se reparte mejor, porque
          // ahora a cada pista le toca su turno) sin que se junten dos. La densidad sube de
          // 3/4 a (n−1)/n, que con 6 pistas es 83 %.
          // módulo 4 de antes.
          // …Y EL ACOMPAÑAMIENTO NO ENTRA EN EL SORTEO. Medido compás a compás, el bache
          // aparece EXACTAMENTE cuando calla `chords`: con él, 19-41 notas; sin él, 6-18. No
          // es cuestión de cuántas pistas callan sino de cuál — `chords` es el motor
          // rítmico-armónico y aporta unas 20 notas por compás, así que su hueco no se oye
          // como respiración sino como un corte. Que alternen strings, instrument o lead sí
          // suena a arreglo vivo; que se vaya el acorde de fondo, no: en música de baile es
          // continuo.
          const esAcompanamientoContinuo = /^(chords|keys|harmony)$/.test(String(trackId || '').toLowerCase());
          if (!esAcompanamientoContinuo) {
            // ROTATIVO REVERTIDO (2026-08-10, oído: "el arrangement va super raro, van
            // cambiando las pistas que se están reproduciendo"). Poner el módulo igual al
            // número de pistas hacía que en cada par callara una DISTINTA, rotando entre
            // todas: sobre el papel reparte mejor la respiración, pero en la práctica todas
            // las pistas entran y salen sin parar y se ve —y se oye— inquieto. El patrón fijo
            // de 4 es estable: callan siempre las mismas posiciones. Lo que sí se queda es
            // sacar el acompañamiento del sorteo, que es lo que quitó los baches de densidad
            // (medido: edm no baja de 18 notas por compás, house de 20; antes caían a 7 y 4).
            // window.INTERLEAVE_ROTATIVO = true lo devuelve.
            const totalExtras = Math.max(1, extraTracks.length);
            // EN EL CLUB, EL HUECO VA AL FINAL DE LA FRASE (2026-10-24, motor de club, objeto «bucle»). Medido
            // con el arnés: el módulo fijo de 4 sobre el compás ABSOLUTO callaba el pluck de tech house en los
            // compases 5-6 de cada 8 (entradas en «sección+6, +14, +22»), en mitad de la frase. Un DJ no quita
            // una capa ahí: la quita en los dos últimos compases antes del cambio, y vuelve en el 1 de la frase
            // nueva, que es lo que hace que el cambio se oiga. Se cuenta desde el inicio de la sección (el mismo
            // criterio que EscenasAB) y las pistas se reparten: la mitad respira antes del cambio de 8 y la otra
            // mitad antes del de 16, así que nunca se van todas a la vez. Knob: HUECO_DE_CLUB_AL_FINAL_DE_FRASE.
            if (esGeneroDelMotorDeClub(state.autoComposerGenre)
                && window.HUECO_DE_CLUB_AL_FINAL_DE_FRASE !== false) {
              const faseDelCompas = (typeof window.getAutoComposerPhaseAtBar === "function")
                ? String(window.getAutoComposerPhaseAtBar(startBar)?.key || '') : '';
              const inicioDeSeccion = (window.EscenasAB && typeof window.EscenasAB.inicioDeLaSeccion === "function")
                ? window.EscenasAB.inicioDeLaSeccion(startBar, faseDelCompas) : 0;
              const largoDeFrase = trackIndex % 2 === 0 ? 16 : 8;
              const posicionEnFrase = ((startBar - inicioDeSeccion) % largoDeFrase + largoDeFrase) % largoDeFrase;
              if (posicionEnFrase === largoDeFrase - 2) continue;
            } else {
              const moduloHueco = 4;
              const phaseMask = (barPair + trackIndex) % moduloHueco;
              if (phaseMask === moduloHueco - 1) continue;
            }
          }
        }
        const useSecondary = ((Math.floor(startBar / 2) + trackIndex) % 2) === 1;
        const patternId = useSecondary ? secondaryPatternId : primaryPatternId;
        // Mismo guard que en core: un bridge en bar impar o un starter largo
        // solapan sin estar en anchorExistingByStartBar → saltar, no colisionar.
        if (typeof canPlaceAutoDjArrangementClip === "function"
            && !canPlaceAutoDjArrangementClip(trackId, startBar, 2, null)) {
          continue;
        }
        if (presupuestoCrear <= 0) break; // presupuesto compartido con el core
        const clip = addClip(trackId, patternId, startBar, 2, { silent: true });
        // En directo no compone la confirmación sino UNA vez la cola; llega VACÍO, así que se rellena aunque ya suene.
        const rellenoDeFondo = Boolean(clip && window.RegeneracionDeFondo?.estaActiva?.() && seRellenaComoMelodica(clip));
        if (commitAutoDjManagedClip(clip, Number(state.autoComposerIntensity) || 0.58, { rellenoDeFondo })) {
          refreshCreatedMelodicClip(clip, { vacio: rellenoDeFondo, descartarSiFalla: rellenoDeFondo });
          created += 1;
          presupuestoCrear -= 1;
        }
      }
    });
  
    if (created > 0 || createdTracks > 0) {
      ensureAutoDjAudibleStarterClips({ startBar: 0, intensity: Number(state.autoComposerIntensity) || 0.58 });
      if (typeof window.refreshAutoDjManagedClipMidi === "function" && Array.isArray(arrangementState.clips)) {
        for (const clip of arrangementState.clips) {
          if (!clip || !window.esClipReescribiblePorElMotor(clip) || isAudioArrangementClip(clip)) continue;
          const tid = String(clip.trackId || "").toLowerCase();
          if (/(kick|snare|hihat|clap|tom|drum|perc|bass|808)/.test(tid)) continue;
          const midi = clip.midiClipId && typeof getMidiClip === "function" ? getMidiClip(clip.midiClipId) : null;
          const hasTrace = Boolean(midi?.__compositionTrace || clip.__compositionTrace);
          const vacio = !midi || !Array.isArray(midi.notes) || midi.notes.length === 0;
          // Un silencio firmado por su escritor no es un clip por rellenar (2026-12-10, autodj-arrangement-health.js).
          if (vacio && hasTrace && midi && (midi.__silencioFirmado === true
            || (typeof midi.__silencioFirmado === 'string' && window.CapasDelAlma && window.CapasDelAlma.silencioVigente(clip, midi)))) continue;
          if (vacio || !hasTrace) refreshCreatedMelodicClip(clip, { vacio });
        }
      }
      ensureAutoDjMelodicWindowHealth(0, targetBars);
      // EL BAJO FIJO SE VACÍA EN CUANTO EXISTE SU RECEPTOR (2026-09-06). Las pistas core
      // (batería y `bass`) se siembran ANTES que las melódicas, y `bass_synth` es melódica:
      // cuando al `bass` le toca escribirse, el guardián pregunta "¿tiene clips bass_synth?",
      // la respuesta es no, y BassLineGen escribe un bajo de hasta 16 compases que dobla al
      // sub hasta que le toca regenerarse. El propio guardián lo llama "ventana de doblado de
      // un ciclo"; medido en breakbeat era un clip `bar0 dur16` con 76 notas —una intro
      // entera con tres bajos—. Aquí, con `bass_synth` ya sembrado, se refrescan los clips
      // de `bass` del motor y el guardián BassSynthExclusivo los vacía y firma en el acto.
      try {
        if ((typeof window.elGraveLoLlevaElSintetico === "function")
            && window.elGraveLoLlevaElSintetico("bass")
            && typeof window.getClipsForTrack === "function"
            && typeof window.refreshAutoDjManagedClipMidi === "function") {
          for (const clipBajo of (window.getClipsForTrack("bass") || [])) {
            if (!clipBajo || typeof window.esClipReescribiblePorElMotor !== "function"
                || !window.esClipReescribiblePorElMotor(clipBajo)) continue;
            window.refreshAutoDjManagedClipMidi(clipBajo);
          }
        }
      } catch (errorBajo) {
        window.RedDeFallos?.avisar(errorBajo, "siembra: vaciar el bajo delegado al sintético");
      }
      applyAutoDjSeedMixProfile(seededCoreTracks, seededExtraTracks);
      setArrangementLoop(0, targetBars, songwriterMode ? false : true);
      // Solo reposicionar el playhead al inicio en la siembra INICIAL (cuando aún
      // no se reproduce, o estamos en el primer compás). runAutoDjBarMaintenance
      // resiembra cada 2 compases durante la reproducción; si en cada resiembra con
      // clips nuevos hacíamos seekToBar(0), el playhead saltaba al inicio a media
      // canción → sensación de "loop corto que se reinicia todo el rato". Ahora, ya
      // reproduciendo y pasado el primer compás, dejamos que el playhead avance de
      // forma continua hasta el final de la ventana reproducible.
      // …Y «EL PRIMER COMPÁS» ES EL DE LA SESIÓN, NO EL DE LA VENTANA (2026-12-25). El cabezal vuelve a 0 con cada ventana
      // del arreglo: la siembra de ese compás lo tomaba por la inicial y rebobinaba desde el paso 15, así que el compás
      // 0 sonaba dos veces y el segundo entraba por el paso 1 (sin su primer tiempo). Se mira el reloj de la canción.
      const reproduciendoPasadoElInicio = state.playing
        && Math.max(Number(state.playbackStepCounter) || 0, relojDeLaCancion(state)) >= STEPS;
      // EN UN RENDER OFFLINE NO SE REBOBINA (2026-10-20, goa contra una psy grabada: el bajo pisaba el bombo).
      // Esta siembra corre DENTRO de un paso (runAutoComposerBar en el paso 15 del compás 0), y seekToBar pone
      // playbackStepCounter a 0 antes del `+= 1` de runSequencerStep. En directo el scheduler lee state.step, que
      // el seek también movió, y los dos índices siguen juntos. Pero el export, el render por delante y la radio
      // offline pasan el paso de rejilla desde fuera (`paso % 16`): la batería (patrón, por paso de rejilla) siguió
      // en su sitio y los clips MIDI (por playbackStepCounter) quedaron UN PASO POR DELANTE y un compás por detrás
      // durante todo el render. Espiado en goa: el galope escrito en 1-2-3 sonaba en 0-1-2, encima del bombo,
      // con el hueco antes del golpe. En offline el tiempo es absoluto: rebobinar no tiene sentido.
      // Knob: window.OFFLINE_SIN_REBOBINAR_LA_SIEMBRA = false (como antes).
      const enRenderOffline = window.OFFLINE_SIN_REBOBINAR_LA_SIEMBRA !== false
        && (window.__exportOfflineEnCurso === true || window.__RADIO_RENDER_OFFLINE === true);
      if (!reproduciendoPasadoElInicio && !enRenderOffline) {
        seekToBar(0);
      }
      updateArrangementUI();
      saveArrangementToStorage();
      const trackCount = allTracksToUse.length;
      // Solo cuando la siembra la pide el usuario (parado). Sonando, la siembra alarga el horizonte cada pocos compases
      // (run-bar-maintenance): el aviso salía sin parar, no decía nada útil y montaba DOM en pleno directo (12-10).
      const siembraDeMantenimiento = state.playing || enRenderOffline;
      if (!siembraDeMantenimiento) {
        showToast(`Auto DJ: ${created} clips · ${createdTracks} tracks nuevas · ${trackCount} tracks activas`, { severity: "ok", duration: 2200 });
      }
    }
    return created + createdTracks;
  }

  window.ensureAutoDjArrangementSeed = ensureAutoDjArrangementSeed;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureAutoDjArrangementSeed cargado');
})();
