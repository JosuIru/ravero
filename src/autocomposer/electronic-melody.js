/**
 * ElectronicMelodyGenerator — melodía procedural para géneros ELECTRÓNICOS.
 *
 * El n-gram producía líneas que VAGAN y se repiten sin forma ([60,60,60,60,67]...):
 * "no hay evolución, frases completas/complejas, continuidad, coherencia" (lo que sí
 * tienen jazz y arabic gracias a sus generadores procedurales). Este aplica la MISMA
 * idea a la electrónica: un MOTIVO/riff corto que se ENUNCIA y se DESARROLLA (secuencia,
 * transposición, salto de octava, arpegio) a lo largo de la frase, con CONTINUIDAD entre
 * compases y un ARCO que sube hacia el clímax/drop (development). Es el "riff que engancha
 * y evoluciona" del techno/trance/dubstep, no notas al azar.
 *
 * Interfaz idéntica a los demás generadores (generateRhythmicPhrase / generatePhrase /
 * toMidi). Opt-out: window.ELECTRONIC_MELODY_ENABLED = false. Géneros:
 * window.ELECTRONIC_MELODY_GENRES.
 */
(function () {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 26 tiradas de este archivo eligen QUÉ nota y QUÉ figura;
  // con Math.random la canción del enlace ?n= no se repetía. Cada frase toma el dado de su compás
  // (Semillas.dadoDelCompas). Knob: AZAR_SEMBRADO = false → Math.random como antes.
  let azarDelCompas = Math.random;

  const DEGREE_SEMITONES = {
    '1': 0, 'b2': 1, '2': 2, 'b3': 3, '3': 4, '4': 5, 'b5': 6, '5': 7, 'b6': 8, '6': 9, 'b7': 10, '7': 11, '#4': 6,
  };

  // Familias por carácter: escala (grados), notas de reposo, arpegio del "acorde", y feel
  // rítmico. La mayoría de la electrónica es modal menor (oscura/hipnótica); trance/house
  // tiran a mayor (luminoso); psy/acid a frigio (tensión); urban a pentatónica menor.
  const ELECTRONIC_MELODIC_FAMILIES = {
    darkMinor:   { escala: ['1', '2', 'b3', '4', '5', 'b6', 'b7'], reposo: ['1', '5', 'b3'], arpeggio: ['1', 'b3', '5', 'b7'], feel: 'driving' },
    upliftMajor: { escala: ['1', '2', '3', '4', '5', '6', '7'],   reposo: ['1', '5', '3'],  arpeggio: ['1', '3', '5', '7'],  feel: 'arp' },
    phrygian:    { escala: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'], reposo: ['1', '5', 'b2'], arpeggio: ['1', 'b3', '5', 'b7'], feel: 'fast' },
    // Frigio de MARTILLO (industrial): la b2 del EBM pero con feel driving — corcheas
    // machacadas que el pase anti-kick encaja con la máquina (el 'fast' del psy corre
    // a semicorcheas y pierde ese encaje). El reposo incluye la b2: el martillo no
    // resuelve, insiste.
    industrialHammer: { escala: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'], reposo: ['1', 'b2', '5'], arpeggio: ['1', 'b2', '5', 'b7'], feel: 'driving' },
    urbanPent:   { escala: ['1', 'b3', '4', '5', 'b7'],            reposo: ['1', '5', 'b7'], arpeggio: ['1', 'b3', '5'],     feel: 'sparse' },
    // Dórico GROOVY (menor con 6ª NATURAL): el color de deep/tech house, distinto del
    // mayor luminoso del trance y del menor oscuro del techno.
    dorian:      { escala: ['1', '2', 'b3', '4', '5', '6', 'b7'], reposo: ['1', '5', '6'],  arpeggio: ['1', 'b3', '5', '6'], feel: 'arp' },
    // Pentatónica MAYOR brillante: el sonido real del afrobeats (antes en pentatónica
    // MENOR/urbanPent, que lo oscurecía indebidamente).
    brightPent:  { escala: ['1', '2', '3', '5', '6'],             reposo: ['1', '5', '3'],  arpeggio: ['1', '3', '5', '6'], feel: 'sparse' },
  };

  // Género → familia.
  const MELODIC_FAMILY_BY_GENRE = {
    techno: 'darkMinor', hardtechno: 'darkMinor', minimal: 'darkMinor',
    // industrial → FRIGIO DE MARTILLO (2026-08-07, oído: "más industrial, más dark,
    // oscura y brutal"): la b2 pegada a la tónica es LA nota del EBM — y el feel sigue
    // siendo driving para que el pase anti-kick lo encaje con la máquina (la 1ª versión
    // lo mandó a 'phrygian' del psy = feel fast → 53% de ataques pisando el kick).
    industrial: 'industrialHammer',
    dark: 'darkMinor', gabber: 'darkMinor', hardcore: 'darkMinor', dubstep: 'darkMinor',
    drumandbass: 'darkMinor', breakbeat: 'darkMinor', drill: 'darkMinor',
    trance: 'upliftMajor', house: 'upliftMajor', synthwave: 'upliftMajor', edm: 'upliftMajor',
    // deep/tech house: dórico groovy (no el mismo mayor que el trance).
    deephouse: 'dorian', techhouse: 'dorian',
    // FUSIÓN (2026-08-28, informe de excelencia: melodía 24/100). Sin fila caía a
    // 'darkMinor', la misma que techno y gabber — y fusión es electro-FUNK: el dórico es
    // la lengua del clavinet y del groove, el modo con la 6ª mayor que hace que una línea
    // menor baile en vez de amenazar. Sus caras duras ya declaran progresión `minor`
    // aparte, así que oscurecen por su cuenta cuando toca; lo que faltaba era el suelo
    // groovy del resto del género.
    fusion: 'dorian',
    psytrance: 'phrygian', goa: 'phrygian', acid: 'phrygian',
    trap: 'urbanPent', hiphop: 'urbanPent', reggaeton: 'urbanPent',
    afrobeats: 'brightPent',   // afro es brillante/mayor, no menor
    // Salsa/latin: el montuno es arpegiado sobre acordes mayores → familia upliftMajor
    // (arpegios + escala mayor). Les da frase melódica desarrollada (antes n-gram que vagaba).
    salsa: 'upliftMajor', latin: 'upliftMajor',
    // World: dórico/modal con desarrollo de motivo (antes n-gram pobre).
    world: 'darkMinor',
    palimpsesto: 'dorian',   // su lengua materna (los intervals del perfil ya lo dicen)
  };

  function getFamily(genreKey) {
    return ELECTRONIC_MELODIC_FAMILIES[MELODIC_FAMILY_BY_GENRE[String(genreKey || '').toLowerCase()] || 'darkMinor'];
  }

  // ── CARÁCTER POR GÉNERO (2026-08-05, oído: "el lead suena igual en todo el género y
  // parecido en muchos géneros distintos") ────────────────────────────────────────────
  // La familia (escala + feel) resolvía el COLOR pero no la LETRA: medido, ONCE de los
  // 19 electrónicos puros compartían familia `darkMinor` Y feel `driving` — techno,
  // hardtechno, minimal, industrial, dark, gabber, hardcore, dubstep, dnb, breakbeat y
  // drill escribían con exactamente el mismo código y los mismos parámetros (coseno de
  // intervalos entre géneros distintos hasta 0,96; techno se parecía más a chillout que
  // a industrial). El sistema estaba bien hecho y mal poblado.
  //
  // Esto es lo que de verdad distingue una línea de otra dentro del mismo color:
  //   densidad  notas por compás (minimal susurra, dnb corre)
  //   celda     nº de pasos del motivo (2 = ostinato tozudo, 5 = frase que respira)
  //   salto     amplitud del contorno (0,5 conjunto y reptante · 1,6 arpegiado y amplio)
  //   repite    prob. de mantener la nota (el ostinato hipnótico, la insistencia del stab)
  //   hueco     prob. de dejar silencio en el compás (dubstep deja sitio al bajo)
  //   arp       sesgo sobre la probabilidad de compás arpegiado
  // Género sin entrada = valores neutros (comportamiento anterior). Los valores salen del
  // idioma de cada estilo, no de un sorteo.
  const CARACTER_POR_GENERO = {
    // — La familia oscura, que era toda igual —
    techno:      { densidad: 5,  celda: 3, salto: 0.8, repite: 0.34, hueco: 0.28, arp: -0.06 }, // hueco 0.06→0.28: ahora es ANTI-KICK (ver generarRitmo) — el stab vive en el contratiempo
    minimal:     { densidad: 3,  celda: 2, salto: 0.5, repite: 0.52, hueco: 0.22, arp: -0.10 }, // dos notas y aire: el idioma es la ausencia
    hardtechno:  { densidad: 6,  celda: 3, salto: 0.7, repite: 0.40, hueco: 0.02, arp: -0.10 }, // motor implacable
    industrial:  { densidad: 4,  celda: 3, salto: 0.8, repite: 0.42, hueco: 0.26, arp: -0.08 }, // martillo frigio: repite e insiste, salto corto, y el hueco anti-kick lo encaja con la máquina
    dark:        { densidad: 4,  celda: 4, salto: 0.9, repite: 0.26, hueco: 0.16, arp: 0.02 },  // más melódico, atmósfera
    gabber:      { densidad: 3,  celda: 2, salto: 1.3, repite: 0.30, hueco: 0.10, arp: -0.08 }, // el hoover: pocas notas, largas y amplias
    hardcore:    { densidad: 4,  celda: 3, salto: 1.2, repite: 0.24, hueco: 0.08, arp: 0.00 },
    dubstep:     { densidad: 2,  celda: 2, salto: 1.0, repite: 0.38, hueco: 0.34, arp: -0.10 }, // el hueco ES el género: el bajo habla
    drumandbass: { densidad: 7,  celda: 4, salto: 1.0, repite: 0.16, hueco: 0.06, arp: 0.06 },  // corre
    breakbeat:   { densidad: 6,  celda: 4, salto: 1.1, repite: 0.18, hueco: 0.10, arp: 0.04 },
    drill:       { densidad: 4,  celda: 4, salto: 1.0, repite: 0.48, hueco: 0.24, arp: -0.06 }, // 09-08: la ficha daba ámbito 6 y entropía 1,4 (un murmullo). Dior/808Melo: UN motivo oscuro de 4 notas que VUELVE todo el hook; antes 3/3/1,4/0,20
    jungle:      { densidad: 5,  celda: 4, salto: 1.2, repite: 0.14, hueco: 0.14, arp: 0.08 },
    // — Las luminosas —
    // TRANCE (2026-09-07 noche, oído: "le falta fluidez a las melodías, son todo como olas"): con
    // amplitud 1,5, hueco 0,04 y repite 0,10 el motivo era un paseo aleatorio arriba y abajo sin
    // respirar ni volver — olas. La topline de trance es CANTABLE: por grados con un salto, el
    // motivo VUELVE (eso es lo memorable) y respira al final de la frase. Antes: 5/5/1,5/0,10/0,04.
    // TRANCE CANTA POR GRADOS (2026-11-16, «mira lo del generador»). Medido en Node con el generador sembrado (6 canciones ×
    // 96 compases): 55 % de los movimientos eran terceras, cuando las seis referencias de trance separadas con demucs y
    // leídas con pYIN dan 11-19 % en cinco de ellas (la sexta, un tema de arpegio, 56 %). Venían de dos sitios: los
    // compases de ARPEGIO (28-48 % de los compases con arp +0,10; sin ninguno, 39 % de terceras) y los pasos de DOS
    // grados de la onda (un tercio de sus pasos). arp −0,14 deja el arpegio en el 4-24 % de los compases (lo pide el
    // desarrollo, hacia el clímax), y `pasoDeDosGrados` 0,12 hace la onda reptante.
    trance:      { densidad: 4,  celda: 4, salto: 0.9, repite: 0.32, hueco: 0.16, arp: -0.14, pasoDeDosGrados: 0.12 },  // topline cantable que vuelve y respira
    edm:         { densidad: 4,  celda: 4, salto: 1.4, repite: 0.12, hueco: 0.08, arp: 0.10 },
    // HOUSE (2026-09-23, oído del usuario en vivo: "las melodías de house son como rudimentarias").
    // Su celda eran TRES notas: con eso el motivo no llega a frase, se queda en figurita — medido en
    // una canción, el lead alternaba dos celdas (3 notas y 2) durante 56 compases con 168 de sus 216
    // notas de la misma duración. Se le da la receta que el usuario ya validó en trance ("topline
    // cantable que vuelve y respira"), adaptada: el hook de house es de voz o de piano, así que celda
    // más larga, que VUELVA más (es lo memorable) y que respire al final de la frase.
    // Antes: celda 3 · repite 0,22 · hueco 0,12 · salto 1,1.
    house:       { densidad: 4,  celda: 5, salto: 1.0, repite: 0.34, hueco: 0.18, arp: 0.10, cola: 0.5 },   // cola alta: su hook es de voz/piano
    synthwave:   { densidad: 4,  celda: 5, salto: 1.2, repite: 0.14, hueco: 0.10, arp: 0.06 },  // melodía de película
    deephouse:   { densidad: 3,  celda: 3, salto: 0.9, repite: 0.28, hueco: 0.20, arp: 0.08 },  // acordes jazzy, sin prisa
    techhouse:   { densidad: 5,  celda: 2, salto: 0.7, repite: 0.40, hueco: 0.10, arp: 0.02 },  // stab insistente
    // — Las tensas —
    psytrance:   { densidad: 8,  celda: 3, salto: 0.6, repite: 0.30, hueco: 0.02, arp: 0.04 },  // 16avos hipnóticos
    goa:         { densidad: 7,  celda: 4, salto: 0.8, repite: 0.22, hueco: 0.04, arp: 0.10 },  // más melódico que el psy
    acid:        { densidad: 8,  celda: 3, salto: 0.7, repite: 0.26, hueco: 0.02, arp: 0.00 },  // la 303 no descansa
    // — Urbanas —
    trap:        { densidad: 2,  celda: 2, salto: 1.2, repite: 0.34, hueco: 0.34, arp: -0.06 },
    // palimpsesto: escritura sobre escritura — frases CORTAS que se repiten (la cita),
    // con HUECOS grandes (las palabras raspadas) y saltos contenidos (caligrafía, no
    // virtuosismo). El hueco es el rasgo: un tercio del texto está borrado.
    palimpsesto: { densidad: 3,  celda: 4, salto: 0.7, repite: 0.44, hueco: 0.32, arp: -0.08 },
    hiphop:      { densidad: 3,  celda: 3, salto: 1.0, repite: 0.24, hueco: 0.24, arp: 0.00 },
    reggaeton:   { densidad: 3,  celda: 3, salto: 1.1, repite: 0.26, hueco: 0.20, arp: 0.00 },
    afrobeats:   { densidad: 4,  celda: 4, salto: 1.2, repite: 0.16, hueco: 0.16, arp: 0.06 },
    // fusion: el RIFF de big beat — célula corta que insiste (la del rave), con hueco para que
    // respire la banda; las caras lo empujan (rave-melodico sube arp, art baja densidad).
    // fusion (2026-08-29): salto 1.0→0.78 y hueco 0.08→0.13. Medido con
    // SessionLedger.comoCanta a lo largo de la tarde: 15-16 % de grado conjunto contra
    // 42-45 % de terceras ("ARPEGIA") y ocupación del 92-93 % ("SIN RESPIRAR"). El salto
    // neutro hacía que la línea se moviera por el acorde en vez de andar, que es lo que
    // el usuario oía como "ortopédica".
    //   El hueco sube solo hasta 0,13, no vuelve al 0,18 de antes del 08-27: aquel valor
    // dio "notas sueltas" y el diagnóstico era correcto. Lo que ha cambiado desde entonces
    // es que el aire de FRASE ya llega a esta ruta (el pase de fraseo a la salida del
    // refresh, hoy), así que el hueco de aquí no tiene que hacer todo el trabajo: pone la
    // separación entre notas y la respiración pone el final de frase. Dos cosas distintas
    // que antes competían por el mismo número.
    fusion:      { densidad: 5,  celda: 3, salto: 0.78, repite: 0.30, hueco: 0.13, arp: 0.06 },
  };
  const CARACTER_NEUTRO = { densidad: 4, celda: 4, salto: 1, repite: 0.2, hueco: 0.12, arp: 0 };
  // ── CARÁCTER POR RECETA (2026-08-23, oído: "todas las canciones del género son del
  // mismo estilo, melodías un poco fallback") ─────────────────────────────────────────
  // El carácter de arriba distingue GÉNEROS entre sí, pero era UNA tupla fija por género:
  // dentro del mismo género todas las canciones escribían con la misma pluma (misma
  // densidad, misma célula, mismo hueco) aunque la receta cambiara tónica/timbre/BPM —
  // y el oído agrupa por gesto melódico antes que por tonalidad. Aquí la CARA de la
  // receta activa empuja el carácter con movimientos DISCRETOS y grandes (la deriva
  // continua del ±6 % del synth-character ya se midió y no se oye): la cara hipnótica
  // susurra y repite, la de peak corre sin hueco, la melódica abre célula y salto.
  // Determinista por canción (la receta ya lo es). Una receta puede fijar el carácter
  // EXPLÍCITO con un campo `melody: {densidad, celda, ...}` (eje curable a futuro);
  // sin él, se deriva del nombre/cara — mismo patrón que recipeSpaceShape.
  function clampCaracter(caracter) {
    caracter.densidad = Math.max(1, Math.min(9, caracter.densidad));
    caracter.celda = Math.max(2, Math.min(6, caracter.celda));
    caracter.salto = Math.max(0.4, Math.min(1.8, caracter.salto));
    caracter.repite = Math.max(0, Math.min(0.6, caracter.repite));
    caracter.hueco = Math.max(0, Math.min(0.45, caracter.hueco));
    caracter.arp = Math.max(-0.15, Math.min(0.25, caracter.arp));
    return caracter;
  }
  function aplicarCaracterDeReceta(base) {
    let receta = null;
    try {
      receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    } catch (e) { receta = null; }
    if (!receta) return base;
    const caracter = Object.assign({}, base);
    // Campo explícito de la receta: manda tal cual (solo pisa los ejes que declare).
    if (receta.melody && typeof receta.melody === 'object') {
      return clampCaracter(Object.assign(caracter, receta.melody));
    }
    // IDIOMA DE LA CARA (2026-09-09, "cada cara debería tener peculiaridades de composición"):
    // los cubos de abajo se eligen por PALABRAS del nombre, así que una cara cuyo nombre no casa
    // con ninguna componía igual que las demás de su género. La INTENCIÓN, que 260 caras declaran,
    // da el idioma cuando el nombre no dice nada. Los cubos por nombre siguen mandando (son más
    // específicos). Ver src/autocomposer/idioma-de-la-cara.js.
    const porIntencion = (window.IdiomaDeLaCara && typeof window.IdiomaDeLaCara.aplicarACaracter === 'function')
      ? window.IdiomaDeLaCara.aplicarACaracter(caracter) : caracter;
    Object.assign(caracter, porIntencion);
    const etiqueta = (String(receta.name || '') + ' ' + String(receta.subgenre || '')).toLowerCase();
    let tocado = porIntencion !== caracter;
    // Íntima/hipnótica: pocas notas insistentes con aire — el idioma del susurro.
    if (/hipnot|minimal|micro|click|deep|dub|halftime|liquid|lounge|noir|ballad|balada-que-crece|night|dream|ambient|abismo|nocturno|intim/.test(etiqueta)) { // +intim (caza gemelas 08-28: se interpretaba y timbraba recogida pero se escribía densa)
      caracter.densidad -= 2; caracter.celda -= 1; caracter.repite += 0.14;
      caracter.hueco += 0.10; caracter.salto *= 0.75; tocado = true;
    }
    // Empujada/peak: densa y sin hueco — el motor no respira.
    // …salvo la cara ÉPICA (2026-10-11, revisión de electrónicos): el nombre la colaba aquí (gabber rave/early-rave,
    // fusión rave-melódico, house peak) y le subía la densidad a lo que debía cantar. Knob: EPICA_SIN_EMPUJE = false.
    const epicaNoEmpuja = window.EPICA_SIN_EMPUJE !== false && receta.intencion === 'epica';
    if (!epicaNoEmpuja && /peak|martillo|rave|schranz|neuro|fullon|uptempo|push|warehouse|bounce|jump|arcade|roller|rodante|driving/.test(etiqueta)) {
      caracter.densidad += 2; caracter.hueco -= 0.08; caracter.repite += 0.06; tocado = true;
    }
    // Melódica/épica: célula larga, salto amplio, sesgo arpegiado — la frase que canta.
    if (/anthem|uplift|epic|melod|festival|vocal|soulful|twilight|retro|future|outrun|forest/.test(etiqueta)) {
      caracter.celda += 1; caracter.salto *= 1.25; caracter.arp += 0.08;
      caracter.repite -= 0.08; tocado = true;
    }
    return tocado ? clampCaracter(caracter) : base;
  }
  function getCaracter(genreKey) {
    const base = CARACTER_POR_GENERO[String(genreKey || '').toLowerCase()] || CARACTER_NEUTRO;
    // Guau guau: psytrance 8, goa 7, acid 8 y trance 4 notas por compás bajan a 3 → la duración media pasa de
    // 1,6 pasos a 4-5 sin tocar generarRitmo.
    // …SALVO GOA, QUE VUELVE A CORRER (2026-12-11, «los ritmos y melodías no parecen goa»): con 3 notas por compás, full-on y
    // melodic dejaban el 37-41 % de las semicorcheas con nota; en 14 grabaciones de goa, el 82-100 %. Tope 6 (su base es 7).
    const topeDelGuau = String(genreKey || '').toLowerCase() === 'goa' ? 6 : 3;
    const conGuau = clubQuiereGuauGuau() ? { ...base, densidad: Math.min(topeDelGuau, base.densidad), hueco: Math.max(base.hueco, 0.12) } : base;
    return aplicarCaracterDeReceta(conGuau);
  }
  // GUAU GUAU, NO PUY PUY (2026-10-21, el usuario oyendo goa y acid: «muy puy puy puy, tiene que ser más guau guau»:
  // notas cortas y picadas, muchas, con el filtro cerrado → notas LARGAS con el filtro abriéndose y resonando, menos).
  // Medido en goa forest: lead 268 notas, 160 de UN paso; arp 125, todas de un paso. Knob: window.CLUB_GUAU_GUAU = false.
  function clubQuiereGuauGuau() {
    if (window.CLUB_GUAU_GUAU === false) return false;
    const generoVivo = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    return /^(goa|psytrance|acid|trance)$/.test(generoVivo);
  }

  // Estado del MOTIVO (module-level → continuidad entre compases/clips). El motivo es una
  // secuencia de PASOS en la escala (deltas de índice) que se reutiliza y desarrolla.
  // ESTADO DE MOTIVO POR PISTA (2026-08-05, oído: "parece que uno dice una cosa y otro
  // otra, y que empiezan algo pero de repente lo llevan a otro sitio"). Era UN objeto de
  // módulo compartido por todas las voces: cuando el pad pedía frase avanzaba el contador
  // del lead, le renovaba el motivo a destiempo y le robaba el índice de altura. Medido:
  // 0 de 6-9 clips consecutivos del lead compartían material en techno/minimal/jungle/
  // ambient/lofi/chillout/ingravidez — el discurso se cortaba solo.
  // Ahora cada pista lleva su frase… pero NO su tema: el material nuevo se toma del
  // MOTIVO DE LA CANCIÓN (el que sembró la primera voz) variándolo, así las voces hablan
  // de lo mismo sin pisarse el desarrollo.
  // ¿Este género vive del riff que LOOPEA? Fuente ÚNICA de la lista (antes había tres
  // copias del regex: aquí, refresh-managed-clip-midi y symbolic-composer — y una lista
  // que se edita en un sitio y no en otro es el bug de mañana).
  function esGeneroRiffHipnotico(genreKey) {
    if (/^(techno|minimal|hardtechno|gabber|hardcore|darkpsy|dark|industrial)$/.test(String(genreKey || '').toLowerCase())) return true;
    // FUSIÓN CON LEAD DE RIFF (2026-08-27, oído: "el acid suena muy suelto sin llegar a
    // ser melodía"): la 303 y el riff de big beat viven del LOOP — sin esta maquinaria la
    // línea se reescribía cada compás y serpenteaba sin fijarse. Solo los leads de riff
    // (acid/distorted/industrial-stab); supersaw/pluck y las voces reales siguen
    // componiendo melodía en vez de loopear.
    if (String(genreKey || '').toLowerCase() === 'fusion' && typeof window.getActiveSongRecipe === 'function') {
      try {
        // + fm-golpe-oscuro / hoover / wt-metal (2026-09-17, carácter por cara): golpe metálico del hard techno,
        // hoover de jungle y metal del dark techno son riffs que viven del loop, igual que la 303.
        return /^(acid|distorted|industrial-stab|fm-golpe-oscuro|hoover|wt-metal)$/.test(String(window.getActiveSongRecipe()?.lead || ''));
      } catch (e) { return false; }
    }
    return false;
  }
  const motifPorPista = new Map();
  const temaDeCancion = { genre: '', cancion: -1, pasos: null };
  const motifStateGlobal = { pasos: null, escalaLen: 0, barInPhrase: 0, phraseLength: 0, lastIndex: 2, genre: '' };
  function estadoDeMotivo(genreKey, pistaKey) {
    const clave = String(genreKey || '') + '|' + String(pistaKey || 'lead');
    let st = motifPorPista.get(clave);
    if (!st) {
      st = { pasos: null, escalaLen: 0, barInPhrase: 0, phraseLength: 0, lastIndex: 2, genre: '' };
      motifPorPista.set(clave, st);
      if (motifPorPista.size > 64) motifPorPista.delete(motifPorPista.keys().next().value);
    }
    return st;
  }
  // LA FRASE SE CUENTA POR COMPASES, NO POR LLAMADAS (2026-11-18, «trance saltarín»). Espiado en el arnés: cada clip de dos
  // compases se compone DOS veces seguidas y el render adelantado vuelve a pedir compases ya pasados (16, 17, 16, 17 … 32, 33,
  // 16, 17). Cada llamada avanzaba el estado del motivo, así que la frase que sonaba era la continuación de su propio borrador:
  // cierres a destiempo, compases de una nota y saltos donde el motivo había escrito un grado. Con una foto del estado al
  // empezar cada compás, volver a pedir el compás X parte del mismo sitio — y, con el dado sembrado por compás, da la misma frase.
  // EXTENDIDO A techhouse, drumandbass y jungle (2026-11-21, tanda nocturna 11-19, 12 canciones × base/ext por género con
  // el generador forzado): jungle gana 8/1 (paso 43→46, repetidas 19→16, reposo 75→81), techhouse paso 35→40, cumbre
  // 51→62, reposo 64→71; drumandbass 5/2. Fuera a propósito: house, synthwave, edm y breakbeat EMPEORAN; trap, drill y
  // dubstep no cambian; deephouse sin lead legible. Los hipnóticos (techno, minimal…) loopean el riff con el clip adrede.
  const GENEROS_QUE_RECUERDAN_EL_COMPAS = /^(trance|techhouse|drumandbass|jungle)$/;
  const FOTOS_DE_COMPAS_POR_VOZ = 512;
  function volverAlEstadoDelCompas(motifState, genreKey, compasAbsoluto) {
    if (!GENEROS_QUE_RECUERDAN_EL_COMPAS.test(String(genreKey || '').toLowerCase()) || !Number.isFinite(Number(compasAbsoluto))) return;
    if (!(motifState.fotosPorCompas instanceof Map)) motifState.fotosPorCompas = new Map();
    const fotos = motifState.fotosPorCompas;
    const guardada = fotos.get(Number(compasAbsoluto));
    if (guardada) {
      for (const campo of Object.keys(motifState)) if (campo !== 'fotosPorCompas') delete motifState[campo];
      Object.assign(motifState, structuredClone(guardada));
      return;
    }
    const { fotosPorCompas: _fotos, ...estado } = motifState;
    fotos.set(Number(compasAbsoluto), structuredClone(estado));
    if (fotos.size > FOTOS_DE_COMPAS_POR_VOZ) fotos.delete(fotos.keys().next().value);
  }
  // El tema COMPARTIDO de la canción: la primera voz que compone lo siembra; las demás
  // parten de él (variado) en vez de inventar material sin relación.
  function semillaDeTema(genreKey, feel, caracter) {
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    if (temaDeCancion.genre !== genreKey || temaDeCancion.cancion !== cancion || !Array.isArray(temaDeCancion.pasos)) {
      temaDeCancion.genre = genreKey;
      temaDeCancion.cancion = cancion;
      temaDeCancion.pasos = nuevoMotivo(feel, caracter);
    }
    return temaDeCancion.pasos.slice();
  }

  function pickRandom(arr) { return arr[Math.floor(azarDelCompas() * arr.length)]; }

  // Un paso del contorno SEGÚN EL FEEL de la familia → cada familia tiene una forma
  // melódica distinta (antes el contorno era idéntico para todos los géneros):
  //   arp    (trance/house/dórico): SALTOS de 3ª, arpegiado y luminoso.
  //   fast   (psy/acid):            grados conjuntos, motor casi cromático.
  //   sparse (urban/afro):          gestos AMPLIOS con saltos, pocas notas.
  //   driving(techno/dark, def):    equilibrado paso/salto.
  function pasoAleatorio(shape, amplitud, pasoDeDosGrados) {
    const r = azarDelCompas();
    let paso;
    if (shape === 'arp') paso = r < 0.32 ? 2 : (r < 0.52 ? -2 : (r < 0.68 ? 1 : (r < 0.8 ? -1 : (r < 0.9 ? 3 : -3))));
    else if (shape === 'fast') paso = r < 0.46 ? 1 : (r < 0.76 ? -1 : (r < 0.9 ? 2 : -2));
    // ONDA: la topline cantada que sube y baja por grados vecinos con algún salto de 3ª — sin los 3 de arp.
    else if (shape === 'onda') {
      // La onda reparte un 34 % de pasos de dos grados (terceras); el carácter del género puede pedir otro reparto.
      const deDos = Number.isFinite(Number(pasoDeDosGrados)) ? Math.max(0, Math.min(0.6, Number(pasoDeDosGrados))) : 0.34;
      const deUno = (1 - deDos) / 2;
      paso = r < deUno ? 1 : (r < 2 * deUno ? -1 : (r < 2 * deUno + deDos / 2 ? 2 : -2));
    }
    else if (shape === 'sparse') paso = r < 0.38 ? 1 : (r < 0.58 ? -1 : (r < 0.73 ? 2 : (r < 0.85 ? -2 : (r < 0.93 ? 3 : -3))));
    else paso = r < 0.5 ? 1 : (r < 0.72 ? -1 : (r < 0.88 ? 2 : (r < 0.96 ? -2 : 3)));
    // AMPLITUD POR GÉNERO: el mismo contorno, más reptante (minimal 0,5) o más abierto
    // (trance 1,5). Se conserva el SIGNO y un paso mínimo de 1 grado: escalar no puede
    // convertir un movimiento en un silencio melódico.
    const factor = Number.isFinite(amplitud) ? amplitud : 1;
    if (factor === 1) return paso;
    const escalado = Math.round(Math.abs(paso) * factor);
    return Math.sign(paso) * Math.max(1, Math.min(4, escalado));
  }

  // Genera (o renueva) el motivo: 3-5 pasos en la escala con el contorno de la familia, que
  // forman una célula rítmica/melódica reconocible.
  function nuevoMotivo(shape, caracter) {
    const car = caracter || CARACTER_NEUTRO;
    // La CELDA la marca el género: 2 pasos = ostinato tozudo (minimal, techhouse, trap);
    // 5 = frase que respira (trance, synthwave). Antes eran 3-5 para todos.
    const base = Math.max(2, Math.min(6, Math.round(Number(car.celda) || 4)));
    const n = base + (azarDelCompas() < 0.4 ? 1 : 0);
    const pasos = [];
    for (let i = 0; i < n; i += 1) pasos.push(pasoAleatorio(shape, car.salto, car.pasoDeDosGrados));
    return pasos;
  }

  // Varía un motivo existente (cambia 1-2 pasos) manteniendo su célula reconocible → las
  // frases sucesivas son del MISMO tema (continuidad), no ideas sueltas sin relación.
  function variarMotivo(pasos, shape, caracter) {
    const car = caracter || CARACTER_NEUTRO;
    const p = (Array.isArray(pasos) ? pasos : []).slice();
    if (!p.length) return nuevoMotivo(shape, car);
    const cuantos = 1 + Math.floor(azarDelCompas() * 2);
    for (let i = 0; i < cuantos; i += 1) {
      const j = Math.floor(azarDelCompas() * p.length);
      p[j] = pasoAleatorio(shape, car.salto, car.pasoDeDosGrados);
    }
    return p;
  }

  function generarRitmo(feel, barDuration, desarrollo, caracter) {
    const durs = [];
    let rem = barDuration;
    const d = Number.isFinite(desarrollo) ? desarrollo : 0.5;
    // DENSIDAD POR GÉNERO: el feel decide la FORMA de las duraciones; el carácter, CUÁNTAS
    // notas caben. Sin esto, techno, dnb, dubstep y minimal salían con la misma cantidad de
    // notas por compás (medido: 6,5-8,5 en casi todos = "aturullado"); el idioma dice que
    // minimal susurra 3, dnb corre 7 y dubstep deja 2 con el hueco para el bajo.
    const car = caracter || CARACTER_NEUTRO;
    const objetivo = Math.max(1, Math.round((Number(car.densidad) || 4) * (1 + d * 0.35)));
    const duracionMedia = Math.max(1, Math.round(barDuration / objetivo));
    if (feel === 'sparse') {
      // Urban: pocas notas, sostenidas, con huecos; más densidad hacia el clímax.
      while (rem >= 2) {
        const r = azarDelCompas();
        if (r < 0.35 - d * 0.15) { const x = Math.min(rem, 4); durs.push(x); rem -= x; }
        else if (r < 0.7) { durs.push(2); rem -= 2; }
        else { durs.push(1); rem -= 1; }
      }
    } else if (feel === 'onda') {
      // EN ONDAS, NO EN PARTÍCULAS (2026-10-11, el usuario en house: «que no sean tanto ti ti ti ti tiiiII…
      // más sonar en onda… y frases un poco más elaboradas, largas»). En `arp` TODAS las notas duraban 1-2
      // semicorcheas. Aquí la frase se canta: negras, blancas y alguna redonda, ligadas, con una corchea de
      // paso de vez en cuando. 2-4 notas por compás → el motivo (celda de 6-7) cruza dos o tres compases.
      const FIGURAS_DE_ONDA = [[8, 8], [4, 4, 8], [6, 2, 8], [12, 4], [4, 12], [16], [8, 4, 4], [6, 6, 4]];
      const figura = FIGURAS_DE_ONDA[Math.floor(azarDelCompas() * FIGURAS_DE_ONDA.length)];
      const escala = barDuration / 16;
      for (const valor of figura) { const x = Math.max(1, Math.min(rem, Math.round(valor * escala))); if (x > 0 && rem > 0) { durs.push(x); rem -= x; } }
    } else if (feel === 'fast') {
      // Psy/acid: 16avos motor casi continuos. Clamp a rem: con rem=1 empujaba 2 → compás de 17 (deriva).
      while (rem >= 1) { const xF = Math.min(rem, azarDelCompas() < 0.8 ? 1 : 2); durs.push(xF); rem -= xF; }
    } else if (feel === 'arp') {
      // Trance/house: corcheas/16avos de arpegio, regulares.
      while (rem >= 1) { const x = azarDelCompas() < 0.55 ? 2 : 1; durs.push(Math.min(x, rem)); rem -= Math.min(x, rem); }
    } else {
      // Driving (techno/dubstep): corcheas sincopadas con 16avos de relleno hacia el clímax.
      while (rem >= 1) {
        const r = azarDelCompas();
        const x = r < 0.5 ? 2 : (r < 0.65 + d * 0.2 ? 1 : Math.min(rem, 3));
        durs.push(Math.min(x, rem)); rem -= Math.min(x, rem);
      }
    }
    if (rem > 0) durs.push(rem);
    if (!durs.length) return [barDuration];
    // LA FRASE TERMINA EN NOTA LARGA (2026-09-23). El usuario, oyendo house en vivo, imitó lo que
    // sonaba: "pipi piribipiribi pipi pipi" — y el código decía lo mismo: en el feel `arp` TODAS las
    // notas duran 1 o 2 semicorcheas, así que no había ni una tenida ni un final de frase. Sin eso no
    // hay topline, hay secuenciador. Las últimas notas cortas del compás se funden en una larga.
    // La dosis es por FEEL, porque el idioma manda: el club canta (0,45), el techno sostiene menos
    // que canta (0,3), el 303 casi nunca descansa (0,15) y lo urbano ya nace con notas largas (0,2).
    // Cada género puede afinarla con `cola` en su carácter.
    const colaPorFeel = { arp: 0.45, driving: 0.3, fast: 0.15, sparse: 0.2 };
    const cola = Number.isFinite(Number(car.cola)) ? Number(car.cola) : (colaPorFeel[feel] !== undefined ? colaPorFeel[feel] : 0.3);
    if ((cola > 0) && durs.length >= 3 && azarDelCompas() < cola) {
      let suma = 0;
      while (durs.length > 1 && suma < 4) suma += durs.pop();
      durs.push(suma);
    }
    // AJUSTE A LA DENSIDAD DEL GÉNERO: si el feel produjo muchas más notas de las que el
    // idioma pide, se FUNDEN las cortas contiguas (una nota más larga, no un silencio) —
    // así el compás respira sin perder el gesto. Si produjo muy pocas, se deja: quedarse
    // corto es idiomático (el hueco), pasarse es el barro que el usuario oye.
    let fundidas = durs;
    let guardia = 0;
    while (fundidas.length > objetivo * 1.35 && guardia < 8) {
      guardia += 1;
      const siguiente = [];
      for (let i = 0; i < fundidas.length; i += 1) {
        const actual = fundidas[i];
        const par = fundidas[i + 1];
        if (par !== undefined && actual <= duracionMedia && par <= duracionMedia && siguiente.length + (fundidas.length - i) > objetivo) {
          siguiente.push(actual + par); i += 1;
        } else siguiente.push(actual);
      }
      if (siguiente.length === fundidas.length) break;
      fundidas = siguiente;
    }
    return fundidas;
  }

  /**
   * VARIACIÓN DE LA CÉLULA RÍTMICA (el "turnaround" del último compás de frase).
   * La célula vuelve igual toda la frase —eso es lo que la hace reconocible— y en el
   * compás que la cierra se mueve: se parte la nota larga en dos (fill), se ligan las dos
   * últimas (respiración) o se adelanta el remate. Conserva la SUMA: aquí las duraciones
   * pueden no llenar el compás (minimal deja huecos) y cambiar el total descuadraría el
   * encaje con la percusión.
   */
  function variarCelulaRitmica(celula, feel) {
    if (!Array.isArray(celula) || celula.length < 2) return celula.slice();
    const variada = celula.slice();
    const suma = variada.reduce((a, b) => a + b, 0);
    const dado = azarDelCompas();
    if (dado < 0.45) {
      // FILL: parte la nota más larga en dos. Es el redoble de la frase que se acaba.
      let masLarga = 0;
      for (let i = 1; i < variada.length; i += 1) if (variada[i] > variada[masLarga]) masLarga = i;
      if (variada[masLarga] >= 2) {
        const mitad = Math.floor(variada[masLarga] / 2);
        variada.splice(masLarga, 1, mitad, variada[masLarga] - mitad);
      }
    } else if (dado < 0.8 && variada.length >= 3) {
      // RESPIRACIÓN: liga las dos últimas en una sola nota larga (la frase se posa).
      const ultima = variada.pop();
      variada[variada.length - 1] += ultima;
    } else {
      // REMATE ADELANTADO: la última se acorta y la penúltima se estira (empuje al
      // compás siguiente). En el feel 'fast' no aplica: ahí todo es del mismo tamaño.
      if (feel !== 'fast' && variada[variada.length - 1] >= 2) {
        variada[variada.length - 1] -= 1;
        variada[variada.length - 2] += 1;
      }
    }
    const sumaNueva = variada.reduce((a, b) => a + b, 0);
    return (sumaNueva === suma && variada.every((d) => d >= 1)) ? variada : celula.slice();
  }

  // EL MOTIVO DE MINIMAL ES DE LA CARA Y DE LA CANCIÓN (2026-11-01, oído: «el líder parece en todas las caras siempre
  // el mismo, parece siempre la misma canción»). Medido: nota sola de 16 pasos en el paso 0 en todas las caras. Todas
  // llevan `subgenre: 'minimal'` e intención íntima/hipnótica, así que el cubo del nombre y el de la intención restaban
  // −2 y −2 a una densidad de 3: quedaba en 1, y el riff hipnótico grababa esa redonda para toda la canción.
  // Sobrio no es una sola nota: es una figura corta que vuelve. Cada cara escribe con su ritmo y su contorno (grados
  // relativos a un ancla), la semilla elige dentro y el resultado depende solo de canción y compás: los clips se
  // reescriben varias veces y la frase no debe cambiar por ello. Figura: pares [paso, duración] en un compás de 16.
  const MOTIVOS_DE_MINIMAL = {
    // Íntimo: tres notas vecinas a contratiempo, cerca unas de otras, como quien habla bajo.
    microhouse: {
      figuras: [[[2, 2], [7, 1], [10, 4]], [[3, 1], [6, 2], [11, 3]], [[0, 3], [6, 1], [10, 3]], [[4, 2], [7, 2], [12, 3]]],
      contornos: [[0, 1, 0], [0, -1, 0], [0, 1, 2], [2, 1, 0]],
    },
    // Espacio: dos notas largas separadas; lo que suena entre ellas es el eco.
    'dub-minimal': {
      figuras: [[[3, 4], [11, 3]], [[0, 2], [10, 5]], [[6, 3], [14, 2]], [[2, 3], [12, 3]]],
      contornos: [[0, 2], [0, -2], [2, 1], [0, 3]],
    },
    // Acorde con cola sobre un pedal: golpe a contratiempo que se deja caer un grado.
    'dub-techno': {
      figuras: [[[2, 3], [10, 3]], [[3, 2], [6, 2], [14, 1]], [[4, 3], [11, 2]], [[6, 2], [10, 4]]],
      contornos: [[0, -1], [0, 1, -1], [1, 0], [0, 0, 1]],
    },
    // Percusivo: la voz es un golpe más, de un paso, repartido entre los tiempos.
    clicky: {
      figuras: [[[0, 1], [3, 1], [6, 1], [11, 1], [14, 1]], [[2, 1], [5, 1], [8, 1], [13, 1]], [[1, 1], [4, 1], [7, 1], [10, 1], [12, 1]]],
      contornos: [[0, 1, 0, -1, 0], [0, 0, 1, 0], [1, 0, -1, 0, 1], [0, -1, 0, 1, 2]],
    },
    clicks: {
      figuras: [[[1, 1], [3, 1], [8, 1], [9, 1], [14, 1]], [[0, 1], [5, 1], [6, 1], [11, 1]], [[2, 1], [4, 1], [10, 1], [13, 1], [15, 1]]],
      contornos: [[0, 0, 1, 0, -1], [0, 2, 1, 0], [1, 1, 0, 2, 0]],
    },
    // En bucle: célula corrida, a veces de tres en tres contra el cuatro del bombo: el bucle que marea.
    hypnotic: {
      figuras: [[[0, 2], [3, 2], [6, 2], [8, 2], [11, 2], [14, 1]], [[0, 3], [3, 3], [6, 3], [10, 3], [13, 2]], [[2, 2], [5, 2], [8, 2], [11, 2]]],
      contornos: [[0, 1, 2, 1, 0], [0, 1, 0, 2], [2, 1, 0, 1], [0, -1, 0, 1, 0, -1]],
    },
    // Síncopa: los ataques esquivan el bombo y el último empuja al compás siguiente.
    'groove-loop': {
      figuras: [[[0, 2], [3, 1], [6, 2], [9, 1], [11, 3]], [[1, 2], [4, 1], [7, 2], [10, 1], [14, 2]], [[0, 1], [3, 2], [6, 1], [10, 2], [13, 2]]],
      contornos: [[0, 2, 1, 0, -1], [0, 1, 2, 1, 2], [2, 0, 1, -1, 0], [0, -1, 1, 0, 2]],
    },
    // Oscuro: pocas notas pegadas a la tónica, a segunda, sin consuelo.
    tunel: {
      figuras: [[[0, 3], [6, 2], [12, 3]], [[0, 2], [3, 1], [8, 4]], [[2, 2], [8, 2], [11, 1]]],
      contornos: [[0, -1, 0], [0, 0, -1], [-1, 0, 1], [0, 1, 0]],
    },
  };
  const COMPASES_POR_ETAPA_DEL_MOTIVO = 16;
  const COMPASES_DEL_CICLO_DEL_MOTIVO = 4;

  // Las notas del motivo en esa etapa de la canción. Las mutaciones se sortean siempre todas y solo se aplican las de la
  // etapa: así cada una se suma a la anterior y, al deshacerse la subida, la figura vuelve por el mismo camino.
  function notasDelMotivoDeMinimal(motivo, azar, escala, reposo, etapa) {
    const elegir = (lista) => lista[Math.floor(azar() * lista.length)];
    const figura = elegir(motivo.figuras);
    const contorno = elegir(motivo.contornos);
    const ancla = Math.max(0, escala.indexOf(elegir(reposo)));
    const notas = figura.map(([paso, duracion], indice) => ({ paso, duracion, grado: ancla + contorno[indice % contorno.length] }));
    const elegidas = [azar(), azar()].map((tirada) => Math.floor(tirada * notas.length));
    const sentidos = [azar() < 0.5 ? -1 : 1, azar() < 0.5 ? -1 : 1];
    if (etapa >= 1) notas[elegidas[0]].grado += sentidos[0];
    if (etapa >= 3) notas[elegidas[1]].grado += sentidos[1];
    if (etapa >= 2) { // Etapa 2: la última nota se contesta a sí misma en el primer hueco que deje.
      const ultima = notas[notas.length - 1];
      const hueco = ultima.paso + ultima.duracion + 1;
      if (hueco <= 15) notas.push({ paso: hueco, duracion: 1, grado: ultima.grado });
    }
    return notas;
  }

  // El último compás del ciclo posa la frase: media figura y su última nota tenida hasta casi acabar el compás.
  function cerrarMotivoDeMinimal(notas) {
    const primeraMitad = notas.filter((nota) => nota.paso < 8);
    const quedan = primeraMitad.length ? primeraMitad : notas.slice(0, 1);
    return quedan.map((nota, indice) => (indice === quedan.length - 1 ? { ...nota, duracion: Math.max(nota.duracion, 12 - nota.paso) } : nota));
  }

  // El compositor lo pregunta: el GA y el apoyo-y-paso retocan frases sueltas y aquí la figura ya es la frase entera.
  function escribeMotivoDeMinimal(genreKey, voz) {
    return String(genreKey || '').toLowerCase() === 'minimal' && /^(instrument|lead)$/.test(String(voz || ''))
      && window.AZAR_SEMBRADO !== false && Boolean(window.Semillas);
  }

  function fraseDelMotivoDeMinimal(config) {
    const compas = Number(config.absBar);
    if (Number(config.barDuration) !== 16 || !Number.isFinite(compas)) return null;
    const receta = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    const nombreDeCara = String((receta && receta.name) || '');
    const motivo = MOTIVOS_DE_MINIMAL[nombreDeCara] || MOTIVOS_DE_MINIMAL.hypnotic;
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    const azar = window.Semillas.azar('minimal', cancion, `motivo:${nombreDeCara}${window.Semillas.salDeLaSesion()}`);
    const live = (typeof window.getLiveScaleDegrees === 'function') ? window.getLiveScaleDegrees() : null;
    const { escala, reposo } = Object.assign({}, getFamily('minimal'), live);
    // Sube y baja por etapas (0-1-2-3-2-1-0…): en una canción de club evoluciona despacio y no acaba en otro tema.
    const posicionEnLaSubida = Math.floor(compas / COMPASES_POR_ETAPA_DEL_MOTIVO) % 6;
    const etapa = posicionEnLaSubida <= 3 ? posicionEnLaSubida : 6 - posicionEnLaSubida;
    const notasDelCiclo = notasDelMotivoDeMinimal(motivo, azar, escala, reposo, etapa);
    const esCierre = compas % COMPASES_DEL_CICLO_DEL_MOTIVO === COMPASES_DEL_CICLO_DEL_MOTIVO - 1;
    const notas = esCierre ? cerrarMotivoDeMinimal(notasDelCiclo) : notasDelCiclo;
    const degrees = [], durations = [];
    let cursor = 0;
    notas.forEach((nota, indice) => {
      if (nota.paso > cursor) { degrees.push('rest'); durations.push(nota.paso - cursor); cursor = nota.paso; }
      const siguiente = notas[indice + 1] ? notas[indice + 1].paso : 16;
      const duracion = Math.min(nota.duracion, siguiente - nota.paso);
      degrees.push(escala[((nota.grado % escala.length) + escala.length) % escala.length]);
      durations.push(duracion);
      cursor += duracion;
    });
    // El silencio final cuenta: el cursor del compositor es acumulado y sin él el compás siguiente se adelantaría.
    if (cursor < 16) { degrees.push('rest'); durations.push(16 - cursor); }
    return { degrees, durations, totalDuration: 16, tokens: degrees.map((grado, indice) => `${grado}:${durations[indice]}`) };
  }

  function generateRhythmicPhrase(genreKey, chordSymbol, options) {
    const config = options || {};
    const fraseDelMotivo = escribeMotivoDeMinimal(genreKey, config.voice) ? fraseDelMotivoDeMinimal(config) : null;
    if (fraseDelMotivo) return fraseDelMotivo;
    azarDelCompas = (window.AZAR_SEMBRADO !== false && window.Semillas)
      ? window.Semillas.dadoDelCompas('electronica', String(genreKey || ''), config.voice, config.absBar) : Math.random;
    const barDuration = Math.max(2, Number(config.barDuration) || 16);
    const desarrollo = Math.max(0, Math.min(1, Number(config.development) || 0));
    let fam = getFamily(genreKey);
    // Copia: getCaracter puede devolver la fila COMPARTIDA del género y el fraseo de la cara la retoca.
    const caracter = Object.assign({}, getCaracter(genreKey));
    // LA CARA PUEDE PEDIR FRASEO EN ONDA (2026-10-11): `fraseo: 'onda'` en la receta (house peak/progressive).
    // Celda más larga para que la frase cante varios compases. Knob: window.FRASEO_EN_ONDA = false.
    const recetaDelFraseo = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    // TRANCE ENTERO (11-02, «tirapichón de fiestas»): `arp` eran notas de 1-2 pasos; una topline se canta y se liga, como en house.
    if (String(genreKey || '').toLowerCase() === 'trance' && !recetaDelFraseo?.fraseo && window.FRASEO_EN_ONDA !== false) fam = Object.assign({}, fam, { feel: 'onda' });
    else if (window.FRASEO_EN_ONDA !== false && recetaDelFraseo && recetaDelFraseo.fraseo === 'onda'
        && (!recetaDelFraseo.genre || String(recetaDelFraseo.genre).toLowerCase() === String(genreKey || '').toLowerCase())) {
      fam = Object.assign({}, fam, { feel: 'onda' });
      caracter.celda = Math.max(Number(caracter.celda) || 4, 6);
      caracter.cola = 0;   // la onda ya acaba en nota larga: no fundir más
    }
    // `voice` es el nombre real del campo que pasa symbolic-composer (:721) — los otros
    // quedan por si otra ruta llama con su propio nombre.
    const motifState = estadoDeMotivo(genreKey, config.voice || config.trackId || config.track || config.role || 'lead');
    volverAlEstadoDelCompas(motifState, genreKey, config.absBar);
    // ESCALA VIVA (reroll por canción): componer EN la escala de la canción conservando
    // el FEEL de la familia — antes el contorno se pensaba en la escala fija de la
    // familia y la recuantización lo aplastaba (la rotación de modo no se expresaba).
    const live = (typeof window.getLiveScaleDegrees === 'function') ? window.getLiveScaleDegrees() : null;
    const escala = (live && live.escala) || fam.escala;
    const reposo = (live && live.reposo) || fam.reposo;
    const arpeggio = (live && live.arpeggio) || fam.arpeggio;
    const lastIdx = escala.length - 1;

    // Avance de frase. Renovar el motivo cada 2-4 compases (lo suficiente para que se
    // asiente y se desarrolle, sin volverse monótono).
    motifState.barInPhrase = (motifState.barInPhrase || 0) + 1;
    // GÉNEROS HIPNÓTICOS (07-25, Bloque B, eval:dramaturgia techno SIN-MOTIVO): techno/minimal VIVEN del
    // riff que LOOPEA (repetición hipnótica reconocible), no del desarrollo variado. Su motivo se MANTIENE
    // (mismo riff, frases largas) y se RE-ENUNCIA exacto (sin transponer/invertir/arpegiar) → la célula
    // RECURRE = motivo reconocible (dramaturgia motivo activo/recur). El resto de electrónicos siguen con
    // pregunta-respuesta y desarrollo.
    const esHipnotico = esGeneroRiffHipnotico(genreKey);
    if (motifState.genre !== genreKey || !motifState.pasos
        || motifState.barInPhrase > motifState.phraseLength) {
      // CONTINUIDAD: antes cada frase (2-4 compases) renovaba el motivo con uno TOTALMENTE
      // nuevo → "compases sueltos, no compuestas". Ahora las frases duran más (4-7 compases)
      // y la mayoría de las veces el motivo se DESARROLLA (variación del anterior = mismo
      // tema), solo a veces un motivo de contraste. Línea de viento que se compone y respira.
      const mismoGenero = motifState.genre === genreKey && Array.isArray(motifState.pasos);
      // PREGUNTA-RESPUESTA: las frases van en PAREJAS — la "respuesta" reutiliza el
      // material de la "pregunta" (mismos pasos, a veces variados) y cadencia en la
      // tónica; la pregunta queda ABIERTA (cadencia fuera de la tónica). Tras la
      // respuesta, motivo nuevo. Es el antecedente-consecuente del phrase-plan muerto,
      // portado a la ruta viva.
      // LA CONVERSACIÓN TERMINA DENTRO DE LA VENTANA (2026-07-31, lección de la falseta):
      // el par pregunta(3-5)+respuesta era el MÁS grande del motor frente a la ventana
      // del clip — la respuesta que cadencia en tónica muchas veces no llegaba a sonar
      // (el loop repetía la pregunta abierta). La pregunta nueva se capa a la MITAD de
      // la ventana restante; la respuesta a lo que queda; con 1 compás, remate en vez
      // de enunciado. Y el riff HIPNÓTICO se AJUSTA a la ventana entera: riff = loop
      // exacto del clip (más reconocible, sin descuadre de cadencia).
      // En trance la frase ATRAVIESA el clip (2026-11-18): su lead viene en clips de dos compases que cubren compases
      // distintos de la canción (16-17, 18-19…), no un bucle, y la ventana partía la conversación en pregunta de un compás
      // (cierre en la 5ª) y respuesta de un compás (cierre en la tónica): CADA compás saltaba a su nota de reposo. Con la
      // foto por compás (volverAlEstadoDelCompas) la frase sigue de un clip al siguiente.
      const fraseAtraviesaElClip = GENEROS_QUE_RECUERDAN_EL_COMPAS.test(String(genreKey || '').toLowerCase()) && Number.isFinite(Number(config.absBar));
      const restantesVentana = fraseAtraviesaElClip ? NaN : Number(config.barsRestantesEnClip);
      const hayVentana = Number.isFinite(restantesVentana) && restantesVentana >= 1;
      if (mismoGenero
        && (motifState.rol === 'pregunta' || (hayVentana && restantesVentana === 1 && !esHipnotico))) {
        motifState.rol = 'respuesta';
        motifState.pasos = azarDelCompas() < 0.5 ? motifState.pasos.slice() : variarMotivo(motifState.pasos, fam.feel, caracter);
        motifState.phraseLength = Math.max(2, motifState.phraseLength); // tamaño similar a la pregunta
        if (hayVentana && restantesVentana < motifState.phraseLength) {
          motifState.phraseLength = Math.max(1, Math.floor(restantesVentana));
        }
      } else if (esHipnotico) {
        // HIPNÓTICO: el riff LOOPEA — mantiene el motivo (mismo género) y frases LARGAS
        // (= el loop reconocible). Con ventana conocida, el riff ES la ventana.
        motifState.rol = 'loop';
        motifState.pasos = (mismoGenero && Array.isArray(motifState.pasos))
          ? motifState.pasos.slice()
          : semillaDeTema(genreKey, fam.feel, caracter);
        motifState.phraseLength = hayVentana
          ? Math.max(1, Math.floor(restantesVentana))
          : 6 + Math.floor(azarDelCompas() * 4); // sin ventana: 6-9 compases
      } else {
        motifState.rol = 'pregunta';
        motifState.pasos = (mismoGenero && azarDelCompas() < 0.4)
          ? variarMotivo(motifState.pasos, fam.feel, caracter)
          : variarMotivo(semillaDeTema(genreKey, fam.feel, caracter), fam.feel, caracter);
        motifState.phraseLength = 3 + Math.floor(azarDelCompas() * 3); // 3-5 compases
        if (hayVentana) {
          motifState.phraseLength = Math.max(1, Math.min(motifState.phraseLength,
            Math.max(1, Math.floor(restantesVentana / 2))));
        }
      }
      motifState.escalaLen = escala.length;
      motifState.barInPhrase = 1;
      motifState.genre = genreKey;
      // Frase nueva, célula rítmica nueva: la célula vive DENTRO de la frase (el riff
      // hipnótico, en cambio, la conserva entre frases — ese loop es su identidad).
      if (!esHipnotico) { motifState.ritmo = null; motifState.ritmoBarDur = 0; }
      // La GRABACIÓN del riff hipnótico sobrevive a la frontera de frase Y de clip — ese
      // es justo el punto: el loop reconocible ENTRE clips. Solo caduca si cambia el
      // género (o la canción entera: resetSongTheme vacía el mapa de pistas).
      if (!esHipnotico || !mismoGenero) {
        motifState.riffGrados = null;
        motifState.riffDuraciones = null;
      }
    }
    const esUltimoCompasDeFrase = motifState.barInPhrase >= motifState.phraseLength;

    // DESARROLLO del motivo según la posición en la frase:
    //  - compás 1: enunciar tal cual.
    //  - intermedios: transposición (secuencia), a veces inversión.
    //  - hacia el clímax (development alto): salto de octava arriba + más densidad.
    // Hipnótico: SIEMPRE enunciar exacto (el riff no se transpone/invierte — LOOPEA reconocible).
    const devVar = (esHipnotico || motifState.barInPhrase === 1)
      ? 'enunciar'
      : (azarDelCompas() < 0.5 ? 'secuencia' : (azarDelCompas() < 0.5 ? 'inversion' : 'enunciar'));
    const octaveLift = (desarrollo > 0.6 && azarDelCompas() < desarrollo) ? 7 : 0; // sube hacia el drop

    // EL RIFF HIPNÓTICO REPITE TAMBIÉN SU RITMO (2026-08-05). El motivo (los pasos de la
    // escala) ya se mantenía en techno/minimal/hardtechno…, pero generarRitmo re-sorteaba
    // las duraciones CADA compás: distinto número de notas → el riff nunca sonaba dos
    // veces igual y la repetición hipnótica —que es la mitad de su identidad— no se oía.
    // Medido: 0 de 7 clips consecutivos compartían arranque de contorno. Ahora el ritmo
    // del riff se cachea con el motivo y se reutiliza mientras la frase dure; el resto de
    // géneros siguen re-sorteando (su gracia es que la frase evolucione).
    // EL LOOP CACHEA EL RESULTADO, NO LA RECETA (2026-08-06, tercera pasada del riff
    // hipnótico y la definitiva). Congelar el motivo y el ritmo no bastó — medido: 0 de 7
    // clips consecutivos idénticos con el loop "activado". La causa: el PASEO por la
    // escala arranca cada compás donde acabó el anterior (motifState.lastIndex persiste),
    // así que los mismos pasos producen notas DISTINTAS compás a compás. Un riff que
    // loopea es una GRABACIÓN: mismos grados, mismas duraciones, cada vez. Se cachean
    // los grados resueltos del primer compás y se re-emiten mientras dure la frase; la
    // variación de VELOCITY (aguas abajo) sigue dándole vida sin tocar la identidad.
    // OJO: no valen las sumas — las duraciones finales DESCUENTAN los silencios (minimal
    // deja huecos y suma 12 de 16), así que se guarda el barDuration de la grabación.
    if (esHipnotico && Array.isArray(motifState.riffGrados) && motifState.riffGrados.length
        && Array.isArray(motifState.riffDuraciones)
        && motifState.riffBarDur === barDuration) {
      return {
        degrees: motifState.riffGrados.slice(),
        durations: motifState.riffDuraciones.slice(),
        totalDuration: barDuration,
        tokens: motifState.riffGrados.map((g, i) => g + ':' + motifState.riffDuraciones[i]),
      };
    }
    let durations;
    // LA CÉLULA RÍTMICA VUELVE DENTRO DE LA FRASE (2026-08-30, el usuario: "en lo
    // electrónico también hay fraseo y suena simple muchas veces").
    //
    // Hasta aquí solo el riff HIPNÓTICO congelaba su ritmo; en todos los demás
    // electrónicos —house, trance, deephouse, techhouse, synthwave, edm, dnb, dubstep,
    // breakbeat, drill, trap, dark— `generarRitmo` re-sorteaba las duraciones DESDE CERO
    // en cada compás. Y un motivo son alturas Y ritmo: las alturas sí persistían y se
    // desarrollaban (pregunta/respuesta, secuencia, inversión), pero con un ritmo distinto
    // cada compás el oído no puede reconocer que vuelve el mismo material. Lo que se oye
    // entonces no es una frase, es una sucesión de compases plausibles — "simple", porque
    // nada se enuncia y vuelve.
    //
    // Ahora la célula se sortea UNA vez por frase, se repite mientras la frase dura y se
    // varía en el compás que la cierra (variarCelulaRitmica). Es como está escrita la
    // electrónica de verdad: una célula que loopea y un turnaround que la remata.
    // Knob: window.ELECTRONIC_RHYTHM_CELL = false vuelve al re-sorteo por compás.
    const celulaVigente = Array.isArray(motifState.ritmo) && motifState.ritmo.length
      && motifState.ritmoBarDur === barDuration;
    if (esHipnotico && celulaVigente) {
      durations = motifState.ritmo.slice();
    } else if (celulaVigente && window.ELECTRONIC_RHYTHM_CELL !== false) {
      durations = esUltimoCompasDeFrase
        ? variarCelulaRitmica(motifState.ritmo, fam.feel)
        : motifState.ritmo.slice();
    } else {
      durations = generarRitmo(fam.feel, barDuration, desarrollo, caracter);
      // HUECO = NO PISAR EL KICK (2026-08-07, oído: "la percusión va por un lado y los
      // sintes por otro"). El eje `hueco` estaba DECLARADO y sin lector (la clase-defecto
      // de la casa). Su lectura correcta en la familia driving: el ataque que caería
      // ENCIMA del kick (pos%4==0) se LIGA a la nota anterior — el stab suena en el "y"
      // y DURA a través del kick, que es el entrelazado del techno de verdad. El primer
      // pulso (pos 0) se respeta: es el ancla. Se aplica ANTES de la grabación del riff
      // hipnótico → el loop conserva el encaje.
      if (fam.feel === 'driving' && (Number(caracter.hueco) || 0) > 0) {
        const probLigar = Math.min(0.85, (Number(caracter.hueco) || 0) * 2.4);
        const ligadas = [];
        let pos = 0;
        for (const dHueco of durations) {
          const pisaKick = (pos % 4 === 0) && pos !== 0;
          if (pisaKick && ligadas.length && azarDelCompas() < probLigar) ligadas[ligadas.length - 1] += dHueco;
          else ligadas.push(dHueco);
          pos += dHueco;
        }
        durations = ligadas;
      }
      // La célula queda grabada para el resto de la frase (antes solo la guardaba el
      // riff hipnótico). `ritmoBarDur` va aparte porque las duraciones NO siempre suman
      // el compás: el ligado anti-kick y los huecos de minimal descuentan.
      motifState.ritmo = durations.slice();
      motifState.ritmoBarDur = barDuration;
    }
    const degrees = [];

    // ¿Compás de ARPEGIO? La electrónica respira arpegios; más probable en trance/house
    // (feel arp) y hacia el clímax.
    const arpChance = esHipnotico ? 0.06 : Math.max(0, (fam.feel === 'arp' ? 0.4 : 0.18) + desarrollo * 0.2 + (Number(caracter.arp) || 0));   // hipnótico: el riff, no arpegios · sesgo por género
    const useArp = azarDelCompas() < arpChance;

    let idx = Number.isFinite(motifState.lastIndex)
      ? Math.max(0, Math.min(lastIdx, motifState.lastIndex)) : 2;

    if (useArp) {
      // ARPEGIO del acorde recorrido arriba/abajo (continuidad melódica amplia).
      const arp = arpeggio;
      const asc = azarDelCompas() < 0.7;
      for (let i = 0; i < durations.length; i += 1) {
        const k = asc ? i : (durations.length - 1 - i);
        degrees.push(arp[((k % arp.length) + arp.length) % arp.length]);
      }
      const closeG = escala.indexOf(pickRandom(reposo));
      if (closeG >= 0) idx = closeG;
    } else {
      // PASEO por el motivo: aplica los pasos del motivo (desarrollados) cíclicamente.
      let pasos = motifState.pasos.slice();
      if (devVar === 'secuencia') idx = Math.max(0, Math.min(lastIdx, idx + (azarDelCompas() < 0.5 ? 1 : 2))); // arranca más arriba
      else if (devVar === 'inversion') pasos = pasos.map((p) => -p); // espejo

      for (let i = 0; i < durations.length; i += 1) {
        const esFinal = i === durations.length - 1;
        if (esFinal && esUltimoCompasDeFrase) {
          // Cadencia de frase: la RESPUESTA reposa en tónica; la PREGUNTA queda
          // ABIERTA (5ª u otro reposo no-tónica) → tensión-resolución entre frases.
          const cadenciaAbierta = motifState.rol === 'pregunta';
          const g = window.ElectronicaQuePulsa?.cierreDeTopline?.(genreKey, cadenciaAbierta, escala, azarDelCompas) || (cadenciaAbierta
            ? (reposo.find((x) => x !== '1') || '5')
            : (reposo.includes('1') ? '1' : reposo[0]));
          const gi = escala.indexOf(g);
          if (gi >= 0) idx = gi;
          degrees.push(g);
        } else {
          // OSTINATO POR GÉNERO: mantener la nota es idioma en minimal/techhouse/trap
          // (la insistencia del stab) y casi nunca en dnb/trance. Antes el código FORZABA
          // moverse siempre (`if (next === idx) next = idx+1`), así que ningún género
          // podía insistir en una nota — y la insistencia es media identidad del techno.
          if (azarDelCompas() < (Number(caracter.repite) || 0)) {
            degrees.push(escala[idx]);
            continue;
          }
          const paso = pasos[i % pasos.length];
          let next = idx + paso;
          if (next > lastIdx) next = lastIdx - (1 + Math.floor(azarDelCompas() * 2));
          if (next < 0) next = 1 + Math.floor(azarDelCompas() * 2);
          next = Math.max(0, Math.min(lastIdx, next));
          if (next === idx) next = idx < lastIdx ? idx + 1 : Math.max(0, idx - 1);
          idx = next;
          degrees.push(escala[idx]);
        }
      }
    }

    // Aplicar el salto de octava del clímax sobre algunos grados (marcando el grado con un
    // sufijo de octava que toMidi entiende). Para no complicar la cuantización, el lift se
    // hace via registro en symbolic-composer; aquí solo dejamos los grados. (octaveLift
    // queda como gancho futuro.)
    void octaveLift;

    motifState.lastIndex = idx;
    if (esHipnotico && !Array.isArray(motifState.riffGrados)) {
      motifState.riffGrados = degrees.slice();
      motifState.riffDuraciones = durations.slice();
      motifState.riffBarDur = barDuration;
    }
    const tokens = degrees.map((g, i) => `${g}:${durations[i]}`);
    const totalDuration = durations.reduce((a, b) => a + b, 0);
    return { tokens, degrees, durations, totalDuration };
  }

  function generatePhrase(genreKey, chordSymbol, options) {
    const length = Math.max(1, Math.min(64, Number(options && options.length) || 4));
    return generateRhythmicPhrase(genreKey, chordSymbol, { barDuration: length * 2 }).degrees.slice(0, length);
  }

  function toMidi(degree, chordSymbol, keyRootMidi) {
    const root = Number.isFinite(keyRootMidi) ? keyRootMidi : 60;
    const semis = DEGREE_SEMITONES[degree];
    return root + (semis != null ? semis : 0);
  }

  // Reset del MOTIVO por CANCIÓN (simétrico a Pop/Pentatonic): sin esto el motivo (y su rol
  // pregunta/respuesta) solo se renovaba al cambiar de GÉNERO → entre canciones del mismo género
  // el tema de la canción vieja continuaba en la nueva ("las canciones se parecen").
  function resetSongTheme() {
    // Con estado POR PISTA hay que vaciar el mapa entero (y el tema compartido): si solo
    // se limpiaba el objeto global, el motivo de la canción vieja seguía vivo en cada
    // pista — justo lo que este reset existe para evitar ("las canciones se parecen").
    motifPorPista.clear();
    temaDeCancion.genre = '';
    temaDeCancion.cancion = -1;
    temaDeCancion.pasos = null;
    motifStateGlobal.pasos = null;
    motifStateGlobal.escalaLen = 0;
    motifStateGlobal.barInPhrase = 0;
    motifStateGlobal.phraseLength = 0;
    motifStateGlobal.lastIndex = 2;
    motifStateGlobal.genre = '';
    motifStateGlobal.rol = undefined;
  }

  window.ElectronicMelodyGenerator = {
    isReady: () => window.ELECTRONIC_MELODY_ENABLED !== false,
    generateRhythmicPhrase,
    generatePhrase,
    toMidi,
    resetSongTheme,
    esGeneroRiffHipnotico,
    escribeMotivoDeMinimal,
    FAMILIES: ELECTRONIC_MELODIC_FAMILIES,
    MELODIC_FAMILY_BY_GENRE,
  };

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[ElectronicMelodyGenerator] cargado — motivo+desarrollo para electrónica');
  }
})();
