/**
 * AUTO-MIGRATED: getAutoComposerMacroHarmonyPlan (Fase 3)
 */
(function() {
  'use strict';

  function getAutoComposerMacroHarmonyPlan(options = {}) {
    const genre = String(options.genreKey || "mixed").toLowerCase();
    const sectionKey = String(options.sectionKey || "loop").toLowerCase();
    const macroPhase = String(options.macroPhase || "groove").toLowerCase();
    const songForm = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(options.songForm) ? options.songForm : "auto";
    const intensity = clamp(Number(options.intensity) || 0.55, 0, 1);
    const energy = clamp(Number(options.energy) || 0.58, 0, 1);
    const phaseMap = {
      intro: { progressions: ["ambient", "modal", "minor"], scales: ["minor", "dorian", "pentatonic"], advanceChance: 0.1 },
      groove: { progressions: ["minor", "deepHouse", "pop"], scales: ["minor", "dorian", "major"], advanceChance: 0.18 },
      build: { progressions: ["tension", "epic", "psyProgressive"], scales: ["phrygian", "harmonicMinor", "minor"], advanceChance: 0.24 },
      peak: { progressions: ["uplifting", "epic", "industrial"], scales: ["harmonicMinor", "minor", "phrygian"], advanceChance: 0.32 },
      break: { progressions: ["ambient", "drone", "modal"], scales: ["dorian", "minor", "pentatonic"], advanceChance: 0.12 },
      final: { progressions: ["epic", "uplifting", "psyProgressive"], scales: ["harmonicMinor", "minor", "phrygian"], advanceChance: 0.28 },
      outro: { progressions: ["ambient", "modal", "minor"], scales: ["minor", "dorian", "pentatonic"], advanceChance: 0.08 },
    };
    const sectionProgressions = sectionKey === "chorus" || sectionKey === "drop"
      ? ["epic", "uplifting", "pop", "rock"]
      : (sectionKey === "bridge" || sectionKey === "break"
        ? ["modal", "drone", "tension"]
        : (sectionKey === "build"
          ? ["tension", "psyProgressive", "industrial"]
          : ["minor", "deepHouse", "pop"]));
    const genreProgressions = {
      // clásicos: FUNCIONALES con cadencia (2026-07-10) — I-IV-V-I vive en la clave 'rock'.
      classical: ["soulfulHouse", "rock", "jazz251", "ethereal", "heroic"],
      orchestral: ["heroic", "soulfulHouse", "ethereal", "rock"],
      rock: ["rock", "minor", "epic"],
      punk: ["rock", "minor", "tension"],
      metal: ["dark", "industrialHard", "minor"],
      // reggae/ska/afrobeats: sus progresiones PROPIAS del HarmonyEngine (reggaeOne…,
      // skaClassic…, afroOne…) ya las enruta la receta por canción; aquí faltaba la vía
      // SIN receta (la primera canción del género antes del reroll — el patrón conocido
      // "el primer género se aplica a medias"), que seguía con genéricas.
      reggae: ["reggaeOne", "reggaeTwo", "reggaeThree"],
      // acustico FALTABA (auditoría 2026-08-24): canción de autor — vuelta cantable
      // (I-V-vi-IV), círculo cálido (I-vi-ii-V) y el menor franco. Sin modos exóticos.
      acustico: ["pop", "soulfulHouse", "minor"],
      ska: ["skaClassic", "skaMajor", "skaTwoTone"],
      pop: ["pop", "disco", "heroic"],
      synthwave: ["epic", "uplifting", "minor"],
      // techno: fuera technoDark (i-bII-bVII-i — el napolitano cada compás sonaba a
      // trance). El pedal va DOS veces en el pool a propósito: no es un descuido, es el
      // sesgo — dos de cada tres canciones sobre tónica fija, y technoMinimal (i-i-i-bVII)
      // como la cara que respira un poco. Revertir: ["technoMinimal","technoDark","industrial"].
      techno: ["technoPedal", "technoPedal", "technoMinimal"],
      hardtechno: ["industrialHard", "technoDark", "tension"],
      house: ["deepHouse", "disco", "soulfulHouse"],
      trance: ["uplifting", "epicTrance", "psyProgressive"],
      goa: ["goaTrance", "darkPsy", "psyProgressive"],
      drumandbass: ["psyProgressive", "epic", "dark"],
      lofi: ["ambient", "modal", "minor"],
      ambient: ["ambient", "drone", "ethereal"],
      mixed: ["minor", "pop", "deepHouse"],
      // Generos anadidos: progresiones idiomaticas. Para arabic, la armonia frigia REAL
      // (i-bII-III-iv) ya viene de AUTO_COMPOSER_HARMONY_PROFILES.arabic; aqui solo van
      // claves VALIDAS del select (minor/dark) para no meter color occidental. (Antes
      // tenia learned_arabic_*/goaTrance: claves inexistentes en el select = inerte. Ver
      // auditoria 2026-06.)
      arabic: ["minor", "dark"],
      // jazz: el ii-V-I (jazz251) es LA cadencia que define el jazz; antes su pool era
      // modal/soulfulHouse/ambient y NUNCA sonaba la dominante → "no suena a jazz".
      jazz: ["jazz251", "modal", "soulfulHouse"],
      // funk: VAMP de un acorde dórico ("the One"), no una progresión que avanza cada
      // compás; 'modal' = i-VII vamp. Antes soulfulHouse/disco movían acordes = no era funk.
      funk: ["modal", "minor", "soulfulHouse"],
      // blues: 12 compases REAL (rockBlues I-IV-I-I/IV-IV-I-I/V-IV-I-V); 'blues'=8-bar de
      // respaldo. Antes usaba 'rock' (I-V-vi-IV pop) y no completaba la forma de blues.
      blues: ["rockBlues", "blues", "minor"],
      // latinos/soul: montuno y círculo I-vi-ii-V (soulfulHouse) con color mayor/disco.
      // Antes NO tenían entrada → caían a mixed (minor/pop/deepHouse) genérico.
      salsa: ["soulfulHouse", "disco", "pop"],
      latin: ["soulfulHouse", "disco", "pop"],
      soul: ["soulfulHouse", "pop", "minor"],
      bossanova: ["jazz251", "soulfulHouse", "ethereal"],
      world: ["modal", "soulfulHouse", "ambient"],
      afrobeats: ["afroOne", "afroTwo", "disco"],
      reggaeton: ["deepHouse", "minor", "pop"],
      hiphop: ["modal", "minor", "soulfulHouse"],
      drill: ["technoDark", "dark", "tension"],
      chillout: ["ambient", "modal", "ethereal"],
      deephouse: ["deepHouse", "soulfulHouse", "modal"],
      techhouse: ["technoMinimal", "deepHouse", "technoDark"],
      acid: ["technoDark", "goaTrance", "technoMinimal"],
      psytrance: ["goaTrance", "darkPsy", "psyProgressive"],
      // HARDCORE (07-30): compartía terna EXACTA con gabber. El gabber es armonía estática
      // de muro (industrialHard/tension/dark); el happy hardcore es trance acelerado, y su
      // euforia viene justo de la progresión ascendente. uplifting (i-VI-III-VII) y
      // epicTrance (i-VI-iv-VII) son las suyas — ambas validadas en HarmonyEngine Y en el
      // <select #harmonyProgression>, como exige la nota de este archivo.
      hardcore: ["uplifting", "epicTrance", "minor"],
      // edm tenía escala propia pero no progresión → caía a "mixed". Festival/big-room:
      // uplifting (arranque), deepHouse (groove), epic (drop).
      edm: ["uplifting", "deepHouse", "epic"],
      // Celtic: vamps modales con bordón (claves celtic* del HarmonyEngine, ya
      // seleccionables en #harmonyProgression); "modal" como red de seguridad.
      celtic: ["celticModal", "celticReel", "modal"],
      // Balcánico: ya con sus claves PROPIAS (balkanVamp/balkanHijaz llegaron después de
      // que esta entrada reusara las celtic*); celticModal queda de red de seguridad.
      balkan: ["balkanVamp", "balkanHijaz", "celticModal"],
      // Gypsy jazz/manouche: la dominante (gypsyMinor i-iv-V-i) + ii-V-I; antes caía a mixed.
      gypsyswing: ["gypsyMinor", "jazz251", "minor"],
      // ── LOS 7 ELECTRÓNICOS QUE CAÍAN A mixed (auditoría 07-29) ────────────────
      // mixed = ["minor", "pop", "deepHouse"], y este pool va PRIMERO (línea ~170),
      // así que "pop" — el I-V-vi-IV de mil éxitos — encabezaba la armonía de un
      // gabber, un industrial y un dubstep. Todas las claves de abajo están validadas
      // en los DOS sitios que hacen falta: HarmonyEngine.progressions y el <select>
      // #harmonyProgression (si falta en el select, apply-harmony no casa y la entrada
      // es inerte — le pasa hoy a berghain/acidHouse/spacey, que existen en el motor
      // pero no en el desplegable).
      minimal: ["technoMinimal", "modal", "drone"],          // el loop hipnótico: mínimo movimiento armónico
      jungle: ["minor", "modal", "dark"],                    // riddim: pocos acordes, el bajo manda
      breakbeat: ["deepHouse", "disco", "minor"],            // rave británica — hereda del house
      dubstep: ["dark", "tension", "minor"],                 // halftime pesado
      gabber: ["industrialHard", "tension", "dark"],         // el muro estático (hardcore va por uplifting: es otro idioma)
      industrial: ["industrial", "industrialHard", "drone"], // tenía clave propia en el motor y no la usaba
      dark: ["dark", "darkPsy", "technoDark"],
      // ── HUECOS RESTANTES (auditoría 07-29): todos estos caían a mixed, o sea con
      // "pop" (el I-V-vi-IV del Axis) en el pool de un tráiler de cine, un palo
      // flamenco o un riddim. Expuesto en los caminos SIN receta activa (la primera
      // canción del género, o un género sin familia). Claves validadas en
      // HarmonyEngine + <select #harmonyProgression>, como exige la nota de arriba.
      cinematic: ["heroic", "ethereal", "tension"],       // tráiler: épica + suspenso, cero pop
      trap: ["dark", "minor", "tension"],                  // como drill, su hermano
      disco: ["disco", "soulfulHouse", "funkHouse"],
      grunge: ["rock", "minor", "tension"],
      hardrock: ["rock", "rockClassic", "minor"],
      funkrock: ["funkHouse", "rock", "modal"],
      // fusion (banda electro-funk): el vamp funk sobre armonía de club — funkHouse
      // (el giro funk que ya usa funkrock) + deepHouse (su lado de pista) + modal
      // (el vamp dórico de "the One"). Nada de círculos pop: aquí manda el groove.
      fusion: ["funkHouse", "deepHouse", "modal"],
      raggamuffin: ["raggaSleng", "raggaBounce", "dubVamp"], // riddim digital PROPIO (2026-09-01): antes heredaba reggaeOne/genéricos
      asiandub: ["drone", "modal", "minor"],               // dub: armonía estática, el bajo manda
      medieval: ["medievalDrone", "medievalOrganum", "medievalDorian"], // tenía 6 claves propias SIN usar
      balkanbeats: ["balkanHungaro", "balkanCocek", "balkanHijaz"],   // 2026-09-03: las que caben en la húngara/armónica
      flamenco: ["arabicAndalusi", "minor", "modal"],      // la cadencia andaluza vive en arabicAndalusi
      nativeamerican: ["drone", "modal", "ambient"],
      newage: ["ambient", "ethereal", "modal"],
      // Palimpsesto: armonía QUIETA a propósito — el interés está en qué motivo vuelve y
      // cómo, no en a dónde va el acorde. Modal/drone dejan sitio; "minor" de red.
      // Las tres claves validadas en HarmonyEngine.progressions Y en #harmonyProgression.
      palimpsesto: ["modal", "drone", "minor"],
      // indian: neutro a propósito — la armonía real la pone el motor maqam (raga);
      // mismo criterio que arabic (no meter color occidental), pero sin caer a "pop".
      indian: ["drone", "minor", "modal"],
    };
    const genreScales = {
      // ACUSTICO era el ÚNICO de los 64 géneros ausente de esta tabla (2026-08-11,
      // auditoría: nota 14/100 con "escala 0") → caía al pool genérico `mixed` y su
      // armonía no tenía carácter propio. Cantautor: mayor/menor francos y el dórico
      // que ya declara su perfil de melodía — sin modos exóticos, que aquí no pintan.
      acustico: ["major", "minor", "dorian"],
      rock: ["minor", "major", "pentatonic"],
      punk: ["minor", "phrygian", "pentatonic"],
      metal: ["phrygian", "harmonicMinor", "minor"],
      reggae: ["major", "dorian", "minor"],
      ska: ["major", "dorian", "minor"],
      pop: ["major", "minor", "pentatonic"],
      // SYNTHWAVE: mismo patrón que trance (progresiones epic/uplifting/minor = MENORES) →
      // "major" en el pool chocaría igual (3ª mayor melódica sobre acordes menores). Menor.
      synthwave: ["minor", "dorian", "harmonicMinor"],
      techno: ["minor", "phrygian", "dorian"],
      hardtechno: ["phrygian", "harmonicMinor", "minor"],
      house: ["major", "dorian", "minor"],
      // TRANCE: la escala DEBE ser menor. Sus progresiones son TODAS menores (uplifting
      // i-VI-III-VII, epicTrance i-VI-iv-VII, psyProgressive i-bVII-VI-bVII); tener "major"
      // en el pool metía la 3ª MAYOR de la melodía sobre acordes MENORES → choque de
      // cross-relación 3ª mayor↔menor = "desafina/disuena" (oído 07-22). minor/harmonicMinor/
      // dorian llevan la 3ª menor coherente con los acordes. harmonicMinor = la sensible del
      // trance clásico. (El "uplift" lo dan la progresión y la energía, NO una escala mayor.)
      trance: ["minor", "harmonicMinor", "dorian"],
      goa: ["phrygian", "harmonicMinor", "minor"],
      drumandbass: ["minor", "phrygian", "harmonicMinor"],
      lofi: ["minor", "dorian", "pentatonic"],
      ambient: ["dorian", "minor", "pentatonic"],
      mixed: ["minor", "major", "dorian"],
      // Generos anadidos: escalas idiomaticas (phrygian/harmonicMinor = sabor arabe/modal)
      arabic: ["arabic", "phrygian", "harmonicMinor"],
      jazz: ["dorian", "mixolydian", "minor", "major"],   // mixolydian = color de dominante (bebop)
      funk: ["dorian", "minor", "pentatonic"],
      blues: ["minor", "pentatonic", "major"],
      afrobeats: ["major", "dorian", "minor"],
      reggaeton: ["minor", "phrygian", "harmonicMinor"],
      hiphop: ["minor", "dorian", "phrygian"],
      drill: ["phrygian", "harmonicMinor", "minor"],
      chillout: ["dorian", "major", "pentatonic"],
      deephouse: ["major", "dorian", "minor"],
      techhouse: ["dorian", "major", "minor"],
      edm: ["major", "dorian", "minor"],
      // Celtic: dórico nuclear + mixolidio (gaitero); ambos seleccionables en #harmonyScale.
      celtic: ["celtic", "dorian", "mixolydian"],
      // Balcánico: menor gitana (la 2ª aumentada) + harmonicMinor/phrygian de respaldo.
      // "balkan" NO existe en AUTO_COMPOSER_SCALE_MAP (sí en HarmonyEngine): pedirla aquí
      // caía al fallback. 'hungarian' son los MISMOS intervalos [0,2,3,6,7,8,11] con la
      // clave que el motor sí resuelve. Y fuera 'phrygian', que difiere en tres grados por
      // un semitono y era la mitad del "siempre suena desafinada".
      balkan: ["hungarian", "harmonicMinor", "balkan"],
      acid: ["phrygian", "minor", "harmonicMinor"],
      psytrance: ["phrygian", "harmonicMinor", "minor"],
      // HARDCORE: emparejada con uplifting/epicTrance, que son MENORES → nada de "major"
      // (la lección del trance: la 3ª mayor melódica sobre acordes menores = "desafina").
      // Fuera phrygian, que es el color del gabber: menor natural para que el riff cante,
      // y harmonicMinor para la sensible, igual que el trance del que desciende. El happy hardcore
      // (2026-10-29) sí es mayor: su cara fija `scale: 'major'` con `pop`, y el pin de la receta manda.
      hardcore: ["minor", "harmonicMinor", "dorian"],
      // ── LOS MISMOS 7 QUE CAÍAN A mixed (auditoría 07-29) ──────────────────────
      // mixed = ["minor", "major", "dorian"], o sea MODO MAYOR en el pool de un gabber
      // y un dubstep. Aplicada la lección ya aprendida con el trance: si las
      // progresiones del género son menores, "major" en la escala mete la 3ª MAYOR de
      // la melodía sobre acordes MENORES → cross-relación, que es lo que el oído llama
      // "desafina". Cada terna de abajo va emparejada con las progresiones de arriba.
      minimal: ["dorian", "minor", "phrygian"],            // dub-techno: el dórico es su color
      jungle: ["minor", "dorian", "phrygian"],             // riddim, herencia dub
      breakbeat: ["dorian", "minor", "pentatonic"],        // dórico: seguro sobre deepHouse/disco Y sobre minor
      dubstep: ["minor", "phrygian", "harmonicMinor"],     // como dnb: menor duro
      gabber: ["phrygian", "harmonicMinor", "minor"],      // como hardcore/hardtechno
      industrial: ["phrygian", "minor", "harmonicMinor"],
      dark: ["phrygian", "harmonicMinor", "minor"],
      // Huérfanos orquestal/mundo: escalas idiomáticas (antes caían a mixed=menor genérico).
      classical: ["major", "harmonicMinor", "minor"],
      orchestral: ["major", "harmonicMinor", "minor"],
      cinematic: ["minor", "phrygian", "harmonicMinor"],   // oscuro de tráiler
      newage: ["lydian", "major", "pentatonic"],           // abierto/etéreo
      // Palimpsesto: dórico como lengua materna (cálido-oscuro, la 6ª mayor da luz a las
      // citas sin dulcificarlas); eolio y pentatónica menor como dialectos. Sin "major":
      // sus progresiones (modal/drone/minor) son menores y ya está aprendida esa lección.
      palimpsesto: ["dorian", "aeolian", "pentatonic"],
      world: ["dorian", "minor", "mixolydian"],
      indian: ["arabic", "phrygian", "harmonicMinor"],     // la escala real la fija el motor maqam (bhairav)
      nativeamerican: ["minorPentatonic", "pentatonic"],   // pentatónico, SIN microtonos (no maqam)
      soul: ["dorian", "major", "minor"],                  // gospel/soul
      salsa: ["major", "dorian", "minor"],
      latin: ["major", "dorian", "minor"],
      bossanova: ["major", "dorian", "minor"],
      // ── HUECOS RESTANTES (auditoría 07-29): caían a mixed = "major" en el pool de
      // un trap o un flamenco (la lección del trance otra vez: 3ª mayor de la melodía
      // sobre acordes menores = "desafina"). Claves validadas en AUTO_COMPOSER_SCALE_MAP
      // — medieval y balkanbeats tienen escala PROPIA en el mapa y nadie la pedía.
      trap: ["minor", "phrygian", "harmonicMinor"],        // como drill
      gypsyswing: ["harmonicMinor", "minor", "dorian"],    // la V de gypsyMinor pide la sensible
      medieval: ["medieval", "dorian", "mixolydian"],
      disco: ["major", "dorian", "minor"],
      grunge: ["minor", "pentatonic", "dorian"],
      hardrock: ["minor", "pentatonic", "major"],
      funkrock: ["dorian", "minor", "pentatonic"],
      raggamuffin: ["minor", "dorian", "pentatonic"],
      asiandub: ["dorian", "minor", "pentatonic"],
      balkanbeats: ["balkanbeats", "hungarian", "harmonicMinor"],
      flamenco: ["phrygian", "harmonicMinor", "minor"],    // el frigio ES el flamenco (fallback; el palo pina la suya)
    };
    const base = phaseMap[macroPhase] || phaseMap.groove;
    // El GENERO manda primero (su escala/armonia idiomatica define el caracter); fase y seccion
    // aportan variedad DESPUES. Antes la fase iba primera y el .find de apply-harmony tomaba su
    // escala generica (minor) ignorando la del genero (p.ej. arabic se quedaba en minor, no phrygian).
    // SUB-ESTILO de canción (receta del reroll): su progresión preferida va PRIMERA
    // (delante incluso de las del género) → el color armónico cambia por canción
    // (balada=minor, driving=epic...), no siempre gana la 1ª del género.
    // EXCEPCIÓN — géneros con MAQAM declarado (arabic/indian): su armonía modal
    // (frigia i-bII-III-iv, ragas) la decide el motor maqam/HARMONY_PROFILES y
    // anteponer una clave occidental le ROBA la identidad ("suena menos árabe");
    // ahí la receta solo aporta BPM/energía, nunca progresión.
    const genreHasMaqam = window.MaqamTuning
      && typeof window.MaqamTuning.getGenreMaqamName === 'function'
      && Boolean(window.MaqamTuning.getGenreMaqamName(genre));
    const songRecipeProgression = (!genreHasMaqam && typeof window.getActiveSongRecipe === 'function')
      ? (window.getActiveSongRecipe()?.progression || null) : null;
    // REPARTO DE PAPELES (2026-10-05, mezcla de géneros): la ESCALA y la PROGRESIÓN son del ALMA.
    // Antes la armonía era siempre del primario y el segundo género nunca aportaba lo que le da
    // identidad. La escala entra desde el nivel 'color', la progresión desde 'escala'. Sin
    // reparto activo, el género de siempre. (Maqam: su motor manda igual que antes.)
    const generoDeLaProgresion = (!genreHasMaqam && window.RepartoDePapeles
      && window.RepartoDePapeles.generoDe('progresion')) || genre;
    const generoDeLaEscala = (!genreHasMaqam && window.RepartoDePapeles
      && window.RepartoDePapeles.generoDe('escala')) || genre;
    let progressions = [
      ...(songRecipeProgression ? [songRecipeProgression] : []),
      ...(genreProgressions[generoDeLaProgresion] || genreProgressions[genre] || genreProgressions.mixed),
      ...base.progressions, ...sectionProgressions,
    ];
    let scales = [...(genreScales[generoDeLaEscala] || genreScales[genre] || genreScales.mixed), ...base.scales];
    if (songForm === "cinematic-drop") {
      progressions = macroPhase === "peak" || macroPhase === "final"
        ? ["epic", "uplifting", "goaTrance", ...progressions]
        : ["ambient", "modal", ...progressions];
      scales = macroPhase === "peak" || macroPhase === "final"
        ? ["harmonicMinor", "phrygian", ...scales]
        : ["dorian", "minor", ...scales];
    } else if (songForm === "lofi-tape" || songForm === "warmup-set" || songForm === "closing-set") {
      progressions = ["ambient", "modal", "minor", ...progressions];
      scales = ["dorian", "minor", "pentatonic", ...scales];
    } else if (songForm === "prime-time-set" || songForm === "festival-edm" || songForm === "techno-peak-time") {
      progressions = ["epic", "uplifting", "psyProgressive", ...progressions];
      scales = ["harmonicMinor", "phrygian", "minor", ...scales];
    }
    const dedupe = (arr) => arr.filter((entry, idx) => arr.indexOf(entry) === idx);
    const cadenceBoost = sectionKey === "drop" || sectionKey === "chorus" ? 0.06 : 0;
    return {
      progressions: dedupe(progressions),
      scales: dedupe(scales),
      advanceChance: clamp(base.advanceChance + intensity * 0.14 + energy * 0.08 + cadenceBoost, 0.06, 0.6),
      lockCycles: Math.max(1, Math.round(1 + (1 - intensity) * 2 + (sectionKey === "build" ? 1 : 0))),
    };
  }

  window.getAutoComposerMacroHarmonyPlan = getAutoComposerMacroHarmonyPlan;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerMacroHarmonyPlan cargado');
})();
