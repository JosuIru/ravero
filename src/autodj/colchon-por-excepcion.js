/**
 * COLCHÓN POR EXCEPCIÓN — frente 0 del plan del compositor (docs/PLAN-COMPOSITOR-DE-CANCION-2026-09-08.md).
 * ============================================================================
 * Medido el 09-08: un pad suena en 53 de 70 géneros; strings-ensemble está en 26 mapas, organ
 * en 26, darkpad en 26; el colchón lo escriben ClipNotes y TrancePad como acordes tenidos. Un
 * pad sostenido con reverb debajo de TODO es ambient por definición; cuerdas u órgano debajo
 * de todo suena "a viejo". Los referentes no lo llevan: el tech house de bajo rodante, el techno de Detroit, el riff de una cuerda,
 * el clavinet de soul-funk o el manouche no tienen colchón; el deep house de Chicago es SOLO colchón.
 *
 * Y cuando el colchón SÍ está en el clímax de un disco, casi nunca está tenido: es el GATE de
 * trance (acordes cortados a semicorcheas), los acordes BOMBEADOS del French house a
 * contratiempo o los STABS del urbano. El usuario: "¿el colchón no puede ser más frenético,
 * cañero, a veces?". Sí: donde la política deja sonar al pad en el clímax, lo RITMIZA.
 *
 * Dos funciones, un solo criterio:
 *   acotar(genero, fase, pista, vol)  → volumen permitido (0 = callada), consultada en el
 *     SUMIDERO único setChannelVolume (así vale para los cinco escritores de volumen).
 *   ritmizarClip(clip)                 → reescribe el clip de pad/strings en el punto único
 *     de salida de refreshAutoDjManagedClipMidi según el modo de la fase.
 *
 * Familias EXENTAS (el colchón ES el género): ambient, newage, cinematic, orchestral, classical,
 * órbita, ingravidez, palimpsesto, chillout, lofi, synthwave, deephouse, dark, dubstep, dnb,
 * jungle, arabic.
 *
 * Knobs: window.COLCHON_POR_EXCEPCION = false (apaga todo) · COLCHON_TOPE_MUL (def 1) ·
 *        COLCHON_POR_TIMBRE = false (vuelve a gobernar por nombre de pista, sin mirar el timbre) ·
 *        COLCHON_RITMICO = false (el pad permitido vuelve a sonar tenido) ·
 *        COLCHON_GROOVE_SOSTIENE = false (la familia groove vuelve a quedarse sin colchón).
 * Diagnóstico: window.ColchonPorExcepcion.stats().
 */
