/**
 * FlamencoFalsetaGenerator — generador de FALSETAS (las frases melódicas del toque flamenco).
 *
 * Espejo del MaqamMelodyGenerator (que hace sonar al árabe a árabe) y del JazzMelodyGenerator:
 * en vez del n-gram genérico (que da una "melodía en modo flamenco" pero no una falseta), COMPONE
 * frases por TEORÍA con el idioma del toque:
 *   - Escala FRIGIA / andaluza ['1','b2','b3','4','5','b6','b7'] — el b2 es LA nota-color; MAYOR
 *     ['1','2','3','4','5','6','7'] en alegrías/rumba (cante de Cádiz).
 *   - PICADO: carreras DESCENDENTES rápidas por el tetracordo (b6-5-4-b3-b2-1 = la cascada andaluza),
 *     la seña virtuosa de la guitarra flamenca de concierto. (El árabe SUBE en su taan; el flamenco RESUELVE bajando.)
 *   - Frases de VARIOS compases (pregunta-respuesta): la línea continúa y solo CADENCIA al final de
 *     la frase, resolviendo a la tónica '1' con el tirón del b2 (la resolución de la cadencia andaluza).
 *   - REMATE: floreo de cierre hacia el "1".
 *
 * Interfaz idéntica a los demás: isReady(), generateRhythmicPhrase(genre, chord, opts),
 * generatePhrase(...), toMidi(...). Los grados son relativos a la tónica (modal, no re-enraíza en el
 * acorde). Opt-out: window.FLAMENCO_MELODY_ENABLED = false. Géneros: window.FLAMENCO_MELODY_GENRES.
 */
