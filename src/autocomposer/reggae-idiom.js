// IDIOMA DE REGGAE / SKA — espejo de celta-idiom.js para nivelar la riqueza del género.
// Por ahora cubre la BATERÍA por SUBESTILO (el sello rítmico que distingue un roots de un
// steppers de un ska): reescribe state.patterns leyendo el `subgenre` de la receta de canción
// (reroll-song-variation.js → reggaeFamily/skaFamily). El skank de guitarra y el bubble de
// órgano viven en sus pistas melódicas (refresh-managed-clip-midi.js), no aquí.
//
// Lo llama run-bar.js por compás, DESPUÉS de la batería de banda y solo en compases sin fill,
// así que reescribe el GROOVE BASE sin pisar fills. Override incondicional para reggae/ska.
(function () {
  function recipeSubgenre() {
    return String((((window.state || {}).autoComposerSongRecipe) || {}).subgenre || '').toLowerCase();
  }
  function esReggaeOSka(genre) {
    const g = String(genre || '').toLowerCase();
    // raggamuffin: familia 'band' → sin esto la batería caía a ROCK (backbeat) en vez del
    // riddim dancehall digital (el de 1985). Reusa la rama 'dancehall' de este idioma.
    return g === 'reggae' || g === 'ska' || g === 'raggamuffin';
  }

  // ==========================================================================================
  // RIDDIM DE RAGGA — el dancehall DIGITAL tiene rejilla propia, y evoluciona (2026-07-30)
  // ------------------------------------------------------------------------------------------
  // Oído del usuario: "en raggamuffin en radio hay momentos que se queda casi vacío, hay algo
  // en la percusión que apenas se oye, muy bajo y casi indistinguible, y con la misma base
  // invariable se vuelve monótona".
  //
  // Hasta ahora el ragga se encauzaba a la rama `dancehall` del reggae, que es un BACKBEAT
  // corriente (caja en 2 y 4, bombo en 1 y 3 y un extra en el 15). Eso no es ragga: es pop con
  // la caja grave. El sello real del género, desde el riddim digital de 1985, es el
  // TRESILLO 3+3+2 — dos corcheas con puntillo y una corchea, o sea ataques en los pasos
  // 1-4-7 / 9-12-15 (aquí, base 0: 0-3-6 / 8-11-14). Ese contra-ritmo es el que engendró el
  // dembow y, por ahí, el reggaetón.
  //
  // Y sobre la MONOTONÍA: la respuesta no es cambiar el riddim, porque en el ragga real el
  // riddim ES invariable a propósito (un mismo riddim aloja decenas de voces distintas; eso es
  // literalmente lo que la palabra significa: bajo + batería). Lo que cambia es qué capas
  // suenan encima y cómo se responde al final de cada frase. Aquí se implementan las dos
  // palancas que sí son de la batería:
  //
  //   · ESCALERA DE INTENSIDAD POR SECCIÓN. El one-drop (el hueco del roots, sin nada en el 1),
  //     el 3+3+2, el dembow y el steppers (bombo militante a negras) conviven en el estilo, así
  //     que la sección elige el peldaño: valle baja uno, subida sube uno, cima sube dos. El
  //     bajo y la armonía no se mueven — solo la batería. Decisión de diseño nuestra, no una
  //     documentada; lo que sí está documentado es que los cuatro grooves son del mismo estilo.
  //   · TURNAROUND 3+1. Documentado como el mecanismo de forma del dancehall: el patrón corre
  //     tres compases y el CUARTO responde con un giro. Es lo que alarga la frase y hace que
  //     cuatro compases no suenen a cuatro copias. Aquí el cuarto compás abre el hi-hat al
  //     final, adelanta un bombo de recogida y, una vez de cada cuatro frases, se calla medio
  //     compás (el "break" de anticipación).
  //
  // ==========================================================================================
  const ESCALERA_RIDDIM = ['onedrop', 'tresdos', 'dembow', 'steppers'];
  // Peldaño de partida según el subestilo de la receta: el rub-a-dub y la era del riddim digital son
  // más huecos; el bashment moderno pega más fuerte.
  const PELDANO_POR_SUBESTILO = {
    rubadub: 0, roots: 0, dub: 0, nyabinghi: 0,
    digital: 1, slengteng: 1, ragga: 1, dancehall: 1, rocksteady: 1, lovers: 1,
    dembow: 2, bashment: 2, reggaeton: 2,
    steppers: 3, rockers: 3, jungle: 3,
  };

  // LOS GESTOS DE UN COMPÁS SE DEVUELVEN (2026-12-18, juez de caras: soundsystem con el bombo a negras en el 73 % de
  // compases, pide 85 %). El riddim solo se reescribe en los compases sin relleno, y en las caras con relleno casi
  // continuo eso es uno de cada cuatro: el break del compás 15 dejaba la segunda mitad sin bombo ni caja CUATRO
  // compases —el arranque de la sección siguiente, justo donde tenía que volver el pulso—, y la recogida del cuarto
  // compás seguía sonando en los tres siguientes. Se prestan como los pasos de un relleno: devolverPasosDelFill los
  // repone al empezar el compás siguiente, lo reescriba el riddim o no.
  function devolverLosGestosDelCompas(baseDelRiddim, delGesto) {
    if (typeof window.apuntarPasoPrestadoPorFill !== 'function') return;
    for (const pista of Object.keys(delGesto)) {
      const antes = new Set(baseDelRiddim[pista]);
      const ahora = new Set(delGesto[pista]);
      // Solo los pasos que el gesto cambió, en orden: los que están en uno de los dos dibujos y no en el otro.
      const cambiados = [...new Set([...antes, ...ahora])].filter((paso) => antes.has(paso) !== ahora.has(paso)).sort((pasoA, pasoB) => pasoA - pasoB);
      for (const paso of cambiados) window.apuntarPasoPrestadoPorFill(pista, paso, antes.has(paso), ahora.has(paso), true);
    }
  }

  // EL MEDIO TIEMPO DEL TRAP JAMAICANO (2026-12-26, juez en dos canciones, dancehall-trap; su carta: caja solo en el 8, charles
  // ≥12 con redoble). La escalera del género le ponía el 3+3+2 y el steppers, que son otro baile. La sección no cambia el
  // esqueleto: lo que sube es el charles, de corcheas en el valle a semicorcheas en la cima.
  function medioTiempoDelTrap(fase, corcheas, semicorcheas) {
    const conRedoble = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 13, 14, 15];
    return { bombo: fase.cima ? [0, 7, 10] : [0, 10], caja: [8], charles: fase.valle ? corcheas : (fase.cima ? semicorcheas : conRedoble) };
  }

  function aplicarRiddimRagga(state, set, fuerte) {
    const fase = (typeof window.faseMacroDelArreglo === 'function')
      ? window.faseMacroDelArreglo()
      : { valle: false, cima: false };
    const sub = recipeSubgenre();
    // LA CARA QUE PIDE STEPPERS LO TIENE DE BASE (2026-11-19, juez de caras: soundsystem declara `steppersDigital` y su
    // carta pide bombo a negras en ≥85 % de compases; su subestilo `dub` la dejaba en el one drop y solo el final subía).
    // Con base 3 el valle baja al dembow, que también lleva el bombo a negras.
    const pideSteppers = /steppers/i.test(String((((window.state || {}).autoComposerSongRecipe) || {}).drumVariant || ''));
    const base = pideSteppers ? 3 : (Number.isFinite(PELDANO_POR_SUBESTILO[sub]) ? PELDANO_POR_SUBESTILO[sub] : 1);
    // La escalera cubre los cuatro peldaños de verdad: valle → one-drop, groove → 3+3+2,
    // build → dembow, cima → steppers. Con la subida sumando lo mismo que la cima, el build
    // sonaba idéntico al groove y el tema perdía justo el escalón que anuncia el clímax.
    const peldano = Math.max(0, Math.min(ESCALERA_RIDDIM.length - 1,
      base + (fase.cima ? 2 : (fase.subida ? 1 : 0)) - (fase.valle ? 1 : 0)));
    // EL PRESET DE ROCK DEL SLENG TENG (2026-11-19, su carta: «preset 'rock' de caja de ritmos: kick 0 y 8, caja 4 y 12,
    // hihat corcheas; sin variación»). La firma vieja del género lo imponía a todas las caras; ahora lo pide la suya
    // (`riddim: 'preset-rock'`) y no sube ni baja con la sección: el teclado de 1985 no tenía escalera.
    const riddimDeLaCara = String((((window.state || {}).autoComposerSongRecipe) || {}).riddim || '');
    const riddim = /^(preset-rock|trap-medio-tiempo)$/.test(riddimDeLaCara) ? riddimDeLaCara : ESCALERA_RIDDIM[peldano];

    // Compás absoluto por el RELOJ MUSICAL (monótono, no se reinicia con la ventana del
    // songwriter): sin él, la posición en la frase se repetiría y el turnaround caería siempre
    // en el mismo sitio o en ninguno.
    const pasosPorCompas = Math.max(4, Math.round(Number(window.STEPS) || 16));
    const compasAbsoluto = Math.floor(
      Math.max(0, Number(state.autoComposerTransportAbsoluteStep) || 0) / pasosPorCompas);
    const posEnFrase = compasAbsoluto % 4;
    const esTurnaround = posEnFrase === 3;
    // Break de anticipación: el silencio repentino y el retorno. Una vez cada cuatro frases
    // (16 compases), y solo fuera del valle — en el valle ya hay poco que callar.
    const esBreak = esTurnaround && (compasAbsoluto % 16 === 15) && !fase.valle;

    const corcheas = [0, 2, 4, 6, 8, 10, 12, 14];
    const semicorcheas = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
    let bombo, caja, charles;
    if (riddim === 'preset-rock') {
      bombo = [0, 8]; caja = [4, 12]; charles = corcheas;
    } else if (riddim === 'trap-medio-tiempo') {
      ({ bombo, caja, charles } = medioTiempoDelTrap(fase, corcheas, semicorcheas));
    } else if (riddim === 'onedrop') {
      // ONE DROP: nada en el 1 (el downbeat esperado se quita y el ritmo "flota"), bombo y
      // caja JUNTOS en el 3. Es la herencia roots, para intros y valles.
      bombo = [8]; caja = [8]; charles = [4, 12];
    } else if (riddim === 'tresdos') {
      // 3+3+2 — el patrón NUCLEAR del género. El bombo abre cada mitad y responde a la
      // corchea con puntillo; la caja remata el tercer golpe del tresillo. Le da a la CAJA el
      // énfasis focal que normalmente lleva el bombo: por eso "se siente" tan distinto de un
      // backbeat de 2 y 4.
      bombo = [0, 3, 8, 11]; caja = [6, 14]; charles = corcheas;
    } else if (riddim === 'dembow') {
      // DEMBOW (el riddim de dancehall de 1989-90 del que sale el reggaetón): bombo a negras y la caja
      // dibujando el 3+3+2 completo. El "boom-ch-boom-chick".
      bombo = [0, 4, 8, 12]; caja = [3, 6, 11, 14]; charles = corcheas;
    } else {
      // STEPPERS: el one drop con bombo constante en cada negra — militante, para el clímax.
      bombo = [0, 4, 8, 12]; caja = [8, 14]; charles = semicorcheas;
    }

    // EL SHAKER DEL AFRO-DANCEHALL (2026-12-05, juez de caras: afro-dancehall al 50 %). Su carta pide «shaker en
    // semicorcheas» (≥12 golpes de charles por compás) y la escalera le daba las corcheas de todo el género: 10 de
    // mediana. La corchea con su semicorchea de arrastre, que es el vaivén del shaker; en el valle (one drop) se queda
    // el hueco, que es lo que hace que la vuelta se note.
    if (sub === 'afro' && charles === corcheas) charles = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15];

    // La base del riddim antes de los gestos de un compás (recogida y break): lo que tiene que volver al siguiente.
    const baseDelRiddim = { kick: bombo.slice(), snare: caja.slice(), hihat: charles.slice() };
    if (esTurnaround && riddim !== 'preset-rock') {
      // El cuarto compás RESPONDE: recogida de bombo antes de la vuelta y un golpe de caja
      // extra que empuja al compás 1 siguiente.
      if (!bombo.includes(14)) bombo = bombo.concat([14]);
      if (!caja.includes(15) && riddim !== 'trap-medio-tiempo') caja = caja.concat([15]);
    }
    if (esBreak && riddim !== 'preset-rock') {
      // Silencio repentino en la segunda mitad: solo el charles marca el hueco. El retorno del
      // patrón en el compás siguiente es lo que dispara la anticipación.
      bombo = bombo.filter((p) => p < 8);
      caja = caja.filter((p) => p < 8);
      charles = charles.filter((p) => p >= 8);
    }

    // La caja del ragga PEGA: es el foco del groove, no el acompañamiento. Velocidad alta y
    // pareja (la caja de ritmos no tiene dinámica humana — esa uniformidad ES el género).
    set('kick', bombo, fuerte, 0.96, 0.86);
    set('snare', caja, fuerte, 0.98, 0.9);
    set('hihat', charles, fuerte, 0.5, 0.3);
    // El clap del riddim digital: el original de 1985 lleva palmas, y el estribillo del
    // dancehall se llena con ellas. Solo en la cima, y sobre el tresillo.
    if (Array.isArray(state.patterns.clap)) {
      const palmas = fase.cima ? [3, 6, 11, 14] : [];
      set('clap', esBreak ? palmas.filter((p) => p < 8) : palmas, fuerte, 0.72, 0.6);
    }
    if ((esTurnaround || esBreak) && riddim !== 'preset-rock') devolverLosGestosDelCompas(baseDelRiddim, { kick: bombo, snare: caja, hihat: charles });
    const songCounter = Math.max(0, Math.round(Number(state.autoComposerSongCounter) || 0));
    state.autoComposerSongDrumVariant = `ragga-${riddim}${esBreak ? '-break' : (esTurnaround ? '-turn' : '')}-s${songCounter % 8}`;
    state.autoComposerSongDrumVariantGenre = 'raggamuffin';
  }

  function applyReggaeDrums(state) {
    state = state || window.state;
    if (!state || !state.patterns) return;
    if (!esReggaeOSka(state.autoComposerGenre)) return;

    const bloqueado = (track) => state.lockedTracks
      && typeof state.lockedTracks.has === 'function' && state.lockedTracks.has(track);
    // Escribe el patrón de 16 pasos de una pista + sus velocidades (igual que applyCeltaDrums).
    const set = (track, pasos, fuertes, velFuerte, velFlojo) => {
      const arr = state.patterns[track];
      if (!Array.isArray(arr) || bloqueado(track)) return;
      const golpes = new Set(pasos);
      for (let i = 0; i < 16; i += 1) arr[i] = golpes.has(i);
      const vel = state.patternVelocities && state.patternVelocities[track];
      if (Array.isArray(vel)) {
        for (let i = 0; i < 16; i += 1) vel[i] = golpes.has(i) ? (fuertes.has(i) ? velFuerte : velFlojo) : 0;
      }
      if (typeof window.syncPatternToBank === 'function') { try { window.syncPatternToBank(track); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
    };

    const fuerte = new Set([0, 8]);            // pulsos 1 y 3 (referencia de acento)
    const corcheas = [0, 2, 4, 6, 8, 10, 12, 14];
    const generoEsSka = String(state.autoComposerGenre || '').toLowerCase() === 'ska';
    const generoEsRagga = String(state.autoComposerGenre || '').toLowerCase() === 'raggamuffin';
    // El ragga tiene riddim PROPIO y evoluciona por sección: se va por su rama (ver abajo).
    if (generoEsRagga) { aplicarRiddimRagga(state, set, fuerte); return; }
    let sub = recipeSubgenre() || (generoEsSka ? 'ska1' : (generoEsRagga ? 'dancehall' : 'roots'));
    // ragga: sus subgéneros de receta (ragga/digital/…) no coinciden con las ramas del reggae →
    // encáuzalo al riddim dancehall digital (evita caer al else = backbeat de ska).
    const subsReggaeConocidos = ['roots', 'dub', 'nyabinghi', 'steppers', 'rockers', 'rocksteady', 'lovers', 'dancehall'];
    if (generoEsRagga && !subsReggaeConocidos.includes(sub)) sub = 'dancehall';
    const songCounter = Math.max(0, Math.round(Number(state.autoComposerSongCounter) || 0));
    const variante = Math.abs(songCounter * 17 + sub.length) % 3;
    state.autoComposerSongDrumVariant = `${generoEsSka ? 'ska' : 'reggae'}-${sub}-v${variante}`;
    state.autoComposerSongDrumVariantGenre = String(state.autoComposerGenre || '').toLowerCase();
    // hatLigero v1 era [4,12] — DOS golpes de hihat por compás (2026-08-12, oído:
    // "reggae parece ralentizado a pocos bpm"): a ~70 BPM la falta de subdivisión se
    // oye como arrastre, no como ligereza. Un batería de one-drop nunca baja de las
    // negras; lo "ligero" es la pegada, no la ausencia. El dub conserva su hueco
    // propio ([4,12] en su rama, ese espacio SÍ es el género).
    const hatLigero = variante === 1 ? [0, 4, 8, 12] : (variante === 2 ? [2, 6, 10, 14] : corcheas);
    const hatVivo = variante === 1 ? corcheas : (variante === 2 ? [0, 1, 2, 4, 6, 8, 9, 10, 12, 14] : corcheas);
    const pickupFinal = variante === 2 ? [14] : [];

    if (sub === 'roots' || sub === 'dub' || sub === 'nyabinghi') {
      // ONE-DROP: el sello del reggae raíz — bombo y caja JUNTOS en el "3" (paso 8) y NADA en
      // el 1. Es lo que hace que el reggae "flote". El dub adelgaza el hihat (deja espacio para
      // el eco/reverb); el nyabinghi mantiene el one-drop pero suave (la energía es ritual).
      const blando = sub === 'nyabinghi';
      set('kick', [8].concat(variante === 2 ? [14] : []), fuerte, blando ? 0.82 : 0.95, 0.78);
      set('snare', [8].concat(variante === 1 ? [12] : []), fuerte, blando ? 0.7 : 0.85, 0.66);
      set('hihat', sub === 'dub' ? (variante === 0 ? [4, 12] : hatLigero) : hatLigero, fuerte, 0.5, 0.32);
    } else if (sub === 'steppers') {
      // STEPPERS: bombo a NEGRAS (four-on-floor militante, "rockers a tiempo") + caja en el 3.
      set('kick', [0, 4, 8, 12].concat(pickupFinal), fuerte, 0.92, 0.8);
      set('snare', [8].concat(variante === 2 ? [15] : []), fuerte, 0.82, 0.68);
      set('hihat', hatVivo, fuerte, 0.5, 0.32);
    } else if (sub === 'rockers') {
      // ROCKERS (reggae de finales de los 70): bombo marcado en 1 y 3 y la caja EN EL 3, encima del bombo: es un one drop
      // al que se le añade el bombo del 1, no un backbeat. (2026-12-05, juez de caras: la caja sonaba en 2 y 4 —escrita
      // aquí «para más empuje»— y su carta, pattern-configs y variantes-de-bateria-de-banda dicen las tres «caja en el
      // 3»: caja en el 8 en el 6 % de los compases. Con el backbeat, rockers era el rocksteady con otro nombre.)
      set('kick', [0, 8].concat(variante === 1 ? [6] : pickupFinal), fuerte, 0.95, 0.8);
      set('snare', [8].concat(variante === 2 ? [15] : []), fuerte, 0.82, 0.68);
      set('hihat', hatVivo, fuerte, 0.52, 0.34);
    } else if (sub === 'rocksteady' || sub === 'lovers' || sub === 'dancehall') {
      // ROCKSTEADY/LOVERS/DANCEHALL: backbeat clásico (caja en 2 y 4) con bombo en 1 y 3; el
      // dancehall añade un bombo sincopado al final (riddim digital más insistente).
      set('kick', (sub === 'dancehall' ? [0, 8, 14] : [0, 8]).concat(variante === 1 ? [6] : []), fuerte, 0.9, 0.76);
      set('snare', [4, 12].concat(variante === 2 ? [15] : []), fuerte, 0.8, 0.66);
      set('hihat', hatLigero, fuerte, 0.52, 0.34);
    } else {
      // SKA (ska1 jamaicano / ska2 two-tone / ska3 ska-punk): backbeat firme y hihat a corcheas
      // VIVO; las olas más modernas (2-tone/punk) van con bombo a negras = más velocidad y empuje.
      // El "afterbeat" (skank de guitarra/órgano en los contratiempos) va por las pistas melódicas.
      const cuatroAlSuelo = sub === 'ska2' || sub === 'ska3';
      set('kick', (cuatroAlSuelo ? [0, 4, 8, 12] : [0, 8]).concat(variante === 2 ? [14] : []), fuerte, 0.92, 0.8);
      set('snare', [4, 12].concat(variante === 1 ? [15] : []), fuerte, 0.84, 0.7);
      set('hihat', hatVivo, fuerte, 0.55, 0.36);
    }
    // Reggae/ska no usan clap a lo electrónico: límpialo si la pista existe.
    if (Array.isArray(state.patterns.clap)) set('clap', [], new Set(), 0, 0);
  }

  // SECCIÓN DE VIENTOS — articula la LÍNEA DE METALES (trompeta lead, doblada por el trombón)
  // según el subestilo, convirtiéndola en una sección con CARÁCTER en vez de una melodía neutra:
  //   · ska y reggae rápido/digital (steppers/dancehall) → STABS: corcheas CORTAS, picadas y con
  //     punch, con silencio entre medias = los metales que "pegan" (el sello del ska).
  //   · roots / dub / lovers / rocksteady / nyabinghi → SWELLS: notas LARGAS y suaves (legato),
  //     los metales que "respiran" detrás del riddim.
  // No cambia los PITCHES (la melodía/armonía las deciden el composer y band-lead-anchor): solo
  // duración + dinámica, y respeta el hueco a la nota siguiente (sin solapes en la línea mono).
  // Llamado sobre el clip de la pista keys (trompeta).
  function applyReggaeHorns(midiClip, opts) {
    const options = opts || {};
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 1) return;
    if (!esReggaeOSka(options.genre)) return;
    const sub = String(options.subgenre || recipeSubgenre() || '').toLowerCase();
    // LOS SWELLS SOLO EN DUB (2026-09-06, oído: "las trompetas de reggae suenan a funeral y el
    // reggae entero sin ganas"). El legato ≥ 1 negra al 92 % de velocity a 70-76 BPM, en
    // roots, one-drop, rockers, rocksteady, lovers y nyabinghi, era un lamento continuo: los
    // metales de esos estilos hacen frases CORTAS con aire entre ellas (riffs de respuesta),
    // y el "swell" de sección es un gesto de dub. Ahora: swell solo en dub; el resto conserva
    // su duración escrita pero deja al menos un paso de aire antes de la siguiente nota y no
    // pierde velocity.
    const esStab = /ska/.test(sub) || sub === 'steppers' || sub === 'dancehall' || sub === 'two-tone';
    const esSwell = sub === 'dub';
    const ordenadas = midiClip.notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    for (let i = 0; i < ordenadas.length; i += 1) {
      const nota = ordenadas[i];
      const siguiente = ordenadas[i + 1];
      const hueco = siguiente
        ? Math.max(1, (Number(siguiente.startStep) || 0) - (Number(nota.startStep) || 0))
        : 9999;
      const dur = Number(nota.durationSteps) || 1;
      const vel = Number(nota.velocity) || 80;
      if (esStab) {
        nota.durationSteps = Math.max(1, Math.min(2, Math.min(dur, hueco)));   // staccato (deja silencio = el "stab")
        nota.velocity = Math.max(1, Math.min(120, Math.round(vel * 1.08)));     // punch
      } else if (esSwell) {
        nota.durationSteps = Math.max(1, Math.min(Math.max(dur, 4), hueco));    // legato hasta la siguiente (swell)
        nota.velocity = Math.max(1, Math.min(112, Math.round(vel * 0.92)));     // suave (respira detrás)
      } else {
        nota.durationSteps = Math.max(1, Math.min(dur, Math.max(1, hueco - 1)));   // frase corta con aire
      }
    }
  }

  // 3ª diatónica POR DEBAJO de un pitch en la escala viva (baja 2 grados de escala). Es la
  // armonía clásica de una sección de metales (terceras paralelas). Si no hay escala, cae a
  // una 3ª menor (-3 semitonos) aproximada. Mantiene la octava de la nota original.
  // LOS METALES CONTESTAN (2026-09-03, oído ska: "no es hermoso ni emocionante"): la
  // sección tocaba sus stabs sobre el solista, encima de la frase. En el ska y el reggae
  // de metales (ska jamaicano, 2-tone) la sección CONTESTA: entra donde la voz calla. Se
  // leen los clips del solista (`keys`, que en esta familia lleva la melodía) y se quitan
  // los stabs que arrancan mientras el solista suena; siempre queda al menos uno por
  // compás (el remate).
  function hornsRespondenAlSolista(midiClip, opts) {
    const o = opts || {};
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    if (!esReggaeOSka(o.genre)) return;
    const SPB = Math.max(8, Number(o.stepsPerBar) || 16);
    const clipBrass = o.clip || null;
    const inicioBrass = Math.round(Number(clipBrass && clipBrass.startBar) || 0);
    const clipsMidi = window.midiClips || {};
    const clipsSolista = (typeof window.getClipsForTrack === 'function') ? window.getClipsForTrack('keys') : [];
    if (!Array.isArray(clipsSolista) || !clipsSolista.length) return;
    // Pasos ABSOLUTOS en los que el solista suena.
    const suenaSolista = new Set();
    for (const cs of clipsSolista) {
      if (!cs || cs.muted) continue;
      const contenido = clipsMidi[cs.midiClipId];
      if (!contenido || !Array.isArray(contenido.notes)) continue;
      const base = Math.round(Number(cs.startBar) || 0) * SPB;
      for (const n of contenido.notes) {
        const st = base + (Number(n.startStep) || 0);
        const dur = Math.max(1, Number(n.durationSteps) || 1);
        for (let k = 0; k < dur; k += 1) suenaSolista.add(st + k);
      }
    }
    if (!suenaSolista.size) return;
    const porCompas = new Map();
    for (const nota of midiClip.notes) {
      const stRel = Number(nota.startStep) || 0;
      const compas = Math.floor(stRel / SPB);
      if (!porCompas.has(compas)) porCompas.set(compas, []);
      porCompas.get(compas).push(nota);
    }
    const conservadas = [];
    for (const [compas, notas] of porCompas) {
      const enHueco = notas.filter((n) => {
        const abs = inicioBrass * SPB + (Number(n.startStep) || 0);
        return !suenaSolista.has(abs) && !suenaSolista.has(abs + 1);
      });
      if (enHueco.length) conservadas.push(...enHueco);
      else conservadas.push(notas.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0)).pop());   // el remate del compás se queda
    }
    if (conservadas.length && conservadas.length < midiClip.notes.length) {
      midiClip.notes = conservadas;
      midiClip.modifiedAt = Date.now();
    }
  }
  window.hornsRespondenAlSolista = hornsRespondenAlSolista;

  function terceraDiatonicaAbajo(pitch, tonic, scale) {
    const p = Math.round(Number(pitch) || 60);
    if (!Array.isArray(scale) || !scale.length) return p - 3;
    const t = Math.round(Number(tonic) || 48);
    const rel = (((p - t) % 12) + 12) % 12;
    let idx = -1;
    for (let i = 0; i < scale.length; i += 1) {
      if (((((scale[i]) % 12) + 12) % 12) === rel) { idx = i; break; }
    }
    if (idx < 0) return p - 3;                                  // nota cromática → 3ª menor aprox.
    const octavaNota = p - (t + scale[idx]);                   // múltiplo de 12 (octava de la nota)
    let nuevoIdx = idx - 2;
    let ajusteOctava = 0;
    while (nuevoIdx < 0) { nuevoIdx += scale.length; ajusteOctava -= 12; }
    return t + scale[nuevoIdx] + octavaNota + ajusteOctava;
  }

  // ARMONÍA A 2 VOCES de la sección de metales: el trombón (pista brass) DOBLABA la trompeta al
  // UNÍSONO (no sonaba a sección). Aquí baja cada nota a la 3ª diatónica inferior → terceras
  // paralelas = el sonido "sección de vientos" real. Solo ska/reggae + pista brass. Pliega al
  // registro del trombón.
  function harmonizeReggaeHorns(midiClip, opts) {
    const options = opts || {};
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    if (!esReggaeOSka(options.genre)) return;
    const scale = options.scaleIntervals;
    const tonic = Number(options.tonic);
    for (let i = 0; i < midiClip.notes.length; i += 1) {
      const nota = midiClip.notes[i];
      let armon = terceraDiatonicaAbajo(nota.pitch, tonic, scale);
      while (armon > 72) armon -= 12;                          // no por encima del registro del trombón
      while (armon < 40) armon += 12;
      nota.pitch = armon;
    }
  }

  // QUIÉN MANDA EN LA BATERÍA DE ESTE GÉNERO (2026-09-18). Lo pregunta run-bar antes de
  // aplicar la tabla estática DRUM_PATTERNS: esa tabla no sabe nada del subestilo y
  // contradecía a este idioma en cada compás. El conocimiento de qué géneros son suyos vive
  // aquí, que es donde ya estaba.
  window.generoTieneIdiomaDePercusion = esReggaeOSka;
  window.applyReggaeDrums = applyReggaeDrums;
  window.applyReggaeHorns = applyReggaeHorns;
  window.harmonizeReggaeHorns = harmonizeReggaeHorns;
})();
