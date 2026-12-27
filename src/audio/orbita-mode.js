/**
 * MODO ÓRBITA 🛰 — género VIRTUAL sobre ingravidez, el ESPEJO de sueño:
 * donde sueño RESTA (aplana clímax para dormir), órbita SUMA PULSO — el viaje
 * espacial de ingravidez (space-motion, melodía fantasmal, drones, paleta)
 * intacto, pero con corazón bailable: kick 4/4 redondo, hats etéreos, bajo
 * con groove y 126-140 BPM. La referencia era dub techno / ambient house
 * (el dub techno berlinés y el ambient house británico); desde 2026-07-29 tiene además una cara DURA con
 * influencias de dark (receta `orbita-oscura`) — baile envuelto en niebla, pero
 * con suelo de club oscuro cuando toca.
 *
 * Mismo contrato que sueño (ver ingravidez-sleep-mode.js): el setter de la UI
 * reescribe 'orbita'→'ingravidez' + enciende autoComposerOrbitaMode; los ~500
 * lookups por género ven ingravidez (cero config duplicada) y los consumidores
 * puntuales consultan window.isIngravidezOrbitaMode():
 *  - reroll: recetas propias (ORBITA_RECIPES) pisan la rotación de ingravidez
 *  - run-bar: rango de tempo 126-140 + applyOrbitaDrums (kick/hats por compás)
 *  - refresh-managed-clip-midi: el BAJO se genera con el idioma deephouse
 * Las recetas llevan su propio ghost.
 */
