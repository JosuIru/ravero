/**
 * ATMOSPHERE LAYER — Capa de ambiente/naturaleza (procedural, sin notas).
 *
 * Es una CAPA ADICIONAL por encima de la música, en su propio bus de bajo gain,
 * independiente del ritmo y la armonía. No es un instrumento: no tiene nota ni
 * sigue la escala. Suma "cuerpo de mundo" (viento, lluvia, fuego, mar, noche)
 * bajo géneros atmosféricos (ambient/chillout/newage/lofi/cinematic/dark).
 *
 * Elementales 100% PROCEDURALES (ruido filtrado en tiempo real): sin archivos,
 * sin licencia, bucle perfecto, peso ~0. Animales/ballenas (samples reales CC0)
 * se enchufan luego en los huecos `oneShotSamples` por género.
 *
 * RANGO DE INTENSIDAD: un único control 0..1 que modula a la vez nivel de bus,
 * apertura de filtro y densidad de eventos. Encima, el automatismo "sutil y
 * ocasional" mueve la intensidad DENTRO del rango del género según la energía de
 * la sección (break/intro → hacia el techo; drop → hacia el suelo).
 *
 * Control:
 *   window.ATMOSPHERE_ENABLED   = true|false        (on/off global, default true)
 *   window.ATMOSPHERE_INTENSITY = 0..1              (knob de usuario, default 0.6)
 *   window.AtmosphereLayer.setIntensity(x) / .enable() / .disable() / .setGenre(g)
 */
