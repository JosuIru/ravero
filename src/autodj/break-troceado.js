/**
 * EL BREAK TROCEADO DEL DRUM AND BASS (2026-10-20)
 * ================================================================================================
 * La crítica de los electrónicos: «el dnb no tiene break, "amen" es solo el nombre de un patrón».
 * Medido con el arnés (dnb ×2, 128 compases) era peor que eso: el bombo tocaba 44-64 rejillas
 * DISTINTAS y el charles 86-114, y la caja solo 8. La batería aprendida
 * (SymbolicComposer → DrumsPositionalSampler) sorteaba el bombo por posición en cada compás, así que
 * no había bucle que reconocer, y sin bucle no hay troceo que se oiga: el oído solo nota un corte si
 * sabe qué debía sonar.
 *
 * El idioma es el contrario: un break de dos compases que gira igual y se EDITA en las juntas de la
 * frase. Aquí cada canción elige uno de cuatro bucles escritos para esto (la gramática del género:
 * caja en 2 y 4, bombo que tropieza antes del 3, fantasmas entre medias; ninguno es la transcripción
 * de un break grabado) y en cada frase de 16 compases:
 *   compás  4 y 12  TROCEO       la segunda mitad repite trozos de la primera (las porciones se
 *                                reordenan, como al cortar el break en el sampler)
 *   compás  8       REDOBLE      el último tiempo es caja a semicorcheas que crece
 *   compás 16       TARTAMUDEO   la segunda mitad repite el primer golpe y acaba en redoble
 * En el build los troceos pasan a redobles: es donde el break empuja hacia el drop.
 *
 * EL CHARLES TAMBIÉN ES DEL BUCLE (2026-10-20, segunda pasada). Con bombo y caja fijos, el charles
 * seguía cambiando casi en cada compás (84-116 rejillas por canción: el molde por canción, la
 * densidad por receta y la rotación de Strudel, todas pensadas contra la monotonía de una batería
 * que entonces no tenía bucle). En un break el charles es parte del trozo: gira con él y se corta
 * con él. Cada bucle trae el suyo (contratiempos acentuados, fantasmas); en el build y el pico se
 * rellena con semicorcheas suaves —el break se acelera sin cambiar de forma— y el tartamudeo cierra
 * con un redoble de charles que crece. Knob propio para oírlo aparte: DNB_CHARLES_DEL_BUCLE.
 *
 * La máscara de fase (sin bombo en el break, intro de DJ) actúa al disparar, después de esto. Lo llama
 * run-bar en el volcado final de la batería, después de la variante de canción, que si no lo pisaba.
 * Knob: window.DNB_BREAK_TROCEADO = false (vuelve la batería aprendida).
 */