(function () {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 27 tiradas de este archivo eligen QUÉ nota y QUÉ figura;
  // con Math.random la canción del enlace ?n= no se repetía. Cada frase toma el dado de su compás
  // (Semillas.dadoDelCompas). Knob: AZAR_SEMBRADO = false → Math.random como antes.
  let azarDelCompas = Math.random;

  const DEGREE_SEMITONES = {
    '1': 0, 'b2': 1, '2': 2, 'b3': 3, '3': 4, '4': 5, 'b5': 6, '5': 7,
    'b6': 8, '6': 9, 'b7': 10, '7': 11, '#4': 6,
  };
  const ESCALA_FRIGIA = ['1', 'b2', 'b3', '4', '5', 'b6', 'b7']; // andaluza (el b2 = color flamenco)
  const ESCALA_MAYOR = ['1', '2', '3', '4', '5', '6', '7'];       // alegrías/rumba (modo mayor)

  // TERCERA PICANTE — frigio DOMINANTE alternante (auditoría 07-17): el flamenco real no
  // es frigio natural; sobre la resolución a la tónica la 3ª se hace MAYOR (el G# del
  // "por arriba", la alternancia Fa#↔Sol andaluza), mientras el paseo melódico conserva
  // la b3. Regla: al acercarse al cierre de frase la b3 se tiñe de 3 natural (probable);
  // en medio de la frase, solo cuando "pide" tónica (antes de 1/b2) o como pincelada rara.
  // El salto 3→b2 resultante ES la 2ª aumentada del cierre andaluz, no un error de escala.
  function aplicarTerceraPicante(degrees, esCadencia, sobreLaTonica) {
    for (let i = 0; i < degrees.length; i += 1) {
      if (degrees[i] !== 'b3') continue;
      const cercaDelCierre = esCadencia && i >= degrees.length - 3;
      const siguiente = degrees[i + 1];
      // Fuera del cierre la prob es BAJA (oído 07-18 "a veces disonantes"): sobre los
      // acordes no-tónica el rasgueo lleva b3 y la 3 mayor del lead rozaría; el sitio
      // natural de la 3 es la resolución (donde el rasgueo ya pone tónica MAYOR).
      // 0.06→0.02 (07-25, "a veces desafinan en alguna nota"): la 3 mayor en MEDIO de la frase (ni
      // cierre ni antes-de-tónica) rozaba con la b3 del rasgueo = la nota disonante puntual que se oía.
      // La tercera picante se conserva donde ES idiomática (cadencia 0.75, antes de tónica 0.30).
      // LA LUZ A MITAD DE FRASE (2026-09-02): la 3 mayor en medio rozaba con la b3 del
      // rasgueo SOLO cuando el acorde no era la tónica; sobre la tónica el rasgueo ya lleva
      // mayor, y ese Sol sostenido que asoma es lo más bonito de una falseta. El caller
      // pasa el acorde del compás: sobre 'i'/'I' la probabilidad sube; fuera sigue a 0.02.
      const prob = cercaDelCierre ? 0.75
        : ((siguiente === '1' || siguiente === 'b2') ? 0.30 : (sobreLaTonica ? 0.30 : 0.02));
      if (azarDelCompas() < prob) degrees[i] = '3';
    }
    return degrees;
  }

  // Patrones rítmicos de falseta (suman 16 = un compás de 16avos). Mezcla de notas sostenidas
  // (el cantabile) y rachas de semicorcheas (el picado). Los últimos son más veloces (más picado).
  const RITMOS_FALSETA = [
    [4, 2, 2, 4, 2, 2],
    [6, 2, 2, 2, 4],
    [4, 2, 2, 2, 2, 4],
    [2, 2, 2, 2, 2, 2, 2, 2],
    [4, 1, 1, 1, 1, 2, 2, 4],   // sostenida → racha de picado → reposo
    [2, 1, 1, 2, 1, 1, 2, 2, 4],
    // FALSETAS RICAS (2026-08-05, oído del usuario: "las melodías del lead de flamenco son
    // pobres, con pocas notas por compás; los flamencos tocan melodías más ricas" — y tiene
    // razón). Medido antes de tocar: el lead iba a 6,4 notas/compás, MENOS que celtic (9,0)
    // y gypsyswing (9,3), cuando la falseta debería ser lo más denso del catálogo. El techo
    // de esta tabla eran 9 notas y solo se alcanzaba con suerte; el picado (16 notas) entra
    // por probabilidad y nunca en el primer compás ni en la cadencia, así que el grueso de
    // los compases se quedaba en corcheas. Estos cuatro son el toque REAL: grupos de
    // semicorcheas encadenados con reposos cortos, no una ametralladora uniforme.
    // Van al final a propósito: los palos HONDOS (soleá, seguiriya) siguen limitados a los
    // tres primeros — su hondura es el aire, no la velocidad.
    [2, 1, 1, 2, 1, 1, 2, 1, 1, 2, 2],   // 11 notas: grupos de dos semicorcheas por pulso
    [1, 1, 2, 1, 1, 2, 1, 1, 2, 4],      // 10: arranque en carrera, remate sostenido
    [4, 1, 1, 1, 1, 1, 1, 2, 4],         // 9: cantabile → seis de picado → reposo
    [2, 2, 1, 1, 1, 1, 2, 1, 1, 4],      // 10: el vaivén con cierre
  ];

  const faseFalseta = { barInPhrase: 0, phraseLength: 3, lastIndex: null };

  // Palos de modo MAYOR (el 2º grado a un TONO, no el semitono frigio). Tiene que decir lo
  // mismo que la lista de apply-harmony y la de flamenco-idiom: si se separan, la melodía
  // adorna en frigio sobre acordes mayores.
  const PALOS_MODO_MAYOR = /^(alegrias|rumba|tanguillo|cantina|cantinas)$/i;

  function paloActual() {
    const st = window.state || {};
    return String(((st.autoComposerSongRecipe) || {}).subgenre || (st.autoComposerSongRecipe || {}).name || '').toLowerCase();
  }

  function escalaDelPalo(palo) {
    // Alegrías/rumba/tanguillo (las cantiñas de Cádiz y lo popular festero) piden color mayor
    // claro. Tangos/tientos/fandango/soleá/bulería/siguiriya deben quedar anclados al frigio
    // andaluz; si heredan una escala global mayor se alejan del flamenco y empiezan a sonar a
    // canción pop con guitarra.
    // El tanguillo se añade aquí porque apply-harmony YA le antepone progresión mayor ('pop'):
    // sin esto la melodía iba en frigio sobre acordes mayores — melodía y armonía en modos
    // distintos, que es el choque vertical que caza el detector de patologías.
    return PALOS_MODO_MAYOR.test(String(palo || '')) ? ESCALA_MAYOR : ESCALA_FRIGIA;
  }

  function escalaActual() {
    const palo = paloActual();
    if (palo) return escalaDelPalo(palo);
    const s = String((window.state || {}).autoComposerScale || 'phrygian').toLowerCase();
    return s === 'major' ? ESCALA_MAYOR : ESCALA_FRIGIA;
  }

  function raizFlamencaEstable(keyRootMidi) {
    const root = Number.isFinite(keyRootMidi) ? keyRootMidi : 60;
    const st = window.state || {};
    const recipe = st.autoComposerSongRecipe || {};
    const clave = [
      st.autoComposerGenre || 'flamenco',
      recipe.name || '',
      recipe.subgenre || '',
      st.autoComposerSongStartStep || 0,
    ].join(':');
    if (st.autoComposerFlamencoTonicKey !== clave || !Number.isFinite(st.autoComposerFlamencoTonicRoot)) {
      st.autoComposerFlamencoTonicKey = clave;
      st.autoComposerFlamencoTonicRoot = root;
    }
    return st.autoComposerFlamencoTonicRoot;
  }

  function generateRhythmicPhrase(genreKey, chordSymbol, options) {
    const config = options || {};
    azarDelCompas = (window.AZAR_SEMBRADO !== false && window.Semillas)
      ? window.Semillas.dadoDelCompas('flamenca', String(genreKey || ''), config.voice, config.absBar) : Math.random;
    const barDuration = Math.max(1, Number(config.barDuration) || 16);
    const escala = escalaActual();
    const palo = paloActual();
    const esHondo = /^(solea|fandango|siguiriya|seguiriya|cana|tientos)$/.test(palo);
    const esFestero = /^(buleria|alegrias|rumba|tangos|tanguillo|farruca)$/.test(palo);   // tientos es LENTO y grave, no festero: va con los hondos
    const esMayor = escala === ESCALA_MAYOR;
    const topIdx = escala.length - 1;
    const desarrolloRaw = Number(config.development);
    let desarrollo = Number.isFinite(desarrolloRaw) ? Math.max(0, Math.min(1, desarrolloRaw)) : 0;
    // BUILD AL CLÍMAX (07-25, "no concluye / no explota / le falta éxtasis / parezco yo, no un maestro"): el
    // 'development' (que mueve picado + ornamentación) llegaba a 0 cuando el caller no lo pasaba (línea
    // 318 solo manda barDuration) → la falseta tocaba IGUAL de plana en el intro que en el clímax = nunca
    // sube, nunca explota. La leemos de la ENERGÍA/INTENSIDAD macro (que SÍ suben hacia el peak, ver
    // apply-macro-structure) → la falseta arranca cantabile y SUBE a frenesí de picado al clímax (el "ahora
    // hablo yo" del maestro). El clímax de la canción manda sobre el development pasado. Knob:
    // FLAMENCO_CLIMAX_BUILD (inlineado el 2026-10-16: siempre activo)=false.
    if ((typeof window !== 'undefined') && window.state) {
      const energiaMacro = Math.max(0, Math.min(1, Number(window.state.autoComposerEnergy) || 0.5));
      const intensidadMacro = Math.max(0, Math.min(1, Number(window.state.autoComposerIntensity) || 0.5));
      desarrollo = Math.max(desarrollo, Math.max(energiaMacro, intensidadMacro));  // la falseta sube con la canción
    }

    // Reloj de FRASE (multi-compás): la falseta no cierra cada compás; abarca 3-4 y solo
    // cadencia en el último (respuesta). Así "cuenta algo", no son notas sueltas.
    faseFalseta.barInPhrase += 1;
    if (!faseFalseta.phraseLength || faseFalseta.barInPhrase > faseFalseta.phraseLength) {
      // LA CONVERSACIÓN TERMINA DENTRO DE LA VENTANA (2026-07-31, oído: "se queda a
      // medias, sin terminar de decir lo que tiene que decir, cambia de conversación"):
      // la frase elegía 3-4 compases SIN saber dónde acaba la ventana del clip — con
      // un clip de 4 y una frase de 3, el compás 4 ENUNCIABA una frase nueva que el
      // loop cortaba y jamás se respondía: pregunta sin respuesta en bucle. Ahora la
      // frase nueva se capa a los compases que QUEDAN de ventana (el caller lo pasa en
      // barsRestantesEnClip) → la cadencia cae siempre dentro, y la ventana siguiente
      // arranca frase fresca (auto-alineado: el último compás siempre es cadencia).
      const compasesRestantes = Number(config.barsRestantesEnClip);
      let largoDeFrase = 3 + Math.floor(azarDelCompas() * 2); // 3-4 compases
      if (Number.isFinite(compasesRestantes) && compasesRestantes >= 1 && compasesRestantes < largoDeFrase) {
        largoDeFrase = Math.max(1, Math.floor(compasesRestantes));
      }
      faseFalseta.phraseLength = largoDeFrase;
      faseFalseta.barInPhrase = 1;
      faseFalseta.lastIndex = null; // frase nueva: arranque fresco
      faseFalseta.motivoIdx = null; // frase nueva: se enunciará un tema nuevo en el compás 1
      faseFalseta.bordones = !faseFalseta.bordones;   // frase nueva: cambia de cuerdas (bordones ↔ prima)
    }
    const esUltimoCompasDeFrase = faseFalseta.barInPhrase >= faseFalseta.phraseLength;

    // Ritmo: a más desarrollo, más probable el patrón adornado (más picado).
    // EL SESGO HACIA LA RIQUEZA (2026-08-05): con la tabla ampliada, un sorteo plano dejaba
    // los patrones ricos en 4 de cada 10 compases y la falseta seguía sonando pobre (medido:
    // 7,1 notas/compás frente a los 9,0 de celtic). En un palo festero o medio, el toque
    // NO alterna a partes iguales entre cantabile y carrera: la carrera es la norma y el
    // cantabile el respiro. Los palos HONDOS conservan su sorteo entre los tres primeros —
    // en la soleá el aire ES el contenido.
    let indiceRitmo;
    if (esHondo) {
      indiceRitmo = Math.floor(azarDelCompas() * 3);
    } else {
      // Dos de cada tres compases salen del tramo rico (los cuatro últimos de la tabla).
      const primeroRico = Math.max(0, RITMOS_FALSETA.length - 4);
      indiceRitmo = (azarDelCompas() < 0.5)   // 0.68→0.5 (09-02): mitad cantabile, mitad carrera
        ? primeroRico + Math.floor(azarDelCompas() * 4)
        : Math.floor(azarDelCompas() * primeroRico);
    }
    if (azarDelCompas() < desarrollo) {
      indiceRitmo = Math.max(indiceRitmo, Math.floor((0.4 + desarrollo * 0.6) * (RITMOS_FALSETA.length - 1)));
    }
    if (esHondo) indiceRitmo = Math.min(indiceRitmo, 2);
    let durations = RITMOS_FALSETA[indiceRitmo].slice();
    let durSum = durations.reduce((s, v) => s + v, 0);
    if (durSum !== barDuration) {
      durations = [];
      let rem = barDuration;
      while (rem > 0) { const n = rem >= 2 ? 2 : rem; durations.push(n); rem -= n; }
    }

    // PICADO: carrera DESCENDENTE de semicorcheas por la escala hasta la tónica — la cascada
    // andaluza (b6-5-4-b3-b2-1). Más probable a mayor desarrollo; no en el compás de cadencia
    // (ahí resuelve la frase con el remate). Arranca arriba y baja resolviendo en '1'.
    // SOLO DE FALSETA (fase break, la marca applyFlamencoSectionDynamics): con el compás
    // apartado la guitarra SE LUCE — picado al doble. Es el "ahora hablo yo" del tablao.
    const enSoloDeFalseta = typeof window !== 'undefined' && window.state
      && window.state.autoComposerFlamencoSoloFase === true;
    // Más PICADO (07-23, "faltan punteos"): el picado (carrera rápida punteada) es una seña del
    // toque; iba escaso (8-22%). Subido para que el punteo se OIGA. Knob: window.FLAMENCO_PICADO_BOOST (def 1.3).
    // 1.6→2.0 (07-25, "le falta correteo por las cuerdas, notas sueltas sin estilo"): más carreras de
    // picado = menos notas sueltas, más "toque" que fluye. El picado solo entra en compases intermedios
    // (ni 1º ni cadencia), así que subir la prob lo hace más presente sin ametrallar el cierre.
    // 2.0→2.4 (2026-08-05, el usuario: "sube el picado"). Con TECHO: por encima de ~0,85 el
    // picado dejaría de ser un gesto para volverse el estado por defecto, y lo que hace que
    // una carrera luzca es el compás cantabile de al lado. En los palos hondos el techo es
    // mucho más bajo: la soleá no se ametralla.
    // 2.4→1.3 (2026-09-02, el usuario: "¿se podría hacer más hermoso? le falta algo para
    // convencer"). Tres subidas seguidas en julio y agosto dejaron al guitarrista corriendo
    // más que cantando: la carrera impresiona, el cantabile emociona. La cascada vuelve a
    // ser el remate y no la frase; lo que gana sitio es la línea adornada (mordentes de
    // abajo) y el juego de registro (bordones/prima).
    const picadoBoost = Number.isFinite(Number(window.FLAMENCO_PICADO_BOOST)) ? Number(window.FLAMENCO_PICADO_BOOST) : 1.3;
    const probPicadoCruda = ((esHondo ? 0.10 : (esFestero ? 0.26 : 0.20)) + desarrollo * (esHondo ? 0.08 : 0.16))
      * picadoBoost * (enSoloDeFalseta ? 2.0 : 1);
    const probPicado = Math.min(esHondo ? 0.34 : 0.85, probPicadoCruda);
    // …Y PUEDE ABRIR LA FALSETA (2026-08-05). El limitador real no era la probabilidad
    // sino la VENTANA: el picado estaba vetado en el primer compás de frase y en la
    // cadencia, así que en frases de 3 compases solo podía entrar en UNO — subir el boost
    // apenas movía nada. Muchas falsetas arrancan justamente con una carrera ("el que abre
    // hablando fuerte"), así que el primer compás se abre. La CADENCIA sigue vetada: su
    // remate está calibrado a oído y atropellarlo con una carrera sería perder el cierre.
    if (!esUltimoCompasDeFrase && azarDelCompas() < probPicado) {
      const pdur = [];
      let rem = barDuration;
      // EL PICADO HONDO, A SEMICORCHEAS (2026-12-26, «un flamenquista virtuoso tocaría más»): iba a corcheas, y a los
      // 62 pulsos de una soleá eso son DOS notas por segundo: no es una carrera, es una escala de estudio. Media vuelta
      // de semicorcheas (ocho notas, unas cuatro por segundo) y la otra mitad del compás para la nota donde cae, que es
      // la que canta: la soleá sigue siendo aire, pero el destello es un destello.
      while (rem > (esHondo ? 8 : 3)) { pdur.push(1); rem -= 1; }  // rachas, no ametralladora en palos hondos
      if (rem > 0) pdur.push(rem);                 // aterriza algo más sostenido
      const pdeg = [];
      // PICADO DE 2 OCTAVAS (el "camino del maestro": la carrera que VUELA por el rango real de la
      // guitarra E2-C5, no la cascada tímida de 1 octava). Escalera DESCENDENTE: octava base
      // (alto→'1') + octava GRAVE (mismos grados con sufijo ',' = −12, hacia las cuerdas graves,
      // donde el banco SÍ tiene muestra → no chilla). Arranca arriba y cae ~2 octavas resolviendo
      // en la tónica.
      const dosOctavas = !esHondo; // en palos hondos, cascada corta
      const escaleraDesc = [];
      for (let k = topIdx; k >= 0; k -= 1) escaleraDesc.push(escala[k]);              // octava base, alto→'1'
      if (dosOctavas) for (let k = topIdx; k >= 0; k -= 1) escaleraDesc.push(escala[k] + ',');  // octava grave
      const topEscalera = escaleraDesc.length - 1;
      // Arranca en el tercio ALTO (para que la carrera tenga recorrido de caída).
      let pos = Math.floor(azarDelCompas() * Math.max(1, Math.floor((topIdx + 1) * 0.4)));
      for (let i = 0; i < pdur.length; i += 1) {
        pdeg.push(escaleraDesc[Math.max(0, Math.min(topEscalera, pos))]);
        // Desciende (pos+ = pitch↓); floreo ocasional (paso atrás arriba) para que respire.
        if (i % 3 === 2 && azarDelCompas() < 0.30) pos -= 1; else pos += 1;
        if (pos < 0) pos = 0;
        if (pos > topEscalera) pos = topEscalera;
      }
      pdeg[pdeg.length - 1] = '1'; // la carrera resuelve en la tónica
      faseFalseta.lastIndex = 0;
      // La cascada resuelve a la tónica → la b3 del tramo final se hace mayor (hijaz
      // descendente: b6-5-4-3-b2-1), la firma del picado andaluz.
      if (escala === ESCALA_FRIGIA) aplicarTerceraPicante(pdeg, true);
      const ptokens = pdeg.map((d, i) => `${d}:${pdur[i]}`);
      return { tokens: ptokens, degrees: pdeg, durations: pdur, totalDuration: barDuration };
    }

    // ARPEGIO FLAMENCO (07-25, "¿el lead toca acordes o solo notas sueltas?" — la falseta REAL teje
    // ARPEGIOS p-i-m-a rodando por las notas del ACORDE, no solo escala): es el color acórdico que faltaba
    // (la falseta sonaba "suelta, sin estilo"). Rueda tónica-3ª-5ª-octava up&down en semicorcheas. Ocasional
    // (ni cadencia ni 1er compás), un poco MÁS en los versos líricos (energía baja = la poesía del cante).
    const energiaArp = Math.max(0, Math.min(1, Number((window.state || {}).autoComposerEnergy) || 0.5));
    const probArpegio =(0.14 + (1 - energiaArp) * 0.12);
    if (faseFalseta.barInPhrase > 1 && !esUltimoCompasDeFrase && azarDelCompas() < probArpegio) {
      const terceraArp = esMayor ? '3' : 'b3';
      const ruedaArp = ['1', terceraArp, '5', "1'", '5', terceraArp];   // arpegio up&down por el acorde
      const adeg = [];
      const adur = [];
      const pasoArp = esHondo ? 2 : 1;    // los palos hondos, más pausados
      let remArp = barDuration;
      let iArp = 0;
      while (remArp > pasoArp) { adeg.push(ruedaArp[iArp % ruedaArp.length]); adur.push(pasoArp); remArp -= pasoArp; iArp += 1; }
      if (remArp > 0) { adeg.push('1'); adur.push(remArp); }    // resuelve en tónica
      faseFalseta.lastIndex = 0;
      const atokens = adeg.map((deg, i) => `${deg}:${adur[i]}`);
      return { tokens: atokens, degrees: adeg, durations: adur, totalDuration: barDuration };
    }

    // Quejío/cierre escrito: si cada compás se deja al random, el resultado puede ser
    // correcto en escala pero sin intención. Estos moldes cortos fuerzan gesto flamenco:
    // llamada con b2, respuesta hacia 5/b7 y cierre b2→1.
    const motivoInicial = esMayor
      ? ['3', '2', '1']
      : (esHondo ? ['b2', '1', 'b3'] : ['1', 'b2', 'b3']);
    const motivoPregunta = esMayor ? ['5', '6', '5'] : ['5', 'b6', '5'];
    const motivoRespuesta = esMayor ? ['3', '2', '1'] : ['b3', 'b2', '1'];

    // Línea CANTABILE: camina la escala por pasos pequeños (la falseta canta), continuando
    // desde donde acabó el compás anterior; arco de la frase (sube en la 1ª mitad, baja en la 2ª).
    let degrees = [];   // `let`: el bloque de LIGADOS de más abajo lo reconstruye
    let accumulated = 0;
    const posFrase = faseFalseta.phraseLength > 1 ? (faseFalseta.barInPhrase - 1) / (faseFalseta.phraseLength - 1) : 1;
    const arcDir = posFrase < 0.5 ? 1 : -1; // sube y luego baja (arco de falseta)
    let idxActual = Number.isFinite(faseFalseta.lastIndex)
      ? Math.max(0, Math.min(topIdx, faseFalseta.lastIndex))
      : Math.max(0, Math.min(topIdx, 1 + Math.round(desarrollo * 2)));
    let idxPrevio = -1; // anti-oscilación (no volver a la nota de hace 2 pasos)
    // DESARROLLO TEMÁTICO: en los compases INTERMEDIOS, en vez de
    // moldes genéricos + paseo suelto, DESARROLLA la célula del compás 1 — secuencia (transposición
    // de escala ±1/±2) o inversión (espejo), empujada ARRIBA con el desarrollo → la falseta "cuenta
    // algo": enuncia un tema y lo transforma creciendo hacia el clímax, no compases correctos sueltos.
    const hacerDesarrollo = (faseFalseta.barInPhrase > 1)
      && !esUltimoCompasDeFrase && Array.isArray(faseFalseta.motivoIdx) && faseFalseta.motivoIdx.length >= 2;
    if (hacerDesarrollo) {
      const base = faseFalseta.motivoIdx;
      const centro = base[0];
      const modo = azarDelCompas();
      const invertir = modo < 0.28;                                                       // espejo del tema
      const salto = invertir ? 0 : (modo < 0.62 ? (azarDelCompas() < 0.5 ? 1 : -1) : (modo < 0.82 ? 2 : 0)); // secuencia
      const empujeArco = (posFrase < 0.62 ? 1 : -1) * Math.round(desarrollo * 2);          // crece hacia el clímax
      const idxs = base.map((ix) => {
        const v = (invertir ? (centro - (ix - centro)) : ix) + salto + empujeArco;
        return Math.max(0, Math.min(topIdx, v));
      });
      for (let i = 0; i < durations.length; i += 1) {
        idxActual = idxs[i % idxs.length];
        degrees.push(escala[idxActual]);
        accumulated += durations[i];
      }
    } else {
    for (let i = 0; i < durations.length; i += 1) {
      const esFinalCompas = i === durations.length - 1;
      const esInicioCompas = accumulated === 0;
      const huecoMotivo = i < 3;
      let grado;
      if (esInicioCompas && faseFalseta.barInPhrase === 1 && huecoMotivo && azarDelCompas() < 0.82) {
        grado = motivoInicial[i] || motivoInicial[motivoInicial.length - 1];
        idxActual = Math.max(0, escala.indexOf(grado));
      } else if (esInicioCompas && !esUltimoCompasDeFrase && huecoMotivo && azarDelCompas() < 0.70) {
        grado = motivoPregunta[i] || motivoPregunta[motivoPregunta.length - 1];
        idxActual = Math.max(0, escala.indexOf(grado));
      } else if (esFinalCompas && esUltimoCompasDeFrase) {
        // CADENCIA de frase: resolver en la tónica '1' (la respuesta de la falseta).
        grado = '1';
        idxActual = 0;
      } else if (esFinalCompas && !esUltimoCompasDeFrase) {
        // Fin de compás intermedio: dejar ABIERTO en tensión (b2 frigio o 5) → "pregunta".
        grado = (escala === ESCALA_FRIGIA && azarDelCompas() < 0.5) ? 'b2' : '5';
        idxActual = escala.indexOf(grado);
      } else {
        // Paso conjunto ±1 (60%), salto ±2 (28%), floreo ±3 (12%), empujado por el arco.
        const r = azarDelCompas();
        let paso = r < (esHondo ? 0.78 : 0.70) ? 1 : (r < 0.93 ? 2 : 3); // más paso conjunto = más cante
        let dir = (azarDelCompas() < (esHondo ? 0.72 : 0.64)) ? arcDir : -arcDir;
        let nuevo = idxActual + dir * paso;
        // rebote en los extremos
        if (nuevo > topIdx) nuevo = topIdx - paso;
        if (nuevo < 0) nuevo = paso;
        nuevo = Math.max(0, Math.min(topIdx, nuevo));
        if (nuevo === idxPrevio && paso === 1) nuevo = Math.max(0, Math.min(topIdx, idxActual - dir)); // anti-oscilación
        idxPrevio = idxActual;
        idxActual = nuevo;
        grado = escala[idxActual];
        // CONSONANCIA EN TIEMPO FUERTE: las notas-color TENSAS del frigio (b2, b6) chirrían si caen
        // en el pulso mientras el acorde se mueve (la disonancia "en la evolución"). En tiempo fuerte
        // se resuelven a la consonante vecina (1/b3 o 5/b7); el b2/b6 quedan para tiempos DÉBILES
        // (color de paso) y para la apoyatura cadencial de abajo.
        const esTiempoFuerte = accumulated % 4 === 0;
        if (esTiempoFuerte && escala === ESCALA_FRIGIA && (grado === 'b2' || grado === 'b6')) {
          const seguras = grado === 'b2'
            ? (azarDelCompas() < 0.55 ? ['1', 'b3'] : ['b3', '1'])
            : ['5', 'b7'];
          const alt = seguras[Math.floor(azarDelCompas() * seguras.length)];
          const ni = escala.indexOf(alt);
          if (ni >= 0) { grado = alt; idxActual = ni; }
        }
      }
      degrees.push(grado);
      accumulated += durations[i];
    }
    }
    // Capturar la CÉLULA del compás 1 (sus índices de escala) como TEMA de la falseta, para
    // desarrollarla en los compases siguientes. Solo las ~6 primeras notas = la célula memorable.
    if (faseFalseta.barInPhrase === 1 && degrees.length) {
      faseFalseta.motivoIdx = degrees
        .map((g) => { const ix = escala.indexOf(g); return ix >= 0 ? ix : 0; })
        .slice(0, 6);
    }

    // TIRÓN ANDALUZ: en frigio, si la penúltima nota antes de la tónica final es un paso, teñirla
    // de b2 (el medio tono que "pide" la tónica) — la apoyatura característica de la resolución.
    if (escala === ESCALA_FRIGIA && esUltimoCompasDeFrase && degrees.length >= 2 && degrees[degrees.length - 1] === '1') {
      if (azarDelCompas() < 0.9) degrees[degrees.length - 2] = 'b2';
      if (degrees.length >= 3 && azarDelCompas() < 0.55) degrees[degrees.length - 3] = 'b3';
    }

    // En el último compás, si hay sitio, imponer respuesta reconocible b3/b2/1 o 3/2/1.
    if (esUltimoCompasDeFrase && degrees.length >= 3 && azarDelCompas() < 0.72) {
      const respuesta = motivoRespuesta;
      for (let k = 0; k < 3; k += 1) {
        degrees[degrees.length - 3 + k] = respuesta[k];
      }
    }

    // APOYATURA CORTA, TÓNICA LARGA (oído 07-18 "notas que se podían alargar, huecos
    // raros"): el cierre quedaba en dos golpes de semicorchea — la apoyatura (b2) debe
    // ser CORTA y la tónica final quedarse SONANDO (el flamenco deja caer la última
    // nota). Robamos su duración a la apoyatura y la tónica gana el resto del compás.
    if (esUltimoCompasDeFrase && durations.length >= 2) {
      const iFinal = durations.length - 1;
      const robo = Math.max(0, durations[iFinal - 1] - 1);
      if (robo > 0) { durations[iFinal - 1] = 1; durations[iFinal] += robo; }
    }
    faseFalseta.lastIndex = idxActual;

    // ── LIGADOS (2026-08-05) ────────────────────────────────────────────────────────────
    // La otra mitad del toque flamenco, y no existía: el LIGADO (martillo y arrastre) —
    // notas que salen de la mano izquierda sin pulsar la cuerda otra vez. Es lo que hace
    // que una falseta suene fluida y llena en vez de "nota, nota, nota". Aquí: una nota
    // larga (≥3 pasos) se parte en la nota + su vecina de escala, que ocupa el último paso
    // y se toca FLOJA (el ligado no pega, roza). Sube la densidad real de la falseta sin
    // añadir ataques, que es exactamente la diferencia entre un guitarrista y un secuenciador.
    // No se tocan ni el compás de cadencia (su cierre está calibrado arriba) ni los palos
    // hondos por debajo de su umbral.
    if (!esUltimoCompasDeFrase && degrees.length >= 3) {
      const probLigado = esHondo ? 0.30 : 0.62;
      const gradosLig = [];
      const durLig = [];
      for (let i = 0; i < degrees.length; i += 1) {
        const dur = Number(durations[i]) || 1;
        const gradoActual = degrees[i];
        // Solo notas con sitio de sobra y no la última del compás (ahí manda el remate).
        // Y NUNCA las de 4+ pasos (2026-08-05, medido): esas son las candidatas del PICADO
        // VELOZ del idioma flamenco, que exige `dur >= 3` para convertirlas en carrera de
        // fusas. Al añadir los ligados me pisé a mí mismo: partían justo las notas largas
        // y las rachas de fusas se quedaron en 1-2 pasos en vez de los cinco de la carrera
        // nueva. El ligado se queda con las notas de 3; las gordas son para volar.
        if (dur === 3 && i < degrees.length - 1 && azarDelCompas() < probLigado) {
          const ix = escala.indexOf(String(gradoActual).replace(',', ''));
          if (ix >= 0) {
            // Vecino de escala: arriba si hay sitio (martillo), si no abajo (arrastre).
            const ixVecino = (ix < escala.length - 1 && azarDelCompas() < 0.6) ? ix + 1 : Math.max(0, ix - 1);
            const sufijo = String(gradoActual).includes(',') ? ',' : '';
            gradosLig.push(gradoActual); durLig.push(dur - 1);
            gradosLig.push(escala[ixVecino] + sufijo); durLig.push(1);
            continue;
          }
        }
        gradosLig.push(gradoActual); durLig.push(dur);
      }
      if (gradosLig.length > degrees.length) { degrees = gradosLig; durations = durLig; }
    }

    // ── MORDENTES (2026-09-02, "más hermoso") ──────────────────────────────────────────
    // El adorno que faltaba: sobre una nota larga (≥4 pasos), la vecina de abajo roza un
    // paso antes de la nota real. Es la apoyatura de la mano izquierda, lo que hace que una
    // nota larga "diga" algo en vez de sonar y ya. Más en los palos hondos, donde el aire
    // es el contenido. Nunca en la cadencia (su cierre ya lleva el tirón b2→1).
    if (!esUltimoCompasDeFrase && degrees.length >= 2) {
      const probMordente = esHondo ? 0.45 : 0.30;
      const gradosM = [];
      const durM = [];
      for (let i = 0; i < degrees.length; i += 1) {
        const dur = Number(durations[i]) || 1;
        const gradoActual = String(degrees[i]);
        const ix = escala.indexOf(gradoActual.replace(',', ''));
        if (dur >= 4 && ix >= 0 && azarDelCompas() < probMordente) {
          const sufijo = gradoActual.includes(',') ? ',' : '';
          const vecina = ix > 0 ? escala[ix - 1] : escala[1];   // sobre la tónica, mordente superior (b2→1 ya lo pone el tirón)
          gradosM.push(vecina + sufijo); durM.push(1);
          gradosM.push(gradoActual); durM.push(dur - 1);
          continue;
        }
        gradosM.push(gradoActual); durM.push(dur);
      }
      if (gradosM.length > degrees.length) { degrees = gradosM; durations = durM; }
    }

    // ── BORDONES / PRIMA (2026-09-02) ─────────────────────────────────────────────────
    // Una falseta bonita alterna las cuerdas graves y las agudas: una frase en bordones
    // (una octava abajo, donde el banco tiene su mejor muestra) y la siguiente en prima.
    // El registro se decide por FRASE, nunca dentro de ella.
    if (faseFalseta.bordones) {
      degrees = degrees.map((d) => (String(d).endsWith("'") ? String(d).slice(0, -1) : String(d) + ','));
    }

    const sobreLaTonica = /^(i|I)$/.test(String(chordSymbol || '').trim());
    if (escala === ESCALA_FRIGIA) aplicarTerceraPicante(degrees, esUltimoCompasDeFrase, sobreLaTonica);
    const tokens = degrees.map((d, i) => `${d}:${durations[i]}`);
    return { tokens, degrees, durations, totalDuration: accumulated };
  }

  function generatePhrase(genreKey, chordSymbol, options) {
    const config = options || {};
    const length = Math.max(1, Math.min(64, Number(config.length) || 4));
    const rhythmic = generateRhythmicPhrase(genreKey, chordSymbol, { barDuration: length * 2 });
    return rhythmic.degrees.slice(0, length);
  }

  function toMidi(degree, chordSymbol, keyRootMidi) {
    // MODAL: los grados son relativos a la TÓNICA (frigio andaluz), NO al acorde del compás. NO
    // delegar en MelodyNgramSampler.toMidi, que SUMA el offset romano del acorde → re-enraizaría cada
    // nota al acorde y DESTRUIRÍA el color frigio-sobre-tónica (el b2 dejaría de ser el b2 real, la
    // caída andaluza se perdería). Se resuelven directos contra la tónica. ESTE era el bug del lead.
    // SUFIJO DE OCTAVA (para el picado de 2 octavas — la cascada andaluza que VUELA por el
    // rango real de la guitarra E2-C5): ',' = una octava abajo (cascada hacia las cuerdas graves),
    // "'" = una octava arriba. Solo los emite el picado; el resto de grados son de una octava.
    let octava = 0;
    let d = String(degree);
    while (d.endsWith(',')) { octava -= 12; d = d.slice(0, -1); }
    while (d.endsWith("'")) { octava += 12; d = d.slice(0, -1); }
    const semis = DEGREE_SEMITONES[d];
    // TANGUILLO: la falseta sigue al acorde (ver falsetaDeTonicaYDominante en symbolic-composer, que le pasa la raíz del
    // compás); la raíz estable da la octava, el acorde el grado, por el camino más corto. Knob: TANGUILLO_TONICA_DOMINANTE.
    const estable = raizFlamencaEstable(keyRootMidi);
    const sigueAlAcorde = window.TANGUILLO_TONICA_DOMINANTE !== false
      && String(((window.state || {}).autoComposerSongRecipe || {}).subgenre || '').toLowerCase() === 'tanguillo'
      && Number.isFinite(keyRootMidi);
    const root = sigueAlAcorde ? estable + ((((keyRootMidi - estable) % 12) + 18) % 12 - 6) : estable;
    // (Aquí NO se pliega el registro: se intentó el 2026-08-18 y NO funciona — medido,
    // la falseta seguía saliéndose. symbolic-composer transpone DESPUÉS de este punto
    // (cuantiza a escala, ajusta octavas por voice-leading y aplica su propio
    // suelo/techo), así que el acotado tiene que vivir allí. Ver el bloque de flamenco
    // junto a los de jazz/salsa/asiandub en symbolic-composer.)
    return root + (Number.isFinite(semis) ? semis : 0) + octava;
  }

  window.FlamencoFalsetaGenerator = {
    isReady: () => window.FLAMENCO_MELODY_ENABLED !== false,
    generatePhrase,
    generateRhythmicPhrase,
    toMidi,
    DEGREE_SEMITONES,
    // CANCIÓN NUEVA = FALSETA NUEVA (arrastre 07-19, gemelo del reset de Maqam): sin
    // esto la falseta nueva arrancaba desde el índice y el reloj de frase heredados de
    // la canción anterior. Lo llama el bloque de resets de reroll-song-variation.
    resetSongTheme: () => {
      faseFalseta.barInPhrase = 0;
      faseFalseta.phraseLength = 3;
      faseFalseta.lastIndex = null;
      faseFalseta.bordones = false;   // la canción abre en prima
    },
  };

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[FlamencoFalsetaGenerator] cargado');
})();