(function () {
  'use strict';

  const PISTAS_DE_COLCHON = /^(pad|synth_pad|strings|texture|atmos)$/;
  const PISTA_ORGANO = /^organ$/;

  // Fases: intro · groove · build · peak · break · final · outro.
  // Cada familia: por pista de colchón, un mapa fase → modo. Ausencia de fase = callada.
  // Modos: 'tenido' (acorde largo) · 'gate16' (trance gate) · 'offbeat8' (French house) ·
  // 'stab' (golpes en 1 y 3+) · 'swell' (entra despacio, solo en aire).
  const POLITICA = {
    // CLUB 4×4: el hueco es el género. Pad tenido solo en el break; en el clímax, BOMBEADO.
    club:   { pad: { intro: 'swell', break: 'tenido', outro: 'swell', peak: 'offbeat8', final: 'offbeat8' }, strings: {}, tope: 0.45, topeRitmico: 0.6 },
    // TECHNO PROPIO (2026-09-16 noche, "pinta un montón de pistas que no suenan" + "soso, da ganas de
    // dormir"): con la política de club el pad callaba en groove y build, y la CAMA (texture) callaba
    // SIEMPRE —sus notas se escribían para nada—. El techno de sala sí lleva atmósfera debajo del
    // groove: el pad entra en build como swell y bombea en el pico; la cama sostiene el cuerpo.
    techno: { pad: { intro: 'swell', build: 'swell', break: 'tenido', outro: 'swell', peak: 'offbeat8', final: 'offbeat8' }, texture: { groove: 'tenido', build: 'tenido', peak: 'tenido', final: 'tenido' }, strings: {}, tope: 0.45, topeRitmico: 0.6 },
    // TRANCE/EDM: el pad tenido vive en el breakdown; en build y drop, el GATE.
    trance: { pad: { intro: 'swell', break: 'tenido', build: 'gate16', peak: 'gate16', final: 'gate16', outro: 'swell' }, strings: { peak: 'tenido', final: 'tenido' }, tope: 0.55, topeRitmico: 0.62 },
    // ROCK: el colchón es la rítmica con let-ring. Nada de synth_pad ni cuerdas.
    rock:   { pad: {}, strings: {}, tope: 0, topeRitmico: 0 },
    // POP: cuerdas en el estribillo; pad como stab en el estribillo y tenido, por debajo, en el resto.
    // EL PAD DE POP SONABA DONDE ESTO DECÍA QUE CALLABA (2026-12-28, censo de 6 canciones, lector `silencio-pegado`). La
    // estructura de pop no nombra el pad, así que nadie escribía su fader hasta el primer estribillo: medido en las seis,
    // 0,8 de la siembra en intro y verso —más fuerte que en el estribillo, 0,5: el arco al revés—, después 0,5 y, cuando a
    // alguien le tocaba escribir en un verso, cero hasta el estribillo (balada, 20 compases). Se queda lo que se oye —el pad
    // acompaña el verso— y se quita lo que nadie decidió: entra ya con su tope (`topeDesdeLaEntrada`) y no cae a cero.
    pop:    { pad: { intro: 'tenido', groove: 'tenido', build: 'tenido', break: 'tenido', outro: 'tenido', peak: 'stab', final: 'stab' }, strings: { peak: 'tenido', final: 'tenido' }, tope: 0.45, topeRitmico: 0.5, topeDesdeLaEntrada: true },
    // GROOVE (funk, soul, ska, reggae, gospel, rnb, country, blues, afrobeats): sin pad;
    // cuerdas Motown solo en el estribillo.
    //
    // EL ÓRGANO SOSTIENE EL CUERPO (2026-09-18, dictamen de oído: "las bandas suenan tan
    // vacías"). Con `pad: {}` el colchón de esta familia callaba en TODAS las fases, y medido
    // con el lector `cuerpo` esta era la mayor diferencia entre las bandas y los electrónicos:
    // ellos conservan su pad en varias fases y aquí no sonaba nunca. Atribuido apagando este
    // módulo entero (`censo --knobs='{"COLCHON_POR_EXCEPCION":false}'`, melódicas de media):
    // blues 3,19 → 3,76 · funk 3,68 → 4,31 · country 3,61 → 4,10, y los compases desnudos de
    // funk 21 % → 15 %. Media voz por compás vive aquí.
    //
    // El aviso de la cabecera sigue en pie —"cuerdas u órgano debajo de TODO suena a viejo"—
    // así que no se abre del todo: se abre donde hay CUERPO (groove/build/peak/final) y se
    // mantiene el hueco donde la escasez es el gesto (intro, break y outro). Y lo que suena
    // aquí no es un pad de sintetizador: el mapa de estos géneros pone ÓRGANO en esa pista
    // (country pad=organ), y un Hammond sosteniendo bajo el verso es la marca de soul, gospel,
    // blues y country, no relleno. El tope se queda en 0,45: colchón por debajo, no protagonista.
    // modoDe, no aquí: esta tabla se construye UNA vez al cargar y un knob leído ahí no se
    // podría tocar desde la consola, que es donde se prueba de oído).
    groove: { pad: { groove: 'tenido', build: 'tenido', peak: 'tenido', final: 'tenido' },
      strings: { peak: 'tenido', final: 'tenido' }, tope: 0.45, topeRitmico: 0.45 },
    // URBANO: pad oscuro en el break; en el hook, STABS.
    urbano: { pad: { break: 'tenido', peak: 'stab', final: 'stab' }, strings: { peak: 'tenido' }, tope: 0.42, topeRitmico: 0.5 },
    // JAZZ/LATINO: no existe el pad; cuerdas solo en el clímax de las románticas.
    jazz:   { pad: {}, strings: { peak: 'tenido', final: 'tenido' }, tope: 0.4, topeRitmico: 0.4 },
    // ÉTNICO: el drone (pad) es idioma y se queda tenido; las cuerdas de sección no.
    etnico: { pad: { intro: 'tenido', groove: 'tenido', build: 'tenido', peak: 'tenido', break: 'tenido', final: 'tenido', outro: 'tenido' }, strings: {}, tope: 0.6, topeRitmico: 0.6 },
  };

  // EL CLUB QUE NO SE QUEDA EN LOS HUESOS (2026-09-23, oído del usuario sobre acid, trance, goa:
  // "falta colchón… un cuerpo que una sus articulaciones", "de todo a 100: lo que prometen, pero
  // justicos"). Con la política de su familia el pad callaba en todo el groove de acid y de trance, y
  // en el build de acid: medido en el arnés, acid tenía el 52 % de sus compases con ≤2 voces melódicas
  // y el groove, 14 de 16 compases desnudo, con el pad ESCRITO y el fader a 0 (el director le pedía
  // colchón 0,55 y esta política lo cerraba). "El hueco es el género" vale para el club 4×4 de
  // referencia (house, breakbeat); acid y trance viven de la atmósfera debajo de la línea.
  // Mismo remedio que techno el 09-16: el pad entra como SWELL (crece, aire; nunca un acorde plano
  // debajo de todo) donde antes callaba; los modos rítmicos del clímax se quedan. Se hace POR GÉNERO,
  // no moviéndolos de familia: la familia la leen también el rubato, el aire y el humanizador.
  // TRANCE, PSY, GOA Y EDM FUERA (2026-09-24, oído del usuario: "se ha ido un poco la composición de
  // trance… ¿ha perdido el sentido?"). Tenía razón y era esto: en trance la ENTRADA del pad es lo que
  // hace construir al build. Medido, misma canción con y sin: groove 2,4-2,8 voces y pad 4-6 % → build
  // 3,3-3,9 con pad 92-96 % (el build construye); con el pad ya en el groove, groove 3,3-3,8 ≈ build
  // 3,4-3,9 y el pad al 100 % en ambos: el build dejaba de construir y la canción de ir a algún sitio.
  // Trance no estaba desnudo (4,2 voces); solo acid lo estaba (groove 14/16 desnudo). Se queda acid.
  // LA CAMA DEL HARDTECHNO (2026-09-29, el usuario: "hardtechno también con la cama en el groove"): la
  // de techno; el pad sigue con la de club.
  // LA CAMA DE GABBER Y MINIMAL NO BOMBEA A LO HOUSE (2026-12-12, lector escritor-comun): sin regla propia, su
  // `texture` heredaba el pad de club y en el pico se troceaba en `offbeat8` — la MISMA figura en los dos géneros
  // (100 % de los compases de pico de 4 canciones): el pico del gabber sonaba a pad de French house. Minimal se queda
  // con la cama tenida, como techno; gabber golpea (stab, el 1 y el 3+), empuje sin bombeo. Las demás fases, como antes.
  const TEXTURA_POR_GENERO = {
    hardtechno: { groove: 'tenido', build: 'tenido', peak: 'tenido', final: 'tenido' },
    // LA CAMA DE MINIMAL SUENA EN EL GROOVE Y EN EL BUILD (2026-12-28, lector `silencio-pegado`: minimal groove-loop, 23
    // compases de `texture` a fader 0 en el segundo groove —40 a 62— con la cama escrita en todos; en el primero sonaba).
    // Mismo choque que en gabber: su plan de capas, que es `fiel`, solo apaga la cama en la intro y la nombra PROTAGONISTA
    // del build, y esta fila —copiada del pad de club al darle el pico tenido— la callaba en groove y build. Como a la cama
    // solo la escribe el balance lento, el cero caía cuando tocaba su tic (aquí, al volver del break). Manda el plan del
    // género: la cama tenida de techno y hardtechno, que es lo que el comentario de arriba ya decía de minimal.
    minimal: { intro: 'swell', groove: 'tenido', build: 'tenido', break: 'tenido', outro: 'swell', peak: 'tenido', final: 'tenido' },
    // EL BUILD DE GABBER LLEVA LA CAMA (2026-12-28, lector `silencio-pegado`: gabber.texture 9-12 compases mudos al final
    // de un build, 5 de 6 canciones). Su plan de capas la nombra PROTAGONISTA del build (section-layer-plans-data-2), pero
    // aquí heredaba el «callada» del pad de club, y como a la cama de gabber solo la escribe el balance lento, el cero
    // caía cuando tocaba su tic: a los 15 compases de un build, a los 7 de otro (espía de setChannelVolume). Dos dueños
    // contradiciéndose; manda el plan del género, como en hardtechno. El groove se queda como estaba.
    gabber: { intro: 'swell', build: 'tenido', break: 'tenido', outro: 'swell', peak: 'stab', final: 'stab' },
  };
  // GOA SIN EL GATE DE TRANCE (2026-10-14, usuario: goa «no parece goa»). Por familia, goa heredaba el pad de
  // trance: acordes picados a semicorcheas (gate16) en build, pico y final; medido con el arnés, el pad era la
  // pista con MÁS notas de goa (1 200-1 600 en 96 compases). El goa no lleva ese gate: en el pico mandan las
  // líneas ácidas y las secuencias; la atmósfera vive en el break y crece hacia el build (swell, acorde entero).
  // Knob: window.GOA_PAD_SIN_GATE = false (vuelve a la política de trance).
  const PAD_POR_GENERO = {
    acid: { intro: 'swell', groove: 'swell', build: 'swell', break: 'tenido', outro: 'swell', peak: 'offbeat8', final: 'offbeat8' },
    goa: { intro: 'swell', build: 'swell', break: 'tenido', outro: 'swell' },
    // TRAP Y DRILL NO PICAN EL PAD (2026-12-12, lector escritor-comun): la familia urbana pone `stab` en el pico, que en
    // reggaeton va con el dembow y es suyo; en trap y drill daba la MISMA figura de acordes picados que reggaeton. Su
    // colchón es la alfombra oscura que se queda debajo del 808: tenida.
    trap: { break: 'tenido', peak: 'tenido', final: 'tenido' },
    drill: { break: 'tenido', peak: 'tenido', final: 'tenido' },
  };
  const KNOB_DEL_PAD_POR_GENERO = { goa: 'GOA_PAD_SIN_GATE' };
  function padPorGenero(genero) {
    const clave = String(genero || '').toLowerCase();
    const knob = KNOB_DEL_PAD_POR_GENERO[clave];
    if (knob && window[knob] === false) return null;
    return PAD_POR_GENERO[clave] || null;
  }

  const FAMILIA = [
    [/^(techno)$/, 'techno'],
    [/^(house|techhouse|minimal|hardtechno|acid|gabber|hardcore|industrial|breakbeat)$/, 'club'],
    [/^(trance|psytrance|goa|edm|fusion)$/, 'trance'],
    [/^(rock|hardrock|punk|grunge|metal|funkrock)$/, 'rock'],
    [/^(pop)$/, 'pop'],
    [/^(funk|soul|ska|reggae|raggamuffin|gospel|rnb|country|blues|afrobeats)$/, 'groove'],
    [/^(trap|drill|hiphop|reggaeton)$/, 'urbano'],
    [/^(jazz|bossanova|gypsyswing|flamenco|salsa|latin|acustico)$/, 'jazz'],
    [/^(celtic|celta|balkan|balkanbeats|medieval|nativeamerican|world|indian|asiandub)$/, 'etnico'],
  ];

  // Patrones rítmicos por modo (16 pasos, velocity relativa; 0 = silencio).
  const PATRONES = {
    gate16:   { pasos: [1, 0, 0.8, 1, 0, 0.8, 1, 0, 1, 0, 0.8, 1, 0, 0.8, 1, 0.7], dur: 1 },
    offbeat8: { pasos: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0.6], dur: 2 },
    stab:     { pasos: [1, 0, 0, 0, 0, 0, 0.8, 0, 1, 0, 0, 0, 0, 0, 0.7, 0], dur: 3 },
    // El CHOP de la mandolina de bluegrass: acorde seco y ahogado en 2 y 4, nada más.
    chop:     { pasos: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], dur: 1 },
  };

  // EL STAB NO ES EL MISMO EN TODAS LAS CANCIONES (2026-12-12, lector escritor-comun entre canciones: la cama de gabber
  // repetía el 85 % de sus células de una canción a otra, y el pad del estribillo de pop y de los urbanos golpeaba
  // siempre en los mismos cuatro sitios). El golpe del 1 no se toca —es lo que hace de esto un stab y no un gate—; lo
  // que cambia por canción es dónde contesta. La primera es la de siempre.
  const STABS_POR_CANCION = [
    PATRONES.stab,
    { pasos: [1, 0, 0, 0.8, 0, 0, 0, 0, 1, 0, 0, 0.7, 0, 0, 0, 0], dur: 3 },
    { pasos: [1, 0, 0, 0, 0, 0, 0.8, 0, 0, 0, 1, 0, 0, 0, 0, 0], dur: 3 },
    { pasos: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.8, 0, 0, 0.7, 0], dur: 3 },
  ];
  function stabDeLaCancion() {
    const numeroDeCancion = Math.max(0, Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    return STABS_POR_CANCION[numeroDeCancion % STABS_POR_CANCION.length];
  }

  const contadores = { consultas: 0, calladas: 0, acotadas: 0, organoAcotado: 0, clipsRitmizados: 0, devueltos: 0, porModo: {} };
  // Lo que la política calló y a qué nivel se había pedido (ver devolverEnSuSeccion, más abajo).
  const calladosPorLaPolitica = new Map();
  let seccionVista = null;

  // EL FIDDLE NO ES UN COLCHÓN (2026-09-13, oído: "la percusión de country lo rompe todo, no pega
  // y hace que la música parezca otra cosa"). La pista `strings` es una SECCIÓN de cuerdas en casi
  // toda la mesa, y este gobernador la trata como tal: en la familia groove solo suena en el
  // estribillo y siempre TENIDA (cuerdas Motown). Pero en country `strings` es el FIDDLE — el mapa
  // de instrumentos lo declara "la voz que hace country al country" — y un fiddle es un SOLISTA que
  // toca la tonada, no un colchón que la sostiene. Gobernado como colchón salía MUDO: medido con
  // `--solo=strings` ("✗ mudo / sin respuesta") y con el control `COLCHON_POR_EXCEPCION=false`, que
  // lo devuelve al aire. Sin la voz del género y con el solista enterrado (la Telecaster del lead,
  // pico 0.22), lo único que quedaba con presencia era la batería: de ahí que la percusión se coma
  // el tema y suene a otra cosa, sin que el patrón de batería tenga nada malo escrito.
  // El PAD de country (organ) sigue gobernado: ahí sí es colchón, y la familia groove acierta.
  // Country es el único género de `groove` con un solista declarado en `strings` (el resto son
  // strings-ensemble); celta/medieval/asiandub llevan solista ahí pero son `etnico`.
  // + asiandub (2026-09-17, informe del panel: strings 143-180 notas por canción y fader 0 SIEMPRE). Su
  // `strings` es el VIOLÍN solista sobre el dub (el gesto de dub cinematográfico del mapa), con melodía de 64-82; la
  // política étnica (`strings: {}`) lo callaba entero. Mismo caso que el fiddle de country.
  // + LA REGLA GENERAL (2026-09-17, censo de fallos silenciosos): era la TERCERA vez que un género
  // metía una voz en una pista con nombre de colchón y este módulo la callaba — y cada vez se añadía el
  // género a mano a la lista. El censo encontró más: el acordeón de gypsyswing (pad, 60 compases
  // escritos, cero sonando), el chelo de celtic y la viola de medieval (strings), la marimba de
  // afrobeats (pad). La política habla de COLCHÓN (relleno tenido debajo de todo), así que se decide
  // por el TIMBRE que el género pone en la pista, no por el nombre de la pista: un acordeón, un rhodes
  // o un violín en `pad`/`strings` son una voz con papel propio. La lista a mano queda como red.
  const PISTA_SOLISTA_POR_GENERO = { country: /^strings$/, asiandub: /^strings$/ };
  // pedal-steel (2026-09-24): en country hace de colchón que crece (sustituye al órgano), y la política
  // lo sigue gobernando como tal; sin esto, por timbre pasaría por solista y sonaría sin tope.
  const TIMBRE_DE_COLCHON = /pad|organ|pedal-steel|^(strings-ensemble|cama|supersaw|voz-coro|choir|drone|atmos|harmonium|dark-chord)$/;
  function esSolistaDelGenero(genero, trackId) {
    const pista = String(trackId || '').toLowerCase();
    const regla = PISTA_SOLISTA_POR_GENERO[String(genero || '').toLowerCase()];
    if (regla && regla.test(pista)) return true;
    if (typeof window.getGenreTrackInstrument !== 'function') return false;
    let instrumento = '';
    try { instrumento = String(window.getGenreTrackInstrument(genero, pista) || '').toLowerCase(); } catch (e) { return false; }
    // Sin instrumento declarado no se sabe qué es: se gobierna como colchón, como hasta ahora.
    return Boolean(instrumento && instrumento !== 'none' && !TIMBRE_DE_COLCHON.test(instrumento));
  }

  function familiaDe(genero) {
    const g = String(genero || '').toLowerCase();
    for (const [re, fam] of FAMILIA) if (re.test(g)) return fam;
    return null;
  }

  // Traduce nombres de sección de banda y de fase macro a la fase de la política.
  function fase(nombre) {
    const f = String(nombre || '').toLowerCase();
    if (/intro/.test(f)) return 'intro';
    if (/outro|coda/.test(f)) return 'outro';
    if (/break|bridge|valle|breakdown|puente/.test(f)) return 'break';
    if (/peak|chorus|drop|clímax|climax|solo|estribillo/.test(f)) return 'peak';
    if (/final|apoteosis/.test(f)) return 'final';
    if (/build|prechorus|lift|subida/.test(f)) return 'build';
    return 'groove';
  }

  // LAS CUERDAS DEL ARCO ESCRITO SUENAN (2026-10-18, PLAN-DIEZ F6: «las cuerdas de soul componen y no
  // suenan», 3 de 3 canciones, 58 % mudo). Dos dueños se contradecían: la estructura de soul escribe a mano
  // el arco Motown (la cuerda entra en el 2.º verso, protagoniza el puente y cierra el outro) y esta
  // política, por familia, decía «cuerdas solo en el estribillo» — callaba justo lo que el arco añade.
  // Atribuido apagando el módulo: 58 % → 25 % mudo, y lo que queda es la intro y el 1.er verso, donde la
  // estructura no las pone. La tabla por familia es la regla por defecto; la estructura de un género que
  // nombra `strings` en una sección es una decisión más concreta y manda. Mismo caso en gospel, pop, rnb,
  // salsa y bossanova (puente/verso/solo con cuerda escrita). Knob: window.CUERDAS_DE_LA_ESTRUCTURA = false.
  // …DE LA SECCIÓN POR LA QUE SE PREGUNTA (2026-12-28, slow-bossa): quien pregunta por un compás que aún no suena (el
  // compositor, vía SectionOrchestration.compasesCalladosDePista) pasa los roles de ESA sección; los publicados son los
  // de la que suena ahora. Con ellos, el clip del primer verso —compuesto durante la intro— se daba por callado y la
  // cuerda entraba dos compases tarde (y los dos primeros del puente se escribían a fader 0).
  function estructuraNombra(genero, rol, rolesDeLaSeccion) {
    if (rolesDeLaSeccion && typeof rolesDeLaSeccion.has === 'function') return rolesDeLaSeccion.has(rol);
    const publicados = (window.state || {}).autoComposerBandSectionRoles;
    if (!publicados || publicados.genero.toLowerCase() !== String(genero || '').toLowerCase()) return false;
    return publicados.roles.includes(rol);
  }
  function cuerdasDeLaEstructura(genero, rolesDeLaSeccion) {
    if (window.CUERDAS_DE_LA_ESTRUCTURA === false) return false;
    return estructuraNombra(genero, 'strings', rolesDeLaSeccion);
  }
  // …Y EL PAD QUE ESCRIBE LA ESTRUCTURA TAMBIÉN (2026-10-18, F6: rnb.pad mudo en el puente, 18 compases
  // seguidos). La estructura de rnb nombra el órgano-pad en el puente y el outro; la política groove lo
  // calla en break y outro. Mismo choque que las cuerdas de soul. Solo RESCATA lo que la política callaría
  // (no cambia el stab del estribillo de pop por un tenido). Ojo a los nombres cruzados: la pista `pad` es
  // el rol `organ-pad` y la pista `synth_pad` es el rol `pad` (ROLE_TO_TRACK de section-orchestration).
  // Knob: window.PAD_DE_LA_ESTRUCTURA = false.
  const ROL_DEL_PAD = { pad: 'organ-pad', synth_pad: 'pad' };
  function padDeLaEstructura(genero, pista, rolesDeLaSeccion) {
    if (window.PAD_DE_LA_ESTRUCTURA === false || !ROL_DEL_PAD[pista]) return false;
    return estructuraNombra(genero, ROL_DEL_PAD[pista], rolesDeLaSeccion);
  }

  function camaPedida(genero, faseDeLaPolitica) {
    if (String(genero || '').toLowerCase() !== 'techno') return false;
    return Boolean(window.VocesQueAsoman?.asomaEn?.(genero, faseDeLaPolitica, 'texture')
      || (faseDeLaPolitica === 'break' && window.BarajaDeBreaks?.laCartaLaPide?.(genero, 'texture')));
  }

  function modoDe(genero, faseNombre, trackId, rolesDeLaSeccion) {
    const fam = familiaDe(genero);
    if (!fam) return null;   // exento
    const pista = String(trackId || '').toLowerCase();
    // LA CARA DICE CÓMO SUENA EL COLCHÓN, la política CUÁNDO (2026-09-24): una cara que declara
    // `colchon: 'chop'` (bluegrass) convierte el pad en el chop de la mandolina donde la política lo
    // deja sonar. Solo el pad (strings sigue siendo el fiddle). Va ANTES de la exención por timbre:
    // el chop lo toca un ukelele, que por timbre pasaría por solista y quedaría sin ritmizar.
    const colchonDeLaCara = /^pad$/.test(pista) ? ((window.state || {}).autoComposerSongRecipe || {}).colchon : null;
    const caraDeclaraColchon = Boolean(colchonDeLaCara && PATRONES[colchonDeLaCara]);
    if (!caraDeclaraColchon && esSolistaDelGenero(genero, pista)) return null;   // exento: ahí vive un solista, no un colchón
    if (!PISTAS_DE_COLCHON.test(pista)) return null;
    // LA CARA CUYO COLCHÓN ES LA CANCIÓN (2026-09-25, cuerda en bloques: la sección de cuerda sostiene todo el
    // tema). Con la política de su familia (fusión → trance) el pad callaba en el verso y se
    // cortaba a semicorcheas en el pico. `colchonSiempre` lo deja tenido en todas las fases; lo
    // que calla por sección lo decide el `planDeCapas` de la cara, no esta política.
    const recetaDelColchon = (window.state || {}).autoComposerSongRecipe || {};
    if (/^pad$/.test(pista) && recetaDelColchon.colchonSiempre
        && String(recetaDelColchon.genre || '').toLowerCase() === String(genero || '').toLowerCase()) return 'tenido';
    if (/^strings$/.test(pista) && cuerdasDeLaEstructura(genero, rolesDeLaSeccion)) return 'tenido';
    let regla = /^strings$/.test(pista) ? POLITICA[fam].strings
      : (/^texture$/.test(pista) && POLITICA[fam].texture) ? POLITICA[fam].texture : POLITICA[fam].pad;
    const padDelGenero = (/^pad$/.test(pista))
      ? padPorGenero(genero) : null;
    if (padDelGenero) regla = padDelGenero;
    if ((/^texture$/.test(pista)) && TEXTURA_POR_GENERO[String(genero || '').toLowerCase()]) regla = TEXTURA_POR_GENERO[String(genero || '').toLowerCase()];
    let modo = regla[fase(faseNombre)] || 'callada';
    if (modo === 'callada' && padDeLaEstructura(genero, pista, rolesDeLaSeccion)) modo = 'tenido';
    // LA CAMA DE TECHNO, DONDE ALGUIEN LA PIDE (2026-12-28, «los breaks a veces se quedan pobres»): la fila de arriba la calla en
    // la intro y en el break, y la carta del break o la voz que asoma la pedían para nada (notas escritas a fader 0).
    if (modo === 'callada' && /^texture$/.test(pista) && camaPedida(genero, fase(faseNombre))) modo = 'tenido';
    // EL OYENTE LE HA DADO LA PALABRA (2026-11-18, dirigir-la-banda.js): el colchón que la política calla suena tenido
    // mientras la tenga (unos compases, y porque lo ha pedido él); con su tope de siempre, que eso no se le perdona.
    if (modo === 'callada' && window.DirigirLaBanda?.estaInvitado?.(pista)) modo = 'tenido';
    // La capa que se queda tenida bajo el solista a capela (2026-12-28, baraja-de-breaks.js), también en el break.
    if (modo === 'callada' && fase(faseNombre) === 'break' && window.BarajaDeBreaks?.capaTenidaDelBreak?.(genero) === pista) modo = 'tenido';
    if (caraDeclaraColchon && modo !== 'callada') modo = colchonDeLaCara;
    return modo;
  }

  /**
   * Acota el volumen objetivo de una pista según la política. Devuelve el mismo valor si la
   * pista no es colchón o el género está exento.
   */
  // La pista que una cara de fusión toma de su base (fusion-material-de-la-base.js): la cama de synthwave o la
  // campana de dark. Sus géneros están exentos (el colchón ES el género), y la pista sigue siéndolo en fusión.
  function esPistaDeLaBaseExenta(genero, pista) {
    return String(genero || '').toLowerCase() === 'fusion' && !!window.MaterialDeLaBase?.escribeLaBase(pista);
  }

  function acotar(genero, faseNombre, trackId, volumen, rolesDeLaSeccion) {
    if (window.COLCHON_POR_EXCEPCION === false) return volumen;
    if (esPistaDeLaBaseExenta(genero, String(trackId || '').toLowerCase())) return volumen;
    // El fader que el usuario acaba de mover manda sobre la política (guardián check:faderusuario).
    if (typeof window.isChannelVolumeUserHeld === "function" && window.isChannelVolumeUserHeld(trackId)) return volumen;
    const pista = String(trackId || '').toLowerCase();
    const vol = Number(volumen);
    if (!Number.isFinite(vol) || vol <= 0) return volumen;
    const fam = familiaDe(genero);
    if (!fam) return volumen;
    if (esSolistaDelGenero(genero, pista)) return volumen;   // el fiddle no lo acota el colchón
    const politica = POLITICA[fam];
    const mul = Number.isFinite(Number(window.COLCHON_TOPE_MUL)) ? Math.max(0, Number(window.COLCHON_TOPE_MUL)) : 1;
    if (PISTA_ORGANO.test(pista)) {
      // El órgano de acompañamiento no se calla (en reggae/ska/gospel es el género) pero no
      // puede ser la capa más alta.
      contadores.consultas += 1;
      const tope = Math.max(0.35, politica.tope || 0.6) * mul;
      if (vol > tope) { contadores.organoAcotado += 1; return tope; }
      return volumen;
    }
    if (!PISTAS_DE_COLCHON.test(pista)) return volumen;
    contadores.consultas += 1;
    const modo = modoDe(genero, faseNombre, pista, rolesDeLaSeccion);
    if (modo === 'callada') {
      contadores.calladas += 1;
      // Lo que se pidió y aquí se calló, para devolverlo cuando llegue su sección (ver devolverEnSuSeccion).
      const guardado = calladosPorLaPolitica.get(pista);
      if (!guardado || guardado.genero !== String(genero) || vol > guardado.nivel) calladosPorLaPolitica.set(pista, { genero: String(genero), nivel: vol });
      return 0;
    }
    const tope = ((modo === 'tenido' || modo === 'swell') ? politica.tope : politica.topeRitmico) * mul;
    if (vol > tope) { contadores.acotadas += 1; return tope; }
    return volumen;
  }

  // Reescribe un clip de colchón según el modo de su fase: el acorde que sonaba tenido en cada
  // compás pasa a golpes cortos con el patrón del modo. Solo pad/synth_pad/strings, solo modos
  // rítmicos, nunca clips sellados por el tema.
  // Tríada cerrada del compás para el chop: raíz = tónica de la canción + desplazamiento del acorde
  // de banda en ese compás, calidad diatónica mayor, en la tesitura del instrumento del pad.
  function acordeDelChop(genero, compasAbs) {
    const st = window.state || {};
    const compositorDeBanda = window.BandComposer || window._autoDjBandComposer;
    if (!compositorDeBanda || typeof compositorDeBanda.getBandChordOffsetForBar !== 'function') return null;
    const desplazamiento = Number(compositorDeBanda.getBandChordOffsetForBar(genero, compasAbs));
    const tonica = (Number(st.autoComposerPhraseRoot) || 48) + (Number(st.autoComposerKeyShift) || 0);
    if (!Number.isFinite(desplazamiento) || !Number.isFinite(tonica)) return null;
    const grado = ((Math.round(desplazamiento) % 12) + 12) % 12;
    const tercera = (grado === 2 || grado === 4 || grado === 9) ? 3 : 4;
    const claseDeRaiz = ((tonica + grado) % 12 + 12) % 12;
    // El registro lo pone la ficha del instrumento que toca el pad (el ukelele empieza en Do4): la
    // raíz es la primera de su clase dentro de la tesitura.
    const banco = typeof window.getGenreTrackInstrument === 'function' ? window.getGenreTrackInstrument(genero, 'pad') : null;
    const tesitura = window.FichasDeInstrumento && typeof window.FichasDeInstrumento.tesituraDe === 'function' && banco
      ? window.FichasDeInstrumento.tesituraDe(banco) : null;
    const suelo = tesitura && Number.isFinite(tesitura.grave ?? tesitura.min) ? (tesitura.grave ?? tesitura.min) : 60;   // la ficha dice `grave` (2026-11-07: leía `min` y caía siempre en 60)
    const raiz = claseDeRaiz + 12 * Math.ceil((suelo - claseDeRaiz) / 12);
    return [raiz, raiz + tercera, raiz + 7];
  }

  // El acorde del compás del colchón = alturas de las notas que suenan en él (hasta 4, las más
  // graves); en el chop, el acorde de banda del compás (ver acordeDelChop).
  function acordeDelCompasDelColchon(midiClip, clip, bar, spb, modo, genero) {
    // EL CHOP ES EL ACORDE DEL COMPÁS (2026-09-24). El pad de origen de country no toca acordes:
    // toca una línea de la escala, y apilar sus alturas daba racimos (Re-Mi-Sol-La sobre La mayor,
    // 31 de 54 compases fuera del acorde de la guitarra). El chop se construye con la raíz que el
    // compositor de banda da a ESE compás y la tríada diatónica mayor —I, IV, V mayores; ii, iii,
    // vi menores—, que es como se toca el country (el V de mixolidio se toca mayor). Y así tampoco
    // para en los compases que el patrón de origen deja vacíos: la mandolina no descansa.
    if (modo === 'chop') {
      const acordeDeBanda = acordeDelChop(genero, Math.round(Number(clip.startBar) || 0) + bar);
      if (acordeDeBanda) return acordeDeBanda;
    }
    const ini = bar * spb; const fin = ini + spb;
    const alturas = new Set();
    for (const n of midiClip.notes) {
      const s = Number(n.startStep) || 0; const e = s + Math.max(1, Number(n.durationSteps) || 1);
      if (s < fin && e > ini && Number.isFinite(Number(n.pitch))) alturas.add(Math.round(Number(n.pitch)));
    }
    return alturas.size ? Array.from(alturas).sort((a, b) => a - b).slice(0, 4) : null;
  }

  function ritmizarClip(clip) {
    // Tras el corte de la canción que se parte en dos (2026-12-22) el colchón es una nota tendida: troceado a contratiempo
    // devolvía a la segunda parte el pulso del club que acaba de pararse.
    if (window.CancionPartida?.enLaSegundaParte(Math.round(Number(clip && clip.startBar) || 0))) return false;
    if ((window.COLCHON_POR_EXCEPCION === false) || !clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!PISTAS_DE_COLCHON.test(pista)) return;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (esPistaDeLaBaseExenta(genero, pista)) return;
    // LA FASE DEL CLIP, NO LA QUE SUENA (2026-09-23): los clips se escriben por adelantado, y con la
    // fase del compás que está sonando un clip del groove escrito durante el break salía `tenido`, y
    // uno del drop escrito en el build, sin su gate. Espiado en acid: de seis clips del build, ninguno
    // con su modo. La fase de destino es función pura del compás (getAutoComposerPhaseAtBar).
    const faseDelClip = (typeof window.getAutoComposerPhaseAtBar === 'function' && Number.isFinite(Number(clip.startBar)))
      ? window.getAutoComposerPhaseAtBar(Math.round(Number(clip.startBar)))?.key : null;
    const faseMacro = String(faseDelClip || (window.state || {}).autoComposerMacroPhase || 'groove');
    const modo = modoDe(genero, faseMacro, pista);
    // EL SWELL DEL CLUB ES UN ACORDE TENIDO (2026-09-23): en los géneros de PAD_POR_GENERO el pad que
    // se abre en el groove lo escribía su generador como acordes PICADOS (acid: mediana de un cuarto de
    // compás, en darkpad) — el mismo pulso de acordes que en techno ya se oyó "a acordeón". Aire es
    // otra cosa: el acorde del tramo, entero, dos compases, suave.
    const swellTenido = modo === 'swell' && pista === 'pad' && true
      && Boolean(padPorGenero(genero));
    const patron = swellTenido ? { swell: true } : (modo === 'stab' ? stabDeLaCancion() : (modo && PATRONES[modo]));
    if (!patron) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    if (midiClip.__songThemeProtegido) return;
    const traza = clip.__compositionTrace || {};
    if (/ColchonRitmico/.test(String(traza.generator || ''))) return;
    const spb = window.STEPS || 16;
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    if (patron.swell) {
      const tenidas = [];
      for (let bar = 0; bar < compases; bar += 2) {
        const ini = bar * spb; const fin = Math.min(compases, bar + 2) * spb;
        const alturas = new Set();
        for (const n of midiClip.notes) {
          const s = Number(n.startStep) || 0; const e = s + Math.max(1, Number(n.durationSteps) || 1);
          if (s < fin && e > ini && Number.isFinite(Number(n.pitch))) alturas.add(Math.round(Number(n.pitch)));
        }
        for (const alt of Array.from(alturas).sort((a, b) => a - b).slice(0, 4)) {
          tenidas.push(typeof window.createMidiNote === 'function'
            ? window.createMidiNote(alt, ini, fin - ini, 58)
            : { pitch: alt, startStep: ini, durationSteps: fin - ini, velocity: 58, selected: false });
        }
      }
      if (tenidas.length < 2) return;
      midiClip.notes = tenidas;
      midiClip.length = Math.max(Number(midiClip.length) || 0, compases * spb);   // o la normalización las recorta al bucle viejo
      midiClip.modifiedAt = Date.now();
      clip.__compositionTrace = Object.assign({}, traza, { generator: 'ColchonRitmico:swell(' + String(traza.generator || '?') + ')' });
      contadores.clipsRitmizados += 1;
      contadores.porModo.swell = (contadores.porModo.swell || 0) + 1;
      return;
    }
    const nuevas = [];
    for (let bar = 0; bar < compases; bar += 1) {
      const ini = bar * spb;
      const acorde = acordeDelCompasDelColchon(midiClip, clip, bar, spb, modo, genero);
      if (!acorde) continue;
      for (let paso = 0; paso < spb; paso += 1) {
        const peso = patron.pasos[paso % 16];
        if (!peso) continue;
        const vel = Math.round(70 + 40 * peso);
        for (const alt of acorde) {
          nuevas.push(typeof window.createMidiNote === 'function'
            ? window.createMidiNote(alt, ini + paso, patron.dur, vel)
            : { pitch: alt, startStep: ini + paso, durationSteps: patron.dur, velocity: vel, selected: false });
        }
      }
    }
    if (nuevas.length < 2) return;
    midiClip.notes = nuevas;
    // El colchón que bombea también da su última vuelta en la cara que nombra `pad` (ultima-vuelta-del-acompanamiento.js):
    // no pasa por SeccionQueVuelve, así que el pulso del último pico era el del primero (12-25, techno: 40 compases).
    window.SeccionQueVuelve?.ultimaVuelta?.aplicar?.(midiClip.notes, clip, pista);
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
    clip.__compositionTrace = Object.assign({}, traza, { generator: 'ColchonRitmico:' + modo + '(' + String(traza.generator || '?') + ')' });
    contadores.clipsRitmizados += 1;
    contadores.porModo[modo] = (contadores.porModo[modo] || 0) + 1;
  }

  function stats() {
    return Object.assign({ activo: window.COLCHON_POR_EXCEPCION !== false }, contadores);
  }

  /**
   * ¿Esta pista NO suena NUNCA en este género? (2026-09-09) Cierto cuando la política de su
   * familia no le da modo en ninguna fase: `groove` (blues, funk, soul, ska, reggae, gospel,
   * rnb, country, afrobeats), `rock` y `jazz` tienen `pad: {}` — un blues no lleva colchón, y
   * eso es una decisión tomada, no un olvido.
   *
   * Lo pregunta el compositor para no escribir lo que este módulo va a callar igual: medido en
   * vivo con el panel, el pad del blues traía 182 notas con el fader a 0 ("componen y NO se
   * oyen"). No es solo trabajo tirado: una pista que compone y no suena cuenta como voz para
   * quien reparte densidad y presupuesto de capas, así que el arreglo se cree más lleno de lo
   * que se oye — el mismo "5,9 pistas contando un fader 0" de la ficha de fusión.
   */
  function nuncaSuena(pista, genero) {
    if (window.COLCHON_POR_EXCEPCION === false) return false;
    if (esSolistaDelGenero(genero, pista)) return false;
    const familia = familiaDe(genero);
    if (!familia) return false;
    const politica = POLITICA[familia];
    if (!politica) return false;
    // synth_pad se gobierna con la regla de `pad` (igual que en modoDe): buscarlo por su nombre daba
    // `undefined` → "sí suena" → la familia rock escribía 60-70 compases de synth_pad para nada.
    const clavePolitica = /^synth_pad$/.test(String(pista || '').toLowerCase()) ? 'pad' : String(pista || '').toLowerCase();
    const porFase = politica[clavePolitica];
    return Boolean(porFase) && Object.keys(porFase).length === 0;
  }

  // El tope de la política se aplica cuando alguien escribe el fader; donde nadie lo escribe (el pad de pop, que su
  // estructura no nombra) mandaba el nivel de la siembra. En la familia que lo pide (`topeDesdeLaEntrada`, el porqué en
  // POLITICA.pop) se repasa una vez por compás. Solo baja al tope: ni abre ni calla, ni toca lo que lleva el usuario.
  function ponerElTopeSinEsperar(genero, seccion) {
    if (!(POLITICA[familiaDe(genero)] || {}).topeDesdeLaEntrada || typeof window.setChannelVolume !== 'function') return;
    const canal = ((window.state || {}).channels || {}).pad;
    const nivel = Number(canal && canal.volume);
    if (!(nivel > 0.011) || canal.muted || window.isChannelVolumeUserHeld?.('pad')) return;
    const permitido = Number(acotar(genero, seccion, 'pad', nivel));
    if (permitido > 0 && permitido < nivel - 0.01) window.setChannelVolume('pad', permitido, { smoothSec: 0.3 });
  }

  // EL COLCHÓN VUELVE EN SU SECCIÓN (2026-10-17, PLAN-DIEZ F6: «el pad de pop compone y no suena»). La política
  // calla en el sumidero, cuando alguien escribe el fader, pero nadie reabre: en pop el pad no lo gobierna la
  // estructura (no lo nombra), así que su nivel era el de la ÚLTIMA escritura. Medido en directo (balada): el
  // momento desnudo lo devuelve a 0,5 al salir del puente, eso cae en el verso, aquí → 0, y el estribillo final
  // —donde la política lo deja sonar— se quedaba con el pad a 0 los 16 compases (2 de 3 canciones). Al cambiar de
  // sección, lo callado vuelve si la política lo deja sonar en ella; nunca contra un silencio sellado por otro
  // (la orquestación, el momento desnudo) ni contra el usuario. Solo abre: no cierra lo que hoy suena.
  // Knob: window.COLCHON_VUELVE_EN_SU_SECCION = false.
  function devolverEnSuSeccion() {
    if (window.COLCHON_VUELVE_EN_SU_SECCION === false || window.COLCHON_POR_EXCEPCION === false) return 0;
    const st = window.state || {};
    const seccion = String(st.autoComposerBandSection || st.autoComposerMacroPhase || 'groove');
    const genero = String(st.autoComposerGenre || '');
    ponerElTopeSinEsperar(genero, seccion);
    if (seccion === seccionVista) return 0;
    seccionVista = seccion;
    let devueltos = 0;
    for (const [pista, guardado] of calladosPorLaPolitica) {
      if (guardado.genero !== genero) { calladosPorLaPolitica.delete(pista); continue; }
      if (modoDe(genero, seccion, pista) === 'callada') continue;
      calladosPorLaPolitica.delete(pista);
      const canal = (st.channels || {})[pista];
      if (!canal || canal.muted || canal.__silencioIntencional || Number(canal.volume) > 0.011) continue;
      if (typeof window.isChannelVolumeUserHeld === 'function' && window.isChannelVolumeUserHeld(pista)) continue;
      if (typeof window.setChannelVolume !== 'function') continue;
      window.setChannelVolume(pista, guardado.nivel, { smoothSec: 0.3 });
      contadores.devueltos += 1;
      devueltos += 1;
    }
    return devueltos;
  }

  window.ColchonPorExcepcion = {
    esSolistaDelGenero, acotar, devolverEnSuSeccion, ritmizarClip, modoDe, familiaDe, fase, stats, nuncaSuena, POLITICA };
})();