(function () {
  'use strict';

  function isIngravidezOrbitaMode() {
    const st = window.state;
    if (!st || !st.autoComposerOrbitaMode) return false;
    // Cinturón: solo aplica sobre ingravidez (el género del que hereda).
    return String(st.autoComposerGenre || '').toLowerCase() === 'ingravidez';
  }
  window.isIngravidezOrbitaMode = isIngravidezOrbitaMode;

  // DUCK DEL COLCHÓN AMBIENTAL EN ÓRBITA — knob de A/B, default NEUTRO (07-12):
  // la queja era "bajo y percusión muy tapados"; la sonda LIMPIA (apagar capas
  // SIN tocar faders) midió que atmósfera+psicoactiva+dron aportan ~0 dB al RMS
  // total en groove → el colchón NO entierra por energía. Se deja el mecanismo
  // (lo consultan atmosphere/psychoactive/drone-layer) con default 1 porque el
  // RMS no es percepción: si el shimmer de 1-3 kHz ENMASCARA el kick al oído,
  // window.ORBITA_AMBIENT (0..1) es la palanca para el A/B en vivo; el valor
  // por defecto deja espacio para el viaje, pero cede el centro al groove.
  // GOTCHA de sondas: "mutear faders" NO aísla el colchón — el auto-mix por rol
  // repone los pisos cada compás; medir contribución = apagar la FUENTE.
  window.orbitaAmbientDuck = function () {
    if (!isIngravidezOrbitaMode()) return 1;
    const knob = Number(window.ORBITA_AMBIENT);
    return Number.isFinite(knob) ? Math.max(0, Math.min(1, knob)) : 0.78;
  };

  // Rango de tempo del modo (ingravidez vive casi parada; órbita camina).
  // 124-132 → 126-140 (2026-07-29, "más hard, que se acerque a los géneros duros"). El techo
  // de 132 dejaba a órbita en house incluso con la receta más viva; 140 es el territorio del
  // dark techno, y como el BPM de cada receta es una FRACCIÓN del rango, las tres hipnóticas
  // siguen cayendo en la zona baja (126-134) y solo `orbita-oscura` —bpm [0.78, 1.0]— sube
  // de verdad. El suelo baja 2 para no perder el groove espacial de las lentas.
  window.ORBITA_TEMPO_RANGE = { min: 128, max: 144 };   // 126-140→128-144 (08-24 "más techno": el club vive en 130-140)

  // RELOJ MAESTRO DE LA OLEADA (oído 07-07 "le falta ir en conjunto, la misma
  // lógica"): antes cada capa respiraba con su arco (pads ola de 8, bajo frase de
  // 4, coro/hats oleada de 16) = tres relojes compitiendo. Estos helpers dan la
  // MISMA oleada de 16 compases a cualquier escritor, calculada por POSICIÓN
  // ABSOLUTA de compás (determinista: los clips se escriben por adelantado y aun
  // así aterrizan en fase con lo que suena). Los usan: orbita-ritual-layer (coro/
  // riser), applyOrbitaDrums (hats/gap), refresh-managed-clip-midi (pads y bajo).
  function orbitaWaveCycleLen() {
    const knob = Number(window.ORBITA_WAVE_BARS);
    return Number.isFinite(knob) ? Math.max(4, Math.min(64, Math.round(knob))) : 16;
  }
  window.orbitaWaveCycleLen = orbitaWaveCycleLen;
  window.orbitaWave01AtBar = function (absoluteBar) {
    const len = orbitaWaveCycleLen();
    const cycleBar = ((Math.round(absoluteBar) % len) + len) % len;
    return len > 1 ? cycleBar / (len - 1) : 1;
  };
  // ¿Es el compás del SILENCIO pre-drop (el último del ciclo)? Todas las capas
  // deben respirar ese hueco juntas — ahí está el "ir a una".
  window.orbitaIsPreDropBar = function (absoluteBar) {
    const len = orbitaWaveCycleLen();
    return ((Math.round(absoluteBar) % len) + len) % len === len - 1;
  };
  // ¿Compás de BLOOM (apertura tras el silencio)? Los 2 primeros del ciclo.
  window.orbitaIsBloomBar = function (absoluteBar) {
    const len = orbitaWaveCycleLen();
    return (((Math.round(absoluteBar) % len) + len) % len) <= 1;
  };

  // Recetas de órbita: pisan la rotación de ingravidez (nocturno/abismo/…)
  // cuando el modo está ON. Ghost con MÁS presencia que ingravidez (la melodía
  // fantasmal es protagonista sobre el pulso) pero deriva contenida.
  // FRÍO Y VACÍO (2026-11-02, «oscuro, frío, espacial, vacío»): fuera `arpPsy` en las cinco caras que lo llevaban, porque el arpegio
  // era otra línea melódica, y fuera `wt-pad-vocal`, que es un coro humano y calienta. La vuelta atrás está en git.
  // BAJO QUE SE OYE (2026-11-02, «apenas se oye», sobre todo en profunda): `sub` es un seno puro y en altavoces normales desaparece; reese lleva armónicos.
  // LOS TRES BLEEPS (2026-11-02): el lead de órbita ya no canta, computa (computo-de-nave.js), y el leadPool son voces de
  // máquina; la primera de cada lista marca la cara: módem en las duras, baliza en las de viaje, bleep en las de pista.
  // Cada receta lleva su PALETA DE LEAD 100% synth (leadPool, oído 07-06: "las
  // flautas suenan muy terrenales — busco espacial, sideral, galáctico"): los
  // presets orbita-* son timbres que ningún instrumento terrestre produce
  // (get-config.js) y getLeadPalette los sirve al sorteo en vez de harp/flute.
  // Energías recortadas ~1 dB (07-06 "suena sucio"): el multiplicador calentaba
  // velocidades/densidades de TODA la mezcla contra la red de seguridad del máster.
  // BAJO POR RECETA (oído 07-07 "se oye el bajo todo el rato igual, ¿de cuerda?"):
  // el bajo caía al banco REAL bass-electric (cuerda terrenal, medido en consola) y
  // el idioma deephouse + progresión drone lo clavaban en la MISMA nota. Cada receta
  // lleva ahora su TIMBRE synth (bassBank: sub/reese/acid — el consumidor es la rama
  // bassBank de getGenreTrackInstrument, la misma de las recetas árabes) y su IDIOMA
  // (bassIdiom: 'deephouse' redondo o 'trance' rodante con acentos de octava que
  // rotan — el hipnótico que se mueve; lo lee refresh-managed-clip-midi).
  // + DARK Y VIDILLA (oído 07-07): cada receta FIJA su escala (pin `scale`, misma
  // rama que los lamentos celtas) hacia lo oscuro-modal — aeolian/dorian/phrygian/
  // harmonicMinor — en vez de heredar el pool brillante de ingravidez (lydian/major
  // rompían el misterio). Amanecer queda SIN pin: es la luminosa, el contraste.
  // EMOCIÓN POR CARA (2026-07-29, "órbita no parece tener narrativa, intención,
  // variación"): las OCHO recetas llevaban `emocion: 'hipnotico'`. Los subgéneros existían
  // —cada una con su progresión, bajo, escala y ghost— pero el EmotionDirector recibía
  // siempre la misma clave, así que todas las canciones salían con el mismo carácter: por
  // eso el conjunto se percibe sin variación aunque por dentro sean distintas. Ahora cada
  // cara declara la emoción que ya describía su comentario.
  //
  // OJO al vocabulario: el EmotionDirector solo conoce CINCO claves —danza, lamento, aire,
  // himno, hipnotico (PERFILES_EMOCION)— y NO 'asombro'/'serenidad'/'nostalgia', que sí
  // aparecen en recetas de otros géneros y ahí no hacen nada. Se usan solo las válidas:
  //   hipnotico (profunda, oscura) · aire (amanecer, lisérgica)
  //   himno (interestelar, portal — tension 1.08, las que ELEVAN)
  //   danza (pista, groove — tension y densidad al máximo: las de bailar)
  // INTENCIÓN POR CARA (2026-09-21). El default del género ya llega bien desde que
  // claveGeneroVirtual resolvió lo de los virtuales —órbita recibe "hipnotica" y no la
  // "intima" de ingravidez—, pero las DIEZ caras compartían esa única intención, y van de
  // 'amanecer' a 'rave'. La intención manda el idioma melódico (densidad, célula, salto,
  // repetición, hueco) además del rubato, así que una cara de nave y una de rave escribían
  // las notas igual. Mismo hueco que el censo del 09-03 cerró en chillFamily, y la misma
  // causa: mecanismo bien hecho, tabla a medio poblar.
  // No se elige a ojo: se deriva de la `emocion` que cada cara YA declara —hipnotico→hipnotica,
  // aire→intima, himno→epica, danza→festiva, y visceral para las dos que rompen (warehouse y
  // rave, las de tensión y densidad al máximo).
  // EL ARPEGIO PSICODÉLICO (2026-09-27, oído: "va bien encaminado pero le falta algo más como de
  // trance o de algo psychedelic"). La pista `arp` existía en órbita (pluck, fader 0,82) y NO tenía
  // ni un clip: el plano de pistas de ingravidez son cuatro (lead/pad/chords/strings). Las caras con
  // `arpPsy` la reciben (composer-track-blueprints.js) y la escribe el TranceArp de psy/goa
  // (electronica-que-pulsa.js, firma por cara en ARP_POR_RECETA): el rodillo de semicorcheas que
  // es el viaje de goa. Las caras de pista, de nave y de amanecer se quedan sin él a propósito.
  window.ORBITA_RECIPES = [
    { name: 'orbita-profunda', sucesos: true, bancos: { pad: 'wt-pad-oscuro', chords: 'pad', strings: 'wt-pad-oscuro' }, hermanos: { pad: ['wt-pad-oscuro', 'darkpad'], chords: ['pad'], strings: ['wt-pad-oscuro', 'wt-pad-pulso'] }, emocion: 'hipnotico', intencion: 'hipnotica', bpm: [0.45, 0.75], energy: 1.04, intensity: 1.0, progression: 'drone',
      leadPool: ['orbita-baliza', 'orbita-bleep', 'orbita-modem', 'orbita-bloop'], bassBank: 'reese', bassIdiom: 'deephouse', scale: 'aeolian',
      ghost: { presenceLo: 0.4, presenceHi: 0.72, drift: 0.32, dissonance: 0.05, breath: 0.26 } },
    { name: 'orbita-amanecer', sucesos: true, bancos: { pad: 'wt-pad-oscuro', chords: 'pad', strings: 'darkpad' }, hermanos: { pad: ['wt-pad-oscuro', 'wt-pad-pulso'], chords: ['pad'], strings: ['darkpad', 'wt-pad-oscuro'] }, emocion: 'aire', intencion: 'intima', bpm: [0.3, 0.6], energy: 0.96, intensity: 0.92, progression: 'ethereal',
      leadPool: ['orbita-baliza', 'orbita-bleep', 'orbita-baliza', 'orbita-bloop'], bassBank: 'reese', bassIdiom: 'deephouse',
      ghost: { presenceLo: 0.45, presenceHi: 0.78, drift: 0.22, dissonance: 0.03, breath: 0.3 } },
    // (supersaw global FUERA de los pools: su amp 0.72 es de trance y en órbita
    // apilaba +5 dB de pico — la paleta orbita-* tiene amps propios recalibrados.)
    { name: 'orbita-interestelar', sucesos: true, bancos: { pad: 'wt-pad-pulso', chords: 'pad', strings: 'darkpad', arp: 'wt-pluck' }, hermanos: { pad: ['wt-pad-pulso', 'wt-pad-oscuro'], chords: ['pad'], strings: ['darkpad', 'wt-pad-oscuro'] }, emocion: 'himno', intencion: 'epica', bpm: [0.6, 0.95], energy: 1.08, intensity: 1.04, progression: 'modal',
      leadPool: ['orbita-bleep', 'orbita-baliza', 'orbita-modem', 'orbita-bloop'], bassBank: 'reese', bassIdiom: 'trance', scale: 'dorian',
      ghost: { presenceLo: 0.42, presenceHi: 0.72, drift: 0.42, dissonance: 0.08, breath: 0.22, orbitChance: 0.2 } },
    // ÓRBITA OSCURA (2026-07-29, pedido: "más hard, que se acerque a los géneros duros,
    // con influencias de dark"). Las otras tres son hipnóticas y house-espaciales: ninguna
    // empuja. Esta es la cara DURA de la órbita y toma de dark lo que lo hace dark, no solo
    // más volumen:
    //   · progresión `technoDark` en vez de drone/ethereal/modal — hay MOVIMIENTO armónico
    //     oscuro debajo, no un colchón quieto.
    //   · `infernalbass` en vez de sub/reese: el bajo con cuerpo y filo de los duros.
    //   · el stab industrial en el pool del lead, junto al pulse (el más rítmico de la
    //     paleta sideral) — un lead que PEGA en vez de flotar.
    //   · frigia: la escala de la electrónica dura (dark/gabber/industrial la usan).
    //   · el tramo ALTO del tempo (0.78-1.0 del rango) y la energía más alta de las cuatro.
    // El fantasma baja de presencia y sube de disonancia: menos vapor, más filo. Sigue
    // siendo órbita —el viaje, la oleada de 16 compases y el pre-drop no se tocan—, pero
    // con el suelo de un club oscuro debajo.
    { name: 'orbita-oscura', sucesos: true, bancos: { pad: 'wt-pad-oscuro', chords: 'darkpad', strings: 'wt-pad-oscuro', arp: 'electro-arp' }, hermanos: { pad: ['wt-pad-oscuro'], chords: ['darkpad'], strings: ['wt-pad-oscuro', 'wt-pad-pulso', 'pad'] }, emocion: 'hipnotico', intencion: 'hipnotica', bpm: [0.78, 1.0], energy: 1.16, intensity: 1.12, progression: 'modal', progresionPropia: true, esVamp: true /* 12-22, juez: carta «frigio, casi sin acordes, ≤2 por 16» y sonaban 3 */, marchasDelBajo: { desdeNotas: 5, segundaMenorCada: 4 } /* y el bajo reciclaba sus últimos 24 compases; la ♭2 frigia no la tocaba nadie */,
      leadPool: ['orbita-modem', 'orbita-bleep', 'orbita-baliza'], bassBank: 'infernalbass', bassIdiom: 'trance', bajoDelPico: 'galope', scale: 'phrygian',
      ghost: { presenceLo: 0.28, presenceHi: 0.55, drift: 0.34, dissonance: 0.30, breath: 0.14 } },
    // LA LOCURA (oído 07-06: "busco un poco de locura"): deriva fuerte que
    // desvaría sin romper la tonalidad, roces disonantes fantasmales, la
    // melodía muy presente y el tempo arriba — el viaje lisérgico.
    { name: 'orbita-lisergica', sucesos: true, bancos: { pad: 'wt-pad-pulso', chords: 'wt-pad-oscuro', strings: 'wt-pad-oscuro', arp: 'wt-pluck' }, hermanos: { pad: ['wt-pad-pulso', 'pad'], chords: ['wt-pad-oscuro', 'darkpad'], strings: ['wt-pad-oscuro'] }, emocion: 'aire', intencion: 'hipnotica', bpm: [0.75, 1.0], energy: 1.14, intensity: 1.08, progression: 'modal',
      leadPool: ['orbita-modem', 'orbita-baliza', 'orbita-bleep', 'orbita-bloop'], bassBank: 'acid', bassIdiom: 'trance', bajoDelPico: 'galope', scale: 'phrygian',
      ghost: { presenceLo: 0.5, presenceHi: 0.85, drift: 0.55, dissonance: 0.16, breath: 0.12, orbitChance: 0.3 } },
    // EL PORTAL (petición 07-07 "misticismo, épica, escalofrío"): la más ceremonial —
    // pedal de drone (el suelo del ritual), la melodía fantasmal MUY presente orbitando
    // en quinta/octava (consonante: aquí el roce no es locura sino liturgia). Con el
    // coro espectral y la oleada de 16 compases (orbita-ritual-layer) forma el trance
    // místico completo: subida → apertura → la voz que entra y resuelve.
    { name: 'orbita-portal', sucesos: true, pitidosQueOrbitan: true /* 12-26, su firma: saltos de 5ª y 8ª (computo-de-nave.js) */, bancos: { pad: 'wt-pad-oscuro', chords: 'wt-pad-oscuro', strings: 'wt-pad-pulso', arp: 'pluck' }, hermanos: { pad: ['wt-pad-oscuro', 'pad'], chords: ['wt-pad-oscuro', 'darkpad'], strings: ['wt-pad-pulso'] }, emocion: 'himno', intencion: 'epica', bpm: [0.8, 1.0], energy: 1.12, intensity: 1.08, progression: 'drone',
      leadPool: ['orbita-baliza', 'orbita-bleep', 'orbita-modem', 'orbita-bloop'], bassBank: 'reese', bassIdiom: 'trance', bajoDelPico: 'galope', scale: 'harmonicMinor',
      ghost: { presenceLo: 0.55, presenceHi: 0.9, drift: 0.4, dissonance: 0.1, breath: 0.14, orbitChance: 0.35, orbitIntervals: [7, 12] } },
    // LA PISTA (oído 07-15 "quiero que sea bailable, no trance pero SÍ tan bailable y orbital"):
    // space-disco menor — progresión deepHouse que SE MUEVE (i-VII-VI-VII, no drone), bajo FUNK
    // sincopado con ghosts (el groove que faltaba), lead pulsante primero. Es la cara pista de
    // baile de la órbita: dorian, energía arriba, deriva contenida (el baile pide ancla).
    { name: 'orbita-pista', sucesos: true, bancos: { pad: 'pad', chords: 'wt-pad-pulso', strings: 'darkpad' }, hermanos: { pad: ['pad', 'wt-pad-oscuro'], chords: ['wt-pad-pulso'], strings: ['darkpad', 'wt-pad-oscuro'] }, emocion: 'danza', intencion: 'festiva', bpm: [0.55, 0.9], energy: 1.12, intensity: 1.06, progression: 'deepHouse',
      leadPool: ['orbita-bleep', 'orbita-modem', 'orbita-baliza'], bassBank: 'reese', bassIdiom: 'funk', scale: 'dorian',
      ghost: { presenceLo: 0.45, presenceHi: 0.75, drift: 0.25, dissonance: 0.04, breath: 0.18, orbitChance: 0.15 } },
    // Segunda cara bailable: el rolling limpio con progresión que camina (la que ya funcionaba
    // en interestelar pero con deepHouse en vez de modal = más vaivén armónico).
    { name: 'orbita-groove', sucesos: true, bancos: { pad: 'wt-pad-oscuro', chords: 'darkpad', strings: 'wt-pad-pulso' }, hermanos: { pad: ['wt-pad-oscuro'], chords: ['darkpad', 'wt-pad-oscuro'], strings: ['wt-pad-pulso', 'pad'] }, emocion: 'danza', intencion: 'festiva', bpm: [0.5, 0.85], energy: 1.08, intensity: 1.02, progression: 'deepHouse',
      leadPool: ['orbita-bleep', 'orbita-baliza', 'orbita-modem', 'orbita-bloop'], bassBank: 'reese', bassIdiom: 'deephouse', ataquesDelBajoHasta: 8, scale: 'aeolian',
      ghost: { presenceLo: 0.42, presenceHi: 0.72, drift: 0.28, dissonance: 0.04, breath: 0.2 } },
    // WAREHOUSE (08-24 "más techno en órbita"): la cara TECHNO PURO — el pedal
    // i-i-i-bVII de technoMinimal (hipnosis de nave de carga, no drama armónico),
    // el stab industrial delante, infernalbass y el fantasma casi apagado: aquí no
    // flota nada, MACHACA. Sigue en la nave (paleta orbita-*, oleada, sonar), pero
    // es la sala de máquinas: el tramo alto del tempo y la energía máxima.
    { name: 'orbita-warehouse', bancos: { pad: 'darkpad', chords: 'wt-pad-oscuro', strings: 'wt-pad-oscuro' }, hermanos: { pad: ['darkpad'], chords: ['wt-pad-oscuro'], strings: ['wt-pad-oscuro', 'wt-pad-pulso', 'pad'] }, emocion: 'danza', intencion: 'visceral', bpm: [0.75, 1.0], energy: 1.2, intensity: 1.16, progression: 'technoMinimal', progresionPropia: true, esVamp: true /* 12-26, juez de caras: su carta es este pedal, i-i-i-bVII, y sonaba la bolsa de ingravidez (3 raíces por 4 compases) */,
      leadPool: ['orbita-modem', 'orbita-bleep', 'orbita-baliza'], bassBank: 'infernalbass', bassIdiom: 'trance', bajoDelPico: 'galope', scale: 'aeolian',
      ghost: { presenceLo: 0.22, presenceHi: 0.45, drift: 0.25, dissonance: 0.10, breath: 0.08 } },
    // RAVE SIDERAL (08-24 "goa/synthwave/EDM, machacón y cañero"): aquí la identidad
    // deja de ser "ambient con beat" y pasa a trance ácido de nave. GoaTrance en armonía,
    // acid bass, pulso y shimmer como lead, fantasma bajo para no ablandar el centro.
    { name: 'orbita-rave', sucesos: true, pelea: true /* 12-26, «más macarra»: las máquinas se pelean y el bajo del pico toca lo que dicen (orbita-pelea.js) */, bancos: { pad: 'wt-pad-pulso', chords: 'pad', strings: 'wt-pad-oscuro', arp: 'electro-arp' }, hermanos: { pad: ['wt-pad-pulso'], chords: ['pad', 'wt-pad-oscuro'], strings: ['wt-pad-oscuro', 'darkpad'] }, emocion: 'danza', intencion: 'visceral', bpm: [0.86, 1.0], energy: 1.24, intensity: 1.2, progression: 'goaTrance',
      leadPool: ['orbita-modem', 'orbita-bleep', 'orbita-baliza'], bassBank: 'acid', bassIdiom: 'trance', bajoDelPico: 'galope', scale: 'phrygian',
      ghost: { presenceLo: 0.18, presenceHi: 0.38, drift: 0.18, dissonance: 0.12, breath: 0.06, orbitChance: 0.15 } },
  ];
  // LA PALETA ES DE LA CARA (2026-10-31, auditoría de caras: las 10 caras con los mismos 7 timbres en las 30 canciones,
  // timbre 0,00 y pista↔groove a 0,05). Sin `bancos`, TimbresHermanos no tenía nada que variar y mandaba
  // ORBITA_TRACK_INSTRUMENTS. Solo pads y pulsados: órbita sostiene sus acordes y un stab corto dejaría agujeros.
  // `hermanos` reparte los cinco pads en listas DISJUNTAS por pista: sorteadas por separado, pad y acordes coincidían en 5
  // de 30 canciones (dos pistas al unísono) y las caras oscuras acababan con el pad claro.
  // PESO BAILABLE (oído 07-15 "sigue sin ser bailable"): las caras de PISTA entran DOBLE en el
  // sorteo (4 de 9) — órbita es música cósmica de baile con paréntesis de viaje, no al revés.
  window.ORBITA_RECIPES.push(
    window.ORBITA_RECIPES[window.ORBITA_RECIPES.length - 3],
    window.ORBITA_RECIPES[window.ORBITA_RECIPES.length - 2],
    window.ORBITA_RECIPES[window.ORBITA_RECIPES.length - 1],
    window.ORBITA_RECIPES[window.ORBITA_RECIPES.length - 1]);

  // ── ARCO DE MISIÓN (2026-08-24, "más sentido") ────────────────────────────────
  // Órbita rotaba 9 recetas sin orden: canciones sueltas, no un viaje. Ahora cada
  // 4 canciones cuentan UNA misión: DESPEGUE (baile pleno, la nave arranca) →
  // CRUCERO (hipnosis profunda, el viaje) → ANOMALÍA (la cara dura: algo va mal —
  // kick roto, frigio, el sonar acelerado) → REENTRADA (portal/amanecer: la vuelta,
  // se abre el cielo). El oyente que se quede 4 canciones oye una historia con
  // planteamiento, nudo y desenlace.
  const FASES_MISION = ['despegue', 'crucero', 'anomalia', 'reentrada'];
  // Con la misión encendida (el defecto) ESTA tabla es el único sorteo: una receta que no
  // esté aquí no suena nunca. Hasta el 09-09 'profunda', 'amanecer' y 'groove' no estaban
  // (tres caras muertas) y 'rave' salía en las cuatro fases — el primer vuelo era
  // rave→rave→oscura→portal, y la "reentrada portal/amanecer" del comentario no tenía
  // amanecer. Cada fase lleva ahora sus tres caras y la primera de cada lista (vuelo 0)
  // sigue siendo la dura que pidió el 08-24: rave→warehouse→oscura→portal.
  const RECETAS_POR_FASE = {
    despegue: ['orbita-rave', 'orbita-pista', 'orbita-groove'],
    crucero: ['orbita-warehouse', 'orbita-interestelar', 'orbita-profunda'],
    anomalia: ['orbita-oscura', 'orbita-lisergica', 'orbita-rave'],
    reentrada: ['orbita-portal', 'orbita-amanecer', 'orbita-pista'],
  };
  window.getOrbitaMision = function () {
    const numeroCancion = Math.abs(Number((window.state || {}).autoComposerSongCounter) || 0);
    return { fase: FASES_MISION[numeroCancion % 4], vuelo: Math.floor(numeroCancion / 4) };
  };
  window.orbitaRecetaParaCancion = function (numeroCancion) {
    const mision = window.getOrbitaMision();
    if (!mision) return window.ORBITA_RECIPES[numeroCancion % window.ORBITA_RECIPES.length];
    const nombres = RECETAS_POR_FASE[mision.fase];
    const nombre = nombres[mision.vuelo % nombres.length];   // alterna cara por vuelo
    return window.ORBITA_RECIPES.find((r) => r.name === nombre) || window.ORBITA_RECIPES[0];
  };

  // FIRMA MUSICAL: el pulso orbital no depende solo del timbre. Cada receta
  // conserva una celula de bajo reconocible que puede transponerse y respirar
  // con sus acordes sin repetir una melodia fija.
  window.getOrbitaSignature = function () {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    const nombre = String(receta.name || '').toLowerCase();
    if (/pista/.test(nombre)) return { steps: [0, 6, 10, 14], intervals: [0, 7, 10, 7] };
    if (/groove/.test(nombre)) return { steps: [0, 3, 8, 11], intervals: [0, 0, 7, 10] };
    if (/oscura/.test(nombre)) return { steps: [0, 3, 8, 12], intervals: [0, 3, 7, 10] };
    if (/warehouse/.test(nombre)) return { steps: [0, 4, 8, 12], intervals: [0, 0, 0, 12] };   // pedal machacón, la octava como único adorno
    if (/rave/.test(nombre)) return { steps: [0, 3, 6, 9, 12, 15], intervals: [0, 0, 7, 0, 12, 7] };   // rodillo goa: semicorchea con acento de octava
    if (/lisergica/.test(nombre)) return { steps: [0, 6, 9, 14], intervals: [0, 7, 10, 12] };
    return { steps: [0, 8], intervals: [0, 7] };
  };

  // Pistas de APOYO también siderales: la tabla fija de ingravidez sirve cello real
  // (strings) y arpa real (arp) — terrenales. getGenreTrackInstrument consulta este
  // mapa ANTES del sorteo cuando órbita está ON. El lead NO está aquí a propósito
  // (lo decide el leadPool de la receta vía sessionLeadPreset).
  window.ORBITA_TRACK_INSTRUMENTS = {
    strings: 'darkpad',
    arp: 'pluck',
    guitar_rhythm: 'pad',
  };

  // PULSO por compás (llamado desde run-bar, como applyCeltaDrums): kick 4/4
  // REDONDO y contenido (el de dub/deep, no el de techno duro — si pega, mata
  // la ingravidez) + hats etéreos con 3 variantes por canción. Sin caja/clap.
  // Al salir del modo, los charles abiertos de órbita no se quedan en el género siguiente (ver charlesAbiertosDeOrbita).
  function soltarHatsDeOrbita(state) {
    if (!state.__orbitaHatsAbiertos) return;
    state.__orbitaHatsAbiertos = false;
    if (typeof window.resetHihatOpenness === 'function') { try { window.resetHihatOpenness(); } catch (e) { window.RedDeFallos?.avisar(e, 'noop'); } }
  }

  // CONTRASTE DE LA MISIÓN (2026-10-21): la dureza por fase de la misión (ver el comentario en applyOrbitaDrums).
  const DUREZA_POR_FASE = { despegue: 0.75, crucero: 0.9, anomalia: 1, reentrada: 0.6 };
  function durezaDeLaMision(misionDrums, durezaBase, contraste) {
    if (!misionDrums) return durezaBase;
    if (!contraste) return misionDrums.fase === 'anomalia' ? 1 : (misionDrums.fase === 'reentrada' ? Math.min(durezaBase, 0.6) : durezaBase);
    return Math.min(DUREZA_POR_FASE[misionDrums.fase] ?? durezaBase, misionDrums.fase === 'anomalia' ? 1 : Math.max(durezaBase, DUREZA_POR_FASE[misionDrums.fase] ?? 0));
  }

  // CHARLES ABIERTO A CONTRATIEMPO (2026-10-21, «le falta hard»): ver el comentario en su llamada, en applyOrbitaDrums.
  function charlesAbiertosDeOrbita(state, hatsEnCresta, misionDrums, dureza) {
    if (window.ORBITA_HATS_ABIERTOS === false || !Array.isArray(state.hihatOpenness)) return;
    const abiertoEnCresta = hatsEnCresta || (misionDrums && misionDrums.fase === 'anomalia');
    const aperturaOffbeat = abiertoEnCresta ? 0.55 + 0.15 * dureza : 0.22;
    for (let paso = 0; paso < 16; paso += 1) state.hihatOpenness[paso] = (paso % 4 === 2) ? aperturaOffbeat : 0.04;
    state.__orbitaHatsAbiertos = true;
  }

  function applyOrbitaDrums(state) {
    state = state || window.state;
    if (!state || !state.patterns) return;
    if (!isIngravidezOrbitaMode()) { soltarHatsDeOrbita(state); return; }
    // DUREZA INDUSTRIAL (oído 2026-07-09 "un poquico más bailón, industrial
    // hardtechno de base"): un solo mando 0..1 que endurece el PULSO — kick con
    // más pegada y boom, backbeat de rim que muerde, hats más presentes — sin
    // tocar el viaje (pads/ghost/oleada intactos). 0 = la órbita dub de antes;
    // 0.4 el "poquico" por defecto; 1 = base casi hardtechno. Knob: ORBITA_HARD.
    // MACHAQUE POR FASE (2026-08-24 "más caña, más machaque"): el suelo sube a 0.95
    // y la misión lo modula — la ANOMALÍA clava 1.0 (base casi hardtechno) y la
    // REENTRADA afloja a 0.6 (el alivio de volver: sin contraste no hay caña).
    const misionDrums = (typeof window.getOrbitaMision === 'function') ? window.getOrbitaMision() : null;
    const durezaBase = Number.isFinite(Number(window.ORBITA_HARD))
      ? Math.max(0, Math.min(1, Number(window.ORBITA_HARD))) : 0.95;  // 0.85→0.95 (08-24 "más machaque")
    // CONTRASTE DE LA MISIÓN (2026-10-21, «le falta hard» con el suelo ya en 0,95): si el
    // despegue arranca al tope, la anomalía pega igual que la intro y el oído se acostumbra.
    // El despegue sale a 0,75, el crucero a 0,9, la anomalía clava 1 y la reentrada afloja.
    // Es la misma caña, repartida para que el pico se note. Knob: ORBITA_CONTRASTE=false
    // (todas las fases al suelo, como antes).
    const contraste = window.ORBITA_CONTRASTE !== false;
    const dureza = durezaDeLaMision(misionDrums, durezaBase, contraste);
    const bloqueado = (t) => state.lockedTracks && typeof state.lockedTracks.has === 'function' && state.lockedTracks.has(t);
    const ensurePattern = (track) => {
      if (!state.patterns) state.patterns = {};
      if (!Array.isArray(state.patterns[track])) state.patterns[track] = new Array(16).fill(false);
      if (!state.patternVelocities) state.patternVelocities = {};
      if (!Array.isArray(state.patternVelocities[track])) state.patternVelocities[track] = new Array(16).fill(0);
    };
    ['kick', 'hihat', 'snare', 'clap', 'bass'].forEach(ensurePattern);
    const set = (track, lista, fuertes, velFuerte, velFlojo) => {
      const arr = state.patterns[track];
      if (!Array.isArray(arr) || bloqueado(track)) return;
      const steps = new Set(lista);
      for (let i = 0; i < 16; i += 1) arr[i] = steps.has(i);
      const vel = state.patternVelocities && state.patternVelocities[track];
      if (Array.isArray(vel)) {
        for (let i = 0; i < 16; i += 1) vel[i] = steps.has(i) ? (fuertes.has(i) ? velFuerte : velFlojo) : 0;
      }
      if (typeof window.syncPatternToBank === 'function') { try { window.syncPatternToBank(track); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
    };
    // INGRAVIDEZ TRAE LOS CANALES DE PERCUSIÓN A CERO (etéreo por diseño) —
    // medido: volKick/volHihat/volSnare = 0 → los patrones de órbita se
    // escribían pero no SONABAN ("sigue muy ingravidez y poco órbita").
    // Órbita los enciende a su nivel; solo empuja si están por debajo (no
    // pisa un ajuste manual del usuario por encima del umbral).
    // Recalibrado 07-06 ("suena sucio"): medido pico +4.8 dB en masterBus contra un
    // knee de saturación en −1.26 dB → cada kick ganaba 6 dB de tanh (la suciedad).
    // Se baja el calor EN LA FUENTE (no más compresión: su makeup lo empeoraba).
    // kick +0.04 (auditoría 07-23 "casi todo queda como cama ambiental baja — subir presencia
    // de pulso y bajo"): el pulso manda en órbita.
    // −1,5 dB al bombo (11-02): la mezcla va pegada al limitador y el bajo solo se oye más si otra cosa baja; medido, 8 dB por debajo en 120-250 Hz.
    const NIVELES_ORBITA = { kick: 0.81 + 0.04 * dureza, hihat: 0.8, snare: 0.76, clap: 0.74, bass: 1.0 };   // pulso al frente: si no manda, no es orbita con pegada
    // Publicar los objetivos para el ARBITRAJE con apply-volume-balance (07-15 "suena a
    // ingravidez total"): sin esto, el lazo de balance arrastraba estos mismos canales
    // hacia el perfil de ingravidez (= CERO) cada 4 compases y la percusión perdía siempre.
    window.ORBITA_CHANNEL_TARGETS = NIVELES_ORBITA;
    // KIT DE ÓRBITA (2026-09-03): los presets de kit se aplican al cambiar de género, y al
    // entrar al modo sobre una ingravidez ya sonando nadie los reaplicaba. Una vez por
    // entrada al modo (y cada vez que se cambia ORBITA_KIT en consola).
    const kitPedido = String(window.ORBITA_KIT || 'orbita');
    if (state.__orbitaKitAplicado !== kitPedido && typeof window.applyGenreDrumPresets === 'function') {
      try { window.applyGenreDrumPresets('ingravidez', false); state.__orbitaKitAplicado = kitPedido; } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    }
    for (const [trackVol, nivel] of Object.entries(NIVELES_ORBITA)) {
      const actual = Number(state.channels?.[trackVol]?.volume) || 0;
      // Umbral 0.7→0.85 (auditoría 07-23): con 0.7, el lazo de balance podía dejar los canales
      // en ~2/3 del objetivo PARA SIEMPRE (el empuje no saltaba) → "mezcla demasiado baja".
      if (actual < nivel * 0.85 && typeof window.setChannelVolume === 'function') {
        // El fader que el usuario acaba de mover no se pisa (2026-08-30).
        if (!(typeof window.isChannelVolumeUserHeld === 'function' && window.isChannelVolumeUserHeld(trackVol))) {
          window.setChannelVolume(trackVol, nivel);
        }
      }
    }
    // AUTOCURACIÓN DEL SLOT DEL LEAD (cada compás): las cargas asíncronas lanzadas
    // DURANTE la transición (sync-genre-instruments cargando el harp primario de
    // ingravidez) resuelven DESPUÉS del sorteo sideral y estampan el banco acústico
    // en el slot (medido: none/orbita-* → harp/mic-sample a los 2s, y el health
    // guard tardaba ~14s en curarlo). Solo devolvemos al synth si el intruso es un
    // banco HEREDADO de ingravidez — una elección manual del usuario se respeta.
    // GAIN-STAGING del lead ("suena sucio", medido 07-06): la identidad de
    // ingravidez fuerza instrumentVol ≥ 0.7 y el lead sideral (unísono + colas +
    // ecos) picaba a +3.2 dB en instrumentOutSum → saturaba la red de seguridad
    // del máster. En órbita el canal del lead vive en ≤0.58 (los amps de la
    // paleta ya compensan el timbre). Knob: window.ORBITA_LEAD_VOL.
    // 0.58→0.66 (auditoría 07-23): el MOTIVO también necesita presencia — el lead sideral
    // quedaba parte de la cama. El headroom aguanta (el pico medido era del unísono+colas
    // con 0.7 de identidad; 0.66 sigue por debajo).
    const topeLeadOrbita = Number.isFinite(Number(window.ORBITA_LEAD_VOL))
      ? Math.max(0.2, Math.min(1, Number(window.ORBITA_LEAD_VOL))) : 0.70;
    if (Number(state.instrumentVol) > topeLeadOrbita) {
      if (typeof window.setInstrumentVolume === 'function') window.setInstrumentVolume(topeLeadOrbita);
      else state.instrumentVol = topeLeadOrbita;
    }
    const BANCOS_INGRAVIDEZ = new Set(['harp', 'cello', 'glass', 'bagpipe', 'flute', 'kalimba', 'vibraphone', 'tubular-bells']);
    // AUTOCURACIÓN DE LAS PISTAS DE APOYO (medido en consola 07-07): algunas rutas
    // consultan el mapeo con genreKey='orbita' antes de la reescritura o en plena
    // transición (modo aún sin fijar) y estampan los bancos terrenales de ingravidez —
    // cello real en strings sonando +5/+6 semitonos estirado ("MUY estirado" en el
    // espía de pitch). Igual que el lead: devolver al timbre sideral del mapa. Solo
    // curamos bancos HEREDADOS de ingravidez; una elección manual distinta se respeta.
    if (window.ORBITA_TRACK_INSTRUMENTS && typeof window.assignInstrumentToTrack === 'function') {
      for (const [pistaApoyo, timbreSideral] of Object.entries(window.ORBITA_TRACK_INSTRUMENTS)) {
        const instrumentoActual = String(state.channels?.[pistaApoyo]?.instrument || '').toLowerCase();
        if (BANCOS_INGRAVIDEZ.has(instrumentoActual) || instrumentoActual === 'violin') {
          try { window.assignInstrumentToTrack(pistaApoyo, timbreSideral); } catch (e) { window.RedDeFallos?.avisar(e, 'assignInstrumentToTrack'); }
        }
      }
      // El BAJO igual ("¿bajo de cuerda?", oído 07-07): el canal bass heredaba el
      // banco REAL bass-electric/upright (ingravidez no es "electrónica" para el
      // mapa, así que el proxy de cuerda de sync-genre-instruments ganaba). Al
      // timbre synth de la receta (sub/reese/acid) — cuerda cero en el cosmos.
      // + PEGADO synth↔synth (auditor en vivo 07-12: "canal sub, receta reese"):
      // la cura solo saltaba con bancos de cuerda; si el canal ya traía OTRO
      // preset synth de la canción anterior, la receta nueva no se aplicaba y el
      // timbre del bajo no rotaba entre canciones. La receta manda también ahí.
      const bajoActual = String(state.channels?.bass?.instrument || '').toLowerCase();
      const recetaViva = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const PRESETS_BAJO_SYNTH = new Set(['sub', 'reese', 'acid', 'wobble', 'infernalbass']);
      if (bajoActual === 'bass-electric' || bajoActual === 'upright-bass' || bajoActual === 'bass-electric-real') {
        try { window.assignInstrumentToTrack('bass', recetaViva.bassBank || 'sub'); } catch (e) { window.RedDeFallos?.avisar(e, 'assignInstrumentToTrack'); }
      } else if (PRESETS_BAJO_SYNTH.has(bajoActual) && recetaViva.bassBank
          && PRESETS_BAJO_SYNTH.has(String(recetaViva.bassBank)) && bajoActual !== recetaViva.bassBank) {
        try { window.assignInstrumentToTrack('bass', recetaViva.bassBank); } catch (e) { window.RedDeFallos?.avisar(e, 'assignInstrumentToTrack'); }
      }
      // Y los CANALES del solista ("flauta terrenal en el lead", consola 07-07): la
      // transición de género asigna el sorteo de ingravidez (flute/harp) a los tracks
      // lead/instrument ANTES de que el reroll sideral corra — la cura del slot
      // primario de abajo no los toca (son canales aparte). Al preset de la sesión.
      for (const pistaSolista of ['lead', 'instrument']) {
        const timbreSolista = String(state.channels?.[pistaSolista]?.instrument || '').toLowerCase();
        if (BANCOS_INGRAVIDEZ.has(timbreSolista) || timbreSolista === 'violin') {
          const presetSesion = (state.autoComposerSessionLeadGenre === 'ingravidez' && state.autoComposerSessionLeadPreset)
            ? state.autoComposerSessionLeadPreset : 'orbita-shimmer';
          try { window.assignInstrumentToTrack(pistaSolista, presetSesion); } catch (e) { window.RedDeFallos?.avisar(e, 'assignInstrumentToTrack'); }
        }
      }
    }
    if (BANCOS_INGRAVIDEZ.has(String(state.instrumentSamplerBank || ''))) {
      state.instrumentSamplerBank = 'none';
      const presetSideral = (state.autoComposerSessionLeadGenre === 'ingravidez' && state.autoComposerSessionLeadPreset)
        ? state.autoComposerSessionLeadPreset : 'orbita-shimmer';
      state.instrumentPreset = presetSideral;
      const selectorBancoOrbita = document.getElementById('instrumentSamplerBank');
      if (selectorBancoOrbita) selectorBancoOrbita.value = 'none';
      const selectorPresetOrbita = document.getElementById('instrumentSelect');
      if (selectorPresetOrbita) selectorPresetOrbita.value = presetSideral;
    }
    const varOrbita = Math.abs(Number(state.autoComposerSongCounter) || 0) % 3;
    const HATS = [
      [2, 6, 10, 14],                 // offbeat clásico (el respiro del dub techno)
      [2, 6, 10, 13, 14],             // offbeat con EMPUJE (la doble antes del 4 = el gancho house; antes era [2,10] 'ralo' = soso)
      [2, 4, 6, 10, 12, 14],          // corrido suave
    ];
    const HATS_CANA = [0, 2, 4, 6, 8, 10, 12, 14, 15];
    // BASE ROTA (oído 07-06: "la base un poco más rota"): el 4/4 recto rota con dos
    // pies sincopados — el tresillo 3-3-2 (el vaivén hipnótico del broken techno) y
    // el electro con empujes en las "y" (6 y 14) — manteniendo las anclas 0 y 8 para
    // no perder el baile. El rim acompaña: en las rotas marca el backbeat [4,12] en
    // vez del [8].
    const KICKS = [
      [0, 4, 8, 12],                  // recta (four-on-the-floor)
      [0, 3, 8, 11],                  // tresillo 3-3-2 ×2 (rota hipnótica)
      [0, 6, 8, 14],                  // electro: empujes en las "y" antes de 2 y 4
    ];
    // RECTA SIN CAJA EN EL 3 (2026-09-29, «se ralentiza»): la caja sola en el tiempo 3 sobre el
    // bombo a negras se oye a MEDIO TIEMPO. El contratiempo ya lo lleva la palmada en 2 y 4.
    const RIMS = [[], [4, 12], [4, 12]];
    // KICK RECTO POR DEFECTO (oído 07-15 ×2 "no es para nada bailable"): la base rota
    // (tresillo/electro) tocaba en 2 de cada 3 canciones y el cuerpo pierde el pulso —
    // el 4/4 recto ES el baile. La rota queda como sabor
    // En la ANOMALÍA la base SE ROMPE aunque ORBITA_BROKEN esté apagado: el 4/4
    // recto es la nave funcionando; el tresillo/electro es la avería que se baila.
    const varKick = (misionDrums && misionDrums.fase === 'anomalia')
      ? Math.max(1, varOrbita) : 0;
    const fuertes = new Set([0, 8]);
    // Calibración de oído 07-06 ("un poco más hard/agresivo"): kick con pegada
    // (0.62→0.82, sigue redondo — el celta va a 0.92), hats presentes y un
    // BACKBEAT de rim suave en el 8 — el empujón del dub techno duro. Knob de
    // vuelta atrás: window.ORBITA_PUNCH = 0..1 (escala la pegada; def 1).
    const punch = Number.isFinite(Number(window.ORBITA_PUNCH))
      ? Math.max(0, Math.min(1.4, Number(window.ORBITA_PUNCH))) : 1;
    // Oído 07-06 ("falta potencia y se perdió el viaje"): la potencia viene de
    // ABAJO — kick PROFUNDO (boom del sub arriba: cola grave física) y golpe
    // pleno — mientras que arriba se AFLOJA (hats un punto abajo, rim más
    // suave) para que los pads respiren por encima = el viaje.
    const sueloBoom = 0.76 + 0.12 * dureza;   // la dureza empuja el sub del kick (0.62→0.76 el 10-28, «más hard»: suelo de techno, no de deep)
    if (Number(state.kickBoom) < sueloBoom) state.kickBoom = sueloBoom;
    // PERCUSIÓN ESPACIAL (oído 07-15 "la percusión no es muy espacial"): la batería iba casi SECA
    // (drumRoomSend 0.08) — en órbita los hats/clap flotan en la sala cósmica (send 0.3). Se resetea
    // al salir (apply-genre-immediate restaura el default en cada cambio de género).
    // 0.3→0.14 (2026-10-28, «sin contundencia ni espacial»): con el pulso en la misma sala que el
    // colchón nada estaba delante de nada. El espacio se oye cuando el bombo está SECO y cerca y
    // lo lejano queda lejos; la sala la ponen las capas, no la batería.
    if (window.drumRoomSend && window.drumRoomSend.gain) {
      const sendEspacial = 0.14;   // knob ORBITA_DRUM_SPACE inlineado el 10-29 (maduro desde julio; nace ORBITA_RITUAL leído de verdad)
      if (window.drumRoomSend.gain.value < sendEspacial - 0.01) window.drumRoomSend.gain.value = sendEspacial;
    }
    // OLEADA ÉPICA (orbita-ritual-layer publica window.orbitaWave, ciclo de 16
    // compases): la cresta densifica los hats (pasan al corrido) y les da empuje —
    // la SUBIDA se siente ARRIBA, mientras el kick (el ancla del trance) no se
    // toca: si el pulso vacila, el cuerpo suelta el baile. Sin capa ritual (
    // archivo ausente) → comportamiento plano de siempre.
    // RELOJ MAESTRO: la oleada se calcula por POSICIÓN ABSOLUTA de compás (mismos
    // helpers que usan pads y bajo) — así batería, coro, riser, colchón y bajo van
    // EN FASE aunque la capa ritual esté apagada.
    const compasGlobalOrbita = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / (window.STEPS || 16));
    const oleada = Math.max(0, Math.min(1, window.orbitaWave01AtBar(compasGlobalOrbita)));
    // ARRANQUE DIRECTO (oído 07-15 "empieza mudo 15 segundos"): la oleada nace en el
    // valle → 8 compases de shimmer casi inaudible antes del primer groove. Un género
    // bailable abre CON el beat: los primeros 8 compases se tratan como cresta.
    const arranqueDirecto = compasGlobalOrbita < 8;
    // Cresta desde 0.6 ("falta vidilla"): el corrido entra ~2 compases antes —
    // más tiempo de subida audible, menos meseta plana.
    const hatsEnCresta = arranqueDirecto || oleada >= 0.5;   // 0.6→0.5 (oído 07-09): el corrido entra antes = más baile
    const empujeOleada = arranqueDirecto ? 1.06 : 0.94 + 0.12 * oleada;
    // EL PUMP (oído 07-15 ×2 "no es para nada bailable"): ingravidez hereda sidechain
    // 0.06 = los pads NO respiran con el kick — y esa respiración ES la sensación
    // house/trance de baile. Órbita lo sube a 0.52 (solo si está por debajo: un ajuste
    // manual del usuario por encima se respeta). Al salir, el perfil del género
    // siguiente lo restaura. Knob: window.ORBITA_PUMP (0..1).
    const pumpOrbita = Number.isFinite(Number(window.ORBITA_PUMP))
      ? Math.max(0, Math.min(1, Number(window.ORBITA_PUMP))) : 0.76;   // 0.7→0.76 (08-24 "goa/EDM": bombeo más obvio)
    if (!(Number(state.sidechainAmount) >= pumpOrbita)) {
      state.sidechain = pumpOrbita;
      state.sidechainAmount = pumpOrbita;
    }
    // EL SILENCIO ANTES DEL GOLPE (frisson): en el ÚLTIMO compás del ciclo se corta
    // el último beat de TODA la percusión (steps 12-15) — solo queda el riser
    // ascendiendo en el hueco. El cuerpo espera el golpe que no llega… y el bloom
    // del compás siguiente cae sobre silencio = la apertura que eriza. Es el gap
    // pre-drop clásico del trance, aquí sincronizado con el coro y la lágrima.
    // (knob retirado el 2026-10-17: maduro, inlineado). Se deja el motor continuo:
    // para "machacón" el corte cada 16 compases se percibía como pérdida de pegada.
    const esCompasPreDrop = false;
    const sinUltimoBeat = (listaPasos) => (esCompasPreDrop ? listaPasos.filter((paso) => paso < 12) : listaPasos);
    set('kick', sinUltimoBeat(KICKS[varKick]), fuertes, 0.9 + 0.08 * punch + 0.1 * dureza, 0.76 + 0.08 * punch + 0.08 * dureza);
    // Acento en las contras 2 y 10 ("vidilla"): el offbeat que marca el vaivén del
    // dub techno — sin él los hats eran una cortina plana.
    // Con dureza ≥0.9 los CUATRO offbeats van acentuados (2,6,10,14): el chak-chak-chak
    // de máquina del techno, no el respiro del dub (08-24 "más techno").
    const patronHats = dureza >= 0.9 ? HATS_CANA : (hatsEnCresta ? HATS[2] : HATS[varOrbita]);
    set('hihat', sinUltimoBeat(patronHats), new Set(dureza >= 0.9 ? [2, 6, 10, 14] : [2, 10]),
      (0.58 + 0.1 * punch + 0.08 * dureza) * empujeOleada, (0.42 + 0.08 * punch + 0.06 * dureza) * empujeOleada);
    set('snare', sinUltimoBeat(RIMS[varKick]), new Set(), (0.42 + 0.26 * dureza) * punch * empujeOleada, (0.36 + 0.22 * dureza) * punch * empujeOleada);
    // CHARLES ABIERTO A CONTRATIEMPO (2026-10-21, «le falta hard»): el club de 130-140 pega por
    // el contratiempo, no solo por el bombo — el «tss» abierto en las «y» es el aire que empuja.
    // Se escribe en la apertura por paso que lee el secuenciador (state.hihatOpenness): abierto
    // en los offbeats cuando la oleada está en cresta o la misión en anomalía; entreabierto en el
    // valle; los demás pasos cerrados. Se limpia al salir del modo (ver la guarda de arriba).
    // Knob: ORBITA_HATS_ABIERTOS=false.
    charlesAbiertosDeOrbita(state, hatsEnCresta, misionDrums, dureza);
    // CLAP en 2 y 4 (oído 07-15 "quiero que sea bailable"): el backbeat de palmada ES el baile —
    // antes se VACIABA explícitamente y órbita quedaba 'ni bailable ni para dormir'. Suave (0.4-0.5),
    // espacial (comparte el reverb del bus), y respeta el pre-drop.
    if (Array.isArray(state.patterns.clap)) {
      // FLAM EN LA ANOMALÍA (2026-10-21): una palmada fantasma justo antes del 4 (paso 11) —
      // el «ta-TA» del hard techno que avisa del golpe. Solo en la avería; el resto del viaje
      // el backbeat va limpio. Knob: ORBITA_CONTRASTE=false lo quita con el contraste.
      const flam = contraste && misionDrums && misionDrums.fase === 'anomalia';
      set('clap', sinUltimoBeat(flam ? [4, 11, 12] : [4, 12]), new Set([4, 12]),
        (0.48 + 0.16 * dureza) * punch * empujeOleada, (0.38 + 0.12 * dureza) * punch * empujeOleada * (flam ? 0.55 : 1));
    }
    // EL BAJO DE PASOS FUERA (oído 07-07 "golpes con un palo a la cuerda"): el canal
    // de pasos venía sembrado [0,4,8,12] y dispara por la ruta de PERCUSIÓN (drum-synth
    // 'bass' a nota fija) = un thump monótono que encima NIVELES_ORBITA amplificaba.
    // En órbita el bajo musical es el CLIP MIDI (idioma deephouse/trance por receta,
    // timbre sub/reese/acid); el pulso grave ya lo pone el kick con su boom. Se vacía
    // el patrón (no el volumen: el canal lo comparte el clip).
    if (Array.isArray(state.patterns.bass)) {
      set('bass', [], new Set(), 0, 0);
    }
    // RELLENO DIRIGIDO del clip de bajo (1/compás): al entrar al modo todos los clips
    // están vacíos y el presupuesto de relleno del mantenimiento se reparte entre
    // DECENAS de clips melódicos — el bajo podía tardar muchos compases en sonar
    // (y sin bajo de pasos ya no hay red). Aquí se rellena el primer clip de bajo
    // vacío que NO esté sonando ahora — en 2-3 compases el rodante está en marcha.
    if (typeof window.refreshAutoDjManagedClipMidi === 'function'
        && window.arrangementState && Array.isArray(window.arrangementState.clips)) {
      const compasActual = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / (window.STEPS || 16));
      const clipBajoVacio = window.arrangementState.clips.find((clip) => {
        if (!clip || !window.esClipReescribiblePorElMotor(clip) || !/(^bass|bass$|sub|808)/.test(String(clip.trackId || '').toLowerCase())) return false;
        const inicio = Number(clip.startBar) || 0;
        const largo = Math.max(1, Math.round(Number(clip.durationBars) || 1));
        if (compasActual >= inicio && compasActual < inicio + largo) return false; // no el que suena
        const midiDelClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
        return !midiDelClip || !Array.isArray(midiDelClip.notes) || midiDelClip.notes.length === 0;
      });
      if (clipBajoVacio) { try { window.refreshAutoDjManagedClipMidi(clipBajoVacio); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
    }
    state.autoComposerSongDrumVariant = 'orbita-' + ['recta', 'tresillo', 'electro'][varKick] + '-' + ['offbeat', 'ralo', 'corrido'][varOrbita];
    state.autoComposerSongDrumVariantGenre = 'ingravidez';   // el lector exige la firma del género vivo
  }
  // LOS ESQUELETOS DE LA MISIÓN (caza sin-lector 08-28): el arco sorteaba nombres
  // 'orbita-*' que NINGUNA tabla conocía — los 3 ritmos nunca llegaban a la batería y
  // la misión sonaba con el patrón base (cero, ingravidez). Despensa PROPIA fusionada
  // en getVariantTable SOLO con el modo órbita activo: la ingravidez pura sigue sin
  // percusión por diseño. snare/clap/bass a cero siempre — en órbita el pulso es
  // satélite (kick tenue + hat), no batería.
  const ORBITA_KICKS = {
    recta:    [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    tresillo: [1,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0],
    electro:  [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
  };
  const ORBITA_HATS = {
    offbeat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    ralo:    [0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,1,0],
    corrido: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
  };
  const CEROS_ORBITA = [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0];
  window.ORBITA_DRUM_VARIANTS = {};
  for (const [kNombre, kick] of Object.entries(ORBITA_KICKS)) {
    for (const [eNombre, hat] of Object.entries(ORBITA_HATS)) {
      window.ORBITA_DRUM_VARIANTS['orbita-' + kNombre + '-' + eNombre] = {
        kick, hihat: hat, snare: CEROS_ORBITA, clap: CEROS_ORBITA, bass: CEROS_ORBITA,
      };
    }
  }
  for (const eNombre of Object.keys(ORBITA_HATS)) {
    window.ORBITA_DRUM_VARIANTS['orbita-' + eNombre] = {
      kick: ORBITA_KICKS.recta, hihat: ORBITA_HATS[eNombre],
      snare: CEROS_ORBITA, clap: CEROS_ORBITA, bass: CEROS_ORBITA,
    };
  }
  window.applyOrbitaDrums = applyOrbitaDrums;
})();
