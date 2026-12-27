/**
 * AUTO-COMPOSER — Rotación del ACOMPAÑAMIENTO por canción (AUTODJ_ACCOMP_REROLL)
 *
 * Auditoría 2026-07-02 "las canciones se parecen": el timbre del apoyo armónico
 * (pad/chords/arp) era FIJO por género (GENRE_TRACK_INSTRUMENTS) — solo lead y
 * bajo rotaban entre canciones, así que el colchón sonaba idéntico tema tras tema
 * (techno siempre darkpad+pluck...). Este módulo sortea por canción el timbre de
 * esas capas, con las MISMAS guardas de seguridad que la fusión banda×electrónico:
 *
 *  - SOLO presets synth de VALID_INSTRUMENT_PRESETS (nunca bancos reales → cero
 *    carga de buffers en vivo, cero riesgo de dropout/crackle móvil).
 *  - SOLO géneros con entrada en GENRE_ACCOMP_PALETTE, y cada pool conserva el
 *    carácter (darkpad↔pad↔drone oscuro; pluck↔bell cristalino). Los géneros cuyo
 *    acompañamiento es un banco real (rhodes de house, cello celta, accordion
 *    balcánico) NO están en la paleta: ese timbre ES identidad.
 *  - El consumidor (getGenreTrackInstrument) además verifica que la base de la
 *    tabla para ese rol sea un preset synth truthy — nunca reactiva pistas
 *    suprimidas (null explícito) ni pisa bancos reales.
 *
 * El sorteo es determinista (género, contador de canción) con la misma semilla
 * mulberry32 que el groove y la variante de batería: toda la identidad de la
 * canción sale del mismo contador.
 *
 * Flag: window.AUTODJ_ACCOMP_REROLL (default ON, opt-out === false).
 */