(function () {
  'use strict';

  // One-shots (samples reales CC0 de Freesound, en assets/atmosphere/). Suenan
  // ESPACIADOS y a bajo nivel ("ocasional"): animales + público (crowd).
  const ONESHOT_FILES = {
    'whale-song':      'assets/atmosphere/whale-song.mp3',
    'whale-low':       'assets/atmosphere/whale-low.mp3',
    // Ballenas jorobadas REALES de Glacier Bay (hidrófono del NPS, dominio
    // público — ver LICENSE-NPS.txt): llamadas graves de contacto ("moo"/"whup"),
    // RESPIRACIÓN de ballena (wheeze-blow: el arrullo respiratorio para sueño)
    // y madre-cría con foca de puerto al fondo. Normalizadas a la referencia
    // (mean −33 dB, picos domados ~−15).
    'whale-moo':       'assets/atmosphere/whale-moo.mp3',
    'whale-whup':      'assets/atmosphere/whale-whup.mp3',
    'whale-breath':    'assets/atmosphere/whale-breath.mp3',
    'whale-calf':      'assets/atmosphere/whale-calf.mp3',
    'whale-momcalf':   'assets/atmosphere/whale-momcalf.mp3',
    // SIETE VOCES GRAVES NUEVAS (2026-07-30, oído: "las ballenas molan y solo hay una").
    // Y era literal: de las seis anteriores, en sueño solo sobrevivían whale-low y
    // whale-breath, y breath es una respiración, no una voz → una única ballena cantando.
    // Archivo acústico de NOAA/PMEL (hidrófonos SOSUS, dominio público, LICENSE-NOAA.txt):
    // azul del Pacífico NE / occidental / sur, azul del Atlántico, rorcual común (pulsos),
    // aliblanco y la célebre llamada de 52 Hz. Todas son misticetos: infrasonidos que NOAA
    // publica acelerados ×10 y que aquí se han ralentizado hasta 115-180 Hz.
    // Por qué ese registro y no otro: medido, las siete tienen <0,3 % de su energía en la
    // banda de voz (300-3400 Hz) — el mismo perfil que whale-low (0,2 %), la que lleva
    // meses arrullando sin despertar a nadie, y el opuesto de whale-song (98 %), que fue
    // justo la que hubo que retirar por "sonar a hombre gritando".
    'whale-blue-pacific':  'assets/atmosphere/whale-blue-pacific.mp3',
    'whale-blue-west':     'assets/atmosphere/whale-blue-west.mp3',
    'whale-blue-south':    'assets/atmosphere/whale-blue-south.mp3',
    'whale-blue-atlantic': 'assets/atmosphere/whale-blue-atlantic.mp3',
    'whale-fin-pulse':     'assets/atmosphere/whale-fin-pulse.mp3',
    'whale-minke':         'assets/atmosphere/whale-minke.mp3',
    'whale-52hz':          'assets/atmosphere/whale-52hz.mp3',
    // Canto de jorobada REAL de Alaska (tiempo real, sin transportar): banda media, 24 %
    // en zona vocal → es un CANTO, no un arrullo. Va a los géneros despiertos, nunca a sueño.
    'whale-humpback-song': 'assets/atmosphere/whale-humpback-song.mp3',
    'loon-call':       'assets/atmosphere/loon-call.mp3',
    'nightingale':     'assets/atmosphere/nightingale.mp3',
    'owl-hoot':        'assets/atmosphere/owl-hoot.mp3',
    'wolf-distant':    'assets/atmosphere/wolf-distant.mp3',
    'wolf-howl':       'assets/atmosphere/wolf-howl.mp3',
    'thunder-distant': 'assets/atmosphere/thunder-distant.mp3',
    // crowd-cheer: RETIRADO de todos los géneros el 2026-09-05 (oído: "hay otros que son
    // cutres, como uno que sale gente aplaudiendo"). Un aplauso enlatado es justo el sonido
    // de feria que la dirección artística de este proyecto evita. Se deja el archivo
    // declarado —no estorba y está pagado— pero NINGÚN género lo pide ya.
    'crowd-cheer':     'assets/atmosphere/crowd-cheer.mp3',
    'crowd-walla':     'assets/atmosphere/crowd-walla.mp3',
    // Nuevos CC0 (Freesound) para ingravidez/cósmico: truenos variados, cuencos/gong
    // (carácter "otra dimensión"), coro etéreo, viento cósmico.
    'thunder-roll':    'assets/atmosphere/thunder-roll.mp3',
    'thunder-crack':   'assets/atmosphere/thunder-crack.mp3',
    'singing-bowl':    'assets/atmosphere/singing-bowl.mp3',
    'gong-deep':       'assets/atmosphere/gong-deep.mp3',
    'choir-ethereal':  'assets/atmosphere/choir-ethereal.mp3',
    'wind-cosmic':     'assets/atmosphere/wind-cosmic.mp3',
    // GRABACIONES REALES NASA (dominio público) — el ancla "de verdad" del espacio: lo que
    // el oído no se cree de un synth, sí de una sonda real. Ver assets/atmosphere/LICENSE-NASA.txt.
    'nasa-enceladus':  'assets/atmosphere/nasa-enceladus.mp3',        // Cassini @ Encélado (10s)
    'nasa-jupiter':    'assets/atmosphere/nasa-jupiter-lightning.mp3', // rayos en Júpiter, Voyager (8s)
    // PÁJAROS Y NATURALEZA (2026-11-04, petición: «busca también más sonidos de pájaros y
    // naturaleza para los géneros que lo admiten»). Había TRES pájaros (ruiseñor, colimbo,
    // búho) repartidos por quince géneros: celta, indio o nativo sonaban con el mismo ruiseñor.
    // 39 frases CC0 de Freesound (ID y autor de cada una en LICENSE-FREESOUND-CC0.txt), de 2 a
    // 10 s: la ventana de cada grabación donde más llamadas asoman sobre su fondo, con
    // pasaaltos para quitar viento y tráfico, y la media llevada a REFERENCIA_DB (−20).
    // Fuera tras medirlas: chicharras de Yucatán (centroide 14 kHz, un pitido), un carpintero
    // y una aldea con el 90 % y el 48 % de la energía en banda de voz (gente hablando).
    'blackbird': 'assets/atmosphere/blackbird.mp3', 'robin': 'assets/atmosphere/robin.mp3', 'wood-thrush': 'assets/atmosphere/wood-thrush.mp3',
    'dawn-chorus': 'assets/atmosphere/dawn-chorus.mp3', 'spring-birds': 'assets/atmosphere/spring-birds.mp3', 'cuckoo': 'assets/atmosphere/cuckoo.mp3',
    'skylark': 'assets/atmosphere/skylark.mp3', 'skylark-wind': 'assets/atmosphere/skylark-wind.mp3', 'curlew': 'assets/atmosphere/curlew.mp3',
    'seagulls': 'assets/atmosphere/seagulls.mp3', 'seagulls-beach': 'assets/atmosphere/seagulls-beach.mp3', 'raven': 'assets/atmosphere/raven.mp3',
    'crow': 'assets/atmosphere/crow.mp3', 'crows': 'assets/atmosphere/crows.mp3', 'eagle': 'assets/atmosphere/eagle.mp3',
    'buzzard': 'assets/atmosphere/buzzard.mp3', 'buzzards-wind': 'assets/atmosphere/buzzards-wind.mp3', 'sparrows': 'assets/atmosphere/sparrows.mp3',
    'dove': 'assets/atmosphere/dove.mp3', 'wren': 'assets/atmosphere/wren.mp3', 'nightjar': 'assets/atmosphere/nightjar.mp3',
    'jungle-birds': 'assets/atmosphere/jungle-birds.mp3', 'parrots': 'assets/atmosphere/parrots.mp3', 'cacique': 'assets/atmosphere/cacique.mp3',
    'koel': 'assets/atmosphere/koel.mp3', 'peacock': 'assets/atmosphere/peacock.mp3', 'peacock-2': 'assets/atmosphere/peacock-2.mp3',
    'bengal-birds': 'assets/atmosphere/bengal-birds.mp3', 'frogs': 'assets/atmosphere/frogs.mp3', 'frogs-crickets': 'assets/atmosphere/frogs-crickets.mp3',
    'toad': 'assets/atmosphere/toad.mp3', 'crickets': 'assets/atmosphere/crickets.mp3', 'brook': 'assets/atmosphere/brook.mp3',
    'stream': 'assets/atmosphere/stream.mp3', 'sheep-bells': 'assets/atmosphere/sheep-bells.mp3', 'cowbells': 'assets/atmosphere/cowbells.mp3',
    'goat-bells': 'assets/atmosphere/goat-bells.mp3', 'farm-hens': 'assets/atmosphere/farm-hens.mp3', 'coyotes': 'assets/atmosphere/coyotes.mp3',
  };

  // Texturas de loop por sample (camas continuas, no procedurales): vinilo, cinta,
  // ciudad. file + maxGain (nivel a intensidad 1; bajos para que sean textura).
  const LOOP_FILES = {
    vinyl: { url: 'assets/atmosphere/vinyl-crackle.mp3', maxGain: 0.50 },
    tape:  { url: 'assets/atmosphere/tape-hiss.mp3',      maxGain: 0.32 },
    city:  { url: 'assets/atmosphere/city-night.mp3',     maxGain: 0.45 },
    // Camas cósmicas REALES (NASA, dominio público): chirridos de whistler waves (52s) y las
    // emisiones de radio de Saturno (19s). Textura siderale auténtica de fondo en ingravidez.
    cosmicwaves: { url: 'assets/atmosphere/nasa-whistler.mp3',     maxGain: 0.40 },
    saturnradio: { url: 'assets/atmosphere/nasa-saturn-radio.mp3', maxGain: 0.34 },
  };

  // Géneros con ambiente: elementos (procedurales + loops) + [min,max] de intensidad
  // + one-shots. El resto de géneros → 0 (off).
  const GENRE_ATMOSPHERE = {
    // — Naturaleza —
    ambient:   { elements: ['wind', 'ocean'],          range: [0.22, 0.70], oneShots: ['whale-song', 'whale-humpback-song', 'whale-low', 'whale-blue-pacific', 'whale-fin-pulse', 'whale-breath', 'loon-call', 'blackbird', 'dawn-chorus', 'wood-thrush', 'brook'] },
    newage:    { elements: ['wind', 'ocean', 'night'], range: [0.20, 0.62], oneShots: ['whale-low', 'whale-moo', 'whale-blue-south', 'whale-momcalf', 'loon-call', 'nightingale', 'blackbird', 'robin', 'dawn-chorus', 'stream'] },
    ingravidez: { elements: ['cosmic', 'psychshimmer', 'choir', 'horns', 'shepard', 'deepspace', 'computer', 'radio', 'launch', 'cosmicwaves', 'saturnradio', 'ancestral', 'bagpipesolo', 'organ', 'wind', 'ocean', 'night', 'rain', 'thunder'], range: [0.16, 0.42], oneShots: ['thunder-distant', 'thunder-roll', 'thunder-crack', 'singing-bowl', 'gong-deep', 'choir-ethereal', 'wind-cosmic', 'nasa-enceladus', 'nasa-jupiter', 'whale-song', 'whale-low', 'whale-52hz', 'whale-blue-west', 'loon-call', 'nightingale', 'owl-hoot'] },
    // ÓRBITA: sideral, no laboratorio seco. La consola de nave habla dentro de un
    // vacío enorme: ondas NASA, radio de Saturno, pings de espacio profundo y shimmer
    // orbital. Menos naturaleza que ingravidez; más señal de nave perdida en cosmos.
    // El rango es moderado porque el pulso debe mandar; orbita-ritual-layer añade el
    // sonar y la computadora sincronizados por compás.
    // `launch` (2026-11-02, «teníamos sonidos de despegue muy guapos»): vivía solo en ingravidez, y sin él órbita nunca sonaba a motores.
    orbita: { elements: ['deepspace', 'cosmicwaves', 'saturnradio', 'psychshimmer', 'shepard', 'computer', 'radio', 'cosmic', 'launch'], range: [0.22, 0.50], oneShots: ['nasa-enceladus', 'nasa-jupiter', 'wind-cosmic'] },
    chillout:  { elements: ['ocean', 'rain', 'vinyl'], range: [0.16, 0.55], oneShots: ['loon-call', 'nightingale', 'blackbird', 'robin', 'seagulls-beach'] },
    lofi:      { elements: ['rain', 'vinyl', 'tape'],  range: [0.30, 0.60], oneShots: ['owl-hoot', 'nightingale', 'sparrows', 'blackbird'] },
    cinematic: { elements: ['wind', 'fire', 'rattlesnake'], range: [0.05, 0.80], oneShots: ['thunder-distant', 'wolf-distant', 'owl-hoot', 'raven', 'crows', 'eagle'] },
    // 12-13 («sigue sin parecerme terror, película de miedo»): rango 0,22-0,68 → 0,45-0,9 y más sucesos (trueno que parte, trueno que rueda, coyotes, gong, el silbido de radio).
    dark:      { elements: ['wind', 'rattlesnake'],    range: [0.45, 0.9], oneShots: ['wolf-distant', 'wolf-howl', 'thunder-distant', 'thunder-crack', 'thunder-roll', 'owl-hoot', 'raven', 'crow', 'crows', 'nightjar', 'coyotes', 'gong-deep', 'nasa-whistler'] },
    // Nativo americano: la gran llanura/cañón abierto — viento sostenido, fuego de
    // campamento, noche; lobos lejanos, búhos, trueno distante y pájaros.
    nativeamerican: { elements: ['wind', 'fire', 'night', 'rattlesnake'], range: [0.18, 0.58], oneShots: ['wolf-distant', 'wolf-howl', 'owl-hoot', 'thunder-distant', 'nightingale', 'eagle', 'buzzard', 'buzzards-wind', 'coyotes', 'raven', 'crow'] },
    // — SENTIDO DE LUGAR (2026-07-28) —
    // 51 de 67 géneros no tenían atmósfera, y entre ellos estaban justo los que viven
    // de un sitio concreto. El subsistema ya estaba bien hecho: solo le faltaba
    // material asignado. Todos entran con rango CONSERVADOR — la atmósfera aquí es
    // el aire de la sala, no un protagonista; en cuanto se nota, sobra.
    // Se aprovechan generadores YA construidos que no usaba ningún género
    // (distantbells, bowls, chimes, organ, ancestral, bagpipesolo).
    //
    // CELTA: costa atlántica — viento, mar y llovizna. El `bagpipesolo` estaba
    // construido y solo lo usaba ingravidez; aquí es donde pertenece.
    celtic:    { elements: ['wind', 'ocean', 'rain'],   range: [0.10, 0.38], oneShots: ['loon-call', 'owl-hoot', 'skylark', 'skylark-wind', 'curlew', 'seagulls', 'wren', 'stream', 'sheep-bells'] },
    // FLAMENCO: el tablao. Lo que rodea al cante no es naturaleza, es GENTE — de ahí `night`
    // y `fire` como colchón.
    // SIN MURMULLO DE PÚBLICO (2026-09-15, el usuario de oído: "sobra"). `crowd-walla` entraba
    // de one-shot esporádico —medido: 4 disparos en 3 min, con peso de género 1,6— y la idea
    // era el jaleo del tablao, pero 28 segundos de murmullo grabado por debajo de la falseta
    // no suenan a público de tablao: suenan a una grabación de gente. El jaleo de verdad ya lo
    // ponen las PALMAS, que son música y van a tiempo.
    // PÁJAROS DEL PATIO (11-04): gorriones y tórtola, lo que se oye de día en un patio andaluz;
    // naturaleza y no gente, así que no reabre lo del murmullo.
    flamenco:  { elements: ['night', 'fire'],           range: [0.08, 0.32], oneShots: ['sparrows', 'dove'] },
    // MEDIEVAL: piedra, fuego y campanas lejanas. `distantbells` y `organ` llevaban
    // construidos sin que ningún género los pidiera.
    medieval:  { elements: ['fire', 'night', 'organ', 'distantbells'], range: [0.10, 0.40], oneShots: ['cuckoo', 'raven', 'farm-hens', 'goat-bells', 'cowbells'] },
    // ÁRABE / ORIENTE MEDIO: desierto de noche — viento seco y grillos, nada más.
    arabic:        { elements: ['wind', 'night'],       range: [0.10, 0.36], oneShots: ['dove'] },
    // INDIO: `ancestral` (drone de raíz) con cuencos y gong — el aire del templo.
    indian:    { elements: ['ancestral', 'night', 'bowls'], range: [0.10, 0.36], oneShots: ['singing-bowl', 'gong-deep', 'koel', 'peacock', 'peacock-2', 'bengal-birds', 'frogs'] },
    // ACÚSTICO: sala pequeña de madera, de noche, con algo de lumbre — el aire de una
    // sesión folk en casa. Rango MUY discreto: si la atmósfera se oye como elemento,
    // sobra; solo debe quitar el vacío digital entre frases.
    acustico:  { elements: ['night', 'fire'],           range: [0.05, 0.20], oneShots: [] },
    // WORLD: paisaje genérico abierto, sin marcar región.
    world:     { elements: ['wind', 'night', 'fire'],   range: [0.08, 0.32], oneShots: ['nightingale', 'cuckoo', 'dove', 'frogs-crickets', 'spring-birds'] },

    // — Texturas de producción (vinilo/cinta/ciudad) —
    jazz:      { elements: ['vinyl'],                  range: [0.08, 0.30], oneShots: [] },
    soul:      { elements: ['vinyl'],                  range: [0.08, 0.28], oneShots: [] },
    hiphop:    { elements: ['vinyl', 'city'],          range: [0.12, 0.42], oneShots: [] },
    drill:     { elements: ['city'],                   range: [0.12, 0.42], oneShots: [] },
    // JUNGLE: el sabor "jungla + rave urbano" de los 90 — noche procedural + cama de ciudad
    // a bajo nivel (textura, no protagonista), con pájaros/búho (la "jungla") y multitud
    // ocasional en los drops (el rave). Aprovecha SFX reales ya presentes sin usar.
    // Oído 2026-08-25 ("le echo en falta pájaros y cosas así"): más selva y más presente —
    // entra la lluvia tropical, y los pájaros DUPLICADOS en el pool (el truco de las
    // ballenas de sueño: doble probabilidad) para que la jungla se oiga entre el break.
    jungle:    { elements: ['night', 'rain', 'city'],  range: [0.16, 0.44], oneShots: ['nightingale', 'nightingale', 'owl-hoot', 'owl-hoot', 'loon-call', 'jungle-birds', 'parrots', 'cacique', 'frogs-crickets', 'toad', 'crickets'] },
    // — Público (crowd) para el momento de drop/build (one-shots ocasionales) —
    edm:       { elements: [],                         range: [0.25, 0.55], oneShots: [] },
    festival:  { elements: [],                         range: [0.30, 0.60], oneShots: [] },
    house:     { elements: [],                         range: [0.20, 0.48], oneShots: [] },
    trance:    { elements: [],                         range: [0.20, 0.50], oneShots: [] },
  };

  // SUEÑO 😴 (petición 07-06: "más sonidos naturales y más ballenas"): en modo
  // sueño el perfil de ingravidez (14 one-shots cósmicos compitiendo) se
  // sustituye por NATURALEZA PURA — océano/noche/viento/lluvia — con las
  // ballenas a DOBLE probabilidad (duplicadas en el pool) y algo más de
  // presencia. La atmósfera ES la protagonista de dormir.
  // Oído 2026-07-10 ("muchos sonidos agudos que no dejan dormir"): fuera el
  // ruiseñor y el colimbo (trinos penetrantes 2-6 kHz) y el elemento 'night'
  // (grillos = chirrido constante). Se queda lo GRAVE y ancho que arrulla:
  // océano/viento/lluvia, ballenas y el búho (grave, espaciado).
  const SUENO_ATMOSPHERE = {
    elements: ['ocean', 'wind', 'rain', 'windgusts', 'otherworlds', 'heartbeat', 'distantbells', 'musicalsaw'],
    range: [0.3, 0.62],
    // FUERA LAS VOCALIZACIONES (2026-07-28). Oído en modo radio: "en sueño se oye un
    // hombre gritando, sobra, da miedo casi". No hay ningún sample de voz — son los
    // CANTOS DE BALLENA. Una jorobada en el rango medio suena igual que un gemido
    // humano, y una vocalización de diez a dieciocho segundos en un modo para DORMIR
    // no sobresalta un poco: despierta.
    //
    // Se separan los dos tipos de sonido que había mezclados en el mismo pool:
    //   · RESPIRACIÓN y zumbido grave (whale-breath, whale-low) → se quedan. Son soplos
    //     y notas tenidas, justo lo que arrulla.
    //   · CANTOS (song, moo, whup, calf) → fuera. Son vocalizaciones moduladas, y eso
    //     es exactamente lo que el oído humano interpreta como una voz.
    // El búho se queda: es un sonido nocturno reconocible, grave y muy espaciado.
    //
    // Nota de método: se midió el reparto espectral de los seis y NO discriminaba (todos
    // ~32% en banda vocal), así que la decisión es de criterio, no de medida. Si aun así
    // sobresalta algo, el siguiente candidato es owl-hoot.
    //
    // MÁS VOCES (2026-07-30, oído: "las ballenas molan mucho y solo hay una"). Era
    // exacto: tras la criba de arriba quedaba UNA sola ballena cantando (whale-low) más
    // una respiración. Ahora entran siete misticetos de NOAA transportados al registro
    // grave — cada uno con su tono y su dibujo, del barrido descendente del azul del
    // Pacífico (117 Hz) al pulso del rorcual común y a la llamada de 52 Hz.
    //
    // La medida que antes no discriminaba, ahora sí: el error de julio fue mirar la
    // energía MEDIA en banda vocal de sonidos de banda ancha. Mirando el percentil 50
    // del espectro, whale-song se va a 558 Hz con el 98 % de su energía en zona de voz y
    // whale-low se queda en 156 Hz con el 0,2 %. Las siete nuevas caen todas del lado de
    // whale-low (<0,3 %). No es criterio: es el mismo número que separa un gemido humano
    // de un retumbo de pecho.
    //
    // whale-breath sigue duplicada a propósito: es el wheeze-blow real y su ritmo de
    // respiración es lo que arrastra a la del durmiente; con nueve ballenas en el bombo
    // saldría demasiado poco.
    oneShots: ['whale-low', 'whale-breath', 'whale-breath',
      'whale-blue-pacific', 'whale-blue-west', 'whale-blue-south', 'whale-blue-atlantic',
      'whale-fin-pulse', 'whale-minke', 'whale-52hz', 'owl-hoot'],
  };

  // Ballenas GRAVES (<0,3 % de energía en banda vocal): las que pueden sonar en la fase
  // profunda del sueño sin que el oído las lea como una voz. Deja fuera a song/moo/whup/
  // calf, que son vocalizaciones moduladas. Ver la nota de método de SUENO_ATMOSPHERE.
  const BALLENAS_GRAVES = /whale-(low|breath|blue-|fin-pulse|minke|52hz)/;
  // Frecuencia fundamental MEDIDA de cada voz de ballena (mediana del pitch dominante por
  // segundo). Sirve para afinarlas a la tónica de la canción — ver rateBallenaAfinada().
  const BALLENA_HZ = {
    'whale-blue-pacific': 117, 'whale-blue-west': 136, 'whale-blue-atlantic': 131,
    'whale-blue-south': 150, 'whale-fin-pulse': 124, 'whale-minke': 179, 'whale-52hz': 175,
    'whale-low': 156,
  };
  function perfilAtmosfera(genre) {
    if (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode()) return SUENO_ATMOSPHERE;
    const tabla = GENRE_ATMOSPHERE;
    const key = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(tabla, genre) : genre;
    return atmosferaDeLaCara(genre) || tabla[key];
  }
  // LA CARA PUEDE TRAER SU AIRE (2026-11-08, caras de Asia oriental de asiandub: «ambiente de agua y bambú»). asiandub no
  // tenía atmósfera, y la de su género sería la misma para el koto que para el bazar turco. La receta viva declara
  // `atmosfera` con la forma de esta tabla y manda sobre la del género, solo mientras suena ese género.
  function atmosferaDeLaCara(genre) {
    const estado = window.state || {};
    const deLaCara = (estado.autoComposerSongRecipe || {}).atmosfera;
    const esSuGenero = String(estado.autoComposerGenre || '').toLowerCase() === String(genre || '').toLowerCase();
    return esSuGenero && deLaCara && Array.isArray(deLaCara.elements) ? deLaCara : null;
  }

  // Energía por género (espejo aproximado de get-macro-phase-profile). Energía
  // baja → más atmósfera (hacia el techo del rango); energía alta → menos.
  function genreEnergy(genre) {
    const E = {
      ambient: 0.78, lofi: 0.82, chillout: 0.84, newage: 0.76,
      dark: 0.90, cinematic: 0.80,
      jazz: 0.86, soul: 0.86, hiphop: 0.90, drill: 0.95,
      edm: 1.10, festival: 1.10, house: 0.95, trance: 1.05,
    };
    return E[genre] != null ? E[genre] : 0.95;
  }

  let ctxRef = null;
  // BUCLES ATADOS A SU CONTEXTO (2026-11-12, «la radio del móvil da error al cargar y se pone en blanco»). Los
  // elementos se reprograman solos con setTimeout (truenos, campanillas, transmisiones…). En la radio el grafo se
  // reconstruye sobre un OfflineAudioContext por trozo, y los bucles de la construcción anterior seguían vivos para
  // siempre: cada uno retenía su contexto viejo con todo su grafo (40-50 MB por trozo; medido en un Android emulado,
  // 1,4 GB al minuto de radio y ningún contexto liberado). Ahora todo bucle de elemento pasa por aquí: si su contexto
  // ya no es el del grafo, se acaba, y al reconstruir se cortan los pendientes. En el estudio el contexto no cambia:
  // nada cambia. En la radio esos bucles ya no sonaban (su trozo estaba renderizado).
  const temporizadoresDeLosElementos = new Set();
  function seguirSiVivo(ctxDelElemento, accion, esperaMs) {
    if (ctxDelElemento !== ctxRef) return null;
    const temporizador = window.setTimeout(() => { temporizadoresDeLosElementos.delete(temporizador); accion(); }, esperaMs);
    temporizadoresDeLosElementos.add(temporizador);
    return temporizador;
  }
  function cortarBuclesDelContextoViejo() {
    temporizadoresDeLosElementos.forEach((temporizador) => window.clearTimeout(temporizador));
    temporizadoresDeLosElementos.clear();
  }
  let bus = null;            // gain máster de la capa
  let lowShelfSafety = null; // filtro de seguridad para no embarrar graves
  let busConectado = false;  // poda por desconexión: ¿el bus tiene camino a destination?
  let busPodaTimer = null;   // timer del fade antes de podar
  const elements = {};       // { name: { setIntensity(x), startBurst?, } }
  let built = false;
  let activeGenreOverride = null; // si setGenre() fuerza un género; null = seguir el vivo
  let currentMaster = 0;     // intensidad efectiva actual (rampa)
  let updaterStarted = false;

  // ---------- PODA POR ELEMENTO + CAMA CONGELADA ("no sintetices dos veces lo que suena igual") ----------
  // PODA: un género usa 2-9 de los ~32 elementos, pero TODOS se construyen y procesan
  // siempre (osciladores a gain 0 con camino a destination). Cuando un elemento cae a 0,
  // tras la cola de su fade se desconecta su salida (coste real cero) y se reconecta
  // ANTES de volver a subirlo.
  const ELEMENT_PRUNE_ESPERA_MS = 20000; // > 5·τ del fade más lento (otherworlds τ=4s)
  // CONGELADO (prototipo, default OFF — window.ATMOSPHERE_FREEZE = true o ?atmofreeze=1):
  // los elementos CONTINUOS (solo tiempo-de-audio, sin eventos de reloj de pared) se
  // renderizan offline con el MISMO grafo a las intensidades vivas → un único BufferSource
  // en bucle sustituye a toda la cama (decenas de osciladores → ~cero coste). Los elementos
  // de eventos (truenos, radio, blips, cuencos…) siguen vivos: solo cuestan al disparar.
  // Si la mezcla de pesos deriva (mood/viaje/sección), se re-renderiza y se cruza en fade.
  // A/B a oído: AtmosphereLayer.abFreeze() alterna congelado↔vivo en caliente.
  const FREEZE_ELEMENTOS = ['wind', 'rain', 'ocean', 'night', 'cosmic', 'otherworlds', 'ancestral', 'choir', 'horns'];
  const FREEZE_LOOP_SEC = 20;      // longitud del bucle congelado
  const FREEZE_XFADE_SEC = 5;      // cola fundida sobre la cabeza → bucle sin costura
  const FREEZE_WARMUP_SEC = 14;    // se descarta: deja asentarse los setTargetAtTime lentos
  const FREEZE_REND_DELTA = 0.12;  // deriva de pesos que dispara re-render
  const FREEZE_MIN_RERENDER_MS = 20000;
  const frozenBed = { fuente: null, ganancia: null, pesos: null, rendering: false, ultimoRenderMs: 0, abVivo: false };

  function freezeHabilitado() {
    if (window.ATMOSPHERE_FREEZE === true) return true;
    if (window.ATMOSPHERE_FREEZE === false) return false;
    try { return /[?&]atmofreeze=1/.test(String(window.location && window.location.search)); } catch (e) { return false; }
  }

  function getCtx() {
    const c = (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx
      : (window.audioCtx || (window.state && window.state.audioContext) || null);
    return c || null;
  }

  // ---------- buffers de ruido (creados una vez) ----------
  let whiteBuf = null, pinkBuf = null, brownBuf = null;

  function makeNoiseBuffers(ctx) {
    const len = Math.floor(ctx.sampleRate * 2.5); // 2.5 s, en bucle
    whiteBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    pinkBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    brownBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const w = whiteBuf.getChannelData(0);
    const p = pinkBuf.getChannelData(0);
    const b = brownBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; // pink (Paul Kellet)
    let last = 0; // brown
    for (let i = 0; i < len; i++) {
      const white = AzarDeAudio.tirar() * 2 - 1;
      w[i] = white;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
      last = (last + 0.02 * white) / 1.02;
      b[i] = last * 3.5;
    }
  }

  function noiseSource(ctx, buf) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    return src;
  }

  // ---------- generadores de elementos ----------
  // Cada uno devuelve { node (entrada al bus), setIntensity(x), start(), stop() }
  // x ∈ 0..1 → modula gain + cutoff + profundidad de LFO/densidad.

  function buildWind(ctx) {
    const src = noiseSource(ctx, brownBuf);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 0;
    // LFO lento sobre cutoff (ráfagas) + sobre gain (oleadas de viento)
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08;
    const lfoCut = ctx.createGain(); lfoCut.gain.value = 220;
    lfo.connect(lfoCut); lfoCut.connect(bp.frequency);
    src.connect(bp); bp.connect(g);
    src.start(); lfo.start();
    return {
      node: g,
      setIntensity(x) {
        g.gain.setTargetAtTime(0.30 * x, ctx.currentTime, 0.6);
        bp.frequency.setTargetAtTime(360 + 700 * x, ctx.currentTime, 0.8);
        lfoCut.gain.setTargetAtTime(120 + 360 * x, ctx.currentTime, 0.8);
      },
    };
  }

  // RÁFAGAS DE VIENTO (modo sueño): el viento continuo es cama; esto son soplos
  // ocasionales, como aire cruzando una ventana o una calle vacía. Sin agudos
  // cortantes: ruido marrón filtrado, ataque lento y cola larga.
  function buildWindGusts(ctx) {
    const src = noiseSource(ctx, brownBuf);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 120; hp.Q.value = 0.45;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 760; bp.Q.value = 0.75;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.4;
    const g = ctx.createGain(); g.gain.value = 0;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.connect(hp); hp.connect(bp); bp.connect(lp);
    if (pan) { lp.connect(pan); pan.connect(g); } else { lp.connect(g); }
    src.start();

    let intensity = 0;
    let scheduled = false;

    function scheduleNext() {
      // NO se libera `scheduled` aquí (2026-08-03). La bandera significa "ya hay una cadena
      // viva", y esta función SIEMPRE se re-arma antes de salir, así que la cadena nunca
      // muere. Liberarla al entrar hacía que la siguiente pasada de applyTargets —que corre
      // cada 450 ms— engendrase otra cadena independiente, y ninguna guarda su handle, así
      // que no había forma de cancelarlas. Simulado con la cadencia real: 3.432 cadenas vivas
      // y 40.997 disparos acumulados a los 30 minutos, creciendo sin techo. Y cae justo en
      // Sueño 😴, el modo que se deja puesto toda la noche, donde estos tres elementos están
      // forzados a intensidad no nula. A los 30 min musicalsaw disparaba ~30 frases/s en vez
      // de una cada minuto o dos, y cada frase crea una decena de osciladores.
      const esSueno = typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
      if (!esSueno || intensity <= 0.001) {
        seguirSiVivo(ctx, scheduleNext, 25000 + AzarDeAudio.tirar() * 35000);
        return;
      }
      const now = ctx.currentTime + 0.05;
      const dur = 4.5 + AzarDeAudio.tirar() * 6.5;
      const peak = 0.12 * intensity * (0.75 + AzarDeAudio.tirar() * 0.45);
      bp.frequency.setTargetAtTime(520 + AzarDeAudio.tirar() * 760, now, 0.8);
      lp.frequency.setTargetAtTime(1200 + AzarDeAudio.tirar() * 1500, now, 1.2);
      if (pan) pan.pan.setTargetAtTime(-0.65 + AzarDeAudio.tirar() * 1.3, now, 1.0);
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 1.2 + AzarDeAudio.tirar() * 1.2);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      seguirSiVivo(ctx, scheduleNext, 32000 + AzarDeAudio.tirar() * 68000);
    }

    return {
      node: g,
      setIntensity(x) {
        intensity = Math.max(0, Math.min(1, Number(x) || 0));
        if (intensity > 0 && !scheduled) {
          scheduled = true;
          seguirSiVivo(ctx, scheduleNext, 9000 + AzarDeAudio.tirar() * 22000);
        }
      },
    };
  }

  // OTROS MUNDOS (modo sueño): paisaje no terrestre sin pitidos. Nada de telemetría,
  // chimes ni pings agudos: solo masas graves/medias, formantes lentos y movimiento
  // estéreo ancho, como atmósferas de planetas imposibles detrás del sueño.
  function buildOtherworlds(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 760; lp.Q.value = 0.55;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 55; hp.Q.value = 0.45;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const breathe = ctx.createGain(); breathe.gain.value = 0.55;
    const panLfo = ctx.createOscillator(); panLfo.type = 'sine'; panLfo.frequency.value = 0.018;
    const panDepth = ctx.createGain(); panDepth.gain.value = 0.72;
    const breathLfo = ctx.createOscillator(); breathLfo.type = 'sine'; breathLfo.frequency.value = 0.045;
    const breathDepth = ctx.createGain(); breathDepth.gain.value = 0.22;
    hp.connect(lp); lp.connect(breathe);
    if (pan) { breathe.connect(pan); pan.connect(g); panLfo.connect(panDepth); panDepth.connect(pan.pan); }
    else { breathe.connect(g); }
    breathLfo.connect(breathDepth); breathDepth.connect(breathe.gain);

    const voices = [];
    [43, 57, 86, 129].forEach((freq, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'triangle';
      o.frequency.value = freq;
      const og = ctx.createGain(); og.gain.value = [0.42, 0.26, 0.16, 0.09][i];
      const drift = ctx.createOscillator(); drift.type = 'sine'; drift.frequency.value = 0.006 + i * 0.004;
      const driftDepth = ctx.createGain(); driftDepth.gain.value = 3 + i * 2.5;
      drift.connect(driftDepth); driftDepth.connect(o.frequency);
      o.connect(og); og.connect(hp);
      o.start(); drift.start();
      voices.push({ o, drift });
    });

    const formantA = ctx.createBiquadFilter(); formantA.type = 'peaking'; formantA.frequency.value = 310; formantA.Q.value = 1.4; formantA.gain.value = 4;
    const formantB = ctx.createBiquadFilter(); formantB.type = 'peaking'; formantB.frequency.value = 620; formantB.Q.value = 1.1; formantB.gain.value = 2.5;
    lp.disconnect(); lp.connect(formantA); formantA.connect(formantB); formantB.connect(breathe);
    const formLfo = ctx.createOscillator(); formLfo.type = 'sine'; formLfo.frequency.value = 0.012;
    const formDepth = ctx.createGain(); formDepth.gain.value = 130;
    formLfo.connect(formDepth); formDepth.connect(formantA.frequency); formLfo.start();
    panLfo.start(); breathLfo.start();

    return {
      node: g,
      setIntensity(x) {
        const v = Math.max(0, Math.min(1, Number(x) || 0));
        g.gain.setTargetAtTime(0.34 * v, ctx.currentTime, 4.0);
        lp.frequency.setTargetAtTime(520 + 360 * v, ctx.currentTime, 3.0);
      },
    };
  }

  function buildRain(ctx) {
    // El ruido blanco filtrado plano sonaba a "shhhh" (ruido), no a lluvia, y muy alto.
    // Lluvia REAL = sirimiri suave + GOTAS (transitorios = el repiqueteo). CLAVE de
    // RENDIMIENTO: las gotas se HORNEAN en un buffer de ~6 s reproducido en bucle (NO
    // se crean nodos por gota en runtime — eso saturaba el audio thread, ~48 nodos/s →
    // cortes). El buffer se genera UNA vez; en runtime = 1 source + 2 filtros, cero churn.
    const g = ctx.createGain(); g.gain.value = 0;
    const sr = ctx.sampleRate;
    const dur = 6;
    const buf = ctx.createBuffer(1, Math.floor(sr * dur), sr);
    const data = buf.getChannelData(0);
    // Fondo de sirimiri: ruido rosa-ish suave y bajo (filtrado pasa-bajo simple).
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      const w = AzarDeAudio.tirar() * 2 - 1;
      last = last * 0.96 + w * 0.04; // lowpass de 1 polo → menos siseo agudo
      data[i] = last * 0.5;
    }
    // GOTAS horneadas: ~14 por segundo, cada una un burst corto con decay (el "tap").
    const numGotas = Math.floor(dur * 14);
    for (let d = 0; d < numGotas; d += 1) {
      const pos = Math.floor(AzarDeAudio.tirar() * (data.length - 600));
      const largo = 60 + Math.floor(AzarDeAudio.tirar() * 240); // 1-6 ms
      const amp = 0.18 + AzarDeAudio.tirar() * 0.22;
      for (let k = 0; k < largo; k += 1) {
        const env = Math.exp(-k / (largo * 0.35));
        data[pos + k] += (AzarDeAudio.tirar() * 2 - 1) * amp * env;
      }
    }
    // Bucle continuo del buffer horneado (1 solo source para toda la vida del elemento).
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380; hp.Q.value = 0.4;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000; lp.Q.value = 0.4;
    src.connect(hp); hp.connect(lp); lp.connect(g);
    src.start();

    return {
      node: g,
      setIntensity(x) {
        // Nivel global BAJADO (era 0.40, "muy alta"): 0.20 máx. Más intensidad abre
        // el lowpass (lluvia más "presente"/cercana).
        g.gain.setTargetAtTime(0.20 * x, ctx.currentTime, 0.5);
        lp.frequency.setTargetAtTime(2400 + 1800 * x, ctx.currentTime, 0.6);
      },
    };
  }

  function buildOcean(ctx) {
    const src = noiseSource(ctx, pinkBuf);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650; lp.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.value = 0;
    // Oleaje: LFO muy lento (~0.09 Hz, ~11 s) sobre gain y cutoff
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0;
    const lfoCut = ctx.createGain(); lfoCut.gain.value = 0;
    lfo.connect(lfoGain); lfoGain.connect(g.gain);
    lfo.connect(lfoCut); lfoCut.connect(lp.frequency);
    src.connect(lp); lp.connect(g);
    src.start(); lfo.start();
    let base = 0;
    return {
      node: g,
      setIntensity(x) {
        base = 0.24 * x;
        g.gain.setTargetAtTime(base, ctx.currentTime, 0.8);
        lfoGain.gain.setTargetAtTime(base * 0.7, ctx.currentTime, 1.0); // profundidad del oleaje
        lp.frequency.setTargetAtTime(480 + 500 * x, ctx.currentTime, 1.0);
        lfoCut.gain.setTargetAtTime(120 + 200 * x, ctx.currentTime, 1.0);
      },
    };
  }

  function buildNight(ctx) {
    // Grillos: banda estrecha aguda + trémolo rápido (chirp)
    const src = noiseSource(ctx, whiteBuf);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 4600; bp.Q.value = 8;
    const g = ctx.createGain(); g.gain.value = 0;
    const trem = ctx.createOscillator(); trem.type = 'square'; trem.frequency.value = 12;
    const tremGain = ctx.createGain(); tremGain.gain.value = 0;
    trem.connect(tremGain); tremGain.connect(g.gain);
    src.connect(bp); bp.connect(g);
    src.start(); trem.start();
    return {
      node: g,
      setIntensity(x) {
        const base = 0.10 * x; // muy sutil: los grillos cansan si suben
        g.gain.setTargetAtTime(base, ctx.currentTime, 0.6);
        tremGain.gain.setTargetAtTime(base * 0.9, ctx.currentTime, 0.6);
      },
    };
  }

  function buildFire(ctx) {
    // Rumble grave continuo + crepitar (ráfagas cortas programadas)
    const src = noiseSource(ctx, brownBuf);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 0.5;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(lp); lp.connect(g);
    src.start();
    let intensity = 0;
    let crackleTimer = null;
    function scheduleCrackle() {
      if (crackleTimer) return;
      const tick = () => {
        if (intensity > 0.01 && currentMaster > 0.01) {
          // densidad ∝ intensidad
          const bursts = 1 + Math.floor(AzarDeAudio.tirar() * (1 + intensity * 4));
          for (let i = 0; i < bursts; i++) spawnCrackle(intensity);
        }
        const next = 80 + AzarDeAudio.tirar() * (300 - intensity * 220); // más intensidad = más frecuente
        crackleTimer = seguirSiVivo(ctx, tick, next);
      };
      crackleTimer = seguirSiVivo(ctx, tick, 200);
    }
    function spawnCrackle(x) {
      try {
        const now = ctx.currentTime;
        const cs = noiseSource(ctx, whiteBuf);
        const cbp = ctx.createBiquadFilter(); cbp.type = 'bandpass';
        cbp.frequency.value = 1500 + AzarDeAudio.tirar() * 2500; cbp.Q.value = 4;
        const cg = ctx.createGain();
        const peak = 0.06 * x * (0.5 + AzarDeAudio.tirar());
        cg.gain.setValueAtTime(0.0001, now);
        cg.gain.linearRampToValueAtTime(peak, now + 0.004);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.05 + AzarDeAudio.tirar() * 0.06);
        cs.connect(cbp); cbp.connect(cg); cg.connect(g);
        cs.start(now); cs.stop(now + 0.16);
        cs.onended = () => { try { cs.disconnect(); cbp.disconnect(); cg.disconnect(); } catch (e) {} };
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
    }
    scheduleCrackle();
    return {
      node: g,
      setIntensity(x) {
        intensity = x;
        g.gain.setTargetAtTime(0.30 * x, ctx.currentTime, 0.5); // rumble
      },
    };
  }

  // THUNDER — truenos LEJANOS retumbando en la niebla: rumble grave (brown noise
  // lowpass) con envelope de detonación + cola larga (2-5 s) disparado esporádicamente
  // (cada ~12-40 s). Cada trueno varía su "cercanía": lejano = muy filtrado y suave
  // (en la niebla), cercano = con más cuerpo. El reverb del bus de atmósfera alarga la
  // cola. Sin pulso, impredecible → "sucesos" en el viaje (lo que pidió el usuario).
  function buildThunder(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    let intensity = 0;
    let timer = null;
    function spawnThunder(x) {
      try {
        const now = ctx.currentTime;
        const cercania = AzarDeAudio.tirar(); // 0 = muy lejano, 1 = cercano
        const src = noiseSource(ctx, brownBuf);
        // Lejano = lowpass bajo (~140 Hz, sordo, en la niebla); cercano = más abierto (~520 Hz).
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.value = 140 + cercania * 380; lp.Q.value = 0.6;
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 28;
        const env = ctx.createGain(); env.gain.value = 0;
        src.connect(hp); hp.connect(lp); lp.connect(env); env.connect(g);
        // Detonación: ataque rápido + retumbo que crece un instante + cola larga.
        const cola = 2.2 + AzarDeAudio.tirar() * 2.8;            // 2.2-5 s de cola
        const pico = (1.1 + cercania * 0.9) * x;           // más cuerpo (se oye de verdad)
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(pico * 0.7, now + 0.04);   // primer golpe
        env.gain.linearRampToValueAtTime(pico, now + 0.25 + cercania * 0.35); // el retumbo crece
        env.gain.exponentialRampToValueAtTime(0.0001, now + cola);  // se aleja rodando
        // Barrido lento del lowpass hacia abajo = el trueno "se aleja rodando".
        lp.frequency.setTargetAtTime(90 + cercania * 120, now + 0.3, cola * 0.5);
        src.start(now);
        src.stop(now + cola + 0.2);
        src.onended = () => {
          try { src.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          try { hp.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          try { lp.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          try { env.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        };
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
    }
    function schedule() {
      if (timer) return;
      const tick = () => {
        if (intensity > 0.03 && currentMaster > 0.03) {
          spawnThunder(intensity);
          // A veces un eco/segundo trueno (retumbo doble).
          if (AzarDeAudio.tirar() < 0.25) seguirSiVivo(ctx, () => spawnThunder(intensity * 0.7), 600 + AzarDeAudio.tirar() * 1400);
        }
        const next = 8000 + AzarDeAudio.tirar() * (17000 - intensity * 9000); // 8-25 s
        timer = seguirSiVivo(ctx, tick, next);
      };
      timer = seguirSiVivo(ctx, tick, 2500 + AzarDeAudio.tirar() * 4000); // primer trueno pronto
    }
    schedule();
    return {
      node: g,
      setIntensity(x) { intensity = x; g.gain.setTargetAtTime(clamp01(x) > 0 ? 0.9 : 0, ctx.currentTime, 0.5); },
    };
  }

  // Cama de loop por sample (vinilo/cinta/ciudad): carga el buffer async y lo
  // reproduce en bucle; la intensidad controla el gain. Hasta que carga, gain 0.
  // DECODIFICAR UNA VEZ (2026-11-12): un AudioBuffer vale para cualquier contexto. Antes cada construcción (en la
  // radio, una por trozo) volvía a bajar y decodificar sus bucles: medido en un Android emulado, 9 copias de cada uno
  // a los 15 s de radio (nasa-whistler 105 MB, ~200 MB entre los cinco) aunque el género no tuviera atmósfera.
  let megasDeBuclesGuardados = 0;
  const buffersDecodificados = new Map();   // url → Promise<AudioBuffer>
  function decodificarUnaVez(ctx, url) {
    if (!buffersDecodificados.has(url)) {
      const promesa = esperarSitioDeFondo().then(() => fetch(url, opcionesDeFondo())).then((respuesta) => respuesta.arrayBuffer()).then((datos) => ctx.decodeAudioData(datos));
      promesa.catch(() => buffersDecodificados.delete(url));   // un fallo de red no se queda cacheado
      promesa.then((buffer) => { megasDeBuclesGuardados += window.CajaNegraDelMotor ? window.CajaNegraDelMotor.megasDeBuffer(buffer) : 0; }, () => {});
      buffersDecodificados.set(url, promesa);
    }
    return buffersDecodificados.get(url);
  }
  // Tampoco suelta nada (un bucle largo decodificado pasa de 100 MB): la caja negra apunta cuánto pesa.
  window.CajaNegraDelMotor?.registrarMedidor('atmosfera', () => megasDeBuclesGuardados);
  // LO ACCESORIO NO PISA EL ARRANQUE (2026-11-03, fusionado 11-21): las muestras de la atmósfera bajaban durante los
  // segundos en que la portada espera los bancos del estilo, por la misma conexión. Ver carga-de-fondo.js.
  function esperarSitioDeFondo() {
    return window.CargaDeFondo ? window.CargaDeFondo.esperarSitio() : Promise.resolve();
  }
  function opcionesDeFondo() {
    return window.CargaDeFondo ? window.CargaDeFondo.opcionesDeFetch() : undefined;
  }

  function buildSampleLoop(ctx, cfg) {
    const g = ctx.createGain(); g.gain.value = 0;
    const maxGain = Number(cfg.maxGain) || 0.4;
    // El bucle se baja la primera vez que el elemento tiene que sonar, no al construir: la mayoría de géneros no lo
    // usan nunca y en el móvil cada bucle decodificado son 3-12 MB.
    let pedido = false;
    function arrancarElBucle() {
      if (pedido) return;
      pedido = true;
      decodificarUnaVez(ctx, cfg.url)
        .then((buf) => {
          const src = ctx.createBufferSource();
          src.buffer = buf; src.loop = true;
          src.connect(g); src.start();
        })
        .catch(() => { pedido = false; /* sin loop si falla la carga; se reintenta al volver a sonar */ });
    }
    return {
      node: g,
      setIntensity(x) {
        if (clamp01(x) > 0) arrancarElBucle();
        g.gain.setTargetAtTime(maxGain * clamp01(x), ctx.currentTime, 0.6);
      },
    };
  }


  // COSMIC — vibración cósmica: drone sub + batido binaural (dos sines a ~2 Hz de
  // diferencia → el cuerpo lo siente, la mente se va) + quinta suave, swell lentísimo.
  function buildCosmic(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const breathe = ctx.createGain(); breathe.gain.value = 0.6;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240; lp.Q.value = 0.6;
    lp.connect(breathe); breathe.connect(g);
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 57;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 59.1; // batido ~2.1 Hz
    const oSub = ctx.createOscillator(); oSub.type = 'sine'; oSub.frequency.value = 38; // resonancia corporal
    const oFifth = ctx.createOscillator(); oFifth.type = 'triangle'; oFifth.frequency.value = 85.5;
    o1.connect(lp); o2.connect(lp);
    const subG = ctx.createGain(); subG.gain.value = 0.5; oSub.connect(subG); subG.connect(lp);
    const fifthG = ctx.createGain(); fifthG.gain.value = 0.22; oFifth.connect(fifthG); fifthG.connect(lp);
    const swell = ctx.createOscillator(); swell.type = 'sine'; swell.frequency.value = 0.035;
    const swellG = ctx.createGain(); swellG.gain.value = 0.35;
    swell.connect(swellG); swellG.connect(breathe.gain);
    [o1, o2, oSub, oFifth, swell].forEach((o) => o.start());
    return { node: g, setIntensity(x) { g.gain.setTargetAtTime(0.45 * x, ctx.currentTime, 1.5); } };
  }

  // DEEPSPACE — blips electrónicos lejanos rebotando: pings esporádicos con delay
  // de feedback largo (ecos) + lowpass (lejanía) + paneo aleatorio.
  function buildDeepspace(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.Q.value = 0.4;
    // PING-PONG: dos delays cruzados panneados L/R → los ecos REBOTAN y viajan de un lado
    // a otro del estéreo ("sonidos lejanos que se desplazan").
    const dL = ctx.createDelay(2.0); dL.delayTime.value = 0.55;
    const dR = ctx.createDelay(2.0); dR.delayTime.value = 0.78;
    const fbL = ctx.createGain(); fbL.gain.value = 0.6;
    const fbR = ctx.createGain(); fbR.gain.value = 0.6;
    const panL = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    const panR = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (panL.pan) panL.pan.value = -0.85;
    if (panR.pan) panR.pan.value = 0.85;
    dL.connect(fbL); fbL.connect(dR);   // L alimenta R
    dR.connect(fbR); fbR.connect(dL);   // R alimenta L → rebote
    dL.connect(panL); panL.connect(g);
    dR.connect(panR); panR.connect(g);
    lp.connect(g); lp.connect(dL);
    let intensity = 0;
    const PENT = [0, 3, 5, 7, 10, 12, 15];
    function blip() {
      try {
        if (intensity > 0.02) {
          const now = ctx.currentTime;
          const o = ctx.createOscillator(); o.type = AzarDeAudio.tirar() < 0.5 ? 'sine' : 'triangle';
          const semis = PENT[(AzarDeAudio.tirar() * PENT.length) | 0];
          o.frequency.value = 660 * Math.pow(2, semis / 12) * (AzarDeAudio.tirar() < 0.5 ? 1 : 2);
          const bg = ctx.createGain(); const peak = 0.05 * intensity;
          bg.gain.setValueAtTime(0.0001, now);
          bg.gain.exponentialRampToValueAtTime(peak, now + 0.02);
          bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
          const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
          if (pan) pan.pan.value = AzarDeAudio.tirar() * 2 - 1;
          o.connect(bg); if (pan) { bg.connect(pan); pan.connect(lp); } else { bg.connect(lp); }
          o.start(now); o.stop(now + 0.6);
          o.onended = () => { try { o.disconnect(); bg.disconnect(); if (pan) pan.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'atmosphere-layer.js · onended'); } };
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      seguirSiVivo(ctx, blip, 1800 + AzarDeAudio.tirar() * 4200);
    }
    seguirSiVivo(ctx, blip, 1200);
    return { node: g, setIntensity(x) { intensity = x; g.gain.setTargetAtTime(0.7 * x, ctx.currentTime, 0.8); } };
  }

  // COMPUTER — "computadora en el espacio": telemetría digital lejana. No es música ni
  // melodía: son los SONIDOS DE MÁQUINA de una sonda a la deriva — ráfagas de bleeps de
  // datos (square/pulse, envolvente seca = carácter digital), pings de sonar/radar con
  // cola de eco, y bleeps sueltos tipo "el ordenador piensa". Esporádico y bajo (textura),
  // filtrado para que viva en la lejanía pero se reconozca como ELECTRÓNICO (no acústico).
  // Diferente de deepspace (pings pentatónicos sine/triangle, musicales): esto es máquina.
  // Emerge sobre todo en los confines del viaje (ver JOURNEY_COSMIC). Opt-out por mood.
  function buildComputer(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 320; hp.Q.value = 0.4;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.5;
    // Eco corto cruzado: la telemetría "viaja" por la cabina/el vacío sin embarrar.
    const dL = ctx.createDelay(1.5); dL.delayTime.value = 0.27;
    const dR = ctx.createDelay(1.5); dR.delayTime.value = 0.41;
    const fbL = ctx.createGain(); fbL.gain.value = 0.34;
    const fbR = ctx.createGain(); fbR.gain.value = 0.30;
    const panL = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    const panR = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (panL.pan) panL.pan.value = -0.7;
    if (panR.pan) panR.pan.value = 0.7;
    hp.connect(lp); lp.connect(g); lp.connect(dL);
    dL.connect(fbL); fbL.connect(dR);
    dR.connect(fbR); fbR.connect(dL);
    dL.connect(panL); panL.connect(g);
    dR.connect(panR); panR.connect(g);

    let intensity = 0;
    // Un bleep digital: oscilador square/pulse con envolvente seca (clic + cola corta).
    function bleep(freq, t0, dur, peakMul, panValue) {
      const o = ctx.createOscillator();
      o.type = AzarDeAudio.tirar() < 0.7 ? 'square' : 'sawtooth';
      o.frequency.value = freq;
      const env = ctx.createGain();
      const peak = 0.045 * intensity * (peakMul || 1);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + 0.004); // ataque seco
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pan) pan.pan.value = (panValue != null) ? panValue : (AzarDeAudio.tirar() * 2 - 1);
      o.connect(env);
      if (pan) { env.connect(pan); pan.connect(hp); } else { env.connect(hp); }
      o.start(t0); o.stop(t0 + dur + 0.02);
      o.onended = () => { try { o.disconnect(); env.disconnect(); if (pan) pan.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'atmosphere-layer.js · onended'); } };
    }
    function event() {
      try {
        if (intensity > 0.02 && currentMaster > 0.02) {
          const now = ctx.currentTime;
          const roll = AzarDeAudio.tirar();
          const panHere = AzarDeAudio.tirar() * 1.4 - 0.7;
          if (roll < 0.45) {
            // TELEMETRÍA: ráfaga de bleeps de datos, mismo registro, ritmo de máquina.
            const n = 3 + ((AzarDeAudio.tirar() * 4) | 0);
            const base = 900 + AzarDeAudio.tirar() * 1400;
            const step = 0.07 + AzarDeAudio.tirar() * 0.06;
            for (let i = 0; i < n; i += 1) {
              const wobble = Math.pow(2, ((AzarDeAudio.tirar() * 4 - 2) | 0) / 12); // ±un par de semis
              bleep(base * wobble, now + i * step, 0.05 + AzarDeAudio.tirar() * 0.04, 0.8, panHere);
            }
          } else if (roll < 0.72) {
            // SONAR/RADAR: ping con cola de eco larga (entra al delay) que se aleja.
            const f = 700 + AzarDeAudio.tirar() * 900;
            bleep(f, now, 0.18 + AzarDeAudio.tirar() * 0.12, 1.1, panHere);
          } else if (roll < 0.9) {
            // PAQUETE DE DIAGNOSTICO: no escala, no melodía; frecuencias no temperadas.
            const n = 3 + ((AzarDeAudio.tirar() * 4) | 0);
            const pool = [733, 991, 1217, 1601, 2087, 2713];
            for (let i = 0; i < n; i += 1) {
              bleep(pool[(AzarDeAudio.tirar() * pool.length) | 0], now + i * (0.045 + AzarDeAudio.tirar() * 0.04), 0.026 + AzarDeAudio.tirar() * 0.035, 0.72, panHere);
            }
          } else {
            // BLEEP SOLITARIO: el ordenador "piensa".
            bleep(1100 + AzarDeAudio.tirar() * 1200, now, 0.08 + AzarDeAudio.tirar() * 0.06, 0.9, panHere);
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      // Esporádico: telemetría de fondo, no constante. Más a menudo a mayor intensidad.
      const next = (2500 + AzarDeAudio.tirar() * 6000) * (1.2 - Math.min(0.8, intensity) * 0.6);
      seguirSiVivo(ctx, event, next);
    }
    seguirSiVivo(ctx, event, 2000 + AzarDeAudio.tirar() * 2000);
    return {
      node: g,
      setIntensity(x) {
        intensity = x;
        g.gain.setTargetAtTime(0.7 * x, ctx.currentTime, 0.9);
        lp.frequency.setTargetAtTime(2600 + 2600 * x, ctx.currentTime, 1.4);
      },
    };
  }

  // RADIO — la dimensión HUMANA del espacio: transmisión lejana. Estática de radio que va
  // y viene (squelch), pitidos de telemetría tipo morse y una "voz" filtrada (banda estrecha
  // de radio, formantes vocálicos sin palabras) que aparece entre la estática como una
  // comunicación perdida. NO es música: es la presencia de alguien/algo ahí fuera. Procedural.
  // Esporádica y baja (cuando aparece, eriza). Opt-out por mood. Flag: window.ATMOSPHERE_RADIO.
  function buildRadio(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    // Banda estrecha de "radio": pasa-banda agresivo centrado en la voz telefónica.
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 2.2;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { bp.connect(pan); pan.connect(g); } else { bp.connect(g); }
    let intensity = 0;

    // Ráfaga de estática (squelch): ruido blanco filtrado que crece y se corta de golpe.
    function staticBurst(now, dur, peakMul) {
      const src = noiseSource(ctx, whiteBuf);
      const env = ctx.createGain();
      const peak = 0.05 * intensity * (peakMul || 1);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.05);
      env.gain.setValueAtTime(Math.max(0.0002, peak), now + dur - 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur); // corte seco (squelch off)
      src.connect(env); env.connect(bp);
      if (pan) pan.pan.value = AzarDeAudio.tirar() * 1.2 - 0.6;
      src.start(now); src.stop(now + dur + 0.02);
      src.onended = () => { try { src.disconnect(); env.disconnect(); } catch (e) {} };
    }
    // "Voz" sin palabras: dos formantes vocálicos que se deslizan (suena a alguien hablando
    // por radio a lo lejos, ininteligible). Entra envuelta en estática.
    function voice(now, dur) {
      const carrier = ctx.createOscillator(); carrier.type = 'sawtooth';
      carrier.frequency.value = 110 + AzarDeAudio.tirar() * 60; // registro de voz grave
      // contorno de "habla": la portadora deriva como una entonación.
      carrier.frequency.linearRampToValueAtTime(carrier.frequency.value * (0.85 + AzarDeAudio.tirar() * 0.5), now + dur);
      const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 600; f1.Q.value = 6;
      const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1700; f2.Q.value = 8;
      // "movimiento" de vocal: barrido lento de los formantes (a→o→e).
      f1.frequency.linearRampToValueAtTime(450 + AzarDeAudio.tirar() * 400, now + dur);
      f2.frequency.linearRampToValueAtTime(1400 + AzarDeAudio.tirar() * 900, now + dur);
      const vg = ctx.createGain();
      const peak = 0.06 * intensity;
      vg.gain.setValueAtTime(0.0001, now);
      vg.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.12);
      // tremolo de sílabas (la voz "habla" a trompicones).
      const trem = ctx.createOscillator(); trem.type = 'square'; trem.frequency.value = 4 + AzarDeAudio.tirar() * 3;
      const tremG = ctx.createGain(); tremG.gain.value = peak * 0.5;
      trem.connect(tremG); tremG.connect(vg.gain);
      vg.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      carrier.connect(f1); carrier.connect(f2); f1.connect(vg); f2.connect(vg); vg.connect(bp);
      carrier.start(now); trem.start(now);
      carrier.stop(now + dur + 0.05); trem.stop(now + dur + 0.05);
      carrier.onended = () => { try { carrier.disconnect(); f1.disconnect(); f2.disconnect(); vg.disconnect(); trem.disconnect(); tremG.disconnect(); } catch (e) {} };
    }
    function transmission() {
      try {
        if (intensity > 0.02 && currentMaster > 0.02) {
          const now = ctx.currentTime;
          const roll = AzarDeAudio.tirar();
          if (roll < 0.5) {
            // squelch + voz envuelta en estática (comunicación lejana).
            staticBurst(now, 0.25 + AzarDeAudio.tirar() * 0.2, 0.8);
            voice(now + 0.15, 1.0 + AzarDeAudio.tirar() * 1.6);
            staticBurst(now + 1.6 + AzarDeAudio.tirar(), 0.2 + AzarDeAudio.tirar() * 0.25, 0.7);
          } else if (roll < 0.8) {
            // sólo estática que sube y baja (sintonizando, perdiendo la señal).
            staticBurst(now, 0.6 + AzarDeAudio.tirar() * 1.2, 1.0);
          } else {
            // morse/telemetría: pitidos cortos a tono fijo (banda de radio).
            const n = 3 + ((AzarDeAudio.tirar() * 5) | 0);
            for (let i = 0; i < n; i += 1) {
              const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 1400;
              const eg = ctx.createGain(); const pk = 0.05 * intensity;
              const t0 = now + i * (0.12 + AzarDeAudio.tirar() * 0.1);
              const d = AzarDeAudio.tirar() < 0.4 ? 0.18 : 0.07; // raya o punto
              eg.gain.setValueAtTime(0.0001, t0);
              eg.gain.exponentialRampToValueAtTime(pk, t0 + 0.01);
              eg.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
              o.connect(eg); eg.connect(bp);
              o.start(t0); o.stop(t0 + d + 0.02);
              o.onended = () => { try { o.disconnect(); eg.disconnect(); } catch (e) {} };
            }
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      // Muy esporádica: una transmisión cada 8–22 s (rara → cuando llega, eriza).
      const next = (8000 + AzarDeAudio.tirar() * 14000) * (1.2 - Math.min(0.8, intensity) * 0.5);
      seguirSiVivo(ctx, transmission, next);
    }
    seguirSiVivo(ctx, transmission, 4000 + AzarDeAudio.tirar() * 5000);
    return { node: g, setIntensity(x) { intensity = x; g.gain.setTargetAtTime(0.85 * x, ctx.currentTime, 1.0); } };
  }

  // LAUNCH — los EVENTOS del viaje: DESPEGUE (salir de la Tierra) y ATERRIZAJE (reentrada).
  // No suena de continuo: vigila window.ingravidezJourney y, cuando cambian takeoffTime /
  // landingTime, dispara un whoosh/rumble que hace SENTIR la transición de fase. Despegue =
  // sub + ruido que barren de grave a agudo y se alejan (motores que te arrancan del suelo);
  // aterrizaje = turbulencia de reentrada que crece y se asienta. Da el ARCO del trayecto.
  function buildLaunch(ctx) {
    const g = ctx.createGain(); g.gain.value = 0.9; // siempre abierto: el nivel lo da cada evento
    let intensity = 0;
    let lastTakeoff = 0, lastLanding = 0, lastArrival = 0;

    // Whoosh: ruido por band-pass que barre su frecuencia (sube=despegue, baja=aterrizaje) +
    // sub sine paralelo. dir=+1 ascendente, dir=-1 descendente.
    function whoosh(dir, dur, peakMul) {
      const now = ctx.currentTime;
      const src = noiseSource(ctx, brownBuf);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
      const fStart = dir > 0 ? 120 : 1800;
      const fEnd = dir > 0 ? 2400 : 90;
      bp.frequency.setValueAtTime(fStart, now);
      bp.frequency.exponentialRampToValueAtTime(fEnd, now + dur);
      const env = ctx.createGain();
      const peak = 0.16 * (peakMul || 1) * (0.5 + 0.5 * intensity);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(peak, now + dur * 0.45);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      // sub que acompaña (peso corporal del motor). Por encima de ~90 Hz: el bus de la capa
      // lleva un highpass de seguridad a 90 Hz (el suelo grave lo pone el drone, no esto).
      const sub = ctx.createOscillator(); sub.type = 'sine';
      sub.frequency.setValueAtTime(dir > 0 ? 95 : 150, now);
      sub.frequency.exponentialRampToValueAtTime(dir > 0 ? 150 : 100, now + dur);
      const subG = ctx.createGain();
      subG.gain.setValueAtTime(0.0001, now);
      subG.gain.exponentialRampToValueAtTime(peak * 0.9, now + dur * 0.5);
      subG.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      src.connect(bp); bp.connect(env); env.connect(g);
      sub.connect(subG);
      if (pan) { subG.connect(pan); pan.connect(g); pan.pan.value = 0; } else { subG.connect(g); }
      src.start(now); src.stop(now + dur + 0.05);
      sub.start(now); sub.stop(now + dur + 0.05);
      sub.onended = () => { try { src.disconnect(); bp.disconnect(); env.disconnect(); sub.disconnect(); subG.disconnect(); if (pan) pan.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'atmosphere-layer.js · onended'); } };
    }
    // LLEGADA A LOS CONFINES: el DESTINO del viaje. No un whoosh (eso es el tránsito), sino una
    // APERTURA — un acorde cósmico suspendido, afinado a la tónica del tema, que EMERGE de la nada
    // y se disuelve lentísimo resonando en el reverb infinito (va a musicBus, donde el convolver
    // de ingravidez está a su máximo en los confines). Es la "revelación" de haber llegado al
    // vacío: el viaje deja de ser solo trayecto y tiene meta. Sutil por diseño (etéreo, sin
    // percusión). Opt-out: window.COSMIC_ARRIVAL = false; nivel: window.COSMIC_ARRIVAL_GAIN.
    function cosmicArrival() {
      const now = ctx.currentTime;
      const out = window.busDelContexto(ctx, window.musicBus, window.masterBus); // → reverb de convolución
      const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
      const phraseRoot = Number(window.state && window.state.autoComposerPhraseRoot);
      const baseMidi = (Number.isFinite(phraseRoot) ? phraseRoot : 48) + 12; // octava arriba = etéreo
      const ratios = [1, 1.5, 2, 3];   // tónica · 5ª · 8ª · 12ª = acorde abierto suspendido (cósmico)
      const lvl = Number.isFinite(Number(window.COSMIC_ARRIVAL_GAIN))
        ? Number(window.COSMIC_ARRIVAL_GAIN) : 0.12;
      const k = 0.5 + 0.5 * intensity; // sigue la intensidad de la capa de atmósfera
      ratios.forEach((r, i) => {
        const osc = ctx.createOscillator(); osc.type = i < 2 ? 'sine' : 'triangle';
        osc.frequency.value = mtof(baseMidi) * r;
        const env = ctx.createGain();
        const peak = Math.max(0.0002, lvl * k * (1 - i * 0.16)); // las voces altas, algo más tenues
        const rise = 4 + i * 0.7;                                 // emerge desfasado (el acorde se ARMA)
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(peak, now + rise);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 15);  // se disuelve en el infinito
        const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        let panLfo = null, panDepth = null;
        if (pan) {
          panLfo = ctx.createOscillator(); panLfo.type = 'sine';
          panLfo.frequency.value = 0.025 + i * 0.011;             // órbita lentísima, desfasada por voz
          panDepth = ctx.createGain(); panDepth.gain.value = 0.85;
          panLfo.connect(panDepth); panDepth.connect(pan.pan);
          osc.connect(env); env.connect(pan); pan.connect(out);
          panLfo.start(now);
        } else {
          osc.connect(env); env.connect(out);
        }
        osc.start(now); osc.stop(now + 15.5);
        osc.onended = () => { try { osc.disconnect(); env.disconnect(); if (pan) pan.disconnect(); if (panLfo) panLfo.disconnect(); if (panDepth) panDepth.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'atmosphere-layer.js · onended'); } };
      });
    }
    function tick() {
      try {
        const j = window.ingravidezJourney;
        if (j && j.active) {
          // MODO SUEÑO: los whoosh de despegue/aterrizaje son barridos fuertes que
          // sacan del sueño. Seguimos marcando los tiempos (para no acumular) pero
          // NO disparamos el barrido. Ver ingravidez-sleep-mode.js.
          const _sleepNoWhoosh = (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode());
          if (j.takeoffTime && j.takeoffTime !== lastTakeoff) {
            lastTakeoff = j.takeoffTime;
            if (!_sleepNoWhoosh) whoosh(+1, 7.5, 1.0); // DESPEGUE: barrido ascendente, largo
          }
          if (j.landingTime && j.landingTime !== lastLanding) {
            lastLanding = j.landingTime;
            if (!_sleepNoWhoosh) whoosh(-1, 9.0, 0.85); // ATERRIZAJE: reentrada descendente, aún más larga
          }
          if (j.arrivalTime && j.arrivalTime !== lastArrival) {
            lastArrival = j.arrivalTime;
            cosmicArrival(); // LLEGADA: la apertura cósmica del destino
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      seguirSiVivo(ctx, tick, 400);
    }
    seguirSiVivo(ctx, tick, 800);
    return { node: g, setIntensity(x) { intensity = x; } };
  }

  // PSYCHSHIMMER — micro-granos reversibles sintéticos: ráfagas muy cortas de seno/triángulo
  // con envolvente invertida (entra desde la nada y se corta), delay cruzado y pan orbital.
  // No sigue el beat ni añade melodía clara: crea "destellos detrás de los ojos" para
  // ingravidez/psiconauta sin convertir la pieza en techno ni en ruido.
  function buildPsychshimmer(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 360; hp.Q.value = 0.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = 0.7;
    const dL = ctx.createDelay(3.0); dL.delayTime.value = 0.37;
    const dR = ctx.createDelay(3.0); dR.delayTime.value = 0.61;
    const fbL = ctx.createGain(); fbL.gain.value = 0.38;
    const fbR = ctx.createGain(); fbR.gain.value = 0.34;
    const panL = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    const panR = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (panL.pan) panL.pan.value = -0.72;
    if (panR.pan) panR.pan.value = 0.72;
    hp.connect(lp); lp.connect(g); lp.connect(dL);
    dL.connect(fbL); fbL.connect(dR);
    dR.connect(fbR); fbR.connect(dL);
    dL.connect(panL); dR.connect(panR);
    panL.connect(g); panR.connect(g);

    let intensity = 0;
    const SCALE = [0, 2, 3, 6, 7, 10, 11, 13, 18]; // menor + tritono + 7M/octava rota
    function tonicHz() {
      const rootMidi = Number(window.state && window.state.autoComposerPhraseRoot);
      const midi = Number.isFinite(rootMidi) ? rootMidi + 24 : 72;
      return 440 * Math.pow(2, (midi - 69) / 12);
    }
    function grain() {
      try {
        if (intensity > 0.02 && currentMaster > 0.02) {
          const now = ctx.currentTime;
          const root = tonicHz();
          const count = 1 + Math.floor(AzarDeAudio.tirar() * (1 + intensity * 3));
          for (let i = 0; i < count; i += 1) {
            const t0 = now + AzarDeAudio.tirar() * 0.9;
            const semis = SCALE[(AzarDeAudio.tirar() * SCALE.length) | 0] + (AzarDeAudio.tirar() < 0.35 ? 12 : 0);
            const detune = (AzarDeAudio.tirar() * 2 - 1) * (8 + intensity * 20);
            const freq = root * Math.pow(2, semis / 12);
            const o1 = ctx.createOscillator(); o1.type = AzarDeAudio.tirar() < 0.55 ? 'sine' : 'triangle';
            const o2 = ctx.createOscillator(); o2.type = 'sine';
            o1.frequency.value = freq;
            o2.frequency.value = freq * (AzarDeAudio.tirar() < 0.5 ? 1.5 : 2.01);
            o1.detune.value = detune;
            o2.detune.value = -detune * 0.7;
            const mix = ctx.createGain(); mix.gain.value = 0.55;
            const o2g = ctx.createGain(); o2g.gain.value = 0.16 + AzarDeAudio.tirar() * 0.16;
            const env = ctx.createGain();
            const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
            if (pan) pan.pan.value = Math.sin((now + i) * 1.7) * (0.35 + AzarDeAudio.tirar() * 0.55);
            const dur = 0.28 + AzarDeAudio.tirar() * 1.4;
            const peak = 0.038 * intensity * (0.55 + AzarDeAudio.tirar() * 0.65);
            env.gain.setValueAtTime(0.0001, t0);
            env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + dur * 0.72);
            env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            o1.connect(mix); o2.connect(o2g); o2g.connect(mix); mix.connect(env);
            if (pan) { env.connect(pan); pan.connect(hp); } else { env.connect(hp); }
            o1.start(t0); o2.start(t0); o1.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05);
            o1.onended = () => {
              try { o1.disconnect(); o2.disconnect(); o2g.disconnect(); mix.disconnect(); env.disconnect(); if (pan) pan.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'atmosphere-layer.js · onended'); }
            };
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      const next = (900 + AzarDeAudio.tirar() * 3400) * (1.15 - Math.min(0.8, intensity) * 0.55);
      seguirSiVivo(ctx, grain, next);
    }
    seguirSiVivo(ctx, grain, 1600);
    return {
      node: g,
      setIntensity(x) {
        intensity = x;
        g.gain.setTargetAtTime(0.62 * x, ctx.currentTime, 1.1);
        lp.frequency.setTargetAtTime(2600 + 6200 * x, ctx.currentTime, 1.5);
        fbL.gain.setTargetAtTime(0.28 + 0.20 * x, ctx.currentTime, 1.3);
        fbR.gain.setTargetAtTime(0.25 + 0.18 * x, ctx.currentTime, 1.3);
      },
    };
  }

  // ANCESTRAL — gaita/bordón lejano: saw tónica+quinta por filtro de formante (caña),
  // lejano (lowpass) y con vibrato lento. Constante pero muy bajo = hum ancestral.
  function buildAncestral(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 2.4;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
    bp.connect(lp); lp.connect(g);
    const drone = ctx.createOscillator(); drone.type = 'sawtooth'; drone.frequency.value = 110;
    const fifth = ctx.createOscillator(); fifth.type = 'sawtooth'; fifth.frequency.value = 164.8;
    const dG = ctx.createGain(); dG.gain.value = 0.5; drone.connect(dG); dG.connect(bp);
    const fG = ctx.createGain(); fG.gain.value = 0.38; fifth.connect(fG); fG.connect(bp);
    const vib = ctx.createOscillator(); vib.frequency.value = 4.5;
    const vibG = ctx.createGain(); vibG.gain.value = 2.2; vib.connect(vibG); vibG.connect(drone.frequency);
    [drone, fifth, vib].forEach((o) => o.start());
    return { node: g, setIntensity(x) { g.gain.setTargetAtTime(0.28 * x, ctx.currentTime, 1.2); } };
  }

  // BOWLS — cuencos tibetanos: golpes resonantes esporádicos con armónicos inarmónicos
  // de cuenco (1, 2.76, 5.40) y cola larguísima (8 s) + beating sutil + paneo.
  function buildBowls(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    let intensity = 0;
    const NOTES = [196, 220, 261.6, 293.7, 329.6]; // pentatónico G-A-C-D-E
    function strike() {
      try {
        if (intensity > 0.02) {
          const now = ctx.currentTime;
          const f0 = NOTES[(AzarDeAudio.tirar() * NOTES.length) | 0];
          const bg = ctx.createGain();
          const peak = 0.12 * intensity;
          bg.gain.setValueAtTime(0.0001, now);
          bg.gain.exponentialRampToValueAtTime(peak, now + 0.08);
          bg.gain.exponentialRampToValueAtTime(0.0001, now + 7.5);
          const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
          if (pan) pan.pan.value = AzarDeAudio.tirar() * 1.4 - 0.7;
          [1, 2.76, 5.40].forEach((mult, i) => {
            const o = ctx.createOscillator(); o.type = 'sine';
            o.frequency.value = f0 * mult * (1 + (AzarDeAudio.tirar() - 0.5) * 0.004);
            const pg = ctx.createGain(); pg.gain.value = 1 / (i + 1.5);
            o.connect(pg); pg.connect(bg);
            o.start(now); o.stop(now + 8);
            o.onended = () => { try { o.disconnect(); pg.disconnect(); } catch (e) {} };
          });
          if (pan) { bg.connect(pan); pan.connect(g); } else { bg.connect(g); }
          seguirSiVivo(ctx, () => { try { bg.disconnect(); if (pan) pan.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'atmosphere-layer.js · strike'); } }, 8600);
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      seguirSiVivo(ctx, strike, 6000 + AzarDeAudio.tirar() * 12000);
    }
    seguirSiVivo(ctx, strike, 3000);
    return { node: g, setIntensity(x) { intensity = x; g.gain.setTargetAtTime(0.8 * x, ctx.currentTime, 1.0); } };
  }

  // SHEPARD — tono Shepard: ilusión de ascenso ETERNO (escalera infinita que siempre
  // sube). Osciladores espaciados una octava, deslizando hacia arriba en bucle, con una
  // campana gaussiana de volumen (fuerte en el centro, 0 en los extremos) → sensación de
  // elevarse sin fin = volar. Muy lento.
  function buildShepard(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2000; lp.connect(g);
    const N = 6, baseLog = Math.log2(55), rangeOct = 6, oscs = [];
    for (let i = 0; i < N; i++) {
      const o = ctx.createOscillator(); o.type = 'sine';
      const og = ctx.createGain(); og.gain.value = 0;
      o.connect(og); og.connect(lp); o.start();
      oscs.push({ o, og, phase: i / N });
    }
    function tick() {
      try {
        const t = (ctx.currentTime * 0.012) % 1;
        oscs.forEach((s) => {
          const p = (s.phase + t) % 1;
          s.o.frequency.setTargetAtTime(Math.pow(2, baseLog + p * rangeOct), ctx.currentTime, 0.05);
          const env = Math.exp(-Math.pow((p - 0.5) / 0.32, 2));
          s.og.gain.setTargetAtTime(env * 0.06, ctx.currentTime, 0.1);
        });
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      seguirSiVivo(ctx, tick, 120);
    }
    tick();
    return { node: g, setIntensity(x) { g.gain.setTargetAtTime(0.5 * x, ctx.currentTime, 1.5); } };
  }

  // CHOIR — coro etéreo de "aahs": síntesis de formantes vocales (700/1220/2600 Hz) sobre
  // 3 notas (tónica/quinta/octava) con 3 voces detune cada una = coro ancho y angelical,
  // entrando y saliendo con un swell lentísimo. El color celestial/espiritual.
  function buildChoir(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const breathe = ctx.createGain(); breathe.gain.value = 0.5; breathe.connect(g);
    const F = [{ f: 700, q: 9 }, { f: 1220, q: 11 }, { f: 2600, q: 12 }];
    const formants = F.map((spec) => {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = spec.f; bp.Q.value = spec.q; bp.connect(breathe); return bp;
    });
    [220, 329.6, 440].forEach((f, vi) => {
      [0, -7, 7].forEach((cents) => {
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.value = f; o.detune.value = cents + (AzarDeAudio.tirar() * 6 - 3);
        const og = ctx.createGain(); og.gain.value = 0.12 / (vi + 1);
        o.connect(og); formants.forEach((bp) => og.connect(bp));
        o.start();
      });
    });
    const swell = ctx.createOscillator(); swell.type = 'sine'; swell.frequency.value = 0.025;
    const swellG = ctx.createGain(); swellG.gain.value = 0.4;
    swell.connect(swellG); swellG.connect(breathe.gain); swell.start();
    return { node: g, setIntensity(x) { g.gain.setTargetAtTime(0.3 * x, ctx.currentTime, 1.8); } };
  }

  // CHIMES — campanillas/cascabeles: racimos esporádicos de tintineos agudos (pentatónico
  // C6+) con armónico metálico y cola corta, paneados, como un carillón al viento.
  function buildChimes(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    let intensity = 0;
    // VARIEDAD: antes 6 notas fijas (siempre la misma pentatónica) en racha cada
    // 8-24 s — "repetitivas, continuas y en todas las canciones". Ahora cada gesto
    // elige COLOR (pentatónica/hirajoshi/cuartal/dorio), REGISTRO (±1 octava),
    // FORMA (nota suelta, racha al azar, cascada asc/desc) y hay SEQUÍAS (40% de
    // turnos en silencio + esperas 3 veces más largas).
    const COLOR_SETS = [
      [1046.5, 1174.7, 1318.5, 1568, 1760, 2093],   // pentatónica mayor (la clásica)
      [1046.5, 1108.7, 1396.9, 1568, 1661.2],       // hirajoshi (lo lejano)
      [1046.5, 1396.9, 1864.7, 2489],               // cuartal (campanas huecas)
      [1046.5, 1174.7, 1244.5, 1568, 1760, 1864.7], // dorio (lo antiguo)
    ];
    // LEJANÍA: el aire absorbe los agudos — lowpass suave antes del bus.
    const lejania = ctx.createBiquadFilter(); lejania.type = 'lowpass';
    lejania.frequency.value = 2600; lejania.Q.value = 0.4; lejania.connect(g);
    function tinkle() {
      try {
        if (intensity > 0.02 && AzarDeAudio.tirar() > 0.4) {
          const now = ctx.currentTime;
          const escala = COLOR_SETS[(AzarDeAudio.tirar() * COLOR_SETS.length) | 0];
          const octava = [0.5, 1, 1, 2][(AzarDeAudio.tirar() * 4) | 0];
          const forma = AzarDeAudio.tirar(); // <0.35 nota suelta, <0.7 racha azar, resto cascada
          const n = forma < 0.35 ? 1 : 2 + (AzarDeAudio.tirar() * 3 | 0);
          const cascada = forma >= 0.7 ? (AzarDeAudio.tirar() < 0.5 ? 1 : -1) : 0;
          const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
          if (pan) { pan.pan.value = AzarDeAudio.tirar() * 1.6 - 0.8; pan.connect(lejania); }
          let idxCascada = cascada === 1 ? 0 : escala.length - 1;
          for (let i = 0; i < n; i++) {
            const t0 = now + i * (cascada ? 0.16 + AzarDeAudio.tirar() * 0.1 : 0.06 + AzarDeAudio.tirar() * 0.25);
            const idx = cascada ? Math.max(0, Math.min(escala.length - 1, idxCascada + cascada * i))
              : (AzarDeAudio.tirar() * escala.length) | 0;
            const f0 = escala[idx] * octava;
            const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f0;
            const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f0 * 2.76;
            const bg = ctx.createGain();
            const peak = 0.06 * intensity * (0.6 + AzarDeAudio.tirar() * 0.4); // agudos C6-C7: el oído los sobredimensiona
            bg.gain.setValueAtTime(0.0001, t0);
            bg.gain.exponentialRampToValueAtTime(peak, t0 + 0.005);
            bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2 + AzarDeAudio.tirar() * 1.5);
            const o2g = ctx.createGain(); o2g.gain.value = 0.3; o2.connect(o2g); o2g.connect(bg);
            o.connect(bg); bg.connect(pan || lejania);
            o.start(t0); o.stop(t0 + 3); o2.start(t0); o2.stop(t0 + 3);
            o.onended = () => { try { o.disconnect(); o2.disconnect(); o2g.disconnect(); bg.disconnect(); } catch (e) {} };
          }
          if (pan) seguirSiVivo(ctx, () => { try { pan.disconnect(); } catch (e) {} }, 4500);
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      seguirSiVivo(ctx, tinkle, 18000 + AzarDeAudio.tirar() * 52000);
    }
    seguirSiVivo(ctx, tinkle, 5000);
    return { node: g, setIntensity(x) { intensity = x; g.gain.setTargetAtTime(0.34 * x, ctx.currentTime, 0.8); } };
  }

  // RATTLESNAKE — serpiente de cascabel procedural: ráfagas secas de microgranos
  // irregulares, bandpass 2.2-5.5 kHz y paneo lateral. No usa samples: evita 404 y
  // permite que sea animal/ambiente, no "campanilla" musical.
  function buildRattlesnake(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1300; hp.Q.value = 0.5;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3600; bp.Q.value = 5.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6200; lp.Q.value = 0.35;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    hp.connect(bp); bp.connect(lp);
    if (pan) { lp.connect(pan); pan.connect(g); } else { lp.connect(g); }
    let intensity = 0;

    function burst() {
      try {
        if (intensity > 0.02 && currentMaster > 0.02 && AzarDeAudio.tirar() < 0.72) {
          const now = ctx.currentTime + AzarDeAudio.tirar() * 0.7;
          const dur = 0.38 + AzarDeAudio.tirar() * 1.35;
          const rate = 18 + AzarDeAudio.tirar() * 34;
          const grains = Math.max(8, Math.floor(dur * rate));
          if (pan) pan.pan.setTargetAtTime((AzarDeAudio.tirar() * 1.6) - 0.8, now, 0.08);
          bp.frequency.setTargetAtTime(2400 + AzarDeAudio.tirar() * 2600, now, 0.04);
          for (let i = 0; i < grains; i += 1) {
            const t0 = now + (i / rate) + (AzarDeAudio.tirar() - 0.5) * 0.018;
            const src = ctx.createBufferSource();
            src.buffer = whiteBuf;
            src.playbackRate.value = 1.8 + AzarDeAudio.tirar() * 2.2;
            const env = ctx.createGain();
            const peak = 0.032 * intensity * (0.55 + AzarDeAudio.tirar() * 0.8);
            const gd = 0.012 + AzarDeAudio.tirar() * 0.035;
            env.gain.setValueAtTime(0.0001, t0);
            env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + 0.003);
            env.gain.exponentialRampToValueAtTime(0.0001, t0 + gd);
            src.connect(env); env.connect(hp);
            src.start(t0, AzarDeAudio.tirar() * 1.5);
            src.stop(t0 + gd + 0.02);
            src.onended = () => { try { src.disconnect(); env.disconnect(); } catch (e) {} };
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      const desert = String(window.state && window.state.autoComposerGenre || '').toLowerCase() === 'nativeamerican';
      const base = desert ? 26000 : 52000;
      seguirSiVivo(ctx, burst, base + AzarDeAudio.tirar() * (desert ? 62000 : 110000));
    }
    seguirSiVivo(ctx, burst, 9000 + AzarDeAudio.tirar() * 14000);
    return {
      node: g,
      setIntensity(x) {
        intensity = Math.max(0, Math.min(1, Number(x) || 0));
        g.gain.setTargetAtTime(0.42 * intensity, ctx.currentTime, 0.9);
      },
    };
  }

  // PIANO — piano clásico suelto: frases breves (2-4 notas) modales con tono aditivo de
  // piano (armónicos + envolvente percusiva), lejano y esporádico (cada 12-34 s).
  function buildPiano(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(g);
    let intensity = 0;
    const NOTES = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3]; // C D E G A C D
    function pianoNote(f, t0, vel) {
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t0);
      bg.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel), t0 + 0.006);
      bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
      [1, 2, 3, 4].forEach((h) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * h;
        const og = ctx.createGain(); og.gain.value = 1 / (h * h * 1.2);
        o.connect(og); og.connect(bg);
        o.start(t0); o.stop(t0 + 2.4);
        o.onended = () => { try { o.disconnect(); og.disconnect(); } catch (e) {} };
      });
      bg.connect(lp);
      seguirSiVivo(ctx, () => { try { bg.disconnect(); } catch (e) {} }, 2700);
    }
    function phrase() {
      try {
        if (intensity > 0.02) {
          const now = ctx.currentTime;
          const n = 2 + (AzarDeAudio.tirar() * 3 | 0);
          let idx = (AzarDeAudio.tirar() * NOTES.length) | 0;
          for (let i = 0; i < n; i++) {
            idx = Math.max(0, Math.min(NOTES.length - 1, idx + ((AzarDeAudio.tirar() * 3 | 0) - 1)));
            const f = NOTES[idx] * (AzarDeAudio.tirar() < 0.3 ? 0.5 : 1);
            pianoNote(f, now + i * (0.5 + AzarDeAudio.tirar() * 0.7), 0.13 * intensity);
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      seguirSiVivo(ctx, phrase, 12000 + AzarDeAudio.tirar() * 22000);
    }
    seguirSiVivo(ctx, phrase, 8000);
    return { node: g, setIntensity(x) { intensity = x; g.gain.setTargetAtTime(0.8 * x, ctx.currentTime, 0.8); } };
  }

  // STEELDRUM — steel pan suave: timbre FM metálico (carrier sine + modulador
  // inarmónico ~3.1) y cola media. EVOLUCIÓN REAL ("falta más evolución de las
  // melodías"): en vez de un paseo aleatorio nuevo e idéntico cada vez, mantiene
  // un MOTIVO persistente que se TRANSFORMA gradualmente entre frases (mutación
  // de un delta, extensión/poda, inversión ocasional), el REGISTRO respira con
  // un arco lento de minutos, la DENSIDAD sigue la intensidad de la fase, y el
  // pool pentatónico se TRANSPONE a la tónica de la canción (no choca con el tono).
  function buildSteeldrum(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    let intensity = 0;
    const PENTA_SEMITONES = [0, 2, 4, 7, 9, 12, 14, 16]; // pentatónica mayor, 1.5 octavas
    let motifDeltas = [1, 2, -1];      // contorno persistente (índices del pool)
    let motifBaseIdx = 2;
    let registerPhase = AzarDeAudio.tirar() * Math.PI * 2; // arco lento de registro
    function tonicHz() {
      // Tónica viva de la canción (autoComposerPhraseRoot, MIDI) llevada a ~G4;
      // sin AutoDJ cae a G4 (392 Hz), el carácter original.
      const rootMidi = Number(window.state && window.state.autoComposerPhraseRoot);
      const pitchClass = Number.isFinite(rootMidi) ? ((rootMidi % 12) + 12) % 12 : 7;
      return 440 * Math.pow(2, (55 + pitchClass + 12 - 69) / 12); // octava de G4-F#5
    }
    function pan(f, t0, vel) {
      const car = ctx.createOscillator(); car.type = 'sine'; car.frequency.value = f;
      const mod = ctx.createOscillator(); mod.type = 'sine'; mod.frequency.value = f * 3.1;
      const modG = ctx.createGain(); modG.gain.value = f * 1.2;
      mod.connect(modG); modG.connect(car.frequency);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t0);
      bg.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel), t0 + 0.005);
      bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
      car.connect(bg); bg.connect(g);
      car.start(t0); mod.start(t0); car.stop(t0 + 1.8); mod.stop(t0 + 1.8);
      car.onended = () => { try { car.disconnect(); mod.disconnect(); modG.disconnect(); bg.disconnect(); } catch (e) {} };
    }
    function evolveMotif() {
      // Una transformación POR FRASE (gradual, nunca un motivo nuevo de golpe).
      const dice = AzarDeAudio.tirar();
      if (dice < 0.4 && motifDeltas.length) {
        // mutar un delta (±1)
        const i = (AzarDeAudio.tirar() * motifDeltas.length) | 0;
        motifDeltas[i] = Math.max(-3, Math.min(3, motifDeltas[i] + (AzarDeAudio.tirar() < 0.5 ? -1 : 1)));
      } else if (dice < 0.6 && motifDeltas.length < 6) {
        motifDeltas.push((AzarDeAudio.tirar() * 5 | 0) - 2);            // extender
      } else if (dice < 0.75 && motifDeltas.length > 2) {
        motifDeltas.splice((AzarDeAudio.tirar() * motifDeltas.length) | 0, 1); // podar
      } else if (dice < 0.85) {
        motifDeltas = motifDeltas.map((d) => -d);                 // inversión
      }
      // La base deriva despacio (respuesta un paso arriba/abajo del último arranque).
      motifBaseIdx = Math.max(0, Math.min(PENTA_SEMITONES.length - 2, motifBaseIdx + ((AzarDeAudio.tirar() * 3 | 0) - 1)));
    }
    function phrase() {
      try {
        if (intensity > 0.02) {
          const now = ctx.currentTime;
          const base = tonicHz();
          // Arco de registro: ±4 semitonos en una onda de ~4 minutos.
          registerPhase += 0.25 + AzarDeAudio.tirar() * 0.2;
          const registerShift = Math.round(Math.sin(registerPhase) * 2) * 2;
          evolveMotif();
          let idx = motifBaseIdx;
          const noteCount = Math.min(motifDeltas.length + 1, 2 + Math.round(intensity * 5));
          for (let i = 0; i < noteCount; i += 1) {
            if (i > 0) idx = Math.max(0, Math.min(PENTA_SEMITONES.length - 1, idx + motifDeltas[(i - 1) % motifDeltas.length]));
            const semis = PENTA_SEMITONES[idx] + registerShift;
            const f = base * Math.pow(2, semis / 12);
            // contorno de velocity: crece hacia el centro de la frase (respira).
            const arc = 1 - Math.abs((i / Math.max(1, noteCount - 1)) - 0.55) * 0.8;
            pan(f, now + i * (0.18 + AzarDeAudio.tirar() * 0.3), 0.08 * intensity * (0.7 + arc * 0.5));
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      // Densidad por intensidad: con la fase alta, frases más frecuentes.
      const gap = (10000 + AzarDeAudio.tirar() * 16000) * (1.25 - Math.min(1, intensity) * 0.5);
      seguirSiVivo(ctx, phrase, gap);
    }
    seguirSiVivo(ctx, phrase, 7000);
    return { node: g, setIntensity(x) { intensity = x; g.gain.setTargetAtTime(0.8 * x, ctx.currentTime, 0.8); } };
  }

  // HORNS — sección de metales (trompeta/sax) AMBIENTAL: tónica+quinta+octava con sawtooth
  // suaves detune por filtro cálido/lejano (lowpass 1500), entrando y saliendo con swell
  // lentísimo = metales que respiran a lo lejos. Nada de stabs, puro colchón ingrávido.
  function buildHorns(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const breathe = ctx.createGain(); breathe.gain.value = 0.5; breathe.connect(g);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.6;
    lp.connect(breathe);
    [220, 329.6, 440].forEach((f, vi) => {
      [0, -6, 6].forEach((cents) => {
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.value = f; o.detune.value = cents + (AzarDeAudio.tirar() * 5 - 2.5);
        const og = ctx.createGain(); og.gain.value = 0.1 / (vi + 1);
        o.connect(og); og.connect(lp); o.start();
      });
    });
    const swell = ctx.createOscillator(); swell.type = 'sine'; swell.frequency.value = 0.03;
    const swellG = ctx.createGain(); swellG.gain.value = 0.45;
    swell.connect(swellG); swellG.connect(breathe.gain); swell.start();
    return { node: g, setIntensity(x) { g.gain.setTargetAtTime(0.28 * x, ctx.currentTime, 2.0); } };
  }

  // BAGPIPESOLO — SOLO de gaita (chanter): una sola voz de caña (2 saw detune por formante
  // nasal) que toca una frase modal (mixolidia de gaita) con LEGATO GLIDING (la caña nunca
  // para, desliza entre notas) + ornamentos. Frase suelta cada 18-48 s sobre el bordón.
  function buildBagpipesolo(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    let intensity = 0;
    const SCALE = [220, 246.9, 277.2, 293.7, 329.6, 370, 392, 440]; // A mixolidia (A B C# D E F# G A)
    function phrase() {
      try {
        if (intensity > 0.02) {
          const now = ctx.currentTime;
          const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
          const o2 = ctx.createOscillator(); o2.type = 'sawtooth';
          const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 2.2;
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
          const env = ctx.createGain();
          const d2 = ctx.createGain(); d2.gain.value = 0.7;
          o1.connect(bp); o2.connect(d2); d2.connect(bp); bp.connect(lp); lp.connect(env); env.connect(g);
          // vibrato suave de caña
          const vib = ctx.createOscillator(); vib.frequency.value = 5; const vibG = ctx.createGain(); vibG.gain.value = 3;
          vib.connect(vibG); vibG.connect(o1.frequency); vibG.connect(o2.frequency);
          const n = 5 + (AzarDeAudio.tirar() * 5 | 0);
          let idx = 3 + (AzarDeAudio.tirar() * 3 | 0);
          let t = now + 0.05;
          env.gain.setValueAtTime(0.0001, now);
          env.gain.exponentialRampToValueAtTime(0.08 * intensity, now + 0.15);
          o1.frequency.setValueAtTime(SCALE[idx], now);
          o2.frequency.setValueAtTime(SCALE[idx] * 1.006, now);
          for (let i = 0; i < n; i += 1) {
            idx = Math.max(0, Math.min(SCALE.length - 1, idx + ((AzarDeAudio.tirar() * 5 | 0) - 2)));
            const f = SCALE[idx];
            o1.frequency.setTargetAtTime(f, t, 0.03);       // glide legato
            o2.frequency.setTargetAtTime(f * 1.006, t, 0.03);
            t += 0.25 + AzarDeAudio.tirar() * 0.5;
          }
          env.gain.setTargetAtTime(0.0001, t, 0.25);
          o1.start(now); o2.start(now); vib.start(now);
          o1.stop(t + 1.2); o2.stop(t + 1.2); vib.stop(t + 1.2);
          o1.onended = () => { try { o1.disconnect(); o2.disconnect(); d2.disconnect(); bp.disconnect(); lp.disconnect(); env.disconnect(); vib.disconnect(); vibG.disconnect(); } catch (e) {} };
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      seguirSiVivo(ctx, phrase, 18000 + AzarDeAudio.tirar() * 30000);
    }
    seguirSiVivo(ctx, phrase, 6000);
    // 0.8→0.45: la caña nasal también tiraba a "acordeón/fuelle alto". Más lejana.
    return { node: g, setIntensity(x) { intensity = x; g.gain.setTargetAtTime(0.45 * x, ctx.currentTime, 0.8); } };
  }

  // ORGAN — órgano de IGLESIA lejano: drawbars (fundamental+8ª+12ª+15ª) sosteniendo
  // un acorde modal que cambia lentísimo (20-40 s), attack de catedral. El "aliento"
  // del fuelle = LFO sutil de ganancia. Espiritual, no protagonista.
  function buildChurchOrgan(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const swell = ctx.createGain(); swell.gain.value = 0.6; swell.connect(g);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.connect(swell);
    // aliento del fuelle
    const breath = ctx.createOscillator(); breath.frequency.value = 0.07;
    const breathG = ctx.createGain(); breathG.gain.value = 0.12;
    breath.connect(breathG); breathG.connect(swell.gain); breath.start();
    const DRAWBARS = [1, 2, 3, 4]; // fundamental, 8ª, 12ª, 15ª
    const voces = [];
    // dos voces de acorde (raíz y 5ª) × drawbars
    [0, 7].forEach((semi) => {
      DRAWBARS.forEach((mult, di) => {
        const o = ctx.createOscillator();
        o.type = di === 0 ? 'triangle' : 'sine';
        const og = ctx.createGain(); og.gain.value = [0.30, 0.20, 0.10, 0.06][di];
        o.connect(og); og.connect(lp); o.start();
        voces.push({ o, semi, mult });
      });
    });
    const MODAL_ROOTS = [110, 98, 123.47, 87.31, 130.81]; // A2 G2 B2 F2 C3 — deriva modal
    let rootIdx = 0;
    function cambiarAcorde() {
      try {
        const root = MODAL_ROOTS[rootIdx % MODAL_ROOTS.length];
        rootIdx += 1 + ((AzarDeAudio.tirar() * 2) | 0);
        for (const v of voces) {
          const f = root * Math.pow(2, v.semi / 12) * v.mult;
          v.o.frequency.setTargetAtTime(f, ctx.currentTime, 6); // glide de catedral
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      seguirSiVivo(ctx, cambiarAcorde, 20000 + AzarDeAudio.tirar() * 20000);
    }
    cambiarAcorde();
    // 0.55→0.30: el órgano con fuelle sonaba a "acordeón muy alto" cuando salía el mood
    // litúrgico/medieval. Color espiritual LEJANO, no protagonista.
    return { node: g, setIntensity(x) { g.gain.setTargetAtTime(0.30 * x, ctx.currentTime, 2.5); } };
  }

  // LATIDO DE CORAZÓN (petición 2026-07-10, modo sueño): el arrullo más antiguo
  // que existe — lub-dub a ~54 ppm en seno de ~52 Hz (se SIENTE más que se oye).
  // Buffer procedural en loop (sin timers JS); presente solo en ALGUNAS canciones
  // (1 de cada 3, por songCounter) y más en la fase profunda, con fundidos largos.
  // Knob: window.SUENO_HEARTBEAT=false lo apaga; SUENO_HEARTBEAT_LEVEL el nivel.
  function buildHeartbeat(ctx) {
    const dur = 1.12;                                   // un ciclo ≈ 54 ppm
    const sr = ctx.sampleRate;
    const buf = ctx.createBuffer(1, Math.round(dur * sr), sr);
    const data = buf.getChannelData(0);
    const golpe = (t0, amp, decaySec) => {
      const n0 = Math.round(t0 * sr);
      const nDecay = Math.round(decaySec * sr);
      for (let i = 0; i < nDecay && n0 + i < data.length; i += 1) {
        const t = i / sr;
        const env = Math.min(1, t / 0.006) * Math.exp(-t / (decaySec * 0.35));
        // el pitch CAE levemente durante el golpe (58→46 Hz): el "thump" carnoso
        const f = 58 - 12 * Math.min(1, t / decaySec);
        // EL TOC (2026-10-08, auditoría: "el latido vive bajo 150 Hz: el altavoz de un móvil no
        // lo reproduce aunque esté encendido"). Un seno puro no tiene armónicos, así que abrir el
        // pasabajos (ver abajo) no le daba cuerpo: no había nada que dejar pasar. El golpe de un
        // corazón real es un sub que se siente MÁS un toc corto que se oye; aquí el toc son los
        // armónicos 4.º-6.º (≈200-350 Hz, donde un altavoz pequeño ya responde) con un decay
        // tres veces más corto que el grave: suenan solo en el ataque, como la pared del pecho,
        // y el sub sigue siendo el que se queda. Nivel bajo a propósito: no puede sonar a bombo.
        const envToc = Math.min(1, t / 0.004) * Math.exp(-t / (decaySec * 0.11));
        const toc = 0.22 * Math.sin(2 * Math.PI * 4 * f * t) + 0.14 * Math.sin(2 * Math.PI * 5 * f * t)
          + 0.08 * Math.sin(2 * Math.PI * 6 * f * t);
        data[n0 + i] += amp * (env * Math.sin(2 * Math.PI * f * t) + envToc * toc);
      }
    };
    golpe(0.0, 0.9, 0.20);     // lub
    golpe(0.30, 0.55, 0.16);   // dub
    const srcNode = ctx.createBufferSource();
    srcNode.buffer = buf; srcNode.loop = true;
    // Cada sesión un corazón levemente distinto (52-57 ppm), constante después.
    const ritmoDeLaSesion = 0.96 + AzarDeAudio.tirar() * 0.09;
    srcNode.playbackRate.value = ritmoDeLaSesion;
    // 140 → 190 Hz (07-29, oído: "los latidos no los he llegado a oír hoy"). El latido está
    // bien hecho —lub-dub con el pitch cayendo de 58 a 46 Hz, 54 ppm— pero ESO ES SUB-GRAVE:
    // en auriculares buenos se siente y en un portátil o un móvil el altavoz sencillamente
    // no lo reproduce. Un corazón real se SIENTE por el sub, pero para que se OIGA necesita
    // cuerpo en 100-200 Hz, que es donde vive el "toc". Abrir el lowpass a 190 deja pasar
    // ese cuerpo sin subir la fundamental ni convertirlo en un kick.
    // No se toca la rotación (suena en 2 de cada 3 canciones): que no esté siempre es parte
    // del diseño, y con esto se oirá cuando le toque. Knob: window.SUENO_HEARTBEAT_LP_HZ.
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    // 190 → 420 (10-08): con el toc ya hay armónicos que dejar pasar; por encima de 420 no hay
    // nada del latido, y el filtro sigue impidiendo que el ataque clickee.
    lp.frequency.value = Number.isFinite(Number(window.SUENO_HEARTBEAT_LP_HZ))
      ? Number(window.SUENO_HEARTBEAT_LP_HZ) : 420;
    lp.Q.value = 0.5;
    const g = ctx.createGain(); g.gain.value = 0;
    srcNode.connect(lp); lp.connect(g); srcNode.start();
    return {
      node: g,
      setIntensity(x) {
        const st = window.state || {};
        const esSueno = typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
        const song = Math.max(0, Math.round(Number(st.autoComposerSongCounter) || 0));
        const enEstaCancion = esSueno && (song % 3 !== 0);
        const motion = (enEstaCancion && typeof window.getIngravidezSleepMotion === 'function')
          ? window.getIngravidezSleepMotion(0) : null;
        // 0.7 → 0.85 fuera de la fase profunda: el latido es el ancla corporal del género
        // y en ligero/REM se quedaba por debajo del umbral una vez mezclado.
        const pesoFase = motion && motion.stage === 'deep' ? 1.0 : 0.85;
        const nivel = Number.isFinite(Number(window.SUENO_HEARTBEAT_LEVEL)) ? Number(window.SUENO_HEARTBEAT_LEVEL) : 0.94;   // 0.85→0.94 (r248, "un par de puntos más": gustan pero pedían algo más de cuerpo)
        const base = enEstaCancion ? nivel * pesoFase * x : 0;
        g.gain.setTargetAtTime(base, ctx.currentTime, 3.0);   // entra y sale MUY despacio
        // EL CORAZÓN SE CALMA con la noche (RelojDeSueno.calma, 0→1 en ~40 min): hasta un 12 %
        // más lento, de 52-57 a 46-50 ppm, el pulso de alguien que ya se ha dormido. Rampa de
        // muchos segundos: nadie debe poder oír el cambio, solo seguirlo.
        const calma = (esSueno && window.RelojDeSueno) ? window.RelojDeSueno.calma() : 0;
        srcNode.playbackRate.setTargetAtTime(ritmoDeLaSesion * (1 - 0.12 * calma), ctx.currentTime, 20);
      },
    };
  }

  // CAMPANARIO LEJANO (modo sueño): no es un instrumento ni un patrón. Es una
  // aparición rara — una o dos campanadas filtradas, con mucha cola, como un pueblo
  // perdido detrás de la niebla. Solo suena en algunas canciones para que conserve
  // carácter de recuerdo, no de campanillas.
  function buildDistantBells(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180; hp.Q.value = 0.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700; lp.Q.value = 0.45;
    const delay = ctx.createDelay(8); delay.delayTime.value = 2.8;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const wet = ctx.createGain(); wet.gain.value = 0.28;
    hp.connect(lp); lp.connect(g);
    lp.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(g);

    let intensity = 0;
    let buffer = null;
    let loading = false;
    let scheduled = false;
    const CAMPANA_URL = 'assets/multisamples/ready-lite/tubular-bells/C4.wav';

    function load() {
      if (buffer || loading) return;
      loading = true;
      decodificarUnaVez(ctx, CAMPANA_URL)
        .then((buf) => { buffer = buf; loading = false; })
        .catch(() => { loading = false; });
    }

    function shouldRingThisSong() {
      const st = window.state || {};
      const esSueno = typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
      if (!esSueno) return false;
      const song = Math.max(0, Math.round(Number(st.autoComposerSongCounter) || 0));
      return song % 5 === 3; // solo en alguna canción
    }

    function ringOne(when, midi, amp) {
      if (!buffer) return;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = Math.pow(2, (midi - 60) / 12);
      const env = ctx.createGain();
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const t = Math.max(ctx.currentTime + 0.02, when);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), t + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 8.5);
      if (pan) {
        pan.pan.value = -0.45 + AzarDeAudio.tirar() * 0.9;
        src.connect(env); env.connect(pan); pan.connect(hp);
      } else {
        src.connect(env); env.connect(hp);
      }
      src.start(t);
      src.stop(t + 9.0);
      src.onended = () => { try { src.disconnect(); env.disconnect(); if (pan) pan.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'atmosphere-layer.js · onended'); } };
    }

    function scheduleNext() {
      // Ver windgusts: la bandera es "hay cadena viva" y la cadena se re-arma siempre.
      // Liberarla aquí multiplicaba las cadenas una por cada pasada del bucle de 450 ms.
      if (!shouldRingThisSong() || intensity <= 0.001) {
        seguirSiVivo(ctx, scheduleNext, 45000 + AzarDeAudio.tirar() * 45000);
        return;
      }
      load();
      const now = ctx.currentTime + 0.5;
      const rootMidi = 48 + ((((Math.round(Number((window.state || {}).autoComposerPhraseRoot) || 48) % 12) + 12) % 12));
      const base = Math.max(48, Math.min(60, rootMidi));
      const amp = 0.045 * intensity * (0.72 + AzarDeAudio.tirar() * 0.25);
      ringOne(now, base, amp);
      if (AzarDeAudio.tirar() < 0.55) ringOne(now + 3.8 + AzarDeAudio.tirar() * 1.4, base + 7, amp * 0.72);
      seguirSiVivo(ctx, scheduleNext, 95000 + AzarDeAudio.tirar() * 95000);
    }

    return {
      node: g,
      setIntensity(x) {
        intensity = Math.max(0, Math.min(1, Number(x) || 0));
        g.gain.setTargetAtTime(intensity > 0 ? 0.72 : 0, ctx.currentTime, 3.5);
        if (intensity > 0 && !scheduled) {
          scheduled = true;
          load();
          seguirSiVivo(ctx, scheduleNext, 25000 + AzarDeAudio.tirar() * 50000);
        }
      },
    };
  }

  // SIERRA MUSICAL (musical saw) del modo SUEÑO (petición: "una sierra BIEN tocada para dormir").
  // Reutiliza el TIMBRE del subsistema Sawblade —parciales inarmónicos [1,2.7,5.4,8.1,11.2], la firma
  // metálica cantora— pero como VOZ MELÓDICA etérea: vibrato hondo y lento (~5 Hz, ±cents) + PORTAMENTO
  // (glissando entre notas, lo que convierte una sierra en "instrumento") + eco largo ("místicas y
  // lejanas"). Toca frases lentas (3-4 notas, ~3 s/nota) del motivo de sueño, en alguna canción, como
  // una aparición que te acompaña.
  function buildMusicalSaw(ctx) {
    const g = ctx.createGain(); g.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.5;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 170; hp.Q.value = 0.5;
    lp.connect(hp); hp.connect(g);
    // Eco largo y suave → "lejana" (como el campanario perdido).
    const delay = ctx.createDelay(4); delay.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.3;
    const wet = ctx.createGain(); wet.gain.value = 0.32;
    hp.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(g);

    const PARTIALS = [1, 2.7, 5.4, 8.1, 11.2];         // ratios inarmónicos = la firma de la sierra
    const PARTIAL_GAINS = [0.5, 0.2, 0.11, 0.07, 0.045]; // fundamental dominante + shimmer suave (dormir)
    let intensity = 0;
    let scheduled = false;
    const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

    function shouldPlayThisSong() {
      const st = window.state || {};
      const esSueno = typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
      if (!esSueno) return false;
      const song = Math.max(0, Math.round(Number(st.autoComposerSongCounter) || 0));
      return song % 2 === 0; // en ~la mitad de las canciones (aparición, no continua)
    }

    function playPhrase(when) {
      const st = window.state || {};
      const motion = (typeof window.getIngravidezSleepMotion === 'function') ? window.getIngravidezSleepMotion(0) : null;
      const rootPc = ((Math.round(Number(st.autoComposerPhraseRoot) || 48) % 12) + 12) % 12;
      let root = 55 + rootPc;                          // registro medio-agudo, cantábile
      while (root > 66) root -= 12; while (root < 50) root += 12;
      const shift = motion ? (Number(motion.motifShift) || 0) : 0;
      const grados = [0, 3, 7, 10, 7, 3];              // menor pentatónica, contorno que sube y baja
      const nNotas = 3 + Math.floor(AzarDeAudio.tirar() * 2);
      const durNota = 2.4 + AzarDeAudio.tirar() * 1.2;       // ~2.4-3.6 s/nota (lentísimo, de ensueño)
      const t0 = Math.max(ctx.currentTime + 0.1, when);
      const total = nNotas * durNota;
      const amp = 0.06 * Math.max(0.2, intensity) * (0.8 + AzarDeAudio.tirar() * 0.3);
      const env = ctx.createGain(); env.gain.value = 0.0001; env.connect(lp);
      const vib = ctx.createOscillator(); vib.type = 'sine'; vib.frequency.value = 4.8 + AzarDeAudio.tirar() * 0.8;
      const vibDepth = ctx.createGain(); vibDepth.gain.value = 16 + AzarDeAudio.tirar() * 8; // ±16-24 cents (vibrato de sierra)
      vib.connect(vibDepth);
      const firstFreq = midiToFreq(root + grados[0] + shift);
      const oscs = [], gains = [];
      PARTIALS.forEach((ratio, i) => {
        const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = firstFreq * ratio;
        vibDepth.connect(osc.detune);
        const og = ctx.createGain(); og.gain.value = PARTIAL_GAINS[i];
        osc.connect(og); og.connect(env);
        oscs.push(osc); gains.push(og);
      });
      // Envolvente de ARCO: entra y sale lentísima (bow).
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), t0 + 1.0);
      env.gain.setValueAtTime(Math.max(0.0002, amp), t0 + Math.max(1.2, total - 1.5));
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + total + 0.3);
      // PORTAMENTO: cada nota desliza a la siguiente (glissando de sierra).
      for (let k = 0; k < nNotas; k += 1) {
        const noteMidi = root + grados[k % grados.length] + shift;
        const f = midiToFreq(noteMidi);
        const tk = t0 + k * durNota;
        oscs.forEach((osc, i) => osc.frequency.setTargetAtTime(f * PARTIALS[i], tk, 0.4));
      }
      vib.start(t0); vib.stop(t0 + total + 0.5);
      oscs.forEach((osc) => { osc.start(t0); osc.stop(t0 + total + 0.5); });
      oscs[0].onended = () => {
        try { oscs.forEach((o) => o.disconnect()); gains.forEach((x) => x.disconnect()); vib.disconnect(); vibDepth.disconnect(); env.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      };
    }

    function scheduleNext() {
      // Ver windgusts: la bandera es "hay cadena viva" y la cadena se re-arma siempre.
      // Liberarla aquí multiplicaba las cadenas una por cada pasada del bucle de 450 ms.
      if (!shouldPlayThisSong() || intensity <= 0.001) {
        seguirSiVivo(ctx, scheduleNext, 40000 + AzarDeAudio.tirar() * 40000);
        return;
      }
      playPhrase(ctx.currentTime + 0.5);
      seguirSiVivo(ctx, scheduleNext, 60000 + AzarDeAudio.tirar() * 70000); // una frase cada ~1-2 min
    }

    return {
      node: g,
      setIntensity(x) {
        intensity = Math.max(0, Math.min(1, Number(x) || 0));
        g.gain.setTargetAtTime(intensity > 0 ? 0.8 : 0, ctx.currentTime, 3.0);
        if (intensity > 0 && !scheduled) {
          scheduled = true;
          seguirSiVivo(ctx, scheduleNext, 20000 + AzarDeAudio.tirar() * 40000);
        }
      },
    };
  }

  const BUILDERS = {
    wind: buildWind, windgusts: buildWindGusts, otherworlds: buildOtherworlds, rain: buildRain, ocean: buildOcean, night: buildNight, fire: buildFire, thunder: buildThunder, heartbeat: buildHeartbeat,
    musicalsaw: buildMusicalSaw,
    cosmic: buildCosmic, psychshimmer: buildPsychshimmer, deepspace: buildDeepspace, computer: buildComputer, radio: buildRadio, launch: buildLaunch, ancestral: buildAncestral,
    bowls: buildBowls, shepard: buildShepard, choir: buildChoir, chimes: buildChimes, rattlesnake: buildRattlesnake, piano: buildPiano, steeldrum: buildSteeldrum, horns: buildHorns, bagpipesolo: buildBagpipesolo, organ: buildChurchOrgan, distantbells: buildDistantBells,
    vinyl: (ctx) => buildSampleLoop(ctx, LOOP_FILES.vinyl),
    tape: (ctx) => buildSampleLoop(ctx, LOOP_FILES.tape),
    city: (ctx) => buildSampleLoop(ctx, LOOP_FILES.city),
    cosmicwaves: (ctx) => buildSampleLoop(ctx, LOOP_FILES.cosmicwaves),
    saturnradio: (ctx) => buildSampleLoop(ctx, LOOP_FILES.saturnradio),
  };

  function ensureBus(ctx) {
    if (bus) return bus;
    bus = ctx.createGain();
    busConectado = true;
    bus.gain.value = 0.0001;
    // Seguridad: recorta un poco los graves para no pelear con el bajo/kick.
    lowShelfSafety = ctx.createBiquadFilter();
    lowShelfSafety.type = 'highpass'; lowShelfSafety.frequency.value = 90; lowShelfSafety.Q.value = 0.4;
    bus.connect(lowShelfSafety);
    const out = window.busDelContexto(ctx, window.musicBus, window.masterBus);
    // ROTACIÓN ESTÉREO (#5): auto-panner lentísimo → todo el paisaje sonoro ORBITA despacio
    // alrededor de la cabeza (con cascos = sensación de ingravidez/movimiento sin dirección).
    // Opt-out / control: window.ATMOSPHERE_ROTATE = false ; ATMOSPHERE_ROTATE_AMOUNT (0..1).
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) {
      const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.033; // ~30 s/vuelta
      const amt = ctx.createGain();
      amt.gain.value = Math.max(0, Math.min(1, Number(window.ATMOSPHERE_ROTATE_AMOUNT) || 0.6));
      lfo.connect(amt); amt.connect(panner.pan); lfo.start();
      lowShelfSafety.connect(panner); panner.connect(out);
    } else {
      lowShelfSafety.connect(out);
    }
    return bus;
  }

  function build() {
    // ctx-check cross-context (ver kick-rumble): en el render offline el grafo se
    // reconstruye por trozo → bus/elementos del ctx viejo = capa muda. Reconstruir.
    const ctxAhora = getCtx();
    if (built && ctxRef === ctxAhora) return true;
    if (built && ctxRef !== ctxAhora) {
      cortarBuclesDelContextoViejo();
      built = false; bus = null;
      Object.keys(elements).forEach((k) => { delete elements[k]; });
    }
    const ctx = ctxAhora;
    if (!ctx) return false;
    ctxRef = ctx;
    if (!whiteBuf) makeNoiseBuffers(ctx);
    ensureBus(ctx);
    for (const name of Object.keys(BUILDERS)) {
      try {
        const el = BUILDERS[name](ctx);
        el.node.connect(bus);
        el.setIntensity(0);
        elements[name] = el;
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar elemento"); }
    }
    built = true;
    return true;
  }

  // ---------- MOODS por "canción": cada pocos minutos la atmósfera coge un carácter ----------
  // distinto (una más oceánica con ballenas protagonistas, otra cósmica, otra ancestral...).
  // Da variedad SIN salir del género: ponderan los elementos y la frecuencia de animales.
  let moodWeights = {};      // element -> multiplicador de intensidad
  let oneShotBoost = 1;      // frecuencia de animales (>1 = más a menudo)
  let oneShotLevelMul = 1;   // volumen de animales
  let moodRotatorStarted = false;
  // Cada mood DESTACA unos pocos elementos; el resto cae a __default (casi mudo) → así los
  // drones dramáticos (Shepard "despegue", cósmico...) aparecen y desaparecen por canción y
  // no es un muro constante. El lecho de naturaleza (wind/ocean/night) se mantiene presente.
  const MOODS = [
    { name: 'oceánica',  w: { __default: 0.0, ocean: 1.5, wind: 1.2, night: 0.8, choir: 0.5, thunder: 0.5, cosmic: 0.6 }, osBoost: 2.6, osLevel: 1.9 },
    // Cósmica REFORZADA (pedido "más ambiente cósmico"): drone cósmico + shimmer + Shepard
    // + deepspace más arriba; es el alma de "otra dimensión".
    // Cósmica: el "synth pesado" (horns sawtooth) FUERA — el usuario lo nota como sintetizador
    // que pesa. En su lugar manda la TELEMETRÍA de computadora + deepspace + shimmer envolvente.
    { name: 'cósmica',   w: { __default: 0.0, cosmic: 1.7, psychshimmer: 1.35, shepard: 1.6, deepspace: 1.6, computer: 1.5, radio: 1.2, cosmicwaves: 1.3, saturnradio: 1.0, wind: 0.6 }, osBoost: 0.9, osLevel: 0.9 },
    { name: 'psiconauta', w: { __default: 0.0, psychshimmer: 1.75, deepspace: 1.35, computer: 1.2, radio: 1.0, cosmicwaves: 1.1, saturnradio: 0.9, shepard: 1.1, cosmic: 0.95, night: 0.45 }, osBoost: 0.7, osLevel: 0.8 },
    { name: 'metales',   w: { __default: 0.0, horns: 1.5, choir: 1.0, bowls: 0.9, cosmic: 0.7, ocean: 0.6 },     osBoost: 0.9, osLevel: 1.0 },
    { name: 'ancestral', w: { __default: 0.0, ancestral: 1.5, bowls: 1.3, choir: 1.0, steeldrum: 0.9, bagpipesolo: 0.8, wind: 0.7, ocean: 0.6 }, osBoost: 0.9, osLevel: 1.0 },
    // MEDIEVAL/ESPIRITUAL: gaita lejana + órgano de iglesia + coro — "gaitas lejanas
    // y sonidos ancestrales / melodías medievales espirituales" (pedido a oído).
    { name: 'medieval',  w: { __default: 0.0, bagpipesolo: 0.9, organ: 0.8, choir: 0.9, ancestral: 0.6, wind: 0.7 }, osBoost: 0.7, osLevel: 0.9 },
    { name: 'litúrgica', w: { __default: 0.0, organ: 1.05, choir: 1.3, bowls: 0.8, night: 0.5 }, osBoost: 0.6, osLevel: 0.8 },
    { name: 'celeste',   w: { __default: 0.0, choir: 1.6, chimes: 1.1, steeldrum: 1.2, bowls: 1.1, wind: 0.6 }, osBoost: 0.8, osLevel: 0.9 },
    { name: 'clásica',   w: { __default: 0.0, piano: 1.8, chimes: 1.1, steeldrum: 1.0, choir: 0.9, organ: 0.7, wind: 0.6 }, osBoost: 0.7, osLevel: 0.9 },
    { name: 'nocturna',  w: { __default: 0.0, night: 1.5, wind: 1.3, ancestral: 0.9, ocean: 0.7, thunder: 0.45, rain: 0.4, cosmic: 0.7, deepspace: 0.6 }, osBoost: 1.4, osLevel: 1.1 },
    // TORMENTA lejana: lluvia + truenos en la niebla + viento + mar; los elementos no
    // listados en el género (rain/thunder) solo suenan donde están permitidos.
    // thunder procedural = rumble grave de FONDO (sutil); los truenos definidos los da
    // el sample thunder-distant (oneShot). osBoost alto = más truenos-sample.
    { name: 'tormenta',  w: { __default: 0.0, rain: 0.9, thunder: 0.6, wind: 0.9, ocean: 0.7, night: 0.6, cosmic: 0.7 }, osBoost: 1.6, osLevel: 1.0 },
  ];
  function rotateMood() {
    // Determinismo para evals/regresión: window.ATMOSPHERE_FORCE_MOOD = 'oceánica' clava el
    // mood — la lotería de moods domina el LUFS de los géneros atmosféricos y confunde los
    // diffs baseline↔cambio del render audit (--overrides del arnés lo fija al arranque).
    const forzado = typeof window.ATMOSPHERE_FORCE_MOOD === 'string'
      ? MOODS.find((x) => x.name === window.ATMOSPHERE_FORCE_MOOD) : null;
    const m = forzado || MOODS[(AzarDeAudio.tirar() * MOODS.length) | 0];
    moodWeights = m.w || {};
    oneShotBoost = m.osBoost || 1;
    oneShotLevelMul = m.osLevel || 1;
    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[Atmosphere] mood →', m.name);
  }
  function startMoodRotator() {
    if (moodRotatorStarted) return;
    moodRotatorStarted = true;
    rotateMood(); // mood inicial ya (no arrancar con TODO encendido = muro saturado)
    const loop = () => {
      try {
        const st = window.state || {};
        if (st.playing && window.ATMOSPHERE_ENABLED !== false) rotateMood();
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      window.setTimeout(loop, 180000 + AzarDeAudio.tirar() * 120000); // cada 3-5 min = una "canción"
    };
    window.setTimeout(loop, 30000);
  }

  // VIAJE de ingravidez: la atmósfera CRUZA de paleta ANCESTRAL (Tierra/cueva) a
  // CÓSMICA (confines del universo) siguiendo window.ingravidezJourney.phase01.
  // Los elementos arcaicos (coro, órgano, gaita, trueno ritual...) mandan al inicio
  // y se apagan al ascender; los siderales (cosmic, deepspace, shepard...) emergen
  // de la nada y dominan en el vacío. Ver ingravidez-journey.js.
  const JOURNEY_ANCESTRAL = new Set(['ancestral', 'organ', 'choir', 'horns', 'bagpipesolo', 'rain', 'thunder', 'ocean', 'night', 'fire']);
  const JOURNEY_COSMIC = new Set(['cosmic', 'deepspace', 'computer', 'radio', 'cosmicwaves', 'saturnradio', 'shepard', 'psychshimmer']);
  function journeyElementWeight(name, phase) {
    if (JOURNEY_ANCESTRAL.has(name)) return 1 - 0.85 * phase;   // arcaico: pleno en la Tierra
    if (JOURNEY_COSMIC.has(name)) return 0.15 + 0.95 * phase;   // sideral: emerge en el cosmos
    return 1; // wind y demás: puentes constantes entre ambos mundos
  }

  // Intensidad efectiva objetivo según género, knob de usuario y energía de sección.
  function computeTargetIntensity() {
    if (window.ATMOSPHERE_ENABLED === false) return { master: 0, perElement: {} };
    const st = window.state || {};
    if (!st.playing) return { master: 0, perElement: {} };
    const genre = String(activeGenreOverride || st.autoComposerGenre || 'mixed').toLowerCase();
    const cfg = perfilAtmosfera(genre);
    if (!cfg) return { master: 0, perElement: {} };

    const knob = clamp01(num(window.ATMOSPHERE_INTENSITY, 0.6));
    // Factor de sección "sutil/ocasional": energía baja → hacia el techo del rango.
    // Si no hay señal de energía viva, usamos la del género + una leve oscilación.
    const energy = liveEnergy(genre);
    const sectionFactor = clamp01(1 - (energy - 0.7) / 0.6); // energy 0.7→1.0 ; 1.3→0.0
    const [lo, hi] = cfg.range;
    const ranged = lo + (hi - lo) * sectionFactor; // intensidad dentro del rango del género
    let master = clamp01(ranged * (0.4 + 0.6 * knob)); // el knob escala (nunca a 0 del todo si knob>0)
    // MODO SUEÑO: más NATURALEZA — sube la presencia de la capa ambiental (viento/
    // mar/noche/lluvia/animales) para que el lecho natural envuelva. Ver ingravidez-sleep-mode.js.
    if (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode()) {
      const motion = (typeof window.getIngravidezSleepMotion === 'function')
        ? window.getIngravidezSleepMotion(Math.floor((Date.now() / 1000) / 8))
        : null;
      const breath = motion && Number.isFinite(Number(motion.breath)) ? Number(motion.breath) : 1;
      const stageMul = motion && motion.stage === 'deep' ? 1.28 : (motion && motion.stage === 'rem' ? 1.42 : 1.5);
      master = clamp01(master * stageMul * (0.94 + 0.08 * breath));
    }
    // MODO ÓRBITA: hay pulso que respetar — el colchón ambiental cede (~−5 dB;
    // medido 07-12: la atmósfera era TODO el brillo del suelo fuera-de-mixer,
    // centroide 1664→414 Hz al quitarla). Knob: ORBITA_AMBIENT (orbita-mode.js).
    if (typeof window.orbitaAmbientDuck === 'function') {
      master = clamp01(master * window.orbitaAmbientDuck());
    }

    const viaje = window.ingravidezJourney;
    const enViaje = genre === 'ingravidez' && viaje && viaje.active;
    const orbitaActiva = typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode();
    const fase = enViaje ? viaje.phase01 : 0;
    const perElement = {};
    for (const name of Object.keys(BUILDERS)) {
      const dW = moodWeights.__default != null ? moodWeights.__default : 1;
      let val = cfg.elements.includes(name)
        ? clamp01(master * (moodWeights[name] != null ? moodWeights[name] : dW))
        : 0;
      // Orbita no puede depender del mood aleatorio: si toca un mood con __default=0,
      // la nave queda muda y se pierde justo lo pedido (sideral + ordenador hablando).
      // Estos suelos son de IDENTIDAD, no decorativos: espacio profundo, radio cosmica
      // y consola viva siempre que el modo orbita esta activo.
      const paisajeDeLaCara = orbitaActiva ? window.OrbitaVacio?.paisajeDeLaCara?.() : null;
      if (paisajeDeLaCara && cfg.elements.includes(name)) {
        val = clamp01(master * window.OrbitaVacio.nivelDelSonido(paisajeDeLaCara, name));
      } else if (orbitaActiva && cfg.elements.includes(name)) {
        const sueloOrbital = {
          deepspace: 0.95,
          cosmicwaves: 0.78,
          saturnradio: 0.72,
          psychshimmer: 0.72,
          shepard: 0.45,
          computer: 0.92,
          radio: 0.62,
          cosmic: 0.58,
        };
        if (sueloOrbital[name] != null) val = Math.max(val, clamp01(master * sueloOrbital[name]));
      }
      // Sueño: el campanario lejano no pertenece al mood rotatorio; debe poder
      // aparecer como evento raro aunque el mood haya puesto __default=0.
      if (name === 'distantbells' && typeof window.isIngravidezSleepMode === 'function'
          && window.isIngravidezSleepMode() && cfg.elements.includes(name)) {
        val = clamp01(master * 0.42);
      }
      // Sueño: heartbeat y ráfagas también son eventos de estado, no "mood".
      // Deben sobrevivir al __default=0 de la rotación para no desaparecer.
      if ((name === 'heartbeat' || name === 'windgusts') && typeof window.isIngravidezSleepMode === 'function'
          && window.isIngravidezSleepMode() && cfg.elements.includes(name)) {
        val = clamp01(master * (name === 'heartbeat' ? 0.5 : 0.62));
      }
      // Sueño: la sierra musical es una aparición melódica, no "mood" — sobrevive al __default=0 de la rotación.
      if (name === 'musicalsaw' && typeof window.isIngravidezSleepMode === 'function'
          && window.isIngravidezSleepMode() && cfg.elements.includes(name)) {
        val = clamp01(master * 0.5);
      }
      if (name === 'otherworlds' && typeof window.isIngravidezSleepMode === 'function'
          && window.isIngravidezSleepMode() && cfg.elements.includes(name)) {
        const motion = (typeof window.getIngravidezSleepMotion === 'function')
          ? window.getIngravidezSleepMotion(Date.now() / 8000) : null;
        val = clamp01(master * (motion && motion.stage === 'rem' ? 0.42 : 0.28));
      }
      // LAUNCH: los eventos de despegue/aterrizaje son del VIAJE, no del mood — deben poder
      // sonar en cualquier carácter. Ignora moodWeights y la fase (su nivel lo da el evento).
      if (name === 'launch' && cfg.elements.includes(name)) val = clamp01(master * 0.9);
      // VIAJE: cruce ancestral→cósmico por fase (solo ingravidez).
      else if (enViaje && val > 0) val = clamp01(val * journeyElementWeight(name, fase));
      perElement[name] = val;
    }
    return { master, perElement };
  }

  // Energía viva: usa la sección actual si está disponible; si no, energía del
  // género con una leve oscilación temporal (oleadas) para que "respire".
  function liveEnergy(genre) {
    const st = window.state || {};
    // Campos REALES de sección del AutoDJ (autoComposerBandSection / autoComposerMacroPhase);
    // los antiguos (autoComposerMacroSection/currentSection/songSection) no existen → la
    // modulación por sección (break/drop) nunca se activaba. Se mantienen como fallback.
    const section = String(st.autoComposerBandSection || st.autoComposerMacroPhase
      || st.autoComposerMacroSection || st.currentSection || st.songSection || '').toLowerCase();
    const SECTION_E = { intro: 0.7, break: 0.7, breakdown: 0.68, outro: 0.7, verse: 0.9, build: 1.05, buildup: 1.05, drop: 1.25, chorus: 1.15 };
    if (section && SECTION_E[section] != null) return SECTION_E[section];
    // sin sección: energía base del género + respiración lenta (~40 s)
    const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    const breathe = Math.sin(t * (2 * Math.PI / 40)) * 0.12;
    return genreEnergy(genre) + breathe;
  }

  // Render OFFLINE de la cama continua a los pesos dados: mismos BUILDERS sobre un
  // OfflineAudioContext → la misma señal, muestra a muestra (los AudioBuffers de ruido
  // compartidos son válidos entre contextos). Se descarta el warmup (los setTargetAtTime
  // lentos llegan a régimen) y la cola se funde equal-power sobre la cabeza: el salto de
  // fase de los LFOs lentísimos queda enmascarado — en texturas estocásticas la costura
  // suena a una "oleada" más. Cada render además re-tira los Math.random de construcción
  // (detunes, jitter) → cada cama es una variante fresca, no una fotocopia.
  async function renderFrozenBed(pesos) {
    const sr = ctxRef.sampleRate;
    const totalSec = FREEZE_WARMUP_SEC + FREEZE_LOOP_SEC + FREEZE_XFADE_SEC;
    const off = new OfflineAudioContext(2, Math.ceil(totalSec * sr), sr);
    const suma = off.createGain();
    suma.connect(off.destination);
    for (const name of Object.keys(pesos)) {
      const el = BUILDERS[name](off);
      el.node.connect(suma);
      el.setIntensity(pesos[name]);
    }
    const rendered = await off.startRendering();
    const loopLen = Math.floor(FREEZE_LOOP_SEC * sr);
    const xfLen = Math.floor(FREEZE_XFADE_SEC * sr);
    const warmLen = Math.floor(FREEZE_WARMUP_SEC * sr);
    const loopBuf = ctxRef.createBuffer(2, loopLen, sr);
    for (let ch = 0; ch < 2; ch += 1) {
      const src = rendered.getChannelData(ch);
      const dst = loopBuf.getChannelData(ch);
      for (let i = 0; i < loopLen; i += 1) dst[i] = src[warmLen + i];
      for (let i = 0; i < xfLen; i += 1) {
        const fase = (i / xfLen) * Math.PI / 2;
        dst[i] = dst[i] * Math.sin(fase) + src[warmLen + loopLen + i] * Math.cos(fase);
      }
    }
    return loopBuf;
  }

  function pesosCongelables(perElement) {
    const pesos = {};
    for (const name of FREEZE_ELEMENTOS) {
      if (perElement[name] > 0.001) pesos[name] = perElement[name];
    }
    return pesos;
  }

  function derivaPesos(anteriores, nuevos) {
    if (!anteriores || !nuevos) return 1;
    let deriva = 0;
    const claves = new Set(Object.keys(anteriores).concat(Object.keys(nuevos)));
    claves.forEach((k) => { deriva = Math.max(deriva, Math.abs((anteriores[k] || 0) - (nuevos[k] || 0))); });
    return deriva;
  }

  function pararFrozenBed(fadeSec) {
    if (!frozenBed.ganancia) return;
    const gananciaVieja = frozenBed.ganancia;
    const fuenteVieja = frozenBed.fuente;
    try { gananciaVieja.gain.setTargetAtTime(0.0001, ctxRef.currentTime, fadeSec || 0.8); } catch (e) { window.RedDeFallos?.avisar(e, 'setTargetAtTime'); }
    setTimeout(() => {
      try { if (fuenteVieja) fuenteVieja.stop(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { gananciaVieja.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    }, ((fadeSec || 0.8) * 5 + 0.5) * 1000);
    frozenBed.fuente = null; frozenBed.ganancia = null; frozenBed.pesos = null;
  }

  function actualizarFrozenBed(perElement) {
    if (!ctxRef || !bus || typeof OfflineAudioContext === 'undefined') return;
    const pesos = pesosCongelables(perElement);
    if (!Object.keys(pesos).length) { if (frozenBed.fuente) pararFrozenBed(1.0); return; }
    if (frozenBed.rendering) return;
    if (frozenBed.fuente) {
      if (derivaPesos(frozenBed.pesos, pesos) <= FREEZE_REND_DELTA) return;
      if (Date.now() - frozenBed.ultimoRenderMs < FREEZE_MIN_RERENDER_MS) return;
    }
    frozenBed.rendering = true;
    renderFrozenBed(pesos).then((loopBuf) => {
      frozenBed.rendering = false;
      frozenBed.ultimoRenderMs = Date.now();
      if (!freezeHabilitado() || !bus || !ctxRef) return;
      const anterior = { fuente: frozenBed.fuente, ganancia: frozenBed.ganancia };
      const fuente = ctxRef.createBufferSource();
      fuente.buffer = loopBuf; fuente.loop = true;
      const ganancia = ctxRef.createGain();
      ganancia.gain.value = 0.0001;
      fuente.connect(ganancia); ganancia.connect(bus);
      fuente.start();
      // Entrada suave (τ≈2s): mientras, los elementos vivos se apagan con su propio fade
      // → cruce cama-viva→cama-congelada sin escalón.
      if (!frozenBed.abVivo) ganancia.gain.setTargetAtTime(1, ctxRef.currentTime, 2.0);
      // Diagnóstico: RMS de la cama (muestreado a saltos) — verifica que el render no salió mudo.
      const datos = loopBuf.getChannelData(0);
      let sumaCuadrados = 0, muestras = 0;
      for (let i = 0; i < datos.length; i += 32) { sumaCuadrados += datos[i] * datos[i]; muestras += 1; }
      frozenBed.rms = muestras ? Math.sqrt(sumaCuadrados / muestras) : 0;
      frozenBed.fuente = fuente; frozenBed.ganancia = ganancia; frozenBed.pesos = pesos;
      if (anterior.ganancia) {
        try { anterior.ganancia.gain.setTargetAtTime(0.0001, ctxRef.currentTime, 2.0); } catch (e) { window.RedDeFallos?.avisar(e, 'setTargetAtTime'); }
        setTimeout(() => {
          try { anterior.fuente && anterior.fuente.stop(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          try { anterior.ganancia.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        }, 11000);
      }
      if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[Atmosphere] cama congelada activa:', pesos);
    }).catch((err) => {
      frozenBed.rendering = false;
      console.warn('[Atmosphere] render de la cama congelada falló (se sigue en vivo):', err);
    });
  }

  function applyTargets() {
    if (!built) return;
    const { master, perElement } = computeTargetIntensity();
    currentMaster = master;
    if (ctxRef && bus) {
      // Boost global de la capa: el nivel salía como master² (bus×master + elemento×master)
      // → demasiado bajo. Subimos el bus para que la atmósfera se oiga de verdad.
      const busLevel = Math.min(1.05, Math.max(0.0001, master) * 1.6);
      bus.gain.setTargetAtTime(busLevel, ctxRef.currentTime, 0.7);
      // PODA POR DESCONEXIÓN (auditoría 07-15 "algo se chupa la CPU"): los 58 osciladores
      // + 12 loops + 7 delays de la capa seguían PROCESANDO a gain 0 en todos los géneros
      // tras la primera construcción. Con master ~0, tras la cola del fade se desconecta
      // el bus (Chrome no renderiza subgrafos sin camino a destination); al volver a un
      // género con atmósfera se reconecta ANTES de subir el nivel.
      if (master <= 0.001) {
        if (busConectado && !busPodaTimer) {
          busPodaTimer = setTimeout(() => {
            busPodaTimer = null;
            if (currentMaster > 0.001 || !bus || !lowShelfSafety) return;
            try { bus.disconnect(lowShelfSafety); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
            busConectado = false;
          }, 5000);
        }
      } else {
        if (busPodaTimer) { clearTimeout(busPodaTimer); busPodaTimer = null; }
        if (!busConectado && lowShelfSafety) {
          try { bus.connect(lowShelfSafety); } catch (e) { window.RedDeFallos?.avisar(e, 'connect'); }
          busConectado = true;
        }
      }
    }
    // CONGELADO: con la cama pre-renderizada sonando, los elementos que cubre van a 0 en
    // vivo (y la poda por elemento los desconecta) — el buffer los sustituye 1:1.
    const freezeActivo = freezeHabilitado() && master > 0.001;
    if (freezeActivo) actualizarFrozenBed(perElement);
    else if (frozenBed.fuente) pararFrozenBed(1.0);
    for (const name of Object.keys(elements)) {
      const el = elements[name];
      let objetivo = perElement[name] || 0;
      if (freezeActivo && !frozenBed.abVivo && frozenBed.pesos && frozenBed.pesos[name] != null) objetivo = 0;
      if (objetivo > 0.001) {
          // Reconectar ANTES de subir el nivel (mismo orden que la poda del bus).
          if (el.podaTimer) { clearTimeout(el.podaTimer); el.podaTimer = null; }
          if (el.desconectado) {
            try { el.node.connect(bus); } catch (e) { window.RedDeFallos?.avisar(e, 'connect'); }
            el.desconectado = false;
          }
        } else if (!el.desconectado && !el.podaTimer) {
          el.podaTimer = setTimeout(() => {
            el.podaTimer = null;
            if (!el || el.ultimoObjetivo > 0.001 || el.desconectado) return;
            try { el.node.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
            el.desconectado = true;
          }, ELEMENT_PRUNE_ESPERA_MS);
        }
      el.ultimoObjetivo = objetivo;
      try { el.setIntensity(objetivo); } catch (e) { window.RedDeFallos?.avisar(e, 'setIntensity'); }
    }
  }

  // ---------- one-shots de animales (samples reales) ----------
  const oneShotBuffers = {};   // key -> AudioBuffer | 'loading' | 'error'
  let oneShotScheduled = false;

  function loadOneShot(key) {
    const ctx = getCtx();
    const url = ONESHOT_FILES[key];
    if (!ctx || !url) return;
    if (oneShotBuffers[key]) return; // ya cargado / cargando / error reciente
    oneShotBuffers[key] = 'loading';
    // Un fallo dejaba 'error' para siempre (y sin mirar r.ok, un 404 decodificaba HTML y acababa igual): ese animal
    // callaba toda la sesión tras un corte de red. Ahora se olvida a los 30 s y se vuelve a pedir. Decodifica en el
    // contexto vivo si lo hay: en la radio el de getCtx() puede ser un offline ya terminado (decodeAudioData rechaza).
    const ctxDeDecodificar = (window.__decodeAudioCtx && window.__decodeAudioCtx.state !== 'closed') ? window.__decodeAudioCtx : ctx;
    esperarSitioDeFondo()
      .then(() => fetch(url, opcionesDeFondo()))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('one-shot ' + key + ': ' + r.status))))
      .then((ab) => ctxDeDecodificar.decodeAudioData(ab))
      .then((buf) => { oneShotBuffers[key] = buf; })
      .catch((error) => {
        oneShotBuffers[key] = 'error';
        window.RedDeFallos?.anotar(error, 'atmósfera: cargar ' + key);
        setTimeout(() => { if (oneShotBuffers[key] === 'error') delete oneShotBuffers[key]; }, 30000);
      });
  }

  function ensureGenreOneShotsLoaded(genre) {
    const cfg = perfilAtmosfera(genre);
    if (!cfg || !cfg.oneShots) return;
    for (const key of cfg.oneShots) loadOneShot(key);
  }


  // ── NIVEL POR SAMPLE: LA CAUSA DE "NO SE OYEN LOS LOBOS" (2026-09-05) ──────────
  // Medido con ffmpeg sobre los 36 mp3 (npm run adornos): hay **22 dB de dispersión**
  // entre el más flojo y el más fuerte — whale-momcalf −30,7 dB de media y
  // nasa-enceladus −8,4. Y el motor los multiplicaba a TODOS por el mismo pico. Con una
  // ganancia común y esa dispersión, elijas la que elijas unos desaparecen y otros
  // cantan: es UNA sola causa para las dos quejas del usuario a la vez ("los lobos y
  // búhos no se oyen" y "hay uno cutre que asoma"). Es el patrón de
  // [[loudness-del-banco-no-del-gobierno]]: el material manda sobre el gobierno.
  //
  // Compensación por sample hasta una referencia común (−20 dB de media, la mediana del
  // parque), acotada a ±8 dB para no reventar un sample flojo ni matar uno fuerte. Los
  // números salen de la MEDIDA, no del oído: para regenerarlos, `npm run adornos`.
  // Límite conocido: la media incluye el silencio del archivo, así que un sample con
  // mucha cola queda ligeramente sobre-compensado. Se prefiere eso a seguir a ciegas.
  const NIVEL_MEDIDO_DB = {
    'whale-momcalf': -30.7, 'whale-fin-pulse': -29.1, 'whale-breath': -27.5,
    'tape-hiss': -27.4, 'vinyl-crackle': -27.3, 'whale-calf': -25.4,
    'singing-bowl': -24.6, 'crowd-walla': -24.0, 'whale-moo': -23.9,
    'whale-whup': -23.8, 'whale-blue-south': -23.5, 'crowd-cheer': -23.4,
    'whale-minke': -23.1, 'whale-song': -22.9, 'city-night': -22.8,
    'wolf-distant': -22.4, 'thunder-crack': -21.5, 'whale-blue-west': -21.5,
    'nasa-whistler': -21.4, 'whale-humpback-song': -21.3, 'wolf-howl': -21.3,
    'whale-blue-atlantic': -20.2, 'choir-ethereal': -19.9, 'owl-hoot': -19.8,
    'whale-52hz': -19.7, 'whale-blue-pacific': -19.7, 'nasa-saturn-radio': -19.5,
    'thunder-roll': -19.3, 'whale-low': -18.8, 'thunder-distant': -18.4,
    'wind-cosmic': -18.3, 'nasa-jupiter': -17.4, 'gong-deep': -14.0,
    'nightingale': -13.5, 'loon-call': -13.2, 'nasa-enceladus': -8.4,
    // Pájaros y naturaleza (11-04): cortadas ya a −20 de media; las que se quedan por debajo
    // son las de llamada aislada, cuyo pico manda (≤ −1 dBFS) antes que la media.
    'blackbird': -20.0, 'robin': -20.8, 'wood-thrush': -26.0, 'dawn-chorus': -20.8, 'spring-birds': -20.0, 'cuckoo': -20.5,
    'skylark': -20.0, 'skylark-wind': -20.0, 'curlew': -28.9, 'seagulls': -20.9, 'seagulls-beach': -20.0, 'raven': -20.0,
    'crow': -20.0, 'crows': -20.0, 'eagle': -20.0, 'buzzard': -22.9, 'buzzards-wind': -20.5, 'sparrows': -25.1,
    'dove': -21.0, 'wren': -20.0, 'nightjar': -20.0, 'jungle-birds': -20.5, 'parrots': -22.7, 'cacique': -23.4,
    'koel': -22.5, 'peacock': -20.0, 'peacock-2': -20.9, 'bengal-birds': -25.2, 'frogs': -20.0, 'frogs-crickets': -21.0,
    'toad': -23.2, 'crickets': -20.0, 'brook': -21.3, 'stream': -20.0, 'sheep-bells': -21.7, 'cowbells': -20.0,
    'goat-bells': -25.6, 'farm-hens': -22.7, 'coyotes': -20.5,
  };
  const REFERENCIA_DB = -20;
  function compensacionDeSample(key) {
    const medido = NIVEL_MEDIDO_DB[key];
    if (!Number.isFinite(medido)) return 1;
    const correccionDb = Math.max(-8, Math.min(8, REFERENCIA_DB - medido));
    return Math.pow(10, correccionDb / 20);
  }

  function playOneShot(key, intensity, opts) {
    const ctx = getCtx();
    const buf = oneShotBuffers[key];
    if (!ctx || !bus || !buf || typeof buf === 'string' || bus.context !== ctx) return;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      // rate opcional: la RESPUESTA de otra ballena llega con otro tono (diálogo).
      if (opts && Number.isFinite(Number(opts.rate))) src.playbackRate.value = Math.max(0.5, Math.min(2, Number(opts.rate)));
      const g = ctx.createGain();
      // En INGRAVIDEZ nada debe asustar ni romper el viaje: cualquier one-shot (gong,
      // trueno, cuenco) entra como una OLA, sin transitorio/golpe — ataque MUY lento y
      // nivel más bajo. En el resto de géneros, el ataque normal (algo de pegada).
      const genreActual = String(activeGenreOverride || (window.state && window.state.autoComposerGenre) || '').toLowerCase();
      const flotante = genreActual === 'ingravidez';
      // Nivel bajo y escalado por intensidad: van MUY por debajo de los elementales.
      // opts.peakMul (2026-07-10 "las ballenas no suenan nunca"): la intensidad
      // satura en la fórmula (suelo 0.4) — el protagonismo real se da en el PICO.
      const peakMul = (opts && Number.isFinite(Number(opts.peakMul))) ? Math.max(0.1, Math.min(4, Number(opts.peakMul))) : 1;
      // PESO POR GÉNERO (07-29, oído: "los lobos y búhos de dark me gustan pero no se oyen
      // apenas"). El pico base está calibrado para los géneros SILENCIOSOS —en un ambient,
      // 0.22 ya asoma—, pero en uno denso como dark, con kick, bajo, stab y pad encima, ese
      // mismo nivel queda enterrado. No es que la fauna esté mal puesta: es que compite con
      // una mezcla mucho más llena. Se escala solo donde hace falta; los flotantes y
      // atmosféricos se quedan como están, que ahí ya se oyen.
      // SUBIDO Y AMPLIADO (2026-09-05, oído: "siguen sin oírse lobos y búhos"). Dos cosas
      // pasaban a la vez y la primera tapaba a la segunda: (1) la dispersión de 22 dB entre
      // samples, ya corregida arriba con NIVEL_MEDIDO_DB — pero eso solo le daba +2,4 dB al
      // lobo, insuficiente; y (2) esta tabla, que se quedaba corta Y solo cubría OCHO
      // géneros: jungle, edm, festival, dnb, dubstep, breakbeat, psytrance y goa tienen
      // mezclas igual de llenas y salían a peso 1. Los pesos suben ~1,6× sobre los de julio
      // (que ya nacieron de esta misma queja y se quedaron cortos: a −30 dBFS un adorno no
      // compite con kick, bajo, stab y pad). Criterio: peso por DENSIDAD de la mezcla, que
      // es lo que decide si un adorno se oye — los de mezcla vacía no lo necesitan.
      const PESO_FAUNA = { dark: 2.8, industrial: 2.6, cinematic: 2.2, lofi: 2.0, house: 2.2, techno: 2.2, trance: 2.2,
        jungle: 2.4, drumandbass: 2.4, dubstep: 2.4, edm: 2.2, festival: 2.2, breakbeat: 2.2,
        psytrance: 2.2, goa: 2.2, acid: 2.2, minimal: 2.0, hardtechno: 2.4,
        celtic: 1.6, flamenco: 1.6, nativeamerican: 1.6, medieval: 1.6, world: 1.6,
        arabic: 1.6, indian: 1.6, chillout: 1.3, newage: 1.2,
        // ingravidez cubre también sueño y órbita (son el mismo género con flag). Se quedó
        // fuera del reparto anterior por descuido, y es justo donde el ambiente NO es
        // decorado sino el protagonista: si el búho no se oye, no hay nada que lo sustituya.
        // 1.6 y no 1.8 porque aquí la mezcla es mucho más vacía: el mismo empujón se nota más.
        ingravidez: 2.0 };
      const generoFauna = String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
      const pesoGenero = (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode())
        ? 1.9 : (PESO_FAUNA[generoFauna] || 1);
      // Knob para calibrar EN VIVO sin recompilar (el usuario escucha en móvil, donde no
      // hay consola cómoda para bisecar): window.ATMOSPHERE_ONESHOT_MUL.
      const mulUsuario = Number.isFinite(Number(window.ATMOSPHERE_ONESHOT_MUL))
        ? Math.max(0, Math.min(4, Number(window.ATMOSPHERE_ONESHOT_MUL))) : 1;
      const peak = (flotante ? 0.12 : 0.22) * (0.4 + 0.6 * clamp01(intensity)) * peakMul * pesoGenero
        * compensacionDeSample(key) * mulUsuario;
      const dur = buf.duration;
      // Ataque: en ingravidez 0.8–2.2 s (disuelve el golpe en una entrada suave);
      // en el resto, rápido (≤0.8 s).
      const ataque = flotante ? Math.min(2.2, Math.max(0.8, dur * 0.4)) : Math.min(0.8, dur * 0.15);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + ataque);
      g.gain.setValueAtTime(peak, now + Math.max(ataque + 0.05, dur * 0.7));
      g.gain.linearRampToValueAtTime(0.0001, now + dur);
      src.connect(g); g.connect(bus);
      src.start(now);
      src.stop(now + dur + 0.05);
      src.onended = () => { try { src.disconnect(); g.disconnect(); } catch (e) {} };
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  // Afinación de la ballena a la tónica de la canción (solo modo sueño).
  // Por qué: siete de las voces nuevas son tonos casi puros y sostenidos de 15-20 s. Una
  // sola (whale-low) nunca chocó, pero con nueve sonando sobre el drone —que SÍ está
  // afinado a la tónica— la probabilidad de un semitono contra el bordón deja de ser
  // anecdótica: un batido grave de veinte segundos no es atmósfera, es un zumbido.
  // Se mueve la ballena, como mucho, media octava (el clamp de playOneShot es ±1 octava)
  // y a la pitch class de la tónica, con lo que el arrullo pasa a formar parte del acorde.
  function rateBallenaAfinada(key) {
    const hzBase = BALLENA_HZ[key];
    if (!hzBase) return null;
    const st = window.state || {};
    const gradoFrase = Number(st.autoComposerPhraseRoot) + (Number(st.autoComposerKeyShift) || 0);
    if (!Number.isFinite(gradoFrase)) return null;
    const claseTonica = (((Math.round(gradoFrase) % 12) + 12) % 12);
    const midiBase = 69 + 12 * Math.log2(hzBase / 440);
    // Octava más cercana a la nota natural del sample → el transporte nunca pasa de ±6
    // semitonos y la ballena no se vuelve ni fangosa ni "ardilla".
    const midiDestino = claseTonica + 12 * Math.round((midiBase - claseTonica) / 12);
    return Math.pow(2, (midiDestino - midiBase) / 12);
  }

  // Scheduler ESPACIADO: cada cierto tiempo (15-55 s, algo más frecuente con
  // intensidad alta) dispara UN animal del género actual. Sutil y ocasional.
  function startOneShotScheduler() {
    if (oneShotScheduled) return;
    oneShotScheduled = true;
    const tick = () => {
      let waitMs = 25000;
      try {
        const st = window.state || {};
        if (built && window.ATMOSPHERE_ENABLED !== false && st.playing && currentMaster > 0.05) {
          const genre = String(activeGenreOverride || st.autoComposerGenre || '').toLowerCase();
          const cfg = perfilAtmosfera(genre);
          if (cfg && cfg.oneShots && cfg.oneShots.length) {
            ensureGenreOneShotsLoaded(genre);
            const ready = cfg.oneShots.filter((k) => oneShotBuffers[k] && typeof oneShotBuffers[k] !== 'string');
            if (ready.length) {
              // En mood oceánica (osBoost alto) las BALLENAS pasan a protagonistas.
              let pool = ready;
              // MODO SUEÑO: fuera los TRUENOS (transientes que despiertan) y sesgo a
              // NATURALEZA — animales/agua/viento/noche pasan a protagonistas, ignorando
              // el sesgo de viaje cósmico de abajo. Ver ingravidez-sleep-mode.js.
              const _sleepNat = (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode());
              const sleepMotion = _sleepNat && typeof window.getIngravidezSleepMotion === 'function'
                ? window.getIngravidezSleepMotion(Date.now() / 8000)
                : null;
              if (_sleepNat) {
                const sinTrueno = pool.filter((k) => !/thunder/.test(k));
                if (sinTrueno.length) pool = sinTrueno;
                const naturaleza = pool.filter((k) => /whale|loon|nightingale|owl|wind|ocean|rain|night|cricket/.test(k));
                if (naturaleza.length) pool = naturaleza;
                if (sleepMotion && sleepMotion.stage === 'deep') {
                  // fase profunda: solo lo GRAVE y respiratorio (whale-breath = el
                  // wheeze-blow real: respiración lenta que arrastra a la del durmiente)
                  const profundas = pool.filter((k) => BALLENAS_GRAVES.test(k) || /ocean|wind|rain/.test(k));
                  if (profundas.length) pool = profundas;
                } else if (sleepMotion && sleepMotion.stage === 'rem') {
                  const rem = pool.filter((k) => /whale|loon|nightingale/.test(k));
                  if (rem.length) pool = rem;
                }
              }
              if (oneShotBoost >= 1.8) {
                const whales = ready.filter((k) => /whale/.test(k));
                if (whales.length) pool = whales;
              }
              // VIAJE de ingravidez: en la Tierra mandan los one-shots ARCAICOS
              // (cuenco/gong/coro/trueno ritual); en los confines, los CÓSMICOS
              // (viento cósmico, ballenas lejanas). Sesgo probabilístico por fase.
              // En modo sueño NO aplica (ya sesgamos a naturaleza arriba).
              const viajeOneShot = window.ingravidezJourney;
              if (genre === 'ingravidez' && viajeOneShot && viajeOneShot.active && !_sleepNat) {
                const esCosmico = /wind-cosmic|whale|nasa/;
                const esAncestral = /bowl|gong|choir|thunder|owl|nightingale|loon/;
                const quieroCosmico = AzarDeAudio.tirar() < viajeOneShot.phase01;
                const subconjunto = pool.filter((k) => (quieroCosmico ? esCosmico : esAncestral).test(k));
                if (subconjunto.length) pool = subconjunto;
              }
              const key = pool[Math.floor(AzarDeAudio.tirar() * pool.length)];
              // Ballenas PROTAGONISTAS (oído 2026-07-10 "no escucho las ballenas"):
              // a 0.5-0.66 sobre un máster ~0.4 quedaban enmascaradas por el océano.
              // Knob: SUENO_WHALE_LEVEL (def 1.15).
              const sleepOneShotMul = _sleepNat
                ? (/whale/.test(key)
                  ? (Number.isFinite(Number(window.SUENO_WHALE_LEVEL)) ? Number(window.SUENO_WHALE_LEVEL) : 1.15)
                  : (sleepMotion && sleepMotion.stage === 'deep' ? 0.5 : (sleepMotion && sleepMotion.stage === 'rem' ? 0.66 : 0.58)))
                : 1;
              // Tono de la aparición: si es una ballena afinable, manda la tónica (con una
              // pizca de deriva, ±1,5 %, para que no suene a muestra disparada dos veces);
              // si no, la variación aleatoria de siempre (otro individuo, otro tamaño).
              const rateAfinado = _sleepNat ? rateBallenaAfinada(key) : null;
              const sleepRate = rateAfinado
                ? rateAfinado * (0.985 + AzarDeAudio.tirar() * 0.03)
                : (_sleepNat && sleepMotion
                  ? 0.86 + AzarDeAudio.tirar() * (sleepMotion.stage === 'rem' ? 0.24 : 0.16)
                  : 1);
              // Las BALLENAS protagonistas de verdad: ×2.8 de pico en sueño, ×1.8 fuera
              // (con su ataque en ola siguen siendo suaves — pero se OYEN).
              const whalePeakMul = /whale/.test(key) ? (_sleepNat ? 2.8 : 1.8) : 1;
              playOneShot(key, currentMaster * oneShotLevelMul * sleepOneShotMul,
                (_sleepNat || whalePeakMul !== 1) ? { rate: _sleepNat ? sleepRate : undefined, peakMul: whalePeakMul } : undefined);
              // BALLENAS EN DIÁLOGO (modo sueño): a la llamada le responde OTRA
              // ballena a los 4-9 s — más lejos (floja) y con otro tono (rate
              // distinto = otro animal). La respuesta cruza especie a veces
              // (song↔low).
              if (_sleepNat && /whale/.test(key)) {
                // Con nueve ballenas en el pool, la que responde es OTRA ESPECIE cargada
                // y grave, no el cruce fijo song↔low de cuando solo había dos voces.
                const otrasVoces = pool.filter((k) => k !== key && BALLENAS_GRAVES.test(k)
                  && oneShotBuffers[k] && typeof oneShotBuffers[k] !== 'string');
                const respuesta = otrasVoces.length && AzarDeAudio.tirar() < 0.7
                  ? otrasVoces[Math.floor(AzarDeAudio.tirar() * otrasVoces.length)] : key;
                // La respuesta llega a un INTERVALO de la llamada, no a un tono al azar:
                // afinada también a la tónica y desplazada una quinta abajo o una cuarta
                // arriba. Dos ballenas en intervalo justo suenan a conversación; dos
                // ballenas a distancia arbitraria suenan a desafinación.
                const rateRespuesta = rateBallenaAfinada(respuesta);
                const quintaAbajo = rateRespuesta * Math.pow(2, -7 / 12);
                const cuartaArriba = rateRespuesta * Math.pow(2, 5 / 12);
                // Dos reglas al elegir el intervalo: el clamp de playOneShot es [0.5, 2]
                // (si la quinta abajo se sale, no vale de nada pedirla: quedaría pegada al
                // tope y desafinada), y la cuarta arriba no puede empujar la fundamental a
                // la banda de voz — que es de donde venimos huyendo. Si la cuarta se pasa
                // de 230 Hz, la conversación baja en vez de subir.
                const hzRespuesta = BALLENA_HZ[respuesta] || 0;
                const quintaCabe = quintaAbajo >= 0.52;
                const cuartaSeSubeDemasiado = hzRespuesta * cuartaArriba > 230;
                const tono = rateRespuesta
                  ? ((quintaCabe && (cuartaSeSubeDemasiado || AzarDeAudio.tirar() < 0.5)) ? quintaAbajo : cuartaArriba)
                  : 0.76 + AzarDeAudio.tirar() * (sleepMotion && sleepMotion.stage === 'rem' ? 0.42 : 0.28);    // otra voz (±)
                window.setTimeout(() => {
                  try { playOneShot(respuesta, currentMaster * oneShotLevelMul * sleepOneShotMul * 0.46, { rate: tono, peakMul: 2.0 }); } catch (e) { window.RedDeFallos?.avisar(e, 'playOneShot'); }
                }, 5500 + AzarDeAudio.tirar() * 6500);
              }
            }
            // más intensidad → menos espera; el mood escala la frecuencia (oceánica = más).
            waitMs = (15000 + AzarDeAudio.tirar() * 40000 * (1.2 - clamp01(currentMaster))) / Math.max(0.3, oneShotBoost);
            // MODO SUEÑO: la naturaleza canta algo más a menudo (lecho vivo), sin avalancha.
            if (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode()) {
              const motion = (typeof window.getIngravidezSleepMotion === 'function')
                ? window.getIngravidezSleepMotion(Date.now() / 8000)
                : null;
              const rate = motion && Number.isFinite(Number(motion.naturalRate)) ? Number(motion.naturalRate) : 0.68;
              waitMs *= Math.max(0.48, Math.min(0.9, rate));
            }
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      window.setTimeout(tick, Math.max(8000, waitMs));
    };
    window.setTimeout(tick, 12000); // primer animal no nada más arrancar
  }

  function startUpdater() {
    if (updaterStarted) return;
    updaterStarted = true;
    const loop = () => {
      try {
        if (window.ATMOSPHERE_ENABLED !== false && (window.state && window.state.playing)) {
          // Siempre: build() sale enseguida si el contexto es el mismo y RECONSTRUYE si cambió (2026-10-20, fallo del
          // usuario en web-deploy: «cannot connect to an AudioNode belonging to a different audio context»). Con
          // `if (!built)` la capa ya construida seguía con el bus del contexto viejo y los one-shots, creados en el
          // nuevo, fallaban al conectarse a él.
          build();
          applyTargets();
        } else if (built && bus && ctxRef) {
          bus.gain.setTargetAtTime(0.0001, ctxRef.currentTime, 0.5); // silencio suave
          // Parar también los generadores procedurales de cada elemento. Sus bucles de
          // setTimeout (strike/tinkle/blip/phrase…) solo comprueban su intensidad local,
          // no state.playing, así que seguían creando osciladores indefinidamente tras
          // el Stop (churn de AudioNodes). Bajar intensidad y currentMaster a 0 los frena.
          // Idempotente: solo al pasar a idle (currentMaster > 0).
          if (currentMaster > 0) {
            currentMaster = 0;
            try {
              Object.keys(elements).forEach((elementName) => {
                const element = elements[elementName];
                if (element && typeof element.setIntensity === 'function') element.setIntensity(0);
              });
            } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
          }
          // Poda también PARADO: la poda del bus vivía en applyTargets (solo corre
          // reproduciendo) → con el transporte detenido los ~32 elementos seguían
          // procesando silencio con camino a destination. Tras el fade, desconectar.
          if (busConectado && !busPodaTimer) {
            busPodaTimer = setTimeout(() => {
              busPodaTimer = null;
              if (currentMaster > 0.001 || !bus || !lowShelfSafety) return;
              try { bus.disconnect(lowShelfSafety); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
              busConectado = false;
            }, 5000);
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      window.setTimeout(loop, 450);
    };
    window.setTimeout(loop, 600);
  }

  function num(v, d) { const n = Number(v); return Number.isFinite(n) ? n : d; }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  // ---------- API pública ----------
  const AtmosphereLayer = {
    enable() { window.ATMOSPHERE_ENABLED = true; if (!built) build(); },
    disable() { window.ATMOSPHERE_ENABLED = false; },
    setIntensity(x) { window.ATMOSPHERE_INTENSITY = clamp01(num(x, 0.6)); },
    setGenre(g) { activeGenreOverride = g ? String(g).toLowerCase() : null; },
    isActiveForGenre(g) { return !!(GENRE_ATMOSPHERE[String(g || '').toLowerCase()] || atmosferaDeLaCara(g)); },
    genres: GENRE_ATMOSPHERE,
    moods: MOODS,
    forceMood(name) {
      const m = MOODS.find((x) => x.name === name);
      if (m) { moodWeights = m.w || {}; oneShotBoost = m.osBoost || 1; oneShotLevelMul = m.osLevel || 1; return m.name; }
      return null;
    },
    rotateMood,
    // A/B del CONGELADO (con ATMOSPHERE_FREEZE activo): alterna en caliente entre la cama
    // pre-renderizada y la síntesis viva para validar a oído que son indistinguibles.
    abFreeze() {
      if (!freezeHabilitado()) {
        console.log('[Atmosphere] congelado OFF — actívalo con window.ATMOSPHERE_FREEZE = true (o ?atmofreeze=1) y dale al play');
        return null;
      }
      frozenBed.abVivo = !frozenBed.abVivo;
      if (frozenBed.ganancia && ctxRef) {
        try { frozenBed.ganancia.gain.setTargetAtTime(frozenBed.abVivo ? 0.0001 : 1, ctxRef.currentTime, 0.8); } catch (e) { window.RedDeFallos?.avisar(e, 'setTargetAtTime'); }
      }
      try { applyTargets(); } catch (e) { window.RedDeFallos?.avisar(e, 'applyTargets'); }
      const modo = frozenBed.abVivo ? 'VIVO (síntesis en tiempo real)' : 'CONGELADO (buffer pre-renderizado)';
      console.log('[Atmosphere] A/B →', modo);
      return modo;
    },
    freezeStatus() {
      return {
        habilitado: freezeHabilitado(),
        camaActiva: !!frozenBed.fuente,
        rendering: frozenBed.rendering,
        abVivo: frozenBed.abVivo,
        rms: frozenBed.rms || 0,
        pesos: frozenBed.pesos ? Object.assign({}, frozenBed.pesos) : null,
      };
    },
    _build: build,
    _builders: BUILDERS, // para el arnés de evaluación (scripts/eval/atmosphere-freeze-bench.js)
  };

  if (window.ATMOSPHERE_ENABLED === undefined) window.ATMOSPHERE_ENABLED = true;
  if (window.ATMOSPHERE_INTENSITY === undefined) window.ATMOSPHERE_INTENSITY = 0.85;
  window.AtmosphereLayer = AtmosphereLayer;
  startUpdater();
  startOneShotScheduler();
  startMoodRotator();
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[Atmosphere] capa de ambiente procedural cargada');
})();
