/**
 * Generador de LÍNEAS DE BAJO con contorno musical real.
 *
 * Por qué existe: el escritor unificado rellenaba los clips de bajo con la
 * RAÍZ plana del acorde y un patrón rítmico fijo ("siempre la misma melodía,
 * muy pobre" — verificado: todos los clips con pitch=36 y pasos 0/12/16/28).
 * Este módulo compone una línea idiomática por género y con variación por
 * clip: octavas/aproximación (rock), walking (blues/jazz), tumbao (latina),
 * síncopa con ghost (funk/soul), one-drop (reggae/ska), offbeat (electrónica).
 *
 * Salida: notas {pitch, startStep, durationSteps, velocity} en registro
 * grave 24..47 (C1..B2), listas para midiClip.notes.
 *
 * Knobs en vivo:
 *   window.BASS_LINE_GEN = false       → NO HACE NADA: prometido aquí desde siempre y no leído
 *                                        en ninguna parte del repo (está en
 *                                        scripts/audit/knobs-muertos-baseline.json). Se deja
 *                                        escrito en vez de borrado porque la trampa es medir
 *                                        con él: apagarlo no cambia una nota, y quien atribuya
 *                                        así concluirá "no es el generador" siendo mentira.
 *                                        El arnés avisa si se lo pasas.
 *   window.BASS_LINE_DENSITY = 0.5..1.5 → multiplica la densidad de notas
 *   window.BASS_FOLLOWS_KICK = false   → desacopla el bajo del bombo (posiciones fijas
 *                                        legacy en rock/funk/reggae); default ON
 */