(function() {
  'use strict';

  // SESGO DEL TIMBRE BASE, MEDIDO (2026-08-11). Repetir el base ×3 en un pool de 4 le daba
  // hasta el 83 % de las canciones (drumandbass y edm: pluck 10 de 12; dubstep 9 de 12) —
  // el usuario lo oyó como "al cabo de un rato suenan monótonos". Se baja a ×2 y se añade un
  // tercer timbre del MISMO carácter: el base sigue siendo el más probable (sigue mandando la
  // identidad del género) pero deja de ser casi el único. El resto de roles ya repartía bien:
  // medido sobre 12 canciones, 2-3 timbres por rol bien distribuidos.
  //
  // Pools por género y rol. El PRIMER elemento es el timbre base de la tabla fija
  // (así "sin cambio" es siempre una de las opciones del sorteo). Todos los valores
  // están en VALID_INSTRUMENT_PRESETS (app.js) — presets synth, no bancos.
  // bass_synth / synth_stab entraron al sorteo el 07-29 (oído: "se usan siempre los mismos
  // instrumentos dentro de un mismo género"). El mecanismo ya era genérico; solo faltaban
  // los pools y ampliar el consumidor (genre-track-instrument-map). Los timbres de cada
  // pool son SOLO los que ya se usan para ese rol en GENRE_TRACK_INSTRUMENTS —
  // bass_synth: reese/acid/sub/infernalbass — para que un nombre inventado no vuelva a
  // dejar el bajo mudo. Cambia el COLOR del bajo entre canciones, no su función.
  // LOS DUROS TENÍAN LOS POOLS RECORTADOS (ampliados 07-29). gabber y hardcore rotaban UN
  // solo rol; hardtechno e industrial tres. Venía de una limpieza anterior que quitó los
  // timbres blandos para que "sonaran a hardtechno" — correcta en su momento, pero se pasó
  // de frenada y los dejó con una sola opción por rol. Y no hay UN sonido duro: schranz,
  // hipnótico, acid-hard, rotterdam y uptempo suenan muy distinto entre sí. Los timbres
  // añadidos son todos de la familia dura (industrial-stab, distorted, infernalbass,
  // electro-arp, acid): más variedad SIN ablandar el carácter, que era el motivo del recorte.
  const GENRE_ACCOMP_PALETTE = {
    // PURGA DEL ÓRGANO TÉTRICO (2026-09-08, el usuario: "el órgano suena en todas dándole ambiente
    // tétrico"): 'organ' estaba en el pool de PAD de 17 géneros y de CHORDS de 16, así que con tres
    // opciones por rol casi toda canción llevaba el Hammond aditivo en alguna capa. Un pad no es un
    // órgano: fuera de todos los pads y de los arps. En acordes se queda solo donde el órgano ES
    // idioma (house/deep/tech, blues, rock, soul, funk, gospel, reggae, ska, jazz).
    // PURGA DE ORGANILLO también en el COLCHÓN (2026-08-01, medido: chords de techno
    // sonando con 'bell' — la misma campanita FM purgada del lead tenía esta segunda
    // puerta con ~25% por canción). Sustituida por timbres del carácter de cada género
    // (techno→darkpad = el acorde del dub techno berlinés; edm→supersaw; breaks→rhodes).
    // Se conserva solo donde la campana es idiomática (trap/drill/hiphop, otra tabla).
    // techno (2026-08-16, oído: "más sonidos estilo bass sub y menos darkpad o synth stab",
    // "y menos electro arp"). Tres correcciones en la misma fila, todas por el mismo
    // criterio — que el peso esté ABAJO y las capas de arriba no compitan:
    //  · bass_synth: fuera `reese` (es el growl de dnb, ocupa medios y pelea con el kick) y
    //    `sub` DOS veces para que salga en dos de cada tres canciones. La 303 se queda como
    //    la cara ácida ocasional, que sí es idiomática del género.
    //  · chords: fuera `darkpad` — un colchón haciendo de stab emborrona el hueco entre
    //    bombos. Queda el pluck, que es corto y deja respirar.
    //  · arp: fuera `electro-arp`, que sale del género entero (ver la tabla de voz por cara).
    // SIN DRONE INDUSTRIAL EN TECHNO (2026-09-08, 👎 "suena sucio" en techno hipnótico): quienSono
    // pilló el pad tocando industrial-drone — no era arrastre, estaba AQUÍ, 1 de cada 3 canciones.
    // Un drone de fábrica debajo del techno es el mismo "ambiente tétrico" del órgano que ya se
    // purgó. Industrial y hardtechno lo conservan: ahí ES la firma.
    // SONIDO DE 2026, NO DE 1996 (2026-09-15, oído: "han vuelto las arps o las sierras y
    // suenan como antiguos... de los 90, estamos en 2026"). El censo de los pools le daba la
    // razón y señalaba la causa exacta: de ~200 huecos de preset en toda la electrónica, las
    // SIETE síntesis nuevas del plan del 09-09 (wavetable, FM, formantes, granular…) ocupaban
    // DIEZ. Estaban construidas y sin usar — el mismo patrón que el `bancos:` por cara, un eje
    // vivo que nadie enchufó. Lo que sonaba era el repertorio de siempre: saw + filtro
    // resonante, el supersaw del JP-8000 (1996) y el electro-arp del electro francés (2005).
    // Tres cosas, y ninguna toca la identidad de los géneros:
    //  · EL ÓRGANO FUERA DE LOS HOUSE. Ya se decidió el 09-09 ("suena a house de hace 20
    //    años") y se renombraron sus células por eso, pero seguía en el pool de `chords` de
    //    house, deephouse y techhouse: la decisión se aplicó a medias. En rock, soul, funk y
    //    reggae se queda, que ahí el Hammond ES el género.
    //  · EL ELECTRO-ARP FUERA DE LOS ARPS DE CLUB (minimal, edm, dnb, breakbeat, trance, goa,
    //    psytrance). Es un timbre con fecha —saw con wah resonante barriendo por nota— y ya se
    //    sacó de techno el 08-15 por "cutre". Se queda donde su aspereza pertenece: los
    //    industriales, y synthwave, que es retro A PROPÓSITO.
    //  · ENTRA LA WAVETABLE. `wt-pluck` en los arps y acordes, `wt-pad-vocal` en los colchones
    //    de club: el pad vocal es el sonido de pista de la última década, y techno tenía UNA
    //    sola opción en `chords` y otra en `arp` — la misma canción tras canción.
    // + (2026-09-16) `fm-golpe-oscuro` en la voz del PROCESO (instrument) y `wt-pad-oscuro` en el colchón:
    // percusión tonal FM de ataque metálico sin cola —no es la campana vetada el 08-01— y un pad que
    // se abre dentro de la nota. Mitad de canciones con el golpe; la otra mitad, 'de-la-cara' = el timbre
    // de la tabla por cara (hoy TechnoPorCara.vozDelProceso; dark-chord en peaktime: el proceso que el usuario aprobó de oído).
    // FUERA EL ACORDEÓN (2026-09-16 noche, oído: "el darkpad y el dark chord los metes en todas las
    // canciones como si todo el techno del mundo fuera con acordeón… y el arp suena igual"). Tenía razón
    // por construcción: darkpad (triangle+saw desafinados, filtro 1200) y dark-chord (saw+triangle, filtro
    // 900 con q 2,6) son lengüetas batiendo tras un filtro nasal = fuelle. Y el pool de chords tenía UNA
    // sola opción. "Si se usan bien" valen: dark-chord queda SOLO en las caras donde es idioma (deep-dub y
    // búnker, por sus `bancos`), y el resto sortea timbres de ahora: stab vocal de formantes y metal
    // wavetable en acordes, 303 o metal en el arp, pads wavetable en el colchón.
    // NADA QUE BATA EN TECHNO (2026-09-17, el usuario por enésima vez: "te he dicho
    // 100000001 veces que no suene a acordeón — ¿quitas unos instrumentos y los sustituyes
    // por otros que suenan igual?"). Tenía razón LITERALMENTE. El 09-16 se quitaron darkpad
    // y dark-chord ("triangle+saw desafinados tras un filtro") y se pusieron:
    //     voz-ah         sawtooth + sawtooth · detune 9 · voices 3 · VIBRATO 5,4 Hz
    //     wt-pad-oscuro  sawtooth + sawtooth · detune 8 · voices 3
    // Es la MISMA receta, y voz-ah encima añade el vibrato que convierte un acordeón normal
    // en uno musette. Un acordeón ES eso: varias lengüetas desafinadas batiendo entre sí.
    // Mientras haya `voices > 1` con `detune > 2`, da igual el nombre y da igual el filtro.
    // Regla para techno: UNA voz, detune 0, sin vibrato. Lo que queda limpio en el catálogo
    // es wt-metal (senos + tabla metálica), wt-pluck y wt-growl (una sierra sola) y la
    // familia FM entera. Toda la familia `voz-*` está vetada aquí: las cuatro baten y vibran.
    // EL 303 FUERA DEL BAJO DEL TECHNO (2026-09-21, oído: "melodías tontas que no parecen techno
    // sino house"). El bajo del techno es `sub` por diseño Y por escrito: su blueprint dice que
    // "sostiene el grave ENTRE los golpes de bombo" y que un reese "pelearía con el kick por el
    // mismo sitio", y la tabla fija del género también lo deja en `sub`. El pool, en cambio,
    // ofrecía `acid` en 1 de cada 3 canciones. El 303 no es un bajo de techno: es una línea que
    // CANTA (así lo dice la crítica del propio género `acid`, "el 303 es una línea de bajo que
    // canta"), y una 303 corriendo sobre un 4×4 es acid HOUSE — exactamente el género que el oído
    // nombra. Medido con sonda en deep-dub (sección peak, 8 s): `bass_synth` disparaba 53 veces con
    // timbre `acid`, la capa MÁS DENSA de la canción, por delante de chords (23), instrument (22) y
    // pad (15). Mismo caso que la campana de arriba: un techno cuyo bajo es un 303 toda la canción
    // ya no suena a techno. En goa y psytrance se queda, que ahí el rolling bass ES el idioma.
    // ── LOS ACORDES DEJAN DE SER CAMPANAS Y DEJAN DE SER UNO SOLO (2026-09-21) ──────────────
    // Oído: "el wt metal suena a iglesia… ¿no tenemos sonidos más electrónicos, synthwave, acid,
    // hard electro? Es que al final TODAS las canciones llevan ese timbre". Las dos partes eran
    // ciertas por construcción: este pool tenía DOS campanas (wt-metal, fm-metal) y el sorteo es
    // por canción → toda canción de techno salía con campana. Y el `industrial-stab` que se puso
    // de recambio tampoco vale ("suena sucio, se hacen dueños del sonido y recuerdan acordeón").
    // El banco son cuatro timbres ELECTRÓNICOS nuevos, todos de UNA voz y detune 0 (la regla de
    // arriba), ninguno con campana, ring, noise ni resonancia nasal — más `wt-pluck`, que ya
    // estaba: synthwave (PWM, la tabla que nadie usaba), digital, hard electro (formante
    // sincronizado) y 303 de golpe. Cinco timbres = cinco canciones distintas.
    // El `pad` pierde las dos entradas que no eran un pad: `wt-growl` es un BAJO (la causa medida
    // del "feria" del 09-21) y `wt-metal` es la campana. Queda el único colchón limpio.
    // EL PAD OSCURO PASA A ESPORÁDICO (2026-09-25, mesa de referencias: «no me gusta mucho este
    // tipo de sonidos para techno aunque esporádicamente se puede usar»). Era el ÚNICO pad del
    // pool y lo fijaban tres caras: sonaba en toda canción (sonda: industrial-push, 165 de 165
    // disparos de pad). Ahora 1 de cada 3 canciones; el resto, `wt-pad-pulso` (una voz, detune 0,
    // la regla de aquí). Fijo solo en deep-dub y búnker (la regla del 09-16). Los tres que el
    // usuario marcó ✓ para este hueco (tubular-bells, erhu, finger-cymbals) NO entran: el pad de
    // techno vive en La2-La3 y check:instrumentos los para — erhu y campana plegados una octava
    // arriba haciendo de colchón, y el finger-cymbals es una muestra de 1,2 s sin bucle.
    techno:      { instrument: ['fm-golpe-oscuro'], pad: ['wt-pad-pulso', 'wt-pad-oscuro', 'wt-pad-pulso'], chords: ['wt-stab-synthwave', 'wt-stab-digital', 'hard-electro-stab', 'acid-stab', 'wt-pluck'], arp: ['acid'], bass_synth: ['sub'] },   // arp solo 303 (09-17 "demasiado melódico": el pluck arpegiando es melodía)
    // SINTE ANTES QUE TECLA (2026-10-11, el usuario: «el piano muy presente… parece más una banda»;
    // medido 70-91 % de las notas melódicas en teclado en peak/progressive/soulful). El orden NO cambia el
    // sorteo (mismos timbres), solo adónde se aparta una pista que choca: la primera libre era Rhodes o
    // fm-epiano. El Rhodes se queda donde la cara lo pide.
    // instrument / synth_stab (2026-09-23, lector `timbre`: instrument, lead y synth_stab en pluck a
    // la vez): alternativas para que la regla sin unísono tenga adónde apartarlas.
    house:       { instrument: ['pluck', 'wt-pluck', 'fm-epiano'], synth_stab: ['wt-pluck', 'fm-epiano'], pad: ['pad', 'wt-pad-vocal', 'rhodes'], chords: ['pluck', 'wt-pluck', 'rhodes', 'fm-epiano'], arp: ['pluck', 'wt-pluck', 'rhodes'], bass_synth: ['sub', 'reese', 'fm-bass-lately'] },   // stab sin dark-chord (09-23): cuando la regla sin unísono lo apartaba del pluck del lead, caía en el acordeón,   // FM (frente 2): E.Piano y Lately Bass
    deephouse:   { pad: ['rhodes', 'pad', 'wt-pad-vocal'], chords: ['rhodes', 'pluck', 'fm-epiano', 'wt-pluck'], arp: ['rhodes', 'pluck', 'wt-pluck'] }, // CÁLIDO (antes frío darkpad, iba contra su carácter deep/warm)
    // minimal arp sin fm-piano (07-11): el banco solo tiene raíces C3/C4/C5 → estiraba
    // ±6 st en la pista más densa (gomoso). La tabla fija ya cambió a pluck.
    minimal:     { pad: ['pad', 'darkpad', 'rhodes'], chords: ['pluck', 'darkpad', 'rhodes'], arp: ['pluck', 'wt-pluck'] },
    // synth_stab con alternativas (2026-09-29, censo: instrument y synth_stab en pluck a la vez en las
    // 3 canciones, 39 compases): house las recibió el 09-23 y techhouse se quedó sin ellas, así que la
    // regla sin unísono no tenía adónde apartar el stab. Mismos timbres que el stab de house.
    techhouse:   { synth_stab: ['pluck', 'wt-pluck', 'fm-epiano'], pad: ['pad', 'wt-pad-vocal', 'rhodes'], chords: ['pluck', 'wt-pluck', 'rhodes'], arp: ['pluck', 'acid', 'rhodes'] },   // sinte antes que tecla (10-11): mismo sorteo, otro escape
    acid:        { pad: ['darkpad', 'pad'], chords: ['pluck', 'pluck', 'darkpad', 'pad'], bass_synth: ['acid', 'reese', 'sub'] }, // el arp 'acid' es la seña 303: no se toca
    edm:         { pad: ['darkpad', 'pad', 'supersaw'], chords: ['pluck', 'pluck', 'supersaw', 'darkpad', 'wt-pluck'], arp: ['pluck', 'wt-pluck', 'wt-pluck'], bass_synth: ['sub', 'reese', 'wt-growl'] },   // wavetable (frente 3)
    // FUERA `reese` DE bass_synth EN dnb Y dubstep (2026-08-16): estos géneros ya tienen una
    // pista DEDICADA `reese` en su blueprint, así que sortearlo aquí hacía sonar dos reeses
    // —1 de cada 3 canciones en dnb, 1 de cada 2 en dubstep—. Es el mismo criterio que ya se
    // aplicó a techno cuatro filas más arriba ("fuera `reese`, es el growl de dnb y ocupa
    // medios"), solo que aquí el choque es peor porque duplica una pista existente. El
    // compañero del growl es el SUB, que es además lo que esa línea ya toca (medido: D2 con
    // notas de compás entero).
    drumandbass: { pad: ['darkpad', 'pad', 'wt-pad-vocal'], chords: ['pluck', 'pluck', 'darkpad', 'wt-pluck'], arp: ['pluck', 'wt-pluck'], bass_synth: ['sub', 'infernalbass', 'wt-growl'] },
    breakbeat:   { pad: ['darkpad', 'pad'], chords: ['pluck', 'pluck', 'wt-pluck', 'rhodes'], arp: ['pluck', 'wt-pluck'] },
    dubstep:     { pad: ['darkpad', 'industrial-drone'], chords: ['pluck', 'pluck', 'dark-chord', 'industrial-stab'], bass_synth: ['sub', 'infernalbass', 'wt-growl'] },
    // EL STAB NO PUEDE SORTEAR EL TIMBRE DEL LEAD (2026-08-10). gabber e industrial
    // declaran `lead: "distorted"`, y su pool de `synth_stab` tenía TAMBIÉN 'distorted':
    // cuando el sorteo por canción caía en esa cara, el acompañamiento sonaba con el timbre
    // exacto del solista y con su amp de protagonista (0.55 frente a los 0.34 del
    // industrial-stab, que está domado como stab de fondo a propósito). Resultado medido en
    // gabber: el stab a −17,1 dB con centroide 6476 Hz — por encima del bajo y pegado al
    // lead, siendo rol "colchon". El usuario lo oyó como "muy alto y estridente, tapa todo".
    // Se cambia por 'electro-arp' (amp 0.34, de fondo por diseño): sigue habiendo dos caras.
    // hardtechno NO se toca: su lead ES industrial-stab, así que ahí 'distorted' no duplica.
    // FUERA `reese` DEL BAJO DE LOS GENEROS DUROS (2026-08-16, oído: "el hardtec sale muy
    // sucio en el móvil"). Es el MISMO criterio que ya se aplicó a techno arriba —"fuera
    // `reese`: es el growl de dnb, ocupa medios y pelea con el kick"— y estos tres son los
    // que más lo necesitan, porque su kick es distorsionado y dominante: el growl le peleaba
    // justo la banda donde el kick tiene su cuerpo. Medido en hardtechno: bass_synth salía
    // con reese tocando 11,1 notas por compás, TODAS de un paso — una pared de medios-graves
    // continua debajo del kick más fuerte del catálogo. Entra `sub`, que machaca igual (eso
    // es idiomático aquí) pero deja libre la banda del kick.
    hardtechno:  { pad: ['darkpad', 'industrial-drone'], chords: ['dark-chord', 'industrial-stab'], bass_synth: ['sub', 'infernalbass', 'acid'], synth_stab: ['industrial-stab', 'distorted', 'electro-arp'] },
    // Sin 'reese' en el PAD (2026-09-11): el mismo bug que dark el 09-09 (ver abajo) — el pad lo sorteaba,
    // isBassLikeTrack lo tomaba por bajo y la pista pad tocaba BassLineGen. Guardián: check:padesbajo.
    industrial:  { pad: ['darkpad', 'industrial-drone'], chords: ['dark-chord', 'industrial-stab'], arp: ['industrial-stab', 'acid'], bass_synth: ['infernalbass', 'reese', 'sub'], synth_stab: ['industrial-stab', 'electro-arp'] },
    hardcore:    { pad: ['darkpad', 'industrial-drone'], chords: ['dark-chord', 'industrial-stab'], bass_synth: ['infernalbass', 'sub', 'acid'], synth_stab: ['industrial-stab', 'distorted'] },
    gabber:      { pad: ['darkpad', 'industrial-drone'], chords: ['dark-chord', 'industrial-stab'], bass_synth: ['infernalbass', 'sub', 'acid'], synth_stab: ['industrial-stab', 'electro-arp'] },
    // DARK: el darkpad en los acordes ES la narrativa del género (08-12, "dark perdió la
    // narrativa" cuando se cambió a pluck); el barro se resolvió con el GATE de comping,
    // no con el timbre. Sin 'reese' en el PAD (09-09, ficha): reese es un preset de BAJO y
    // isBassLikeTrack lo reconoce por el nombre → una de cada tres canciones el pad lo
    // escribía BassLineGen como segunda línea de bajo en registro de pad (medido: pad =
    // BassLineGen, 53 notas), en vez del colchón. Un bajo no pinta nada tocando el pad.
    // NI UN COLCHÓN EN `chords` EN LA FAMILIA OSCURA (2026-09-15, oído: "el dark chords y el
    // pad suenan un poco como un acordeón y no mola"). Es el MISMO hallazgo que ya cerró
    // techno el 2026-08-16 cuatro líneas más arriba, que no se había extendido a sus
    // hermanos: seis géneros sorteaban `darkpad` (o `industrial-drone`) para `chords`
    // teniendo ya un colchón en `pad`. Dos sostenidos del mismo tipo sonando a la vez, con
    // voicings distintos, BATEN entre sí — y ese batido es literalmente el fuelle de un
    // acordeón. En `hardtechno` e `industrial` era peor que un sorteo desafortunado: pad y
    // chords sorteaban del conjunto IDÉNTICO, así que coincidían de tipo siempre.
    // La cura es la de techno: en `chords` solo cosas CORTAS, que dejan respirar el hueco
    // entre bombos. `dark-chord` (acorde menor con cola larga y filtro cerrado, escrito el
    // 08-15 para techno) e `industrial-stab`. El drone se queda donde es firma: en el `pad`.
    dark:        { pad: ['darkpad', 'industrial-drone'], chords: ['dark-chord', 'industrial-stab'], bass_synth: ['infernalbass', 'reese', 'sub'], synth_stab: ['industrial-stab', 'supersaw'] },
    trance:      { pad: ['darkpad', 'pad', 'supersaw', 'voz-ooh', 'wt-pad-vocal'], synth_stab: ['supersaw', 'pluck', 'fm-bell'], arp: ['pluck', 'wt-pluck', 'supersaw'], bass_synth: ['reese', 'sub'] }, // arp ya es preset synth (07-11): entra al sorteo
    // MISMO ARREGLO QUE LA FAMILIA OSCURA (2026-09-15, ver el bloque de `dark` arriba): goa era
    // el caso extremo del conjunto IDÉNTICO en `pad` y `chords` — sorteaban de la MISMA lista,
    // así que dos de cada tres canciones ponían darkpad o pad sostenido encima del colchón, con
    // voicings distintos batiendo entre sí. En `chords` solo cosas cortas: `dark-chord` (acorde
    // con cola y filtro cerrado) y `pluck`, que es el gesto goa de toda la vida. Los dos pads se
    // quedan donde son firma: en el `pad`.
    // ...Y `dark-chord` FUERA DEL PAD (2026-09-15, la otra mitad del mismo repaso): entró el
    // 08-24 para romper "dos pads gemelos", pero es un preset CORTO — sustain 0,14 y release
    // 1,15: un acorde que se apaga en cuatro décimas y deja cola. De colchón no hace de nada:
    // una nota de compás entero se evapora y el género se queda SIN sostén una de cada tres
    // canciones (es el reverso exacto del bug de `chords`: allí sobraba manta, aquí faltaba).
    // La tercera cara que sí sostiene es `supersaw` — sustain 0,56, siete saws en abanico:
    // la sábana ancha que ES la firma del goa, y que el género ya toca en `synth_stab`.
    goa:         { pad: ['darkpad', 'pad', 'supersaw'], chords: ['dark-chord', 'pluck'], arp: ['acid', 'wt-pluck', 'pluck'], bass_synth: ['sub', 'reese', 'acid'], synth_stab: ['supersaw', 'pluck'] },
    // 'industrial-drone' FUERA del pad (2026-08-12, oído: "psytrance se ensucia un poco,
    // algunos instrumentos" + quienSono con el pad tocando TRÍADAS de industrial-drone):
    // un drone industrial sucio haciendo de colchón armónico no es de este género — el
    // psytrance es hipnótico pero LIMPIO (sus pads son oscuros, no roñosos). La misma
    // clase que la manta genérica de synthwave: una cara del pool que no pertenece.
    // Y NI UN COLCHÓN EN `chords` (2026-09-15, el arreglo de la familia oscura): dos de las tres
    // caras del acorde eran los MISMOS sostenidos que ya toca el pad — el batido de acordeón. Se
    // queda el `pluck` que ya estaba y entra `dark-chord`; el psytrance hipnótico se sostiene con
    // el pad, no con dos mantas a la vez.
    psytrance:   { pad: ['darkpad', 'pad'], chords: ['dark-chord', 'pluck'], arp: ['acid', 'wt-pluck', 'pluck'], bass_synth: ['reese', 'acid', 'sub'], synth_stab: ['supersaw', 'pluck'] },
    // EL ARP NO DOBLA AL GANCHO (2026-10-02, lector `timbre`: arp y melody los dos en `bell` 34-42
    // compases por canción en trap y drill). El arp no tenía paleta: caía al timbre de repuesto, que
    // es la campana del solista, y el gancho —la voz que el oyente sigue— se oía como una sola pista
    // con su propio arpegio. Mismo arreglo que hiphop el 09-29: timbres del género para que la regla
    // sin unísono tenga adónde apartarlo. Trap: el pluck y su variante de tabla de ondas; drill: el
    // pluck y el piano oscuro. La campana queda la última: solo si el gancho no la lleva.
    trap:        { pad: ['darkpad', 'pad'], arp: ['pluck', 'wt-pluck', 'bell'] },
    drill:       { pad: ['darkpad', 'industrial-drone'], arp: ['pluck', 'piano-acoustic', 'bell'] },
    // arp + vibraphone (2026-09-29, censo: arp y melody en pluck a la vez en 2 de 3 canciones). La
    // melodía sortea su timbre como solista (a veces pluck) y los acordes a veces caen en bell: al arp,
    // con solo bell y pluck, no le quedaba ninguno libre y la regla sin unísono lo dejaba en pluck.
    // El vibráfono es el sample de jazz del boom-bap.
    hiphop:      { pad: ['rhodes', 'pad'], chords: ['rhodes', 'bell', 'pluck'], arp: ['bell', 'pluck', 'vibraphone'] },   // soul/boom-bap cálido
    reggaeton:   { pad: ['pluck', 'pad'], chords: ['pluck', 'bell'] },                                     // acorde melódico reggaetón
    afrobeats:   { pad: ['pad', 'pluck'], chords: ['pluck', 'bell'], arp: ['pluck', 'bell'] },    // luminoso (synths cacheados, sin kalimba real)
    // 'pad' genérico FUERA del pool (2026-08-11): cuando la rotación caía en él, la manta
    // sosa ATRONABA (+14 medido) y el género entero sonaba "ambiental". El colchón de
    // synthwave es supersaw (brillo 80s) o darkpad (noir); el preset 'pad' no es de aquí.
    // ARP DE SYNTHWAVE (2026-09-08, "¿y lo de la campana?"): el mapa ya lo había pasado a pluck, pero
    // este pool se sortea POR CANCIÓN y volvía a repartir campana (seno sin armónicos: sin vidilla)
    // y fm-piano (nueve muestras estiradas, desterrado del arp en el mapa) un tercio cada uno. El
    // motor a 16avos es sierra con snap; la variedad va en el color (lead = sierra más abierta).
    // Sin `fm-brass-80s` en el pad (2026-09-11, oído del usuario: "trompeta sobra en synthwave").
    synthwave:   { pad: ['supersaw', 'darkpad', 'wt-pad-vocal'], arp: ['pluck', 'pluck', 'lead', 'fm-bell'], bass_synth: ['reese', 'fm-bass-lately'] },   // FM (frente 2): metal 80s, campana, bajo FM
    pop:         { pad: ['pad', 'darkpad', 'bell'] },
    ambient:     { pad: ['pad', 'darkpad'] },
    // COLCHÓN QUE SOSTIENE (2026-09-17, los SOSTENIDA-SIN-MATERIAL de check:instrumentos): de los
    // pools de PAD salen los bancos pulsados y sin bucle de menos de 4 s — glass (1,8), arpa (3,8),
    // marimba (2,5), kalimba (2,6), qanun (3), saz (2), vibráfono (3) y hasta una conga de 0,72 s en
    // latin. Una muestra que decae no da colchón: da una nota que se apaga y un hueco. Siguen en
    // `chords` y `arp`, que es donde un pulsado hace su papel. Se quedan el piano (7 s) y el arpa
    // celta (5,8 s), que sí aguantan un acorde. En newage entra el ARMONIO y no la cuerda: su atril
    // de pad es grave a propósito (40-54, el colchón de ambient) y el armonio llega ahí (41-84).
    newage:      { pad: ['pad', 'harmonium'], chords: ['harp', 'piano-acoustic', 'glass'] },
    // ACUSTICO no estaba (2026-08-11, auditoría "acompañamiento 0"): sin pool, el
    // acompañamiento de cantautor nunca rotaba entre canciones — siempre la misma
    // guitarra clásica. Rotación acústica de verdad: guitarra clásica/española y piano
    // de cola en los acordes; la 2ª voz alterna flauta y acordeón (los dos colores de
    // una sesión de autor). Nada sintético: aquí no pinta nada (el mapa ya declara pad null).
    // guitar-classical era un ALIAS de guitar-spanish, así que `guitar_rhythm` rotaba
    // entre un banco y una copia de sí mismo: la paleta existía y no diversificaba nada.
    acustico:    { chords: ['guitar-flamenca', 'piano-acoustic'], guitar_rhythm: ['guitar-flamenca', 'guitar-spanish'], instrument: ['transverse-flute', 'accordion-real'] },
    // DISCO (2026-08-11): sin pool = timbres de acompañamiento clavados toda la sesión.
    disco:       { pad: ['pad', 'strings', 'rhodes'], chords: ['rhodes', 'pluck', 'piano-acoustic'] },
    lofi:        { pad: ['rhodes', 'pad'], chords: ['rhodes', 'bell', 'pluck'] },   // bed cálido rhodes/soul boom-bap (antes caía al genérico oscuro)
    chillout:    { pad: ['rhodes', 'pad'], chords: ['rhodes', 'bell'] },            // cálido con groove (antes idéntico a ambient)
    synthpop:    { pad: ['pad', 'supersaw', 'darkpad'] },
    // Combos/acústicos: aquí sí rotamos bancos reales de apoyo, pero el consumidor
    // solo los aplicará si están cacheados. Evita canciones con el mismo colchón
    // durante todo el género sin meter cargas de samples en mitad del audio.
    jazz:        { pad: ['piano-acoustic', 'rhodes'], chords: ['piano-acoustic', 'rhodes', 'guitar-classical'] },
    blues:       { pad: ['piano-acoustic', 'rhodes'], chords: ['organ', 'piano-acoustic', 'guitar-electric-jazz'] },
    // FAMILIA ROCK (2026-08-23, eval:variety: rock accomp=1 en 8 canciones — el ÚNICO
    // género de banda sin pool, con el Hammond clavado toda la sesión). El eje sigue
    // siendo el órgano (carácter rock); los otros colores son los de un disco de rock
    // real: piano de cola (balada/Springsteen), guitarra limpia doblando acordes
    // (arpegios de verso), rhodes (rock clásico 70s). Metal NO recibe teclados dulces:
    // solo órgano o colchón oscuro. Las guardas del consumidor (base del rol existente,
    // banco cacheado) siguen mandando: si el mapa dice pad:null, aquí no se reactiva.
    rock:        { pad: ['piano-acoustic', 'rhodes'], chords: ['organ', 'piano-acoustic', 'guitar-electric-clean'] },
    hardrock:    { pad: ['piano-acoustic'], chords: ['organ', 'guitar-electric-clean'] },
    grunge:      { pad: ['rhodes'], chords: ['organ', 'guitar-electric-clean'] },
    funkrock:    { pad: ['rhodes'], chords: ['organ', 'rhodes', 'guitar-electric-clean'] },
    punk:        { chords: ['guitar-electric-clean'] },
    metal:       { pad: ['darkpad'], chords: ['darkpad'] },
    salsa:       { pad: ['piano-acoustic', 'strings-ensemble'], chords: ['piano-acoustic', 'marimba'] },
    latin:       { pad: ['piano-acoustic', 'strings-ensemble'], chords: ['piano-acoustic', 'guitar-spanish', 'marimba'] },
    bossanova:   { pad: ['piano-acoustic', 'transverse-flute'], chords: ['guitar-spanish', 'piano-acoustic'] },
    soul:        { pad: ['rhodes', 'strings-ensemble'], chords: ['rhodes', 'organ'] },
    funk:        { pad: ['rhodes'], chords: ['organ', 'rhodes'] },
    // fusion: el colchón synth rota entre caras (pad cálido / supersaw rave / darkpad
    // synthpop frío); chords se queda en teclados reales — la mitad banda del género.
    fusion:      { pad: ['pad', 'supersaw', 'darkpad'], chords: ['rhodes', 'clavinet'], arp: ['electro-arp', 'pluck', 'acid'] },
    // chords + piano (2026-09-23): cuando el bubble ocupa el órgano, el colchón se aparta al piano
    // del skank en vez de doblar el Hammond (ORDEN_DE_TIMBRE, genre-track-instrument-map).
    // ingravidez (2026-09-23): chords, pad y keys eran el MISMO synth pad (una masa sin voces). El
    // pad cede a un colchón vocal; chords se queda con el pad base. (Había también `keys: ['pad',
    // 'voz-ooh']`, pero ingravidez NO tiene pista keys —arnés: 0 clips en tres canciones— y la
    // rotación no podía sonar nunca; check:poolsinpista lo cazó. Si se quiere el coro de formantes,
    // tiene que ir a una pista que exista.)
    ingravidez:  { pad: ['pad', 'wt-pad-vocal'] },
    reggae:      { pad: ['rhodes'], chords: ['organ', 'guitar-electric-clean', 'piano-acoustic'] },
    // raggamuffin (2026-10-27, lector `timbre`): cuando la cara pone el órgano de solista («gunman»,
    // «dubwise») los acordes del mapa sonaban con el MISMO órgano 70 compases = una sola voz. Sin
    // paleta no tenían adónde apartarse; el bubble (pista organ) es ajeno y no se toca.
    raggamuffin: { chords: ['organ', 'rhodes', 'clavinet'] },
    ska:         { pad: ['rhodes'], chords: ['organ', 'guitar-electric-clean'] },
    // Sin 'cello' en el PAD (2026-09-11, "¿violines o violas?"): en polca y caoineadh salían DOS chelos, el del pad
    // y el de las cuerdas del bordón. El chelo de celta es la pista strings; el pad se queda con acordeón y arpa.
    // ARPA DE CONCIERTO en celta (11-04, el usuario: «el arpa del móvil suena mucho mejor»): folk-harp tiene la mitad
    // de sus muestras fabricadas estirando la vecina (las «d», densify del 08-25) y cambia de color de nota a nota;
    // harp (VCSL Concert Harp, la del teclado del móvil) son 31 grabaciones reales con la afinación corregida.
    celtic:      { pad: ['accordion-real', 'harp'], chords: ['accordion-real', 'harp'] },
    // Balkan no puede sortear `trumpet` en `chords`: ese banco pertenece a la respuesta
    // de `brass`. Cuando ambos roles recibían trompeta, quienSono() mostraba chords→trumpet
    // y la fanfarria se duplicaba sobre el oom-pah; el resultado era metálico, fantasmagórico
    // y parecía que el acordeón estaba roto. Aquí el acompañamiento conserva su función fija.
    // saz como 2ª cara (2026-08-11, accomp=1 en el barrido): la tamburica/saz punteada es
    // el otro acompañamiento clásico de una banda balcánica — y su banco quedó nivelado hoy
    // (gainMul 0,17→0,9). El acordeón sigue siendo la cara dominante.
    balkan:      { chords: ['accordion-real', 'accordion-real', 'saz'] },
    balkanbeats: { chords: ['accordion-real', 'accordion-real', 'accordion'] },   // saz fuera (2026-09-03): anatolio, no balcánico
    gypsyswing:  { pad: ['accordion-real', 'strings-ensemble'], chords: ['guitar-spanish', 'accordion-real'] },
    arabic:      { pad: ['accordion-real', 'violin'], chords: ['oud', 'qanun'] },
    indian:      { pad: ['harmonium', 'strings-ensemble'], chords: ['harmonium', 'saz'] },
    world:       { pad: ['harmonium', 'accordion-real'], chords: ['accordion-real', 'kalimba'] },
    // Faltaban paleta → colchón IDÉNTICO toda canción (auditoría 2026-07-13). Cada pool
    // conserva el carácter del género con presets/bancos ya usados arriba (sin bancos nuevos):
    // Sin 'reese' en el PAD (2026-09-11, 4 fichas de audita de raggajungle: pad=BassLineGen con 99-120
    // notas y 8 semitonos contra el skank). Mismo bug que dark e industrial. Guardián: check:padesbajo.
    jungle:      { pad: ['darkpad', 'pad'], chords: ['pluck', 'pluck', 'pluck', 'darkpad'] },           // atmósferas oscuras + stab ragga
    // ASIANDUB (2026-08-05): el pool de `chords` sorteaba `pluck` la mitad de las canciones
    // y eso PISA la declaración del mapa (`chords: organ`) — la rotación gana a la tabla.
    // Y `pluck` es un preset synth GENÉRICO: al llegar al trigger cae en la rama que cede
    // el banco global cargado, así que el skank del dub acababa sonando con NEY (medido:
    // 87 muestras ney_60/64/68 estiradas +2/+3 st). Mismo caso que balkan arriba: el
    // acompañamiento conserva su FUNCIÓN FIJA — el skank es de órgano, punto. Y el órgano
    // sale del pool de `pad`, donde duplicaba el timbre del propio skank.
    asiandub:    { pad: ['darkpad', 'pad'], chords: [] },             // pad dub + skank de órgano
    classical:   { pad: ['strings-ensemble', 'piano-acoustic', 'folk-harp'], chords: ['piano-acoustic', 'strings-ensemble', 'folk-harp'] }, // cuerdas/piano/arpa rotando el colchón orquestal
  };

  // LA CAMPANA, PONDERADA EN LOS DUROS (2026-07-29, "¿y techno ha dejado de ser techno?").
  // El sorteo es UNIFORME sobre el array, así que ['pluck','bell'] daba campana en la MITAD
  // de las canciones de techno. Medido en régimen: `bell` era el timbre dominante del
  // género con 462 disparos, más que el bajo — un techno cuyo acorde principal es una
  // campana durante toda la canción ya no suena a techno. Repetir 'pluck' la deja en 1 de
  // 4: sigue existiendo como variante (que era el objetivo del reroll) y deja de ser la
  // norma. No se toca en minimal, deephouse, house, hiphop ni psytrance: ahí la campana sí
  // pertenece al idioma.

  // UN TIMBRE, UNA VOZ (2026-09-22, lector `timbre` sobre el censo de 63 géneros): el sorteo era
  // independiente por papel, así que el stab o los acordes caían a menudo en el MISMO timbre que ya
  // lleva la voz del género —house, psytrance, goa y techhouse con `instrument` y `synth_stab` los dos
  // en pluck 16-35 compases por canción— y dos pistas con el mismo timbre se oyen como una sola.
  // Tras sortear, el papel que coincide con la voz (lead/instrument/melody del mapa) o con otro papel
  // ya elegido pasa al siguiente timbre libre de SU lista; si no hay ninguno libre, se queda.
  function evitarUnisonoDeTimbre(genre, palette, picked) {
    const mapaDelGenero = (window.GENRE_TRACK_INSTRUMENTS || {})[genre] || {};
    const VOCES = new Set(['lead', 'instrument', 'melody']);
    const ocupados = new Set([...VOCES]
      .map((pista) => mapaDelGenero[pista]).filter((timbre) => typeof timbre === 'string' && timbre));
    for (const roleName of Object.keys(picked)) {
      if (VOCES.has(roleName)) continue;   // techno sortea su `instrument`: ES la voz, no se aparta de sí misma
      const pool = palette[roleName] || [];
      const elegido = picked[roleName];
      if (ocupados.has(elegido)) {
        const inicio = Math.max(0, pool.indexOf(elegido));
        for (let salto = 1; salto < pool.length; salto += 1) {
          const candidato = pool[(inicio + salto) % pool.length];
          if (!ocupados.has(candidato)) { picked[roleName] = candidato; break; }
        }
      }
      ocupados.add(picked[roleName]);
    }
  }

  /** Sortea el acompañamiento de ESTA canción. Llamar desde el reroll. */
  function pickAutoComposerSessionAccomp(genreKey, songCounter) {
    const state = window.state || {};
    const genre = String(genreKey || state.autoComposerGenre || 'mixed').toLowerCase();
    if (window.AUTODJ_ACCOMP_REROLL === false) {
      state.autoComposerSessionAccomp = null;
      state.autoComposerSessionAccompGenre = genre;
      return null;
    }
    const palette = GENRE_ACCOMP_PALETTE[genre];
    if (!palette) {
      state.autoComposerSessionAccomp = null;
      state.autoComposerSessionAccompGenre = genre;
      return null;
    }
    const rngFactory = (window.StrudelPatterns
      && typeof window.StrudelPatterns.mulberry32 === 'function'
      && typeof window.StrudelPatterns.hashSeed === 'function')
      ? (roleName) => window.StrudelPatterns.mulberry32(
        window.StrudelPatterns.hashSeed(genre, Number(songCounter) || 0, `accomp-${roleName}`))
      : null;
    const picked = {};
    for (const roleName of Object.keys(palette)) {
      const pool = palette[roleName];
      if (!Array.isArray(pool) || !pool.length) continue;
      const roll = rngFactory ? rngFactory(roleName)() : (((Number(songCounter) || 0) + roleName.length) % pool.length) / pool.length;
      picked[roleName] = pool[Math.floor(roll * pool.length) % pool.length];
    }
    evitarUnisonoDeTimbre(genre, palette, picked);
    const isMobile = (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE)
      || (typeof window !== 'undefined' && window.IS_MOBILE_DEVICE);
    if (!isMobile && typeof window.preloadInstrumentBanks === 'function') {
      const realBanks = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
      const realPicks = [...new Set(Object.values(picked)
        .filter((bank) => typeof bank === 'string' && Object.prototype.hasOwnProperty.call(realBanks, bank)))];
      if (realPicks.length) {
        try {
          const preload = window.preloadInstrumentBanks(realPicks);
          if (preload && typeof preload.catch === 'function') preload.catch(() => {});
        } catch (_e) { window.RedDeFallos?.avisar(_e, "no bloquear reroll por precarga"); }
      }
    }
    state.autoComposerSessionAccomp = picked;
    state.autoComposerSessionAccompGenre = genre;
    return picked;
  }

  window.GENRE_ACCOMP_PALETTE = GENRE_ACCOMP_PALETTE;
  window.pickAutoComposerSessionAccomp = pickAutoComposerSessionAccomp;
  console.log('[AutoComposer.AccompReroll] Modulo cargado');
})();