(function () {
  'use strict';

  const GENEROS_CON_BREAK_TROCEADO = /^(drumandbass|dnb)$/;
  // BREAKBEAT TAMBIÉN (2026-11-05, auditoría: «el género del break y el break troceado se lo saltó»). Mismas
  // ediciones en las juntas, pero sus propios bucles: a 130-140 el break no rueda como el del dnb, PESA —
  // caja gorda en 2 y 4, bombo que se sienta en el tiempo y fantasmas que se oyen enteros.
  const GENEROS_CON_BREAK_DE_BREAKBEAT = /^breakbeat$/;
  const PISTAS_DEL_BREAK = ['kick', 'snare', 'hihat'];
  const FANTASMA = 0.42;
  const CHARLES_DE_RELLENO = 0.3;   // las semicorcheas que el build y el pico añaden al charles

  // Cada bucle son dos compases de 16 pasos. Golpe: 1 = lleno, FANTASMA = caja fantasma. El charles
  // acentúa el contratiempo (0,85) y deja el tiempo más suave (0,55): es lo que hace que el break ruede.
  const BUCLES = {
    // El rodante: dos pasos, el bombo cae en el 1 y en el «y» del 3; respira mucho.
    rodante: [
      { kick: { 0: 1, 10: 0.9 }, snare: { 4: 1, 7: FANTASMA, 12: 1, 14: FANTASMA },
        hihat: { 0: 0.55, 2: 0.85, 4: 0.5, 6: 0.85, 8: 0.55, 10: 0.85, 12: 0.5, 14: 0.85 } },
      { kick: { 0: 1, 10: 0.9, 11: 0.75 }, snare: { 4: 1, 9: FANTASMA, 12: 1, 15: FANTASMA },
        hihat: { 0: 0.55, 2: 0.85, 4: 0.5, 6: 0.85, 8: 0.55, 10: 0.85, 12: 0.5, 14: 0.85, 15: 0.4 } },
    ],
    // El partido: el bombo se adelanta al 3 y la caja se arrastra con fantasmas antes del 4.
    partido: [
      { kick: { 0: 1, 2: 0.85, 10: 0.9 }, snare: { 4: 1, 7: FANTASMA, 9: FANTASMA, 12: 1, 15: FANTASMA },
        hihat: { 0: 0.6, 2: 0.85, 3: 0.4, 6: 0.85, 8: 0.6, 10: 0.85, 11: 0.4, 14: 0.85 } },
      { kick: { 2: 0.85, 3: 0.75, 10: 0.9 }, snare: { 4: 1, 6: FANTASMA, 12: 1, 13: FANTASMA },
        hihat: { 0: 0.6, 2: 0.85, 6: 0.85, 7: 0.4, 8: 0.6, 10: 0.85, 14: 0.85, 15: 0.45 } },
    ],
    // El saltón: más fantasmas, la caja del 4 llega con una apoyatura; el charles va casi a semicorcheas.
    salton: [
      { kick: { 0: 1, 6: 0.8, 10: 0.9 }, snare: { 4: 1, 7: FANTASMA, 11: FANTASMA, 12: 1 },
        hihat: { 0: 0.55, 1: 0.35, 2: 0.85, 3: 0.4, 6: 0.85, 7: 0.35, 8: 0.55, 9: 0.35, 10: 0.85, 14: 0.85, 15: 0.4 } },
      { kick: { 0: 1, 8: 0.8, 10: 0.9 }, snare: { 2: FANTASMA, 4: 1, 12: 1, 14: FANTASMA, 15: FANTASMA },
        hihat: { 0: 0.55, 2: 0.85, 3: 0.4, 5: 0.35, 6: 0.85, 8: 0.55, 10: 0.85, 11: 0.4, 13: 0.35, 14: 0.85 } },
    ],
    // El regular (2026-11-12, juez de caras: el jump-up pide un two-step «muy regular y con pegada, pocos adornos», 0 y 10
    // en el 80 % de los compases): los dos compases iguales en bombo y caja; solo el charles se mueve.
    regular: [
      { kick: { 0: 1, 10: 0.95 }, snare: { 4: 1, 12: 1 },
        hihat: { 0: 0.55, 2: 0.85, 4: 0.5, 6: 0.85, 8: 0.55, 10: 0.85, 12: 0.5, 14: 0.85 } },
      { kick: { 0: 1, 10: 0.95 }, snare: { 4: 1, 12: 1 },
        hihat: { 0: 0.55, 2: 0.85, 4: 0.5, 6: 0.85, 8: 0.55, 10: 0.85, 12: 0.5, 14: 0.85, 15: 0.4 } },
    ],
    // El medio tiempo (2026-11-12, juez de caras: la cara halftime pide «una sola caja por compás, en el paso 8» y no
    // había bucle que la tocara). El bombo en el 1 y empujando al final; la caja, una, en el 3.
    'medio-tiempo': [
      { kick: { 0: 1, 11: 0.85 }, snare: { 8: 1 },
        hihat: { 2: 0.8, 6: 0.8, 10: 0.8, 14: 0.8 } },
      { kick: { 0: 1, 3: 0.7, 11: 0.85 }, snare: { 8: 1, 15: FANTASMA },
        hihat: { 2: 0.8, 6: 0.8, 10: 0.8, 13: 0.4, 14: 0.8 } },
    ],
    // El amen y el amen cortado (2026-12-04, juez de caras: la cara «jungle» de drum and bass al 50 % desde el 11-14 —su
    // carta pide el esqueleto del Amen, bombo 0-2-10-11 y caja 4-7-9-12-15, en el 30 % de los compases, y el partido y
    // el saltón no lo tocaban en ninguno—. La primera vuelta es el esqueleto entero; la segunda es lo que el sampler
    // hace con él: el amen suelta el bombo doble y retrasa la caja del 4; el cortado además entra sin el 1.
    amen: [
      { kick: { 0: 1, 2: 0.85, 10: 0.9, 11: 0.8 }, snare: { 4: 1, 7: FANTASMA, 9: FANTASMA, 12: 1, 15: FANTASMA },
        hihat: { 0: 0.6, 2: 0.85, 4: 0.55, 6: 0.85, 8: 0.6, 10: 0.85, 12: 0.55, 14: 0.85 } },
      { kick: { 0: 1, 2: 0.85, 10: 0.9 }, snare: { 4: 1, 7: FANTASMA, 9: FANTASMA, 14: 1 },
        hihat: { 0: 0.6, 2: 0.85, 4: 0.55, 6: 0.85, 8: 0.6, 10: 0.85, 12: 0.55, 14: 0.85, 15: 0.4 } },
    ],
    'amen-cortado': [
      { kick: { 0: 1, 2: 0.85, 10: 0.9, 11: 0.8 }, snare: { 4: 1, 7: FANTASMA, 9: FANTASMA, 12: 1, 15: FANTASMA },
        hihat: { 0: 0.6, 2: 0.85, 4: 0.55, 6: 0.85, 8: 0.6, 10: 0.85, 12: 0.55, 14: 0.85 } },
      { kick: { 2: 0.85, 3: 0.75, 10: 0.9 }, snare: { 4: 1, 7: FANTASMA, 9: FANTASMA, 14: 1, 15: FANTASMA },
        hihat: { 0: 0.6, 2: 0.85, 6: 0.85, 7: 0.4, 8: 0.6, 10: 0.85, 12: 0.55, 14: 0.85 } },
    ],
    // El pesado: casi medio tiempo en el bombo, la caja manda sola y el charles solo marca el contratiempo.
    pesado: [
      { kick: { 0: 1, 11: 0.9 }, snare: { 4: 1, 12: 1, 13: FANTASMA },
        hihat: { 2: 0.8, 6: 0.8, 10: 0.8, 14: 0.8 } },
      { kick: { 0: 1, 3: 0.75, 11: 0.9 }, snare: { 4: 1, 6: FANTASMA, 12: 1 },
        hihat: { 2: 0.8, 6: 0.8, 7: 0.4, 10: 0.8, 14: 0.8 } },
    ],
  };

  // El charles de una caja de ritmos: las dieciséis, rectas, con la corchea acentuada.
  const CHARLES_DE_MAQUINA = Object.fromEntries(Array.from({ length: 16 }, (_, paso) => [paso, paso % 4 === 2 ? 0.8 : (paso % 2 ? 0.35 : 0.55)]));

  // Los del breakbeat (ninguno es la transcripción de un break grabado: la gramática del género).
  const BUCLES_BREAKBEAT = {
    // El funky: bombo en el 1 y en el «y» del 3, caja con dos fantasmas que empujan hacia el 3.
    funky: [
      { kick: { 0: 1, 10: 0.9 }, snare: { 4: 1, 7: FANTASMA, 9: FANTASMA, 12: 1 },
        hihat: { 0: 0.6, 2: 0.8, 4: 0.5, 6: 0.8, 8: 0.6, 10: 0.8, 12: 0.5, 14: 0.8 } },
      { kick: { 0: 1, 6: 0.7, 10: 0.9 }, snare: { 4: 1, 12: 1, 15: FANTASMA },
        hihat: { 0: 0.6, 2: 0.8, 4: 0.5, 6: 0.8, 8: 0.6, 10: 0.8, 12: 0.5, 14: 0.8, 15: 0.4 } },
    ],
    // El gordo (big beat): poca cosa y muy fuerte; el bombo se adelanta al 3 y el charles solo marca el contratiempo.
    gordo: [
      { kick: { 0: 1, 3: 0.7, 8: 0.9 }, snare: { 4: 1, 12: 1 },
        hihat: { 2: 0.8, 6: 0.8, 10: 0.8, 14: 0.8 } },
      { kick: { 0: 1, 8: 0.9, 10: 0.8 }, snare: { 4: 1, 11: FANTASMA, 12: 1 },
        hihat: { 2: 0.8, 6: 0.8, 10: 0.8, 14: 0.8, 15: 0.4 } },
    ],
    // El rodado (nu-skool): bombo doble al principio, caja que se retrasa un fantasma, charles casi a semicorcheas.
    // El segundo bombo va en la última semicorchea del primer tiempo (12-25, juez de caras: la carta de nuskool pide el
    // bombo sincopado con golpes de más en 3, 6, 7 u 11; en el paso 2 era una corchea recta y la carta no lo reconocía).
    rodado: [
      { kick: { 0: 1, 3: 0.8, 10: 0.9 }, snare: { 4: 1, 12: 1, 14: FANTASMA },
        hihat: { 0: 0.55, 2: 0.85, 3: 0.35, 4: 0.5, 6: 0.85, 8: 0.55, 10: 0.85, 11: 0.35, 12: 0.5, 14: 0.85 } },
      { kick: { 0: 1, 7: 0.75, 10: 0.9 }, snare: { 4: 1, 9: FANTASMA, 12: 1 },
        hihat: { 0: 0.55, 2: 0.85, 4: 0.5, 6: 0.85, 7: 0.35, 8: 0.55, 10: 0.85, 12: 0.5, 14: 0.85, 15: 0.4 } },
    ],
    // El del rave del 92 (2026-12-06, juez de caras, breakbeat:oldskool): el break de caja con sus fantasmas SOBRE el bombo
    // a negras, que es lo que separa al hardcore de breaks del resto del breakbeat. Sin él, la cara tocaba el bucle que
    // le cayera por número de canción y el bombo a negras no sonaba en ningún compás. Solo de la cara que lo pide.
    rave: [
      { kick: { 0: 1, 4: 0.9, 8: 0.95, 12: 0.9 }, snare: { 4: 1, 7: FANTASMA, 9: FANTASMA, 12: 1 },
        hihat: { 0: 0.5, 2: 0.85, 4: 0.5, 6: 0.85, 8: 0.5, 10: 0.85, 12: 0.5, 14: 0.85 } },
      { kick: { 0: 1, 4: 0.9, 8: 0.95, 12: 0.9 }, snare: { 4: 1, 7: FANTASMA, 12: 1, 15: FANTASMA },
        hihat: { 0: 0.5, 2: 0.85, 4: 0.5, 6: 0.85, 8: 0.5, 10: 0.85, 12: 0.5, 14: 0.85, 15: 0.4 } },
    ],
    // CADA CANCIÓN CON SU BREAK (2026-12-26: funky y oldskool eran las caras que menos cambiaban entre canciones). Los del
    // funky guardan su carta —bombo en el 1 y en el «y» del 2 o del 3, caja en 2 y 4 con fantasmas— y cambian dónde tropieza.
    'funky-doble': [
      { kick: { 0: 1, 6: 0.8, 10: 0.9 }, snare: { 4: 1, 7: FANTASMA, 11: FANTASMA, 12: 1 },
        hihat: { 0: 0.6, 2: 0.8, 3: 0.35, 4: 0.5, 6: 0.8, 8: 0.6, 10: 0.8, 11: 0.35, 12: 0.5, 14: 0.8 } },
      { kick: { 0: 1, 2: 0.7, 10: 0.9 }, snare: { 4: 1, 9: FANTASMA, 12: 1, 14: FANTASMA },
        hihat: { 0: 0.6, 2: 0.8, 4: 0.5, 6: 0.8, 7: 0.35, 8: 0.6, 10: 0.8, 12: 0.5, 14: 0.8 } },
    ],
    'funky-suelto': [
      { kick: { 0: 1, 10: 0.9, 13: 0.65 }, snare: { 1: FANTASMA, 4: 1, 7: FANTASMA, 12: 1 },
        hihat: { 0: 0.7, 4: 0.7, 6: 0.45, 8: 0.7, 12: 0.7, 14: 0.8 } },
      { kick: { 0: 1, 6: 0.8 }, snare: { 4: 1, 9: FANTASMA, 11: FANTASMA, 12: 1 },
        hihat: { 0: 0.7, 4: 0.7, 8: 0.7, 10: 0.45, 12: 0.7, 14: 0.8 } },
    ],
    // El tercero del nu-skool: el bombo se dobla antes de la caja del 4 y el charles corre a semicorcheas, sin swing.
    'rodado-tenso': [
      { kick: { 0: 1, 10: 0.9, 11: 0.75 }, snare: { 4: 1, 7: FANTASMA, 12: 1 }, hihat: CHARLES_DE_MAQUINA },
      { kick: { 0: 1, 6: 0.8, 10: 0.9 }, snare: { 4: 1, 9: FANTASMA, 12: 1, 15: FANTASMA }, hihat: CHARLES_DE_MAQUINA },
    ],
    // Los del electro: es una caja de ritmos, no un break. Sin fantasmas ni swing; lo que cambia es dónde tropieza el bombo.
    'electro-recto': [
      { kick: { 0: 1, 6: 0.9, 10: 0.9 }, snare: { 4: 1, 12: 1 }, hihat: CHARLES_DE_MAQUINA },
      { kick: { 0: 1, 3: 0.85, 6: 0.9, 10: 0.9 }, snare: { 4: 1, 12: 1 }, hihat: CHARLES_DE_MAQUINA },
    ],
    'electro-doble': [
      { kick: { 0: 1, 7: 0.9, 10: 0.9 }, snare: { 4: 1, 12: 1 }, hihat: CHARLES_DE_MAQUINA },
      { kick: { 0: 1, 7: 0.9, 10: 0.9, 11: 0.8 }, snare: { 4: 1, 12: 1, 15: 0.7 }, hihat: CHARLES_DE_MAQUINA },
    ],
    'electro-corto': [
      { kick: { 0: 1, 3: 0.9 }, snare: { 4: 1, 12: 1 }, hihat: CHARLES_DE_MAQUINA },
      { kick: { 0: 1, 3: 0.9, 11: 0.85, 14: 0.8 }, snare: { 4: 1, 12: 1 }, hihat: CHARLES_DE_MAQUINA },
    ],
    // Los otros dos del big beat: el de rock empuja con corcheas de plato; el arrastrado deja el 3 vacío y cae tarde.
    'gordo-de-rock': [
      { kick: { 0: 1, 6: 0.8, 8: 0.9 }, snare: { 4: 1, 12: 1 },
        hihat: { 0: 0.8, 2: 0.6, 4: 0.8, 6: 0.6, 8: 0.8, 10: 0.6, 12: 0.8, 14: 0.6 } },
      { kick: { 0: 1, 6: 0.8, 10: 0.9 }, snare: { 4: 1, 12: 1, 14: FANTASMA },
        hihat: { 0: 0.8, 2: 0.6, 4: 0.8, 6: 0.6, 8: 0.8, 10: 0.6, 12: 0.8, 14: 0.6 } },
    ],
    'gordo-arrastrado': [
      { kick: { 0: 1, 10: 0.95, 11: 0.8 }, snare: { 4: 1, 7: FANTASMA, 12: 1 },
        hihat: { 0: 0.7, 4: 0.7, 8: 0.7, 12: 0.7, 14: 0.5 } },
      { kick: { 0: 1, 2: 0.8, 10: 0.95 }, snare: { 4: 1, 12: 1, 15: FANTASMA },
        hihat: { 0: 0.7, 4: 0.7, 8: 0.7, 12: 0.7 } },
    ],
    // Los otros dos del rave: el partido suelta el bombo a negras uno de cada dos compases y deja correr el break; el
    // corrido lo mantiene y llena el charles.
    'rave-partido': [
      { kick: { 0: 1, 4: 0.9, 8: 0.95, 12: 0.9 }, snare: { 4: 1, 7: FANTASMA, 9: FANTASMA, 12: 1 },
        hihat: { 0: 0.5, 2: 0.85, 4: 0.5, 6: 0.85, 8: 0.5, 10: 0.85, 12: 0.5, 14: 0.85 } },
      { kick: { 0: 1, 2: 0.85, 10: 0.9, 11: 0.8 }, snare: { 4: 1, 7: FANTASMA, 9: FANTASMA, 12: 1, 15: FANTASMA },
        hihat: { 0: 0.6, 2: 0.85, 4: 0.55, 6: 0.85, 8: 0.6, 10: 0.85, 12: 0.55, 14: 0.85 } },
    ],
    'rave-corrido': [
      { kick: { 0: 1, 4: 0.9, 8: 0.95, 12: 0.9 }, snare: { 4: 1, 11: FANTASMA, 12: 1, 14: FANTASMA },
        hihat: { 0: 0.5, 1: 0.3, 2: 0.85, 3: 0.35, 4: 0.5, 6: 0.85, 7: 0.35, 8: 0.5, 9: 0.3, 10: 0.85, 11: 0.35, 12: 0.5, 14: 0.85 } },
      { kick: { 0: 1, 4: 0.9, 8: 0.95, 10: 0.7, 12: 0.9 }, snare: { 4: 1, 7: FANTASMA, 12: 1, 15: FANTASMA },
        hihat: { 0: 0.5, 1: 0.3, 2: 0.85, 3: 0.35, 4: 0.5, 6: 0.85, 8: 0.5, 9: 0.3, 10: 0.85, 11: 0.35, 12: 0.5, 13: 0.35, 14: 0.85 } },
    ],
  };
  const BUCLES_SOLO_DE_SU_CARA = new Set(['medio-tiempo', 'regular', 'amen', 'amen-cortado', 'rave', 'rave-partido', 'rave-corrido', 'funky-doble', 'funky-suelto',
    'rodado-tenso', 'electro-recto', 'electro-doble', 'electro-corto', 'gordo-de-rock', 'gordo-arrastrado']);
  function esBreakbeat(genero) {
    return GENEROS_CON_BREAK_DE_BREAKBEAT.test(String(genero || '').toLowerCase());
  }
  function bucles(genero) {
    return esBreakbeat(genero) ? BUCLES_BREAKBEAT : BUCLES;
  }

  function esJungle(genero) {
    return String(genero || '').toLowerCase() === 'jungle';
  }
  function activo(genero) {
    if (esJungle(genero)) return window.JUNGLE_BREAK_TROCEADO !== false;
    if (esBreakbeat(genero)) return true;   // sin knob propio (tope de knobs): se juzga de oído
    return window.DNB_BREAK_TROCEADO !== false && GENEROS_CON_BREAK_TROCEADO.test(String(genero || '').toLowerCase());
  }
  function charlesDelBucle() {
    return window.DNB_CHARLES_DEL_BUCLE !== false;
  }

  function bucleDeLaCancion(genero) {
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    // LOS BUCLES DE LA CARA (2026-11-12, juez de caras: las seis caras de drum and bass tocaban el bucle que tocara por
    // número de canción —roller, liquid, neuro y jump-up piden el two-step de 0 y 10; halftime, la caja en el 8—). Si la
    // cara declara `buclesDelBreak`, la canción elige entre los suyos; si no, entre todos.
    const receta = typeof window.getActiveSongRecipe === 'function' ? (window.getActiveSongRecipe() || {}) : {};
    const propios = Array.isArray(receta.buclesDelBreak) ? receta.buclesDelBreak.filter((nombre) => bucles(genero)[nombre]) : [];
    // El de medio tiempo, el regular y los dos amen son de la cara que los pide: no entran en el sorteo de las demás.
    const nombres = propios.length ? propios : Object.keys(bucles(genero)).filter((nombre) => !BUCLES_SOLO_DE_SU_CARA.has(nombre));
    // En breakbeat los bucles de la cara van en rueda: a sorteo, el mismo break podía salir varias canciones seguidas.
    if (propios.length && esBreakbeat(genero)) return propios[Math.abs(Math.round(cancion)) % propios.length];
    const indice = window.Semillas && typeof window.Semillas.indiceEstable === 'function'
      ? window.Semillas.indiceEstable(`break-troceado|${genero}|${cancion}`, nombres.length)
      : Math.abs(cancion) % nombres.length;
    return nombres[indice];
  }

  // Un compás del bucle como rejillas de 16 pasos (golpe y velocidad).
  function compasDelBucle(nombre, mitad, genero) {
    const plantilla = bucles(genero)[nombre][mitad];
    const rejilla = {};
    const velocidades = {};
    for (const pista of PISTAS_DEL_BREAK) {
      rejilla[pista] = new Array(16).fill(0);
      velocidades[pista] = new Array(16).fill(0);
      for (const [paso, golpe] of Object.entries(plantilla[pista] || {})) {
        rejilla[pista][Number(paso)] = 1;
        velocidades[pista][Number(paso)] = golpe;
      }
    }
    return { rejilla, velocidades };
  }

  // ── JUNGLE (2026-10-20, tercera pasada) ──────────────────────────────────────────────────────────
  // Jungle no necesita bucles de fuera: ya tiene sus variantes por canción con nombre (amenChop,
  // thinkBreak, halfstepJungle en pattern-configs.js, sonando desde el 10-11) y el bombo y la caja
  // ya eran estables. Lo que faltaba es lo que da nombre al género: medido (3 canciones × 128), el
  // mismo compás 20-30 veces seguidas sin una sola edición, y el charles al azar (58-94 rejillas).
  // Aquí el bucle es la variante de la canción en esa sección (compás A) y una segunda vuelta con dos
  // cajas fantasma sembradas por canción (compás B); el charles es el de la variante, con el
  // contratiempo acentuado. Y se trocea más que el dnb: una edición cada dos compases. Las ediciones
  // no pueden quitar la caja fuerte de la variante (en halfstep va en el 3: un troceo ciego la
  // borraba), así que después de cada una se repone. Knob: window.JUNGLE_BREAK_TROCEADO = false.
  const HUECOS_PARA_FANTASMAS = [7, 9, 14, 15, 2, 11, 5];

  function patronDeLaVariante(genero) {
    const estado = window.state || {};
    const seccion = estado.autoComposerBandSection
      || (typeof window.getAutoComposerSectionKey === 'function' && window.getAutoComposerSectionKey(estado.autoComposerMacroPhase)) || 'verse';
    const deLaCancion = typeof window.getAutoComposerSongDrumPatterns === 'function'
      ? window.getAutoComposerSongDrumPatterns(genero, seccion) : null;
    return deLaCancion || (window.AUTO_COMPOSER_GENRE_PATTERNS || {})[genero] || null;
  }

  function velocidadDelCharles(paso) {
    if (paso % 4 === 2) return 0.85;   // el contratiempo es el que rueda
    return paso % 4 === 0 ? 0.55 : 0.4;
  }

  function compasDeJungle(genero, mitad, patronEntrante) {
    const variante = patronDeLaVariante(genero) || patronEntrante;
    const rejilla = {};
    const velocidades = {};
    for (const pista of PISTAS_DEL_BREAK) {
      const fuente = Array.isArray(variante[pista]) ? variante[pista] : (patronEntrante[pista] || []);
      rejilla[pista] = new Array(16).fill(0);
      velocidades[pista] = new Array(16).fill(0);
      for (let paso = 0; paso < 16; paso++) {
        if (!Number(fuente[paso])) continue;
        rejilla[pista][paso] = 1;
        velocidades[pista][paso] = pista === 'hihat' ? velocidadDelCharles(paso) : 1;
      }
    }
    const compas = { rejilla, velocidades, cajasFijas: rejilla.snare.map((golpe, paso) => (golpe ? paso : -1)).filter((paso) => paso >= 0) };
    if (mitad === 1) {
      const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
      const libres = HUECOS_PARA_FANTASMAS.filter((paso) => !rejilla.kick[paso] && !rejilla.snare[paso]);
      const desde = window.Semillas && typeof window.Semillas.indiceEstable === 'function'
        ? window.Semillas.indiceEstable(`jungle-fantasmas|${cancion}`, Math.max(1, libres.length)) : 0;
      for (let indice = 0; indice < Math.min(2, libres.length); indice++) {
        const paso = libres[(desde + indice) % libres.length];
        rejilla.snare[paso] = 1;
        velocidades.snare[paso] = FANTASMA;
      }
    }
    return compas;
  }

  // GIRO: las dos porciones del primer medio compás vuelven cambiadas de orden en el segundo — la caja
  // del 2 cae en el 3 y el bombo del 1 en el 4, el corte más reconocible del break troceado.
  function girar(compas) {
    for (const pista of PISTAS_DEL_BREAK) {
      for (let paso = 0; paso < 4; paso++) {
        const delSegundoTiempo = compas.velocidades[pista][4 + paso];
        const delPrimerTiempo = compas.velocidades[pista][paso];
        ponerGolpe(compas, pista, 8 + paso, delSegundoTiempo);
        ponerGolpe(compas, pista, 12 + paso, delPrimerTiempo);
      }
    }
  }

  // Tras trocear, la caja fuerte de la variante vuelve a su sitio (sin bombo encima).
  function reponerCajasFijas(compas) {
    for (const paso of compas.cajasFijas || []) {
      if (compas.velocidades.snare[paso] >= 0.9) continue;
      ponerGolpe(compas, 'snare', paso, 1);
      ponerGolpe(compas, 'kick', paso, 0);
    }
  }

  function ponerGolpe(compas, pista, paso, velocidad) {
    compas.rejilla[pista][paso] = velocidad > 0 ? 1 : 0;
    compas.velocidades[pista][paso] = velocidad;
  }

  // El build y el pico rellenan el charles con semicorcheas suaves: más velocidad sin otra forma.
  function rellenarElCharles(compas) {
    for (let paso = 0; paso < 16; paso++) {
      if (!compas.rejilla.hihat[paso]) ponerGolpe(compas, 'hihat', paso, CHARLES_DE_RELLENO);
    }
  }

  // TROCEO: la segunda mitad es la primera otra vez, pero con la porción del 2 en el 4, para que la
  // caja siga en su sitio y lo que cambie sea el tropiezo del bombo. El charles va con su trozo.
  function trocear(compas) {
    for (const pista of PISTAS_DEL_BREAK) {
      for (let paso = 0; paso < 4; paso++) {
        ponerGolpe(compas, pista, 8 + paso, compas.velocidades[pista][paso]);
        ponerGolpe(compas, pista, 12 + paso, compas.velocidades[pista][4 + paso]);
      }
    }
  }

  // REDOBLE: el último tiempo (o los dos últimos) es caja a semicorcheas que crece, sin bombo.
  function redoblar(compas, desdePaso) {
    const pasos = 16 - desdePaso;
    for (let paso = desdePaso; paso < 16; paso++) {
      ponerGolpe(compas, 'kick', paso, 0);
      ponerGolpe(compas, 'snare', paso, 0.45 + 0.55 * ((paso - desdePaso + 1) / pasos));
    }
  }

  // TARTAMUDEO: el primer golpe del compás se repite a corcheas en la segunda mitad y la cierra un
  // redoble corto: el sampler atascado justo antes de que vuelva la frase. El charles sube a
  // semicorcheas en esa segunda mitad, de suave a fuerte, como si el trozo se acelerara.
  function tartamudear(compas, conCharles) {
    for (let paso = 8; paso < 16; paso++) {
      const golpe = paso % 2 === 0 && paso < 12;
      ponerGolpe(compas, 'kick', paso, golpe ? 0.85 : 0);
      ponerGolpe(compas, 'snare', paso, 0);
      if (conCharles) ponerGolpe(compas, 'hihat', paso, 0.35 + 0.55 * ((paso - 7) / 8));
    }
    redoblar(compas, 12);
  }

  /**
   * El compás del break para este género y compás de canción. Devuelve el patrón con bombo, caja y
   * (si DNB_CHARLES_DEL_BUCLE) charles sustituidos, con sus velocidades, o el mismo patrón si el break
   * troceado no aplica.
   */
  function aplicarAlPatron(patron, genero) {
    if (!patron || !activo(genero)) return patron;
    const estado = window.state || {};
    const compasEnCancion = Math.max(0, Math.round(Number(estado.autoComposerBarEnCancion) || 0));
    const posicion = compasEnCancion % 16;
    const fase = String(estado.autoComposerMacroPhase || '').toLowerCase();
    const jungle = esJungle(genero);
    const nombre = jungle ? 'variante' : bucleDeLaCancion(genero);
    const compas = jungle ? compasDeJungle(genero, compasEnCancion % 2, patron) : compasDelBucle(nombre, compasEnCancion % 2, genero);
    // En jungle el charles siempre es el del bucle (la variante ya trae su densidad: sin relleno).
    const conCharles = jungle || charlesDelBucle();
    if (!jungle && conCharles && /^(build|peak|drop|final)$/.test(fase)) rellenarElCharles(compas);
    let edicion = 'bucle';
    // EL BREAK QUE NO SE TROCEA (2026-11-12, juez de caras: el techstep pide «≥80 % de compases iguales, fantasmas ≤1» y el
    // troceo editaba 6 de cada 16 compases). `breakFijo` en la cara: solo el tartamudeo que cierra la frase de 16.
    const recetaDelBreak = typeof window.getActiveSongRecipe === 'function' ? (window.getActiveSongRecipe() || {}) : {};
    if (recetaDelBreak.breakFijo === true) {
      if (posicion === 15) { tartamudear(compas, conCharles); edicion = 'tartamudeo'; }
    } else if (posicion === 15) { tartamudear(compas, conCharles); edicion = 'tartamudeo'; } else if (posicion === 7) { redoblar(compas, 12); edicion = 'redoble'; } else if (posicion === 3 || posicion === 11) {
      if (fase === 'build') { redoblar(compas, 14); edicion = 'redoble corto'; } else { trocear(compas); edicion = 'troceo'; }
    } else if (jungle && (posicion === 5 || posicion === 13)) { girar(compas); edicion = 'giro'; }
    if (jungle && /^(troceo|giro|tartamudeo)$/.test(edicion)) reponerCajasFijas(compas);
    estado.__breakTroceado = { bucle: nombre, edicion, compas: compasEnCancion };
    const conElBreak = {
      ...patron,
      kick: compas.rejilla.kick,
      snare: compas.rejilla.snare,
      kickVelocity: compas.velocidades.kick,
      snareVelocity: compas.velocidades.snare,
    };
    if (conCharles) {
      conElBreak.hihat = compas.rejilla.hihat;
      conElBreak.hihatVelocity = compas.velocidades.hihat;
      // Cerrado en todo el bucle: si no, se quedaba la apertura que hubiera dejado otro patrón.
      conElBreak.hihatOpenness = new Array(16).fill(0);
    }
    return conElBreak;
  }

  // En el compás donde el break se edita, la edición ES el relleno: el redoble genérico encima metía
  // bombos dentro del tartamudeo (medido en el compás 47). En los compases de bucle los rellenos pasan
  // (acuse del timón, final, cambio de sección fuera de la junta).
  function cedeElRelleno(genero) {
    if (!activo(genero)) return false;
    const estado = window.state || {};
    const marca = estado.__breakTroceado;
    return !!marca && marca.edicion !== 'bucle'
      && marca.compas === Math.max(0, Math.round(Number(estado.autoComposerBarEnCancion) || 0));
  }

  window.BreakTroceado = { activo, aplicarAlPatron, cedeElRelleno, bucleDeLaCancion, BUCLES, BUCLES_BREAKBEAT };
})();
