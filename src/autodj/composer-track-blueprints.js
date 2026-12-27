/**
 * AUTO-MIGRATED: getAutoDjComposerTrackBlueprints (Fase 3)
 */
(function() {
  'use strict';

  function getAutoDjComposerTrackBlueprints(genreKey = state.autoComposerGenre) {
    // Producción completa estilo Suno: múltiples capas de instrumentos por género
    const genre = String(genreKey || "").toLowerCase();
    // funkrock caía en la banda dura de abajo: sin metales ni `pad`, los bancos de sus cinco caras para esas
    // dos pistas (y el `pad` del mapa y de su sorteo) no llegaban a sonar.
    if (genre === "funkrock") {
      return [
        { id: "guitar_lead", name: "Guitar Lead", type: "guitar" },
        { id: "guitar_rhythm", name: "Guitar Rhythm", type: "guitar" },
        { id: "pad", name: "Pad", type: "keys" },
        { id: "keys", name: "Clavi/Teclas", type: "keys" },
        { id: "brass", name: "Metales", type: "brass" }
      ];
    }
    if (/(rock|metal|punk|hardrock|grunge)/.test(genre)) {  // grunge es banda real, no synth
      return [
        { id: "guitar_lead", name: "Guitar Lead", type: "guitar" },
        { id: "guitar_rhythm", name: "Guitar Rhythm", type: "guitar" },
        { id: "synth_pad", name: "Synth Pad", type: "synth" },
        { id: "keys", name: "Organ/Keys", type: "keys" }   // 4ª capa (relleno): rellena el espectro, menos vacío
      ];
    }
    // Árabe/maqam: el default caía en lead(synth)+pad(synth)+chords(keys) → sonaba a
    // electrónica ("ta-ta-tan de sintes"). La música árabe es escasa, melódica y de
    // CUERDA: el lead ya es oud (via GENRE_INSTRUMENT_IDENTITY); aquí las capas de
    // acompañamiento usan cuerda pulsada (type "guitar", proxy acústico de oud/buzuq)
    // en vez de pad synth y stabs de keys. Menos capas → textura heterofónica, no un
    // muro de synths. NADA de "synth"/"keys" para no recrear el sonido electrónico.
    if (/(nativeamerican)/.test(genre)) {
      return [
        { id: "lead", name: "Flute Lead", type: "flute" },
        { id: "pad", name: "Drone Pad", type: "synth" },
        { id: "strings", name: "Low Drone", type: "guitar" }
      ];
    }
    if (/(indian)/.test(genre)) {
      return [
        { id: "lead", name: "Raga Lead", type: "guitar" },
        { id: "flute", name: "Bansuri", type: "flute" },
        { id: "strings", name: "Drone", type: "guitar" }
      ];
    }
    if (/(arabic|maqam|oriental|andalusi|turkish)/.test(genre)) {
      // "lead" (no "oud_backing"): es el track de MELODÍA SOLISTA. isLeadTrack lo
      // reconoce → recibe clips en el seed y melodía viva (MaqamMelodyGenerator) en
      // refresh-managed-clip-midi. Antes (oud_backing/strings) no había ningún track lead →
      // el oud no tocaba melodía (solo sonaba el drone) = "no hay tiroris". El
      // instrumento (oud) lo asigna la identidad del género. strings = drone/relleno.
      return [
        { id: "lead", name: "Oud Lead", type: "guitar" },
        { id: "ney", name: "Ney (flauta)", type: "flute" },
        { id: "strings", name: "Qanun/Drone", type: "guitar" },   // capa de cuerda sostenida (relleno heterofónico, no muro de synth)
        // pad→accordion (censo 2026-08-25): declarado en el mapa desde siempre y sin
        // pista. El fuelle sostenido es voz árabe legítima (musette oriental) y el
        // colchón que el drone de qanun no da cuando toca heterofonía.
        { id: "pad", name: "Fuelle", type: "keys" }
      ];
    }
    if (/(medieval)/.test(genre)) {  // acústico modal y ANTIGUO: nada de synth, nada de guitarra
      // Los id casan con GENRE_TRACK_INSTRUMENTS.medieval: lead→oud (laúd), flute→flauta
      // dulce, strings→cello (viela), pad→harmonium (bordón de organetto/zanfona),
      // chords→qanun (salterio). El bordón va en "pad" y es la voz que NUNCA calla:
      // en este periodo el suelo armónico es una nota tenida, no un acorde que cambia.
      return [
        { id: "lead", name: "Laúd", type: "guitar" },
        { id: "flute", name: "Flauta dulce", type: "flute" },
        { id: "strings", name: "Viela", type: "guitar" },
        { id: "pad", name: "Bordón", type: "keys" },
        { id: "chords", name: "Salterio", type: "keys" },
        // keys→organ (censo 2026-08-25): el órgano de tubos declarado sin pista — el
        // organum ES de este periodo; entra como voz de conjunto, el gobernador decide.
        { id: "keys", name: "Órgano", type: "keys" }
      ];
    }
    if (/(celtic)/.test(genre)) {  // folk atlántico: acústico modal, NADA de synth
      // Sin este bloque, celtic caía al blueprint DEFAULT (tracks synth genéricos:
      // stab/pad/lead synth) → "la composición sonaba electrónica, no gaélica". Aquí
      // los tracks son ACÚSTICOS y sus id casan con GENRE_TRACK_INSTRUMENTS.celtic:
      // lead→violin (fiddle), flute→flute (txistu/whistle), strings→cello (bordón),
      // pad→accordion (trikitixa). Sin "chords" (duplicaba accordion y embarraba).
      return [
        { id: "lead", name: "Fiddle", type: "guitar" },
        { id: "flute", name: "Txistu/Whistle", type: "flute" },
        { id: "strings", name: "Cello Drone", type: "guitar" },
        { id: "pad", name: "Accordion", type: "keys" }
      ];
    }
    if (/gypsyswing/.test(genre)) {
      return [
        { id: "lead", name: "Violin Lead", type: "guitar" },
        { id: "guitar_rhythm", name: "La Pompe Guitar", type: "guitar" },
        { id: "pad", name: "Accordion", type: "keys" },
        { id: "strings", name: "Second Violin", type: "guitar" },
        // brass→trumpet (censo 2026-08-25): declarada sin pista; la trompeta del hot
        // club (trompeta de swing sobre el quinteto manouche) — el gobernador por sección la dosifica.
        { id: "brass", name: "Trumpet", type: "brass" },
      ];
    }
    if (/\bbalkanbeats\b/.test(genre)) {
      // BALKANBEATS (2026-09-03): caía al DEFAULT synth. Fanfarria sobre break: solista de
      // la cara, trompeta de sección, acordeón al ritmo, trompa de colchón y cuerda.
      return [
        { id: "lead", name: "Solista", type: "flute" },
        { id: "brass", name: "Trompeta", type: "brass" },
        { id: "chords", name: "Acordeón", type: "keys" },
        { id: "pad", name: "Trompa", type: "brass" },
        { id: "strings", name: "Cuerda", type: "guitar" }
      ];
    }
    // ASIA 🏯 (2026-11-09, virtual sobre world): un conjunto de cámara o de fiesta, no una banda con colchón. El
    // solista y la SEGUNDA VOZ que dice la tonada a su manera (la heterofonía de sankyoku, sizhu y gamelan). Los gongs y
    // los bloques no son pista: los dispara AsiaIdioma desde el secuenciador. Los colchones de world no son de allí.
    if (/\bworld\b/.test(genre) && window.state && window.state.autoComposerAsiaMode === true) {
      return [
        { id: "lead", name: "Solista", type: "flute" },
        { id: "instrument", name: "Segunda voz", type: "guitar" }
      ];
    }
    if (/\bworld\b/.test(genre)) {
      // WORLD (2026-08-25, censo): caía al DEFAULT (lead/pad/chords/strings) — su
      // brass=trumpet declarado no sonaba nunca y `strings` doblaba al pad (el batido
      // "fantasmal" ya documentado en el mapa). ids casan con el mapa: kalimba lead,
      // harmonium pad (drone de fuelle), accordion chords, trumpet brass.
      // REHECHO 2026-09-03: el solista lo pone la cara (panflute/kalimba/marimba/dantranh/
      // ukulele, todos en el pool); fuera la trompeta, que no era de ninguna geografía.
      return [
        { id: "lead", name: "Solista", type: "guitar" },
        { id: "pad", name: "Harmonium", type: "keys" },
        { id: "chords", name: "Accordion", type: "keys" }
      ];
    }
    if (/acustico/.test(genre)) {
      // TRES VOCES Y AIRE. El error clásico aquí sería montar una banda: en una canción de
      // autor el peso lo llevan la guitarra que canta y la que acompaña; la flauta CONTESTA
      // (no acompaña de continuo) y las cuerdas solo asoman. ids casados con
      // GENRE_TRACK_INSTRUMENTS.acustico. El contrabajo va por el track universal `bass`.
      return [
        { id: "lead", name: "Guitarra que canta", type: "guitar" },
        { id: "guitar_rhythm", name: "Guitarra que acompaña", type: "guitar" },
        { id: "instrument", name: "Flauta que responde", type: "flute" },
        { id: "strings", name: "Cuerdas discretas", type: "guitar" },
      ];
    }
    if (/flamenco/.test(genre)) {
      // Banda flamenca ACÚSTICA (sin bloque propio caía al DEFAULT synth = "suena electrónico").
      // ids casan con GENRE_TRACK_INSTRUMENTS.flamenco: lead/guitar_rhythm→guitar-spanish; perc=cajón/palmas.
      // SIN TERCERA GUITARRA (2026-07-29). Este bloque creaba un track `strings` llamado
      // "Falseta", pero GENRE_TRACK_INSTRUMENTS.flamenco declara `strings: null` con el
      // motivo escrito: "sin 3ª guitarra/cuerdas que emborrone". Las dos tablas se
      // contradecían y ganaba lo peor de cada una: el track SE CREABA y, como el mapa
      // devuelve null —que significa "usa tu fallback", no "silencio"—, sonaba con el banco
      // que hubiera heredado. Medido en una traza real: lead con guitar-spanish, rasgueo con
      // guitar-flamenca y `strings` con guitar-spanish otra vez = TRES guitarras, justo lo
      // que el mapa quería evitar, y el usuario lo oyó como "las guitarras no hablan bien
      // entre ellas".
      // Musicalmente el mapa tiene razón: en un cuadro flamenco la FALSETA no es una tercera
      // guitarra, es lo que toca la misma guitarra cuando deja el rasgueo — y eso ya lo hace
      // el lead (FlamencoFalsetaGenerator). Quedan las dos voces reales: falseta y rasgueo.
      const cuadro = [
        { id: "lead", name: "Guitarra Flamenca", type: "guitar" },
        { id: "guitar_rhythm", name: "Rasgueo", type: "guitar" },
      ];
      // EL INVITADO DE LOS PALOS FESTIVOS (2026-09-15, paleta por cara). Los once palos
      // sonaban con la misma formación, así que entre dos flamencos solo cambiaba el tempo.
      // El cuadro de arriba se queda DESNUDO donde debe —en el jondo la guitarra va sola, y
      // ese es justo el sitio donde la decisión de 2026-07-29 es más acertada— y los palos
      // festivos suman UNA voz, que es lo que llevan en disco desde el flamenco de los 70: la flauta
      // de jazz en los tangos, el piano en la rumba, el violín en
      // las alegrías. Una sola: dos ya serían otra cosa, y la 3ª guitarra sigue prohibida.
      //
      // La pista existe si y SOLO si la cara le pone banco (`bancos: { instrument: … }`). Ese
      // acoplamiento es deliberado y evita repetir el bug de 07-29 documentado arriba: crear
      // el track y dejar que el mapa devuelva null —que significa "usa tu fallback", no
      // "silencio"— es como salieron TRES guitarras sonando. Sin banco declarado no hay pista.
      // El invitado va en la pista que le corresponde POR FAMILIA (keys/flute/strings), no en
      // `instrument`: ese id está excluido a propósito de la poda inter-blueprint de
      // ensure-composer-tracks ("es un DISPOSITIVO del núcleo, no una capa de género"), así que
      // sobrevivía al cambio de palo — medido: una siguiriya sonando con el piano del tanguillo
      // anterior, o sea un jondo con la formación de un festivo. keys/flute/strings SÍ están en
      // KNOWN_BLUEPRINT_TRACKS, así que al pasar a un palo hondo la pista se poda sola.
      // DOS SLOTS DE INVITADO, cada uno con su escritor: `flute` es la VOZ CANTABILE (flauta,
      // violín, sax, clarinete — el slot escribe frase melódica monofónica, da igual el timbre)
      // y `keys` es EL PIANO de cuadro, que desde 2026-09-15 tiene idioma propio en el enrutador
      // (generarPianoFlamenco); antes se creaba con CERO notas y por eso el piano no podía entrar.
      // Ninguno va en `instrument`: ese id está excluido a propósito de la poda de
      // ensure-composer-tracks ("es un DISPOSITIVO del núcleo"), así que sobrevivía al cambio de
      // palo — medido: una siguiriya sonando con el piano del tanguillo anterior. keys y flute
      // SÍ están en KNOWN_BLUEPRINT_TRACKS, así que al pasar a un palo hondo se podan solas.
      // Sin knob propio a propósito (plan antifrágil: nada de globals sueltos nuevos): quien manda
      // es la receta del palo, así que para dejar el cuadro desnudo se le quitan los `bancos` a la
      // cara — que es además como se prueba el A/B, con forceSongRecipe.
      const caraFlamenca = (window.state || {}).autoComposerSongRecipe || {};
      const bancosDeLaCara = caraFlamenca.bancos || {};
      if (bancosDeLaCara.flute) cuadro.push({ id: "flute", name: "Voz invitada", type: "flute" });
      if (bancosDeLaCara.keys) cuadro.push({ id: "keys", name: "Piano flamenco", type: "keys" });
      if (bancosDeLaCara.strings) cuadro.push({ id: "strings", name: "Cuerda invitada", type: "strings" });
      return cuadro;
    }
    if (/asiandub/.test(genre)) {
      // DUB ÍNDICO (07-23, "suena loco, desordenado, sin oírse entre pistas"): compartía el
      // blueprint de BALKAN (banda gitana de 5 tracks = 3 melodías descoordinadas sobre el dub).
      // El dub es ESPACIOSO y meditativo: UNA voz (oud) sobre un DRONE (bordón índico) y una
      // atmósfera dub, con hueco para el eco. Sin 2ª flauta ni acordeón rítmico que competían.
      // ids casan con GENRE_TRACK_INSTRUMENTS.asiandub (lead→oud, strings→strings-ensemble drone,
      // pad→darkpad). El bass dub + drums van por foundation.
      // …Y LA MARCHA QUE LE FALTABA (2026-08-05, oído: "asiandub suena súper feo, pobre y
      // sin marcha"). Tres colchones sostenidos y ninguna voz marcando el contratiempo: el
      // espacio estaba, el PULSO no. Se añade `chords` para el SKANK — la raíz jamaicana
      // del asian dub, que este género era el único de la familia dub en no tener. Sigue
      // siendo espacioso: cuatro pistas, no las cinco melodías descoordinadas de 07-23.
      return [
        { id: "lead", name: "Sitar", type: "guitar" },       // el banco ya es sitar desde 07-28
        { id: "strings", name: "Drone", type: "guitar" },
        { id: "pad", name: "Dub Pad", type: "keys" },
        { id: "chords", name: "Skank Dub", type: "keys" },
      ];
    }
    if (genre === "balkan") {
      // Balcánica acústica: si entran clarinete, flauta, cuerdas, trompa,
      // trompeta y acordeón como capas continuas, el resultado no es fanfarria:
      // son varias melodías pisándose y se percibe desafinado. Dejamos una
      // formación clara: clarinete líder, trompeta de respuesta y acordeón/tuba.
      // …PERO la 4ª voz existía igual (2026-08-03, mismo caso que ska): el arreglo crea
      // `instrument` por su cuenta y suena —medido, 116 disparos— sin que este blueprint
      // ni el mapa la declarasen, así que cogía del pool… donde hay ACORDEÓN, y `chords`
      // ya es acordeón. O sea que la "formación de tres" nunca se cumplió y encima
      // reabría por otra puerta el choque de dos acordeones diagnosticado el 07-29.
      // Declararla no añade una capa: NOMBRA la que ya sonaba, y así se le puede dar el
      // VIOLÍN (la otra voz cantable de una banda balcánica, que se turna el solo con el
      // clarinete y no duplica a nadie) y el plan de secciones puede callarla cuando toque.
      return [
        { id: "lead", name: "Clarinete", type: "flute" },
        { id: "brass", name: "Trompeta", type: "brass" },
        { id: "chords", name: "Acordeón", type: "keys" },
        { id: "instrument", name: "Violín", type: "strings" }
      ];
    }
    if (/\bfusion\b/.test(genre)) {
      // FUSIÓN: banda electro-funk — instrumentos reales + kit 909 por DRUM_PRESET (el
      // mismo patrón que balkanbeats/asiandub). ids casados con GENRE_TRACK_INSTRUMENTS
      // .fusion; sin bass_synth: el peso electrónico lo ponen el kit y el sidechain, y un
      // sub bajo el bass-electric serían dos graves (la lección de "el grave petardea").
      return [
        // ADELGAZADO 2026-09-02 ("fusión me chirría"): siete voces melódicas peleaban por
        // tres plazas del gobernador (medido: guitar_rhythm 155 negaciones, keys 112, arp
        // 78 en 20 s) y ninguna duraba lo bastante para reconocerse. Las referencias
        // (big beat, French electro, rave de festival) son batería+bajo, UN riff obsesivo y
        // UNA voz de color. Fuera guitar_rhythm y chords: el comping es el clavinet (keys)
        // y la voz de color es brass (rota por cara: metal real o metal de máquina).
        { id: "lead", name: "Solista", type: "brass" },
        { id: "brass", name: "Metales", type: "brass" },
        { id: "keys", name: "Clavi", type: "keys" },
        // CHORDS VUELVE (2026-09-02 tarde, "le falta armonía"): sin él y con keys en pluck
        // en las caras de máquina, nada SOSTENÍA el acorde. En máquina suena dark-chord
        // (acorde oscuro con cola, ver el mapa); en banda, Rhodes.
        { id: "chords", name: "Acorde", type: "keys" },
        { id: "pad", name: "Pad", type: "synth" },
        // El ARP (2026-08-25, oído: "no se notan demasiado las influencias electrónicas"):
        // la capa electrónica por excelencia — el rave melódico ES un arpegio. Sin él, la mitad
        // synth del género eran solo el kit y un pad.
        { id: "arp", name: "Arp", type: "synth" },
        // El STAB (2026-08-26, préstamo de house): el acorde picado que empuja la pista
        // en las caras rave/sintenocturno/darkpop; en el resto el escritor lo deja callar.
        { id: "synth_stab", name: "Stab", type: "synth" },
        // PERC electrónica (2026-08-27, "percusión acompañada de más electro"): el clang
        // metálico de industrial como capa de lift/clímax — misma cadena de 5 eslabones
        // que industrial/orchestral (ver validate:cadena-de-la-pista-perc).
        { id: "perc", name: "Perc", type: "percussion" },
        // LA PISTA DE LA BASE (2026-10-19, fusion-material-de-la-base.js): la campana fúnebre de dark o la cama
        // de synthwave, con el escritor de ese género. Solo suena en las caras cuya base la tiene (la `banda` de
        // la cara la añade); en las demás calla toda la canción.
        { id: "strings", name: "De la base", type: "synth" }
      ];
    }
    if (/(balkanbeats|asiandub)/.test(genre)) {  // banda gitana/índica (balkanbeats/asiandub): instrumentos reales + drums electrónicos por DRUM_PRESET
      // Mismo motivo que celtic: sin este bloque caía al DEFAULT synth → "sonaba electrónico,
      // no a banda balcánica". Los id casan con GENRE_TRACK_INSTRUMENTS.balkan:
      // lead→clarinet, flute→transverse-flute, strings→violin, pad→accordion (oom-pah).
      // BRASS (2026-07-29): faltaba, y es LA voz de la fanfarria balcánica. `balkanbeats`
      // declaraba `brass: "trumpet"` en GENRE_TRACK_INSTRUMENTS desde hacía tiempo, pero
      // como el blueprint no creaba el track, esa trompeta NO SONÓ NUNCA. Una banda de
      // los Balcanes sin metales no puede sonar a banda de los Balcanes por muchos
      // clarinetes que tenga — parte de "balcánica nunca ha sonado bien" viene de aquí.
      // Con trompeta arriba, trompa en el relleno (pad) y tuba en el bajo queda una
      // sección de metal de verdad.
      //
      // `pad` y `chords` eran AMBOS acordeón ("Acordeón" y "Acordeón ritmo"): dos capas
      // del mismo timbre que se cancelaban por fase ("suenan a destiempo, fantasmal") y
      // el de pad sostenía una o dos notas ("el acordeonista no sabe tocar más de dos
      // notas"). El acordeón se queda con el ritmo; el colchón lo hace la trompa.
      return [
        { id: "lead", name: "Clarinete", type: "flute" },
        { id: "flute", name: "Flauta", type: "flute" },
        { id: "strings", name: "Violín", type: "guitar" },
        { id: "brass", name: "Trompetas", type: "brass" },
        { id: "pad", name: "Trompa", type: "brass" },
        { id: "chords", name: "Acordeón", type: "keys" }
      ];
    }
    if (/\braggamuffin\b/.test(genre)) {
      // RAGGAMUFFIN: el contrato de identidad pide bass(sub protagonista) + keys(órgano) +
      // chords(skank de órgano, sobre el que actúa SkankPattern) + melody(hook corto insistente
      // tipo toasting). Antes caía al bloque reggae/ska (keys/guitar_rhythm/brass/organ) → sin
      // bass/chords/melody del riddim dancehall digital (contrato incompleto en eval:richness).
      // ids casan con GENRE_TRACK_INSTRUMENTS.raggamuffin (bass→bass-electric, keys/chords→organ, melody→lead).
      return [
        { id: "bass", name: "Sub Riddim", type: "synth" },
        { id: "keys", name: "Bubble Organ", type: "keys" },
        { id: "chords", name: "Skank Organ", type: "keys" },
        { id: "melody", name: "Hook", type: "synth" },
        // MÁS CUERPO (2026-09-03, oído: "muy mejorable… más cuerpo, más raggamuffin, más
        // dub"): el blueprint eran cuatro pistas y el reggae (96 de excelencia) lleva
        // siete. Entran la guitarra de skank (el chop seco que el mapa ya declaraba sin
        // pista) y un pad de dub que sostiene el riddim debajo del órgano.
        { id: "guitar_rhythm", name: "Skank Guitar", type: "guitar" },
        { id: "pad", name: "Dub Pad", type: "synth" }
      ];
    }
    if (/\b(reggae|ska)\b/.test(genre)) {  // \b: que "reggaeton" NO caiga aquí (va al bloque urbano)
      // SIN 4ª capa "organ" (oído 07-20 "cada instrumento con su volumen y su ritmo"):
      // era una pista HUÉRFANA por partida doble — ningún generador la reconocía
      // (trackLower 'organ' no matchea lead/keys/rhythm/secundarias → caía a la frase
      // mínima anti-silencio = ritmo aleatorio propio) y no está en ROLE_TO_TRACK_ID
      // (section-orchestration) → volumen sin gobernar. El bubble de verdad, cuando se
      // quiera, necesita su escritor idiomático (offbeat ligado al skank) + rol de
      // volumen; hasta entonces resta conjunto en vez de sumar relleno.
      // 2026-08-24: ese escritor YA EXISTE (generarBubbleOrgan en refresh-managed,
      // knob BUBBLE_ORGAN) y el nivel va por channelVols del tono del género — se
      // re-añade la pista con las dos patas que el 07-20 pedía.
      return [
        { id: "organ", name: "Bubble Organ", type: "keys" },
        { id: "keys", name: "Keys", type: "keys" },
        { id: "guitar_rhythm", name: "Skank Guitar", type: "guitar" },
        { id: "brass", name: "Brass", type: "brass" },
        // (Solo reggae: el ska ya tiene su cuerpo en los metales y el skank; sin esto el guardián
        // de blueprint↔mapa pedía declarar chords en ska.)
        ...(/\breggae\b/.test(genre) ? [
        // CUERPO (2026-09-07, oído: "al reggae le faltan guitarras o algo que le dé cuerpo;
        // suenan notas sueltas y el bajo solo mucho rato; el reggae roots no suena así de pobre", parafraseado).
        // Skank y bubble son golpes de un paso: a 70 BPM, entre golpe y golpe hay silencio. Lo
        // que sostiene una banda de reggae es un colchón de Hammond (acordes largos) y una
        // guitarra solista que CONTESTA con licks entre las frases. Dos pistas nuevas, con
        // rol en la estructura de banda y fila en el plan de capas.
        { id: "chords", name: "Colchón Hammond", type: "keys" },
        { id: "guitar_lead", name: "Guitarra solista", type: "guitar" },
        ] : [])
      ];
    }
    // Electronicos: mas capas melodicas para que el arrangement no suene vacio.
    // Antes techno/hardtechno solo tenia 2 tracks (synth_stab, perc) — una vez
    // seleccionado 1-2 por el max=3, solo sonaba 1 voz melodica.
    if (/(industrial)/.test(genre)) {
      // OJO: NO meter un track "drone" melódico aquí — el industrial-drone (saw+square
      // sostenido) tocando la melodía sonaba a ACORDEÓN. La cama oscura/densa la dan las
      // capas de TEXTURA reales (industrial-rumble-bed = samples + industrial-texture =
      // hum de máquina), que son drones de verdad (no melódicos).
      return [
        { id: "bass_synth", name: "Bass Grinder", type: "synth" },
        { id: "synth_stab", name: "Metal Stab", type: "synth" },
        { id: "perc", name: "Metal Perc", type: "percussion" },
        { id: "bass_mid", name: "Bass Mid", type: "synth" }   // definición sobre el infernalbass
      ];
    }
    if (/(hardcore)/.test(genre)) {
      // HARDCORE (07-30): compartía blueprint con gabber, y eso le quitaba lo único que de
      // verdad lo separa. El happy hardcore de los 90 es TRANCE ACELERADO: su firma son el
      // riff cantable y los stabs de piano, no el muro. Por eso lleva `lead` — el track que
      // gabber NO tiene a propósito. Sin él, el mapa declaraba `hardcore.lead` desde hacía
      // meses y no sonaba nunca (estaba en el baseline de declared-vs-blueprint).
      return [
        { id: "bass_synth", name: "Rumble Bass", type: "synth" },
        { id: "lead", name: "Hoover Riff", type: "synth" },
        { id: "synth_stab", name: "Piano Stab", type: "synth" },
        { id: "perc", name: "Metal Hit", type: "percussion" }
      ];
    }
    if (/(gabber)/.test(genre)) {
      // Gabber = bajo rugiente + stab duro + GOLPES metálicos, y SIN track melódico: el
      // gabber de Rotterdam es un bombo distorsionado que hace de ritmo. (La cama oscura la
      // dan las capas de textura reales, no un drone melódico que sonaría a acordeón.)
      return [
        { id: "bass_synth", name: "Rumble Bass", type: "synth" },
        { id: "synth_stab", name: "Hard Stab", type: "synth" },
        { id: "perc", name: "Metal Hit", type: "percussion" },
        { id: "texture", name: "Textura", type: "synth" }   // cama de fábrica: cuerpo sin melodía
      ];
    }
    if (/(hardtechno)/.test(genre)) {
      // SIN track melódico (ni stab ni arp): en hardtechno cualquier pista melódica se
      // llenaba de una melodía protagonista que PISABA todo y le quitaba seriedad. El
      // hardtechno vive del KICK + BASS + GROOVE + TEXTURA (rumble + máquina industrial),
      // hipnótico y machacante, NO de una melodía. El bassline da el movimiento.
      // + textura (2026-08-16): hardtechno tenía DOS pistas y CERO capas armónicas. Su
      // regla —nada melódico arriba, que ya pisaba todo— se respeta entera: la cama no es
      // una voz, es un zumbido sostenido sin figura. Da cuerpo sin traerle la melodía que
      // este género rechaza por diseño.
      return [
        { id: "bass_synth", name: "Rumble Bass", type: "synth" },
        { id: "perc", name: "Metal Hit", type: "percussion" },
        { id: "texture", name: "Textura", type: "synth" }
      ];
    }
    if (/(techno)/.test(genre)) {
      // SIN track `lead`, y esta vez por criterio y no por descuido. El 08-15 se le creó uno
      // ("lead propio, más oscuro") y se retiró el mismo día tras escucharlo: el techno no
      // lleva solista. Lo que hay arriba es un MOTIVO —una figura de uno o dos compases que
      // vuelve idéntica y se transforma por filtro—, no una voz que canta y se desarrolla.
      // Ese papel ya lo cubre `instrument` con el electro-arp, que es un arpegiador y por
      // fin toca como tal (ver la ruta de techno en refresh-managed-clip-midi).
      // La lección de la tarde: se probaron CUATRO timbres de lead —supersaw, fm, distorted,
      // arpegio— y ninguno sonaba a techno, porque el problema nunca estuvo en el timbre.
      // Estaba en que había un solista cantando una línea con densidad de rock sobre una
      // armonía que cambiaba cada compás. Se arregló abajo: pedal armónico (technoPedal) y
      // perfil melódico propio (auto-composer-profiles). Si algún día vuelve a plantearse un
      // lead aquí, que sea DESPUÉS de juzgar los cimientos, no antes.
      // EL SUB QUE FALTABA (2026-08-16, oído: "en techno le pide más sonidos estilo bass
      // sub y menos darkpad o synth stab"). Y no había NINGUNA pista de bajo: todo el grave
      // salía del kick y su rumble. El contraste lo delata — hardtechno, industrial, gabber,
      // acid, dubstep, dnb y breakbeat SÍ crean `bass_synth`; techno se quedó fuera, y es
      // el único de la familia de club sin línea de bajo propia.
      // Va como `sub` (seno con cuerpo, sin armónicos que compitan): en techno el bajo
      // sostiene el grave ENTRE los golpes de bombo, no encima. Un reese o un infernalbass
      // aquí pelearían con el kick por el mismo sitio — eso es de los duros, no de esto.
      return [
        { id: "bass_synth", name: "Sub Bass", type: "synth" },
        // SEGUNDA CAPA DEL BAJO (2026-08-16, oído: "le falta cuerpo y consistencia, suena
        // más rudimentario que cualquier grupo o discoteca"). Un bajo de disco son DOS o
        // tres capas apiladas: el sub sostiene el fundamental (30-60 Hz) y esta vive en
        // 100-400 Hz dándole DEFINICIÓN TONAL — un seno grave solo retumba, no deja oír qué
        // nota toca. En un equipo grande eso se nota más, no menos. Tocan la MISMA figura
        // una octava aparte: no es otra voz, es el mismo bajo con cuerpo.
        { id: "bass_mid", name: "Bass Mid", type: "synth" },
        { id: "pad", name: "Pad", type: "synth" },
        { id: "perc", name: "Perc", type: "percussion" },
        { id: "chords", name: "Chord Stab", type: "keys" },   // 5ª capa: stab armónico hipnótico
        // EL GOLPE QUE NO TENÍA CLIPS (2026-11-04, el usuario: «sonidillos en techno… que no queden tapados»).
        // `instrument` es la voz de arriba de techno —el proceso de talea y color (proceso-de-techno.js) y el
        // golpe, gruñido o marimba que cada cara pone de protagonista en su planDeCapas—, pero no estaba en
        // esta lista, y la siembra aparta `instrument` en los géneros que no la declaran (filtro del 08-28 por
        // synthwave, ensure-arrangement-seed). Medido con el censo: 2 de 96 compases en industrial-push y 0 en
        // bunker, con la cara pidiéndola de protagonista en casi todas las secciones. No era nivel: no había clip.
        { id: "instrument", name: "Golpe", type: "synth" },
        // LA CAMA (2026-08-16, oído: "le falta cuerpo y consistencia"). Medido con
        // __presupuestoDeCuerpoDiag: techno tenía DOS capas armónicas contra las seis u ocho
        // de un tema de club. Y antes de añadir se comprobó qué existía ya — la percusión
        // secundaria (shaker de 16avos y rim) y la atmósfera YA estaban, así que no se
        // duplican; lo que faltaba era la textura sostenida.
        // No es una voz más: es un colchón de ruido y saw grave que NUNCA calla, el que
        // hace que entre golpe y golpe no haya un hueco vacío. Por eso va con
        // industrial-drone (sustain 0,85, noise 0,14, filtro cerrado a 560) y a un volumen
        // por debajo de todo: se nota cuando falta, no cuando está.
        { id: "texture", name: "Textura", type: "synth" }
      ];
    }
    if (/(minimal)/.test(genre)) {
      // CUERPO (2026-08-16). Medido con el inventario de capas: minimal tenía UNA capa
      // armónica (synth_stab) y un bajo de una sola voz — tres pistas para sostener un tema
      // entero. Recibe el mismo tratamiento que techno, que es su hermano directo: la capa
      // de medios del bajo (definición tonal sobre el sub) y la cama sostenida.
      // Su estética es la escasez, así que NO se le añade nada melódico: las dos capas
      // nuevas son fundamento y colchón, no voces que compitan con el stab.
      return [
        { id: "bass_synth", name: "Bass", type: "synth" },
        { id: "bass_mid", name: "Bass Mid", type: "synth" },
        { id: "synth_stab", name: "Stab", type: "synth" },
        { id: "perc", name: "Perc", type: "percussion" },
        { id: "texture", name: "Textura", type: "synth" }
      ];
    }
    if (/(acid)/.test(genre)) {
      return [
        { id: "bass_synth", name: "Acid Bass", type: "synth" },
        { id: "arp", name: "Acid Line", type: "synth" },
        { id: "synth_stab", name: "Stab", type: "synth" },
        { id: "pad", name: "Pad", type: "synth" }   // 4ª capa: pad de fondo
      ];
    }
    if (/(house|deephouse|techhouse)/.test(genre)) {
      return [
        { id: "pad", name: "Pad", type: "synth" },
        { id: "chords", name: "Chords", type: "keys" },
        { id: "synth_stab", name: "Stab", type: "synth" },
        { id: "lead", name: "Lead", type: "synth" },   // 4ª capa: melodía/topline, menos vacío
        // EL ARPEGIO DE HOUSE (2026-10-21, el usuario: «el house cara progressive no parece en absoluto
        // progressive»). Las once caras pedían `bancos.arp` y la pista no existía: el pluck a corcheas con aire
        // es media identidad del progressive y del melodic. La pista existe para la familia; solo ESCRIBE en
        // las caras que declaran `arpegio: true` (recetas), el resto la deja en reposo (refresh-managed-clip-midi).
        // Knob: window.HOUSE_ARPEGIO = false (sin pista, como antes).
        ...(window.HOUSE_ARPEGIO === false ? [] : [{ id: "arp", name: "Arp", type: "synth" }])
      ];
    }
    if (/\bedm\b/.test(genre)) {
      // EDM (2026-08-24, oído: "el bajo casi no se oye; el darkpad suena igual en todas"):
      // caía al blueprint DEFAULT (lead/pad/chords/strings) — un festival SIN capa de bajo
      // y con DOS colchones sostenidos (pad darkpad + strings=muro supersaw). Big-room real:
      // bajo sidechaineado + lead + UN colchón + arp que se mueve. ids casan con
      // GENRE_TRACK_INSTRUMENTS.edm (bass_synth→sub, arp→pluck).
      return [
        { id: "bass_synth", name: "Festival Bass", type: "synth" },
        { id: "lead", name: "Lead", type: "synth" },
        { id: "pad", name: "Pad", type: "synth" },
        { id: "arp", name: "Arp", type: "synth" }
      ];
    }
    // SYNTHWAVE SE SEPARA DE TRANCE (2026-08-31, oído: "noto synthwave más vacío y plano").
    // Compartía blueprint con trance/goa/psytrance —lead, pad, arp, synth_stab, perc— y no
    // tenía capa de CUERPO propia. Lo que le daba relleno era un `bass_mid` LEFTOVER de la
    // electrónica dura (el panel 🧪 llegó a mostrar `bass_mid×14` en synthwave), y al
    // alinear hoy las listas de supresión esa capa ajena dejó de sonar: el vacío que se oye
    // es esa muleta retirada, no una pérdida de material propio.
    //   La cura no es devolver la capa de otro género, es darle la suya: `texture`, la cama
    // sostenida sin melodía que YA usan gabber, industrial y compañía — y que en synthwave
    // es idiomática (el colchón analógico de fondo de los 80). Va con darkpad declarado en
    // el mapa: sin declarar cogería instrumento del POOL y quedaría fuera de su gobierno
    // armónico. No se le añade bass_synth: la base ya le da un `bass` y serían DOS graves.
    // FUERA EL STAB FANTASMA (2026-09-22). `synth_stab` se creaba aquí y el plan de capas lo
    // apaga en las SEIS secciones, así que no componía ni una nota —el veto del plan significa
    // "sin notas", no "fader a cero"— y `fiel: true` impide además que el presupuesto de cuerpo
    // o la curva de densidad lo rescaten. Una pista que se crea, ocupa canal y fader, y no suena
    // nunca: la misma mentira que en acid escondía un bug ("declararles instrumento era la
    // mentira"). Censadas las cuatro pistas del catálogo apagadas en todas sus secciones, las
    // otras tres (keys en metal, punk y grunge) sí son deliberadas; ésta no lo era: el plan
    // quería que el stab no sonase A LA VEZ que el arp, y como el arp corre en cinco de las seis
    // secciones, la intención acabó dejándolo mudo del todo.
    //   No se le inventa un hueco: el arreglo de synthwave viene del tema del coche fantástico
    // —cuatro voces— y está validado de oído en dos pasadas (09-08 y 09-09). Si algún día se
    // quiere un stab de verdad, el orden correcto es darle sección primero y luego la pista.
    //   Las filas `off` del plan se dejan como están: ya no hay pista que vetar, pero siguen
    // protegiendo de un leftover si se llega a synthwave desde un género que sí la trae.
    if (/^synthwave$/.test(genre)) {
      return [
        { id: "lead", name: "Lead", type: "synth" },
        { id: "pad", name: "Pad", type: "synth" },
        { id: "arp", name: "Arp", type: "synth" },
        { id: "texture", name: "Textura", type: "synth" },   // la cama analógica: cuerpo sin melodía
        { id: "perc", name: "Perc", type: "percussion" }
      ];
    }
    if (/(trance|goa|psytrance|synthwave)/.test(genre)) {
      return [
        { id: "lead", name: "Lead", type: "synth" },
        { id: "pad", name: "Pad", type: "synth" },
        { id: "arp", name: "Arp", type: "synth" },
        { id: "synth_stab", name: "Stab", type: "synth" },
        // PERC electrónica (2026-08-27, "percusión acompañada de más electro"): el clang
        // metálico de industrial como capa de lift/clímax — misma cadena de 5 eslabones
        // que industrial/orchestral (ver validate:cadena-de-la-pista-perc).
        { id: "perc", name: "Perc", type: "percussion" }
      ];
    }
    if (/\bjungle\b/.test(genre)) {
      // JUNGLE: el contrato pide bass(sub reggae a medio tiempo) + chords(skank dub, sobre el que
      // actúa SkankPattern) + pad(atmósfera de dnb atmosférico) + strings(colchón lush). Antes caía al bloque
      // dnb genérico (bass_synth/reese/lead/pad) → sin strings/bass/chords idiomáticos (contrato
      // incompleto en eval:richness) y sin track de acordes que el skank pudiera chopear. ids casan
      // con GENRE_TRACK_INSTRUMENTS.jungle (bass→bass-electric, chords→organ, pad→darkpad, strings→strings-ensemble).
      const pistasDelJungle = [
        { id: "bass", name: "Sub Reggae", type: "synth" },
        { id: "chords", name: "Skank Dub", type: "keys" },
        { id: "pad", name: "Atmos Pad", type: "synth" },
        { id: "strings", name: "Lush Strings", type: "synth" }
      ];
      // + EL SOLISTA, EL REESE Y LOS STABS (2026-10-08, «el jungle se me queda un poco pobre»: 3,5 voces y ninguna
      // cantaba). La CARA decide cuáles suenan (jungle-por-cara.js). Knob: window.JUNGLE_POR_CARA = false.
      if (window.JUNGLE_POR_CARA !== false) {
        pistasDelJungle.push({ id: "lead", name: "Solista", type: "synth" }, { id: "reese", name: "Reese", type: "synth" }, { id: "synth_stab", name: "Stabs", type: "synth" });
      }
      return pistasDelJungle;
    }
    if (/(drumandbass|dubstep|breakbeat)/.test(genre)) {
      return [
        { id: "bass_synth", name: "Bass Synth", type: "synth" },
        { id: "reese", name: "Reese", type: "synth" },
        { id: "lead", name: "Lead", type: "synth" },
        { id: "pad", name: "Atmos Pad", type: "synth" }   // 4ª capa: atmósfera, llena el fondo
      ];
    }
    if (/\breggaeton\b/.test(genre)) {
      // REGGAETON (2026-08-24, censo declara↔crea): reggaeton.lead=trumpet declarado y
      // sin pista — el dembow salía sin su trompeta. Bloque propio para no meterle
      // trompeta a trap/drill/hiphop (compartían blueprint urbano).
      return [
        { id: "melody", name: "Melody", type: "synth" },
        { id: "lead", name: "Trompeta", type: "brass" },
        { id: "chords", name: "Chords", type: "keys" },
        { id: "pad", name: "Pad", type: "synth" }
      ];
    }
    if (/(trap|drill|reggaeton|afrobeats|hiphop)/.test(genre)) {
      return [
        { id: "melody", name: "Melody", type: "synth" },
        { id: "chords", name: "Chords", type: "keys" },
        { id: "arp", name: "Arp", type: "synth" },
        { id: "pad", name: "Pad", type: "synth" }   // 4ª capa: pad de fondo
      ];
    }
    if (/(pop)/.test(genre)) {
      return [
        { id: "chords", name: "Chords", type: "keys" },
        { id: "lead", name: "Lead", type: "synth" },
        // GUITARRA RÍTMICA (2026-08-24, censo declara↔crea): pop.guitar_rhythm=
        // guitar-electric estaba declarado desde siempre y este blueprint no creaba la
        // pista — el pop de banda salía sin su guitarra. band-composer ya sabe escribirla
        // (pop está en AUTO_COMPOSER_REAL_BAND_GENRES).
        { id: "guitar_rhythm", name: "Rhythm Guitar", type: "guitar" },
        { id: "pad", name: "Pad", type: "synth" },
        { id: "strings", name: "Strings", type: "synth" }   // 4ª capa: cuerdas/relleno pop
      ];
    }
    if (/(palimpsesto)/.test(genre)) {
      // PALIMPSESTO: TRES voces y aire. `lead` = la voz que cita el corpus (el sorteo por
      // canción le pone campana/mazo/arpa); `pad` = el fondo de ataque lento contra el que
      // el ataque del lead se recorta; `bass_synth` = sub, peso sin opinión. `chords` NO
      // tiene track a propósito: un colchón armónico activo taparía la decadencia
      // (velocity/huecos) que distingue un motivo sano de uno olvidándose.
      return [
        { id: "lead", name: "Cita", type: "synth" },
        { id: "pad", name: "Fondo", type: "synth" },
        { id: "bass_synth", name: "Peso", type: "synth" }
      ];
    }
    if (/\bnewage\b/.test(genre)) {
      // NEWAGE (2026-09-03, dictamen: "suena a hilo musical… un piano con melodía de
      // verdad"): caía al blueprint DEFAULT. Piano a dos manos (piano-two-hands, estilo
      // balada) como voz principal, arpa de color, pad y cuerda.
      return [
        { id: "keys", name: "Piano", type: "keys" },
        { id: "lead", name: "Arpa", type: "keys" },
        { id: "pad", name: "Pad", type: "synth" },
        { id: "strings", name: "Cuerda", type: "synth" }
      ];
    }
    if (/\bchillout\b/.test(genre)) {
      // CHILLOUT (2026-09-03): compartía bloque con ambient/lofi y NO tenía solista —
      // el mapa declaraba lead fm-piano sin pista. Entra el lead; keys pasa a piano
      // eléctrico para el piano a dos manos (estilo balada).
      return [
        { id: "pad", name: "Pad", type: "synth" },
        { id: "keys", name: "Keys", type: "keys" },
        { id: "lead", name: "Lead", type: "keys" },
        { id: "arp", name: "Arp", type: "synth" },
        { id: "strings", name: "Strings", type: "synth" }
      ];
    }
    if (/(ambient|lofi|chillout)/.test(genre)) {
      return [
        { id: "pad", name: "Pad", type: "synth" },
        { id: "keys", name: "Keys", type: "keys" },
        { id: "arp", name: "Arp", type: "synth" },
        { id: "strings", name: "Strings", type: "synth" }   // 4ª capa: colchón de cuerda (más cuerpo, menos vacío)
      ];
    }
    if (/(country)/.test(genre)) {
      // COUNTRY: las cuatro voces que ya declaraba su fila de instrumentos — Telecaster de
      // solista, acústica de acero rasgueando, banjo y FIDDLE. El violín va en 'strings'
      // porque ahí es donde su fila lo puso, y es la voz que hace country al country.
      // Las pistas son las que su fila de instrumentos ya declaraba (lead: Telecaster ·
      // chords: acústica de acero · instrument: banjo · pad: Hammond · strings: fiddle).
      // Inventar `guitar_lead`/`guitar_rhythm` habría creado canales sin timbre declarado
      // y sin gobernador de volumen: pistas que componen y no suenan.
      return [
        { id: "lead", name: "Telecaster", type: "guitar" },
        { id: "chords", name: "Acústica", type: "guitar" },
        { id: "instrument", name: "Banjo", type: "guitar" },
        { id: "pad", name: "Órgano", type: "keys" },
        { id: "strings", name: "Fiddle", type: "synth" }
      ];
    }
    if (/(rnb)/.test(genre)) {
      // R&B: Rhodes haciendo el comping, cuerdas dulces de colchón y metales ocasionales.
      // Sin guitarras: el R&B moderno es teclado y voz.
      // LA VOZ QUE FALTABA (2026-10-19, PLAN-DIEZ F3.5): la estructura de rnb pide `lead` en estribillos y puente
      // y las caras declaran su solista (cp80, piano), pero aquí no se creaba la pista: el R&B sonaba sin nadie
      // que cantara, y el lector medía como melodía los acordes de las cuerdas (paso 2-11 %, MELODIA-PLANA).
      return [
        { id: "chords", name: "Piano eléctrico", type: "keys" },
        { id: "pad", name: "Pad", type: "keys" },
        { id: "strings", name: "Cuerdas", type: "synth" },
        { id: "brass", name: "Brass", type: "brass" },
        ...(window.VOZ_EN_GOSPEL_Y_RNB === false ? [] : [{ id: "lead", name: "Voz", type: "keys" }])
      ];
    }
    if (/(gospel)/.test(genre)) {
      // GOSPEL: la formación de una iglesia. Dos teclados de verdad —ÓRGANO Hammond y PIANO
      // de cola— porque ese diálogo es el género entero, no un adorno; metales para el shout
      // final; y coro (rol 'strings', el colchón vocal que responde al solista).
      // Sin guitarra rítmica: en el gospel el comping lo llevan las teclas.
      // Las pistas son EXACTAMENTE las que su fila de instrumentos ya declaraba desde el
      // barrido del 28-08 (lead: organ · chords: piano-acoustic · pad: organ · strings:
      // ensemble): crear otras habría dejado esas declaraciones sin canal y los clips sin
      // sonar, que es el fallo que caza `check:instruments`.
      return [
        { id: "chords", name: "Piano", type: "keys" },
        { id: "pad", name: "Órgano", type: "keys" },
        { id: "brass", name: "Brass", type: "brass" },
        { id: "strings", name: "Coro", type: "synth" },
        // El solista: el coro responde a alguien. Ver la nota de rnb (2026-10-19; knob VOZ_EN_GOSPEL_Y_RNB).
        ...(window.VOZ_EN_GOSPEL_Y_RNB === false ? [] : [{ id: "lead", name: "Solista", type: "brass" }])
      ];
    }
    if (/(soul)/.test(genre)) {
      // SOUL Motown/Philly: como jazz/funk PERO con CUERDA propia (el colchón de
      // violines es la seña del soul orquestado; pedido a oído: "falta desarrollar
      // más cuerda"). El rol 'strings' entra por sección (chorus/bridge).
      return [
        { id: "keys", name: "Keys", type: "keys" },
        { id: "guitar_lead", name: "Guitar", type: "guitar" },
        { id: "brass", name: "Brass", type: "brass" },
        { id: "strings", name: "Strings", type: "synth" },
        { id: "guitar_rhythm", name: "Comp Guitar", type: "guitar" }
      ];
    }
    if (/(jazz)/.test(genre)) {
      return [
        { id: "keys", name: "Keys", type: "keys" },
        { id: "guitar_lead", name: "Solo Horn", type: "brass" },
        // LA SEGUNDA TROMPA DEL COMBO (2026-08-10). El mapa de instrumentos declaraba `brass`
        // para jazz y aquí no se creaba la pista, así que el canal NO EXISTÍA: se componían
        // clips que nadie podía sonar (el guardián check:instruments lo canta como
        // "instrumento declarado para un track que NO EXISTE"). `guitar_lead` es el Solo Horn
        // —el saxo— y esta es la trompeta que expone el tema con él, como en el hard bop; la
        // estructura de band-composer solo la llama en el tema, no en los solos.
        { id: "brass", name: "Trumpet", type: "brass" },
        { id: "guitar_rhythm", name: "Comp Guitar", type: "guitar" }
      ];
    }
    if (/\bfunk\b/.test(genre)) {
      // FUNK (2026-08-24, censo declara↔crea: funk.lead=rhodes y funk.pad=organ eran
      // los dos huecos más flagrantes — el género sonaba "a ensayo" sin su solista ni
      // su colchón). ids casados con GENRE_TRACK_INSTRUMENTS.funk: lead→rhodes (la
      // melodía), keys→clavinet (el del soul-funk), pad→organ (el colchón de humo),
      // brass→trumpet (stabs), guitar_rhythm→chank. El gobernador de capas elige
      // subconjunto por sección, como en el resto.
      return [
        { id: "lead", name: "Piano eléctrico solista", type: "keys" },
        { id: "keys", name: "Clavi", type: "keys" },
        { id: "guitar_rhythm", name: "Chank Guitar", type: "guitar" },
        { id: "brass", name: "Brass Stabs", type: "brass" },
        { id: "pad", name: "Organ Pad", type: "keys" },
        { id: "guitar_lead", name: "Guitar", type: "guitar" }
      ];
    }
    if (/(blues|funk)/.test(genre)) {
      return [
        { id: "keys", name: "Keys", type: "keys" },
        // pad→organ (censo 2026-08-25): el Hammond de blues declarado sin pista.
        { id: "pad", name: "Organ Pad", type: "keys" },
        { id: "guitar_lead", name: "Guitar", type: "guitar" },
        { id: "brass", name: "Brass", type: "brass" },
        { id: "guitar_rhythm", name: "Comp Guitar", type: "guitar" }   // 4ª capa: guitarra de acompañamiento (comping/chank)
      ];
    }
    if (/(latin|salsa|bossa)/.test(genre)) {
      return [
        // SOLISTA: COMBO_LEAD_GENRES (refresh-managed-clip-midi) decreta que en
        // salsa/latin/bossanova solo guitar_lead solea — pero este blueprint no lo
        // creaba → NINGUNA pista recibía la melodía desarrollada (keys=montuno,
        // brass=clipNotes clonado). El mapa ya le asigna trompeta (salsa/latin) o
        // sax (bossanova), con plegado de registro bank-aware ya existente.
        { id: "guitar_lead", name: "Solista", type: "brass" },
        { id: "keys", name: "Piano", type: "keys" },
        { id: "brass", name: "Brass", type: "brass" },
        { id: "perc", name: "Percussion", type: "percussion" },
        // CUERDA de charanga (violines, pedido a oído "más cuerda en salsa"):
        // entra por sección (chorus/bridge) vía SONG_STRUCTURES, no siempre.
        { id: "strings", name: "Strings", type: "synth" },
        { id: "guitar_rhythm", name: "Tres/Nylon", type: "guitar" }   // guitarra/tres de acompañamiento
      ];
    }
    if (/\bcinematic\b/.test(genre)) {
      // CINEMATIC (2026-08-25, censo DEFAULT): declara keys=piano/brass/winds y caía al
      // blueprint synth. Bloque propio (no comparte el orquestal) porque ADEMÁS declara
      // `pad` (colchón épico de trailer), que classical/orchestral no quieren.
      return [
        { id: "lead", name: "Solista", type: "guitar" },
        { id: "strings", name: "Cuerdas", type: "guitar" },
        { id: "winds", name: "Viento", type: "flute" },
        { id: "brass", name: "Metales", type: "brass" },
        { id: "keys", name: "Piano", type: "keys" },
        { id: "pad", name: "Pad épico", type: "synth" },
        // TIMBALES (2026-09-02, dictamen: "percusión 14 — el golpe de tráiler no existe"):
        // la misma cadena que orchestral (perc=timpani, entra solo en lift/clímax por el
        // arco de sección). Sin pista, el banco declarado no sonaba nunca.
        { id: "perc", name: "Timbales", type: "percussion" }
      ];
    }
    if (/(classical|orchestral)/.test(genre)) {
      // ORQUESTA REAL: cuerda + VIENTO + piano. Antes classical caía al default (lead/pad/
      // chords/strings TODO synth + batería de rock) → "no sonaba a clásica, faltaba viento".
      // El instrumento concreto lo asigna genre-track-instrument-map (lead rota violin/cello/
      // flauta/trompeta; strings=cello; winds=clarinet; keys=piano). type "guitar"/"flute"
      // rutea a SAMPLE real (como arabic), no a synth.
      // OJO: cinematic NO entra aquí — su perfil es dark-electrónico (_base electronic,
      // sidechain alto) y darle tracks de orquesta sin mapa de instrumentos le cambiaba
      // el carácter; se queda con el blueprint default synth.
      // BRASS (2026-07-29): el bloque se creó porque "faltaba el viento"… y se añadió solo
      // la MADERA. `GENRE_TRACK_INSTRUMENTS` declaraba `brass: "french-horn"` para los tres
      // géneros de orquesta, pero sin track en el blueprint esa trompa NO SONABA NUNCA: una
      // orquesta sinfónica sin metales. Mismo bug que dejó a la fanfarria balcánica sin
      // trompetas, encontrado con el mismo censo (mapa declara ↔ blueprint crea).
      const pistasDeOrquesta = [
        { id: "lead", name: "Solista", type: "guitar" },     // violín/flauta/trompeta (rota)
        { id: "strings", name: "Cuerdas", type: "guitar" },  // sección de cuerda (cello)
        { id: "winds", name: "Viento", type: "flute" },      // madera (clarinete/flauta)
        { id: "brass", name: "Metales", type: "brass" },     // trompa: el peso del tutti
        { id: "keys", name: "Piano", type: "keys" }
      ];
      // ÓRGANO (2026-08-23): el colchón SOSTENIDO que a la orquesta le faltaba. `pad` y
      // `chords` estaban declarados en el mapa desde siempre pero este blueprint no los
      // crea, así que el papel lo hacía la cuerda a la vez que su propia línea. Tercera
      // vez el mismo censo (mapa declara ↔ blueprint crea) tras la trompa de aquí mismo
      // y las trompetas de balkan. `organ` ya era id conocido en ensure-composer-tracks.
      //
      // …PERO NO EN LA CLÁSICA (2026-10-15). El usuario el 10-07: «se oye mucho el órgano y no
      // el piano». Medido en la caché del arnés (4 caras): el colchón del órgano dobla al menos
      // DOS alturas exactas de los bloques del piano en el 33-55 % de los compases, tenidas
      // encima de sus ataques — el piano suena y el órgano lo tapa con sus mismas notas. Y
      // ninguna de las siete caras lo pide: cámara (chelo y piano), minueto (clavecín),
      // pastoral (madera)… un órgano de tubos no es una formación de salón ni de la época
      // clásica. El colchón de la clásica ya lo hace la cuerda (dobles cuerdas tenidas) y la
      // armonía, el piano. Se queda en orchestral, donde el tutti sinfónico sí lo admite.
      // Knob: CLASICA_SIN_ORGANO = false lo devuelve.
      if (/orchestral/.test(genre) || window.CLASICA_SIN_ORGANO === false) {
        pistasDeOrquesta.push({ id: "organ", name: "Órgano", type: "keys" });
      }
      // TIMBALES (2026-08-26, medido): la percusión de orchestral era el KIT DE ROCK del
      // blueprint base (kick/snare/hihat/clap) — su centroide salió en 94 Hz, un bombo
      // apagado haciendo de percusión sinfónica. El banco `timpani` existía y estaba en la
      // paleta del género, pero sin pista `perc` no lo tocaba nadie: CUARTA vez el mismo
      // censo (mapa declara ↔ blueprint crea) tras la trompa, el órgano y las trompetas de
      // balkan. `perc` ya era id conocido en ensure-composer-tracks.
      //
      // Solo orchestral: classical lleva `busDrums: 0` y sus cinco canales de batería a
      // cero por decisión explícita ("es una orquesta: cuerda/viento/piano llevan el
      // ritmo") — meterle percusión aquí sería revertir esa decisión de tapadillo.
      if (/orchestral/.test(genre)) {
        pistasDeOrquesta.push({ id: "perc", name: "Timbales", type: "percussion" });
      }
      return pistasDeOrquesta;
    }
    // Default: producción completa
    const pistasPorDefecto = [
      { id: "lead", name: "Lead", type: "synth" },
      { id: "pad", name: "Pad", type: "synth" },
      { id: "chords", name: "Chords", type: "keys" },
      { id: "strings", name: "Strings", type: "synth" }   // 4ª capa: cuerdas de relleno
    ];
    // ÓRBITA PSICODÉLICA (2026-09-27): las caras con `arpPsy` suman el arpegio de goa (ver orbita-mode.js).
    if ((/^(ingravidez|orbita)$/.test(genre))
        && typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode()) {
      const recetaOrbita = typeof window.getActiveSongRecipe === "function" ? window.getActiveSongRecipe() : null;
      if (recetaOrbita && recetaOrbita.arpPsy) pistasPorDefecto.push({ id: "arp", name: "Arp Psicodélico", type: "synth" });
    }
    return pistasPorDefecto;
  }

  // La SEGUNDA VOZ del alma (capas-del-alma.js): la base gana una pista mientras el alma canta. Se envuelve
  // en la exportación (todos los llamantes pasan por el global) sin tocar la función de 800 líneas.
  window.getAutoDjComposerTrackBlueprints = function getAutoDjComposerTrackBlueprintsConSegundaVoz(genreKey = state.autoComposerGenre) {
    const pistasDelGenero = getAutoDjComposerTrackBlueprints(genreKey);
    const conLaSegundaVoz = window.CapasDelAlma ? window.CapasDelAlma.conSegundaVoz(pistasDelGenero, genreKey) : pistasDelGenero;
    // + LA GUITARRA METAL de techno, hardtechno e industrial (guitarra-metal-de-los-duros.js): calla fuera de su tramo.
    const conLaGuitarraMetal = window.GuitarraMetalDeLosDuros ? window.GuitarraMetalDeLosDuros.conPista(conLaSegundaVoz, genreKey) : conLaSegundaVoz;
    // + LA MÁQUINA DEL ALMA (maquina-del-alma.js): la secuencia del club cuando una banda se mezcla con él.
    const conLaMaquina = window.MaquinaDelAlma ? window.MaquinaDelAlma.conPista(conLaGuitarraMetal, genreKey) : conLaGuitarraMetal;
    // + LA BANDA DEL ALMA (banda-del-alma.js): el acompañamiento de la banda invitada cuando la base es de club.
    const conLaBanda = window.MaquinaDelAlma && window.MaquinaDelAlma.banda ? window.MaquinaDelAlma.banda.conPista(conLaMaquina, genreKey) : conLaMaquina;
    // + LA PISTA DEL SOLISTA de la jam (jam-session.js): la base sin sitio donde cante el invitado gana un `lead`.
    return window.JamSession ? window.JamSession.conPistaDelSolista(conLaBanda, genreKey) : conLaBanda;
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoDjComposerTrackBlueprints cargado');
})();
