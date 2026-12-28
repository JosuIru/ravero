/**
 * AUTO-MIGRATED: updateBusPreGainsForGenre (Fase 3)
 */
(function() {
  'use strict';

  // MAKEUP DE LOUDNESS POR GÉNERO. Medido headless (probeGenreSound): los géneros de
  // combo acústico generan poco RMS sostenido (percusión transitoria + instrumentos con
  // decay + arreglo esparzo) y salían MUY por debajo del rock (-14 LUFS): salsa ~-32,
  // jazz ~-23. Subimos su pre-gain de bus (música Y drums) para acercarlos a un loudness
  // audible; el lazo de loudness (meter-loudness-control: baja rápido si machaca el
  // limitador) y el brick-wall del máster siguen protegiendo de saturar. Factores
  // CALIBRADOS por medición. Tunable en vivo: window.GENRE_LOUDNESS_MAKEUP[genre].
  // SOLO los géneros MUY flojos (medido A/B headless): un makeup agresivo (×2+) machaca
  // el limitador y el lazo de loudness lo revierte (baja el trim en dynamicGenres) → se
  // pierde dinámica SIN ganar loudness. Con factores moderados, salsa subió +5.7 dB y
  // latin +11.9 dB conservando crest (9→7). En cambio jazz/funk ya estaban a ~-18 LUFS
  // (decentes) y el makeup los EMPEORABA → quedan FUERA. Tunable: window.GENRE_LOUDNESS_MAKEUP.
  const GENRE_LOUDNESS_MAKEUP = {
    // SALSA, LATIN, GOSPEL, WORLD, BALKAN Y CHILLOUT BAJAN (2026-12-27, el usuario: «suena un poco sucio… en algún otro género
    // también pasa»). Estos makeups son de cuando sonaban flojos (−27 dB); desde entonces subieron las voces, y medido hoy en
    // tres canciones de cada uno el máster los sacaba a −4…−8 LUFS con la cresta 4-6 dB bajo sus discos: pegados al limitador
    // y 7 dB por encima de house (−13,8). Aquí, antes del máster y a partes iguales batería y música, que el equilibrio no cambia.
    // (12-28, con las muestras de verdad: con 0,8 rnb se quedaba en −20…−24 LUFS y con 0,5 latin en −14…−21.)
    salsa: 0.55, latin: 0.6, gospel: 0.42, world: 0.52, chillout: 0.65, afrobeats: 0.75, disco: 0.8, rnb: 1.2,
    cumbia: 1.45, bossanova: 1.35,
    soul: 1.35, reggae: 1.3, blues: 1.25,
    // Orquestales (pasada 2026-07-10): referencia medida −27..−29 dB = la misma
    // clase "MUY flojo" que salsa antes de su makeup. Pre-limiter, conserva crest.
    orchestral: 1.4, classical: 1.35, cinematic: 1.3,
    // celtic: los fixes de NITIDEZ (FIDDLE_LEAD_MAKEUP 5→3.5, pad/strings −4dB, delay −)
    // dejaron el género −2.7 dB (medido A/B headless −14.2→−16.9 LUFS). Recuperamos el
    // nivel AQUÍ (pre-limiter, conserva el crest ganado) y no re-subiendo las voces,
    // que volvería a empujar el compresor y a tapar el fiddle.
    celtic: 1.1,   // 1.3→1.1 (oído 2026-07-10 'celta sucio y saturado'): corría a −5.5 dB peak (9 dB > jazz); el makeup lo empujaba contra el soft-clip del máster
    // Quietos de la rotación (2026-08-06, maratón 180 s por género — mediana ASENTADA,
    // no sesgo de intro): medieval −36,3 · newage −33,2 · indian −32,3 · ambient −28,4 ·
    // lofi −27,8, contra −13..−15 de los duros. La MISMA clase "MUY flojo" que motivó el
    // makeup orquestal (referencia −27..−29): medieval en su momento más FUERTE (−26,4)
    // seguía por debajo de aquella mediana. No se busca loudness comercial (son géneros
    // de dinámica), solo acortar el foso de 18-21 dB en la radio a algo transitable.
    // Pre-limiter (conserva crest); el lazo del medidor puede recortar si satura.
    medieval: 1.5, newage: 1.4, indian: 1.4, ambient: 1.3, lofi: 0.5,   // 0,95 → 0,5 (12-28): lluvia salía a −8 LUFS; ahora las tres canciones medidas, de −11 a −11,5
    acustico: 1.8,
    // nativeamerican (2026-10-26, usuario: «house mucho más alto que … native»): sin fila sonaba a −26,5 LUFS con el
    // pico a −12,4 dBTP — 11 dB bajo los duros y nadie lo empujaba. Mismo makeup que acustico: +5 dB, sigue dinámico.
    nativeamerican: 1.8,
    balkan: 0.75, balkanbeats: 1.15,   // 2026-09-03 'suena pobre': con contrabajo en vez de tuba balkan cayó a −28 LUFS (medido); vecinos acústicos van a 1.3-1.5    // 2026-09-03: sin fila sonaba a −34/−37 LUFS (medido); con 1.35 seguía a −32/−34 (fingerpicking + nylon = poca energía). 1.8 lo acerca a flamenco (−27).
  };

  // DUEÑO ÚNICO de drumsBusPreGainNode/musicBusPreGainNode (arbitraje 2026-07-08):
  // nadie más escribe estos nodos en runtime. Los lazos publican TRIMS con nombre
  // (state.autoDjMeterTrim, window.__presenceGuardMusicTrim) y aquí se multiplican
  // en un solo punto. Vigilado por scripts/audit/check-state-writers.js.
  // Recorte del bus de música DESPUÉS de su limitador, en dB (ver abajo). Medido en techno (2026-10-05): la música
  // 9 dB sobre la batería a la salida de los buses; con la base 1,7/1,3 baja a 7; el resto, aquí.
  // −3 → −5 (2026-11-10, el usuario: «lo he oído más macarra alguna vez»). Ficha contra 12 grabaciones de techno,
  // tramo con bombo de peaktime: el bombo sobresalía 1,1 dB del bajo que suena entre golpes (en las grabaciones,
  // 4-8) y su golpe quedaba 3,5 dB bajo. Con la música −3 dB más: 2,8 en peaktime y 6,2 en búnker (ya estaba en 5,2),
  // y las octavas de 63-500 Hz se acercan a la mediana. Se deja un punto corto de lo probado: el brillo sube con él.
  // −5 → −6 el mismo día («apriétale para que salga un poco más duro»): el valor que se midió (2,8 / 6,2).
  // POR CARA, 'género:cara' (2026-12-28). Las caras de sinte de fusión dejaron de pasar por la pantalla de guitarra y la música
  // subió unos 4 dB con la batería quieta. Bajar la voz antes del bus no servía: su limitador lo recuperaba. Medido con stems.
  const BALANCE_POST_LIMITADOR_DB = {
    techno: -6,
    'fusion:crossover-rage': -1, 'fusion:big-beat': -3.9, 'fusion:industrial-rock': -1, 'fusion:indus-jungle': -7.5,
    // La música iba 14 dB sobre la batería (big-beat y raíz tribal, 5-6) y el máster salía a −4 LUFS con el pico sobre 0 (12-28).
    // Sin el empuje de club (12-28, fusión limpia) el máster ya no infla lo que llega: con −9 riff-saturado salía a −11,4 LUFS y
    // con −4,2 industrial-rock a −13,6 y con −3 crossover-rage a −13,3, cuando las demás caras quedan en −8…−10.
    'fusion:riff-saturado': -7,
  };
  // Presencia (peaking 3 kHz) del bus de batería, en dB, por género; los demás, 5 si son electrónicos/urbanos y 2 si no.
  // house y deephouse a 7 como techno (2026-10-13, «rústicos… apagados»): aire 6-16 kHz −15/−16 dB sobre los medios
  // frente a −10 de mediana en las referencias reales; charles, shaker y palmada son lo que pone esa banda.
  // + drumandbass (2026-10-16): la caja del break tiene que chasquear (con DNB_BALANCE_BUSES; apagado vuelve a 5).
  const PRESENCIA_KIT_DB = { techno: 7, house: 7, deephouse: 7, drumandbass: 7, dnb: 7 };
  // INCLINACIÓN DE LA MÚSICA POR GÉNERO (2026-10-22). Medido en pleno pico contra referencias (referencias/, oido:ficha):
  // los medios 400-2000 Hz iban 4-5 dB de más frente al grave (pads, rhodes y acordes amontonados) y 2-8 kHz 6-13 dB
  // por debajo. La música pone el 90-100 % de esas dos bandas; la batería, casi nada (ver AGUDOS_DE_CLUB). Aquí se
  // inclina SOLO el bus de música, tras su limitador. dB: [medios a 900 Hz, estante de agudos desde 3 kHz].
  // Knob: window.INCLINACION_DE_LA_MUSICA = false.
  // + goa (2026-10-24): separando con demucs la mezcla y tres referencias (goa italiano, alemán y británico), a
  // 2-4 kHz el «resto» de las referencias pone tanto como la batería y el nuestro casi nada (la octava de 4 kHz la ponía
  // solo el charles): la mezcla iba 6 dB corta ahí, y 3-4 dB larga en 250 Hz. Con [0, 6, -3] el 4 kHz entró en rango pero
  // el 2 kHz seguía corto y el 250 no se movía: medios +3 (el pico ancho de 900 también sube el 2 kHz), agudos +8, barro −6.
  // Tercer valor: el barro a 250 Hz. Cuarto: la presencia a 2 kHz (pico, Q 1,4).
  // + asiandub (2026-10-26, «suena fatal… templo»): contra seis referencias de dub asiático (asian underground de Londres, dub étnico,
  // downtempo de Washington, downtempo británico, andino electrónico, balkan-dub), 2 kHz −4/−7, 4 kHz −2/−4, 8 kHz −1/−5 dB y 500-1000 Hz
  // ya por encima: sin medios, presencia +5 y agudos +4 (con +6 steppers se pasaba en 8 kHz).
  // + trance (2026-12-15, el usuario: «no tiene ni chicha ni limonada»): contra trece referencias, uplifting s7 cargaba la
  // octava de 250 Hz 3,3 dB sobre la mediana (por encima del máximo de todas), 500-1000 Hz +1,3 y 4 kHz 3,5 dB corto: brillo
  // 2,0 kHz frente a 2,7. Afinar el bombo más arriba no movió la pegada (golpe alineado −7,7 → −8,3/−8,1): el barro es de los
  // sintes. Barro −6 como goa (con −3 no se movía), medios −2, presencia +2 y agudos +7.
  const INCLINACION_DE_LA_MUSICA_DB = { deephouse: [-5, 9], techhouse: [-4, 6], psytrance: [-5, 7], goa: [3, 8, -6], asiandub: [0, 4, 0, 5], trance: [-2, 7, -6, 2] };

  function updateBusPreGainsForGenre() {
    if (!drumsBusPreGainNode || !musicBusPreGainNode || !audioCtx) return;
  
    const genre = String(state.autoComposerGenre || "mixed").toLowerCase();
    const masterComp = clamp(Number(state.masterComp) || 0.55, 0, 1);
  
    // Géneros con bajos pesados necesitan pre-gain ligeramente más bajo
    const heavyBassGenres = new Set(["dubstep", "drumandbass", "trap", "dark", "hardtechno"]);
    const lightGenres = new Set(["ambient", "lofi", "reggae"]);
  
    // Balance drums vs music. Original 1.8/1.6 sonaba "caja de ritmos".
    // 1.3/1.5 era demasiado bajo en music (bass/samples apagados).
    // Punto medio: drums=1.5, music=1.7 → ratio 0.88 (music manda en bandas)
    // pero con suficiente presencia para samples reales y bass.
    let drumsBase = 1.5;
    let musicBase = 1.7;

    if (heavyBassGenres.has(genre)) {
      drumsBase = 1.4;
      musicBase = 1.5;
    } else if (lightGenres.has(genre)) {
      drumsBase = 1.6;
      musicBase = 1.8;
    }

    // MURO DE BANDA (punk/metal/grunge/hardrock/funkrock): medido en vivo, el
    // musicBus llegaba a +12 dBFS de PICO (punk crudo: RMS −1.6) — el muro de
    // guitarras con ampli por voz entra tan caliente que el limitador del máster
    // lo aplasta TODO: crest ~8, cero transitorios percibidos ("0 ataques/s" en
    // el auditor con la batería sonando fuerte por debajo). Contenemos el bus
    // (la loudness real la pone el máster con makeup+limiter, que conserva el
    // crest) y la batería recupera su sitio. Tunable: window.BAND_WALL_MUSIC_BASE.
    // +rock (barrido 2026-07-09): era el ÚNICO género de guitarras fuera del muro —
    // sus guitarras entraban a 1.7 y aplastaban a la batería en el limitador
    // (medido: guitar_rhythm +11 dB sobre drums).
    // EN TECHNO MANDA LA BATERÍA (2026-10-05, usuario: «denso», «sucio»; stems de 60 s: la música 3,7 dB sobre la
    // batería en peaktime y 6,6 en bunker). Caía en el defecto de arriba (1,5 / 1,7: música favorecida), y el
    // `busMusic` del perfil de tono no lo corrige porque entra por lerp con el valor previo (medido: 0,82 y 0,66
    // dan stems idénticos). Aquí, en el dueño único del nivel de los buses.
    // ESTE BLOQUE NO HACÍA NADA (2026-11-10): techno seguía en la lista `raveKickDriven` de más abajo, que escribe
    // después y lo dejaba en 1,75 / 1,45. Sale de esa lista y este es su único dueño: la batería del bloque rave y
    // la música en el 1,3 que se pidió aquí.
    if (genre === "techno") {
      drumsBase = 1.75;
      musicBase = 1.3;
    }
    // EN DRUM AND BASS MANDA EL BREAK (2026-10-16, usuario: «me da que tenía que sonar más la percusión»). Medido la
    // noche del 10-15 (sonda de buses, tanda nocturna): la música 2-13 dB SOBRE la batería, al revés de lo que pide un
    // género cuyo protagonista es el break. Caía en `heavyBassGenres` (1,4 / 1,5: música favorecida). El mismo
    // reparto que techno, que ya se oyó y se quedó. Knob: DNB_BALANCE_BUSES = false.
    if ((genre === "drumandbass" || genre === "dnb") && window.DNB_BALANCE_BUSES !== false) {
      drumsBase = 1.7;
      musicBase = 1.3;
    }

    const bandWallGenres = new Set(["punk", "metal", "grunge", "hardrock", "funkrock", "rock"]);
    if (bandWallGenres.has(genre)) {
      musicBase = Number.isFinite(Number(window.BAND_WALL_MUSIC_BASE))
        ? Number(window.BAND_WALL_MUSIC_BASE) : 1.15;
    }

    // BATERÍA DE BANDA (kit acústico) — barrido 2026-07-09: los drums de banda
    // medían −22..−31 dB donde los electrónicos dan −15..−19 (los samples del kit
    // acústico entran ~8 dB por debajo de los synth-drums) → "la batería de rock/
    // metal/ska no se oye". Subimos SOLO el bus de drums en la familia banda; las
    // guitarras las contiene el muro de arriba. Knob: window.BAND_DRUMS_BASE (def 2.0).
    const bandaKitAcustico = new Set(["rock", "punk", "metal", "grunge", "hardrock", "funkrock", "ska", "reggae"]);
    if (bandaKitAcustico.has(genre)) {
      drumsBase = Number.isFinite(Number(window.BAND_DRUMS_BASE))
        ? Math.max(1.0, Math.min(3.0, Number(window.BAND_DRUMS_BASE))) : 2.0;
    }

    // COUNTRY: LA BATERÍA DETRÁS DEL CONTRABAJO Y LA GUITARRA (2026-10-28, el usuario: «aún en country no me acaba
    // de sonar bien»). Medido con demucs sobre la referencia de outlaw frente a nuestro render, tras poner
    // el bajo en su sitio: batería/bajo/resto −11/−7/−7 dB en la referencia, −6/−5/−5 en el nuestro — la batería
    // 5 dB por encima en relación con lo demás. Es una banda de acompañamiento: el kit se toca suave y detrás.
    // Knob: window.COUNTRY_DRUMS_BASE.
    if (genre === "country") {
      drumsBase = Number.isFinite(Number(window.COUNTRY_DRUMS_BASE))
        ? Math.max(0.4, Math.min(2.0, Number(window.COUNTRY_DRUMS_BASE))) : 0.85;
    }

    // BALKAN: no pertenece a la familia "band", pero su kit acustico tambien
    // necesita mas margen de presencia. El tapan/tek llegaba por debajo de los
    // metales aunque las notas se disparasen correctamente.
    if (genre === "balkan" || genre === "balkanbeats") {
      drumsBase = Number.isFinite(Number(window.BALKAN_DRUMS_BASE))
        ? Math.max(1.0, Math.min(2.4, Number(window.BALKAN_DRUMS_BASE))) : 1.75;
      musicBase = Number.isFinite(Number(window.BALKAN_MUSIC_BASE))
        ? Math.max(1.0, Math.min(2.4, Number(window.BALKAN_MUSIC_BASE))) : 1.6;
    }

    // RAVE KICK-DRIVEN (psytrance/trance/goa/techno/house...): el kick es el corazón del
    // género y DEBE mandar. El sesgo por defecto (music 1.7 > drums 1.5), pensado para
    // bandas, dejaba la melodía sostenida (lead/pads/arps) tapando la percusión ("solo se
    // oye el lead, la percusión ni se escucha" — medido: musicBus RMS 0.87 vs drumsBus 0.16,
    // y el musicBus saturando a pico 1.72). Invertimos el balance: drums al frente, música
    // contenida (sin enterrar el lead, que sí es protagonista en psy/trance — por eso no se
    // baja tanto como hardtechno). Tunable: window.RAVE_DRUMS_BASE / window.RAVE_MUSIC_BASE.
    // AJUSTE: music 1.2 hundía el lead 4 dB ("en edm el leader queda muy por debajo"). Subido a
    // 1.45 → el kick SIGUE mandando (drums 1.75 = +1.6 dB sobre la música) pero el lead vuelve a
    // oírse. El lead es protagonista en edm/trance/psy; techno/minimal puro pueden bajarlo con la flag.
    const raveKickDriven = new Set([
      "psytrance", "trance", "goa", "house",   // techno tiene su bloque propio más arriba
      "techhouse", "deephouse", "minimal", "acid", "edm",
    ]);
    if (raveKickDriven.has(genre)) {
      // 1.75 → 1.45 → 1.75 OTRA VEZ (2026-07-31, mismo día). Bajé la percusión para levantar
      // el colchón melódico en términos relativos, y a las pocas horas: "techno y dark suenan
      // peor que ayer" — con razón, porque la queja viva en ese momento era que la percusión no
      // se oía y yo la BAJÉ. La causa real del kick inaudible resultó ser otra (el bajo del
      // worklet sin sidechain enmascarando el golpe — ver bassSynthWorkletNode en app.js), así
      // que esta bajada no arreglaba nada y quitaba pegada. Vuelve el valor de ayer.
      drumsBase = Number.isFinite(Number(window.RAVE_DRUMS_BASE))
        ? Number(window.RAVE_DRUMS_BASE) : 1.75;
      // NO SUBIR ESTE NÚMERO: EL LIMITADOR SE LO COME (2026-07-31, medido).
      // Historial: 1.2 → 1.45 → y hoy probé 1.85 por la queja "los demás instrumentos se oyen
      // muy bajos en todos los electrónicos". El usuario respondió "no hace nada", y tenía razón.
      // Medido en caliente: subiendo la palanca a 3.0 el objetivo del bus pasa de 1,90 a 3,06
      // —o sea que la palanca SÍ llega al nodo— pero la salida no se mueve. La razón está tres
      // líneas más abajo en el grafo: musicBusPreGainNode conecta con musicBusLimiterNode, que
      // tiene threshold −2 dB con knee 12, o sea que empieza a comprimir desde −14 dB con ratio
      // 2,5. De cada 4 dB que le metas por delante salen menos de 2, y el limitador del máster
      // se lleva el resto. Por eso las dos subidas anteriores tampoco cambiaron nada.
      // La lección: con la mezcla pegada al limitador, la única forma de que algo se oiga MÁS es
      // que otra cosa se oiga MENOS. Bajar no pelea contra ningún compresor; subir, sí.
      musicBase = Number.isFinite(Number(window.RAVE_MUSIC_BASE))
        ? Number(window.RAVE_MUSIC_BASE) : 1.45;
    }

    // CELTA: el bodhrán/txalaparta es percusión suave por naturaleza (medido: drums
    // −38 dB RMS vs música −10 = "batería ENTERRADA" del auditor de stems). Las
    // velocidades del patrón se subieron en celta-idiom (el synth del hat colapsa
    // en velocity baja); esta base acerca el resto sin tocar el carácter — la
    // percusión folk acompaña detrás, pero se OYE. Tunable: window.CELTA_DRUMS_BASE.
    if (genre === "celtic") {
      // 2.1→1.8 (oído 07-06 "muy denso": con 2.1 el crest del máster caía de
      // 12.8 a 9.6 — el bodhrán comía la dinámica). Sigue muy por encima del
      // 1.5 genérico que lo enterraba.
      drumsBase = Number.isFinite(Number(window.CELTA_DRUMS_BASE))
        ? Number(window.CELTA_DRUMS_BASE) : 1.8;
    }

    // FAMILIA INDUSTRIAL (industrial/gabber/hardcore): quedaba FUERA de raveKickDriven y
    // usaba el balance por defecto música>drums (1.7 vs 1.5) — el género del kick-máquina
    // con la percusión POR DETRÁS de synths/stabs → "se satura y no suena salvaje": el bus
    // de música caliente se come el headroom en el limiter (sopa) y el kick no manda.
    // Kick al frente aún más que el rave (la brutalidad ES la percusión) y música contenida.
    // Tunables: window.INDUSTRIAL_DRUMS_BASE / window.INDUSTRIAL_MUSIC_BASE.
    // +dark (2026-12-12 noche): el usuario lo define como «techno oscuro de nave»; iba con el reparto por defecto y la música
    // entraba 6-8 dB sobre la batería (medido por buses en tenso y ritual). Lleva el de gabber y hardcore: 1,85 / 1,15.
    const industrialKickDriven = new Set(["industrial", "gabber", "hardcore", "dark"]);
    if (industrialKickDriven.has(genre)) {
      // INDUSTRIAL CON MARGEN (11-04, el usuario: «el bombo pierde pegada, se le va el fuelle»). Medido 3 min en directo: desde
      // el groove el lazo del máster (meter-loudness-control) se clavaba en su suelo (trim 0,75) y el limitador aplastaba el
      // resto de la canción; la capa metálica, el martillo y el rumble no lo explican (apagados, igual). Con los dos buses
      // −5 dB y el MISMO equilibrio bombo/música, el lazo queda en 0,94 y el pico respira +1,2 dB más (crest 8,7 → 9,9).
      // Solo industrial: gabber y hardcore siguen en 1,85 / 1,15.
      // LA BATERÍA VUELVE +3 dB (11-04 noche, el usuario: «se ha suavizado… que suene más como hard techno o gabber»).
      // Medido 70 s contra los dos: industrial batería −11/−12 dB, graves <90 Hz −4 dB, cresta 12-13 dB; hard techno
      // −9 / −1,6 / 9,8, gabber −9 / −1,7 / 8,8. El margen de la madrugada se pasó: el bombo debe MANDAR sobre la música
      // (≈ +3 dB, como en hard techno) y el aplastado del lazo es parte del sonido de la escena. La música se queda.
      const industrialConMargen = genre === "industrial";
      drumsBase = Number.isFinite(Number(window.INDUSTRIAL_DRUMS_BASE))
        ? Number(window.INDUSTRIAL_DRUMS_BASE) : (industrialConMargen ? 1.47 : 1.85);
      musicBase = Number.isFinite(Number(window.INDUSTRIAL_MUSIC_BASE))
        ? Number(window.INDUSTRIAL_MUSIC_BASE) : (industrialConMargen ? 0.65 : 1.15);
    }

    // HARDTECHNO: el lead (stab) salía MUY caliente — medido en vivo: musicBus pico 1.2 vs
    // drumsBus 0.85 (1.41×) → tapaba al resto ("solo se oye el leader"), reventaba el máster
    // (pico 1.79) y el limitador, al machacar esos picos del lead, BOMBEABA el grave dejándolo
    // sucio/distorsionado (no era el synth del bajo: drumsBus a 0.85 no satura). Bajamos el
    // pre-gain de MÚSICA de hardtechno para igualar el lead a la batería/bajo. Solo afecta a
    // la música (el bus de drums/bajo no se toca). Tunable en vivo: window.HARDTECHNO_MUSIC_BASE.
    if (genre === "hardtechno") {
      // Default 0.25 (validado a oído por el usuario: "0.25 como mucho"). En hardtechno la
      // ÚNICA capa melódica es el HypnoStab sobre la pista base "instrument" (el blueprint NO
      // tiene track de stab/arp — composer-track-blueprints.js:67-76; vive de kick+bass+textura,
      // no de melodía), y el género quiere ese stab MUY atrás, de fondo. 0.25 es el control
      // CORRECTO de ese nivel, no un parche. (Auditoría 4-agentes descartó: la voz synth del lead
      // NO está caliente en origen —es de las más bajas del proyecto— ni hay apilamiento de roles
      // —esos roles del mapa no se activan en hardtechno—; el nivel bajo es la estética buscada.)
      // 0,25 → 0,7 (2026-11-10, el usuario: «los medios y bajos parece que no se escuchan mucho»). El 0,25 es de cuando
      // la única capa era el stab; hoy por este bus van también el bajo y los sintes de cada cara, 12 dB hundidos. Ficha
      // contra 7 grabaciones (schranz e industrial-hard): 1-4 kHz salían 9-12 dB bajo la mediana y fuera de rango, y la
      // octava de 125 Hz en −9,2/−9,7 (mediana −7,7). Con 0,7: 125 Hz en −7,6/−8,9 y los medios +2 a +5 dB, crest igual
      // (9,0-9,5). Con 1,2 la octava de 125 Hz ya se pasa del máximo de las referencias.
      musicBase = Number.isFinite(Number(window.HARDTECHNO_MUSIC_BASE))
        ? Number(window.HARDTECHNO_MUSIC_BASE) : 0.7;
      // Batería/bajo un poco al frente (kick-driven), PERO sin sobre-excitar el máster.
      // OJO: lo subí a 1.9 para compensar el lead bajo y eso disparó el máster a ~2× pre-gain
      // → el limitador machacaba TODO = "sucio/distorsionado en general". 1.5 lo deja presente
      // sin reventar (× meterTrim del lazo de loudness sigue dando margen). La loudness de
      // verdad la da el máster (makeup+limiter), no overdrivear el bus. Tunable:
      // window.HARDTECHNO_DRUMS_BASE.
      drumsBase = Number.isFinite(Number(window.HARDTECHNO_DRUMS_BASE))
        ? Number(window.HARDTECHNO_DRUMS_BASE) : 1.5;
    }

    // En MÓVIL la percusión (transientes de kick/caja) revienta el altavoz pequeño:
    // recortamos su pre-gain ~2 dB para darle headroom (control de nivel TRANSPARENTE,
    // sin compresión que distorsione graves). Junto con el menor loudness target móvil,
    // da aire a la percusión. Afinable con ?drumtrim. Solo móvil.
    if (IS_MOBILE_DEVICE) {
      drumsBase *= 0.82;
    }

    // Override de nivel de percusión por URL — para afinar desde el MÓVIL sin consola:
    // añade ?drumtrim=0.7 a la dirección (rango 0.3–1.5; 1=neutro, <1 baja la batería).
    // Permite A/B en caliente solo cambiando la URL. Se cachea en la primera lectura.
    if (typeof window.__drumTrimOverride === "undefined") {
      try {
        const rawDrumTrim = new URLSearchParams(location.search).get("drumtrim");
        const parsedDrumTrim = rawDrumTrim != null ? parseFloat(rawDrumTrim) : NaN;
        window.__drumTrimOverride = Number.isFinite(parsedDrumTrim)
          ? Math.max(0.3, Math.min(1.5, parsedDrumTrim))
          : null;
      } catch (_e) { window.__drumTrimOverride = null; }
    }
    if (window.__drumTrimOverride != null) {
      drumsBase *= window.__drumTrimOverride;
    }

    // Makeup de loudness para géneros de combo acústico (ver mapa arriba). Override en
    // vivo: window.GENRE_LOUDNESS_MAKEUP. El brick-wall + lazo de loudness contienen el pico.
    // KNOB PARCIALMENTE COSMÉTICO (auditoría 2026-07-08): con el limiter ya
    // saturado, subir este makeup NO sube la salida (el techo absorbe el extra) —
    // solo actúa mientras hay headroom. Si "no hace nada", mide primero el
    // headroom real (SaturationMonitor) antes de girar esta rueda.
    const makeupTable = (window.GENRE_LOUDNESS_MAKEUP && typeof window.GENRE_LOUDNESS_MAKEUP === "object")
      ? window.GENRE_LOUDNESS_MAKEUP : GENRE_LOUDNESS_MAKEUP;
    let loudnessMakeup = Number(makeupTable[genre]) || 1;
    // ÓRBITA (07-12, "parón" al llegar desde un electrónico duro): el género
    // resuelto es ingravidez (sin makeup, viaje silencioso POR DISEÑO), pero el
    // modo órbita es BAILABLE y aterrizaba ~15 dB por debajo de hardtechno
    // (medido −15→−30 dB RMS en la transición) — el escalón se percibe como
    // parón. Makeup propio del modo (pre-limiter, conserva crest): el pulso
    // (kick/bajo del mixer) sube mientras el colchón ambiental cede por el
    // duck de orbita-mode.js. Ingravidez y sueño puros NO se tocan.
    // Knob: window.ORBITA_LOUDNESS_MAKEUP (def 1.35 ≈ +2.6 dB).
    if (typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode()) {
      const makeupOrbita = Number.isFinite(Number(window.ORBITA_LOUDNESS_MAKEUP))
        ? Math.max(1, Math.min(2, Number(window.ORBITA_LOUDNESS_MAKEUP))) : 1.35;
      loudnessMakeup = Math.max(loudnessMakeup, makeupOrbita);
    }
    if (loudnessMakeup !== 1) {   // también por debajo de 1: hay géneros que llegaban demasiado altos
      drumsBase *= loudnessMakeup;
      musicBase *= loudnessMakeup;
    }

    // Ajustar según compresión master (más compresión = menos pre-gain necesario)
    const drumsTarget = drumsBase + (masterComp * 0.15);
    const musicTarget = musicBase + (masterComp * 0.1);

    // Guardar el target por género como BASE: el lazo de loudness por medidor
    // (meter-loudness-control.js) lo escala por state.autoDjMeterTrim cada compás.
    state.autoDjDrumsBusTarget = drumsTarget;
    state.autoDjMusicBusTarget = musicTarget;
    // Tope ALINEADO con el del lazo de loudness (meter-loudness-control.js, TRIM_MAX
    // 1.28). Antes este punto re-clampaba a 1.12, así que si el lazo había subido el
    // trim a 1.2 aquí se recortaba a 1.12 → escalón audible de nivel al togglear un
    // bus o cambiar de género. Mismo tope en ambos sitios = sin escalón.
    const meterTrim = clamp(Number(state.autoDjMeterTrim) || 1, 0.6, 1.28);
    // LA BATERÍA NO PAGA LOS PECADOS DE LOS SINTES (2026-08-06, oído: "en techno los
    // instrumentos muy altos y kick/snare/hat/clap muy bajos" + "hardtechno se va
    // saturando, borroso"). Medido A/B (sonda saturacion-progresiva): el empuje de
    // loudness viene del carácter de síntesis (drive/sosten POR VOZ) — con él, el lazo
    // recorta el trim hasta 0,60-0,74 en hardtechno; sin él se queda en 1,00. El drive
    // distorsiona ANTES del bus: recortar nivel después no lo limpia — los sintes siguen
    // sonando fuertes (los armónicos dan sonoridad sin nivel) y la batería, transitorio
    // LIMPIO que apenas empuja el LUFS, se llevaba el recorte entero. Asimetría: cuando
    // el lazo recorta (<1), drums se lleva LA MITAD en dB (sqrt). Al alza, igual para
    // ambos.
    const meterTrimDrums = (meterTrim < 1)
      ? Math.sqrt(meterTrim) : meterTrim;

    // TRIM DE FUSIÓN: cuando dos géneros suenan A LA VEZ (blend>0), la suma de las voces de los dos
    // mundos satura el máster — MEDIDO en vivo: blues solo pico 1.61 → blues×hardtechno 0.5 pico 2.05
    // (clipping, +27%) → el limitador lo machaca = "suena sucio y mal". Bajamos el nivel de los buses
    // en proporción a la FUERZA de fusión (máxima al 50%, nula en 0%/100%) para devolver el headroom
    // que la fusión consume. Es feed-forward (inmediato, por el blend), complementa al lazo del medidor
    // que reaccionaba tarde. Profundidad: AUTODJ_FUSION_TRIM_DEPTH.
    let fusionTrim = 1;
    const secondaryG = String(state.autoComposerSecondaryGenre || "none").toLowerCase();
      const fusionBlend = clamp(Number(state.autoComposerGenreBlend) || 0, 0, 1);
      if (secondaryG !== "none" && fusionBlend > 0) {
        const strength = Math.min(fusionBlend, 1 - fusionBlend) * 2; // 0 en extremos, 1 al 50%
        const depth = Number.isFinite(Number(window.AUTODJ_FUSION_TRIM_DEPTH))
          ? clamp(Number(window.AUTODJ_FUSION_TRIM_DEPTH), 0, 0.6) : 0.3; // hasta -30% (~-3 dB) a tope
        fusionTrim = 1 - strength * depth;
      }

    // EL NIVEL DE LA CARA (2026-10-04): las caras de un mismo género pueden sonar muy distinto (fusión: de −7,4 a
    // −14 dBFS RMS) y el fader del DJ de abajo solo iguala CAMBIOS DE GÉNERO. Si la cara declara `nivelDb`, se aplica
    // a los dos buses. Knob: window.NIVEL_POR_CARA = false.
    let caraTrim = 1;
    if (window.NIVEL_POR_CARA !== false && typeof window.getActiveSongRecipe === "function") {
      const nivelDeLaCara = Number((window.getActiveSongRecipe() || {}).nivelDb);
      if (Number.isFinite(nivelDeLaCara)) caraTrim = Math.pow(10, clamp(nivelDeLaCara, -8, 8) / 20);   // ±8 desde el 10-25 (riffsaturado: batería −8 y total +7)
    }
    // LA BATERÍA DE LA CARA (2026-10-25, fusión riffsaturado grabada en directo): `bateriaDb` baja o sube SOLO el bus de batería.
    // La cara de riff pesado deja a propósito tres cosas (riff, batería, voz) y el bombo le sacaba 11,8 dB a la música (de 200 Hz arriba)
    // cuando la mediana de las 36 referencias de fusión es +1,2; el lazo de mezcla se para en ±6 y no llega.
    let caraTrimDrums = 1;
    if (typeof window.getActiveSongRecipe === "function") {
      const bateriaDeLaCara = Number((window.getActiveSongRecipe() || {}).bateriaDb);
      if (Number.isFinite(bateriaDeLaCara)) caraTrimDrums = Math.pow(10, clamp(bateriaDeLaCara, -9, 3) / 20);
    }

    // PRESENCE GUARD (presence-guard.js): si el lead lleva un rato TAPADO por el
    // colchón, recorta el bus de música hasta −3.3 dB y suelta al despejarse.
    // Solo música (la batería no tapa al lead en frecuencia); ver el módulo.
    const presenceTrim = Math.min(1, Math.max(0.6, Number(window.__presenceGuardMusicTrim) || 1));

    // GUARDIA ANTI-SATURACIÓN (saturation-guard.js, móvil): trim global cuando
    // el SaturationMonitor mide señal pegada al techo del brick-wall de forma
    // sostenida. Afecta a AMBOS buses: la saturación es del máster, no de un bus.
    const saturationTrim = clamp(Number(state.autoDjSaturationTrim) || 1, 0.7, 1);

    // FADER DEL DJ en la frontera de género (transition-loudness-governor.js): préstamo
    // que acerca el nivel del entrante al del saliente y se deshace en ~12 compases.
    // Cura los escalones de 6-14 dB entre géneros contiguos medidos en el maratón.
    const transicionTrim = (typeof window.transitionLoudnessTrim === 'function')
      ? clamp(Number(window.transitionLoudnessTrim()) || 1, 0.5, 1.5) : 1;

    // Aplicar suavemente para evitar clicks (target base × medidor × fusión × presencia × saturación × transición)
    const now = audioCtx.currentTime;   // lazo de loudness: corrige YA, nunca en el futuro (11-03 noche)
    drumsBusPreGainNode.gain.setTargetAtTime(drumsTarget * meterTrimDrums * fusionTrim * caraTrim * caraTrimDrums * saturationTrim * transicionTrim, now, 0.08);
    musicBusPreGainNode.gain.setTargetAtTime(musicTarget * meterTrim * fusionTrim * caraTrim * presenceTrim * saturationTrim * transicionTrim, now, 0.08);
    // BALANCE POST-LIMITADOR POR GÉNERO (2026-10-05). Lo que se baje antes del limitador del bus lo recupera en
    // parte el propio limitador; aquí el recorte llega entero al máster. En dB, por género; 0 para el resto.
    // Knob: BALANCE_POST_LIMITADOR_DB = { techno: -3 } (sobrescribe la tabla).
    // PRESENCIA DEL KIT POR GÉNERO, EN CADA COMPÁS (2026-10-05). create-audio-graph la fijaba UNA vez con el género del
    // arranque y nadie la actualizaba: en el navegador del usuario techno sonaba con los 2 dB del arranque, no con sus
    // 5. Medido en techno: solo la palmada y el charles ponen 2-6 kHz (bombo, bajo y sintes, nada), y la presencia de
    // la mezcla iba 10 dB por debajo de siete temas reales; +6 dB aquí subió esa banda 7 dB en directo. El knob
    // DRUM_PRESENCE_DB de siempre manda sobre la tabla.
    if (window.drumsBusPresenceNode) {
      const familiaPresencia = (typeof window.getGenreFamily === "function") ? window.getGenreFamily(genre) : null;
      const porFamilia = (familiaPresencia === "electronic" || familiaPresencia === "urban") ? 5 : 2;
      const presenciaDb = Number.isFinite(Number(window.DRUM_PRESENCE_DB)) ? clamp(Number(window.DRUM_PRESENCE_DB), 0, 12)
        : clamp(Number(window.getActiveSongRecipe?.()?.presenciaKitDb) || Number((/^(drumandbass|dnb)$/.test(genre) && window.DNB_BALANCE_BUSES === false) ? 0 : PRESENCIA_KIT_DB[genre]) || porFamilia, 0, 12);
      window.drumsBusPresenceNode.gain.setTargetAtTime(presenciaDb, now, 0.1);
    }
    if (window.musicTiltNodes) {
      const [mediosDb, agudosDb, barroDb = 0, presenciaDb = 0] = (window.INCLINACION_DE_LA_MUSICA !== false && INCLINACION_DE_LA_MUSICA_DB[genre]) || [0, 0, 0, 0];
      window.musicTiltNodes.medios.gain.setTargetAtTime(mediosDb, now, 0.2);
      window.musicTiltNodes.agudos.gain.setTargetAtTime(agudosDb, now, 0.2);
      if (window.musicTiltNodes.barro) window.musicTiltNodes.barro.gain.setTargetAtTime(barroDb, now, 0.2);
      if (window.musicTiltNodes.presencia) window.musicTiltNodes.presencia.gain.setTargetAtTime(presenciaDb, now, 0.2);
    }
    if (window.musicBusPostGainNode) {
      const tabla = (window.BALANCE_POST_LIMITADOR_DB && typeof window.BALANCE_POST_LIMITADOR_DB === "object") ? window.BALANCE_POST_LIMITADOR_DB : BALANCE_POST_LIMITADOR_DB;
      // Apagado = ganancia 1 (se escribe siempre: si no, el nodo se quedaba en el último valor).
      const caraQueSuena = window.getActiveSongRecipe?.()?.name;
      const recorteDb = clamp(Number(tabla[`${genre}:${caraQueSuena}`] ?? tabla[genre]) || 0, -9, 3);
      window.musicBusPostGainNode.gain.setTargetAtTime(Math.pow(10, recorteDb / 20), now, 0.08);
    }
  }

  window.updateBusPreGainsForGenre = updateBusPreGainsForGenre;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateBusPreGainsForGenre cargado');
})();
