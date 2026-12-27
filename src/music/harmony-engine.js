/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                 NEON GRID MIXER - Harmony Engine                          ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Motor de melodías inteligentes con escalas, progresiones de acordes,    ║
 * ║  presets de estilo musical y generación automática de líneas de bass.    ║
 * ║  Extraído de SISTEMA 5 (app.js) para modularización.                     ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
(function() {
    'use strict';

    // ============================================
    // CONSTANTES (usando var para evitar redeclaración)
    // ============================================
    var STEPS = (typeof window !== 'undefined' && window.STEPS) ? window.STEPS : 16;

    // ============================================
    // HARMONY ENGINE
    // ============================================

    const HarmonyEngine = {
      scales: {
        major: [0, 2, 4, 5, 7, 9, 11],
        minor: [0, 2, 3, 5, 7, 8, 10],
        dorian: [0, 2, 3, 5, 7, 9, 10],
        phrygian: [0, 1, 3, 5, 7, 8, 10],
        lydian: [0, 2, 4, 6, 7, 9, 11],
        mixolydian: [0, 2, 4, 5, 7, 9, 10],
        harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
        melodicMinor: [0, 2, 3, 5, 7, 9, 11],
        // Doble armónica / bizantina: la 2ª aumentada (b2->3 mayor y b6->7 mayor)
        // es la firma del sonido árabe. Sin esto el Motor Armónico caía a minor
        // y los acordes salían en Do menor (Mi bemol) en vez de árabe (Mi natural).
        arabic: [0, 1, 4, 5, 7, 8, 11],
        // Folk celta/vasco: dórico (la 6ª mayor sobre tónica menor es su firma).
        celtic: [0, 2, 3, 5, 7, 9, 10],
        hungarian: [0, 2, 3, 6, 7, 8, 11],
        // Balcánico: menor "gitana"/húngara — la 2ª aumentada (3->6) es la firma del horo
        // y el brass band roma. (Idéntica a hungarian; alias propio para el género.)
        balkan: [0, 2, 3, 6, 7, 8, 11],
        balkanbeats: [0, 2, 3, 6, 7, 8, 11],
        fusion: [0, 2, 3, 5, 7, 9, 10],
        pentatonicMajor: [0, 2, 4, 7, 9],
        pentatonicMinor: [0, 3, 5, 7, 10],
        blues: [0, 3, 5, 6, 7, 10],
        chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
      },

      progressions: {
        // Clásicas
        pop: ["I", "V", "vi", "IV"],
        rock: ["I", "IV", "V", "I"],
        blues: ["I", "I", "IV", "I", "V", "IV", "I", "V"],
        jazz251: ["ii", "V", "I", "I"],
        minor: ["i", "iv", "VII", "III"],
        // GYPSY JAZZ / MANOUCHE: el estándar en menor = i-iv-V-i con la DOMINANTE MAYOR (V, no v)
        // → la sensible que resuelve, el tirón que define el swing gitano. Antes gypsyswing usaba
        // 'minor' (i-iv-VII-III, sin dominante) y sonaba a folk menor, no a manouche. La 2ª aumentada
        // y el fraseo virtuoso los pone la escala (harmonicMinor/hungarian) + la familia 'gypsy' del lead.
        gypsyMinor: ["i", "iv", "V", "i"],
        // ii-V-i MENOR (Lote 3): el otro pilar armónico manouche — el círculo que
        // "camina" hacia casa (el manouche lo usa tanto como el i-iv-V). El ii sobre menor
        // suena semidisminuido por la escala; el V mayor pone la sensible.
        gypsyIIVI: ["ii", "V", "i", "V"],

        // Techno / Industrial
        industrial: ["i", "bVII", "i", "v"],
        technoMinimal: ["i", "i", "i", "bVII"],
        technoDark: ["i", "bII", "bVII", "i"],
        // TERROR (2026-12-13, dark; el usuario: «me refiero más a la composición… las frases, las formas»). La armonía de
        // miedo no camina por quintas ni cierra: se queda en la tónica y se mueve por lo que más roza con ella —el semitono
        // de encima, el tritono, la sensible de debajo— o cae por terceras. Cada una, con los grados de su escala:
        terrorFrigio: ["i", "i", "bII", "bVI"],        // frigia: el semitono de encima y la tercera que cae
        terrorTritono: ["i", "#IV", "i", "bVI"],        // húngara: la tónica contra su tritono, y la tercera que cae
        terrorSensible: ["i", "VII", "bVI", "VII"],     // menor armónica: el acorde de debajo, a un semitono, que nunca resuelve
        terrorSemitono: ["i", "bII", "i", "bII"],       // frigia: dos acordes pegados, ida y vuelta
        // PEDAL (2026-08-15, "no suena a techno / el techno no tiene melodía"): la tónica
        // y nada más. No es una progresión pobre, es el idioma: el techno de Detroit y de
        // nave vive sobre un pedal —un acorde o ninguno— y el movimiento lo ponen el
        // filtro, la saturación y qué capas entran, no el cifrado. Con `technoDark`
        // rotando i-bII-bVII-i el oído oye PROGRESIÓN cada compás, y encima el bII es un
        // napolitano, el cambio más dramático del repertorio menor: eso es trance o
        // industrial, no techno. Mientras la armonía se moviera así, ningún timbre de
        // solista iba a sonar a techno — se probaron cuatro y ninguno arregló nada.
        // Los acordes idénticos NO son un descuido: es lo que hace que la repetición de
        // arriba se vuelva hipnótica en vez de una melodía persiguiendo acordes.
        technoPedal: ["i", "i", "i", "i"],
        industrialHard: ["i", "bII", "i", "bII"],
        berghain: ["i", "v", "bVII", "iv"],

        // House / Disco
        disco: ["I", "IV", "vi", "V"],
        deepHouse: ["i", "VII", "VI", "VII"],
        soulfulHouse: ["I", "vi", "ii", "V"],
        funkHouse: ["I", "IV", "I", "V"],
        // EL VAMP DE PIANO DE CHICAGO (2026-10-30, carta de house classic: «tríadas mayores, a menudo un vamp de 2
        // acordes»). Dos acordes que van y vienen compás a compás —el house de Chicago de finales de los 80—: la
        // armonía no cuenta una historia, gira, y el piano a contratiempo hace el resto. `disco` (I-IV-vi-V) es pop.
        houseVamp: ["I", "IV", "I", "IV"],
        nana: ["I", "V", "I", "V"],   // acustico:nana (12-21): su carta pide «I-V alternados», el vaivén de la cuna
        // Cine (2026-12-24). maravilla: el II mayor del lidio.
        maravilla: ["I", "II", "I", "V", "vi", "II", "V", "I"],
        acidHouse: ["i", "bVII", "IV", "i"],

        // Ambient / Experimental
        ambient: ["I", "iii", "vi", "IV"],
        drone: ["i", "i", "bVII", "bVII"],
        // BORDÓN (2026-10-26): "drone" baja a bVII la mitad del tiempo, y en asiandub meditación/templo la
        // tanpura real (setTanpuraForBar) sigue clavada en la tónica → el pad y el bajo en Si♭ menor contra
        // el Do que no para de sonar es lo que el usuario oyó como «desafinado». Un bordón no cambia de acorde.
        bordon: ["i", "i", "i", "i"],
        modal: ["i", "VII", "i", "VII"],
        // LOS DOS TIEMPOS LARGOS DEL AMBIENT (2026-12-26, juez de caras). La raíz se lee compás a compás, así que lo lento se
        // escribe con el acorde repetido. ambientLento: los cuatro acordes de `ambient`, cuatro compases cada uno («cambian
        // muy despacio»; a uno por compás era una rueda de pop). horizonteLargo: tónica tres cuartas partes del tiempo, y el
        // bVII y el IV asoman dos compases al final de cada frase de ocho («el horizonte no se mueve»).
        ambientLento: ["I", "I", "I", "I", "iii", "iii", "iii", "iii", "vi", "vi", "vi", "vi", "IV", "IV", "IV", "IV"],
        horizonteLargo: ["I", "I", "I", "I", "I", "I", "bVII", "bVII", "I", "I", "I", "I", "I", "I", "IV", "IV"],
        ethereal: ["I", "V", "vi", "iii"],
        spacey: ["i", "bVI", "bIII", "bVII"],

        // Trance / Psy
        uplifting: ["i", "VI", "III", "VII"],
        psyProgressive: ["i", "bVII", "VI", "bVII"],
        goaTrance: ["i", "bII", "bVII", "i"],
        epicTrance: ["i", "VI", "iv", "VII"],
        darkPsy: ["i", "bII", "v", "bII"],

        // Árabes idiomáticas (sub-géneros de música árabe; se interpretan sobre la
        // escala 'arabic'/maqam activa, que es quien pone los acordes con 2ª bemol).
        arabicTaqsim: ["i", "bII", "i", "bII"],       // vamp frigio del taqsim: tensión-reposo sobre el drone
        arabicBaladi: ["i", "iv", "i", "bII"],        // baladi/danza (raqs): i-iv con la bII como llamada
        arabicAndalusi: ["i", "bVII", "bVI", "V"],    // cadencia andaluza (hijaz descendente): pop árabe/andalusí
        arabicSaba: ["iv", "bIII", "bII", "i"],       // descenso modal hacia la tónica (melancólico, saba)
        arabicClassic: ["i", "bII", "III", "iv"],     // la frigia clásica del perfil arabic, ahora seleccionable

        // Folk celta/gallego/vasco: vamps modales con BORDÓN (la tónica nunca se va).
        celticModal: ["i", "bVII", "i", "bVII"],     // vamp dórico/eólico (Em–D): el reel/jig clásico
        celticReel: ["I", "bVII", "IV", "I"],         // mixolidio (D–C–G): muy gaitero/bailable
        celticAir: ["i", "bVII", "bVI", "bVII"],      // aire/balada lento, descenso modal melancólico
        celticDorian: ["i", "IV", "i", "bVII"],       // dórico con IV mayor (Dm–G): color de muñeira
        // LAMENTO/DUELO (eresia vasca, caoine irlandés, alalá gallega): el tetracordo
        // DESCENDENTE de lamento (i–bVII–bVI–V) que cierra en la dominante = la "queja"
        // del menor armónico, más honda que el celticAir modal. Es el tono de Eusko
        // Gudariak / los slow airs de duelo: solemne, plañidero, con cadencia que resuelve.
        celticLament: ["i", "bVII", "bVI", "V"],

        // MEDIEVALES. En la Edad Media no hay armonía FUNCIONAL: no existe el tira y
        // afloja tónica-dominante que ordena la música desde el barroco. Lo que hay es un
        // bordón y una melodía modal moviéndose por encima, así que estas progresiones son
        // deliberadamente ESTÁTICAS — casi todas oscilan entre dos grados o no se mueven.
        // Poner aquí un ii-V-I sonaría a siete siglos después.
        medievalDrone: ["i", "i", "i", "i"],          // bordón puro: el movimiento es SOLO melódico
        medievalOrganum: ["i", "i", "v", "i"],        // organum: mínimo, sobre quintas vacías
        medievalEstampie: ["i", "bVII", "i", "i"],    // punctum de danza con retorno a la tónica
        medievalCantiga: ["i", "bVII", "bVI", "bVII"], // descenso andalusí (Alfonso X, s. XIII)
        medievalDorian: ["i", "IV", "i", "bVII"],     // dórico con IV mayor: canción de trovador
        medievalLandini: ["i", "bVII", "IV", "i"],    // soporte de la cadencia de doble sensible (s. XIV)

        // BALCÁNICAS propias (auditoría 07-17: las recetas balkan pedían progresiones
        // CELTAS — celticReel es MAYOR mixolidio y chocaba con la escala húngara menor).
        // Vamps menores donde la 2ª aumentada de la escala pone el color; el oom-pah de
        // tuba sigue la raíz compás a compás.
        balkanVamp: ["i", "bVII", "i", "bVII"],    // horo modal (kopanica/gankino/pravo)
        balkanCocek: ["i", "iv", "i", "V"],        // čoček: el tirón de dominante gitano
        balkanBrass: ["i", "bVI", "bVII", "i"],    // fanfarria: descenso y vuelta a casa
        balkanHijaz: ["i", "bII", "i", "V"],       // sabor turco/hijaz (saz-semai)
        // HÚNGARA (2026-09-03, "balkanbeats disonante"): la menor húngara (1 2 b3 #4 5 b6 7) NO
        // tiene bVII ni iv, y las tres progresiones de arriba los usan — un acorde entero
        // fuera de la escala bajo la melodía. Esta cabe entera: i, bVI y V están en la escala.
        balkanHungaro: ["i", "bVI", "V", "i"],

        // Otras
        tension: ["i", "bII", "i", "v"],
        epic: ["i", "VI", "III", "VII"],
        dark: ["i", "v", "iv", "i"],
        heroic: ["I", "V", "vi", "iii", "IV", "I", "IV", "V"],

        // Rock
        rockBlues: ["I", "IV", "I", "I", "IV", "IV", "I", "I", "V", "IV", "I", "V"],
        rockPower: ["i", "bVII", "IV", "i"],
        rockClassic: ["I", "IV", "V", "IV"],
        rockModal: ["i", "bVII", "bVI", "bVII"],

        // Reggae / Ska
        reggaeOne: ["I", "IV", "I", "V"],
        reggaeTwo: ["i", "VII", "iv", "V"],
        reggaeThree: ["I", "I", "IV", "V"],
        skaClassic: ["I", "IV", "V", "IV"],
        skaMajor: ["I", "ii", "IV", "V"],
        // Familia jamaicana ampliada (2026-09-01, "raggamuffin/ska suenan arcaicos"):
        // hasta aquí toda la familia vivía de 5 claves y raggamuffin de NINGUNA (modal
        // genérico). Claves idiomáticas propias, validadas también en #harmonyProgression:
        raggaSleng: ["i", "bVII", "i", "iv"],      // el vamp del riddim digital de 1985: menor, terco, con el iv de respiro
        raggaBounce: ["i", "iv", "bVII", "i"],     // bashment: el riddim que rebota y vuelve a casa
        dubVamp: ["i", "i", "iv", "i"],            // dub: casi quieto — el movimiento vive en el eco, no en el acorde
        rocksteadySoul: ["I", "vi", "IV", "V"],    // rocksteady/lovers: el doo-wop jamaicano
        skaTwoTone: ["i", "bVII", "bVI", "V"],     // 2-tone: el descenso andaluz oscuro del ska británico de 1979

        // Metal
        metalPhrygian: ["i", "bII", "i", "bII"],
        metalDoom: ["i", "bVI", "bVII", "i"],
        metalProg: ["i", "bIII", "bVII", "IV"],
        metalThrash: ["i", "v", "bVI", "bVII"],

        // Punk
        punkBasic: ["I", "IV", "V", "V"],
        punkMinor: ["i", "bVI", "bVII", "i"],

        // Synthwave
        synthwaveRetro: ["i", "VI", "III", "VII"],
        synthwaveDrive: ["i", "bVII", "bVI", "bVII"],

        // Afrobeats
        afroOne: ["I", "IV", "vi", "V"],
        afroTwo: ["I", "ii", "IV", "I"],

        // Drill
        drillTrap: ["i", "bVI", "bVII", "i"],
        drillDark: ["i", "bII", "v", "i"]
      },

      // Presets de estilo completos
      stylePresets: {
        // === TECHNO / INDUSTRIAL ===
        technoIndustrial: {
          name: "Techno Industrial",
          key: "A",
          scale: "phrygian",
          progression: "industrial",
          bpm: { min: 130, max: 145, default: 138 },
          bassOctave: 1,
          bassDensity: 0.5,
          bassSyncopation: 0.2,
          bassPattern: "driving",
          recommendedFx: { fuzz: 0.35, sidechain: 0.6, delay: 0.15, reverb: 0.2 }
        },
        technoMinimal: {
          name: "Minimal Techno",
          key: "D",
          scale: "minor",
          progression: "technoMinimal",
          bpm: { min: 125, max: 135, default: 130 },
          bassOctave: 2,
          bassDensity: 0.35,
          bassSyncopation: 0.15,
          bassPattern: "sparse",
          recommendedFx: { fuzz: 0.15, sidechain: 0.45, delay: 0.25, reverb: 0.3 }
        },
        technoBerghain: {
          name: "Berghain Style",
          key: "E",
          scale: "phrygian",
          progression: "berghain",
          bpm: { min: 128, max: 138, default: 133 },
          bassOctave: 1,
          bassDensity: 0.55,
          bassSyncopation: 0.25,
          bassPattern: "hypnotic",
          recommendedFx: { fuzz: 0.4, sidechain: 0.7, delay: 0.1, reverb: 0.15 }
        },
        industrialHard: {
          name: "Hard Industrial",
          key: "F",
          scale: "phrygian",
          progression: "industrialHard",
          bpm: { min: 140, max: 155, default: 148 },
          bassOctave: 1,
          bassDensity: 0.7,
          bassSyncopation: 0.1,
          bassPattern: "aggressive",
          recommendedFx: { fuzz: 0.55, sidechain: 0.75, delay: 0.08, reverb: 0.12 }
        },

        // === HOUSE / DISCO ===
        deepHouse: {
          name: "Deep House",
          key: "C",
          scale: "dorian",
          progression: "deepHouse",
          bpm: { min: 118, max: 126, default: 122 },
          bassOctave: 2,
          bassDensity: 0.55,
          bassSyncopation: 0.35,
          bassPattern: "groovy",
          recommendedFx: { fuzz: 0.1, sidechain: 0.35, delay: 0.3, reverb: 0.35 }
        },
        disco: {
          name: "Nu-Disco",
          key: "G",
          scale: "major",
          progression: "disco",
          bpm: { min: 115, max: 125, default: 120 },
          bassOctave: 2,
          bassDensity: 0.65,
          bassSyncopation: 0.4,
          bassPattern: "funky",
          recommendedFx: { fuzz: 0.08, sidechain: 0.25, delay: 0.2, reverb: 0.28 }
        },
        soulfulHouse: {
          name: "Soulful House",
          key: "F",
          scale: "mixolydian",
          progression: "soulfulHouse",
          bpm: { min: 120, max: 128, default: 124 },
          bassOctave: 2,
          bassDensity: 0.5,
          bassSyncopation: 0.45,
          bassPattern: "soulful",
          recommendedFx: { fuzz: 0.05, sidechain: 0.3, delay: 0.25, reverb: 0.4 }
        },
        acidHouse: {
          name: "Acid House",
          key: "A",
          scale: "minor",
          progression: "acidHouse",
          bpm: { min: 122, max: 132, default: 126 },
          bassOctave: 2,
          bassDensity: 0.75,
          bassSyncopation: 0.3,
          bassPattern: "acid",
          recommendedFx: { fuzz: 0.25, sidechain: 0.4, delay: 0.35, reverb: 0.2 }
        },

        // === AMBIENT / EXPERIMENTAL ===
        ambientDrone: {
          name: "Ambient Drone",
          key: "D",
          scale: "dorian",
          progression: "drone",
          bpm: { min: 60, max: 90, default: 75 },
          bassOctave: 1,
          bassDensity: 0.15,
          bassSyncopation: 0.05,
          bassPattern: "sustained",
          recommendedFx: { fuzz: 0.02, sidechain: 0.1, delay: 0.5, reverb: 0.7 }
        },
        ambientEthereal: {
          name: "Ethereal Ambient",
          key: "E",
          scale: "lydian",
          progression: "ethereal",
          bpm: { min: 70, max: 100, default: 85 },
          bassOctave: 2,
          bassDensity: 0.2,
          bassSyncopation: 0.1,
          bassPattern: "floating",
          recommendedFx: { fuzz: 0.0, sidechain: 0.05, delay: 0.6, reverb: 0.8 }
        },
        experimentalModal: {
          name: "Experimental Modal",
          key: "B",
          scale: "phrygian",
          progression: "modal",
          bpm: { min: 80, max: 120, default: 95 },
          bassOctave: 2,
          bassDensity: 0.3,
          bassSyncopation: 0.5,
          bassPattern: "irregular",
          recommendedFx: { fuzz: 0.15, sidechain: 0.2, delay: 0.45, reverb: 0.55 }
        },
        darkAmbient: {
          name: "Dark Ambient",
          key: "C",
          scale: "phrygian",
          progression: "spacey",
          bpm: { min: 55, max: 85, default: 68 },
          bassOctave: 1,
          bassDensity: 0.1,
          bassSyncopation: 0.02,
          bassPattern: "ominous",
          recommendedFx: { fuzz: 0.2, sidechain: 0.15, delay: 0.55, reverb: 0.75 }
        },

        // === TRANCE / PSY ===
        upliftingTrance: {
          name: "Uplifting Trance",
          key: "A",
          scale: "harmonicMinor",
          progression: "uplifting",
          bpm: { min: 136, max: 142, default: 138 },
          bassOctave: 2,
          bassDensity: 0.6,
          bassSyncopation: 0.2,
          bassPattern: "rolling",
          recommendedFx: { fuzz: 0.12, sidechain: 0.55, delay: 0.3, reverb: 0.4 }
        },
        psyTrance: {
          name: "Psy Trance",
          key: "E",
          scale: "phrygian",
          progression: "goaTrance",
          bpm: { min: 140, max: 148, default: 145 },
          bassOctave: 2,
          bassDensity: 0.85,
          bassSyncopation: 0.15,
          bassPattern: "psychedelic",
          recommendedFx: { fuzz: 0.22, sidechain: 0.5, delay: 0.35, reverb: 0.3 }
        },
        progressiveTrance: {
          name: "Progressive Trance",
          key: "D",
          scale: "minor",
          progression: "psyProgressive",
          bpm: { min: 130, max: 138, default: 134 },
          bassOctave: 2,
          bassDensity: 0.55,
          bassSyncopation: 0.25,
          bassPattern: "progressive",
          recommendedFx: { fuzz: 0.1, sidechain: 0.45, delay: 0.4, reverb: 0.45 }
        },
        darkPsy: {
          name: "Dark Psy",
          key: "F",
          scale: "phrygian",
          progression: "darkPsy",
          bpm: { min: 145, max: 155, default: 150 },
          bassOctave: 1,
          bassDensity: 0.9,
          bassSyncopation: 0.1,
          bassPattern: "twisted",
          recommendedFx: { fuzz: 0.35, sidechain: 0.6, delay: 0.25, reverb: 0.2 }
        },

        // === ROCK / BAND ===
        rockBluesClassic: {
          name: "Rock Blues Classic",
          key: "E", scale: "blues",
          progression: "rockBlues",
          bpm: { min: 100, max: 130, default: 115 },
          bassOctave: 2, bassDensity: 0.6, bassSyncopation: 0.3, bassPattern: "groovy",
          recommendedFx: { fuzz: 0.18, sidechain: 0.15, delay: 0.15, reverb: 0.25 }
        },
        rockPowerMinor: {
          name: "Rock Power Minor",
          key: "A", scale: "minor",
          progression: "rockPower",
          bpm: { min: 110, max: 145, default: 128 },
          bassOctave: 1, bassDensity: 0.55, bassSyncopation: 0.2, bassPattern: "driving",
          recommendedFx: { fuzz: 0.25, sidechain: 0.2, delay: 0.1, reverb: 0.2 }
        },

        // === REGGAE / SKA ===
        reggaeOneDrop: {
          name: "Reggae One Drop",
          key: "A", scale: "mixolydian",
          progression: "reggaeOne",
          bpm: { min: 68, max: 85, default: 76 },
          bassOctave: 2, bassDensity: 0.45, bassSyncopation: 0.6, bassPattern: "groovy",
          recommendedFx: { fuzz: 0.05, sidechain: 0.1, delay: 0.45, reverb: 0.35 }
        },
        skaUpbeat: {
          name: "Ska Upbeat",
          key: "C", scale: "major",
          progression: "skaClassic",
          bpm: { min: 150, max: 180, default: 165 },
          bassOctave: 2, bassDensity: 0.7, bassSyncopation: 0.4, bassPattern: "funky",
          recommendedFx: { fuzz: 0.08, sidechain: 0.15, delay: 0.2, reverb: 0.25 }
        },

        // === METAL ===
        metalPhrygianHeavy: {
          name: "Metal Phrygian",
          key: "E", scale: "phrygian",
          progression: "metalPhrygian",
          bpm: { min: 130, max: 165, default: 148 },
          bassOctave: 1, bassDensity: 0.65, bassSyncopation: 0.15, bassPattern: "aggressive",
          recommendedFx: { fuzz: 0.55, sidechain: 0.2, delay: 0.08, reverb: 0.15 }
        },

        // === SYNTHWAVE ===
        synthwaveNight: {
          name: "Synthwave Night Drive",
          key: "A", scale: "harmonicMinor",
          progression: "synthwaveRetro",
          bpm: { min: 95, max: 118, default: 107 },
          bassOctave: 2, bassDensity: 0.5, bassSyncopation: 0.3, bassPattern: "rolling",
          recommendedFx: { fuzz: 0.1, sidechain: 0.4, delay: 0.35, reverb: 0.45 }
        }
      },

      // Patrones de bass por tipo
      bassPatterns: {
        driving: [1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0],
        sparse: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        hypnotic: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
        aggressive: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1],
        groovy: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0],
        funky: [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1],
        soulful: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0],
        acid: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1],
        sustained: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        floating: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        irregular: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0],
        ominous: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        rolling: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
        psychedelic: [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1],
        progressive: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0],
        twisted: [1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1]
      },

      degreeToSemitone: {
        "I": 0, "i": 0, "bII": 1, "II": 2, "ii": 2, "bIII": 3,
        "III": 4, "iii": 4, "IV": 5, "iv": 5, "#IV": 6, "bV": 6,
        "V": 7, "v": 7, "bVI": 8, "VI": 9, "vi": 9, "bVII": 10, "VII": 11, "vii": 11
      },
      gradosMayoresEnMenor: { "III": 3, "VI": 8, "VII": 10 },

      // === NUEVAS CONSTANTES PARA MELODÍAS PROFESIONALES ===

      // Contornos melódicos (shapes) para frases naturales
      melodicContours: {
        ascending: [0, 1, 2, 3, 4, 5, 6, 7],           // Subiendo
        descending: [7, 6, 5, 4, 3, 2, 1, 0],          // Bajando
        arch: [0, 2, 4, 6, 7, 5, 3, 1],                // Arco (sube y baja)
        valley: [6, 4, 2, 0, 1, 3, 5, 7],              // Valle (baja y sube)
        wave: [0, 3, 1, 4, 2, 5, 3, 6],                // Ondulante
        plateau: [0, 2, 4, 5, 5, 5, 4, 2],             // Meseta con clímax
        question: [0, 2, 4, 3, 5, 7, 6, 7],            // Frase pregunta (termina arriba)
        answer: [7, 5, 6, 4, 3, 2, 1, 0],              // Frase respuesta (termina abajo)
        peakEarly: [0, 4, 7, 6, 5, 4, 2, 1],           // Clímax al inicio
        peakLate: [0, 1, 2, 3, 4, 6, 7, 5],            // Clímax al final
        stepwise: [0, 1, 2, 3, 4, 5, 6, 7],            // Por grados conjuntos
        leaping: [0, 4, 2, 6, 3, 7, 4, 1],             // Con saltos
      },

      // Pesos de contornos melódicos preferidos por género
      melodicContourWeights: {
        rock:      { arch: 0.3, peakLate: 0.25, ascending: 0.2, wave: 0.25 },
        reggae:    { wave: 0.35, plateau: 0.3, stepwise: 0.2, answer: 0.15 },
        ska:       { ascending: 0.4, wave: 0.3, leaping: 0.3 },
        punk:      { ascending: 0.5, leaping: 0.3, peakEarly: 0.2 },
        metal:     { peakEarly: 0.35, descending: 0.3, valley: 0.2, leaping: 0.15 },
        synthwave: { arch: 0.4, plateau: 0.3, wave: 0.3 },
        lofi:      { wave: 0.35, stepwise: 0.35, plateau: 0.3 },
        ambient:   { plateau: 0.4, wave: 0.3, answer: 0.3 },
        blues:     { arch: 0.35, question: 0.3, wave: 0.35 },
        jazz:      { wave: 0.3, leaping: 0.3, question: 0.2, answer: 0.2 },
        // MEDIEVAL: grados conjuntos y mesetas. El canto llano se mueve paso a paso y los
        // saltos son raros y expresivos — nada de `leaping`, que sonaría a instrumental
        // moderno. `arch` da el arco de la frase gregoriana (sube, se posa, baja).
        medieval:  { stepwise: 0.45, plateau: 0.25, arch: 0.2, answer: 0.1 },
      },

      // Extensiones de acordes para diferentes estilos
      chordExtensions: {
        triad: [0, 4, 7],                              // Triada mayor
        triadMinor: [0, 3, 7],                         // Triada menor
        maj7: [0, 4, 7, 11],                           // Mayor 7
        min7: [0, 3, 7, 10],                           // Menor 7
        dom7: [0, 4, 7, 10],                           // Dominante 7
        dim7: [0, 3, 6, 9],                            // Disminuido 7
        aug: [0, 4, 8],                                // Aumentado
        sus2: [0, 2, 7],                               // Suspendido 2
        sus4: [0, 5, 7],                               // Suspendido 4
        add9: [0, 4, 7, 14],                           // Add 9
        min9: [0, 3, 7, 10, 14],                       // Menor 9
        maj9: [0, 4, 7, 11, 14],                       // Mayor 9
        dom9: [0, 4, 7, 10, 14],                       // Dominante 9
        "6": [0, 4, 7, 9],                             // Sexta
        min6: [0, 3, 7, 9],                            // Menor 6
        // ── SIN TERCERA (medieval) ──────────────────────────────────────────────
        // Hasta el s. XIV la tercera se consideraba DISONANTE: la armonía se construía
        // con octavas, quintas y cuartas. Ningún voicing de esta tabla permitía eso —
        // `triad` la lleva, y sus2/sus4 la SUSTITUYEN, que no es lo mismo que quitarla.
        // Es una regla negativa (prohibir un intervalo) y es lo que hace que algo suene
        // medieval al instante. Sirve además para power chords y para cualquier armonía
        // "abierta" que no quiera comprometerse con mayor o menor.
        open5: [0, 7, 12],                             // Quinta vacía + octava: el organum
        open4: [0, 5, 12],                             // Cuarta vacía (organum a la cuarta)
        open58: [0, 7, 12, 19],                        // Quinta, octava y duodécima: organum a 3 voces
      },

      // Cadencias musicales (patrones de resolución)
      cadences: {
        perfect: ["V", "I"],                           // Cadencia perfecta V-I
        plagal: ["IV", "I"],                           // Cadencia plagal IV-I
        half: ["I", "V"],                              // Semicadencia
        deceptive: ["V", "vi"],                        // Cadencia rota V-vi
        jazz251: ["ii", "V", "I"],                     // ii-V-I jazz
        jazz251minor: ["ii", "V", "i"],                // ii-V-i menor
        andalusian: ["i", "bVII", "bVI", "V"],         // Cadencia andaluza
        backdoor: ["bVII", "I"],                       // Backdoor dominant
        tritone: ["bII", "I"],                         // Sustitución tritono
      },

      // Perfiles de extensión por género
      genreChordStyle: {
        pop: { extensions: ['maj7', 'add9', 'triad'], probability: 0.45 },   // antes triadas planas (cliché sin color)
        rock: { extensions: ['triad', 'sus4'], probability: 0.15 },          // power chords/riff: se deja plano a propósito
        jazz: { extensions: ['maj7', 'min7', 'dom7', 'dom9'], probability: 0.8 },
        soul: { extensions: ['maj7', 'min7', '6', 'min9'], probability: 0.6 },
        funk: { extensions: ['dom7', 'min7', 'dom9'], probability: 0.7 },
        blues: { extensions: ['dom7', 'dom9'], probability: 0.5 },
        lofi: { extensions: ['maj7', 'min7', 'add9'], probability: 0.7 },
        ambient: { extensions: ['sus2', 'sus4', 'add9'], probability: 0.4 },
        // Electrónicos: antes vamp de tríadas planas (monótono armónico). Más color sin
        // perder el carácter hipnótico.
        edm: { extensions: ['sus4', 'add9', 'triad'], probability: 0.28 },
        techno: { extensions: ['min7', 'sus2', 'triad'], probability: 0.22 },
        house: { extensions: ['maj7', 'min7', 'add9'], probability: 0.45 },
        deephouse: { extensions: ['maj7', 'min7', 'add9'], probability: 0.5 },
        techhouse: { extensions: ['min7', 'sus2'], probability: 0.3 },
        trance: { extensions: ['sus4', 'add9', 'maj7'], probability: 0.35 },
        synthwave: { extensions: ['add9', 'sus4', 'maj7'], probability: 0.4 },
        // Latinos: 7ª/9ª idiomáticas (montuno/charanga/bossa).
        salsa: { extensions: ['dom7', 'maj7', 'min7'], probability: 0.55 },
        latin: { extensions: ['dom7', 'maj7', 'min7'], probability: 0.5 },
        bossanova: { extensions: ['maj7', 'min7', 'dom9', '6'], probability: 0.7 },
        // Urbanos: algo de color (antes tríadas mudas bajo el beat).
        trap: { extensions: ['min7', 'add9'], probability: 0.3 },
        drill: { extensions: ['min7', 'add9'], probability: 0.3 },
        reggaeton: { extensions: ['min7', 'add9'], probability: 0.3 },
        afrobeats: { extensions: ['maj7', 'add9', 'min7'], probability: 0.4 },
        // CELTA/FOLK ATLÁNTICO: armonía MODAL (dórico/mixolidio). Quintas abiertas y
        // SUSPENSIONES (sus2/sus4) — el color celta es la 2ª/4ª sin resolver y el bVII
        // de la progresión, NO las 7ªs/9ªs cálidas de jazz-pop (sonaban "occidental"/blandas).
        // Antes celtic caía a `pop` (maj7/add9). Lo comparten folk/gaélico/atlántico.
        celtic: { extensions: ['sus2', 'sus4', 'triad'], probability: 0.5 },
        // MEDIEVAL: probabilidad 0.95 A PROPÓSITO. En los demás géneros las extensiones son
        // color ocasional; aquí la quinta vacía ES la regla del estilo, no un adorno. Si
        // baja de ~0.9 se cuelan tríadas y el género deja de sonar medieval y pasa a sonar
        // a celta lento, que es el fracaso probable de este género (ver docs/diseno-genero-medieval.md).
        medieval: { extensions: ['open5', 'open4', 'open58'], probability: 0.95 },
        folk: { extensions: ['sus2', 'sus4', 'triad'], probability: 0.45 },
      },

      // === SISTEMA DE ARPEGIOS ===

      // Patrones de arpegio (orden de notas del acorde)
      arpeggioPatterns: {
        up: (notes) => [...notes],                                    // C-E-G
        down: (notes) => [...notes].reverse(),                        // G-E-C
        upDown: (notes) => [...notes, ...notes.slice(1, -1).reverse()], // C-E-G-E
        downUp: (notes) => {
          const rev = [...notes].reverse();
          return [...rev, ...rev.slice(1, -1).reverse()];             // G-E-C-E
        },
        random: (notes) => {
          const shuffled = [...notes];
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
          }
          return shuffled;
        },
        pingPong: (notes) => {                                        // C-G-E (extremos primero)
          if (notes.length < 3) return notes;
          const result = [];
          let low = 0, high = notes.length - 1;
          while (low <= high) {
            result.push(notes[low++]);
            if (low <= high) result.push(notes[high--]);
          }
          return result;
        },
        thirds: (notes) => {                                          // C-G-E-C' (saltos de tercera)
          const extended = [...notes, ...notes.map(n => n + 12)];
          return extended.filter((_, i) => i % 2 === 0).slice(0, notes.length);
        },
        octaves: (notes) => {                                         // C-C'-E-E'-G-G'
          const result = [];
          notes.forEach(n => {
            result.push(n);
            result.push(n + 12);
          });
          return result;
        },
      },

      // Ritmos de arpegio (qué steps tocar en un compás de 16)
      arpeggioRhythms: {
        quarter: [0, 4, 8, 12],                    // Negras
        eighth: [0, 2, 4, 6, 8, 10, 12, 14],       // Corcheas
        sixteenth: Array.from({length: 16}, (_, i) => i), // Semicorcheas
        dotted: [0, 3, 6, 9, 12, 15],              // Punteado
        syncopated: [0, 3, 4, 7, 8, 11, 12, 15],   // Sincopado
        offbeat: [2, 6, 10, 14],                   // Contratiempo
        triplet: [0, 2, 5, 8, 10, 13],             // Tresillos aproximados
        sparse: [0, 6, 10],                        // Espaciado
        house: [0, 3, 6, 8, 11, 14],               // Típico house
        trance: [0, 2, 4, 6, 8, 10, 12, 14],       // Rápido trance
        reggae: [2, 6, 10, 14],                    // Offbeat reggae
        flamenco: [0, 1, 4, 5, 8, 9, 12, 13],      // Rasgueado
      },

      // Perfiles de arpegio por género
      genreArpeggioStyle: {
        house: { patterns: ['up', 'upDown'], rhythms: ['house', 'eighth'], octaveSpan: 1, velocity: 0.7 },
        deephouse: { patterns: ['up', 'down'], rhythms: ['house', 'dotted'], octaveSpan: 1, velocity: 0.6 },
        techno: { patterns: ['up', 'pingPong'], rhythms: ['sixteenth', 'eighth'], octaveSpan: 1, velocity: 0.8 },
        trance: { patterns: ['upDown', 'octaves'], rhythms: ['trance', 'sixteenth'], octaveSpan: 2, velocity: 0.85 },
        ambient: { patterns: ['up', 'random'], rhythms: ['sparse', 'quarter'], octaveSpan: 2, velocity: 0.5 },
        lofi: { patterns: ['up', 'down', 'random'], rhythms: ['dotted', 'syncopated'], octaveSpan: 1, velocity: 0.55 },
        jazz: { patterns: ['up', 'thirds'], rhythms: ['syncopated', 'triplet'], octaveSpan: 1, velocity: 0.65 },
        pop: { patterns: ['up', 'upDown'], rhythms: ['eighth', 'quarter'], octaveSpan: 1, velocity: 0.7 },
        rock: { patterns: ['up', 'down'], rhythms: ['eighth', 'quarter'], octaveSpan: 1, velocity: 0.8 },
        reggae: { patterns: ['down', 'up'], rhythms: ['reggae', 'offbeat'], octaveSpan: 1, velocity: 0.65 },
        flamenco: { patterns: ['down', 'upDown'], rhythms: ['flamenco', 'sixteenth'], octaveSpan: 1, velocity: 0.75 },
        latin: { patterns: ['up', 'upDown'], rhythms: ['syncopated', 'dotted'], octaveSpan: 1, velocity: 0.7 },
        edm: { patterns: ['upDown', 'octaves'], rhythms: ['sixteenth', 'eighth'], octaveSpan: 2, velocity: 0.85 },
        drumandbass: { patterns: ['up', 'pingPong'], rhythms: ['sixteenth', 'syncopated'], octaveSpan: 1, velocity: 0.8 },
        // CELTA: corridas diatónicas de corcheas/semicorcheas (jig/reel), NO el ping-pong
        // de house. Ascendente/ondulante, abarcando dos octavas como una tonada de gaita.
        celtic: { patterns: ['up', 'upDown'], rhythms: ['eighth', 'sixteenth'], octaveSpan: 2, velocity: 0.72 },
        folk: { patterns: ['up', 'upDown'], rhythms: ['eighth', 'quarter'], octaveSpan: 1, velocity: 0.68 },
      },

      noteNames: ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"],

      getNoteFromName(noteName) {
        // Normalizar símbolos unicode ANTES de separar base/modificador. Importa el
        // orden: el bemol ASCII "b" no debe pasar por toUpperCase (lo convertiría en
        // "B" y dejaría de casar el modificador → "Bb" resolvía a B natural).
        const name = String(noteName).replace("♯", "#").replace("♭", "b");
        let base = name.charAt(0).toUpperCase();
        let modifier = name.length > 1 ? name.charAt(1).toLowerCase() : "";

        let semitone = this.noteNames.indexOf(base);
        if (semitone === -1) return 0;

        if (modifier === "#") semitone += 1;
        if (modifier === "b") semitone -= 1;

        return (semitone + 12) % 12;
      },

      // En una progresión menor, III, VI y VII son los acordes de la tonalidad (Do, Fa y Sol sobre La menor): la tabla los
      // da en mayor, a 4, 9 y 11, y i-iv-VII-III tocaba Do# y Sol# fuera de la escala. Una tonalidad mayor con III (la
      // dominante secundaria del gospel) se queda como está.
      semitonoDelGrado(degree, progresion) {
        const enMenor = Array.isArray(progresion) && progresion.includes('i') && !progresion.includes('I');
        if (enMenor && Object.prototype.hasOwnProperty.call(this.gradosMayoresEnMenor, degree)) return this.gradosMayoresEnMenor[degree];
        return this.degreeToSemitone[degree] || 0;
      },

      getCurrentChord(options = {}) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const prog = this.progressions[globalState.harmonyProgression] || this.progressions.minor;
        const degree = prog[(globalState.harmonyProgressionPosition || 0) % prog.length];
        const rootSemitone = this.semitonoDelGrado(degree, prog);
        const isMinor = degree === degree.toLowerCase();
        const isDiminished = degree.includes('°') || degree === 'vii' || degree === 'viio';
        // Solo la 'V' MAYÚSCULA es dominante: incluir 'v' hacía que el v MENOR de berghain/darkPsy/
        // metal/dark recibiera dom7/dom9 (tercera MAYOR 0-4-7) al armonizar con extensiones.
        const isDominant = degree === 'V';

        const keyMidi = this.getNoteFromName(globalState.harmonyKey || 'C');
        const chordRoot = keyMidi + rootSemitone;

        // Determinar si usar extensiones según género
        const genre = options.genre || globalState.autoComposerGenre || 'pop';
        const genreStyle = this.genreChordStyle[genre] || this.genreChordStyle.pop;
        const useExtensions = options.forceExtensions || Math.random() < genreStyle.probability;

        if (!useExtensions) {
          // Triada simple (comportamiento original)
          if (isDiminished) {
            return [chordRoot, chordRoot + 3, chordRoot + 6];
          } else if (isMinor) {
            return [chordRoot, chordRoot + 3, chordRoot + 7];
          } else {
            return [chordRoot, chordRoot + 4, chordRoot + 7];
          }
        }

        // Seleccionar extensión apropiada
        const availableExtensions = genreStyle.extensions;
        let extensionType;

        if (isDiminished) {
          extensionType = 'dim7';
        } else if (isDominant) {
          // Dominantes usan dom7 o dom9
          extensionType = availableExtensions.includes('dom9') ? 'dom9' :
                         availableExtensions.includes('dom7') ? 'dom7' : 'triad';
        } else if (isMinor) {
          // Menores usan min7 o min9
          extensionType = availableExtensions.includes('min9') ? 'min9' :
                         availableExtensions.includes('min7') ? 'min7' : 'triadMinor';
        } else {
          // Mayores usan maj7, add9, etc.
          const majorExts = availableExtensions.filter(e =>
            ['maj7', 'maj9', 'add9', '6', 'sus2', 'sus4'].includes(e));
          extensionType = majorExts.length > 0 ?
                         majorExts[Math.floor(Math.random() * majorExts.length)] : 'triad';
        }

        const intervals = this.chordExtensions[extensionType] || this.chordExtensions.triad;
        return intervals.map(interval => chordRoot + interval);
      },

      // Obtener acorde con extensiones específicas
      getChordWithExtension(degree, extensionType) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const rootSemitone = this.semitonoDelGrado(degree, this.progressions[globalState.harmonyProgression] || this.progressions.minor);
        const keyMidi = this.getNoteFromName(globalState.harmonyKey || 'C');
        const chordRoot = keyMidi + rootSemitone;

        const intervals = this.chordExtensions[extensionType] || this.chordExtensions.triad;
        return intervals.map(interval => chordRoot + interval);
      },

      // Verificar si una nota es chord tone (nota del acorde actual)
      isChordTone(midiNote) {
        const chord = this.getCurrentChord();
        const noteInOctave = midiNote % 12;
        return chord.some(chordNote => chordNote % 12 === noteInOctave);
      },

      // Obtener la nota del acorde más cercana
      getNearestChordTone(midiNote, direction = 0) {
        const chord = this.getCurrentChord();
        const noteInOctave = midiNote % 12;
        const octave = Math.floor(midiNote / 12);

        let nearestDistance = Infinity;
        let nearestNote = midiNote;

        chord.forEach(chordNote => {
          const chordNoteInOctave = chordNote % 12;
          // Probar en la octava actual y adyacentes
          [-12, 0, 12].forEach(octaveOffset => {
            const candidate = (octave * 12) + chordNoteInOctave + octaveOffset;
            const distance = Math.abs(candidate - midiNote);
            // Si hay dirección preferida, penalizar dirección opuesta
            const directionPenalty = direction !== 0 &&
              Math.sign(candidate - midiNote) !== Math.sign(direction) ? 2 : 0;
            if (distance + directionPenalty < nearestDistance) {
              nearestDistance = distance + directionPenalty;
              nearestNote = candidate;
            }
          });
        });

        return nearestNote;
      },

      getCurrentChordName() {
        const globalState = typeof state !== 'undefined' ? state : {};
        const prog = this.progressions[globalState.harmonyProgression] || this.progressions.minor;
        const degree = prog[(globalState.harmonyProgressionPosition || 0) % prog.length];
        const rootSemitone = this.semitonoDelGrado(degree, prog);
        const isMinor = degree === degree.toLowerCase();
        const isDiminished = degree.includes('°') || degree === 'vii' || degree === 'viio';

        const keyMidi = this.getNoteFromName(globalState.harmonyKey || 'C');
        const chordRoot = (keyMidi + rootSemitone) % 12;
        const rootName = this.noteNames[chordRoot];

        // Sufijo según calidad del acorde
        if (isDiminished) {
          return rootName + "dim"; // Bdim, F#dim, etc.
        } else if (isMinor) {
          return rootName + "m";   // Dm, Em, Am, etc.
        } else {
          return rootName;         // C, F, G, etc. (Mayor implícito)
        }
      },

      // === GENERADOR DE ARPEGIOS ===

      /**
       * Genera un arpegio basado en el acorde actual y el género
       * @param {Object} options - Opciones de generación
       * @param {string} options.genre - Género musical (house, trance, etc.)
       * @param {number} options.octave - Octava base (default: 4)
       * @param {string} options.pattern - Patrón específico (up, down, upDown, etc.)
       * @param {string} options.rhythm - Ritmo específico (eighth, sixteenth, etc.)
       * @param {number} options.octaveSpan - Cuántas octavas cubrir (default: 1)
       * @returns {Array} Array de 16 elementos con notas MIDI o null
       */
      generateArpeggio(options = {}) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const totalSteps = typeof STEPS !== 'undefined' ? STEPS : 16;
        const genre = options.genre || globalState.autoComposerGenre || 'house';
        const octave = options.octave || 4;

        // Obtener perfil del género
        const genreStyle = this.genreArpeggioStyle[genre] || this.genreArpeggioStyle.house;
        const octaveSpan = options.octaveSpan || genreStyle.octaveSpan || 1;
        const baseVelocity = options.velocity || genreStyle.velocity || 0.7;

        // Seleccionar patrón y ritmo
        const patternName = options.pattern ||
          genreStyle.patterns[Math.floor(Math.random() * genreStyle.patterns.length)];
        const rhythmName = options.rhythm ||
          genreStyle.rhythms[Math.floor(Math.random() * genreStyle.rhythms.length)];

        const patternFn = this.arpeggioPatterns[patternName] || this.arpeggioPatterns.up;
        const rhythmSteps = this.arpeggioRhythms[rhythmName] || this.arpeggioRhythms.eighth;

        // Obtener acorde actual y extenderlo con octavas
        const baseChord = this.getCurrentChord(options);
        const keyMidi = this.getNoteFromName(globalState.harmonyKey || 'C') + (octave * 12);

        // Construir notas del arpegio (acorde + octavas adicionales)
        // Sin % 12: las extensiones (9ª=14, 11ª, 13ª) y los grados altos conservan su
        // octava real. Con % 12 la 9ª colapsaba a una 2ª pegada a la raíz.
        let arpeggioNotes = baseChord.map(interval => keyMidi + interval);

        // Añadir octavas adicionales si octaveSpan > 1
        for (let i = 1; i < octaveSpan; i++) {
          const octaveUp = arpeggioNotes.map(n => n + (12 * i));
          arpeggioNotes = arpeggioNotes.concat(octaveUp);
        }

        // Aplicar patrón (up, down, upDown, etc.)
        const patternedNotes = patternFn(arpeggioNotes);

        // Generar array de 16 steps
        const arpeggio = new Array(totalSteps).fill(null);

        // Asignar notas a los steps según el ritmo
        rhythmSteps.forEach((step, index) => {
          if (step >= 0 && step < totalSteps) {
            const noteIndex = index % patternedNotes.length;
            const midiNote = patternedNotes[noteIndex];

            // Calcular velocity con humanización
            let velocity = baseVelocity;
            // Acentuar downbeats
            if (step % 4 === 0) velocity = Math.min(1, velocity * 1.15);
            // Pequeña variación aleatoria
            velocity *= (0.92 + Math.random() * 0.16);

            arpeggio[step] = {
              note: midiNote,
              velocity: Math.min(1, velocity),
              duration: 0.8,  // Notas ligeramente staccato
              isArpeggio: true,
            };
          }
        });

        return arpeggio;
      },

      /**
       * Genera acordes (notas simultáneas) en patrón rítmico
       * @param {Object} options - Opciones
       * @returns {Array} Array de 16 elementos con arrays de notas o null
       */
      generateChordPattern(options = {}) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const totalSteps = typeof STEPS !== 'undefined' ? STEPS : 16;
        const genre = options.genre || globalState.autoComposerGenre || 'pop';
        const octave = options.octave || 3;

        // Ritmos de acordes por género
        const chordRhythms = {
          pop: [0, 8],                  // Cada 2 beats
          rock: [0, 4, 8, 12],          // Cada beat
          reggae: [2, 6, 10, 14],       // Offbeat (skank)
          funk: [0, 3, 6, 10, 14],      // Sincopado
          house: [0, 4, 8, 12],         // Four on floor
          jazz: [0, 6, 10],             // Comping jazz
          bossanova: [0, 4, 10, 14],    // Ritmo bossa
          flamenco: [0, 3, 6, 9, 12],   // Rasgueado
          latin: [0, 3, 8, 11],         // Montuno
          celtic: [0, 4, 8, 12],        // Pulso de reel/muñeira: acorde rasgueado a cada beat (bouzouki/guitarra DADGAD)
          folk: [0, 8],                 // Strum suelto cada 2 beats
        };

        const rhythm = chordRhythms[genre] || chordRhythms.pop;
        const chord = this.getCurrentChord({ genre, forceExtensions: options.useExtensions });
        const keyMidi = this.getNoteFromName(globalState.harmonyKey || 'C') + (octave * 12);

        // Construir voicing del acorde
        const chordNotes = chord.map(interval => keyMidi + interval);

        // Generar patrón
        const pattern = new Array(totalSteps).fill(null);

        rhythm.forEach((step, index) => {
          if (step >= 0 && step < totalSteps) {
            // Variación de velocity según posición
            let velocity = 0.7;
            if (step === 0) velocity = 0.85; // Downbeat fuerte
            if (step % 4 === 2) velocity = 0.6; // Upbeats más suaves

            pattern[step] = {
              notes: [...chordNotes],
              velocity: velocity * (0.9 + Math.random() * 0.2),
              duration: genre === 'reggae' ? 0.3 : 1.0,  // Staccato en reggae
              isChord: true,
            };
          }
        });

        return pattern;
      },

      /**
       * Genera rasgueado de guitarra (strumming)
       * @param {Object} options - Opciones
       * @returns {Array} Patrón de rasgueado
       */
      generateStrumPattern(options = {}) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const totalSteps = typeof STEPS !== 'undefined' ? STEPS : 16;
        const genre = options.genre || globalState.autoComposerGenre || 'pop';
        const octave = options.octave || 3;

        // Patrones de rasgueado por género (D=down, U=up, x=mute)
        const strumPatterns = {
          pop: ['D', 'x', 'D', 'U', 'x', 'U', 'D', 'U', 'D', 'x', 'D', 'U', 'x', 'U', 'D', 'U'],
          rock: ['D', 'D', 'x', 'D', 'D', 'D', 'x', 'D', 'D', 'D', 'x', 'D', 'D', 'D', 'x', 'D'],
          reggae: ['x', 'x', 'U', 'x', 'x', 'x', 'U', 'x', 'x', 'x', 'U', 'x', 'x', 'x', 'U', 'x'],
          folk: ['D', 'x', 'U', 'x', 'D', 'U', 'x', 'U', 'D', 'x', 'U', 'x', 'D', 'U', 'x', 'U'],
          flamenco: ['D', 'U', 'D', 'U', 'D', 'x', 'D', 'U', 'D', 'U', 'D', 'U', 'D', 'x', 'D', 'U'],
          bossanova: ['D', 'x', 'x', 'U', 'x', 'D', 'x', 'U', 'D', 'x', 'x', 'U', 'x', 'D', 'U', 'x'],
          latin: ['D', 'x', 'U', 'D', 'x', 'D', 'x', 'U', 'D', 'x', 'U', 'D', 'x', 'D', 'U', 'x'],
        };

        const strumPattern = strumPatterns[genre] || strumPatterns.pop;
        const chord = this.getCurrentChord({ genre });
        const keyMidi = this.getNoteFromName(globalState.harmonyKey || 'C') + (octave * 12);
        const chordNotes = chord.map(interval => keyMidi + interval);

        const pattern = new Array(totalSteps).fill(null);

        strumPattern.forEach((strum, step) => {
          if (strum === 'x') return; // Mute/silencio

          const isDown = strum === 'D';
          const notes = isDown ? [...chordNotes] : [...chordNotes].reverse();

          // En rasgueados, las notas se tocan con micro-delays (efecto strum)
          pattern[step] = {
            notes: notes,
            velocity: isDown ? 0.8 : 0.6,
            duration: 0.5,
            isStrum: true,
            strumDirection: isDown ? 'down' : 'up',
            strumDelay: 0.015, // 15ms entre cada cuerda
          };
        });

        return pattern;
      },

      generateBassLine(options = {}) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const totalSteps = typeof STEPS !== 'undefined' ? STEPS : 16;
        const { density = 0.5, octave = 2, syncopation = 0.3 } = options;
        const chord = this.getCurrentChord();
        const scale = this.scales[globalState.harmonyScale] || this.scales.minor;
        const keyMidi = this.getNoteFromName(globalState.harmonyKey || 'C') + (octave * 12);

        const bassLine = new Array(totalSteps).fill(null);
        // chord llega con la tónica ya sumada y keyMidi también la lleva: hay que quitarla una vez. Sumada dos veces, el
        // bajo solo acertaba en Do; en Sol tocaba una quinta por encima de lo que pedía el acorde.
        const tonicaDelAcorde = this.getNoteFromName(globalState.harmonyKey || 'C');
        const relativaALaTonica = (nota) => (((nota - tonicaDelAcorde) % 12) + 12) % 12;

        // Patrones rítmicos base según densidad
        let activeSteps;
        if (density < 0.25) {
          activeSteps = [0, 8]; // Muy sparse
        } else if (density < 0.4) {
          activeSteps = [0, 4, 8, 12]; // Four on floor
        } else if (density < 0.6) {
          activeSteps = [0, 3, 6, 10, 14]; // Syncopated
        } else if (density < 0.8) {
          activeSteps = [0, 2, 4, 6, 8, 10, 12, 14]; // Eighth notes
        } else {
          activeSteps = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]; // Full
        }

        // Aplicar sincopación
        if (syncopation > 0) {
          activeSteps = activeSteps.map(step => {
            if (Math.random() < syncopation * 0.5) {
              return (step + (Math.random() < 0.5 ? 1 : -1) + totalSteps) % totalSteps;
            }
            return step;
          });
        }

        // Generar notas
        activeSteps.forEach((step, i) => {
          if (step < 0 || step >= totalSteps) return;

          let noteOffset;
          if (i === 0 || Math.random() < 0.6) {
            // Nota raíz del acorde
            noteOffset = relativaALaTonica(chord[0]);
          } else if (Math.random() < 0.7) {
            // Nota del acorde
            noteOffset = relativaALaTonica(chord[Math.floor(Math.random() * chord.length)]);
          } else {
            // Nota de la escala
            noteOffset = scale[Math.floor(Math.random() * scale.length)];
          }

          bassLine[step] = keyMidi + noteOffset;
        });

        return bassLine;
      },

      generateMelody(options = {}) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const totalSteps = typeof STEPS !== 'undefined' ? STEPS : 16;
        const {
          octave = 4,
          density = 0.6,
          jumpRange = 4,
          restProbability = 0.2,
          useContour = true,
          contourType = null,          // Tipo de contorno específico o null para aleatorio
          useMotifs = true,            // Usar motivos repetitivos
          motifLength = 4,             // Longitud del motivo base
          resolveToChordTone = true,   // Resolver frases en notas del acorde
          phraseLength = 8,            // Longitud de frase para resolución
          genre = null,
        } = options;

        const scale = this.scales[globalState.harmonyScale] || this.scales.minor;
        const keyMidi = this.getNoteFromName(globalState.harmonyKey || 'C') + (octave * 12);
        const melody = new Array(totalSteps).fill(null);
        const effectiveGenre = genre || globalState.autoComposerGenre || 'pop';

        // Seleccionar contorno melódico
        let contour = null;
        if (useContour) {
          const contourNames = Object.keys(this.melodicContours);
          const selectedContour = contourType || contourNames[Math.floor(Math.random() * contourNames.length)];
          contour = this.melodicContours[selectedContour];
        }

        // Generar motivo base si está habilitado
        let motif = null;
        if (useMotifs) {
          motif = this.generateMotif(motifLength, scale, jumpRange);
        }

        // Variables de estado para generación
        let lastScaleIndex = Math.floor(scale.length / 2);
        let phrasePosition = 0;
        let motifPosition = 0;
        let isInPhrase = false;
        let phraseStartStep = 0;

        for (let step = 0; step < totalSteps; step++) {
          // Decidir si es un rest
          const isRest = Math.random() > density || Math.random() < restProbability;

          // Forzar nota en puntos de resolución (cada phraseLength steps)
          const isPhraseEnd = (step + 1) % phraseLength === 0;
          const isDownbeat = step % 4 === 0;

          if (isRest && !isPhraseEnd && !isDownbeat) {
            phrasePosition++;
            continue;
          }

          // Calcular índice de escala objetivo
          let targetScaleIndex;

          if (useContour && contour) {
            // Usar contorno melódico
            const contourPosition = step % contour.length;
            const contourValue = contour[contourPosition];
            // Mapear contour (0-7) a índices de escala
            targetScaleIndex = Math.floor((contourValue / 7) * (scale.length - 1));
          } else if (useMotifs && motif && step % motifLength < motif.length) {
            // Usar motivo
            const motifIndex = step % motifLength;
            targetScaleIndex = motif[motifIndex];
          } else {
            // Movimiento aleatorio con preferencia por pasos pequeños
            const direction = Math.random() < 0.5 ? 1 : -1;
            const maxJump = Math.ceil(Math.random() * jumpRange);
            const jump = Math.floor(Math.random() * maxJump) * direction;
            targetScaleIndex = lastScaleIndex + jump;
          }

          // Clamp al rango de la escala
          targetScaleIndex = Math.max(0, Math.min(scale.length - 1, targetScaleIndex));

          // Calcular nota MIDI
          let midiNote = keyMidi + scale[targetScaleIndex];

          // Resolver a chord tone en finales de frase
          if (resolveToChordTone && isPhraseEnd) {
            midiNote = this.getNearestChordTone(midiNote, -1); // Preferir movimiento descendente
          }

          // Calcular velocity con expresión musical
          let velocity = 0.5 + Math.random() * 0.4;

          // Acentuar downbeats
          if (isDownbeat) {
            velocity = Math.min(1, velocity * 1.15);
          }

          // Acentuar notas del acorde
          if (this.isChordTone(midiNote)) {
            velocity = Math.min(1, velocity * 1.08);
          }

          // Reducir velocity en notas de paso
          if (!this.isChordTone(midiNote) && !isDownbeat) {
            velocity *= 0.85;
          }

          // Crescendo hacia final de frase
          if (phrasePosition >= phraseLength - 3) {
            velocity = Math.min(1, velocity * (1 + (phrasePosition - (phraseLength - 3)) * 0.05));
          }

          // Determinar duración
          let duration = 1;
          if (isPhraseEnd) {
            duration = 2; // Notas largas en resolución
          } else if (Math.random() < 0.15) {
            duration = 2; // Algunas notas ligadas
          } else if (Math.random() < 0.1 && !isDownbeat) {
            duration = 0.5; // Notas cortas para variedad
          }

          melody[step] = {
            note: midiNote,
            velocity: velocity,
            duration: duration,
            isChordTone: this.isChordTone(midiNote),
            isPhraseEnd: isPhraseEnd,
          };

          lastScaleIndex = targetScaleIndex;
          phrasePosition = isPhraseEnd ? 0 : phrasePosition + 1;
        }

        return melody;
      },

      // Generar un motivo melódico reutilizable
      generateMotif(length = 4, scale, jumpRange = 3) {
        const motif = [];
        let currentIndex = Math.floor(scale.length / 2);

        for (let i = 0; i < length; i++) {
          motif.push(currentIndex);

          // Movimiento melódico característico del motivo
          if (i < length - 1) {
            const patterns = [
              () => currentIndex + 1,                    // Step up
              () => currentIndex - 1,                    // Step down
              () => currentIndex + 2,                    // Skip up
              () => currentIndex - 2,                    // Skip down
              () => currentIndex,                        // Repeat
              () => Math.floor(scale.length / 2),        // Return to center
            ];
            const nextIndex = patterns[Math.floor(Math.random() * patterns.length)]();
            currentIndex = Math.max(0, Math.min(scale.length - 1, nextIndex));
          }
        }

        return motif;
      },

      // AQUÍ VIVÍA `generateCounterMelody` (borrado 2026-08-30). Implementaba movimiento
      // contrario, ritmo complementario y consonancia en lo fuerte… y NADIE lo llamaba: cero
      // referencias en todo src/ y en app.js. El contrapunto que sí suena es
      // src/autocomposer/apply-counterpoint.js —contrapunto de especies completo, con
      // prohibición de quintas paralelas y notas de paso en lo débil—, consumido desde
      // refresh-managed-clip-midi. Esto era una segunda versión, peor y muerta.
      //   Se borra en vez de enchufarse: dos motores para lo mismo es cómo se llega a que
      // nadie sepa cuál manda. Está en el historial si alguna vez hace falta.

      // Detectar y aplicar cadencia al final de una sección
      applyCadence(cadenceType = 'perfect') {
        const globalState = typeof state !== 'undefined' ? state : {};
        const cadence = this.cadences[cadenceType] || this.cadences.perfect;

        // Guardar posición original
        const originalPosition = globalState.harmonyProgressionPosition || 0;

        // La cadencia reemplaza los últimos acordes de la progresión
        const cadenceResult = {
          chords: [],
          duration: cadence.length,
        };

        cadence.forEach((degree, index) => {
          const rootSemitone = this.semitonoDelGrado(degree, this.progressions[globalState.harmonyProgression] || this.progressions.minor);
          const keyMidi = this.getNoteFromName(globalState.harmonyKey || 'C');
          const isMinor = degree === degree.toLowerCase();

          const chord = isMinor ?
            [keyMidi + rootSemitone, keyMidi + rootSemitone + 3, keyMidi + rootSemitone + 7] :
            [keyMidi + rootSemitone, keyMidi + rootSemitone + 4, keyMidi + rootSemitone + 7];

          cadenceResult.chords.push({
            degree: degree,
            notes: chord,
            isResolution: index === cadence.length - 1,
          });
        });

        return cadenceResult;
      },

      // Determinar la cadencia apropiada para el género
      getCadenceForGenre(genre) {
        const genreCadences = {
          jazz: ['jazz251', 'backdoor', 'tritone'],
          blues: ['jazz251', 'perfect'],
          pop: ['perfect', 'plagal', 'deceptive'],
          rock: ['perfect', 'plagal'],
          metal: ['half', 'perfect', 'deceptive'],
          punk: ['perfect', 'half'],
          funk: ['jazz251', 'backdoor'],
          soul: ['jazz251', 'plagal'],
          ambient: ['plagal', 'half'],
          edm: ['perfect', 'half'],
          trance: ['perfect', 'deceptive'],
          reggae: ['plagal', 'perfect'],
          ska: ['perfect', 'plagal'],
          synthwave: ['deceptive', 'perfect'],
          drill: ['half', 'deceptive'],
          afrobeats: ['plagal', 'perfect'],
          reggaeton: ['perfect', 'half'],
        };

        const options = genreCadences[genre] || genreCadences.pop;
        return options[Math.floor(Math.random() * options.length)];
      },

      advanceProgression() {
        const globalState = typeof state !== 'undefined' ? state : {};
        const prog = this.progressions[globalState.harmonyProgression] || this.progressions.minor;

        if (typeof state !== 'undefined') {
          state.harmonyProgressionPosition = ((state.harmonyProgressionPosition || 0) + 1) % prog.length;
        }

        // Actualizar UI
        const chordDisplay = document.getElementById("harmonyCurrentChord");
        if (chordDisplay) {
          chordDisplay.textContent = this.getCurrentChordName();
        }

        return this.getCurrentChord();
      },

      applyBassLineToPattern(options = {}) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const totalSteps = typeof STEPS !== 'undefined' ? STEPS : 16;

        const safeDensity = Math.max(0, Math.min(1, Number(options.density)));
        const safeSync = Math.max(0, Math.min(1, Number(options.syncopation)));
        const safeOctave = Math.max(0, Math.min(6, Number(options.octave)));
        const bassLine = this.generateBassLine({
          density: Number.isFinite(safeDensity) ? safeDensity : (globalState.autoComposerIntensity || 0.5),
          syncopation: Number.isFinite(safeSync) ? safeSync : (globalState.humanize || 0.1),
          octave: Number.isFinite(safeOctave) ? safeOctave : 2,
        });

        // Guardar notas en state
        if (typeof state !== 'undefined') {
          state.bassNotesByStep = bassLine;
        }

        // Actualizar patrón de bass (activar steps donde hay nota)
        const newPattern = bassLine.map(note => note !== null ? 1 : 0);
        if (typeof state !== 'undefined' && state.patterns) {
          state.patterns.bass = newPattern;
        }

        // Renderizar
        const container = document.getElementById("steps-bass");
        if (container) {
          const steps = container.querySelectorAll(".step");
          steps.forEach((stepEl, i) => {
            stepEl.classList.toggle("active", newPattern[i] === 1);
          });
        }

        if (typeof pushUndoState === 'function') {
          pushUndoState("Generar bass line");
        }
      },

      setKey(key) {
        if (typeof state !== 'undefined') {
          state.harmonyKey = key;
        }
        const el = document.getElementById("harmonyKey");
        if (el) el.value = key;
      },

      setScale(scale) {
        if (typeof state !== 'undefined') {
          state.harmonyScale = scale;
        }
        const el = document.getElementById("harmonyScale");
        if (el) el.value = scale;
      },

      setProgression(progression) {
        if (typeof state !== 'undefined') {
          state.harmonyProgression = progression;
          state.harmonyProgressionPosition = 0;
        }
        const el = document.getElementById("harmonyProgression");
        if (el) el.value = progression;

        const chordDisplay = document.getElementById("harmonyCurrentChord");
        if (chordDisplay) {
          chordDisplay.textContent = this.getCurrentChordName();
        }
      },

      getMixerBasePatternForPreset(presetKey) {
        const presets = {
          technoIndustrial: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
            clap: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          },
          technoMinimal: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0],
            clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          },
          technoBerghain: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0],
            clap: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0],
          },
          industrialHard: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0],
            hihat: [1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
            clap: [0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0],
          },
          deepHouse: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0],
            clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          },
          disco: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
            clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
          },
          soulfulHouse: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0],
            clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          },
          acidHouse: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0],
            clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
          },
          ambientDrone: {
            kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
            hihat: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
            clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          },
          ambientEthereal: {
            kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
            hihat: [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],
            clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          },
          experimentalModal: {
            kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
            hihat: [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1],
            clap: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          },
          darkAmbient: {
            kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
            hihat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          },
          upliftingTrance: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
            clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
          },
          psyTrance: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
            hihat: [1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1],
            clap: [0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0],
          },
          progressiveTrance: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0],
            clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
          },
          darkPsy: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0],
            hihat: [1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
            clap: [0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0],
          },
        };
        return presets[presetKey] || null;
      },

      applyMixerBasePattern(presetKey) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const totalSteps = typeof STEPS !== 'undefined' ? STEPS : 16;
        const base = this.getMixerBasePatternForPreset(presetKey);
        if (!base) return 0;
        let changed = 0;
        ["kick", "snare", "hihat", "clap"].forEach((track) => {
          if (globalState.lockedTracks?.has(track)) return;
          const pattern = base[track];
          if (!Array.isArray(pattern) || pattern.length !== totalSteps) return;
          const normalized = pattern.map((step) => (step ? 1 : 0));
          const prev = globalState.patterns?.[track];
          const isDifferent = !Array.isArray(prev) || prev.length !== totalSteps || prev.some((step, idx) => (step ? 1 : 0) !== normalized[idx]);
          if (!isDifferent) return;
          if (globalState.patterns) {
            globalState.patterns[track] = normalized;
          }
          changed += 1;
        });
        if (changed > 0 && typeof requestStepGridVisualRefresh === 'function') {
          requestStepGridVisualRefresh();
        }
        return changed;
      },

      // Aplicar preset de estilo completo
      applyStylePreset(presetKey) {
        const globalState = typeof state !== 'undefined' ? state : {};
        const preset = this.stylePresets[presetKey];
        if (!preset) {
          console.warn(`[HarmonyEngine] Preset no encontrado: ${presetKey}`);
          return false;
        }

        // Aplicar tonalidad y escala
        this.setKey(preset.key);
        this.setScale(preset.scale);
        this.setProgression(preset.progression);

        // Aplicar BPM
        if (preset.bpm && preset.bpm.default && typeof state !== 'undefined') {
          state.bpm = preset.bpm.default;
          const tempoEl = document.getElementById("tempo");
          const tempoValueEl = document.getElementById("tempoValue");
          if (tempoEl) tempoEl.value = preset.bpm.default;
          if (tempoValueEl) tempoValueEl.textContent = preset.bpm.default;
        }

        // Aplicar patrón de bass
        if (preset.bassPattern && this.bassPatterns[preset.bassPattern] && typeof state !== 'undefined' && state.patterns) {
          state.patterns.bass = [...this.bassPatterns[preset.bassPattern]];
          // Renderizar patrón
          const container = document.getElementById("steps-bass");
          if (container) {
            const steps = container.querySelectorAll(".step");
            steps.forEach((stepEl, i) => {
              stepEl.classList.toggle("active", state.patterns.bass[i] === 1);
            });
          }
        }

        // Aplicar efectos recomendados
        if (preset.recommendedFx && typeof state !== 'undefined') {
          const fx = preset.recommendedFx;
          if (fx.fuzz !== undefined) {
            state.masterFuzz = fx.fuzz;
            if (typeof setMasterFuzz === "function") setMasterFuzz(fx.fuzz);
            const fuzzEl = document.getElementById("masterFuzz");
            if (fuzzEl) fuzzEl.value = fx.fuzz;
          }
          if (fx.sidechain !== undefined) {
            state.sidechain = fx.sidechain;
            const scEl = document.getElementById("sidechain");
            if (scEl) scEl.value = fx.sidechain;
          }
          if (fx.delay !== undefined) {
            state.returnDelayLevel = fx.delay;
            if (typeof fxDelayWet !== 'undefined' && fxDelayWet) {
              (window.RejillaDelCompas ? window.RejillaDelCompas.programarValor(fxDelayWet.gain, fx.delay, window.audioCtx) : (fxDelayWet.gain.value = fx.delay));
            }
            const delEl = document.getElementById("returnDelayLevel");
            if (delEl) delEl.value = fx.delay;
          }
          if (fx.reverb !== undefined) {
            state.returnReverbLevel = fx.reverb;
            if (typeof fxReverbWet !== 'undefined' && fxReverbWet) {
              (window.RejillaDelCompas ? window.RejillaDelCompas.programarValor(fxReverbWet.gain, fx.reverb, window.audioCtx) : (fxReverbWet.gain.value = fx.reverb));
            }
            const revEl = document.getElementById("returnReverbLevel");
            if (revEl) revEl.value = fx.reverb;
          }
        }

        const mixerBaseChanges = globalState.harmonyApplyMixerBase ? this.applyMixerBasePattern(presetKey) : 0;

        // Guardar en undo
        if (typeof pushUndoState === "function") {
          pushUndoState(`Aplicar estilo: ${preset.name}`);
        }

        // Generar bass line con parámetros del preset
        this.applyBassLineToPattern({
          density: preset.bassDensity || 0.5,
          octave: preset.bassOctave || 2,
          syncopation: preset.bassSyncopation || 0.2
        });

        console.log(`[HarmonyEngine] Estilo aplicado: ${preset.name} (mixer base: ${mixerBaseChanges})`);
        return true;
      },

      // Obtener lista de presets por categoría
      getPresetsByCategory(category) {
        const categories = {
          techno: ["technoIndustrial", "technoMinimal", "technoBerghain", "industrialHard"],
          house: ["deepHouse", "disco", "soulfulHouse", "acidHouse"],
          ambient: ["ambientDrone", "ambientEthereal", "experimentalModal", "darkAmbient"],
          trance: ["upliftingTrance", "psyTrance", "progressiveTrance", "darkPsy"]
        };
        return categories[category] || [];
      },

      // Obtener todos los nombres de presets
      getAllPresetNames() {
        return Object.entries(this.stylePresets).map(([key, preset]) => ({
          key,
          name: preset.name,
          bpm: preset.bpm?.default || 120
        }));
      }
    };

    // ============================================
    // FUNCIONES AUXILIARES
    // ============================================

    function attachHarmonyControls() {
      const keySelect = document.getElementById("harmonyKey");
      const scaleSelect = document.getElementById("harmonyScale");
      const progressionSelect = document.getElementById("harmonyProgression");
      const generateBassBtn = document.getElementById("harmonyGenerateBass");
      const advanceChordBtn = document.getElementById("harmonyAdvanceChord");
      const applyMixerBaseToggle = document.getElementById("harmonyApplyMixerBase");

      if (keySelect) {
        keySelect.addEventListener("change", () => {
          HarmonyEngine.setKey(keySelect.value);
        });
      }

      if (scaleSelect) {
        scaleSelect.addEventListener("change", () => {
          HarmonyEngine.setScale(scaleSelect.value);
        });
      }

      if (progressionSelect) {
        progressionSelect.addEventListener("change", () => {
          HarmonyEngine.setProgression(progressionSelect.value);
        });
      }

      if (generateBassBtn) {
        generateBassBtn.addEventListener("click", () => {
          HarmonyEngine.applyBassLineToPattern();
          generateBassBtn.textContent = "Bass generado";
          generateBassBtn.classList.add("success");
          setTimeout(() => {
            generateBassBtn.textContent = "Generar Bass";
            generateBassBtn.classList.remove("success");
          }, 1100);
        });
      }

      if (advanceChordBtn) {
        advanceChordBtn.addEventListener("click", () => {
          HarmonyEngine.advanceProgression();
        });
      }

      if (applyMixerBaseToggle) {
        const globalState = typeof state !== 'undefined' ? state : {};
        applyMixerBaseToggle.checked = Boolean(globalState.harmonyApplyMixerBase);
        applyMixerBaseToggle.addEventListener("change", () => {
          if (typeof state !== 'undefined') {
            state.harmonyApplyMixerBase = Boolean(applyMixerBaseToggle.checked);
          }
          if (typeof saveWorkspaceUiState === 'function') {
            saveWorkspaceUiState();
          }
        });
      }

      // Style Preset selector y botón
      const stylePresetSelect = document.getElementById("harmonyStylePreset");
      const applyPresetBtn = document.getElementById("harmonyApplyPreset");

      if (applyPresetBtn) {
        applyPresetBtn.addEventListener("click", () => {
          const presetKey = stylePresetSelect?.value;
          if (presetKey && presetKey !== "") {
            const success = HarmonyEngine.applyStylePreset(presetKey);
            if (success) {
              // Feedback visual
              applyPresetBtn.textContent = "¡Aplicado!";
              applyPresetBtn.classList.add("success");
              setTimeout(() => {
                applyPresetBtn.textContent = "Aplicar Preset";
                applyPresetBtn.classList.remove("success");
              }, 1500);
            } else {
              applyPresetBtn.textContent = "Preset no disponible";
              setTimeout(() => {
                applyPresetBtn.textContent = "Aplicar Preset";
              }, 1500);
            }
          } else {
            // Si está en modo Manual, mostrar mensaje
            applyPresetBtn.textContent = "Selecciona preset";
            setTimeout(() => {
              applyPresetBtn.textContent = "Aplicar Preset";
            }, 1500);
          }
        });
      }

      // Actualizar indicadores al cambiar el preset
      if (stylePresetSelect) {
        stylePresetSelect.addEventListener("change", () => {
          const presetKey = stylePresetSelect.value;
          if (presetKey && presetKey !== "") {
            const preset = HarmonyEngine.stylePresets[presetKey];
            if (preset) {
              // Actualizar los selectores para mostrar lo que se aplicará
              if (keySelect) keySelect.value = preset.key;
              if (scaleSelect) scaleSelect.value = preset.scale;
              if (progressionSelect) progressionSelect.value = preset.progression;
              // No aplicar automáticamente, esperar al botón
            }
          }
        });
      }
    }

    // Auto-advance en Auto DJ
    function harmonyAutoAdvance() {
      const globalState = typeof state !== 'undefined' ? state : {};
      const totalSteps = typeof STEPS !== 'undefined' ? STEPS : 16;

      if (!globalState.harmonyAutoAdvance) return;
      // Gating: con auto-composer activo, la progresion la lleva el
      // auto-composer. HarmonyEngine no debe avanzar en paralelo.
      if (globalState.autoComposerEnabled) return;
      if ((globalState.playbackStepCounter || 0) % (totalSteps * (globalState.harmonyBarsPerChord || 4)) === 0) {
        HarmonyEngine.advanceProgression();
      }
    }

    // ============================================
    // EXPORTAR
    // ============================================

    if (typeof module !== 'undefined' && module.exports) {
      module.exports = { HarmonyEngine, attachHarmonyControls, harmonyAutoAdvance };
    }

    if (typeof window !== 'undefined') {
      window.HarmonyEngine = HarmonyEngine;
      window.attachHarmonyControls = attachHarmonyControls;
      window.harmonyAutoAdvance = harmonyAutoAdvance;
    }

})();