(function() {
  'use strict';

  const REGISTRO_MIN = 24; // C1
  const REGISTRO_MAX = 47; // B2

  // Subgénero activo de la receta de canción (rock/jazz/latin/funk/reggae/celta lo leen para
  // elegir su sub-estilo de bajo). Único punto de lectura: antes copiado 6 veces por archivo.
  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 32 tiradas del bajo (la aproximación, la octava del
  // tumbao, el hueco del rock) se resiembran por clip con (género, canción, compás del clip): la canción del
  // enlace ?n= lleva el mismo bajo cada vez. Knob: AZAR_SEMBRADO = false → Math.random como antes.
  let azarDelBajo = Math.random;

  function recipeSubgenre() {
    return String(((window.state && window.state.autoComposerSongRecipe) || {}).subgenre || '').toLowerCase();
  }

  // LA TUBA NO ES UN BAJO ELÉCTRICO (2026-08-31, oído: "en cinematic creo que era la tuba
  // que suena como un pato"). La ventana genérica del bajo es 24-47, y con ella la tuba
  // acaba cantando en 40-47: eso no es una tuba, es un barítono nasal — el "pato".
  //   Este MISMO problema ya se resolvió para la balcánica el 2026-08-05 con la queja
  // gemela ("el bajo suena por encima de todo"): ahí se le puso su ventana real, 28-43
  // (Mi1-Sol2), y quedó bien. Pero el arreglo se escribió DENTRO de generarCompasBalkan,
  // así que solo lo disfrutaba ese género — y la tuba la usan TRES: balkan, orchestral y
  // cinematic. Los otros dos se quedaron con el barítono.
  //   Aquí sube al plegado general, que es por donde pasan todos. Se consulta el banco de
  // bajo del género vivo, no el nombre del género: así vale también cuando una receta pinea
  // `bassBank: 'tuba'` (las caras roma de balkanbeats lo hacen).
  const TECHO_DE_TUBA = 43;   // Sol2: por encima empieza el registro de barítono
  // EL RODANTE PSY VIVE ABAJO (2026-10-20, goa frente a una psy grabada por el usuario): la psy rueda en
  // Sol1 (~49 Hz); el nuestro en Re2-Fa#2 (mediana MIDI 39-42, 78-92 Hz) y le colgaba un sub a la octava de
  // abajo (~37 Hz) que llenaba el sótano: 13 dB más de energía bajo 38 Hz que la psy. Con techo en Re#2 la
  // raíz cae en Mi1-Re#2 (41-78 Hz) y el sub sobra (trigger-one-shot lo quita con el mismo knob).
  // Knob: window.GOA_BAJO_SIN_SOTANO = false.
  // EL GRAVE DE LAS REFERENCIAS (2026-10-22): contra DIEZ goa reales (no una psy) el grave se centra en 59-88 Hz y casi
  // nada baja de 55; el rodante en Mi1-Re#2 dejaba el centro en 45 Hz. Techo en Fa#2: rueda en Sol1-Fa#2 (49-92 Hz),
  // que cubre la psy del usuario (Sol1) y el goa clásico. Knob: GRAVE_DE_LAS_REFERENCIAS = false (vuelve a 39).
  const techoDelRodantePsy = () => (window.GRAVE_DE_LAS_REFERENCIAS === false ? 39 : 42);
  // EL TECHO QUE PIDE LA CARA (2026-12-26, juez: el rodante de psytrance twilight salía en 41-44 en dos canciones de tres;
  // su carta: «más grave y gordo que el full-on, casi sin moverse», MIDI 28-40). `techoDelBajo: 40` pliega la raíz a la
  // octava que acaba ahí, y el salto de octava, que se saldría por arriba o por el sótano, se queda en la raíz.
  const techoDeLaCara = () => Number((window.state?.autoComposerSongRecipe || {}).techoDelBajo) || 0;
  function techoDelRegistroGrave() {
    try {
      if (techoDeLaCara()) return techoDeLaCara();
      const generoVivo = String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
      if (generoVivo === 'goa' && window.GOA_BAJO_SIN_SOTANO !== false) return techoDelRodantePsy();
      const recetaViva = (window.state && window.state.autoComposerSongRecipe) || {};
      const bancoDeBajo = String(recetaViva.bassBank
        || (typeof window.getGenreTrackInstrument === 'function'
          ? (window.getGenreTrackInstrument(generoVivo, 'bass') || '') : '')).toLowerCase();
      if (bancoDeBajo === 'tuba') return TECHO_DE_TUBA;
    } catch (e) { window.RedDeFallos?.avisar(e, "ante la duda, la ventana de siempre"); }
    return REGISTRO_MAX;
  }

  function plegarARegistroGrave(pitch) {
    let nota = Math.round(Number(pitch) || 36);
    const techo = techoDelRegistroGrave();
    while (nota > techo) nota -= 12;
    while (nota < techo && nota < REGISTRO_MIN) nota += 12;
    // El rodante psy tiene ventana entera, no solo techo: en Re el pedal caía en Re1 (36,7 Hz, sótano).
    if (techo === techoDelRodantePsy() || techo === techoDeLaCara()) while (nota <= techo - 12) nota += 12;
    return nota;
  }

  // Intervalos seguros sobre la raíz del acorde (sin saber la calidad exacta,
  // 5ª/octava/6ª mayor/7ª menor funcionan en casi todo el cancionero popular;
  // la 3ª se usa solo en walking, donde el cromatismo es idiomático).
  const QUINTA = 7;
  const OCTAVA = 12;
  const SEXTA = 9;
  const SEPTIMA_MENOR = 10;
  const TERCERA_MAYOR = 4;
  const TERCERA_MENOR = 3;

  // EL BAJISTA QUE PIDE LA CARA (2026-11-12, juez de caras: las seis caras de jungle tocaban el sub de reggae, y techstep y
  // rollers piden un reese sostenido, atmospheric un sub lento de notas largas). `estiloDeBajo` en la cara manda si es uno de
  // los estilos que el generador sabe tocar y si la cara es del género que suena (en una mezcla, el otro lleva el suyo).
  const ESTILOS_DE_BAJO = new Set(['walking', 'tumbao', 'country', 'afrobeats', 'funk', 'reggae', 'etereo', 'sub808', 'sostenido', 'celtic',
    'balkan', 'arabic', 'indian', 'drone', 'flamenco', 'trance', 'reese', 'house', 'deephouse', 'techhouse', 'techno', 'tranceOffbeat', 'pedalOscuro',
    'dembow', 'electronica']);
  function familiaDeGenero(genero) {
    const g = String(genero || '').toLowerCase();
    const recetaDelBajista = window.state?.autoComposerSongRecipe;
    if (recetaDelBajista && ESTILOS_DE_BAJO.has(recetaDelBajista.estiloDeBajo) && String(recetaDelBajista.genre || '').toLowerCase() === g) return recetaDelBajista.estiloDeBajo;
    // ARABIC: bajo QARAR propio que sigue los Dum del iqa' activo (auditoría 07-17: el
    // null de antes decía "su sistema propio lo compone bien", pero la ruta real era el
    // genérico Bach-ngram — sin idioma ni relación con la darbuka). indian/raga/native
    // siguen en null (drone propio de verdad).
    if (/(arabic|oriental|maqam)/.test(g)) return 'arabic';
    // INDIAN: el mismo error que arabic, un género más tarde. El null decía "tiene drone
    // propio de verdad" y ese drone NO EXISTE: medido en el snapshot, su bajo lo escribía
    // `PatternFallback` con UNA nota (C2) repetida cuatro veces, idéntica en los 11 clips
    // de la canción — el 92 % de clones del sistema, el peor de los 46 géneros. Ahora
    // tiene línea propia sobre el TEENTAL, que ya estaba declarado en pattern-configs.
    // nativeamerican sigue en null: no está medido, y su patrón sí es un drone deliberado.
    if (/(indian|raga)/.test(g)) return'indian';
    // NATIVEAMERICAN: medido por primera vez el 2026-08-03 (nunca había tenido snapshot).
    // Mismo cuadro que indian: `PatternFallback` con C2 golpeado cuatro veces por compás,
    // 73 % de clips clonados. Y contradecía su PROPIA declaración: pattern-configs dice
    // `bass: [1,0,0,0…]` — "casi drone, solo el 1" — y sonaban cuatro golpes.
    if (/(nativeamerican)/.test(g)) return'drone';
    // MIXED (la rotación por defecto = lo MÁS escuchado): caía al default 'rock'
    // (raíz clavada a cada golpe de kick) → "el bajo repite todo el rato lo mismo",
    // reportado por el usuario una y otra vez (07-12: corcheas en Do2 f/ff compases
    // enteros mientras la armonía se movía). Su carácter es pop-lounge (rhodes/
    // cello) → bajo MELÓDICO redondo estilo soul (ver generarCompasFunk: mixed
    // fuerza el sabor 'soul' melódico — raíz/5ª/6ª/aproximación, fluye).
    // POP igual (07-12, auditoría bass ATRONA +5.6 con el mismo martillo): bajo
    // pop = melódico redondo; sus recetas bailables (dance/synthpop) → 'disco'
    // (octave bass). Va ANTES del regex de rock (que contiene 'pop').
    if (/^(mixed|pop)$/.test(g)) return 'funk';
    if (/(jazz|blues|swing|bossanova|lofi)/.test(g)) return 'walking';   // lofi: contrabajo jazzy
    // CANTAUTOR (2026-08-06): sin entrada caía al default 'rock' (octavas de banda a
    // corcheas — medido: 7,8 notas/compás, un bajo NERVIOSO bajo una canción pausada).
    // El contrabajo de una canción de autor CAMINA suave, como el de la bossa: familia
    // walking, que ya vive de negras con aproximaciones (≈4 notas/compás).
    if (/acustico/.test(g)) return 'walking';
    // AFROBEATS FUERA DEL SACO LATINO (2026-08-14, oído del usuario: "en afrobeats el
    // bajo cae en fallback"). Y tenía razón: caía en 'tumbao', que es el bajo del SON
    // CUBANO (anticipación bombo-ponche). El afrobeats moderno no es música de clave:
    // su bajo es un RIFF corto que se repite, con el hueco como protagonista — ancla
    // en el 1, empuja en la "y" del 2 y remata antes del 4, dejando el 3 casi vacío.
    // Prestarle el tumbao le ponía el idioma de otra música encima.
    if (/afrobeats/.test(g)) return 'afrobeats';
    if (/(salsa|latin|cumbia|world)/.test(g)) return 'tumbao';
    // gospel y rnb: bajo SOUL melódico (familia funk) — caían al default 'rock'.
    if (/(funk|soul|disco|funkrock|gospel|rnb)/.test(g)) return 'funk';
    // country: el honky-tonk CAMINA (raíz-quinta-aproximación) — también caía a 'rock'.
    // COUNTRY (2026-09-07, oído: "no suena a country"): caía al walking de jazz (negras con
    // aproximaciones cromáticas, 4 alturas distintas por compás). El bajo country es el
    // 'two-beat': raíz al 1, quinta al 3 y, cada dos compases, una subida de paso al
    // acorde siguiente. Familia propia, ver generarCompasCountry.
    if (/country/.test(g)) return 'country';
    // TRAP/HIP-HOP/DRILL/REGGAETON: el 808 sub LARGO y resonante (ancla en el "1", a veces
    // un slide/octava), NO las octavas-rock continuas a las que caían (reggaeton incluso
    // caía a 'reggae' one-drop por contener "reggae"). Va ANTES del regex de reggae.
    // REGGAETÓN: el bajo SIGUE AL DEMBOW (2026-09-02, dictamen: "un bajo genérico sobre el
    // dembow"). Caía a sub808 (el 808 largo del trap, anclado solo al 1): aquí el grave va
    // con el bombo del 1 y del 3 Y con la caja del 'y' del 2 y del 4 — es el dembow entero.
    if (/reggaeton/.test(g) && window.BASS_IDIOMAS_CLUB !== false) return 'dembow';
    // EL HIP-HOP JAZZY CAMINA (2026-11-24, juez: su carta pide «contrabajo que camina o pulsa en negras, no 808» y el bajo
    // daba 2 ataques por compás): el boom-bap de muestreo de jazz lleva debajo un contrabajo a negras, no el 808 del trap.
    if (/(hiphop|hip-hop)/.test(g) && String(window.state?.autoComposerSongRecipe?.name || '').toLowerCase() === 'jazzy') return 'walking';
    if (/(trap|hiphop|hip-hop|drill|reggaeton|phonk|grime)/.test(g)) return 'sub808';
    // DRUM & BASS / DUBSTEP: bajo REESE en HALF-TIME. El grave "flota" a la MITAD de la
    // velocidad del break (nota larga sostenida + movimiento a 5ª/octava + stab sincopado en
    // el 3), NO el offbeat de house al que caían por el regex de electronica. Va ANTES del
    // regex de reggae porque "dubstep" CONTIENE "dub" y si no caería a one-drop de reggae.
    if (/(dnb|drumandbass|drumnbass|drum.?and.?bass|dubstep|neurofunk|breakcore)/.test(g)) return 'reese';
    // JUNGLE (ragga jungle): NO el reese de dnb — su seña es el SUB-BASS REGGAE profundo
    // (dub sub largo con fraseo jamaicano), lo que lo separa del drum&bass. El reese lo
    // arrastraba a "sonar a dnb". Va ANTES del regex de reggae (que no contiene "jungle").
    // RAGGAMUFFIN POR CARA (2026-09-02, caras del siglo XXI): el dancehall-trap lleva el
    // 808 largo del trap, el afro-dancehall el bajo suelto de afrobeats; el resto, el
    // sub jamaicano del reggae (one-drop/steppers). Sin esto, las caras nuevas sonaban
    // con el mismo bajo que el riddim digital.
    if (/raggamuffin/.test(g)) {
      const caraRagga = String(window.state?.autoComposerSongRecipe?.subgenre || '').toLowerCase();
      if (caraRagga === 'dhtrap') return 'sub808';
      if (caraRagga === 'afro') return 'afrobeats';
      return 'reggae';
    }
    if (/(jungle|raggajungle|raggamuffin)/.test(g)) return 'reggae';
    if (/(reggae|ska|dub)/.test(g)) return 'reggae';
    if (/(rock|punk|metal|grunge|hardrock|indie|pop)/.test(g)) return 'rock';
    // Ingravidez: bajo FANTASMAL — notas graves sueltas y resonantes con espacios
    // aleatorios ("no seguido"). Antes caía al default 'rock' (raíz repetida=cíclico).
    // sueno/sueño = género VIRTUAL de dormir (= ingravidez); sin esto caía al default 'rock'
    // (raíz repetida en octavas) → rompía el ambient para dormir. Va aquí, con los floaty.
    if (/(ingravidez|ambient|newage|sueno|sueño)/.test(g)) return 'etereo';   // floaty: notas graves sueltas y largas
    // LOS TRES QUE CAÍAN AL DEFAULT 'rock' SIN QUE NADIE LO DECIDIERA (2026-08-06, barrido
    // tras el caso acustico — octavas de banda debajo de un género que no es de banda):
    // · órbita: ES ingravidez con pulso — su grave rueda suave entre kicks, no octavas.
    // · medieval: bordón folk-modal, primo del celta (raíz y octava, sin síncopa de club).
    // · palimpsesto: con las recetas duras nuevas pide pulso electrónico; en las
    //   contemplativas la energía baja lo modera sola.
    if (/orbita/.test(g)) return 'electronica';
    if (/medieval/.test(g)) return 'celtic';
    if (/palimpsesto/.test(g)) return 'electronica';
    // Trance-family: bajo ROLLING (semicorcheas continuas entre kicks) — el idioma
    // icónico que el offbeat genérico de 'electronica' no daba. hardtechno/gabber/hardcore
    // añadidos: su bajo es el grave que RUEDA entre kicks (antes caían a 'rock' = raíz
    // pegada al kick, sin rolling). Reversible: quitarlos de este regex.
    // CELTA/FOLK ATLÁNTICO: bajo modal "boom-chuck" (raíz en los fuertes, 5ª/8ª en los
    // débiles, aproximación al cambio de acorde). Antes caía al default 'rock', que ancla
    // la raíz a CADA golpe de bombo → medido: 90% de las notas eran la raíz (un dron que
    // tapaba el violín/flauta). El reel/jig marca el pulso SIN seguir el bombo nota a nota.
    if (/(celtic|celta|irish|gaita|folkatl)/.test(g)) return 'celtic';
    // FLAMENCO: bajo por COMPÁS del palo — 12: apoyos en los acentos 0/5/9 (los MISMOS del
    // cajón del idiom, así bajo y cajón son un solo gesto); binario: 2-feel de rumba con
    // anticipación. Antes caía al default 'rock' (octavas clavadas al kick) bajo un
    // contrabajo — rompía el palo (auditoría 07-17, mismo caso que arabic/gypsy).
    if (/flamenco/.test(g)) return 'flamenco';
    // BALCÁNICO / brass band: bajo OOM-PAH de tuba — raíz grave (dum) en los pulsos
    // fuertes del aksak, sin tapar el clarinete/violín. El compás impar lo marca el
    // esqueleto (balkan-idiom). Antes caía al default 'rock' (raíz al bombo = recto).
    if (/(balkan|balcan|gizak|brassband)/.test(g)) return 'balkan';
    // FUSIÓN POR CARA (2026-08-26, oído: "no suena a trip-hop y el bajo tampoco —
    // ¿melodía fallback? se repite mucho" — EXACTO: fusión no tenía estilo y caía al
    // default 'rock', el "raíz repetida = cíclico" documentado tres líneas más arriba;
    // medido en el quienSono del usuario: 45×5, 43×6, 37×8 seguidas). El bajo sigue al
    // MUNDO de la cara, como el instrumento y la forma ya hacen:
    if (/fusion/.test(g)) {
      const caraBajo = String(window.state?.autoComposerSongRecipe?.subgenre || '').toLowerCase();
      // REPARTO REAL (2026-08-30, el usuario: "el bajo sigue sonando mismas melodías en
      // todos los géneros, en fusion parece que no pega con lo que está sonando, muy
      // genéricas y a lo suyo"). Medido sobre las 28 caras: QUINCE caían en 'electronica'
      // —bigbeat, rave, art, darkpop, cine, psicobeat, flamenca, celta, balcán, fundamental,
      // digitalduro, ebm, sintenocturno y las dos de banda—, así que más de la mitad del abanico tenía
      // el mismo bajo. Con el estilo repetido no hay cara que valga: el bajo es la voz que
      // más define el género de un tema, y si no cambia, no cambia nada.
      // Cada cara al bajista que le corresponde:
      if (/^(trip|dublento)$/.test(caraBajo)) return 'reggae';        // dub: la línea que respira (trip-hop / dub cinematográfico)
      if (caraBajo === 'latina') return 'tumbao';
      if (caraBajo === 'andina') return 'etereo';
      if (/^(funk|indietronica|electrofrances|campanasprog)$/.test(caraBajo)) return 'funk';
      if (caraBajo === 'indusjungle') return 'reese';
      if (caraBajo === 'hardtek') return 'reese';           // rumble grave pegado al kick
      if (caraBajo === 'ragga') return 'reggae';             // el riddim digital
      if (caraBajo === 'arabe' || caraBajo === 'clasica') return 'etereo'; // sub escaso, la voz manda
      // LAS ÉTNICAS TOCAN SU IDIOMA, no un sub de club: es lo mismo que se corrigió en su
      // día para flamenco y balkánica como géneros propios, y aquí seguían en 'electronica'.
      if (caraBajo === 'flamenca') return 'flamenco';        // el 2-feel de la rumba
      if (caraBajo === 'balcan') return 'balkan';            // el oom-pah de la tuba
      if (caraBajo === 'celta') return 'celtic';             // el galope del reel
      // LAS DOS CARAS DE BANDA: un bajista de banda va pegado al riff y al bombo, no hace
      // de sub. Sin esto, el crossover y el punk-reggae sonaban con bajo de discoteca (2026-08-30).
      if (caraBajo === 'rabia') return 'reese';                   // 12-28: su riff lo lleva un bajo que gruñe, no un bajista
      if (caraBajo === 'punkreggae') return 'reggae';             // el punk-reggae británico de finales de los 70
      // BIG BEAT: el bajo del big beat CAMINA y responde al break —
      // no es un pedal de club. 'funk' es el que se mueve por grados y contesta.
      if (/^(bigbeat|psicobeat|digitalduro)$/.test(caraBajo)) return 'funk';
      // CINE / ART / DARKPOP: la línea sostiene y deja hablar arriba.
      if (/^(cine|art|darkpop|campanasprog)$/.test(caraBajo)) return 'sostenido';
      // EBM (marcha belga): la secuencia marcial de corcheas, que es 'trance' rodante.
      if (caraBajo === 'ebm') return 'trance';
      // FUSIÓN EXPLOSIVA (2026-09-02): las caras con base dura llevan el bajo de su base.
      if (caraBajo === 'indusrock') return 'trance';                    // industrial-rock: el grave marcial que rueda
      if (caraBajo === 'sintenocturno') return 'trance';               // outrun: el motorik del disco de secuenciador
      return 'electronica';                                       // rave/fundamental: el pulso de club
    }
    // industrial = electrónico DURO (hermano de hardtechno/gabber/hardcore): su grave RUEDA
    // entre kicks four-on-floor. Sin esto caía al default 'rock' (octavas de banda) → sonaba
    // a bajo de rock bajo un techno industrial. Reversible quitándolo del regex.
    // LOS DOS BAJOS DE SYNTHWAVE, POR CARA (2026-08-13, "¿no podemos tener los dos
    // dependiendo de la canción?"). El A/B lo ganó el RODANTE de trance (el motorik del
    // disco de secuenciador), pero el offbeat que el usuario validó en su día pega en las caras
    // ÍNTIMAS: cada receta lleva el suyo — rodante donde se conduce (outrun,
    // arcade-chase, night-drive, retro-anthem), offbeat donde se respira (neon-noir,
    // vhs-ballad). Overrides: SYNTHWAVE_BASS_TRANCE=true fuerza rodante siempre,
    // =false offbeat siempre; sin flag, decide la cara.
    if (/synthwave/.test(g)) {
      if (window.SYNTHWAVE_BASS_TRANCE === true) return 'trance';
      if (window.SYNTHWAVE_BASS_TRANCE === false) return 'electronica';
      const caraSw = String(((window.state && window.state.autoComposerSongRecipe) || {}).name || '').toLowerCase();
      return /^(neon-noir|vhs-ballad)$/.test(caraSw) ? 'electronica' : 'trance';
    }
    // IDIOMAS DE CLUB (2026-09-02, "dale con el bajo de la electrónica"): techno, house,
    // deephouse, techhouse, minimal, trance y dark caían TODOS a 'electronica' (offbeat
    // genérico) o a 'trance' (rolling) — un carácter de bajo para siete idiomas, y el
    // informe los tenía a 50 en bajo. Cada uno tiene su bajista:
    //   · house: el REBOTE raíz-octava (Chicago/French) · deephouse: sub largo con la 7ª
    //   · techhouse: síncopa picada con octavas · techno: por cara (pedal dub, offbeat
    //     hipnótico, corcheas de peaktime, nave vacía) · minimal: casi nada
    //   · trance: OFFBEAT con las dos semicorcheas de anacrusa (no el rolling de goa)
    //   · dark: pedal largo con la b2 frigia
    // Knob: window.BASS_IDIOMAS_CLUB = false devuelve el reparto anterior.
    if (window.BASS_IDIOMAS_CLUB !== false) {
      if (/^(goa|psytrance|hardtechno|gabber|hardcore|industrial)$/.test(g)) return 'trance';
      if (/^trance$/.test(g)) return 'tranceOffbeat';
      if (/^deephouse$/.test(g)) return 'deephouse';
      if (/^techhouse$/.test(g)) return 'techhouse';
      if (/^house$/.test(g)) return 'house';
      if (/^(techno|minimal)$/.test(g)) return 'techno';
      if (/^dark$/.test(g)) return 'techno';   // 12-12, era 'pedalOscuro' (nota tenida que tapaba el bombo): dark es techno oscuro de nave y su bajo rueda a contratiempo, entre bombo y bombo
    }
    if (/(trance|goa|psytrance|hardtechno|gabber|hardcore|industrial)/.test(g)) return 'trance';
    if (/(techno|house|edm|acid|synthwave|dark|dnb|drumandbass|dubstep|electro|breakbeat|minimal|techhouse|deephouse)/.test(g)) return 'electronica';
    // ORQUESTAL/ACÚSTICO LENTO (classical/orchestral/cinematic/chillout): contrabajo/cello
    // SOSTENIDO que sostiene la armonía (raíz larga + 5ª + conducción), NO octavas-rock. Antes
    // caían al default 'rock' → un bajo de banda bajo una orquesta = rompía el género.
    if (/chillout/.test(g)) return 'chillout';   // downtempo, no contrabajo de orquesta (bass-idiomas-club.js, 12-12)
    if (/(classical|orchestral|cinematic)/.test(g)) return 'sostenido';
    return 'rock';
  }

  function nota(pitch, startStep, durationSteps, velocity) {
    return {
      pitch: plegarARegistroGrave(pitch),
      startStep,
      durationSteps: Math.max(1, durationSteps),
      velocity: Math.round(Math.max(40, Math.min(127, velocity))),
    };
  }

  // Aproximación cromática o diatónica hacia una nota objetivo (el "camino"
  // que hace que un bajo suene tocado y no programado).
  function notaDeAproximacion(objetivo) {
    // 2026-09-03 (ficha de fusión/breaks-psicodelicos: Fa♯ y Mi♭ sueltos en Sol dórico = esta
    // función): la nota de aproximación también sale de la escala viva, conservando el
    // azar de dirección. Sin escala (o BAJO_CONDUCCION_DIATONICA=false): semitono crudo.
    const abajo = azarDelBajo() < 0.5;
    const escalaViva = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    // OÍDO 2026-09-04: con las aproximaciones diatónicas el usuario oyó la música "aplanada"
    // y prefirió el A/B con el cromatismo. La nota de paso cromática es expresión, no error:
    // vuelve a ser el defecto. Opt-in de la versión diatónica: BAJO_CONDUCCION_DIATONICA=true.
    // EN LAS ESCALAS CON SEMITONOS PROPIOS LA APROXIMACIÓN ES DIATÓNICA (2026-09-07, informe del
    // usuario en asiandub: bajo al 23-28 % fuera en TODAS las canciones, con Si♭ Fa♯ Sol Re♯
    // sobre La menor armónica y frigio). El cromatismo como expresión vale en el club y en la
    // banda; en árabe, frigio, hijaz o menor armónica el semitono de paso YA está en la escala
    // y el cromático choca con él.
    const conduccionDiatonica = window.BAJO_CONDUCCION_DIATONICA === true
      || ((window.BajoOrigenYModo ? window.BajoOrigenYModo.escalaConSemitonosPropios() : false) && true);
    if (conduccionDiatonica && Array.isArray(escalaViva) && escalaViva.length) {
      const paso = abajo ? escaleraDiatonicaHacia(objetivo, 1)[0] : escaleraDiatonicaDesde(objetivo, 1)[0];
      if (Number.isFinite(paso)) return plegarARegistroGrave(paso);
    }
    const desde = abajo ? objetivo - 1 : objetivo + (azarDelBajo() < 0.5 ? 1 : 2);
    return plegarARegistroGrave(desde);
  }

  // APROXIMACIÓN CROMÁTICA SOLO SI EL ACORDE CAMBIA (afinación 07-20, sonda eval:tuning):
  // notaDeAproximacion mete una nota a SEMITONO del objetivo — idiomática cuando conduce al
  // acorde SIGUIENTE, pero en géneros lentos (chillout=sostenido, world, ambient) el acorde a
  // menudo NO cambia (raizSiguiente == raiz) → la "aproximación" quedaba como una cromática a
  // semitono de la propia raíz sostenida, sin cambio que la resuelva = choque (medido: bass
  // 12-42% en chillout/world). Si no hay cambio real de acorde, se usa el tono consonante de
  // reserva (5ª/octava) que ya era el else-branch. Cromática conservada cuando SÍ hay cambio.
  // CONDUCCIÓN DIATÓNICA para el bajo que NO hace walking (2026-07-29). La aproximación de
  // arriba es cromática por definición —una nota a semitono del objetivo— y eso es idioma
  // de walking jazz/blues, no de un contrabajo sinfónico. Medido sobre el snapshot de
  // orchestral: el bajo tenía el 16,7% de sus notas FUERA de la escala (D#, G# y F# sobre D
  // dórico) mientras keys, brass, strings, winds e instrument estaban todas al 0,0%. Ese
  // grave cromático contra seis voces diatónicas es la 2ª/9ª menor sostenida que el detector
  // marcaba como `choque-vertical`.
  // Aquí se conduce con el grado de la ESCALA más cercano por debajo del objetivo: sigue
  // habiendo movimiento hacia el acorde siguiente, pero dentro de la tonalidad. Si no se
  // conoce la escala, se cae al comportamiento de siempre. Knob: BAJO_CONDUCCION_DIATONICA.
  function aproxDiatonica(objetivo) {
    if (window.BAJO_CONDUCCION_DIATONICA !== true) return notaDeAproximacion(objetivo);
    const escala = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    const estado = window.state || {};
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    if (!Array.isArray(escala) || !escala.length || !Number.isFinite(tonica)) {
      return notaDeAproximacion(objetivo);
    }
    const clasesDeLaEscala = new Set(escala.map((intervalo) => ((((tonica + intervalo) % 12) + 12) % 12)));
    // Como mucho una tercera por debajo: más lejos ya no se oye como conducción.
    for (let distancia = 1; distancia <= 4; distancia += 1) {
      const candidata = objetivo - distancia;
      if (clasesDeLaEscala.has((((candidata % 12) + 12) % 12))) return plegarARegistroGrave(candidata);
    }
    return plegarARegistroGrave(objetivo - 2);
  }

  // Gemela de aproxAlCambio pero con conducción diatónica: misma regla de "sólo si el
  // acorde cambia de verdad", sin sacar el grave de la tonalidad.
  // Los N grados de la escala viva por debajo de `objetivo`, en orden ascendente (la
  // escalera que sube hacia el acorde siguiente). Sin escala: semitonos, como antes.
  function escaleraDiatonicaHacia(objetivo, cuantas, porLaEscalaSiempre = false) {
    const n = Math.max(1, Math.round(Number(cuantas) || 3));
    const escala = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    const estado = window.state || {};
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    const cruda = () => Array.from({ length: n }, (_, i) => plegarARegistroGrave(objetivo - (n - i)));
    if ((window.BAJO_CONDUCCION_DIATONICA !== true && !porLaEscalaSiempre) || !Array.isArray(escala) || !escala.length || !Number.isFinite(tonica)) return cruda();
    const clases = new Set(escala.map((intervalo) => ((((tonica + intervalo) % 12) + 12) % 12)));
    const salida = [];
    for (let candidata = objetivo - 1; candidata > objetivo - 14 && salida.length < n; candidata -= 1) {
      if (clases.has((((candidata % 12) + 12) % 12))) salida.unshift(plegarARegistroGrave(candidata));
    }
    return salida.length === n ? salida : cruda();
  }

  // Los N grados de la escala por ENCIMA de `objetivo`, en orden descendente (la bajada
  // hacia el acorde siguiente). Sin escala: semitonos.
  function escaleraDiatonicaDesde(objetivo, cuantas, porLaEscalaSiempre = false) {
    const n = Math.max(1, Math.round(Number(cuantas) || 2));
    const escala = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    const estado = window.state || {};
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    const cruda = () => Array.from({ length: n }, (_, i) => objetivo + (n - i));
    if ((window.BAJO_CONDUCCION_DIATONICA !== true && !porLaEscalaSiempre) || !Array.isArray(escala) || !escala.length || !Number.isFinite(tonica)) return cruda();
    const clases = new Set(escala.map((intervalo) => ((((tonica + intervalo) % 12) + 12) % 12)));
    const salida = [];
    for (let candidata = objetivo + 1; candidata < objetivo + 14 && salida.length < n; candidata += 1) {
      if (clases.has((((candidata % 12) + 12) % 12))) salida.unshift(candidata);
    }
    return salida.length === n ? salida : cruda();
  }

  // Mueve una altura al grado de la escala viva más cercano (±1 st, prefiere bajar). Sin
  // escala o con BAJO_CONDUCCION_DIATONICA=false, la devuelve tal cual.
  function ajustarAEscalaViva(pitch) {
    const escala = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    const estado = window.state || {};
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    if (window.BAJO_CONDUCCION_DIATONICA !== true || !Array.isArray(escala) || !escala.length || !Number.isFinite(tonica)) return pitch;
    const clases = new Set(escala.map((i) => ((((tonica + i) % 12) + 12) % 12)));
    const pc = (((pitch % 12) + 12) % 12);
    if (clases.has(pc)) return pitch;
    if (clases.has((pc + 11) % 12)) return pitch - 1;
    if (clases.has((pc + 1) % 12)) return pitch + 1;
    return pitch;
  }

  // La 6.ª de la escala sobre una raíz (mayor si la escala madre la tiene, si no menor): ver el walking del ska.
  function sextaDelGrado(raizNota) {
    const madre = typeof window.gradosParaJuzgarAfinacion === 'function' ? window.gradosParaJuzgarAfinacion('sextaDelGrado') : null;
    const estado = window.state || {};
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    if (!Array.isArray(madre) || madre.length < 7 || !Number.isFinite(tonica)) return SEXTA;
    const clases = new Set(madre.map((grado) => (((tonica + Number(grado)) % 12) + 12) % 12));
    const clase = (intervalo) => ((((Math.round(raizNota) + intervalo) % 12) + 12) % 12);
    if (clases.has(clase(SEXTA))) return SEXTA;
    return clases.has(clase(SEXTA - 1)) ? SEXTA - 1 : SEXTA;
  }

  function aproxDiatonicaAlCambio(raizSiguiente, raizActual, fallback) {
    return (Number.isFinite(raizSiguiente) && ((((raizSiguiente % 12) + 12) % 12) !== (((raizActual % 12) + 12) % 12)))
      ? aproxDiatonica(raizSiguiente)
      : fallback;
  }

  function aproxAlCambio(raizSiguiente, raizActual, fallback) {
    return (Number.isFinite(raizSiguiente) && ((((raizSiguiente % 12) + 12) % 12) !== (((raizActual % 12) + 12) % 12)))
      ? notaDeAproximacion(raizSiguiente)
      : fallback;
  }

  // Salto de OCTAVA audible. Bug histórico: las raíces caen en 36..43 y `raiz +
  // OCTAVA` (48..55) se salía de la ventana [24,47] → plegarARegistroGrave lo
  // devolvía EXACTAMENTE a la raíz, así que cada salto de octava de cada
  // generador era un no-op silencioso (el bajo "repetía la misma nota a distintos
  // ritmos"). Aquí elegimos la dirección que SÍ se oye: arriba si cabe en el
  // registro, si no una octava abajo (igual de idiomático en el bajo).
  function saltoOctava(raiz) {
    const base = plegarARegistroGrave(raiz);
    if (techoDeLaCara()) return base;
    // En el rodante psy la octava va siempre ARRIBA: con la raíz en Re2 el techo general la mandaba a Re1
    // (82 de 363 notas en el sótano, medido con --solo=bass).
    const techoDeLaOctava = techoDelRegistroGrave() === techoDelRodantePsy() ? techoDelRodantePsy() + OCTAVA : REGISTRO_MAX;
    return (base + OCTAVA <= techoDeLaOctava) ? base + OCTAVA : base - OCTAVA;
  }

  // ACOPLE BAJO↔BOMBO. El caller (refresh-managed-clip-midi) pasa la rejilla REAL del
  // kick (16 pasos booleanos). En funk/reggae/metal/punk/rock "bombo+bajo al unísono" ES
  // el sonido: el bajo debe pisar el ataque del kick, no posiciones fijas que asumen un
  // four-on-floor inexistente. Estos helpers GARANTIZAN una nota de raíz sobre cada onset
  // de kick de la mitad relevante del compás, sin cambiar las ALTURAS idiomáticas (solo el
  // CUÁNDO, para alinear con el bombo). Flag global window.BASS_FOLLOWS_KICK (default true).
  function kickActivo(kickPattern) {
    return window.BASS_FOLLOWS_KICK !== false && Array.isArray(kickPattern) && kickPattern.some(Boolean);
  }

  function pasosConKick(kickPattern) {
    const pasos = [];
    if (!Array.isArray(kickPattern)) return pasos;
    for (let p = 0; p < 16; p += 1) if (kickPattern[p]) pasos.push(p);
    return pasos;
  }

  // Añade/ancla notas de raíz en los pasos donde golpea el kick que aún no estén cubiertos
  // por una nota del bajo (tolerancia ±1 paso → no duplica un onset casi simultáneo). La
  // nota anclada lleva acento (el bajo "empuja" con el bombo). No quita las notas
  // idiomáticas existentes; solo GARANTIZA presencia sobre el bombo.
  // EL BAJO YA PUEDE SABER LA CALIDAD (2026-10-06, revisión de compositores). La nota de abajo
  // («aquí NO se conoce la calidad del acorde») era cierta en agosto; hoy acordeDiatonicoDesde la
  // da apilada en la escala madre, con los dominantes secundarios de la progresión de banda. Con
  // ella, el último color del compás es la 3ª (tocada como 10ª, arriba, que en el grave se oye
  // como color y no embarra): el bajista que solo toca raíz, quinta y octava suena a «power chord»
  // en cualquier género, y es la 3ª la que dice si el acorde es mayor o menor.
  // Knob: window.BAJO_CONOCE_CALIDAD = false (vuelve a quinta y octava a ciegas).
  function coloresConCalidad(raiz, colores) {
    if (window.BAJO_CONOCE_CALIDAD === false) return colores;
    const acordeDiatonicoDesde = window.UtilesDeClipMidi && window.UtilesDeClipMidi.acordeDiatonicoDesde;
    if (typeof acordeDiatonicoDesde !== 'function') return colores;
    const acorde = acordeDiatonicoDesde(raiz, null, null);
    const tercera = Number(acorde && acorde.tercera);
    if (tercera !== 3 && tercera !== 4) return colores;
    return colores.slice(0, -1).concat([OCTAVA + tercera]);
  }

  function anclarRaizAlKick(notas, raiz, base, vel, kickPattern, soloEstructural) {
    let pasosKick = pasosConKick(kickPattern);
    if (!pasosKick.length) return notas;
    // SOLO LOS TIEMPOS, NO LOS ADORNOS DEL BOMBO (2026-09-22). El lock bajo-bombo es la firma
    // del funk, pero anclarse a TODOS los onsets copia también las variaciones del bombo, que
    // cambian compás a compás — y entonces el bajo no puede tener riff. Medido: apagar el
    // anclaje bajaba el funk de 76 ritmos distintos a 31, o sea que dos tercios de la supuesta
    // "variedad" del bajo eran el bombo reflejado. Anclando solo a las NEGRAS se conserva el
    // lock donde el oído lo oye (los tiempos) y la figura del bajista deja de deshacerse.
    if (soloEstructural) pasosKick = pasosKick.filter((paso) => paso % 4 === 0);
    if (!pasosKick.length) return notas;
    // Kick DENSO (semicorcheas: metal/punk/doble bombo): anclar la raíz a TODOS los
    // onsets convertiría el bajo en una "ametralladora" que pisa la síncopa idiomática.
    // Reducimos a las posiciones estructurales: >8 onsets → solo negras (0,4,8,12);
    // 6-8 → solo corcheas (pares). Four-on-floor (≤5) se ancla entero como antes.
    if (pasosKick.length > 8) pasosKick = pasosKick.filter((paso) => paso % 4 === 0);
    else if (pasosKick.length > 5) pasosKick = pasosKick.filter((paso) => paso % 2 === 0);
    // EL LOCK ES DE ATAQUE, NO DE ALTURA (2026-08-29, el usuario: "el bajo monótono,
    // repetitivo y genérico, en cualquier género suena igual y con las mismas melodías").
    //
    // Medido sobre las familias: rock usaba la raíz en 10 de 10 notas, funk en 10 de 12,
    // trance 8 de 12. Lo que cambiaba entre géneros era el RITMO, nunca las NOTAS — y el
    // oído reconoce una línea por sus notas, así que todos los bajos sonaban al mismo bajo
    // con distinto patrón. Buena parte de eso salía de aquí: este anclaje mete la
    // FUNDAMENTAL en cada onset de bombo, encima de lo que el generador hubiera escrito.
    //
    // El propósito era bueno —el lock bajo-bombo es la firma de estos géneros— pero lo que
    // sincroniza las dos cosas es el ATAQUE, no la altura: un bajista toca la quinta o la
    // octava sobre un golpe de bombo y el lock sigue ahí. Ahora la raíz se reserva para los
    // apoyos estructurales (el 1 y el 3, donde la armonía tiene que quedar clara) y el
    // resto de los golpes se rellena con otra nota del acorde. Sin terceras: su calidad
    // depende del modo y aquí no se conoce; quinta, octava y séptima menor son seguras en
    // mayor y en menor. La elección es determinista por paso, no sorteada, para que el
    // mismo compás suene igual las dos veces que se genere.
    const anclaMelodica = true;
    // SIN SÉPTIMA (corregido 2026-08-29, "hemos perdido gramática"): la b7 solo pertenece
    // al acorde si es de dominante o menor — sobre una tríada mayor con 7ª mayor es una
    // nota ajena, y aquí NO se conoce la calidad del acorde, solo su raíz. La quinta y la
    // octava están en el acorde siempre, en mayor y en menor, así que son las únicas
    // seguras para rellenar a ciegas. Menos variedad, pero ninguna nota fuera de sitio:
    // un bajo es el instrumento donde una nota ajena se oye antes.
    const COLORES_DEL_ACORDE = coloresConCalidad(raiz, [QUINTA, OCTAVA, QUINTA, OCTAVA]);
    for (const paso of pasosKick) {
      const yaHay = notas.some((n) => Math.abs((n.startStep - base) - paso) <= 1);
      if (!yaHay) {
        // El 1 y el 3 son los apoyos donde la armonía se declara: ahí, raíz.
        const esApoyoEstructural = paso === 0 || paso === 8;
        const alturaDelAncla = (!anclaMelodica || esApoyoEstructural)
          ? raiz
          : raiz + COLORES_DEL_ACORDE[Math.floor(paso / 2) % COLORES_DEL_ACORDE.length];
        // El color va un punto por debajo de la raíz en velocity: apoya, no compite con
        // el golpe estructural.
        notas.push(nota(plegarARegistroGrave(alturaDelAncla), base + paso, 2,
          vel + (esApoyoEstructural || !anclaMelodica ? 4 : 0)));
      }
    }
    // Orden temporal estable para los escritores aguas abajo.
    notas.sort((a, b) => a.startStep - b.startStep);
    return notas;
  }

  // LA CARA QUE NO DEJA TOCAR SU BAJO (`toqueDelBajo: []` en la receta; delta: el pulgar monótono a negras, 2026-11-21).
  // Su figura no cambia con la forma ni se adorna: ni el toque de la canción (variacion-de-la-figura.js), ni el ataque de
  // llegada de la sección (figuraPorSeccion: en el solo metía una quinta nota y la carta de delta daba mediana 5 de 4),
  // ni el push del uno (empujarElUno).
  function caraConElBajoQuieto() {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    return Array.isArray(receta.toqueDelBajo) && !receta.toqueDelBajo.length;
  }

  // EL BOOGIE: la línea R-3-5-6-♭7-6-5-3 a corcheas (el motor del boogie-woogie y del shuffle). Bajo la raíz lo necesario
  // para que la ♭7 (R+10) NO supere el techo grave y la línea ASCIENDA limpia (si no, las notas altas se plegaban octava
  // abajo = boogie dentado). La tocan el blues-rock y las caras boogie y shuffle del blues.
  function lineaDeBoogie(raiz, base, vel, kickPattern) {
    let raizDelBoogie = raiz; while (raizDelBoogie + 10 > 46) raizDelBoogie -= 12;
    const grados = [0, 4, 7, 9, 10, 9, 7, 4];
    const boogie = grados.map((grado, indice) => nota(raizDelBoogie + grado, base + indice * 2, 2, vel + (indice === 0 ? 6 : 0) - (indice % 2) * 6));
    if (kickActivo(kickPattern)) anclarRaizAlKick(boogie, raiz, base, vel, kickPattern);
    return boogie;
  }

  // EL BAJO DE BLUES SEGÚN SU CARA (2026-11-21, carta de cada cara con el código del día: delta 0 %, «pulgar monótono»
  // con un walking de cinco golpes que se movía 1-3-5; shuffle 33 %, boogie pedido y walking dado). El blues camina a
  // negras (generarCompasWalking) salvo donde su carta pide otra figura:
  //   · boogie y shuffle → la línea de boogie a corcheas (carta: «1-3-5-6-♭7-6-5-3», ≥6 u 8 ataques por compás);
  //   · delta → el PULGAR MONÓTONO de la guitarra de blues rural: la raíz a negras, el 1 más fuerte (carta: «4 ataques en
  //     0, 4, 8 y 12 sobre la tónica»). El toque de la canción no lo adorna (`toqueDelBajo` de la receta).
  // null si la cara no pide nada propio.
  // …Y EL SLOW JAM DE RNB (2026-11-21, carta: «bajo de sinte largo y redondo», ≥50 % de notas de 6 pasos o más; tocaba un
  // bajo de funk de ocho golpes cortos): la raíz larga en el 1, la quinta larga en el 3 y una aproximación corta al
  // acorde siguiente. Con el banco FM de la cara (fm-bass-lately) y sin el toque de la canción (toqueDelBajo: []).
  // …Y EL DUB DE INGRAVIDEZ (2026-12-06, juez de caras; carta: «bajo de dub protagonista: grave, redondo, con silencios»,
  // 2-5 ataques por compás en MIDI 28-43 y al menos un silencio de una negra). Tocaba el bajo etéreo del género: una
  // nota larga en un compás de cada tres o cuatro. Una frase de dos compases —la raíz, la raíz otra vez a contratiempo
  // y la séptima menor de paso; después la raíz larga y un toque— con sus huecos. En la intro y el break calla: el
  // bajo de dub entra y sale, y ese hueco es el valle de la canción.
  function figuraDelDubIngravido(raiz, base, vel, compasAbsoluto) {
    const fase = String(window.getAutoComposerPhaseAtBar?.(compasAbsoluto)?.key || '').toLowerCase();
    if (fase === 'intro' || fase === 'break') return [];
    // El pliegue grave de siempre deja la raíz hasta en La2 (45); el dub vive una cuerda más abajo (carta: MIDI 28-43).
    const raizPlegada = plegarARegistroGrave(raiz);
    const raizDeDub = raizPlegada > 41 ? raizPlegada - 12 : raizPlegada;
    return Math.abs(Math.round(Number(compasAbsoluto) || 0)) % 2 === 0
      ? [nota(raizDeDub, base + 0, 3, vel + 4), nota(raizDeDub, base + 7, 2, vel - 6), nota(raizDeDub - 2, base + 10, 2, vel - 10)]
      : [nota(raizDeDub, base + 0, 6, vel + 2), nota(raizDeDub, base + 10, 2, vel - 8)];
  }
  function figuraDelBajoPorCara(raiz, base, vel, kickPattern, raizSiguiente, compasAbsoluto) {
    const cara = String((typeof window.getActiveSongRecipe === 'function' && (window.getActiveSongRecipe() || {}).name) || '').toLowerCase();
    const genero = String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
    if (genero === 'ingravidez' && cara === 'dub') return figuraDelDubIngravido(raiz, base, vel, compasAbsoluto);
    if (genero === 'rnb' && cara === 'slow-jam') {
      const raizGrave = plegarARegistroGrave(raiz);
      const larga = [nota(raizGrave, base + 0, 7, vel + 4), nota(plegarARegistroGrave(raiz + QUINTA), base + 8, 6, vel - 4)];
      if (Number.isFinite(raizSiguiente) && raizSiguiente !== raiz) larga.push(nota(aproxAlCambio(raizSiguiente, raiz, raizGrave), base + 14, 2, vel - 10));
      return larga;
    }
    // …Y EL QUIET STORM (2026-12-06, juez de caras; carta: bajo fretless o de dedos que canta, ≥40 % de notas de 4 pasos o
    // más; tocaba el bajo de funk de ocho golpes cortos, 0 % de notas largas). La raíz larga en el 1, la quinta corta de
    // paso antes del 3, la raíz larga otra vez en el 3 (la octava de arriba se probó y el registro del bajo la devuelve
    // abajo) y la aproximación al acorde que viene. Sin el toque de la canción (toqueDelBajo: []), que le picaba
    // fantasmas entre las largas.
    if (genero === 'rnb' && cara === 'quiet-storm') {
      const raizGrave = plegarARegistroGrave(raiz);
      const cantada = [nota(raizGrave, base + 0, 6, vel + 4), nota(plegarARegistroGrave(raiz + QUINTA), base + 6, 2, vel - 10), nota(raizGrave, base + 8, 5, vel - 2)];
      if (Number.isFinite(raizSiguiente) && raizSiguiente !== raiz) cantada.push(nota(aproxAlCambio(raizSiguiente, raiz, raizGrave), base + 14, 2, vel - 10));
      return cantada;
    }
    // …Y EL ROMANCE (2026-12-07; carta: el bajo en el 1). Tocaba una negra por tiempo; aquí una sola nota larga que
    // sostiene el compás bajo el arpegio de la guitarra (guitarras-de-clip.js, PATRON_DEL_ROMANCE).
    if (genero === 'acustico' && cara === 'romance') return [nota(plegarARegistroGrave(raiz), base + 0, 14, vel + 2)];
    return figuraDeBluesPorCara(raiz, base, vel, kickPattern);
  }
  function figuraDeBluesPorCara(raiz, base, vel, kickPattern) {
    if (String((window.state && window.state.autoComposerGenre) || '').toLowerCase() !== 'blues') return null;
    const cara = String((typeof window.getActiveSongRecipe === 'function' && (window.getActiveSongRecipe() || {}).name) || '').toLowerCase();
    if (cara === 'boogie' || cara === 'shuffle') return lineaDeBoogie(raiz, base, vel, kickPattern);
    if (cara === 'delta') {
      const raizGrave = plegarARegistroGrave(raiz);
      return [0, 4, 8, 12].map((paso) => nota(raizGrave, base + paso, 3, vel + (paso === 0 ? 6 : -4)));
    }
    return null;
  }

  function generarCompasRock(raiz, base, vel, energia, kickPattern, raizSiguiente, compasAbs) {
    // BAJO DE ROCK POR SUBESTILO (def ON, solo rockFamily — rock/hardrock): el blues-rock usa
    // boogie shuffle y el stoner graves pesados sostenidos. El resto (classic/hard/arena/garage/
    // indie/balada) + punk/metal/grunge (familia band, sin subgenre) → las corcheas de abajo.
    const subRock = recipeSubgenre();
      if (subRock === 'blues') return lineaDeBoogie(raiz, base, vel, kickPattern);   // BLUES-ROCK: boogie
      if (subRock === 'stoner') {
        // STONER/DOOM: graves PESADOS y sostenidos (downtuned), poca nota y mucho peso.
        const heavy = [nota(raiz, base + 0, 7, vel + 8), nota(raiz, base + 8, 7, vel + 4)];
        if (kickActivo(kickPattern)) anclarRaizAlKick(heavy, raiz, base, vel, kickPattern);
        return heavy;
      }
    const notas = [];
    // Corcheas raíz con octava en la 2ª mitad y aproximación al final.
    // F7-C (2026-08-13, eval:oficio: b.durs=1 — TODAS las notas de la misma duración,
    // y la aproximación iba hacia la PROPIA raíz porque raizSiguiente no llegaba):
    //  · la primera nota de cada 4º compás se SOSTIENE (dur 4) — el bajista respira
    //  · un empuje sostenido ocasional en el paso 6 (dur 3, el push del rock)
    //  · la aproximación del paso 14 apunta a la raíz del compás SIGUIENTE.
    const usaOctava = azarDelBajo() < 0.55;
    const pasos = energia > 0.7 ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 4, 6, 8, 12, 14];
    const compasQueRespira = (compasAbs % 4) === 0;   // absoluto: con clips de un compás, `base` es siempre 0 y respiraba en todos
    pasos.forEach((p, i) => {
      let pitch = raiz;
      let dur = 2;
      if (usaOctava && p >= 8 && (i % 2 === 1)) pitch = saltoOctava(raiz);
      if (p === 14 && azarDelBajo() < 0.45) {
        pitch = (Number.isFinite(raizSiguiente) && raizSiguiente !== raiz)
          ? ((window.BAJO_CONDUCCION_DIATONICA === true) ? aproxDiatonica(raizSiguiente) : raizSiguiente + (raizSiguiente > raiz ? -1 : 1))
          : notaDeAproximacion(raiz);
      }
      else if (p === 12 && azarDelBajo() < 0.25) pitch = raiz + QUINTA;
      if (p === 0 && compasQueRespira) dur = 4;
      else if (p === 6 && azarDelBajo() < 0.3) dur = 3;
      notas.push(nota(pitch, base + p, dur, vel + (p === 0 ? 6 : 0) - (i % 2) * 8));
    });
    if (compasQueRespira) {
      for (let k = notas.length - 1; k >= 0; k -= 1) {
        if (notas[k].startStep > base && notas[k].startStep < base + 4) notas.splice(k, 1);
      }
    }
    // ROCK/PUNK/METAL: el bajo SIGUE al bombo. Garantizamos raíz sobre cada onset de kick
    // (los riffs de metal/punk doblan el bombo nota a nota).
    if (kickActivo(kickPattern)) anclarRaizAlKick(notas, raiz, base, vel, kickPattern);
    return notas;
  }

  // `raizSegundaMitad` (opcional): la dominante de paso de la segunda mitad. El bajista la pisa en la tercera
  // parte —es lo que hace oír el cambio— y anda por ella en la cuarta.
  // `raizSiguiente`: la raíz del compás que viene. Caminar ES llegar: la cuarta negra (y la cola de la pompe) tiene que
  // apuntar ahí; sin ella, el bajo se aproximaba a su propia octava y el cambio de acorde no se anunciaba.
  function generarCompasWalking(raiz, base, vel, raizSegundaMitad, raizSiguiente) {
    const conSegundaMitad = Number.isFinite(raizSegundaMitad) && raizSegundaMitad !== raiz;
    // WALKING POR SUBESTILO (def ON): swing/bebop/cool/modal/blues caminan a negras (abajo). Pero
    // la BOSSA es un bajo de 2 (raíz+5ª, suave brasileño) y la BALADA respira (blancas). Lee
    // recipe.subgenre.
    // GYPSYSWING (auditoría 07-17): el subgénero 'manouche' no matcheaba NINGUNA rama →
    // las 6 recetas compartían el mismo walking de jazz. La base manouche real es el bajo
    // "en dos" de la pompe (raíz al 1, 5ª al 3); el walking a negras queda para el bebop
    // gitano y el empuje raíz-octava para el csárdás.
    if (String((window.state && window.state.autoComposerGenre) || '').toLowerCase() === 'gypsyswing') {
      const nombreGW = String(((window.state && window.state.autoComposerSongRecipe) || {}).name || '').toLowerCase();
      if (/ballade/.test(nombreGW)) {
        // Balada manouche: blancas que respiran (raíz, 5ª) bajo el rubato del solista.
        return [nota(raiz, base + 0, 7, vel - 4), nota(raiz + QUINTA, base + 8, 7, vel - 10)];
      }
      if (/csardas/.test(nombreGW)) {
        // Csárdás: empuje raíz↔octava con la 5ª de paso (el friska que acelera).
        return [nota(raiz, base + 0, 3, vel + 2), nota(raiz + QUINTA, base + 4, 3, vel - 8),
          nota(saltoOctava(raiz), base + 8, 3, vel - 2), nota(raiz + QUINTA, base + 12, 3, vel - 8)];
      }
      if (!/bebop/.test(nombreGW)) {
        // La pompe (pompe-menor/manouche/musette): bajo EN DOS — raíz al 1, 5ª al 3,
        // con aproximación suave al cierre que conduce al compás siguiente.
        return [nota(raiz, base + 0, 6, vel + 2), nota(raiz + QUINTA, base + 8, 5, vel - 6),
          nota(aproxAlCambio(raizSiguiente, raiz, notaDeAproximacion(saltoOctava(raiz))), base + 14, 2, Math.max(20, vel - 14))];
      }
      // gypsy-bebop → cae al walking de negras de abajo.
    }
    const subJazz = recipeSubgenre();
      // 'bossa' Y 'bossanova' (2026-11-05): las caras choro, violão-voz y tropicália declaran 'bossanova' y caían
      // al walking de jazz a negras de abajo — 3 de las 7 caras de bossa con el bajo del jazz.
      if (subJazz === 'bossa' || subJazz === 'bossanova') {
        // BOSSA NOVA: bajo de 2 — raíz en el 1, 5ª en el "y" del 2 y del 4 (el balanceo suave).
        const segunda = conSegundaMitad ? raizSegundaMitad : raiz;
        // LA ANTICIPACIÓN AL CAMBIO (2026-11-26, juez: COLA-RECICLADA del bajo en cuatro caras de bossa, 40-56 compases sin
        // estrenar figura). El bajo de dos era la misma figura en cada compás de la canción. El contrabajista de bossa, cuando
        // el acorde cambia, adelanta la raíz del siguiente a la última corchea (la «y» del 4) en vez de repetir la 5ª: la
        // armonía llega antes en el grave. No siempre: si no, sería otro bucle.
        const cambiaElAcorde = Number.isFinite(raizSiguiente) && ((((raizSiguiente - segunda) % 12) + 12) % 12) !== 0;
        const cierre = cambiaElAcorde && azarDelBajo() < 0.6
          ? segunda + ((((raizSiguiente - segunda) % 12) + 18) % 12) - 6   // la raíz siguiente, a ≤ 6 st de la segunda mitad
          : segunda + QUINTA;
        return [nota(raiz, base + 0, 4, vel), nota(raiz + QUINTA, base + 6, 2, vel - 8),
          nota(segunda, base + 8, 4, vel - 2), nota(cierre, base + 14, 2, vel - 8)];
      }
      if (subJazz === 'ballad') {
        // BALADA: bajo ESPACIOSO en blancas (raíz, 5ª) — deja respirar la melodía.
        return [nota(raiz, base + 0, 7, vel - 2), nota(conSegundaMitad ? raizSegundaMitad : raiz + QUINTA, base + 8, 7, vel - 8)];
      }
    // Negras: 1=raíz, 2=3ª, 3=5ª, 4=aproximación a la siguiente raíz. La 3ª sigue el
    // MODO de la canción el 70% de las veces (antes era 50/50 al azar → chocaba con el
    // acorde la mitad de las veces); el 30% restante conserva el cromatismo del estilo.
    const liveWalk = (typeof window.getLiveScaleDegrees === 'function') ? window.getLiveScaleDegrees() : null;
    const terceraModo = (liveWalk && Array.isArray(liveWalk.semis))
      ? (liveWalk.semis.includes(4) ? TERCERA_MAYOR : (liveWalk.semis.includes(3) ? TERCERA_MENOR : null))
      : null;
    const tercera = (terceraModo !== null && azarDelBajo() < 0.7)
      ? terceraModo
      : (azarDelBajo() < 0.5 ? TERCERA_MAYOR : TERCERA_MENOR);
    const cuartaSinCambio = azarDelBajo() < 0.5 ? raiz + SEXTA : notaDeAproximacion(saltoOctava(raiz));
    const cuarta = aproxAlCambio(raizSiguiente, raiz, cuartaSinCambio);
    if (conSegundaMitad) {
      // Raíz y 3ª del primer acorde; raíz y 5ª de la dominante (la 5ª es nota del V7 sea cual sea el modo).
      return [
        nota(raiz, base + 0, 3, vel + 4),
        nota(raiz + tercera, base + 4, 3, vel - 6),
        nota(raizSegundaMitad, base + 8, 3, vel),
        nota(raizSegundaMitad + QUINTA, base + 12, 3, vel - 8),
      ];
    }
    return [
      nota(raiz, base + 0, 3, vel + 4),
      nota(raiz + tercera, base + 4, 3, vel - 6),
      nota(raiz + QUINTA, base + 8, 3, vel - 2),
      nota(cuarta, base + 12, 3, vel - 8),
    ];
  }

  function generarCompasCountry(raiz, base, vel, raizSiguiente, compasAbs) {
    // TWO-BEAT (raíz al 1, quinta al 3): el bajo de Nashville no camina, ALTERNA. La
    // quinta va por DEBAJO cuando cabe (el "boom" grave del boom-chick) y por arriba si
    // se saldría del registro. En los compases pares, la segunda mitad sube de paso
    // (2 notas de aproximación) hacia la raíz del compás siguiente: el walk-up que
    // anuncia el cambio de acorde, único adorno que el idioma permite.
    raiz = plegarARegistroGrave(raiz);            // la raíz llega sin plegar (54 → 42): sin esto la 5ª salía por ARRIBA del registro
    const quintaAbajo = raiz - 5;
    const quinta = quintaAbajo >= REGISTRO_MIN + 4 ? quintaAbajo : raiz + QUINTA;
    // BOOM, NO BOOOOM (2026-09-24, oído: «country no tiene identidad»): las dos notas duraban 7 pasos,
    // un bajo ligado que tapaba el hueco donde entra el chick de 2 y 4. El contrabajo de Nashville
    // pega y suelta. En la balada de carretera sí se sostiene más.
    const receta = (window.state || {}).autoComposerSongRecipe || {};
    const duracion = /balada/.test(String(receta.name || '')) ? 6 : 3;
    const notas = [nota(raiz, base + 0, duracion, vel + 2), nota(quinta, base + 8, duracion, vel - 6)];
    const cambia = Number.isFinite(raizSiguiente) && raizSiguiente !== raiz;
    if (cambia && (compasAbs % 2 === 1)) {
      const destino = Math.abs(raizSiguiente - raiz) > 6 ? saltoOctava(raizSiguiente) : raizSiguiente;
      const direccion = destino >= raiz ? 1 : -1;
      notas[1] = nota(quinta, base + 8, 3, vel - 6);
      notas.push(nota(destino - direccion * 2, base + 12, 2, vel - 8));
      notas.push(nota(notaDeAproximacion(destino), base + 14, 2, vel - 4));
    }
    return notas;
  }

  function generarCompasTumbao(raiz, base, vel, raizSiguiente) {
    // BAJO LATINO POR SUBESTILO (def ON): TODO latin caía al tumbao de salsa, pero cumbia/
    // merengue/bachata/bolero tienen bajos MUY distintos. Salsa (son/dura/mambo/timba...) y el
    // genérico siguen con el tumbao vivo de abajo. Lee el subestilo de la receta. Flag
    const subLat = recipeSubgenre();
      const quintaLat = raiz + QUINTA;
      const octavaLat = saltoOctava(raiz);
      if (subLat === 'cumbia') {
        // CUMBIA: bajo bailable raíz↔5ª/8ª, bouncy en los pulsos 1 y 3 con la "y" (el chucu-chucu).
        return [nota(raiz, base + 0, 4, vel), nota(quintaLat, base + 6, 2, vel - 8),
          nota(octavaLat, base + 8, 4, vel - 2), nota(quintaLat, base + 14, 2, vel - 6)];
      }
      if (subLat === 'merengue') {
        // MERENGUE: bajo CONDUCTOR rapidísimo — raíz↔octava martilleando las negras (el "jaleo").
        return [nota(raiz, base + 0, 2, vel), nota(octavaLat, base + 4, 2, vel - 4),
          nota(raiz, base + 8, 2, vel), nota(octavaLat, base + 12, 2, vel - 4)];
      }
      if (subLat === 'bachata') {
        // BACHATA: síncopa con anticipación en el "y" del 4 (el golpe característico).
        return [nota(raiz, base + 0, 4, vel), nota(quintaLat, base + 6, 2, vel - 8),
          nota(raiz, base + 8, 3, vel - 2), nota(octavaLat, base + 14, 2, vel)];
      }
      if (subLat === 'bolero') {
        // BOLERO: lento y romántico — raíz larga + 5ª que respira, sin empujar.
        return [nota(raiz, base + 0, 8, vel - 4), nota(quintaLat, base + 8, 7, vel - 10)];
      }
      // EL TUMBAO DEJA LIBRE EL 1 (2026-11-03, PLAN-DIEZ F7.3; lector clave: el 1 del bajo libre en 0 % de los compases).
      // El bajo de salsa no marca el uno: toca el «y» del 2 (paso 6) con el acorde que suena y en el 4 (paso 12) ADELANTA
      // la raíz del acorde siguiente y la deja sonar por encima de la barra. Así el acorde nuevo ya está en el bajo cuando
      // llega su compás, y el 1 queda para la clave y el piano. Es neutro a la clave: se toca igual en sus dos compases.
      // Cada subestilo cambia la densidad y el color entre esos dos anclajes, nunca el uno. Antes (07-13) todos ponían la
      // raíz en el 1 y anticipaban en el «y» del 4: el tumbao de un bajo de rock con una síncopa al final.
      const sextaLat = raiz + SEXTA;
      const anticipaLat = Number.isFinite(raizSiguiente) ? plegarARegistroGrave(raizSiguiente) : octavaLat;
      // Ligada por encima de la barra hasta antes del «y» del 2 siguiente: el uno suena sin que nadie lo ataque.
      const LIGADA = 6;
      if (subLat === 'chacha') {
        // EL CHACHACHÁ NO ES TUMBAO: su bajo marca el 1 y el 3 y prepara el «cha-cha» del 4. Se queda con su uno.
        return [nota(raiz, base + 0, 6, vel + 2), nota(quintaLat, base + 8, 4, vel - 6), nota(anticipaLat, base + 14, 2, vel - 2)];
      }
      if (subLat === 'romantica') {
          // Suave y espacioso: las dos notas del tumbao, largas.
          return [nota(raiz, base + 6, 6, vel - 4), nota(anticipaLat, base + 12, LIGADA, vel - 4)];
        }
        if (subLat === 'dura') {
          // NY dura: apretado y golpeado, con la octava entre los dos anclajes y la anticipación fuerte.
          return [nota(raiz, base + 6, 3, vel + 4), nota(octavaLat, base + 10, 2, vel - 2), nota(anticipaLat, base + 12, LIGADA, vel + 4)];
        }
        if (subLat === 'mambo') {
          // Big band: el «y» del 2, la octava en el 3 y la anticipación marcada (el empuje de la sección).
          return [nota(raiz, base + 6, 2, vel + 4), nota(octavaLat, base + 8, 2, vel - 2), nota(raiz, base + 10, 2, vel - 6), nota(anticipaLat, base + 12, LIGADA, vel + 2)];
        }
        if (subLat === 'timba') {
          // Cubana moderna: el bajo más ocupado, pero también deja el uno: síncopa, octava y aproximación al 4.
          const aproxTimba = aproxAlCambio(raizSiguiente, raiz, sextaLat);
          return [nota(quintaLat, base + 3, 2, vel - 6), nota(raiz, base + 6, 2, vel + 2), nota(octavaLat, base + 9, 2, vel - 4),
            nota(aproxTimba, base + 11, 1, vel - 10), nota(anticipaLat, base + 12, 4, vel)];
        }
        if (subLat === 'songo') {
          // El songo mueve el tumbao: 6ª y 5ª entre los anclajes y la anticipación en el «y» del 4.
          return [nota(raiz, base + 6, 2, vel), nota(sextaLat, base + 8, 2, vel - 6), nota(octavaLat, base + 11, 2, vel - 4), nota(anticipaLat, base + 14, 4, vel)];
        }
        if (subLat === 'guaracha') {
          // Rápida y directa: los dos anclajes y nada más.
          return [nota(raiz, base + 6, 4, vel + 2), nota(anticipaLat, base + 12, LIGADA, vel)];
        }
    // Tumbao VIVO (son y genérico). Anclas fijas: el «y» del 2 y la anticipación en el 4, el uno libre. Lo demás VARÍA
    // para que el bajista sepa más de dos notas: color cambiante entre los anclajes (5ª/6ª/7ª/8ª), octava ocasional
    // y, cuando cambia el acorde, una nota de aproximación antes del 4 que lleva a la raíz anticipada.
    const jit = () => Math.round((azarDelBajo() * 2 - 1) * 5); // ±5 humanización
    const haySig = Number.isFinite(raizSiguiente);
    const cambiaAcorde = haySig && ((((raizSiguiente - raiz) % 12) + 12) % 12) !== 0;
    const colores = [QUINTA, QUINTA, SEXTA, SEPTIMA_MENOR, OCTAVA]; // grados seguros (sin 3ª: cuadra en may/men)
    // La octava como color debe pasar por saltoOctava (si no, se plegaba a la raíz).
    const pitchColor = () => {
      const c = colores[(azarDelBajo() * colores.length) | 0];
      const crudo = c === OCTAVA ? saltoOctava(raiz) : raiz + c;
      // La b7 "segura" relativa al ACORDE no lo es respecto a la ESCALA (Fa sobre Sol en La
      // dórico, ficha 2026-09-04): el color se ajusta al grado más cercano de la escala viva.
      return (window.BAJO_CONDUCCION_DIATONICA === true) ? ajustarAEscalaViva(crudo) : crudo;
    };
    const notas = [];
    // «y» del 2 — la raíz del acorde que suena; a veces una octava arriba (acento de bajista).
    notas.push(nota(azarDelBajo() < 0.18 ? saltoOctava(raiz) : raiz, base + 6, azarDelBajo() < 0.5 ? 3 : 2, vel + 4 + jit()));
    if (cambiaAcorde && azarDelBajo() < 0.7) {
      // WALK: una aproximación hacia la raíz del acorde siguiente justo antes de anticiparla.
      const dir = raizSiguiente > raiz ? 1 : -1;
      // WALK DIATÓNICO (2026-09-03, ficha de fusión/breaks-psicodelicos): el paso sale de la escala viva si el knob lo pide.
      // EN WORLD, POR LA ESCALA (2026-12-07, juez: ROZA en seis caras —atlántica, seda, andina, afro-oeste, asia-cuerda,
      // marimba-ritual—; el usuario: «dale»). World toma prestado el tumbao, pero sus caras son modales y de folclore: el
      // Fa–Fa♯–Sol del walk cromático caía fuera de la escala (5 % de choques contra el acorde, 14 % de notas fuera). El
      // cromatismo se queda donde es idioma: salsa, latin y cumbia.
      const esWorld = String((window.state && window.state.autoComposerGenre) || '').toLowerCase() === 'world';
      const paso = (window.BAJO_CONDUCCION_DIATONICA === true || esWorld)
        ? ((dir > 0) ? escaleraDiatonicaHacia(raizSiguiente, 1, esWorld) : escaleraDiatonicaDesde(raizSiguiente, 1, esWorld))[0]
        : raizSiguiente - dir;   // el walk cromático: el idioma (oído 09-04)
      notas.push(nota(plegarARegistroGrave(paso), base + 10, 2, vel - 8 + jit()));
    } else if (azarDelBajo() < 0.5) {
      // Color VARIABLE en el 3+ (no siempre la quinta) → más notas distintas.
      notas.push(nota(pitchColor(), base + 10, 2, vel - 10 + jit()));
    }
    // 4 — la anticipación: raíz siguiente, aproximación cromática u octava, ligada sobre la barra.
    const r = azarDelBajo();
    let antPitch;
    if (haySig && r < 0.75) antPitch = plegarARegistroGrave(raizSiguiente);
    else if (haySig && r < 0.9) antPitch = notaDeAproximacion(raizSiguiente);
    else antPitch = saltoOctava(raiz);
    notas.push(nota(antPitch, base + 12, LIGADA, vel + jit()));
    return notas;
  }

  /**
   * AFROBEATS: el riff que respira. Dos compases de figura (A/B) que se alternan —
   * el género vive de la repetición hipnótica con una variación pequeña, no de una
   * línea que cambia cada compás. Anclas: el 1 (largo, es el suelo), la "y" del 2
   * (el empuje que baila con el shaker) y un remate corto antes del 4. El tiempo 3
   * queda casi siempre VACÍO: ese hueco es la firma del género, y rellenarlo es
   * justo lo que lo convierte en un latin genérico. La octava aparece de tarde en
   * tarde en la figura B, y en el último compás de frase se aproxima al acorde
   * siguiente. Knob: window.AFROBEATS_BASS_IDIOM = false → vuelve al tumbao.
   */
  function generarCompasAfrobeats(raiz, base, vel, raizSiguiente, compasIndex) {
    const notas = [];
    const figuraB = (((compasIndex % 2) + 2) % 2) === 1;
    // EL LOG DRUM DEL AMAPIANO (2026-11-13, juez de caras: la carta pide «bajo percusivo corto, afinado, sincopado, frase de 2
    // compases: dur 1-2 pasos en ≥80 %, ≥40 % de ataques en pasos impares, distinto compás a compás» y tocaba el afrobeats de
    // ancla larga en el 1). La cara lo pide con `bajoLogDrum: true`: golpes de 1-2 pasos que esquivan el bombo, con la
    // octava y la quinta que saltan; la segunda mitad de la frase responde a la primera.
    const recetaDelLogDrum = typeof window.getActiveSongRecipe === 'function' ? (window.getActiveSongRecipe() || {}) : {};
    if (recetaDelLogDrum.bajoLogDrum === true) {
      const golpes = figuraB
        ? [[0, 0, 2], [3, 12, 1], [7, 7, 1], [9, 0, 1], [11, 12, 2], [14, 7, 1]]
        : [[0, 0, 2], [3, 0, 1], [5, 12, 1], [8, 7, 2], [11, 0, 1], [13, 12, 1], [15, 7, 1]];
      for (const [paso, intervalo, dur] of golpes) {
        const altura = intervalo === 12 ? saltoOctava(raiz) : raiz + intervalo;
        notas.push(nota(altura, base + paso, dur, paso % 2 === 1 ? vel - 4 : vel + 2));
      }
      return notas;
    }
    const oct = saltoOctava(raiz);
    // Ancla del 1: larga y con peso (el suelo del groove).
    notas.push(nota(raiz, base + 0, figuraB ? 3 : 4, vel));
    // El empuje de la "y" del 2 (paso 6): corto y algo más flojo — es el que baila.
    notas.push(nota(raiz, base + 6, 2, vel - 8));
    // Figura B: guiño de octava en el "a" del 3 (paso 11), sin llenar el hueco del 3.
    if (figuraB) notas.push(nota(oct, base + 11, 1, vel - 18));
    // Remate antes del 4 (paso 14): en el último compás de la frase, aproximación al
    // acorde siguiente; si no, la raíz otra vez, corta.
    const cierraFrase = (((compasIndex % 4) + 4) % 4) === 3;
    const destino = cierraFrase ? aproxAlCambio(raizSiguiente, raiz, raiz + QUINTA) : raiz;
    notas.push(nota(destino, base + 14, 2, vel - 4));
    return notas;
  }

  // EL FUNK TIENE RIFF, Y UN RIFF ES LO QUE VUELVE (2026-09-22, oído del usuario: "el funk
  // suena raro"). Medido con el lector `desarrollo` sobre 96 compases: el bajo de funk daba
  // **76 ritmos distintos y 62 de ellos salían UNA SOLA VEZ** — o sea, ni un compás rítmico
  // se repetía en toda la canción. Eso no es un bajista variando: es que la figura se
  // re-sortea cada compás (`Math.random()` en el paso 14 y en el 12 del soul) y encima el
  // anclaje al bombo cambia con él (apagar BASS_FOLLOWS_KICK ya bajaba de 76 a 31 ritmos).
  // Sin repetición no hay riff, y sin riff el oído no reconoce la línea.
  //   El remedio tiene precedente EN ESTE ARCHIVO: el slap elige sus tres figuras "determinista
  // por posición" justo para que no sea un bucle Y siga siendo reconocible. Aquí igual, pero
  // con la unidad del género: la FRASE DE CUATRO COMPASES. Los tres primeros compases llevan
  // la figura estable y el CUARTO cierra con la aproximación — que es lo que hace un bajista
  // de funk de verdad: repite y cierra la frase.
  // Compás ABSOLUTO: con `base`, que es local al clip, un clip de uno o dos compases no cerraba nunca.
  function cierraLaFrase(compasAbs) {
    return (compasAbs % 4) === 3;
  }

  function generarCompasFunk(raiz, base, vel, energia, kickPattern, raizSiguiente, compasAbs) {
    // BAJO DE FUNK POR SUBESTILO (def ON): el funk clásico/P-funk vive del ghost-note y "the One"
    // (abajo). Pero el DISCO es el "octave bass" bombeante y el SOUL (Motown/Stax) es un bajo
    // MELÓDICO redondo (el del soul de los 60), no picado. Lee recipe.subgenre.
    // El cierre de frase conduce a la raíz que viene; en un vamp de un acorde, esa es la propia.
    const aproximacionDeCierre = () => notaDeAproximacion(Number.isFinite(raizSiguiente) ? raizSiguiente : raiz);
    const generoIdioma = String(window.state?.autoComposerGenre || '').toLowerCase();
      let saborDefecto = null;
      if (generoIdioma === 'mixed') saborDefecto = 'soul';
      // DISCO como género (2026-10-29): el octave bass de corcheas en todas sus caras menos funk-chic, que es el bajo
      // sincopado del disco-funk: ese es el del funk, con sus ghost notes.
      else if (generoIdioma === 'disco') {
        const caraDeDisco = String((typeof window.getActiveSongRecipe === 'function' && (window.getActiveSongRecipe() || {}).name) || '').toLowerCase();
        saborDefecto = caraDeDisco === 'funk-chic' ? null : 'disco';
      }
      else if (generoIdioma === 'pop') {
        const nombreReceta = String((typeof window.getActiveSongRecipe === 'function'
          && (window.getActiveSongRecipe() || {}).name) || '').toLowerCase();
        saborDefecto = /(dance|synthpop)/.test(nombreReceta) ? 'disco' : 'soul';
      }
      const subFunk = recipeSubgenre() || saborDefecto;
      const octFunk = saltoOctava(raiz);
      if (subFunk === 'disco') {
        // DISCO: octave bass en corcheas (el "doom-chick" raíz↔octava que bombea la pista).
        // LA OCTAVA VA ARRIBA (2026-10-29, medido con disco como género): con la raíz en Do2 la octava de arriba (48)
        // pasaba del techo de la ventana (47), saltoOctava la mandaba ABAJO a Do1 (24, 32 Hz) y la protección del
        // sótano la devolvía a 36: el raíz↔octava sonaba raíz↔raíz, corcheas en una nota. El bajo de disco va de la
        // raíz grave del bajo eléctrico (Mi1-Re#2) a su octava de arriba, que puede asomar hasta Re#3 como en el disco.
        let graveDisco = plegarARegistroGrave(raiz);
        while (graveDisco > 39) graveDisco -= OCTAVA;
        while (graveDisco < 28) graveDisco += OCTAVA;
        if (generoIdioma === 'disco') {
          // La figura del género: raíz grave en cada negra (con el bombo) y la octava en cada «y», las dos tocadas —la
          // de arriba es el «chick» que se oye, no una fantasma—; nota() pliega a 47, así que la de arriba va a mano.
          const octavaDeArriba = graveDisco + OCTAVA;
          const figuraDisco = [];
          for (let negra = 0; negra < 4; negra += 1) {
            figuraDisco.push(nota(graveDisco, base + negra * 4, 2, vel + (negra % 2 === 0 ? 6 : 2)));
            figuraDisco.push({ pitch: octavaDeArriba, startStep: base + negra * 4 + 2, durationSteps: 1, velocity: Math.round(Math.max(40, Math.min(127, vel - 2))) });
          }
          return figuraDisco;
        }
        const notasDisco = [
          nota(raiz, base + 0, 2, vel + 6), nota(octFunk, base + 4, 2, vel - 2),
          nota(raiz, base + 8, 2, vel + 2), nota(octFunk, base + 12, 2, vel - 2),
          nota(raiz, base + 2, 1, vel - 18), nota(octFunk, base + 6, 1, vel - 18),
          nota(raiz, base + 10, 1, vel - 18), nota(octFunk, base + 14, 1, vel - 12),
        ];
        if (kickActivo(kickPattern)) anclarRaizAlKick(notasDisco, raiz, base, vel, kickPattern, true);
        return notasDisco;
      }
      // EL BAJO QUE CAMINA DE MOTOWN (2026-11-13, juez de caras: la carta de motown pide «corcheas sincopadas con notas de
      // paso cromáticas, 6-10 ataques por compás, anticipando el compás siguiente en el paso 14» y el soul redondo tocaba 4).
      // Lo pide la cara (`bajoDeMotown: true`): raíz y su octava, la quinta con su cromática de abajo, la sexta del grado
      // y la anticipación del 14 hacia la raíz que viene.
      const recetaDelBajoSoul = typeof window.getActiveSongRecipe === 'function' ? (window.getActiveSongRecipe() || {}) : {};
      if (subFunk === 'soul' && recetaDelBajoSoul.bajoDeMotown === true) {
        const quintaArriba = raiz + QUINTA;
        const notasMotown = [
          nota(raiz, base + 0, 2, vel + 6), nota(octFunk, base + 3, 1, vel - 10), nota(quintaArriba, base + 4, 2, vel - 2),
          nota(raiz + sextaDelGrado(raiz), base + 6, 2, vel - 8), nota(raiz, base + 8, 2, vel + 2),
          nota(quintaArriba - 1, base + 10, 1, vel - 12), nota(quintaArriba, base + 11, 2, vel - 6),
          nota(aproximacionDeCierre(), base + 14, 2, vel - 4),
        ];
        if (kickActivo(kickPattern)) anclarRaizAlKick(notasMotown, raiz, base, vel, kickPattern, true);
        return notasMotown;
      }
      if (subFunk === 'soul') {
        // SOUL (Motown/Stax): bajo MELÓDICO y redondo (el del soul de los 60) — raíz, 5ª, 6ª, aproximación;
        // fluye en vez de picar (menos ghost que el funk duro).
        // LA 6.ª DEL GRADO (2026-11-05, F2 tanda 9), la misma decisión que el walking del ska: la 6.ª MAYOR fija sobre los
        // acordes menores es dórica (Fa♯ sobre Lam en La eólico, Do♯ sobre Mim) y chocaba con el Fa y el Do que toca el
        // resto de la banda; FuerteEsAcorde la bajaba medio tono (soul southern: ~270 por canción). La 5.ª no se toca.
        const notasSoul = [
          nota(raiz, base + 0, 4, vel + 4), nota(raiz + QUINTA, base + 6, 2, vel - 6),
          nota(raiz + sextaDelGrado(raiz), base + 10, 2, vel - 8),
          nota(cierraLaFrase(compasAbs) ? aproximacionDeCierre() : octFunk, base + 12, 4, vel - 4),
        ];
        if (kickActivo(kickPattern)) anclarRaizAlKick(notasSoul, raiz, base, vel, kickPattern, true);
        return notasSoul;
      }
    // SLAP DE VERDAD (2026-09-07, "dale al slap de funk"): con el banco de slap (pulgar + POP
    // por capa de velocidad ≥100) la figura clásica seguía siendo la de dedos: raíz-ghost-
    // octava. El slap tiene su propio vocabulario y es sobre todo el PAR pulgar→pop a la
    // octava (el slap de los 70) y la ametralladora de pulgares apagados antes
    // del pop. Tres figuras que rotan por compás (determinista por posición) para que no sea
    // un bucle; los pops van escritos a ≥102 para caer en la capa de pop pase lo que pase
    // con la expansión dinámica (que ancla el máximo).
    const bancoSlap = /slap/.test(bancoDelBajo(String(window.state?.autoComposerGenre || '')));
    if (bancoSlap) return generarCompasSlap(raiz, base, vel, energia, kickPattern, compasAbs);
    const notas = [
      nota(raiz, base + 0, 2, vel + 8),
      nota(raiz, base + 3, 1, vel - 26), // ghost
      nota(saltoOctava(raiz), base + 6, 2, vel - 2),
      nota(raiz, base + 8, 2, vel),
    ];
    if (energia > 0.5) {
      notas.push(nota(raiz + SEPTIMA_MENOR, base + 11, 1, vel - 20));
      notas.push(nota(saltoOctava(raiz), base + 12, 2, vel - 4));
    }
    notas.push(nota(cierraLaFrase(compasAbs) ? aproximacionDeCierre() : raiz + QUINTA, base + 14, 2, vel - 8));
    // FUNK/SOUL/DISCO: el "lock" bajo-bombo es la firma del género. Anclamos raíz a los
    // onsets de kick (los ghost/síncopas idiomáticos se conservan tal cual); con
    // FUNK_RIFF_ESTABLE, solo a los estructurales — ver la nota de anclarRaizAlKick.
    if (kickActivo(kickPattern)) anclarRaizAlKick(notas, raiz, base, vel, kickPattern, true);
    return notas;
  }

  function generarCompasSlap(raiz, base, vel, energia, kickPattern, compasAbs) {
    // EL PULGAR ABAJO, EL POP ARRIBA (medido tras la primera versión: el banco cubre 28-48, así
    // que un pop a raíz+12 sobre una raíz alta se plegaba a la MISMA nota del pulgar). Como el
    // bajista real: la raíz aguda se pulgarea en la octava grave (cuerda Mi/La, 28-39) y el pop
    // cae en su octava dentro del banco; si la octava no cabe, el pop es la 5ª.
    const raizPlegada = plegarARegistroGrave(raiz);
    const pulgarBase = raizPlegada >= 40 ? raizPlegada - 12 : raizPlegada;
    const popOctava = pulgarBase + 12 <= 48 ? pulgarBase + 12 : pulgarBase + 7;
    const crudo = (pitch, paso, dur, velocidad) => ({ pitch, startStep: base + paso, durationSteps: Math.max(1, dur), velocity: Math.round(Math.max(40, Math.min(127, velocidad))) });
    const pop = (pitch, paso, dur, extra) => {
      const objetivo = (pitch - raiz === 12) ? popOctava : (pitch - raiz === QUINTA ? pulgarBase + 7 : pulgarBase + 10);
      const n = crudo(Math.min(48, objetivo), paso, dur, Math.max(102, vel + 14 + (extra || 0)));
      n.__pop = true;
      return n;
    };
    const thumb = (pitch, paso, dur, delta) => crudo(pitch === raiz ? pulgarBase : Math.min(48, pulgarBase + (pitch - raiz)), paso, dur, Math.min(99, vel + (delta || 0)));
    const figura = (compasAbs + (raiz % 3)) % 3;   // absoluto: con `base`, cada clip volvía a la misma figura
    let notasSlap;
    if (figura === 0) {
      // Pulgar→pop a la octava, el par que define el estilo; el 3 responde al 1.
      notasSlap = [thumb(raiz, 0, 2, 8), pop(raiz + 12, 3, 1, 2), thumb(raiz, 6, 1, 2), thumb(raiz, 8, 2, 6),
        pop(raiz + 12, 11, 1, 0), thumb(raiz, 12, 1, 0), pop(raiz + QUINTA, 14, 1, -2)];
    } else if (figura === 1) {
      // "The One" y la ametralladora: pulgares apagados en semicorcheas que desembocan en el pop.
      notasSlap = [thumb(raiz, 0, 2, 10), thumb(raiz, 4, 1, -22), thumb(raiz, 5, 1, -24), pop(raiz + 12, 6, 1, 2),
        thumb(raiz, 8, 2, 4), pop(raiz + SEPTIMA_MENOR, 10, 1, 0), thumb(raiz, 12, 1, -2),
        thumb(raiz, 14, 1, -20), pop(raiz + 12, 15, 1, 4)];
    } else {
      // Pregunta-respuesta: pulgar en el 1 y el 3, pops sincopados en las "y".
      notasSlap = [thumb(raiz, 0, 2, 8), pop(raiz + 12, 2, 1, 0), thumb(raiz, 4, 1, -18), thumb(raiz + QUINTA, 6, 2, 0),
        thumb(raiz, 8, 2, 6), pop(raiz + 12, 10, 1, 2), thumb(raiz, 13, 1, -20), pop(raiz + 12, 14, 1, 4)];
    }
    if (energia <= 0.45) notasSlap = notasSlap.filter((n) => (n.startStep - base) % 2 === 0);   // en el valle, sin ametralladora
    if (kickActivo(kickPattern)) anclarRaizAlKick(notasSlap, raiz, base, vel, kickPattern);
    return notasSlap;
  }

  // LA OCTAVA DEL REGGAE VA A MANO (como en el disco): con la raíz en Do2-Re#2 (36-39), raíz+12 pasa del techo de nota() (47)
  // y se plegaba a la propia raíz; la contestación de arriba, que es la frase del riff, sonaba raíz sobre raíz.
  function notaDeOctavaReggae(raiz, startStep, durationSteps, velocity) {
    return { ...nota(raiz, startStep, durationSteps, velocity), pitch: raiz + OCTAVA };
  }

  // EL BAJO DE CADA OLA DEL SKA (2026-11-21, carta de cada cara con el código del día: two-tone 4 ataques donde pide ≥6,
  // rocksteady-ska 6 donde pide ≤5). Las seis caras caminaban igual. La segunda ola (two-tone) es un bajo eléctrico de púa
  // a CORCHEAS sobre la raíz, que en el último golpe se asoma a la raíz siguiente; el rocksteady ralentiza y ROMPE la
  // línea: la raíz larga, la quinta y la 6.ª juntas a mitad del compás y un hueco hasta el compás siguiente (la
  // aproximación solo cuando cambia el acorde). El resto de caras (primera ola), null: caminan.
  function bajoDeLaOlaDelSka(subgenero, { raizSka, quintaSka, bordaduraSka, aproximacion }, base, vel) {
    if (subgenero === 'ska2') {
      return [0, 2, 4, 6, 8, 10, 12, 14].map((paso) => nota(paso === 14 && aproximacion !== null ? aproximacion : raizSka, base + paso, 2, vel + (paso % 4 === 0 ? 2 : -8)));
    }
    if (subgenero === 'rocksteady') {
      const roto = [nota(raizSka, base + 0, 5, vel + 2), nota(quintaSka, base + 6, 2, vel - 6), nota(bordaduraSka, base + 8, 3, vel - 4)];
      if (aproximacion !== null) roto.push(nota(aproximacion, base + 14, 2, vel - 8));
      return roto;
    }
    return null;
  }

  // La figura de la canción (riff-de-bajo-de-cancion.js) pasada a notas; null si el módulo no está.
  function notasDeLaFiguraDeReggae(subestilo, raiz, base, vel, compasAbs, pasoDelPeso) {
    const figura = window.RiffDeBajoDeCancion?.figuraDeReggae?.(subestilo, compasAbs, pasoDelPeso);
    // En dub la quinta que se sale del registro grave (MIDI 45) se toca por debajo de la raíz.
    const alturaDe = (intervalo) => (subestilo === 'dub' && raiz + intervalo > 45 ? raiz + intervalo - 12 : raiz + intervalo);
    return figura ? figura.map(([paso, intervalo, duracion, dVel]) => (intervalo === OCTAVA
      ? notaDeOctavaReggae(raiz, base + paso, duracion, vel + dVel) : nota(alturaDe(intervalo), base + paso, duracion, vel + dVel))) : null;
  }

  function generarCompasReggae(raiz, base, vel, kickPattern, raizSiguiente, compasAbs) {
    // BAJO POR SUBESTILO (def ON): el reggae es música LIDERADA POR EL BAJO y la línea cambia
    // radicalmente entre subestilos. El gran diferenciador: el SKA CAMINA (walking bass de negras,
    // su motor), el REGGAE CAE (one-drop con peso en el 3). Y dentro del reggae: el DUB deja
    // ESPACIO (el bajo se va y vuelve), el STEPPERS conduce a negras, el DANCEHALL sincopa.
    // Lee el subestilo de la receta.
    const subReg = recipeSubgenre();
      const generoReg = String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
      const esSka = generoReg === 'ska' || /^ska/.test(subReg);
      // EL BAJO DE REGGAE VIVE ABAJO (10-29, cartas de idioma: 41 % de las notas por encima de MIDI 45 en roots y one-drop).
      // La ventana general del bajo (hasta Si2) dejaba la raíz en La♯2 o Si2 y la octava caía por debajo: el peso del
      // one-drop sonaba en el registro de la guitarra. Los bajistas del roots de los 70 y 80 tocan la raíz en Mi1-Re♯2 y suben a
      // la octava para contestar; la raíz siguiente se pliega cerca de la nueva para que la aproximación no salte.
      if (!esSka) {
        const raizEnLaVentana = Math.round(raiz);
        raiz = raizEnLaVentana;
        while (raiz > 39) raiz -= 12;
        while (raiz < 28) raiz += 12;
        if (Number.isFinite(raizSiguiente)) {
          while (raizSiguiente - raiz > 6) raizSiguiente -= 12;
          while (raiz - raizSiguiente > 6) raizSiguiente += 12;
        }
      }
      if (esSka) {
        // WALKING BASS del ska: negras que CAMINAN suave raíz→5ª→6ª→aproximación a la raíz
        // siguiente (stepwise, en registro; no el salto de sub-octava del reggae). El motor del ska.
        //
        // EN EL REGISTRO DEL BAJO (2026-08-05, oído: "el bajo suena por encima de todo").
        // La línea se construía SUMANDO intervalos (+7, +9) sobre una raíz ya plegada al
        // tope del registro: medido, el walking de ska vivía en 38-52 (mediana 43) cuando
        // un bajo eléctrico camina en 28-43 — el registro de la guitarra rítmica, con la
        // que se peleaba. Ahora la raíz se ancla en la MITAD GRAVE (28-40) y cada nota
        // derivada se pliega al registro del bajo: mismo dibujo melódico, una octava más
        // abajo, que es donde vive el instrumento.
        const raizSka = (() => { let r = plegarARegistroGrave(raiz); while (r > 40) r -= 12; while (r < 28) r += 12; return r; })();
        const enRegistroSka = (n) => { let p = Math.round(n); while (p > 45) p -= 12; while (p < 28) p += 12; return p; };
        const objetivo = Number.isFinite(raizSiguiente) ? raizSiguiente : raiz;
        const aproxCruda = (objetivo === raiz) ? (raizSka + QUINTA)
          : ((window.BAJO_CONDUCCION_DIATONICA === true) ? aproxDiatonica(objetivo) : objetivo + (objetivo > raiz ? -2 : 2));
        // LA 6.ª DEL GRADO (2026-11-05, F2): el «1-5-6-5» del rocksteady pasaba por la 6.ª MAYOR fija, y sobre los acordes
        // menores (vi, iii) caía fuera de la tonalidad (La menor en Do: Fa♯); FuerteEsAcorde la plegaba a la 7.ª en el
        // tiempo 3 (216 por canción). La bordadura es la 6.ª de la escala: mayor en I, ii y IV; menor en iii y vi.
        // Y LA FIGURA SE PLIEGA ENTERA: plegando nota a nota, cuando la 6.ª no cabía arriba bajaba sola una octava y quedaba
        // a una 7.ª de la quinta —ya no era bordadura—. Si no cabe, la quinta y la 6.ª van juntas por debajo de la raíz.
        const sextaSka = sextaDelGrado(raizSka);
        const cabeArriba = raizSka + sextaSka <= 45;
        const quintaSka = cabeArriba ? raizSka + QUINTA : raizSka + QUINTA - 12;
        const bordaduraSka = cabeArriba ? raizSka + sextaSka : raizSka + sextaSka - 12;
        const deLaOla = bajoDeLaOlaDelSka(subReg, { raizSka, quintaSka, bordaduraSka, aproximacion: objetivo === raiz ? null : enRegistroSka(aproxCruda) }, base, vel);
        if (deLaOla) return deLaOla;
        return [nota(raizSka, base + 0, 3, vel), nota(quintaSka, base + 4, 3, vel - 6),
          nota(bordaduraSka, base + 8, 3, vel - 3), nota(objetivo === raiz ? quintaSka : enRegistroSka(aproxCruda), base + 12, 3, vel - 6)];
      }
      if (subReg === 'dub') {
        // DUB: espacio y peso. ~30% de compases el bajo SE VA (el "drop" del dub); si suena, una
        // sola nota grave LARGA y pesada en el peso del compás (deja sitio al eco/reverb).
        if (azarDelBajo() < 0.3) return [];
        const pasosKickDub = pasosConKick(kickPattern);
        const pesoDub = kickActivo(kickPattern) ? (pasosKickDub.find((p) => p >= 6) ?? 8) : 8;
        // LA FIGURA ES DE LA CANCIÓN (2026-12-07, riff-de-bajo-de-cancion.js `figuraDeReggae`): la nota larga del peso
        // manda siempre; lo que cambia de una canción a otra es qué la acompaña.
        return notasDeLaFiguraDeReggae('dub', raiz, base, vel, compasAbs, pesoDub) || [nota(raiz, base + pesoDub, Math.max(6, 14 - pesoDub), vel + 4)];
      }
      if (subReg === 'steppers') {
        // STEPPERS: ostinato MILITANTE en corcheas sobre el four-on-floor (10-29, carta: ≥6 ataques; antes cuatro negras).
        // El del bajo de rockers y el de los sound systems de dub: la raíz machaca y solo la 5ª y la octava contestan,
        // idéntico en cada compás —es la marcha—, con el peso en el 1 y el 3, donde también cae el bombo.
        // …idéntico DENTRO de la canción; de una canción a otra cambia la figura (2026-12-07, `figuraDeReggae`).
        const OSTINATO_STEPPERS = [[0, 0, 4], [2, 0, -10], [4, 0, -4], [6, OCTAVA, -8], [8, 0, 2], [10, 0, -10], [12, QUINTA, -4], [14, OCTAVA, -8]];
        return notasDeLaFiguraDeReggae('steppers', raiz, base, vel, compasAbs)
          || OSTINATO_STEPPERS.map(([paso, intervalo, dVel]) => (intervalo === OCTAVA ? notaDeOctavaReggae(raiz, base + paso, 2, vel + dVel) : nota(raiz + intervalo, base + paso, 2, vel + dVel)));
      }
      if (subReg === 'dancehall') {
        // DANCEHALL: figura de riddim SINCOPADA y repetitiva (más insistente que el one-drop).
        return notasDeLaFiguraDeReggae('dancehall', raiz, base, vel, compasAbs) || [nota(raiz, base + 0, 3, vel), nota(raiz, base + 6, 2, vel - 6),
          notaDeOctavaReggae(raiz, base + 8, 3, vel - 2), nota(raiz, base + 14, 2, vel - 8)];
      }
    // RIFF DE BAJO POR CANCIÓN (2026-08-12, oído: "el bajo no tiene melodía ni intención
    // en reggae"). Tenía razón: el one-drop de abajo tira raíz-5ª-raíz-octava con dados
    // POR COMPÁS — rítmicamente correcto, melódicamente nulo. Un bajo de reggae real es
    // un RIFF de 2 compases con identidad (el bajo del roots de los 70 y 80) que se repite
    // toda la canción y se transporta con la progresión: el riff ES la canción. Mismo
    // principio que salvó al riff hipnótico: grabación, no receta. Cuatro riffs curados
    // (intervalos sobre la raíz del compás: 0=R, 5=4ª, 7=5ª, 10=b7, 12=8ª, 2=paso),
    // elegidos POR CANCIÓN (determinista) y desplegados a 2 compases (paridad del bar).
    // Solo la rama roots/one-drop clásica; dub/steppers/dancehall/ska conservan su motor.
    const RIFFS_REGGAE = [
        // [compás(0|1), paso, intervalo, dur, dVel]
        [[0,0,0,3,0],[0,5,7,2,-8],[0,8,0,4,4],[0,13,10,2,-6], [1,0,0,3,-2],[1,5,0,2,-10],[1,8,7,4,2],[1,12,12,2,-6]],   // el clásico: cae al peso y contesta arriba
        [[0,0,0,2,0],[0,6,12,2,-6],[0,8,0,4,4],[0,14,7,1,-10], [1,2,0,2,-4],[1,8,0,4,4],[1,10,10,2,-8],[1,12,7,2,-6]],  // sincopado: la octava pica antes del drop
        [[0,0,0,3,0],[0,4,2,2,-8],[0,8,0,4,4],[0,12,7,2,-6], [1,0,0,3,-2],[1,8,10,4,2],[1,12,12,2,-8]],                  // walking-drop: paso de 2ª hacia el peso
        [[0,0,0,4,2],[0,8,0,3,4],[0,12,10,2,-6], [1,0,7,3,-2],[1,5,5,2,-8],[1,8,0,4,4],[1,13,2,2,-10]],                  // hondo: b7 y 4ª, el lamento roots
        // +2 riffs (2026-08-12, oído: "el bajo muy pobre y no habla con los demás")
        [[0,0,0,3,0],[0,6,7,1,-8],[0,8,0,4,4],[0,10,12,1,-10],[0,14,10,2,-6], [1,2,0,2,-4],[1,8,7,4,2],[1,14,5,2,-8]],   // conversador: pica la octava tras el drop
        [[0,0,12,2,-2],[0,3,7,2,-8],[0,8,0,4,4],[0,13,0,2,-6], [1,0,0,3,0],[1,6,10,2,-8],[1,8,0,3,4],[1,12,7,3,-6]],     // descendente: entra por la octava y cae al peso
      ];
      const cancionRiff = Math.abs(Number((window.state || {}).autoComposerSongCounter) || 0);
      const riffSel = RIFFS_REGGAE[cancionRiff % RIFFS_REGGAE.length];
      // paridad del compás ABSOLUTO de la canción (base es local al clip y se queda en 0
      // con clips de un compás — medido: 4 compases idénticos, solo sonaba la mitad A)
      const mitad = Math.abs(Number.isFinite(compasAbs) ? Math.floor(compasAbs) : Math.floor(base / 16)) % 2;
      const notasRiff = [];
      for (const [c, paso, intervalo, dur, dVel] of riffSel) {
        if (c !== mitad) continue;
        // el paso final del riff aproxima a la raíz SIGUIENTE si la progresión se mueve
        let pitchRiff = raiz + intervalo;
        if (paso >= 12 && Number.isFinite(raizSiguiente) && raizSiguiente !== raiz && intervalo !== 0) {
          // APROXIMACIÓN DIATÓNICA (2026-09-03, medido en ragga con Chrome: 10,6 % de las
          // notas del bajo fuera de la escala, todas Mi♭/Fa♯/Si sobre Sol dórico = estas
          // aproximaciones a ±2 st crudas). La nota de paso hacia el acorde siguiente se
          // toma de la ESCALA VIVA (aproxDiatonica), como ya hace el resto del generador.
          pitchRiff = (window.BAJO_CONDUCCION_DIATONICA === true)
            ? aproxDiatonica(raizSiguiente)
            : raizSiguiente + (raizSiguiente > raiz ? -2 : 2);   // cromática: el idioma (oído 09-04)
        }
        notasRiff.push(pitchRiff === raiz + OCTAVA ? notaDeOctavaReggae(raiz, base + paso, dur, vel + dVel) : nota(pitchRiff, base + paso, dur, vel + dVel));
      }
      // FILL DE FIN DE FRASE (2026-08-12, "no habla con los demás"): cada 8 compases el
      // bajo REMATA con un walkup hacia la raíz siguiente — el gesto con el que un bajista
      // real anuncia el cambio a toda la banda. Sustituye la cola del riff en ese compás.
      const compasEnFrase = Math.abs(Number.isFinite(compasAbs) ? Math.floor(compasAbs) : 0) % 8;
      if (compasEnFrase === 7 && Number.isFinite(raizSiguiente)) {
        const sinCola = notasRiff.filter((nR) => (nR.startStep - base) < 10);
        // CIERRE DE FRASE DIATÓNICO (2026-09-03, cazado con Chrome en ragga y en el
        // quienSono del usuario: el Si♭ contra el Si del órgano). La escalera hacia el
        // acorde siguiente iba a −4/−2/−1 semitonos crudos (Fa·Sol·Sol♯ → La en La dórico):
        // dos de tres notas fuera de la escala, en el compás más expuesto de la frase. Ahora
        // son los tres grados de la escala por debajo del objetivo.
        const escalera = escaleraDiatonicaHacia(raizSiguiente, 3);
        sinCola.push(nota(escalera[0], base + 10, 2, vel - 6));
        sinCola.push(nota(escalera[1], base + 12, 2, vel - 3));
        sinCola.push(nota(escalera[2], base + 14, 2, vel));
        return sinCola;
      }
      // ROCKERS EMPUJA (10-29, carta: «bajo más empujado, corcheas», ≥5 ataques; salía con el riff del one-drop, 4).
      // ritmo de sesión de los 80: el mismo riff, pero los huecos donde el one-drop respira se rellenan de corcheas de raíz suaves.
      if (subReg === 'rockers' && notasRiff.length) {
        for (let paso = 0; paso < 16; paso += 2) {
          const ocupado = notasRiff.some((nR) => nR.startStep - base <= paso && paso < nR.startStep - base + Math.max(1, nR.durationSteps || 1));
          if (!ocupado) notasRiff.push(nota(raiz, base + paso, 1, vel - 14));
        }
        notasRiff.sort((izquierda, derecha) => izquierda.startStep - derecha.startStep);
      }
      if (notasRiff.length) return notasRiff;
    // One-drop: hueco en el 1 (a veces), peso en el 3.
    // ACOPLE: el "drop" (la nota grave LARGA con peso) debe caer EXACTAMENTE sobre el bombo
    // del one-drop, que no siempre está en el paso 8 fijo (el patrón real puede ponerlo en
    // 3, 11...). Si hay kick, el peso va al primer onset de la 2ª mitad del compás (el drop);
    // si no, al paso 8 clásico. Así "el bombo y el bajo caen juntos" de verdad.
    const pasosKick = pasosConKick(kickPattern);
    const kickOn = kickActivo(kickPattern);
    const pasoPeso = kickOn
      ? (pasosKick.find((p) => p >= 6) ?? pasosKick[pasosKick.length - 1] ?? 8)
      : 8;
    const notas = [];
    if (azarDelBajo() < 0.6) notas.push(nota(raiz, base + 0, 3, vel - 4));
    notas.push(nota(raiz + QUINTA, base + 5, 2, vel - 10));
    notas.push(nota(raiz, base + pasoPeso, 4, vel + 4));
    // Cola idiomática DESPUÉS del peso (no antes); si el drop cae tarde, la acortamos.
    const pasoCola = Math.min(14, pasoPeso + 5);
    if (pasoCola > pasoPeso + 1) {
      notas.push(nota(azarDelBajo() < 0.5 ? saltoOctava(raiz) : raiz + SEXTA, base + pasoCola, 2, vel - 8));
    }
    return notas;
  }

  // BAJO ETÉREO (ingravidez): ~45% de compases en SILENCIO; cuando hay nota, UNA
  // sola, grave y LARGA (resonante), en consonancias abiertas (raíz/5ª/8ª — lo
  // "asonante"), entrando en un punto aleatorio del compás. Sin patrón: cada
  // compás decide por su cuenta. Eco corto ocasional una octava arriba.
  function generarCompasEtereo(raiz, base, vel) {
    const notas = [];
    if (azarDelBajo() < 0.58) return notas; // espacio: el silencio también es bajo
    let intervalo = [0, 0, 7, 12, 5][Math.floor(azarDelBajo() * 5)];
    // LA CUARTA, SOLO SI LA ESCALA LA TIENE (2026-12-28, barrido: bajo y cuerdas a un semitono en 10 de 26 compases de
    // «psiconauta»). En la húngara menor la cuarta va aumentada: el ajuste a la escala volvía esa cuarta en un tritono
    // de compás entero contra la quinta de las cuerdas. Donde no hay cuarta justa, la consonancia abierta es la quinta.
    if (intervalo === 5 && typeof window.getAutoComposerScaleIntervals === 'function') {
      const perfilDelGenero = typeof window.getAutoComposerGenreProfile === 'function' ? window.getAutoComposerGenreProfile() : null;
      const gradosDeLaEscala = window.getAutoComposerScaleIntervals(perfilDelGenero);
      if (Array.isArray(gradosDeLaEscala) && gradosDeLaEscala.includes(6) && !gradosDeLaEscala.includes(5)) intervalo = 7;
    }
    const entrada = [0, 2, 4, 6, 8, 10][Math.floor(azarDelBajo() * 6)];
    const dur = 10 + Math.floor(azarDelBajo() * 6); // 10-15 steps: resuena
    // intervalo 12 = octava: pasa por saltoOctava para que SÍ se oiga (si no, se plegaba a la raíz).
    const pitchBase = intervalo === 12 ? saltoOctava(raiz) : raiz + intervalo;
    notas.push(nota(pitchBase, base + entrada, dur, vel - 22 + Math.floor(azarDelBajo() * 10)));
    // eco suave ocasional, una octava de distancia, flotando tras la nota
    if (azarDelBajo() < 0.25 && entrada <= 6) {
      notas.push(nota(saltoOctava(pitchBase), base + entrada + dur - 2, 3, vel - 38));
    }
    return notas;
  }

  // TRANCE ROLLING: el "du-du-du" tras cada kick — las 3 semicorcheas restantes de
  // cada beat (1,2,3 / 5,6,7 / ...) en la tónica, con el sidechain del kick (0.72 en
  // el perfil EdmEngine) esculpiendo el bombeo. Velocidades en oleada (sube hacia el
  // siguiente kick) + salto de octava en el último beat de compases alternos.
  // VARIACIÓN POR COMPÁS del bajo rodante/electrónico. La auditoría (eval:richness) midió que
  // este bajo salía IDÉNTICO en ~todos los compases de trance/goa/psytrance/hardtechno/acid/
  // dark/deephouse/edm (mismo noteHash ×25) → "mecánico". Causa: el clip no conocía su posición
  // global (compasIndex local siempre 0) y los generadores variaban poco. Ahora el caller pasa
  // barOffset (posición absoluta) y estos generadores rotan figura/hueco/octava POR COMPÁS de
  // forma DETERMINISTA (reproducible, no Math.random). (knob retirado el 2026-10-17: maduro, inlineado)
  // recupera el comportamiento anterior para A/B a oído.
  function rollingVariaOn() { return true; }

  function generarCompasTrance(raiz, base, vel, energia, compasIndex, raizSiguiente, genero) {
    const notas = [];
    const denso = energia > 0.45; // casi siempre rolling completo; en valles, offbeat
    const vary = rollingVariaOn();
    // PICANTE INDUSTRIAL (a oído 07-15 "el bajo repetido"): el roll de industrial/gabber/hardcore
    // era raíz+octava MONÓTONO (y sus vamps apenas mueven la raíz) → color frigio en posiciones
    // rotantes: la b2 (semitono = amenaza) y la 5ª sustituyen alguna semicorchea. Trance/goa intactos.
    const conPicante = /industrial|gabber|hardcore/.test(String(genero || ''));
    const ciclo = (((compasIndex % 4) + 4) % 4);                 // fase de 4 compases (frase)
    const oct = saltoOctava(raiz);
    const aprox = aproxAlCambio(raizSiguiente, raiz, oct);
    // HUECO QUE RESPIRA: cada compás se calla UNA semicorchea distinta (rota por compás) → el
    // rolling deja de ser un muro idéntico. En el compás de giro (ciclo 3) no se calla (lleva fill).
    const pasoMudo = (vary && ciclo !== 3) ? [2, 7, 9, 14][((Math.abs(compasIndex)) + (raiz % 4)) % 4] : -1;
    for (let beat = 0; beat < 4; beat += 1) {
      const beatBase = base + beat * 4;
      if (denso) {
        for (let s = 1; s <= 3; s += 1) {
          const step = beatBase + s;
          if ((step - base) === pasoMudo) continue;               // respira
          const esUltimoBeat = beat === 3;
          // El acento de octava ROTA su posición por compás (antes clavado en el último beat).
          const octavaArriba = vary
            ? ((esUltimoBeat && s === 3) || (beat === ((Math.abs(compasIndex) + 1) % 3) && s === 3))
            : ((esUltimoBeat && s === 3) || (beat === 1 && s === 3 && (compasIndex % 2 === 1)));
          let pitch = octavaArriba ? oct : raiz;
          if (conPicante && !octavaArriba) {
            if (beat === ((Math.abs(compasIndex) + 2) % 4) && s === 2) pitch = window.BassIdiomasClub?.punaladaDelBajoEnLaEscala?.(raiz) ?? (raiz + 1);   // b2: la puñalada frigia (rota de beat por compás); fuera de frigio, la subtónica
            else if (ciclo === 1 && beat === 2 && s === 1) pitch = raiz + 7;               // 5ª: apertura en el 2º compás de la frase
          }
          // Oleada: la 1ª semicorchea más floja, creciendo hacia el kick siguiente.
          const velocidad = vel - 14 + s * 5 - (beat % 2 === 0 ? 2 : 0) + (vary && ciclo === 3 ? 4 : 0);
          notas.push(nota(pitch, step, 1, velocidad));
        }
      } else {
        // Valle (break/intro): offbeat sencillo, deja respirar al pad. La octava ROTA de beat
        // por compás (antes clavada en el 4º → el valle salía idéntico todos los compases).
        const octBeat = vary ? (Math.abs(compasIndex) % 4) : 3;
        const pitch = beat === octBeat ? oct : raiz;
        notas.push(nota(pitch, beatBase + 2, 2, vel - 8));
      }
    }
    // GIRO DE FRASE cada 4 compases: aproximación al acorde siguiente en el último 16-avo (el
    // bajo "anuncia" el cambio) → la repetición se rompe a nivel de frase, no solo de compás.
    // En el caso denso el bucle de arriba YA puso una nota en base+15 (acento de octava del
    // último beat) → hay que SUSTITUIRLA, no apilar una segunda nota encima del mismo step.
    if (vary && ciclo === 3 && Number.isFinite(raizSiguiente)) {
      const ultimaNota = notas[notas.length - 1];
      if (denso && ultimaNota && Number(ultimaNota.startStep) === base + 15) {
        notas[notas.length - 1] = nota(aprox, base + 15, 1, vel - 6);
      } else {
        notas.push(nota(aprox, base + 15, 1, vel - 6));
      }
    }
    return notas;
  }

  function generarCompasElectronica(raiz, base, vel, energia, compasIndex, raizSiguiente) {
    const notas = [];
    const vary = rollingVariaOn();
    const oct = saltoOctava(raiz);
    const aprox = aproxAlCambio(raizSiguiente, raiz, raiz + QUINTA);
    const figura = (((compasIndex % 4) + 4) % 4);                 // 4 figuras que rotan por compás
    // EL MISMO UMBRAL QUE SU HERMANO (2026-08-25, oído: "suena todo como muy lento en
    // radio"). Este idioma cambiaba de régimen en 0,65 y `generarCompasTrance` —el otro
    // bajo electrónico, y el que synthwave alterna con este POR CARA DE RECETA— lo hace en
    // 0,45. Con la energía típica de una canción (0,5-0,6) eso significa que la MISMA
    // canción, con la MISMA energía, daba 12 notas por compás si le tocaba la cara
    // `trance` y 3 si le tocaba esta: un factor de CUATRO en la densidad del bajo
    // decidido por dos umbrales que nadie coordinó.
    //   Medido con la telemetría del usuario en synthwave a 108 BPM (ventana de 20 s =
    // 9 compases): kick 40, snare 20, hihat 39 — los tres clavados a su patrón — y bass
    // 36, o sea 4 por compás, cuando el patrón del género declara 8 y su comentario pide
    // "arp motriz de 8avos, la pulsación constante del outrun" (parafraseado). A 3-4
    // notas por compás y 108 BPM sale una nota cada 0,7 s: el tema se queda sin motor
    // aunque el metrónomo vaya a su sitio.
    //   El régimen bajo no desaparece: sigue ahí para los valles de verdad (break, intro,
    // ambient), solo que ahora empieza donde empieza para el idioma hermano.
    // Knob: window.BASS_ELECTRONICA_UMBRAL (0..1) para moverlo a oído.
    const umbralDenso = Number.isFinite(Number(window.BASS_ELECTRONICA_UMBRAL))
      ? Number(window.BASS_ELECTRONICA_UMBRAL) : 0.45;
    if (energia > umbralDenso) {
      // offbeat clásico entre kicks + variación DETERMINISTA por compás (antes: Math.random)
      [2, 6, 10, 14].forEach(p => notas.push(nota(raiz, base + p, 2, vel - (p === 2 ? 0 : 6))));
      if (!vary) {
        if (azarDelBajo() < 0.35) notas[notas.length - 1] = nota(oct, base + 14, 2, vel - 4);
      } else if (figura === 1) {
        notas[notas.length - 1] = nota(oct, base + 14, 2, vel - 4);              // octava al final
      } else if (figura === 2) {
        notas.push(nota(raiz, base + 12, 1, vel - 12));                          // ghost 16-avo
      } else if (figura === 3 && Number.isFinite(raizSiguiente)) {
        notas[notas.length - 1] = nota(aprox, base + 14, 2, vel - 6);            // aproximación al cambio
      }
      // 2ª MITAD de la frase de 8 compases: guiño de octava → frase de 8 (no de 4) compases.
      if (vary && (Math.abs(compasIndex) % 8) >= 4) notas.push(nota(oct, base + 7, 1, vel - 16));
    } else {
      notas.push(nota(raiz, base + 0, 6, vel));
      const mid = vary ? (figura % 2 === 0 ? raiz + QUINTA : oct) : (azarDelBajo() < 0.5 ? raiz + QUINTA : oct);
      notas.push(nota(mid, base + 8, 4, vel - 6));
      const fin = (vary && figura === 3 && Number.isFinite(raizSiguiente)) ? aprox : raiz;
      notas.push(nota(fin, base + 12, 4, vel - 10));
      if (vary && (Math.abs(compasIndex) % 8) >= 4) notas.push(nota(oct, base + 6, 2, vel - 14)); // 2ª mitad: cola de octava
    }
    return notas;
  }

  // IDIOMAS DE CLUB (2026-09-02): house/deephouse/techhouse, techno por cara, trance
  // offbeat, dark pedal y dembow viven en src/autodj/bass-idiomas-club.js (módulo propio,
  // namespace window.BassIdiomasClub) para no engordar este archivo — el guardián de
  // tamaño lo frenó en 1.963 líneas. Reciben los helpers de aquí por inyección.
  const idiomasClub = (window.BassIdiomasClub && typeof window.BassIdiomasClub.crear === 'function')
    ? window.BassIdiomasClub.crear({ nota, saltoOctava, aproxAlCambio, QUINTA, rollingVariaOn })
    : null;

  // REESE HALF-TIME (drum&bass / dubstep): el bajo NO corre con el break — FLOTA a la mitad
  // de la velocidad. Una nota larga y sostenida ancla el "1" (el reese detunado clásico), con
  // un stab sincopado en el "3" (paso 8) y movimiento a 5ª/octava/aproximación. 4 figuras que
  // rotan por compás para que la frase respire (no el mismo dron). Sub-estilo:
  //   · dubstep  → más ESPACIO: raíz muy larga + un wub grave en el 3, pocas notas.
  //   · dnb      → un pelín más de MOVIMIENTO: octava/vecina que empuja el groove líquido.
  // Reversible: quitar dnb/dubstep del regex de 'reese' en familiaDeGenero → vuelven a offbeat.
  function generarCompasReese(raiz, base, vel, energia, raizSiguiente, compasIndex, genero) {
    const notas = [];
    const oct = saltoOctava(raiz);
    const quinta = raiz + QUINTA;
    const aprox = aproxAlCambio(raizSiguiente, raiz, quinta);
    const esDubstep = /(dubstep|breakcore)/.test(String(genero || '').toLowerCase());
    const figura = (((compasIndex % 4) + 4) % 4);
    // El reese "abre" con la energía: en breakdown casi solo raíz larga; en drop, más stabs.
    const stabVel = Math.max(48, vel - 10);
    // INDUS-JUNGLE (11-01, el usuario: «cosas que no encajan»): la figura de dnb atacaba en 6, 8 y 12 contra una pisada con
    // bombo en 0 y 10. El reese empuja con el bombo: 0 y 10 (0 y 8 en la marcha 4×4 de lo alto); cambia la nota, no el sitio.
    const recetaDelBajo = (window.state || {}).autoComposerSongRecipe;
    if (recetaDelBajo && recetaDelBajo.subgenre === 'indusjungle') {
      const faseDelCompas = String((window.getAutoComposerPhaseAtBar?.(compasIndex) || {}).key || '');
      const enMarcha = recetaDelBajo.drumVariantAlta === 'marchaIndustrial' && /(build|peak|drop|chorus|final)/i.test(faseDelCompas);
      const segundoAtaque = enMarcha ? 8 : 10;
      const cambiaElAcorde = Number.isFinite(raizSiguiente) && Math.abs(raizSiguiente - raiz) % 12 !== 0;
      const pasoAlSiguiente = cambiaElAcorde ? (escaleraDiatonicaHacia(raizSiguiente, 1, true)[0] ?? quinta) : quinta;
      notas.push(nota(raiz, base, segundoAtaque, vel));
      // LA NOTA DE PASO, DE PASO (2026-12-28, «en algún cambio de frase parece que desafina»): la que lleva al acorde siguiente duraba
      // seis pasos contra el colchón, que sigue en el acorde viejo (La♯ contra La), y a veces ni
      // era de la escala (Sol♯ en Re menor). El ataque es de la raíz; ella, de la escala y solo el final.
      if (figura === 3 && pasoAlSiguiente !== quinta) notas.push(nota(raiz, base + segundoAtaque, 14 - segundoAtaque, stabVel), nota(pasoAlSiguiente, base + 14, 2, stabVel));
      else notas.push(nota([raiz, quinta, oct, pasoAlSiguiente][figura], base + segundoAtaque, 16 - segundoAtaque, stabVel));
      return window.SeccionQueVuelve?.ultimaVuelta?.avisoDelBajo?.(notas, compasIndex, nota([quinta, pasoAlSiguiente, raiz, quinta][figura], base + 14, 2, stabVel - 6)) || notas;
    }
    if (esDubstep) {
      // DUBSTEP: máxima sensación half-time. Raíz larguísima anclando el "1", wub en el "3".
      if (figura === 0) {
        notas.push(nota(raiz, base + 0, 16, vel));                          // pedal reese entero
      } else if (figura === 1) {
        notas.push(nota(raiz, base + 0, 8, vel));
        notas.push(nota(raiz, base + 8, 8, stabVel));                        // re-golpe del wub en el 3
      } else if (figura === 2) {
        notas.push(nota(raiz, base + 0, 8, vel));
        notas.push(nota(energia > 0.6 ? oct : quinta, base + 8, 6, stabVel)); // octava/5ª en el 3
        if (energia > 0.7) notas.push(nota(raiz, base + 14, 2, stabVel - 8)); // ghost al final del drop
      } else {
        const cierre = (window.BassIdiomasClub?.conducirSobreElVamp?.(raiz, compasIndex, aprox, 12) || [{ altura: aprox, paso: 12, duracion: 4 }]);   // conduce al acorde siguiente; en un vamp, la vecina de la frase (bajo-sobre-el-vamp.js)
        notas.push(nota(raiz, base + 0, Math.min(10, cierre[0].paso), vel), ...cierre.map((tramo) => nota(tramo.altura, base + tramo.paso, tramo.duracion, stabVel - 4)));
      }
    } else {
      // DRUM & BASS: reese líquido con un pelín más de empuje, pero SIGUE half-time (nada de
      // 16-avos rolling: eso es 'trance'). Raíz larga + movimiento en el 3.
      if (figura === 0) {
        notas.push(nota(raiz, base + 0, 12, vel));
        notas.push(nota(oct, base + 12, 4, stabVel - 6));                     // guiño de octava al cerrar
      } else if (figura === 1) {
        notas.push(nota(raiz, base + 0, 8, vel));
        notas.push(nota(quinta, base + 8, 4, stabVel));
        notas.push(nota(oct, base + 12, 4, stabVel - 8));                     // 5ª→octava en la 2ª mitad
      } else if (figura === 2) {
        notas.push(nota(raiz, base + 0, 6, vel));
        notas.push(nota(raiz, base + 6, 2, stabVel - 10));                    // doble golpe sincopado
        notas.push(nota(energia > 0.6 ? oct : raiz, base + 8, 8, stabVel - 4));
      } else {
        const cierre = (window.BassIdiomasClub?.conducirSobreElVamp?.(raiz, compasIndex, aprox, 10) || [{ altura: aprox, paso: 10, duracion: 6 }]);   // slide largo al cambio; en un vamp, la vecina de la frase (bajo-sobre-el-vamp.js)
        notas.push(nota(raiz, base + 0, Math.min(8, cierre[0].paso), vel), ...cierre.map((tramo) => nota(tramo.altura, base + tramo.paso, tramo.duracion, stabVel - 4)));
      }
    }
    return notas;
  }

  // 808 SUB (trap/hip-hop/drill/reggaeton): notas LARGAS y resonantes, pocas, con VARIACIÓN
  // por compás (4 figuras que rotan + slide/octava + aproximación al acorde siguiente) para
  // que no sea el mismo "boom" clavado. Es la firma del género; las octavas-rock no pegan.
  function generarCompasSub808(raiz, base, vel, energia, raizSiguiente, compasIndex) {
    const notas = [];
    const oct = saltoOctava(raiz);
    const aprox = aproxAlCambio(raizSiguiente, raiz, raiz + QUINTA);
    const figura = (Math.abs(compasIndex) + (window.BassIdiomasClub?.giroDeLaFiguraEnElVamp?.(compasIndex) ?? (raiz % 5))) % 4;   // en un vamp, las cuatro figuras (bajo-sobre-el-vamp.js)
    if (figura === 0) {
      notas.push(nota(raiz, base + 0, 10, vel));                       // boom largo en el 1
    } else if (figura === 1) {
      notas.push(nota(raiz, base + 0, 7, vel));
      notas.push(nota(oct, base + 8, 6, vel - 8));                     // + octava en la 2ª mitad
    } else if (figura === 2) {
      notas.push(nota(raiz, base + 0, 5, vel));
      notas.push(nota(raiz, base + 6, 3, vel - 10));                   // doble golpe (drill ágil)
      notas.push(nota(energia > 0.6 ? oct : raiz, base + 10, 6, vel - 6));
    } else {
      const cierre = window.BassIdiomasClub?.conducirSobreElVamp?.(raiz, compasIndex, aprox, 13, 4) || [{ altura: aprox, paso: 13, duracion: 3 }];   // slide al acorde siguiente; en un vamp, a la vecina de la frase
      notas.push(nota(raiz, base + 0, Math.min(9, cierre[0].paso), vel), ...cierre.map((tramo) => nota(tramo.altura, base + tramo.paso, tramo.duracion, vel - 12)));
    }
    if (energia > 0.55 && ((Math.abs(compasIndex) + raiz) % 3 === 0)) {
      notas.push(nota(raiz, base + 3, 1, Math.max(40, vel - 24)));     // micro-síncopa fantasma
    }
    return notas;
  }

  // SOSTENIDO orquestal/acústico lento (classical/orchestral/cinematic/chillout): contrabajo/
  // cello que SOSTIENE la armonía con raíz/5ª/octava y conduce al acorde siguiente. 3 figuras
  // rotadas (pedal / raíz+5ª / con conducción) → no es una redonda repetida. Sin octavas-rock.
  function generarCompasSostenido(raiz, base, vel, raizSiguiente, compasIndex) {
    // LA QUINTA DEL GRADO (2026-11-05, F2): `raiz + 7` fijo sobre el acorde disminuido (vii en mayor, ii en menor) ponía
    // la quinta justa contra la disminuida de las cuerdas, y FuerteEsAcorde la bajaba después (cinematic: 7→6 en el 3).
    // El contrabajo sinfónico toca la quinta del acorde que suena: la misma fuente que apila los acordes.
    const quintaDelGrado = window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.acordeDiatonicoDesde === 'function'
      ? Number(window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, 3, 10).quinta) : NaN;
    const quinta = raiz + (quintaDelGrado === 6 || quintaDelGrado === 8 ? quintaDelGrado : QUINTA);
    const oct = saltoOctava(raiz);
    // Conducción DIATÓNICA: este estilo es el del contrabajo sinfónico y el acústico lento,
    // que no hace walking. Ver aproxDiatonica — era el 16,7% de notas fuera de escala de
    // orchestral, y la única voz del género que se salía.
    const aprox = aproxDiatonicaAlCambio(raizSiguiente, raiz, quinta);
    const v = Math.max(34, (Number(vel) || 70) - 10);
    const figura = (Math.abs(compasIndex) + (raiz % 3)) % 3;
    const delGenero = window.BassIdiomasClub?.contrabajoPorGenero?.(nota, { raiz, quinta, aprox, base, v, figura, compas: compasIndex }); if (delGenero) return delGenero;   // classical y cinematic, su contrabajo (12-12)
    if (figura === 0) return [nota(raiz, base + 0, 16, v)];                              // pedal noble
    if (figura === 1) return [nota(raiz, base + 0, 8, v), nota(quinta, base + 8, 8, v - 8)];
    return [nota(raiz, base + 0, 6, v), nota(quinta, base + 6, 4, v - 6),
      nota(oct, base + 10, 2, v - 12), nota(aprox, base + 12, 4, v - 8)];               // conduce
  }

  // BAJO FLAMENCO: apoyos en los acentos del palo. En el compás de 12, los mismos 0/5/9
  // del cajón/palmas del idiom (bajo y percusión = un gesto); los palos hondos (soleá/
  // fandango) llevan pedal que respira sin prisa; bulería/alegrías conducen al acorde
  // siguiente en el cierre. Binario (rumba/tangos): 2-feel con anticipación en el "y"
  // del 4. Soporte por debajo de la guitarra, no protagonista (vel −16).
  function generarCompasFlamenco(raiz, base, vel, raizSiguiente) {
    const quinta = raiz + QUINTA;
    const v = Math.max(24, (Number(vel) || 70) - 16);
    const receta = (window.state && window.state.autoComposerSongRecipe) || {};
    const palo = String(receta.subgenre || receta.name || '').toLowerCase();
    const esDoce = (typeof window.flamencoEsDoce === 'function') ? window.flamencoEsDoce() : true;
    const hondo = /^(solea|fandango|siguiriya|seguiriya|cana|tientos)$/.test(palo);   // +tientos (caza gemelas 08-28)
    const conduccion = Number.isFinite(raizSiguiente) ? raizSiguiente : quinta;
    if (esDoce) {
      if (hondo) {
        // Los apoyos los dicta el palo: la siguiriya va en 0-2-4-7-10, y con los 0-5-9 de la soleá sonaría a soleá lenta.
        // Raíz en el primero y el último, 5ª en los impares; cada apoyo se sostiene hasta el siguiente.
        const acentos = (typeof window.flamencoAcentosDelPalo === 'function') ? window.flamencoAcentosDelPalo() : [0, 5, 9];
        return acentos.map((paso, indice) => {
          const pasoSiguiente = indice + 1 < acentos.length ? acentos[indice + 1] : 16;
          const velocidad = indice === 0 ? v : Math.max(20, v - (indice % 2 === 1 ? 8 : 4));
          return nota(indice % 2 === 1 ? quinta : raiz, base + paso, pasoSiguiente - paso, velocidad);
        });
      }
      return [nota(raiz, base + 0, 5, v + 4), nota(quinta, base + 5, 4, Math.max(20, v - 6)),
        nota(raiz, base + 9, 5, v),
        nota(conduccion, base + 14, 2, Math.max(20, v - 10))];
    }
    // LOS PALOS EN 4 NO SON TODOS UNA RUMBA (2026-11-24, detector de fórmulas: tientos, farruca y tanguillo tocaban el
    // mismo x.....x.x.....x. del 2-feel de rumba y tangos). Cada uno, su aire:
    //   · tientos — tangos a la mitad, hondo: la raíz se sostiene medio compás y la quinta la otra mitad.
    //   · farruca — solemne, de paso de marcha: raíz y quinta en las cuatro negras.
    //   · tanguillo — la amalgama de Cádiz, 3+3+2 por medio compás: apoyos en 0 y 3, y en 8 con la conducción en 14.
    if (palo === 'tientos') {
      return [nota(raiz, base + 0, 8, v + 2), nota(quinta, base + 8, 6, Math.max(20, v - 6)),
        nota(conduccion, base + 14, 2, Math.max(20, v - 10))];
    }
    if (palo === 'farruca') {
      return [nota(raiz, base + 0, 4, v + 2), nota(quinta, base + 4, 4, Math.max(20, v - 8)),
        nota(raiz, base + 8, 4, v - 2), nota(conduccion, base + 12, 4, Math.max(20, v - 8))];
    }
    if (palo === 'tanguillo') {
      return [nota(raiz, base + 0, 3, v + 2), nota(quinta, base + 3, 3, Math.max(20, v - 8)),
        nota(raiz, base + 8, 3, v - 2), nota(conduccion, base + 14, 2, Math.max(20, v - 6))];
    }
    return [nota(raiz, base + 0, 4, v + 2), nota(quinta, base + 6, 2, Math.max(20, v - 8)),
      nota(raiz, base + 8, 4, v - 2),
      nota(conduccion, base + 14, 2, Math.max(20, v - 6))];
  }

  // BAJO ÁRABE (qarar): el grave sigue los DUM del iqa' activo — en el baladi/pop árabe
  // el bajo y el dum de la darbuka son EL MISMO gesto. Sin 3ª a propósito: la 3ª del
  // maqam puede llevar cuarto de tono (bayati/rast/saba) y un bajo 12-TET encima chocaría;
  // raíz, 5ª y conducción diatónica bastan. El taqsim (sin percusión) lleva pedal que
  // respira, no ritmo. Así el bajo CAMBIA con el iqa' (maqsum≠baladi≠saidi≠malfuf) y con
  // la receta — antes era un genérico sin relación con la percusión (auditoría 07-17).
  // NATIVEAMERICAN — EL LATIDO, NO EL PULSO (2026-08-03). En la música de pow-wow el
  // grave lo lleva el tambor de marco: un latido en cada tiempo que YA toca la percusión.
  // Duplicarlo con un bajo golpeando lo mismo no añade nada, lo emborrona — y era
  // justo lo que pasaba (C2 cuatro veces por compás). El propio patrón del género declara
  // "casi drone (solo el 1)": UNA nota que sostiene el compás entero por debajo del
  // tambor, sin competir con él.
  //
  // Que este drone salga idéntico compás a compás es CORRECTO y deseado: un drone que
  // varía deja de ser un drone. Por eso se escribe con una sola nota — así la variación
  // de frase (variarPorFrase, que exige ≥3 notas) lo deja intacto a propósito.
  function generarCompasDrone(raiz, base, vel, pasosPorCompas) {
    const pasos = Math.max(8, Number(pasosPorCompas) || 16);
    const v = Math.max(28, (Number(vel) || 70) - 22);   // por debajo del tambor, sosteniendo
    // Sigue siendo un bordón; cada canción lo respira a su manera (2026-10-31): entero, partido, con su quinta o su octava.
    const mitad = Math.round(pasos / 2);
    return varianteDeLaCancion([
      [nota(raiz, base, pasos, v)],
      [nota(raiz, base, mitad, v), nota(raiz, base + mitad, mitad, v - 8)],
      [nota(raiz, base, mitad, v), nota(raiz + QUINTA, base + mitad, mitad, v - 10)],
      [nota(raiz, base, pasos - 2, v), nota(raiz + 12, base + pasos - 2, 2, v - 12)],
    ]);
  }

  // INDIAN — EL DRONE SOBRE EL TEENTAL (2026-08-03). En la música indostaní no hay "bajo"
  // occidental: el grave es la TAMPURA, que sostiene Sa y Pa (tónica y quinta) sin caminar
  // nunca, y el bayan de la tabla, que marca la estructura del tala. Lo que sonaba antes
  // eran cuatro corcheas planas en Do2 — un metrónomo grave, ni drone ni línea.
  //
  // La estructura del teental (16 matras, ya declarada en pattern-configs) es lo que le da
  // forma, y su rasgo esencial es el contraste bharido/KHALI: los matras 9-12 son el
  // "vacío" —el bayan grave CALLA ahí— y ese hueco es lo que hace que el retorno al SAM
  // (el 1) tenga peso. Un grave continuo durante el khali borra la mitad del ciclo.
  //
  //   sam (0)      Sa larga y fuerte: el punto de gravedad del ciclo
  //   vibhag (4)   Pa, la quinta del drone
  //   khali (8-11) SILENCIO grave: el vacío que da sentido al sam
  //   vibhag (12)  Sa de vuelta, preparando el retorno
  //
  // Notas LARGAS y velocity contenida: es un sostén, no un pulso. La conducción al acorde
  // siguiente no existe aquí a propósito — el raga no modula, gira sobre su Sa.
  // CADA CANCIÓN TOCA SU TEENTAL (2026-10-31, auditoría de caras: bajo idéntico nota a nota en las tres canciones de cada
  // cara). Siempre Sa y Pa, el sam en el 1 y el khali vacío (9-12); lo que cambia es dónde apoya y cuánto sostiene.
  // [matra, intervalo, duración en matras, desvío de velocity]
  const TEENTALES = [
    [[0, 0, 4, 10], [4, 7, 4, -6], [12, 0, 4, 0]],
    [[0, 0, 8, 10], [12, 7, 4, -4]],
    [[0, 0, 4, 10], [4, 0, 2, -8], [6, 7, 2, -6], [12, 0, 4, 0]],
    [[0, 0, 6, 10], [6, 7, 2, -6], [12, 12, 2, -2], [14, 7, 2, -8]],
  ];
  function varianteDeLaCancion(lista) {
    const estado = window.state || {};
    const cara = String((estado.autoComposerSongRecipe || {}).name || '');
    let suma = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    for (const letra of cara) suma += letra.charCodeAt(0);
    return lista[suma % lista.length];
  }

  function generarCompasIndian(raiz, base, vel, pasosPorCompas) {
    const pasos = Math.max(8, Number(pasosPorCompas) || 16);
    const escala = pasos / 16;                       // el teental es de 16 matras
    const v = Math.max(30, (Number(vel) || 70) - 18);
    return varianteDeLaCancion(TEENTALES).map(([matra, intervalo, dur, desvio]) => nota(raiz + intervalo, base + Math.round(matra * escala), Math.max(2, Math.round(dur * escala)), v + desvio));
  }

  function generarCompasArabic(raiz, base, vel, raizSiguiente) {
    const quinta = raiz + QUINTA;
    const v = Math.max(24, (Number(vel) || 70) - 14);
    const receta = (window.state && window.state.autoComposerSongRecipe) || {};
    const esTaqsim = String(receta.name || '').toLowerCase() === 'taqsim' || receta.calma === true;
    if (esTaqsim) {
      return [nota(raiz, base + 0, 10, v - 4), nota(quinta, base + 10, 6, Math.max(20, v - 12))];
    }
    const iqaActivo = String((window.state && window.state.autoComposerArabicIqa) || 'maqsum');
    const iqa = window.ARABIC_IQAAT && window.ARABIC_IQAAT[iqaActivo];
    const pasosDum = [];
    if (iqa && Array.isArray(iqa.kick)) {
      for (let i = 0; i < 16; i += 1) if (iqa.kick[i] === 1) pasosDum.push(i);
    }
    if (!pasosDum.length) pasosDum.push(0, 8);
    const notas = [];
    for (let d = 0; d < pasosDum.length; d += 1) {
      const paso = pasosDum[d];
      const durHastaSiguiente = (d + 1 < pasosDum.length ? pasosDum[d + 1] : 16) - paso;
      const esUltimoDum = d === pasosDum.length - 1;
      // 5ª en el último Dum de compases densos (≥3 dums) para que la línea respire;
      // en el cierre, conducción directa a la raíz del acorde siguiente.
      const pitch = (esUltimoDum && pasosDum.length >= 3)
        ? (Number.isFinite(raizSiguiente) && raizSiguiente !== raiz ? raizSiguiente : quinta)
        : raiz;
      notas.push(nota(pitch, base + paso, Math.max(2, Math.min(durHastaSiguiente, 6)),
        paso === 0 ? v + 4 : Math.max(22, v - 4)));
    }
    return notas;
  }

  function generarCompasCeltic(raiz, base, vel, energia, raizSiguiente) {
    // BAJO CELTA = BORDÓN suave (NO walking/boom-chuck de jazz). En el folk celta el grave
    // es un drone tipo bouzouki/cello/bordón de gaita: raíz sostenida + 5ª, MUY por debajo,
    // que sostiene el centro tonal SIN tapar la tonada ni romper la esencia. El usuario:
    // "el contrabajo es una basura, no pega, tapa las melodías, rompe la esencia" → fuera el
    // boom-chuck. Variación mínima por compás (a veces solo raíz, a veces raíz+5ª) para que
    // no sea EXACTAMENTE igual sin volverse rítmico. (CELTA_BASS_DRONE: knob retirado el 2026-10-13.)
    const quinta = raiz + QUINTA;
    const octava = saltoOctava(raiz);
    const tercera = raiz + 3;   // 3ª menor: el color modal (dórico/eólico) del folk celta
    const sexta = raiz + 9;     // 6ª dórica: color que conduce a la 5ª/octava
    // SOPORTE por DEBAJO de la melodía. vel−20 lo dejó "lo que más se oye"; vel−28 con la
    // densidad por subgénero conduce sin tapar (la distinción de metro sigue, pero detrás).
    const v = Math.max(22, (Number(vel) || 70) - 28);
    const spb = (typeof window !== 'undefined' && window.STEPS) || 16;
    const meter = (typeof window.celtaMeter === 'function') ? window.celtaMeter() : '4/4';
    const recipeName = String((window.state && window.state.autoComposerSongRecipe && window.state.autoComposerSongRecipe.name) || '').toLowerCase();
    // Semilla por CANCIÓN: dos tonadas del mismo compás no llevan el bajo idéntico.
    let songSeed = 0; for (let i = 0; i < recipeName.length; i += 1) songSeed = (songSeed * 31 + recipeName.charCodeAt(i)) >>> 0;
    // Sin receta nombrada (celta genérico), recipeName='' → songSeed=0 SIEMPRE → bajo idéntico
    // en todas las canciones ("siempre parecido"). Cae al contador de canción del reroll para que
    // varíe la línea (color/variante) entre temas aunque no haya subgénero activo.
    if (!recipeName) songSeed = (Number(window.state && window.state.autoComposerSongCounter) || 0) >>> 0;
    const variante = songSeed % 3;
    // CARÁCTER MODAL (def ON): el bajo celta CONDUCÍA como walking de jazz —raíz, 3ª, 5ª y
    // APROXIMACIÓN CROMÁTICA al acorde siguiente—, que es justo lo que hacía "sonar a blues"
    // (el ♭3 y el cromatismo son el sello del walking blues/jazz, no del folk celta). El folk
    // celta se mueve por grados MODALES (raíz/5ª/8ª/6ª dórica) y resuelve DIATÓNICO. Quitamos la
    // 3ª como paso y el cromatismo: el paso es la 5ª y la conducción va directa a la raíz del
    // acorde siguiente. Reversible: window.CELTA_BASS_MODAL = false restaura la conducción jazzy.
    const conducirModal = true;
    const pasoModal = conducirModal ? quinta : tercera;
    const aprox = (objetivo) => {
      if (!Number.isFinite(objetivo)) return quinta;
      // LA LLEGADA QUE MUERDE (2026-12-04, juez: trovador de medieval, ROCE-TENIDO bajo+colchón en el 23 % de los
      // compases, «47 contra 48 durante 4 pasos»). Si la raíz que viene está a un semitono de la raíz o de la quinta
      // de ahora (Do → Si), adelantarla una negra la pone contra el acorde que el colchón todavía sostiene. Ahí el
      // bajo se queda en la quinta y llega con el cambio.
      const distanciaDeClase = (alturaUna, alturaOtra) => { const diferencia = (((alturaUna - alturaOtra) % 12) + 12) % 12; return Math.min(diferencia, 12 - diferencia); };
      if (distanciaDeClase(objetivo, raiz) === 1 || distanciaDeClase(objetivo, quinta) === 1) return quinta;
      // Modal: ir DIRECTO a la raíz del acorde siguiente (resolución diatónica, sin cromatismo).
      return conducirModal ? objetivo : notaDeAproximacion(objetivo);
    };
    // Soporte grave que SE MUEVE por grados MODALES (sin la 3ª blues): 8ª/6ª dórica/5ª. El grado
    // "de color" rota por canción → dos tonadas del mismo compás llevan líneas distintas.
    const colorPool = conducirModal ? [octava, sexta, quinta, octava] : [tercera, quinta, sexta, octava];
    const color = colorPool[songSeed % colorPool.length];

    // CONTRABAJO TRADICIONAL (def ON): la música de SESIÓN irlandesa/escocesa NO lleva bajo —
    // la textura es melodía + bordón + bodhrán; el contrabajo es un añadido de concierto/revival.
    // Y en los subgéneros de GAITA el DRONE ya es el pedal grave → un contrabajo encima SOBRA
    // (lo notó el usuario). El drone-layer celta da el suelo tonal, así que quitar el contrabajo
    // NO deja hueco. Política: lead=gaita (pipe-march/highland-fling/muiñeira/an-dro/plinn) → SIN
    // contrabajo; sesión de FIDDLE irlandesa/escocesa (reel/jig/strathspey/polca) → solo un ANCLA
    // muy suave en el pulso 1. El resto (bretón de banda, vasco/gallego, aires/laments) → bajo
    // normal (esos contextos SÍ usan contrabajo).
    if (meter !== 'free') {
      const recetaCelta = (window.state && window.state.autoComposerSongRecipe) || {};
      const subgeneroCelta = recipeSubgenre();
      const leadCelta = String(recetaCelta.lead || '').toLowerCase();
      if (leadCelta === 'bagpipe') return [];                                  // el bordón de gaita ES el bajo
      if ((leadCelta === 'violin' || leadCelta === 'fiddle')
          && (subgeneroCelta === 'irlandes' || subgeneroCelta === 'escoces')) {
        return [nota(raiz, base + 0, Math.max(2, Math.floor(spb / 2)), Math.max(16, v - 12))];  // ancla mínima
      }
    }

    // MOOD (sigue la seriedad, no la arrastra): cuando la música baja de energía (intro/break/
    // outro/pasajes serios), la línea CONDUCTORA del reel/jig "tira hacia el baile". El bajo del
    // lamento atlántico es un PEDAL sostenido (raíz larga + 5ª suave que respira), que sostiene
    // SIN empujar. Colapsamos a pedal cuando la energía macro VIVA es baja (salvo en 'free', que
    // ya tiene su propia respiración). Así el bajo acompaña el cambio de mood en vez de pisarlo.
    // Flag window.CELTA_BASS_MOOD; umbral window.CELTA_BASS_MOOD_THRESH (def 0.42).
    const energiaViva = (typeof window.getAutoComposerEnergy01 === 'function')
      ? window.getAutoComposerEnergy01() : (Number(energia) || 0.6);
    const umbralMood = Number.isFinite(Number(window.CELTA_BASS_MOOD_THRESH)) ? Number(window.CELTA_BASS_MOOD_THRESH) : 0.42;
    if ((meter !== 'free') && energiaViva < umbralMood) {
      const vPedal = Math.max(20, v - 6);
      const sostenido = Math.max(1, spb - 4);
      return [nota(raiz, base + 0, sostenido, vPedal),
        nota(quinta, base + sostenido, spb - sostenido, Math.max(18, vPedal - 8))];
    }

    // AIRE / sean-nós (libre): bordón con RESPIRACIÓN melódica (raíz → 5ª → 3ª), no nota seca.
    if (meter === 'free') {
      const mitad = Math.floor(spb / 2); const cuarto = Math.floor(spb / 4);
      return [nota(raiz, base + 0, mitad, v - 4),
        nota(quinta, base + mitad, cuarto, Math.max(22, v - 10)),
        nota(tercera, base + mitad + cuarto, spb - mitad - cuarto, Math.max(22, v - 12))];
    }
    // ZORTZIKO vasco (5/8, 2+3): 3 apoyos ASIMÉTRICOS (0 / 6 / 10); el 3º conduce (3ª o aproximación).
    // MISMO GATE que applyCeltaDrums: con el re-tiempo del lead OFF (CELTA_IDIOM, def OFF) la
    // percusión del zortziko cae a 4/4 (el aksak chocaría con la tonada par) — el bajo debe caer
    // CON ella; si no, queda un bajo 2+3 bajo un pandero 4/4 (desajuste medido, auditoría 07-17).
    // 03-10: con ZORTZIKO_58 (def ON) el zortziko va en 5/8 de verdad (melodía y pandero): el bajo, con ellos.
    if (meter === '5/8' && (window.ZORTZIKO_58 !== false)) {
      return [nota(raiz, base + 0, 6, v + 6), nota(quinta, base + 6, 4, v - 2),
        nota(variante === 0 ? aprox(raizSiguiente) : pasoModal, base + 10, 6, Math.max(22, v - 8))];
    }
    // SLIP JIG (9/8, 2026-10-16, «suena a jazz»): una nota por pulso es un walking —y debajo de una tonada en tres,
    // el bajo del jig marcaba dos—. El contrabajo de slip jig apoya la barra y vuelve en el TERCER pulso hacia el
    // acorde siguiente: dos notas por compás, en los pulsos de la tonada (0 y 11), nunca en los cuatro del jazz.
    if (meter === '9/8') {
      return [nota(raiz, base + 0, 10, v + 6),
        nota(variante === 2 ? aprox(raizSiguiente) : color, base + 11, 5, Math.max(22, v - 6))];
    }
    // JIG / muiñeira (6/8): balanceo de DOS pulsos (0 y 8) + pickup que CONDUCE al siguiente acorde.
    if (meter === '6/8') {
      return [nota(raiz, base + 0, 5, v + 6), nota(color, base + 8, 4, v - 2),
        nota(aprox(raizSiguiente), base + 14, 2, Math.max(20, v - 10))];
    }
    // STRATHSPEY escocés (4/4 punteado/espacioso): raíz larga → 5ª → 3ª/aproximación (se mueve, no repite).
    if (/strathspey/.test(recipeName)) {
      return [nota(raiz, base + 0, 6, v + 8), nota(quinta, base + 8, 4, v - 4),
        nota(variante === 1 ? aprox(raizSiguiente) : pasoModal, base + 12, 4, Math.max(22, v - 8))];
    }
    // POLCA (4/4 vivo y simple): 2-feel con PASO por la 3ª entre raíz y el color (no raíz/octava seco).
    if (/polca/.test(recipeName)) {
      return [nota(raiz, base + 0, 5, v + 4), nota(pasoModal, base + 5, 3, Math.max(22, v - 10)),
        nota(color, base + 8, 7, Math.max(22, v - 4))];
    }
    // REEL (y 4/4 por defecto): línea CONDUCTORA tipo bouzouki — raíz, paso por la 3ª, color (5ª/6ª/8ª)
    // y resolución al acorde siguiente. Antes repetía la raíz dos veces (lo que sonaba "una nota").
    return [
      nota(raiz, base + 0, 4, v + 8),
      nota(pasoModal, base + 4, 3, Math.max(22, v - 8)),
      nota(color, base + 8, 4, v),
      nota(aprox(raizSiguiente), base + 12, 4, Math.max(22, v - 6)),
    ];
  }

  // La figura de la tuba en los compases aksak (11/8, 9/8, 7/8), o null en 4/4: la llama generarCompasBalkan.
  function figuraDeTubaAksak(meter, { notaBalkan, raizTuba, quinta, octava, aprox, raizSiguiente, base, v }) {
    // AKSAK A DOS CICLOS POR COMPÁS (2026-10-29, REJILLA_AKSAK de balkan-idiom): cada medio compás
    // es un ciclo y el reloj iguala sus corcheas. La tuba hace su oom-pah en CADA ciclo: oom en el
    // down, pah en los pulsos rápidos, y el cojo; el del 2º ciclo prepara el acorde siguiente.
    if (meter === '11/8') {
      // Kopanica 2+2+3+2+2, UN ciclo por compás → apoyos 0,3,6,10,13: oom en el down, pah en el 3, el
      // LARGO del centro (6, cuatro pasos) en la octava —el apoyo que el baile pisa—, pah en el 10 y en el
      // 13 la nota que lleva al acorde siguiente.
      return [
        notaBalkan(raizTuba, base + 0, 2, v + 6),
        notaBalkan(quinta, base + 3, 2, Math.max(28, v - 3)),
        notaBalkan(octava, base + 6, 4, v + 4),
        notaBalkan(quinta, base + 10, 2, Math.max(28, v - 3)),
        notaBalkan(aprox(raizSiguiente), base + 13, 3, v),
      ];
    }
    if (meter === '9/8') {
      // 2+2+2+3 → pulsos 0,2,4,6 del ciclo: oom en 0, pah en 2 y 4, cojo (octava) en 6, que
      // dura el pulso largo entero.
      // Contraste interno ±4 (era ±8): expandirDinamicaPropia lo multiplica ×2,2 después
      // y ±8 salía como 102→67, un salto de 35 entre notas seguidas — la tuba "a golpes".
      return [0, 8].flatMap((ciclo) => [
        notaBalkan(raizTuba, base + ciclo + 0, 2, v + 6),
        notaBalkan(quinta, base + ciclo + 2, 2, Math.max(28, v - 3)),
        notaBalkan(quinta, base + ciclo + 4, 2, Math.max(28, v - 2)),
        notaBalkan(octava, base + ciclo + 6, 2, v + 2),
      ]);
    }
    if (meter === '7/8') {
      // 2+2+3 → pulsos 0,2,5 del ciclo: oom en 0, pah en 2, cojo en 5 (3 pasos: el pulso largo).
      return [0, 8].flatMap((ciclo) => [
        notaBalkan(raizTuba, base + ciclo + 0, 2, v + 6),
        notaBalkan(quinta, base + ciclo + 2, 3, Math.max(28, v - 3)),
        ciclo === 0
          ? notaBalkan(octava, base + ciclo + 5, 3, v + 2)
          : notaBalkan(aprox(raizSiguiente), base + ciclo + 5, 3, v + 2),
      ]);
    }
    return null;
  }

  // BAJO BALCÁNICO (tuba oom-pah). El "oom" (raíz grave) cae en los pulsos FUERTES del
  // aksak (el down y el "cojo" de cada ciclo, dos ciclos por compás; en 4/4: las negras), el "pah"
  // (5ª/octava más floja) en los pulsos rápidos intermedios. Es el motor del brass band:
  // marcado pero por debajo del metal solista. Usa window.balkanMeter() del idioma.
  function generarCompasBalkan(raiz, base, vel, raizSiguiente) {
    const v = Math.max(30, (Number(vel) || 70) - 10); // brass band: el bajo SÍ manda
    // REGISTRO DE TUBA DE VERDAD (2026-08-05, oído: "el bajo suena por encima de todo",
    // mismo síntoma que el ska). La ventana 34-47 dejaba el "oom" en 40-46 (medido:
    // mediana 45) — eso no es una tuba de brass band, es un barítono: el oom vive en
    // 28-43 (Mi1-Sol2). Y la ventana estrecha además ANULABA el salto de octava del
    // oom-pah: raizTuba+12 se plegaba de vuelta a la propia raíz (no-op silencioso, el
    // mismo bug que documenta saltoOctava más arriba en este archivo).
    const registroTubaBalkan = (pitch) => {
      let notaTuba = Math.round(Number(pitch) || 36);
      while (notaTuba < 28) notaTuba += 12;
      while (notaTuba > TECHO_DE_TUBA) notaTuba -= 12;
      return notaTuba;
    };
    const raizTuba = (() => { let r = registroTubaBalkan(raiz); while (r > 38) r -= 12; while (r < 28) r += 12; return r; })();
    const quinta = registroTubaBalkan(raizTuba + QUINTA);
    // La OCTAVA del oom-pah suena de verdad: si no cabe arriba (tope 43) se va abajo,
    // como hace saltoOctava — plegarla al mismo sitio la convertía en la raíz repetida.
    // LA OCTAVA VUELVE A LA FIGURA (2026-10-27): el 07-30 las figuras pasaron a repetir la raíz y el arreglo del
    // 08-05 recalculó `octava` pero nadie la volvió a tocar — raíz-5ª-raíz-raíz durante tres meses. La octava
    // GRAVE no cabe nunca en la tuba (raíz ≥ 28 → 16-26) y medido con la huella: el pliegue de reproducción la
    // subía a +12 y sonaba una TERCERA sobre la raíz (33 → 36), nota falsa. Así que octava aguda si cabe en 43
    // (raíz 28-31) y, si no, la raíz, que es lo que la tuba puede dar.
    const octava = (raizTuba + OCTAVA <= 43) ? raizTuba + OCTAVA : raizTuba;
    const aprox = (objetivo) => registroTubaBalkan(aproxAlCambio(objetivo, raizTuba, quinta));
    const meter = (typeof window.balkanMeter === 'function') ? window.balkanMeter() : '4/4';
    const rootModal = Number(window.state?.autoComposerPhraseRoot);
    const scaleName = String(window.state?.autoComposerScale || '').toLowerCase();
    const grados = /arabic|dominant/.test(scaleName) ? [0, 1, 4, 5, 7, 8, 11]
      : (/hungarian|balkan/.test(scaleName) ? [0, 2, 3, 6, 7, 8, 11]
      : (/harmonic/.test(scaleName) ? [0, 2, 3, 5, 7, 8, 11]
      : (/phryg/.test(scaleName) ? [0, 1, 3, 5, 7, 8, 10]
      : [0, 2, 3, 5, 7, 8, 10])));
    const pc = (n) => ((Math.round(Number(n) || 0) % 12) + 12) % 12;
    const ajustarBalkan = (pitch) => {
      if (!Number.isFinite(rootModal)) return pitch;
      const rootPc = pc(rootModal);
      if (grados.includes(pc(pitch - rootPc))) return pitch;
      let best = pitch;
      let bestDist = Infinity;
      for (let d = -2; d <= 2; d += 1) {
        const cand = pitch + d;
        if (!grados.includes(pc(cand - rootPc))) continue;
        const dist = Math.abs(d);
        if (dist < bestDist || (dist === bestDist && d < 0)) {
          best = cand;
          bestDist = dist;
        }
      }
      return best;
    };
    const notaBalkan = (pitch, startStep, durationSteps, velocity) => nota(registroTubaBalkan(ajustarBalkan(pitch)), startStep, durationSteps, velocity);
    const rejillaAksak = (typeof window.balkanMeter === 'function' && typeof window.balkanMeter.rejilla === 'function')
      ? window.balkanMeter.rejilla() : null;
    const figuraAksak = rejillaAksak ? figuraDeTubaAksak(meter, { notaBalkan, raizTuba, quinta, octava, aprox, raizSiguiente, base, v }) : null;
    if (figuraAksak) return figuraAksak;
    // 4/4 (pravo / brass recto): oom-pah clásico raíz/5ª en negras.
    return [
      notaBalkan(raizTuba, base + 0, 3, v + 8),
      notaBalkan(quinta, base + 4, 3, Math.max(28, v - 8)),
      notaBalkan(octava, base + 8, 3, v),
      notaBalkan(aprox(raizSiguiente), base + 12, 4, Math.max(28, v - 6)),
    ];
  }

  /**
   * Genera la línea de bajo de un clip.
   * @param {object} opciones {chordRoot, genre, bars, stepsPerBar, energy, velocityBase}
   * @returns {Array|null} notas para midiClip.notes
   */
  function generateBassLineForClip(opciones) {
    const o = opciones || {};
    const raiz = plegarARegistroGrave(o.chordRoot ?? 36);
    // COHERENCIA ARMÓNICA POR-COMPÁS: si el caller pasa chordRootPerBar (la raíz del
    // acorde de cada compás, siguiendo la progresión), el bajo cambia de raíz compás a
    // compás en vez de clavarse en la del primero mientras lead/rítmica sí cambiaban
    // (→ "el bajo desafina respecto a la armonía"). Sin el array, raiz constante (legacy).
    const raicesPorCompas = Array.isArray(o.chordRootPerBar) && o.chordRootPerBar.length
      ? o.chordRootPerBar.map(plegarARegistroGrave)
      : null;
    // La dominante de paso de la segunda mitad (2026-10-07, "dos acordes por compás"): va colgada del array de
    // raíces y el .map de arriba la pierde, así que se lee aparte. Solo la toca el walking.
    const segundasMitades = Array.isArray(o.chordRootPerBar && o.chordRootPerBar.segundaMitad)
      ? o.chordRootPerBar.segundaMitad.map((raiz) => (Number.isFinite(raiz) ? plegarARegistroGrave(raiz) : null))
      : null;
    const raizTrasElClip = Number.isFinite(o.chordRootPerBar?.raizTrasElClip) ? plegarARegistroGrave(o.chordRootPerBar.raizTrasElClip) : null;
    const compases = Math.max(1, Math.min(16, Math.round(Number(o.bars) || 1)));   // 16 si la armonía del clip no se repite cada 8 (compasesAEscribirDelClip)
    // Posición GLOBAL del clip (en compases) → el índice de compás que ven los generadores es
    // ABSOLUTO, no local al clip. Sin esto, cada clip arrancaba en compasIndex 0 y la variación
    // por compás (octava/figura/hueco) salía idéntica clip a clip ("bajo mecánico", eval:richness).
    const barOffset = Math.max(0, Math.round(Number(o.barOffset) || 0));
    const pasosPorCompas = Math.max(8, Number(o.stepsPerBar) || 16);
    const energia = Math.max(0, Math.min(1, Number(o.energy) || 0.6));
    const velBase = Math.round(Number(o.velocityBase) || 104);
    const familia = familiaDeGenero(o.genre);
    if (familia === null) return null; // género con bajo propio (arabic...) → no pisar
    azarDelBajo = (window.AZAR_SEMBRADO !== false && window.Semillas)
      ? window.Semillas.azar(String(o.genre || ''), Number(window.state && window.state.autoComposerSongCounter) || 0, `bajo:${barOffset}${window.Semillas.salDeLaSesion()}`)
      : Math.random;
    // Rejilla REAL del kick (16 pasos booleanos) para acoplar bajo↔bombo. Solo la usan
    // las familias rock/funk/reggae (donde "bombo+bajo al unísono" ES el sonido); las
    // demás la ignoran (walking/tumbao/trance/electronica tienen su propia relación rítmica
    // con el kick). Flag: window.BASS_FOLLOWS_KICK (default true).
    const kickPattern = Array.isArray(o.kickPattern) ? o.kickPattern.slice(0, 16) : null;
    const todas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const base = compas * pasosPorCompas;
      const raizDelAcorde = raicesPorCompas
        ? raicesPorCompas[Math.min(compas, raicesPorCompas.length - 1)]
        : raiz;
      // Raíz del compás SIGUIENTE (para anticipaciones idiomáticas del tumbao). En el último compás del clip es la que
      // manda el compositor (`raizTrasElClip`); volver al primero del clip solo acierta si la progresión cabe justa en él.
      const esUltimoDeLasRaices = raicesPorCompas && compas + 1 >= raicesPorCompas.length;
      const raizDelAcordeSiguiente = raicesPorCompas
        ? (esUltimoDeLasRaices && Number.isFinite(raizTrasElClip) ? raizTrasElClip : raicesPorCompas[(compas + 1) % raicesPorCompas.length])
        : raiz;
      // PEDAL ARMÓNICO: en tramos sueltos el bajo NO sigue la raíz del acorde — se queda
      // en la tónica o en la dominante mientras la armonía se mueve por encima. Es el
      // único recurso de tensión larga que le faltaba al grave (auditoría 2026-08-30: cero
      // apariciones de pedal en todo src/). Solo cambia QUÉ nota toca; la rítmica y el
      // idioma de la familia siguen siendo los suyos. `raizSiguiente` va también al pedal
      // para que las aproximaciones cromáticas apunten a la nota que de verdad va a sonar
      // (si no, el walking caminaría hacia un destino que el pedal ya no toca).
      // Ver src/autocomposer/pedal-armonico.js.
      let raizCompas = raizDelAcorde;
      let raizSiguiente = raizDelAcordeSiguiente;
      if (typeof window.raizPedalDelCompas === 'function' && raicesPorCompas) {
        const cancionActual = Number((window.state || {}).autoComposerSongCounter) || 0;
        const conPedal = plegarARegistroGrave(window.raizPedalDelCompas({
          genero: o.genre,
          raicesPorCompas,
          compasAbsoluto: barOffset + compas,
          raizOriginal: raizDelAcorde,
          cancion: cancionActual,
          energia
        }));
        if (Number.isFinite(conPedal) && conPedal !== raizDelAcorde) raizCompas = conPedal;
        // El destino es lo que va a SONAR en el compás siguiente, lleve pedal este o no: si el pedal empieza
        // ahí, aproximarse al acorde (que el bajo no va a tocar) deja la conducción colgando de una nota falsa.
        const siguienteConPedal = window.raizPedalDelCompas({
          genero: o.genre,
          raicesPorCompas,
          compasAbsoluto: barOffset + compas + 1,
          raizOriginal: raizDelAcordeSiguiente,
          cancion: cancionActual,
          energia
        });
        if (Number.isFinite(siguienteConPedal)) raizSiguiente = plegarARegistroGrave(siguienteConPedal);
      }
      // EL RIFF ES DE LA CANCIÓN (riff-de-bajo-de-cancion.js): en acid, dnb, goa, psy y trance el
      // bajo lo elige la canción, no `compasIndex % 4` (medido: el mismo en todas, 82-100 %).
      let delCompas = window.RiffDeBajoDeCancion
        ? window.RiffDeBajoDeCancion.compas(o.genre, { nota, saltoOctava, aproxAlCambio, QUINTA, escaleraDiatonicaHacia, escaleraDiatonicaDesde,
          enPedal: (((raizCompas - raizDelAcorde) % 12) + 12) % 12 !== 0 /* 12-28: en el pedal el riff de banda aguanta UNA nota; el porqué, en compasDeBanda */ },
          raizCompas, base, velBase, energia, compas + barOffset, raizSiguiente)
        : null;
      // El riff de la canción es composición (2026-11-05, F2): bajo y guitarra lo tocan al unísono por construcción, y
      // FuerteEsAcorde corregía cada pista por su lado (bajo 10→11, guitarra 10→9): el unísono acababa en 2.ª menor.
      if (Array.isArray(delCompas)) for (const notaDelRiff of delCompas) if (notaDelRiff) notaDelRiff.__delRiff = true;
      // La figura que pide la CARA (blues delta, boogie y shuffle; rnb slow-jam), antes que la de su familia.
      if (!delCompas) delCompas = figuraDelBajoPorCara(raizCompas, base, velBase, kickPattern, raizSiguiente, compas + barOffset);
      // El wub de dubstep en el groove y el drop: la frase de la canción, cada nota con su palabra (frase-del-wub.js).
      if (!delCompas && window.FraseDelWub) delCompas = window.FraseDelWub.compas(o.genre, compas + barOffset, raizCompas, base, velBase, raizSiguiente, { nota, saltoOctava, aproxAlCambio });
      if (!delCompas) switch (familia) {
        case 'walking': delCompas = generarCompasWalking(raizCompas, base, velBase,
          // sin pedal: si el compás lleva pedal, la segunda mitad no se toca
          (segundasMitades && raizCompas === raizDelAcorde) ? segundasMitades[Math.min(compas, segundasMitades.length - 1)] : null, raizSiguiente); break;
        case 'tumbao': delCompas = generarCompasTumbao(raizCompas, base, velBase, raizSiguiente); break;
        case 'country': delCompas = generarCompasCountry(raizCompas, base, velBase, raizSiguiente, compas + barOffset); break;
        case 'afrobeats': delCompas = (window.AFROBEATS_BASS_IDIOM === false)
          ? generarCompasTumbao(raizCompas, base, velBase, raizSiguiente)
          : generarCompasAfrobeats(raizCompas, base, velBase, raizSiguiente, compas + barOffset); break;
        case 'funk': delCompas = generarCompasFunk(raizCompas, base, velBase, energia, kickPattern, raizSiguiente, compas + barOffset); break;
        // Raggajungle: el riddim va a medio tiempo, un compás del riff por cada dos del break (jungle-por-cara.js).
        case 'reggae': delCompas = (window.JunglePorCara && window.JunglePorCara.riddimAMedioTiempo(o.genre))
          ? window.JunglePorCara.estirarAMedioTiempo(
            generarCompasReggae(raizCompas, base, velBase, kickPattern, raizSiguiente, Math.floor((compas + barOffset) / 2)),
            base, Math.abs(compas + barOffset) % 2, pasosPorCompas)
          : generarCompasReggae(raizCompas, base, velBase, kickPattern, raizSiguiente, compas + barOffset); break;
        case 'etereo': delCompas = generarCompasEtereo(raizCompas, base, velBase); break;
        // `compas + barOffset` = índice ABSOLUTO, igual que trance/reese/electronica. Estas
        // dos familias se quedaron fuera de aquel arreglo y seguían recibiendo el índice
        // LOCAL del clip: como cada clip arranca en 0, sus figuras (4 que rotan por compás)
        // caían SIEMPRE en la misma y la línea salía idéntica clip tras clip. Medido en
        // hiphop: `43@0/9 38@13/3 43@16/10` repetido byte a byte en toda la canción, con
        // 2 alturas en 64 compases. Afecta a hiphop/trap/drill/reggaeton (sub808) y a los
        // de bajo sostenido.
        case 'sub808': delCompas = generarCompasSub808(raizCompas, base, velBase, energia, raizSiguiente, compas + barOffset); break;
        case 'sostenido': delCompas = generarCompasSostenido(raizCompas, base, velBase, raizSiguiente, compas + barOffset); break;
        case 'celtic': delCompas = generarCompasCeltic(raizCompas, base, velBase, energia, raizSiguiente); break;
        case 'balkan': delCompas = generarCompasBalkan(raizCompas, base, velBase, raizSiguiente); break;
        case 'arabic': delCompas = generarCompasArabic(raizCompas, base, velBase, raizSiguiente); break;
        case 'indian': delCompas = generarCompasIndian(raizCompas, base, velBase, pasosPorCompas); break;
        case 'drone': delCompas = generarCompasDrone(raizCompas, base, velBase, pasosPorCompas); break;
        case 'flamenco': delCompas = generarCompasFlamenco(raizCompas, base, velBase, raizSiguiente); break;
        case 'trance': delCompas = generarCompasTrance(raizCompas, base, velBase, energia, compas + barOffset, raizSiguiente, o.genre); break;
        case 'reese': delCompas = generarCompasReese(raizCompas, base, velBase, energia, raizSiguiente, compas + barOffset, o.genre); break;
        case 'house': case 'deephouse': case 'techhouse': case 'techno': case 'tranceOffbeat': case 'pedalOscuro': case 'dembow': case 'chillout':
          delCompas = idiomasClub
            ? idiomasClub[familia](raizCompas, base, velBase, energia, compas + barOffset, raizSiguiente, o.genre)
            : generarCompasElectronica(raizCompas, base, velBase, energia, compas + barOffset, raizSiguiente);
          break;
        case 'electronica': delCompas = generarCompasElectronica(raizCompas, base, velBase, energia, compas + barOffset, raizSiguiente); break;
        default: delCompas = generarCompasRock(raizCompas, base, velBase, energia, kickPattern, raizSiguiente, compas + barOffset);
      }
      if (window.RiffDeBajoDeCancion?.conRemateDeFrase) delCompas = window.RiffDeBajoDeCancion.conRemateDeFrase(delCompas, compas + barOffset, { raiz: raizCompas, base, vel: velBase, cambiaElAcorde: (raizSiguiente - raizCompas) % 12 !== 0, aproximacion: () => aproxAlCambio(raizSiguiente, raizCompas, raizCompas + QUINTA), escalera: () => escaleraDiatonicaHacia(raizSiguiente, 3) });   // remate-de-frase.js
      if (window.JunglePorCara) delCompas = window.JunglePorCara.alRegistroDelSub(delCompas, o.genre);
      if (window.BajoOrigenYModo) window.BajoOrigenYModo.sellar(delCompas, raizDelAcorde, raizCompas, raizSiguiente, plegarARegistroGrave);
      // EL COMPÁS EN PEDAL SE FIRMA ENTERO (2026-11-05, F2): el pedal armónico (pedal-armonico.js) es composición —la
      // tónica o la dominante que se quedan mientras los acordes se mueven encima—, y FuerteEsAcorde lo deshacía nota a
      // nota hacia el acorde (cinematic: 9→7, 5→3, 2→0 en el tiempo 1). Toda la figura del compás sale de la nota del
      // pedal (su quinta, su octava), así que va entera: la regla la lee y no la toca.
      if (raizCompas !== raizDelAcorde) for (const notaDelPedal of delCompas) if (notaDelPedal) notaDelPedal.__enPedal = true;
      todas.push(...delCompas);
    }
    // Densidad ajustable en vivo: <1 ralea (quita notas débiles), >1 no añade (simple).
    const densidad = Number(window.BASS_LINE_DENSITY);
    if (Number.isFinite(densidad) && densidad < 1) {
      const umbral = 1 - densidad;
      return todas.filter((n, i) => i === 0 || azarDelBajo() > umbral * 0.8);
    }
    const conFiguraDeSeccion = figuraPorSeccion(window.SeccionQueVuelve?.ultimaVuelta?.aplicarAlBajo?.(todas, barOffset) || todas, o.section || seccionDelCompas(barOffset), familia, pasosPorCompas, compases, o.genre);
    const resultado = marcarLigadosDeBajo(insertarDeadNotes(
      expandirDinamicaPropia(
        empujarElUno(variarPorFrase(conFiguraDeSeccion, barOffset, pasosPorCompas, compases, familia, raizTrasElClip ?? raicesPorCompas?.[0] ?? raiz),
          o.genre, familia, pasosPorCompas, compases, barOffset)),
      o.genre, pasosPorCompas, compases, barOffset), o.genre, pasosPorCompas, barOffset);
    for (const n of resultado) if (n && !n.__origen) n.__origen = 'post';
    if (window.BajoOrigenYModo) window.BajoOrigenYModo.ajustarPost(resultado, plegarARegistroGrave);
    return resultado;
  }

  // EL BAJO SABE EN QUÉ SECCIÓN ESTÁ (2026-10-01, análisis sobre la grabación del arnés). Medido
  // en acústico, balkan, flamenco, indian, reggaeton, salsa, bossanova y gypsyswing: la MISMA
  // figura rítmica en intro, verso, estribillo, break y pico (73-94 % de los compases), y la única
  // variación era de horario (`variarPorFrase`), idéntica entre caras. La sección se oía en quién
  // entraba, no en lo que tocaba el bajo. Un bajista cambia de FEEL con la forma, sin cambiar de
  // idioma — el contrabajo va "a dos" en el puente y "a cuatro" cuando llega el estribillo:
  //   · VALLE (break, puente): la figura se queda en sus dos apoyos —el 1 y la nota más cercana a
  //     medio compás— y los TIENE. Menos ataques y más nota: el suelo sigue, el motor para.
  //   · LLEGADA (estribillo, pico, final, solo): un ataque más por compás, en el hueco más grande
  //     de la figura, repitiendo la nota anterior (el dedo ya está ahí: cero riesgo armónico).
  //     El mismo ataque en todos los compases de la sección: es otro riff, no un adorno al azar.
  //   · El resto (verso, groove, intro, subida) toca la figura del idioma tal cual: el oído ya
  //     castigó adelgazar versos (09-18), así que el verso NO se toca.
  // Solo las familias de bajo de cuerda acusadas. Fuera a propósito: reggae (riddim constante,
  // decisión del 09-23), funk (riff recién estabilizado, 09-22), rock (va con el bombo), arabic
  // (sigue al iqa') y toda la electrónica (su forma la llevan el filtro y el plan de capas).
  const FAMILIAS_CON_FIGURA_POR_SECCION = new Set(['walking', 'tumbao', 'balkan', 'flamenco', 'indian', 'dembow', 'country', 'celtic']);
  // El tumbao NO recibe el ataque de llegada: su identidad es el hueco del tiempo fuerte y ya va
  // lleno (5 ataques); un reataque en el 2 lo convertía en otra cosa. Solo se sosiega en el valle.
  const FAMILIAS_SIN_ATAQUE_DE_LLEGADA = new Set(['tumbao']);
  const SECCION_DE_VALLE = /(break|bridge|puente)/;
  // La misma lista que usan el solista, la segunda voz y la rítmica. 'climax' es el pico del arco
  // étnico (ethnic-section-arc: tuneA · tuneB · lift · bridge · climax) y faltó en todas hasta el
  // 2026-10-01: en siete géneros el pico se trataba como un verso.
  const SECCION_DE_LLEGADA = /(chorus|solo|drop|peak|final|lift|estribillo|climax)/;
  // La sección del clip, con la misma regla que el enrutador de clips (seccionDelVeto): en géneros
  // de banda manda la sección del ARREGLO; en el resto, la fase macro del compás. Se deriva aquí,
  // del compás absoluto, para no tener que pasarla por cada llamador.
  function seccionDelCompas(compasAbsoluto) {
    try {
      const estado = window.state || {};
      const esDeBanda = typeof window.isBandGenre === 'function' && window.isBandGenre(estado.autoComposerGenre);
      if (!esDeBanda && typeof window.getAutoComposerPhaseAtBar === 'function') {
        const fase = window.getAutoComposerPhaseAtBar(compasAbsoluto);
        if (fase && fase.key) return fase.key;
      }
      const contextoDeArreglo = typeof window.getArrangementContextForStep === 'function'
        ? window.getArrangementContextForStep(Math.max(0, compasAbsoluto) * (window.STEPS || 16)) : null;
      const nombre = (contextoDeArreglo && ((contextoDeArreglo.section && contextoDeArreglo.section.name) || contextoDeArreglo.sectionName)) || null;
      return nombre || estado.autoComposerBandSection || estado.autoComposerMacroPhase || '';
    } catch (error) { return ''; }
  }
  // POP entra por género, no por familia (2026-10-02): comparte familia con funk, soul y disco —
  // fuera a propósito—, pero su bajo de synthpop tocaba las mismas ocho corcheas en verso,
  // estribillo y puente (75 % de los compases), y el puente es justo el valle de su forma.
  // ASIANDUB TAMBIÉN (2026-10-26, censo COLA-RECICLADA en bhangra-dub: el mismo riff de dos compases del 4 al 95, 44
  // compases sin estrenar nada; el usuario: «arregla el bajo que recicla la cola»). Su familia es la de reggae, que
  // repite por oficio, pero un dub no es un riddim de principio a fin: en el «version» el bajo se queda en dos apoyos
  // largos y a la llegada pica una nota más en el hueco. Los otros reggaes no cambian.
  const GENEROS_CON_FIGURA_POR_SECCION = /^(pop|asiandub)$/;
  function figuraPorSeccion(notas, seccion, familia, pasosPorCompas, compases, genero) {
    if (!Array.isArray(notas) || !notas.length) return notas;
    if (caraConElBajoQuieto()) return notas;
    if (!FAMILIAS_CON_FIGURA_POR_SECCION.has(familia) && !GENEROS_CON_FIGURA_POR_SECCION.test(String(genero || '').toLowerCase())) return notas;
    // El zortziko en 5/8 (03-10) tiene su figura de 2+3: el reataque «a corchea» de 4/4 la rompería.
    if (window.ZORTZIKO_58 !== false && typeof window.celtaMeter === 'function' && window.celtaMeter() === '5/8') return notas;
    // Y los compases compuestos (10-16): el reataque cae «a corchea» de 4/4 (paso par) — en el 9/8 fuera de sus tres
    // pulsos, en el 6/8 en el paso 4 o 12, a media corchea del jig (fandango y hanter-dro lo llevaban).
    // Solo en celta: celtaMeter lee el NOMBRE de la cara y el flamenco también tiene un «fandango».
    const metroCeltaDelBajo = (String(genero || '').toLowerCase() === 'celtic' && typeof window.celtaMeter === 'function') ? window.celtaMeter() : '';
    if (metroCeltaDelBajo === '9/8' || (metroCeltaDelBajo === '6/8' && window.CELTA_68_CORCHEAS_IGUALES !== false)) return notas;
    const nombreSeccion = String(seccion || '').toLowerCase();
    const esValle = SECCION_DE_VALLE.test(nombreSeccion);
    const esLlegada = !esValle && !FAMILIAS_SIN_ATAQUE_DE_LLEGADA.has(familia) && SECCION_DE_LLEGADA.test(nombreSeccion);
    if (!esValle && !esLlegada) return notas;
    const corcheasDelAksak = familia === 'balkan' ? (window.balkanMeter?.rejilla?.()?.corcheas || null) : null;
    const salida = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const inicioCompas = compas * pasosPorCompas;
      const finCompas = inicioCompas + pasosPorCompas;
      const delCompas = notas
        .filter((n) => Number(n.startStep) >= inicioCompas && Number(n.startStep) < finCompas)
        .sort((a, b) => Number(a.startStep) - Number(b.startStep));
      if (esValle) {
        if (delCompas.length < 3) { salida.push(...delCompas); continue; }   // ya es sobria: no hay qué quitar
        const medioCompas = inicioCompas + pasosPorCompas / 2;
        const apoyoPrimero = delCompas[0];
        const apoyoCentral = delCompas.slice(1).reduce((masCercana, n) => (
          Math.abs(Number(n.startStep) - medioCompas) < Math.abs(Number(masCercana.startStep) - medioCompas) ? n : masCercana));
        const finPrimero = Number(apoyoCentral.startStep);
        salida.push({ ...apoyoPrimero, durationSteps: Math.max(1, finPrimero - Number(apoyoPrimero.startStep)) });
        salida.push({ ...apoyoCentral, durationSteps: Math.max(1, Math.min(pasosPorCompas / 2, finCompas - finPrimero)) });
        continue;
      }
      salida.push(...delCompas);
      if (!delCompas.length) continue;
      // LLEGADA: el hueco más grande entre ataques (contando hasta la barra); a igualdad, el último
      // — es el que empuja hacia el compás siguiente.
      let huecoMayor = null;
      delCompas.forEach((n, indice) => {
        const inicioHueco = Number(n.startStep);
        const finHueco = indice + 1 < delCompas.length ? Number(delCompas[indice + 1].startStep) : finCompas;
        if (!huecoMayor || finHueco - inicioHueco >= huecoMayor.fin - huecoMayor.inicio) huecoMayor = { inicio: inicioHueco, fin: finHueco, notaPrevia: n };
      });
      if (huecoMayor.fin - huecoMayor.inicio < 4) continue;                 // figura ya llena: no apretarla más
      const pasoNuevo = Math.round((huecoMayor.inicio + huecoMayor.fin) / 4) * 2;   // mitad del hueco, a corchea
      if (pasoNuevo <= huecoMayor.inicio || pasoNuevo >= huecoMayor.fin) continue;
      // En aksak «a corchea» de 4/4 no es corchea: en el 11/8 el centro del pulso largo (paso 8) es un relleno entre dos
      // corcheas, y un ataque ahí cojea sin ser el cojo. El largo se deja entero: es el apoyo que el baile pisa.
      if (corcheasDelAksak && !corcheasDelAksak.includes(((pasoNuevo % pasosPorCompas) + pasosPorCompas) % pasosPorCompas)) continue;
      // La nota previa deja de sonar donde entra la nueva: es la misma altura REATACADA, no un acorde.
      const indicePrevia = salida.indexOf(huecoMayor.notaPrevia);
      const duracionPrevia = Math.max(1, Math.round(Number(huecoMayor.notaPrevia.durationSteps) || 1));
      if (indicePrevia >= 0 && huecoMayor.inicio + duracionPrevia > pasoNuevo) {
        salida[indicePrevia] = { ...huecoMayor.notaPrevia, durationSteps: pasoNuevo - huecoMayor.inicio };
      }
      // Copia de la previa (conserva sus sellos de origen y modo: la altura es la suya).
      salida.push({
        ...huecoMayor.notaPrevia,
        startStep: pasoNuevo,
        durationSteps: Math.max(1, Math.min(2, huecoMayor.fin - pasoNuevo)),
        velocity: Math.max(40, Math.round((Number(huecoMayor.notaPrevia.velocity) || 96) - 12)),
      });
    }
    return salida;
  }

  // PUSH / ANTICIPACIÓN DEL UNO (2026-08-23, "suena como un niño de 8 años"). Un bajista
  // no cae SIEMPRE encima del 1: adelanta la nota del compás siguiente al "y de 4" (una
  // corchea antes) o a la última semicorchea y la LIGA por encima de la barra. Es el gesto
  // que separa al principiante (todo clavado en la rejilla) del que lleva el groove: en
  // funk/soul/disco/hip hop es el push de semicorchea; en reggae/ska/rock/blues/jazz/pop
  // es el "y de 4". Aquí no existía en ninguna familia salvo la latina (anticipaLat del
  // tumbao, que ya lo trae escrito y queda FUERA de esto para no doblarlo).
  //
  // Mecánica: la nota que arranca en el paso 0 del compás k (k ≥ 1 del clip) se mueve
  // `empuje` pasos atrás y alarga su duración en lo mismo (ligadura). Lo que sonaba en
  // ese hueco del compás anterior se corta ahí (o se quita si no queda nada) — el dedo ya
  // está en la nota nueva. Como la nota es la MISMA que iba a sonar, lleva ya la raíz del
  // acorde siguiente: es anticipación armónica, no solo rítmica. También, con la mitad de
  // dosis, se empuja el 3 (paso 8) en las familias de semicorchea (funk, hip hop) donde
  // el "y de 2" es tan idiomático como el "y de 4".
  // Determinista por compás ABSOLUTO (mismo truco que las dead notes: no clona entre
  // clips y no cambia al re-renderizar). Dosis 0 = no tocar (fallback conservador): las
  // rejillas electrónicas (trance/techno/808), lo sostenido, lo modal y los cojos
  // balcánicos NO llevan push. Knob: window.BASS_PUSH_DOSE
  // (0..1 multiplica la dosis; para fijar el número a oído).
  const PUSH_POR_GENERO = {
    // semicorchea (1 paso): el push "adentro" del funk y el hip hop
    funk: { dosis: 0.55, empuje: 1, tambienElTres: true },
    funkrock: { dosis: 0.4, empuje: 1, tambienElTres: true },
    soul: { dosis: 0.4, empuje: 1, tambienElTres: true },
    disco: { dosis: 0.45, empuje: 1, tambienElTres: true },
    rnb: { dosis: 0.35, empuje: 1, tambienElTres: true },
    hiphop: { dosis: 0.3, empuje: 1, tambienElTres: false },
    lofi: { dosis: 0.3, empuje: 1, tambienElTres: false },
    afrobeats: { dosis: 0.3, empuje: 1, tambienElTres: false },
    // corchea (2 pasos): el "y de 4"
    reggae: { dosis: 0.4, empuje: 2, tambienElTres: false },
    dub: { dosis: 0.35, empuje: 2, tambienElTres: false },
    raggamuffin: { dosis: 0.35, empuje: 2, tambienElTres: false },
    ska: { dosis: 0.3, empuje: 2, tambienElTres: false },
    rock: { dosis: 0.25, empuje: 2, tambienElTres: false },
    hardrock: { dosis: 0.25, empuje: 2, tambienElTres: false },
    indie: { dosis: 0.3, empuje: 2, tambienElTres: false },
    grunge: { dosis: 0.2, empuje: 2, tambienElTres: false },
    pop: { dosis: 0.3, empuje: 2, tambienElTres: false },
    blues: { dosis: 0.3, empuje: 2, tambienElTres: false },
    jazz: { dosis: 0.35, empuje: 2, tambienElTres: false },
    swing: { dosis: 0.35, empuje: 2, tambienElTres: false },
    gypsyswing: { dosis: 0.3, empuje: 2, tambienElTres: false },
    bossanova: { dosis: 0.25, empuje: 2, tambienElTres: false },
    country: { dosis: 0.2, empuje: 2, tambienElTres: false },
    mixed: { dosis: 0.2, empuje: 2, tambienElTres: false },
  };
  // Géneros sin entrada propia: heredan por FAMILIA solo donde el push es idiomático.
  const PUSH_POR_FAMILIA = {
    funk: PUSH_POR_GENERO.funk,
    reggae: PUSH_POR_GENERO.reggae,
    walking: PUSH_POR_GENERO.jazz,
  };
  // LA VARIACIÓN VIVE EN LA FIGURA, NO EN EL RELOJ (2026-09-23, lector `riff`: reggae repetía el
  // compás de hace 2 el 6 % de las veces, funk el 9 %). El push y las dead notes se sorteaban por
  // compás/paso ABSOLUTO: cada compás recibía un juego distinto de empujes y golpes muertos y la
  // figura del bajista no volvía NUNCA, aunque el generador la escribiera igual. Ahora se sortean
  // por POSICIÓN DENTRO DE UNA FIGURA DE DOS COMPASES y por canción: el compás 1 y el 3 llevan los
  // mismos adornos (el riff vuelve), y la canción siguiente trae otros (no es la misma figura
  // siempre).
  const COMPASES_DE_FIGURA = 2;
  function compasParaSortear(compasAbs) {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    return (((Math.round(compasAbs) % COMPASES_DE_FIGURA) + COMPASES_DE_FIGURA) % COMPASES_DE_FIGURA) + cancion * 7919;
  }
  function hashDeCompas(compasAbs, sal) {
    let h = ((compasAbs + 1) * 2246822519 + sal * 3266489917) >>> 0;
    h ^= h >>> 15; h = (h * 2654435761) >>> 0; h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }
  function empujarElUno(notas, genero, familia, pasosPorCompas, compases, barOffset) {
    if (!Array.isArray(notas) || notas.length < 2) return notas;
    const clave = String(genero || '').toLowerCase();
    const perfil = PUSH_POR_GENERO[clave] || PUSH_POR_FAMILIA[familia] || null;
    if (!perfil) return notas;
    if (caraConElBajoQuieto()) return notas;
    // LA CARA QUE CAE EN EL UNO (2026-11-21, carta de country:western-swing «two-beat, bajo en 0 y 8» en el 50 %): el push
    // ligaba la raíz del compás al «y» del 4 anterior y el compás arrancaba en el 7. `empujeDelBajo: false` en la receta.
    if ((((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {}).empujeDelBajo) === false) return notas;
    const multiplicador = Number.isFinite(Number(window.BASS_PUSH_DOSE))
      ? Math.max(0, Math.min(1, Number(window.BASS_PUSH_DOSE))) : 1;
    const dosis = perfil.dosis * multiplicador;
    if (dosis <= 0) return notas;

    let salida = notas.slice();
    // Candidatos: el 1 de cada compás salvo el primero del clip (no hay compás anterior
    // donde adelantar) y, en las familias de semicorchea, el 3 de cada compás.
    const objetivos = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const base = compas * pasosPorCompas;
      if (compas > 0) objetivos.push({ paso: base, sal: 1, dosis });
      if (perfil.tambienElTres && pasosPorCompas % 2 === 0) {
        objetivos.push({ paso: base + pasosPorCompas / 2, sal: 2, dosis: dosis * 0.5 });
      }
    }
    for (const objetivo of objetivos) {
      const compasAbs = barOffset + Math.floor(objetivo.paso / pasosPorCompas);
      if (hashDeCompas(compasParaSortear(compasAbs), objetivo.sal) >= objetivo.dosis) continue;
      const enElPaso = salida.filter((n) => Math.round(Number(n.startStep)) === objetivo.paso && !n.deadNote);
      if (!enElPaso.length) continue;
      const nuevoInicio = objetivo.paso - perfil.empuje;
      if (nuevoInicio < 0) continue;
      // Despejar el hueco [nuevoInicio, objetivo.paso): acortar lo que lo invade, quitar lo
      // que empieza dentro. El dedo ya está en la nota nueva.
      salida = salida.reduce((acumulado, n) => {
        if (enElPaso.includes(n)) { acumulado.push(n); return acumulado; }
        const inicio = Math.round(Number(n.startStep));
        const dur = Math.max(1, Math.round(Number(n.durationSteps) || 1));
        if (inicio >= nuevoInicio && inicio < objetivo.paso) return acumulado;       // dentro del hueco
        if (inicio < nuevoInicio && inicio + dur > nuevoInicio) {                     // lo invade por la cola
          acumulado.push({ ...n, durationSteps: nuevoInicio - inicio });
          return acumulado;
        }
        acumulado.push(n);
        return acumulado;
      }, []);
      // La nota se adelanta y se liga: misma altura, misma duración total hasta donde acababa.
      salida = salida.map((n) => {
        if (!enElPaso.includes(n)) return n;
        const dur = Math.max(1, Math.round(Number(n.durationSteps) || 1));
        const empujada = { ...n, startStep: nuevoInicio, durationSteps: dur + perfil.empuje, pushed: true };
        // Un pelín más fuerte: la anticipación se acentúa (si no, el oído la lee como un error).
        empujada.velocity = Math.min(127, Math.round((Number(n.velocity) || 100) + 4));
        return empujada;
      });
    }
    return salida;
  }

  // DEAD NOTES (2026-08-22, manos de bajista). El golpe APAGADO entre notas —el pulgar
  // diciendo "sigo aquí"— es la mitad del funk, del reggae, del soul y del hip hop. No es
  // una nota: es el thump del ataque sin altura sostenida. No existía (el "ghost" del funk es
  // una nota con altura a velocity baja, otra cosa). Se meten en los huecos, en las
  // semicorcheas de contratiempo (pasos 1 y 3 de cada pulso), sin pisar una nota que aún
  // suena (pegada ANTES de un ataque sí: es el thump de anacrusa del funk), con la altura de la nota anterior (el dedo está ahí), velocity al 45 % y la marca
  // `deadNote`: track-step-trigger la dispara con 50 ms de puerta (solo el ataque). Dosis
  // por género, determinista por compás absoluto.
  const DOSIS_DEAD_NOTES = {
    funk: 0.5, funkrock: 0.4, soul: 0.3, reggae: 0.35, ska: 0.2,
    afrobeats: 0.3, disco: 0.3, pop: 0.12, rock: 0.1, blues: 0.15, raggamuffin: 0.3,
  };
  // Solo bajos de CUERDA (eléctrico, slap, muted, contrabajo): un 808 o un sub no tienen
  // nota muerta — hip hop y trap llevan `sub` y salían con 30 % de thumps sobre un seno.
  const BANCO_DE_BAJO_DE_CUERDA = /(bass-electric|bass-slap|bass-acoustic|upright|double-bass)/;
  function bancoDelBajo(genero) {
    const delCanal = String((window.state && window.state.channels && window.state.channels.bass
      && window.state.channels.bass.instrument) || '').toLowerCase();
    if (delCanal) return delCanal;
    return (typeof window.getGenreTrackInstrument === 'function')
      ? String(window.getGenreTrackInstrument(genero, 'bass') || '').toLowerCase() : '';
  }
  // LIGADOS DE MANO IZQUIERDA (2026-09-07, el usuario: "¿se usan las distintas técnicas del
  // bajo o siempre se toca igual?"). El bajo de cuerda disparaba una muestra por nota, sin
  // ligar nunca: no había hammer-on, pull-off ni slide. Aquí se marca la nota de LLEGADA con
  // `slideFromMidi` (el mismo campo que ya ejecuta el sampler como portamento, ≤7 st) cuando
  // viene de una nota vecina sin hueco entre medias: a 1-2 semitonos es el hammer-on (subida)
  // o el pull-off (bajada) —el sampler los desliza en ~85 ms, que es lo que dura el gesto—;
  // de 3 a 5 semitonos es el slide por el mástil; las aproximaciones cromáticas al acorde
  // siguiente son el caso canónico. Dosis por género, determinista por paso absoluto (como
  // las dead notes: el mismo compás siempre liga igual). Solo bajos de cuerda: un 808 o un
  // sub tienen su propio glide.
  const DOSIS_LIGADOS = {
    blues: 0.5, soul: 0.4, rnb: 0.4, gospel: 0.35, reggae: 0.35, raggamuffin: 0.3, jazz: 0.3,
    bossanova: 0.25, funk: 0.25, funkrock: 0.25, disco: 0.2, country: 0.2, rock: 0.12,
    pop: 0.12, acustico: 0.3, celtic: 0.2, gypsyswing: 0.3, latin: 0.2, salsa: 0.2, ska: 0.15,
  };
  function marcarLigadosDeBajo(notas, genero, pasosPorCompas, barOffset) {
    if (!Array.isArray(notas) || notas.length < 2) return notas;
    const dosis = DOSIS_LIGADOS[String(genero || '').toLowerCase()] || 0;
    if (dosis <= 0) return notas;
    if (!BANCO_DE_BAJO_DE_CUERDA.test(bancoDelBajo(genero))) return notas;
    const ordenadas = notas.filter((n) => n && !n.deadNote && Number.isFinite(Number(n.pitch)))
      .sort((a, b) => Number(a.startStep) - Number(b.startStep));
    let marcadas = 0;
    for (let i = 1; i < ordenadas.length; i += 1) {
      const previa = ordenadas[i - 1];
      const actual = ordenadas[i];
      if (Number.isFinite(Number(actual.slideFromMidi))) continue;
      const salto = Math.abs(Number(actual.pitch) - Number(previa.pitch));
      if (salto < 1 || salto > 5) continue;                                   // ni unísono ni salto: se pulsa
      const finPrevia = Number(previa.startStep) + Math.max(1, Math.round(Number(previa.durationSteps) || 1));
      if (Number(actual.startStep) - finPrevia > 1) continue;               // con hueco no hay ligado: la mano ya soltó
      const pasoAbs = (barOffset * pasosPorCompas) + Math.round(Number(actual.startStep));
      let h = ((pasoAbs + 7) * 2246822519) >>> 0; h ^= h >>> 15; h = (h * 3266489917) >>> 0; h ^= h >>> 13;
      if ((h >>> 0) / 4294967296 >= dosis) continue;
      actual.slideFromMidi = Number(previa.pitch);
      actual.__ligado = salto <= 2 ? (Number(actual.pitch) > Number(previa.pitch) ? 'hammer-on' : 'pull-off') : 'slide';
      marcadas += 1;
    }
    if (marcadas && window.state) window.state.__bassLigadosMarcados = (Number(window.state.__bassLigadosMarcados) || 0) + marcadas;
    return notas;
  }
  function insertarDeadNotes(notas, genero, pasosPorCompas, compases, barOffset) {
    if (!Array.isArray(notas) || notas.length < 2) return notas;
    const dosis = DOSIS_DEAD_NOTES[String(genero || '').toLowerCase()] || 0;
    if (dosis <= 0) return notas;
    if (!BANCO_DE_BAJO_DE_CUERDA.test(bancoDelBajo(genero))) return notas;
    // El octavado liso de Filadelfia va a dedo y sin golpes apagados: con ellos daba 11 ataques donde su carta pide 7-9.
    if ((window.getActiveSongRecipe?.() || {}).bajoSinGolpesApagados === true) return notas;
    const ocupados = new Set(notas.map((n) => Math.round(Number(n.startStep))));
    const finDe = new Map();
    for (const n of notas) {
      const s = Math.round(Number(n.startStep));
      finDe.set(s, Math.max(finDe.get(s) || 0, s + Math.max(1, Math.round(Number(n.durationSteps) || 1))));
    }
    const ordenadas = notas.slice().sort((a, b) => Number(a.startStep) - Number(b.startStep));
    const salida = notas.slice();
    const total = compases * pasosPorCompas;
    for (let paso = 0; paso < total; paso += 1) {
      if (paso % 4 !== 1 && paso % 4 !== 3) continue;              // solo semicorcheas de contratiempo
      if (ocupados.has(paso)) continue;   // pegada ANTES de un ataque sí (el thump de anacrusa del funk); encima de uno, no
      // ¿hay una nota sonando aún? (no apagar una nota larga con un thump encima)
      let anterior = null;
      for (const n of ordenadas) { if (Number(n.startStep) < paso) anterior = n; else break; }
      if (!anterior) continue;
      const finAnterior = Number(anterior.startStep) + Math.max(1, Math.round(Number(anterior.durationSteps) || 1));
      if (finAnterior > paso) continue;
      const compasDelPaso = compasParaSortear(barOffset + Math.floor(paso / pasosPorCompas));
      const pasoAbs = (compasDelPaso * pasosPorCompas) + (paso % pasosPorCompas);
      let h = ((pasoAbs + 1) * 2654435761) >>> 0; h ^= h >>> 13; h = (h * 1274126177) >>> 0; h ^= h >>> 16;
      if ((h >>> 0) / 4294967296 >= dosis) continue;
      const dead = nota(Number(anterior.pitch), paso, 1, Math.max(12, Math.round((Number(anterior.velocity) || 90) * 0.45)));
      dead.deadNote = true;
      salida.push(dead);
      ocupados.add(paso);
    }
    return salida;
  }

  // ── LA DINÁMICA DEL BAJO: EXPANDIR SU FORMA, NO IMPONER UN MOLDE (2026-08-04) ───
  // Segunda escritura, tras una regresión cantada por el usuario: "el bajo suena mal en
  // TODOS los géneros, a fallback sin ajustar para el género en cuestión".
  //
  // La primera versión acentuaba POR POSICIÓN con un molde 4/4 (el 1 fuerte, off-beats
  // flojos ×0.72). Ese molde es ajeno a casi todos los idiomas del generador: en el aksak
  // balcánico el acento del cojo cae en el paso 11 y el molde lo hundía a ×0.72 — acento
  // INVERTIDO —; en el rolling de trance/hardtechno casi todas las notas van entre
  // tiempos, así que la línea entera bajaba un cuarto y perdía su forma; y el qarar
  // árabe, el one-drop y el walking ya traían su dinámica escrita por su propia familia,
  // que el molde pisaba. Resultado: todos los bajos con el MISMO perfil — literalmente
  // "un fallback sin ajustar al género". Es el fallo recurrente del repo (un post-proceso
  // global que pisa la intención por género) cometido una vez más.
  //
  // Lo que el bajo SÍ necesitaba (medido: velocities 95-110, todo el tercio superior →
  // cada nota en la capa ff) no era otra forma: era MÁS CONTRASTE de la suya. Cada
  // familia ya decide quién es fuerte y quién flojo (el Dum del qarar, el acento del
  // cojo, el bordón del walking); aquí solo se AMPLIFICA esa diferencia, anclando el
  // máximo y estirando hacia abajo. El orden relativo de las notas se conserva 1:1 —
  // la forma es del género, el contraste es nuestro.
  // Si la línea llega totalmente PLANA (rango < 6), se deja tal cual: mejor plano
  // idiomático que molde ajeno (fallback-debe-ser-conservador).
  function expandirDinamicaPropia(notas) {
    if (!Array.isArray(notas) || notas.length < 3) return notas;
    const vels = notas.map((n) => Number(n.velocity) || 100);
    const max = Math.max(...vels);
    const min = Math.min(...vels);
    if (max - min < 6) return notas;                 // sin forma que expandir: no inventarla
    const factor = Number.isFinite(Number(window.BASS_DYNAMIC_SPREAD))
      ? Math.max(1, Math.min(4, Number(window.BASS_DYNAMIC_SPREAD))) : 2.2;
    return notas.map((n) => {
      const vel = Number(n.velocity) || 100;
      const expandida = Math.round(max - (max - vel) * factor);
      return { ...n, velocity: Math.max(42, Math.min(127, expandida)) };
    });
  }

  // ── EL BAJO REPETÍA EL COMPÁS LITERALMENTE (2026-08-03) ──────────────────────────
  // Medido sobre los 46 snapshots: el bajo es la ÚNICA pista que se clona byte a byte —
  // 43 % de sus clips (bass_synth 52 %, reese 58 %), contra 0-4 % de todo lo demás, que
  // ya se arregló. indian llegaba a 11 clips idénticos seguidos; flamenco, ska, reggae,
  // arabic y balkan al 73-80 %. Es la mitad del "guitarras monótonas / suena cutre".
  //
  // Y la causa era un ALIASING, no una falta de variación: los generadores que sí varían
  // lo hacen con periodo de 4 compases (`compasIndex % 4`), y los clips del arreglo caen
  // exactamente cada 2 o 4 compases — flamenco en 44,48,52,56,60; ska en 46,50,54,58,62.
  // Todos los clips aterrizan SIEMPRE en la misma fase del ciclo, así que la variación
  // existe y no se ve nunca. La rueda de carro que gira al revés en el cine.
  // Peor aún: de las doce familias del switch, solo trance/reese/electronica reciben el
  // índice de compás; rock, reggae, flamenco, balkan, arabic, celtic y las demás ni lo
  // ven, así que no pueden variar entre clips ni queriendo.
  //
  // Se arregla aquí, en el punto único por el que pasan TODAS las familias, y con la
  // variación que hace un bajista de verdad: no cambia la línea —el patrón es la
  // identidad del género— sino que retoca el FINAL de la frase. Y la fase se toma del
  // índice de FRASE (barOffset/4) con periodos 2 y 3, que no son múltiplos del espaciado
  // de clips: por construcción no puede volver a aliasarse.
  // El peldaño que ya llega al acorde siguiente no es un empujón (2026-12-28, reggae rockers: Fa♯-Sol-Sol y una octava arriba
  // antes de caer al La; el walking de jazz, igual). Medido: en reggae, jazz y acústico uno de cada seis finales de compás
  // llegaba por grado… en otra octava. El club se queda como está: su bajo es riff y la octava es parte del rebote.
  const FAMILIAS_DE_CLUB = /^(trance|tranceOffbeat|techno|house|techhouse|deephouse|electronica|reese|sub808)$/;
  function llegaPorGrado(nota, raizDeLlegada, familia) {
    let distancia = Math.abs(Number(nota.pitch) - Number(raizDeLlegada));
    if (familia === 'reggae' && distancia > 6) distancia = Math.abs(distancia - 12);   // toca abajo las raíces altas: La2 suena La1
    return distancia >= 1 && distancia <= 2 && !FAMILIAS_DE_CLUB.test(familia);
  }

  function variarPorFrase(notas, barOffset, pasosPorCompas, compases, familia, raizDeLlegada) {
    if (!Array.isArray(notas) || notas.length < 3) return notas;   // una línea de 2 notas ya es escasa: no tocarla
    const frase = Math.floor(Math.max(0, barOffset) / 4);
    const inicioUltimoCompas = (compases - 1) * pasosPorCompas;
    // Por tiempo, no por inserción (el ataque de llegada de figuraPorSeccion entra al final): «última» es la que se OYE última.
    const delUltimoCompas = notas.filter((n) => Number(n.startStep) >= inicioUltimoCompas)
      .sort((notaA, notaB) => Number(notaA.startStep) - Number(notaB.startStep));
    if (delUltimoCompas.length < 2 || delUltimoCompas.some((n) => n.__delRemate)) return notas;   // sin material donde girar, o con su cierre ya escrito
    const salida = notas.slice();
    // FRASES ALTERNAS: la última nota sube una octava — el empujón de cierre que devuelve
    // la frase al principio. Solo si no se sale del registro grave del bajo.
    if (frase % 2 === 1) {
      const ultima = delUltimoCompas[delUltimoCompas.length - 1];
      const i = salida.indexOf(ultima);
      const techoDelCierre = familia === 'balkan' ? TECHO_DE_TUBA : 55;   // el empujón no saca a la tuba de su registro
      if (i >= 0 && !llegaPorGrado(ultima, raizDeLlegada, familia) && Number(ultima.pitch) + 12 <= techoDelCierre) {
        salida[i] = { ...ultima, pitch: Number(ultima.pitch) + 12 };
      }
    }
    // Y CADA TRES FRASES el bajista respira: se calla la nota más floja del último compás
    // (nunca la primera, que es el ancla armónica del compás).
    if (frase % 3 === 2 && delUltimoCompas.length >= 3) {
      let masFloja = null;
      for (const n of delUltimoCompas.slice(1)) {
        if (!masFloja || Number(n.velocity) < Number(masFloja.velocity)) masFloja = n;
      }
      const i = masFloja ? salida.indexOf(masFloja) : -1;
      if (i >= 0) salida.splice(i, 1);
    }
    return salida;
  }

  window.generateBassLineForClip = generateBassLineForClip;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[BassLineGen] Generador de líneas de bajo cargado');
})();
